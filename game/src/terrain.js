// Archipelago terrain: one big island with a runway plateau, sister islets,
// sea, clouds and a sunset sky. Height function is shared with the flight model.
export function islandHeight(x, z) {
  const d = Math.hypot(x, z);
  let h = 95 * Math.exp(-(d * d) / (2 * 430 * 430));
  h += 46 * Math.exp(-((x - 260) ** 2 + (z + 180) ** 2) / (2 * 190 * 190));
  h += 38 * Math.exp(-((x + 330) ** 2 + (z - 260) ** 2) / (2 * 170 * 170));
  h += 22 * Math.exp(-((x - 80) ** 2 + (z - 420) ** 2) / (2 * 150 * 150));
  h += 7 * Math.sin(x * 0.011) * Math.cos(z * 0.013);
  // Flatten the runway plateau on the south shore.
  const rx = Math.abs(x - 40), rz = Math.abs(z - 440);
  const flat = Math.max(0, 1 - Math.max(rx / 52, rz / 330));
  return THREE.MathUtils.lerp(h, 14, Math.min(1, flat * 1.6));
}
export const RUNWAY = { x: 40, z: 330, y: 14.4, heading: 0, length: 300 };

export function buildWorld(scene, sunset) {
  const sun = new THREE.DirectionalLight(sunset ? 0xffb37a : 0xfff2d8, sunset ? 3.0 : 2.8);
  sun.position.set(sunset ? -900 : 500, sunset ? 190 : 800, -420);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -700; sun.shadow.camera.right = 700;
  sun.shadow.camera.top = 700; sun.shadow.camera.bottom = -700;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(sunset ? 0xffc9a3 : 0xbfe3ff, 0x2c5f46, sunset ? 1.25 : 0.95));
  scene.background = new THREE.Color(sunset ? 0xf7a56b : 0x87c5e8);
  scene.fog = new THREE.Fog(sunset ? 0xf2a06e : 0xa8d4ee, 900, 3400);

  const geo = new THREE.PlaneGeometry(2600, 2600, 150, 150);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = [];
  const sand = new THREE.Color(0xe8d49a), grass = new THREE.Color(0x4da35e),
        forest = new THREE.Color(0x2c7042), rock = new THREE.Color(0x8a7f72),
        snow = new THREE.Color(0xf4f7f7), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = islandHeight(x, z);
    pos.setY(i, h);
    if (h < 2.5) c.copy(sand); else if (h < 10) c.copy(sand).lerp(grass, (h - 2.5) / 7.5); else if (h < 26) c.copy(grass);
    else if (h < 62) c.copy(grass).lerp(forest, (h - 26) / 36);
    else if (h < 105) c.copy(forest).lerp(rock, (h - 62) / 43);
    else c.copy(rock).lerp(snow, Math.min(1, (h - 105) / 30));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const island = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
  island.receiveShadow = true;
  scene.add(island);

  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(9000, 9000),
    new THREE.MeshStandardMaterial({ color: sunset ? 0x2a6f8e : 0x1f7fa8, roughness: 0.35, metalness: 0.1, transparent: true, opacity: 0.94 }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = 0.4;
  scene.add(sea);

  scene.add(buildRunway());
  scene.add(buildVillage());
  scene.add(buildTrees());
  scene.add(buildClouds());
  return { sea };
}

function buildRunway() {
  const g = new THREE.Group();
  const strip = new THREE.Mesh(new THREE.BoxGeometry(34, 1.2, RUNWAY.length),
    new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.9 }));
  strip.position.set(RUNWAY.x, RUNWAY.y, RUNWAY.z); strip.receiveShadow = true; g.add(strip);
  const paint = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = -6; i <= 6; i++) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 12), paint);
    dash.position.set(RUNWAY.x, RUNWAY.y + 0.75, RUNWAY.z + i * 22); g.add(dash);
  }
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd76a });
  for (let i = -7; i <= 7; i++) for (const side of [-19, 19]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), lampMat);
    lamp.position.set(RUNWAY.x + side, RUNWAY.y + 1.6, RUNWAY.z + i * 21); g.add(lamp);
  }
  return g;
}

function buildVillage() {
  const g = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: 0xf3e3c2, roughness: 0.9 });
  const roof = new THREE.MeshStandardMaterial({ color: 0xb5502f, roughness: 0.85 });
  const spots = [[-90, 250], [-60, 290], [-120, 310], [130, 270], [160, 320], [-40, 180], [110, 190], [-170, 210]];
  for (const [x, z] of spots) {
    const y = islandHeight(x, z);
    const house = new THREE.Mesh(new THREE.BoxGeometry(16, 11, 14), wall);
    house.position.set(x, y + 5.5, z); house.castShadow = true; g.add(house);
    const top = new THREE.Mesh(new THREE.ConeGeometry(13, 8, 4), roof);
    top.position.set(x, y + 15, z); top.rotation.y = Math.PI / 4; top.castShadow = true; g.add(top);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc95e }));
    lantern.position.set(x + 9, y + 8, z); g.add(lantern);
  }
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(5, 7, 46, 10),
    new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.8 }));
  tower.position.set(105, islandHeight(105, 400) + 23, 400); tower.castShadow = true; g.add(tower);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff5a4e }));
  beacon.position.set(105, islandHeight(105, 400) + 49, 400); g.add(beacon);
  return g;
}

function buildTrees() {
  const g = new THREE.Group();
  const trunk = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 1 });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x2e7d46, roughness: 0.95, flatShading: true });
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const x = (rand() - 0.5) * 1700, z = (rand() - 0.5) * 1700, h = islandHeight(x, z);
    if (h < 6 || h > 78 || (Math.abs(x - RUNWAY.x) < 60 && Math.abs(z - RUNWAY.z) < 210)) continue;
    const s = 0.8 + rand() * 0.9;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1, 5, 6), trunk);
    t.position.set(x, h + 2.5 * s, z); t.scale.setScalar(s); g.add(t);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(4.4, 11, 7), leaf);
    crown.position.set(x, h + (5 + 5.5) * s, z); crown.scale.setScalar(s); crown.castShadow = true; g.add(crown);
  }
  return g;
}

function buildClouds() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
  let seed = 31; const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 34; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(16 + rand() * 20, 8, 6), mat);
      m.position.set(p * 24 - puffs * 11, rand() * 8, rand() * 16);
      m.scale.y = 0.45; cloud.add(m);
    }
    cloud.position.set((rand() - 0.5) * 2600, 300 + rand() * 190, (rand() - 0.5) * 2600);
    g.add(cloud);
  }
  return g;
}
