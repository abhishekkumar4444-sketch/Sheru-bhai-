import type { OutfitPalette } from '../types';

export type CustomizationCategory =
  | 'outfits'
  | 'shirts'
  | 'hoodies'
  | 'pants'
  | 'shoes'
  | 'sunglasses'
  | 'chains'
  | 'hairstyles';

export type ClothingAttachSlot = 'chest' | 'head' | 'chain' | 'pelvis' | 'shoes';

export type BaseMeshGroupKey =
  | 'suit_jacket'
  | 'waistcoat'
  | 'shirt_panel'
  | 'shirt_collar'
  | 'lapels'
  | 'pocket_square'
  | 'chain'
  | 'mane';

export type PlaceholderMeshKind =
  | 'none'
  | 'hoodie_pullover'
  | 'hoodie_zip'
  | 'hoodie_bomber'
  | 'shirt_kurta_long'
  | 'shirt_polo_collar'
  | 'sunglasses_aviator'
  | 'sunglasses_wayfarer'
  | 'sunglasses_round_gold'
  | 'sunglasses_sport'
  | 'chain_cuban'
  | 'chain_medallion'
  | 'chain_dual'
  | 'chain_diamond'
  | 'hair_crown_accent'
  | 'hair_spikes'
  | 'hair_slick';

export interface CustomizationColorOption {
  id: string;
  label: string;
  hex: string;
}

export interface CustomizationItem {
  id: string;
  category: CustomizationCategory;
  name: string;
  tagline: string;
  price: number;
  defaultOwned?: boolean;
  isDefaultStarter?: boolean;
  /** Default color swatch hex applied when selected */
  defaultColorHex: string;
  /** Available color swatches for real-time customization */
  colorOptions: CustomizationColorOption[];
  /** Base meshes hidden while equipped to avoid z-fighting / overlap */
  hideBaseMeshes?: BaseMeshGroupKey[];
  /** Optional skeleton/rig attach point for modular GLB or placeholder mesh */
  attachSlot?: ClothingAttachSlot;
  /**
   * Optional local GLB path under public/ (relative URL for Vite/Capacitor offline builds).
   * Marked as placeholder-ready — no binary GLB is invented in this workspace.
   */
  glbPath?: string;
  /** Procedural placeholder shape used while external GLB file is not present */
  placeholderKind?: PlaceholderMeshKind;
  /** Full-outfit palette override (used by category === 'outfits') */
  outfitPalette?: OutfitPalette;
  /** Optional preset slot overrides applied when equipping a complete outfit */
  outfitSlots?: Partial<Record<Exclude<CustomizationCategory, 'outfits'>, string | null>>;
}

export interface CustomizationCategoryMeta {
  id: CustomizationCategory;
  label: string;
  shortLabel: string;
  allowUnequip: boolean;
  defaultColorLabel: string;
}

export const CUSTOMIZATION_CATEGORIES: CustomizationCategoryMeta[] = [
  { id: 'outfits', label: 'Complete Outfits', shortLabel: 'Outfits', allowUnequip: false, defaultColorLabel: 'Jacket Tone' },
  { id: 'shirts', label: 'Shirts', shortLabel: 'Shirts', allowUnequip: false, defaultColorLabel: 'Shirt Color' },
  { id: 'hoodies', label: 'Hoodies', shortLabel: 'Hoodies', allowUnequip: true, defaultColorLabel: 'Hoodie Color' },
  { id: 'pants', label: 'Pants', shortLabel: 'Pants', allowUnequip: false, defaultColorLabel: 'Pants Color' },
  { id: 'shoes', label: 'Shoes', shortLabel: 'Shoes', allowUnequip: false, defaultColorLabel: 'Shoe Color' },
  { id: 'sunglasses', label: 'Sunglasses', shortLabel: 'Shades', allowUnequip: true, defaultColorLabel: 'Frame / Tint' },
  { id: 'chains', label: 'Chains', shortLabel: 'Chains', allowUnequip: true, defaultColorLabel: 'Metal Finish' },
  { id: 'hairstyles', label: 'Hairstyles', shortLabel: 'Mane', allowUnequip: false, defaultColorLabel: 'Mane Shade' },
];

const SUIT_COLORS: CustomizationColorOption[] = [
  { id: 'ivory', label: 'Ivory White', hex: '#f4f2ec' },
  { id: 'noir', label: 'Jet Black', hex: '#1c1f24' },
  { id: 'navy', label: 'Royal Navy', hex: '#1e3a5f' },
  { id: 'crimson', label: 'Crimson', hex: '#991b1b' },
  { id: 'emerald', label: 'Emerald', hex: '#065f46' },
  { id: 'gold', label: 'Champagne Gold', hex: '#ca8a04' },
];

const SHIRT_COLORS: CustomizationColorOption[] = [
  { id: 'black', label: 'Boss Black', hex: '#16181d' },
  { id: 'saffron', label: 'Saffron', hex: '#e07136' },
  { id: 'ivory', label: 'Pearl White', hex: '#f3f1ec' },
  { id: 'royal', label: 'Royal Blue', hex: '#1d4ed8' },
  { id: 'maroon', label: 'Velvet Red', hex: '#881337' },
  { id: 'teal', label: 'Jade Teal', hex: '#0f766e' },
];

const HOODIE_COLORS: CustomizationColorOption[] = [
  { id: 'charcoal', label: 'Charcoal', hex: '#272b33' },
  { id: 'saffron', label: 'Sunset Orange', hex: '#d96b27' },
  { id: 'cream', label: 'Fleece White', hex: '#ebe7de' },
  { id: 'forest', label: 'Forest Green', hex: '#14532d' },
  { id: 'crimson', label: 'Ruby Red', hex: '#991b1b' },
  { id: 'cobalt', label: 'Cobalt Blue', hex: '#1e40af' },
];

const PANTS_COLORS: CustomizationColorOption[] = [
  { id: 'white', label: 'Suit White', hex: '#f1eee6' },
  { id: 'black', label: 'Onyx Black', hex: '#18181b' },
  { id: 'navy', label: 'Midnight Navy', hex: '#0f172a' },
  { id: 'charcoal', label: 'Slate Gray', hex: '#334155' },
  { id: 'cream', label: 'Sand Linen', hex: '#d6cbb8' },
  { id: 'olive', label: 'Street Olive', hex: '#3f4d36' },
];

const SHOE_COLORS: CustomizationColorOption[] = [
  { id: 'white', label: 'Pure White', hex: '#f6f6f4' },
  { id: 'black', label: 'Midnight', hex: '#15181c' },
  { id: 'crimson', label: 'Crimson', hex: '#991b1b' },
  { id: 'gold', label: 'Royal Gold', hex: '#ca8a04' },
  { id: 'tan', label: 'Suede Tan', hex: '#8a5a36' },
  { id: 'emerald', label: 'Emerald', hex: '#065f46' },
];

const GLASSES_COLORS: CustomizationColorOption[] = [
  { id: 'gold_dark', label: 'Gold & Smoke', hex: '#d4a33b' },
  { id: 'obsidian', label: 'Jet Black', hex: '#18181b' },
  { id: 'silver', label: 'Chrome', hex: '#cbd5e1' },
  { id: 'amber', label: 'Sunset Amber', hex: '#d97706' },
  { id: 'crimson', label: 'Ruby Tint', hex: '#b91c1c' },
];

const CHAIN_COLORS: CustomizationColorOption[] = [
  { id: 'gold', label: '24K Gold', hex: '#e6b446' },
  { id: 'platinum', label: 'Platinum', hex: '#dce2ea' },
  { id: 'rosegold', label: 'Rose Gold', hex: '#d89b88' },
  { id: 'diamond', label: 'Iced White', hex: '#f0f7ff' },
];

const MANE_COLORS: CustomizationColorOption[] = [
  { id: 'white_lion', label: 'White Lion', hex: '#faf2e3' },
  { id: 'platinum_snow', label: 'Snow Platinum', hex: '#eef0f4' },
  { id: 'golden_sand', label: 'Champagne Gold', hex: '#ebd3a7' },
  { id: 'silver_ash', label: 'Silver Frost', hex: '#d2d4da' },
  { id: 'warm_cream', label: 'Royal Cream', hex: '#f3e2c4' },
];

export const DEFAULT_CUSTOMIZATION_IDS: Record<CustomizationCategory, string | null> = {
  outfits: 'outfit_classic_black',
  shirts: 'shirt_sheru_black',
  hoodies: null,
  pants: 'pants_white_suit',
  shoes: 'shoes_white_lion',
  sunglasses: null,
  chains: 'chain_cuban_gold',
  hairstyles: 'hair_white_mane',
};

export const CUSTOMIZATION_ITEMS: CustomizationItem[] = [
  // ==================== COMPLETE OUTFITS ====================
  {
    id: 'outfit_classic_black',
    category: 'outfits',
    name: 'White Suit Boss',
    tagline: 'Starter white 3-piece suit, black shirt, gold chain & white sneakers.',
    price: 0,
    defaultOwned: true,
    isDefaultStarter: true,
    defaultColorHex: '#f4f2ec',
    colorOptions: SUIT_COLORS,
    outfitPalette: {
      shirtHex: 0xf4f2ec,
      trimHex: 0x16181d,
      pantsHex: 0xf1eee6,
      beltHex: 0x1b1917,
      goldHex: 0xe6b446,
      shoeHex: 0xf6f6f4,
      soleHex: 0xd5d0c7,
      glassesHex: 0x141210,
    },
    outfitSlots: {
      shirts: 'shirt_sheru_black',
      hoodies: null,
      pants: 'pants_white_suit',
      shoes: 'shoes_white_lion',
      chains: 'chain_cuban_gold',
    },
  },
  {
    id: 'outfit_saffron_kurta',
    category: 'outfits',
    name: 'Saffron Street Kurta',
    tagline: 'Festive saffron tunic look with cream trousers & gold chain.',
    price: 120,
    defaultColorHex: '#e07136',
    colorOptions: SUIT_COLORS,
    glbPath: './models/clothing/outfits/saffron_kurta.glb',
    outfitPalette: {
      shirtHex: 0xe07136,
      trimHex: 0xf59e0b,
      pantsHex: 0xd6d3d1,
      beltHex: 0x5c3415,
      goldHex: 0xfbbf24,
      shoeHex: 0x5c3415,
      soleHex: 0xe7e5e4,
      glassesHex: 0x1f140d,
    },
    outfitSlots: {
      shirts: 'shirt_saffron_kurta',
      hoodies: null,
      pants: 'pants_cream_linen',
      shoes: 'shoes_suede_boots',
      chains: 'chain_cuban_gold',
    },
  },
  {
    id: 'outfit_royal_navy',
    category: 'outfits',
    name: 'Royal Navy Suit',
    tagline: 'Sharp midnight-blue blazer with platinum chain & dark trousers.',
    price: 180,
    defaultColorHex: '#1e3a5f',
    colorOptions: SUIT_COLORS,
    glbPath: './models/clothing/outfits/royal_navy_suit.glb',
    outfitPalette: {
      shirtHex: 0x1e3a5f,
      trimHex: 0x3b82f6,
      pantsHex: 0x0f172a,
      beltHex: 0x1e293b,
      goldHex: 0xe2e8f0,
      shoeHex: 0x111827,
      soleHex: 0x475569,
      glassesHex: 0x0f172a,
    },
    outfitSlots: {
      shirts: 'shirt_royal_silk',
      hoodies: null,
      pants: 'pants_navy_slacks',
      shoes: 'shoes_black_loafers',
      chains: 'chain_dual_platinum',
    },
  },
  {
    id: 'outfit_crimson_king',
    category: 'outfits',
    name: 'Crimson Chowk King',
    tagline: 'Ruby-red jacket paired with onyx denim & aviator shades.',
    price: 220,
    defaultColorHex: '#b91c1c',
    colorOptions: SUIT_COLORS,
    glbPath: './models/clothing/outfits/crimson_king.glb',
    outfitPalette: {
      shirtHex: 0xb91c1c,
      trimHex: 0x7f1d1d,
      pantsHex: 0x18181b,
      beltHex: 0x111113,
      goldHex: 0xf59e0b,
      shoeHex: 0x991b1b,
      soleHex: 0xf4f4f5,
      glassesHex: 0x241608,
    },
    outfitSlots: {
      shirts: 'shirt_crimson_velvet',
      hoodies: null,
      pants: 'pants_black_denim',
      shoes: 'shoes_crimson_runners',
      sunglasses: 'shades_classic_aviator',
      chains: 'chain_lion_medallion',
    },
  },
  {
    id: 'outfit_emerald_runner',
    category: 'outfits',
    name: 'Emerald Park Runner',
    tagline: 'Fresh forest-green hoodie streetwear built for sunny cruises.',
    price: 160,
    defaultColorHex: '#047857',
    colorOptions: SUIT_COLORS,
    glbPath: './models/clothing/outfits/emerald_runner.glb',
    outfitPalette: {
      shirtHex: 0x047857,
      trimHex: 0x10b981,
      pantsHex: 0x1f2937,
      beltHex: 0x111827,
      goldHex: 0xfcd34d,
      shoeHex: 0x065f46,
      soleHex: 0xe5e7eb,
      glassesHex: 0x0b1712,
    },
    outfitSlots: {
      hoodies: 'hoodie_nagar_pullover',
      pants: 'pants_charcoal_cargo',
      shoes: 'shoes_emerald_kicks',
      chains: 'chain_cuban_gold',
    },
  },
  {
    id: 'outfit_golden_gala',
    category: 'outfits',
    name: 'Golden Gala Edition',
    tagline: 'Metallic-gold VIP suit with iced chain & charcoal trousers.',
    price: 380,
    defaultColorHex: '#ca8a04',
    colorOptions: SUIT_COLORS,
    glbPath: './models/clothing/outfits/golden_gala.glb',
    outfitPalette: {
      shirtHex: 0xca8a04,
      trimHex: 0xfacc15,
      pantsHex: 0x1c1917,
      beltHex: 0x422006,
      goldHex: 0xfef08a,
      shoeHex: 0x292524,
      soleHex: 0xd97706,
      glassesHex: 0x1c1917,
    },
    outfitSlots: {
      shirts: 'shirt_gold_gala',
      hoodies: null,
      pants: 'pants_black_denim',
      shoes: 'shoes_gold_hightops',
      sunglasses: 'shades_gold_round',
      chains: 'chain_iced_diamond',
    },
  },

  // ==================== SHIRTS ====================
  {
    id: 'shirt_sheru_black',
    category: 'shirts',
    name: '10 Sheru Bhai Shirt',
    tagline: 'Signature matte-black inner shirt with metallic gold logo print.',
    price: 0,
    defaultOwned: true,
    isDefaultStarter: true,
    defaultColorHex: '#16181d',
    colorOptions: SHIRT_COLORS,
    placeholderKind: 'none',
  },
  {
    id: 'shirt_royal_silk',
    category: 'shirts',
    name: 'Royal Silk Shirt',
    tagline: 'Tailored glossy evening shirt tailored beneath suit lapels.',
    price: 75,
    defaultColorHex: '#1d4ed8',
    colorOptions: SHIRT_COLORS,
    glbPath: './models/clothing/shirts/royal_silk_shirt.glb',
    placeholderKind: 'shirt_polo_collar',
    attachSlot: 'chest',
  },
  {
    id: 'shirt_saffron_kurta',
    category: 'shirts',
    name: 'Saffron Kurta Top',
    tagline: 'Festive mandarin-collar kurta hem replacing the suit vest front.',
    price: 110,
    defaultColorHex: '#e07136',
    colorOptions: SHIRT_COLORS,
    hideBaseMeshes: ['waistcoat', 'lapels', 'pocket_square'],
    glbPath: './models/clothing/shirts/saffron_kurta.glb',
    placeholderKind: 'shirt_kurta_long',
    attachSlot: 'chest',
  },
  {
    id: 'shirt_crimson_velvet',
    category: 'shirts',
    name: 'Crimson Velvet Shirt',
    tagline: 'Deep ruby collar shirt built for neon city nights.',
    price: 95,
    defaultColorHex: '#881337',
    colorOptions: SHIRT_COLORS,
    glbPath: './models/clothing/shirts/crimson_velvet.glb',
    placeholderKind: 'shirt_polo_collar',
    attachSlot: 'chest',
  },
  {
    id: 'shirt_gold_gala',
    category: 'shirts',
    name: 'Gold Gala Shirt',
    tagline: 'Shining champagne inner shirt with structured collar trim.',
    price: 145,
    defaultColorHex: '#b48a28',
    colorOptions: SHIRT_COLORS,
    glbPath: './models/clothing/shirts/gold_gala_shirt.glb',
    placeholderKind: 'shirt_polo_collar',
    attachSlot: 'chest',
  },

  // ==================== HOODIES ====================
  {
    id: 'hoodie_nagar_pullover',
    category: 'hoodies',
    name: 'Nagar Street Hoodie',
    tagline: 'Relaxed pullover hoodie with kangaroo pocket (hides suit jacket).',
    price: 140,
    defaultColorHex: '#272b33',
    colorOptions: HOODIE_COLORS,
    hideBaseMeshes: ['suit_jacket', 'waistcoat', 'lapels', 'pocket_square', 'shirt_panel'],
    attachSlot: 'chest',
    glbPath: './models/clothing/hoodies/nagar_pullover.glb',
    placeholderKind: 'hoodie_pullover',
  },
  {
    id: 'hoodie_zip_tech',
    category: 'hoodies',
    name: 'Chowk Zip Hoodie',
    tagline: 'Athletic zip-front hoodie with contrast drawstring trim.',
    price: 165,
    defaultColorHex: '#1e40af',
    colorOptions: HOODIE_COLORS,
    hideBaseMeshes: ['suit_jacket', 'waistcoat', 'lapels', 'pocket_square', 'shirt_panel'],
    attachSlot: 'chest',
    glbPath: './models/clothing/hoodies/chowk_zip_hoodie.glb',
    placeholderKind: 'hoodie_zip',
  },
  {
    id: 'hoodie_sunset_bomber',
    category: 'hoodies',
    name: 'Sunset Bomber Hoodie',
    tagline: 'Heavy street bomber with ribbed cuffs & folded collar hood.',
    price: 210,
    defaultColorHex: '#d96b27',
    colorOptions: HOODIE_COLORS,
    hideBaseMeshes: ['suit_jacket', 'waistcoat', 'lapels', 'pocket_square', 'shirt_panel'],
    attachSlot: 'chest',
    glbPath: './models/clothing/hoodies/sunset_bomber.glb',
    placeholderKind: 'hoodie_bomber',
  },
  {
    id: 'hoodie_white_fleece',
    category: 'hoodies',
    name: 'White Lion Fleece',
    tagline: 'Signature snow-white plush hoodie honoring the king of the city.',
    price: 190,
    defaultColorHex: '#ebe7de',
    colorOptions: HOODIE_COLORS,
    hideBaseMeshes: ['suit_jacket', 'waistcoat', 'lapels', 'pocket_square', 'shirt_panel'],
    attachSlot: 'chest',
    glbPath: './models/clothing/hoodies/white_lion_fleece.glb',
    placeholderKind: 'hoodie_pullover',
  },

  // ==================== PANTS ====================
  {
    id: 'pants_white_suit',
    category: 'pants',
    name: 'White Suit Trousers',
    tagline: 'Starter crisp tailored ivory trousers.',
    price: 0,
    defaultOwned: true,
    isDefaultStarter: true,
    defaultColorHex: '#f1eee6',
    colorOptions: PANTS_COLORS,
  },
  {
    id: 'pants_black_denim',
    category: 'pants',
    name: 'Onyx Street Denim',
    tagline: 'Clean jet-black slim jeans matching any top.',
    price: 85,
    defaultColorHex: '#18181b',
    colorOptions: PANTS_COLORS,
    glbPath: './models/clothing/pants/onyx_denim.glb',
  },
  {
    id: 'pants_navy_slacks',
    category: 'pants',
    name: 'Royal Navy Slacks',
    tagline: 'Sharp pleated trousers for formal rides.',
    price: 95,
    defaultColorHex: '#0f172a',
    colorOptions: PANTS_COLORS,
    glbPath: './models/clothing/pants/royal_navy_slacks.glb',
  },
  {
    id: 'pants_charcoal_cargo',
    category: 'pants',
    name: 'Slate Cargo Pants',
    tagline: 'Utility street trousers built for park & highway runs.',
    price: 110,
    defaultColorHex: '#334155',
    colorOptions: PANTS_COLORS,
    glbPath: './models/clothing/pants/slate_cargo.glb',
  },
  {
    id: 'pants_cream_linen',
    category: 'pants',
    name: 'Sand Linen Pants',
    tagline: 'Breezy warm-tone trousers paired with kurtas & loafers.',
    price: 80,
    defaultColorHex: '#d6cbb8',
    colorOptions: PANTS_COLORS,
    glbPath: './models/clothing/pants/sand_linen.glb',
  },

  // ==================== SHOES ====================
  {
    id: 'shoes_white_lion',
    category: 'shoes',
    name: 'White Lion Sneakers',
    tagline: 'Starter white low-top sneakers with gold lion crest badges.',
    price: 0,
    defaultOwned: true,
    isDefaultStarter: true,
    defaultColorHex: '#f6f6f4',
    colorOptions: SHOE_COLORS,
  },
  {
    id: 'shoes_black_loafers',
    category: 'shoes',
    name: 'Midnight Boss Loafers',
    tagline: 'Polished dark dress shoes with subtle sole contrast.',
    price: 90,
    defaultColorHex: '#15181c',
    colorOptions: SHOE_COLORS,
    glbPath: './models/clothing/shoes/midnight_loafers.glb',
  },
  {
    id: 'shoes_crimson_runners',
    category: 'shoes',
    name: 'Crimson Street Runners',
    tagline: 'Bold ruby-red athletic kicks for fast sprints.',
    price: 115,
    defaultColorHex: '#991b1b',
    colorOptions: SHOE_COLORS,
    glbPath: './models/clothing/shoes/crimson_runners.glb',
  },
  {
    id: 'shoes_gold_hightops',
    category: 'shoes',
    name: 'Royal Gold High-Tops',
    tagline: 'VIP metallic-gold sneakers built for the Gala outfit.',
    price: 155,
    defaultColorHex: '#ca8a04',
    colorOptions: SHOE_COLORS,
    glbPath: './models/clothing/shoes/gold_hightops.glb',
  },
  {
    id: 'shoes_suede_boots',
    category: 'shoes',
    name: 'Tan Suede Boots',
    tagline: 'Warm heritage leather boots for kurtas and road trips.',
    price: 105,
    defaultColorHex: '#8a5a36',
    colorOptions: SHOE_COLORS,
    glbPath: './models/clothing/shoes/suede_boots.glb',
  },
  {
    id: 'shoes_emerald_kicks',
    category: 'shoes',
    name: 'Emerald Cruise Kicks',
    tagline: 'Deep forest-green street sneakers with crisp ivory soles.',
    price: 100,
    defaultColorHex: '#065f46',
    colorOptions: SHOE_COLORS,
    glbPath: './models/clothing/shoes/emerald_kicks.glb',
  },

  // ==================== SUNGLASSES ====================
  {
    id: 'shades_classic_aviator',
    category: 'sunglasses',
    name: 'Classic Aviators',
    tagline: 'Iconic teardrop metal frames resting cleanly on the lion snout.',
    price: 65,
    defaultColorHex: '#d4a33b',
    colorOptions: GLASSES_COLORS,
    attachSlot: 'head',
    glbPath: './models/clothing/sunglasses/classic_aviator.glb',
    placeholderKind: 'sunglasses_aviator',
  },
  {
    id: 'shades_midnight_wayfarer',
    category: 'sunglasses',
    name: 'Midnight Wayfarers',
    tagline: 'Bold square-framed dark street sunglasses.',
    price: 80,
    defaultColorHex: '#18181b',
    colorOptions: GLASSES_COLORS,
    attachSlot: 'head',
    glbPath: './models/clothing/sunglasses/midnight_wayfarer.glb',
    placeholderKind: 'sunglasses_wayfarer',
  },
  {
    id: 'shades_gold_round',
    category: 'sunglasses',
    name: 'Gold Rim Rounds',
    tagline: 'Retro circular rims with tinted lenses and gold bridge.',
    price: 105,
    defaultColorHex: '#d97706',
    colorOptions: GLASSES_COLORS,
    attachSlot: 'head',
    glbPath: './models/clothing/sunglasses/gold_round.glb',
    placeholderKind: 'sunglasses_round_gold',
  },
  {
    id: 'shades_sport_visor',
    category: 'sunglasses',
    name: 'Toofan Sport Shades',
    tagline: 'Sleek wrap-around speed visor for highway cruises.',
    price: 120,
    defaultColorHex: '#cbd5e1',
    colorOptions: GLASSES_COLORS,
    attachSlot: 'head',
    glbPath: './models/clothing/sunglasses/sport_visor.glb',
    placeholderKind: 'sunglasses_sport',
  },

  // ==================== CHAINS ====================
  {
    id: 'chain_cuban_gold',
    category: 'chains',
    name: 'Cuban Gold Chain',
    tagline: 'Starter chunky gold Cuban-link chain matching the white suit.',
    price: 0,
    defaultOwned: true,
    isDefaultStarter: true,
    defaultColorHex: '#e6b446',
    colorOptions: CHAIN_COLORS,
    attachSlot: 'chain',
    placeholderKind: 'none',
  },
  {
    id: 'chain_lion_medallion',
    category: 'chains',
    name: 'Royal Lion Medallion',
    tagline: 'Statement circular lion crest pendant over thick chain links.',
    price: 135,
    defaultColorHex: '#e6b446',
    colorOptions: CHAIN_COLORS,
    attachSlot: 'chain',
    glbPath: './models/clothing/chains/lion_medallion.glb',
    placeholderKind: 'chain_medallion',
  },
  {
    id: 'chain_dual_platinum',
    category: 'chains',
    name: 'Dual Platinum Chain',
    tagline: 'Layered double-drop street chain gleaming over dark collars.',
    price: 160,
    defaultColorHex: '#dce2ea',
    colorOptions: CHAIN_COLORS,
    hideBaseMeshes: ['chain'],
    attachSlot: 'chain',
    glbPath: './models/clothing/chains/dual_platinum.glb',
    placeholderKind: 'chain_dual',
  },
  {
    id: 'chain_iced_diamond',
    category: 'chains',
    name: 'Iced Diamond Link',
    tagline: 'Heavy frosted VIP link chain with crystalline shimmer facets.',
    price: 240,
    defaultColorHex: '#f0f7ff',
    colorOptions: CHAIN_COLORS,
    hideBaseMeshes: ['chain'],
    attachSlot: 'chain',
    glbPath: './models/clothing/chains/iced_diamond.glb',
    placeholderKind: 'chain_diamond',
  },

  // ==================== HAIRSTYLES (LION MANE) ====================
  {
    id: 'hair_white_mane',
    category: 'hairstyles',
    name: 'Signature White Mane',
    tagline: 'Original lush swept white-cream lion mane preserving face & tail.',
    price: 0,
    defaultOwned: true,
    isDefaultStarter: true,
    defaultColorHex: '#faf2e3',
    colorOptions: MANE_COLORS,
    attachSlot: 'head',
    placeholderKind: 'none',
  },
  {
    id: 'hair_royal_crown',
    category: 'hairstyles',
    name: 'Golden Crown Mane',
    tagline: 'Layered regal crest accent framing the white lion ears.',
    price: 150,
    defaultColorHex: '#ebd3a7',
    colorOptions: MANE_COLORS,
    attachSlot: 'head',
    glbPath: './models/clothing/hairstyles/royal_crown_mane.glb',
    placeholderKind: 'hair_crown_accent',
  },
  {
    id: 'hair_wild_spikes',
    category: 'hairstyles',
    name: 'Wild Street Mane',
    tagline: 'Voluminous swept-up lion crown tufts for bold attitude.',
    price: 130,
    defaultColorHex: '#eef0f4',
    colorOptions: MANE_COLORS,
    attachSlot: 'head',
    glbPath: './models/clothing/hairstyles/wild_street_mane.glb',
    placeholderKind: 'hair_spikes',
  },
  {
    id: 'hair_slick_boss',
    category: 'hairstyles',
    name: 'Slick Boss Mane',
    tagline: 'Sculpted brushed-back crown styling inspired by gala nights.',
    price: 120,
    defaultColorHex: '#d2d4da',
    colorOptions: MANE_COLORS,
    attachSlot: 'head',
    glbPath: './models/clothing/hairstyles/slick_boss_mane.glb',
    placeholderKind: 'hair_slick',
  },
];

export function findCustomizationItem(id: string | null | undefined): CustomizationItem | undefined {
  if (!id) return undefined;
  return CUSTOMIZATION_ITEMS.find((item) => item.id === id);
}

export function getItemsForCategory(category: CustomizationCategory): CustomizationItem[] {
  return CUSTOMIZATION_ITEMS.filter((item) => item.category === category);
}

export function getStarterOwnedItemIds(): string[] {
  return CUSTOMIZATION_ITEMS.filter((item) => item.defaultOwned).map((item) => item.id);
}

export function getDefaultCustomizationColors(): Record<CustomizationCategory, string> {
  return {
    outfits: '#f4f2ec',
    shirts: '#16181d',
    hoodies: '#272b33',
    pants: '#f1eee6',
    shoes: '#f6f6f4',
    sunglasses: '#d4a33b',
    chains: '#e6b446',
    hairstyles: '#faf2e3',
  };
}

export function parseHexColor(hex: string | undefined, fallback: number): number {
  if (!hex) return fallback;
  const cleaned = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return fallback;
  return Number.parseInt(cleaned, 16);
}
