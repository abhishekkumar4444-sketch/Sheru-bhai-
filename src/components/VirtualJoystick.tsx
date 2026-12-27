import { useRef, useState } from 'react';

interface VirtualJoystickProps {
  onChange: (x: number, y: number) => void;
}

const PAD_RADIUS = 56;
const KNOB_MAX = 36;

export function VirtualJoystick({ onChange }: VirtualJoystickProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const centerRef = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const updateFromClient = (clientX: number, clientY: number) => {
    const dx = clientX - centerRef.current.x;
    const dy = clientY - centerRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, KNOB_MAX);
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;

    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnob({ x: kx, y: ky, active: true });

    // Normalize to [-1, 1]; invert Y so pushing up = forward (+1)
    onChange(kx / KNOB_MAX, -(ky / KNOB_MAX));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerId.current !== null) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    activePointerId.current = e.pointerId;
    centerRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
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
    activePointerId.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setKnob({ x: 0, y: 0, active: false });
    onChange(0, 0);
  };

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Movement joystick"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      className="relative touch-none select-none cursor-pointer flex items-center justify-center rounded-full border border-white/25 bg-[#0f1720]/55"
      style={{ width: PAD_RADIUS * 2, height: PAD_RADIUS * 2 }}
    >
      {/* Directional guide ticks */}
      <span className="pointer-events-none absolute top-2.5 h-1.5 w-1.5 rounded-full bg-white/40" />
      <span className="pointer-events-none absolute bottom-2.5 h-1.5 w-1.5 rounded-full bg-white/40" />
      <span className="pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full bg-white/40" />
      <span className="pointer-events-none absolute right-2.5 h-1.5 w-1.5 rounded-full bg-white/40" />

      {/* Inner thumb ring */}
      <div
        className={`pointer-events-none h-12 w-12 rounded-full border-2 transition-colors duration-100 ${
          knob.active
            ? 'bg-[#e27a3f]/90 border-[#ffd7b5] shadow-lg'
            : 'bg-white/20 border-white/55'
        }`}
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      />
    </div>
  );
}
