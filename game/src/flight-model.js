// Arcade flight model: throttle discipline, banked turns, stall and energy.
// Speed bleeds in climbs and hard banks; diving buys it back. That loop is the game.
export class FlightModel {
  constructor() { this.reset(); }
  reset() {
    this.pos = new THREE.Vector3(-420, 150, 620);
    this.heading = Math.atan2(420, -620); // toward the island, roughly north-east
    this.pitch = 0; this.bank = 0;
    this.speed = 58; this.throttle = 0.55;
    this.fuel = 100; this.hull = 100;
    this.verticalSpeed = 0; this.stalled = false; this.crashed = false; this.landed = false;
  }
  step(dt, input, groundHeight) {
    if (this.crashed) return;
    const authority = THREE.MathUtils.clamp(this.speed / 45, 0.25, 1.15);
    if (input.throttleUp) this.throttle = Math.min(1, this.throttle + dt * 0.45);
    if (input.throttleDown) this.throttle = Math.max(0, this.throttle - dt * 0.45);
    const targetBank = input.bank * 1.05 * authority;
    this.bank += (targetBank - this.bank) * Math.min(1, dt * 3.2);
    const targetPitch = input.pitch * 0.42 * authority;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 2.6);
    this.heading += Math.sin(this.bank) * dt * 0.85 * authority;
    const thrust = this.fuel > 0 ? this.throttle * 34 : 0;
    const drag = 0.0038 * this.speed * this.speed + Math.abs(this.bank) * 6.5;
    const gravityAlongPath = -Math.sin(this.pitch) * 26;
    this.speed = THREE.MathUtils.clamp(this.speed + (thrust - drag + gravityAlongPath) * dt, 0, 128);
    this.stalled = this.speed < 34 && !this.landed;
    if (this.stalled) this.pitch = Math.max(-0.55, this.pitch - dt * 0.7);
    if (input.brake) this.speed = Math.max(0, this.speed - dt * 26);
    this.fuel = Math.max(0, this.fuel - dt * (0.35 + this.throttle * 1.5));
    const vx = Math.sin(this.heading) * Math.cos(this.pitch) * this.speed;
    const vz = -Math.cos(this.heading) * Math.cos(this.pitch) * this.speed;
    this.verticalSpeed = Math.sin(this.pitch) * this.speed - (this.stalled ? 14 : 0);
    this.pos.x += vx * dt; this.pos.z += vz * dt; this.pos.y += this.verticalSpeed * dt;
    const ground = groundHeight(this.pos.x, this.pos.z);
    if (this.pos.y <= ground + 2.2) {
      const gentle = this.verticalSpeed > -7 && Math.abs(this.bank) < 0.35 && this.speed < 62;
      this.pos.y = ground + 2.2;
      if (gentle) { this.landed = true; this.speed = Math.max(0, this.speed - dt * 30); this.pitch *= 0.9; this.bank *= 0.9; }
      else if (!this.landed) { this.crashed = true; this.hull = Math.max(0, this.hull - 65); }
    } else this.landed = false;
    this.pos.y = Math.min(this.pos.y, 620);
  }
  get headingDeg() { return ((THREE.MathUtils.radToDeg(this.heading) % 360) + 360) % 360; }
  get speedKmh() { return Math.round(this.speed * 3.6); }
}
