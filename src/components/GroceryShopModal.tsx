import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Coins,
  Minus,
  Package,
  Plus,
  ShoppingCart,
  Store,
  Tag,
  Utensils,
} from 'lucide-react';
import {
  SHOP_CATEGORY_LABELS,
  SHOP_ITEMS_CATALOG,
  type ShopItemCategory,
  type ShopItemSpec,
} from '../game/economy/shopItemsCatalog';
import { findFoodItem } from '../game/needs/foodCatalog';
import type { InventoryHudState, ShopTransactionResult } from '../game/types';

interface GroceryShopModalProps {
  shopName: string;
  coins: number;
  inventory: InventoryHudState;
  onBuyItem: (itemId: string, quantity: number) => ShopTransactionResult;
  onSellItem: (itemId: string, quantity: number) => ShopTransactionResult;
  onEatItem?: (itemId: string) => ShopTransactionResult;
  onClose: () => void;
}

type TradeMode = 'buy' | 'sell';

/**
 * Android-landscape-safe Buy / Sell Shop & Inventory modal.
 * Uses virtual in-game coins only with Quantity selector and explicit Confirm step.
 */
export function GroceryShopModal({
  shopName,
  coins,
  inventory,
  onBuyItem,
  onSellItem,
  onEatItem,
  onClose,
}: GroceryShopModalProps) {
  const [mode, setMode] = useState<TradeMode>('buy');
  const [category, setCategory] = useState<ShopItemCategory | 'all'>('all');
  const [selectedItem, setSelectedItem] = useState<ShopItemSpec | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 3200);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const openConfirm = (item: ShopItemSpec, tradeMode: TradeMode) => {
    setSelectedItem(item);
    setQuantity(1);
    setMode(tradeMode);
  };

  const ownedItems = SHOP_ITEMS_CATALOG.filter(
    (item) => (inventory.items[item.id] ?? 0) > 0,
  );

  const visibleList =
    mode === 'buy'
      ? SHOP_ITEMS_CATALOG.filter((item) =>
          category === 'all' ? true : item.category === category,
        )
      : ownedItems;

  const ownedQtyForSelected = selectedItem ? inventory.items[selectedItem.id] ?? 0 : 0;
  const maxQty =
    mode === 'sell' ? Math.max(1, ownedQtyForSelected) : 20;
  const unitPrice = selectedItem
    ? mode === 'buy'
      ? selectedItem.buyPrice
      : selectedItem.sellPrice
    : 0;
  const totalAmount = unitPrice * quantity;
  const canAffordSelected = mode === 'buy' ? coins >= totalAmount : ownedQtyForSelected >= quantity;

  const handleConfirm = () => {
    if (!selectedItem) return;
    const res =
      mode === 'buy'
        ? onBuyItem(selectedItem.id, quantity)
        : onSellItem(selectedItem.id, quantity);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setSelectedItem(null);
      setQuantity(1);
    }
  };

  return (
    <div
      className="safe-area-hud pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#090f16]/86"
      role="dialog"
      aria-modal="true"
      aria-label={shopName}
    >
      <div className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-emerald-300/45 bg-[#0d141c]/98 text-white shadow-2xl">
        {/* Header */}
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
            <div className="flex items-center gap-1.5">
              <Store className="h-4 w-4 text-emerald-300" />
              <span className="font-display text-base font-bold tracking-wide text-white sm:text-lg">
                {shopName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-semibold text-sky-200 tabular-nums">
              <Package className="h-3.5 w-3.5" />
              <span>{inventory.totalCount} items</span>
            </div>
            <div className="flex items-center gap-1 rounded-md border border-amber-300/45 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-200 tabular-nums">
              <Coins className="h-3.5 w-3.5 text-amber-300" />
              <span>{coins}</span>
            </div>
          </div>
        </div>

        {/* Mode Tabs & Category Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#111b26] px-3 py-2 sm:px-4">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMode('buy');
                setSelectedItem(null);
              }}
              className={`cursor-pointer flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                mode === 'buy'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white/8 text-slate-300 hover:bg-white/15'
              }`}
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>Buy Items</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('sell');
                setSelectedItem(null);
              }}
              className={`cursor-pointer flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                mode === 'sell'
                  ? 'bg-amber-600 text-white'
                  : 'bg-white/8 text-slate-300 hover:bg-white/15'
              }`}
            >
              <Tag className="h-3.5 w-3.5" />
              <span>Sell / Inventory ({inventory.totalCount})</span>
            </button>
          </div>

          {mode === 'buy' && (
            <div className="flex flex-wrap items-center gap-1">
              {(Object.keys(SHOP_CATEGORY_LABELS) as Array<ShopItemCategory | 'all'>).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`cursor-pointer rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
                      category === cat
                        ? 'bg-emerald-500/30 text-emerald-200 ring-1 ring-emerald-300/60'
                        : 'bg-white/6 text-slate-300 hover:bg-white/12'
                    }`}
                  >
                    {SHOP_CATEGORY_LABELS[cat]}
                  </button>
                ),
              )}
            </div>
          )}
        </div>

        {/* Inline Feedback Toast */}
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

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {visibleList.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-white/10 bg-white/5 py-10 text-center">
              <Package className="h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-200">
                Your inventory is empty
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Buy items from the shop first to store or resell them here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleList.map((item) => {
                const owned = inventory.items[item.id] ?? 0;
                const price = mode === 'buy' ? item.buyPrice : item.sellPrice;
                const affordable = mode === 'buy' ? coins >= price : owned > 0;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-lg border border-white/12 bg-[#131d28] p-3 transition-colors hover:border-white/25"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-3 w-3 shrink-0 rounded-sm"
                            style={{ backgroundColor: item.accentHex }}
                          />
                          <h3 className="text-sm font-bold text-white leading-tight">
                            {item.name}
                          </h3>
                        </div>
                        <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-200">
                          {item.categoryLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300/90 leading-snug">
                        {item.description}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                      <div className="flex flex-col leading-tight">
                        <span className="flex items-center gap-1 text-xs font-bold text-amber-200 tabular-nums">
                          <Coins className="h-3 w-3 text-amber-300" />
                          <span>{price}</span>
                        </span>
                        <span className="text-[10px] text-slate-400 tabular-nums">
                          Owned: {owned}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {owned > 0 && onEatItem && findFoodItem(item.id) && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = onEatItem(item.id);
                              setFeedback({ ok: res.ok, text: res.message });
                            }}
                            className="cursor-pointer flex items-center gap-1 rounded-md bg-sky-600 px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-sky-500 active:scale-95"
                          >
                            <Utensils className="h-3 w-3" />
                            <span>Eat</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!affordable}
                          onClick={() => openConfirm(item, mode)}
                          className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-bold transition-colors active:scale-95 ${
                            !affordable
                              ? 'cursor-not-allowed bg-white/10 text-slate-400'
                              : mode === 'buy'
                                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                                : 'bg-amber-600 text-white hover:bg-amber-500'
                          }`}
                        >
                          {mode === 'buy' ? 'Buy' : 'Sell'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quantity & Confirm Footer Drawer */}
        {selectedItem && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-emerald-300/40 bg-[#101c28] px-3 py-2.5 sm:px-4">
            <div className="min-w-0">
              <div className="text-xs font-bold text-white">
                {mode === 'buy' ? 'Buy' : 'Sell'}:{' '}
                <span className="text-emerald-200">{selectedItem.name}</span>
              </div>
              <div className="text-[11px] text-slate-300 tabular-nums">
                {unitPrice} coins each · Owned: {ownedQtyForSelected}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-md border border-white/20 bg-black/30 px-1 py-0.5">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="cursor-pointer flex h-7 w-7 items-center justify-center rounded text-white hover:bg-white/15"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-7 text-center text-xs font-bold tabular-nums text-white">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  className="cursor-pointer flex h-7 w-7 items-center justify-center rounded text-white hover:bg-white/15"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="cursor-pointer rounded-md border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirm}
                disabled={!canAffordSelected}
                className={`cursor-pointer flex items-center gap-1 rounded-md px-3.5 py-1.5 text-xs font-bold text-white transition-colors active:scale-95 ${
                  !canAffordSelected
                    ? 'cursor-not-allowed bg-red-500/40 text-red-100'
                    : mode === 'buy'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-amber-600 hover:bg-amber-500'
                }`}
              >
                <span>
                  Confirm {mode === 'buy' ? 'Buy' : 'Sell'} ({mode === 'buy' ? '-' : '+'}
                  {totalAmount})
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
