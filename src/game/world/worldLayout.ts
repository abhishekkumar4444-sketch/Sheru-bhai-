import type { MinimapLandmark, MinimapRoad } from '../types';

export const PLAYABLE_HALF_SIZE = 118;
export const SIDEWALK_HEIGHT = 0.12;
export const MAIN_ROAD_WIDTH = 14;
export const INNER_RING_CENTER = 56;
export const INNER_RING_WIDTH = 12;
export const OUTER_RING_CENTER = 106;
export const OUTER_RING_WIDTH = 12;
export const ROUNDABOUT_RADIUS = 13;

export interface SidewalkRect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface DistrictZone {
  id: string;
  name: string;
  subtitle: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Single source of truth for all connected roads across the expanded 240m × 240m city.
 */
export function buildRoadLayout(): MinimapRoad[] {
  const fullSpan = (OUTER_RING_CENTER + OUTER_RING_WIDTH / 2) * 2;
  return [
    // Central North-South and East-West Boulevards
    { x: 0, z: 0, width: MAIN_ROAD_WIDTH, depth: fullSpan },
    { x: 0, z: 0, width: fullSpan, depth: MAIN_ROAD_WIDTH },

    // Inner Ring Loop (±56m)
    { x: 0, z: -INNER_RING_CENTER, width: fullSpan, depth: INNER_RING_WIDTH },
    { x: 0, z: INNER_RING_CENTER, width: fullSpan, depth: INNER_RING_WIDTH },
    { x: -INNER_RING_CENTER, z: 0, width: INNER_RING_WIDTH, depth: fullSpan },
    { x: INNER_RING_CENTER, z: 0, width: INNER_RING_WIDTH, depth: fullSpan },

    // Outer Ring Avenue (±106m)
    { x: 0, z: -OUTER_RING_CENTER, width: fullSpan, depth: OUTER_RING_WIDTH },
    { x: 0, z: OUTER_RING_CENTER, width: fullSpan, depth: OUTER_RING_WIDTH },
    { x: -OUTER_RING_CENTER, z: 0, width: OUTER_RING_WIDTH, depth: fullSpan },
    { x: OUTER_RING_CENTER, z: 0, width: OUTER_RING_WIDTH, depth: fullSpan },
  ];
}

/**
 * Elevated sidewalk / block pads cleanly fitting between roads.
 */
export const SIDEWALK_BLOCKS: SidewalkRect[] = [
  // Inner 4 city blocks (between ±7 and ±50)
  { x: -28.5, z: -28.5, w: 41, d: 41 },
  { x: 28.5, z: -28.5, w: 41, d: 41 },
  { x: -28.5, z: 28.5, w: 41, d: 41 },
  { x: 28.5, z: 28.5, w: 41, d: 41 },

  // Outer North-West corner (Safe House Estate)
  { x: -81, z: -81, w: 36, d: 36 },
  // Outer North-Center strips (Decorative Mid-Rise Market extension)
  { x: -28.5, z: -81, w: 41, d: 36 },
  { x: 28.5, z: -81, w: 41, d: 36 },
  // Outer North-East corner (City Park lawn kept near road level for smooth entry)

  // Outer West strips (West Residential & Shops)
  { x: -81, z: -28.5, w: 36, d: 41 },
  { x: -81, z: 28.5, w: 36, d: 41 },

  // Outer South-West corner (Residential Colony)
  { x: -81, z: 81, w: 36, d: 36 },
  // Outer South strips
  { x: -28.5, z: 81, w: 41, d: 36 },
  { x: 28.5, z: 81, w: 41, d: 36 },

  // Outer East strips (Petrol Station kept flush at road level for easy drive-through!)
  { x: 81, z: -28.5, w: 36, d: 41 },
  // Outer South-East corner (Vehicle Garage)
  { x: 81, z: 81, w: 36, d: 36 },
];

export const DISTRICT_ZONES: DistrictZone[] = [
  {
    id: 'safe_house',
    name: "Sheru's Safe House",
    subtitle: 'Private Villa & Courtyard',
    minX: -102,
    maxX: -62,
    minZ: -102,
    maxZ: -62,
  },
  {
    id: 'city_park',
    name: 'City Park',
    subtitle: 'Gardens, Benches & Fountain',
    minX: 62,
    maxX: 102,
    minZ: -102,
    maxZ: -62,
  },
  {
    id: 'residential',
    name: 'Residential Colony',
    subtitle: 'Houses & Quiet Streets',
    minX: -102,
    maxX: -62,
    minZ: 62,
    maxZ: 102,
  },
  {
    id: 'garage',
    name: 'Bhai Garage',
    subtitle: 'Vehicle Workshop & Bays',
    minX: 62,
    maxX: 102,
    minZ: 62,
    maxZ: 102,
  },
  {
    id: 'petrol',
    name: 'Petrol Station',
    subtitle: 'Fuel Pumps & Kiosk',
    minX: 62,
    maxX: 102,
    minZ: 8,
    maxZ: 50,
  },
  {
    id: 'market',
    name: 'Market Bazaar',
    subtitle: 'Shops, Chai & Bakery',
    minX: -50,
    maxX: -8,
    minZ: -50,
    maxZ: -8,
  },
  {
    id: 'talkies',
    name: 'Talkies Lane',
    subtitle: 'Cinema & Medical Square',
    minX: 8,
    maxX: 50,
    minZ: -50,
    maxZ: -8,
  },
  {
    id: 'motors',
    name: 'Motors District',
    subtitle: 'Showrooms & Offices',
    minX: 8,
    maxX: 50,
    minZ: 8,
    maxZ: 50,
  },
  {
    id: 'bakery',
    name: 'Bakery Square',
    subtitle: 'Corner Shops & Homes',
    minX: -50,
    maxX: -8,
    minZ: 8,
    maxZ: 50,
  },
];

export const MINIMAP_LANDMARKS: MinimapLandmark[] = [
  { id: 'lm_home', code: 'H', label: 'Safe House', x: -81, z: -81, color: '#eab308' },
  { id: 'lm_park', code: 'K', label: 'City Park', x: 81, z: -81, color: '#22c55e' },
  { id: 'lm_market', code: 'M', label: 'Market', x: -29, z: -29, color: '#f97316' },
  { id: 'lm_hospital', code: '+', label: 'Hospital', x: 40, z: -14, color: '#f43f5e' },
  { id: 'lm_petrol', code: 'P', label: 'Petrol', x: 78, z: 29, color: '#ef4444' },
  { id: 'lm_mechanic', code: 'W', label: 'Mechanic', x: 73.5, z: 73.5, color: '#22d3ee' },
  { id: 'lm_garage', code: 'G', label: 'Garage', x: 84, z: 81, color: '#38bdf8' },
  { id: 'lm_shop', code: 'S', label: 'Shop', x: 23, z: 11.5, color: '#f472b6' },
  { id: 'lm_cafe', code: 'C', label: 'Café', x: -21, z: 14, color: '#fb923c' },
  { id: 'lm_restaurant', code: 'F', label: 'Restaurant', x: -37, z: 13, color: '#f97316' },
  { id: 'lm_food_shop', code: 'D', label: 'Food Shop', x: -29, z: -70.5, color: '#22c55e' },
  { id: 'lm_homes', code: 'R', label: 'Homes', x: -81, z: 81, color: '#c084fc' },
];

export function resolveDistrict(x: number, z: number): { id: string; name: string; subtitle: string } {
  if (Math.hypot(x, z) < 19) {
    return { id: 'chowk', name: 'Sheru Chowk', subtitle: 'Central Roundabout Plaza' };
  }
  for (let i = 0; i < DISTRICT_ZONES.length; i++) {
    const zInfo = DISTRICT_ZONES[i];
    if (x >= zInfo.minX && x <= zInfo.maxX && z >= zInfo.minZ && z <= zInfo.maxZ) {
      return { id: zInfo.id, name: zInfo.name, subtitle: zInfo.subtitle };
    }
  }
  if (Math.abs(x) > 96 || Math.abs(z) > 96) {
    return { id: 'outer_ring', name: 'Outer Ring Road', subtitle: 'City Perimeter Avenue' };
  }
  return { id: 'inner_ring', name: 'City Boulevard', subtitle: 'Main Avenue' };
}

export function cityGroundHeightAt(x: number, z: number): number {
  if (x * x + z * z <= 7.2 * 7.2) {
    return 0.24;
  }
  for (let i = 0; i < SIDEWALK_BLOCKS.length; i++) {
    const b = SIDEWALK_BLOCKS[i];
    if (
      x >= b.x - b.w / 2 &&
      x <= b.x + b.w / 2 &&
      z >= b.z - b.d / 2 &&
      z <= b.z + b.d / 2
    ) {
      return SIDEWALK_HEIGHT;
    }
  }
  return 0;
}
