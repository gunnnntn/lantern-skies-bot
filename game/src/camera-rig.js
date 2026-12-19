// Camera rig: smoothed chase with look-ahead, cockpit, and orbit side/top
// views for screenshots. The camera leads the turn instead of fighting it.
export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'chase'; // chase | cockpit | side | top
    this.smoothed = new THREE.Vector3(-460, 185, 700);
    this.shake = 0;
  }
  cycle() {
    const order = ['chase', 'cockpit', 'side', 'top'];
    this.mode = order[(order.indexOf(this.mode) + 1) % order.length];
    return this.mode;
  }
  update(plane, dt, cockpit) {
    const fwd = new THREE.Vector3(Math.sin(plane.heading), 0, -Math.cos(plane.heading));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    let target, look;
    if (this.mode === 'cockpit') {
      target = plane.pos.clone().add(new THREE.Vector3(0, 2.1, 0));
      look = target.clone().add(fwd.clone().multiplyScalar(120));
      look.y += Math.sin(plane.pitch) * 90;
      this.camera.position.copy(target);
      this.camera.lookAt(look);
      this.camera.rotation.z += -plane.bank * 0.85;
      cockpit.visible = true;
      cockpit.position.copy(this.camera.position);
      cockpit.quaternion.copy(this.camera.quaternion);
      return;
    }
    cockpit.visible = false;
    if (this.mode === 'side') {
      target = plane.pos.clone().add(right.clone().multiplyScalar(42)).add(new THREE.Vector3(0, 6, 0));
      look = plane.pos.clone().add(fwd.clone().multiplyScalar(6));
    } else if (this.mode === 'top') {
      target = plane.pos.clone().add(fwd.clone().multiplyScalar(-95)).add(new THREE.Vector3(0, 130, 0));
      look = plane.pos.clone().add(fwd.clone().multiplyScalar(160));
    } else {
      target = plane.pos.clone().add(fwd.clone().multiplyScalar(-34)).add(new THREE.Vector3(0, 11, 0));
      look = plane.pos.clone().add(fwd.clone().multiplyScalar(85));
      look.y += Math.sin(plane.pitch) * 30 - 2;
    }
    const k = this.mode === 'chase' ? 1 - Math.exp(-dt * 4.2) : 1;
    this.smoothed.lerp(target, k);
    this.camera.position.copy(this.smoothed);
    if (this.shake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-dt * 6);
    }
    this.camera.lookAt(look);
    if (this.mode === 'chase') this.camera.rotation.z += -plane.bank * 0.32;
  }
}
