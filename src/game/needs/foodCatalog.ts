export interface FoodMenuItem {
  id: string;
  name: string;
  shortLabel: string;
  category: 'meal' | 'snack' | 'drink' | 'fruit';
  price: number;
  hungerRestore: number;
  energyRestore: number;
  description: string;
  accentHex: string;
  /** True for items shown on Restaurant / Café / Food Shop order menus */
  inRestaurantMenu: boolean;
}

/**
 * Data-driven food & drink definitions.
 * Every ID aligns with `src/game/economy/shopItemsCatalog.ts` so purchased food lives
 * in the player's existing persistent InventoryManager.
 */
export const FOOD_CATALOG: FoodMenuItem[] = [
  {
    id: 'food_burger',
    name: 'Chowk Masala Burger',
    shortLabel: 'Burger',
    category: 'meal',
    price: 35,
    hungerRestore: 40,
    energyRestore: 14,
    description: 'Hot grilled spiced patty burger with melted cheese & chutney.',
    accentHex: '#f59e0b',
    inRestaurantMenu: true,
  },
  {
    id: 'food_pizza',
    name: 'Tandoori Pizza Slice',
    shortLabel: 'Pizza',
    category: 'meal',
    price: 55,
    hungerRestore: 52,
    energyRestore: 18,
    description: 'Stone-baked cheesy slice topped with roasted peppers & paneer.',
    accentHex: '#ef4444',
    inRestaurantMenu: true,
  },
  {
    id: 'food_sandwich',
    name: 'Grilled Club Sandwich',
    shortLabel: 'Sandwich',
    category: 'snack',
    price: 28,
    hungerRestore: 32,
    energyRestore: 16,
    description: 'Toasted triple-layer veggie sandwich served crisp and warm.',
    accentHex: '#fb923c',
    inRestaurantMenu: true,
  },
  {
    id: 'food_juice',
    name: 'Fresh Mango Juice',
    shortLabel: 'Juice',
    category: 'drink',
    price: 22,
    hungerRestore: 14,
    energyRestore: 36,
    description: 'Chilled sweet mango juice for an instant energy boost.',
    accentHex: '#facc15',
    inRestaurantMenu: true,
  },
  {
    id: 'food_fruit',
    name: 'Seasonal Fruit Bowl',
    shortLabel: 'Fruit',
    category: 'fruit',
    price: 25,
    hungerRestore: 24,
    energyRestore: 26,
    description: 'Freshly sliced apples, bananas, papaya, and melon.',
    accentHex: '#4ade80',
    inRestaurantMenu: true,
  },
  {
    id: 'food_water',
    name: 'Chilled Water Bottle',
    shortLabel: 'Water',
    category: 'drink',
    price: 12,
    hungerRestore: 6,
    energyRestore: 28,
    description: 'Refreshing cool drinking water to recover stamina fast.',
    accentHex: '#38bdf8',
    inRestaurantMenu: true,
  },
  // Existing grocery items mapped as edible so Super Bazaar / General Store food works too!
  {
    id: 'item_water_bottle',
    name: 'Water Bottle',
    shortLabel: 'Water',
    category: 'drink',
    price: 15,
    hungerRestore: 5,
    energyRestore: 24,
    description: 'Chilled 1L mineral water from the bazaar.',
    accentHex: '#38bdf8',
    inRestaurantMenu: false,
  },
  {
    id: 'item_masala_soda',
    name: 'Masala Soda Pack',
    shortLabel: 'Soda',
    category: 'drink',
    price: 25,
    hungerRestore: 10,
    energyRestore: 26,
    description: 'Fizzy lemon masala drink for quick stamina recovery.',
    accentHex: '#22d3ee',
    inRestaurantMenu: false,
  },
  {
    id: 'item_snacks_sev',
    name: 'Crispy Snacks Mix',
    shortLabel: 'Snacks',
    category: 'snack',
    price: 20,
    hungerRestore: 20,
    energyRestore: 8,
    description: 'Roasted sev and peanut pouch.',
    accentHex: '#fbbf24',
    inRestaurantMenu: false,
  },
  {
    id: 'item_biscuit_tin',
    name: 'Chai Biscuit Tin',
    shortLabel: 'Biscuits',
    category: 'snack',
    price: 30,
    hungerRestore: 26,
    energyRestore: 14,
    description: 'Classic butter biscuits for energy on the road.',
    accentHex: '#f59e0b',
    inRestaurantMenu: false,
  },
  {
    id: 'item_mango_box',
    name: 'Seasonal Mango Box',
    shortLabel: 'Mangoes',
    category: 'fruit',
    price: 45,
    hungerRestore: 34,
    energyRestore: 24,
    description: 'Sweet orchard mangoes restoring hunger and energy.',
    accentHex: '#fb923c',
    inRestaurantMenu: false,
  },
  {
    id: 'item_apple_basket',
    name: 'Fresh Fruits Basket',
    shortLabel: 'Fruits',
    category: 'fruit',
    price: 35,
    hungerRestore: 28,
    energyRestore: 22,
    description: 'Assorted crisp apples and citrus.',
    accentHex: '#4ade80',
    inRestaurantMenu: false,
  },
];

export const RESTAURANT_MENU_ITEMS: FoodMenuItem[] = FOOD_CATALOG.filter(
  (f) => f.inRestaurantMenu,
);

export function findFoodItem(id: string): FoodMenuItem | undefined {
  return FOOD_CATALOG.find((f) => f.id === id);
}

export function isEdibleItem(id: string): boolean {
  return FOOD_CATALOG.some((f) => f.id === id);
}
