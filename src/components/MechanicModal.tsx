import { useMemo, useRef, useState } from 'react';
import { Coins, Droplets, Fuel, ShieldCheck, Sparkles, Wrench, X } from 'lucide-react';
import type { RepairServiceQuotes } from '../game/vehicles/RepairManager';
import type { ShopTransactionResult } from '../game/types';

interface MechanicModalProps {
  vehicleId: string;
  vehicleName: string;
  coins: number;
  getQuotes: (vehicleId: string) => RepairServiceQuotes;
  onRepair: (vehicleId: string, txKey: string) => ShopTransactionResult;
  onWash: (vehicleId: string, txKey: string) => ShopTransactionResult;
  onService: (vehicleId: string, txKey: string) => ShopTransactionResult;
  onClose: () => void;
}

/**
 * Compact, mobile-first Android landscape Mechanic & Repair Shop Modal (Part 13).
 * Offers real Repair, Wash (with 3D sparkle effect), and Full Service bundle actions
 * using virtual coins only, with duplicate-transaction protection.
 */
export function MechanicModal({
  vehicleId,
  vehicleName,
  coins,
  getQuotes,
  onRepair,
  onWash,
  onService,
  onClose,
}: MechanicModalProps) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const txCounterRef = useRef(0);

  const quotes = useMemo(
    () => getQuotes(vehicleId),
    [getQuotes, vehicleId, feedback, coins],
  );

  const runAction = (kind: 'repair' | 'wash' | 'service') => {
    if (busy) return;
    setBusy(true);
    txCounterRef.current += 1;
    const txKey = `mech_${kind}_${vehicleId}_${Date.now()}_${txCounterRef.current}`;
    const res =
      kind === 'repair'
        ? onRepair(vehicleId, txKey)
        : kind === 'wash'
          ? onWash(vehicleId, txKey)
          : onService(vehicleId, txKey);
    setFeedback({ ok: res.ok, text: res.message });
    setBusy(false);
  };

  const hpColor =
    quotes.health >= 70
      ? 'bg-emerald-400'
      : quotes.health >= 35
        ? 'bg-amber-400'
        : 'bg-red-500';
  const stageLabel =
    quotes.health <= 0
      ? 'Disabled'
      : quotes.health < 45
        ? 'Smoking'
        : quotes.health < 78
          ? 'Scratched'
          : 'Pristine';

  return (
    <div
      className="safe-area-hud pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#080d13]/80"
      role="dialog"
      aria-modal="true"
      aria-label="Mechanic Repair Bay"
    >
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-cyan-300/40 bg-[#0d141c] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/15 bg-[#0f2229] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-600 text-white">
              <Wrench className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-wide leading-none text-white">
                MECHANIC BAY
              </h2>
              <p className="mt-0.5 text-[10px] text-cyan-200/80 truncate max-w-[180px]">
                {vehicleName} · {stageLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-md border border-amber-300/40 bg-amber-500/15 px-2 py-1 text-xs font-bold tabular-nums text-amber-200">
              <Coins className="h-3.5 w-3.5 text-amber-300" />
              <span>{coins}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close mechanic bay"
              className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-white/5 text-white/85 hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5">
          {/* Condition Meters */}
          <div className="grid grid-cols-3 gap-2 rounded-lg border border-white/12 bg-white/5 p-2.5 text-[10px]">
            <div>
              <div className="flex justify-between text-white/70">
                <span>Health</span>
                <span className="font-bold text-white tabular-nums">{quotes.health}%</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/15">
                <div className={`h-full ${hpColor}`} style={{ width: `${quotes.health}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-white/70">
                <span>Dirt</span>
                <span className="font-bold text-white tabular-nums">{quotes.dirt}%</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/15">
                <div className="h-full bg-amber-600" style={{ width: `${quotes.dirt}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-white/70">
                <span>Fuel</span>
                <span className="font-bold text-white tabular-nums">{quotes.fuel}%</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/15">
                <div
                  className={`h-full ${quotes.fuel <= 20 ? 'bg-red-500' : 'bg-sky-400'}`}
                  style={{ width: `${quotes.fuel}%` }}
                />
              </div>
            </div>
          </div>

          {/* Service Buttons: Repair, Wash, Full Service */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {/* Repair */}
            <button
              type="button"
              disabled={busy || quotes.repairCost <= 0}
              onClick={() => runAction('repair')}
              className={`cursor-pointer flex flex-col items-center justify-between gap-1 rounded-lg border p-2.5 text-center transition-colors ${
                quotes.repairCost <= 0
                  ? 'border-white/12 bg-white/5 text-white/40 cursor-default'
                  : coins < quotes.repairCost
                    ? 'border-red-400/40 bg-red-500/10 text-red-200 hover:bg-red-500/15'
                    : 'border-cyan-300/50 bg-cyan-500/15 text-white hover:bg-cyan-500/25 active:scale-95'
              }`}
            >
              <ShieldCheck className="h-5 w-5 text-cyan-300" />
              <div className="text-xs font-bold">Repair</div>
              <div className="text-[9px] text-white/65">Restore 100% HP</div>
              <div className="mt-0.5 rounded bg-black/30 px-2 py-0.5 text-[10px] font-bold tabular-nums text-amber-200">
                {quotes.repairCost <= 0 ? 'Healthy' : `${quotes.repairCost}c`}
              </div>
            </button>

            {/* Wash */}
            <button
              type="button"
              disabled={busy || quotes.washCost <= 0}
              onClick={() => runAction('wash')}
              className={`cursor-pointer flex flex-col items-center justify-between gap-1 rounded-lg border p-2.5 text-center transition-colors ${
                quotes.washCost <= 0
                  ? 'border-white/12 bg-white/5 text-white/40 cursor-default'
                  : coins < quotes.washCost
                    ? 'border-red-400/40 bg-red-500/10 text-red-200 hover:bg-red-500/15'
                    : 'border-sky-300/50 bg-sky-500/15 text-white hover:bg-sky-500/25 active:scale-95'
              }`}
            >
              <Droplets className="h-5 w-5 text-sky-300" />
              <div className="text-xs font-bold">Wash</div>
              <div className="text-[9px] text-white/65">Remove dust & grime</div>
              <div className="mt-0.5 rounded bg-black/30 px-2 py-0.5 text-[10px] font-bold tabular-nums text-amber-200">
                {quotes.washCost <= 0 ? 'Clean' : `${quotes.washCost}c`}
              </div>
            </button>

            {/* Full Service Bundle */}
            <button
              type="button"
              disabled={busy || quotes.serviceCost <= 0}
              onClick={() => runAction('service')}
              className={`cursor-pointer flex flex-col items-center justify-between gap-1 rounded-lg border p-2.5 text-center transition-colors ${
                quotes.serviceCost <= 0
                  ? 'border-white/12 bg-white/5 text-white/40 cursor-default'
                  : coins < quotes.serviceCost
                    ? 'border-red-400/40 bg-red-500/10 text-red-200 hover:bg-red-500/15'
                    : 'border-amber-300/60 bg-amber-500/18 text-white hover:bg-amber-500/28 active:scale-95'
              }`}
            >
              <Sparkles className="h-5 w-5 text-amber-300" />
              <div className="text-xs font-bold">Service</div>
              <div className="flex items-center gap-0.5 text-[9px] text-amber-100/80">
                <Fuel className="h-2.5 w-2.5" />
                <span>HP+Wash+25% Fuel</span>
              </div>
              <div className="mt-0.5 rounded bg-black/30 px-2 py-0.5 text-[10px] font-bold tabular-nums text-amber-200">
                {quotes.serviceCost <= 0 ? 'Done' : `${quotes.serviceCost}c`}
              </div>
            </button>
          </div>

          {/* Insufficient Balance / Success Feedback */}
          {feedback && (
            <div
              className={`rounded-md border px-2.5 py-1.5 text-[11px] font-semibold ${
                feedback.ok
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-red-400/40 bg-red-500/15 text-red-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer w-full rounded-lg border border-white/20 bg-white/10 py-2 text-xs font-bold text-white hover:bg-white/20"
          >
            Done · Return to Vehicle
          </button>
        </div>
      </div>
    </div>
  );
}
