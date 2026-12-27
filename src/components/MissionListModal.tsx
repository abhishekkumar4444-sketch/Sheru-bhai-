import { useState } from 'react';
import { Car, CheckCircle2, Coins, Lock, Play, RotateCcw, X } from 'lucide-react';
import type { MissionId, MissionListItem } from '../game/types';

interface MissionListModalProps {
  missions: MissionListItem[];
  coins: number;
  completedCount: number;
  totalCount: number;
  activeMissionId: MissionId | null;
  onStartMission: (id: MissionId) => void;
  onCancelActive: () => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function MissionListModal({
  missions,
  coins,
  completedCount,
  totalCount,
  activeMissionId,
  onStartMission,
  onCancelActive,
  onResetProgress,
  onClose,
}: MissionListModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="safe-area-hud pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#0a1017]/84">
      <div className="flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-amber-200/35 bg-[#0d141c]/96 text-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/12 px-3.5 py-2.5 sm:px-5 sm:py-3.5">
          <div>
            <h2 className="font-display text-xl font-extrabold leading-none tracking-wide text-amber-300 sm:text-3xl">
              Missions
            </h2>
            <p className="mt-1 text-[11px] font-medium text-white/70">
              {completedCount} of {totalCount} completed · Progress auto-saved
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-md border border-amber-300/45 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-200 tabular-nums">
              <Coins className="h-3.5 w-3.5 text-amber-300" />
              <span>{coins}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close missions list"
              className="cursor-pointer rounded-md border border-white/15 p-1.5 text-white/75 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mission Cards */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3.5 sm:px-5">
          {missions.map((m) => {
            const isLocked = m.status === 'locked';
            const isCompleted = m.status === 'completed';
            const isRunning = activeMissionId === m.id;
            const blockedByAnother = activeMissionId !== null && !isRunning;

            return (
              <div
                key={m.id}
                className={`rounded-lg border p-3 transition-colors ${
                  isLocked
                    ? 'border-white/10 bg-white/[0.03] opacity-70'
                    : isRunning
                      ? 'border-amber-300/80 bg-amber-500/10'
                      : isCompleted
                        ? 'border-emerald-400/40 bg-emerald-500/[0.07]'
                        : 'border-white/20 bg-white/[0.06]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-[#0d141c]"
                        style={{ backgroundColor: isLocked ? '#64748b' : isCompleted ? '#34d399' : m.markerColor }}
                      >
                        {isCompleted ? '✓' : m.shortCode}
                      </span>
                      <span className="font-display text-xl font-bold leading-none tracking-wide text-white">
                        {m.title}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          isLocked
                            ? 'bg-slate-700/80 text-slate-300'
                            : isRunning
                              ? 'bg-amber-400 text-[#0d141c]'
                              : isCompleted
                                ? 'bg-emerald-400/25 text-emerald-200'
                                : 'bg-sky-400/20 text-sky-200'
                        }`}
                      >
                        {isRunning ? 'Active' : m.status}
                      </span>
                      {m.vehicleRecommended && !isLocked && (
                        <Car className="h-3.5 w-3.5 text-sky-300" aria-label="Vehicle recommended" />
                      )}
                    </div>

                    <p className="mt-1.5 text-xs leading-snug text-slate-200/90">
                      {isLocked ? m.unlockRequirement : m.description}
                    </p>

                    <div className="mt-2 flex items-center gap-3 text-[11px] text-white/70">
                      <span className="flex items-center gap-1 font-semibold text-amber-200 tabular-nums">
                        <Coins className="h-3 w-3 text-amber-300" />
                        {isCompleted ? `+${Math.max(25, Math.round(m.rewardCoins * 0.25))} replay` : `+${m.rewardCoins}`}
                      </span>
                      <span className="truncate text-white/55">{m.subtitle}</span>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {isLocked ? (
                      <div className="flex h-9 w-9 items-center justify-center rounded-md border border-white/10 bg-black/25 text-slate-400">
                        <Lock className="h-4 w-4" />
                      </div>
                    ) : isRunning ? (
                      <button
                        type="button"
                        onClick={onCancelActive}
                        className="cursor-pointer rounded-md border border-red-300/60 bg-red-600/80 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
                      >
                        Stop
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={blockedByAnother}
                        onClick={() => onStartMission(m.id)}
                        className={`flex items-center gap-1 rounded-md px-3 py-2 text-xs font-bold text-white transition-colors ${
                          blockedByAnother
                            ? 'cursor-not-allowed bg-white/10 text-white/40'
                            : isCompleted
                              ? 'cursor-pointer border border-emerald-300/50 bg-emerald-600/75 hover:bg-emerald-500'
                              : 'cursor-pointer bg-[#e07136] hover:bg-[#ee7e43]'
                        }`}
                      >
                        {isCompleted ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Replay</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>Start</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/12 bg-black/25 px-4 py-3 text-xs sm:px-5">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="cursor-pointer flex items-center gap-1.5 text-white/55 hover:text-amber-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset saved progress</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-red-200">Clear coins &amp; unlocks?</span>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="cursor-pointer rounded bg-red-600 px-2 py-1 font-semibold text-white hover:bg-red-500"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="cursor-pointer rounded border border-white/20 px-2 py-1 text-white/80 hover:bg-white/10"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md border border-white/20 bg-white/10 px-3 py-1.5 font-semibold text-white hover:bg-white/20"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
