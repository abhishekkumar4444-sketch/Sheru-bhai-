export type ShopItemCategory =
  | 'food'
  | 'water'
  | 'snacks'
  | 'fruits'
  | 'clothes'
  | 'phone'
  | 'household';

export interface ShopItemSpec {
  id: string;
  name: string;
  category: ShopItemCategory;
  categoryLabel: string;
  description: string;
  buyPrice: number;
  sellPrice: number;
  accentHex: string;
  sellable: boolean;
}

export const SHOP_CATEGORY_LABELS: Record<ShopItemCategory | 'all', string> = {
  all: 'All',
  food: 'Food',
  water: 'Drinks',
  snacks: 'Snacks',
  fruits: 'Fruits',
  clothes: 'Clothes',
  phone: 'Phone',
  household: 'Home',
};

/**
 * Fictional local grocery, restaurant & bazaar items purchasable/sellable with virtual coins only.
 */
export const SHOP_ITEMS_CATALOG: ShopItemSpec[] = [
  {
    id: 'food_burger',
    name: 'Chowk Masala Burger',
    category: 'food',
    categoryLabel: 'Food',
    description: 'Hot grilled spiced patty burger with melted cheese & chutney.',
    buyPrice: 35,
    sellPrice: 18,
    accentHex: '#f59e0b',
    sellable: true,
  },
  {
    id: 'food_pizza',
    name: 'Tandoori Pizza Slice',
    category: 'food',
    categoryLabel: 'Food',
    description: 'Stone-baked cheesy slice topped with roasted peppers & paneer.',
    buyPrice: 55,
    sellPrice: 28,
    accentHex: '#ef4444',
    sellable: true,
  },
  {
    id: 'food_sandwich',
    name: 'Grilled Club Sandwich',
    category: 'food',
    categoryLabel: 'Food',
    description: 'Toasted triple-layer veggie sandwich served crisp and warm.',
    buyPrice: 28,
    sellPrice: 14,
    accentHex: '#fb923c',
    sellable: true,
  },
  {
    id: 'food_juice',
    name: 'Fresh Mango Juice',
    category: 'food',
    categoryLabel: 'Food',
    description: 'Chilled sweet mango juice for an instant energy boost.',
    buyPrice: 22,
    sellPrice: 11,
    accentHex: '#facc15',
    sellable: true,
  },
  {
    id: 'food_fruit',
    name: 'Seasonal Fruit Bowl',
    category: 'food',
    categoryLabel: 'Food',
    description: 'Freshly sliced apples, bananas, papaya, and melon.',
    buyPrice: 25,
    sellPrice: 12,
    accentHex: '#4ade80',
    sellable: true,
  },
  {
    id: 'food_water',
    name: 'Chilled Water Bottle',
    category: 'food',
    categoryLabel: 'Food',
    description: 'Refreshing cool drinking water to recover stamina fast.',
    buyPrice: 12,
    sellPrice: 6,
    accentHex: '#38bdf8',
    sellable: true,
  },
  {
    id: 'item_water_bottle',
    name: 'Water Bottle',
    category: 'water',
    categoryLabel: 'Drinks',
    description: 'Chilled 1L mineral water for sunny city walks.',
    buyPrice: 15,
    sellPrice: 9,
    accentHex: '#38bdf8',
    sellable: true,
  },
  {
    id: 'item_masala_soda',
    name: 'Masala Soda Pack',
    category: 'water',
    categoryLabel: 'Drinks',
    description: 'Fizzy street-style lemon masala drink pack.',
    buyPrice: 25,
    sellPrice: 15,
    accentHex: '#22d3ee',
    sellable: true,
  },
  {
    id: 'item_snacks_sev',
    name: 'Crispy Snacks Mix',
    category: 'snacks',
    categoryLabel: 'Snacks',
    description: 'Crunchy roasted sev and peanut bazaar pouch.',
    buyPrice: 20,
    sellPrice: 12,
    accentHex: '#fbbf24',
    sellable: true,
  },
  {
    id: 'item_biscuit_tin',
    name: 'Chai Biscuit Tin',
    category: 'snacks',
    categoryLabel: 'Snacks',
    description: 'Classic butter biscuits paired with evening tea.',
    buyPrice: 30,
    sellPrice: 18,
    accentHex: '#f59e0b',
    sellable: true,
  },
  {
    id: 'item_mango_box',
    name: 'Seasonal Mango Box',
    category: 'fruits',
    categoryLabel: 'Fruits',
    description: 'Sweet ripe orchard mangoes packed fresh daily.',
    buyPrice: 45,
    sellPrice: 28,
    accentHex: '#fb923c',
    sellable: true,
  },
  {
    id: 'item_apple_basket',
    name: 'Fresh Fruits Basket',
    category: 'fruits',
    categoryLabel: 'Fruits',
    description: 'Assorted crisp apples, bananas, and citrus.',
    buyPrice: 35,
    sellPrice: 22,
    accentHex: '#4ade80',
    sellable: true,
  },
  {
    id: 'item_cotton_kurta',
    name: 'Cotton Kurta',
    category: 'clothes',
    categoryLabel: 'Clothes',
    description: 'Breathable everyday cotton kurta in festive weave.',
    buyPrice: 85,
    sellPrice: 50,
    accentHex: '#f472b6',
    sellable: true,
  },
  {
    id: 'item_street_cap',
    name: 'Bazaar Street Cap',
    category: 'clothes',
    categoryLabel: 'Clothes',
    description: 'Lightweight sun cap with embroidered chowk crest.',
    buyPrice: 40,
    sellPrice: 24,
    accentHex: '#c084fc',
    sellable: true,
  },
  {
    id: 'item_fast_charger',
    name: 'Phone Charger Cable',
    category: 'phone',
    categoryLabel: 'Phone',
    description: 'Braided fast-charge cable compatible with all phones.',
    buyPrice: 60,
    sellPrice: 36,
    accentHex: '#60a5fa',
    sellable: true,
  },
  {
    id: 'item_earphones',
    name: 'Wired Earphones',
    category: 'phone',
    categoryLabel: 'Phone',
    description: 'Clear bass earphones for cruising playlists.',
    buyPrice: 95,
    sellPrice: 58,
    accentHex: '#818cf8',
    sellable: true,
  },
  {
    id: 'item_detergent',
    name: 'Household Soap Pack',
    category: 'household',
    categoryLabel: 'Home',
    description: 'Lemon-fresh laundry detergent and home cleaner.',
    buyPrice: 50,
    sellPrice: 30,
    accentHex: '#2dd4bf',
    sellable: true,
  },
  {
    id: 'item_steel_flask',
    name: 'Insulated Steel Flask',
    category: 'household',
    categoryLabel: 'Home',
    description: 'Reusable steel bottle keeping chai hot all day.',
    buyPrice: 70,
    sellPrice: 42,
    accentHex: '#cbd5e1',
    sellable: true,
  },
];

export function findShopItem(id: string): ShopItemSpec | undefined {
  return SHOP_ITEMS_CATALOG.find((item) => item.id === id);
}
