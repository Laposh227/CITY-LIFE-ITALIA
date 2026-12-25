const WALK_SPEED = 4.2;
const SPRINT_SPEED = 7.2;
const CAMERA_DISTANCE = 6.5;
const MIN_PITCH = -0.15;
const MAX_PITCH = 0.82;

export class CameraController {
  constructor(camera, player) {
    this.camera = camera;
    this.player = player;
    this.yaw = 0;
    this.pitch = 0.27;
    this.lookSensitivity = 2.2;
    this.vehicleMode = false;
  }

  setVehicleMode(enabled) {
    this.vehicleMode = enabled;
    this.pitch = enabled ? 0.19 : 0.27;
  }

  rotate(horizontal, vertical, deltaSeconds) {
    this.yaw += horizontal * this.lookSensitivity * deltaSeconds;
    this.pitch = Math.max(
      MIN_PITCH,
      Math.min(MAX_PITCH, this.pitch + vertical * this.lookSensitivity * deltaSeconds),
    );
  }

  update(deltaSeconds, moveX, moveY, sprinting, canMoveTo) {
    const length = Math.hypot(moveX, moveY);
    if (length > 1) {
      moveX /= length;
      moveY /= length;
    }

    if (length > 0.01) {
      const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;
      const sinYaw = Math.sin(this.yaw);
      const cosYaw = Math.cos(this.yaw);
      const worldX = moveX * cosYaw + moveY * sinYaw;
      const worldZ = moveX * sinYaw - moveY * cosYaw;
      const nextX = this.player.position.x + worldX * speed * deltaSeconds;
      const nextZ = this.player.position.z + worldZ * speed * deltaSeconds;

      if (canMoveTo(nextX, nextZ)) {
        this.player.position.x = nextX;
        this.player.position.z = nextZ;
      } else if (canMoveTo(nextX, this.player.position.z)) {
        this.player.position.x = nextX;
      } else if (canMoveTo(this.player.position.x, nextZ)) {
        this.player.position.z = nextZ;
      }
    }

    const target = this.player.position.clone();
    target.y += this.vehicleMode ? 1.55 : 1.15;
    const distance = this.vehicleMode ? CAMERA_DISTANCE * 1.65 : CAMERA_DISTANCE;
    const horizontalDistance = distance * Math.cos(this.pitch);
    this.camera.position.set(
      target.x + Math.sin(this.yaw) * horizontalDistance,
      target.y + distance * Math.sin(this.pitch) + (this.vehicleMode ? 1.6 : 1.1),
      target.z + Math.cos(this.yaw) * horizontalDistance,
    );
    this.camera.lookAt(target);
  }

  reset() {
    this.yaw = 0;
    this.pitch = 0.27;
  }
}
