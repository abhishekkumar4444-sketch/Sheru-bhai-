/**
 * Local Asset Manifest for "Sheru Bhai – Open World".
 *
 * Documents every exact local folder path where external rigged `.glb` / `.gltf`
 * assets can be dropped in for future upgrade without any CDN or remote network calls.
 *
 * IMPORTANT: No external binary `.glb` files are bundled by default in this workspace;
 * the engine uses procedural Three.js rigs/builders as self-contained fallbacks and
 * only loads `public/models/sheru_bhai.glb` automatically if present.
 */

export interface ExternalAssetEntry {
  id: string;
  category: 'character' | 'clothing' | 'npc' | 'police' | 'vehicle' | 'building';
  expectedPath: string;
  status: 'loader-ready-missing-file' | 'optional-future-dropin';
  recommendedTriangles: string;
  notes: string;
}

export const EXTERNAL_GLB_MANIFEST: ExternalAssetEntry[] = [
  {
    id: 'sheru_bhai_hero',
    category: 'character',
    expectedPath: 'public/models/sheru_bhai.glb',
    status: 'loader-ready-missing-file',
    recommendedTriangles: '8k–25k',
    notes: 'White lion Sheru Bhai in white 3-piece suit, black "10 SHERU BHAI" shirt, gold chain/watch, white sneakers, lion tail. Clips: Idle, Walk, Run, Jump, Sit, Sleep.',
  },
  {
    id: 'npc_civilian_male_a',
    category: 'npc',
    expectedPath: 'public/models/npcs/civilian_male_a.glb',
    status: 'optional-future-dropin',
    recommendedTriangles: '3k–8k',
    notes: 'Semi-realistic civilian male NPC (Idle, Walk, Talk clips). Currently using sculpted procedural humanoid rig in src/game/npc/npcModel.ts.',
  },
  {
    id: 'npc_civilian_female_a',
    category: 'npc',
    expectedPath: 'public/models/npcs/civilian_female_a.glb',
    status: 'optional-future-dropin',
    recommendedTriangles: '3k–8k',
    notes: 'Semi-realistic civilian female NPC with varied kurta/casual palette (Idle, Walk, Talk clips).',
  },
  {
    id: 'npc_shopkeeper',
    category: 'npc',
    expectedPath: 'public/models/npcs/shopkeeper.glb',
    status: 'optional-future-dropin',
    recommendedTriangles: '3k–6k',
    notes: 'Animated indoor shopkeeper behind checkout counter in Super Bazaar & General Store.',
  },
  {
    id: 'police_officer',
    category: 'police',
    expectedPath: 'public/models/police/officer_khaki.glb',
    status: 'optional-future-dropin',
    recommendedTriangles: '4k–10k',
    notes: 'Fictional Indian-inspired khaki uniform police officer with peaked cap, badge, sunglasses & mustache. Clips: Idle, Walk, Run.',
  },
  {
    id: 'vehicle_luxury_suv',
    category: 'vehicle',
    expectedPath: 'public/models/vehicles/sheru_monarch_suv.glb',
    status: 'optional-future-dropin',
    recommendedTriangles: '8k–18k',
    notes: 'Pearl-white boxy luxury SUV with separate steerable front wheel pivots & rear spare cover. Procedural model implemented in src/game/vehicles/vehicleModels.ts.',
  },
  {
    id: 'vehicle_sedan',
    category: 'vehicle',
    expectedPath: 'public/models/vehicles/sheru_sedan.glb',
    status: 'optional-future-dropin',
    recommendedTriangles: '6k–15k',
    notes: 'Default street sedan cruiser with steerable front wheels & spinning hubs.',
  },
  {
    id: 'vehicle_street_bike',
    category: 'vehicle',
    expectedPath: 'public/models/vehicles/street_bike.glb',
    status: 'optional-future-dropin',
    recommendedTriangles: '5k–12k',
    notes: 'Commuter/sport motorcycle with steerable front fork & handlebar assembly.',
  },
  {
    id: 'building_modern_tower',
    category: 'building',
    expectedPath: 'public/models/buildings/modern_tower_a.glb',
    status: 'optional-future-dropin',
    recommendedTriangles: '2k–8k',
    notes: 'Modular sunlit concrete & tinted glass mid-rise apartment/office block with rooftop props.',
  },
  {
    id: 'building_colony_house',
    category: 'building',
    expectedPath: 'public/models/buildings/colony_house_a.glb',
    status: 'optional-future-dropin',
    recommendedTriangles: '2k–6k',
    notes: 'Residential colony house exterior matching interactive doorway footprint.',
  },
  // Part 14 Modular Character Clothing & Accessories (attached to skeleton bones; placeholders active)
  {
    id: 'clothing_outfits',
    category: 'clothing',
    expectedPath: 'public/models/clothing/outfits/*.glb',
    status: 'loader-ready-missing-file',
    recommendedTriangles: '2k–6k',
    notes: 'Complete outfit GLBs (e.g. saffron_kurta.glb, royal_navy_suit.glb, crimson_king.glb, emerald_runner.glb, golden_gala.glb).',
  },
  {
    id: 'clothing_shirts',
    category: 'clothing',
    expectedPath: 'public/models/clothing/shirts/*.glb',
    status: 'loader-ready-missing-file',
    recommendedTriangles: '1k–4k',
    notes: 'Attached to chest/Spine2 bone (e.g. royal_silk_shirt.glb, saffron_kurta.glb, crimson_velvet.glb, gold_gala_shirt.glb).',
  },
  {
    id: 'clothing_hoodies',
    category: 'clothing',
    expectedPath: 'public/models/clothing/hoodies/*.glb',
    status: 'loader-ready-missing-file',
    recommendedTriangles: '1.5k–4k',
    notes: 'Hides base suit jacket/lapels/waistcoat automatically to prevent overlap (nagar_pullover.glb, chowk_zip_hoodie.glb, sunset_bomber.glb, white_lion_fleece.glb).',
  },
  {
    id: 'clothing_pants',
    category: 'clothing',
    expectedPath: 'public/models/clothing/pants/*.glb',
    status: 'loader-ready-missing-file',
    recommendedTriangles: '1k–3k',
    notes: 'Attached to pelvis/Hips (onyx_denim.glb, royal_navy_slacks.glb, slate_cargo.glb, sand_linen.glb).',
  },
  {
    id: 'clothing_shoes',
    category: 'clothing',
    expectedPath: 'public/models/clothing/shoes/*.glb',
    status: 'loader-ready-missing-file',
    recommendedTriangles: '0.8k–2.5k',
    notes: 'Footwear meshes (midnight_loafers.glb, crimson_runners.glb, gold_hightops.glb, suede_boots.glb, emerald_kicks.glb).',
  },
  {
    id: 'clothing_sunglasses',
    category: 'clothing',
    expectedPath: 'public/models/clothing/sunglasses/*.glb',
    status: 'loader-ready-missing-file',
    recommendedTriangles: '0.2k–1k',
    notes: 'Attached to Head bone (classic_aviator.glb, midnight_wayfarer.glb, gold_round.glb, sport_visor.glb).',
  },
  {
    id: 'clothing_chains',
    category: 'clothing',
    expectedPath: 'public/models/clothing/chains/*.glb',
    status: 'loader-ready-missing-file',
    recommendedTriangles: '0.4k–2k',
    notes: 'Attached to Neck/chain slot (lion_medallion.glb, dual_platinum.glb, iced_diamond.glb).',
  },
  {
    id: 'clothing_hairstyles',
    category: 'clothing',
    expectedPath: 'public/models/clothing/hairstyles/*.glb',
    status: 'loader-ready-missing-file',
    recommendedTriangles: '1k–3.5k',
    notes: 'Lion mane styling overlays preserving lion face & tail (royal_crown_mane.glb, wild_street_mane.glb, slick_boss_mane.glb).',
  },
];
