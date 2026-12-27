import type { MissionMinimapPoint, MissionPhase } from '../types';
import type {
  Mission,
  MissionConfig,
  MissionHudInfo,
  MissionRuntimeContext,
  MissionUpdateResult,
} from './Mission';
import {
  MISSION_DURATION_SECONDS,
  MISSION_START_POS,
  MISSION_START_RADIUS,
  PoliceChaseMission,
} from './policeChaseMission';

export const POLICE_CHASE_CONFIG: MissionConfig = {
  id: 'police_chase',
  order: 1,
  shortCode: '1',
  title: 'Police Chase Challenge',
  subtitle: 'मिठाई मिक्स-अप · Fictional Chase',
  description: 'फिक्शनल कॉमिक पुलिस चेज़ में 45 सेकंड तक घूमकर गलतफहमी दूर करें।',
  startPos: MISSION_START_POS,
  startRadius: MISSION_START_RADIUS,
  markerColor: '#f59e0b',
  markerHex: 0xf59e0b,
  rewardCoins: 150,
  durationSeconds: MISSION_DURATION_SECONDS,
  retrySpawn: { x: 0, z: 14, yaw: Math.PI },
};

/**
 * Adapts the Part 7 fictional PoliceChaseMission to the reusable Part 8 Mission contract
 * without modifying its tested chase mechanics, animations, or Hindi dialogues.
 */
export class PoliceChaseMissionAdapter implements Mission {
  public readonly config = POLICE_CHASE_CONFIG;
  public readonly inner: PoliceChaseMission;
  public readonly root;

  constructor(contactShadowTex: ConstructorParameters<typeof PoliceChaseMission>[0]) {
    this.inner = new PoliceChaseMission(contactShadowTex);
    this.root = this.inner.root;
  }

  public start(ctx: MissionRuntimeContext): void {
    this.inner.startMission(ctx.playerX, ctx.playerZ);
  }

  public reset(): void {
    this.inner.resetToIdle();
  }

  public setNightFactor(factor: number): void {
    this.inner.setNightFactor(factor);
  }

  public update(dt: number, ctx: MissionRuntimeContext): MissionUpdateResult | null {
    let changed: MissionPhase | null = null;
    this.inner.update(
      dt,
      ctx.playerX,
      ctx.playerZ,
      ctx.isDriving,
      ctx.colliders,
      ctx.groundHeightAt,
      (p) => {
        changed = p;
      },
      ctx.onBackupEvent,
    );
    if (changed === 'complete' || changed === 'failed') {
      return { phaseChangedTo: changed };
    }
    return null;
  }

  public getHudInfo(): MissionHudInfo {
    const s = this.inner.getHudState();
    const survived = Math.max(0, s.duration - s.timeRemaining);
    return {
      phase: s.phase,
      objective: s.objective,
      progressLabel: `${survived}s / ${s.duration}s`,
      progressCurrent: survived,
      progressTotal: s.duration,
      timeRemaining: s.timeRemaining,
      duration: s.duration,
      caughtRatio: s.caughtRatio,
      eventBanner: s.eventBanner,
      policeCount: s.policeCount,
    };
  }

  public getMinimapTargets(): MissionMinimapPoint[] {
    return [];
  }

  public dispose(): void {
    this.inner.dispose();
  }
}
