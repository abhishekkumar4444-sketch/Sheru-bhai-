const ECONOMY_STORAGE_KEY = 'sheru_bhai_economy_v1';
const LEGACY_PROGRESS_KEY = 'sheru_bhai_progress_v1';

interface StoredWallet {
  version: 1;
  coins: number;
}

/**
 * Single source of truth for virtual in-game coins only.
 * Migrates any existing Part 8 balance from `sheru_bhai_progress_v1` once on first run,
 * and safely persists across sessions via localStorage.
 */
export class MoneyManager {
  private coins: number;
  private listeners: Array<(balance: number) => void> = [];

  constructor() {
    this.coins = this.load();
  }

  private load(): number {
    try {
      const raw = window.localStorage.getItem(ECONOMY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredWallet>;
        if (typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) && parsed.coins >= 0) {
          return Math.floor(parsed.coins);
        }
      }

      // One-time migration from Part 8 mission progress coin balance so players keep earned coins.
      const legacyRaw = window.localStorage.getItem(LEGACY_PROGRESS_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as { coins?: unknown };
        if (typeof legacy.coins === 'number' && Number.isFinite(legacy.coins) && legacy.coins >= 0) {
          const migrated = Math.floor(legacy.coins);
          this.writeBalance(migrated);
          return migrated;
        }
      }
    } catch {
      // Ignore restricted WebView storage errors
    }
    return 0;
  }

  private writeBalance(value: number): void {
    try {
      const payload: StoredWallet = { version: 1, coins: Math.max(0, Math.floor(value)) };
      window.localStorage.setItem(ECONOMY_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore restricted WebView storage errors
    }
  }

  private emit(): void {
    for (let i = 0; i < this.listeners.length; i++) {
      this.listeners[i](this.coins);
    }
  }

  public onChange(cb: (balance: number) => void): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter((fn) => fn !== cb);
    };
  }

  public getBalance(): number {
    return this.coins;
  }

  public canAfford(cost: number): boolean {
    if (!Number.isFinite(cost) || cost < 0) return false;
    return this.coins >= Math.ceil(cost);
  }

  public addCoins(amount: number): number {
    if (!Number.isFinite(amount) || amount <= 0) return this.coins;
    this.coins += Math.floor(amount);
    this.writeBalance(this.coins);
    this.emit();
    return this.coins;
  }

  public spendCoins(amount: number): boolean {
    if (!Number.isFinite(amount) || amount < 0) return false;
    const cost = Math.ceil(amount);
    if (this.coins < cost) return false;
    this.coins -= cost;
    this.writeBalance(this.coins);
    this.emit();
    return true;
  }

  public setBalance(amount: number): void {
    if (!Number.isFinite(amount) || amount < 0) return;
    this.coins = Math.floor(amount);
    this.writeBalance(this.coins);
    this.emit();
  }

  public reset(): void {
    this.coins = 0;
    this.writeBalance(0);
    this.emit();
  }
}
