import * as THREE from 'three';
import {
  computeKayKitArmorProportions,
  inspectKayKitBoneHierarchy,
  type KayKitArmorProportions,
  type KayKitBoneAnchorMap,
  type KayKitCharacterMeasurement
} from './kaykitHelpers';
import { applyWorldStyle } from './worldStyle';

export interface HealerClericEquipmentResult {
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  armorGroups: THREE.Group[];
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>;
  proportions: KayKitArmorProportions;
  crystalMat: THREE.MeshStandardMaterial;
  crystalAuraMat: THREE.MeshBasicMaterial;
  crystalAuraMesh: THREE.Mesh;
  crystalGroup: THREE.Group;
  haloGroup: THREE.Group;
  haloBaseY: number;
  clericArms: {
    upperArmR: THREE.Bone | null;
    lowerArmR: THREE.Bone | null;
    wristR: THREE.Bone | null;
    upperArmL: THREE.Bone | null;
    lowerArmL: THREE.Bone | null;
    wristL: THREE.Bone | null;
    chest: THREE.Bone | null;
    head: THREE.Bone | null;
  };
}

function measureMeshBoundsInBoneSpace(
  meshes: THREE.Mesh[],
  bone: THREE.Object3D | null
): THREE.Box3 | null {
  if (meshes.length === 0 || !bone) return null;
  bone.updateMatrixWorld(true);
  const invBone = new THREE.Matrix4().copy(bone.matrixWorld).invert();
  const out = new THREE.Box3();
  const tmpBox = new THREE.Box3();
  const corner = new THREE.Vector3();

  for (const m of meshes) {
    m.updateMatrixWorld(true);
    if (!m.geometry) continue;
    if (!m.geometry.boundingBox) {
      m.geometry.computeBoundingBox();
    }
    if (!m.geometry.boundingBox) continue;
    tmpBox.copy(m.geometry.boundingBox);
    const toBone = new THREE.Matrix4().multiplyMatrices(invBone, m.matrixWorld);
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        for (let iz = 0; iz < 2; iz++) {
          corner.set(
            ix === 0 ? tmpBox.min.x : tmpBox.max.x,
            iy === 0 ? tmpBox.min.y : tmpBox.max.y,
            iz === 0 ? tmpBox.min.z : tmpBox.max.z
          );
          corner.applyMatrix4(toBone);
          out.expandByPoint(corner);
        }
      }
    }
  }
  return out.isEmpty() ? null : out;
}

function measureClericProportions(
  clone: THREE.Object3D,
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>
): {
  measurements: KayKitCharacterMeasurement;
  proportions: KayKitArmorProportions;
  headCenter: THREE.Vector3;
  headSize: THREE.Vector3;
  jawBox: THREE.Box3 | null;
  armCenterYOffset: number;
  chestCenterY: number;
  hipsBeltY: number;
} {
  clone.updateMatrixWorld(true);
  const allBodyMeshes: THREE.Mesh[] = [];
  const headMeshes: THREE.Mesh[] = [];
  const jawMeshes: THREE.Mesh[] = [];
  const torsoMeshes: THREE.Mesh[] = [];
  const armMeshes: THREE.Mesh[] = [];

  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const nl = (mesh.name || '').toLowerCase();
    // Skip Mage wizard hat & LOD meshes when measuring base skeleton anatomy
    if (nl.includes('hat') || nl.includes('lod1') || nl.includes('lod2')) {
      return;
    }
    allBodyMeshes.push(mesh);
    if (nl.includes('jaw')) {
      jawMeshes.push(mesh);
      headMeshes.push(mesh);
    } else if (nl.includes('skull') || nl.includes('head')) {
      headMeshes.push(mesh);
    } else if (nl.includes('body') || nl.includes('torso') || nl.includes('chest')) {
      torsoMeshes.push(mesh);
    } else if (nl.includes('arm')) {
      armMeshes.push(mesh);
    }
  });

  const rootAnchor = anchorMap.root?.bone || clone;
  const fullBox = measureMeshBoundsInBoneSpace(allBodyMeshes, rootAnchor);
  const fullSize = new THREE.Vector3();
  if (fullBox) fullBox.getSize(fullSize);
  const totalHeight = fullSize.y > 0.25 ? fullSize.y : 2.16;

  const headBone = anchorMap.head?.bone || anchorMap.chest?.bone || clone;
  const headBox = measureMeshBoundsInBoneSpace(headMeshes, headBone);
  const headSize = new THREE.Vector3(0.87, 0.85, 0.91);
  const headCenter = new THREE.Vector3(0, 0.49, 0);
  if (headBox) {
    headBox.getSize(headSize);
    headBox.getCenter(headCenter);
  }
  const jawBox = measureMeshBoundsInBoneSpace(jawMeshes, headBone);

  const chestBone = anchorMap.chest?.bone || anchorMap.spine?.bone || clone;
  const torsoBox = measureMeshBoundsInBoneSpace(
    torsoMeshes.length > 0 ? torsoMeshes : allBodyMeshes,
    chestBone
  );
  const torsoSize = new THREE.Vector3(0.86, 1.09, 0.75);
  const torsoCenter = new THREE.Vector3(0, -0.14, 0);
  if (torsoBox) {
    torsoBox.getSize(torsoSize);
    torsoBox.getCenter(torsoCenter);
  }

  let shoulderSpan = 0.42;
  if (anchorMap.upperArmL && anchorMap.upperArmR) {
    const pL = new THREE.Vector3();
    const pR = new THREE.Vector3();
    anchorMap.upperArmL.bone.getWorldPosition(pL);
    anchorMap.upperArmR.bone.getWorldPosition(pR);
    chestBone.worldToLocal(pL);
    chestBone.worldToLocal(pR);
    const span = pL.distanceTo(pR);
    if (span > 0.08 && span < totalHeight) {
      shoulderSpan = span;
    }
  }

  const armBone = anchorMap.upperArmR?.bone || anchorMap.upperArmL?.bone || chestBone;
  const armBox = measureMeshBoundsInBoneSpace(armMeshes.slice(0, 1), armBone);
  let armRadius = 0.115;
  let armCenterYOffset = 0.08;
  if (armBox) {
    const armSize = new THREE.Vector3();
    const armC = new THREE.Vector3();
    armBox.getSize(armSize);
    armBox.getCenter(armC);
    armRadius = Math.max(0.06, Math.min(0.24, Math.min(armSize.x, armSize.z) * 0.5));
    armCenterYOffset = Math.max(0.02, Math.min(0.22, armC.y));
  }

  const hipsBone = anchorMap.hips?.bone || anchorMap.spine?.bone || chestBone;
  const hipsTorsoBox = measureMeshBoundsInBoneSpace(
    torsoMeshes.length > 0 ? torsoMeshes : allBodyMeshes,
    hipsBone
  );
  let waistWidth = torsoSize.x * 0.96;
  let hipsBeltY = 0.07;
  if (hipsTorsoBox) {
    const hSize = new THREE.Vector3();
    hipsTorsoBox.getSize(hSize);
    waistWidth = Math.max(0.32, hSize.x * 0.96);
    hipsBeltY = Math.max(-0.04, Math.min(0.22, hipsTorsoBox.min.y + hSize.y * 0.16));
  }

  const measurements: KayKitCharacterMeasurement = {
    totalHeight,
    headWidth: headSize.x,
    headHeight: headSize.y,
    headDepth: headSize.z,
    headCenterRelBoneY: headCenter.y,
    torsoWidth: torsoSize.x,
    torsoHeight: torsoSize.y,
    torsoDepth: torsoSize.z,
    shoulderSpan,
    waistWidth,
    armRadius
  };

  const proportions = computeKayKitArmorProportions(measurements);
  const chestCenterY = Math.max(
    -0.02,
    Math.min(0.22, torsoBox ? torsoCenter.y + torsoSize.y * 0.14 : 0.04)
  );

  return {
    measurements,
    proportions,
    headCenter,
    headSize,
    jawBox,
    armCenterYOffset,
    chestCenterY,
    hipsBeltY
  };
}

/**
 * Equips a cloned KayKit Skeleton Mage as the stylized Clérigo Celestial:
 * - Hides ONLY Skeleton_Mage_Hat on this clone (original Mage untouched)
 * - Ivory tunic with sky-blue (celeste) details and discrete matte gold trims
 * - Light ivory hood with sky-blue inner trim, discrete gold border & small sacred symbol
 * - Small floating circular halo behind the head
 * - Simple, clean combat silhouette preserving KayKit low-poly proportions
 * - Staff upgraded with a crisp faceted celeste crystal & subtle aura
 */
export function attachHealerClericEquipment(
  clone: THREE.Object3D,
  team: 'blue' | 'red',
  options?: { castShadow?: boolean; staffObject?: THREE.Object3D | null }
): HealerClericEquipmentResult {
  const castShadow = options?.castShadow ?? true;
  const isRed = team === 'red';
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const armorGroups: THREE.Group[] = [];

  const trackStdMat = (
    params: THREE.MeshStandardMaterialParameters & {
      preserveOwnColor?: boolean;
      preserveOriginalEmissive?: boolean;
      preserveOwnPbr?: boolean;
    }
  ): THREE.MeshStandardMaterial => {
    const {
      preserveOwnColor = true,
      preserveOriginalEmissive,
      preserveOwnPbr = true,
      ...stdParams
    } = params;
    const mat = new THREE.MeshStandardMaterial(stdParams);
    mat.userData = {
      preserveOwnColor,
      preserveOriginalEmissive,
      preserveOwnPbr,
      baseColorHex: mat.color.getHex(),
      baseEmissiveHex: mat.emissive.getHex(),
      baseEmissiveIntensity: mat.emissiveIntensity
    };
    materials.push(mat);
    return mat;
  };

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };

  const makeMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    name: string,
    noShadow = false
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = !noShadow && castShadow;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 10;
    return mesh;
  };

  // 1. Style cloned base meshes ONLY on this instance:
  //    - Hide Skeleton_Mage_Hat so light ivory hood fits naturally
  //    - Keep skull ivory & eyes serene celeste
  //    - Tint base mage robe to warm ivory marfil
  clone.traverse((child) => {
    const nl = (child.name || '').toLowerCase();
    if (nl.includes('hat')) {
      child.visible = false;
      return;
    }
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const isEye = nl.includes('eye');
      const isSkull = nl.includes('skull') || nl.includes('jaw') || nl.includes('head');
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial | undefined;
        if (!std || !std.color) continue;

        if (isEye) {
          std.color.setHex(0xe0f2fe);
          std.emissive.setHex(0x38bdf8);
          std.emissiveIntensity = 0.48;
          std.userData = {
            ...(std.userData || {}),
            preserveOwnColor: true,
            preserveOriginalEmissive: true,
            preserveOwnPbr: true,
            baseColorHex: 0xe0f2fe,
            baseEmissiveHex: 0x38bdf8,
            baseEmissiveIntensity: 0.48
          };
        } else if (isSkull) {
          const boneHex = 0xf4ece0;
          std.color.setHex(boneHex);
          std.roughness = 0.74;
          std.metalness = 0.04;
          std.userData = {
            ...(std.userData || {}),
            preserveOwnColor: true,
            preserveOriginalEmissive: false,
            preserveOwnPbr: true,
            baseColorHex: boneHex
          };
        } else {
          // Warm ivory tunic base (marfil)
          const ivoryHex = 0xe8dfd0;
          std.color.setHex(ivoryHex);
          std.roughness = 0.78;
          std.metalness = 0.04;
          std.userData = {
            ...(std.userData || {}),
            preserveOwnColor: true,
            preserveOriginalEmissive: false,
            preserveOwnPbr: true,
            baseColorHex: ivoryHex
          };
        }
      }
    }
  });

  // 2. Dynamic bone inspection & measurements
  const anchorMap = inspectKayKitBoneHierarchy<THREE.Bone>(clone);
  const {
    proportions: p,
    headCenter,
    headSize,
    jawBox,
    armCenterYOffset,
    chestCenterY,
    hipsBeltY
  } = measureClericProportions(clone, anchorMap);

  // 3. Isolated per-instance Clérigo Celestial materials
  const ivoryHoodMat = trackStdMat({
    color: 0xf1eadc,
    metalness: 0.04,
    roughness: 0.78,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const ivoryTunicMat = trackStdMat({
    color: 0xede5d6,
    metalness: 0.04,
    roughness: 0.76,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const celesteDetailMat = trackStdMat({
    color: 0x7ec8e8,
    metalness: 0.08,
    roughness: 0.56,
    emissive: 0x0e3a57,
    emissiveIntensity: 0.05,
    preserveOriginalEmissive: false
  });
  const celesteDeepMat = trackStdMat({
    color: 0x3b96c8,
    metalness: 0.08,
    roughness: 0.62,
    emissive: 0x092438,
    emissiveIntensity: 0.04,
    preserveOriginalEmissive: false
  });
  const whiteBeardMat = trackStdMat({
    color: 0xf6f4ee,
    metalness: 0.02,
    roughness: 0.80,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  // Discrete matte warm-gold borders (non-emissive, subtle finish)
  const discreteGoldMat = trackStdMat({
    color: 0xc8a85c,
    metalness: 0.42,
    roughness: 0.68,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  // Floating halo ring material: gentle warm-gold shimmer without blinding glare
  const haloGoldMat = trackStdMat({
    color: 0xf2cf7e,
    metalness: 0.32,
    roughness: 0.34,
    emissive: 0xd4a442,
    emissiveIntensity: 0.34,
    preserveOriginalEmissive: true
  });
  const haloAuraMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  haloAuraMat.userData = {
    preserveOwnColor: true,
    preserveOriginalEmissive: true
  };
  materials.push(haloAuraMat);

  const teamRibbonMat = trackStdMat({
    color: isRed ? 0xdc2626 : 0x2563eb,
    metalness: 0.08,
    roughness: 0.58,
    emissive: isRed ? 0x5c1111 : 0x132b61,
    emissiveIntensity: 0.12,
    preserveOriginalEmissive: true
  });
  const healingCrossMat = trackStdMat({
    color: 0xe0f2fe,
    metalness: 0.12,
    roughness: 0.30,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.52,
    preserveOriginalEmissive: true
  });
  // Faceted sky-blue crystal at the tip of the staff (calm, legible glow)
  const crystalMat = trackStdMat({
    color: 0x7dd3fc,
    metalness: 0.16,
    roughness: 0.18,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.72,
    preserveOriginalEmissive: true
  });
  const crystalAuraMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.20,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  crystalAuraMat.userData = {
    preserveOwnColor: true,
    preserveOriginalEmissive: true
  };
  materials.push(crystalAuraMat);

  // -------------------------------------------------------------------------
  // A. CAPUCHA CLARA CON SÍMBOLO SAGRADO + HALO CIRCULAR FLOTANTE (Head Anchor)
  // -------------------------------------------------------------------------
  const headBone = anchorMap.head?.bone || anchorMap.chest?.bone || anchorMap.hips?.bone;
  const hx = headSize.x * 0.56;
  const hy = headSize.y * 0.56;
  const hz = headSize.z * 0.56;
  const cy = headCenter.y;
  const haloBaseY = cy + hy * 0.66;

  const haloGroup = new THREE.Group();
  haloGroup.name = 'Cleric_HaloGroup';
  haloGroup.position.set(0, haloBaseY, -hz * 0.82);
  haloGroup.rotation.x = 0.24;

  if (headBone) {
    const headGroup = new THREE.Group();
    headGroup.name = 'Cleric_HeadEquipment';

    // 1. Open-front ivory hood wrapping back, top, and sides leaving face & eyes clear
    const backHoodGeo = trackGeo(
      new THREE.SphereGeometry(1, 18, 14, Math.PI * 0.72, Math.PI * 1.56, 0, Math.PI * 0.78)
    );
    const backHood = makeMesh(backHoodGeo, ivoryHoodMat, 'ClericHoodShell');
    backHood.scale.set(hx * 1.12, hy * 1.12, hz * 1.14);
    backHood.position.set(0, cy + hy * 0.08, -hz * 0.08);
    backHood.rotation.x = -0.14;
    headGroup.add(backHood);

    // Top-front hood peak
    const crownBrimGeo = trackGeo(
      new THREE.CylinderGeometry(hx * 1.02, hx * 1.14, hy * 0.42, 14, 1, false, -Math.PI * 0.36, Math.PI * 0.72)
    );
    const crownBrim = makeMesh(crownBrimGeo, ivoryHoodMat, 'ClericHoodPeak');
    crownBrim.position.set(0, cy + hy * 0.74, hz * 0.24);
    crownBrim.rotation.x = 0.52;
    headGroup.add(crownBrim);

    // Sky-blue inner hood trim around the facial opening
    const trimArchGeo = trackGeo(
      new THREE.TorusGeometry(1, 0.066, 7, 18, Math.PI * 1.25)
    );
    const trimArch = makeMesh(trimArchGeo, celesteDetailMat, 'ClericHoodWhiteTrim');
    trimArch.scale.set(hx * 0.94, hy * 0.92, 1);
    trimArch.position.set(0, cy + hy * 0.16, hz * 0.70);
    trimArch.rotation.z = -Math.PI * 0.125;
    trimArch.rotation.x = -0.16;
    headGroup.add(trimArch);

    // Discrete matte gold edge piping just inside the hood brow
    const goldArchGeo = trackGeo(
      new THREE.TorusGeometry(1, 0.026, 6, 18, Math.PI * 1.16)
    );
    const goldArch = makeMesh(goldArchGeo, discreteGoldMat, 'ClericHoodGoldTrim');
    goldArch.scale.set(hx * 0.90, hy * 0.88, 1);
    goldArch.position.set(0, cy + hy * 0.17, hz * 0.73);
    goldArch.rotation.z = -Math.PI * 0.08;
    goldArch.rotation.x = -0.16;
    headGroup.add(goldArch);

    // Small sacred cross symbol on the hood forehead/brow
    const symbolGroup = new THREE.Group();
    symbolGroup.name = 'ClericHoodSacredSymbol';
    symbolGroup.position.set(0, cy + hy * 0.84, hz * 0.56);
    symbolGroup.rotation.x = -0.44;

    const symPlateGeo = trackGeo(new THREE.OctahedronGeometry(hx * 0.16, 0));
    const symPlate = makeMesh(symPlateGeo, celesteDeepMat, 'ClericHoodSymbolPlate');
    symPlate.scale.set(1.0, 1.0, 0.35);
    symbolGroup.add(symPlate);

    const symCrossVGeo = trackGeo(new THREE.BoxGeometry(hx * 0.07, hx * 0.24, hx * 0.06));
    const symCrossHGeo = trackGeo(new THREE.BoxGeometry(hx * 0.19, hx * 0.07, hx * 0.06));
    const symCrossV = makeMesh(symCrossVGeo, discreteGoldMat, 'ClericHoodSymbolV');
    const symCrossH = makeMesh(symCrossHGeo, discreteGoldMat, 'ClericHoodSymbolH');
    symCrossV.position.z = hx * 0.04;
    symCrossH.position.set(0, hx * 0.025, hx * 0.04);
    symbolGroup.add(symCrossV, symCrossH);
    headGroup.add(symbolGroup);

    // Draped back hood tail
    const cowlTailGeo = trackGeo(new THREE.ConeGeometry(hx * 0.50, hy * 0.90, 10));
    const cowlTail = makeMesh(cowlTailGeo, ivoryHoodMat, 'ClericHoodTail');
    cowlTail.position.set(0, cy + hy * 0.06, -hz * 1.08);
    cowlTail.rotation.x = -Math.PI * 0.62;
    headGroup.add(cowlTail);

    // 2. Small floating circular halo behind head
    const haloRadius = hx * 0.86;
    const haloGeo = trackGeo(new THREE.TorusGeometry(haloRadius, hx * 0.065, 10, 28));
    const haloMesh = makeMesh(haloGeo, haloGoldMat, 'Cleric_HaloRing', true);
    haloMesh.renderOrder = 12;
    haloGroup.add(haloMesh);

    const haloInnerGeo = trackGeo(new THREE.RingGeometry(haloRadius * 0.78, haloRadius * 0.94, 24));
    const haloInner = makeMesh(haloInnerGeo, haloAuraMat, 'Cleric_HaloAura', true);
    haloInner.renderOrder = 11;
    haloGroup.add(haloInner);

    // 4 tiny cardinal notches for crisp low-poly craft
    const notchGeo = trackGeo(new THREE.BoxGeometry(hx * 0.075, hx * 0.075, hx * 0.075));
    for (const [nx, ny] of [
      [0, haloRadius],
      [0, -haloRadius],
      [haloRadius, 0],
      [-haloRadius, 0]
    ] as const) {
      const notch = makeMesh(notchGeo, discreteGoldMat, 'Cleric_HaloNotch', true);
      notch.position.set(nx, ny, 0);
      notch.rotation.z = Math.PI / 4;
      haloGroup.add(notch);
    }

    headBone.add(haloGroup);
    armorGroups.push(haloGroup);

    // 3. Short sculpted white beard hugging the jaw
    const beardCenterY = jawBox ? (jawBox.min.y + jawBox.max.y) * 0.5 - 0.04 : 0.08;
    const beardFrontZ = jawBox ? jawBox.max.z : 0.32;
    const beardW = jawBox ? Math.max(0.24, (jawBox.max.x - jawBox.min.x) * 0.88) : 0.38;

    const beardGroup = new THREE.Group();
    beardGroup.name = 'Cleric_ShortWhiteBeard';
    beardGroup.position.set(0, beardCenterY, beardFrontZ + 0.02);

    const chinTuftGeo = trackGeo(new THREE.ConeGeometry(beardW * 0.42, 0.20, 8));
    chinTuftGeo.rotateX(Math.PI);
    const chinTuft = makeMesh(chinTuftGeo, whiteBeardMat, 'ClericBeardChin');
    chinTuft.scale.set(1.12, 1, 0.62);
    chinTuft.position.set(0, -0.05, 0.03);
    beardGroup.add(chinTuft);

    const sideBeardGeo = trackGeo(new THREE.SphereGeometry(beardW * 0.22, 8, 6));
    for (const side of [-1, 1] as const) {
      const cheekBeard = makeMesh(
        sideBeardGeo,
        whiteBeardMat,
        side < 0 ? 'ClericBeard_R' : 'ClericBeard_L'
      );
      cheekBeard.scale.set(0.84, 1.02, 0.62);
      cheekBeard.position.set(side * beardW * 0.28, 0.03, -0.02);
      beardGroup.add(cheekBeard);
    }

    const stacheGeo = trackGeo(new THREE.BoxGeometry(beardW * 0.68, 0.05, 0.06));
    const stache = makeMesh(stacheGeo, whiteBeardMat, 'ClericMustache');
    stache.position.set(0, 0.072, 0.04);
    beardGroup.add(stache);

    headGroup.add(beardGroup);
    headBone.add(headGroup);
    armorGroups.push(headGroup);
  }

  // -------------------------------------------------------------------------
  // B. TÚNICA MARFIL + ESTOLA AZUL CELESTE + BORDES DORADOS DISCRETOS (Chest)
  // -------------------------------------------------------------------------
  const chestBone = anchorMap.chest?.bone || anchorMap.spine?.bone || anchorMap.hips?.bone;
  if (chestBone) {
    const chestGroup = new THREE.Group();
    chestGroup.name = 'Cleric_ChestVestments';
    chestGroup.position.set(0, chestCenterY, 0);

    const cw = p.cuirassWidth * 0.92;
    const ch = p.cuirassHeight * 0.96;
    const cd = p.cuirassDepth * 0.92;

    // Ivory clerical vestment tunic over skeleton torso
    const vestGeo = trackGeo(new THREE.BoxGeometry(cw * 0.94, ch * 0.94, cd * 0.92));
    const vest = makeMesh(vestGeo, ivoryTunicMat, 'ClericIvoryTunic');
    chestGroup.add(vest);

    // Sky-blue liturgical collar with subtle discrete gold rim
    const collarGeo = trackGeo(new THREE.TorusGeometry(cw * 0.34, ch * 0.092, 7, 14));
    const collar = makeMesh(collarGeo, celesteDetailMat, 'ClericCelesteCollar');
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(1.0, (cd / Math.max(0.1, cw)) * 1.02, 1);
    collar.position.set(0, ch * 0.44, 0.01);
    chestGroup.add(collar);

    const collarGoldGeo = trackGeo(new THREE.TorusGeometry(cw * 0.37, ch * 0.025, 6, 16));
    const collarGold = makeMesh(collarGoldGeo, discreteGoldMat, 'ClericCollarGoldBorder');
    collarGold.rotation.x = Math.PI / 2;
    collarGold.scale.set(1.0, (cd / Math.max(0.1, cw)) * 1.02, 1);
    collarGold.position.set(0, ch * 0.40, 0.01);
    chestGroup.add(collarGold);

    // Sky-blue vertical front & back stole panels with discrete gold side piping
    const stoleGeo = trackGeo(new THREE.BoxGeometry(cw * 0.28, ch * 0.98, cd * 0.09));
    const frontStole = makeMesh(stoleGeo, celesteDetailMat, 'ClericFrontCelesteStole');
    frontStole.position.set(0, -ch * 0.02, cd * 0.47);
    chestGroup.add(frontStole);

    const backStole = makeMesh(stoleGeo, celesteDetailMat, 'ClericBackCelesteStole');
    backStole.position.set(0, -ch * 0.02, -cd * 0.47);
    chestGroup.add(backStole);

    const stoleTrimGeo = trackGeo(new THREE.BoxGeometry(cw * 0.036, ch * 0.97, cd * 0.095));
    for (const side of [-1, 1] as const) {
      const fTrim = makeMesh(
        stoleTrimGeo,
        discreteGoldMat,
        side < 0 ? 'ClericStoleGoldTrimR' : 'ClericStoleGoldTrimL'
      );
      fTrim.position.set(side * cw * 0.145, -ch * 0.02, cd * 0.472);
      chestGroup.add(fTrim);
    }

    // Sacred chest healing insignia (discrete matte gold bezel + soft celeste cross)
    const badgeGroup = new THREE.Group();
    badgeGroup.name = 'Cleric_HealingInsignia';
    badgeGroup.position.set(0, ch * 0.16, cd * 0.53);

    const bezelGeo = trackGeo(new THREE.CylinderGeometry(cw * 0.155, cw * 0.155, cd * 0.06, 12));
    bezelGeo.rotateX(Math.PI / 2);
    const bezel = makeMesh(bezelGeo, discreteGoldMat, 'HealingBadgeRim');
    badgeGroup.add(bezel);

    const crossVGeo = trackGeo(new THREE.BoxGeometry(cw * 0.07, cw * 0.21, cd * 0.07));
    const crossHGeo = trackGeo(new THREE.BoxGeometry(cw * 0.21, cw * 0.07, cd * 0.07));
    const crossV = makeMesh(crossVGeo, healingCrossMat, 'HealingCrossV');
    const crossH = makeMesh(crossHGeo, healingCrossMat, 'HealingCrossH');
    crossV.position.z = cd * 0.02;
    crossH.position.z = cd * 0.02;
    badgeGroup.add(crossV, crossH);

    chestGroup.add(badgeGroup);
    chestBone.add(chestGroup);
    armorGroups.push(chestGroup);
  }

  // -------------------------------------------------------------------------
  // C. MANTOS CELESTES DE HOMBRO CON BORDE DORADO DISCRETO (UpperArm L & R)
  // -------------------------------------------------------------------------
  const attachShoulderMantle = (bone: THREE.Bone | null, sideSign: -1 | 1, label: string) => {
    if (!bone) return;
    const padGroup = new THREE.Group();
    padGroup.name = `Cleric_ShoulderPad_${label}`;
    padGroup.position.set(0, armCenterYOffset * 0.95, 0);

    const r = p.pauldronWidth * 0.44;
    const capGeo = trackGeo(
      new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)
    );
    const cap = makeMesh(capGeo, celesteDetailMat, `ClericShoulderCap_${label}`);
    cap.scale.set(0.95, 0.62, 1.05);
    cap.position.set(sideSign * p.pauldronOutwardOffset * 0.18, r * 0.34, 0);
    cap.rotation.z = sideSign * -0.45;
    padGroup.add(cap);

    const trimGeo = trackGeo(new THREE.TorusGeometry(r * 0.93, r * 0.095, 6, 14));
    const trim = makeMesh(trimGeo, discreteGoldMat, `ClericShoulderTrim_${label}`);
    trim.rotation.x = Math.PI / 2;
    trim.rotation.y = sideSign * -0.45;
    trim.position.set(sideSign * p.pauldronOutwardOffset * 0.20, r * 0.28, 0);
    padGroup.add(trim);

    bone.add(padGroup);
    armorGroups.push(padGroup);
  };

  attachShoulderMantle(anchorMap.upperArmR?.bone || anchorMap.shoulderR?.bone || null, -1, 'R');
  attachShoulderMantle(anchorMap.upperArmL?.bone || anchorMap.shoulderL?.bone || null, 1, 'L');

  // -------------------------------------------------------------------------
  // D. FAJÍN CELESTE + BORDADO DORADO + CAÍDA DE TÚNICA MARFIL (Hips Anchor)
  // -------------------------------------------------------------------------
  const hipsBone = anchorMap.hips?.bone || anchorMap.spine?.bone || chestBone;
  if (hipsBone) {
    const waistGroup = new THREE.Group();
    waistGroup.name = 'Cleric_LeatherBeltAndHem';
    waistGroup.position.set(0, hipsBeltY, 0);

    // Sky-blue liturgical waist sash
    const beltGeo = trackGeo(new THREE.CylinderGeometry(0.51, 0.52, p.beltHeight * 0.96, 14));
    const belt = makeMesh(beltGeo, celesteDeepMat, 'ClericLeatherBelt');
    belt.scale.set(p.beltWidth * 0.98, 1, p.beltDepth * 0.98);
    waistGroup.add(belt);

    // Discrete matte gold clasp
    const claspGeo = trackGeo(
      new THREE.BoxGeometry(p.beltWidth * 0.20, p.beltHeight * 1.04, p.beltDepth * 0.12)
    );
    const clasp = makeMesh(claspGeo, discreteGoldMat, 'ClericBeltBuckle');
    clasp.position.set(0, 0, p.beltDepth * 0.51);
    waistGroup.add(clasp);

    // Sky-blue stole tail with discrete gold border + team cloth ribbon
    const stoleTailGeo = trackGeo(
      new THREE.BoxGeometry(p.beltWidth * 0.22, p.beltHeight * 1.55, p.beltDepth * 0.08)
    );
    const stoleTail = makeMesh(stoleTailGeo, celesteDetailMat, 'ClericBeltStoleTail');
    stoleTail.position.set(0, -p.beltHeight * 0.85, p.beltDepth * 0.49);
    stoleTail.rotation.x = -0.14;
    waistGroup.add(stoleTail);

    const ribbonGeo = trackGeo(
      new THREE.BoxGeometry(p.beltWidth * 0.13, p.beltHeight * 1.32, p.beltDepth * 0.08)
    );
    const ribbon = makeMesh(ribbonGeo, teamRibbonMat, 'ClericTeamRibbon');
    ribbon.position.set(p.beltWidth * 0.28, -p.beltHeight * 0.78, p.beltDepth * 0.46);
    ribbon.rotation.x = -0.12;
    waistGroup.add(ribbon);

    // Discrete gold border piping along lower tunic hem
    const hemGeo = trackGeo(new THREE.TorusGeometry(0.50, 0.032, 6, 18));
    const hem = makeMesh(hemGeo, discreteGoldMat, 'ClericTunicGoldHem');
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(p.beltWidth * 1.05, p.beltDepth * 1.05, 1);
    hem.position.y = -p.beltHeight * 1.15;
    waistGroup.add(hem);

    hipsBone.add(waistGroup);
    armorGroups.push(waistGroup);
  }

  // -------------------------------------------------------------------------
  // E. BÁCULO EXISTENTE MEJORADO CON CRISTAL CELESTE EN SU EXTREMO
  // -------------------------------------------------------------------------
  if (options?.staffObject) {
    options.staffObject.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial | undefined;
        if (!std || !std.color) continue;
        std.userData = {
          ...(std.userData || {}),
          preserveOwnColor: true,
          preserveOriginalEmissive: false
        };
      }
    });
  }

  const staffHandBone =
    anchorMap.handSlotR?.bone ||
    anchorMap.handR?.bone ||
    anchorMap.wristR?.bone ||
    anchorMap.lowerArmR?.bone ||
    chestBone;

  // Socket measured from Skeleton_Staff.fbx in handslotr local space: lantern head center [-0.24, 1.06, 0.27]
  const crystalGroup = new THREE.Group();
  crystalGroup.name = 'Cleric_StaffCelesteCrystal';
  if (anchorMap.handSlotR?.bone) {
    crystalGroup.position.set(-0.24, 1.06, 0.27);
  } else {
    crystalGroup.position.set(-0.35, 0.75, 0.35);
  }
  crystalGroup.rotation.set(0.24, 0, -0.18);

  // Discrete matte gold cradle ring & 4 delicate prongs clasping the crystal
  const cradleGeo = trackGeo(new THREE.TorusGeometry(0.115, 0.022, 6, 14));
  const cradle = makeMesh(cradleGeo, discreteGoldMat, 'StaffCrystalCradle');
  cradle.rotation.x = Math.PI / 2;
  cradle.position.y = -0.11;
  crystalGroup.add(cradle);

  const prongGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.13, 0.026));
  for (let pi = 0; pi < 4; pi++) {
    const ang = (pi * Math.PI) / 2 + Math.PI / 4;
    const prong = makeMesh(prongGeo, discreteGoldMat, `StaffCrystalProng_${pi}`);
    prong.position.set(Math.cos(ang) * 0.105, -0.055, Math.sin(ang) * 0.105);
    prong.rotation.z = Math.cos(ang) * -0.24;
    prong.rotation.x = Math.sin(ang) * 0.24;
    crystalGroup.add(prong);
  }

  // Faceted sky-blue (celeste) crystal at the staff tip
  const crystalGeo = trackGeo(new THREE.OctahedronGeometry(1, 0));
  const crystalMesh = makeMesh(crystalGeo, crystalMat, 'StaffCelesteCrystalCore', true);
  crystalMesh.scale.set(0.145, 0.255, 0.145);
  crystalMesh.renderOrder = 12;
  crystalGroup.add(crystalMesh);

  // Soft controlled celeste aura around the crystal
  const auraGeo = trackGeo(new THREE.SphereGeometry(0.21, 12, 10));
  const crystalAuraMesh = makeMesh(auraGeo, crystalAuraMat, 'StaffCelesteCrystalAura', true);
  crystalAuraMesh.renderOrder = 13;
  crystalGroup.add(crystalAuraMesh);

  if (staffHandBone) {
    staffHandBone.add(crystalGroup);
  } else {
    clone.add(crystalGroup);
  }
  armorGroups.push(crystalGroup);

  // Apply unified Arena WorldStyle shading cleanly to base & new cleric meshes
  applyWorldStyle(clone, team, { force: true });

  return {
    materials,
    geometries,
    armorGroups,
    anchorMap,
    proportions: p,
    crystalMat,
    crystalAuraMat,
    crystalAuraMesh,
    crystalGroup,
    haloGroup,
    haloBaseY,
    clericArms: {
      upperArmR: anchorMap.upperArmR?.bone || null,
      lowerArmR: anchorMap.lowerArmR?.bone || null,
      wristR: anchorMap.wristR?.bone || null,
      upperArmL: anchorMap.upperArmL?.bone || null,
      lowerArmL: anchorMap.lowerArmL?.bone || null,
      wristL: anchorMap.wristL?.bone || null,
      chest: anchorMap.chest?.bone || null,
      head: anchorMap.head?.bone || null
    }
  };
}
