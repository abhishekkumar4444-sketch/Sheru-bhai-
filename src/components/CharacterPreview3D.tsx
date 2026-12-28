import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RotateCcw, RotateCw, ZoomIn, ZoomOut, RefreshCw } from 'lucide-react';
import { CharacterAnimator } from '../game/character/animator';
import { buildSheruCharacterRig, type SheruCharacterRig } from '../game/character/sheruModel';
import type { ResolvedCustomizationLoadout } from '../game/customization/CustomizationManager';

interface CharacterPreview3DProps {
  loadout: ResolvedCustomizationLoadout;
  focusPart?: 'full' | 'head' | 'shoes';
  hasPlaceholderGear?: boolean;
}

function createSoftShadowTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 58);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const DEFAULT_YAW = 0.28;
const DEFAULT_PITCH = 0.08;
const DEFAULT_DIST = 3.05;

/**
 * Lightweight self-contained 3D turntable preview for the White Lion Sheru Bhai.
 * Supports touch drag rotation, pinch-to-zoom, mouse wheel zoom, and crisp button controls.
 * Properly disposes all GPU resources and releases its WebGL context on unmount (Android safe).
 */
export function CharacterPreview3D({
  loadout,
  focusPart = 'full',
  hasPlaceholderGear = false,
}: CharacterPreview3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<SheruCharacterRig | null>(null);
  const orbitRef = useRef({
    yaw: DEFAULT_YAW,
    targetYaw: DEFAULT_YAW,
    pitch: DEFAULT_PITCH,
    targetPitch: DEFAULT_PITCH,
    dist: DEFAULT_DIST,
    targetDist: DEFAULT_DIST,
    lookY: 0.96,
    targetLookY: 0.96,
  });

  // Update camera framing gently when browsing head/shoes vs full body
  useEffect(() => {
    const o = orbitRef.current;
    if (focusPart === 'head') {
      o.targetLookY = 1.56;
      o.targetDist = 1.55;
      o.targetPitch = 0.05;
    } else if (focusPart === 'shoes') {
      o.targetLookY = 0.48;
      o.targetDist = 2.0;
      o.targetPitch = 0.22;
    } else {
      o.targetLookY = 0.96;
      o.targetDist = DEFAULT_DIST;
      o.targetPitch = DEFAULT_PITCH;
    }
  }, [focusPart]);

  // Apply real-time outfit/color/attachment updates without recreating WebGL scene
  useEffect(() => {
    if (rigRef.current) {
      rigRef.current.applyCustomization(loadout, 4);
    }
  }, [loadout]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111924);
    scene.fog = new THREE.Fog(0x111924, 5.5, 13);

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 30);

    // Three-point warm/cool studio lighting matching game look
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3b2f24, 1.05);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d6, 2.1);
    key.position.set(2.4, 4.2, 3.2);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 12;
    key.shadow.camera.left = -2;
    key.shadow.camera.right = 2;
    key.shadow.camera.top = 2.8;
    key.shadow.camera.bottom = -0.5;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rim.position.set(-2.6, 2.4, -2.5);
    scene.add(rim);

    // Circular wardrobe pedestal
    const pedestalGeo = new THREE.CylinderGeometry(0.95, 1.04, 0.12, 36);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x1c2735,
      roughness: 0.48,
      metalness: 0.28,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.06;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const ringGeo = new THREE.TorusGeometry(0.94, 0.014, 8, 48);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xe6b446,
      emissive: 0x996515,
      emissiveIntensity: 0.4,
      metalness: 0.85,
      roughness: 0.22,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.004;
    scene.add(ring);

    const floorGeo = new THREE.CircleGeometry(7, 32);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0e151f,
      roughness: 0.9,
      metalness: 0.04,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.125;
    floor.receiveShadow = true;
    scene.add(floor);

    const shadowTex = createSoftShadowTex();
    const rig = buildSheruCharacterRig(shadowTex);
    rigRef.current = rig;
    rig.applyCustomization(loadout, 4);
    scene.add(rig.root);

    const animator = new CharacterAnimator();

    const resize = () => {
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    // Touch / pointer orbit + pinch zoom
    const activePointers = new Map<number, { x: number; y: number }>();
    let lastPinchDist = 0;

    const onPointerDown = (e: PointerEvent) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      renderer.domElement.setPointerCapture(e.pointerId);
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const prev = activePointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1) {
        orbitRef.current.targetYaw -= dx * 0.012;
        orbitRef.current.targetPitch = THREE.MathUtils.clamp(
          orbitRef.current.targetPitch + dy * 0.006,
          -0.25,
          0.6,
        );
      } else if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist > 0) {
          orbitRef.current.targetDist = THREE.MathUtils.clamp(
            orbitRef.current.targetDist - (dist - lastPinchDist) * 0.008,
            1.25,
            4.2,
          );
        }
        lastPinchDist = dist;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) lastPinchDist = 0;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbitRef.current.targetDist = THREE.MathUtils.clamp(
        orbitRef.current.targetDist + e.deltaY * 0.0022,
        1.25,
        4.2,
      );
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    let raf = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const o = orbitRef.current;
      o.yaw = THREE.MathUtils.damp(o.yaw, o.targetYaw, 10, dt);
      o.pitch = THREE.MathUtils.damp(o.pitch, o.targetPitch, 10, dt);
      o.dist = THREE.MathUtils.damp(o.dist, o.targetDist, 10, dt);
      o.lookY = THREE.MathUtils.damp(o.lookY, o.targetLookY, 10, dt);

      const cosP = Math.cos(o.pitch);
      camera.position.set(
        Math.sin(o.yaw) * o.dist * cosP,
        o.lookY + Math.sin(o.pitch) * o.dist,
        Math.cos(o.yaw) * o.dist * cosP,
      );
      camera.lookAt(0, o.lookY, 0);

      animator.update(rig, {
        dt,
        speedRatio: 0,
        isMoving: false,
        isRunning: false,
        isGrounded: true,
        velocityY: 0,
        justLanded: false,
      });

      renderer.render(scene, camera);
    };

    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      rig.dispose();
      rigRef.current = null;
      shadowTex.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      host.removeChild(renderer.domElement);
    };
    // Intentionally mount WebGL scene once; loadout updates apply via ref effect above
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rotateBy = (delta: number) => {
    orbitRef.current.targetYaw += delta;
  };
  const zoomBy = (delta: number) => {
    orbitRef.current.targetDist = THREE.MathUtils.clamp(
      orbitRef.current.targetDist + delta,
      1.25,
      4.2,
    );
  };
  const resetCamera = () => {
    orbitRef.current.targetYaw = DEFAULT_YAW;
    orbitRef.current.targetPitch = DEFAULT_PITCH;
    orbitRef.current.targetDist = DEFAULT_DIST;
    orbitRef.current.targetLookY = 0.96;
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-lg border border-amber-300/30 bg-[#0d141d]">
      <div ref={hostRef} className="min-h-0 flex-1 cursor-grab active:cursor-grabbing" />

      {/* Minimal Top Badge */}
      <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-1.5">
        <span className="rounded bg-black/70 px-2 py-0.5 text-[9px] font-bold tracking-wider text-amber-200">
          3D PREVIEW · DRAG TO SPIN
        </span>
        {hasPlaceholderGear && (
          <span className="rounded border border-sky-300/40 bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-sky-100">
            PLACEHOLDER 3D
          </span>
        )}
      </div>

      {/* Touch-Friendly Rotate / Zoom / Reset Controls */}
      <div className="absolute right-2 bottom-2 left-2 flex items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => rotateBy(-Math.PI / 4)}
          aria-label="Rotate left"
          className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-[#0d141c]/90 text-white hover:bg-white/20 active:scale-95"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => rotateBy(Math.PI / 4)}
          aria-label="Rotate right"
          className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-[#0d141c]/90 text-white hover:bg-white/20 active:scale-95"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(-0.45)}
          aria-label="Zoom in"
          className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-[#0d141c]/90 text-white hover:bg-white/20 active:scale-95"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(0.45)}
          aria-label="Zoom out"
          className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-[#0d141c]/90 text-white hover:bg-white/20 active:scale-95"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={resetCamera}
          aria-label="Reset camera"
          className="cursor-pointer flex h-8 items-center gap-1 rounded-md border border-amber-300/45 bg-[#0d141c]/90 px-2 text-[10px] font-bold text-amber-200 hover:bg-amber-500/20 active:scale-95"
        >
          <RefreshCw className="h-3 w-3" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
}
