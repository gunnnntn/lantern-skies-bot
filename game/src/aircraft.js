// The courier plane "Kunyit": a built-looking little prop plane with a lit
// cockpit, spinning propeller, nav lights and a lantern cargo pod.
export function buildAircraft() {
  const plane = new THREE.Group();
  // Painted-metal skin: panel lines, rivets and exhaust grime on canvas.
  const skinCv = document.createElement('canvas'); skinCv.width = skinCv.height = 256;
  const sx = skinCv.getContext('2d');
  sx.fillStyle = '#f2e7d0'; sx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    sx.globalAlpha = 0.12 + Math.random() * 0.2;
    sx.fillStyle = ['#d9cbae', '#e6dcc4', '#c9b995'][i % 3];
    sx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  for (let i = 0; i < 46; i++) { // exhaust/oil weathering streaks
    sx.globalAlpha = 0.05 + Math.random() * 0.13; sx.fillStyle = '#5c4a34';
    sx.fillRect(Math.random() * 256, Math.random() * 200, 2 + Math.random() * 4, 22 + Math.random() * 60);
  }
  sx.globalAlpha = 1; sx.strokeStyle = 'rgba(110,96,72,.55)'; sx.lineWidth = 1.4;
  for (let y = 0; y <= 256; y += 42) { sx.beginPath(); sx.moveTo(0, y); sx.lineTo(256, y); sx.stroke(); }
  for (let x = 0; x <= 256; x += 64) { sx.beginPath(); sx.moveTo(x, 0); sx.lineTo(x, 256); sx.stroke(); }
  sx.fillStyle = 'rgba(90,78,58,.8)';
  for (let y = 4; y < 256; y += 42) for (let x = 6; x < 256; x += 16) sx.fillRect(x, y, 2, 2);
  const skinTex = new THREE.CanvasTexture(skinCv);
  skinTex.wrapS = skinTex.wrapT = THREE.RepeatWrapping; skinTex.repeat.set(3, 2);
  if (THREE.SRGBColorSpace) skinTex.colorSpace = THREE.SRGBColorSpace;
  const cream = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.34, metalness: 0.38 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x1a5763, roughness: 0.42, metalness: 0.35 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xbc501e, roughness: 0.46, metalness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.7 });

  const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(1.55, 7.5, 6, 14), cream);
  fuselage.rotation.x = Math.PI / 2; fuselage.castShadow = true; plane.add(fuselage);
  const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(1.58, 2.2, 4, 14), orange);
  stripe.rotation.x = Math.PI / 2; stripe.position.z = 2.4; plane.add(stripe);

  const glassCv = document.createElement('canvas'); glassCv.width = 128; glassCv.height = 128;
  const gg = glassCv.getContext('2d');
  const grad = gg.createLinearGradient(0, 0, 40, 128);
  grad.addColorStop(0, '#d9eefc'); grad.addColorStop(0.45, '#7fb2d4');
  grad.addColorStop(0.72, '#3c5c74'); grad.addColorStop(1, '#24384a');
  gg.fillStyle = grad; gg.fillRect(0, 0, 128, 128);
  gg.fillStyle = 'rgba(255,255,255,.75)'; gg.fillRect(18, 0, 9, 128); // sky streak
  const glassTex = new THREE.CanvasTexture(glassCv);
  if (THREE.SRGBColorSpace) glassTex.colorSpace = THREE.SRGBColorSpace;
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.35, 18, 12),
    new THREE.MeshStandardMaterial({ map: glassTex, roughness: 0.08, metalness: 0.55, transparent: true, opacity: 0.94, emissive: 0x16242e }));
  canopy.scale.set(0.92, 0.72, 1.7); canopy.position.set(0, 1.15, -0.4); plane.add(canopy);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.32, 2.6), teal);
  wing.position.set(0, 0.55, -0.7); wing.castShadow = true; plane.add(wing);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 2.7), orange);
    tip.position.set(side * 7.4, 0.55, -0.7); plane.add(tip);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.4, 6), dark);
    strut.position.set(side * 2.6, -0.7, -0.7); strut.rotation.z = side * 0.7; plane.add(strut);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.24, 8, 16), dark);
    wheel.position.set(side * 1.7, -2.1, -0.9); plane.add(wheel);
    const nav = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xff4040 : 0x40ff70 }));
    nav.position.set(side * 8.2, 0.55, -0.7); plane.add(nav);
  }
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.26, 1.7), teal);
  tailWing.position.set(0, 0.7, 4.9); tailWing.castShadow = true; plane.add(tailWing);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.9, 2.1), orange);
  fin.position.set(0, 1.8, 4.9); fin.castShadow = true; plane.add(fin);

  const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 2.6, 4, 10),
    new THREE.MeshStandardMaterial({ color: 0xffc95e, emissive: 0xcc7a1a, emissiveIntensity: 0.85, roughness: 0.4 }));
  pod.rotation.x = Math.PI / 2; pod.position.set(0, -1.85, 0.4); plane.add(pod);

  const prop = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x3a2c1c, roughness: 0.6 });
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.6, 0.12), bladeMat);
    blade.position.y = 1.7;
    const holder = new THREE.Group(); holder.add(blade); holder.rotation.z = (i / 3) * Math.PI * 2;
    prop.add(holder);
  }
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 12), orange);
  spinner.rotation.x = -Math.PI / 2; prop.add(spinner);
  // Translucent prop disc: a spinning prop reads as a blur, not sticks.
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.65, 36),
    new THREE.MeshBasicMaterial({ color: 0x2c2620, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
  disc.position.z = -5.62; plane.add(disc);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.7, 8),
    new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.55, metalness: 0.7 }));
  exhaust.rotation.x = Math.PI / 2 - 0.25; exhaust.position.set(1.25, -1.15, -3.6); plane.add(exhaust);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.9, 5), dark);
  antenna.position.set(0, 2.5, 1.6); antenna.rotation.x = 0.35; plane.add(antenna);
  const landingLight = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff2c0 }));
  landingLight.position.set(-4.6, 0.55, -2.05); plane.add(landingLight);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff }));
  strobe.position.set(0, 3.5, 4.9); plane.add(strobe);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3838 }));
  beacon.position.set(0, 1.75, 1.8); plane.add(beacon);
  prop.position.z = -5.6; plane.add(prop);
  plane.userData.prop = prop; plane.userData.strobe = strobe; plane.userData.beacon = beacon;
  return plane;
}

// Cockpit interior shown in first-person: dash, lit gauges, yoke and frame.
export function buildCockpit() {
  const g = new THREE.Group();
  const panelCv = document.createElement('canvas'); panelCv.width = 512; panelCv.height = 128;
  const px = panelCv.getContext('2d');
  px.fillStyle = '#22303e'; px.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 5000; i++) { px.globalAlpha = 0.16; px.fillStyle = i % 2 ? '#2e4254' : '#18242f'; px.fillRect(Math.random() * 512, Math.random() * 128, 2, 2); }
  px.globalAlpha = 1; px.fillStyle = '#8fa5b5';
  for (const [x, y] of [[10,10],[502,10],[10,118],[502,118],[256,10],[256,118]]) { px.beginPath(); px.arc(x, y, 4, 0, 7); px.fill(); }
  const panelTex = new THREE.CanvasTexture(panelCv);
  if (THREE.SRGBColorSpace) panelTex.colorSpace = THREE.SRGBColorSpace;
  const panelMat = new THREE.MeshBasicMaterial({ map: panelTex });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.15, 0.5), panelMat);
  dash.position.set(0, -1.25, -3.6); dash.rotation.x = -0.22; g.add(dash);
  const gaugeCv = document.createElement('canvas'); gaugeCv.width = gaugeCv.height = 128;
  const gx = gaugeCv.getContext('2d');
  gx.fillStyle = '#10181f'; gx.beginPath(); gx.arc(64, 64, 62, 0, 7); gx.fill();
  gx.strokeStyle = '#c8d6de'; gx.fillStyle = '#e8f0f4'; gx.font = 'bold 15px sans-serif'; gx.textAlign = 'center';
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
    const x1 = 64 + Math.cos(a) * 46, y1 = 64 + Math.sin(a) * 46;
    const x2 = 64 + Math.cos(a) * 56, y2 = 64 + Math.sin(a) * 56;
    gx.lineWidth = i % 5 === 0 ? 3.4 : 1.8;
    gx.beginPath(); gx.moveTo(x1, y1); gx.lineTo(x2, y2); gx.stroke();
    if (i % 2 === 0) gx.fillText(String(i), 64 + Math.cos(a) * 35, 69 + Math.sin(a) * 35);
  }
  gx.fillStyle = '#d45e24'; gx.beginPath(); gx.arc(64, 64, 56, -0.5, 0.35); gx.lineWidth = 5; gx.strokeStyle = '#d45e24'; gx.stroke();
  const gaugeTex = new THREE.CanvasTexture(gaugeCv);
  if (THREE.SRGBColorSpace) gaugeTex.colorSpace = THREE.SRGBColorSpace;
  const gaugeFace = new THREE.MeshBasicMaterial({ map: gaugeTex, transparent: true });
  const needleMat = new THREE.MeshBasicMaterial({ color: 0xffd76a });
  const needles = [];
  const labels = [-1.9, -0.95, 0, 0.95, 1.9];
  labels.forEach((x, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0x9aa8b2, roughness: 0.35, metalness: 0.8 }));
    ring.position.set(x, -1.08, -3.32); g.add(ring);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.29, 24), gaugeFace);
    face.position.set(x, -1.08, -3.33); g.add(face);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.28, 0.02), needleMat);
    needle.geometry.translate(0, 0.12, 0);
    needle.position.set(x, -1.08, -3.3); needle.rotation.z = -0.8 + i * 0.45;
    g.add(needle); needles.push(needle);
  });
  const shield = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.22, 1.15),
    new THREE.MeshStandardMaterial({ color: 0x1a222c, roughness: 0.92 }));
  shield.position.set(0, -0.52, -3.85); shield.rotation.x = 0.3; g.add(shield);
  const labelCv = document.createElement('canvas'); labelCv.width = 512; labelCv.height = 32;
  const lx = labelCv.getContext('2d');
  lx.fillStyle = '#22303e'; lx.fillRect(0, 0, 512, 32);
  lx.fillStyle = '#cfe0ea'; lx.font = 'bold 17px sans-serif'; lx.textAlign = 'center';
  ['SPEED', 'ALT', 'ATT', 'THR', 'FUEL'].forEach((t, i) => lx.fillText(t, 62 + i * 97, 22));
  const labelTex = new THREE.CanvasTexture(labelCv);
  if (THREE.SRGBColorSpace) labelTex.colorSpace = THREE.SRGBColorSpace;
  const labels2 = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.29),
    new THREE.MeshBasicMaterial({ map: labelTex }));
  labels2.position.set(0, -0.66, -3.34); g.add(labels2);
  const console_ = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.75, 2.3), panelMat);
  console_.position.set(1.55, -1.95, -2.5); console_.rotation.x = -0.12; g.add(console_);
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 6),
    new THREE.MeshStandardMaterial({ color: 0x9aa8b2, metalness: 0.8, roughness: 0.35 }));
  lever.position.set(1.55, -1.35, -2.75); lever.rotation.x = -0.5; g.add(lever);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xd45e24, roughness: 0.5 }));
  knob.position.set(1.55, -1.02, -2.95); g.add(knob);
  const compass = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xe8f0f4, roughness: 0.25 }));
  compass.position.set(0, -0.38, -3.55); g.add(compass);
  for (const side of [-1, 1]) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 3.4), panelMat);
    sill.position.set(side * 2.45, -1.7, -2.2); g.add(sill);
  }
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.62),
    new THREE.MeshBasicMaterial({ color: 0x1d7a5f }));
  screen.position.set(0, -1.62, -3.34); g.add(screen);
  const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 20, Math.PI), panelMat);
  yoke.position.set(0, -1.55, -2.6); yoke.rotation.z = Math.PI; g.add(yoke);
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.4, 0.16), panelMat);
    pillar.position.set(side * 2.6, 0.4, -3.2); pillar.rotation.z = side * 0.24; g.add(pillar);
  }
  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 3.2, 4, 12),
    new THREE.MeshStandardMaterial({ color: 0xf6ead2, roughness: 0.45 }));
  nose.rotation.x = Math.PI / 2; nose.position.set(0, -2.5, -6.4); g.add(nose);
  g.userData.needles = needles;
  return g;
}
