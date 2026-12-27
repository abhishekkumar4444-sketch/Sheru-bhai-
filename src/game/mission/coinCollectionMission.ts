import * as THREE from 'three';
import type { MissionEventBanner, MissionMinimapPoint, MissionPhase } from '../types';
import {
  createCoinMesh,
  type Mission,
  type MissionConfig,
  type MissionHudInfo,
  type MissionRuntimeContext,
  type MissionUpdateResult,
} from './Mission';

const COIN_PICKUP_BONUS = 10;
const COIN_COLLECT_RADIUS = 2.9;

const COIN_SPOTS: Array<{ x: number; z: number }> = [
  { x: -16, z: 0 },
  { x: 0, z: -24 },
  { x: 16, z: 0 },
  { x: 0, z: 38 },
  { x: 32, z: 0 },
  { x: -32, z: 0 },
  { x: 0, z: -42 },
  { x: 0, z: 50 },
  { x: 18, z: 56 },
  { x: -18, z: 56 },
];

export const COIN_COLLECTION_CONFIG: MissionConfig = {
  id: 'coin_collection',
  order: 4,
  shortCode: '4',
  title: 'Coin Collection',
  subtitle: 'गोल्डन कॉइन हंट',
  description: 'शहर की सड़कों से 10 चमकते गोल्डन कॉइन्स समय से पहले इकट्ठा करें।',
  startPos: { x: 0, z: 26 },
  startRadius: 5.8,
  markerColor: '#eab308',
  markerHex: 0xeab308,
  rewardCoins: 300,
  durationSeconds: 65,
  retrySpawn: { x: 0, z: 26, yaw: Math.PI },
};

interface CoinNode {
  x: number;
  z: number;
  collected: boolean;
  mesh: { group: THREE.Group; dispose: () => void };
}

/**
 * Coin Collection challenge: pick up 10 spinning gold coins across open boulevards.
 * Each coin adds +10 bonus coins immediately to the player's wallet.
 */
export class CoinCollectionMission implements Mission {
  public readonly config = COIN_COLLECTION_CONFIG;
  public readonly root = new THREE.Group();

  private readonly coins: CoinNode[] = [];
  private readonly minimapTargets: MissionMinimapPoint[] = [];

  private phase: MissionPhase = 'idle';
  private collectedCount = 0;
  private timeRemaining = COIN_COLLECTION_CONFIG.durationSeconds;
  private elapsed = 0;
  private eventBanner: MissionEventBanner | null = null;
  private eventTimer = 0;

  constructor() {
    this.root.name = 'mission_coin_collection';
    COIN_SPOTS.forEach((spot) => {
      const mesh = createCoinMesh();
      mesh.group.position.set(spot.x, 0.1, spot.z);
      this.root.add(mesh.group);
      this.coins.push({ x: spot.x, z: spot.z, collected: false, mesh });
    });
    this.root.visible = false;
  }

  public start(_ctx: MissionRuntimeContext): void {
    this.phase = 'active';
    this.collectedCount = 0;
    this.timeRemaining = this.config.durationSeconds;
    this.coins.forEach((c) => {
      c.collected = false;
      c.mesh.group.visible = true;
    });
    this.root.visible = true;
    this.showBanner('शेरू भाई', 'बढ़िया! चलो सड़कों से सारे 10 गोल्डन कॉइन्स समेटते हैं!', 4.2);
  }

  public reset(): void {
    this.phase = 'idle';
    this.collectedCount = 0;
    this.timeRemaining = this.config.durationSeconds;
    this.eventBanner = null;
    this.eventTimer = 0;
    this.coins.forEach((c) => {
      c.collected = false;
      c.mesh.group.visible = true;
    });
    this.root.visible = false;
  }

  public setNightFactor(_factor: number): void {
    // Emissive gold coins stay clearly visible at night
  }

  private showBanner(speaker: string, line: string, duration = 3.2): void {
    this.eventBanner = { speaker, line };
    this.eventTimer = duration;
  }

  public update(dt: number, ctx: MissionRuntimeContext): MissionUpdateResult | null {
    this.elapsed += dt;
    this.minimapTargets.length = 0;

    if (this.eventTimer > 0) {
      this.eventTimer -= dt;
      if (this.eventTimer <= 0) this.eventBanner = null;
    }

    if (this.phase !== 'active') return null;

    this.timeRemaining -= dt;
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.phase = 'failed';
      this.showBanner('खज़ांची जी', 'समय खत्म हो गया! अगली बार तेज़ रफ़्तार से कॉइन उठाना।', 4.8);
      return { phaseChangedTo: 'failed' };
    }

    const pickupRadius = ctx.isDriving ? COIN_COLLECT_RADIUS + 1.0 : COIN_COLLECT_RADIUS;

    for (let i = 0; i < this.coins.length; i++) {
      const c = this.coins[i];
      if (c.collected) continue;

      c.mesh.group.rotation.y += dt * 2.8;
      c.mesh.group.position.y = 0.1 + Math.sin(this.elapsed * 3.4 + i) * 0.18;

      const dist = Math.hypot(ctx.playerX - c.x, ctx.playerZ - c.z);
      if (dist <= pickupRadius) {
        c.collected = true;
        c.mesh.group.visible = false;
        this.collectedCount += 1;
        ctx.onCoinPickup?.(COIN_PICKUP_BONUS);

        if (this.collectedCount >= this.coins.length) {
          this.phase = 'complete';
          this.showBanner('खज़ांची जी', 'शाबाश! सभी 10 गोल्डन कॉइन इकट्ठा हो गए!', 5.0);
          return { phaseChangedTo: 'complete' };
        }
        continue;
      }

      this.minimapTargets.push({
        x: c.x,
        z: c.z,
        kind: 'coin',
        color: '#facc15',
      });
    }

    return null;
  }

  public getHudInfo(): MissionHudInfo {
    const total = this.coins.length;
    return {
      phase: this.phase,
      objective:
        this.phase === 'active'
          ? `पैदल या गाड़ी से गोल्डन कॉइन्स इकट्ठा करें (${total - this.collectedCount} बाकी)`
          : this.phase === 'complete'
            ? 'सभी कॉइन्स मिल गए!'
            : this.phase === 'failed'
              ? 'समय खत्म — दोबारा कोशिश करें!'
              : this.config.description,
      progressLabel: `Coins ${this.collectedCount}/${total}`,
      progressCurrent: this.collectedCount,
      progressTotal: total,
      timeRemaining: Math.max(0, Math.ceil(this.timeRemaining)),
      duration: this.config.durationSeconds,
      caughtRatio: 0,
      eventBanner: this.eventBanner,
      policeCount: 0,
    };
  }

  public getMinimapTargets(): MissionMinimapPoint[] {
    return this.minimapTargets;
  }

  public dispose(): void {
    this.coins.forEach((c) => c.mesh.dispose());
  }
}
