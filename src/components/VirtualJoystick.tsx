import { useEffect, useRef, useState } from 'react';

interface VirtualJoystickProps {
  onChange: (x: number, y: number) => void;
}

export function VirtualJoystick({ onChange }: VirtualJoystickProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const centerRef = useRef({ x: 0, y: 0 });
  const maxTravelRef = useRef(30);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const updateFromClient = (clientX: number, clientY: number) => {
    const maxTravel = maxTravelRef.current;
    const dx = clientX - centerRef.current.x;
    const dy = clientY - centerRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxTravel);
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;

    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnob({ x: kx, y: ky, active: true });

    // Normalize to [-1, 1]; invert Y so pushing up = forward (+1)
    onChangeRef.current(kx / maxTravel, -(ky / maxTravel));
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onChangeRef.current(0, 0);
  };

  // Window-level fallback ensures thumb dragging outside the pad still moves
  // and releasing anywhere always resets the stick on Android WebView.
  useEffect(() => {
    const onWindowPointerMove = (e: PointerEvent) => {
      if (activePointerId.current !== e.pointerId) return;
      updateFromClient(e.clientX, e.clientY);
    };
    const onWindowPointerEnd = (e: PointerEvent) => {
      if (activePointerId.current !== e.pointerId) return;
      resetStick();
    };
    window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', onWindowPointerEnd);
    window.addEventListener('pointercancel', onWindowPointerEnd);
    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerId.current !== null) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    activePointerId.current = e.pointerId;
    maxTravelRef.current = Math.max(18, Math.min(rect.width, rect.height) * 0.32);
    centerRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Window listeners act as fallback when pointer capture is unavailable
    }
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const release = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore already-released pointers
    }
    resetStick();
  };

  return (
    <div
      className="touch-none select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        ref={containerRef}
        role="application"
        aria-label="Movement joystick"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        className="joystick-pad relative touch-none select-none cursor-pointer flex items-center justify-center rounded-full border-2 border-white/30 bg-[#0f1720]/58"
      >
        {/* Directional guide ticks */}
        <span className="pointer-events-none absolute top-1.5 h-1 w-1 rounded-full bg-white/45" />
        <span className="pointer-events-none absolute bottom-1.5 h-1 w-1 rounded-full bg-white/45" />
        <span className="pointer-events-none absolute left-1.5 h-1 w-1 rounded-full bg-white/45" />
        <span className="pointer-events-none absolute right-1.5 h-1 w-1 rounded-full bg-white/45" />

        {/* Inner thumb ring */}
        <div
          className={`joystick-knob pointer-events-none rounded-full border-2 transition-colors duration-100 ${
            knob.active
              ? 'bg-[#e27a3f]/92 border-[#ffd7b5] shadow-lg'
              : 'bg-white/24 border-white/65'
          }`}
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        />
      </div>
    </div>
  );
}
