import * as THREE from 'three';
import type { SheruCharacterRig } from './sheruModel';

export type CharacterAnimState = 'idle' | 'walk' | 'run' | 'jump';

export interface AnimatorInput {
  dt: number;
  speedRatio: number; // 0 = standing, ~0.5 = walk, 1.0 = run
  isMoving: boolean;
  isRunning: boolean;
  isGrounded: boolean;
  velocityY: number;
  justLanded: boolean;
}

/**
 * Reusable procedural animation state machine with smooth exponential cross-fading
 * across Idle, Walking, Running, and Jumping states (zero snapping).
 */
export class CharacterAnimator {
  public state: CharacterAnimState = 'idle';

  private phase = 0;
  private idleTime = 0;
  private lastStepSign = 1;
  private landSquash = 0;

  // Target joint pose values evaluated each tick and damped smoothly onto the rig
  public update(rig: SheruCharacterRig, input: AnimatorInput): { stepEvent: boolean } {
    const { dt, isMoving, isRunning, isGrounded, velocityY, justLanded } = input;

    // 1. Resolve logical animation state
    if (!isGrounded) {
      this.state = 'jump';
    } else if (isMoving && isRunning) {
      this.state = 'run';
    } else if (isMoving) {
      this.state = 'walk';
    } else {
      this.state = 'idle';
    }

    if (justLanded) {
      this.landSquash = 0.16;
    } else {
      this.landSquash = THREE.MathUtils.damp(this.landSquash, 0, 12, dt);
    }

    // 2. Compute target pose based on state
    let bodyY = 0;
    let bodyLeanX = 0;
    let chestTwistY = 0;
    let chestScaleY = 1;
    let headPitchX = 0;
    let headTurnY = 0;
    let chainBounceX = 0;

    let lArmX = 0;
    let rArmX = 0;
    let lArmZ = 0.1;
    let rArmZ = -0.1;
    let lElbowX = -0.12;
    let rElbowX = -0.12;

    let lLegX = 0;
    let rLegX = 0;
    let lKneeX = 0;
    let rKneeX = 0;

    let blendRate = 12;
    let stepEvent = false;

    if (this.state === 'idle') {
      this.idleTime += dt;
      const breathe = Math.sin(this.idleTime * 2.1);
      const subtleLook = Math.sin(this.idleTime * 0.72) * 0.08;

      bodyY = breathe * 0.014;
      chestScaleY = 1 + breathe * 0.018;
      headTurnY = subtleLook;
      headPitchX = -breathe * 0.02;
      // Confident slightly wide heroic stance
      lArmZ = 0.13 + breathe * 0.018;
      rArmZ = -0.13 - breathe * 0.018;
      lElbowX = -0.16;
      rElbowX = -0.16;
      lArmX = breathe * 0.025;
      rArmX = -breathe * 0.025;
      blendRate = 9;
    } else if (this.state === 'walk') {
      this.phase += dt * 8.4;
      const s = Math.sin(this.phase);
      const c = Math.cos(this.phase);

      bodyY = Math.abs(c) * 0.04;
      bodyLeanX = 0.045;
      chestTwistY = -s * 0.09;
      chainBounceX = Math.abs(s) * 0.09;

      lLegX = s * 0.52;
      rLegX = -s * 0.52;
      // Natural knee bend only when leg swings backward/passing
      lKneeX = Math.max(0, -c) * 0.52 + 0.05;
      rKneeX = Math.max(0, c) * 0.52 + 0.05;

      lArmX = -s * 0.44;
      rArmX = s * 0.44;
      lArmZ = 0.11;
      rArmZ = -0.11;
      lElbowX = -0.22 - Math.max(0, -s) * 0.28;
      rElbowX = -0.22 - Math.max(0, s) * 0.28;

      const sign = s >= 0 ? 1 : -1;
      if (sign !== this.lastStepSign) {
        this.lastStepSign = sign;
        stepEvent = true;
      }
      blendRate = 12;
    } else if (this.state === 'run') {
      this.phase += dt * 13.6;
      const s = Math.sin(this.phase);
      const c = Math.cos(this.phase);

      bodyY = Math.abs(c) * 0.085;
      bodyLeanX = 0.18;
      chestTwistY = -s * 0.16;
      headPitchX = -0.12; // Eyes stay level forward while sprinting
      chainBounceX = 0.2 + Math.abs(s) * 0.22;

      lLegX = s * 0.92;
      rLegX = -s * 0.92;
      lKneeX = Math.max(0, -c) * 0.96 + 0.14;
      rKneeX = Math.max(0, c) * 0.96 + 0.14;

      lArmX = -s * 0.88;
      rArmX = s * 0.88;
      lArmZ = 0.14;
      rArmZ = -0.14;
      // Athletic bent elbows pumping forward
      lElbowX = -1.05 - Math.max(0, -s) * 0.2;
      rElbowX = -1.05 - Math.max(0, s) * 0.2;

      const sign = s >= 0 ? 1 : -1;
      if (sign !== this.lastStepSign) {
        this.lastStepSign = sign;
        stepEvent = true;
      }
      blendRate = 14;
    } else {
      // Jumping: distinguish upward launch vs descending anticipation
      const rising = velocityY > 0.5;
      bodyLeanX = rising ? 0.06 : 0.12;
      chestScaleY = rising ? 1.04 : 0.98;
      chainBounceX = rising ? -0.15 : 0.32;

      // Dynamic heroic tuck
      lLegX = rising ? -0.58 : -0.25;
      rLegX = rising ? 0.32 : -0.12;
      lKneeX = rising ? 0.78 : 0.52;
      rKneeX = rising ? 0.42 : 0.28;

      lArmX = rising ? -0.82 : -0.35;
      rArmX = rising ? -0.68 : -0.25;
      lArmZ = rising ? 0.35 : 0.45;
      rArmZ = rising ? -0.35 : -0.45;
      lElbowX = -0.55;
      rElbowX = -0.55;
      blendRate = 11;
    }

    // Apply soft landing compression bounce smoothly
    const squashFactor = 1 - this.landSquash;
    const stretchXZ = 1 + this.landSquash * 0.45;

    rig.bodyPivot.position.y = THREE.MathUtils.damp(
      rig.bodyPivot.position.y,
      bodyY - this.landSquash * 0.22,
      16,
      dt,
    );
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, bodyLeanX, blendRate, dt);
    rig.bodyPivot.scale.set(
      THREE.MathUtils.damp(rig.bodyPivot.scale.x, stretchXZ, 16, dt),
      THREE.MathUtils.damp(rig.bodyPivot.scale.y, squashFactor * chestScaleY, 16, dt),
      THREE.MathUtils.damp(rig.bodyPivot.scale.z, stretchXZ, 16, dt),
    );

    rig.chest.rotation.y = THREE.MathUtils.damp(rig.chest.rotation.y, chestTwistY, blendRate, dt);
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, headPitchX, blendRate, dt);
    rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, headTurnY, 7, dt);
    rig.chainGroup.rotation.x = THREE.MathUtils.damp(rig.chainGroup.rotation.x, chainBounceX, 12, dt);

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

    rig.chest.rotation.y = THREE.MathUtils.damp(rig.chest.rotation.y, -steerAngle * 0.28, rate, dt);
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.2, rate, dt);
    rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, steerAngle * 0.45, rate, dt);
    rig.chainGroup.rotation.x = THREE.MathUtils.damp(rig.chainGroup.rotation.x, 0.12, rate, dt);

    // Arms reaching forward onto handlebars
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -1.08, rate, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.08, rate, dt);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.26, rate, dt);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.26, rate, dt);
    rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.45, rate, dt);
    rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.45, rate, dt);

    // Knees bent straddling fuel tank / pegs
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -1.18, rate, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -1.18, rate, dt);
    rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, 1.38, rate, dt);
    rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, 1.38, rate, dt);
  }
}
