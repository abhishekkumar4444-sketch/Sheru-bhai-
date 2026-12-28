import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bike,
  Car,
  CheckCircle2,
  Coins,
  Shirt,
  ShoppingBag,
  Wrench,
} from 'lucide-react';
import { OUTFIT_CATALOG, VEHICLE_CATALOG } from '../game/economy/catalog';
import type { EconomyHudState, ShopTab, ShopTransactionResult } from '../game/types';

interface GarageShopModalProps {
  initialTab: ShopTab;
  economy: EconomyHudState;
  onBuyVehicle: (id: string) => ShopTransactionResult;
  onSelectSpawnVehicle: (id: string) => ShopTransactionResult;
  onRepairVehicle: (id: string) => ShopTransactionResult;
  onBuyOutfit: (id: string) => ShopTransactionResult;
  onSelectOutfit: (id: string) => ShopTransactionResult;
  onOpenCustomization?: () => void;
  onClose: () => void;
}

function RatingBars({ value, max = 5 }: { value: number; max?: number }) {
  return (
    <div className="flex items-center gap-0.5" aria-hidden="true">
      {Array.from({ length: max }).map((_, idx) => (
        <span
          key={idx}
          className={`h-1.5 w-3 rounded-sm ${
            idx < value ? 'bg-amber-400' : 'bg-white/15'
          }`}
        />
      ))}
    </div>
  );
}

/**
 * Mobile-first, landscape-safe Garage, Vehicle Shop & Outfit Shop interface.
 * Uses virtual in-game coins only; displays inline confirmation & insufficient-balance banners.
 */
export function GarageShopModal({
  initialTab,
  economy,
  onBuyVehicle,
  onSelectSpawnVehicle,
  onRepairVehicle,
  onBuyOutfit,
  onSelectOutfit,
  onOpenCustomization,
  onClose,
}: GarageShopModalProps) {
  const [tab, setTab] = useState<ShopTab>(initialTab);
  const [vehicleFilter, setVehicleFilter] = useState<'all' | 'car' | 'bike'>('all');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setTab(initialTab);
    setFeedback(null);
  }, [initialTab]);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 3200);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const applyResult = (res: ShopTransactionResult) => {
    setFeedback({ ok: res.ok, text: res.message });
  };

  const ownedVehicles = VEHICLE_CATALOG.filter((v) => economy.ownedVehicleIds.includes(v.id));
  const shopVehicles = VEHICLE_CATALOG.filter((v) =>
    vehicleFilter === 'all' ? true : v.kind === vehicleFilter,
  );

  const getRepairCost = (id: string): number => {
    const hp = economy.vehicleHealth[id] ?? 100;
    const missing = Math.max(0, 100 - hp);
    return missing <= 0 ? 0 : Math.max(15, Math.ceil(missing * 0.8));
  };

  return (
    <div
      className="safe-area-hud pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#090f16]/86"
      role="dialog"
      aria-modal="true"
      aria-label="Garage and Shop"
    >
      <div className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-amber-300/45 bg-[#0d141c]/98 text-white shadow-2xl">
        {/* Compact Header: Back | Title + Tabs | Coin Balance */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 px-3 py-2 sm:px-4 sm:py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer flex h-9 items-center gap-1 rounded-md border border-white/25 bg-white/10 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <div className="leading-tight">
              <h2 className="font-display text-lg font-extrabold tracking-wide text-amber-200 sm:text-2xl">
                {tab === 'garage'
                  ? 'BHAI GARAGE'
                  : tab === 'vehicles'
                    ? 'VEHICLE SHOP'
                    : 'STYLE SHOP'}
              </h2>
              <p className="hidden text-[10px] text-white/60 sm:block">
                Virtual coins only · Saved on device · {economy.collectedCoinsCount}/{economy.totalRoamCoins} city coins found
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex h-9 items-center gap-1.5 rounded-md border border-amber-300/55 bg-amber-500/15 px-3 text-sm font-bold tabular-nums text-amber-200">
              <Coins className="h-4 w-4 text-amber-300" />
              <span>{economy.coins}</span>
            </div>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center gap-1.5 border-b border-white/10 bg-[#0a1017] px-3 py-1.5 sm:px-4">
          <button
            type="button"
            onClick={() => setTab('garage')}
            className={`cursor-pointer flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-bold transition-colors sm:flex-none sm:px-4 ${
              tab === 'garage'
                ? 'bg-[#e07136] text-white'
                : 'bg-white/5 text-white/75 hover:bg-white/12 hover:text-white'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Garage ({ownedVehicles.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('vehicles')}
            className={`cursor-pointer flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-bold transition-colors sm:flex-none sm:px-4 ${
              tab === 'vehicles'
                ? 'bg-[#e07136] text-white'
                : 'bg-white/5 text-white/75 hover:bg-white/12 hover:text-white'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Vehicles</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('outfits')}
            className={`cursor-pointer flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-bold transition-colors sm:flex-none sm:px-4 ${
              tab === 'outfits'
                ? 'bg-[#e07136] text-white'
                : 'bg-white/5 text-white/75 hover:bg-white/12 hover:text-white'
            }`}
          >
            <Shirt className="h-3.5 w-3.5" />
            <span>Outfits</span>
          </button>
        </div>

        {/* Purchase Confirmation / Insufficient Balance Banner */}
        {feedback && (
          <div
            role="status"
            className={`mx-3 mt-2 flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold sm:mx-4 ${
              feedback.ok
                ? 'border-emerald-400/55 bg-emerald-500/18 text-emerald-100'
                : 'border-red-400/55 bg-red-500/18 text-red-100'
            }`}
          >
            {feedback.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-300" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5 sm:px-4 sm:py-3">
          {/* --- GARAGE TAB (Owned Vehicles + Spawn at Garage + Coin Repair) --- */}
          {tab === 'garage' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ownedVehicles.map((v) => {
                const isSelected =
                  v.kind === 'car'
                    ? economy.selectedCarId === v.id
                    : economy.selectedBikeId === v.id;
                const hp = economy.vehicleHealth[v.id] ?? 100;
                const fuelPct = economy.vehicleFuel[v.id] ?? 100;
                const repairCost = getRepairCost(v.id);
                const hpColor =
                  hp >= 75 ? 'bg-emerald-400' : hp >= 40 ? 'bg-amber-400' : 'bg-red-500';
                const fuelBarColor =
                  fuelPct <= 20 ? 'bg-red-500' : fuelPct <= 45 ? 'bg-amber-400' : 'bg-sky-400';

                return (
                  <div
                    key={v.id}
                    className={`flex flex-col justify-between gap-2 rounded-lg border p-3 ${
                      isSelected
                        ? 'border-sky-400/75 bg-sky-500/10'
                        : 'border-white/14 bg-white/5'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/25"
                          style={{ backgroundColor: v.swatchHex }}
                        >
                          {v.kind === 'car' ? (
                            <Car className="h-5 w-5 text-white drop-shadow" />
                          ) : (
                            <Bike className="h-5 w-5 text-white drop-shadow" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold text-white">{v.name}</span>
                            {isSelected && (
                              <span className="rounded bg-sky-400/25 px-1.5 py-0.5 text-[10px] font-bold uppercase text-sky-200">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] uppercase tracking-wide text-white/55">
                            {v.kind === 'car' ? 'Car' : 'Bike'} · Spawn at Garage (G)
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Durability & Fuel Bars */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-white/70">Health</span>
                          <span className="font-bold tabular-nums text-white">{hp}%</span>
                        </div>
                        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/12">
                          <div
                            className={`h-full transition-[width] duration-200 ${hpColor}`}
                            style={{ width: `${hp}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-white/70">Fuel</span>
                          <span className={`font-bold tabular-nums ${fuelPct <= 20 ? 'text-red-300' : 'text-white'}`}>
                            {fuelPct}%
                          </span>
                        </div>
                        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/12">
                          <div
                            className={`h-full transition-[width] duration-200 ${fuelBarColor}`}
                            style={{ width: `${fuelPct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => applyResult(onSelectSpawnVehicle(v.id))}
                        className={`cursor-pointer flex-1 rounded-md px-3 py-2 text-xs font-bold transition-colors active:scale-[0.98] ${
                          isSelected
                            ? 'border border-sky-300/60 bg-sky-500/25 text-sky-100 hover:bg-sky-500/35'
                            : 'bg-[#e07136] text-white hover:bg-[#ee7e43]'
                        }`}
                      >
                        {isSelected ? 'Respawn at Garage' : 'Select & Spawn'}
                      </button>

                      <button
                        type="button"
                        disabled={repairCost <= 0}
                        onClick={() => applyResult(onRepairVehicle(v.id))}
                        className={`flex items-center gap-1 rounded-md border px-2.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                          repairCost <= 0
                            ? 'cursor-default border-white/12 bg-white/5 text-white/40'
                            : 'cursor-pointer border-amber-300/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 active:scale-[0.98]'
                        }`}
                      >
                        <Wrench className="h-3.5 w-3.5" />
                        <span>{repairCost <= 0 ? '100%' : `${repairCost}c`}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* --- VEHICLE SHOP TAB --- */}
          {tab === 'vehicles' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-1.5">
                {(['all', 'car', 'bike'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setVehicleFilter(f)}
                    className={`cursor-pointer rounded-md border px-3 py-1 text-[11px] font-semibold capitalize transition-colors ${
                      vehicleFilter === f
                        ? 'border-amber-200 bg-amber-500/20 text-amber-100'
                        : 'border-white/15 bg-white/5 text-white/70 hover:bg-white/10'
                    }`}
                  >
                    {f === 'all' ? 'All Rides' : f === 'car' ? 'Cars' : 'Bikes'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {shopVehicles.map((v) => {
                  const owned = economy.ownedVehicleIds.includes(v.id);
                  const isSelected =
                    v.kind === 'car'
                      ? economy.selectedCarId === v.id
                      : economy.selectedBikeId === v.id;
                  const canAfford = economy.coins >= v.price;

                  return (
                    <div
                      key={v.id}
                      className={`flex flex-col justify-between gap-2 rounded-lg border p-3 ${
                        owned
                          ? 'border-emerald-400/35 bg-emerald-500/8'
                          : 'border-white/14 bg-white/5'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2"
                            style={{
                              backgroundColor: v.swatchHex,
                              borderColor: v.accentSwatchHex,
                            }}
                          >
                            {v.kind === 'car' ? (
                              <Car className="h-5 w-5 text-white drop-shadow" />
                            ) : (
                              <Bike className="h-5 w-5 text-white drop-shadow" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-white">{v.name}</div>
                            <div className="text-[11px] text-white/60">{v.tagline}</div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 text-[10px] uppercase tracking-wider text-white/60">
                        <div className="flex items-center gap-1.5">
                          <span>Speed</span>
                          <RatingBars value={v.topSpeedRating} />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span>Handle</span>
                          <RatingBars value={v.handlingRating} />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-1 text-xs font-bold tabular-nums text-amber-300">
                          {owned ? (
                            <span className="text-emerald-300">Owned</span>
                          ) : (
                            <>
                              <Coins className="h-3.5 w-3.5" />
                              <span>{v.price}</span>
                            </>
                          )}
                        </div>

                        {owned ? (
                          <button
                            type="button"
                            onClick={() => applyResult(onSelectSpawnVehicle(v.id))}
                            className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-bold transition-colors active:scale-[0.98] ${
                              isSelected
                                ? 'border border-sky-300/60 bg-sky-500/25 text-sky-100'
                                : 'bg-emerald-600 text-white hover:bg-emerald-500'
                            }`}
                          >
                            {isSelected ? 'Spawn at Garage' : 'Select'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => applyResult(onBuyVehicle(v.id))}
                            className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-bold transition-colors active:scale-[0.98] ${
                              canAfford
                                ? 'bg-[#e07136] text-white hover:bg-[#ee7e43]'
                                : 'border border-red-400/45 bg-red-500/18 text-red-200 hover:bg-red-500/28'
                            }`}
                          >
                            Buy
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* --- CHARACTER OUTFIT SHOP TAB --- */}
          {tab === 'outfits' && (
            <div className="flex flex-col gap-2.5">
              {onOpenCustomization && (
                <button
                  type="button"
                  onClick={onOpenCustomization}
                  className="cursor-pointer flex w-full items-center justify-between gap-3 rounded-lg border border-amber-300/60 bg-gradient-to-r from-[#e07136]/35 via-pink-600/25 to-amber-500/20 px-3.5 py-2.5 text-left transition-colors hover:border-amber-200 hover:from-[#e07136]/50"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e07136] text-white shadow">
                      <Shirt className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold tracking-wide text-amber-100 sm:text-sm">
                        OPEN 3D CHARACTER CUSTOMIZATION
                      </div>
                      <div className="text-[10px] text-white/75">
                        Customize shirts, hoodies, pants, shoes, sunglasses, chains, mane &amp; colors with live 3D spin
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-amber-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950">
                    Customize
                  </span>
                </button>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {OUTFIT_CATALOG.map((outfit) => {
                const owned = economy.ownedOutfitIds.includes(outfit.id);
                const equipped = economy.selectedOutfitId === outfit.id;
                const canAfford = economy.coins >= outfit.price;

                return (
                  <div
                    key={outfit.id}
                    className={`flex flex-col justify-between gap-2 rounded-lg border p-3 ${
                      equipped
                        ? 'border-amber-300/80 bg-amber-500/12'
                        : 'border-white/14 bg-white/5'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {/* Mini Sheru Outfit Color Swatch Card */}
                      <div className="flex h-12 w-10 shrink-0 flex-col overflow-hidden rounded-md border border-white/25">
                        <div className="flex-1" style={{ backgroundColor: outfit.previewShirt }} />
                        <div className="h-1.5" style={{ backgroundColor: outfit.previewAccent }} />
                        <div className="h-4" style={{ backgroundColor: outfit.previewPants }} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-white">
                            {outfit.name}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-white/65">
                          {outfit.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-1 text-xs font-bold tabular-nums text-amber-300">
                        {equipped ? (
                          <span className="text-amber-200">Equipped</span>
                        ) : owned ? (
                          <span className="text-emerald-300">Owned</span>
                        ) : (
                          <>
                            <Coins className="h-3.5 w-3.5" />
                            <span>{outfit.price}</span>
                          </>
                        )}
                      </div>

                      {owned ? (
                        <button
                          type="button"
                          disabled={equipped}
                          onClick={() => applyResult(onSelectOutfit(outfit.id))}
                          className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition-colors ${
                            equipped
                              ? 'cursor-default border border-amber-300/50 bg-amber-500/20 text-amber-200'
                              : 'cursor-pointer bg-emerald-600 text-white hover:bg-emerald-500 active:scale-[0.98]'
                          }`}
                        >
                          {equipped ? 'Selected' : 'Select'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => applyResult(onBuyOutfit(outfit.id))}
                          className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-bold transition-colors active:scale-[0.98] ${
                            canAfford
                              ? 'bg-[#e07136] text-white hover:bg-[#ee7e43]'
                              : 'border border-red-400/45 bg-red-500/18 text-red-200 hover:bg-red-500/28'
                          }`}
                        >
                          Buy
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
