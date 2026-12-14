import * as THREE from 'three';

export interface VictoryCrown3DHandle {
  group: THREE.Group;
  centerGemMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  sparklePoints: THREE.Group;
  dispose: () => void;
}

/**
 * Builds a playful, chunky, kid-friendly, cartoonish 3D Victory Crown:
 * - NO sharp spikes, NO dark medieval realism.
 * - Plump rounded bright-yellow gold band with warm orange-gold relief trim & glossy pearls.
 * - 5 wide, soft scalloped lobes with smooth rounded tops.
 * - Soft rounded velvet inner dome.
 * - Large vibrant pink-red oval cabochon center gem + cheerful blue, green & violet side gems.
 */
export function createVictoryCrown3D(accentTeam: 'blue' | 'red' = 'blue'): VictoryCrown3DHandle {
  const group = new THREE.Group();
  group.name = 'VictoryCrown3D';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Bright, joyful toy-like cartoon gold palette
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd93d,
      emissive: 0xd97706,
      emissiveIntensity: 0.34,
      metalness: 0.45,
      roughness: 0.24
    })
  );
  const warmOrangeGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.22,
      metalness: 0.38,
      roughness: 0.32
    })
  );
  const brightGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3a1,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.32,
      metalness: 0.50,
      roughness: 0.16
    })
  );

  // Cheerful royal velvet cushion peeking gently inside
  const velvetColor = accentTeam === 'red' ? 0xf43f5e : 0x3b82f6;
  const velvetEmissive = accentTeam === 'red' ? 0x9f1239 : 0x1e40af;
  const velvetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: velvetColor,
      emissive: velvetEmissive,
      emissiveIntensity: 0.28,
      metalness: 0.04,
      roughness: 0.72
    })
  );

  // Colorful candy-like gems
  const centerPinkRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff4d7d,
      emissive: 0xe11d48,
      emissiveIntensity: 0.68,
      metalness: 0.14,
      roughness: 0.10
    })
  );
  const blueGemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.62,
      metalness: 0.14,
      roughness: 0.10
    })
  );
  const greenGemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x16a34a,
      emissiveIntensity: 0.60,
      metalness: 0.14,
      roughness: 0.10
    })
  );
  const violetGemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 0.60,
      metalness: 0.14,
      roughness: 0.10
    })
  );

  // 1. Chunky, rounded, toy-like circular band
  const bandProfile = [
    new THREE.Vector2(0.76, -0.34),
    new THREE.Vector2(0.98, -0.34),
    new THREE.Vector2(1.08, -0.18),
    new THREE.Vector2(1.10, 0.08),
    new THREE.Vector2(1.14, 0.28),
    new THREE.Vector2(1.00, 0.34),
    new THREE.Vector2(0.84, 0.24),
    new THREE.Vector2(0.76, -0.34)
  ];
  const bandGeo = trackGeo(new THREE.LatheGeometry(bandProfile, 30));
  const bandMesh = new THREE.Mesh(bandGeo, goldMat);
  group.add(bandMesh);

  // Warm orange-gold decorative mid-band relief
  const reliefGeo = trackGeo(new THREE.TorusGeometry(1.09, 0.068, 10, 30));
  const reliefMesh = new THREE.Mesh(reliefGeo, warmOrangeGoldMat);
  reliefMesh.rotation.x = Math.PI / 2;
  reliefMesh.position.y = -0.12;
  group.add(reliefMesh);

  // Thick, plump, shiny bottom cushion rim
  const botRimGeo = trackGeo(new THREE.TorusGeometry(0.98, 0.145, 14, 30));
  const botRim = new THREE.Mesh(botRimGeo, brightGoldMat);
  botRim.rotation.x = Math.PI / 2;
  botRim.position.y = -0.30;
  group.add(botRim);

  // 2. Soft plump velvet dome inside the crown
  const cushionGeo = trackGeo(new THREE.SphereGeometry(0.90, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56));
  const cushion = new THREE.Mesh(cushionGeo, velvetMat);
  cushion.scale.set(1.0, 0.72, 1.0);
  cushion.position.y = -0.02;
  group.add(cushion);

  // 3. Five super-soft, wide, rounded scalloped lobes crowned with big glossy golden pearls
  const lobeGeo = trackGeo(new THREE.SphereGeometry(0.42, 16, 12));
  const lobeTrimGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.062, 8, 18));
  const pearlGeo = trackGeo(new THREE.SphereGeometry(0.22, 14, 12));
  const sideGemGeo = trackGeo(new THREE.SphereGeometry(0.14, 12, 10));

  const numLobes = 5;
  for (let i = 0; i < numLobes; i++) {
    const ang = (i / numLobes) * Math.PI * 2;
    const lobeHolder = new THREE.Group();
    lobeHolder.rotation.y = ang;

    const isFront = i === 0;
    const lobeScaleY = isFront ? 1.24 : 1.06;

    const lobe = new THREE.Mesh(lobeGeo, goldMat);
    lobe.scale.set(1.16, lobeScaleY, 0.58);
    lobe.position.set(0, isFront ? 0.50 : 0.43, 0.94);
    lobe.rotation.x = -0.14;
    lobeHolder.add(lobe);

    const trim = new THREE.Mesh(lobeTrimGeo, warmOrangeGoldMat);
    trim.scale.set(0.98, 1.05, 0.78);
    trim.position.set(0, isFront ? 0.50 : 0.43, 1.08);
    trim.rotation.x = -0.14;
    lobeHolder.add(trim);

    // Big cute rounded golden pearl sitting atop each lobe
    const pearl = new THREE.Mesh(pearlGeo, brightGoldMat);
    pearl.scale.setScalar(isFront ? 1.18 : 0.98);
    pearl.position.set(0, isFront ? 0.94 : 0.82, 1.00);
    lobeHolder.add(pearl);

    group.add(lobeHolder);
  }

  // 4. Large cheerful pink-red oval cabochon center gem (facing +Z)
  const bezelGeo = trackGeo(new THREE.TorusGeometry(0.29, 0.068, 10, 20));
  const frontBezel = new THREE.Mesh(bezelGeo, warmOrangeGoldMat);
  frontBezel.scale.set(1.06, 1.20, 0.90);
  frontBezel.position.set(0, 0.14, 1.13);
  group.add(frontBezel);

  const centerGemGeo = trackGeo(new THREE.SphereGeometry(0.27, 16, 12));
  const centerGem = new THREE.Mesh(centerGemGeo, centerPinkRedMat);
  centerGem.scale.set(1.02, 1.16, 0.66);
  centerGem.position.set(0, 0.14, 1.17);
  group.add(centerGem);

  // Cute tiny glossy highlight dot on the center gem
  const glintMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 }));
  const glint = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 8, 6)), glintMat);
  glint.scale.set(1.0, 1.2, 0.4);
  glint.position.set(-0.09, 0.26, 1.33);
  group.add(glint);

  // 5. Playful colorful side gems around the rounded band (blue, green, violet)
  const sideGems: Array<{ ang: number; mat: THREE.Material }> = [
    { ang: Math.PI * 0.36, mat: blueGemMat },
    { ang: -Math.PI * 0.36, mat: greenGemMat },
    { ang: Math.PI * 0.72, mat: violetGemMat },
    { ang: -Math.PI * 0.72, mat: blueGemMat },
    { ang: Math.PI, mat: greenGemMat }
  ];
  const sideBezelGeo = trackGeo(new THREE.TorusGeometry(0.155, 0.042, 8, 16));
  for (const sg of sideGems) {
    const sh = new THREE.Group();
    sh.rotation.y = sg.ang;
    const sb = new THREE.Mesh(sideBezelGeo, warmOrangeGoldMat);
    sb.position.set(0, 0.04, 1.09);
    const gm = new THREE.Mesh(sideGemGeo, sg.mat);
    gm.scale.set(1.05, 1.05, 0.72);
    gm.position.set(0, 0.04, 1.13);
    sh.add(sb, gm);
    group.add(sh);
  }

  // 6. Bright golden star-sparkles orbiting gently around the crown
  const sparklePoints = new THREE.Group();
  const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.12, 0));
  const sparkMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff59d,
      transparent: true,
      opacity: 0.96
    })
  );
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(sparkGeo, sparkMat);
    const a = (i / 6) * Math.PI * 2;
    const r = 1.56 + (i % 2) * 0.24;
    sp.position.set(Math.cos(a) * r, i % 2 === 0 ? 0.50 : -0.14, Math.sin(a) * r * 0.55);
    sparklePoints.add(sp);
  }
  group.add(sparklePoints);

  const dispose = () => {
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  };

  return { group, centerGemMat: centerPinkRedMat, goldMat, sparklePoints, dispose };
}
