import * as THREE from 'three';
import type {
  ColliderBox,
  MissionEventBanner,
  MissionId,
  MissionMinimapPoint,
  MissionPhase,
} from '../types';

export interface MissionConfig {
  id: MissionId;
  order: number;
  shortCode: string;
  title: string;
  subtitle: string;
  description: string;
  startPos: { x: number; z: number };
  startRadius: number;
  markerColor: string;
  markerHex: number;
  rewardCoins: number;
  durationSeconds: number;
  /** Optional vehicle hint shown on marker/list */
  vehicleRecommended?: boolean;
  /** Mission spawned position used when launching directly from Mission List / Retry */
  retrySpawn: { x: number; z: number; yaw: number };
  /** Optional vehicle relocation when retrying vehicle-focused challenges */
  relocateCarOnRetry?: { x: number; z: number; yaw: number };
}

export interface MissionRuntimeContext {
  playerX: number;
  playerZ: number;
  isDriving: boolean;
  colliders: ColliderBox[];
  groundHeightAt: (x: number, z: number) => number;
  onBackupEvent?: () => void;
  onCoinPickup?: (bonusCoins: number) => void;
  onCheckpoint?: () => void;
}

export interface MissionHudInfo {
  phase: MissionPhase;
  objective: string;
  progressLabel: string;
  progressCurrent: number;
  progressTotal: number;
  timeRemaining: number;
  duration: number;
  caughtRatio: number;
  eventBanner: MissionEventBanner | null;
  policeCount: number;
}

export interface MissionUpdateResult {
  phaseChangedTo?: 'complete' | 'failed';
}

/**
 * Reusable contract implemented by every playable mission managed by MissionManager.
 */
export interface Mission {
  readonly config: MissionConfig;
  readonly root: THREE.Group;
  start: (ctx: MissionRuntimeContext) => void;
  update: (dt: number, ctx: MissionRuntimeContext) => MissionUpdateResult | null;
  reset: () => void;
  setNightFactor: (factor: number) => void;
  getHudInfo: () => MissionHudInfo;
  getMinimapTargets: () => MissionMinimapPoint[];
  dispose: () => void;
}

export interface BeaconHandle {
  group: THREE.Group;
  diamond: THREE.Mesh;
  ring: THREE.Mesh;
  update: (elapsed: number, dt: number) => void;
  setColor: (hex: number) => void;
  dispose: () => void;
}

export function createBeaconMarker(colorHex: number, ringRadius = 2.4): BeaconHandle {
  const group = new THREE.Group();

  const ringGeo = new THREE.RingGeometry(ringRadius * 0.8, ringRadius, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.06;
  group.add(ring);

  const fillGeo = new THREE.CircleGeometry(ringRadius * 0.78, 24);
  fillGeo.rotateX(-Math.PI / 2);
  const fillMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const fill = new THREE.Mesh(fillGeo, fillMat);
  fill.position.y = 0.05;
  group.add(fill);

  const diamondGeo = new THREE.OctahedronGeometry(0.62, 0);
  const diamondMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.85,
    roughness: 0.22,
    metalness: 0.35,
  });
  const diamond = new THREE.Mesh(diamondGeo, diamondMat);
  diamond.position.y = 2.15;
  group.add(diamond);

  return {
    group,
    diamond,
    ring,
    update(elapsed: number, dt: number) {
      diamond.rotation.y += dt * 1.8;
      diamond.position.y = 2.15 + Math.sin(elapsed * 3.0) * 0.22;
      const scale = 1 + Math.sin(elapsed * 2.5) * 0.07;
      ring.scale.set(scale, scale, 1);
    },
    setColor(hex: number) {
      ringMat.color.setHex(hex);
      fillMat.color.setHex(hex);
      diamondMat.color.setHex(hex);
      diamondMat.emissive.setHex(hex);
    },
    dispose() {
      ringGeo.dispose();
      ringMat.dispose();
      fillGeo.dispose();
      fillMat.dispose();
      diamondGeo.dispose();
      diamondMat.dispose();
    },
  };
}

export interface CheckpointGateHandle {
  group: THREE.Group;
  ring: THREE.Mesh;
  topBeam: THREE.Mesh;
  setActive: (active: boolean) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function createCheckpointGate(radius: number, colorHex: number): CheckpointGateHandle {
  const group = new THREE.Group();

  const ringGeo = new THREE.RingGeometry(radius - 0.55, radius, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.08;
  group.add(ring);

  const postGeo = new THREE.CylinderGeometry(0.16, 0.22, 4.4, 8);
  const postMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.75,
    roughness: 0.3,
    transparent: true,
    opacity: 0.85,
  });
  const leftPost = new THREE.Mesh(postGeo, postMat);
  leftPost.position.set(-radius * 0.72, 2.2, 0);
  const rightPost = new THREE.Mesh(postGeo, postMat);
  rightPost.position.set(radius * 0.72, 2.2, 0);
  group.add(leftPost, rightPost);

  const beamGeo = new THREE.TorusGeometry(radius * 0.55, 0.14, 8, 20, Math.PI);
  const topBeam = new THREE.Mesh(beamGeo, postMat);
  topBeam.position.y = 4.2;
  topBeam.rotation.z = 0;
  group.add(topBeam);

  // Subtle vertical beacon column so players spot the next checkpoint across blocks
  const colGeo = new THREE.CylinderGeometry(0.45, 0.95, 16, 12, 1, true);
  const colMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const col = new THREE.Mesh(colGeo, colMat);
  col.position.y = 8;
  group.add(col);

  return {
    group,
    ring,
    topBeam,
    setActive(active: boolean) {
      group.visible = active;
    },
    update(elapsed: number) {
      if (!group.visible) return;
      const pulse = 1 + Math.sin(elapsed * 4.2) * 0.05;
      ring.scale.set(pulse, pulse, 1);
      topBeam.rotation.y = elapsed * 0.8;
      colMat.opacity = 0.1 + (Math.sin(elapsed * 3.5) * 0.5 + 0.5) * 0.08;
    },
    dispose() {
      ringGeo.dispose();
      ringMat.dispose();
      postGeo.dispose();
      postMat.dispose();
      beamGeo.dispose();
      colGeo.dispose();
      colMat.dispose();
    },
  };
}

export function createDeliveryParcelMesh(): {
  group: THREE.Group;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const boxGeo = new THREE.BoxGeometry(0.95, 0.72, 0.95);
  const boxMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0x92400e,
    emissiveIntensity: 0.35,
    roughness: 0.5,
  });
  const box = new THREE.Mesh(boxGeo, boxMat);
  box.position.y = 1.0;
  group.add(box);

  const ribbonGeo = new THREE.BoxGeometry(0.98, 0.18, 0.98);
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.4,
    roughness: 0.3,
  });
  const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbon.position.y = 1.0;
  group.add(ribbon);

  const strapGeo = new THREE.BoxGeometry(0.2, 0.76, 0.98);
  const strap = new THREE.Mesh(strapGeo, ribbonMat);
  strap.position.y = 1.0;
  group.add(strap);

  return {
    group,
    dispose() {
      boxGeo.dispose();
      boxMat.dispose();
      ribbonGeo.dispose();
      ribbonMat.dispose();
      strapGeo.dispose();
    },
  };
}

export function createCoinMesh(): {
  group: THREE.Group;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const coinGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.14, 16);
  coinGeo.rotateZ(Math.PI / 2);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
    metalness: 0.75,
    roughness: 0.2,
  });
  const mesh = new THREE.Mesh(coinGeo, coinMat);
  mesh.position.y = 1.1;
  group.add(mesh);

  const haloGeo = new THREE.RingGeometry(0.68, 0.88, 18);
  haloGeo.rotateX(-Math.PI / 2);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.position.y = 0.08;
  group.add(halo);

  return {
    group,
    dispose() {
      coinGeo.dispose();
      coinMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
    },
  };
}
