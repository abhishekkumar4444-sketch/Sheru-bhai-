import type { ShopTransactionResult } from '../types';
import { DEFAULT_BIKE_ID, DEFAULT_CAR_ID, findVehicleCatalogItem } from '../economy/catalog';
import type { MoneyManager } from '../economy/MoneyManager';

const FUEL_STORAGE_KEY = 'sheru_bhai_fuel_v1';

export const FUEL_PRICE_PER_LITER = 2; // Virtual coins per liter
export const LOW_FUEL_THRESHOLD_PCT = 20;
export const EMERGENCY_FUEL_COST = 25;
export const EMERGENCY_FUEL_ADD_PCT = 28;

interface StoredFuelState {
  version: 1;
  fuelPercent: Record<string, number>;
}

function createDefaultFuelState(): StoredFuelState {
  return {
    version: 1,
    fuelPercent: {
      [DEFAULT_CAR_ID]: 100,
      [DEFAULT_BIKE_ID]: 100,
    },
  };
}

export interface FuelQuote {
  vehicleId: string;
  currentPercent: number;
  tankLiters: number;
  currentLiters: number;
  missingLiters: number;
  addedLiters: number;
  nextPercent: number;
  cost: number;
}

export interface FuelTickResult {
  fuel: number;
  lowFuel: boolean;
  empty: boolean;
}

/**
 * Reusable FuelManager for Part 13.
 * Tracks per-vehicle tank level (0..100%), consumption scaled by engine run/throttle/speed,
 * virtual-coin refueling quotes with duplicate-transaction protection, emergency roadside
 * fuel assist, and localStorage persistence. Zero real-money payments.
 */
export class FuelManager {
  private state: StoredFuelState;
  private txInFlight = false;
  private lastTxKey = '';
  private lastTxAt = 0;

  constructor() {
    this.state = this.load();
  }

  private load(): StoredFuelState {
    const def = createDefaultFuelState();
    try {
      const raw = window.localStorage.getItem(FUEL_STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<StoredFuelState>;
      const fuelPercent: Record<string, number> = { ...def.fuelPercent };
      if (parsed.fuelPercent && typeof parsed.fuelPercent === 'object') {
        Object.entries(parsed.fuelPercent).forEach(([id, val]) => {
          if (typeof val === 'number' && Number.isFinite(val)) {
            fuelPercent[id] = Math.max(0, Math.min(100, val));
          }
        });
      }
      return { version: 1, fuelPercent };
    } catch {
      return def;
    }
  }

  private save(): void {
    try {
      window.localStorage.setItem(FUEL_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore restricted WebView storage errors
    }
  }

  public getTankCapacityLiters(vehicleId: string): number {
    const spec = findVehicleCatalogItem(vehicleId);
    if (!spec) return 50;
    if (spec.kind === 'bike') return 18;
    return spec.bodyStyle === 'suv' ? 60 : 50;
  }

  public getFuelPercent(vehicleId: string): number {
    const val = this.state.fuelPercent[vehicleId];
    if (typeof val !== 'number' || !Number.isFinite(val)) return 100;
    return Math.max(0, Math.min(100, val));
  }

  public getFuelRounded(vehicleId: string): number {
    return Math.round(this.getFuelPercent(vehicleId));
  }

  public getFuelMap(ownedIds: string[]): Record<string, number> {
    const out: Record<string, number> = {};
    ownedIds.forEach((id) => {
      out[id] = this.getFuelRounded(id);
    });
    return out;
  }

  /**
   * Consumes fuel smoothly based on vehicle class, idle engine, throttle load, and speed.
   * Persists periodically (called from engine loop) so driving remains smooth on Android.
   */
  public consumeFuel(
    vehicleId: string,
    kind: 'car' | 'bike',
    bodyStyle: 'sedan' | 'suv' | undefined,
    dt: number,
    engineRunning: boolean,
    throttle: number,
    brakeReverse: boolean,
    absSpeed: number,
  ): FuelTickResult {
    const current = this.getFuelPercent(vehicleId);
    if (!engineRunning || current <= 0 || dt <= 0) {
      return {
        fuel: current,
        lowFuel: current > 0 && current <= LOW_FUEL_THRESHOLD_PCT,
        empty: current <= 0,
      };
    }

    // Percentage per second tuned so a full tank lasts several enjoyable city loops
    // while still making petrol stations feel rewarding and relevant.
    const idleRate = kind === 'bike' ? 0.045 : bodyStyle === 'suv' ? 0.095 : 0.07;
    const throttleRate = kind === 'bike' ? 0.24 : bodyStyle === 'suv' ? 0.42 : 0.32;
    const speedRate = kind === 'bike' ? 0.008 : bodyStyle === 'suv' ? 0.015 : 0.012;

    const load = Math.max(throttle, brakeReverse ? 0.45 : 0);
    const drain = (idleRate + throttleRate * load + speedRate * absSpeed) * dt;
    const next = Math.max(0, current - drain);
    this.state.fuelPercent[vehicleId] = next;

    return {
      fuel: next,
      lowFuel: next > 0 && next <= LOW_FUEL_THRESHOLD_PCT,
      empty: next <= 0.01,
    };
  }

  public persistSnapshot(): void {
    this.save();
  }

  public addFuelPercent(vehicleId: string, addPercent: number): number {
    if (!Number.isFinite(addPercent) || addPercent <= 0) return this.getFuelPercent(vehicleId);
    const next = Math.max(0, Math.min(100, this.getFuelPercent(vehicleId) + addPercent));
    this.state.fuelPercent[vehicleId] = next;
    this.save();
    return next;
  }

  public getRefuelQuote(vehicleId: string, requestedLiters: number): FuelQuote {
    const tankLiters = this.getTankCapacityLiters(vehicleId);
    const currentPercent = this.getFuelPercent(vehicleId);
    const currentLiters = (currentPercent / 100) * tankLiters;
    const missingLiters = Math.max(0, tankLiters - currentLiters);
    const addedLiters = Math.max(0, Math.min(missingLiters, requestedLiters));
    const roundedAdded = Math.round(addedLiters * 10) / 10;
    const cost = roundedAdded > 0.05 ? Math.max(2, Math.ceil(roundedAdded * FUEL_PRICE_PER_LITER)) : 0;
    const nextPercent = Math.min(100, ((currentLiters + addedLiters) / tankLiters) * 100);

    return {
      vehicleId,
      currentPercent: Math.round(currentPercent),
      tankLiters,
      currentLiters: Math.round(currentLiters * 10) / 10,
      missingLiters: Math.round(missingLiters * 10) / 10,
      addedLiters: roundedAdded,
      nextPercent: Math.round(nextPercent),
      cost,
    };
  }

  public refuelVehicle(
    vehicleId: string,
    requestedLiters: number,
    money: MoneyManager,
    txKey?: string,
  ): ShopTransactionResult {
    const now = Date.now();
    if (this.txInFlight || (txKey && txKey === this.lastTxKey && now - this.lastTxAt < 1200)) {
      return { ok: false, code: 'duplicate_tx', message: 'Transaction already processing.' };
    }
    this.txInFlight = true;
    try {
      const spec = findVehicleCatalogItem(vehicleId);
      if (!spec) {
        return { ok: false, code: 'not_found', message: 'Vehicle not found.' };
      }
      const quote = this.getRefuelQuote(vehicleId, requestedLiters);
      if (quote.addedLiters <= 0.05 || quote.cost <= 0) {
        return { ok: true, code: 'already_full', message: `${spec.name} tank is already full!` };
      }
      if (!money.canAfford(quote.cost)) {
        const short = quote.cost - money.getBalance();
        return {
          ok: false,
          code: 'insufficient_funds',
          message: `Need ${short} more coins for ${quote.addedLiters}L fuel.`,
        };
      }
      if (!money.spendCoins(quote.cost)) {
        return { ok: false, code: 'insufficient_funds', message: 'Insufficient coins.' };
      }
      this.state.fuelPercent[vehicleId] = quote.nextPercent;
      this.save();
      if (txKey) {
        this.lastTxKey = txKey;
        this.lastTxAt = now;
      }
      return {
        ok: true,
        code: 'refueled',
        message: `Refueled +${quote.addedLiters}L (${quote.nextPercent}%) for ${quote.cost} coins!`,
      };
    } finally {
      this.txInFlight = false;
    }
  }

  /**
   * Smartphone roadside fuel canister delivery so the player is never permanently stranded.
   * Charges 25 virtual coins normally; if tank is completely empty and player lacks coins,
   * Vikram sends a complimentary 15% reserve canister so free roam stays playable.
   */
  public requestEmergencyFuel(vehicleId: string, money: MoneyManager): ShopTransactionResult {
    if (this.txInFlight) {
      return { ok: false, code: 'duplicate_tx', message: 'Fuel request already processing.' };
    }
    this.txInFlight = true;
    try {
      const spec = findVehicleCatalogItem(vehicleId);
      if (!spec) {
        return { ok: false, code: 'not_found', message: 'Vehicle not found.' };
      }
      const cur = this.getFuelPercent(vehicleId);
      if (cur >= 95) {
        return { ok: true, code: 'already_full', message: `${spec.name} already has plenty of fuel.` };
      }
      if (money.canAfford(EMERGENCY_FUEL_COST)) {
        money.spendCoins(EMERGENCY_FUEL_COST);
        const next = Math.round(this.addFuelPercent(vehicleId, EMERGENCY_FUEL_ADD_PCT));
        return {
          ok: true,
          code: 'refueled',
          message: `Emergency fuel delivered to ${spec.name} (${next}%) for ${EMERGENCY_FUEL_COST} coins!`,
        };
      }
      if (cur <= 0.5) {
        const next = Math.round(this.addFuelPercent(vehicleId, 18));
        return {
          ok: true,
          code: 'refueled',
          message: `Vikram sent a free reserve canister (${next}%)! Visit Petrol Station soon.`,
        };
      }
      const short = EMERGENCY_FUEL_COST - money.getBalance();
      return {
        ok: false,
        code: 'insufficient_funds',
        message: `Need ${short} more coins for emergency fuel delivery.`,
      };
    } finally {
      this.txInFlight = false;
    }
  }

  public reset(): void {
    this.state = createDefaultFuelState();
    this.save();
  }
}
