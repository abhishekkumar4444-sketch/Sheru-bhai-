import * as THREE from 'three';
import type { ColliderBox, VehicleAppearanceSpec } from '../types';
import { PLAYABLE_HALF_SIZE } from '../worldBuilder';
import {
  buildCarModel,
  buildLuxurySuvModel,
  buildMotorcycleModel,
  type VehicleKind,
  type VehicleVisualRig,
} from './vehicleModels';

export interface VehicleConfig {
  id: string;
  name: string;
  kind: VehicleKind;
  maxForwardSpeed: number; // m/s
  maxReverseSpeed: number; // m/s
  accelRate: number;
  brakeRate: number;
  coastDecel: number;
  turnRate: number; // rad/s at optimal speed
  collisionRadius: number;
  exitOffsets: Array<{ right: number; forward: number }>;
  leanFactor: number;
  wheelRadius: number;
}

export interface VehicleInput {
  throttle: number; // 0..1
  brake: number; // 0..1 (acts as brake when moving forward, reverse when stopped)
  steer: number; // -1 (left) .. +1 (right)
}

export const CAR_CONFIG: VehicleConfig = {
  id: 'veh_sheru_car',
  name: 'Sheru Sedan',
  kind: 'car',
  maxForwardSpeed: 23.5, // ~85 km/h
  maxReverseSpeed: 8.5,
  accelRate: 13.5,
  brakeRate: 24,
  coastDecel: 6.2,
  turnRate: 2.35,
  collisionRadius: 1.48,
  exitOffsets: [
    { right: -2.05, forward: 0.1 },
    { right: 2.05, forward: 0.1 },
    { right: 0, forward: -3.0 },
    { right: 0, forward: 3.0 },
    { right: -1.8, forward: -2.2 },
    { right: 1.8, forward: -2.2 },
  ],
  leanFactor: 0.08,
  wheelRadius: 0.38,
};

export const BIKE_CONFIG: VehicleConfig = {
  id: 'veh_sheru_bike',
  name: 'Street Bike',
  kind: 'bike',
  maxForwardSpeed: 26.5, // ~95 km/h
  maxReverseSpeed: 5.0,
  accelRate: 17.5,
  brakeRate: 26,
  coastDecel: 7.0,
  turnRate: 2.85,
  collisionRadius: 0.88,
  exitOffsets: [
    { right: -1.35, forward: 0 },
    { right: 1.35, forward: 0 },
    { right: 0, forward: -1.8 },
    { right: 0, forward: 1.8 },
  ],
  leanFactor: 0.42,
  wheelRadius: 0.36,
};

/**
 * Reusable VehicleController supporting both Car and Motorcycle physics,
 * smooth steering, body lean/pitch, spinning wheels, building/vehicle collisions,
 * and obstacle-safe exit placement.
 */
export class VehicleController {
  public readonly config: VehicleConfig;
  public rig: VehicleVisualRig;
  public readonly group: THREE.Group;
  public readonly position = new THREE.Vector3();
  public yaw = 0;
  public forwardSpeed = 0;
  public steerAngle = 0;

  private readonly spawnPos: THREE.Vector3;
  private readonly spawnYaw: number;
  private readonly contactShadowTexture: THREE.Texture;
  private activeBodyStyle: 'sedan' | 'suv' = 'sedan';
  private wheelSpinAngle = 0;
  private bodyRoll = 0;
  private bodyPitch = 0;
  private healthPercent = 100;
  private healthFactor = 1;
  private fuelPercent = 100;
  private dirtPercent = 0;
  private activeBodyStyleForFuel: 'sedan' | 'suv' | undefined = 'sedan';

  // Lightweight pooled Part 13 visual FX (scratches, smoke puffs, wash sparkles)
  private readonly fxGroup = new THREE.Group();
  private readonly fxGeos: THREE.BufferGeometry[] = [];
  private readonly fxMats: THREE.Material[] = [];
  private readonly scratchMat: THREE.MeshBasicMaterial;
  private readonly grimeMat: THREE.MeshBasicMaterial;
  private readonly smokeMat: THREE.MeshBasicMaterial;
  private readonly washMat: THREE.MeshBasicMaterial;
  private readonly scratchMeshes: THREE.Mesh[] = [];
  private readonly smokePuffs: Array<{ mesh: THREE.Mesh; phase: number; speed: number; driftX: number }> = [];
  private readonly washDroplets: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; baseY: number }> = [];
  private washTimer = 0;

  constructor(
    config: VehicleConfig,
    spawnPos: THREE.Vector3,
    spawnYaw: number,
    contactShadowTexture: THREE.Texture,
  ) {
    this.config = config;
    this.spawnPos = spawnPos.clone();
    this.spawnYaw = spawnYaw;
    this.contactShadowTexture = contactShadowTexture;
    this.position.copy(spawnPos);
    this.yaw = spawnYaw;

    this.group = new THREE.Group();
    this.rig =
      config.kind === 'car'
        ? buildCarModel(contactShadowTexture)
        : buildMotorcycleModel(contactShadowTexture);
    this.group.add(this.rig.root);

    // Initialize lightweight pooled FX (no real-time mesh deformation)
    this.scratchMat = new THREE.MeshBasicMaterial({
      color: 0x262626,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.grimeMat = new THREE.MeshBasicMaterial({
      color: 0x6b563c,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.smokeMat = new THREE.MeshBasicMaterial({
      color: 0x9ca3af,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.washMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this.fxMats.push(this.scratchMat, this.grimeMat, this.smokeMat, this.washMat);

    const scratchGeo = new THREE.PlaneGeometry(config.kind === 'car' ? 0.85 : 0.36, 0.09);
    const grimeGeo = new THREE.PlaneGeometry(config.kind === 'car' ? 2.1 : 0.5, config.kind === 'car' ? 0.42 : 0.25);
    const smokeGeo = new THREE.IcosahedronGeometry(0.18, 0);
    const dropGeo = new THREE.OctahedronGeometry(0.085, 0);
    this.fxGeos.push(scratchGeo, grimeGeo, smokeGeo, dropGeo);

    const sideX = config.kind === 'car' ? 0.99 : 0.24;
    const scL = new THREE.Mesh(scratchGeo, this.scratchMat);
    scL.position.set(-sideX, config.kind === 'car' ? 0.72 : 0.88, config.kind === 'car' ? 0.6 : 0.2);
    scL.rotation.y = -Math.PI / 2;
    scL.rotation.z = 0.24;
    const scR = new THREE.Mesh(scratchGeo, this.scratchMat);
    scR.position.set(sideX, config.kind === 'car' ? 0.72 : 0.88, config.kind === 'car' ? 0.4 : 0.2);
    scR.rotation.y = Math.PI / 2;
    scR.rotation.z = -0.18;
    const scHood = new THREE.Mesh(scratchGeo, this.scratchMat);
    scHood.position.set(0.22, config.kind === 'car' ? 1.07 : 1.06, config.kind === 'car' ? 1.35 : 0.22);
    scHood.rotation.x = -Math.PI / 2;
    scHood.rotation.z = 0.42;
    this.scratchMeshes.push(scL, scR, scHood);
    this.fxGroup.add(scL, scR, scHood);

    // Subtle mud/dust grime strips along lower rocker panels
    if (config.kind === 'car') {
      const grL = new THREE.Mesh(grimeGeo, this.grimeMat);
      grL.position.set(-0.995, 0.48, 0);
      grL.rotation.y = -Math.PI / 2;
      const grR = new THREE.Mesh(grimeGeo, this.grimeMat);
      grR.position.set(0.995, 0.48, 0);
      grR.rotation.y = Math.PI / 2;
      this.fxGroup.add(grL, grR);
    }

    // 7 pooled hood/engine smoke puffs (hidden when healthy)
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(smokeGeo, this.smokeMat);
      m.visible = false;
      this.fxGroup.add(m);
      this.smokePuffs.push({
        mesh: m,
        phase: i / 7,
        speed: 0.72 + (i % 3) * 0.14,
        driftX: ((i % 3) - 1) * 0.22,
      });
    }

    // 10 pooled water sparkle droplets (shown briefly after Wash/Service)
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const rad = config.kind === 'car' ? 1.15 : 0.55;
      const m = new THREE.Mesh(dropGeo, this.washMat);
      m.visible = false;
      this.fxGroup.add(m);
      this.washDroplets.push({
        mesh: m,
        vx: Math.cos(angle) * rad * 0.9,
        vy: 1.5 + (i % 3) * 0.45,
        vz: Math.sin(angle) * rad * 1.35,
        baseY: 0.55 + (i % 2) * 0.35,
      });
    }

    this.group.add(this.fxGroup);
    this.syncTransform();
  }

  public getGear(): 'P' | 'D' | 'R' {
    if (this.forwardSpeed > 0.35) return 'D';
    if (this.forwardSpeed < -0.35) return 'R';
    return 'P';
  }

  public getSpeedKmh(): number {
    return Math.round(Math.abs(this.forwardSpeed) * 3.6);
  }

  public reset(): void {
    this.position.copy(this.spawnPos);
    this.yaw = this.spawnYaw;
    this.forwardSpeed = 0;
    this.steerAngle = 0;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.syncTransform();
  }

  public setTransformImmediate(x: number, z: number, yaw: number): void {
    this.position.set(x, 0, z);
    this.yaw = yaw;
    this.forwardSpeed = 0;
    this.steerAngle = 0;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.syncTransform();
  }

  public applyAppearanceSpec(spec: VehicleAppearanceSpec): void {
    this.config.id = spec.id;
    this.config.name = spec.name;
    this.config.maxForwardSpeed = spec.maxForwardSpeed;
    this.config.maxReverseSpeed = spec.maxReverseSpeed;
    this.config.accelRate = spec.accelRate;
    this.config.turnRate = spec.turnRate;
    if (this.config.kind === 'car') {
      const targetStyle: 'sedan' | 'suv' = spec.bodyStyle === 'suv' ? 'suv' : 'sedan';
      if (targetStyle !== this.activeBodyStyle) {
        this.group.remove(this.rig.root);
        this.rig.dispose();
        this.rig =
          targetStyle === 'suv'
            ? buildLuxurySuvModel(this.contactShadowTexture)
            : buildCarModel(this.contactShadowTexture);
        this.group.add(this.rig.root);
        this.activeBodyStyle = targetStyle;
        this.activeBodyStyleForFuel = targetStyle;
        this.config.wheelRadius = targetStyle === 'suv' ? 0.44 : 0.38;
      }
    } else {
      this.activeBodyStyleForFuel = undefined;
    }
    this.rig.applyPaint(spec.paintHex, spec.accentHex);
  }

  public getBodyStyle(): 'sedan' | 'suv' | undefined {
    return this.config.kind === 'car' ? this.activeBodyStyleForFuel : undefined;
  }

  public setHealthPercent(percent: number): void {
    const clamped = Math.max(0, Math.min(100, percent));
    this.healthPercent = clamped;
    // Noticeable performance reduction when health drops low; 0% disables engine.
    if (clamped <= 0) {
      this.healthFactor = 0;
    } else if (clamped < 35) {
      this.healthFactor = 0.48 + (clamped / 35) * 0.28;
    } else if (clamped < 65) {
      this.healthFactor = 0.76 + ((clamped - 35) / 30) * 0.24;
    } else {
      this.healthFactor = 1;
    }
    // Update scratch decals (zero real-time mesh deformation)
    const scratchAlpha = clamped < 78 ? Math.min(0.68, ((78 - clamped) / 78) * 0.75) : 0;
    this.scratchMat.opacity = scratchAlpha;
    const showScratches = scratchAlpha > 0.02;
    for (let i = 0; i < this.scratchMeshes.length; i++) {
      this.scratchMeshes[i].visible = showScratches;
    }
    // Darker thicker smoke below 22% HP
    this.smokeMat.color.setHex(clamped <= 22 ? 0x2f3338 : 0xa3abb4);
    this.smokeMat.opacity = clamped <= 0 ? 0.62 : clamped <= 22 ? 0.5 : 0.34;
  }

  public setFuelPercent(percent: number): void {
    this.fuelPercent = Math.max(0, Math.min(100, percent));
  }

  public getFuelPercent(): number {
    return this.fuelPercent;
  }

  public setDirtPercent(percent: number): void {
    this.dirtPercent = Math.max(0, Math.min(100, percent));
    this.grimeMat.opacity = this.dirtPercent > 8 ? Math.min(0.55, (this.dirtPercent / 100) * 0.58) : 0;
  }

  public triggerWashEffect(): void {
    this.washTimer = 1.45;
    for (let i = 0; i < this.washDroplets.length; i++) {
      this.washDroplets[i].mesh.visible = true;
    }
  }

  public isEngineDisabled(): boolean {
    return this.healthPercent <= 0;
  }

  public isFuelEmpty(): boolean {
    return this.fuelPercent <= 0.01;
  }

  public isPlayerWithinEnterRange(px: number, pz: number): boolean {
    const dist = Math.hypot(px - this.position.x, pz - this.position.z);
    const maxEnterDist = this.config.kind === 'car' ? 3.8 : 2.9;
    return dist <= maxEnterDist;
  }

  /**
   * Returns a collision-free world position adjacent to this vehicle where Sheru Bhai
   * can safely exit, or null if all surrounding exits are blocked by walls/obstacles.
   */
  public findSafeExitPosition(
    colliders: ColliderBox[],
    otherVehicles: VehicleController[],
  ): { x: number; z: number } | null {
    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const bound = PLAYABLE_HALF_SIZE - 1.1;
    const playerRadius = 0.56;

    for (let i = 0; i < this.config.exitOffsets.length; i++) {
      const off = this.config.exitOffsets[i];
      const tx = this.position.x + rightX * off.right + fwdX * off.forward;
      const tz = this.position.z + rightZ * off.right + fwdZ * off.forward;

      if (Math.abs(tx) > bound || Math.abs(tz) > bound) continue;

      let blocked = false;
      for (let c = 0; c < colliders.length; c++) {
        const b = colliders[c];
        const cx = THREE.MathUtils.clamp(tx, b.minX, b.maxX);
        const cz = THREE.MathUtils.clamp(tz, b.minZ, b.maxZ);
        if (Math.hypot(tx - cx, tz - cz) < playerRadius) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      for (let v = 0; v < otherVehicles.length; v++) {
        const other = otherVehicles[v];
        if (other === this) continue;
        if (
          Math.hypot(tx - other.position.x, tz - other.position.z) <
          other.config.collisionRadius + playerRadius
        ) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        return { x: tx, z: tz };
      }
    }

    return null;
  }

  public update(
    dt: number,
    active: boolean,
    input: VehicleInput,
    colliders: ColliderBox[],
    otherVehicles: VehicleController[],
    groundHeightAt: (x: number, z: number) => number,
  ): { bumped: boolean; braking: boolean; engineActive: boolean } {
    const canPowerEngine = this.fuelPercent > 0.01 && this.healthPercent > 0;
    const throttle = active && canPowerEngine ? THREE.MathUtils.clamp(input.throttle, 0, 1) : 0;
    const rawBrake = active ? THREE.MathUtils.clamp(input.brake, 0, 1) : 0;
    const brake = rawBrake;
    const steer = active ? THREE.MathUtils.clamp(input.steer, -1, 1) : 0;

    let isBrakingLight = false;

    // 1. Longitudinal acceleration / braking / reverse / natural coasting drag
    if (throttle > 0.01) {
      if (this.forwardSpeed < -0.2) {
        // Braking while reversing
        this.forwardSpeed += this.config.brakeRate * throttle * dt;
        isBrakingLight = true;
      } else {
        const effMaxFwd = this.config.maxForwardSpeed * this.healthFactor;
        this.forwardSpeed = Math.min(
          effMaxFwd,
          this.forwardSpeed + this.config.accelRate * this.healthFactor * throttle * dt,
        );
      }
    } else if (brake > 0.01) {
      isBrakingLight = true;
      if (this.forwardSpeed > 0.25) {
        this.forwardSpeed = Math.max(0, this.forwardSpeed - this.config.brakeRate * brake * dt);
      } else if (canPowerEngine) {
        // Reverse only while engine has fuel & health
        this.forwardSpeed = Math.max(
          -this.config.maxReverseSpeed * Math.max(0.55, this.healthFactor),
          this.forwardSpeed - this.config.accelRate * 0.65 * this.healthFactor * brake * dt,
        );
      } else if (this.forwardSpeed < 0) {
        this.forwardSpeed = Math.min(0, this.forwardSpeed + this.config.brakeRate * brake * dt);
      }
    } else {
      // Gentle rolling resistance so parked or empty/disabled vehicles come smoothly to a rest
      const drag = active ? this.config.coastDecel : this.config.coastDecel * 1.9;
      if (Math.abs(this.forwardSpeed) <= drag * dt) {
        this.forwardSpeed = 0;
      } else {
        this.forwardSpeed -= Math.sign(this.forwardSpeed) * drag * dt;
      }
    }

    // 2. Smooth steering angle & speed-sensitive turning yaw
    const targetSteer = -steer * 0.48;
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, targetSteer, 11, dt);

    const absSpeed = Math.abs(this.forwardSpeed);
    if (absSpeed > 0.25) {
      const steerFactor = Math.min(1, absSpeed / 4.2);
      const speedDamp = 1 - Math.min(0.45, absSpeed / (this.config.maxForwardSpeed * 1.8));
      const reverseFlip = this.forwardSpeed >= 0 ? 1 : -1;
      this.yaw += -steer * this.config.turnRate * steerFactor * speedDamp * reverseFlip * dt;
    }

    // 3. Advance world position
    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    this.position.x += fwdX * this.forwardSpeed * dt;
    this.position.z += fwdZ * this.forwardSpeed * dt;

    // 4. Collisions with buildings, props, perimeter, and other vehicles
    const bumped = this.resolveCollisions(colliders, otherVehicles);

    // 5. Stick cleanly to road / sidewalk / plaza ground height
    const groundY = Math.max(0, groundHeightAt(this.position.x, this.position.z));
    this.position.y = THREE.MathUtils.damp(this.position.y, groundY, 16, dt);

    // 6. Visual juice: wheel spin, front steer angle, bike lean / car body pitch & roll
    this.wheelSpinAngle += (this.forwardSpeed / this.config.wheelRadius) * dt;
    for (let i = 0; i < this.rig.wheels.length; i++) {
      this.rig.wheels[i].rotation.x = this.wheelSpinAngle;
    }
    for (let i = 0; i < this.rig.steerPivots.length; i++) {
      this.rig.steerPivots[i].rotation.y = this.steerAngle;
    }

    const targetRoll =
      steer * this.config.leanFactor * Math.min(1, absSpeed / 10) * (this.forwardSpeed >= 0 ? 1 : -0.4);
    const targetPitch = throttle > 0.05 ? -0.028 : brake > 0.05 && this.forwardSpeed > 0.4 ? 0.045 : 0;

    this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, targetRoll, 9, dt);
    this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, targetPitch, 8, dt);

    this.rig.bodyPivot.rotation.z = this.bodyRoll;
    this.rig.bodyPivot.rotation.x = this.bodyPitch;

    // Brighten brake lights when braking or reversing
    const brakeIntensity = isBrakingLight ? 1.85 : active ? 0.45 : 0.15;
    for (let i = 0; i < this.rig.brakeLightMats.length; i++) {
      this.rig.brakeLightMats[i].emissiveIntensity = brakeIntensity;
    }

    // Update lightweight pooled engine smoke puffs when damaged below 45%
    const showSmoke = this.healthPercent < 45;
    const hoodZ = this.config.kind === 'car' ? (this.activeBodyStyle === 'suv' ? 1.55 : 1.38) : 0.22;
    const hoodY = this.config.kind === 'car' ? (this.activeBodyStyle === 'suv' ? 1.34 : 1.08) : 0.92;
    for (let i = 0; i < this.smokePuffs.length; i++) {
      const puff = this.smokePuffs[i];
      if (!showSmoke) {
        puff.mesh.visible = false;
        continue;
      }
      puff.mesh.visible = true;
      puff.phase = (puff.phase + dt * puff.speed) % 1;
      const t = puff.phase;
      puff.mesh.position.set(
        puff.driftX * t * 1.6,
        hoodY + t * 1.45,
        hoodZ - t * Math.min(0.9, Math.abs(this.forwardSpeed) * 0.05),
      );
      const scale = 0.55 + t * (this.healthPercent <= 0 ? 1.85 : 1.25);
      puff.mesh.scale.setScalar(scale);
    }

    // Update water sparkle burst when vehicle is washed or serviced
    if (this.washTimer > 0) {
      this.washTimer = Math.max(0, this.washTimer - dt);
      const p = 1 - this.washTimer / 1.45;
      this.washMat.opacity = Math.max(0, (1 - p) * 0.92);
      for (let i = 0; i < this.washDroplets.length; i++) {
        const d = this.washDroplets[i];
        d.mesh.visible = this.washTimer > 0;
        d.mesh.position.set(
          d.vx * (0.65 + p * 0.75),
          d.baseY + d.vy * p * 0.95 - p * p * 0.55,
          d.vz * (0.65 + p * 0.75),
        );
        d.mesh.rotation.y += dt * 4.5;
        d.mesh.scale.setScalar(Math.max(0.2, 1.15 - p * 0.75));
      }
    }

    this.syncTransform();
    return { bumped, braking: isBrakingLight, engineActive: active && canPowerEngine };
  }

  private resolveCollisions(colliders: ColliderBox[], otherVehicles: VehicleController[]): boolean {
    let bumped = false;
    const r = this.config.collisionRadius;
    const maxBound = PLAYABLE_HALF_SIZE - r - 0.35;

    if (this.position.x < -maxBound) {
      this.position.x = -maxBound;
      this.forwardSpeed *= -0.2;
      bumped = true;
    } else if (this.position.x > maxBound) {
      this.position.x = maxBound;
      this.forwardSpeed *= -0.2;
      bumped = true;
    }
    if (this.position.z < -maxBound) {
      this.position.z = -maxBound;
      this.forwardSpeed *= -0.2;
      bumped = true;
    } else if (this.position.z > maxBound) {
      this.position.z = maxBound;
      this.forwardSpeed *= -0.2;
      bumped = true;
    }

    // Collide against buildings, trees, and central monument
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < colliders.length; i++) {
        const b = colliders[i];
        const cx = THREE.MathUtils.clamp(this.position.x, b.minX, b.maxX);
        const cz = THREE.MathUtils.clamp(this.position.z, b.minZ, b.maxZ);
        const dx = this.position.x - cx;
        const dz = this.position.z - cz;
        const distSq = dx * dx + dz * dz;

        if (distSq < r * r) {
          bumped = true;
          if (distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const push = r - dist;
            this.position.x += (dx / dist) * push;
            this.position.z += (dz / dist) * push;
          } else {
            this.position.z += r;
          }
          // Dampen speed smoothly on impact
          this.forwardSpeed *= 0.42;
        }
      }

      // Collide against other parked/driven vehicles
      for (let v = 0; v < otherVehicles.length; v++) {
        const other = otherVehicles[v];
        if (other === this) continue;
        const minDist = r + other.config.collisionRadius;
        const dx = this.position.x - other.position.x;
        const dz = this.position.z - other.position.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > 0.0001) {
          bumped = true;
          const dist = Math.sqrt(distSq);
          const overlap = minDist - dist;
          this.position.x += (dx / dist) * overlap * 0.7;
          this.position.z += (dz / dist) * overlap * 0.7;
          other.position.x -= (dx / dist) * overlap * 0.3;
          other.position.z -= (dz / dist) * overlap * 0.3;
          this.forwardSpeed *= 0.38;
        }
      }
    }

    return bumped;
  }

  private syncTransform(): void {
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
  }

  public dispose(): void {
    this.rig.dispose();
    this.fxGeos.forEach((g) => g.dispose());
    this.fxMats.forEach((m) => m.dispose());
  }
}
