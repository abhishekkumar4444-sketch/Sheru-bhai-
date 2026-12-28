import type { ShopTransactionResult } from '../types';
import {
  DEFAULT_BIKE_ID,
  DEFAULT_CAR_ID,
  DEFAULT_OUTFIT_ID,
  OUTFIT_CATALOG,
  VEHICLE_CATALOG,
  findOutfitCatalogItem,
  findVehicleCatalogItem,
} from './catalog';
import type { MoneyManager } from './MoneyManager';

const SHOP_STORAGE_KEY = 'sheru_bhai_shop_v1';

interface StoredShopState {
  version: 1;
  ownedVehicleIds: string[];
  ownedOutfitIds: string[];
  selectedOutfitId: string;
}

const VALID_VEHICLE_IDS = new Set(VEHICLE_CATALOG.map((v) => v.id));
const VALID_OUTFIT_IDS = new Set(OUTFIT_CATALOG.map((o) => o.id));

function createDefaultShopState(): StoredShopState {
  return {
    version: 1,
    ownedVehicleIds: [DEFAULT_CAR_ID, DEFAULT_BIKE_ID],
    ownedOutfitIds: [DEFAULT_OUTFIT_ID],
    selectedOutfitId: DEFAULT_OUTFIT_ID,
  };
}

/**
 * Manages virtual purchases for vehicles and character outfits, validates balances
 * through MoneyManager, and persists ownership/selection to localStorage.
 */
export class ShopManager {
  private readonly money: MoneyManager;
  private state: StoredShopState;

  constructor(money: MoneyManager) {
    this.money = money;
    this.state = this.load();
  }

  private load(): StoredShopState {
    const def = createDefaultShopState();
    try {
      const raw = window.localStorage.getItem(SHOP_STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<StoredShopState>;

      const ownedVehicles = new Set<string>([DEFAULT_CAR_ID, DEFAULT_BIKE_ID]);
      if (Array.isArray(parsed.ownedVehicleIds)) {
        parsed.ownedVehicleIds.forEach((id) => {
          if (typeof id === 'string' && VALID_VEHICLE_IDS.has(id)) {
            ownedVehicles.add(id);
          }
        });
      }

      const ownedOutfits = new Set<string>([DEFAULT_OUTFIT_ID]);
      if (Array.isArray(parsed.ownedOutfitIds)) {
        parsed.ownedOutfitIds.forEach((id) => {
          if (typeof id === 'string' && VALID_OUTFIT_IDS.has(id)) {
            ownedOutfits.add(id);
          }
        });
      }

      const selectedOutfitId =
        typeof parsed.selectedOutfitId === 'string' && ownedOutfits.has(parsed.selectedOutfitId)
          ? parsed.selectedOutfitId
          : DEFAULT_OUTFIT_ID;

      return {
        version: 1,
        ownedVehicleIds: Array.from(ownedVehicles),
        ownedOutfitIds: Array.from(ownedOutfits),
        selectedOutfitId,
      };
    } catch {
      return def;
    }
  }

  private save(): void {
    try {
      window.localStorage.setItem(SHOP_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore restricted WebView storage errors
    }
  }

  public getOwnedVehicleIds(): string[] {
    return [...this.state.ownedVehicleIds];
  }

  public ownsVehicle(id: string): boolean {
    return this.state.ownedVehicleIds.includes(id);
  }

  public getOwnedOutfitIds(): string[] {
    return [...this.state.ownedOutfitIds];
  }

  public ownsOutfit(id: string): boolean {
    return this.state.ownedOutfitIds.includes(id);
  }

  public getSelectedOutfitId(): string {
    return this.state.selectedOutfitId;
  }

  public buyVehicle(id: string): ShopTransactionResult {
    const item = findVehicleCatalogItem(id);
    if (!item) {
      return { ok: false, code: 'not_found', message: 'Vehicle not found.' };
    }
    if (this.ownsVehicle(id)) {
      return { ok: true, code: 'already_owned', message: `${item.name} is already in your Garage.` };
    }
    if (!this.money.canAfford(item.price)) {
      const short = item.price - this.money.getBalance();
      return {
        ok: false,
        code: 'insufficient_funds',
        message: `Need ${short} more coins to buy ${item.name}.`,
      };
    }
    this.money.spendCoins(item.price);
    this.state.ownedVehicleIds.push(id);
    this.save();
    return {
      ok: true,
      code: 'purchased',
      message: `Purchased ${item.name} for ${item.price} coins! Ready in Garage.`,
    };
  }

  public buyOutfit(id: string): ShopTransactionResult {
    const item = findOutfitCatalogItem(id);
    if (!item) {
      return { ok: false, code: 'not_found', message: 'Outfit not found.' };
    }
    if (this.ownsOutfit(id)) {
      return { ok: true, code: 'already_owned', message: `${item.name} is already owned.` };
    }
    if (!this.money.canAfford(item.price)) {
      const short = item.price - this.money.getBalance();
      return {
        ok: false,
        code: 'insufficient_funds',
        message: `Need ${short} more coins for ${item.name}.`,
      };
    }
    this.money.spendCoins(item.price);
    this.state.ownedOutfitIds.push(id);
    this.state.selectedOutfitId = id;
    this.save();
    return {
      ok: true,
      code: 'purchased',
      message: `Bought & equipped ${item.name}!`,
    };
  }

  public selectOutfit(id: string): ShopTransactionResult {
    const item = findOutfitCatalogItem(id);
    if (!item || !this.ownsOutfit(id)) {
      return { ok: false, code: 'not_found', message: 'Buy this outfit first to wear it.' };
    }
    this.state.selectedOutfitId = id;
    this.save();
    return {
      ok: true,
      code: 'selected',
      message: `Equipped ${item.name}.`,
    };
  }

  public grantOwnedOutfit(id: string, select = false): void {
    const item = findOutfitCatalogItem(id);
    if (!item) return;
    if (!this.state.ownedOutfitIds.includes(id)) {
      this.state.ownedOutfitIds.push(id);
    }
    if (select) {
      this.state.selectedOutfitId = id;
    }
    this.save();
  }

  public reset(): void {
    this.state = createDefaultShopState();
    this.save();
  }
}
