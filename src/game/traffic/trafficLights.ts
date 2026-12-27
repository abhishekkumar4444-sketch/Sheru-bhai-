import * as THREE from 'three';
import { INNER_RING_CENTER } from '../world/worldLayout';

export type SignalPhase = 'ns_green' | 'ns_yellow' | 'ew_green' | 'ew_yellow';

interface IntersectionSignal {
  x: number;
  z: number;
  timer: number;
  phase: SignalPhase;
  nsBulbs: {
    red: THREE.MeshStandardMaterial;
    yellow: THREE.MeshStandardMaterial;
    green: THREE.MeshStandardMaterial;
  };
  ewBulbs: {
    red: THREE.MeshStandardMaterial;
    yellow: THREE.MeshStandardMaterial;
    green: THREE.MeshStandardMaterial;
  };
}

const GREEN_DURATION = 9.0;
const YELLOW_DURATION = 2.0;

/**
 * Lightweight traffic signal system placed at the 4 main inner-ring intersections.
 * Controls both glowing signal poles and AI stop-line checks.
 */
export class TrafficLightSystem {
  public readonly root = new THREE.Group();
  private readonly intersections: IntersectionSignal[] = [];
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];

  constructor() {
    this.root.name = 'traffic_lights';

    const poleGeo = new THREE.CylinderGeometry(0.11, 0.14, 4.9, 6);
    const armGeo = new THREE.BoxGeometry(0.14, 0.12, 1.4);
    const boxGeo = new THREE.BoxGeometry(0.42, 1.15, 0.34);
    const bulbGeo = new THREE.CircleGeometry(0.12, 8);
    this.disposableGeos.push(poleGeo, armGeo, boxGeo, bulbGeo);

    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x343c44,
      roughness: 0.48,
      metalness: 0.72,
    });
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.6 });
    this.disposableMats.push(poleMat, boxMat);

    // 4 main signalized intersections where Central Cross meets Inner Ring (±56m)
    const coords: Array<{ x: number; z: number; offsetTimer: number }> = [
      { x: 0, z: -INNER_RING_CENTER, offsetTimer: 0 },
      { x: 0, z: INNER_RING_CENTER, offsetTimer: 5.5 },
      { x: -INNER_RING_CENTER, z: 0, offsetTimer: 11.0 },
      { x: INNER_RING_CENTER, z: 0, offsetTimer: 16.5 },
    ];

    coords.forEach((coord) => {
      const makeBulbSet = () => {
        const red = new THREE.MeshStandardMaterial({
          color: 0x451212,
          emissive: 0xff2b2b,
          emissiveIntensity: 0.05,
          roughness: 0.3,
        });
        const yellow = new THREE.MeshStandardMaterial({
          color: 0x453b12,
          emissive: 0xffc824,
          emissiveIntensity: 0.05,
          roughness: 0.3,
        });
        const green = new THREE.MeshStandardMaterial({
          color: 0x124523,
          emissive: 0x24e06b,
          emissiveIntensity: 0.05,
          roughness: 0.3,
        });
        this.disposableMats.push(red, yellow, green);
        return { red, yellow, green };
      };

      const nsBulbs = makeBulbSet();
      const ewBulbs = makeBulbSet();

      const buildPost = (
        px: number,
        pz: number,
        rotY: number,
        bulbs: IntersectionSignal['nsBulbs'],
      ) => {
        const g = new THREE.Group();
        g.position.set(px, 0, pz);
        g.rotation.y = rotY;

        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.y = 2.45;
        const arm = new THREE.Mesh(armGeo, poleMat);
        arm.position.set(0, 4.7, 0.65);
        const head = new THREE.Mesh(boxGeo, boxMat);
        head.position.set(0, 4.3, 1.18);

        const addBulb = (y: number, mat: THREE.MeshStandardMaterial) => {
          const front = new THREE.Mesh(bulbGeo, mat);
          front.position.set(0, y, 1.36);
          const back = new THREE.Mesh(bulbGeo, mat);
          back.position.set(0, y, 1.0);
          back.rotation.y = Math.PI;
          g.add(front, back);
        };

        addBulb(4.62, bulbs.red);
        addBulb(4.3, bulbs.yellow);
        addBulb(3.98, bulbs.green);

        g.add(pole, arm, head);
        this.root.add(g);
      };

      // Place poles cleanly at opposite sidewalk corners outside traffic lanes
      buildPost(coord.x - 8.4, coord.z + 8.4, Math.PI, nsBulbs);
      buildPost(coord.x + 8.4, coord.z - 8.4, 0, nsBulbs);
      buildPost(coord.x + 8.4, coord.z + 8.4, -Math.PI / 2, ewBulbs);
      buildPost(coord.x - 8.4, coord.z - 8.4, Math.PI / 2, ewBulbs);

      const signal: IntersectionSignal = {
        x: coord.x,
        z: coord.z,
        timer: coord.offsetTimer,
        phase: 'ns_green',
        nsBulbs,
        ewBulbs,
      };
      this.syncSignalState(signal);
      this.intersections.push(signal);
    });
  }

  private syncSignalState(s: IntersectionSignal): void {
    const cycle = (GREEN_DURATION + YELLOW_DURATION) * 2;
    const t = ((s.timer % cycle) + cycle) % cycle;

    if (t < GREEN_DURATION) {
      s.phase = 'ns_green';
    } else if (t < GREEN_DURATION + YELLOW_DURATION) {
      s.phase = 'ns_yellow';
    } else if (t < GREEN_DURATION * 2 + YELLOW_DURATION) {
      s.phase = 'ew_green';
    } else {
      s.phase = 'ew_yellow';
    }

    const nsOn = s.phase === 'ns_green';
    const nsY = s.phase === 'ns_yellow';
    const ewOn = s.phase === 'ew_green';
    const ewY = s.phase === 'ew_yellow';

    s.nsBulbs.green.emissiveIntensity = nsOn ? 2.2 : 0.05;
    s.nsBulbs.yellow.emissiveIntensity = nsY ? 2.2 : 0.05;
    s.nsBulbs.red.emissiveIntensity = !nsOn && !nsY ? 2.2 : 0.05;

    s.ewBulbs.green.emissiveIntensity = ewOn ? 2.2 : 0.05;
    s.ewBulbs.yellow.emissiveIntensity = ewY ? 2.2 : 0.05;
    s.ewBulbs.red.emissiveIntensity = !ewOn && !ewY ? 2.2 : 0.05;
  }

  public update(dt: number): void {
    for (let i = 0; i < this.intersections.length; i++) {
      const s = this.intersections[i];
      s.timer += dt;
      this.syncSignalState(s);
    }
  }

  /**
   * Returns true if a traffic car moving along (dirX, dirZ) at (x, z)
   * should brake for a red or yellow light directly ahead.
   */
  public shouldStopAtSignal(x: number, z: number, dirX: number, dirZ: number): boolean {
    const isEW = Math.abs(dirX) >= Math.abs(dirZ);

    for (let i = 0; i < this.intersections.length; i++) {
      const s = this.intersections[i];
      const relX = s.x - x;
      const relZ = s.z - z;
      const forwardDist = relX * dirX + relZ * dirZ;

      // Only stop inside the approach stop-line zone (7.4m to 13.5m before center)
      if (forwardDist < 7.4 || forwardDist > 13.5) continue;

      const lateralDist = Math.abs(relX * -dirZ + relZ * dirX);
      if (lateralDist > 6.5) continue;

      if (isEW && s.phase !== 'ew_green') return true;
      if (!isEW && s.phase !== 'ns_green') return true;
    }

    return false;
  }

  public dispose(): void {
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
