import type { ShopTransactionResult } from '../types';
import type { MoneyManager } from './MoneyManager';
import { findShopItem } from './shopItemsCatalog';

const INVENTORY_STORAGE_KEY = 'sheru_bhai_inventory_v1';

interface StoredInventory {
  version: 1;
  items: Record<string, number>;
  totalPurchased: number;
  totalSold: number;
}

/**
 * Persistent player inventory backed by localStorage and synchronized atomically
 * with MoneyManager (virtual in-game coins only).
 */
export class InventoryManager {
  private readonly money: MoneyManager;
  private items: Record<string, number> = {};
  private totalPurchased = 0;
  private totalSold = 0;

  constructor(money: MoneyManager) {
    this.money = money;
    this.load();
  }

  private load(): void {
    try {
      const raw = window.localStorage.getItem(INVENTORY_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<StoredInventory>;
      const cleanItems: Record<string, number> = {};
      if (parsed.items && typeof parsed.items === 'object') {
        Object.entries(parsed.items).forEach(([id, qty]) => {
          if (findShopItem(id) && typeof qty === 'number' && Number.isFinite(qty) && qty > 0) {
            cleanItems[id] = Math.floor(qty);
          }
        });
      }
      this.items = cleanItems;
      this.totalPurchased =
        typeof parsed.totalPurchased === 'number' && parsed.totalPurchased >= 0
          ? Math.floor(parsed.totalPurchased)
          : 0;
      this.totalSold =
        typeof parsed.totalSold === 'number' && parsed.totalSold >= 0
          ? Math.floor(parsed.totalSold)
          : 0;
    } catch {
      // Ignore restricted WebView storage errors
    }
  }

  private save(): void {
    try {
      const payload: StoredInventory = {
        version: 1,
        items: this.items,
        totalPurchased: this.totalPurchased,
        totalSold: this.totalSold,
      };
      window.localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore restricted WebView storage errors
    }
  }

  public getQuantity(itemId: string): number {
    return this.items[itemId] ?? 0;
  }

  public getItemsSnapshot(): Record<string, number> {
    return { ...this.items };
  }

  public getTotalItemCount(): number {
    return Object.values(this.items).reduce((sum, qty) => sum + qty, 0);
  }

  public getStats(): { totalPurchased: number; totalSold: number } {
    return {
      totalPurchased: this.totalPurchased,
      totalSold: this.totalSold,
    };
  }

  public buyItem(itemId: string, rawQty: number): ShopTransactionResult {
    const item = findShopItem(itemId);
    if (!item) {
      return { ok: false, code: 'not_found', message: 'Product not found.' };
    }
    const qty = Math.max(1, Math.min(99, Math.floor(rawQty)));
    const totalCost = item.buyPrice * qty;

    if (!this.money.canAfford(totalCost)) {
      const missing = totalCost - this.money.getBalance();
      return {
        ok: false,
        code: 'insufficient_funds',
        message: `Need ${missing} more coins to buy ${qty}× ${item.name}.`,
      };
    }

    const spent = this.money.spendCoins(totalCost);
    if (!spent) {
      return {
        ok: false,
        code: 'insufficient_funds',
        message: `Insufficient coins for ${qty}× ${item.name}.`,
      };
    }

    this.items[itemId] = (this.items[itemId] ?? 0) + qty;
    this.totalPurchased += qty;
    this.save();

    return {
      ok: true,
      code: 'purchased',
      message: `Bought ${qty}× ${item.name} for ${totalCost} coins!`,
    };
  }

  public sellItem(itemId: string, rawQty: number): ShopTransactionResult {
    const item = findShopItem(itemId);
    if (!item) {
      return { ok: false, code: 'not_found', message: 'Product not found.' };
    }
    if (!item.sellable) {
      return { ok: false, code: 'not_found', message: `${item.name} cannot be sold.` };
    }
    const owned = this.getQuantity(itemId);
    if (owned <= 0) {
      return { ok: false, code: 'not_found', message: `You don't own any ${item.name}.` };
    }
    const qty = Math.max(1, Math.min(owned, Math.floor(rawQty)));
    const payout = item.sellPrice * qty;

    const nextQty = owned - qty;
    if (nextQty <= 0) {
      delete this.items[itemId];
    } else {
      this.items[itemId] = nextQty;
    }

    this.money.addCoins(payout);
    this.totalSold += qty;
    this.save();

    return {
      ok: true,
      code: 'sold',
      message: `Sold ${qty}× ${item.name} for +${payout} coins!`,
    };
  }

  public consumeItem(itemId: string): boolean {
    const owned = this.getQuantity(itemId);
    if (owned <= 0) return false;
    const nextQty = owned - 1;
    if (nextQty <= 0) {
      delete this.items[itemId];
    } else {
      this.items[itemId] = nextQty;
    }
    this.save();
    return true;
  }

  public reset(): void {
    this.items = {};
    this.totalPurchased = 0;
    this.totalSold = 0;
    this.save();
  }
}
