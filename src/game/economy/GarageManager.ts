import type { ShopTransactionResult, VehicleCatalogItem } from '../types';
import {
  DEFAULT_BIKE_ID,
  DEFAULT_CAR_ID,
  findVehicleCatalogItem,
} from './catalog';
import type { MoneyManager } from './MoneyManager';
import type { ShopManager } from './ShopManager';

const GARAGE_STORAGE_KEY = 'sheru_bhai_garage_v1';

interface StoredGarageState {
  version: 1;
  selectedCarId: string;
  selectedBikeId: string;
  vehicleHealth: Record<string, number>;
}

function createDefaultGarageState(): StoredGarageState {
  return {
    version: 1,
    selectedCarId: DEFAULT_CAR_ID,
    selectedBikeId: DEFAULT_BIKE_ID,
    vehicleHealth: {
      [DEFAULT_CAR_ID]: 100,
      [DEFAULT_BIKE_ID]: 100,
    },
  };
}

/**
 * Tracks currently equipped car & bike, per-vehicle condition/durability (0..100),
 * virtual-coin repair costs, and persists garage selections via localStorage.
 */
export class GarageManager {
  private readonly money: MoneyManager;
  private readonly shop: ShopManager;
  private state: StoredGarageState;

  constructor(money: MoneyManager, shop: ShopManager) {
    this.money = money;
    this.shop = shop;
    this.state = this.load();
  }

  private load(): StoredGarageState {
    const def = createDefaultGarageState();
    try {
      const raw = window.localStorage.getItem(GARAGE_STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<StoredGarageState>;

      const carItem =
        typeof parsed.selectedCarId === 'string'
          ? findVehicleCatalogItem(parsed.selectedCarId)
          : undefined;
      const bikeItem =
        typeof parsed.selectedBikeId === 'string'
          ? findVehicleCatalogItem(parsed.selectedBikeId)
          : undefined;

      const selectedCarId =
        carItem && carItem.kind === 'car' && this.shop.ownsVehicle(carItem.id)
          ? carItem.id
          : DEFAULT_CAR_ID;
      const selectedBikeId =
        bikeItem && bikeItem.kind === 'bike' && this.shop.ownsVehicle(bikeItem.id)
          ? bikeItem.id
          : DEFAULT_BIKE_ID;

      const vehicleHealth: Record<string, number> = {
        [DEFAULT_CAR_ID]: 100,
        [DEFAULT_BIKE_ID]: 100,
      };
      if (parsed.vehicleHealth && typeof parsed.vehicleHealth === 'object') {
        Object.entries(parsed.vehicleHealth).forEach(([id, val]) => {
          if (typeof val === 'number' && Number.isFinite(val)) {
            vehicleHealth[id] = Math.max(0, Math.min(100, Math.round(val)));
          }
        });
      }

      return {
        version: 1,
        selectedCarId,
        selectedBikeId,
        vehicleHealth,
      };
    } catch {
      return def;
    }
  }

  private save(): void {
    try {
      window.localStorage.setItem(GARAGE_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore restricted WebView storage errors
    }
  }

  public getSelectedCarId(): string {
    return this.state.selectedCarId;
  }

  public getSelectedBikeId(): string {
    return this.state.selectedBikeId;
  }

  public getSelectedVehicle(kind: 'car' | 'bike'): VehicleCatalogItem {
    const id = kind === 'car' ? this.state.selectedCarId : this.state.selectedBikeId;
    return (
      findVehicleCatalogItem(id) ??
      findVehicleCatalogItem(kind === 'car' ? DEFAULT_CAR_ID : DEFAULT_BIKE_ID)!
    );
  }

  public getHealth(vehicleId: string): number {
    const val = this.state.vehicleHealth[vehicleId];
    return typeof val === 'number' ? Math.max(0, Math.min(100, Math.round(val))) : 100;
  }

  public getHealthMap(): Record<string, number> {
    const map: Record<string, number> = {};
    this.shop.getOwnedVehicleIds().forEach((id) => {
      map[id] = this.getHealth(id);
    });
    return map;
  }

  public applyDamage(vehicleId: string, amount: number): number {
    if (!Number.isFinite(amount) || amount <= 0) return this.getHealth(vehicleId);
    const next = Math.max(10, Math.round(this.getHealth(vehicleId) - amount));
    this.state.vehicleHealth[vehicleId] = next;
    this.save();
    return next;
  }

  public getRepairCost(vehicleId: string): number {
    const missing = Math.max(0, 100 - this.getHealth(vehicleId));
    if (missing <= 0) return 0;
    return Math.max(15, Math.ceil(missing * 0.8));
  }

  public selectVehicle(id: string): ShopTransactionResult {
    const item = findVehicleCatalogItem(id);
    if (!item || !this.shop.ownsVehicle(id)) {
      return { ok: false, code: 'not_found', message: 'Unlock this vehicle in the Shop first.' };
    }
    if (item.kind === 'car') {
      this.state.selectedCarId = id;
    } else {
      this.state.selectedBikeId = id;
    }
    if (typeof this.state.vehicleHealth[id] !== 'number') {
      this.state.vehicleHealth[id] = 100;
    }
    this.save();
    return {
      ok: true,
      code: 'selected',
      message: `${item.name} spawned at Bhai Garage!`,
    };
  }

  public repairVehicle(id: string): ShopTransactionResult {
    const item = findVehicleCatalogItem(id);
    if (!item || !this.shop.ownsVehicle(id)) {
      return { ok: false, code: 'not_found', message: 'Vehicle not owned.' };
    }
    const cost = this.getRepairCost(id);
    if (cost <= 0) {
      return {
        ok: true,
        code: 'already_repaired',
        message: `${item.name} is already at 100% condition.`,
      };
    }
    if (!this.money.canAfford(cost)) {
      const short = cost - this.money.getBalance();
      return {
        ok: false,
        code: 'insufficient_funds',
        message: `Need ${short} more coins to repair ${item.name}.`,
      };
    }
    this.money.spendCoins(cost);
    this.state.vehicleHealth[id] = 100;
    this.save();
    return {
      ok: true,
      code: 'repaired',
      message: `Repaired ${item.name} to 100% for ${cost} coins!`,
    };
  }

  public reset(): void {
    this.state = createDefaultGarageState();
    this.save();
  }
}
