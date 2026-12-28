import * as THREE from 'three';
import type {
  ActiveDialogue,
  ColliderBox,
  GraphicsQuality,
  MinimapNpc,
  NearbyNpcPrompt,
} from '../types';
import { NPC_DIALOGUES, type NpcArea } from './npcDialogues';
import {
  buildNpcRig,
  createNpcSharedAssets,
  type NpcPalette,
  type NpcRig,
  type NpcSharedAssets,
} from './npcModel';

interface NpcSpawnSpec {
  id: string;
  area: NpcArea;
  palette: NpcPalette;
  waypoints: Array<[number, number]>;
  speed: number;
  idleDuration: number;
}

const NPC_SPECS: NpcSpawnSpec[] = [
  // Market Bazaar (Inner NW Block)
  {
    id: 'npc_ramesh',
    area: 'market',
    palette: { skin: 0xc28a62, shirt: 0xd97724, pants: 0x3b424c, hair: 0x1e1a18, hairStyle: 'parted' },
    waypoints: [[-25, -12.6], [-15.5, -12.6]],
    speed: 1.45,
    idleDuration: 3.4,
  },
  {
    id: 'npc_sunita',
    area: 'market',
    palette: { skin: 0xc99268, shirt: 0xb83b5e, pants: 0xf1e7d5, hair: 0x1c1715, hairStyle: 'bun', scarfColor: 0xf5c882 },
    waypoints: [[-43, -12.6], [-29, -12.6]],
    speed: 1.55,
    idleDuration: 2.5,
  },
  {
    id: 'npc_ajay',
    area: 'market',
    palette: { skin: 0xb87e57, shirt: 0x2a6f97, pants: 0x434a54, hair: 0x1a1715, hairStyle: 'cap', hasGlasses: true },
    waypoints: [[-11.6, -14.2], [-11.6, -28.0]],
    speed: 1.6,
    idleDuration: 2.2,
  },

  // City Park (NE Outer Quadrant)
  {
    id: 'npc_dadaji',
    area: 'park',
    palette: { skin: 0xb88460, shirt: 0xe8e2d4, pants: 0xc8bfa8, hair: 0xd8d8dc, hairStyle: 'short', hasGlasses: true },
    waypoints: [[67.2, -81], [74.4, -81]],
    speed: 1.1,
    idleDuration: 3.8,
  },
  {
    id: 'npc_priya',
    area: 'park',
    palette: { skin: 0xcf986f, shirt: 0x2a9d8f, pants: 0x2f3b4a, hair: 0x1b1513, hairStyle: 'ponytail', scarfColor: 0xe8f5f3 },
    waypoints: [[81, -95.5], [81, -87.4]],
    speed: 1.5,
    idleDuration: 2.6,
  },
  {
    id: 'npc_rohan',
    area: 'park',
    palette: { skin: 0xc48a62, shirt: 0xe9c46a, pants: 0x264653, hair: 0x221b17, hairStyle: 'parted', hasGlasses: true },
    waypoints: [[81, -66.5], [81, -74.6]],
    speed: 1.65,
    idleDuration: 2.4,
  },

  // Residential Colony (SW Outer Quadrant)
  {
    id: 'npc_sharma',
    area: 'residential',
    palette: { skin: 0xb8805a, shirt: 0x5c7c99, pants: 0x3f3c38, hair: 0xa4a4a8, hairStyle: 'short' },
    waypoints: [[-94, 65.2], [-68, 65.2]],
    speed: 1.25,
    idleDuration: 3.2,
  },
  {
    id: 'npc_anita',
    area: 'residential',
    palette: { skin: 0xc89167, shirt: 0xd66853, pants: 0xf4efe6, hair: 0x1a1513, hairStyle: 'bun', scarfColor: 0xf4d35e },
    waypoints: [[-68, 96.8], [-94, 96.8]],
    speed: 1.35,
    idleDuration: 2.8,
  },
  {
    id: 'npc_vikram',
    area: 'residential',
    palette: { skin: 0xb57b54, shirt: 0x4b7f52, pants: 0x2f353d, hair: 0x1c1816, hairStyle: 'parted' },
    waypoints: [[-64.8, 70], [-64.8, 92]],
    speed: 1.5,
    idleDuration: 2.5,
  },

  // Bhai Garage (SE Outer Block)
  {
    id: 'npc_raju',
    area: 'garage',
    palette: { skin: 0xb37850, shirt: 0x355c7d, pants: 0x232a33, hair: 0x191513, hairStyle: 'cap' },
    waypoints: [[77.2, 76.2], [84.8, 76.2]],
    speed: 1.3,
    idleDuration: 3.6,
  },

  // Sheru Chowk corners (immediately visible near spawn!)
  {
    id: 'npc_munna',
    area: 'chowk',
    palette: { skin: 0xbc8258, shirt: 0xc84b31, pants: 0x2c343e, hair: 0x181513, hairStyle: 'short', hasGlasses: true },
    waypoints: [[-11.6, 17.0], [-11.6, 25.0]],
    speed: 1.4,
    idleDuration: 3.1,
  },
  {
    id: 'npc_kiran',
    area: 'chowk',
    palette: { skin: 0xcf966d, shirt: 0x7a5195, pants: 0x323b46, hair: 0x1f1916, hairStyle: 'ponytail', scarfColor: 0xe6d5f5 },
    waypoints: [[11.6, 16.5], [11.6, 25.0]],
    speed: 1.45,
    idleDuration: 2.9,
  },
];

interface NpcEntity {
  spec: NpcSpawnSpec;
  rig: NpcRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  wpIndex: number;
  idleTimer: number;
  walkPhase: number;
  isTalking: boolean;
  dialogueIndex: number;
  visibleActive: boolean;
  distSq: number;
}

const NPC_RADIUS = 0.42;
const INTERACT_RANGE = 3.4;
const DIALOGUE_KEEP_RANGE = 5.8;

/**
 * Lightweight distance-culled pedestrian NPC system.
 * Uses predefined route patrol AI with idle pauses, simple walk/idle animations,
 * building collider safety, and fictional Hindi dialogue interactions.
 */
export class NpcManager {
  public readonly root = new THREE.Group();
  private readonly sharedAssets: NpcSharedAssets;
  private readonly npcs: NpcEntity[] = [];
  private readonly minimapBuffer: MinimapNpc[] = [];
  private activeDialogue: ActiveDialogue | null = null;
  private nearbyNpcId: string | null = null;
  private elapsed = 0;

  constructor(contactShadowTex: THREE.Texture, groundHeightAt: (x: number, z: number) => number) {
    this.root.name = 'npc_population';
    this.sharedAssets = createNpcSharedAssets(contactShadowTex);

    NPC_SPECS.forEach((spec, idx) => {
      const rig = buildNpcRig(this.sharedAssets, spec.palette);
      const [sx, sz] = spec.waypoints[0];
      const sy = Math.max(0, groundHeightAt(sx, sz));
      rig.root.position.set(sx, sy, sz);
      this.root.add(rig.root);

      const nextIdx = spec.waypoints.length > 1 ? 1 : 0;
      const [nx, nz] = spec.waypoints[nextIdx];
      const initYaw = Math.atan2(nx - sx, nz - sz);

      this.npcs.push({
        spec,
        rig,
        x: sx,
        y: sy,
        z: sz,
        yaw: initYaw,
        wpIndex: nextIdx,
        idleTimer: (idx % 3) * 0.9,
        walkPhase: idx * 1.4,
        isTalking: false,
        dialogueIndex: 0,
        visibleActive: true,
        distSq: 0,
      });
    });
  }

  public getActiveDialogue(): ActiveDialogue | null {
    return this.activeDialogue;
  }

  public closeDialogue(): void {
    if (!this.activeDialogue) return;
    const prev = this.npcs.find((n) => n.spec.id === this.activeDialogue!.npcId);
    if (prev) prev.isTalking = false;
    this.activeDialogue = null;
  }

  public getNearbyNpcPrompt(): NearbyNpcPrompt | null {
    if (!this.nearbyNpcId) return null;
    const entry = NPC_DIALOGUES[this.nearbyNpcId];
    if (!entry) return null;
    return {
      id: this.nearbyNpcId,
      name: entry.speaker,
      role: entry.role,
    };
  }

  public getMinimapNpcs(): MinimapNpc[] {
    return this.minimapBuffer;
  }

  /**
   * Triggers or advances a Hindi dialogue conversation with the nearby NPC.
   */
  public triggerTalk(playerX: number, playerZ: number): ActiveDialogue | null {
    const targetId = this.activeDialogue ? this.activeDialogue.npcId : this.nearbyNpcId;
    if (!targetId) return null;

    const npc = this.npcs.find((n) => n.spec.id === targetId);
    const entry = NPC_DIALOGUES[targetId];
    if (!npc || !entry) return null;

    // Face Sheru Bhai during chat
    npc.yaw = Math.atan2(playerX - npc.x, playerZ - npc.z);
    npc.rig.root.rotation.y = npc.yaw;

    if (this.activeDialogue && this.activeDialogue.npcId === targetId) {
      // Advance to next line; close gracefully after last line
      const nextIdx = this.activeDialogue.lineIndex + 1;
      if (nextIdx >= entry.lines.length) {
        this.closeDialogue();
        return null;
      }
      npc.dialogueIndex = nextIdx;
      this.activeDialogue = {
        npcId: targetId,
        speaker: entry.speaker,
        role: entry.role,
        line: entry.lines[nextIdx],
        lineIndex: nextIdx,
        totalLines: entry.lines.length,
      };
    } else {
      if (this.activeDialogue) this.closeDialogue();
      npc.isTalking = true;
      const idx = npc.dialogueIndex % entry.lines.length;
      this.activeDialogue = {
        npcId: targetId,
        speaker: entry.speaker,
        role: entry.role,
        line: entry.lines[idx],
        lineIndex: idx,
        totalLines: entry.lines.length,
      };
    }

    return this.activeDialogue;
  }

  public resolvePlayerCollision(pos: THREE.Vector3, playerRadius: number): boolean {
    let hit = false;
    const minDist = playerRadius + NPC_RADIUS;
    const minDistSq = minDist * minDist;
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (!npc.visibleActive) continue;
      const dx = pos.x - npc.x;
      const dz = pos.z - npc.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDistSq && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const push = minDist - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
        hit = true;
      }
    }
    return hit;
  }

  public reset(groundHeightAt: (x: number, z: number) => number): void {
    this.closeDialogue();
    this.nearbyNpcId = null;
    this.npcs.forEach((npc) => {
      const [sx, sz] = npc.spec.waypoints[0];
      npc.x = sx;
      npc.z = sz;
      npc.y = Math.max(0, groundHeightAt(sx, sz));
      npc.wpIndex = npc.spec.waypoints.length > 1 ? 1 : 0;
      npc.idleTimer = 0.5;
      npc.isTalking = false;
      npc.rig.interactRing.visible = false;
      npc.rig.root.position.set(npc.x, npc.y, npc.z);
    });
  }

  private readonly sortedBuffer: NpcEntity[] = [];

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    isDriving: boolean,
    quality: GraphicsQuality,
    colliders: ColliderBox[],
    groundHeightAt: (x: number, z: number) => number,
  ): void {
    this.elapsed += dt;
    const activeRadiusSq =
      quality === 'low' ? 46 * 46 : quality === 'medium' ? 64 * 64 : 82 * 82;
    const maxVisible = quality === 'low' ? 4 : quality === 'medium' ? 7 : 10;

    // Sort distances in-place using a reused buffer to avoid per-frame GC spikes on Android
    this.sortedBuffer.length = 0;
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      const dx = n.x - playerX;
      const dz = n.z - playerZ;
      n.distSq = dx * dx + dz * dz;
      this.sortedBuffer.push(n);
    }

    this.sortedBuffer.sort((a, b) => a.distSq - b.distSq);
    const sorted = this.sortedBuffer;
    this.minimapBuffer.length = 0;
    let shownCount = 0;
    let closestInteractId: string | null = null;
    let closestInteractDistSq = INTERACT_RANGE * INTERACT_RANGE;

    for (let i = 0; i < sorted.length; i++) {
      const npc = sorted[i];
      const shouldBeActive = npc.distSq <= activeRadiusSq && shownCount < maxVisible;
      npc.visibleActive = shouldBeActive;
      npc.rig.root.visible = shouldBeActive;

      if (!shouldBeActive) {
        npc.rig.interactRing.visible = false;
        continue;
      }

      shownCount++;
      this.minimapBuffer.push({ x: npc.x, z: npc.z });

      if (!isDriving && npc.distSq <= closestInteractDistSq) {
        closestInteractDistSq = npc.distSq;
        closestInteractId = npc.spec.id;
      }

      // Close dialogue automatically if player walks far away or enters a vehicle
      if (this.activeDialogue && this.activeDialogue.npcId === npc.spec.id) {
        if (isDriving || npc.distSq > DIALOGUE_KEEP_RANGE * DIALOGUE_KEEP_RANGE) {
          this.closeDialogue();
        }
      }

      let isMoving = false;
      if (npc.isTalking) {
        // Gently keep facing player while chatting
        const targetYaw = Math.atan2(playerX - npc.x, playerZ - npc.z);
        let diff = targetYaw - npc.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        npc.yaw += diff * Math.min(1, 8 * dt);
      } else if (npc.idleTimer > 0) {
        npc.idleTimer = Math.max(0, npc.idleTimer - dt);
      } else {
        const [tx, tz] = npc.spec.waypoints[npc.wpIndex];
        const dx = tx - npc.x;
        const dz = tz - npc.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.35) {
          npc.wpIndex = (npc.wpIndex + 1) % npc.spec.waypoints.length;
          npc.idleTimer = npc.spec.idleDuration;
        } else {
          // Pause briefly if player stands right in front of walking NPC
          const playerAhead = npc.distSq < 2.2 * 2.2;
          if (!playerAhead) {
            isMoving = true;
            const step = Math.min(dist, npc.spec.speed * dt);
            npc.x += (dx / dist) * step;
            npc.z += (dz / dist) * step;
            const targetYaw = Math.atan2(dx, dz);
            let diff = targetYaw - npc.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            npc.yaw += diff * Math.min(1, 7 * dt);

            // Prevent NPC from ever clipping into solid buildings or props
            this.pushOutOfColliders(npc, colliders);
          }
        }
      }

      // Snap smoothly to ground / sidewalk height
      const targetY = Math.max(0, groundHeightAt(npc.x, npc.z));
      npc.y = THREE.MathUtils.damp(npc.y, targetY, 14, dt);

      // Lightweight procedural walk & idle animations
      if (isMoving) {
        npc.walkPhase += dt * 7.2;
        const swing = Math.sin(npc.walkPhase) * 0.52;
        npc.rig.leftLeg.rotation.x = swing;
        npc.rig.rightLeg.rotation.x = -swing;
        npc.rig.leftArm.rotation.x = -swing * 0.65;
        npc.rig.rightArm.rotation.x = swing * 0.65;
        npc.rig.bodyGroup.position.y = Math.abs(Math.sin(npc.walkPhase * 2)) * 0.045;
      } else {
        const settle = Math.min(1, dt * 10);
        npc.rig.leftLeg.rotation.x *= 1 - settle;
        npc.rig.rightLeg.rotation.x *= 1 - settle;
        npc.rig.leftArm.rotation.x *= 1 - settle;
        npc.rig.rightArm.rotation.x *= 1 - settle;
        const breath = Math.sin(this.elapsed * 2.2 + npc.walkPhase) * 0.015;
        npc.rig.bodyGroup.position.y = breath;
        if (npc.isTalking) {
          npc.rig.rightArm.rotation.x = -0.35 + Math.sin(this.elapsed * 5.0) * 0.14;
        }
      }

      npc.rig.root.position.set(npc.x, npc.y, npc.z);
      npc.rig.root.rotation.y = npc.yaw;
    }

    this.nearbyNpcId = closestInteractId;
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      npc.rig.interactRing.visible =
        npc.visibleActive &&
        !isDriving &&
        (npc.spec.id === closestInteractId || npc.isTalking);
    }
  }

  private pushOutOfColliders(npc: NpcEntity, colliders: ColliderBox[]): void {
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      const cx = THREE.MathUtils.clamp(npc.x, b.minX, b.maxX);
      const cz = THREE.MathUtils.clamp(npc.z, b.minZ, b.maxZ);
      const dx = npc.x - cx;
      const dz = npc.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < NPC_RADIUS * NPC_RADIUS) {
        if (dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          npc.x += (dx / d) * (NPC_RADIUS - d);
          npc.z += (dz / d) * (NPC_RADIUS - d);
        } else {
          npc.x += NPC_RADIUS;
        }
      }
    }
  }

  public dispose(): void {
    this.npcs.forEach((n) => n.rig.dispose());
    this.sharedAssets.dispose();
  }
}
