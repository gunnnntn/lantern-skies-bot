// Lantern Skies — Archipelago Courier. A complete flight game: chase and
// cockpit views over an island, golden mission rings, fuel and hull, and a
// lit runway landing to finish the sortie. ?shot=1..5 poses the plane for
// the maker's screenshots (real renders of this same scene).
import { FlightModel } from './flight-model.js';
import { buildWorld, islandHeight } from './terrain.js';
import { buildAircraft, buildCockpit } from './aircraft.js';
import { Missions } from './missions.js';
import { CameraRig } from './camera-rig.js';
import { FlightAudio } from './audio.js';
import { Hud } from './hud.js';

const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
document.getElementById('scene').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.5, 9000);
const world = buildWorld(scene, shot === 5, renderer);
const aircraft = buildAircraft(); scene.add(aircraft);
const cockpit = buildCockpit(); cockpit.visible = false; scene.add(cockpit);
const plane = new FlightModel();
const missions = new Missions(scene);
const rig = new CameraRig(camera);
const audio = new FlightAudio();
const hud = new Hud();

const keys = {};
addEventListener('keydown', (e) => {
  keys[e.code] = true; audio.start();
  if (e.code === 'KeyC') rig.cycle();
  if (e.code === 'KeyR') { plane.reset(); missions.index = 0; missions.score = 0; missions.landed = false; missions.refresh(); }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys[e.code] = false);
addEventListener('pointerdown', () => audio.start());
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

function readInput() {
  return {
    throttleUp: keys.KeyW || keys.ShiftLeft,
    throttleDown: keys.KeyS || keys.ControlLeft,
    bank: (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0),
    pitch: (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0),
    brake: keys.Space,
  };
}

// Screenshot poses: same world, plane placed mid-sortie in each view.
const POSES = {
  1: { pos: [-335, 178, 525], heading: 0.42, pitch: 0.02, bank: -0.2, speed: 72, throttle: 0.68, mode: 'chase', ring: 0 },
  2: { pos: [-150, 215, 150], heading: 0.59, pitch: 0.05, bank: 0.18, speed: 84, throttle: 0.74, mode: 'cockpit', ring: 1 },
  3: { pos: [55, 232, -15], heading: 1.6, pitch: 0.02, bank: 0.4, speed: 90, throttle: 0.8, mode: 'side', ring: 2 },
  4: { pos: [40, 52, 575], heading: 0, pitch: -0.06, bank: 0.02, speed: 46, throttle: 0.34, mode: 'chase', ring: 5 },
  5: { pos: [-455, 198, -155], heading: 2.02, pitch: 0.03, bank: -0.32, speed: 78, throttle: 0.66, mode: 'chase', ring: 2 },
};
if (POSES[shot]) {
  const p = POSES[shot];
  plane.pos.set(...p.pos); plane.heading = p.heading; plane.pitch = p.pitch;
  plane.bank = p.bank; plane.speed = p.speed; plane.throttle = p.throttle;
  plane.fuel = 72; plane.hull = 94;
  missions.index = p.ring; missions.score = 1250; missions.refresh();
  rig.mode = p.mode;
  rig.smoothed.copy(plane.pos).add(new THREE.Vector3(-Math.sin(p.heading) * 34, 11, Math.cos(p.heading) * 34));
}

let last = performance.now(), stallBeep = 0;
let shotFrames = 0;
function frame(now) {
  // Screenshot poses freeze after a few frames: the pose is static anyway,
  // and this keeps headless capture fast on software rendering.
  if (!shot || shotFrames++ < 900) requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!shot) {
    plane.step(dt, readInput(), islandHeight);
    missions.update(plane, dt, (kind, text) => {
      hud.banner(text);
      if (kind === 'ring') audio.ring();
      if (kind === 'landed') audio.landed();
    });
    if (plane.crashed && !frame.crashShown) { frame.crashShown = true; rig.shake = 2.4; audio.crash(); hud.banner('CRASHED — press R', 4); }
    if (!plane.crashed) frame.crashShown = false;
    if (plane.stalled && now - stallBeep > 700) { stallBeep = now; audio.stall(); }
    audio.update(plane);
  }
  aircraft.position.copy(plane.pos);
  aircraft.rotation.set(0, 0, 0);
  aircraft.rotateY(-plane.heading);
  aircraft.rotateX(-plane.pitch);
  aircraft.rotateZ(-plane.bank);
  aircraft.visible = rig.mode !== 'cockpit';
  aircraft.userData.prop.rotation.z += dt * (6 + plane.throttle * 55);
  rig.update(plane, shot ? 1 : dt, cockpit);
  if (cockpit.visible) cockpit.userData.needles.forEach((n, i) => {
    n.rotation.z = [-2.2 + plane.speed / 60, -2.2 + plane.pos.y / 140, -plane.bank * 1.4,
      -2.2 + plane.throttle * 4.4, -2.2 + plane.fuel / 24][i];
  });
  // Living water, breathing foam, drifting cloud shadows and birds.
  const t = now / 1000;
  if (world.sea) { world.sea.userData.bump.offset.set(t * 0.006, t * 0.0042); }
  if (world.foam) {
    world.foam.userData.tex.offset.x = t * 0.03;
    world.foam.material.opacity = world.foam.userData.baseOpacity * (0.85 + Math.sin(t * 0.9) * 0.18);
  }
  if (world.foam2) {
    world.foam2.userData.tex.offset.x = -t * 0.018;
    world.foam2.material.opacity = world.foam2.userData.baseOpacity * (0.8 + Math.sin(t * 0.7 + 2) * 0.25);
  }
  if (world.beam) world.beam.rotation.y = t * 0.55;
  if (aircraft.userData.strobe) {
    const blink = (t % 1.4) < 0.07 || ((t + 0.18) % 1.4) < 0.07;
    aircraft.userData.strobe.visible = blink;
    aircraft.userData.beacon.visible = Math.sin(t * 4.4) > 0.25;
  }
  if (world.cars) for (const car of world.cars) {
    car.t += dt * car.speed;
    if (car.t > 1) car.t = 0; if (car.t < 0) car.t = 1;
    const segs = car.route.length - 1, f = car.t * segs, i = Math.min(segs - 1, Math.floor(f)), u = f - i;
    const [ax, az] = car.route[i], [bx, bz] = car.route[i + 1];
    const x = ax + (bx - ax) * u, z = az + (bz - az) * u;
    const heading = Math.atan2(bx - ax, bz - az) + (car.speed < 0 ? Math.PI : 0);
    car.mesh.position.set(x + Math.cos(heading) * car.lane,
      islandHeight(x, z) + 0.55, z - Math.sin(heading) * car.lane);
    car.mesh.rotation.y = heading;
  }
  if (world.smoke) for (const p of world.smoke) {
    p.phase = (p.phase + dt * 0.09) % 1;
    const k = p.phase;
    p.sp.position.set(p.x + k * 9, p.y + k * 26, p.z + k * 4);
    const sc = 4 + k * 17; p.sp.scale.set(sc, sc * 0.72, 1);
    p.sp.material.opacity = 0.17 * Math.sin(Math.min(1, k * 1.15) * Math.PI);
  }
  if (world.cloudShadows) {
    world.cloudShadows.position.x = Math.sin(t * 0.011) * 130;
    world.cloudShadows.position.z = Math.cos(t * 0.008) * 90;
  }
  if (world.birds) world.birds.children.forEach((b, i) => {
    b.position.x += Math.sin(b.rotation.y) * dt * 7;
    b.position.z += Math.cos(b.rotation.y) * dt * 7;
    b.position.y += Math.sin(t * 2.1 + i * 1.7) * dt * 1.6;
    if (Math.abs(b.position.x) > 620) b.rotation.y += Math.PI;
  });
  hud.update(plane, missions);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
window.__lanternSkies = { plane, missions, rig };
