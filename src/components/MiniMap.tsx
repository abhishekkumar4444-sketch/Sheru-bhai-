import { useEffect, useRef } from 'react';
import type { HudSnapshot, MinimapData } from '../game/types';

interface MiniMapProps {
  data: MinimapData | null;
  hud: HudSnapshot;
}

const SIZE = 128;

export function MiniMap({ data, hud }: MiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const half = SIZE / 2;
    const scale = (SIZE - 10) / (data.worldHalfSize * 2);

    const toX = (wx: number) => half + wx * scale;
    const toY = (wz: number) => half + wz * scale;

    ctx.clearRect(0, 0, SIZE, SIZE);

    // Base ground tint
    ctx.fillStyle = '#202d25';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Outer playable border frame
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(5, 5, SIZE - 10, SIZE - 10);

    // Connected roads (Central Cross, Inner Ring, Outer Ring)
    ctx.fillStyle = '#47505a';
    data.roads.forEach((r) => {
      const rw = Math.max(1.5, r.width * scale);
      const rd = Math.max(1.5, r.depth * scale);
      ctx.fillRect(toX(r.x) - rw / 2, toY(r.z) - rd / 2, rw, rd);
    });

    // Central roundabout
    ctx.fillStyle = '#47505a';
    ctx.beginPath();
    ctx.arc(half, half, (data.roundaboutRadius + 4) * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#bfa67e';
    ctx.beginPath();
    ctx.arc(half, half, Math.max(2, data.roundaboutRadius * scale * 0.72), 0, Math.PI * 2);
    ctx.fill();

    // Buildings & park/district footprints
    data.buildings.forEach((b) => {
      ctx.fillStyle = b.color;
      const bw = Math.max(2, b.width * scale);
      const bd = Math.max(2, b.depth * scale);
      ctx.fillRect(toX(b.x) - bw / 2, toY(b.z) - bd / 2, bw, bd);
    });

    // Nearby parked & AI traffic cars
    hud.minimapTraffic.forEach((tc) => {
      const tx = toX(tc.x);
      const ty = toY(tc.z);
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(Math.atan2(Math.cos(tc.yaw), Math.sin(tc.yaw)));
      ctx.fillStyle = tc.parked ? '#94a3b8' : '#38bdf8';
      ctx.fillRect(-2.4, -1.3, 4.8, 2.6);
      ctx.restore();
    });

    // Nearby pedestrian NPCs
    ctx.fillStyle = '#fde68a';
    hud.minimapNpcs.forEach((npc) => {
      ctx.beginPath();
      ctx.arc(toX(npc.x), toY(npc.z), 1.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Roaming collectible coins (small bright gold dots during free roam)
    if (hud.mission.phase === 'idle' && hud.minimapCoins.length > 0) {
      hud.minimapCoins.forEach((coin) => {
        const cx = toX(coin.x);
        const cy = toY(coin.z);
        ctx.fillStyle = '#0e151d';
        ctx.beginPath();
        ctx.arc(cx, cy, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(cx, cy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Landmark pins (H Safe House, K Park, M Market, P Petrol, G Garage, S Shop, R Residential)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 7.5px sans-serif';
    data.landmarks.forEach((lm) => {
      const lx = toX(lm.x);
      const ly = toY(lm.z);
      ctx.fillStyle = '#0e151d';
      ctx.beginPath();
      ctx.arc(lx, ly, 5.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.arc(lx, ly, 4.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0d141b';
      ctx.fillText(lm.code, lx, ly + 0.4);
    });

    // Unlocked mission start markers (1-5) when roaming freely
    if (hud.mission.phase === 'idle') {
      hud.mission.minimapMarkers.forEach((mm) => {
        const mx = toX(mm.x);
        const my = toY(mm.z);
        ctx.fillStyle = '#0e151d';
        ctx.beginPath();
        ctx.arc(mx, my, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = mm.color;
        ctx.beginPath();
        ctx.arc(mx, my, 4.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0d141b';
        ctx.fillText(mm.status === 'completed' ? '✓' : mm.shortCode, mx, my + 0.5);
      });
    } else if (hud.mission.phase === 'active') {
      // Active mission targets: checkpoints, pickup parcel, drop-off beacon, or gold coins
      hud.mission.minimapTargets.forEach((t) => {
        const tx = toX(t.x);
        const ty = toY(t.z);
        if (t.kind === 'coin') {
          ctx.fillStyle = '#0e151d';
          ctx.beginPath();
          ctx.arc(tx, ty, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = t.color;
          ctx.beginPath();
          ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#0e151d';
          ctx.beginPath();
          ctx.arc(tx, ty, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = t.color;
          ctx.beginPath();
          ctx.arc(tx, ty, 4.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0d141b';
          ctx.fillText(t.kind === 'pickup' ? 'B' : t.kind === 'dropoff' ? 'D' : '◆', tx, ty + 0.4);
        }
      });
    }

    // Active police chase units (officer & patrol cruisers)
    hud.mission.minimapUnits.forEach((pu) => {
      const px = toX(pu.x);
      const py = toY(pu.z);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.atan2(Math.cos(pu.yaw), Math.sin(pu.yaw)));
      if (pu.isCar) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-3.6, -2.1, 3.6, 4.2);
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(0, -2.1, 3.6, 4.2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-3.6, -2.1, 7.2, 4.2);
      } else {
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    });

    // Live parked/driven vehicles (Car = crimson, Bike = saffron orange)
    hud.vehicles.forEach((v) => {
      const vx = toX(v.x);
      const vy = toY(v.z);
      ctx.save();
      ctx.translate(vx, vy);
      ctx.rotate(Math.atan2(Math.cos(v.yaw), Math.sin(v.yaw)));
      if (v.kind === 'car') {
        ctx.fillStyle = '#e04238';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.fillRect(-3.6, -2.1, 7.2, 4.2);
        ctx.strokeRect(-3.6, -2.1, 7.2, 4.2);
      } else {
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.fillRect(-2.8, -1.3, 5.6, 2.6);
        ctx.strokeRect(-2.8, -1.3, 5.6, 2.6);
      }
      ctx.restore();
    });

    // Player camera cone
    const px = toX(hud.playerX);
    const py = toY(hud.playerZ);
    const lookX = -Math.sin(hud.cameraYaw);
    const lookZ = -Math.cos(hud.cameraYaw);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(lookZ, lookX));
    ctx.fillStyle = 'rgba(232, 132, 62, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 15, -0.55, 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Smartphone GPS navigation route line & pin
    if (hud.phoneDestination) {
      const pxNav = toX(hud.playerX);
      const pyNav = toY(hud.playerZ);
      const dxNav = toX(hud.phoneDestination.x);
      const dyNav = toY(hud.phoneDestination.z);
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 2.5]);
      ctx.beginPath();
      ctx.moveTo(pxNav, pyNav);
      ctx.lineTo(dxNav, dyNav);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#0e151d';
      ctx.beginPath();
      ctx.arc(dxNav, dyNav, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(dxNav, dyNav, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player directional marker (Sheru Bhai)
    const dirX = Math.sin(hud.playerYaw);
    const dirZ = Math.cos(hud.playerYaw);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(dirZ, dirX));
    ctx.fillStyle = '#e87d3e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(6.2, 0);
    ctx.lineTo(-4.2, -4);
    ctx.lineTo(-4.2, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [data, hud]);

  return (
    <div className="relative overflow-hidden rounded-lg border border-white/20 bg-[#101820]/85 shadow-lg">
      <canvas
        ref={canvasRef}
        width={SIZE}
        height={SIZE}
        className="minimap-canvas block"
      />
      <span className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-bold tracking-wider text-white/85">
        N
      </span>
    </div>
  );
}
