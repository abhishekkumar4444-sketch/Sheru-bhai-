export type GameScreenState = 'menu' | 'playing';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type TimeOfDayMode = 'day' | 'sunset' | 'night';

export type WeatherMode = 'sunny' | 'cloudy' | 'rainy';

export type CameraViewMode = 'near' | 'mid' | 'far';

export type PlayerAnimLabel = 'idle' | 'walk' | 'run' | 'jump' | 'sit' | 'sleep' | 'eat';

export type MissionPhase = 'idle' | 'active' | 'complete' | 'failed';

export interface ColliderBox {
  id: string;
  label?: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
  kind: 'building' | 'prop' | 'boundary';
}

export interface MinimapBuilding {
  x: number;
  z: number;
  width: number;
  depth: number;
  color: string;
}

export interface MinimapRoad {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface MinimapVehicle {
  id: string;
  kind: 'car' | 'bike';
  x: number;
  z: number;
  yaw: number;
}

export interface MinimapLandmark {
  id: string;
  code: string;
  label: string;
  x: number;
  z: number;
  color: string;
}

export interface MinimapNpc {
  x: number;
  z: number;
}

export interface MinimapTrafficCar {
  x: number;
  z: number;
  yaw: number;
  parked: boolean;
}

export interface MinimapData {
  worldHalfSize: number;
  roads: MinimapRoad[];
  buildings: MinimapBuilding[];
  landmarks: MinimapLandmark[];
  roundaboutRadius: number;
}

export interface ControlSettings {
  /** Multiplier for joystick/movement responsiveness (0.5 - 1.6) */
  moveSensitivity: number;
  /** Multiplier for touch/mouse camera rotation speed (0.4 - 2.0) */
  cameraSensitivity: number;
}

export interface InputState {
  /** Horizontal move axis (-1 left, +1 right) */
  moveX: number;
  /** Vertical move axis (-1 back, +1 forward) */
  moveY: number;
  /** Whether sprint/run is active (keyboard Shift or touch button) */
  running: boolean;
  /** Jump edge trigger request */
  jumpQueued: boolean;
  /** Vehicle throttle (0..1) */
  throttle: number;
  /** Vehicle brake/reverse (0..1) */
  brake: number;
  /** Vehicle steering (-1 left, +1 right) */
  steer: number;
  /** Enter/Exit nearby vehicle trigger */
  interactQueued: boolean;
  /** Talk to nearby NPC trigger (KeyT or on-screen Talk button) */
  talkQueued: boolean;
  /** Accumulated camera yaw delta in radians */
  lookDeltaX: number;
  /** Accumulated camera pitch delta in radians */
  lookDeltaY: number;
  /** Accumulated camera zoom delta in meters (+ zooms out, - zooms in) */
  zoomDelta: number;
}

export interface NearbyVehiclePrompt {
  id: string;
  name: string;
  kind: 'car' | 'bike';
}

export interface NearbyNpcPrompt {
  id: string;
  name: string;
  role: string;
}

export interface ActiveDialogue {
  npcId: string;
  speaker: string;
  role: string;
  line: string;
  lineIndex: number;
  totalLines: number;
}

export type MissionId =
  | 'police_chase'
  | 'city_delivery'
  | 'car_driving'
  | 'coin_collection'
  | 'city_time_trial'
  | 'ten_minute_challenge';

export type MissionStatus = 'locked' | 'available' | 'completed';

export interface MinimapPoliceUnit {
  x: number;
  z: number;
  yaw: number;
  isCar: boolean;
}

export interface MissionMinimapPoint {
  x: number;
  z: number;
  kind: 'checkpoint' | 'pickup' | 'dropoff' | 'coin';
  color: string;
}

export interface MissionMarkerHud {
  id: MissionId;
  order: number;
  shortCode: string;
  title: string;
  x: number;
  z: number;
  color: string;
  status: MissionStatus;
  rewardCoins: number;
}

export interface MissionListItem {
  id: MissionId;
  order: number;
  shortCode: string;
  title: string;
  subtitle: string;
  description: string;
  status: MissionStatus;
  rewardCoins: number;
  unlockRequirement: string;
  markerColor: string;
  vehicleRecommended?: boolean;
}

export interface ProgressSnapshot {
  coins: number;
  completedIds: MissionId[];
  unlockedIds: MissionId[];
}

export interface MissionRewardSummary {
  awardedCoins: number;
  pickupCoins: number;
  isFirstClear: boolean;
  unlockedNextTitle: string | null;
}

export interface MissionEventBanner {
  speaker: string;
  line: string;
}

export interface MissionHudState {
  phase: MissionPhase;
  activeId: MissionId | null;
  title: string;
  objective: string;
  progressLabel: string;
  progressCurrent: number;
  progressTotal: number;
  timeRemaining: number;
  duration: number;
  caughtRatio: number;
  nearStart: boolean;
  nearbyMission: MissionMarkerHud | null;
  startPos: { x: number; z: number };
  eventBanner: MissionEventBanner | null;
  policeCount: number;
  minimapUnits: MinimapPoliceUnit[];
  minimapMarkers: MissionMarkerHud[];
  minimapTargets: MissionMinimapPoint[];
  coins: number;
  completedCount: number;
  totalCount: number;
  missionList: MissionListItem[];
  lastReward: MissionRewardSummary | null;
}

export interface HudSnapshot {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cameraYaw: number;
  cameraDistance: number;
  speedKmh: number;
  isMoving: boolean;
  isRunning: boolean;
  isGrounded: boolean;
  animState: PlayerAnimLabel;
  districtName: string;
  districtSubtitle: string;
  timeOfDay: TimeOfDayMode;
  weather: WeatherMode;
  fps: number;
  // Part 4 Vehicle HUD fields
  isDriving: boolean;
  activeVehicleName: string | null;
  activeVehicleKind: 'car' | 'bike' | null;
  vehicleGear: 'P' | 'D' | 'R';
  nearbyVehicle: NearbyVehiclePrompt | null;
  vehicles: MinimapVehicle[];
  // Part 6 NPC & Traffic HUD fields
  nearbyNpc: NearbyNpcPrompt | null;
  activeDialogue: ActiveDialogue | null;
  minimapNpcs: MinimapNpc[];
  minimapTraffic: MinimapTrafficCar[];
  // Part 7 Fictional Police Chase Mission state
  mission: MissionHudState;
  // Part 9 Garage, Shop & In-Game Money fields
  economy: EconomyHudState;
  nearbyLocation: ShopLocationKind | null;
  minimapCoins: MinimapCoin[];
  activeVehicleHealth: number | null;
  activeVehicleFuel: number | null;
  activeVehicleDirt: number | null;
  activeVehicleTankLiters: number | null;
  lowFuelWarning: boolean;
  fuelEmpty: boolean;
  vehicleDisabled: boolean;
  notice: string | null;
  // Part 11 Interactive House & Shop Interiors + Inventory
  interior: InteriorHudState;
  inventory: InventoryHudState;
  // Part 12 In-Game Smartphone navigation waypoint
  phoneDestination: NavigationTargetHud | null;
  // Part 15 Hunger & Energy (0..100)
  hunger: number;
  energy: number;
  lowHunger: boolean;
  exhausted: boolean;
}

export interface NavigationTargetHud {
  id: string;
  label: string;
  x: number;
  z: number;
  color: string;
  distance: number;
}

export type InteriorKind = 'house' | 'shop' | 'restaurant';

export type InteriorBuildingId =
  | 'safehouse'
  | 'colony_home'
  | 'colony_home_east'
  | 'colony_home_sw'
  | 'colony_home_se'
  | 'super_bazaar'
  | 'general_store'
  | 'royal_cafe'
  | 'sheru_restaurant'
  | 'fresh_food_shop';

export type InteriorInteractKind =
  | 'exit'
  | 'bed'
  | 'tv'
  | 'fridge'
  | 'wardrobe'
  | 'sofa'
  | 'chair'
  | 'table'
  | 'shop_counter'
  | 'restaurant_counter'
  | 'restaurant_chair_l'
  | 'restaurant_chair_r';

export type PlayerIndoorPose = 'none' | 'sit' | 'sleep';

export interface InteriorPromptHud {
  label: string;
  sublabel?: string;
  kind: 'enter' | InteriorInteractKind;
  buildingId?: InteriorBuildingId;
  interiorKind?: InteriorKind;
}

export interface InteriorHudState {
  isInside: boolean;
  buildingId: InteriorBuildingId | null;
  buildingName: string | null;
  kind: InteriorKind | null;
  tvOn: boolean;
  fridgeOpen: boolean;
  playerPose: PlayerIndoorPose;
  prompt: InteriorPromptHud | null;
}

export interface InventoryHudState {
  items: Record<string, number>;
  totalCount: number;
  totalPurchased: number;
  totalSold: number;
}

export type ShopTab = 'garage' | 'vehicles' | 'outfits';

export type ShopLocationKind = 'garage' | 'shop' | 'petrol' | 'mechanic';

export interface MinimapCoin {
  x: number;
  z: number;
}

export interface VehicleAppearanceSpec {
  id: string;
  name: string;
  kind: 'car' | 'bike';
  bodyStyle?: 'sedan' | 'suv';
  paintHex: number;
  accentHex: number;
  maxForwardSpeed: number;
  maxReverseSpeed: number;
  accelRate: number;
  turnRate: number;
}

export interface VehicleCatalogItem extends VehicleAppearanceSpec {
  price: number;
  tagline: string;
  swatchHex: string;
  accentSwatchHex: string;
  topSpeedRating: number; // 1..5
  handlingRating: number; // 1..5
  defaultOwned?: boolean;
}

export interface OutfitPalette {
  shirtHex: number;
  trimHex: number;
  pantsHex: number;
  beltHex: number;
  goldHex: number;
  shoeHex: number;
  soleHex: number;
  glassesHex: number;
}

export interface OutfitCatalogItem {
  id: string;
  name: string;
  tagline: string;
  price: number;
  previewShirt: string;
  previewTrim: string;
  previewPants: string;
  previewAccent: string;
  palette: OutfitPalette;
  defaultOwned?: boolean;
}

export interface ShopTransactionResult {
  ok: boolean;
  code:
    | 'purchased'
    | 'sold'
    | 'already_owned'
    | 'insufficient_funds'
    | 'not_found'
    | 'already_repaired'
    | 'repaired'
    | 'refueled'
    | 'already_full'
    | 'washed'
    | 'already_clean'
    | 'serviced'
    | 'duplicate_tx'
    | 'eaten'
    | 'selected';
  message: string;
}

export interface EconomyHudState {
  coins: number;
  ownedVehicleIds: string[];
  selectedCarId: string;
  selectedBikeId: string;
  vehicleHealth: Record<string, number>;
  vehicleFuel: Record<string, number>;
  vehicleDirt: Record<string, number>;
  ownedOutfitIds: string[];
  selectedOutfitId: string;
  collectedCoinsCount: number;
  totalRoamCoins: number;
}

/**
 * Future-ready entity contract for Part 2+ (cars, bikes, NPCs, police, missions).
 */
export interface WorldEntity {
  id: string;
  type: 'npc' | 'vehicle' | 'police' | 'mission-marker';
  update: (dt: number) => void;
  dispose: () => void;
}
