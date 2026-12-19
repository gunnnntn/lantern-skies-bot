// Sortie structure: a chain of lantern rings over the archipelago, then a
// runway landing. Each ring pays more the cleaner and faster you thread it.
import { RUNWAY } from './terrain.js';

export const RING_COURSE = [
  { pos: [-260, 185, 300], name: 'Ring 1 — South Gate' },
  { pos: [-90, 230, 60], name: 'Ring 2 — Village Climb' },
  { pos: [190, 265, -160], name: 'Ring 3 — Summit Shoulder' },
  { pos: [420, 210, 90], name: 'Ring 4 — East Islet' },
  { pos: [210, 150, 430], name: 'Ring 5 — Harbour Turn' },
];

export class Missions {
  constructor(scene) {
    this.index = 0; this.score = 0; this.done = false; this.landed = false;
    this.rings = RING_COURSE.map((r, i) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(26, 1.7, 12, 42),
        new THREE.MeshBasicMaterial({ color: 0x8a93a0, transparent: true, opacity: 0.55 }));
      ring.position.set(...r.pos);
      const next = RING_COURSE[i + 1]?.pos ?? [RUNWAY.x, 60, RUNWAY.z];
      ring.lookAt(next[0], next[1], next[2]);
      const glow = new THREE.Mesh(new THREE.TorusGeometry(26, 3.4, 12, 42),
        new THREE.MeshBasicMaterial({ color: 0xffc95e, transparent: true, opacity: 0.16 }));
      glow.position.copy(ring.position); glow.quaternion.copy(ring.quaternion);
      scene.add(ring, glow);
      return { mesh: ring, glow, name: r.name, pos: new THREE.Vector3(...r.pos) };
    });
    this.refresh();
  }
  refresh() {
    this.rings.forEach((r, i) => {
      const active = i === this.index, passed = i < this.index;
      r.mesh.material.color.set(active ? 0xffc95e : passed ? 0x3ddc84 : 0x8a93a0);
      r.mesh.material.opacity = active ? 1 : 0.5;
      r.glow.visible = active;
    });
  }
  get objectiveText() {
    if (this.landed) return 'Sortie complete — lanterns delivered. Press R to fly again.';
    if (this.index < this.rings.length) {
      const r = this.rings[this.index];
      return `${r.name}: thread the golden ring. Watch fuel — full throttle drinks it.`;
    }
    return 'Final approach: line up with the lit runway, slow under 220 km/h, touch down gently.';
  }
  update(plane, dt, onEvent) {
    const active = this.rings[this.index];
    if (active) {
      active.mesh.rotation.z += dt * 0.25;
      if (plane.pos.distanceTo(active.pos) < 27) {
        const clean = Math.abs(plane.bank) < 0.45 ? 150 : 60;
        const pace = Math.round(THREE.MathUtils.clamp(plane.speed - 40, 0, 70));
        this.score += 300 + clean + pace;
        onEvent('ring', `${active.name} ✓ +${300 + clean + pace}`);
        this.index++; this.refresh();
      }
    } else if (!this.landed && plane.landed) {
      const onStrip = Math.abs(plane.pos.x - RUNWAY.x) < 26 && Math.abs(plane.pos.z - RUNWAY.z) < RUNWAY.length / 2;
      if (onStrip && plane.speed < 12) {
        this.landed = true; this.done = true;
        const bonus = 500 + Math.round(plane.fuel * 4) + Math.round(plane.hull * 3);
        this.score += bonus;
        onEvent('landed', `LANDED ✓ +${bonus}`);
      }
    }
  }
}
