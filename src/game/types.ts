export type GameScreenState = 'menu' | 'playing';

export type GraphicsQuality = 'balanced' | 'low';

export type TimeOfDayMode = 'day' | 'sunset' | 'night';

export type CameraViewMode = 'near' | 'mid' | 'far';

export type PlayerAnimLabel = 'idle' | 'walk' | 'run' | 'jump';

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
  notice: string | null;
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
