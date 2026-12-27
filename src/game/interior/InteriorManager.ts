import * as THREE from 'three';
import type {
  ColliderBox,
  InteriorBuildingId,
  InteriorHudState,
  InteriorKind,
  InteriorPromptHud,
} from '../types';
import { SIDEWALK_HEIGHT } from '../world/worldLayout';
import { buildHouseInterior, type BuiltInterior } from './houseInteriorBuilder';
import { buildShopInterior } from './shopInteriorBuilder';

export interface EnterableBuildingSpec {
  id: InteriorBuildingId;
  name: string;
  kind: InteriorKind;
  doorX: number;
  doorY: number;
  doorZ: number;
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
 * 4 existing city buildings upgraded with animated swinging doors and lazy-loaded interiors:
 * - Sheru's Safe House Villa (House interior)
 * - Residential Colony Home (House interior)
 * - Super Bazaar (Grocery Buy & Sell shop interior)
 * - General Store / Chai Corner (Buy & Sell shop interior)
 */
export const ENTERABLE_BUILDINGS: EnterableBuildingSpec[] = [
  {
    id: 'safehouse',
    name: "Sheru's Safe House",
    kind: 'house',
    doorX: -81,
    doorY: SIDEWALK_HEIGHT,
    doorZ: -81.82,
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
    name: 'Colony House',
    kind: 'house',
    doorX: -90,
    doorY: SIDEWALK_HEIGHT,
    doorZ: 76.22,
    doorWidth: 1.24,
    doorHeight: 2.2,
    doorColor: 0x5c3c28,
    markerHex: 0x38bdf8,
    returnX: -90,
    returnZ: 78.6,
    returnYaw: 0,
    interactRadius: 2.8,
  },
  {
    id: 'super_bazaar',
    name: 'Super Bazaar',
    kind: 'shop',
    doorX: -37,
    doorY: SIDEWALK_HEIGHT,
    doorZ: -15.86,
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
    doorWidth: 1.48,
    doorHeight: 2.35,
    doorColor: 0x1d5c50,
    markerHex: 0xf472b6,
    returnX: -21,
    returnZ: -13.8,
    returnYaw: 0,
    interactRadius: 3.1,
  },
];

interface ExteriorDoorHandle {
  spec: EnterableBuildingSpec;
  hinge: THREE.Group;
  ring: THREE.Mesh;
  angle: number;
  targetOpen: boolean;
}

/**
 * Manages animated exterior doors, lazy-loading & caching of 3D house/shop interiors,
 * indoor collision bounds, door open/close timing, and indoor interactive props.
 */
export class InteriorManager {
  public readonly exteriorDoorsRoot = new THREE.Group();
  public readonly interiorStageRoot = new THREE.Group();

  private readonly doors: ExteriorDoorHandle[] = [];
  private readonly cache = new Map<InteriorBuildingId, BuiltInterior>();
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];

  private activeBuilding: EnterableBuildingSpec | null = null;
  private activeInterior: BuiltInterior | null = null;
  private nearbyDoor: EnterableBuildingSpec | null = null;
  private activePrompt: InteriorPromptHud | null = null;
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
      // Hinged door overlay mounted slightly proud of the building facade
      const hinge = new THREE.Group();
      hinge.position.set(spec.doorX - spec.doorWidth / 2, spec.doorY, spec.doorZ + 0.08);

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
      this.exteriorDoorsRoot.add(hinge);

      // Subtle glowing floor mat ring directly in front of each enterable door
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
      ring.position.set(spec.doorX, spec.doorY + 0.06, spec.doorZ + 1.35);
      this.exteriorDoorsRoot.add(ring);

      this.disposableGeos.push(leafGeo, ringGeo);
      this.disposableMats.push(leafMat, ringMat);

      this.doors.push({
        spec,
        hinge,
        ring,
        angle: 0,
        targetOpen: false,
      });
    });
  }

  public isInside(): boolean {
    return this.activeInterior !== null && this.activeBuilding !== null;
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

  private getOrBuildInterior(spec: EnterableBuildingSpec): BuiltInterior {
    const cached = this.cache.get(spec.id);
    if (cached) return cached;

    const built =
      spec.kind === 'house'
        ? buildHouseInterior(spec.id === 'safehouse' ? 'safehouse' : 'colony_home')
        : buildShopInterior(spec.id === 'super_bazaar' ? 'super_bazaar' : 'general_store');

    this.cache.set(spec.id, built);
    return built;
  }

  public enterBuilding(id: InteriorBuildingId): {
    spawnPos: { x: number; z: number; yaw: number };
    spec: EnterableBuildingSpec;
  } | null {
    const spec = ENTERABLE_BUILDINGS.find((b) => b.id === id);
    if (!spec) return null;

    // Detach previous interior if any
    if (this.activeInterior) {
      this.interiorStageRoot.remove(this.activeInterior.root);
    }

    const interior = this.getOrBuildInterior(spec);
    interior.setDoorOpen(false);
    this.activeBuilding = spec;
    this.activeInterior = interior;
    this.interiorStageRoot.add(interior.root);
    this.interiorStageRoot.visible = true;
    this.exteriorDoorsRoot.visible = false;
    this.nearbyDoor = null;
    this.activePrompt = null;

    // Animate exterior door briefly closed behind player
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
    this.activePrompt = null;

    // Briefly swing exterior door open as Sheru steps back outside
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
    | { action: 'open_wardrobe' }
    | { action: 'message'; message: string; sound: 'switch' | 'rest' }
    | null {
    if (!this.activeInterior || !this.activeBuilding) return null;

    if (prompt.kind === 'exit') {
      const returnPos = this.exitBuilding();
      return returnPos ? { action: 'exit', returnPos } : null;
    }
    if (prompt.kind === 'shop_counter') {
      return { action: 'open_grocery_shop', shopName: this.activeBuilding.name };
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
      return {
        action: 'message',
        message: 'Fresh & rested! Ready to hit the streets of Nagar City.',
        sound: 'rest',
      };
    }
    if (prompt.kind === 'sofa') {
      return {
        action: 'message',
        message: 'Relaxing on the sofa — chai break vibes!',
        sound: 'rest',
      };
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

      // Find closest indoor interactable within radius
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

      // Gently swing the indoor exit door open whenever player stands right next to it
      this.activeInterior.setDoorOpen(closestPrompt?.kind === 'exit');
      this.activePrompt = closestPrompt;
      return;
    }

    // Exterior mode: pulse welcome beacons and swing nearby door slightly open on approach
    let nearest: ExteriorDoorHandle | null = null;
    let nearestDist = Infinity;

    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const pulse = 1 + Math.sin(this.elapsed * 3.0 + i) * 0.08;
      d.ring.scale.set(pulse, pulse, 1);

      const dist = Math.hypot(playerX - d.spec.doorX, playerZ - (d.spec.doorZ + 1.35));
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
          label: `Enter ${this.nearbyDoor.name}`,
          sublabel: this.nearbyDoor.kind === 'house' ? 'House Interior' : 'Buy & Sell Shop',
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
