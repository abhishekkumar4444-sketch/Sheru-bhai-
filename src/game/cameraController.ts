import * as THREE from 'three';
import type { CameraViewMode, ColliderBox } from './types';

export const MIN_CAMERA_ZOOM = 3.2;
export const MAX_CAMERA_ZOOM = 12.5;
const BASE_FOV = 58;
const SPRINT_FOV = 64.5;
const FOCUS_HEIGHT_OFFSET = 1.62;
const WALL_PADDING = 0.42;

const VIEW_MODE_DISTANCES: Record<CameraViewMode, number> = {
  near: 4.1,
  mid: 5.9,
  far: 8.8,
};

/**
 * Reusable ThirdPersonCameraController providing:
 * - Smooth damped orbit & follow
 * - Continuous zoom (pinch, wheel, +/- buttons, presets)
 * - Exact ray-vs-AABB slab collision preventing wall/building clipping
 * - Dynamic sprint FOV feedback & menu hero framing
 */
export class ThirdPersonCameraController {
  public yaw = 0;
  public pitch = 0.24;
  public viewMode: CameraViewMode = 'mid';

  private targetYaw = 0;
  private targetPitch = 0.24;
  private targetDistance = VIEW_MODE_DISTANCES.mid;
  private currentDistance = VIEW_MODE_DISTANCES.mid;
  private collisionDistance = VIEW_MODE_DISTANCES.mid;
  private smoothFocusY = 0;
  private menuOrbitAngle = 0.35;

  // Pre-allocated math helpers (zero per-frame allocations)
  private readonly _lookTarget = new THREE.Vector3();
  private readonly _desiredPos = new THREE.Vector3();
  private readonly _camPos = new THREE.Vector3(0, 3.2, 20);

  public snapBehindPlayer(px: number, py: number, pz: number, playerYaw: number, camera: THREE.PerspectiveCamera): void {
    const behindYaw = playerYaw + Math.PI;
    this.yaw = behindYaw;
    this.targetYaw = behindYaw;
    this.pitch = 0.24;
    this.targetPitch = 0.24;
    this.smoothFocusY = py;
    this.collisionDistance = this.targetDistance;
    this._lookTarget.set(px, py + FOCUS_HEIGHT_OFFSET, pz);
    this.computeOrbitPosition(this._lookTarget, this.targetDistance, this._camPos);
    camera.position.copy(this._camPos);
    camera.lookAt(this._lookTarget);
  }

  public setViewMode(mode: CameraViewMode): void {
    this.viewMode = mode;
    this.targetDistance = VIEW_MODE_DISTANCES[mode];
  }

  public adjustZoom(deltaMeters: number): void {
    this.targetDistance = THREE.MathUtils.clamp(
      this.targetDistance + deltaMeters,
      MIN_CAMERA_ZOOM,
      MAX_CAMERA_ZOOM,
    );
    // Keep preset indicator aligned with closest range
    if (this.targetDistance < 5.3) this.viewMode = 'near';
    else if (this.targetDistance < 7.8) this.viewMode = 'mid';
    else this.viewMode = 'far';
  }

  public setZoomDistance(distance: number): void {
    this.targetDistance = THREE.MathUtils.clamp(distance, MIN_CAMERA_ZOOM, MAX_CAMERA_ZOOM);
    if (this.targetDistance < 5.3) this.viewMode = 'near';
    else if (this.targetDistance < 7.8) this.viewMode = 'mid';
    else this.viewMode = 'far';
  }

  public getTargetDistance(): number {
    return this.targetDistance;
  }

  public recenterBehind(playerYaw: number): void {
    const behindYaw = playerYaw + Math.PI;
    let diff = behindYaw - this.targetYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.targetYaw += diff;
    this.targetPitch = 0.24;
  }

  public updateMenuHero(
    dt: number,
    px: number,
    py: number,
    pz: number,
    camera: THREE.PerspectiveCamera,
  ): void {
    this.menuOrbitAngle += dt * 0.24;
    const swingYaw = Math.sin(this.menuOrbitAngle) * 0.58;
    const heroDist = 4.25;
    this._desiredPos.set(
      px + Math.sin(swingYaw) * heroDist,
      py + 1.88 + Math.sin(this.menuOrbitAngle * 0.7) * 0.12,
      pz - Math.cos(swingYaw) * heroDist,
    );
    this._lookTarget.set(px, py + 1.18, pz);
    this._camPos.lerp(this._desiredPos, 1 - Math.exp(-4.5 * dt));
    camera.position.copy(this._camPos);
    camera.lookAt(this._lookTarget);

    camera.fov = THREE.MathUtils.damp(camera.fov, 46, 5, dt);
    camera.updateProjectionMatrix();
  }

  public updateFollow(
    dt: number,
    px: number,
    py: number,
    pz: number,
    isGrounded: boolean,
    isRunning: boolean,
    lookDeltaX: number,
    lookDeltaY: number,
    zoomDelta: number,
    colliders: ColliderBox[],
    camera: THREE.PerspectiveCamera,
  ): void {
    // Accumulate look & zoom inputs
    this.targetYaw -= lookDeltaX;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + lookDeltaY, 0.04, 0.94);

    if (Math.abs(zoomDelta) > 0.0001) {
      this.adjustZoom(zoomDelta);
    }

    // Smooth exponential damping for buttery camera motion
    this.yaw = THREE.MathUtils.damp(this.yaw, this.targetYaw, 15, dt);
    this.pitch = THREE.MathUtils.damp(this.pitch, this.targetPitch, 15, dt);
    this.currentDistance = THREE.MathUtils.damp(this.currentDistance, this.targetDistance, 9, dt);

    // Lag vertical focus slightly while airborne so jumps feel heroic & steady
    this.smoothFocusY = THREE.MathUtils.damp(
      this.smoothFocusY,
      py,
      isGrounded ? 10 : 4.2,
      dt,
    );

    this._lookTarget.set(px, this.smoothFocusY + FOCUS_HEIGHT_OFFSET, pz);

    // Exact ray-vs-AABB slab intersection against all buildings to eliminate clipping
    const maxSafeDist = this.computeSafeCameraDistance(
      this._lookTarget,
      this.currentDistance,
      colliders,
    );

    // Snap IN immediately when blocked by a wall; relax OUT smoothly when clear
    if (maxSafeDist < this.collisionDistance) {
      this.collisionDistance = maxSafeDist;
    } else {
      this.collisionDistance = THREE.MathUtils.damp(
        this.collisionDistance,
        maxSafeDist,
        7.5,
        dt,
      );
    }

    this.computeOrbitPosition(this._lookTarget, this.collisionDistance, this._desiredPos);

    this._camPos.x = THREE.MathUtils.damp(this._camPos.x, this._desiredPos.x, 12, dt);
    this._camPos.y = THREE.MathUtils.damp(this._camPos.y, this._desiredPos.y, 12, dt);
    this._camPos.z = THREE.MathUtils.damp(this._camPos.z, this._desiredPos.z, 12, dt);
    // Hard floor safeguard so camera never dips below street surface
    if (this._camPos.y < 0.72) this._camPos.y = 0.72;

    camera.position.copy(this._camPos);
    camera.lookAt(this._lookTarget);

    // Subtle sprint FOV widen for speed sensation
    const targetFov = isRunning ? SPRINT_FOV : BASE_FOV;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
      camera.updateProjectionMatrix();
    }
  }

  /**
   * Smooth third-person vehicle chase camera with gentle auto-align while driving,
   * free drag-orbit override, speed FOV boost, and wall-clipping prevention.
   */
  public updateVehicleFollow(
    dt: number,
    vx: number,
    vy: number,
    vz: number,
    vehicleYaw: number,
    forwardSpeed: number,
    isBike: boolean,
    lookDeltaX: number,
    lookDeltaY: number,
    zoomDelta: number,
    colliders: ColliderBox[],
    camera: THREE.PerspectiveCamera,
  ): void {
    const manualDrag = Math.abs(lookDeltaX) > 0.0005 || Math.abs(lookDeltaY) > 0.0005;

    this.targetYaw -= lookDeltaX;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + lookDeltaY, 0.08, 0.82);

    // Gently swing camera behind moving vehicle when user isn't actively dragging
    if (!manualDrag && forwardSpeed > 1.2) {
      const behindYaw = vehicleYaw + Math.PI;
      let diff = behindYaw - this.targetYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.targetYaw += diff * (1 - Math.exp(-3.6 * dt));
    }

    if (Math.abs(zoomDelta) > 0.0001) {
      this.adjustZoom(zoomDelta);
    }

    const baseChaseDist = Math.max(this.targetDistance, isBike ? 5.8 : 7.6);
    this.yaw = THREE.MathUtils.damp(this.yaw, this.targetYaw, 12, dt);
    this.pitch = THREE.MathUtils.damp(this.pitch, this.targetPitch, 12, dt);
    this.currentDistance = THREE.MathUtils.damp(this.currentDistance, baseChaseDist, 7, dt);

    this.smoothFocusY = THREE.MathUtils.damp(this.smoothFocusY, vy, 9, dt);
    this._lookTarget.set(vx, this.smoothFocusY + (isBike ? 1.55 : 1.75), vz);

    const maxSafeDist = this.computeSafeCameraDistance(
      this._lookTarget,
      this.currentDistance,
      colliders,
    );

    if (maxSafeDist < this.collisionDistance) {
      this.collisionDistance = maxSafeDist;
    } else {
      this.collisionDistance = THREE.MathUtils.damp(
        this.collisionDistance,
        maxSafeDist,
        7.5,
        dt,
      );
    }

    this.computeOrbitPosition(this._lookTarget, this.collisionDistance, this._desiredPos);
    this._camPos.x = THREE.MathUtils.damp(this._camPos.x, this._desiredPos.x, 12, dt);
    this._camPos.y = THREE.MathUtils.damp(this._camPos.y, this._desiredPos.y, 12, dt);
    this._camPos.z = THREE.MathUtils.damp(this._camPos.z, this._desiredPos.z, 12, dt);
    if (this._camPos.y < 1.1) this._camPos.y = 1.1;

    camera.position.copy(this._camPos);
    camera.lookAt(this._lookTarget);

    // Dynamic FOV widens smoothly with driving speed
    const speedRatio = Math.min(1, Math.abs(forwardSpeed) / 24);
    const targetFov = BASE_FOV + speedRatio * 12;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
      camera.updateProjectionMatrix();
    }
  }

  private computeOrbitPosition(target: THREE.Vector3, dist: number, out: THREE.Vector3): void {
    const cosP = Math.cos(this.pitch);
    const dirX = Math.sin(this.yaw) * cosP;
    const dirY = Math.sin(this.pitch);
    const dirZ = Math.cos(this.yaw) * cosP;

    out.set(
      target.x + dirX * dist,
      Math.max(0.75, target.y + dirY * dist),
      target.z + dirZ * dist,
    );
  }

  /**
   * Exact ray-vs-AABB slab intersection from player look target along the camera boom.
   * Zero allocations, O(N) over building colliders — blazing fast on low-end Android.
   */
  private computeSafeCameraDistance(
    origin: THREE.Vector3,
    desiredDist: number,
    colliders: ColliderBox[],
  ): number {
    const cosP = Math.cos(this.pitch);
    const dx = Math.sin(this.yaw) * cosP;
    const dy = Math.sin(this.pitch);
    const dz = Math.cos(this.yaw) * cosP;

    let closest = desiredDist;

    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (b.kind !== 'building') continue;

      const minX = b.minX - WALL_PADDING;
      const maxX = b.maxX + WALL_PADDING;
      const minY = -0.5;
      const maxY = b.maxY + WALL_PADDING;
      const minZ = b.minZ - WALL_PADDING;
      const maxZ = b.maxZ + WALL_PADDING;

      // Slab method along X, Y, Z
      let tmin = 0;
      let tmax = closest;

      if (Math.abs(dx) < 1e-6) {
        if (origin.x < minX || origin.x > maxX) continue;
      } else {
        const inv = 1 / dx;
        let t1 = (minX - origin.x) * inv;
        let t2 = (maxX - origin.x) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (Math.abs(dy) < 1e-6) {
        if (origin.y < minY || origin.y > maxY) continue;
      } else {
        const inv = 1 / dy;
        let t1 = (minY - origin.y) * inv;
        let t2 = (maxY - origin.y) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (Math.abs(dz) < 1e-6) {
        if (origin.z < minZ || origin.z > maxZ) continue;
      } else {
        const inv = 1 / dz;
        let t1 = (minZ - origin.z) * inv;
        let t2 = (maxZ - origin.z) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (tmin > 0 && tmin < closest) {
        closest = tmin;
      }
    }

    return Math.max(1.85, closest);
  }
}
