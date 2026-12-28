import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Coins,
  Flame,
  Package,
  ShoppingBag,
  Utensils,
  Zap,
} from 'lucide-react';
import {
  FOOD_CATALOG,
  RESTAURANT_MENU_ITEMS,
  type FoodMenuItem,
} from '../game/needs/foodCatalog';
import type { InventoryHudState, ShopTransactionResult } from '../game/types';

interface RestaurantModalProps {
  shopName: string;
  coins: number;
  hunger: number;
  energy: number;
  lowHunger: boolean;
  inventory: InventoryHudState;
  onBuyFood: (itemId: string, quantity: number) => ShopTransactionResult;
  onEatFood: (itemId: string) => ShopTransactionResult;
  onClose: () => void;
}

type RestaurantTab = 'menu' | 'bag';

/**
 * Android-landscape-safe Restaurant, Café & Food Shop modal.
 * Uses virtual in-game coins only; purchased food is stored inside InventoryManager.
 */
export function RestaurantModal({
  shopName,
  coins,
  hunger,
  energy,
  lowHunger,
  inventory,
  onBuyFood,
  onEatFood,
  onClose,
}: RestaurantModalProps) {
  const [tab, setTab] = useState<RestaurantTab>('menu');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 3000);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const ownedFoodItems: Array<{ food: FoodMenuItem; qty: number }> = FOOD_CATALOG.map((food) => ({
    food,
    qty: inventory.items[food.id] ?? 0,
  })).filter((entry) => entry.qty > 0);

  const totalOwnedFood = ownedFoodItems.reduce((sum, entry) => sum + entry.qty, 0);

  const handleBuy = (food: FoodMenuItem) => {
    const res = onBuyFood(food.id, 1);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleBuyAndEat = (food: FoodMenuItem) => {
    const bought = onBuyFood(food.id, 1);
    if (!bought.ok) {
      setFeedback({ ok: false, text: bought.message });
      return;
    }
    const eaten = onEatFood(food.id);
    setFeedback({ ok: eaten.ok, text: eaten.message });
  };

  const handleEatOwned = (food: FoodMenuItem) => {
    const res = onEatFood(food.id);
    setFeedback({ ok: res.ok, text: res.message });
  };

  return (
    <div
      className="safe-area-hud pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#090d14]/88"
      role="dialog"
      aria-modal="true"
      aria-label={shopName}
    >
      <div className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-amber-300/45 bg-[#11151d]/98 text-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 px-3 py-2 sm:px-4 sm:py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer flex h-9 items-center gap-1 rounded-md border border-white/25 bg-white/10 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Close</span>
            </button>
            <div className="flex items-center gap-1.5">
              <Utensils className="h-4 w-4 text-amber-300" />
              <span className="font-display text-base font-bold tracking-wide text-white sm:text-lg">
                {shopName}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-md border border-white/15 bg-black/35 px-2 py-1 text-[11px] font-semibold">
              <Flame className={`h-3.5 w-3.5 ${lowHunger ? 'text-orange-400' : 'text-amber-300'}`} />
              <span className="w-16 overflow-hidden rounded-full bg-white/15 h-2">
                <span
                  className={`block h-full transition-all ${lowHunger ? 'bg-orange-400' : 'bg-amber-400'}`}
                  style={{ width: `${hunger}%` }}
                />
              </span>
              <span className="tabular-nums text-amber-100">{hunger}%</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-md border border-white/15 bg-black/35 px-2 py-1 text-[11px] font-semibold">
              <Zap className="h-3.5 w-3.5 text-emerald-300" />
              <span className="w-16 overflow-hidden rounded-full bg-white/15 h-2">
                <span
                  className="block h-full bg-emerald-400 transition-all"
                  style={{ width: `${energy}%` }}
                />
              </span>
              <span className="tabular-nums text-emerald-100">{energy}%</span>
            </div>
            <div className="flex items-center gap-1 rounded-md border border-amber-300/45 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-200 tabular-nums">
              <Coins className="h-3.5 w-3.5 text-amber-300" />
              <span>{coins}</span>
            </div>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#171c26] px-3 py-2 sm:px-4">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('menu')}
              className={`cursor-pointer flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                tab === 'menu'
                  ? 'bg-amber-600 text-white'
                  : 'bg-white/8 text-slate-300 hover:bg-white/15'
              }`}
            >
              <Utensils className="h-3.5 w-3.5" />
              <span>Order Menu</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('bag')}
              className={`cursor-pointer flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                tab === 'bag'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white/8 text-slate-300 hover:bg-white/15'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>My Food Bag ({totalOwnedFood})</span>
            </button>
          </div>
          {lowHunger && (
            <span className="text-[11px] font-semibold text-orange-300">
              Low hunger — grab a bite to restore energy!
            </span>
          )}
        </div>

        {/* Inline Feedback */}
        {feedback && (
          <div
            className={`mx-3 mt-2 flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold sm:mx-4 ${
              feedback.ok
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                : 'border-red-400/50 bg-red-500/15 text-red-200'
            }`}
          >
            {feedback.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {tab === 'menu' ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {RESTAURANT_MENU_ITEMS.map((food) => {
                const owned = inventory.items[food.id] ?? 0;
                const canAfford = coins >= food.price;
                return (
                  <div
                    key={food.id}
                    className="flex flex-col justify-between rounded-lg border border-white/12 bg-[#1a202c] p-3 transition-colors hover:border-amber-300/35"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-3 w-3 shrink-0 rounded-sm"
                            style={{ backgroundColor: food.accentHex }}
                          />
                          <h3 className="text-sm font-bold leading-tight text-white">
                            {food.name}
                          </h3>
                        </div>
                        <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-200">
                          {food.category}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-snug text-slate-300/90">
                        {food.description}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                        <span className="flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-200">
                          <Flame className="h-3 w-3" />+{food.hungerRestore} Hunger
                        </span>
                        <span className="flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-200">
                          <Zap className="h-3 w-3" />+{food.energyRestore} Energy
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1 font-bold text-amber-200 tabular-nums">
                          <Coins className="h-3.5 w-3.5 text-amber-300" />
                          <span>{food.price} coins</span>
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          Owned: {owned}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleBuy(food)}
                          className={`cursor-pointer flex-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors active:scale-95 ${
                            canAfford
                              ? 'bg-slate-600 text-white hover:bg-slate-500'
                              : 'cursor-not-allowed bg-white/10 text-slate-400'
                          }`}
                        >
                          Buy
                        </button>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleBuyAndEat(food)}
                          className={`cursor-pointer flex-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors active:scale-95 ${
                            canAfford
                              ? 'bg-amber-600 text-white hover:bg-amber-500'
                              : 'cursor-not-allowed bg-white/10 text-slate-400'
                          }`}
                        >
                          Buy &amp; Eat
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : ownedFoodItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-white/10 bg-white/5 py-10 text-center">
              <Package className="h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-200">Your food bag is empty</p>
              <p className="mt-1 text-xs text-slate-400">
                Order snacks or meals from the menu to carry them anywhere in the city.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {ownedFoodItems.map(({ food, qty }) => (
                <div
                  key={food.id}
                  className="flex flex-col justify-between rounded-lg border border-emerald-400/25 bg-[#172226] p-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-white">{food.name}</h3>
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 tabular-nums">
                        x{qty}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                      <span className="flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-200">
                        <Flame className="h-3 w-3" />+{food.hungerRestore} Hunger
                      </span>
                      <span className="flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-200">
                        <Zap className="h-3 w-3" />+{food.energyRestore} Energy
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleEatOwned(food)}
                    className="cursor-pointer mt-3 flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-emerald-500 active:scale-95"
                  >
                    <Utensils className="h-3.5 w-3.5" />
                    <span>Eat Now</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
