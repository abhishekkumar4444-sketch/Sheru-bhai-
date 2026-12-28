import * as THREE from 'three';
import type {
  ColliderBox,
  InteriorBuildingId,
  InteriorHudState,
  InteriorKind,
  InteriorPromptHud,
  PlayerIndoorPose,
} from '../types';
import { SIDEWALK_HEIGHT } from '../world/worldLayout';
import { buildHouseInterior, type BuiltInterior } from './houseInteriorBuilder';
import { buildRestaurantInterior } from './restaurantInteriorBuilder';
import { buildShopInterior } from './shopInteriorBuilder';

export interface EnterableBuildingSpec {
  id: InteriorBuildingId;
  name: string;
  kind: InteriorKind;
  doorX: number;
  doorY: number;
  doorZ: number;
  doorRotY?: number;
  doorWidth: number;
  doorHeight: number;
  doorColor: number;
  markerHex: number;
  returnX: number;
  returnZ: number;
  returnYaw: number;
  interactRadius: number;
}

/**
 * ALL residential buildings in Nagar City (Safe House + all 4 Colony houses)
 * plus both grocery shops upgraded with animated hinged doors and modular cached interiors.
 * Residential colony houses reuse a single cached interior instance for Android RAM efficiency.
 */
export const ENTERABLE_BUILDINGS: EnterableBuildingSpec[] = [
  {
    id: 'safehouse',
    name: "Sheru's Safe House",
    kind: 'house',
    doorX: -81,
    doorY: SIDEWALK_HEIGHT,
    doorZ: -81.82,
    doorRotY: 0,
    doorWidth: 2.35,
    doorHeight: 3.1,
    doorColor: 0x3f2d21,
    markerHex: 0xf59e0b,
    returnX: -81,
    returnZ: -79.1,
    returnYaw: 0,
    interactRadius: 3.2,
  },
  {
    id: 'colony_home',
    name: 'Colony House NW',
    kind: 'house',
    doorX: -90,
    doorY: SIDEWALK_HEIGHT,
    doorZ: 76.22,
    doorRotY: 0,
    doorWidth: 1.24,
    doorHeight: 2.2,
    doorColor: 0x5c3c28,
    markerHex: 0x38bdf8,
    returnX: -90,
    returnZ: 78.6,
    returnYaw: 0,
    interactRadius: 2.9,
  },
  {
    id: 'colony_home_east',
    name: 'Colony House NE',
    kind: 'house',
    doorX: -72,
    doorY: SIDEWALK_HEIGHT,
    doorZ: 76.12,
    doorRotY: 0,
    doorWidth: 1.24,
    doorHeight: 2.2,
    doorColor: 0x455c6e,
    markerHex: 0x38bdf8,
    returnX: -72,
    returnZ: 78.6,
    returnYaw: 0,
    interactRadius: 2.9,
  },
  {
    id: 'colony_home_sw',
    name: 'Colony House SW',
    kind: 'house',
    doorX: -90,
    doorY: SIDEWALK_HEIGHT,
    doorZ: 85.68,
    doorRotY: Math.PI,
    doorWidth: 1.24,
    doorHeight: 2.2,
    doorColor: 0x733a2c,
    markerHex: 0x38bdf8,
    returnX: -90,
    returnZ: 83.2,
    returnYaw: Math.PI,
    interactRadius: 2.9,
  },
  {
    id: 'colony_home_se',
    name: 'Colony House SE',
    kind: 'house',
    doorX: -72,
    doorY: SIDEWALK_HEIGHT,
    doorZ: 85.78,
    doorRotY: Math.PI,
    doorWidth: 1.24,
    doorHeight: 2.2,
    doorColor: 0x5e4a32,
    markerHex: 0x38bdf8,
    returnX: -72,
    returnZ: 83.3,
    returnYaw: Math.PI,
    interactRadius: 2.9,
  },
  {
    id: 'super_bazaar',
    name: 'Super Bazaar',
    kind: 'shop',
    doorX: -37,
    doorY: SIDEWALK_HEIGHT,
    doorZ: -15.86,
    doorRotY: 0,
    doorWidth: 1.55,
    doorHeight: 2.4,
    doorColor: 0x9b2c2c,
    markerHex: 0x34d399,
    returnX: -37,
    returnZ: -13.2,
    returnYaw: 0,
    interactRadius: 3.1,
  },
  {
    id: 'general_store',
    name: 'General Store',
    kind: 'shop',
    doorX: -21,
    doorY: SIDEWALK_HEIGHT,
    doorZ: -16.36,
    doorRotY: 0,
    doorWidth: 1.48,
    doorHeight: 2.35,
    doorColor: 0x1d5c50,
    markerHex: 0xf472b6,
    returnX: -21,
    returnZ: -13.8,
    returnYaw: 0,
    interactRadius: 3.1,
  },
  // Part 15 Enterable Restaurants, Cafés & Food Shops
  {
    id: 'royal_cafe',
    name: 'Royal Café & Bakery',
    kind: 'restaurant',
    doorX: -21,
    doorY: SIDEWALK_HEIGHT,
    doorZ: 16.42,
    doorRotY: Math.PI,
    doorWidth: 1.56,
    doorHeight: 2.38,
    doorColor: 0x9a4b26,
    markerHex: 0xfb923c,
    returnX: -21,
    returnZ: 13.7,
    returnYaw: Math.PI,
    interactRadius: 3.2,
  },
  {
    id: 'sheru_restaurant',
    name: 'Sheru Spice Restaurant',
    kind: 'restaurant',
    doorX: -37,
    doorY: SIDEWALK_HEIGHT,
    doorZ: 15.42,
    doorRotY: Math.PI,
    doorWidth: 1.62,
    doorHeight: 2.42,
    doorColor: 0x9f2d20,
    markerHex: 0xf97316,
    returnX: -37,
    returnZ: 12.7,
    returnYaw: Math.PI,
    interactRadius: 3.2,
  },
  {
    id: 'fresh_food_shop',
    name: 'Fresh Bite Food Shop',
    kind: 'restaurant',
    doorX: -29,
    doorY: SIDEWALK_HEIGHT,
    doorZ: -72.92,
    doorRotY: 0,
    doorWidth: 1.56,
    doorHeight: 2.38,
    doorColor: 0x166534,
    markerHex: 0x22c55e,
    returnX: -29,
    returnZ: -70.2,
    returnYaw: 0,
    interactRadius: 3.2,
  },
];

interface ExteriorDoorHandle {
  spec: EnterableBuildingSpec;
  hinge: THREE.Group;
  ring: THREE.Mesh;
  ringWorldX: number;
  ringWorldZ: number;
  angle: number;
  targetOpen: boolean;
}

export interface PoseAnchor {
  pose: 'sit' | 'sleep';
  seatX: number;
  seatY: number;
  seatZ: number;
  seatYaw: number;
  returnX: number;
  returnY: number;
  returnZ: number;
  returnYaw: number;
  label: string;
  message: string;
}

const HOUSE_POSE_ANCHORS: Record<'sofa' | 'chair' | 'bed', PoseAnchor> = {
  sofa: {
    pose: 'sit',
    seatX: 3.4,
    seatY: 0.24,
    seatZ: 2.32,
    seatYaw: Math.PI,
    returnX: 3.4,
    returnY: 0,
    returnZ: 1.85,
    returnYaw: Math.PI,
    label: 'Stand Up',
    message: 'Sitting on the sofa — drag to look around, tap Stand Up anytime.',
  },
  chair: {
    pose: 'sit',
    seatX: -3.0,
    seatY: 0.24,
    seatZ: 1.38,
    seatYaw: 0,
    returnX: -3.0,
    returnY: 0,
    returnZ: 0.72,
    returnYaw: 0,
    label: 'Stand Up',
    message: 'Seated at the dining table — tap Stand Up when ready.',
  },
  bed: {
    pose: 'sleep',
    seatX: -4.2,
    seatY: 0.72,
    seatZ: -3.15,
    seatYaw: Math.PI,
    returnX: -2.4,
    returnY: 0,
    returnZ: -2.1,
    returnYaw: Math.PI / 2,
    label: 'Wake Up',
    message: 'Resting on the bed — tap Wake Up to continue exploring.',
  },
};

const RESTAURANT_POSE_ANCHORS: Record<'restaurant_chair_l' | 'restaurant_chair_r', PoseAnchor> = {
  restaurant_chair_l: {
    pose: 'sit',
    seatX: -2.8,
    seatY: 0.24,
    seatZ: 1.98,
    seatYaw: Math.PI,
    returnX: -2.8,
    returnY: 0,
    returnZ: 2.75,
    returnYaw: Math.PI,
    label: 'Stand Up',
    message: 'Resting at the café table — energy is recharging!',
  },
  restaurant_chair_r: {
    pose: 'sit',
    seatX: 2.8,
    seatY: 0.24,
    seatZ: 1.98,
    seatYaw: Math.PI,
    returnX: 2.8,
    returnY: 0,
    returnZ: 2.75,
    returnYaw: Math.PI,
    label: 'Stand Up',
    message: 'Resting at the dining table — energy is recharging!',
  },
};

/**
 * Manages animated exterior doors, lazy-loaded & variant-cached 3D house/shop interiors,
 * indoor collision bounds, door open/close animations, and interactive sit/sleep poses.
 */
export class InteriorManager {
  public readonly exteriorDoorsRoot = new THREE.Group();
  public readonly interiorStageRoot = new THREE.Group();

  private readonly doors: ExteriorDoorHandle[] = [];
  private readonly cache = new Map<string, BuiltInterior>();
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];

  private activeBuilding: EnterableBuildingSpec | null = null;
  private activeInterior: BuiltInterior | null = null;
  private nearbyDoor: EnterableBuildingSpec | null = null;
  private activePrompt: InteriorPromptHud | null = null;
  private activePoseAnchor: PoseAnchor | null = null;
  private tvOn = true;
  private fridgeOpen = false;
  private elapsed = 0;

  constructor() {
    this.exteriorDoorsRoot.name = 'exterior_enterable_doors';
    this.interiorStageRoot.name = 'active_interior_stage';
    this.interiorStageRoot.visible = false;

    const knobGeo = new THREE.SphereGeometry(0.06, 8, 8);
    const knobMat = new THREE.MeshStandardMaterial({
      color: 0xe6b446,
      roughness: 0.25,
      metalness: 0.9,
    });
    this.disposableGeos.push(knobGeo);
    this.disposableMats.push(knobMat);

    ENTERABLE_BUILDINGS.forEach((spec) => {
      const rotY = spec.doorRotY ?? 0;
      const anchor = new THREE.Group();
      anchor.position.set(spec.doorX, spec.doorY, spec.doorZ);
      anchor.rotation.y = rotY;
      this.exteriorDoorsRoot.add(anchor);

      // Hinged door overlay mounted slightly proud of the facade in local +Z outward space
      const hinge = new THREE.Group();
      hinge.position.set(-spec.doorWidth / 2, 0, 0.08);

      const leafGeo = new THREE.BoxGeometry(spec.doorWidth, spec.doorHeight, 0.14);
      const leafMat = new THREE.MeshStandardMaterial({
        color: spec.doorColor,
        roughness: 0.55,
      });
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(spec.doorWidth / 2, spec.doorHeight / 2, 0);
      leaf.castShadow = true;

      const knob = new THREE.Mesh(knobGeo, knobMat);
      knob.position.set(spec.doorWidth - 0.18, Math.min(1.15, spec.doorHeight * 0.45), 0.09);

      hinge.add(leaf, knob);
      anchor.add(hinge);

      // Subtle glowing welcome ring on the ground outside each enterable door
      const ringGeo = new THREE.RingGeometry(0.85, 1.12, 24);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: spec.markerHex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, 0.06, 1.35);
      anchor.add(ring);

      this.disposableGeos.push(leafGeo, ringGeo);
      this.disposableMats.push(leafMat, ringMat);

      const outX = Math.sin(rotY);
      const outZ = Math.cos(rotY);

      this.doors.push({
        spec,
        hinge,
        ring,
        ringWorldX: spec.doorX + outX * 1.35,
        ringWorldZ: spec.doorZ + outZ * 1.35,
        angle: 0,
        targetOpen: false,
      });
    });
  }

  public isInside(): boolean {
    return this.activeInterior !== null && this.activeBuilding !== null;
  }

  public getPlayerPose(): PlayerIndoorPose {
    return this.activePoseAnchor ? this.activePoseAnchor.pose : 'none';
  }

  public getActiveBuilding(): EnterableBuildingSpec | null {
    return this.activeBuilding;
  }

  public getActiveColliders(): ColliderBox[] {
    return this.activeInterior ? this.activeInterior.colliders : [];
  }

  public getPrompt(): InteriorPromptHud | null {
    return this.activePrompt;
  }

  public clearPlayerPose(): PoseAnchor | null {
    const prev = this.activePoseAnchor;
    this.activePoseAnchor = null;
    return prev;
  }

  /**
   * Reuses a single cached colony house interior across all 4 residential colony houses
   * to keep Android memory footprint low while preserving instant enter/exit.
   */
  private getOrBuildInterior(spec: EnterableBuildingSpec): BuiltInterior {
    const cacheKey =
      spec.kind === 'house'
        ? spec.id === 'safehouse'
          ? 'safehouse'
          : 'colony_home'
        : spec.id;

    const cached = this.cache.get(cacheKey);
    if (cached) return cached;

    const built =
      spec.kind === 'house'
        ? buildHouseInterior(cacheKey === 'safehouse' ? 'safehouse' : 'colony_home')
        : spec.kind === 'restaurant'
          ? buildRestaurantInterior(
              spec.id === 'royal_cafe' || spec.id === 'sheru_restaurant' || spec.id === 'fresh_food_shop'
                ? spec.id
                : 'royal_cafe',
            )
          : buildShopInterior(spec.id === 'super_bazaar' ? 'super_bazaar' : 'general_store');

    this.cache.set(cacheKey, built);
    return built;
  }

  public enterBuilding(id: InteriorBuildingId): {
    spawnPos: { x: number; z: number; yaw: number };
    spec: EnterableBuildingSpec;
  } | null {
    const spec = ENTERABLE_BUILDINGS.find((b) => b.id === id);
    if (!spec) return null;

    if (this.activeInterior) {
      this.interiorStageRoot.remove(this.activeInterior.root);
    }

    const interior = this.getOrBuildInterior(spec);
    interior.setDoorOpen(false);
    this.activeBuilding = spec;
    this.activeInterior = interior;
    this.activePoseAnchor = null;
    this.interiorStageRoot.add(interior.root);
    this.interiorStageRoot.visible = true;
    this.exteriorDoorsRoot.visible = false;
    this.nearbyDoor = null;
    this.activePrompt = null;

    this.doors.forEach((d) => {
      d.targetOpen = false;
    });

    return { spawnPos: interior.spawnPos, spec };
  }

  public exitBuilding(): { x: number; z: number; yaw: number; name: string } | null {
    if (!this.activeBuilding || !this.activeInterior) return null;
    const spec = this.activeBuilding;

    this.activeInterior.setDoorOpen(true);
    this.interiorStageRoot.remove(this.activeInterior.root);
    this.interiorStageRoot.visible = false;
    this.exteriorDoorsRoot.visible = true;
    this.activeInterior = null;
    this.activeBuilding = null;
    this.activePoseAnchor = null;
    this.activePrompt = null;

    const door = this.doors.find((d) => d.spec.id === spec.id);
    if (door) {
      door.angle = -1.35;
      door.targetOpen = false;
    }

    return {
      x: spec.returnX,
      z: spec.returnZ,
      yaw: spec.returnYaw,
      name: spec.name,
    };
  }

  public triggerInteriorProp(
    prompt: InteriorPromptHud,
  ):
    | { action: 'exit'; returnPos: { x: number; z: number; yaw: number; name: string } }
    | { action: 'open_grocery_shop'; shopName: string }
    | { action: 'open_restaurant'; shopName: string }
    | { action: 'open_wardrobe' }
    | { action: 'start_pose'; anchor: PoseAnchor }
    | { action: 'clear_pose'; anchor: PoseAnchor }
    | { action: 'message'; message: string; sound: 'switch' | 'rest' }
    | null {
    if (!this.activeInterior || !this.activeBuilding) return null;

    // If currently seated or sleeping, interacting stands/wakes up immediately
    if (this.activePoseAnchor) {
      const anchor = this.activePoseAnchor;
      this.activePoseAnchor = null;
      return { action: 'clear_pose', anchor };
    }

    if (prompt.kind === 'exit') {
      const returnPos = this.exitBuilding();
      return returnPos ? { action: 'exit', returnPos } : null;
    }
    if (prompt.kind === 'shop_counter') {
      return { action: 'open_grocery_shop', shopName: this.activeBuilding.name };
    }
    if (prompt.kind === 'restaurant_counter') {
      return { action: 'open_restaurant', shopName: this.activeBuilding.name };
    }
    if (prompt.kind === 'restaurant_chair_l' || prompt.kind === 'restaurant_chair_r') {
      const anchor = RESTAURANT_POSE_ANCHORS[prompt.kind];
      this.activePoseAnchor = anchor;
      return { action: 'start_pose', anchor };
    }
    if (prompt.kind === 'wardrobe') {
      return { action: 'open_wardrobe' };
    }
    if (prompt.kind === 'tv') {
      this.tvOn = this.activeInterior.toggleTv ? this.activeInterior.toggleTv() : !this.tvOn;
      return {
        action: 'message',
        message: this.tvOn ? 'TV turned ON — Sheru TV Live!' : 'TV turned OFF.',
        sound: 'switch',
      };
    }
    if (prompt.kind === 'fridge') {
      this.fridgeOpen = this.activeInterior.toggleFridge
        ? this.activeInterior.toggleFridge()
        : !this.fridgeOpen;
      return {
        action: 'message',
        message: this.fridgeOpen
          ? 'Fridge opened — chilled water & snacks ready!'
          : 'Fridge closed.',
        sound: 'switch',
      };
    }
    if (prompt.kind === 'bed') {
      const anchor = HOUSE_POSE_ANCHORS.bed;
      this.activePoseAnchor = anchor;
      return { action: 'start_pose', anchor };
    }
    if (prompt.kind === 'sofa') {
      const anchor = HOUSE_POSE_ANCHORS.sofa;
      this.activePoseAnchor = anchor;
      return { action: 'start_pose', anchor };
    }
    if (prompt.kind === 'chair') {
      const anchor = HOUSE_POSE_ANCHORS.chair;
      this.activePoseAnchor = anchor;
      return { action: 'start_pose', anchor };
    }
    if (prompt.kind === 'table') {
      return {
        action: 'message',
        message: 'Dining table set with fresh seasonal fruits.',
        sound: 'switch',
      };
    }
    return null;
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    isDriving: boolean,
    missionActive: boolean,
  ): void {
    this.elapsed += dt;

    if (this.activeInterior && this.activeBuilding) {
      this.activeInterior.update(dt, this.elapsed, playerX, playerZ);

      // While sitting or sleeping, present Stand Up / Wake Up button
      if (this.activePoseAnchor) {
        this.activeInterior.setDoorOpen(false);
        this.activePrompt = {
          label: this.activePoseAnchor.label,
          sublabel:
            this.activePoseAnchor.pose === 'sleep' ? 'Resting on Bed' : 'Restore Walking Controls',
          kind: this.activePoseAnchor.pose === 'sleep' ? 'bed' : 'sofa',
          buildingId: this.activeBuilding.id,
          interiorKind: this.activeBuilding.kind,
        };
        return;
      }

      let closestPrompt: InteriorPromptHud | null = null;
      let closestDist = Infinity;

      for (const item of this.activeInterior.interactables) {
        const d = Math.hypot(playerX - item.x, playerZ - item.z);
        if (d <= item.radius && d < closestDist) {
          closestDist = d;
          const info = item.getLabel();
          closestPrompt = {
            label: info.label,
            sublabel: info.sublabel,
            kind: item.kind,
            buildingId: this.activeBuilding.id,
            interiorKind: this.activeBuilding.kind,
          };
        }
      }

      this.activeInterior.setDoorOpen(closestPrompt?.kind === 'exit');
      this.activePrompt = closestPrompt;
      return;
    }

    // Exterior mode: pulse welcome beacons & swing nearby door open smoothly
    let nearest: ExteriorDoorHandle | null = null;
    let nearestDist = Infinity;

    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const pulse = 1 + Math.sin(this.elapsed * 3.0 + i) * 0.08;
      d.ring.scale.set(pulse, pulse, 1);

      const dist = Math.hypot(playerX - d.ringWorldX, playerZ - d.ringWorldZ);
      const closeEnough = !isDriving && !missionActive && dist <= d.spec.interactRadius;
      d.targetOpen = closeEnough;

      const targetAngle = d.targetOpen ? -1.18 : 0;
      d.angle = THREE.MathUtils.damp(d.angle, targetAngle, 7.5, dt);
      d.hinge.rotation.y = d.angle;

      if (closeEnough && dist < nearestDist) {
        nearestDist = dist;
        nearest = d;
      }
    }

    this.nearbyDoor = nearest ? nearest.spec : null;
    this.activePrompt = this.nearbyDoor
      ? {
          label: `Open Door · ${this.nearbyDoor.name}`,
          sublabel:
            this.nearbyDoor.kind === 'house'
              ? 'House Interior'
              : this.nearbyDoor.kind === 'restaurant'
                ? 'Food, Drinks & Seating'
                : 'Buy & Sell Shop',
          kind: 'enter',
          buildingId: this.nearbyDoor.id,
          interiorKind: this.nearbyDoor.kind,
        }
      : null;
  }

  public getHudState(): InteriorHudState {
    return {
      isInside: this.isInside(),
      buildingId: this.activeBuilding?.id ?? null,
      buildingName: this.activeBuilding?.name ?? null,
      kind: this.activeBuilding?.kind ?? null,
      tvOn: this.tvOn,
      fridgeOpen: this.fridgeOpen,
      playerPose: this.getPlayerPose(),
      prompt: this.activePrompt,
    };
  }

  public dispose(): void {
    this.cache.forEach((interior) => interior.dispose());
    this.cache.clear();
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
