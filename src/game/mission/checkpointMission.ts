import * as THREE from 'three';
import type { MissionEventBanner, MissionMinimapPoint, MissionPhase } from '../types';
import {
  createCheckpointGate,
  type CheckpointGateHandle,
  type Mission,
  type MissionConfig,
  type MissionHudInfo,
  type MissionRuntimeContext,
  type MissionUpdateResult,
} from './Mission';

export interface CheckpointDef {
  x: number;
  z: number;
  yaw: number;
  label: string;
}

export interface CheckpointMissionSpec {
  config: MissionConfig;
  checkpoints: CheckpointDef[];
  radius: number;
  requireVehicle: boolean;
  startLine: { speaker: string; line: string };
  completeLine: { speaker: string; line: string };
  failLine: { speaker: string; line: string };
}

/**
 * Reusable checkpoint-race mission used by both Car Driving Challenge and City Time Trial.
 */
export class CheckpointMission implements Mission {
  public readonly config: MissionConfig;
  public readonly root = new THREE.Group();

  private readonly spec: CheckpointMissionSpec;
  private readonly gates: CheckpointGateHandle[] = [];
  private readonly minimapTargets: MissionMinimapPoint[] = [];

  private phase: MissionPhase = 'idle';
  private nextIndex = 0;
  private timeRemaining = 0;
  private elapsed = 0;
  private vehicleHintCooldown = 0;
  private eventBanner: MissionEventBanner | null = null;
  private eventTimer = 0;

  constructor(spec: CheckpointMissionSpec) {
    this.spec = spec;
    this.config = spec.config;
    this.timeRemaining = spec.config.durationSeconds;
    this.root.name = `mission_${spec.config.id}`;

    spec.checkpoints.forEach((cp) => {
      const gate = createCheckpointGate(spec.radius, spec.config.markerHex);
      gate.group.position.set(cp.x, 0, cp.z);
      gate.group.rotation.y = cp.yaw;
      gate.setActive(false);
      this.gates.push(gate);
      this.root.add(gate.group);
    });

    this.root.visible = false;
  }

  public start(_ctx: MissionRuntimeContext): void {
    this.phase = 'active';
    this.nextIndex = 0;
    this.timeRemaining = this.config.durationSeconds;
    this.vehicleHintCooldown = 0;
    this.root.visible = true;
    this.gates.forEach((g, i) => g.setActive(i === 0));
    this.showBanner(this.spec.startLine.speaker, this.spec.startLine.line, 4.6);
  }

  public reset(): void {
    this.phase = 'idle';
    this.nextIndex = 0;
    this.timeRemaining = this.config.durationSeconds;
    this.vehicleHintCooldown = 0;
    this.eventBanner = null;
    this.eventTimer = 0;
    this.gates.forEach((g) => g.setActive(false));
    this.root.visible = false;
  }

  public setNightFactor(_factor: number): void {
    // Glowing checkpoint gates remain high-visibility day and night
  }

  private showBanner(speaker: string, line: string, duration = 3.8): void {
    this.eventBanner = { speaker, line };
    this.eventTimer = duration;
  }

  public update(dt: number, ctx: MissionRuntimeContext): MissionUpdateResult | null {
    this.elapsed += dt;
    this.minimapTargets.length = 0;

    if (this.vehicleHintCooldown > 0) this.vehicleHintCooldown -= dt;
    if (this.eventTimer > 0) {
      this.eventTimer -= dt;
      if (this.eventTimer <= 0) this.eventBanner = null;
    }

    if (this.phase !== 'active') return null;

    this.timeRemaining -= dt;
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.phase = 'failed';
      this.gates.forEach((g) => g.setActive(false));
      this.showBanner(this.spec.failLine.speaker, this.spec.failLine.line, 5.2);
      return { phaseChangedTo: 'failed' };
    }

    const activeGate = this.gates[this.nextIndex];
    const cp = this.spec.checkpoints[this.nextIndex];
    if (!activeGate || !cp) return null;

    activeGate.update(this.elapsed);
    this.minimapTargets.push({
      x: cp.x,
      z: cp.z,
      kind: 'checkpoint',
      color: this.config.markerColor,
    });

    const dist = Math.hypot(ctx.playerX - cp.x, ctx.playerZ - cp.z);
    if (dist <= this.spec.radius + 0.9) {
      if (this.spec.requireVehicle && !ctx.isDriving) {
        if (this.vehicleHintCooldown <= 0) {
          this.vehicleHintCooldown = 3.0;
          this.showBanner('ड्राइविंग कोच', 'गाड़ी या बाइक में बैठकर इस चेकपॉइंट से गुज़रें!', 3.0);
        }
        return null;
      }

      activeGate.setActive(false);
      this.nextIndex += 1;
      ctx.onCheckpoint?.();

      if (this.nextIndex >= this.spec.checkpoints.length) {
        this.phase = 'complete';
        this.showBanner(this.spec.completeLine.speaker, this.spec.completeLine.line, 5.2);
        return { phaseChangedTo: 'complete' };
      }

      this.gates[this.nextIndex].setActive(true);
      const remaining = this.spec.checkpoints.length - this.nextIndex;
      const isTenMin = this.config.id === 'ten_minute_challenge';
      this.showBanner(
        this.config.title,
        isTenMin
          ? `${cp.label} cleared! ${remaining} checkpoint${remaining === 1 ? '' : 's'} left.`
          : `${cp.label} क्लियर! अब ${remaining} चेकपॉइंट बाकी!`,
        2.5,
      );
    }

    return null;
  }

  public getHudInfo(): MissionHudInfo {
    const total = this.spec.checkpoints.length;
    const current = Math.min(this.nextIndex, total);
    const nextCp = this.spec.checkpoints[this.nextIndex];
    const isTenMin = this.config.id === 'ten_minute_challenge';
    return {
      phase: this.phase,
      objective:
        this.phase === 'active'
          ? isTenMin
            ? `Next checkpoint: ${nextCp?.label ?? ''}`
            : this.spec.requireVehicle
              ? `गाड़ी/बाइक से अगला चेकपॉइंट: ${nextCp?.label ?? ''}`
              : `तेज़ी से पहुँचें: ${nextCp?.label ?? ''}`
          : this.phase === 'complete'
            ? isTenMin
              ? 'All 10 checkpoints cleared!'
              : 'सभी चेकपॉइंट क्लियर!'
            : this.phase === 'failed'
              ? isTenMin
                ? 'Time expired — try again!'
                : 'समय समाप्त — फिर से कोशिश करें!'
              : this.config.description,
      progressLabel: `Checkpoints ${current}/${total}`,
      progressCurrent: current,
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
    this.gates.forEach((g) => g.dispose());
  }
}

export const CAR_DRIVING_SPEC: CheckpointMissionSpec = {
  config: {
    id: 'car_driving',
    order: 3,
    shortCode: '3',
    title: 'Car Driving Challenge',
    subtitle: 'इन्नर रिंग रोड चेकपॉइंट्स',
    description: 'कार या बाइक लेकर शहर के 6 चमकते चेकपॉइंट्स से गुज़रें।',
    startPos: { x: 22, z: 0 },
    startRadius: 6.0,
    markerColor: '#38bdf8',
    markerHex: 0x38bdf8,
    rewardCoins: 250,
    durationSeconds: 75,
    vehicleRecommended: true,
    retrySpawn: { x: 18, z: 0, yaw: Math.PI / 2 },
    relocateCarOnRetry: { x: 18, z: 4.5, yaw: Math.PI / 2 },
  },
  radius: 5.8,
  requireVehicle: true,
  checkpoints: [
    { x: 44, z: 0, yaw: Math.PI / 2, label: 'East Boulevard' },
    { x: 56, z: -28, yaw: 0, label: 'East Inner Ring' },
    { x: 28, z: -56, yaw: Math.PI / 2, label: 'North Inner Ring' },
    { x: -28, z: -56, yaw: Math.PI / 2, label: 'Market North' },
    { x: -56, z: 0, yaw: 0, label: 'West Inner Ring' },
    { x: -28, z: 56, yaw: Math.PI / 2, label: 'South Inner Ring' },
  ],
  startLine: {
    speaker: 'उस्ताद जी',
    line: 'कार या बाइक पकड़ो और सभी 6 नीले चेकपॉइंट गेट पार करके दिखाओ!',
  },
  completeLine: {
    speaker: 'उस्ताद जी',
    line: 'क्या शानदार ड्राइविंग है शेरू भाई! सभी चेकपॉइंट क्लियर!',
  },
  failLine: {
    speaker: 'उस्ताद जी',
    line: 'समय निकल गया भाई! अगली बार थोड़ा स्मूथ मोड़ लेना।',
  },
};

export const CITY_TIME_TRIAL_SPEC: CheckpointMissionSpec = {
  config: {
    id: 'city_time_trial',
    order: 5,
    shortCode: '5',
    title: 'City Time Trial',
    subtitle: 'हाई-स्पीड सिटी रेस',
    description: 'टाइमर खत्म होने से पहले 5 सिटी चेकपॉइंट्स तक तेज़ी से पहुँचें।',
    startPos: { x: 0, z: -34 },
    startRadius: 6.0,
    markerColor: '#f97316',
    markerHex: 0xf97316,
    rewardCoins: 400,
    durationSeconds: 45,
    vehicleRecommended: true,
    retrySpawn: { x: 0, z: -34, yaw: Math.PI },
    relocateCarOnRetry: { x: 4.5, z: -30, yaw: Math.PI },
  },
  radius: 6.4,
  requireVehicle: false,
  checkpoints: [
    { x: 0, z: -56, yaw: 0, label: 'North Junction' },
    { x: 56, z: -56, yaw: Math.PI / 2, label: 'City Park Corner' },
    { x: 56, z: 56, yaw: 0, label: 'Garage Corner' },
    { x: 0, z: 56, yaw: Math.PI / 2, label: 'South Junction' },
    { x: -56, z: 56, yaw: Math.PI / 2, label: 'Colony Finish' },
  ],
  startLine: {
    speaker: 'रेस अनाउंसर',
    line: 'शेरू भाई! टाइमर शुरू — सिर्फ 45 सेकंड में सभी 5 नारंगी गेट पार करो!',
  },
  completeLine: {
    speaker: 'रेस अनाउंसर',
    line: 'धमाकेदार टाइम ट्रायल! शेरू भाई ने शहर का रिकॉर्ड तोड़ दिया!',
  },
  failLine: {
    speaker: 'रेस अनाउंसर',
    line: 'टाइम अप! कार या बाइक लेकर फिर से दौड़ लगाओ!',
  },
};

export const TEN_MINUTE_CHALLENGE_SPEC: CheckpointMissionSpec = {
  config: {
    id: 'ten_minute_challenge',
    order: 6,
    shortCode: '10M',
    title: '10-Minute Arcade Challenge',
    subtitle: 'Full City Checkpoint Run',
    description: 'Reach all 10 glowing checkpoints across Nagar City before the 10:00 timer hits zero.',
    startPos: { x: 10.5, z: -15.5 },
    startRadius: 6.2,
    markerColor: '#a855f7',
    markerHex: 0xa855f7,
    rewardCoins: 600,
    durationSeconds: 600,
    vehicleRecommended: true,
    retrySpawn: { x: 10.5, z: -15.5, yaw: Math.PI / 2 },
    relocateCarOnRetry: { x: 14.5, z: -11.5, yaw: Math.PI / 2 },
  },
  radius: 6.8,
  requireVehicle: false,
  checkpoints: [
    { x: 26, z: 0, yaw: Math.PI / 2, label: 'Sheru Chowk East' },
    { x: 56, z: -28, yaw: 0, label: 'East Inner Ring' },
    { x: 74, z: -64, yaw: Math.PI / 2, label: 'City Park Gate' },
    { x: 74, z: 24, yaw: 0, label: 'Petrol Station Avenue' },
    { x: 74, z: 62, yaw: 0, label: 'Bhai Garage Corner' },
    { x: 0, z: 56, yaw: Math.PI / 2, label: 'South Boulevard' },
    { x: -56, z: 56, yaw: Math.PI / 2, label: 'Residential Colony' },
    { x: -56, z: 0, yaw: 0, label: 'West Avenue' },
    { x: -72, z: -66, yaw: Math.PI / 2, label: 'Safe House Gate' },
    { x: 0, z: -28, yaw: 0, label: 'Sheru Chowk Finish' },
  ],
  startLine: {
    speaker: 'Arcade Challenge',
    line: '10:00 countdown started! Clear all 10 checkpoints across the city on foot or in a vehicle!',
  },
  completeLine: {
    speaker: 'Arcade Challenge',
    line: 'Champion! Sheru Bhai cleared all 10 checkpoints before the timer ran out!',
  },
  failLine: {
    speaker: 'Arcade Challenge',
    line: 'Time expired! Tap Restart Mission to run the 10-minute challenge again.',
  },
};
