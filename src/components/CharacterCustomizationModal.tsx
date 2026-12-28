import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Coins,
  Lock,
  Palette,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CUSTOMIZATION_CATEGORIES,
  findCustomizationItem,
  getItemsForCategory,
  type CustomizationCategory,
} from '../game/customization/customizationCatalog';
import {
  resolveCustomizationLoadout,
  type CustomizationLoadoutState,
  type CustomizationSnapshot,
} from '../game/customization/CustomizationManager';
import type { ShopTransactionResult } from '../game/types';
import { CharacterPreview3D } from './CharacterPreview3D';

interface CharacterCustomizationModalProps {
  coins: number;
  initialSnapshot: CustomizationSnapshot;
  onPurchaseItem: (itemId: string, txKey: string) => ShopTransactionResult;
  onConfirmLoadout: (draft: CustomizationLoadoutState) => ShopTransactionResult;
  onCancel: () => void;
}

/**
 * Part 14 Character Customization Studio designed for Android landscape & touch controls.
 * Preserves the White Lion Sheru Bhai character, face, body proportions & tail while allowing
 * live 3D preview, color switching, modular GLB/placeholder clothing swaps, purchasing with
 * virtual coins, and Confirm / Cancel committing.
 */
export function CharacterCustomizationModal({
  coins,
  initialSnapshot,
  onPurchaseItem,
  onConfirmLoadout,
  onCancel,
}: CharacterCustomizationModalProps) {
  const [category, setCategory] = useState<CustomizationCategory>('outfits');
  const [ownedIds, setOwnedIds] = useState<string[]>(() => initialSnapshot.ownedItemIds);
  const [draft, setDraft] = useState<CustomizationLoadoutState>(() => ({
    equipped: { ...initialSnapshot.equipped },
    colors: { ...initialSnapshot.colors },
  }));
  const [selectedItemId, setSelectedItemId] = useState<string | null>(
    initialSnapshot.equipped.outfits,
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const txCounterRef = useRef(0);

  // Sync newly purchased ownership from engine snapshot if external coins update
  useEffect(() => {
    setOwnedIds(initialSnapshot.ownedItemIds);
  }, [initialSnapshot.ownedItemIds]);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 2800);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const categoryMeta = CUSTOMIZATION_CATEGORIES.find((c) => c.id === category)!;
  const items = useMemo(() => getItemsForCategory(category), [category]);
  const resolvedLoadout = useMemo(() => resolveCustomizationLoadout(draft), [draft]);

  const hasPlaceholderGear = useMemo(
    () =>
      resolvedLoadout.attachments.some(
        (a) => Boolean(a.item.placeholderKind && a.item.placeholderKind !== 'none'),
      ),
    [resolvedLoadout],
  );

  const previewFocus: 'full' | 'head' | 'shoes' =
    category === 'sunglasses' || category === 'hairstyles' || category === 'chains'
      ? 'head'
      : category === 'shoes'
        ? 'shoes'
        : 'full';

  const activeCategoryColor = draft.colors[category];
  const equippedInCategory = draft.equipped[category];
  const highlightedItem = findCustomizationItem(selectedItemId) ?? items[0];
  const colorOptions = highlightedItem?.colorOptions ?? items[0]?.colorOptions ?? [];

  const handleSelectCategory = (next: CustomizationCategory) => {
    setCategory(next);
    const nextEquipped = draft.equipped[next];
    if (nextEquipped) {
      setSelectedItemId(nextEquipped);
    } else {
      const first = getItemsForCategory(next)[0];
      setSelectedItemId(first?.id ?? null);
    }
  };

  const applyItemToDraft = (itemId: string) => {
    const item = findCustomizationItem(itemId);
    if (!item) return;

    setDraft((prev) => {
      const nextEquipped = { ...prev.equipped };
      const nextColors = { ...prev.colors };
      nextEquipped[item.category] = item.id;
      nextColors[item.category] = item.defaultColorHex;

      if (item.category === 'outfits') {
        if (item.outfitPalette) {
          nextColors.shirts = `#${item.outfitPalette.trimHex.toString(16).padStart(6, '0')}`;
          nextColors.pants = `#${item.outfitPalette.pantsHex.toString(16).padStart(6, '0')}`;
          nextColors.shoes = `#${item.outfitPalette.shoeHex.toString(16).padStart(6, '0')}`;
          nextColors.chains = `#${item.outfitPalette.goldHex.toString(16).padStart(6, '0')}`;
        }
        // Apply outfit preset slots only if unlocked (or clear hoodie to prevent overlap)
        if (item.outfitSlots) {
          Object.entries(item.outfitSlots).forEach(([slot, slotItemId]) => {
            const key = slot as Exclude<CustomizationCategory, 'outfits'>;
            if (slotItemId === null) {
              nextEquipped[key] = null;
            } else if (slotItemId && ownedIds.includes(slotItemId)) {
              nextEquipped[key] = slotItemId;
            }
          });
        }
      }

      return { equipped: nextEquipped, colors: nextColors };
    });
  };

  const handleCardTap = (itemId: string) => {
    setSelectedItemId(itemId);
    // Live preview even for locked items so players can inspect look before buying!
    applyItemToDraft(itemId);
  };

  const handlePurchase = (itemId: string) => {
    const txKey = `cust_${itemId}_${Date.now()}_${++txCounterRef.current}`;
    const res = onPurchaseItem(itemId, txKey);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setOwnedIds((prev) => (prev.includes(itemId) ? prev : [...prev, itemId]));
      applyItemToDraft(itemId);
    }
  };

  const handleEquip = (itemId: string) => {
    if (!ownedIds.includes(itemId)) return;
    applyItemToDraft(itemId);
    const item = findCustomizationItem(itemId);
    if (item) {
      setFeedback({ ok: true, text: `Previewing ${item.name} — tap Confirm to save.` });
    }
  };

  const handleUnequip = () => {
    if (!categoryMeta.allowUnequip) return;
    setDraft((prev) => ({
      ...prev,
      equipped: { ...prev.equipped, [category]: null },
    }));
    setFeedback({ ok: true, text: `Removed ${categoryMeta.shortLabel} from preview.` });
  };

  const handleColorPick = (hex: string) => {
    setDraft((prev) => ({
      ...prev,
      colors: { ...prev.colors, [category]: hex },
    }));
  };

  const handleConfirm = () => {
    // Check if player tried to confirm while previewing a locked item
    const lockedSlot = CUSTOMIZATION_CATEGORIES.find((cat) => {
      const id = draft.equipped[cat.id];
      return Boolean(id && !ownedIds.includes(id));
    });
    if (lockedSlot) {
      const lockedItem = findCustomizationItem(draft.equipped[lockedSlot.id]);
      setFeedback({
        ok: false,
        text: `Buy ${lockedItem?.name ?? 'selected item'} first or switch to an unlocked item.`,
      });
      setCategory(lockedSlot.id);
      setSelectedItemId(lockedItem?.id ?? null);
      return;
    }

    const res = onConfirmLoadout(draft);
    if (res.ok) {
      onCancel();
    } else {
      setFeedback({ ok: false, text: res.message });
    }
  };

  return (
    <div
      className="safe-area-hud pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#070d14]/92"
      role="dialog"
      aria-modal="true"
      aria-label="Character Customization"
    >
      <div className="flex h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-amber-300/45 bg-[#0c141d]/98 text-white shadow-2xl">
        {/* Compact Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/12 px-3 py-2 sm:px-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-300" />
            <div className="leading-tight">
              <h2 className="font-display text-base font-extrabold tracking-wide text-amber-200 sm:text-xl">
                SHERU BHAI WARDROBE
              </h2>
              <p className="hidden text-[10px] text-white/60 sm:block">
                White lion character, face, body &amp; tail preserved · Real-time preview
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex h-8 items-center gap-1.5 rounded-md border border-amber-300/55 bg-amber-500/15 px-2.5 text-xs font-bold tabular-nums text-amber-200">
              <Coins className="h-3.5 w-3.5 text-amber-300" />
              <span>{coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close wardrobe"
              className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main Landscape Split Layout: 3D Preview Left | Categories & Items Right */}
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(190px,41%)_1fr] gap-2 p-2 sm:gap-3 sm:p-3">
          {/* Left: Interactive 3D Preview Stage */}
          <div className="min-h-0">
            <CharacterPreview3D
              loadout={resolvedLoadout}
              focusPart={previewFocus}
              hasPlaceholderGear={hasPlaceholderGear}
            />
          </div>

          {/* Right: Category Tabs + Color Swatches + Items Grid + Confirm/Cancel */}
          <div className="flex min-h-0 min-w-0 flex-col gap-2">
            {/* 8 Category Tabs (scrollable strip for compact landscape screens) */}
            <div className="flex shrink-0 gap-1 overflow-x-auto pb-0.5">
              {CUSTOMIZATION_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`cursor-pointer shrink-0 rounded-md border px-2.5 py-1.5 text-[10px] font-bold transition-colors sm:text-[11px] ${
                      active
                        ? 'border-amber-300 bg-[#e07136] text-white'
                        : 'border-white/15 bg-white/6 text-white/75 hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    {cat.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Color Swatch Picker + Optional Unequip */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-white/70">
                  <Palette className="h-3 w-3 text-amber-300" />
                  <span>{categoryMeta.defaultColorLabel}</span>
                </span>
                {colorOptions.map((opt) => {
                  const selected = activeCategoryColor.toLowerCase() === opt.hex.toLowerCase();
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleColorPick(opt.hex)}
                      title={opt.label}
                      aria-label={opt.label}
                      className={`cursor-pointer h-6 w-6 rounded-full border-2 transition-transform active:scale-90 ${
                        selected ? 'scale-110 border-amber-300 shadow' : 'border-white/30'
                      }`}
                      style={{ backgroundColor: opt.hex }}
                    />
                  );
                })}
              </div>

              {categoryMeta.allowUnequip && equippedInCategory && (
                <button
                  type="button"
                  onClick={handleUnequip}
                  className="cursor-pointer rounded border border-red-300/45 bg-red-500/18 px-2 py-1 text-[10px] font-bold text-red-200 hover:bg-red-500/30"
                >
                  Unequip
                </button>
              )}
            </div>

            {/* Inline Status / Insufficient Coins Feedback */}
            {feedback && (
              <div
                role="status"
                className={`flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                  feedback.ok
                    ? 'border-emerald-400/55 bg-emerald-500/18 text-emerald-100'
                    : 'border-red-400/55 bg-red-500/18 text-red-100'
                }`}
              >
                {feedback.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-300" />
                )}
                <span className="truncate">{feedback.text}</span>
              </div>
            )}

            {/* Item Cards Grid */}
            <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {items.map((item) => {
                  const owned = ownedIds.includes(item.id);
                  const equipped = equippedInCategory === item.id;
                  const canAfford = coins >= item.price;

                  return (
                    <div
                      key={item.id}
                      onClick={() => handleCardTap(item.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') handleCardTap(item.id);
                      }}
                      className={`cursor-pointer flex flex-col justify-between gap-1.5 rounded-lg border p-2.5 transition-colors ${
                        equipped
                          ? 'border-amber-300/85 bg-amber-500/15'
                          : 'border-white/14 bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <div
                          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/25 shadow-inner"
                          style={{ backgroundColor: item.defaultColorHex }}
                        >
                          {!owned ? (
                            <Lock className="h-3.5 w-3.5 text-white drop-shadow" />
                          ) : equipped ? (
                            <Check className="h-4 w-4 text-amber-300 drop-shadow" />
                          ) : null}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-bold text-white">
                              {item.name}
                            </span>
                            {item.isDefaultStarter && (
                              <span className="shrink-0 rounded bg-white/15 px-1 py-0.5 text-[8px] font-bold uppercase text-amber-200">
                                Starter
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-white/65">
                            {item.tagline}
                          </p>
                          {item.glbPath && (
                            <span className="mt-0.5 inline-block text-[8px] font-semibold text-sky-300/85">
                              {item.placeholderKind && item.placeholderKind !== 'none'
                                ? 'Placeholder 3D · GLB Ready'
                                : 'Tint / GLB Ready'}
                            </span>
                          )}
                        </div>
                      </div>

                      <div
                        className="flex items-center justify-between gap-2 pt-0.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1 text-[11px] font-bold tabular-nums">
                          {owned ? (
                            <span className={equipped ? 'text-amber-200' : 'text-emerald-300'}>
                              {equipped ? 'Equipped' : 'Unlocked'}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-amber-300">
                              <Coins className="h-3 w-3" />
                              {item.price}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          {owned ? (
                            equipped && categoryMeta.allowUnequip ? (
                              <button
                                type="button"
                                onClick={handleUnequip}
                                className="cursor-pointer rounded border border-red-300/40 bg-red-500/20 px-2.5 py-1 text-[10px] font-bold text-red-100 hover:bg-red-500/30"
                              >
                                Unequip
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={equipped}
                                onClick={() => handleEquip(item.id)}
                                className={`rounded px-2.5 py-1 text-[10px] font-bold ${
                                  equipped
                                    ? 'cursor-default border border-amber-300/45 bg-amber-500/20 text-amber-200'
                                    : 'cursor-pointer bg-emerald-600 text-white hover:bg-emerald-500 active:scale-95'
                                }`}
                              >
                                {equipped ? 'Selected' : 'Equip'}
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              onClick={() => handlePurchase(item.id)}
                              className={`cursor-pointer rounded px-2.5 py-1 text-[10px] font-bold active:scale-95 ${
                                canAfford
                                  ? 'bg-[#e07136] text-white hover:bg-[#ee7e43]'
                                  : 'border border-red-400/50 bg-red-500/20 text-red-200 hover:bg-red-500/30'
                              }`}
                            >
                              Purchase
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer: Cancel & Confirm */}
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-white/12 pt-2">
              <button
                type="button"
                onClick={onCancel}
                className="cursor-pointer flex h-9 items-center justify-center rounded-md border border-white/25 bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20 active:scale-95"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="cursor-pointer flex h-9 items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-5 text-xs font-bold text-white shadow hover:bg-emerald-500 active:scale-95"
              >
                <Check className="h-4 w-4" />
                <span>Confirm</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
