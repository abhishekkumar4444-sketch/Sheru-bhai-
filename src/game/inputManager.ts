import type { ControlSettings, InputState } from './types';

const JOYSTICK_DEADZONE = 0.08;

/**
 * Reusable InputManager unifying desktop keyboard, mobile virtual joystick,
 * sprint/jump touch buttons, pointer-captured drag camera rotation,
 * two-finger touch pinch-to-zoom, and desktop mouse-wheel zoom.
 */
export class InputManager {
  private readonly keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private touchRunHold = false;
  private runLocked = false;
  private jumpQueued = false;
  private interactQueued = false;
  private talkQueued = false;

  // Touch driving inputs
  private touchThrottle = 0;
  private touchBrake = 0;
  private touchSteerLeft = false;
  private touchSteerRight = false;

  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private zoomDelta = 0;

  private moveSensitivity = 1.0;
  private cameraSensitivity = 1.0;

  // Multi-pointer tracking on canvas for simultaneous drag-look & pinch-to-zoom
  private readonly activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDistance: number | null = null;
  private lookTarget: HTMLElement | null = null;

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }
    if (code === 'Space' && !this.keys.has('Space')) {
      this.jumpQueued = true;
    }
    if ((code === 'KeyF' || code === 'Enter') && !this.keys.has(code)) {
      this.interactQueued = true;
    }
    if (code === 'KeyT' && !this.keys.has(code)) {
      this.talkQueued = true;
    }
    this.keys.add(code);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public clearHeldInputs(): void {
    this.keys.clear();
    this.touchRunHold = false;
    this.touchThrottle = 0;
    this.touchBrake = 0;
    this.touchSteerLeft = false;
    this.touchSteerRight = false;
    this.joyX = 0;
    this.joyY = 0;
    this.jumpQueued = false;
    this.interactQueued = false;
    this.talkQueued = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.zoomDelta = 0;
    this.activePointers.clear();
    this.lastPinchDistance = null;
  }

  private readonly onWindowBlur = (): void => {
    this.clearHeldInputs();
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      this.lookTarget?.setPointerCapture?.(e.pointerId);
    } catch {
      // Some Android WebView builds throw if the pointer is already released
    }

    if (this.activePointers.size === 2) {
      this.lastPinchDistance = this.computePinchDistance();
    } else if (this.activePointers.size === 1) {
      this.lastPinchDistance = null;
    }
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    const prev = this.activePointers.get(e.pointerId);
    if (!prev) return;

    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;

    if (this.activePointers.size >= 2) {
      // Two-finger pinch-to-zoom on Android touch screens
      const dist = this.computePinchDistance();
      if (this.lastPinchDistance !== null && dist !== null) {
        const diff = this.lastPinchDistance - dist;
        this.zoomDelta += diff * 0.028;
      }
      this.lastPinchDistance = dist;
    } else {
      // Single-finger drag or mouse drag camera rotation scaled by sensitivity
      this.lookDeltaX += dx * 0.0052 * this.cameraSensitivity;
      this.lookDeltaY += dy * 0.004 * this.cameraSensitivity;
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (!this.activePointers.has(e.pointerId)) return;
    this.activePointers.delete(e.pointerId);
    try {
      this.lookTarget?.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore already-released pointer errors
    }

    if (this.activePointers.size < 2) {
      this.lastPinchDistance = null;
    }
  };

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.zoomDelta += Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY) * 0.012, 0.9);
  };

  private computePinchDistance(): number | null {
    const iter = this.activePointers.values();
    const first = iter.next().value;
    const second = iter.next().value;
    if (!first || !second) return null;
    return Math.hypot(second.x - first.x, second.y - first.y);
  }

  public attach(lookTarget: HTMLElement): void {
    this.lookTarget = lookTarget;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    lookTarget.addEventListener('pointerdown', this.onPointerDown);
    lookTarget.addEventListener('pointermove', this.onPointerMove);
    lookTarget.addEventListener('pointerup', this.onPointerUp);
    lookTarget.addEventListener('pointercancel', this.onPointerUp);
    lookTarget.addEventListener('lostpointercapture', this.onPointerUp);
    lookTarget.addEventListener('wheel', this.onWheel, { passive: false });
  }

  public detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    if (this.lookTarget) {
      this.lookTarget.removeEventListener('pointerdown', this.onPointerDown);
      this.lookTarget.removeEventListener('pointermove', this.onPointerMove);
      this.lookTarget.removeEventListener('pointerup', this.onPointerUp);
      this.lookTarget.removeEventListener('pointercancel', this.onPointerUp);
      this.lookTarget.removeEventListener('lostpointercapture', this.onPointerUp);
      this.lookTarget.removeEventListener('wheel', this.onWheel);
      this.lookTarget = null;
    }
    this.activePointers.clear();
    this.lastPinchDistance = null;
  }

  public setSettings(settings: ControlSettings): void {
    this.moveSensitivity = Math.max(0.5, Math.min(1.6, settings.moveSensitivity));
    this.cameraSensitivity = Math.max(0.4, Math.min(2.0, settings.cameraSensitivity));
  }

  public setJoystick(x: number, y: number): void {
    const rawLen = Math.hypot(x, y);
    if (rawLen < JOYSTICK_DEADZONE) {
      this.joyX = 0;
      this.joyY = 0;
      return;
    }
    // Remap past deadzone and apply gentle curved sensitivity scaling
    const norm = Math.min(1, (rawLen - JOYSTICK_DEADZONE) / (1 - JOYSTICK_DEADZONE));
    const curved = Math.pow(norm, 1.0 / Math.max(0.7, this.moveSensitivity * 0.95));
    const scaled = Math.min(1, curved * (0.72 + this.moveSensitivity * 0.28));
    this.joyX = (x / rawLen) * scaled;
    this.joyY = (y / rawLen) * scaled;
  }

  public setTouchRunHold(active: boolean): void {
    this.touchRunHold = active;
  }

  public setRunLocked(locked: boolean): void {
    this.runLocked = locked;
  }

  public triggerJump(): void {
    this.jumpQueued = true;
  }

  public triggerInteract(): void {
    this.interactQueued = true;
  }

  public triggerTalk(): void {
    this.talkQueued = true;
  }

  public setTouchThrottle(active: boolean): void {
    this.touchThrottle = active ? 1 : 0;
  }

  public setTouchBrake(active: boolean): void {
    this.touchBrake = active ? 1 : 0;
  }

  public setTouchSteerLeft(active: boolean): void {
    this.touchSteerLeft = active;
  }

  public setTouchSteerRight(active: boolean): void {
    this.touchSteerRight = active;
  }

  public queueZoom(deltaMeters: number): void {
    this.zoomDelta += deltaMeters;
  }

  public consumeState(dt: number): InputState {
    let keyX = 0;
    let keyY = 0;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) keyX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) keyX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) keyY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) keyY -= 1;

    // Keyboard camera orbit (Q / E) scaled with camera sensitivity
    let kbLookX = 0;
    if (this.keys.has('KeyQ')) kbLookX -= 1.85 * this.cameraSensitivity * dt;
    if (this.keys.has('KeyE')) kbLookX += 1.85 * this.cameraSensitivity * dt;

    // Keyboard zoom (+/- or Equal/Minus)
    let kbZoom = 0;
    if (this.keys.has('Equal') || this.keys.has('NumpadAdd')) kbZoom -= 5.2 * dt;
    if (this.keys.has('Minus') || this.keys.has('NumpadSubtract')) kbZoom += 5.2 * dt;

    const usingJoystick = Math.abs(this.joyX) > 0.01 || Math.abs(this.joyY) > 0.01;
    const moveX = usingJoystick ? this.joyX : keyX;
    const moveY = usingJoystick ? this.joyY : keyY;

    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const running = shiftHeld || this.touchRunHold || this.runLocked;

    // Combined driving controls (touch pedals/steer OR desktop WASD/Arrows)
    const throttle = Math.max(this.touchThrottle, keyY > 0 ? 1 : 0);
    const brake = Math.max(this.touchBrake, keyY < 0 ? 1 : 0);
    let steer = keyX;
    if (this.touchSteerLeft && !this.touchSteerRight) steer = -1;
    else if (this.touchSteerRight && !this.touchSteerLeft) steer = 1;

    const snapshot: InputState = {
      moveX,
      moveY,
      running,
      jumpQueued: this.jumpQueued,
      throttle,
      brake,
      steer,
      interactQueued: this.interactQueued,
      talkQueued: this.talkQueued,
      lookDeltaX: this.lookDeltaX + kbLookX,
      lookDeltaY: this.lookDeltaY,
      zoomDelta: this.zoomDelta + kbZoom,
    };

    this.jumpQueued = false;
    this.interactQueued = false;
    this.talkQueued = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.zoomDelta = 0;
    return snapshot;
  }
}
