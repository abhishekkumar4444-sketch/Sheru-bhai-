import * as THREE from 'three';
import type { GraphicsQuality, MinimapCoin } from '../types';
import { ROAM_COIN_SPAWNS } from './catalog';

const ROAM_COINS_STORAGE_KEY = 'sheru_bhai_roam_coins_v1';

interface CoinEntry {
  id: string;
  x: number;
  z: number;
  value: number;
  mesh: THREE.Mesh;
  collected: boolean;
  phase: number;
}

/**
 * Lightweight spinning gold coin collectibles placed around Sheru Chowk & city landmarks.
 * Uses a single shared geometry & material plus distance culling for smooth Android FPS.
 */
export class CoinCollectibleManager {
  public readonly root = new THREE.Group();
  private readonly entries: CoinEntry[] = [];
  private readonly coinGeo: THREE.CylinderGeometry;
  private readonly coinMat: THREE.MeshStandardMaterial;
  private readonly groundHeightAt: (x: number, z: number) => number;
  private elapsed = 0;

  constructor(groundHeightAt: (x: number, z: number) => number) {
    this.root.name = 'roam_coins_root';
    this.groundHeightAt = groundHeightAt;

    this.coinGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.14, 12);
    this.coinGeo.rotateZ(Math.PI / 2);

    this.coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.42,
      roughness: 0.22,
      metalness: 0.88,
    });

    const collectedSet = this.loadCollectedSet();

    ROAM_COIN_SPAWNS.forEach((spawn, idx) => {
      const mesh = new THREE.Mesh(this.coinGeo, this.coinMat);
      const baseY = Math.max(0, groundHeightAt(spawn.x, spawn.z)) + 1.05;
      mesh.position.set(spawn.x, baseY, spawn.z);
      const collected = collectedSet.has(spawn.id);
      mesh.visible = !collected;
      this.root.add(mesh);

      this.entries.push({
        id: spawn.id,
        x: spawn.x,
        z: spawn.z,
        value: spawn.value,
        mesh,
        collected,
        phase: idx * 0.55,
      });
    });
  }

  private loadCollectedSet(): Set<string> {
    const out = new Set<string>();
    try {
      const raw = window.localStorage.getItem(ROAM_COINS_STORAGE_KEY);
      if (!raw) return out;
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        parsed.forEach((id) => {
          if (typeof id === 'string') out.add(id);
        });
      }
    } catch {
      // Ignore restricted WebView storage errors
    }
    return out;
  }

  private saveCollected(): void {
    try {
      const ids = this.entries.filter((e) => e.collected).map((e) => e.id);
      window.localStorage.setItem(ROAM_COINS_STORAGE_KEY, JSON.stringify(ids));
    } catch {
      // Ignore restricted WebView storage errors
    }
  }

  public getCollectedCount(): number {
    let n = 0;
    for (let i = 0; i < this.entries.length; i++) {
      if (this.entries[i].collected) n += 1;
    }
    return n;
  }

  public getTotalCount(): number {
    return this.entries.length;
  }

  public getMinimapCoins(): MinimapCoin[] {
    const out: MinimapCoin[] = [];
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      if (!e.collected) {
        out.push({ x: e.x, z: e.z });
      }
    }
    return out;
  }

  public setNightFactor(factor: number): void {
    this.coinMat.emissiveIntensity = 0.42 + factor * 0.55;
  }

  /**
   * Animates nearby coins and awards coins when Sheru Bhai (on foot or driving) collects them.
   */
  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    isDriving: boolean,
    quality: GraphicsQuality,
    hideDuringMission: boolean,
    onCollect: (value: number, remaining: number) => void,
  ): void {
    this.elapsed += dt;
    const cullDistSq = quality === 'low' ? 68 * 68 : quality === 'medium' ? 92 * 92 : 125 * 125;
    const pickupRadius = isDriving ? 2.8 : 1.9;
    const pickupDistSq = pickupRadius * pickupRadius;

    let collectedAny = false;

    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      if (e.collected || hideDuringMission) {
        e.mesh.visible = false;
        continue;
      }

      const dx = playerX - e.x;
      const dz = playerZ - e.z;
      const distSq = dx * dx + dz * dz;

      if (distSq <= pickupDistSq) {
        e.collected = true;
        e.mesh.visible = false;
        collectedAny = true;
        const remaining = this.entries.length - this.getCollectedCount();
        onCollect(e.value, remaining);
        continue;
      }

      if (distSq > cullDistSq) {
        e.mesh.visible = false;
        continue;
      }

      e.mesh.visible = true;
      e.mesh.rotation.y = this.elapsed * 2.6 + e.phase;
      const baseY = Math.max(0, this.groundHeightAt(e.x, e.z)) + 1.05;
      e.mesh.position.y = baseY + Math.sin(this.elapsed * 3.1 + e.phase) * 0.16;
    }

    if (collectedAny) {
      this.saveCollected();
    }
  }

  public resetAll(): void {
    for (let i = 0; i < this.entries.length; i++) {
      this.entries[i].collected = false;
      this.entries[i].mesh.visible = true;
    }
    this.saveCollected();
  }

  public dispose(): void {
    this.coinGeo.dispose();
    this.coinMat.dispose();
  }
}
