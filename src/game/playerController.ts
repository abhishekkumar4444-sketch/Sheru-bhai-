import * as THREE from 'three';
import { CharacterAnimator, type CharacterAnimState } from './character/animator';
import {
  tryLoadGltfSheruCharacter,
  type GltfSheruCharacter,
} from './character/gltfSheruLoader';
import {
  buildSheruCharacterRig,
  type CharacterTextureBundle,
  type SheruCharacterRig,
} from './character/sheruModel';
import type { ResolvedCustomizationLoadout } from './customization/CustomizationManager';
import type { ColliderBox, InputState, OutfitPalette } from './types';
import { PLAYABLE_HALF_SIZE } from './worldBuilder';

const PLAYER_RADIUS = 0.5;
const WALK_SPEED = 5.6;
const RUN_SPEED = 11.2;
const GROUND_ACCEL = 38;
const GROUND_DECEL = 32;
const AIR_ACCEL = 13;
const AIR_DECEL = 3.5;
const JUMP_SPEED = 8.1;
const GRAVITY = 21.8;
const COYOTE_TIME = 0.12;
const JUMP_BUFFER_TIME = 0.14;

export interface PlayerUpdateResult {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  isMoving: boolean;
  isRunning: boolean;
  isGrounded: boolean;
  animState: CharacterAnimState;
  stepEvent: boolean;
  jumpedEvent: boolean;
  landedEvent: boolean;
}

/**
 * Dedicated PlayerController with true 2D velocity acceleration/deceleration,
 * smooth direction-based rotation, coyote-time jumping, gravity, anti-fall-through
 * ground safety, and multi-pass sliding collision detection against buildings & obstacles.
 */
export class PlayerController {
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3(0, 0, 14);
  public yaw = Math.PI; // Facing North toward Sheru Chowk
  public speed = 0;

  private readonly contactShadow: THREE.Mesh;
  private proceduralRig: SheruCharacterRig | null;
  private gltfCharacter: GltfSheruCharacter | null = null;
  private readonly animator = new CharacterAnimator();
  private activeOutfit: OutfitPalette | null = null;
  private activeCustomization: ResolvedCustomizationLoadout | null = null;
  private maxAnisotropy = 4;
  private disposed = false;

  private velX = 0;
  private velZ = 0;
  private velY = 0;
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private activePose: 'none' | 'sit' | 'sleep' = 'none';
  private eatTimer = 0;

  constructor(
    textures: THREE.Texture | CharacterTextureBundle,
    options?: { maxAnisotropy?: number },
  ) {
    this.group.name = 'sheru_player_root';

    const procedural = buildSheruCharacterRig(textures);
    this.proceduralRig = procedural;
    this.contactShadow = procedural.contactShadow;

    // Detach contact shadow from temporary rig so it persists cleanly when a GLB replaces the body
    procedural.root.remove(this.contactShadow);
    this.group.add(this.contactShadow);
    this.group.add(procedural.root);

    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;

    // Attempt to upgrade seamlessly to a locally bundled rigged GLB/glTF model if present
    this.maxAnisotropy = options?.maxAnisotropy ?? 4;
    void this.loadExternalGltfIfAvailable(this.maxAnisotropy);
  }

  private async loadExternalGltfIfAvailable(maxAnisotropy: number): Promise<void> {
    const loaded = await tryLoadGltfSheruCharacter(maxAnisotropy);
    if (!loaded) return;
    if (this.disposed) {
      loaded.dispose();
      return;
    }

    if (this.proceduralRig) {
      this.group.remove(this.proceduralRig.root);
      this.proceduralRig.dispose();
      this.proceduralRig = null;
    }

    this.gltfCharacter = loaded;
    this.group.add(loaded.root);
    if (this.activeCustomization) {
      loaded.applyCustomization(this.activeCustomization, maxAnisotropy);
    } else if (this.activeOutfit) {
      loaded.applyOutfit(this.activeOutfit);
    }
  }

  public isUsingGltfModel(): boolean {
    return this.gltfCharacter !== null;
  }

  public getAnimState(): CharacterAnimState {
    return this.animator.state;
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
    this.contactShadow.visible = visible;
  }

  public applyOutfit(palette: OutfitPalette): void {
    this.activeOutfit = palette;
    this.activeCustomization = null;
    if (this.gltfCharacter) {
      this.gltfCharacter.applyOutfit(palette);
    } else if (this.proceduralRig) {
      this.proceduralRig.applyOutfit(palette);
    }
  }

  public applyCustomization(loadout: ResolvedCustomizationLoadout): void {
    this.activeCustomization = loadout;
    if (this.gltfCharacter) {
      this.gltfCharacter.applyCustomization(loadout, this.maxAnisotropy);
    } else if (this.proceduralRig) {
      this.proceduralRig.applyCustomization(loadout, this.maxAnisotropy);
    }
  }

  public getActivePose(): 'none' | 'sit' | 'sleep' {
    return this.activePose;
  }

  public triggerEatAnimation(durationSec = 1.4): void {
    this.eatTimer = Math.max(this.eatTimer, durationSec);
  }

  public isEating(): boolean {
    return this.eatTimer > 0;
  }

  public startPose(
    pose: 'sit' | 'sleep',
    x: number,
    y: number,
    z: number,
    yaw: number,
  ): void {
    this.activePose = pose;
    this.position.set(x, y, z);
    this.yaw = yaw;
    this.velX = 0;
    this.velZ = 0;
    this.velY = 0;
    this.speed = 0;
    this.isGrounded = true;
    this.group.visible = true;
    this.contactShadow.visible = false;
    this.group.position.copy(this.position);
    this.group.rotation.set(0, this.yaw, 0);
  }

  public clearPose(returnX: number, returnY: number, returnZ: number, returnYaw: number): void {
    this.activePose = 'none';
    this.setPositionImmediate(returnX, returnY, returnZ, returnYaw);
  }

  public setPositionImmediate(x: number, y: number, z: number, yaw: number): void {
    this.activePose = 'none';
    this.position.set(x, y, z);
    this.yaw = yaw;
    this.velX = 0;
    this.velZ = 0;
    this.velY = 0;
    this.speed = 0;
    this.isGrounded = true;
    this.group.visible = true;
    this.contactShadow.visible = true;
    this.group.position.copy(this.position);
    this.group.rotation.set(0, this.yaw, 0);
  }

  /**
   * Seats Sheru Bhai directly on top of the motorcycle saddle while riding.
   */
  public syncToBikeRider(
    bikePos: THREE.Vector3,
    bikeYaw: number,
    bikeRoll: number,
    steerAngle: number,
    dt: number,
  ): void {
    this.group.visible = true;
    this.contactShadow.visible = false;

    const fwdX = Math.sin(bikeYaw);
    const fwdZ = Math.cos(bikeYaw);
    // Sit slightly behind tank center
    this.position.set(bikePos.x - fwdX * 0.34, bikePos.y + 0.14, bikePos.z - fwdZ * 0.34);
    this.yaw = bikeYaw;

    this.group.position.copy(this.position);
    this.group.rotation.order = 'YXZ';
    this.group.rotation.set(0, bikeYaw, bikeRoll);
    if (this.gltfCharacter) {
      this.gltfCharacter.applyRidingPose(dt);
    } else if (this.proceduralRig) {
      this.animator.applyRidingPose(this.proceduralRig, steerAngle, dt);
    }
  }

  public reset(): void {
    this.activePose = 'none';
    this.position.set(0, 0, 14);
    this.yaw = Math.PI;
    this.velX = 0;
    this.velZ = 0;
    this.velY = 0;
    this.speed = 0;
    this.isGrounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.group.visible = true;
    this.contactShadow.visible = true;
    this.group.position.copy(this.position);
    this.group.rotation.set(0, this.yaw, 0);
  }

  public update(
    dt: number,
    input: InputState,
    cameraYaw: number,
    colliders: ColliderBox[],
    groundHeightAt: (x: number, z: number) => number,
    options?: { canSprint?: boolean; lowHunger?: boolean },
  ): PlayerUpdateResult {
    if (this.eatTimer > 0) {
      this.eatTimer = Math.max(0, this.eatTimer - dt);
    }
    const eatingNow = this.eatTimer > 0;

    // When sitting on a sofa/chair or sleeping on a bed, freeze walk/jump input & hold pose animation
    if (this.activePose !== 'none') {
      const poseState: CharacterAnimState = this.activePose;
      if (this.gltfCharacter) {
        this.animator.state = poseState;
        this.gltfCharacter.updateAnimation(dt, poseState, 0, true);
      } else if (this.proceduralRig) {
        this.animator.update(this.proceduralRig, {
          dt,
          speedRatio: 0,
          isMoving: false,
          isRunning: false,
          isGrounded: true,
          velocityY: 0,
          justLanded: false,
          poseOverride: this.activePose,
          isEating: eatingNow,
        });
      }
      this.group.position.copy(this.position);
      this.group.rotation.y = this.yaw;
      return {
        x: this.position.x,
        y: this.position.y,
        z: this.position.z,
        yaw: this.yaw,
        speed: 0,
        isMoving: false,
        isRunning: false,
        isGrounded: true,
        animState: poseState,
        stepEvent: false,
        jumpedEvent: false,
        landedEvent: false,
      };
    }

    // Frame-rate independent horizontal camera-relative input direction
    const inputLen = Math.hypot(input.moveX, input.moveY);
    const clampedLen = Math.min(1, inputLen);
    const nx = inputLen > 0.001 ? (input.moveX / inputLen) * clampedLen : 0;
    const ny = inputLen > 0.001 ? (input.moveY / inputLen) * clampedLen : 0;

    const fwdX = -Math.sin(cameraYaw);
    const fwdZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);

    const wishDirX = fwdX * ny + rightX * nx;
    const wishDirZ = fwdZ * ny + rightZ * nx;
    const hasMoveInput = clampedLen > 0.05;
    const sprintAllowed = options?.canSprint !== false;
    const isRunning = hasMoveInput && input.running && sprintAllowed;

    const hungerSpeedFactor = options?.lowHunger ? 0.9 : 1.0;
    const targetMaxSpeed = (isRunning ? RUN_SPEED : WALK_SPEED) * hungerSpeedFactor;
    const targetVelX = hasMoveInput ? wishDirX * targetMaxSpeed : 0;
    const targetVelZ = hasMoveInput ? wishDirZ * targetMaxSpeed : 0;

    // True acceleration & deceleration with separate ground/air control
    const accel = this.isGrounded
      ? hasMoveInput
        ? GROUND_ACCEL
        : GROUND_DECEL
      : hasMoveInput
        ? AIR_ACCEL
        : AIR_DECEL;

    const deltaVx = targetVelX - this.velX;
    const deltaVz = targetVelZ - this.velZ;
    const deltaMag = Math.hypot(deltaVx, deltaVz);
    const maxStep = accel * dt;

    if (deltaMag <= maxStep || deltaMag < 0.0001) {
      this.velX = targetVelX;
      this.velZ = targetVelZ;
    } else {
      const inv = maxStep / deltaMag;
      this.velX += deltaVx * inv;
      this.velZ += deltaVz * inv;
    }

    // Apply horizontal motion & resolve sliding collisions against buildings/obstacles
    const preX = this.position.x;
    const preZ = this.position.z;
    this.position.x += this.velX * dt;
    this.position.z += this.velZ * dt;

    const hitWall = this.resolveCollisions(colliders);
    if (hitWall) {
      // Trim velocity into blocked wall normal so speed readout reflects real motion
      const actualVx = (this.position.x - preX) / Math.max(dt, 0.0001);
      const actualVz = (this.position.z - preZ) / Math.max(dt, 0.0001);
      this.velX = THREE.MathUtils.lerp(this.velX, actualVx, 0.55);
      this.velZ = THREE.MathUtils.lerp(this.velZ, actualVz, 0.55);
    }

    this.speed = Math.hypot(this.velX, this.velZ);
    const isMoving = this.speed > 0.35;

    // Smooth character rotation toward joystick/travel direction
    if (hasMoveInput) {
      const targetYaw = Math.atan2(wishDirX, wishDirZ);
      let angleDiff = targetYaw - this.yaw;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      this.yaw += angleDiff * (1 - Math.exp(-14 * dt));
    }

    // Jump buffering & coyote time for crisp Android touch feel
    if (input.jumpQueued) {
      this.jumpBufferTimer = JUMP_BUFFER_TIME;
    } else if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.isGrounded) {
      this.coyoteTimer = COYOTE_TIME;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    let jumpedEvent = false;
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.velY = JUMP_SPEED;
      this.isGrounded = false;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      jumpedEvent = true;
    }

    // Gravity + strict anti-fall-through ground clamp
    const groundY = Math.max(0, groundHeightAt(this.position.x, this.position.z));
    let landedEvent = false;

    if (!this.isGrounded || this.position.y > groundY + 0.04) {
      this.isGrounded = false;
      this.velY -= GRAVITY * dt;
      this.position.y += this.velY * dt;
      if (this.position.y <= groundY) {
        this.position.y = groundY;
        landedEvent = this.velY < -2.4;
        this.velY = 0;
        this.isGrounded = true;
      }
    } else {
      // Smooth sidewalk curb / roundabout plaza step-up
      this.position.y = THREE.MathUtils.damp(this.position.y, groundY, 20, dt);
    }

    // Hard failsafe floor guarantee
    if (!Number.isFinite(this.position.y) || this.position.y < 0) {
      this.position.y = 0;
      this.velY = 0;
      this.isGrounded = true;
    }

    // Drive animation via GLTF AnimationMixer (when real GLB is loaded) or temporary procedural rig
    const isRunningNow = isMoving && this.speed > WALK_SPEED + 1.1;
    const nextState: CharacterAnimState = !this.isGrounded
      ? 'jump'
      : isRunningNow
        ? 'run'
        : isMoving
          ? 'walk'
          : 'idle';
    const speedRatio = Math.min(1, this.speed / RUN_SPEED);

    let stepEvent = false;
    if (this.gltfCharacter) {
      this.animator.state = nextState;
      const gltfAnim = this.gltfCharacter.updateAnimation(
        dt,
        nextState,
        speedRatio,
        this.isGrounded,
      );
      stepEvent = gltfAnim.stepEvent;
    } else if (this.proceduralRig) {
      const animResult = this.animator.update(this.proceduralRig, {
        dt,
        speedRatio,
        isMoving,
        isRunning: isRunningNow,
        isGrounded: this.isGrounded,
        velocityY: this.velY,
        justLanded: landedEvent,
        isEating: eatingNow,
      });
      stepEvent = animResult.stepEvent;
    }

    // Keep contact shadow flush on the ground below Sheru Bhai
    const heightAboveGround = Math.max(0, this.position.y - groundY);
    this.contactShadow.position.y = 0.024 - heightAboveGround;
    const shadowScale = Math.max(0.5, 1 - heightAboveGround * 0.14);
    this.contactShadow.scale.set(shadowScale, shadowScale, 1);

    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;

    return {
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      yaw: this.yaw,
      speed: this.speed,
      isMoving,
      isRunning: isMoving && this.speed > WALK_SPEED + 1.1,
      isGrounded: this.isGrounded,
      animState: this.animator.state,
      stepEvent,
      jumpedEvent,
      landedEvent,
    };
  }

  private resolveCollisions(colliders: ColliderBox[]): boolean {
    let collided = false;
    const maxBound = PLAYABLE_HALF_SIZE - PLAYER_RADIUS - 0.35;
    if (this.position.x < -maxBound) {
      this.position.x = -maxBound;
      collided = true;
    } else if (this.position.x > maxBound) {
      this.position.x = maxBound;
      collided = true;
    }
    if (this.position.z < -maxBound) {
      this.position.z = -maxBound;
      collided = true;
    } else if (this.position.z > maxBound) {
      this.position.z = maxBound;
      collided = true;
    }

    // 3 relaxation passes guarantee clean sliding even inside tight building corners
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < colliders.length; i++) {
        const box = colliders[i];
        if (this.position.y >= box.maxY) continue;

        const closestX = THREE.MathUtils.clamp(this.position.x, box.minX, box.maxX);
        const closestZ = THREE.MathUtils.clamp(this.position.z, box.minZ, box.maxZ);
        const dx = this.position.x - closestX;
        const dz = this.position.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
          collided = true;
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const push = PLAYER_RADIUS - dist;
            this.position.x += (dx / dist) * push;
            this.position.z += (dz / dist) * push;
          } else {
            const dLeft = Math.abs(this.position.x - box.minX);
            const dRight = Math.abs(box.maxX - this.position.x);
            const dTop = Math.abs(this.position.z - box.minZ);
            const dBottom = Math.abs(box.maxZ - this.position.z);
            const minD = Math.min(dLeft, dRight, dTop, dBottom);
            if (minD === dLeft) this.position.x = box.minX - PLAYER_RADIUS;
            else if (minD === dRight) this.position.x = box.maxX + PLAYER_RADIUS;
            else if (minD === dTop) this.position.z = box.minZ - PLAYER_RADIUS;
            else this.position.z = box.maxZ + PLAYER_RADIUS;
          }
        }
      }
    }

    return collided;
  }

  public dispose(): void {
    this.disposed = true;
    this.contactShadow.geometry.dispose();
    (this.contactShadow.material as THREE.Material).dispose();
    if (this.gltfCharacter) {
      this.gltfCharacter.dispose();
      this.gltfCharacter = null;
    }
    if (this.proceduralRig) {
      this.proceduralRig.dispose();
      this.proceduralRig = null;
    }
  }
}
