import { useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Coins, Fuel, X } from 'lucide-react';
import type { FuelQuote } from '../game/vehicles/FuelManager';
import type { ShopTransactionResult } from '../game/types';

interface PetrolPumpModalProps {
  vehicleId: string;
  vehicleName: string;
  coins: number;
  getQuote: (vehicleId: string, liters: number) => FuelQuote;
  onRefuel: (vehicleId: string, liters: number, txKey: string) => ShopTransactionResult;
  onClose: () => void;
}

/**
 * Compact, mobile-first Android landscape Petrol Pump Refuel Modal (Part 13).
 * Features preset/slider liter selector, live coin cost calculation, and
 * two-step Refuel -> Confirm / Cancel flow to prevent accidental/duplicate purchases.
 */
export function PetrolPumpModal({
  vehicleId,
  vehicleName,
  coins,
  getQuote,
  onRefuel,
  onClose,
}: PetrolPumpModalProps) {
  const initialQuote = getQuote(vehicleId, 999);
  const [selectedLiters, setSelectedLiters] = useState<number>(
    Math.max(1, Math.min(10, Math.ceil(initialQuote.missingLiters || 10))),
  );
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const txCounterRef = useRef(0);

  const quote = useMemo(
    () => getQuote(vehicleId, selectedLiters),
    [getQuote, vehicleId, selectedLiters, feedback],
  );

  const maxMissing = Math.max(0, Math.ceil(quote.missingLiters * 10) / 10);
  const isFull = quote.missingLiters <= 0.05;
  const canAfford = coins >= quote.cost;

  const fuelColor =
    quote.currentPercent <= 20
      ? 'bg-red-500'
      : quote.currentPercent <= 45
        ? 'bg-amber-400'
        : 'bg-emerald-400';

  const handleConfirmRefuel = () => {
    if (busy || isFull) return;
    if (!canAfford) {
      setFeedback({
        ok: false,
        text: `Insufficient coins! Need ${quote.cost - coins} more coins.`,
      });
      setConfirming(false);
      return;
    }
    setBusy(true);
    txCounterRef.current += 1;
    const txKey = `fuel_${vehicleId}_${Date.now()}_${txCounterRef.current}`;
    const res = onRefuel(vehicleId, quote.addedLiters, txKey);
    setFeedback({ ok: res.ok, text: res.message });
    setConfirming(false);
    setBusy(false);
  };

  return (
    <div
      className="safe-area-hud pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#080d13]/80"
      role="dialog"
      aria-modal="true"
      aria-label="Petrol Station Refuel"
    >
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-amber-300/40 bg-[#0d141c] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/15 bg-[#201312] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-600 text-amber-100">
              <Fuel className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-wide leading-none text-white">
                PETROL STATION
              </h2>
              <p className="mt-0.5 text-[10px] text-white/70 truncate max-w-[180px]">
                {vehicleName} · 2 coins / L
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
              aria-label="Close petrol station"
              className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-white/5 text-white/85 hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5">
          {/* Current Fuel Gauge */}
          <div className="rounded-lg border border-white/12 bg-white/5 p-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-white/75">Current Tank</span>
              <span className="font-bold tabular-nums text-white">
                {quote.currentLiters}L / {quote.tankLiters}L ({quote.currentPercent}%)
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className={`h-full transition-[width] duration-200 ${fuelColor}`}
                style={{ width: `${quote.currentPercent}%` }}
              />
            </div>
          </div>

          {/* Fuel Amount Selector */}
          {!isFull ? (
            <div className="rounded-lg border border-white/12 bg-white/5 p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-white/75">Select Fuel Amount</span>
                <span className="font-bold tabular-nums text-amber-200">
                  +{quote.addedLiters}L → {quote.nextPercent}%
                </span>
              </div>

              <input
                type="range"
                min={1}
                max={Math.max(1, Math.ceil(maxMissing))}
                step={1}
                value={Math.min(Math.max(1, Math.ceil(maxMissing)), Math.max(1, selectedLiters))}
                onChange={(e) => {
                  setSelectedLiters(Number(e.target.value));
                  setConfirming(false);
                }}
                aria-label="Fuel amount in liters"
                className="w-full accent-amber-400 cursor-pointer"
              />

              <div className="grid grid-cols-4 gap-1.5">
                {[5, 10, 20].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setSelectedLiters(Math.min(maxMissing, amt));
                      setConfirming(false);
                    }}
                    className={`cursor-pointer rounded border py-1.5 text-[11px] font-bold transition-colors ${
                      Math.abs(quote.addedLiters - Math.min(maxMissing, amt)) < 0.6
                        ? 'border-amber-300 bg-amber-500/25 text-amber-100'
                        : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/12'
                    }`}
                  >
                    +{amt}L
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedLiters(quote.missingLiters);
                    setConfirming(false);
                  }}
                  className={`cursor-pointer rounded border py-1.5 text-[11px] font-bold transition-colors ${
                    Math.abs(quote.addedLiters - quote.missingLiters) < 0.2
                      ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100'
                      : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/12'
                  }`}
                >
                  Full
                </button>
              </div>

              {/* Cost Summary */}
              <div className="flex items-center justify-between border-t border-white/10 pt-2 text-xs">
                <span className="text-white/70">Total Cost (virtual coins)</span>
                <span
                  className={`font-bold tabular-nums ${
                    canAfford ? 'text-amber-300' : 'text-red-400'
                  }`}
                >
                  {quote.cost} coins
                </span>
              </div>
              {!canAfford && (
                <p className="flex items-center gap-1 text-[10px] font-semibold text-red-300">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  Insufficient coins (need {quote.cost - coins} more). Lower the amount or earn coins!
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-3 py-3 text-xs font-semibold text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Tank is already at 100% — ready to cruise!
            </div>
          )}

          {/* Feedback banner */}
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

          {/* Action Buttons: Refuel -> Confirm / Cancel */}
          {confirming && !isFull ? (
            <div className="rounded-lg border border-amber-300/45 bg-amber-500/10 p-2.5 space-y-2">
              <p className="text-center text-[11px] font-semibold text-amber-100">
                Confirm refueling +{quote.addedLiters}L for{' '}
                <span className="font-bold text-amber-300">{quote.cost} coins</span>?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="cursor-pointer rounded-lg border border-white/25 bg-white/10 py-2 text-xs font-bold text-white hover:bg-white/20"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy || !canAfford}
                  onClick={handleConfirmRefuel}
                  className="cursor-pointer rounded-lg bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Confirm
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-lg border border-white/20 bg-white/8 py-2 text-xs font-bold text-white hover:bg-white/16"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isFull || !canAfford || busy}
                onClick={() => {
                  setFeedback(null);
                  setConfirming(true);
                }}
                className="cursor-pointer rounded-lg bg-[#c8322b] py-2 text-xs font-bold text-white hover:bg-[#e03e36] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isFull ? 'Tank Full' : 'Refuel'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
