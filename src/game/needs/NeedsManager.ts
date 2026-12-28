const NEEDS_STORAGE_KEY = 'sheru_bhai_needs_v1';

export const LOW_HUNGER_THRESHOLD = 20;
export const SPRINT_RESUME_ENERGY = 12;

export interface NeedsSnapshot {
  hunger: number; // 0..100 integer for HUD
  energy: number; // 0..100 integer for HUD
  lowHunger: boolean;
  exhausted: boolean;
}

interface StoredNeedsState {
  version: 1;
  hunger: number;
  energy: number;
}

export interface NeedsUpdateInput {
  dt: number;
  isMoving: boolean;
  isSprinting: boolean;
  isDriving: boolean;
  pose: 'none' | 'sit' | 'sleep';
}

function clamp100(val: number): number {
  if (!Number.isFinite(val)) return 100;
  return Math.max(0, Math.min(100, val));
}

/**
 * Manages Sheru Bhai's Hunger (0..100) and Energy / Stamina (0..100).
 * - Hunger decreases gently during active gameplay (no harsh damage penalty).
 * - Sprinting drains energy; walking, standing idle, sitting, or sleeping restores it.
 * - Exhaustion locks sprinting briefly until stamina recovers to SPRINT_RESUME_ENERGY.
 * - Persists safely to localStorage without breaking any existing save keys.
 */
export class NeedsManager {
  private hunger = 88;
  private energy = 100;
  private exhausted = false;
  private persistTimer = 0;

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      const raw = window.localStorage.getItem(NEEDS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<StoredNeedsState>;
      if (typeof parsed.hunger === 'number' && Number.isFinite(parsed.hunger)) {
        this.hunger = clamp100(parsed.hunger);
      }
      if (typeof parsed.energy === 'number' && Number.isFinite(parsed.energy)) {
        this.energy = clamp100(parsed.energy);
      }
      this.exhausted = this.energy <= 0;
    } catch {
      // Safe fallback to healthy defaults on missing/corrupt storage
    }
  }

  public save(): void {
    try {
      const payload: StoredNeedsState = {
        version: 1,
        hunger: Math.round(this.hunger * 10) / 10,
        energy: Math.round(this.energy * 10) / 10,
      };
      window.localStorage.setItem(NEEDS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore restricted WebView storage errors
    }
  }

  public canSprint(): boolean {
    return !this.exhausted && this.energy > 0.5;
  }

  public isLowHunger(): boolean {
    return this.hunger < LOW_HUNGER_THRESHOLD;
  }

  public update(input: NeedsUpdateInput): NeedsSnapshot {
    const dt = Math.max(0, Math.min(0.1, input.dt));

    // Gentle hunger decay (slow while resting/idle, slightly faster while active)
    const hungerDrainRate =
      input.pose !== 'none'
        ? 0.04
        : input.isSprinting
          ? 0.42
          : input.isMoving
            ? 0.24
            : input.isDriving
              ? 0.14
              : 0.1;
    this.hunger = clamp100(this.hunger - hungerDrainRate * dt);

    // Energy / stamina drain & recovery
    if (input.pose === 'sleep') {
      this.energy = clamp100(this.energy + 18 * dt);
    } else if (input.pose === 'sit') {
      this.energy = clamp100(this.energy + 10.5 * dt);
    } else if (input.isSprinting && !this.exhausted && !input.isDriving) {
      // Low hunger gives only a very mild stamina drain bump (no punishing damage)
      const drain = this.isLowHunger() ? 13.5 : 10.5;
      this.energy = clamp100(this.energy - drain * dt);
      if (this.energy <= 0.1) {
        this.energy = 0;
        this.exhausted = true;
      }
    } else if (input.isMoving && !input.isDriving) {
      this.energy = clamp100(this.energy + 2.8 * dt);
    } else {
      // Standing idle or seated inside a vehicle gently restores energy
      this.energy = clamp100(this.energy + 5.8 * dt);
    }

    if (this.exhausted && this.energy >= SPRINT_RESUME_ENERGY) {
      this.exhausted = false;
    }

    this.persistTimer += dt;
    if (this.persistTimer >= 3.0) {
      this.persistTimer = 0;
      this.save();
    }

    return this.getSnapshot();
  }

  public restore(hungerDelta: number, energyDelta: number): NeedsSnapshot {
    this.hunger = clamp100(this.hunger + hungerDelta);
    this.energy = clamp100(this.energy + energyDelta);
    if (this.energy >= SPRINT_RESUME_ENERGY) {
      this.exhausted = false;
    }
    this.save();
    return this.getSnapshot();
  }

  public getSnapshot(): NeedsSnapshot {
    return {
      hunger: Math.round(this.hunger),
      energy: Math.round(this.energy),
      lowHunger: this.isLowHunger(),
      exhausted: this.exhausted,
    };
  }

  public reset(): void {
    this.hunger = 88;
    this.energy = 100;
    this.exhausted = false;
    this.persistTimer = 0;
    this.save();
  }
}
