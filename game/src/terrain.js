// Archipelago terrain v4 — built to feel real, not cartoon: every surface
// carries a procedural canvas texture (plaster, roof tiles, grass grain,
// rock, asphalt, wood, water ripple), houses have foundations, framed
// glass, porches, fences and contact shadows, and the light rig uses soft
// shadows, aerial-perspective fog and a desaturated natural palette.
// The height function is shared with the flight model so collisions match.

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
  return s;
}
const gauss = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * r * r));

export function islandHeight(x, z) {
  const d = Math.hypot(x, z);
  let h = 88 * gauss(x, z, -40, -150, 420);
  h += 122 * gauss(x, z, 285, -250, 180);
  h += 74 * gauss(x, z, -440, 30, 175);
  h += 56 * gauss(x, z, -90, -430, 160);
  h += 24 * gauss(x, z, 460, 260, 150);
  const ridge = 1 - Math.abs(2 * fbm(x * 0.004 + 9, z * 0.004 + 3) - 1);
  h += (ridge * ridge - 0.42) * Math.min(42, h * 0.42);
  h += (fbm(x * 0.02, z * 0.02, 3) - 0.5) * 7;
  h -= Math.max(0, d - 760) * 0.09;
  const rx = Math.abs(x - 40), rz = Math.abs(z - 440);
  const flat = Math.max(0, 1 - Math.max(rx / 52, rz / 330));
  return THREE.MathUtils.lerp(h, 14, Math.min(1, flat * 1.7));
}
export const RUNWAY = { x: 40, z: 330, y: 14.4, heading: 0, length: 300 };

// ---------- procedural canvas textures ----------
let seed = 4242;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function canvasTex(w, h, draw, rx = 1, ry = 1, srgb = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.anisotropy = 8;
  if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.userData.canvas = cv;
  return t;
}
function speckle(ctx, w, h, n, cols, sMin, sMax, alpha = 1) {
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = alpha * (0.35 + rnd() * 0.65);
    ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
    const s = sMin + rnd() * (sMax - sMin);
    ctx.fillRect(rnd() * w, rnd() * h, s, s * (0.5 + rnd()));
  }
  ctx.globalAlpha = 1;
}
function blotch(ctx, w, h, n, cols, rMin, rMax, alpha) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = rMin + rnd() * (rMax - rMin);
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    const c = cols[Math.floor(rnd() * cols.length)];
    gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha; ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Near-white luminance grain multiplied over vertex colours: kills flatness
// on grass, fields, rock and snow alike without changing their hue.
const detailTex = canvasTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#f6f6f0'; ctx.fillRect(0, 0, w, h);
  blotch(ctx, w, h, 260, ['#e2e6d4', '#d2d8bc', '#e8e2cc', '#c6cfb0', '#ddd6c2'], 18, 90, 0.5);
  speckle(ctx, w, h, 15000, ['#b4bd9c', '#9aa888', '#dde0ca', '#a8b48f', '#8f9c7c', '#ececd8'], 1, 3.2, 0.7);
  ctx.strokeStyle = 'rgba(90,104,70,.55)'; ctx.lineWidth = 1;
  for (let i = 0; i < 2800; i++) { // grass blades / scree strokes
    const x = rnd() * w, y = rnd() * h;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 3, y - 2 - rnd() * 4); ctx.stroke();
  }
  // wrap-blend edges so the repeat has no visible grid
  ctx.globalAlpha = 0.5;
  ctx.drawImage(ctx.canvas, -w / 2, -h / 2); ctx.drawImage(ctx.canvas, w / 2, -h / 2);
  ctx.drawImage(ctx.canvas, -w / 2, h / 2); ctx.drawImage(ctx.canvas, w / 2, h / 2);
  ctx.globalAlpha = 1;
}, 150, 150);
const plasterTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#f2ede2'; ctx.fillRect(0, 0, w, h);
  blotch(ctx, w, h, 120, ['#e2dac8', '#d5cbb4', '#efe8d8', '#cabd9f'], 14, 70, 0.55);
  speckle(ctx, w, h, 9000, ['#d8cfba', '#c9bda0', '#f7f2e6', '#b7a888'], 1, 2.4, 0.6);
  for (let i = 0; i < 26; i++) { // rain streaks under eaves
    ctx.fillStyle = 'rgba(120,108,84,.16)';
    ctx.fillRect(rnd() * w, 0, 2 + rnd() * 5, 30 + rnd() * 90);
  }
}, 2, 1);
const brickTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#b8a894'; ctx.fillRect(0, 0, w, h);
  const bh = 21, bw = 62;
  for (let row = 0; row * bh < h; row++) for (let col = -1; col * bw < w; col++) {
    const x = col * bw + (row % 2) * bw / 2, y = row * bh;
    const tones = ['#9c5a44', '#8a4e3a', '#a86850', '#7e4634', '#96604a'];
    ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
    ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    ctx.fillStyle = 'rgba(255,235,210,.18)'; ctx.fillRect(x + 2, y + 2, bw - 4, 3);
    ctx.fillStyle = 'rgba(40,20,12,.28)'; ctx.fillRect(x + 2, y + bh - 5, bw - 4, 3);
  }
  speckle(ctx, w, h, 5000, ['#6e3c2a', '#c08a6a', '#5c3424'], 1, 2.5, 0.5);
}, 1.5, 1.5);
const roofTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#8f8a84'; ctx.fillRect(0, 0, w, h);
  const th = 32, tw = 32;
  for (let row = 0; row * th < h + th; row++) for (let col = -1; col * tw < w; col++) {
    const x = col * tw + (row % 2) * tw / 2, y = row * th;
    const v = 118 + Math.floor(rnd() * 46);
    ctx.fillStyle = `rgb(${v + 22},${v},${v - 14})`;
    ctx.beginPath(); ctx.arc(x + tw / 2, y + th, tw / 2, Math.PI, 0); ctx.fill();
    ctx.fillRect(x, y + th - 2, tw, 2);
    ctx.fillStyle = 'rgba(255,240,220,.22)';
    ctx.beginPath(); ctx.arc(x + tw / 2 - 5, y + th - 3, tw / 3.4, Math.PI, Math.PI * 1.55); ctx.fill();
    ctx.fillStyle = 'rgba(30,22,16,.4)'; ctx.fillRect(x, y + th - 4, tw, 4);
  }
  speckle(ctx, w, h, 3500, ['#5c564e', '#a39a8c', '#6e665a'], 1, 2.6, 0.55);
  blotch(ctx, w, h, 40, ['#6a7a52', '#7a8458'], 8, 34, 0.3); // moss
}, 3, 2);
const stoneTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#8d8578'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w, y = rnd() * h, rw = 22 + rnd() * 44, rh = 14 + rnd() * 26;
    const v = 108 + Math.floor(rnd() * 52);
    ctx.fillStyle = `rgb(${v + 8},${v},${v - 12})`;
    ctx.beginPath(); ctx.roundRect(x, y, rw, rh, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,238,.16)'; ctx.fillRect(x + 3, y + 2, rw - 6, 3);
  }
  speckle(ctx, w, h, 7000, ['#6b6355', '#a79c8a', '#57503f'], 1, 2.6, 0.6);
}, 2, 1);
const asphaltTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#4a4d50'; ctx.fillRect(0, 0, w, h);
  blotch(ctx, w, h, 90, ['#3c3f42', '#585c5e', '#43464a', '#5f625f'], 16, 80, 0.6);
  speckle(ctx, w, h, 13000, ['#6a6e70', '#33363a', '#7c807e', '#2c2f33', '#8b8f8a'], 1, 2.2, 0.8);
  ctx.strokeStyle = 'rgba(24,26,28,.65)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 14; i++) { // cracks
    let x = rnd() * w, y = rnd() * h; ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 7; k++) { x += (rnd() - 0.5) * 46; y += (rnd() - 0.5) * 46; ctx.lineTo(x, y); }
    ctx.stroke();
  }
}, 1, 1);
const woodTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#8a6a48'; ctx.fillRect(0, 0, w, h);
  for (let p = 0; p < 6; p++) {
    const y = p * h / 6, v = 118 + Math.floor(rnd() * 30);
    ctx.fillStyle = `rgb(${v + 26},${v - 8},${v - 52})`; ctx.fillRect(0, y + 1, w, h / 6 - 2);
    ctx.strokeStyle = 'rgba(70,48,26,.5)';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath(); ctx.moveTo(0, y + rnd() * h / 6);
      ctx.bezierCurveTo(w * 0.3, y + rnd() * h / 6, w * 0.7, y + rnd() * h / 6, w, y + rnd() * h / 6); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(40,26,12,.8)'; ctx.fillRect(0, y, w, 2);
  }
  speckle(ctx, w, h, 2500, ['#6e5232', '#a37f52'], 1, 2.4, 0.5);
}, 1, 1);
const waterBump = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 340; i++) {
    const y = rnd() * h, len = 18 + rnd() * 70, x = rnd() * w;
    ctx.strokeStyle = rnd() < 0.5 ? 'rgba(210,210,210,.5)' : 'rgba(70,70,70,.5)';
    ctx.lineWidth = 1 + rnd() * 2.2;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y + (rnd() - 0.5) * 7, x + len, y); ctx.stroke();
  }
}, 46, 46, false);
const foamTex = canvasTex(256, 64, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const y = Math.pow(rnd(), 1.6) * h;
    ctx.globalAlpha = 0.25 + rnd() * 0.75 * (1 - y / h);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(rnd() * w, y, 1 + rnd() * 4.5, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}, 1, 1);
const blobTex = canvasTex(128, 128, (ctx, w, h) => {
  const gr = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(8,14,8,.85)'); gr.addColorStop(0.62, 'rgba(8,14,8,.42)');
  gr.addColorStop(1, 'rgba(8,14,8,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
});
const cloudTex = canvasTex(256, 128, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const x = w / 2 + (rnd() - 0.5) * w * 0.72, y = h / 2 + (rnd() - 0.5) * h * 0.42;
    const r = 16 + rnd() * 40;
    const gr = ctx.createRadialGradient(x, y - r * 0.25, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,.85)');
    gr.addColorStop(0.55, 'rgba(244,248,252,.42)');
    gr.addColorStop(1, 'rgba(230,238,246,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  // grey belly so clouds have volume against the sky
  const gr = ctx.createLinearGradient(0, h * 0.45, 0, h);
  gr.addColorStop(0, 'rgba(150,165,182,0)'); gr.addColorStop(1, 'rgba(140,156,176,.4)');
  ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
});
const fieldTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#e4e6da'; ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 14) {
    ctx.fillStyle = (x / 14) % 2 ? 'rgba(96,110,72,.5)' : 'rgba(214,216,196,.55)';
    ctx.fillRect(x, 0, 7, h);
  }
  speckle(ctx, w, h, 9000, ['#7d8a68', '#c9cdb4', '#5f7050'], 1, 2.6, 0.65);
  ctx.strokeStyle = 'rgba(84,72,50,.55)'; ctx.lineWidth = 5; // tractor wheel lines
  for (const off of [-52, 44]) { ctx.beginPath(); ctx.moveTo(off, h); ctx.quadraticCurveTo(w * 0.5 + off, h * 0.4, w + off, -10); ctx.stroke(); }
}, 7, 7);

// Sobel height->normal so tiles/brick/plaster catch raking light instead
// of reading as printed wallpaper. Data map: stays linear, same repeat.
function normalFrom(tex, strength = 2.2) {
  const src = tex.userData.canvas, w = src.width, h = src.height;
  const data = src.getContext('2d').getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h);
  for (let i = 0, j = 0; i < data.length; i += 4, j++)
    L[j] = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255;
  const lum = (x, y) => L[((y + h) % h) * w + ((x + w) % w)];
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'), out = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (lum(x - 1, y) - lum(x + 1, y)) * strength;
    const dy = (lum(x, y - 1) - lum(x, y + 1)) * strength;
    const inv = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    out.data[i] = (dx * inv * 0.5 + 0.5) * 255;
    out.data[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
    out.data[i + 2] = inv * 255; out.data[i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.copy(tex.repeat); t.anisotropy = 8;
  return t;
}
const plasterN = normalFrom(plasterTex, 1.5), brickN = normalFrom(brickTex, 2.6),
  roofN = normalFrom(roofTex, 3.0), stoneN = normalFrom(stoneTex, 2.6),
  asphaltN = normalFrom(asphaltTex, 1.7), woodN = normalFrom(woodTex, 1.8),
  detailN = normalFrom(detailTex, 1.3);
// Roughness variation: damp patches shine a touch, dry dust stays matte.
const roughTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#d8d8d8'; ctx.fillRect(0, 0, w, h);
  blotch(ctx, w, h, 130, ['#9a9a9a', '#b4b4b4', '#e8e8e8', '#8c8c8c'], 14, 76, 0.65);
  speckle(ctx, w, h, 7000, ['#a8a8a8', '#f0f0f0', '#7e7e7e'], 1, 2.6, 0.6);
}, 2, 2, false);
// Foliage: clustered leaf speckle, not smooth green plastic.
const foliageTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#5a7a4c'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 13;
    const tones = ['#3c5c34', '#4c6e3e', '#688a50', '#2f4e2c', '#7a9a5c', '#557a44'];
    ctx.globalAlpha = 0.5 + rnd() * 0.5; ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  speckle(ctx, w, h, 5500, ['#243e22', '#8fae6a', '#a8c07e'], 1, 2.4, 0.65);
}, 2, 2);
const foliageN = normalFrom(foliageTex, 2.4);
const waterN = normalFrom(waterBump, 1.6);
// Alpha grass blades for instanced tufts near village and runway.
const grassBladeTex = canvasTex(128, 128, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 130; i++) {
    const x = 8 + rnd() * (w - 16), lean = (rnd() - 0.5) * 34, top = rnd() * h * 0.45;
    const tones = ['#4c7038', '#5d8444', '#6e9450', '#3e6030', '#87a85c'];
    ctx.strokeStyle = tones[Math.floor(rnd() * tones.length)];
    ctx.lineWidth = 1.6 + rnd() * 2.2;
    ctx.beginPath(); ctx.moveTo(x, h);
    ctx.quadraticCurveTo(x + lean * 0.3, h * 0.55, x + lean, top); ctx.stroke();
  }
});
grassBladeTex.wrapS = grassBladeTex.wrapT = THREE.ClampToEdgeWrapping;

export function buildWorld(scene, sunset, renderer) {
  const sunDir = sunset ? new THREE.Vector3(-0.85, 0.17, -0.38) : new THREE.Vector3(0.58, 0.6, -0.42);
  const sun = new THREE.DirectionalLight(sunset ? 0xff9a4e : 0xfff0da, sunset ? 3.3 : 2.6);
  sun.position.copy(sunDir).multiplyScalar(1400);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -640; sun.shadow.camera.right = 640;
  sun.shadow.camera.top = 640; sun.shadow.camera.bottom = -640;
  sun.shadow.camera.near = 200; sun.shadow.camera.far = 3200;
  sun.shadow.bias = -0.00035; sun.shadow.normalBias = 2.4;
  scene.add(sun); scene.add(sun.target);
  scene.add(new THREE.HemisphereLight(sunset ? 0xffc9a3 : 0xbcd9f2, 0x33482f, sunset ? 0.92 : 0.95));
  // Aerial perspective: distance desaturates into the horizon haze colour.
  scene.fog = new THREE.Fog(sunset ? 0xc98a5e : 0xbcd4e6, sunset ? 550 : 680, sunset ? 2600 : 3200);
  const sky = buildSky(sunset, sunDir);
  scene.add(sky);
  // NOTE: PMREM sky IBL was tried and dropped — on software rendering it
  // stalls scene load for minutes; hemisphere + sun carry the bounce.
  scene.add(buildIsland());
  scene.add(buildFields());
  const sea = buildSea(sunset); scene.add(sea);
  const foam = buildFoam(); scene.add(foam);
  scene.add(buildRunway());
  const village = buildVillage(sunset); scene.add(village);
  scene.add(buildRoads());
  scene.add(buildTrees());
  scene.add(buildRocksBushes());
  scene.add(buildHarbour());
  const cloudShadows = buildCloudShadows(); scene.add(cloudShadows);
  scene.add(buildMist(sunset));
  scene.add(buildClouds(sunset));
  const birds = buildBirds(); scene.add(birds);
  scene.add(buildGrassTufts());
  const life = buildLife(sunset); scene.add(life.group);
  const foam2 = buildFoam(34, 0.34); scene.add(foam2);
  // Keep IBL subtle (this three build has no scene.environmentIntensity).
  scene.traverse((o) => {
    if (o.isMesh && o.material && o.material.isMeshStandardMaterial)
      o.material.envMapIntensity = 0.42;
  });
  if (sea.material) sea.material.envMapIntensity = 1.15;
  return { sea, foam, foam2, cloudShadows, birds,
    cars: life.cars, smoke: life.smoke, beam: village.userData.beam };
}

function buildSky(sunset, sunDir) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(sunset ? 0x354e78 : 0x35648f) },
      mid: { value: new THREE.Color(sunset ? 0xa87a68 : 0x7fa8c8) },
      low: { value: new THREE.Color(sunset ? 0xe8b98c : 0xdcebf2) },
      sunDir: { value: sunDir.clone().normalize() },
      sunCol: { value: new THREE.Color(sunset ? 0xffab58 : 0xfff0c8) },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vDir; uniform vec3 top, mid, low, sunDir, sunCol;
      void main(){
        float h = clamp(vDir.y, -0.08, 1.0);
        vec3 c = h < 0.14 ? mix(low, mid, smoothstep(-0.03, 0.14, h)) : mix(mid, top, smoothstep(0.14, 0.62, h));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        c += sunCol * (pow(s, 900.0) * 3.2 + pow(s, 180.0) * 0.9 + pow(s, 18.0) * 0.3 + pow(s, 3.0) * 0.12);
        float dith = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor = vec4(c + (dith - 0.5) / 255.0, 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(4300, 32, 16), mat);
}

function buildIsland() {
  const geo = new THREE.PlaneGeometry(2700, 2700, 240, 240);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = [];
  const SEG = 240, heights = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) heights[i] = islandHeight(pos.getX(i), pos.getZ(i));
  const C = (hex) => new THREE.Color(hex);
  // Muted, slightly desaturated natural palette — candy colours read cartoon.
  const sand = C(0xdfc794), wetSand = C(0xbfa06e), meadow = C(0x63904a), grass = C(0x4c7a3e),
    forest = C(0x35663a), deepForest = C(0x274c2c), dry = C(0x7e854e), rock = C(0x5f5952), darkRock = C(0x4a443e),
    snow = C(0xeef3f6), seabed = C(0x8aa37c), c = new THREE.Color(), tmp = new THREE.Color();
  const fieldTones = [0x527a3a, 0x6d8742, 0x8a7a42, 0x426634, 0x77683a, 0x5c7f42].map(C);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = heights[i];
    pos.setY(i, h);
    const gx = i % (SEG + 1), gz = Math.floor(i / (SEG + 1));
    const hx = heights[gz * (SEG + 1) + Math.min(SEG, gx + 1)];
    const hz = heights[Math.min(SEG, gz + 1) * (SEG + 1) + gx];
    const slope = Math.min(1, (Math.abs(hx - h) + Math.abs(hz - h)) / 16);
    const n = fbm(x * 0.016 + 40, z * 0.016 + 7, 3);
    const n2 = fbm(x * 0.055 + 3, z * 0.055 + 21, 3);
    if (h < -3) c.copy(seabed).lerp(wetSand, Math.max(0, 1 + h / 9));
    else if (h < 2.2) c.copy(wetSand).lerp(sand, (h + 3) / 5.2);
    else if (h < 7) c.copy(sand).lerp(meadow, (h - 2.2) / 4.8);
    else if (h < 34) {
      const cell = hash2(Math.floor((x + 400) / 74), Math.floor((z + 400) / 74));
      const fieldy = Math.hypot(x - 20, z - 330) < 430 && slope < 0.2 && h < 27;
      c.copy(fieldy ? fieldTones[Math.floor(cell * fieldTones.length)] : meadow);
      c.lerp(grass, n * 0.55);
    }
    else if (h < 94) c.copy(grass).lerp(forest, (h - 34) / 60).lerp(deepForest, n * 0.45);
    else if (h < 188) c.copy(forest).lerp(rock, Math.min(1, Math.max(0, (h - 122) / 76) + slope * 0.3));
    else c.copy(rock).lerp(snow, Math.min(1, (h - 188) / 18 + n * 0.18));
    if (slope > 0.4 && h > 9) {
      c.lerp(tmp.copy(darkRock).lerp(rock, n), Math.min(0.88, (slope - 0.4) * 1.8));
      // sedimentary strata bands on cliff faces
      c.multiplyScalar(0.92 + 0.13 * Math.sin(h * 0.55 + n * 4));
    }
    if (h > 150) c.multiplyScalar(0.94 + n2 * 0.12); // scree variation high up
    if (h > 6 && h < 90) c.lerp(dry, Math.max(0, fbm(x * 0.006 + 17, z * 0.006 + 5, 3) - 0.58) * 1.5);
    // Macro patchiness + hollow shading: real ground is never one even tone.
    const macro = fbm(x * 0.0028 + 31, z * 0.0028 + 13, 3);
    c.multiplyScalar((0.9 + macro * 0.2) * (0.92 + n * 0.18 + n2 * 0.08));
    if (h > 4 && slope < 0.18) c.multiplyScalar(0.96); // valley floors sit darker
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const islandRough = roughTex.clone(); islandRough.repeat.set(80, 80); islandRough.needsUpdate = true;
  const island = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, map: detailTex, normalMap: detailN, normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: islandRough, roughness: 1 }));
  island.receiveShadow = true;
  return island;
}

// Cultivated field plots with crop rows near the village plain.
function buildFields() {
  const g = new THREE.Group();
  let s = 99; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const tones = [0x77a24a, 0xa8b45c, 0xd0b264, 0x5d8c42, 0xbd9a52];
  for (let i = 0; i < 26; i++) {
    const x = -330 + rand() * 700, z = 60 + rand() * 520;
    if (Math.abs(x - RUNWAY.x) < 95 && Math.abs(z - RUNWAY.z) < 240) continue;
    const h = islandHeight(x, z);
    if (h < 8 || h > 32) continue;
    const w = 55 + rand() * 70, d = 42 + rand() * 58;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 6, 6),
      new THREE.MeshStandardMaterial({ color: tones[i % tones.length], map: fieldTex, roughness: 1 }));
    const p = m.geometry.attributes.position;
    m.rotation.x = -Math.PI / 2; m.rotation.z = (rand() - 0.5) * 0.5;
    m.position.set(x, 0, z); m.updateMatrixWorld();
    for (let k = 0; k < p.count; k++) {
      const v = new THREE.Vector3(p.getX(k), p.getY(k), 0).applyMatrix4(m.matrixWorld);
      p.setZ(k, islandHeight(v.x, v.z) + 0.32);
    }
    m.position.y = 0; m.geometry.computeVertexNormals();
    m.receiveShadow = true; g.add(m);
  }
  return g;
}

function buildSea(sunset) {
  const geo = new THREE.CircleGeometry(4300, 96);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = [];
  const shallow = new THREE.Color(sunset ? 0x2a6e84 : 0x237a8c),
    mid = new THREE.Color(sunset ? 0x1e4f6e : 0x175d82),
    deep = new THREE.Color(sunset ? 0x122f4c : 0x0e4066), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const d = Math.hypot(pos.getX(i), pos.getZ(i));
    if (d < 1050) c.copy(shallow).lerp(mid, Math.max(0, (d - 600) / 450));
    else c.copy(mid).lerp(deep, Math.min(1, (d - 1050) / 1600));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const sea = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.09, metalness: 0.05,
    normalMap: waterN, normalScale: new THREE.Vector2(0.55, 0.55),
    bumpMap: waterBump, bumpScale: 0.7, transparent: true, opacity: 0.97 }));
  sea.position.y = 0.35;
  sea.userData.bump = waterBump;
  // Fresnel sky sheen: grazing angles mirror the sky, steep angles show depth.
  const sheen = new THREE.Mesh(new THREE.CircleGeometry(4300, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { sky: { value: new THREE.Color(sunset ? 0xe8a878 : 0xbfdcee) },
      sunDir: { value: new THREE.Vector3(sunset ? -0.82 : 0.55, 0.35, -0.4).normalize() } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: `varying vec3 vW; uniform vec3 sky, sunDir;
      void main(){
        vec3 v = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(v.y, 0.0), 3.0);
        vec3 flat_ = normalize(vec3(v.x, 0.0, v.z));
        float glint = pow(max(dot(flat_, normalize(vec3(sunDir.x,0.0,sunDir.z))), 0.0), 6.0);
        float dist = length(cameraPosition - vW);
        float fade = 1.0 - smoothstep(900.0, 2600.0, dist); // no hard horizon band
        gl_FragColor = vec4(sky, (fres * 0.4 + glint * fres * 0.34) * fade);
      }`,
  }));
  sheen.geometry.rotateX(-Math.PI / 2); sheen.position.y = 0.55; sheen.renderOrder = 1;
  sea.add(sheen); sheen.position.y = 0.2;
  return sea;
}

function buildFoam(outset = 16, opacity = 0.85) {
  const pts = [], N = 200;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    let rIn = 60, rOut = 1250;
    for (let k = 0; k < 26; k++) {
      const r = (rIn + rOut) / 2;
      if (islandHeight(dx * r, dz * r) > 1.0) rIn = r; else rOut = r;
    }
    pts.push([dx, dz, (rIn + rOut) / 2]);
  }
  const verts = [], uvs = [], idx = [];
  pts.forEach(([dx, dz, r], i) => {
    verts.push(dx * (r - 6), 0.72, dz * (r - 6), dx * (r + outset), 0.72, dz * (r + outset));
    uvs.push(i * 0.55, 0, i * 0.55, 1);
    if (i < N) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const foam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    map: foamTex.clone(), transparent: true, opacity, depthWrite: false }));
  foam.material.map.needsUpdate = true;
  foam.userData.tex = foam.material.map; foam.userData.baseOpacity = opacity;
  return foam;
}

// Runway top painted as one worn-asphalt canvas: centreline, edge lines,
// threshold piano keys, touchdown marks, tyre scuffs, cracks.
const runwayTex = canvasTex(256, 1024, (ctx, w, h) => {
  ctx.fillStyle = '#45484c'; ctx.fillRect(0, 0, w, h);
  blotch(ctx, w, h, 160, ['#3a3d40', '#53565a', '#414447', '#5b5e5c'], 18, 90, 0.6);
  speckle(ctx, w, h, 24000, ['#676b6d', '#313438', '#7a7e7c', '#2a2d31'], 1, 2.2, 0.8);
  ctx.fillStyle = 'rgba(20,21,23,.35)'; // tyre touchdown scuffs
  for (const y0 of [120, h - 190]) for (let i = 0; i < 26; i++)
    ctx.fillRect(w * 0.34 + rnd() * w * 0.32, y0 + rnd() * 70, 3 + rnd() * 7, 16 + rnd() * 44);
  ctx.strokeStyle = 'rgba(22,24,26,.6)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 20; i++) {
    let x = rnd() * w, y = rnd() * h; ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.5) * 60; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  const paint = 'rgba(238,240,236,.88)';
  ctx.fillStyle = paint;
  ctx.fillRect(10, 0, 5, h); ctx.fillRect(w - 15, 0, 5, h); // edge lines
  for (let y = 60; y < h - 40; y += 92) ctx.fillRect(w / 2 - 4, y, 8, 48); // centreline
  for (const y0 of [14, h - 74]) for (let i = 0; i < 6; i++) // threshold keys
    ctx.fillRect(26 + i * 36, y0, 18, 60);
  speckle(ctx, w, h, 6000, ['#45484c', '#3a3d40'], 1, 3, 0.5); // wear over paint
});
runwayTex.wrapS = runwayTex.wrapT = THREE.ClampToEdgeWrapping;

function buildRunway() {
  const g = new THREE.Group();
  const apron = new THREE.Mesh(new THREE.BoxGeometry(96, 0.7, RUNWAY.length + 54),
    new THREE.MeshStandardMaterial({ map: asphaltTex, color: 0xb9bcba, roughness: 1 }));
  apron.material.map = asphaltTex.clone(); apron.material.map.repeat.set(7, 26);
  apron.material.map.needsUpdate = true;
  apron.position.set(RUNWAY.x, RUNWAY.y - 0.55, RUNWAY.z); apron.receiveShadow = true; g.add(apron);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(34, 1.1, RUNWAY.length),
    new THREE.MeshStandardMaterial({ map: runwayTex, roughness: 0.94 }));
  strip.position.set(RUNWAY.x, RUNWAY.y, RUNWAY.z); strip.receiveShadow = true; g.add(strip);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd76a });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3d3830, roughness: 0.9 });
  const glowMat = new THREE.MeshBasicMaterial({ map: blobTex, color: 0xffc95e, transparent: true, opacity: 0.34, depthWrite: false });
  for (let i = -7; i <= 7; i++) for (const side of [-21, 21]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 3.2, 6), postMat);
    post.position.set(RUNWAY.x + side, RUNWAY.y + 1.6, RUNWAY.z + i * 21); g.add(post);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.0, 10, 8), lampMat);
    lamp.position.set(RUNWAY.x + side, RUNWAY.y + 3.5, RUNWAY.z + i * 21); g.add(lamp);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), glowMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(RUNWAY.x + side, RUNWAY.y + 0.65, RUNWAY.z + i * 21); g.add(pool);
  }
  // Hangar: corrugated walls, big sliding doors, crates and barrels outside.
  const hangar = new THREE.Group();
  const corrTex = canvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#aeb9bc'; ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 14) {
      ctx.fillStyle = 'rgba(70,84,90,.55)'; ctx.fillRect(x, 0, 4, h);
      ctx.fillStyle = 'rgba(240,246,248,.5)'; ctx.fillRect(x + 5, 0, 3, h);
    }
    blotch(ctx, w, h, 50, ['#8a6a4e', '#7d8a8e', '#9aa5a6'], 10, 46, 0.4); // rust weep
    speckle(ctx, w, h, 4000, ['#7d8a8e', '#c2cbcc'], 1, 2.4, 0.5);
  }, 4, 1.4);
  const hWall = new THREE.Mesh(new THREE.BoxGeometry(32, 12.5, 26),
    new THREE.MeshStandardMaterial({ map: corrTex, roughness: 0.55, metalness: 0.45 }));
  hWall.position.y = 6.25; hWall.castShadow = true; hWall.receiveShadow = true; hangar.add(hWall);
  const hRoof = new THREE.Mesh(prismGeo(35, 7.5, 29),
    new THREE.MeshStandardMaterial({ map: roofTex, color: 0x9a6a54, roughness: 0.8, side: THREE.DoubleSide }));
  hRoof.position.y = 12.5; hRoof.castShadow = true; hangar.add(hRoof);
  const hDoor = new THREE.Mesh(new THREE.PlaneGeometry(22, 9.5),
    new THREE.MeshStandardMaterial({ map: corrTex, color: 0x8fa0a6, roughness: 0.5, metalness: 0.5 }));
  hDoor.position.set(0, 4.8, 13.06); hangar.add(hDoor);
  const crateMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.95 });
  [[-13, 15.5, 3.4], [-9.4, 15.8, 2.6], [-11.2, 15.6, 2.2]].forEach(([x, z, s], i) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
    crate.position.set(x, s / 2 + (i === 2 ? 3.2 : 0), z); crate.rotation.y = i * 0.4;
    crate.castShadow = true; hangar.add(crate);
  });
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x7a4a30, roughness: 0.6, metalness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 2.6, 12), barrelMat);
    barrel.position.set(12.5 + (i % 2) * 2.4, 1.3, 14.6 + Math.floor(i / 2) * 2.4);
    barrel.castShadow = true; hangar.add(barrel);
  }
  hangar.position.set(RUNWAY.x + 60, islandHeight(RUNWAY.x + 60, 248), 248);
  hangar.rotation.y = -0.12; g.add(hangar);
  // Windsock on a pole by the threshold.
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 13, 6), postMat);
  pole.position.set(RUNWAY.x - 30, RUNWAY.y + 6.5, 196); g.add(pole);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(1.5, 7.5, 10, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xe06a28, roughness: 0.8, side: THREE.DoubleSide }));
  sock.rotation.z = Math.PI / 2 - 0.32; sock.position.set(RUNWAY.x - 26.4, RUNWAY.y + 12.6, 196); g.add(sock);
  return g;
}

// Triangular-prism roof with UVs so tile texture runs down both slopes.
function prismGeo(w, h, d) {
  const hw = w / 2, hd = d / 2;
  const v = [
    -hw, 0, -hd, hw, 0, -hd, 0, h, -hd,
    hw, 0, hd, -hw, 0, hd, 0, h, hd,
    -hw, 0, hd, -hw, 0, -hd, 0, h, -hd, -hw, 0, hd, 0, h, -hd, 0, h, hd,
    hw, 0, -hd, hw, 0, hd, 0, h, hd, hw, 0, -hd, 0, h, hd, 0, h, -hd,
  ];
  const uv = [];
  for (let i = 0; i < v.length; i += 3) uv.push((v[i] + hw) / w * 2.2, (v[i + 2] + hd) / d * 2.2 + v[i + 1] / h);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}
const unitBox = new THREE.BoxGeometry(1, 1, 1);
function box(mat, w, h, d, x, y, z, parent, shadow = false) {
  const m = new THREE.Mesh(unitBox, mat);
  m.scale.set(w, h, d); m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  parent.add(m); return m;
}

function buildVillage(sunset) {
  const g = new THREE.Group();
  let s = 1234; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const wallTones = [0xf0e6d2, 0xe8d5b8, 0xe3d2c2, 0xd8dfcc, 0xe9d8d0, 0xded2b4, 0xe6c9a2, 0xd9e2e4];
  const roofTones = [0xb85c3c, 0x9c4e36, 0xc4764a, 0x8a5a40, 0xa85f3e, 0x74584a, 0x96503c];
  const wallMats = wallTones.map(t => new THREE.MeshStandardMaterial({ map: plasterTex, normalMap: plasterN, normalScale: new THREE.Vector2(0.7, 0.7), roughnessMap: roughTex, color: t, roughness: 0.96 }));
  const roofMats = roofTones.map(t => new THREE.MeshStandardMaterial({ map: roofTex, normalMap: roofN, roughnessMap: roughTex, color: t, roughness: 0.92, side: THREE.DoubleSide }));
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, normalMap: stoneN, roughness: 1 });
  const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, normalMap: brickN, roughness: 0.95 });
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, normalMap: woodN, roughness: 0.95 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e4, roughness: 0.8 });
  const doorMats = [0x5d4030, 0x37505a, 0x6e3a2e, 0x44583c].map(t =>
    new THREE.MeshStandardMaterial({ map: woodTex, color: t, roughness: 0.85 }));
  const glassDay = new THREE.MeshStandardMaterial({ color: 0xa8c8dc, roughness: 0.08, metalness: 0.85, emissive: 0x2a4256, emissiveIntensity: 0.55 });
  const glassLit = new THREE.MeshStandardMaterial({ color: 0xffc26a, emissive: 0xffa63e, emissiveIntensity: 1.5, roughness: 0.4 });
  const aoMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.5, depthWrite: false });
  const gardenMat = new THREE.MeshStandardMaterial({ color: 0x4d7a38, map: detailTex, roughness: 1 });

  function window_(parent, x, y, z, rotY, lit) {
    const holder = new THREE.Group(); holder.position.set(x, y, z); holder.rotation.y = rotY;
    box(trimMat, 2.5, 3.1, 0.24, 0, 0, 0, holder);                       // frame
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.6), lit ? glassLit : glassDay);
    glass.position.z = 0.15; holder.add(glass);
    box(trimMat, 0.16, 2.6, 0.1, 0, 0, 0.2, holder);                     // mullions
    box(trimMat, 2.0, 0.16, 0.1, 0, 0, 0.2, holder);
    box(trimMat, 2.9, 0.28, 0.55, 0, -1.68, 0.16, holder);               // sill
    parent.add(holder);
  }

  function house(x, z, rot) {
    const y = islandHeight(x, z);
    const twoStory = rand() < 0.3;
    const w = 12 + rand() * 7, d = 10.5 + rand() * 6;
    const hgt = twoStory ? 13.5 + rand() * 2.5 : 8 + rand() * 3.6;
    const roofH = 4.4 + rand() * 2.4;
    const home = new THREE.Group();
    const wallMat = wallMats[Math.floor(rand() * wallMats.length)];
    const roofMat = roofMats[Math.floor(rand() * roofMats.length)];
    // contact shadow + garden plot ground the building
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(w * 2.1, d * 2.1), aoMat);
    ao.rotation.x = -Math.PI / 2; ao.position.y = 0.22; home.add(ao);
    const garden = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.7, d * 0.85), gardenMat);
    garden.rotation.x = -Math.PI / 2; garden.position.set(0, 0.3, d * 0.95);
    garden.receiveShadow = true; home.add(garden);
    box(stoneMat, w + 0.7, 1.7, d + 0.7, 0, 0.85, 0, home, true);       // stone foundation
    box(wallMat, w, hgt, d, 0, 1.2 + hgt / 2, 0, home, true);           // plaster walls
    if (rand() < 0.34) { // side annex
      const aw = w * 0.52, ah = hgt * 0.62;
      box(wallMat, aw, ah, d * 0.8, w / 2 + aw / 2 - 0.4, 1.2 + ah / 2, 0, home, true);
      const aRoof = new THREE.Mesh(prismGeo(aw + 1.8, roofH * 0.62, d * 0.8 + 1.8), roofMat);
      aRoof.position.set(w / 2 + aw / 2 - 0.4, 1.2 + ah, 0); aRoof.castShadow = true; home.add(aRoof);
    }
    const topY = 1.2 + hgt;
    const roof = new THREE.Mesh(prismGeo(w + 3.0, roofH, d + 3.0), roofMat);
    roof.position.y = topY; roof.castShadow = true; roof.receiveShadow = true; home.add(roof);
    // gable triangles in wall plaster, ridge beam, eaves shadow line
    for (const side of [-1, 1]) {
      const shape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, roofH - 0.25)]);
      const gable = new THREE.Mesh(new THREE.ShapeGeometry(shape), wallMat);
      gable.position.set(0, topY, side * (d / 2 - 0.05));
      if (side < 0) gable.rotation.y = Math.PI;
      home.add(gable);
      if (rand() < 0.6) window_(home, 0, topY + roofH * 0.38, side * (d / 2 + 0.1), side > 0 ? 0 : Math.PI, rand() < 0.4);
    }
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, d + 3.1, 8),
      new THREE.MeshStandardMaterial({ map: roofTex, color: 0x8a5a44, roughness: 0.9 }));
    ridge.rotation.x = Math.PI / 2; ridge.position.y = topY + roofH + 0.1; home.add(ridge);
    box(new THREE.MeshBasicMaterial({ color: 0x2c241c, transparent: true, opacity: 0.4 }),
      w + 2.6, 0.85, d + 2.6, 0, topY - 0.42, 0, home);                 // eaves shade
    const chimney = box(brickMat, 1.7, 4.2, 1.7, w * 0.27, topY + roofH * 0.72, (rand() - 0.5) * d * 0.4, home, true);
    box(stoneMat, 2.1, 0.5, 2.1, chimney.position.x, chimney.position.y + 2.2, chimney.position.z, home);
    // windows: front + back, two rows on two-storey houses
    const rows = twoStory ? [0.32, 0.72] : [0.55];
    for (const side of [-1, 1]) for (const ry of rows) for (let k = -1; k <= 1; k++) {
      if (side > 0 && ry === rows[0] && k === 0) continue;              // door spot
      if (rand() < 0.14) continue;
      window_(home, k * w * 0.31, 1.2 + hgt * ry, side * (d / 2 + 0.12), side > 0 ? 0 : Math.PI, rand() < 0.42);
      if (rand() < 0.4) { // shutters
        const shMat = doorMats[Math.floor(rand() * doorMats.length)];
        box(shMat, 0.95, 2.9, 0.14, k * w * 0.31 - 1.85, 1.2 + hgt * ry, side * (d / 2 + 0.18), home);
        box(shMat, 0.95, 2.9, 0.14, k * w * 0.31 + 1.85, 1.2 + hgt * ry, side * (d / 2 + 0.18), home);
      }
    }
    // door + porch with posts and its own little roof
    box(doorMats[Math.floor(rand() * doorMats.length)], 2.7, 4.9, 0.3, 0, 3.6, d / 2 + 0.14, home);
    box(trimMat, 3.3, 0.35, 0.5, 0, 6.2, d / 2 + 0.2, home);
    box(stoneMat, 5.6, 0.55, 3.4, 0, 0.95, d / 2 + 1.9, home, true);   // porch slab
    for (const px of [-2.4, 2.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 4.9, 8), woodMat);
      post.position.set(px, 3.6, d / 2 + 3.2); post.castShadow = true; home.add(post);
    }
    const porchRoof = box(roofMat, 6.4, 0.4, 4.3, 0, 6.25, d / 2 + 2.0, home, true);
    porchRoof.rotation.x = 0.16;
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc95e }));
    lantern.position.set(2.1, 5.3, d / 2 + 0.75); home.add(lantern);
    // picket fence along the garden front
    const fenceMat = rand() < 0.5 ? trimMat : woodMat;
    for (let i = 0; i <= 8; i++) {
      if (i === 4) continue;                                            // gate gap
      box(fenceMat, 0.42, 2.0, 0.16, -w * 0.8 + i * w * 0.2, 1.15, d * 1.36, home);
    }
    box(fenceMat, w * 1.62, 0.3, 0.14, 0, 1.7, d * 1.36, home);
    if (rand() < 0.4) { // TV antenna
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 5.5, 5),
        new THREE.MeshStandardMaterial({ color: 0x555c60, metalness: 0.7, roughness: 0.4 }));
      mast.position.set(-w * 0.3, topY + roofH + 2.2, 0); home.add(mast);
      box(mast.material, 3.2, 0.14, 0.14, -w * 0.3, topY + roofH + 4.4, 0, home);
      box(mast.material, 2.4, 0.14, 0.14, -w * 0.3, topY + roofH + 3.5, 0, home);
    }
    home.position.set(x, y - 0.55, z); home.rotation.y = rot;
    g.add(home);
  }

  const clusters = [
    { cx: -125, cz: 295, n: 20, spread: 88 }, { cx: 170, cz: 325, n: 18, spread: 80 },
    { cx: -65, cz: 160, n: 10, spread: 64 }, { cx: 235, cz: 465, n: 9, spread: 60 },
  ];
  for (const cl of clusters) for (let i = 0; i < cl.n; i++) {
    const x = cl.cx + (rand() - 0.5) * 2 * cl.spread, z = cl.cz + (rand() - 0.5) * 2 * cl.spread;
    if (Math.abs(x - RUNWAY.x) < 66 && Math.abs(z - RUNWAY.z) < 220) continue;
    const h = islandHeight(x, z);
    if (h < 5 || h > 46) continue;
    // mostly street-grid alignment, slight jitter — random angles read fake
    house(x, z, (rand() - 0.5) * 0.35 + (rand() < 0.42 ? Math.PI / 2 : 0));
  }
  // Church with clock tower anchoring the main village.
  const church = new THREE.Group();
  const cx = -118, cz = 262, cy = islandHeight(cx, cz);
  box(stoneMat, 17, 1.8, 30, 0, 0.9, 0, church, true);
  box(wallMats[0], 15, 13, 28, 0, 8.3, 0, church, true);
  const cRoof = new THREE.Mesh(prismGeo(18, 8, 31), roofMats[1]);
  cRoof.position.y = 14.8; cRoof.castShadow = true; church.add(cRoof);
  box(stoneMat, 8.5, 30, 8.5, 0, 15, 17.5, church, true);               // tower
  const spire = new THREE.Mesh(new THREE.ConeGeometry(6.4, 13, 4),
    new THREE.MeshStandardMaterial({ map: roofTex, color: 0x4e5e66, roughness: 0.7 }));
  spire.position.set(0, 36.5, 17.5); spire.rotation.y = Math.PI / 4; spire.castShadow = true; church.add(spire);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(2.7, 24),
    new THREE.MeshBasicMaterial({ color: 0xf6efdc }));
  clock.position.set(0, 25.5, 21.85); church.add(clock);
  box(new THREE.MeshBasicMaterial({ color: 0x2c2c2c }), 0.3, 2.1, 0.1, 0, 26.1, 21.95, church);
  const hand = box(new THREE.MeshBasicMaterial({ color: 0x2c2c2c }), 0.3, 1.6, 0.1, 0.55, 25.2, 21.95, church);
  hand.rotation.z = -1.1;
  for (const side of [-1, 1]) for (let k = -1; k <= 1; k++)
    window_(church, side * 7.62, 9.5, k * 8.5, side > 0 ? Math.PI / 2 : -Math.PI / 2, true);
  church.position.set(cx, cy - 0.5, cz); church.rotation.y = 0.22;
  g.add(church);
  // Lighthouse: stone base, striped tower, gallery railing, lit lamp room.
  const lx = 118, lz = 452, ly = islandHeight(lx, lz);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 10.4, 4.5, 14), stoneMat);
  base.position.set(lx, ly + 1.6, lz); base.castShadow = true; g.add(base);
  for (let i = 0; i < 5; i++) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(5.2 - i * 0.4, 5.7 - i * 0.4, 9.4, 18),
      new THREE.MeshStandardMaterial({ map: plasterTex, color: i % 2 ? 0xc04034 : 0xf0eadc, roughness: 0.8 }));
    band.position.set(lx, ly + 8.4 + i * 9.4, lz); band.castShadow = true; g.add(band);
  }
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.7, 18),
    new THREE.MeshStandardMaterial({ color: 0x37424c, roughness: 0.6, metalness: 0.4 }));
  gallery.position.set(lx, ly + 55.4, lz); g.add(gallery);
  const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 4.8, 12),
    new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc95e, emissiveIntensity: 1.6 }));
  lampRoom.position.set(lx, ly + 58.2, lz); g.add(lampRoom);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(4.3, 4.6, 12),
    new THREE.MeshStandardMaterial({ map: roofTex, color: 0x37424c, roughness: 0.75 }));
  cap.position.set(lx, ly + 62.8, lz); cap.castShadow = true; g.add(cap);
  if (sunset) { // rotating beam cone, additive, fades with distance
    const beam = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(46, 620, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.13,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    cone.rotation.z = Math.PI / 2; cone.position.x = 310; beam.add(cone);
    const cone2 = cone.clone(); cone2.rotation.z = -Math.PI / 2; cone2.position.x = -310; beam.add(cone2);
    beam.position.set(lx, ly + 58.2, lz); g.add(beam);
    g.userData.beam = beam;
  }
  return g;
}

// Asphalt roads draped over terrain, dashed centreline, lit street lamps.
function buildRoads() {
  const g = new THREE.Group();
  const roadTex = asphaltTex.clone(); roadTex.repeat.set(1, 2.4); roadTex.needsUpdate = true;
  const roadN = asphaltN.clone(); roadN.repeat.set(1, 2.4); roadN.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ map: roadTex, normalMap: roadN, roughnessMap: roughTex, color: 0xcfd0cc, roughness: 1 });
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xe8e4d2, transparent: true, opacity: 0.75 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3a3f42, roughness: 0.7, metalness: 0.4 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  const routes = [
    [[-125, 295], [-35, 328], [14, 382]], [[170, 325], [98, 348], [66, 402]],
    [[-125, 295], [-98, 222], [-65, 160]], [[170, 325], [208, 402], [235, 465]],
    [[-65, 160], [28, 188], [118, 232], [170, 325]],
  ];
  let lampFlip = 0;
  for (const route of routes) for (let sIdx = 0; sIdx < route.length - 1; sIdx++) {
    const [ax, az] = route[sIdx], [bx, bz] = route[sIdx + 1];
    const steps = Math.max(4, Math.floor(Math.hypot(bx - ax, bz - az) / 15));
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.4, 16), mat);
      seg.position.set(x, islandHeight(x, z) + 0.3, z);
      seg.rotation.y = Math.atan2(bx - ax, bz - az);
      seg.receiveShadow = true; g.add(seg);
      if (i % 2 === 0) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 4.6), dashMat);
        dash.position.set(x, islandHeight(x, z) + 0.56, z); dash.rotation.y = seg.rotation.y; g.add(dash);
      }
      if (i % 4 === 2) { // street lamp, alternating sides
        lampFlip++;
        const side = lampFlip % 2 ? 1 : -1;
        const px = x + Math.cos(seg.rotation.y) * 5.2 * side, pz = z - Math.sin(seg.rotation.y) * 5.2 * side;
        const py = islandHeight(px, pz);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 7.6, 6), postMat);
        post.position.set(px, py + 3.8, pz); post.castShadow = true; g.add(post);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), lampMat);
        head.position.set(px, py + 7.9, pz); g.add(head);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: blobTex, color: 0xffc95e,
          transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
        glow.scale.set(11, 11, 1); glow.position.copy(head.position); g.add(glow);
      }
    }
  }
  return g;
}

function buildTrees() {
  const g = new THREE.Group();
  let s = 777; const rand = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const spots = [];
  for (let i = 0; i < 9000 && spots.length < 1750; i++) {
    const x = (rand() - 0.5) * 1900, z = (rand() - 0.5) * 1900, h = islandHeight(x, z);
    if (h < 5.5 || h > 104) continue;
    if (Math.abs(x - RUNWAY.x) < 68 && Math.abs(z - RUNWAY.z) < 228) continue;
    if (Math.hypot(x + 125, z - 295) < 82 || Math.hypot(x - 170, z - 325) < 76) continue;
    if (Math.hypot(x + 65, z - 160) < 54 || Math.hypot(x - 235, z - 465) < 50) continue;
    // denser on mid slopes (forest belt), sparser in fields
    const density = h > 26 && h < 96 ? 0.92 : 0.34;
    if (rand() > density) continue;
    spots.push([x, z, h, 0.72 + rand() * 1.15, rand()]);
  }
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const trunkMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x8a7256, roughness: 1 });
  const leafMat = () => new THREE.MeshStandardMaterial({ map: foliageTex, normalMap: foliageN, flatShading: true, roughness: 0.97 });
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.95, 5.6, 6), trunkMat, spots.length);
  const jitter = (geo, amt) => {
    const pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const y = pa.getY(i);
      const k = 1 + (hash2(pa.getX(i) * 3.1, pa.getZ(i) * 2.7 + y) - 0.5) * amt;
      pa.setX(i, pa.getX(i) * k); pa.setZ(i, pa.getZ(i) * k);
      pa.setY(i, y + (hash2(pa.getX(i), y * 1.3) - 0.5) * amt * 2.2);
    }
    geo.computeVertexNormals(); return geo;
  };
  const pine1 = new THREE.InstancedMesh(jitter(new THREE.ConeGeometry(5.0, 8.2, 13, 4), 0.55), leafMat(), spots.length);
  const pine2 = new THREE.InstancedMesh(jitter(new THREE.ConeGeometry(3.8, 7.0, 13, 4), 0.55), leafMat(), spots.length);
  const pine3 = new THREE.InstancedMesh(jitter(new THREE.ConeGeometry(2.4, 5.4, 11, 3), 0.5), leafMat(), spots.length);
  const round = new THREE.InstancedMesh(jitter(new THREE.IcosahedronGeometry(4.7, 2), 0.34), leafMat(), spots.length);
  const cypress = new THREE.InstancedMesh(jitter(new THREE.ConeGeometry(2.1, 17, 9, 4), 0.3), leafMat(), spots.length);
  const ao = new THREE.InstancedMesh(new THREE.PlaneGeometry(11, 11),
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.42, depthWrite: false }), spots.length);
  let pines = 0, rounds = 0, cyps = 0;
  spots.forEach(([x, z, h, sc, kind], i) => {
    dummy.rotation.set(0, kind * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.position.set(x, h + 2.6 * sc, z); dummy.updateMatrix();
    trunk.setMatrixAt(i, dummy.matrix);
    dummy.rotation.set(-Math.PI / 2, 0, kind * 3); dummy.scale.setScalar(sc);
    dummy.position.set(x + 1.2, h + 0.34, z + 0.8); dummy.updateMatrix();
    ao.setMatrixAt(i, dummy.matrix);
    dummy.rotation.set(0, kind * Math.PI * 2, 0);
    if (kind > 0.93) col.setHSL(0.07, 0.45, 0.27); // a few autumn trees
    else col.setHSL(0.32 + kind * 0.06, 0.33, 0.3 + kind * 0.11);
    if (kind >= 0.66 && kind < 0.8) {
      dummy.scale.set(sc, sc * (0.9 + kind), sc);
      dummy.position.set(x, h + 10.5 * sc, z); dummy.updateMatrix();
      cypress.setMatrixAt(cyps, dummy.matrix);
      cypress.setColorAt(cyps, col.setHSL(0.36, 0.36, 0.27));
      cyps++;
    } else if (kind < 0.66) {
      dummy.scale.setScalar(sc);
      dummy.position.set(x, h + 8.2 * sc, z); dummy.updateMatrix();
      pine1.setMatrixAt(pines, dummy.matrix); pine1.setColorAt(pines, col);
      dummy.position.set(x, h + 12.4 * sc, z); dummy.updateMatrix();
      pine2.setMatrixAt(pines, dummy.matrix); pine2.setColorAt(pines, col.clone().offsetHSL(0, 0, 0.03));
      dummy.position.set(x, h + 16.2 * sc, z); dummy.updateMatrix();
      pine3.setMatrixAt(pines, dummy.matrix); pine3.setColorAt(pines, col.clone().offsetHSL(0, 0, 0.06));
      pines++;
    } else {
      dummy.scale.set(sc, sc * 0.84, sc);
      dummy.position.set(x, h + 9.4 * sc, z); dummy.updateMatrix();
      round.setMatrixAt(rounds, dummy.matrix);
      round.setColorAt(rounds, col.offsetHSL(0.02, 0.05, 0.045));
      rounds++;
    }
  });
  pine1.count = pine2.count = pine3.count = pines; round.count = rounds; cypress.count = cyps;
  for (const m of [trunk, pine1, pine2, pine3, round, cypress]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
  g.add(ao);
  return g;
}

function buildRocksBushes() {
  const g = new THREE.Group();
  let s = 31337; const rand = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.6, 0),
    new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 1 }), 340);
  let placed = 0;
  for (let i = 0; i < 4000 && placed < 340; i++) {
    const x = (rand() - 0.5) * 2000, z = (rand() - 0.5) * 2000, h = islandHeight(x, z);
    const shore = h > -2 && h < 6, slope = h > 62;
    if (!shore && !slope) continue;
    if (Math.abs(x - RUNWAY.x) < 70 && Math.abs(z - RUNWAY.z) < 230) continue;
    dummy.position.set(x, Math.max(h, 0.2) + 0.5, z);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.scale.set(0.5 + rand() * 1.7, 0.45 + rand() * 1.1, 0.5 + rand() * 1.7);
    dummy.updateMatrix(); rocks.setMatrixAt(placed, dummy.matrix);
    rocks.setColorAt(placed, col.setHSL(0.09, 0.08 + rand() * 0.08, 0.34 + rand() * 0.2));
    placed++;
  }
  rocks.count = placed; rocks.castShadow = true; rocks.receiveShadow = true; g.add(rocks);
  const bushes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.9, 1),
    new THREE.MeshStandardMaterial({ map: foliageTex, normalMap: foliageN, flatShading: true, roughness: 1 }), 420);
  placed = 0;
  for (let i = 0; i < 5000 && placed < 420; i++) {
    const nearVillage = rand() < 0.55;
    const x = nearVillage ? -260 + rand() * 560 : (rand() - 0.5) * 1600;
    const z = nearVillage ? 90 + rand() * 480 : (rand() - 0.5) * 1600;
    const h = islandHeight(x, z);
    if (h < 6 || h > 58) continue;
    if (Math.abs(x - RUNWAY.x) < 62 && Math.abs(z - RUNWAY.z) < 222) continue;
    dummy.position.set(x, h + 1.1, z);
    dummy.rotation.set(0, rand() * 6.3, 0);
    const sc = 0.7 + rand() * 1.3;
    dummy.scale.set(sc, sc * 0.72, sc); dummy.updateMatrix();
    bushes.setMatrixAt(placed, dummy.matrix);
    bushes.setColorAt(placed, col.setHSL(0.33 + rand() * 0.05, 0.42, 0.34 + rand() * 0.12));
    placed++;
  }
  bushes.count = placed; bushes.castShadow = true; g.add(bushes);
  return g;
}

// Wooden pier into the south bay with moored fishing boats.
function buildHarbour() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.95 });
  const darkWood = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x9a7c5c, roughness: 1 });
  const ax = 168, az = 492, bx = 196, bz = 612;
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(9, 0.7, 8.4), woodMat);
    plank.position.set(x, 3.1, z); plank.rotation.y = Math.atan2(bx - ax, bz - az);
    plank.castShadow = true; plank.receiveShadow = true; g.add(plank);
    for (const side of [-3.8, 3.8]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 7.5, 7), darkWood);
      pile.position.set(x + Math.cos(plank.rotation.y) * side, 0.4, z - Math.sin(plank.rotation.y) * side);
      g.add(pile);
    }
  }
  const hullTones = [0x9c4a34, 0x2e5e6e, 0xd8d2c2, 0x4a6e4e];
  [[212, 566, 0.5], [176, 606, -0.4], [224, 622, 0.9], [158, 548, 0.2]].forEach(([x, z, rot], i) => {
    const boat = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ map: woodTex, color: hullTones[i], roughness: 0.8 });
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.1, 13, 8), hullMat);
    hull.rotation.z = Math.PI / 2; hull.rotation.y = Math.PI / 2;
    hull.scale.set(1, 1, 0.62); hull.position.y = 1.1; hull.castShadow = true; boat.add(hull);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.5, 11.5), darkWood);
    rim.position.y = 2.6; boat.add(rim);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 13, 6), darkWood);
    mast.position.y = 8.4; boat.add(mast);
    const sailShape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, 10.5), new THREE.Vector2(5.6, 0.8)]);
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape),
      new THREE.MeshStandardMaterial({ color: 0xf2ecdc, roughness: 0.9, side: THREE.DoubleSide }));
    sail.position.set(0.3, 3.4, 0); sail.rotation.y = Math.PI / 2; boat.add(sail);
    boat.position.set(x, 0.35, z); boat.rotation.y = rot;
    g.add(boat);
  });
  return g;
}

// Soft moving cloud shadows: big dark blobs drifting over land and sea.
function buildCloudShadows() {
  const g = new THREE.Group();
  let s = 515; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const mat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.17, depthWrite: false });
  for (let i = 0; i < 16; i++) {
    const x = (rand() - 0.5) * 1900, z = (rand() - 0.5) * 1900;
    const size = 260 + rand() * 380;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.72), mat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = rand() * 3;
    m.position.set(x, Math.max(islandHeight(x, z), 0) + 3.2, z);
    m.renderOrder = 2; g.add(m);
  }
  return g;
}

function buildMist(sunset) {
  const g = new THREE.Group();
  const mat = new THREE.SpriteMaterial({
    map: cloudTex, transparent: true, opacity: sunset ? 0.14 : 0.1, depthWrite: false,
    color: sunset ? 0xffd9b8 : 0xeaf4fa });
  [[-160, 66, -60, 620], [180, 84, -190, 540], [-420, 58, 90, 480], [60, 48, 120, 560]].forEach(([x, y, z, w]) => {
    const sp = new THREE.Sprite(mat);
    sp.position.set(x, y, z); sp.scale.set(w, w * 0.2, 1); g.add(sp);
  });
  return g;
}

function buildClouds(sunset) {
  const g = new THREE.Group();
  let s = 31; const rand = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { // cumulus clusters: stacked puffs, soft alpha
    const a = rand() * Math.PI * 2, rad = 520 + rand() * 2100;
    const cx = Math.cos(a) * rad, cz = Math.sin(a) * rad, cy = 560 + rand() * 340;
    const puffs = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < puffs; k++) {
      const mat = new THREE.SpriteMaterial({
        map: cloudTex, transparent: true, depthWrite: false,
        opacity: 0.1 + rand() * 0.12, color: sunset ? 0xffd3ae : 0xf4f8fc });
      const sp = new THREE.Sprite(mat);
      const w = 170 + rand() * 300;
      sp.position.set(cx + (rand() - 0.5) * 260, cy + k * 26 + (rand() - 0.5) * 40, cz + (rand() - 0.5) * 160);
      sp.scale.set(w * 1.25, w * (0.24 + rand() * 0.1), 1);
      g.add(sp);
    }
  }
  return g;
}

function buildBirds() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x26313a, side: THREE.DoubleSide });
  let s = 808; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 14; i++) {
    const bird = new THREE.Group();
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), mat);
      wing.position.x = side * 1.6; wing.rotation.z = side * 0.5; bird.add(wing);
    }
    bird.position.set(-260 + rand() * 520, 150 + rand() * 90, -160 + rand() * 460);
    bird.rotation.y = rand() * 6.3;
    g.add(bird);
  }
  return g;
}

// Instanced crossed-plane grass tufts where the camera flies low.
function buildGrassTufts() {
  let s = 606; const rand = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const blade = new THREE.PlaneGeometry(4.6, 2.6); blade.translate(0, 1.3, 0);
  const mat = new THREE.MeshStandardMaterial({ map: grassBladeTex, alphaTest: 0.32,
    side: THREE.DoubleSide, roughness: 1 });
  const COUNT = 1100;
  const a = new THREE.InstancedMesh(blade, mat, COUNT);
  const b = new THREE.InstancedMesh(blade, mat, COUNT);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  let placed = 0;
  for (let i = 0; i < 9000 && placed < COUNT; i++) {
    const near = rand();
    const x = near < 0.6 ? -300 + rand() * 640 : (rand() - 0.5) * 1300;
    const z = near < 0.6 ? 60 + rand() * 560 : (rand() - 0.5) * 1300;
    const h = islandHeight(x, z);
    if (h < 6 || h > 40) continue;
    if (Math.abs(x - RUNWAY.x) < 30 && Math.abs(z - RUNWAY.z) < 175) continue;
    const sc = 0.55 + rand() * 0.95, rot = rand() * Math.PI;
    dummy.position.set(x, h + 0.15, z); dummy.scale.setScalar(sc);
    dummy.rotation.set(0, rot, 0); dummy.updateMatrix(); a.setMatrixAt(placed, dummy.matrix);
    dummy.rotation.set(0, rot + Math.PI / 2, 0); dummy.updateMatrix(); b.setMatrixAt(placed, dummy.matrix);
    col.setHSL(0.3 + rand() * 0.05, 0.4, 0.52 + rand() * 0.18);
    a.setColorAt(placed, col); b.setColorAt(placed, col);
    placed++;
  }
  a.count = b.count = placed;
  const g = new THREE.Group(); g.add(a, b); return g;
}

// Living village: cars on the roads, power poles with sagging wires,
// chimney smoke. Cars/smoke are animated from main.js.
function buildLife(sunset) {
  const group = new THREE.Group();
  let s = 2024; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const routes = [
    [[-125, 295], [-35, 328], [14, 382]], [[170, 325], [98, 348], [66, 402]],
    [[-125, 295], [-98, 222], [-65, 160]], [[-65, 160], [28, 188], [118, 232], [170, 325]],
  ];
  const carTones = [0xb8bcc0, 0x8a3324, 0x2e4e6e, 0xd8d2c2, 0x3e5c3a, 0x705a30];
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x2a3a46, roughness: 0.15, metalness: 0.7 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x1c1e20, roughness: 0.95 });
  const cars = [];
  for (let i = 0; i < 7; i++) {
    const car = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: carTones[i % carTones.length],
      roughness: 0.32, metalness: 0.55 });
    const body = new THREE.Mesh(unitBox, bodyMat);
    body.scale.set(3.1, 1.25, 6.6); body.position.y = 1.25; body.castShadow = true; car.add(body);
    const cabin = new THREE.Mesh(unitBox, glassMat);
    cabin.scale.set(2.7, 1.15, 3.4); cabin.position.set(0, 2.35, -0.2); car.add(cabin);
    const roof = new THREE.Mesh(unitBox, bodyMat);
    roof.scale.set(2.85, 0.28, 3.6); roof.position.set(0, 3.0, -0.2); car.add(roof);
    for (const [wx, wz] of [[-1.45, 2.1], [1.45, 2.1], [-1.45, -2.1], [1.45, -2.1]]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.5, 12), tyreMat);
      wheel.rotation.z = Math.PI / 2; wheel.position.set(wx, 0.72, wz); car.add(wheel);
    }
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8),
        new THREE.MeshBasicMaterial({ color: sunset ? 0xffe9a8 : 0xf2ecd8 }));
      lamp.position.set(side * 1.05, 1.35, 3.32); car.add(lamp);
    }
    group.add(car);
    cars.push({ mesh: car, route: routes[i % routes.length], t: rand(),
      speed: (0.014 + rand() * 0.012) * (i % 2 ? 1 : -1), lane: i % 2 ? 1.9 : -1.9 });
  }
  // Power poles + catenary wires along the north road.
  const poleMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x8a7256, roughness: 1 });
  const wireMat = new THREE.LineBasicMaterial({ color: 0x22282e, transparent: true, opacity: 0.75 });
  const poleRoute = [[-125, 295], [-98, 222], [-65, 160], [28, 188], [118, 232], [170, 325]];
  const tops = [];
  for (let seg = 0; seg < poleRoute.length - 1; seg++) {
    const [ax, az] = poleRoute[seg], [bx, bz] = poleRoute[seg + 1];
    const steps = Math.max(2, Math.floor(Math.hypot(bx - ax, bz - az) / 46));
    for (let i = seg ? 1 : 0; i <= steps; i++) {
      const t = i / steps, x = ax + (bx - ax) * t + 7, z = az + (bz - az) * t + 4;
      const y = islandHeight(x, z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.48, 15, 7), poleMat);
      pole.position.set(x, y + 7.5, z); pole.castShadow = true; group.add(pole);
      const cross = new THREE.Mesh(unitBox, poleMat);
      cross.scale.set(5.4, 0.42, 0.42); cross.position.set(x, y + 14.2, z);
      cross.rotation.y = Math.atan2(bx - ax, bz - az); group.add(cross);
      tops.push(new THREE.Vector3(x, y + 14.4, z));
    }
  }
  for (let i = 0; i < tops.length - 1; i++) for (const off of [-2.3, 2.3]) {
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, p = tops[i].clone().lerp(tops[i + 1], t);
      p.y -= Math.sin(t * Math.PI) * 2.6; p.x += off * 0.7; pts.push(p);
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
  }
  // Chimney smoke: soft sprites rising and swelling, recycled.
  const smoke = [];
  const smokeSpots = [[-140, 300], [-104, 278], [158, 312], [186, 340], [-72, 172], [228, 452], [-122, 322], [146, 298]];
  for (const [x, z] of smokeSpots) {
    const y = islandHeight(x, z);
    for (let k = 0; k < 5; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true,
        opacity: 0.16, depthWrite: false, color: sunset ? 0xe8c8b0 : 0xdfe6ea }));
      sp.position.set(x, y + 16, z); group.add(sp);
      smoke.push({ sp, x, y: y + 15.5, z, phase: (k / 5 + rand() * 0.1) % 1 });
    }
  }
  return { group, cars, smoke };
}
