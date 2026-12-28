import { DEFAULT_BIKE_ID, DEFAULT_CAR_ID } from '../economy/catalog';

const HEALTH_STORAGE_KEY = 'sheru_bhai_vehicle_health_v1';
const LEGACY_GARAGE_KEY = 'sheru_bhai_garage_v1';

export type VehicleDamageStage = 'pristine' | 'scratched' | 'smoking' | 'disabled';

interface StoredHealthState {
  version: 1;
  health: Record<string, number>;
  dirt: Record<string, number>;
}

function createDefaultHealthState(): StoredHealthState {
  return {
    version: 1,
    health: {
      [DEFAULT_CAR_ID]: 100,
      [DEFAULT_BIKE_ID]: 100,
    },
    dirt: {
      [DEFAULT_CAR_ID]: 0,
      [DEFAULT_BIKE_ID]: 0,
    },
  };
}

/**
 * Reusable VehicleHealthManager for Part 13.
 * Stores per-vehicle health (0..100%) and dirtiness (0..100%), migrates legacy Part 9
 * health data from sheru_bhai_garage_v1, and persists across sessions via localStorage.
 * Health can reach 0% which disables normal driving until repaired.
 */
export class VehicleHealthManager {
  private state: StoredHealthState;

  constructor() {
    this.state = this.load();
  }

  private load(): StoredHealthState {
    const def = createDefaultHealthState();
    try {
      const raw = window.localStorage.getItem(HEALTH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredHealthState>;
        const health: Record<string, number> = { ...def.health };
        const dirt: Record<string, number> = { ...def.dirt };
        if (parsed.health && typeof parsed.health === 'object') {
          Object.entries(parsed.health).forEach(([id, val]) => {
            if (typeof val === 'number' && Number.isFinite(val)) {
              health[id] = Math.max(0, Math.min(100, Math.round(val)));
            }
          });
        }
        if (parsed.dirt && typeof parsed.dirt === 'object') {
          Object.entries(parsed.dirt).forEach(([id, val]) => {
            if (typeof val === 'number' && Number.isFinite(val)) {
              dirt[id] = Math.max(0, Math.min(100, val));
            }
          });
        }
        return { version: 1, health, dirt };
      }

      // One-time migration from Part 9 garage health map
      const legacyRaw = window.localStorage.getItem(LEGACY_GARAGE_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as { vehicleHealth?: Record<string, unknown> };
        if (legacy.vehicleHealth && typeof legacy.vehicleHealth === 'object') {
          Object.entries(legacy.vehicleHealth).forEach(([id, val]) => {
            if (typeof val === 'number' && Number.isFinite(val)) {
              def.health[id] = Math.max(0, Math.min(100, Math.round(val)));
            }
          });
        }
      }
      this.write(def);
    } catch {
      // Ignore restricted WebView storage errors
    }
    return def;
  }

  private write(data: StoredHealthState): void {
    try {
      window.localStorage.setItem(HEALTH_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore restricted WebView storage errors
    }
  }

  private save(): void {
    this.write(this.state);
  }

  public getHealth(vehicleId: string): number {
    const val = this.state.health[vehicleId];
    return typeof val === 'number' && Number.isFinite(val)
      ? Math.max(0, Math.min(100, Math.round(val)))
      : 100;
  }

  public getDirt(vehicleId: string): number {
    const val = this.state.dirt[vehicleId];
    return typeof val === 'number' && Number.isFinite(val)
      ? Math.max(0, Math.min(100, Math.round(val)))
      : 0;
  }

  public getHealthMap(ownedIds: string[]): Record<string, number> {
    const map: Record<string, number> = {};
    ownedIds.forEach((id) => {
      map[id] = this.getHealth(id);
    });
    return map;
  }

  public getDirtMap(ownedIds: string[]): Record<string, number> {
    const map: Record<string, number> = {};
    ownedIds.forEach((id) => {
      map[id] = this.getDirt(id);
    });
    return map;
  }

  public getDamageStage(vehicleId: string): VehicleDamageStage {
    const hp = this.getHealth(vehicleId);
    if (hp <= 0) return 'disabled';
    if (hp < 45) return 'smoking';
    if (hp < 78) return 'scratched';
    return 'pristine';
  }

  public applyCollisionDamage(vehicleId: string, amount: number): number {
    if (!Number.isFinite(amount) || amount <= 0) return this.getHealth(vehicleId);
    const next = Math.max(0, Math.round(this.getHealth(vehicleId) - amount));
    this.state.health[vehicleId] = next;
    // Slight scuff/dirt bump on collision
    const curDirt = this.state.dirt[vehicleId] ?? 0;
    this.state.dirt[vehicleId] = Math.min(100, curDirt + Math.min(8, amount * 0.6));
    this.save();
    return next;
  }

  public accumulateDirt(vehicleId: string, dt: number, absSpeed: number, rainy: boolean): number {
    if (absSpeed < 0.8 || dt <= 0) return this.getDirt(vehicleId);
    const cur = this.state.dirt[vehicleId] ?? 0;
    const rate = (rainy ? 0.55 : 0.14) * Math.min(2.2, absSpeed / 12);
    const next = Math.min(100, cur + rate * dt);
    this.state.dirt[vehicleId] = next;
    return Math.round(next);
  }

  public restoreHealth(vehicleId: string, value = 100): number {
    const clamped = Math.max(0, Math.min(100, Math.round(value)));
    this.state.health[vehicleId] = clamped;
    this.save();
    return clamped;
  }

  public cleanVehicle(vehicleId: string): void {
    this.state.dirt[vehicleId] = 0;
    this.save();
  }

  public persistSnapshot(): void {
    this.save();
  }

  public reset(): void {
    this.state = createDefaultHealthState();
    this.save();
  }
}
