// The courier plane "Kunyit": a built-looking little prop plane with a lit
// cockpit, spinning propeller, nav lights and a lantern cargo pod.
export function buildAircraft() {
  const plane = new THREE.Group();
  const cream = new THREE.MeshStandardMaterial({ color: 0xf6ead2, roughness: 0.45, metalness: 0.15 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x177e89, roughness: 0.4, metalness: 0.2 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe86a2a, roughness: 0.5, metalness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.7 });

  const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(1.55, 7.5, 6, 14), cream);
  fuselage.rotation.x = Math.PI / 2; fuselage.castShadow = true; plane.add(fuselage);
  const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(1.58, 2.2, 4, 14), orange);
  stripe.rotation.x = Math.PI / 2; stripe.position.z = 2.4; plane.add(stripe);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.35, 18, 12),
    new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.12, metalness: 0.4, transparent: true, opacity: 0.82, emissive: 0x224455 }));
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
  prop.position.z = -5.6; plane.add(prop);
  plane.userData.prop = prop;
  return plane;
}

// Cockpit interior shown in first-person: dash, lit gauges, yoke and frame.
export function buildCockpit() {
  const g = new THREE.Group();
  const panelMat = new THREE.MeshBasicMaterial({ color: 0x24384c });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.15, 0.5), panelMat);
  dash.position.set(0, -1.25, -3.6); dash.rotation.x = -0.22; g.add(dash);
  const gaugeFace = new THREE.MeshBasicMaterial({ color: 0x0e2a3a });
  const needleMat = new THREE.MeshBasicMaterial({ color: 0xffd76a });
  const needles = [];
  const labels = [-1.9, -0.95, 0, 0.95, 1.9];
  labels.forEach((x, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x9fd8ff }));
    ring.position.set(x, -1.08, -3.32); g.add(ring);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.29, 24), gaugeFace);
    face.position.set(x, -1.08, -3.33); g.add(face);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.28, 0.02), needleMat);
    needle.geometry.translate(0, 0.12, 0);
    needle.position.set(x, -1.08, -3.3); needle.rotation.z = -0.8 + i * 0.45;
    g.add(needle); needles.push(needle);
  });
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
