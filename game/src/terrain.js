// Archipelago terrain: a sculpted island with ridged mountains, a living
// village of gabled houses with lit windows, patchwork fields, layered
// trees, a foam-lined shore and a gradient golden-hour sky. The height
// function is shared with the flight model so collisions match the mesh.

// Deterministic value noise (hash grid + smooth interpolation) for ridges,
// colour breakup and placement jitter. Same seed every load = same island.
function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(hash2(xi, zi), hash2(xi + 1, zi), u),
    THREE.MathUtils.lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}
function fbm(x, z, oct = 4) {
  let a = 0.5, s = 0, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; }
  return s; // ~0..1
}
const gauss = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * r * r));

export function islandHeight(x, z) {
  const d = Math.hypot(x, z);
  let h = 88 * gauss(x, z, -40, -150, 420);          // main massif
  h += 122 * gauss(x, z, 285, -250, 180);            // tall eastern peak
  h += 74 * gauss(x, z, -440, 30, 175);            // western peak
  h += 56 * gauss(x, z, -90, -430, 160);             // north shoulder
  h += 24 * gauss(x, z, 460, 260, 150);              // south-east hill
  // Ridged detail grows with elevation so coasts stay gentle, peaks craggy.
  const ridge = 1 - Math.abs(2 * fbm(x * 0.004 + 9, z * 0.004 + 3) - 1);
  h += (ridge * ridge - 0.42) * Math.min(42, h * 0.42);
  h += (fbm(x * 0.02, z * 0.02, 3) - 0.5) * 7;       // rolling lowland
  h -= Math.max(0, d - 760) * 0.09;                  // fall away to open sea
  // Flatten the runway plateau on the south shore.
  const rx = Math.abs(x - 40), rz = Math.abs(z - 440);
  const flat = Math.max(0, 1 - Math.max(rx / 52, rz / 330));
  return THREE.MathUtils.lerp(h, 14, Math.min(1, flat * 1.7));
}
export const RUNWAY = { x: 40, z: 330, y: 14.4, heading: 0, length: 300 };

export function buildWorld(scene, sunset) {
  const sunDir = sunset ? new THREE.Vector3(-0.82, 0.24, -0.42) : new THREE.Vector3(0.55, 0.78, -0.38);
  const sun = new THREE.DirectionalLight(sunset ? 0xffa860 : 0xffe9c4, sunset ? 3.4 : 3.1);
  sun.position.copy(sunDir).multiplyScalar(1400);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -820; sun.shadow.camera.right = 820;
  sun.shadow.camera.top = 820; sun.shadow.camera.bottom = -820;
  sun.shadow.camera.far = 3200; sun.shadow.bias = -0.0006;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(sunset ? 0xffc9a3 : 0xbfe0ff, 0x33543a, sunset ? 1.15 : 0.95));
  scene.fog = new THREE.Fog(sunset ? 0xf0a06a : 0xa9d2ec, 1050, 4200);
  scene.add(buildSky(sunset, sunDir));
  scene.add(buildIsland());
  const sea = buildSea(sunset);
  scene.add(sea);
  scene.add(buildFoam());
  scene.add(buildRunway());
  scene.add(buildVillage());
  scene.add(buildRoads());
  scene.add(buildTrees());
  scene.add(buildClouds(sunset));
  return { sea };
}

function buildSky(sunset, sunDir) {
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(sunset ? 0x4a6a9f : 0x3f8fd2) },
      mid: { value: new THREE.Color(sunset ? 0xe8835a : 0x8ec9ec) },
      low: { value: new THREE.Color(sunset ? 0xffc98a : 0xd8f0f7) },
      sunDir: { value: sunDir.clone().normalize() },
      sunCol: { value: new THREE.Color(sunset ? 0xffb060 : 0xfff3d0) },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vDir; uniform vec3 top, mid, low, sunDir, sunCol;
      void main(){
        float h = clamp(vDir.y, -0.08, 1.0);
        vec3 c = h < 0.18 ? mix(low, mid, smoothstep(-0.02, 0.18, h)) : mix(mid, top, smoothstep(0.18, 0.75, h));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        c += sunCol * (pow(s, 220.0) * 1.6 + pow(s, 10.0) * 0.2);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(4300, 32, 16), mat));
  return g;
}

function buildIsland() {
  const geo = new THREE.PlaneGeometry(2700, 2700, 216, 216);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = [];
  const C = (hex) => new THREE.Color(hex);
  const sand = C(0xf0d9a0), wetSand = C(0xd9b978), meadow = C(0x63b04c), grass = C(0x4c9a44),
    forest = C(0x2c6e3c), deepForest = C(0x1f5731), rock = C(0x6b5f52), darkRock = C(0x4e463e),
    snow = C(0xf7fafc), seabed = C(0x9db98a), c = new THREE.Color(), tmp = new THREE.Color();
  const fieldTones = [0x7fbf4d, 0xa8c256, 0xe3c565, 0x5da244, 0xc9a24e, 0x8fbf5a].map(C);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = islandHeight(x, z);
    pos.setY(i, h);
    const slope = Math.min(1, (Math.abs(islandHeight(x + 9, z) - h) + Math.abs(islandHeight(x, z + 9) - h)) / 13);
    const n = fbm(x * 0.016 + 40, z * 0.016 + 7, 3);          // colour breakup
    if (h < -3) c.copy(seabed).lerp(wetSand, Math.max(0, 1 + h / 9));
    else if (h < 2.2) c.copy(wetSand).lerp(sand, (h + 3) / 5.2);
    else if (h < 7) c.copy(sand).lerp(meadow, (h - 2.2) / 4.8);
    else if (h < 34) {
      // Patchwork fields on gentle lowland near the village plain.
      const cell = hash2(Math.floor((x + 400) / 74), Math.floor((z + 400) / 74));
      const fieldy = Math.hypot(x - 20, z - 330) < 520 && slope < 0.32;
      c.copy(fieldy ? fieldTones[Math.floor(cell * fieldTones.length)] : meadow);
      c.lerp(grass, n * 0.55);
    }
    else if (h < 94) c.copy(grass).lerp(forest, (h - 34) / 60).lerp(deepForest, n * 0.4);
    else if (h < 178) c.copy(forest).lerp(rock, Math.min(1, (h - 94) / 84 + slope * 0.3));
    else c.copy(rock).lerp(snow, Math.min(1, (h - 178) / 24 + n * 0.2));
    if (slope > 0.42 && h > 9) c.lerp(tmp.copy(darkRock).lerp(rock, n), Math.min(0.85, (slope - 0.42) * 1.7)); // cliff faces
    c.multiplyScalar(0.9 + n * 0.2);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const island = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.96 }));
  island.receiveShadow = true;
  return island;
}

function buildSea(sunset) {
  const geo = new THREE.CircleGeometry(4300, 72, 0, Math.PI * 2);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = [];
  const shallow = new THREE.Color(sunset ? 0x3f9db4 : 0x35b6c9),
    deep = new THREE.Color(sunset ? 0x1d4e74 : 0x14608f), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const d = Math.hypot(pos.getX(i), pos.getZ(i));
    c.copy(shallow).lerp(deep, Math.min(1, Math.max(0, (d - 620) / 1500)));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const sea = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.28, metalness: 0.05, transparent: true, opacity: 0.96 }));
  sea.position.y = 0.35;
  return sea;
}

// White foam ribbon tracing the shoreline contour (h ≈ 1) ray by ray.
function buildFoam() {
  const pts = [], N = 180;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    let rIn = 60, rOut = 1250;
    for (let k = 0; k < 26; k++) {
      const r = (rIn + rOut) / 2;
      if (islandHeight(dx * r, dz * r) > 1.0) rIn = r; else rOut = r;
    }
    pts.push([dx, dz, (rIn + rOut) / 2]);
  }
  const verts = [], idx = [];
  pts.forEach(([dx, dz, r], i) => {
    verts.push(dx * (r - 7), 0.75, dz * (r - 7), dx * (r + 13), 0.75, dz * (r + 13));
    if (i < N) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
}

function buildRunway() {
  const g = new THREE.Group();
  const strip = new THREE.Mesh(new THREE.BoxGeometry(34, 1.2, RUNWAY.length),
    new THREE.MeshStandardMaterial({ color: 0x33383f, roughness: 0.92 }));
  strip.position.set(RUNWAY.x, RUNWAY.y, RUNWAY.z); strip.receiveShadow = true; g.add(strip);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(88, 0.7, RUNWAY.length + 46),
    new THREE.MeshStandardMaterial({ color: 0x9aa0a2, roughness: 1 }));
  apron.position.set(RUNWAY.x, RUNWAY.y - 0.55, RUNWAY.z); apron.receiveShadow = true; g.add(apron);
  const paint = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = -6; i <= 6; i++) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.25, 12), paint);
    dash.position.set(RUNWAY.x, RUNWAY.y + 0.75, RUNWAY.z + i * 22); g.add(dash);
  }
  for (const side of [-15.5, 15.5]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, RUNWAY.length - 8), paint);
    edge.position.set(RUNWAY.x + side, RUNWAY.y + 0.72, RUNWAY.z); g.add(edge);
  }
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd76a });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: 0.9 });
  for (let i = -7; i <= 7; i++) for (const side of [-21, 21]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 3.4, 6), postMat);
    post.position.set(RUNWAY.x + side, RUNWAY.y + 1.7, RUNWAY.z + i * 21); g.add(post);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), lampMat);
    lamp.position.set(RUNWAY.x + side, RUNWAY.y + 3.7, RUNWAY.z + i * 21); g.add(lamp);
  }
  // Hangar beside the strip so the field reads as an airfield.
  const hangar = new THREE.Group();
  const hWall = new THREE.Mesh(new THREE.BoxGeometry(30, 12, 24),
    new THREE.MeshStandardMaterial({ color: 0xb8c4c9, roughness: 0.7, metalness: 0.25 }));
  hWall.position.y = 6; hWall.castShadow = true; hangar.add(hWall);
  const hRoof = new THREE.Mesh(prismGeo(33, 7, 27),
    new THREE.MeshStandardMaterial({ color: 0x8c4a34, roughness: 0.8 }));
  hRoof.position.y = 12; hRoof.castShadow = true; hangar.add(hRoof);
  const hDoor = new THREE.Mesh(new THREE.PlaneGeometry(20, 9),
    new THREE.MeshStandardMaterial({ color: 0x54626b, roughness: 0.6, metalness: 0.3 }));
  hDoor.position.set(0, 4.6, 12.06); hangar.add(hDoor);
  hangar.position.set(RUNWAY.x + 58, islandHeight(RUNWAY.x + 58, 250), 250);
  hangar.rotation.y = -0.12; g.add(hangar);
  return g;
}

// Triangular-prism roof: ridge along z, eaves at y=0, peak at y=h.
function prismGeo(w, h, d) {
  const hw = w / 2, hd = d / 2;
  const v = [
    -hw, 0, -hd, hw, 0, -hd, 0, h, -hd,   // back gable
    hw, 0, hd, -hw, 0, hd, 0, h, hd,      // front gable
    -hw, 0, hd, -hw, 0, -hd, 0, h, -hd, -hw, 0, hd, 0, h, -hd, 0, h, hd, // left slope
    hw, 0, -hd, hw, 0, hd, 0, h, hd, hw, 0, -hd, 0, h, hd, 0, h, -hd,   // right slope
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildVillage() {
  const g = new THREE.Group();
  const wallTones = [0xf6ead2, 0xf3d9b8, 0xeed7c8, 0xdfe8d8, 0xf7e3e0, 0xe8e0c8, 0xf2cf9e];
  const roofTones = [0xc95a33, 0xb04a30, 0xd97a3f, 0x9c5a3c, 0xc06838, 0xa8503c];
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffca66 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x5d4030, roughness: 0.9 });
  let seed = 1234; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function house(x, z, rot) {
    const y = islandHeight(x, z);
    const w = 13 + rand() * 7, d = 11 + rand() * 6, hgt = 8 + rand() * 4.5;
    const home = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d),
      new THREE.MeshStandardMaterial({ color: wallTones[Math.floor(rand() * wallTones.length)], roughness: 0.92 }));
    walls.position.y = hgt / 2; walls.castShadow = true; walls.receiveShadow = true; home.add(walls);
    const roof = new THREE.Mesh(prismGeo(w + 2.6, 4.6 + rand() * 2.2, d + 2.6),
      new THREE.MeshStandardMaterial({ color: roofTones[Math.floor(rand() * roofTones.length)], roughness: 0.85, flatShading: true, side: THREE.DoubleSide }));
    roof.position.y = hgt; roof.castShadow = true; home.add(roof);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.4, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x9a8a7c, roughness: 1 }));
    chimney.position.set(w * 0.28, hgt + 4.4, 0); home.add(chimney);
    // Warm lit windows on both long walls + a door on the front.
    for (const side of [-1, 1]) for (let k = -1; k <= 1; k++) {
      if (rand() < 0.22) continue;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.7), winMat);
      win.position.set(k * w * 0.3, hgt * 0.55, side * (d / 2 + 0.06));
      if (side < 0) win.rotation.y = Math.PI;
      home.add(win);
    }
    const door = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.6), doorMat);
    door.position.set(0, 2.3, d / 2 + 0.06); home.add(door);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc95e }));
    lantern.position.set(w / 2 + 1.6, 4.6, d / 2 - 1); home.add(lantern);
    home.position.set(x, y - 0.4, z); home.rotation.y = rot;
    g.add(home);
  }

  // Two village clusters flanking the runway + a harbour row on the coast.
  const clusters = [
    { cx: -120, cz: 300, n: 17, spread: 95 }, { cx: 165, cz: 330, n: 15, spread: 85 },
    { cx: -60, cz: 165, n: 8, spread: 70 }, { cx: 230, cz: 470, n: 7, spread: 65 },
  ];
  for (const cl of clusters) for (let i = 0; i < cl.n; i++) {
    const x = cl.cx + (rand() - 0.5) * 2 * cl.spread, z = cl.cz + (rand() - 0.5) * 2 * cl.spread;
    if (Math.abs(x - RUNWAY.x) < 62 && Math.abs(z - RUNWAY.z) < 215) continue;
    const h = islandHeight(x, z);
    if (h < 5 || h > 46) continue;
    house(x, z, (rand() - 0.5) * 0.9 + (rand() < 0.5 ? 0 : Math.PI / 2));
  }
  // Lighthouse on the south point, striped, with a warm beacon.
  const lx = 118, lz = 452, ly = islandHeight(lx, lz);
  for (let i = 0; i < 5; i++) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(5.4 - i * 0.42, 5.9 - i * 0.42, 9.4, 14),
      new THREE.MeshStandardMaterial({ color: i % 2 ? 0xd8453a : 0xf4efe4, roughness: 0.75 }));
    band.position.set(lx, ly + 4.7 + i * 9.4, lz); band.castShadow = true; g.add(band);
  }
  const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 4.6, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe08a }));
  lampRoom.position.set(lx, ly + 49.4, lz); g.add(lampRoom);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 4.4, 10),
    new THREE.MeshStandardMaterial({ color: 0x37424c, roughness: 0.8 }));
  cap.position.set(lx, ly + 54, lz); g.add(cap);
  return g;
}

// Dirt roads: segmented ribbons draped over the terrain between clusters.
function buildRoads() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xbfa678, roughness: 1 });
  const routes = [
    [[-120, 300], [-30, 330], [16, 380]], [[165, 330], [95, 350], [64, 400]],
    [[-120, 300], [-95, 225], [-60, 165]], [[165, 330], [205, 405], [230, 470]],
    [[-60, 165], [30, 190], [120, 235], [165, 330]],
  ];
  for (const route of routes) for (let s = 0; s < route.length - 1; s++) {
    const [ax, az] = route[s], [bx, bz] = route[s + 1];
    const steps = Math.max(4, Math.floor(Math.hypot(bx - ax, bz - az) / 16));
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 17), mat);
      seg.position.set(x, islandHeight(x, z) + 0.28, z);
      seg.rotation.y = Math.atan2(bx - ax, bz - az);
      seg.receiveShadow = true; g.add(seg);
    }
  }
  return g;
}

function buildTrees() {
  const g = new THREE.Group();
  let seed = 777; const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const spots = [];
  for (let i = 0; i < 2400 && spots.length < 620; i++) {
    const x = (rand() - 0.5) * 1850, z = (rand() - 0.5) * 1850, h = islandHeight(x, z);
    if (h < 5.5 || h > 92) continue;
    if (Math.abs(x - RUNWAY.x) < 66 && Math.abs(z - RUNWAY.z) < 225) continue;
    if (Math.hypot(x + 120, z - 300) < 78 || Math.hypot(x - 165, z - 330) < 72) continue; // keep villages clear
    spots.push([x, z, h, 0.75 + rand() * 1.05, rand()]);
  }
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.95, 5.5, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 1 }), spots.length);
  const pineLow = new THREE.InstancedMesh(new THREE.ConeGeometry(4.6, 8.5, 8),
    new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), spots.length);
  const pineTop = new THREE.InstancedMesh(new THREE.ConeGeometry(3.1, 7, 8),
    new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), spots.length);
  const round = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(4.6, 1),
    new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), spots.length);
  let pines = 0, rounds = 0;
  spots.forEach(([x, z, h, s, kind], i) => {
    dummy.rotation.set(0, kind * Math.PI * 2, 0);
    dummy.scale.setScalar(s);
    dummy.position.set(x, h + 2.6 * s, z); dummy.updateMatrix();
    trunk.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.33 + kind * 0.05, 0.52, 0.2 + kind * 0.13);
    if (kind < 0.62) { // layered pine
      dummy.position.set(x, h + 8.4 * s, z); dummy.updateMatrix();
      pineLow.setMatrixAt(pines, dummy.matrix); pineLow.setColorAt(pines, col);
      dummy.position.set(x, h + 13.2 * s, z); dummy.updateMatrix();
      pineTop.setMatrixAt(pines, dummy.matrix); pineTop.setColorAt(pines, col.clone().offsetHSL(0, 0, 0.045));
      pines++;
    } else {           // round leafy canopy, squashed a little
      dummy.scale.set(s, s * 0.82, s);
      dummy.position.set(x, h + 9.2 * s, z); dummy.updateMatrix();
      round.setMatrixAt(rounds, dummy.matrix); round.setColorAt(rounds, col.offsetHSL(0.015, 0.06, 0.05));
      rounds++;
    }
  });
  pineLow.count = pineTop.count = pines; round.count = rounds;
  for (const m of [trunk, pineLow, pineTop, round]) { m.castShadow = true; g.add(m); }
  return g;
}

function buildClouds(sunset) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: sunset ? 0xffd9bd : 0xffffff, roughness: 1, flatShading: true,
    transparent: true, opacity: 0.94, emissive: sunset ? 0xa05a34 : 0xb8c8d4, emissiveIntensity: 0.6 });
  let seed = 31; const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 30; i++) {
    const cloud = new THREE.Group();
    const puffs = 4 + Math.floor(rand() * 4);
    for (let p = 0; p < puffs; p++) {
      const r = 17 + rand() * 26;
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
      m.position.set((p - puffs / 2) * 26 + rand() * 12, rand() * 11 - Math.abs(p - puffs / 2) * 2.4, rand() * 22 - 11);
      m.scale.y = 0.52; cloud.add(m);
    }
    const a = rand() * Math.PI * 2, rad = 420 + rand() * 1750;
    cloud.position.set(Math.cos(a) * rad, 330 + rand() * 230, Math.sin(a) * rad);
    g.add(cloud);
  }
  return g;
}
