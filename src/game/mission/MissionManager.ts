import * as THREE from 'three';
import type {
  MissionHudState,
  MissionId,
  MissionListItem,
  MissionMarkerHud,
  MissionPhase,
  MissionRewardSummary,
} from '../types';
import {
  CAR_DRIVING_SPEC,
  CITY_TIME_TRIAL_SPEC,
  CheckpointMission,
  TEN_MINUTE_CHALLENGE_SPEC,
} from './checkpointMission';
import { CityDeliveryMission } from './cityDeliveryMission';
import { CoinCollectionMission } from './coinCollectionMission';
import {
  createBeaconMarker,
  type BeaconHandle,
  type Mission,
  type MissionRuntimeContext,
} from './Mission';
import { PoliceChaseMissionAdapter } from './policeChaseAdapter';
import type { PoliceTextureBundle } from './policeModels';
import { MISSION_UNLOCK_LABELS, ProgressManager } from './ProgressManager';

const COMPLETED_BEACON_HEX = 0x34d399;

export interface MissionPhaseCallbackPayload {
  id: MissionId;
  phase: 'complete' | 'failed';
  reward: MissionRewardSummary | null;
}

/**
 * Central coordinator for all Part 8 missions, 3D start markers, single-active-mission
 * enforcement, localStorage progression, coin rewards, and clean reset/retry lifecycles.
 */
export class MissionManager {
  public readonly root = new THREE.Group();
  public readonly progress = new ProgressManager();

  private readonly missions: Mission[];
  private readonly missionMap = new Map<MissionId, Mission>();
  private readonly policeAdapter: PoliceChaseMissionAdapter;
  private readonly startBeacons = new Map<MissionId, BeaconHandle>();

  private activeMission: Mission | null = null;
  private phase: MissionPhase = 'idle';
  private nearbyMissionId: MissionId | null = null;
  private sessionPickupCoins = 0;
  private lastReward: MissionRewardSummary | null = null;
  private elapsed = 0;

  constructor(textures: THREE.Texture | PoliceTextureBundle) {
    this.root.name = 'mission_manager_root';

    this.policeAdapter = new PoliceChaseMissionAdapter(textures);
    const delivery = new CityDeliveryMission();
    const carDriving = new CheckpointMission(CAR_DRIVING_SPEC);
    const coinHunt = new CoinCollectionMission();
    const timeTrial = new CheckpointMission(CITY_TIME_TRIAL_SPEC);
    const tenMinChallenge = new CheckpointMission(TEN_MINUTE_CHALLENGE_SPEC);

    this.missions = [
      this.policeAdapter,
      delivery,
      carDriving,
      coinHunt,
      timeTrial,
      tenMinChallenge,
    ];

    this.missions.forEach((m) => {
      this.missionMap.set(m.config.id, m);
      this.root.add(m.root);

      // PoliceChaseMission already renders its own Sheru Chowk golden star beacon & waving officer.
      if (m.config.id !== 'police_chase') {
        const beacon = createBeaconMarker(m.config.markerHex, 2.5);
        beacon.group.position.set(m.config.startPos.x, 0, m.config.startPos.z);
        this.root.add(beacon.group);
        this.startBeacons.set(m.config.id, beacon);
      }
    });

    this.syncMarkerVisibility();
  }

  public getPhase(): MissionPhase {
    return this.phase;
  }

  public getActiveMissionId(): MissionId | null {
    return this.activeMission ? this.activeMission.config.id : null;
  }

  public getActiveMissionConfig() {
    return this.activeMission ? this.activeMission.config : null;
  }

  public getMissionConfig(id: MissionId) {
    return this.missionMap.get(id)?.config ?? null;
  }

  public isPoliceChaseActive(): boolean {
    return this.phase === 'active' && this.activeMission?.config.id === 'police_chase';
  }

  public isNearStart(): boolean {
    return this.phase === 'idle' && this.nearbyMissionId !== null;
  }

  public setNightFactor(factor: number): void {
    this.missions.forEach((m) => m.setNightFactor(factor));
  }

  private syncMarkerVisibility(): void {
    const showMarkers = this.phase === 'idle';
    this.missions.forEach((m) => {
      const id = m.config.id;
      const unlocked = this.progress.isUnlocked(id);
      const completed = this.progress.isCompleted(id);

      const beacon = this.startBeacons.get(id);
      if (beacon) {
        beacon.group.visible = showMarkers && unlocked;
        beacon.setColor(completed ? COMPLETED_BEACON_HEX : m.config.markerHex);
      }
    });
  }

  public startNearbyMission(ctx: MissionRuntimeContext): MissionId | null {
    if (this.activeMission || this.phase !== 'idle' || !this.nearbyMissionId) return null;
    return this.startMissionById(this.nearbyMissionId, ctx) ? this.nearbyMissionId : null;
  }

  public startMissionById(id: MissionId, ctx: MissionRuntimeContext): boolean {
    // Strictly prevent multiple missions from running simultaneously
    if (this.activeMission || this.phase === 'active') return false;
    if (!this.progress.isUnlocked(id)) return false;

    const mission = this.missionMap.get(id);
    if (!mission) return false;

    // Ensure every other mission is cleanly reset
    this.missions.forEach((m) => m.reset());

    this.activeMission = mission;
    this.phase = 'active';
    this.nearbyMissionId = null;
    this.sessionPickupCoins = 0;
    this.lastReward = null;
    this.syncMarkerVisibility();
    mission.start(ctx);
    return true;
  }

  public restartActiveMission(ctx: MissionRuntimeContext): MissionId | null {
    const target = this.activeMission;
    if (!target) return null;

    const id = target.config.id;
    this.missions.forEach((m) => m.reset());
    this.activeMission = target;
    this.phase = 'active';
    this.nearbyMissionId = null;
    this.sessionPickupCoins = 0;
    this.lastReward = null;
    this.syncMarkerVisibility();
    target.start(ctx);
    return id;
  }

  public returnToFreeRoam(): void {
    this.missions.forEach((m) => m.reset());
    this.activeMission = null;
    this.phase = 'idle';
    this.nearbyMissionId = null;
    this.sessionPickupCoins = 0;
    this.lastReward = null;
    this.syncMarkerVisibility();
  }

  public resetProgress(): void {
    this.returnToFreeRoam();
    this.progress.resetProgress();
    this.syncMarkerVisibility();
  }

  public update(
    dt: number,
    ctx: MissionRuntimeContext,
    onPhaseChange?: (payload: MissionPhaseCallbackPayload) => void,
  ): void {
    this.elapsed += dt;

    // IDLE: animate unlocked start markers & detect closest marker within trigger radius
    if (!this.activeMission || this.phase === 'idle') {
      this.syncMarkerVisibility();

      // Update idle Sheru Chowk police officer waving & golden star beacon
      this.policeAdapter.inner.update(
        dt,
        ctx.playerX,
        ctx.playerZ,
        ctx.isDriving,
        ctx.colliders,
        ctx.groundHeightAt,
      );

      let closestId: MissionId | null = null;
      let closestDist = Infinity;

      for (let i = 0; i < this.missions.length; i++) {
        const m = this.missions[i];
        const id = m.config.id;
        if (!this.progress.isUnlocked(id)) continue;

        const beacon = this.startBeacons.get(id);
        if (beacon && beacon.group.visible) {
          beacon.update(this.elapsed, dt);
        }

        const dist = Math.hypot(
          ctx.playerX - m.config.startPos.x,
          ctx.playerZ - m.config.startPos.z,
        );
        if (dist <= m.config.startRadius && dist < closestDist) {
          closestDist = dist;
          closestId = id;
        }
      }

      this.nearbyMissionId = closestId;
      return;
    }

    this.nearbyMissionId = null;

    // If mission already ended, keep police lightbars softly flashing on end screen
    if (this.phase === 'complete' || this.phase === 'failed') {
      if (this.activeMission.config.id === 'police_chase') {
        this.policeAdapter.inner.update(
          dt,
          ctx.playerX,
          ctx.playerZ,
          ctx.isDriving,
          ctx.colliders,
          ctx.groundHeightAt,
        );
      }
      return;
    }

    // Wrap coin pickup callback to track per-mission bonus coins and immediately persist wallet
    const wrappedCtx: MissionRuntimeContext = {
      ...ctx,
      onCoinPickup: (bonus) => {
        this.sessionPickupCoins += bonus;
        this.progress.addCoins(bonus);
        ctx.onCoinPickup?.(bonus);
      },
    };

    const result = this.activeMission.update(dt, wrappedCtx);
    if (result?.phaseChangedTo === 'complete') {
      this.phase = 'complete';
      const missionId = this.activeMission.config.id;
      const outcome = this.progress.recordMissionComplete(
        missionId,
        this.activeMission.config.rewardCoins,
      );
      const nextCfg = outcome.unlockedNextId
        ? this.missionMap.get(outcome.unlockedNextId)?.config
        : null;
      this.lastReward = {
        awardedCoins: outcome.awardedCoins,
        pickupCoins: this.sessionPickupCoins,
        isFirstClear: outcome.isFirstClear,
        unlockedNextTitle: nextCfg ? nextCfg.title : null,
      };
      onPhaseChange?.({
        id: missionId,
        phase: 'complete',
        reward: this.lastReward,
      });
    } else if (result?.phaseChangedTo === 'failed') {
      this.phase = 'failed';
      this.lastReward = null;
      onPhaseChange?.({
        id: this.activeMission.config.id,
        phase: 'failed',
        reward: null,
      });
    }
  }

  public getHudState(): MissionHudState {
    const minimapMarkers: MissionMarkerHud[] = [];
    const missionList: MissionListItem[] = [];
    let nearbyMission: MissionMarkerHud | null = null;
    let completedCount = 0;

    this.missions.forEach((m) => {
      const status = this.progress.getStatus(m.config.id);
      if (status === 'completed') completedCount += 1;

      const marker: MissionMarkerHud = {
        id: m.config.id,
        order: m.config.order,
        shortCode: m.config.shortCode,
        title: m.config.title,
        x: m.config.startPos.x,
        z: m.config.startPos.z,
        color: status === 'completed' ? '#34d399' : m.config.markerColor,
        status,
        rewardCoins: m.config.rewardCoins,
      };

      if (status !== 'locked') {
        minimapMarkers.push(marker);
      }

      missionList.push({
        id: m.config.id,
        order: m.config.order,
        shortCode: m.config.shortCode,
        title: m.config.title,
        subtitle: m.config.subtitle,
        description: m.config.description,
        status,
        rewardCoins: m.config.rewardCoins,
        unlockRequirement: MISSION_UNLOCK_LABELS[m.config.id],
        markerColor: m.config.markerColor,
        vehicleRecommended: m.config.vehicleRecommended,
      });
    });

    if (this.phase === 'idle' && this.nearbyMissionId) {
      nearbyMission = minimapMarkers.find((mm) => mm.id === this.nearbyMissionId) ?? null;
    }

    const active = this.activeMission;
    if (active) {
      const info = active.getHudInfo();
      const policeUnits =
        active.config.id === 'police_chase' ? this.policeAdapter.inner.getHudState().minimapUnits : [];
      return {
        phase: this.phase,
        activeId: active.config.id,
        title: active.config.title,
        objective: info.objective,
        progressLabel: info.progressLabel,
        progressCurrent: info.progressCurrent,
        progressTotal: info.progressTotal,
        timeRemaining: info.timeRemaining,
        duration: info.duration,
        caughtRatio: info.caughtRatio,
        nearStart: false,
        nearbyMission: null,
        startPos: active.config.startPos,
        eventBanner: info.eventBanner,
        policeCount: info.policeCount,
        minimapUnits: policeUnits,
        minimapMarkers,
        minimapTargets: active.getMinimapTargets(),
        coins: this.progress.getCoins(),
        completedCount,
        totalCount: this.missions.length,
        missionList,
        lastReward: this.lastReward,
      };
    }

    const first = this.missions[0];
    return {
      phase: 'idle',
      activeId: null,
      title: nearbyMission ? nearbyMission.title : first.config.title,
      objective: nearbyMission
        ? `Tap Start Mission to begin ${nearbyMission.title}`
        : 'Follow colored markers on the minimap to start missions',
      progressLabel: `${completedCount}/${this.missions.length} Done`,
      progressCurrent: completedCount,
      progressTotal: this.missions.length,
      timeRemaining: 0,
      duration: 0,
      caughtRatio: 0,
      nearStart: nearbyMission !== null,
      nearbyMission,
      startPos: nearbyMission ? { x: nearbyMission.x, z: nearbyMission.z } : first.config.startPos,
      eventBanner: null,
      policeCount: 0,
      minimapUnits: [],
      minimapMarkers,
      minimapTargets: [],
      coins: this.progress.getCoins(),
      completedCount,
      totalCount: this.missions.length,
      missionList,
      lastReward: null,
    };
  }

  public dispose(): void {
    this.missions.forEach((m) => m.dispose());
    this.startBeacons.forEach((b) => b.dispose());
  }
}
