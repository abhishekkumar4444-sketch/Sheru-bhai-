import type { OutfitCatalogItem, ShopLocationKind, VehicleCatalogItem } from '../types';

export interface WorldShopLocation {
  kind: ShopLocationKind;
  code: string;
  label: string;
  x: number;
  z: number;
  interactRadius: number;
  colorHex: number;
  minimapColor: string;
}

/**
 * Designated Garage & Auto/Style Shop marker positions on clear, unobstructed city spots.
 */
export const GARAGE_LOCATION: WorldShopLocation = {
  kind: 'garage',
  code: 'G',
  label: 'Bhai Garage',
  x: 81,
  z: 67.5,
  interactRadius: 6.2,
  colorHex: 0x38bdf8,
  minimapColor: '#38bdf8',
};

export const SHOP_LOCATION: WorldShopLocation = {
  kind: 'shop',
  code: 'S',
  label: 'Auto & Style Shop',
  x: 23,
  z: 11.5,
  interactRadius: 6.0,
  colorHex: 0xf472b6,
  minimapColor: '#f472b6',
};

export const PETROL_LOCATION: WorldShopLocation = {
  kind: 'petrol',
  code: 'P',
  label: 'Petrol Station',
  x: 78,
  z: 29,
  interactRadius: 10.5,
  colorHex: 0xef4444,
  minimapColor: '#ef4444',
};

export const MECHANIC_LOCATION: WorldShopLocation = {
  kind: 'mechanic',
  code: 'W',
  label: 'Mechanic Repair Bay',
  x: 73.5,
  z: 73.5,
  interactRadius: 7.2,
  colorHex: 0x22d3ee,
  minimapColor: '#22d3ee',
};

export const GARAGE_SPAWN_SLOTS: Record<'car' | 'bike', { x: number; z: number; yaw: number }> = {
  car: { x: 77.5, z: 69.5, yaw: Math.PI },
  bike: { x: 84.5, z: 69.5, yaw: Math.PI },
};

export const DEFAULT_CAR_ID = 'veh_sheru_car';
export const DEFAULT_BIKE_ID = 'veh_sheru_bike';
export const DEFAULT_OUTFIT_ID = 'outfit_classic_black';

export const VEHICLE_CATALOG: VehicleCatalogItem[] = [
  {
    id: DEFAULT_CAR_ID,
    name: 'Sheru Sedan',
    kind: 'car',
    price: 0,
    defaultOwned: true,
    tagline: 'Trusted crimson street cruiser ready for every mission.',
    paintHex: 0xb82924,
    accentHex: 0x1c2026,
    swatchHex: '#b82924',
    accentSwatchHex: '#1c2026',
    maxForwardSpeed: 23.5,
    maxReverseSpeed: 8.5,
    accelRate: 13.5,
    turnRate: 2.35,
    topSpeedRating: 3,
    handlingRating: 3,
  },
  {
    id: 'veh_chai_hatch',
    name: 'Chai Turbo Hatch',
    kind: 'car',
    price: 250,
    tagline: 'Nimble saffron hatchback built for sharp bazaar turns.',
    paintHex: 0xf59e0b,
    accentHex: 0x1e293b,
    swatchHex: '#f59e0b',
    accentSwatchHex: '#1e293b',
    maxForwardSpeed: 26.2,
    maxReverseSpeed: 9.2,
    accelRate: 16.0,
    turnRate: 2.7,
    topSpeedRating: 4,
    handlingRating: 5,
  },
  {
    id: 'veh_nawab_gt',
    name: 'Nawab Muscle GT',
    kind: 'car',
    price: 550,
    tagline: 'Heavy royal-blue boulevard machine with blistering speed.',
    paintHex: 0x1d4ed8,
    accentHex: 0xe5e7eb,
    swatchHex: '#1d4ed8',
    accentSwatchHex: '#e5e7eb',
    maxForwardSpeed: 30.0,
    maxReverseSpeed: 10.0,
    accelRate: 18.2,
    turnRate: 2.5,
    topSpeedRating: 5,
    handlingRating: 4,
  },
  {
    id: 'veh_monsoon_suv',
    name: 'Monsoon Emerald SUV',
    kind: 'car',
    bodyStyle: 'suv',
    price: 420,
    tagline: 'High-grip emerald city hauler with confident cornering.',
    paintHex: 0x059669,
    accentHex: 0x111827,
    swatchHex: '#059669',
    accentSwatchHex: '#111827',
    maxForwardSpeed: 27.2,
    maxReverseSpeed: 9.5,
    accelRate: 15.6,
    turnRate: 2.45,
    topSpeedRating: 4,
    handlingRating: 4,
  },
  {
    id: 'veh_sheru_gsuv',
    name: 'Sheru Monarch SUV',
    kind: 'car',
    bodyStyle: 'suv',
    price: 680,
    tagline: 'Pearl-white luxury boxy SUV with halo lamps & rear spare cover.',
    paintHex: 0xf4f4f2,
    accentHex: 0x16191f,
    swatchHex: '#f4f4f2',
    accentSwatchHex: '#16191f',
    maxForwardSpeed: 31.0,
    maxReverseSpeed: 10.5,
    accelRate: 19.0,
    turnRate: 2.6,
    topSpeedRating: 5,
    handlingRating: 5,
  },
  {
    id: DEFAULT_BIKE_ID,
    name: 'Street Bike',
    kind: 'bike',
    price: 0,
    defaultOwned: true,
    tagline: 'Agile saffron-orange commuter bike for tight shortcuts.',
    paintHex: 0xe27229,
    accentHex: 0x1a1e24,
    swatchHex: '#e27229',
    accentSwatchHex: '#1a1e24',
    maxForwardSpeed: 26.5,
    maxReverseSpeed: 5.0,
    accelRate: 17.5,
    turnRate: 2.85,
    topSpeedRating: 4,
    handlingRating: 4,
  },
  {
    id: 'veh_bazaar_cruiser',
    name: 'Bazaar Cruiser 180',
    kind: 'bike',
    price: 220,
    tagline: 'Smooth pearl-teal cruiser tuned for effortless steering.',
    paintHex: 0x0891b2,
    accentHex: 0x1e293b,
    swatchHex: '#0891b2',
    accentSwatchHex: '#1e293b',
    maxForwardSpeed: 28.4,
    maxReverseSpeed: 5.4,
    accelRate: 18.8,
    turnRate: 3.05,
    topSpeedRating: 4,
    handlingRating: 5,
  },
  {
    id: 'veh_rocketsport_250',
    name: 'Toofan Sport 250',
    kind: 'bike',
    price: 480,
    tagline: 'Neon-gold street racer with rapid launch acceleration.',
    paintHex: 0xeab308,
    accentHex: 0x111827,
    swatchHex: '#eab308',
    accentSwatchHex: '#111827',
    maxForwardSpeed: 31.8,
    maxReverseSpeed: 5.8,
    accelRate: 21.5,
    turnRate: 3.15,
    topSpeedRating: 5,
    handlingRating: 5,
  },
];

export const OUTFIT_CATALOG: OutfitCatalogItem[] = [
  {
    id: DEFAULT_OUTFIT_ID,
    name: 'White Suit Boss',
    tagline: 'White three-piece suit, black shirt, gold chain & white shoes.',
    price: 0,
    defaultOwned: true,
    previewShirt: '#f4f2ec',
    previewTrim: '#16181d',
    previewPants: '#f1eee6',
    previewAccent: '#e6b446',
    palette: {
      shirtHex: 0xf4f2ec,
      trimHex: 0x16181d,
      pantsHex: 0xf1eee6,
      beltHex: 0x1b1917,
      goldHex: 0xe6b446,
      shoeHex: 0xf6f6f4,
      soleHex: 0xd5d0c7,
      glassesHex: 0x141210,
    },
  },
  {
    id: 'outfit_saffron_kurta',
    name: 'Saffron Street Kurta',
    tagline: 'Festive saffron top with crisp ivory pants & gold shine.',
    price: 120,
    previewShirt: '#e07136',
    previewTrim: '#f59e0b',
    previewPants: '#d6d3d1',
    previewAccent: '#fbbf24',
    palette: {
      shirtHex: 0xe07136,
      trimHex: 0xf59e0b,
      pantsHex: 0xd6d3d1,
      beltHex: 0x5c3415,
      goldHex: 0xfbbf24,
      shoeHex: 0x5c3415,
      soleHex: 0xe7e5e4,
      glassesHex: 0x1f140d,
    },
  },
  {
    id: 'outfit_royal_navy',
    name: 'Royal Navy Suit',
    tagline: 'Sharp midnight-blue blazer look with polished silver-gold trim.',
    price: 180,
    previewShirt: '#1e3a5f',
    previewTrim: '#3b82f6',
    previewPants: '#0f172a',
    previewAccent: '#e5e7eb',
    palette: {
      shirtHex: 0x1e3a5f,
      trimHex: 0x3b82f6,
      pantsHex: 0x0f172a,
      beltHex: 0x1e293b,
      goldHex: 0xe2e8f0,
      shoeHex: 0x111827,
      soleHex: 0x475569,
      glassesHex: 0x0f172a,
    },
  },
  {
    id: 'outfit_crimson_king',
    name: 'Crimson Chowk King',
    tagline: 'Bold ruby-red jacket with jet-black denim & gold shades.',
    price: 220,
    previewShirt: '#b91c1c',
    previewTrim: '#7f1d1d',
    previewPants: '#18181b',
    previewAccent: '#f59e0b',
    palette: {
      shirtHex: 0xb91c1c,
      trimHex: 0x7f1d1d,
      pantsHex: 0x18181b,
      beltHex: 0x111113,
      goldHex: 0xf59e0b,
      shoeHex: 0x991b1b,
      soleHex: 0xf4f4f5,
      glassesHex: 0x241608,
    },
  },
  {
    id: 'outfit_emerald_runner',
    name: 'Emerald Park Runner',
    tagline: 'Fresh forest-green streetwear built for sunny cruises.',
    price: 160,
    previewShirt: '#047857',
    previewTrim: '#10b981',
    previewPants: '#1f2937',
    previewAccent: '#fcd34d',
    palette: {
      shirtHex: 0x047857,
      trimHex: 0x10b981,
      pantsHex: 0x1f2937,
      beltHex: 0x111827,
      goldHex: 0xfcd34d,
      shoeHex: 0x065f46,
      soleHex: 0xe5e7eb,
      glassesHex: 0x0b1712,
    },
  },
  {
    id: 'outfit_golden_gala',
    name: 'Golden Gala Edition',
    tagline: 'Flashy metallic-gold VIP style with charcoal trousers.',
    price: 380,
    previewShirt: '#ca8a04',
    previewTrim: '#facc15',
    previewPants: '#1c1917',
    previewAccent: '#fef08a',
    palette: {
      shirtHex: 0xca8a04,
      trimHex: 0xfacc15,
      pantsHex: 0x1c1917,
      beltHex: 0x422006,
      goldHex: 0xfef08a,
      shoeHex: 0x292524,
      soleHex: 0xd97706,
      glassesHex: 0x1c1917,
    },
  },
];

export interface RoamCoinSpawn {
  id: string;
  x: number;
  z: number;
  value: number;
}

/**
 * 16 open-world collectible coins placed on safe sidewalks, plazas, park, market,
 * safe house, petrol forecourt, and garage approach so players can earn coins while roaming.
 */
export const ROAM_COIN_SPAWNS: RoamCoinSpawn[] = [
  { id: 'rc_chowk_n', x: 0, z: -15.5, value: 25 },
  { id: 'rc_chowk_e', x: 15.5, z: 0, value: 25 },
  { id: 'rc_chowk_w', x: -15.5, z: 0, value: 25 },
  { id: 'rc_market_1', x: -19, z: -13, value: 30 },
  { id: 'rc_market_2', x: -34, z: -46, value: 30 },
  { id: 'rc_motors_shop', x: 28, z: 11.5, value: 30 },
  { id: 'rc_talkies', x: 35, z: -13, value: 30 },
  { id: 'rc_bakery', x: -28, z: 45, value: 30 },
  { id: 'rc_inner_n', x: -32, z: -56, value: 35 },
  { id: 'rc_inner_s', x: 32, z: 56, value: 35 },
  { id: 'rc_inner_e', x: 56, z: -26, value: 35 },
  { id: 'rc_inner_w', x: -56, z: 26, value: 35 },
  { id: 'rc_park', x: 81, z: -74, value: 40 },
  { id: 'rc_petrol', x: 74, z: 28, value: 40 },
  { id: 'rc_safehouse', x: -74, z: -72, value: 40 },
  { id: 'rc_garage', x: 74, z: 66, value: 40 },
];

export function findVehicleCatalogItem(id: string): VehicleCatalogItem | undefined {
  return VEHICLE_CATALOG.find((v) => v.id === id);
}

export function findOutfitCatalogItem(id: string): OutfitCatalogItem | undefined {
  return OUTFIT_CATALOG.find((o) => o.id === id);
}
