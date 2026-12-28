import type { MoneyManager } from '../economy/MoneyManager';
import type { MissionId, MissionStatus, ProgressSnapshot } from '../types';

const STORAGE_KEY = 'sheru_bhai_progress_v1';

/** Ordered progression sequence: completing each mission unlocks the next. */
export const MISSION_ORDER: MissionId[] = [
  'police_chase',
  'city_delivery',
  'car_driving',
  'coin_collection',
  'city_time_trial',
  'ten_minute_challenge',
];

const ALWAYS_UNLOCKED_IDS: MissionId[] = ['police_chase', 'ten_minute_challenge'];

export const MISSION_UNLOCK_LABELS: Record<MissionId, string> = {
  police_chase: 'Available from start',
  city_delivery: 'Complete Police Chase Challenge',
  car_driving: 'Complete City Delivery',
  coin_collection: 'Complete Car Driving Challenge',
  city_time_trial: 'Complete Coin Collection',
  ten_minute_challenge: 'Special Challenge · Always Available',
};

interface StoredProgress {
  version: 1;
  coins: number;
  completedIds: MissionId[];
  unlockedIds: MissionId[];
}

const VALID_IDS = new Set<string>(MISSION_ORDER);

function createDefaultProgress(): StoredProgress {
  return {
    version: 1,
    coins: 0,
    completedIds: [],
    unlockedIds: [...ALWAYS_UNLOCKED_IDS],
  };
}

function sanitizeIdList(value: unknown, fallback: MissionId[]): MissionId[] {
  if (!Array.isArray(value)) return [...fallback];
  const seen = new Set<MissionId>();
  for (const item of value) {
    if (typeof item === 'string' && VALID_IDS.has(item)) {
      seen.add(item as MissionId);
    }
  }
  return Array.from(seen);
}

/**
 * Saves and restores mission unlocks, completions, and in-game coins via localStorage.
 * Safely degrades in restricted WebViews where storage access may throw.
 */
export class ProgressManager {
  private state: StoredProgress;
  private wallet: MoneyManager | null = null;

  constructor() {
    this.state = this.load();
  }

  public attachWallet(wallet: MoneyManager): void {
    this.wallet = wallet;
    this.state.coins = wallet.getBalance();
    this.save();
  }

  private load(): StoredProgress {
    const def = createDefaultProgress();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<StoredProgress>;
      const completedIds = sanitizeIdList(parsed.completedIds, []);
      const unlockedIds = sanitizeIdList(parsed.unlockedIds, [...ALWAYS_UNLOCKED_IDS]);
      ALWAYS_UNLOCKED_IDS.forEach((reqId) => {
        if (!unlockedIds.includes(reqId)) {
          unlockedIds.push(reqId);
        }
      });
      // Guarantee consistency: any completed mission implies the next mission is unlocked
      completedIds.forEach((id) => {
        const idx = MISSION_ORDER.indexOf(id);
        if (idx >= 0 && idx + 1 < MISSION_ORDER.length) {
          const nextId = MISSION_ORDER[idx + 1];
          if (!unlockedIds.includes(nextId)) unlockedIds.push(nextId);
        }
      });
      const coins =
        typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) && parsed.coins >= 0
          ? Math.floor(parsed.coins)
          : 0;
      return {
        version: 1,
        coins,
        completedIds,
        unlockedIds,
      };
    } catch {
      return def;
    }
  }

  private save(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota or restricted webview errors
    }
  }

  public getCoins(): number {
    return this.wallet ? this.wallet.getBalance() : this.state.coins;
  }

  public isUnlocked(id: MissionId): boolean {
    return this.state.unlockedIds.includes(id);
  }

  public isCompleted(id: MissionId): boolean {
    return this.state.completedIds.includes(id);
  }

  public getStatus(id: MissionId): MissionStatus {
    if (this.isCompleted(id)) return 'completed';
    if (this.isUnlocked(id)) return 'available';
    return 'locked';
  }

  public addCoins(amount: number): number {
    if (!Number.isFinite(amount) || amount <= 0) return this.getCoins();
    if (this.wallet) {
      const next = this.wallet.addCoins(amount);
      this.state.coins = next;
      this.save();
      return next;
    }
    this.state.coins += Math.floor(amount);
    this.save();
    return this.state.coins;
  }

  /**
   * Records mission completion, awards coins (full reward first time, 25% replay bonus),
   * and unlocks the next mission in sequence.
   */
  public recordMissionComplete(
    id: MissionId,
    baseRewardCoins: number,
  ): { awardedCoins: number; isFirstClear: boolean; unlockedNextId: MissionId | null } {
    const isFirstClear = !this.state.completedIds.includes(id);
    const awardedCoins = isFirstClear
      ? baseRewardCoins
      : Math.max(25, Math.round(baseRewardCoins * 0.25));

    if (isFirstClear) {
      this.state.completedIds.push(id);
    }
    if (this.wallet) {
      this.state.coins = this.wallet.addCoins(awardedCoins);
    } else {
      this.state.coins += awardedCoins;
    }

    let unlockedNextId: MissionId | null = null;
    const idx = MISSION_ORDER.indexOf(id);
    if (idx >= 0 && idx + 1 < MISSION_ORDER.length) {
      const nextId = MISSION_ORDER[idx + 1];
      if (!this.state.unlockedIds.includes(nextId)) {
        this.state.unlockedIds.push(nextId);
        unlockedNextId = nextId;
      }
    }

    this.save();
    return { awardedCoins, isFirstClear, unlockedNextId };
  }

  public getSnapshot(): ProgressSnapshot {
    return {
      coins: this.getCoins(),
      completedIds: [...this.state.completedIds],
      unlockedIds: [...this.state.unlockedIds],
    };
  }

  public resetProgress(): void {
    this.state = createDefaultProgress();
    if (this.wallet) {
      this.state.coins = this.wallet.getBalance();
    }
    this.save();
  }
}
