import * as THREE from 'three';
import type {
  ColliderBox,
  MinimapPoliceUnit,
  MissionEventBanner,
  MissionPhase,
} from '../types';
import { PLAYABLE_HALF_SIZE } from '../world/worldLayout';
import {
  buildPoliceCruiserModel,
  buildPoliceOfficerRig,
  type PoliceCruiserRig,
  type PoliceOfficerRig,
  type PoliceTextureBundle,
} from './policeModels';

export const MISSION_START_POS = { x: -2.0, z: -15.5 };
export const MISSION_START_RADIUS = 5.6;
export const MISSION_DURATION_SECONDS = 45;

const GRACE_PERIOD_SECONDS = 2.6;
const CATCH_FILL_SECONDS = 0.7;

interface PoliceOfficerState {
  rig: PoliceOfficerRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  walkPhase: number;
  speed: number;
}

interface PoliceCarState {
  rig: PoliceCruiserRig;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  maxSpeed: number;
  wheelSpin: number;
  active: boolean;
  spawnX: number;
  spawnZ: number;
  spawnYaw: number;
}

/**
 * Scripted, clearly fictional arcade-style police chase mission ("मिठाई मिक्स-अप").
 * Supports playing on foot OR while driving, with fair catch timers, scripted backup
 * event, Hindi comic dialogues, and clean restart/reset state.
 */
export class PoliceChaseMission {
  public readonly root = new THREE.Group();
  private readonly markerGroup = new THREE.Group();
  private readonly markerDiamond: THREE.Mesh;
  private readonly markerRing: THREE.Mesh;
  private readonly officer: PoliceOfficerState;
  private readonly cruisers: PoliceCarState[] = [];
  private readonly minimapUnits: MinimapPoliceUnit[] = [];

  private phase: MissionPhase = 'idle';
  private timeRemaining = MISSION_DURATION_SECONDS;
  private elapsedInMission = 0;
  private caughtProgress = 0;
  private sirenTimer = 0;
  private backupSpawned = false;
  private midEventShown = false;
  private finalTenShown = false;
  private closeCallShown = false;
  private nearStart = false;
  private eventBanner: MissionEventBanner | null = null;
  private eventTimer = 0;
  private elapsed = 0;
  private nightFactor = 0;

  private readonly markerGeos: THREE.BufferGeometry[] = [];
  private readonly markerMats: THREE.Material[] = [];

  constructor(textures: THREE.Texture | PoliceTextureBundle) {
    this.root.name = 'police_chase_mission';

    // --- Designated Mission Start Beacon at Sheru Chowk North ---
    this.markerGroup.position.set(MISSION_START_POS.x, 0.05, MISSION_START_POS.z);

    const ringGeo = new THREE.RingGeometry(2.1, 2.65, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.markerRing = new THREE.Mesh(ringGeo, ringMat);
    this.markerGroup.add(this.markerRing);

    const diamondGeo = new THREE.OctahedronGeometry(0.68, 0);
    const diamondMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.4,
    });
    this.markerDiamond = new THREE.Mesh(diamondGeo, diamondMat);
    this.markerDiamond.position.y = 2.15;
    this.markerGroup.add(this.markerDiamond);

    const innerGeo = new THREE.CircleGeometry(2.05, 24);
    innerGeo.rotateX(-Math.PI / 2);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    this.markerGroup.add(new THREE.Mesh(innerGeo, innerMat));

    this.markerGeos.push(ringGeo, diamondGeo, innerGeo);
    this.markerMats.push(ringMat, diamondMat, innerMat);
    this.root.add(this.markerGroup);

    // --- Sculpted Indian-Inspired Police Officer NPC (parked beside marker while idle) ---
    const officerRig = buildPoliceOfficerRig(textures);
    this.officer = {
      rig: officerRig,
      x: MISSION_START_POS.x + 2.8,
      y: 0,
      z: MISSION_START_POS.z - 2.2,
      yaw: Math.PI * 0.9,
      walkPhase: 0,
      speed: 7.4, // Brisk arcade jog — slower than Sheru sprinting (11.2 m/s)
    };
    officerRig.root.position.set(this.officer.x, 0, this.officer.z);
    officerRig.root.rotation.y = this.officer.yaw;
    this.root.add(officerRig.root);

    // --- Two Upgraded Patrol SUV Cruisers ---
    const cruiserConfigs = [
      { x: 3.4, z: -28.0, yaw: 0, maxSpeed: 13.8, startActive: false },
      { x: 46.0, z: 3.0, yaw: -Math.PI / 2, maxSpeed: 14.8, startActive: false },
    ];

    cruiserConfigs.forEach((cfg) => {
      const rig = buildPoliceCruiserModel(textures);
      rig.root.position.set(cfg.x, 0, cfg.z);
      rig.root.rotation.y = cfg.yaw;
      rig.root.visible = cfg.startActive;
      this.root.add(rig.root);

      this.cruisers.push({
        rig,
        x: cfg.x,
        z: cfg.z,
        yaw: cfg.yaw,
        speed: 0,
        maxSpeed: cfg.maxSpeed,
        wheelSpin: 0,
        active: cfg.startActive,
        spawnX: cfg.x,
        spawnZ: cfg.z,
        spawnYaw: cfg.yaw,
      });
    });
  }

  public getPhase(): MissionPhase {
    return this.phase;
  }

  public isNearStart(): boolean {
    return this.phase === 'idle' && this.nearStart;
  }

  public setNightFactor(factor: number): void {
    this.nightFactor = factor;
    this.cruisers.forEach((c) => {
      c.rig.headlightMat.emissiveIntensity = 0.35 + factor * 1.85;
    });
  }

  private showEvent(speaker: string, line: string, duration = 4.2): void {
    this.eventBanner = { speaker, line };
    this.eventTimer = duration;
  }

  public startMission(playerX: number, playerZ: number): void {
    this.resetPositions();
    this.phase = 'active';
    this.timeRemaining = MISSION_DURATION_SECONDS;
    this.elapsedInMission = 0;
    this.caughtProgress = 0;
    this.backupSpawned = false;
    this.midEventShown = false;
    this.finalTenShown = false;
    this.closeCallShown = false;
    this.markerGroup.visible = false;

    // Position first patrol cruiser nearby on the North boulevard cleanly behind player
    const c0 = this.cruisers[0];
    c0.active = true;
    c0.rig.root.visible = true;
    c0.x = 3.2;
    c0.z = -31;
    c0.yaw = Math.atan2(playerX - c0.x, playerZ - c0.z);
    c0.speed = 2.0;
    c0.rig.root.position.set(c0.x, 0, c0.z);
    c0.rig.root.rotation.y = c0.yaw;

    // Second cruiser joins as a scripted arcade backup event at 22s remaining
    const c1 = this.cruisers[1];
    c1.active = false;
    c1.rig.root.visible = false;

    this.showEvent(
      'इंस्पेक्टर धमाल',
      'अरे शेरू भाई! हलवाई की मिठाई की टोकरी गलती से तुम्हारी गाड़ी में रखी गई! रुको ज़रा!',
      4.8,
    );
  }

  public resetToIdle(): void {
    this.resetPositions();
    this.phase = 'idle';
    this.timeRemaining = MISSION_DURATION_SECONDS;
    this.elapsedInMission = 0;
    this.caughtProgress = 0;
    this.backupSpawned = false;
    this.midEventShown = false;
    this.finalTenShown = false;
    this.closeCallShown = false;
    this.eventBanner = null;
    this.eventTimer = 0;
    this.markerGroup.visible = true;
  }

  private resetPositions(): void {
    this.officer.x = MISSION_START_POS.x + 2.8;
    this.officer.z = MISSION_START_POS.z - 2.2;
    this.officer.yaw = Math.PI * 0.9;
    this.officer.walkPhase = 0;
    this.officer.rig.leftLeg.rotation.x = 0;
    this.officer.rig.rightLeg.rotation.x = 0;
    this.officer.rig.leftShin.rotation.x = 0;
    this.officer.rig.rightShin.rotation.x = 0;
    this.officer.rig.leftArm.rotation.x = 0;
    this.officer.rig.rightArm.rotation.x = 0;
    this.officer.rig.leftForearm.rotation.x = -0.15;
    this.officer.rig.rightForearm.rotation.x = -0.15;
    this.officer.rig.chest.rotation.y = 0;
    this.officer.rig.head.rotation.y = 0;
    this.officer.rig.bodyGroup.position.y = 0;
    this.officer.rig.bodyGroup.rotation.x = 0;
    this.officer.rig.root.position.set(this.officer.x, 0, this.officer.z);
    this.officer.rig.root.rotation.y = this.officer.yaw;

    this.cruisers.forEach((c) => {
      c.active = false;
      c.speed = 0;
      c.x = c.spawnX;
      c.z = c.spawnZ;
      c.yaw = c.spawnYaw;
      c.wheelSpin = 0;
      c.rig.root.visible = false;
      c.rig.root.position.set(c.x, 0, c.z);
      c.rig.root.rotation.y = c.yaw;
      c.rig.redBarMat.emissiveIntensity = 0.25;
      c.rig.blueBarMat.emissiveIntensity = 0.25;
    });
  }

  public getHudState(): {
    phase: MissionPhase;
    title: string;
    objective: string;
    timeRemaining: number;
    duration: number;
    caughtRatio: number;
    nearStart: boolean;
    startPos: { x: number; z: number };
    eventBanner: MissionEventBanner | null;
    policeCount: number;
    minimapUnits: MinimapPoliceUnit[];
  } {
    return {
      phase: this.phase,
      title: 'मिठाई मिक्स-अप (Arcade Chase)',
      objective:
        this.phase === 'idle'
          ? 'Sheru Chowk पर पीले स्टार से मिशन शुरू करें'
          : this.phase === 'active'
            ? this.backupSpawned
              ? 'दूसरी पेट्रोल जीप से बचते हुए टाइमर पूरा करें!'
              : 'पैदल या गाड़ी से 45 सेकंड तक घूमते रहें!'
            : this.phase === 'complete'
              ? 'गलतफहमी दूर हुई — शाबाश शेरू भाई!'
              : 'पकड़े गए — चाय पीकर फिर से कोशिश करें!',
      timeRemaining: Math.max(0, Math.ceil(this.timeRemaining)),
      duration: MISSION_DURATION_SECONDS,
      caughtRatio: Math.min(1, this.caughtProgress / CATCH_FILL_SECONDS),
      nearStart: this.isNearStart(),
      startPos: MISSION_START_POS,
      eventBanner: this.eventBanner,
      policeCount: this.phase === 'active' ? 1 + this.cruisers.filter((c) => c.active).length : 0,
      minimapUnits: this.minimapUnits,
    };
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    isDriving: boolean,
    colliders: ColliderBox[],
    groundHeightAt: (x: number, z: number) => number,
    onPhaseChange?: (phase: MissionPhase) => void,
    onBackupEvent?: () => void,
  ): void {
    this.elapsed += dt;

    if (this.eventTimer > 0) {
      this.eventTimer -= dt;
      if (this.eventTimer <= 0) {
        this.eventBanner = null;
      }
    }

    this.minimapUnits.length = 0;

    // Gentle floating beacon & waving idle officer before mission starts
    if (this.phase === 'idle') {
      this.markerGroup.visible = true;
      this.markerDiamond.rotation.y += dt * 1.65;
      this.markerDiamond.position.y = 2.15 + Math.sin(this.elapsed * 2.8) * 0.22;
      const ringScale = 1 + Math.sin(this.elapsed * 2.4) * 0.06;
      this.markerRing.scale.set(ringScale, ringScale, 1);

      const distToStart = Math.hypot(
        playerX - MISSION_START_POS.x,
        playerZ - MISSION_START_POS.z,
      );
      this.nearStart = distToStart <= MISSION_START_RADIUS;

      // Officer breathes naturally, glances at Sheru, and waves playfully near start
      const targetYaw = Math.atan2(playerX - this.officer.x, playerZ - this.officer.z);
      let dYaw = targetYaw - this.officer.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.officer.yaw += dYaw * Math.min(1, 5 * dt);
      this.officer.rig.root.rotation.y = this.officer.yaw;

      const breathe = Math.sin(this.elapsed * 2.0);
      this.officer.rig.bodyGroup.position.y = breathe * 0.01;
      this.officer.rig.bodyGroup.rotation.x = THREE.MathUtils.damp(
        this.officer.rig.bodyGroup.rotation.x,
        0,
        8,
        dt,
      );
      this.officer.rig.head.rotation.y = Math.sin(this.elapsed * 0.8) * 0.08;
      this.officer.rig.leftArm.rotation.x = THREE.MathUtils.damp(
        this.officer.rig.leftArm.rotation.x,
        breathe * 0.03,
        8,
        dt,
      );
      this.officer.rig.leftForearm.rotation.x = THREE.MathUtils.damp(
        this.officer.rig.leftForearm.rotation.x,
        -0.22,
        8,
        dt,
      );
      this.officer.rig.rightArm.rotation.x = THREE.MathUtils.damp(
        this.officer.rig.rightArm.rotation.x,
        this.nearStart ? -2.2 + Math.sin(this.elapsed * 7.2) * 0.28 : -0.1,
        10,
        dt,
      );
      this.officer.rig.rightForearm.rotation.x = THREE.MathUtils.damp(
        this.officer.rig.rightForearm.rotation.x,
        this.nearStart ? -0.45 : -0.2,
        10,
        dt,
      );
      return;
    }

    this.nearStart = false;

    if (this.phase !== 'active') {
      // Keep alternating lightbars glowing gently on end screens
      this.sirenTimer += dt;
      const flash = Math.sin(this.sirenTimer * 9) > 0;
      this.cruisers.forEach((c) => {
        if (!c.active) return;
        c.rig.redBarMat.emissiveIntensity = flash ? 2.4 : 0.2;
        c.rig.blueBarMat.emissiveIntensity = !flash ? 2.4 : 0.2;
      });
      return;
    }

    // --- ACTIVE ARCADE CHASE ---
    this.elapsedInMission += dt;
    this.timeRemaining -= dt;
    this.sirenTimer += dt;

    // Scripted arcade chase events & Hindi dialogues
    if (!this.midEventShown && this.timeRemaining <= 32) {
      this.midEventShown = true;
      this.showEvent(
        'शेरू भाई',
        'अरे भाई, मैं तो बस चाय-समोसा लेने आया था! थोड़ा और घूमो, बात साफ हो जाएगी!',
        4.2,
      );
    }

    if (!this.backupSpawned && this.timeRemaining <= 22) {
      this.backupSpawned = true;
      const backup = this.cruisers[1];
      backup.active = true;
      backup.rig.root.visible = true;
      backup.x = 56;
      backup.z = -18;
      backup.yaw = Math.atan2(playerX - backup.x, playerZ - backup.z);
      backup.speed = 6.0;
      backup.rig.root.position.set(backup.x, 0, backup.z);
      this.showEvent(
        'इंस्पेक्टर धमाल',
        'लो जी! कॉमिक स्टाइल में दूसरी पेट्रोल जीप भी आ गई — बचाओ शेरू भाई!',
        4.4,
      );
      if (onBackupEvent) onBackupEvent();
    }

    if (!this.finalTenShown && this.timeRemaining <= 10) {
      this.finalTenShown = true;
      this.showEvent('इंस्पेक्टर धमाल', 'ओए शेरू! बस दस सेकंड और बचे हैं!', 3.6);
    }

    // Victory check!
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.phase = 'complete';
      this.caughtProgress = 0;
      this.showEvent(
        'इंस्पेक्टर धमाल',
        'अरे अरे! हलवाई का फ़ोन आया — वो मिठाई तो मुन्ना ले गया था! शाबाश शेरू भाई!',
        6.0,
      );
      if (onPhaseChange) onPhaseChange('complete');
      return;
    }

    let anyThreatClose = false;

    // 1. Update Officer NPC chase (brisk jog animation)
    {
      const off = this.officer;
      const dx = playerX - off.x;
      const dz = playerZ - off.z;
      const dist = Math.hypot(dx, dz);

      const moveSpeed = this.elapsedInMission < GRACE_PERIOD_SECONDS ? 0 : off.speed;
      if (dist > 0.2 && moveSpeed > 0) {
        off.x += (dx / dist) * Math.min(dist, moveSpeed * dt);
        off.z += (dz / dist) * Math.min(dist, moveSpeed * dt);
        this.pushOutCircle(off, 0.48, colliders);
      }

      const targetYaw = Math.atan2(dx, dz);
      let dYaw = targetYaw - off.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      off.yaw += dYaw * Math.min(1, 9 * dt);

      off.y = THREE.MathUtils.damp(off.y, Math.max(0, groundHeightAt(off.x, off.z)), 14, dt);
      const isChasing = moveSpeed > 0;
      off.walkPhase += dt * (isChasing ? 11.4 : 2.6);
      const s = Math.sin(off.walkPhase);
      const c = Math.cos(off.walkPhase);

      off.rig.bodyGroup.rotation.x = THREE.MathUtils.damp(
        off.rig.bodyGroup.rotation.x,
        isChasing ? 0.14 : 0,
        10,
        dt,
      );
      off.rig.chest.rotation.y = THREE.MathUtils.damp(
        off.rig.chest.rotation.y,
        isChasing ? -s * 0.14 : 0,
        10,
        dt,
      );
      off.rig.leftLeg.rotation.x = THREE.MathUtils.damp(
        off.rig.leftLeg.rotation.x,
        isChasing ? s * 0.72 : 0,
        12,
        dt,
      );
      off.rig.rightLeg.rotation.x = THREE.MathUtils.damp(
        off.rig.rightLeg.rotation.x,
        isChasing ? -s * 0.72 : 0,
        12,
        dt,
      );
      off.rig.leftShin.rotation.x = THREE.MathUtils.damp(
        off.rig.leftShin.rotation.x,
        isChasing ? Math.max(0, -c) * 0.78 + 0.12 : 0.04,
        12,
        dt,
      );
      off.rig.rightShin.rotation.x = THREE.MathUtils.damp(
        off.rig.rightShin.rotation.x,
        isChasing ? Math.max(0, c) * 0.78 + 0.12 : 0.04,
        12,
        dt,
      );
      off.rig.leftArm.rotation.x = THREE.MathUtils.damp(
        off.rig.leftArm.rotation.x,
        isChasing ? -s * 0.68 : -0.1,
        12,
        dt,
      );
      off.rig.rightArm.rotation.x = THREE.MathUtils.damp(
        off.rig.rightArm.rotation.x,
        isChasing ? s * 0.68 : -1.75,
        12,
        dt,
      );
      off.rig.leftForearm.rotation.x = THREE.MathUtils.damp(
        off.rig.leftForearm.rotation.x,
        isChasing ? -0.92 : -0.2,
        12,
        dt,
      );
      off.rig.rightForearm.rotation.x = THREE.MathUtils.damp(
        off.rig.rightForearm.rotation.x,
        isChasing ? -0.92 : -0.35,
        12,
        dt,
      );
      off.rig.bodyGroup.position.y = Math.abs(c) * (isChasing ? 0.065 : 0.012);

      off.rig.root.position.set(off.x, off.y, off.z);
      off.rig.root.rotation.y = off.yaw;

      this.minimapUnits.push({ x: off.x, z: off.z, yaw: off.yaw, isCar: false });

      if (dist <= (isDriving ? 2.4 : 2.15)) {
        anyThreatClose = true;
      }
    }

    // 2. Update active Police Patrol Cruisers with flashing Red/Blue lightbars
    const redOn = Math.sin(this.sirenTimer * 12) > 0;
    for (let i = 0; i < this.cruisers.length; i++) {
      const car = this.cruisers[i];
      if (!car.active) continue;

      car.rig.redBarMat.emissiveIntensity = redOn ? 2.8 : 0.15;
      car.rig.blueBarMat.emissiveIntensity = !redOn ? 2.8 : 0.15;
      car.rig.headlightMat.emissiveIntensity = 0.65 + this.nightFactor * 1.9;

      const dx = playerX - car.x;
      const dz = playerZ - car.z;
      const dist = Math.hypot(dx, dz);

      const graceActive = this.elapsedInMission < GRACE_PERIOD_SECONDS;
      const desiredSpeed = graceActive
        ? 0
        : isDriving
          ? car.maxSpeed
          : Math.min(car.maxSpeed, 8.6); // Fair on-foot speed!

      car.speed += (desiredSpeed - car.speed) * Math.min(1, 3.8 * dt);

      const targetYaw = Math.atan2(dx, dz);
      let dYaw = targetYaw - car.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      car.yaw += dYaw * Math.min(1, 2.8 * dt);

      car.x += Math.sin(car.yaw) * car.speed * dt;
      car.z += Math.cos(car.yaw) * car.speed * dt;
      this.pushOutCircle(car, 1.55, colliders);

      // Keep cruisers softly separated so they don't stack on top of each other
      for (let j = i + 1; j < this.cruisers.length; j++) {
        const other = this.cruisers[j];
        if (!other.active) continue;
        const ox = car.x - other.x;
        const oz = car.z - other.z;
        const oDist = Math.hypot(ox, oz);
        if (oDist < 4.2 && oDist > 0.01) {
          const push = (4.2 - oDist) * 0.5;
          car.x += (ox / oDist) * push;
          car.z += (oz / oDist) * push;
          other.x -= (ox / oDist) * push;
          other.z -= (oz / oDist) * push;
        }
      }

      car.wheelSpin += (car.speed / 0.37) * dt;
      for (let w = 0; w < car.rig.wheels.length; w++) {
        car.rig.wheels[w].rotation.x = car.wheelSpin;
      }

      car.rig.root.position.set(car.x, 0, car.z);
      car.rig.root.rotation.y = car.yaw;
      car.rig.root.rotation.z = Math.sin(this.sirenTimer * 4 + i) * 0.018;

      this.minimapUnits.push({ x: car.x, z: car.z, yaw: car.yaw, isCar: true });

      const catchDist = isDriving ? 3.45 : 2.85;
      if (dist <= catchDist) {
        anyThreatClose = true;
      }
    }

    // 3. Fair catch progress meter (prevents instant single-frame brush-by fails)
    if (this.elapsedInMission >= GRACE_PERIOD_SECONDS && anyThreatClose) {
      this.caughtProgress += dt;
      if (!this.closeCallShown && this.caughtProgress >= 0.25 && this.caughtProgress < CATCH_FILL_SECONDS) {
        this.closeCallShown = true;
        this.showEvent(
          'इंस्पेक्टर धमाल',
          'ओह हो! बस हाथ लग गया था — रफ़्तार बढ़ाओ शेरू भाई!',
          2.6,
        );
      }
      if (this.caughtProgress >= CATCH_FILL_SECONDS) {
        this.phase = 'failed';
        this.showEvent(
          'इंस्पेक्टर धमाल',
          'पकड़ लिए शेरू भाई! चलो अब पहले चाय पीते हैं, फिर दोबारा कोशिश करना!',
          6.0,
        );
        if (onPhaseChange) onPhaseChange('failed');
      }
    } else {
      this.caughtProgress = Math.max(0, this.caughtProgress - dt * 1.4);
    }
  }

  private pushOutCircle(
    ent: { x: number; z: number },
    radius: number,
    colliders: ColliderBox[],
  ): void {
    const maxBound = PLAYABLE_HALF_SIZE - radius - 0.5;
    ent.x = THREE.MathUtils.clamp(ent.x, -maxBound, maxBound);
    ent.z = THREE.MathUtils.clamp(ent.z, -maxBound, maxBound);

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < colliders.length; i++) {
        const b = colliders[i];
        const cx = THREE.MathUtils.clamp(ent.x, b.minX, b.maxX);
        const cz = THREE.MathUtils.clamp(ent.z, b.minZ, b.maxZ);
        const dx = ent.x - cx;
        const dz = ent.z - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < radius * radius) {
          if (dSq > 0.0001) {
            const d = Math.sqrt(dSq);
            ent.x += (dx / d) * (radius - d);
            ent.z += (dz / d) * (radius - d);
          } else {
            ent.z += radius;
          }
        }
      }
    }
  }

  public dispose(): void {
    this.officer.rig.dispose();
    this.cruisers.forEach((c) => c.rig.dispose());
    this.markerGeos.forEach((g) => g.dispose());
    this.markerMats.forEach((m) => m.dispose());
  }
}
