import type { MoneyManager } from '../economy/MoneyManager';
import type { ShopManager } from '../economy/ShopManager';
import type { ShopTransactionResult } from '../types';
import {
  CUSTOMIZATION_CATEGORIES,
  CUSTOMIZATION_ITEMS,
  DEFAULT_CUSTOMIZATION_IDS,
  findCustomizationItem,
  getDefaultCustomizationColors,
  getStarterOwnedItemIds,
  parseHexColor,
  type BaseMeshGroupKey,
  type CustomizationCategory,
  type CustomizationItem,
} from './customizationCatalog';

const CUSTOMIZATION_STORAGE_KEY = 'sheru_bhai_customization_v1';

export interface CustomizationLoadoutState {
  equipped: Record<CustomizationCategory, string | null>;
  colors: Record<CustomizationCategory, string>;
}

export interface CustomizationSnapshot extends CustomizationLoadoutState {
  ownedItemIds: string[];
}

export interface ResolvedCustomizationLoadout {
  /** Base suit/shirt/pants/shoe/chain/mane colors resolved cleanly from outfit + individual slots */
  jacketHex: number;
  waistcoatHex: number;
  shirtHex: number;
  pantsHex: number;
  beltHex: number;
  goldHex: number;
  shoeHex: number;
  soleHex: number;
  maneHex: number;
  maneShadeHex: number;
  glassesHex: number;
  /** Base mesh groups hidden to avoid z-fighting / overlap */
  hiddenBaseMeshes: BaseMeshGroupKey[];
  /** Equipped modular attachments (rendered via real GLB if present, else procedural placeholder) */
  attachments: Array<{
    item: CustomizationItem;
    colorHex: number;
  }>;
}

interface StoredCustomizationState {
  version: 1;
  ownedItemIds: string[];
  equipped: Record<CustomizationCategory, string | null>;
  colors: Record<CustomizationCategory, string>;
}

const VALID_ITEM_IDS = new Set(CUSTOMIZATION_ITEMS.map((i) => i.id));

function darkenHex(hex: number, factor: number): number {
  const r = Math.max(0, Math.min(255, Math.round(((hex >> 16) & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((hex >> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((hex & 0xff) * factor)));
  return (r << 16) | (g << 8) | b;
}

function createDefaultState(): StoredCustomizationState {
  return {
    version: 1,
    ownedItemIds: getStarterOwnedItemIds(),
    equipped: { ...DEFAULT_CUSTOMIZATION_IDS },
    colors: getDefaultCustomizationColors(),
  };
}

/**
 * Pure helper that resolves a loadout draft or saved state into concrete colors,
 * hidden base meshes (overlap prevention), and modular attachment descriptors.
 */
export function resolveCustomizationLoadout(
  loadout: CustomizationLoadoutState,
): ResolvedCustomizationLoadout {
  const outfitItem = findCustomizationItem(loadout.equipped.outfits);
  const basePalette = outfitItem?.outfitPalette;

  const jacketHex = parseHexColor(
    loadout.colors.outfits,
    basePalette?.shirtHex ?? 0xf4f2ec,
  );
  const shirtHex = parseHexColor(
    loadout.colors.shirts,
    basePalette?.trimHex ?? 0x16181d,
  );
  const pantsHex = parseHexColor(
    loadout.colors.pants,
    basePalette?.pantsHex ?? 0xf1eee6,
  );
  const shoeHex = parseHexColor(
    loadout.colors.shoes,
    basePalette?.shoeHex ?? 0xf6f6f4,
  );
  const goldHex = parseHexColor(
    loadout.colors.chains,
    basePalette?.goldHex ?? 0xe6b446,
  );
  const glassesHex = parseHexColor(
    loadout.colors.sunglasses,
    basePalette?.glassesHex ?? 0x141210,
  );
  const maneHex = parseHexColor(loadout.colors.hairstyles, 0xfaf2e3);
  const maneShadeHex = darkenHex(maneHex, 0.88);
  const beltHex = basePalette?.beltHex ?? 0x1b1917;
  const soleHex = shoeHex === 0xf6f6f4 ? 0xd5d0c7 : darkenHex(shoeHex, 0.82);

  const hiddenSet = new Set<BaseMeshGroupKey>();
  const attachments: Array<{ item: CustomizationItem; colorHex: number }> = [];

  // Process every non-outfit slot so hoods/shirts/chains/shades/manes stack & mask properly
  const slotCategories: CustomizationCategory[] = [
    'shirts',
    'hoodies',
    'sunglasses',
    'chains',
    'hairstyles',
  ];

  for (const cat of slotCategories) {
    const itemId = loadout.equipped[cat];
    if (!itemId) {
      if (cat === 'chains') {
        hiddenSet.add('chain');
      }
      continue;
    }
    const item = findCustomizationItem(itemId);
    if (!item) continue;

    if (item.hideBaseMeshes) {
      item.hideBaseMeshes.forEach((k) => hiddenSet.add(k));
    }

    if (item.attachSlot && ((item.placeholderKind && item.placeholderKind !== 'none') || item.glbPath)) {
      const colorHex = parseHexColor(
        loadout.colors[cat],
        parseHexColor(item.defaultColorHex, 0xffffff),
      );
      attachments.push({ item, colorHex });
    }
  }

  // If a hoodie is worn, tint waistcoat/shirt safely behind hidden base meshes
  return {
    jacketHex,
    waistcoatHex: jacketHex === 0xf4f2ec ? 0xedeae2 : darkenHex(jacketHex, 0.92),
    shirtHex,
    pantsHex,
    beltHex,
    goldHex,
    shoeHex,
    soleHex,
    maneHex,
    maneShadeHex,
    glassesHex,
    hiddenBaseMeshes: Array.from(hiddenSet),
    attachments,
  };
}

/**
 * Manages owned customization items, equipped slots, custom colors, duplicate-tx guards,
 * and localStorage persistence while staying synchronized with existing ShopManager outfits.
 */
export class CustomizationManager {
  private readonly money: MoneyManager;
  private readonly shop: ShopManager;
  private state: StoredCustomizationState;
  private txInFlight = false;
  private lastTxKey = '';

  constructor(money: MoneyManager, shop: ShopManager) {
    this.money = money;
    this.shop = shop;
    this.state = this.loadAndSyncLegacyOutfits();
  }

  private loadAndSyncLegacyOutfits(): StoredCustomizationState {
    const def = createDefaultState();
    let loaded = def;

    try {
      const raw = window.localStorage.getItem(CUSTOMIZATION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredCustomizationState>;
        const owned = new Set<string>(getStarterOwnedItemIds());
        if (Array.isArray(parsed.ownedItemIds)) {
          parsed.ownedItemIds.forEach((id) => {
            if (typeof id === 'string' && VALID_ITEM_IDS.has(id)) {
              owned.add(id);
            }
          });
        }

        const equipped: Record<CustomizationCategory, string | null> = {
          ...DEFAULT_CUSTOMIZATION_IDS,
        };
        if (parsed.equipped && typeof parsed.equipped === 'object') {
          for (const catMeta of CUSTOMIZATION_CATEGORIES) {
            const val = parsed.equipped[catMeta.id];
            if (val === null && catMeta.allowUnequip) {
              equipped[catMeta.id] = null;
            } else if (typeof val === 'string' && owned.has(val)) {
              const item = findCustomizationItem(val);
              if (item && item.category === catMeta.id) {
                equipped[catMeta.id] = val;
              }
            }
          }
        }

        const colors = getDefaultCustomizationColors();
        if (parsed.colors && typeof parsed.colors === 'object') {
          for (const catMeta of CUSTOMIZATION_CATEGORIES) {
            const c = parsed.colors[catMeta.id];
            if (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)) {
              colors[catMeta.id] = c;
            }
          }
        }

        loaded = {
          version: 1,
          ownedItemIds: Array.from(owned),
          equipped,
          colors,
        };
      }
    } catch {
      loaded = def;
    }

    // Preserve any outfit already bought or selected in the existing ShopManager (Parts 9–13)
    const ownedSet = new Set(loaded.ownedItemIds);
    this.shop.getOwnedOutfitIds().forEach((outfitId) => {
      if (VALID_ITEM_IDS.has(outfitId)) ownedSet.add(outfitId);
    });
    const legacySelected = this.shop.getSelectedOutfitId();
    if (!window.localStorage.getItem(CUSTOMIZATION_STORAGE_KEY) && ownedSet.has(legacySelected)) {
      const outfit = findCustomizationItem(legacySelected);
      if (outfit) {
        loaded.equipped.outfits = outfit.id;
        loaded.colors.outfits = outfit.defaultColorHex;
        if (outfit.outfitPalette) {
          loaded.colors.pants = `#${outfit.outfitPalette.pantsHex.toString(16).padStart(6, '0')}`;
          loaded.colors.shoes = `#${outfit.outfitPalette.shoeHex.toString(16).padStart(6, '0')}`;
          loaded.colors.chains = `#${outfit.outfitPalette.goldHex.toString(16).padStart(6, '0')}`;
        }
      }
    }

    loaded.ownedItemIds = Array.from(ownedSet);
    return loaded;
  }

  private save(): void {
    try {
      window.localStorage.setItem(CUSTOMIZATION_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore restricted WebView storage errors
    }
  }

  public getSnapshot(): CustomizationSnapshot {
    return {
      ownedItemIds: [...this.state.ownedItemIds],
      equipped: { ...this.state.equipped },
      colors: { ...this.state.colors },
    };
  }

  public getLoadoutState(): CustomizationLoadoutState {
    return {
      equipped: { ...this.state.equipped },
      colors: { ...this.state.colors },
    };
  }

  public buildResolvedLoadout(override?: CustomizationLoadoutState): ResolvedCustomizationLoadout {
    return resolveCustomizationLoadout(override ?? this.state);
  }

  public ownsItem(id: string): boolean {
    return this.state.ownedItemIds.includes(id);
  }

  /**
   * Synchronizes when a player purchases/selects a complete outfit from the legacy Style Shop tab.
   */
  public syncOutfitFromLegacyShop(outfitId: string): void {
    const item = findCustomizationItem(outfitId);
    if (!item || item.category !== 'outfits') return;
    if (!this.state.ownedItemIds.includes(outfitId)) {
      this.state.ownedItemIds.push(outfitId);
    }
    this.state.equipped.outfits = outfitId;
    this.state.colors.outfits = item.defaultColorHex;
    if (item.outfitPalette) {
      this.state.colors.pants = `#${item.outfitPalette.pantsHex.toString(16).padStart(6, '0')}`;
      this.state.colors.shoes = `#${item.outfitPalette.shoeHex.toString(16).padStart(6, '0')}`;
      this.state.colors.chains = `#${item.outfitPalette.goldHex.toString(16).padStart(6, '0')}`;
      this.state.colors.shirts = `#${item.outfitPalette.trimHex.toString(16).padStart(6, '0')}`;
    }
    if (item.outfitSlots) {
      Object.entries(item.outfitSlots).forEach(([slot, slotItemId]) => {
        const key = slot as Exclude<CustomizationCategory, 'outfits'>;
        if (slotItemId === null) {
          this.state.equipped[key] = null;
        } else if (slotItemId && this.ownsItem(slotItemId)) {
          this.state.equipped[key] = slotItemId;
        }
      });
    }
    this.save();
  }

  public purchaseItem(id: string, txKey?: string): ShopTransactionResult {
    if (this.txInFlight || (txKey && txKey === this.lastTxKey)) {
      return {
        ok: false,
        code: 'duplicate_tx',
        message: 'Purchase already processed.',
      };
    }

    const item = findCustomizationItem(id);
    if (!item) {
      return { ok: false, code: 'not_found', message: 'Item not found.' };
    }
    if (this.ownsItem(id)) {
      return { ok: true, code: 'already_owned', message: `${item.name} is already unlocked.` };
    }
    if (!this.money.canAfford(item.price)) {
      const short = item.price - this.money.getBalance();
      return {
        ok: false,
        code: 'insufficient_funds',
        message: `Need ${short} more coins to unlock ${item.name}.`,
      };
    }

    this.txInFlight = true;
    try {
      this.money.spendCoins(item.price);
      this.state.ownedItemIds.push(id);
      // Mirror complete outfits into existing ShopManager so both shops stay unified
      if (item.category === 'outfits') {
        this.shop.grantOwnedOutfit(id);
      }
      if (txKey) this.lastTxKey = txKey;
      this.save();
      return {
        ok: true,
        code: 'purchased',
        message: `Unlocked ${item.name} for ${item.price} coins!`,
      };
    } finally {
      this.txInFlight = false;
    }
  }

  public confirmLoadout(draft: CustomizationLoadoutState): ShopTransactionResult {
    const nextEquipped: Record<CustomizationCategory, string | null> = {
      ...this.state.equipped,
    };

    for (const catMeta of CUSTOMIZATION_CATEGORIES) {
      const candidate = draft.equipped[catMeta.id];
      if (candidate === null) {
        if (catMeta.allowUnequip) nextEquipped[catMeta.id] = null;
      } else if (typeof candidate === 'string' && this.ownsItem(candidate)) {
        const item = findCustomizationItem(candidate);
        if (item && item.category === catMeta.id) {
          nextEquipped[catMeta.id] = candidate;
        }
      }
    }

    const nextColors: Record<CustomizationCategory, string> = { ...this.state.colors };
    for (const catMeta of CUSTOMIZATION_CATEGORIES) {
      const c = draft.colors[catMeta.id];
      if (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)) {
        nextColors[catMeta.id] = c;
      }
    }

    this.state.equipped = nextEquipped;
    this.state.colors = nextColors;

    if (nextEquipped.outfits) {
      this.shop.grantOwnedOutfit(nextEquipped.outfits, true);
    }

    this.save();
    return {
      ok: true,
      code: 'selected',
      message: 'Character look saved and equipped!',
    };
  }

  public reset(): void {
    this.state = createDefaultState();
    this.lastTxKey = '';
    this.save();
  }
}
