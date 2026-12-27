import * as THREE from 'three';
import type { ColliderBox, GraphicsQuality, MinimapTrafficCar } from '../types';
import { INNER_RING_CENTER, OUTER_RING_CENTER } from '../world/worldLayout';
import type { TrafficLightSystem } from './trafficLights';

interface SharedCarAssets {
  chassisGeo: THREE.BoxGeometry;
  cabinGeo: THREE.BoxGeometry;
  wheelGeo: THREE.CylinderGeometry;
  lightGeo: THREE.BoxGeometry;
  shadowGeo: THREE.PlaneGeometry;
  wheelMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

interface TrafficCar {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  brakeMat: THREE.MeshStandardMaterial;
  bodyMat: THREE.MeshStandardMaterial;
  route: Array<[number, number]>;
  wpIndex: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  maxSpeed: number;
  wheelSpin: number;
  visibleActive: boolean;
  distSq: number;
  initPos: [number, number];
  initWp: number;
}

interface ParkedCarSpec {
  id: string;
  x: number;
  z: number;
  yaw: number;
  color: number;
}

const CAR_COLLISION_RADIUS = 1.48;

// Clean left-hand-drive lane offsets along ±56m inner ring & ±106m outer ring
function makeLoop(half: number, ccw: boolean): Array<[number, number]> {
  const pts: Array<[number, number]> = ccw
    ? [
        [-half, -half],
        [-half, half],
        [half, half],
        [half, -half],
      ]
    : [
        [-half, -half],
        [half, -half],
        [half, half],
        [-half, half],
      ];
  return pts;
}

const INNER_CW = makeLoop(INNER_RING_CENTER - 2.9, false);
const INNER_CCW = makeLoop(INNER_RING_CENTER + 2.9, true);
const OUTER_CW = makeLoop(OUTER_RING_CENTER - 2.9, false);

const TRAFFIC_CAR_SPECS: Array<{
  route: Array<[number, number]>;
  startWp: number;
  progress: number;
  color: number;
  maxSpeed: number;
}> = [
  // Inner Ring CW (passes all 4 signalized intersections!)
  { route: INNER_CW, startWp: 0, progress: 0.25, color: 0xf4f1ea, maxSpeed: 10.2 },
  { route: INNER_CW, startWp: 1, progress: 0.65, color: 0x3a7ca5, maxSpeed: 9.6 },
  { route: INNER_CW, startWp: 3, progress: 0.2, color: 0xe6b325, maxSpeed: 9.8 },
  // Inner Ring CCW (opposite lane)
  { route: INNER_CCW, startWp: 0, progress: 0.55, color: 0x2f855a, maxSpeed: 9.4 },
  { route: INNER_CCW, startWp: 2, progress: 0.4, color: 0x6d597a, maxSpeed: 10.0 },
  // Outer Ring CW
  { route: OUTER_CW, startWp: 0, progress: 0.3, color: 0xb85042, maxSpeed: 11.4 },
  { route: OUTER_CW, startWp: 1, progress: 0.72, color: 0xcbd5e1, maxSpeed: 11.0 },
  { route: OUTER_CW, startWp: 3, progress: 0.45, color: 0x457b9d, maxSpeed: 10.8 },
];

// Parked decorative/obstacle vehicles placed safely off roads, buildings, and NPC walkways
const PARKED_CAR_SPECS: ParkedCarSpec[] = [
  { id: 'parked_safehouse', x: -71, z: -74, yaw: 0, color: 0x1e293b },
  { id: 'parked_garage_1', x: 73, z: 71, yaw: 0, color: 0xd97724 },
  { id: 'parked_garage_2', x: 89, z: 71, yaw: -0.18, color: 0x475569 },
  { id: 'parked_petrol', x: 72, z: 42, yaw: Math.PI / 2, color: 0x0f766e },
  { id: 'parked_west', x: -44, z: 42, yaw: 0, color: 0x9f1239 },
  { id: 'parked_motors', x: 14, z: 42, yaw: 0, color: 0xe2e8f0 },
];

function createSharedCarAssets(contactShadowTex: THREE.Texture): SharedCarAssets {
  const chassisGeo = new THREE.BoxGeometry(1.78, 0.64, 3.85);
  const cabinGeo = new THREE.BoxGeometry(1.54, 0.56, 1.98);
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const lightGeo = new THREE.BoxGeometry(0.36, 0.14, 0.08);
  const shadowGeo = new THREE.PlaneGeometry(2.5, 4.5);
  shadowGeo.rotateX(-Math.PI / 2);

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.9 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x20303e,
    roughness: 0.14,
    metalness: 0.68,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d4,
    emissive: 0xffe08a,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });

  return {
    chassisGeo,
    cabinGeo,
    wheelGeo,
    lightGeo,
    shadowGeo,
    wheelMat,
    glassMat,
    headlightMat,
    shadowMat,
    dispose: () => {
      chassisGeo.dispose();
      cabinGeo.dispose();
      wheelGeo.dispose();
      lightGeo.dispose();
      shadowGeo.dispose();
      wheelMat.dispose();
      glassMat.dispose();
      headlightMat.dispose();
      shadowMat.dispose();
    },
  };
}

function buildLowPolyCar(
  assets: SharedCarAssets,
  color: number,
  brakeMat: THREE.MeshStandardMaterial,
): { group: THREE.Group; bodyMat: THREE.MeshStandardMaterial; wheels: THREE.Mesh[] } {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.42,
    metalness: 0.32,
  });

  const shadow = new THREE.Mesh(assets.shadowGeo, assets.shadowMat);
  shadow.position.y = 0.03;
  group.add(shadow);

  const chassis = new THREE.Mesh(assets.chassisGeo, bodyMat);
  chassis.position.y = 0.62;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  const cabin = new THREE.Mesh(assets.cabinGeo, assets.glassMat);
  cabin.position.set(0, 1.18, -0.18);
  group.add(cabin);

  // Roof cap painted matching body
  const roof = new THREE.Mesh(assets.cabinGeo, bodyMat);
  roof.scale.set(0.96, 0.2, 0.88);
  roof.position.set(0, 1.44, -0.18);
  group.add(roof);

  // Headlights (+Z front) & brake lights (-Z rear)
  const hL = new THREE.Mesh(assets.lightGeo, assets.headlightMat);
  hL.position.set(-0.56, 0.68, 1.94);
  const hR = new THREE.Mesh(assets.lightGeo, assets.headlightMat);
  hR.position.set(0.56, 0.68, 1.94);
  const bL = new THREE.Mesh(assets.lightGeo, brakeMat);
  bL.position.set(-0.56, 0.68, -1.94);
  const bR = new THREE.Mesh(assets.lightGeo, brakeMat);
  bR.position.set(0.56, 0.68, -1.94);
  group.add(hL, hR, bL, bR);

  const wheels: THREE.Mesh[] = [];
  const wheelCoords: Array<[number, number]> = [
    [-0.86, 1.2],
    [0.86, 1.2],
    [-0.86, -1.2],
    [0.86, -1.2],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const w = new THREE.Mesh(assets.wheelGeo, assets.wheelMat);
    w.position.set(wx, 0.34, wz);
    group.add(w);
    wheels.push(w);
  });

  return { group, bodyMat, wheels };
}

/**
 * Lightweight route-based traffic cars and parked city vehicles.
 * Reuses shared geometries, respects red/yellow traffic signals, yields to
 * other cars and the player, and culls distant vehicles for Android performance.
 */
export class TrafficManager {
  public readonly root = new THREE.Group();
  private readonly sharedAssets: SharedCarAssets;
  private readonly trafficCars: TrafficCar[] = [];
  private readonly parkedCars: Array<{ x: number; z: number; yaw: number; mat: THREE.MeshStandardMaterial; brakeMat: THREE.MeshStandardMaterial }> = [];
  private readonly minimapBuffer: MinimapTrafficCar[] = [];

  constructor(
    contactShadowTex: THREE.Texture,
    colliders: ColliderBox[],
    groundHeightAt: (x: number, z: number) => number,
  ) {
    this.root.name = 'traffic_and_parked_cars';
    this.sharedAssets = createSharedCarAssets(contactShadowTex);

    // 1. Automatic route-based traffic cars
    TRAFFIC_CAR_SPECS.forEach((spec) => {
      const brakeMat = new THREE.MeshStandardMaterial({
        color: 0x551212,
        emissive: 0xff2828,
        emissiveIntensity: 0.12,
        roughness: 0.3,
      });
      const built = buildLowPolyCar(this.sharedAssets, spec.color, brakeMat);
      const p0 = spec.route[spec.startWp];
      const nextWp = (spec.startWp + 1) % spec.route.length;
      const p1 = spec.route[nextWp];

      const x = p0[0] + (p1[0] - p0[0]) * spec.progress;
      const z = p0[1] + (p1[1] - p0[1]) * spec.progress;
      const yaw = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);
      built.group.position.set(x, 0, z);
      built.group.rotation.y = yaw;
      this.root.add(built.group);

      this.trafficCars.push({
        group: built.group,
        wheels: built.wheels,
        brakeMat,
        bodyMat: built.bodyMat,
        route: spec.route,
        wpIndex: nextWp,
        x,
        z,
        yaw,
        speed: spec.maxSpeed * 0.65,
        maxSpeed: spec.maxSpeed,
        wheelSpin: 0,
        visibleActive: true,
        distSq: 0,
        initPos: [x, z],
        initWp: nextWp,
      });
    });

    // 2. Static parked vehicles with solid colliders
    PARKED_CAR_SPECS.forEach((p) => {
      const brakeMat = new THREE.MeshStandardMaterial({
        color: 0x451212,
        emissive: 0xff2828,
        emissiveIntensity: 0.05,
        roughness: 0.35,
      });
      const built = buildLowPolyCar(this.sharedAssets, p.color, brakeMat);
      const py = Math.max(0, groundHeightAt(p.x, p.z));
      built.group.position.set(p.x, py, p.z);
      built.group.rotation.y = p.yaw;
      this.root.add(built.group);

      this.parkedCars.push({ x: p.x, z: p.z, yaw: p.yaw, mat: built.bodyMat, brakeMat });

      const swap = Math.abs(Math.sin(p.yaw)) > 0.7;
      const hw = swap ? 1.95 : 1.05;
      const hd = swap ? 1.05 : 1.95;
      colliders.push({
        id: p.id,
        label: 'Parked Car',
        minX: p.x - hw,
        maxX: p.x + hw,
        minZ: p.z - hd,
        maxZ: p.z + hd,
        maxY: py + 1.65,
        kind: 'prop',
      });
    });
  }

  public setNightFactor(factor: number): void {
    this.sharedAssets.headlightMat.emissiveIntensity = 0.25 + factor * 1.95;
  }

  public getMinimapTraffic(): MinimapTrafficCar[] {
    return this.minimapBuffer;
  }

  public reset(): void {
    this.trafficCars.forEach((car) => {
      car.x = car.initPos[0];
      car.z = car.initPos[1];
      car.wpIndex = car.initWp;
      const [tx, tz] = car.route[car.wpIndex];
      car.yaw = Math.atan2(tx - car.x, tz - car.z);
      car.speed = car.maxSpeed * 0.5;
      car.group.position.set(car.x, 0, car.z);
      car.group.rotation.y = car.yaw;
    });
  }

  private readonly sortedBuffer: TrafficCar[] = [];

  public update(
    dt: number,
    focusX: number,
    focusZ: number,
    quality: GraphicsQuality,
    lights: TrafficLightSystem,
  ): void {
    const activeRadiusSq =
      quality === 'low' ? 82 * 82 : quality === 'medium' ? 115 * 115 : 148 * 148;
    const maxVisibleCars = quality === 'low' ? 3 : quality === 'medium' ? 5 : 6;

    this.sortedBuffer.length = 0;
    for (let i = 0; i < this.trafficCars.length; i++) {
      const c = this.trafficCars[i];
      const dx = c.x - focusX;
      const dz = c.z - focusZ;
      c.distSq = dx * dx + dz * dz;
      this.sortedBuffer.push(c);
    }

    this.sortedBuffer.sort((a, b) => a.distSq - b.distSq);
    const sorted = this.sortedBuffer;
    this.minimapBuffer.length = 0;

    // Include static parked cars on minimap
    for (let i = 0; i < this.parkedCars.length; i++) {
      const pc = this.parkedCars[i];
      this.minimapBuffer.push({ x: pc.x, z: pc.z, yaw: pc.yaw, parked: true });
    }

    let shown = 0;
    for (let i = 0; i < sorted.length; i++) {
      const car = sorted[i];
      const active = car.distSq <= activeRadiusSq && shown < maxVisibleCars;
      car.visibleActive = active;
      car.group.visible = active;
      if (!active) continue;

      shown++;
      this.minimapBuffer.push({ x: car.x, z: car.z, yaw: car.yaw, parked: false });

      const [tx, tz] = car.route[car.wpIndex];
      const dx = tx - car.x;
      const dz = tz - car.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 1.2) {
        car.wpIndex = (car.wpIndex + 1) % car.route.length;
      }

      const dirX = dist > 0.01 ? dx / dist : Math.sin(car.yaw);
      const dirZ = dist > 0.01 ? dz / dist : Math.cos(car.yaw);

      // Check traffic signal ahead, other traffic car ahead, or player/vehicle ahead
      let mustStop = lights.shouldStopAtSignal(car.x, car.z, dirX, dirZ);

      if (!mustStop) {
        const pdx = focusX - car.x;
        const pdz = focusZ - car.z;
        const pFwd = pdx * dirX + pdz * dirZ;
        const pLat = Math.abs(pdx * -dirZ + pdz * dirX);
        if (pFwd > 1.2 && pFwd < 9.5 && pLat < 2.8) {
          mustStop = true;
        }
      }

      if (!mustStop) {
        for (let j = 0; j < this.trafficCars.length; j++) {
          const other = this.trafficCars[j];
          if (other === car || !other.visibleActive) continue;
          const odx = other.x - car.x;
          const odz = other.z - car.z;
          const oFwd = odx * dirX + odz * dirZ;
          const oLat = Math.abs(odx * -dirZ + odz * dirX);
          if (oFwd > 1.2 && oFwd < 8.5 && oLat < 2.4) {
            mustStop = true;
            break;
          }
        }
      }

      const targetSpeed = mustStop ? 0 : car.maxSpeed;
      const rate = mustStop ? 14 : 6;
      car.speed += (targetSpeed - car.speed) * Math.min(1, rate * dt);
      if (car.speed < 0.06 && mustStop) car.speed = 0;

      // Smooth turn toward next lane waypoint
      const targetYaw = Math.atan2(dirX, dirZ);
      let yawDiff = targetYaw - car.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      car.yaw += yawDiff * Math.min(1, 5.5 * dt);

      car.x += Math.sin(car.yaw) * car.speed * dt;
      car.z += Math.cos(car.yaw) * car.speed * dt;

      car.wheelSpin += (car.speed / 0.34) * dt;
      for (let w = 0; w < car.wheels.length; w++) {
        car.wheels[w].rotation.x = car.wheelSpin;
      }

      car.brakeMat.emissiveIntensity = mustStop || car.speed < 0.5 ? 1.85 : 0.14;
      car.group.position.set(car.x, 0, car.z);
      car.group.rotation.y = car.yaw;
    }
  }

  /**
   * Resolves safe collision push-out between Sheru Bhai (or driven vehicle)
   * and nearby moving traffic cars.
   */
  public resolveEntityCollision(
    pos: THREE.Vector3,
    entityRadius: number,
    onImpact?: () => void,
  ): boolean {
    let hit = false;
    const minDist = entityRadius + CAR_COLLISION_RADIUS;
    const minDistSq = minDist * minDist;

    for (let i = 0; i < this.trafficCars.length; i++) {
      const car = this.trafficCars[i];
      if (!car.visibleActive) continue;
      const dx = pos.x - car.x;
      const dz = pos.z - car.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDistSq && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const push = minDist - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
        car.speed *= 0.25;
        hit = true;
      }
    }

    if (hit && onImpact) onImpact();
    return hit;
  }

  public dispose(): void {
    this.trafficCars.forEach((c) => {
      c.bodyMat.dispose();
      c.brakeMat.dispose();
    });
    this.parkedCars.forEach((p) => {
      p.mat.dispose();
      p.brakeMat.dispose();
    });
    this.sharedAssets.dispose();
  }
}
