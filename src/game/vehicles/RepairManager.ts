import type { ShopTransactionResult } from '../types';
import { findVehicleCatalogItem } from '../economy/catalog';
import type { MoneyManager } from '../economy/MoneyManager';
import type { ShopManager } from '../economy/ShopManager';
import type { FuelManager } from './FuelManager';
import type { VehicleHealthManager } from './VehicleHealthManager';

export const WASH_COST_COINS = 20;
export const ROADSIDE_REPAIR_SURCHARGE = 25;
export const SERVICE_FUEL_TOPUP_PCT = 25;

export interface RepairServiceQuotes {
  vehicleId: string;
  health: number;
  dirt: number;
  fuel: number;
  repairCost: number;
  washCost: number;
  serviceCost: number;
}

/**
 * Reusable RepairManager for Part 13.
 * Coordinates Mechanic Garage services (Repair, Wash, Full Service) and smartphone
 * roadside tow/repair assistance with MoneyManager, VehicleHealthManager, and FuelManager.
 * Guards against duplicate clicks/transactions.
 */
export class RepairManager {
  private readonly money: MoneyManager;
  private readonly shop: ShopManager;
  private readonly health: VehicleHealthManager;
  private readonly fuel: FuelManager;
  private txInFlight = false;
  private lastTxKey = '';
  private lastTxAt = 0;

  constructor(
    money: MoneyManager,
    shop: ShopManager,
    health: VehicleHealthManager,
    fuel: FuelManager,
  ) {
    this.money = money;
    this.shop = shop;
    this.health = health;
    this.fuel = fuel;
  }

  public getRepairCost(vehicleId: string): number {
    const missing = Math.max(0, 100 - this.health.getHealth(vehicleId));
    if (missing <= 0) return 0;
    return Math.max(15, Math.ceil(missing * 0.8));
  }

  public getWashCost(vehicleId: string): number {
    return this.health.getDirt(vehicleId) > 5 ? WASH_COST_COINS : 0;
  }

  public getServiceQuotes(vehicleId: string): RepairServiceQuotes {
    const hp = this.health.getHealth(vehicleId);
    const dirt = this.health.getDirt(vehicleId);
    const fuelPct = this.fuel.getFuelRounded(vehicleId);
    const repairCost = this.getRepairCost(vehicleId);
    const washCost = this.getWashCost(vehicleId);
    const needsFuel = fuelPct < 98;
    const rawBundle = repairCost + washCost + (needsFuel ? 25 : 0);
    // Bundle discount for Full Service
    const serviceCost = rawBundle > 0 ? Math.max(25, Math.ceil(rawBundle * 0.85)) : 0;

    return {
      vehicleId,
      health: hp,
      dirt,
      fuel: fuelPct,
      repairCost,
      washCost,
      serviceCost,
    };
  }

  private runGuardedTx(txKey: string | undefined, fn: () => ShopTransactionResult): ShopTransactionResult {
    const now = Date.now();
    if (this.txInFlight || (txKey && txKey === this.lastTxKey && now - this.lastTxAt < 1000)) {
      return { ok: false, code: 'duplicate_tx', message: 'Service already in progress.' };
    }
    this.txInFlight = true;
    try {
      const result = fn();
      if (txKey && result.ok) {
        this.lastTxKey = txKey;
        this.lastTxAt = now;
      }
      return result;
    } finally {
      this.txInFlight = false;
    }
  }

  public performRepair(vehicleId: string, txKey?: string): ShopTransactionResult {
    return this.runGuardedTx(txKey, () => {
      const item = findVehicleCatalogItem(vehicleId);
      if (!item || !this.shop.ownsVehicle(vehicleId)) {
        return { ok: false, code: 'not_found', message: 'Vehicle not owned.' };
      }
      const cost = this.getRepairCost(vehicleId);
      if (cost <= 0) {
        return {
          ok: true,
          code: 'already_repaired',
          message: `${item.name} is already at 100% health.`,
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
      this.health.restoreHealth(vehicleId, 100);
      return {
        ok: true,
        code: 'repaired',
        message: `Repaired ${item.name} to 100% for ${cost} coins!`,
      };
    });
  }

  public performWash(vehicleId: string, txKey?: string): ShopTransactionResult {
    return this.runGuardedTx(txKey, () => {
      const item = findVehicleCatalogItem(vehicleId);
      if (!item || !this.shop.ownsVehicle(vehicleId)) {
        return { ok: false, code: 'not_found', message: 'Vehicle not owned.' };
      }
      const cost = this.getWashCost(vehicleId);
      if (cost <= 0) {
        return {
          ok: true,
          code: 'already_clean',
          message: `${item.name} is already sparkling clean!`,
        };
      }
      if (!this.money.canAfford(cost)) {
        const short = cost - this.money.getBalance();
        return {
          ok: false,
          code: 'insufficient_funds',
          message: `Need ${short} more coins to wash ${item.name}.`,
        };
      }
      this.money.spendCoins(cost);
      this.health.cleanVehicle(vehicleId);
      return {
        ok: true,
        code: 'washed',
        message: `Washed ${item.name} spotless for ${cost} coins!`,
      };
    });
  }

  public performService(vehicleId: string, txKey?: string): ShopTransactionResult {
    return this.runGuardedTx(txKey, () => {
      const item = findVehicleCatalogItem(vehicleId);
      if (!item || !this.shop.ownsVehicle(vehicleId)) {
        return { ok: false, code: 'not_found', message: 'Vehicle not owned.' };
      }
      const quotes = this.getServiceQuotes(vehicleId);
      if (quotes.serviceCost <= 0) {
        return {
          ok: true,
          code: 'already_repaired',
          message: `${item.name} is already fully serviced!`,
        };
      }
      if (!this.money.canAfford(quotes.serviceCost)) {
        const short = quotes.serviceCost - this.money.getBalance();
        return {
          ok: false,
          code: 'insufficient_funds',
          message: `Need ${short} more coins for Full Service.`,
        };
      }
      this.money.spendCoins(quotes.serviceCost);
      this.health.restoreHealth(vehicleId, 100);
      this.health.cleanVehicle(vehicleId);
      this.fuel.addFuelPercent(vehicleId, SERVICE_FUEL_TOPUP_PCT);
      return {
        ok: true,
        code: 'serviced',
        message: `Full Service complete on ${item.name} (+25% fuel, 100% HP, spotless) for ${quotes.serviceCost} coins!`,
      };
    });
  }

  /**
   * Smartphone emergency mechanic roadside repair so players can recover from 0% HP anywhere.
   * Free emergency patch to 40% HP if vehicle is disabled (0%) and player lacks coins.
   */
  public requestRoadsideRepair(vehicleId: string): ShopTransactionResult {
    return this.runGuardedTx(`roadside_${vehicleId}`, () => {
      const item = findVehicleCatalogItem(vehicleId);
      if (!item || !this.shop.ownsVehicle(vehicleId)) {
        return { ok: false, code: 'not_found', message: 'Vehicle not owned.' };
      }
      const hp = this.health.getHealth(vehicleId);
      if (hp >= 95) {
        return { ok: true, code: 'already_repaired', message: `${item.name} does not need roadside repair.` };
      }
      const cost = this.getRepairCost(vehicleId) + ROADSIDE_REPAIR_SURCHARGE;
      if (this.money.canAfford(cost)) {
        this.money.spendCoins(cost);
        this.health.restoreHealth(vehicleId, 100);
        return {
          ok: true,
          code: 'repaired',
          message: `Roadside mechanic repaired ${item.name} to 100% for ${cost} coins!`,
        };
      }
      if (hp <= 0) {
        this.health.restoreHealth(vehicleId, 40);
        return {
          ok: true,
          code: 'repaired',
          message: `Vikram towed & patched ${item.name} to 40% HP! Visit Mechanic for full repair.`,
        };
      }
      const short = cost - this.money.getBalance();
      return {
        ok: false,
        code: 'insufficient_funds',
        message: `Need ${short} more coins for roadside repair.`,
      };
    });
  }
}
