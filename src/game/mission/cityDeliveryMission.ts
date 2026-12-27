import * as THREE from 'three';
import type { MissionEventBanner, MissionMinimapPoint, MissionPhase } from '../types';
import {
  createBeaconMarker,
  createDeliveryParcelMesh,
  type Mission,
  type MissionConfig,
  type MissionHudInfo,
  type MissionRuntimeContext,
  type MissionUpdateResult,
} from './Mission';

const PICKUP_POS = { x: -34, z: 0 };
const DROPOFF_POS = { x: 56, z: -72 };
const ZONE_RADIUS = 5.4;

export const CITY_DELIVERY_CONFIG: MissionConfig = {
  id: 'city_delivery',
  order: 2,
  shortCode: '2',
  title: 'City Delivery',
  subtitle: 'गरम समोसा बॉक्स · Fictional Delivery',
  description: 'Market road से fictional पार्सल उठाएँ और City Park गेट तक समय से पहुँचाएँ।',
  startPos: { x: -20, z: 0 },
  startRadius: 5.8,
  markerColor: '#10b981',
  markerHex: 0x10b981,
  rewardCoins: 200,
  durationSeconds: 70,
  retrySpawn: { x: -20, z: 0, yaw: -Math.PI / 2 },
};

/**
 * Fictional 2-step delivery mission: Pick up snack parcel -> Deliver to City Park gate.
 * Playable on foot OR while driving.
 */
export class CityDeliveryMission implements Mission {
  public readonly config = CITY_DELIVERY_CONFIG;
  public readonly root = new THREE.Group();

  private readonly pickupBeacon = createBeaconMarker(0xf59e0b, 2.8);
  private readonly parcelMesh = createDeliveryParcelMesh();
  private readonly dropoffBeacon = createBeaconMarker(0x10b981, 3.2);
  private readonly minimapTargets: MissionMinimapPoint[] = [];

  private phase: MissionPhase = 'idle';
  private hasParcel = false;
  private timeRemaining = CITY_DELIVERY_CONFIG.durationSeconds;
  private elapsed = 0;
  private eventBanner: MissionEventBanner | null = null;
  private eventTimer = 0;

  constructor() {
    this.root.name = 'mission_city_delivery';

    this.pickupBeacon.group.position.set(PICKUP_POS.x, 0, PICKUP_POS.z);
    this.pickupBeacon.diamond.visible = false;
    this.parcelMesh.group.position.set(PICKUP_POS.x, 0.1, PICKUP_POS.z);

    this.dropoffBeacon.group.position.set(DROPOFF_POS.x, 0, DROPOFF_POS.z);

    this.root.add(this.pickupBeacon.group, this.parcelMesh.group, this.dropoffBeacon.group);
    this.root.visible = false;
  }

  public start(_ctx: MissionRuntimeContext): void {
    this.phase = 'active';
    this.hasParcel = false;
    this.timeRemaining = this.config.durationSeconds;
    this.root.visible = true;
    this.pickupBeacon.group.visible = true;
    this.parcelMesh.group.visible = true;
    this.dropoffBeacon.group.visible = false;
    this.showBanner('हलवाई काका', 'जल्दी! Market रोड से पार्सल उठाओ और City Park गेट पर पहुँचा दो!', 4.6);
  }

  public reset(): void {
    this.phase = 'idle';
    this.hasParcel = false;
    this.timeRemaining = this.config.durationSeconds;
    this.eventBanner = null;
    this.eventTimer = 0;
    this.root.visible = false;
  }

  public setNightFactor(_factor: number): void {
    // Emissive beacons remain bright across day, sunset, and night
  }

  private showBanner(speaker: string, line: string, duration = 4.0): void {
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
      this.showBanner('हलवाई काका', 'अरे रे! समय खत्म हो गया — समोसे ठंडे हो गए! फिर कोशिश करो!', 5.0);
      return { phaseChangedTo: 'failed' };
    }

    if (!this.hasParcel) {
      this.pickupBeacon.update(this.elapsed, dt);
      this.parcelMesh.group.rotation.y += dt * 1.9;
      this.parcelMesh.group.position.y = 0.2 + Math.sin(this.elapsed * 3.0) * 0.22;
      this.minimapTargets.push({
        x: PICKUP_POS.x,
        z: PICKUP_POS.z,
        kind: 'pickup',
        color: '#f59e0b',
      });

      const dist = Math.hypot(ctx.playerX - PICKUP_POS.x, ctx.playerZ - PICKUP_POS.z);
      if (dist <= ZONE_RADIUS) {
        this.hasParcel = true;
        this.pickupBeacon.group.visible = false;
        this.parcelMesh.group.visible = false;
        this.dropoffBeacon.group.visible = true;
        ctx.onCheckpoint?.();
        this.showBanner('शेरू भाई', 'पार्सल मिल गया! अब सीधे City Park के हरे बीकन की तरफ चलो!', 4.4);
      }
    } else {
      this.dropoffBeacon.update(this.elapsed, dt);
      this.minimapTargets.push({
        x: DROPOFF_POS.x,
        z: DROPOFF_POS.z,
        kind: 'dropoff',
        color: '#10b981',
      });

      const dist = Math.hypot(ctx.playerX - DROPOFF_POS.x, ctx.playerZ - DROPOFF_POS.z);
      if (dist <= ZONE_RADIUS + 0.8) {
        this.phase = 'complete';
        this.dropoffBeacon.group.visible = false;
        this.showBanner('चिंटू (ग्राहक)', 'वाह शेरू भाई! एकदम गरम डिलीवरी — ये लो आपका इनाम!', 5.0);
        return { phaseChangedTo: 'complete' };
      }
    }

    return null;
  }

  public getHudInfo(): MissionHudInfo {
    const step = this.hasParcel ? 1 : 0;
    return {
      phase: this.phase,
      objective:
        this.phase === 'active'
          ? this.hasParcel
            ? 'पार्सल को City Park गेट (हरा बीकन) तक पहुँचाएँ'
            : 'Market रोड पर पीले बीकन से पार्सल उठाएँ'
          : this.phase === 'complete'
            ? 'डिलीवरी पूरी हुई!'
            : this.phase === 'failed'
              ? 'समय खत्म — दोबारा कोशिश करें!'
              : this.config.description,
      progressLabel: this.hasParcel ? 'Deliver 1/2' : 'Pickup 0/2',
      progressCurrent: this.phase === 'complete' ? 2 : step,
      progressTotal: 2,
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
    this.pickupBeacon.dispose();
    this.parcelMesh.dispose();
    this.dropoffBeacon.dispose();
  }
}
