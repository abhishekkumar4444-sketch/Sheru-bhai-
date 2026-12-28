import * as THREE from 'three';
import type { SheruCharacterRig } from './sheruModel';

export type CharacterAnimState = 'idle' | 'walk' | 'run' | 'jump' | 'sit' | 'sleep' | 'eat';

export interface AnimatorInput {
  dt: number;
  speedRatio: number; // 0 = standing, ~0.5 = walk, 1.0 = run
  isMoving: boolean;
  isRunning: boolean;
  isGrounded: boolean;
  velocityY: number;
  justLanded: boolean;
  poseOverride?: 'sit' | 'sleep' | null;
  isEating?: boolean;
}

/**
 * Reusable procedural animation state machine with smooth exponential cross-fading
 * across Idle, Walking, Running, Jumping, Sitting, and Sleeping states (zero snapping).
 */
export class CharacterAnimator {
  public state: CharacterAnimState = 'idle';

  private phase = 0;
  private idleTime = 0;
  private lastStepSign = 1;
  private landSquash = 0;

  public update(rig: SheruCharacterRig, input: AnimatorInput): { stepEvent: boolean } {
    const { dt, isMoving, isRunning, isGrounded, velocityY, justLanded, poseOverride } = input;

    // 1. Resolve logical animation state
    if (poseOverride === 'sleep') {
      this.state = 'sleep';
    } else if (poseOverride === 'sit') {
      this.state = 'sit';
    } else if (!isGrounded) {
      this.state = 'jump';
    } else if (isMoving && isRunning) {
      this.state = 'run';
    } else if (isMoving) {
      this.state = 'walk';
    } else {
      this.state = 'idle';
    }

    if (justLanded && !poseOverride) {
      this.landSquash = 0.16;
    } else {
      this.landSquash = THREE.MathUtils.damp(this.landSquash, 0, 12, dt);
    }

    // 2. Compute target pose based on state
    let bodyY = 0;
    let bodyLeanX = 0;
    let pelvisRollZ = 0;
    let pelvisTwistY = 0;
    let chestTwistY = 0;
    let chestScaleY = 1;
    let headPitchX = 0;
    let headTurnY = 0;
    let chainBounceX = 0;
    let tailYawY = 0;
    let tailPitchX = 0;

    let lArmX = 0;
    let rArmX = 0;
    let lArmZ = 0.08;
    let rArmZ = -0.08;
    let lElbowX = -0.14;
    let rElbowX = -0.14;

    let lLegX = 0;
    let rLegX = 0;
    let lKneeX = 0.04;
    let rKneeX = 0.04;

    let blendRate = 12;
    let stepEvent = false;

    if (this.state === 'sleep') {
      this.idleTime += dt;
      const breathe = Math.sin(this.idleTime * 1.15);
      // Lying flat on back atop the mattress with gentle slow breathing
      bodyY = 0.22;
      bodyLeanX = -Math.PI / 2;
      chestScaleY = 1 + breathe * 0.024;
      headPitchX = 0.06;
      headTurnY = 0.14 + Math.sin(this.idleTime * 0.35) * 0.05;
      lArmX = -0.12;
      rArmX = -0.12;
      lArmZ = 0.24;
      rArmZ = -0.24;
      lElbowX = -0.35;
      rElbowX = -0.35;
      lLegX = -0.04;
      rLegX = -0.08;
      lKneeX = 0.08;
      rKneeX = 0.12;
      tailYawY = Math.sin(this.idleTime * 0.7) * 0.14;
      tailPitchX = -0.18;
      blendRate = 9;
    } else if (this.state === 'sit') {
      this.idleTime += dt;
      const breathe = Math.sin(this.idleTime * 1.45);
      bodyY = -0.34 + breathe * 0.008;
      bodyLeanX = -0.06;
      chestScaleY = 1 + breathe * 0.014;
      headTurnY = Math.sin(this.idleTime * 0.55) * 0.12;
      headPitchX = 0.04;
      lArmX = -0.52;
      rArmX = -0.52;
      lArmZ = 0.16;
      rArmZ = -0.16;
      lElbowX = -0.58;
      rElbowX = -0.58;
      lLegX = -1.48;
      rLegX = -1.48;
      lKneeX = 1.46;
      rKneeX = 1.46;
      tailYawY = Math.sin(this.idleTime * 1.2) * 0.22;
      tailPitchX = -0.12;
      blendRate = 10;
    } else if (this.state === 'idle') {
      this.idleTime += dt;
      const breathe = Math.sin(this.idleTime * 1.9);
      const sway = Math.sin(this.idleTime * 0.65);
      const subtleLook = Math.sin(this.idleTime * 0.52) * 0.1;

      bodyY = breathe * 0.009;
      chestScaleY = 1 + breathe * 0.014;
      pelvisRollZ = sway * 0.022;
      chestTwistY = -sway * 0.025;
      headTurnY = subtleLook;
      headPitchX = -breathe * 0.015;
      lArmZ = 0.095 + breathe * 0.012;
      rArmZ = -0.095 - breathe * 0.012;
      lElbowX = -0.18;
      rElbowX = -0.18;
      lArmX = breathe * 0.02;
      rArmX = -breathe * 0.02;
      tailYawY = Math.sin(this.idleTime * 1.55) * 0.22;
      tailPitchX = breathe * 0.04;
      blendRate = 8;
    } else if (this.state === 'walk') {
      this.phase += dt * 7.8;
      const s = Math.sin(this.phase);
      const c = Math.cos(this.phase);

      bodyY = Math.abs(c) * 0.032;
      bodyLeanX = 0.038;
      pelvisRollZ = s * 0.035;
      pelvisTwistY = s * 0.075;
      chestTwistY = -s * 0.1;
      chainBounceX = Math.abs(s) * 0.07;

      lLegX = s * 0.48;
      rLegX = -s * 0.48;
      lKneeX = Math.max(0, -c) * 0.48 + 0.06;
      rKneeX = Math.max(0, c) * 0.48 + 0.06;

      lArmX = -s * 0.4;
      rArmX = s * 0.4;
      lArmZ = 0.08;
      rArmZ = -0.08;
      lElbowX = -0.22 - Math.max(0, -s) * 0.3;
      rElbowX = -0.22 - Math.max(0, s) * 0.3;
      tailYawY = -s * 0.26;
      tailPitchX = 0.08;

      const sign = s >= 0 ? 1 : -1;
      if (sign !== this.lastStepSign) {
        this.lastStepSign = sign;
        stepEvent = true;
      }
      blendRate = 12;
    } else if (this.state === 'run') {
      this.phase += dt * 13.0;
      const s = Math.sin(this.phase);
      const c = Math.cos(this.phase);

      bodyY = Math.abs(c) * 0.07;
      bodyLeanX = 0.16;
      pelvisRollZ = s * 0.04;
      pelvisTwistY = s * 0.11;
      chestTwistY = -s * 0.17;
      headPitchX = -0.11;
      chainBounceX = 0.18 + Math.abs(s) * 0.18;

      lLegX = s * 0.86;
      rLegX = -s * 0.86;
      lKneeX = Math.max(0, -c) * 0.92 + 0.15;
      rKneeX = Math.max(0, c) * 0.92 + 0.15;

      lArmX = -s * 0.84;
      rArmX = s * 0.84;
      lArmZ = 0.11;
      rArmZ = -0.11;
      lElbowX = -1.08 - Math.max(0, -s) * 0.22;
      rElbowX = -1.08 - Math.max(0, s) * 0.22;
      tailYawY = -s * 0.34;
      tailPitchX = 0.22;

      const sign = s >= 0 ? 1 : -1;
      if (sign !== this.lastStepSign) {
        this.lastStepSign = sign;
        stepEvent = true;
      }
      blendRate = 14;
    } else {
      const rising = velocityY > 0.5;
      bodyLeanX = rising ? 0.05 : 0.12;
      chestScaleY = rising ? 1.03 : 0.985;
      chainBounceX = rising ? -0.12 : 0.26;

      lLegX = rising ? -0.54 : -0.22;
      rLegX = rising ? 0.28 : -0.1;
      lKneeX = rising ? 0.74 : 0.46;
      rKneeX = rising ? 0.4 : 0.26;

      lArmX = rising ? -0.78 : -0.32;
      rArmX = rising ? -0.62 : -0.22;
      lArmZ = rising ? 0.3 : 0.4;
      rArmZ = rising ? -0.3 : -0.4;
      lElbowX = -0.52;
      rElbowX = -0.52;
      tailPitchX = rising ? -0.25 : 0.3;
      blendRate = 11;
    }

    // Gentle short eating overlay (raises right paw toward lion muzzle with a 2-bite bob)
    if (input.isEating && this.state !== 'sleep') {
      this.idleTime += dt;
      const chew = Math.sin(this.idleTime * 9.5);
      rArmX = -1.18 + chew * 0.14;
      rArmZ = -0.26;
      rElbowX = -1.32 + chew * 0.18;
      headPitchX += 0.12 - chew * 0.06;
    }

    const squashFactor = 1 - this.landSquash;
    const stretchXZ = 1 + this.landSquash * 0.35;

    rig.bodyPivot.position.y = THREE.MathUtils.damp(
      rig.bodyPivot.position.y,
      bodyY - this.landSquash * 0.18,
      16,
      dt,
    );
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, bodyLeanX, blendRate, dt);
    rig.bodyPivot.scale.set(
      THREE.MathUtils.damp(rig.bodyPivot.scale.x, stretchXZ, 16, dt),
      THREE.MathUtils.damp(rig.bodyPivot.scale.y, squashFactor * chestScaleY, 16, dt),
      THREE.MathUtils.damp(rig.bodyPivot.scale.z, stretchXZ, 16, dt),
    );

    rig.pelvis.rotation.z = THREE.MathUtils.damp(rig.pelvis.rotation.z, pelvisRollZ, blendRate, dt);
    rig.pelvis.rotation.y = THREE.MathUtils.damp(rig.pelvis.rotation.y, pelvisTwistY, blendRate, dt);
    rig.chest.rotation.y = THREE.MathUtils.damp(rig.chest.rotation.y, chestTwistY, blendRate, dt);
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, headPitchX, blendRate, dt);
    rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, headTurnY, 7, dt);
    rig.chainGroup.rotation.x = THREE.MathUtils.damp(rig.chainGroup.rotation.x, chainBounceX, 12, dt);

    rig.tail.rotation.y = THREE.MathUtils.damp(rig.tail.rotation.y, tailYawY, 9, dt);
    rig.tail.rotation.x = THREE.MathUtils.damp(rig.tail.rotation.x, tailPitchX, 9, dt);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, lArmX, blendRate, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, rArmX, blendRate, dt);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, lArmZ, blendRate, dt);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, rArmZ, blendRate, dt);
    rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, lElbowX, blendRate, dt);
    rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, rElbowX, blendRate, dt);

    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, lLegX, blendRate, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, rLegX, blendRate, dt);
    rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, lKneeX, blendRate, dt);
    rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, rKneeX, blendRate, dt);

    return { stepEvent };
  }

  /**
   * Poses Sheru Bhai naturally seated on the motorcycle holding the handlebars.
   */
  public applyRidingPose(rig: SheruCharacterRig, steerAngle: number, dt: number): void {
    const rate = 14;
    rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, -0.14, rate, dt);
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, 0.24, rate, dt);
    rig.bodyPivot.scale.set(1, 1, 1);

    rig.pelvis.rotation.z = THREE.MathUtils.damp(rig.pelvis.rotation.z, 0, rate, dt);
    rig.pelvis.rotation.y = THREE.MathUtils.damp(rig.pelvis.rotation.y, 0, rate, dt);
    rig.chest.rotation.y = THREE.MathUtils.damp(rig.chest.rotation.y, -steerAngle * 0.26, rate, dt);
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.19, rate, dt);
    rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, steerAngle * 0.42, rate, dt);
    rig.chainGroup.rotation.x = THREE.MathUtils.damp(rig.chainGroup.rotation.x, 0.1, rate, dt);
    rig.tail.rotation.x = THREE.MathUtils.damp(rig.tail.rotation.x, 0.2, rate, dt);
    rig.tail.rotation.y = THREE.MathUtils.damp(rig.tail.rotation.y, steerAngle * 0.25, rate, dt);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -1.06, rate, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.06, rate, dt);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.24, rate, dt);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.24, rate, dt);
    rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.44, rate, dt);
    rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.44, rate, dt);

    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -1.16, rate, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -1.16, rate, dt);
    rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, 1.36, rate, dt);
    rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, 1.36, rate, dt);
  }
}
