import * as THREE from 'three';
import {
  computeKayKitArmorProportions,
  inspectKayKitBoneHierarchy,
  type KayKitArmorProportions,
  type KayKitBoneAnchorMap,
  type KayKitCharacterMeasurement
} from './kaykitHelpers';
import { applyWorldStyle } from './worldStyle';

export interface NecromancerEquipmentResult {
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  armorGroups: THREE.Group[];
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>;
  proportions: KayKitArmorProportions;
  crystalMat: THREE.MeshStandardMaterial;
  crystalAuraMat: THREE.MeshBasicMaterial;
  crystalAuraMesh: THREE.Mesh;
  runeRingGroup: THREE.Group;
  staffHeadGroup: THREE.Group;
  necroArms: {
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

function measureNecromancerProportions(
  clone: THREE.Object3D,
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>
): {
  measurements: KayKitCharacterMeasurement;
  proportions: KayKitArmorProportions;
  headCenter: THREE.Vector3;
  headSize: THREE.Vector3;
  armCenterYOffset: number;
  chestCenterY: number;
  hipsBeltY: number;
} {
  clone.updateMatrixWorld(true);
  const allBodyMeshes: THREE.Mesh[] = [];
  const headMeshes: THREE.Mesh[] = [];
  const torsoMeshes: THREE.Mesh[] = [];
  const armMeshes: THREE.Mesh[] = [];

  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const nl = (mesh.name || '').toLowerCase();
    if (nl.includes('hat') || nl.includes('lod1') || nl.includes('lod2')) return;
    allBodyMeshes.push(mesh);
    if (nl.includes('skull') || nl.includes('head') || nl.includes('jaw')) {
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
    if (span > 0.08 && span < totalHeight) shoulderSpan = span;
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
    armCenterYOffset,
    chestCenterY,
    hipsBeltY
  };
}

/**
 * Helper to locate any bone in a KayKit rig by case-insensitive substring list.
 */
function findBoneByNames(root: THREE.Object3D, patterns: string[]): THREE.Bone | null {
  const lowered = patterns.map((p) => p.toLowerCase());
  let found: THREE.Bone | null = null;
  root.traverse((obj) => {
    if (found) return;
    if ((obj as THREE.Bone).isBone) {
      const nl = (obj.name || '').toLowerCase();
      for (const p of lowered) {
        if (nl === p || nl.includes(p)) {
          found = obj as THREE.Bone;
          return;
        }
      }
    }
  });
  return found;
}

/**
 * Equips a cloned KayKit Skeleton Mage as the legendary dark-fantasy Nigromante:
 * - Never mutates the original Guerrero Arcano (`skeleton_mage`) template or its materials.
 * - Clones base mesh materials before styling them charcoal/purple/aged bone.
 * - Hides ONLY the wizard hat on this clone.
 * - Builds stylized, high-readability 3D armor pieces anchored to the real KayKit bones:
 *   skull mask + curved segmented horns, layered chestplate + 3 curved rib pairs + chest crystal,
 *   asymmetric heavy/spiked pauldrons, ceremonial belt + skull buckle + segmented dark skirt,
 *   clawed gauntlets, heavy greaves & boots, and a ceremonial skull-and-crystal staff with spinning rune ring.
 */
export function attachNecromancerEquipment(
  clone: THREE.Object3D,
  team: 'blue' | 'red',
  options?: { castShadow?: boolean; staffObject?: THREE.Object3D | null }
): NecromancerEquipmentResult {
  const castShadow = options?.castShadow ?? true;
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
      preserveOriginalEmissive = false,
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

  // 1. Clone and style base meshes ONLY on this Necromancer instance
  clone.traverse((child) => {
    const nl = (child.name || '').toLowerCase();
    if (nl.includes('hat')) {
      child.visible = false;
      return;
    }
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const isEye = nl.includes('eye');
      const isSkull = nl.includes('skull') || nl.includes('jaw') || nl.includes('head');
      const cloneMat = (orig: THREE.Material): THREE.Material => {
        const cloned = orig.clone();
        materials.push(cloned);
        const std = cloned as THREE.MeshStandardMaterial;
        if (std && std.color) {
          if (isEye) {
            std.color.setHex(0xe9d5ff);
            std.emissive.setHex(0xa855f7);
            std.emissiveIntensity = 0.85;
            std.roughness = 0.18;
            std.metalness = 0.2;
            std.userData = {
              ...(std.userData || {}),
              preserveOwnColor: true,
              preserveOriginalEmissive: true,
              preserveOwnPbr: true,
              baseColorHex: 0xe9d5ff,
              baseEmissiveHex: 0xa855f7,
              baseEmissiveIntensity: 0.85
            };
          } else if (isSkull) {
            std.color.setHex(0xd6cfc2);
            std.roughness = 0.78;
            std.metalness = 0.05;
            std.emissive.setHex(0x1e1033);
            std.emissiveIntensity = 0.06;
            std.userData = {
              ...(std.userData || {}),
              preserveOwnColor: true,
              preserveOriginalEmissive: false,
              preserveOwnPbr: true,
              baseColorHex: 0xd6cfc2
            };
          } else {
            // Charcoal-violet dark ceremonial robe base
            std.color.setHex(0x21152d);
            std.roughness = 0.82;
            std.metalness = 0.08;
            std.emissive.setHex(0x120820);
            std.emissiveIntensity = 0.12;
            std.userData = {
              ...(std.userData || {}),
              preserveOwnColor: true,
              preserveOriginalEmissive: false,
              preserveOwnPbr: true,
              baseColorHex: 0x21152d
            };
          }
        }
        return cloned;
      };
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(cloneMat);
      } else if (mesh.material) {
        mesh.material = cloneMat(mesh.material);
      }
    }
  });

  // 2. Dynamic bone inspection & measurements using existing KayKitEquipmentSystem helpers
  const anchorMap = inspectKayKitBoneHierarchy<THREE.Bone>(clone);
  const {
    proportions: p,
    headCenter,
    headSize,
    armCenterYOffset,
    chestCenterY,
    hipsBeltY
  } = measureNecromancerProportions(clone, anchorMap);

  // 3. Shared stylized PBR materials for the Necromancer armor (distinct roughness & metalness contrast)
  const boneMat = trackStdMat({
    color: 0xd6cfc2,
    metalness: 0.05,
    roughness: 0.80,
    emissive: 0x1a0d2e,
    emissiveIntensity: 0.05,
    preserveOriginalEmissive: false
  });
  const boneDarkMat = trackStdMat({
    color: 0x9e9589,
    metalness: 0.06,
    roughness: 0.84,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const socketDarkMat = trackStdMat({
    color: 0x0f0b14,
    metalness: 0.1,
    roughness: 0.92,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const blackMetalMat = trackStdMat({
    color: 0x18181b,
    metalness: 0.72,
    roughness: 0.34,
    emissive: 0x140a24,
    emissiveIntensity: 0.08,
    preserveOriginalEmissive: false
  });
  const agedSteelMat = trackStdMat({
    color: 0x52525b,
    metalness: 0.82,
    roughness: 0.28,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const charcoalRobeMat = trackStdMat({
    color: 0x17151c,
    metalness: 0.06,
    roughness: 0.86,
    emissive: 0x0e0718,
    emissiveIntensity: 0.06,
    preserveOriginalEmissive: false
  });
  const purpleRobeMat = trackStdMat({
    color: 0x21152d,
    metalness: 0.08,
    roughness: 0.78,
    emissive: 0x2e1065,
    emissiveIntensity: 0.14,
    preserveOriginalEmissive: false
  });
  const teamTrimMat = trackStdMat({
    color: team === 'red' ? 0xb91c1c : 0x5b21b6,
    metalness: 0.22,
    roughness: 0.48,
    emissive: team === 'red' ? 0x5c1111 : 0x2e1065,
    emissiveIntensity: 0.16,
    preserveOriginalEmissive: true
  });
  const violetCrystalMat = trackStdMat({
    color: 0xc084fc,
    metalness: 0.22,
    roughness: 0.16,
    emissive: 0xa855f7,
    emissiveIntensity: 0.92,
    preserveOriginalEmissive: true
  });
  const staffCrystalMat = trackStdMat({
    color: 0xe9d5ff,
    metalness: 0.18,
    roughness: 0.14,
    emissive: 0xa855f7,
    emissiveIntensity: 1.08,
    preserveOriginalEmissive: true
  });
  const crystalAuraMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  crystalAuraMat.userData = { preserveOwnColor: true, preserveOriginalEmissive: true };
  materials.push(crystalAuraMat);

  // Reusable small geometries
  const rivetGeo = trackGeo(new THREE.SphereGeometry(0.022, 6, 5));
  const spikeGeo = trackGeo(new THREE.ConeGeometry(0.048, 0.24, 6));
  const smallSpikeGeo = trackGeo(new THREE.ConeGeometry(0.032, 0.15, 6));
  const gemGeo = trackGeo(new THREE.OctahedronGeometry(0.055, 0));

  // Helper to build a miniature ornamental skull
  const createMiniSkull = (scale: number, namePrefix: string): THREE.Group => {
    const g = new THREE.Group();
    g.name = namePrefix;
    const craniumGeo = trackGeo(new THREE.DodecahedronGeometry(0.11 * scale, 1));
    const cranium = makeMesh(craniumGeo, boneMat, `${namePrefix}_Cranium`);
    cranium.scale.set(1.0, 0.95, 1.08);
    const jawGeo = trackGeo(new THREE.BoxGeometry(0.11 * scale, 0.065 * scale, 0.095 * scale));
    const jaw = makeMesh(jawGeo, boneDarkMat, `${namePrefix}_Jaw`);
    jaw.position.set(0, -0.075 * scale, 0.03 * scale);
    const eyeSockGeo = trackGeo(new THREE.SphereGeometry(0.026 * scale, 6, 5));
    const eyeL = makeMesh(eyeSockGeo, socketDarkMat, `${namePrefix}_EyeL`, true);
    const eyeR = makeMesh(eyeSockGeo, socketDarkMat, `${namePrefix}_EyeR`, true);
    eyeL.position.set(0.038 * scale, 0.0, 0.09 * scale);
    eyeR.position.set(-0.038 * scale, 0.0, 0.09 * scale);
    g.add(cranium, jaw, eyeL, eyeR);
    return g;
  };

  // Helper to build a segmented curved black-metal horn
  const createCurvedHorn = (side: -1 | 1, scale: number, namePrefix: string): THREE.Group => {
    const hg = new THREE.Group();
    hg.name = namePrefix;
    const seg1Geo = trackGeo(new THREE.CylinderGeometry(0.052 * scale, 0.072 * scale, 0.18 * scale, 7));
    const seg2Geo = trackGeo(new THREE.CylinderGeometry(0.034 * scale, 0.052 * scale, 0.18 * scale, 7));
    const seg3Geo = trackGeo(new THREE.ConeGeometry(0.035 * scale, 0.22 * scale, 7));
    const ringGeo = trackGeo(new THREE.TorusGeometry(0.056 * scale, 0.012 * scale, 5, 10));

    const s1 = makeMesh(seg1Geo, blackMetalMat, `${namePrefix}_S1`);
    s1.position.set(side * 0.04 * scale, 0.08 * scale, 0);
    s1.rotation.z = side * -0.45;
    s1.rotation.x = -0.18;

    const r1 = makeMesh(ringGeo, agedSteelMat, `${namePrefix}_Ring1`);
    r1.position.set(side * 0.08 * scale, 0.15 * scale, -0.018 * scale);
    r1.rotation.x = Math.PI * 0.44;
    r1.rotation.y = side * -0.35;

    const s2 = makeMesh(seg2Geo, blackMetalMat, `${namePrefix}_S2`);
    s2.position.set(side * 0.11 * scale, 0.22 * scale, -0.05 * scale);
    s2.rotation.z = side * -0.16;
    s2.rotation.x = -0.42;

    const r2 = makeMesh(ringGeo, agedSteelMat, `${namePrefix}_Ring2`);
    r2.scale.setScalar(0.72);
    r2.position.set(side * 0.12 * scale, 0.30 * scale, -0.09 * scale);
    r2.rotation.x = Math.PI * 0.36;

    const s3 = makeMesh(seg3Geo, blackMetalMat, `${namePrefix}_Tip`);
    s3.position.set(side * 0.105 * scale, 0.40 * scale, -0.14 * scale);
    s3.rotation.z = side * 0.14;
    s3.rotation.x = -0.34;

    hg.add(s1, r1, s2, r2, s3);
    return hg;
  };

  // -------------------------------------------------------------------------
  // A. MÁSCARA DE CALAVERA, OJOS CRISTAL VIOLETA Y CUERNOS (Head Anchor)
  // -------------------------------------------------------------------------
  const headBone = anchorMap.head?.bone || anchorMap.chest?.bone || anchorMap.hips?.bone;
  const hx = headSize.x * 0.56;
  const hy = headSize.y * 0.56;
  const hz = headSize.z * 0.56;
  const cy = headCenter.y;

  if (headBone) {
    const headGroup = new THREE.Group();
    headGroup.name = 'Necromancer_HeadMaskAndHorns';

    // Dark hood cowl wrapping back of skull for strong silhouette contrast
    const cowlGeo = trackGeo(
      new THREE.SphereGeometry(1, 14, 10, Math.PI * 0.65, Math.PI * 1.7, 0, Math.PI * 0.72)
    );
    const cowl = makeMesh(cowlGeo, charcoalRobeMat, 'NecroBackCowl');
    cowl.scale.set(hx * 1.12, hy * 1.10, hz * 1.14);
    cowl.position.set(0, cy + hy * 0.08, -hz * 0.06);
    cowl.rotation.x = -0.12;
    headGroup.add(cowl);

    // Sculpted aged-bone skull mask plate covering upper face & brow
    const faceGeo = trackGeo(new THREE.BoxGeometry(hx * 1.24, hy * 0.96, hz * 0.32));
    const facePlate = makeMesh(faceGeo, boneMat, 'NecroSkullMaskFace');
    facePlate.position.set(0, cy + hy * 0.06, hz * 0.72);
    headGroup.add(facePlate);

    // Brow ridge & cheekbones
    const browGeo = trackGeo(new THREE.BoxGeometry(hx * 1.32, hy * 0.22, hz * 0.36));
    const brow = makeMesh(browGeo, boneMat, 'NecroSkullBrow');
    brow.position.set(0, cy + hy * 0.42, hz * 0.78);
    brow.rotation.x = 0.14;
    headGroup.add(brow);

    const cheekGeo = trackGeo(new THREE.BoxGeometry(hx * 0.36, hy * 0.28, hz * 0.32));
    for (const side of [-1, 1] as const) {
      const cheek = makeMesh(cheekGeo, boneMat, side < 0 ? 'NecroCheekR' : 'NecroCheekL');
      cheek.position.set(side * hx * 0.48, cy - hy * 0.10, hz * 0.78);
      cheek.rotation.y = side * 0.28;
      headGroup.add(cheek);
    }

    // Angular jaw & stylized upper teeth
    const jawGeo = trackGeo(new THREE.BoxGeometry(hx * 0.92, hy * 0.34, hz * 0.30));
    const jaw = makeMesh(jawGeo, boneDarkMat, 'NecroSkullJaw');
    jaw.position.set(0, cy - hy * 0.38, hz * 0.70);
    headGroup.add(jaw);

    const toothGeo = trackGeo(new THREE.BoxGeometry(hx * 0.13, hy * 0.14, hz * 0.12));
    for (let t = 0; t < 4; t++) {
      const tooth = makeMesh(toothGeo, boneMat, `NecroTooth_${t}`);
      tooth.position.set((-0.26 + t * 0.173) * hx, cy - hy * 0.26, hz * 0.86);
      headGroup.add(tooth);
    }

    // Deep dark eye sockets + glowing violet crystal eyes
    const socketGeo = trackGeo(new THREE.BoxGeometry(hx * 0.36, hy * 0.28, hz * 0.18));
    const eyeCrystalGeo = trackGeo(new THREE.OctahedronGeometry(hx * 0.12, 0));
    for (const side of [-1, 1] as const) {
      const sock = makeMesh(socketGeo, socketDarkMat, side < 0 ? 'NecroSocketR' : 'NecroSocketL', true);
      sock.position.set(side * hx * 0.30, cy + hy * 0.14, hz * 0.84);
      headGroup.add(sock);

      const eye = makeMesh(eyeCrystalGeo, violetCrystalMat, side < 0 ? 'NecroEyeCrystalR' : 'NecroEyeCrystalL', true);
      eye.scale.set(0.95, 0.85, 0.75);
      eye.position.set(side * hx * 0.30, cy + hy * 0.14, hz * 0.92);
      eye.renderOrder = 12;
      headGroup.add(eye);
    }

    // Nose cavity
    const noseGeo = trackGeo(new THREE.ConeGeometry(hx * 0.13, hy * 0.22, 4));
    const nose = makeMesh(noseGeo, socketDarkMat, 'NecroNoseCavity', true);
    nose.position.set(0, cy - hy * 0.04, hz * 0.89);
    headGroup.add(nose);

    // Ornamental dark steel crown band across forehead + curved horns
    const crownBandGeo = trackGeo(new THREE.TorusGeometry(hx * 0.86, 0.036, 6, 16, Math.PI * 1.15));
    const crownBand = makeMesh(crownBandGeo, agedSteelMat, 'NecroCrownBand');
    crownBand.rotation.x = Math.PI / 2 - 0.12;
    crownBand.rotation.z = -Math.PI * 0.08;
    crownBand.position.set(0, cy + hy * 0.56, hz * 0.10);
    headGroup.add(crownBand);

    const hornR = createCurvedHorn(-1, hx * 2.15, 'NecroHorn_R');
    hornR.position.set(-hx * 0.66, cy + hy * 0.50, hz * 0.18);
    const hornL = createCurvedHorn(1, hx * 2.15, 'NecroHorn_L');
    hornL.position.set(hx * 0.66, cy + hy * 0.50, hz * 0.18);
    headGroup.add(hornR, hornL);

    headBone.add(headGroup);
    armorGroups.push(headGroup);
  }

  // -------------------------------------------------------------------------
  // B. PECHERA, 3 PARES DE COSTILLAS CURVAS Y CRISTAL CENTRAL (Chest Anchor)
  // -------------------------------------------------------------------------
  const chestBone = anchorMap.chest?.bone || anchorMap.spine?.bone || anchorMap.hips?.bone;
  if (chestBone) {
    const chestGroup = new THREE.Group();
    chestGroup.name = 'Necromancer_ArmoredCuirass';
    chestGroup.position.set(0, chestCenterY, 0);

    const cw = p.cuirassWidth * 0.96;
    const ch = p.cuirassHeight * 0.98;
    const cd = p.cuirassDepth * 0.96;

    // Dark obsidian core cuirass
    const coreGeo = trackGeo(new THREE.BoxGeometry(cw * 0.94, ch * 0.90, cd * 0.90));
    const core = makeMesh(coreGeo, blackMetalMat, 'NecroCuirassCore');
    chestGroup.add(core);

    // Front central armored keel plate + aged steel side trim
    const keelGeo = trackGeo(new THREE.BoxGeometry(cw * 0.42, ch * 0.88, cd * 0.16));
    const keel = makeMesh(keelGeo, blackMetalMat, 'NecroCuirassKeel');
    keel.position.set(0, 0, cd * 0.46);
    chestGroup.add(keel);

    const flankGeo = trackGeo(new THREE.BoxGeometry(cw * 0.28, ch * 0.78, cd * 0.18));
    for (const side of [-1, 1] as const) {
      const flank = makeMesh(flankGeo, purpleRobeMat, side < 0 ? 'NecroFlankR' : 'NecroFlankL');
      flank.position.set(side * cw * 0.34, -ch * 0.02, cd * 0.41);
      flank.rotation.y = side * -0.22;
      chestGroup.add(flank);
    }

    // High dark gothic armored collar with aged steel rim
    const collarGeo = trackGeo(new THREE.TorusGeometry(cw * 0.36, ch * 0.095, 7, 14, Math.PI * 1.45));
    const collar = makeMesh(collarGeo, blackMetalMat, 'NecroGothicCollar');
    collar.rotation.x = Math.PI / 2;
    collar.rotation.z = -Math.PI * 0.22;
    collar.position.set(0, ch * 0.43, -0.02);
    chestGroup.add(collar);

    const collarTrimGeo = trackGeo(new THREE.TorusGeometry(cw * 0.39, ch * 0.028, 6, 14, Math.PI * 1.45));
    const collarTrim = makeMesh(collarTrimGeo, agedSteelMat, 'NecroCollarTrim');
    collarTrim.rotation.x = Math.PI / 2;
    collarTrim.rotation.z = -Math.PI * 0.22;
    collarTrim.position.set(0, ch * 0.46, -0.02);
    chestGroup.add(collarTrim);

    // 3 pairs of curved anatomical bone ribs wrapping across the chest
    const ribArcGeo = trackGeo(new THREE.TorusGeometry(cw * 0.38, 0.032, 6, 12, Math.PI * 0.56));
    for (let r = 0; r < 3; r++) {
      const ry = ch * (0.20 - r * 0.21);
      const scaleW = 1.0 - r * 0.11;
      for (const side of [-1, 1] as const) {
        const rib = makeMesh(ribArcGeo, boneMat, `NecroRib_${r}_${side < 0 ? 'R' : 'L'}`);
        rib.scale.set(scaleW, 0.62, 0.72);
        rib.position.set(side * cw * 0.12, ry, cd * 0.34);
        rib.rotation.x = Math.PI * 0.48;
        rib.rotation.y = side * -0.45;
        rib.rotation.z = side < 0 ? Math.PI * 0.62 : Math.PI * 0.08;
        chestGroup.add(rib);
      }
    }

    // Embedded central faceted violet crystal inside aged-steel bezel frame
    const bezelGeo = trackGeo(new THREE.CylinderGeometry(cw * 0.15, cw * 0.18, cd * 0.12, 6));
    bezelGeo.rotateX(Math.PI / 2);
    const bezel = makeMesh(bezelGeo, agedSteelMat, 'NecroChestCrystalFrame');
    bezel.position.set(0, ch * 0.10, cd * 0.54);
    chestGroup.add(bezel);

    const chestCrystalGeo = trackGeo(new THREE.OctahedronGeometry(cw * 0.125, 0));
    const chestCrystal = makeMesh(chestCrystalGeo, violetCrystalMat, 'NecroChestCrystal', true);
    chestCrystal.scale.set(0.95, 1.32, 0.68);
    chestCrystal.position.set(0, ch * 0.10, cd * 0.59);
    chestCrystal.renderOrder = 12;
    chestGroup.add(chestCrystal);

    // Metallic rivets
    for (const [rx, ry] of [
      [-cw * 0.36, ch * 0.34],
      [cw * 0.36, ch * 0.34],
      [-cw * 0.34, -ch * 0.34],
      [cw * 0.34, -ch * 0.34]
    ] as const) {
      const riv = makeMesh(rivetGeo, agedSteelMat, 'NecroCuirassRivet', true);
      riv.position.set(rx, ry, cd * 0.52);
      chestGroup.add(riv);
    }

    chestBone.add(chestGroup);
    armorGroups.push(chestGroup);
  }

  // -------------------------------------------------------------------------
  // C. HOMBRERAS ASIMÉTRICAS (UpperArm L = Grande/Pesada, UpperArm R = Afilada)
  // -------------------------------------------------------------------------
  const upperArmL = anchorMap.upperArmL?.bone || anchorMap.shoulderL?.bone || null;
  if (upperArmL) {
    const padL = new THREE.Group();
    padL.name = 'Necromancer_Pauldron_L_Heavy';
    padL.position.set(0, armCenterYOffset * 0.96, 0);

    const r = p.pauldronWidth * 0.56;
    // Main heavy black-metal dome plate
    const capGeo = trackGeo(new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56));
    const cap = makeMesh(capGeo, blackMetalMat, 'NecroPauldronLCap');
    cap.scale.set(1.12, 0.78, 1.16);
    cap.position.set(p.pauldronOutwardOffset * 0.24, r * 0.34, 0);
    cap.rotation.z = -0.42;
    padL.add(cap);

    // Second layered plate
    const subPlateGeo = trackGeo(new THREE.SphereGeometry(r * 0.86, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.45));
    const subPlate = makeMesh(subPlateGeo, blackMetalMat, 'NecroPauldronLSub');
    subPlate.scale.set(1.14, 0.65, 1.18);
    subPlate.position.set(p.pauldronOutwardOffset * 0.38, r * 0.08, 0);
    subPlate.rotation.z = -0.62;
    padL.add(subPlate);

    // Aged steel rim
    const trimGeo = trackGeo(new THREE.TorusGeometry(r * 1.02, r * 0.09, 6, 14));
    const trim = makeMesh(trimGeo, agedSteelMat, 'NecroPauldronLTrim');
    trim.rotation.x = Math.PI / 2;
    trim.rotation.y = -0.42;
    trim.position.set(p.pauldronOutwardOffset * 0.26, r * 0.26, 0);
    padL.add(trim);

    // Ornamental skull crest & tall bone spike
    const shoulderSkull = createMiniSkull(0.95, 'NecroPauldronLSkull');
    shoulderSkull.position.set(p.pauldronOutwardOffset * 0.42, r * 0.68, 0.06);
    shoulderSkull.rotation.set(-0.18, 0.48, -0.26);
    padL.add(shoulderSkull);

    const hornSpike = makeMesh(spikeGeo, boneMat, 'NecroPauldronLSpike');
    hornSpike.position.set(p.pauldronOutwardOffset * 0.22, r * 0.94, -0.10);
    hornSpike.rotation.set(-0.25, 0, -0.32);
    padL.add(hornSpike);

    upperArmL.add(padL);
    armorGroups.push(padL);
  }

  const upperArmR = anchorMap.upperArmR?.bone || anchorMap.shoulderR?.bone || null;
  if (upperArmR) {
    const padR = new THREE.Group();
    padR.name = 'Necromancer_Pauldron_R_Spiked';
    padR.position.set(0, armCenterYOffset * 0.95, 0);

    const r = p.pauldronWidth * 0.42;
    const plateGeo = trackGeo(new THREE.CylinderGeometry(r * 0.62, r * 1.08, r * 0.65, 6));
    const plate = makeMesh(plateGeo, blackMetalMat, 'NecroPauldronRPlate');
    plate.position.set(-p.pauldronOutwardOffset * 0.18, r * 0.34, 0);
    plate.rotation.z = 0.46;
    padR.add(plate);

    const trimRGeo = trackGeo(new THREE.TorusGeometry(r * 0.95, r * 0.08, 6, 6));
    const trimR = makeMesh(trimRGeo, agedSteelMat, 'NecroPauldronRTrim');
    trimR.rotation.x = Math.PI / 2;
    trimR.rotation.y = 0.46;
    trimR.position.set(-p.pauldronOutwardOffset * 0.24, r * 0.18, 0);
    padR.add(trimR);

    // 3 aggressive bone spikes + embedded violet crystal
    for (let s = 0; s < 3; s++) {
      const sp = makeMesh(smallSpikeGeo, boneMat, `NecroPauldronRSpike_${s}`);
      sp.position.set(-p.pauldronOutwardOffset * (0.28 + s * 0.08), r * (0.62 - s * 0.06), (s - 1) * 0.11);
      sp.rotation.set((s - 1) * 0.22, 0, 0.48 + s * 0.12);
      padR.add(sp);
    }

    const rGem = makeMesh(gemGeo, violetCrystalMat, 'NecroPauldronRGem', true);
    rGem.position.set(-p.pauldronOutwardOffset * 0.32, r * 0.34, r * 0.56);
    rGem.scale.set(0.85, 1.15, 0.65);
    padR.add(rGem);

    upperArmR.add(padR);
    armorGroups.push(padR);
  }

  // -------------------------------------------------------------------------
  // D. CINTURÓN CEREMONIAL, HEBILLA DE CALAVERA Y FALDÓN SEGMENTADO (Hips)
  // -------------------------------------------------------------------------
  const hipsBone = anchorMap.hips?.bone || anchorMap.spine?.bone || chestBone;
  if (hipsBone) {
    const waistGroup = new THREE.Group();
    waistGroup.name = 'Necromancer_BeltAndSkirt';
    waistGroup.position.set(0, hipsBeltY, 0);

    const beltGeo = trackGeo(new THREE.CylinderGeometry(0.51, 0.53, p.beltHeight * 1.05, 12));
    const belt = makeMesh(beltGeo, blackMetalMat, 'NecroBelt');
    belt.scale.set(p.beltWidth * 1.02, 1, p.beltDepth * 1.02);
    waistGroup.add(belt);

    const beltTrimGeo = trackGeo(new THREE.TorusGeometry(0.52, 0.025, 6, 16));
    const beltTrim = makeMesh(beltTrimGeo, agedSteelMat, 'NecroBeltTrim');
    beltTrim.rotation.x = Math.PI / 2;
    beltTrim.scale.set(p.beltWidth * 1.02, p.beltDepth * 1.02, 1);
    beltTrim.position.y = p.beltHeight * 0.42;
    waistGroup.add(beltTrim);

    // Front skull buckle
    const buckleSkull = createMiniSkull(0.72, 'NecroBeltSkullBuckle');
    buckleSkull.position.set(0, 0, p.beltDepth * 0.54);
    waistGroup.add(buckleSkull);

    // Team accent clasp
    const tabardTopGeo = trackGeo(new THREE.BoxGeometry(p.beltWidth * 0.24, p.beltHeight * 0.35, 0.06));
    const tabardTop = makeMesh(tabardTopGeo, teamTrimMat, 'NecroBeltTeamAccent');
    tabardTop.position.set(0, -p.beltHeight * 0.62, p.beltDepth * 0.49);
    waistGroup.add(tabardTop);

    // 4 segmented dark skirt panels with steel hem
    const panelFrontGeo = trackGeo(new THREE.BoxGeometry(p.beltWidth * 0.26, p.beltHeight * 1.65, 0.065));
    const panelSideGeo = trackGeo(new THREE.BoxGeometry(0.065, p.beltHeight * 1.48, p.beltDepth * 0.36));
    const fPanel = makeMesh(panelFrontGeo, purpleRobeMat, 'NecroSkirtFront');
    fPanel.position.set(0, -p.beltHeight * 1.25, p.beltDepth * 0.48);
    fPanel.rotation.x = -0.10;
    const bPanel = makeMesh(panelFrontGeo, charcoalRobeMat, 'NecroSkirtBack');
    bPanel.position.set(0, -p.beltHeight * 1.25, -p.beltDepth * 0.48);
    bPanel.rotation.x = 0.12;
    const lPanel = makeMesh(panelSideGeo, charcoalRobeMat, 'NecroSkirtL');
    lPanel.position.set(p.beltWidth * 0.50, -p.beltHeight * 1.10, 0);
    lPanel.rotation.z = 0.14;
    const rPanel = makeMesh(panelSideGeo, charcoalRobeMat, 'NecroSkirtR');
    rPanel.position.set(-p.beltWidth * 0.50, -p.beltHeight * 1.10, 0);
    rPanel.rotation.z = -0.14;
    waistGroup.add(fPanel, bPanel, lPanel, rPanel);

    hipsBone.add(waistGroup);
    armorGroups.push(waistGroup);
  }

  // -------------------------------------------------------------------------
  // E. GUANTELETES Y GARRAS METÁLICAS (LowerArm L & R)
  // -------------------------------------------------------------------------
  const attachGauntlet = (bone: THREE.Bone | null, side: -1 | 1, label: string) => {
    if (!bone) return;
    const gg = new THREE.Group();
    gg.name = `Necromancer_Gauntlet_${label}`;
    const bracerGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.128, 0.24, 8));
    const bracer = makeMesh(bracerGeo, blackMetalMat, `NecroBracer_${label}`);
    bracer.position.y = 0.08;
    gg.add(bracer);

    const cuffGeo = trackGeo(new THREE.TorusGeometry(0.118, 0.022, 6, 10));
    const cuff = makeMesh(cuffGeo, agedSteelMat, `NecroBracerCuff_${label}`);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = 0.19;
    gg.add(cuff);

    const gGem = makeMesh(gemGeo, violetCrystalMat, `NecroBracerGem_${label}`, true);
    gGem.scale.set(0.55, 0.72, 0.45);
    gGem.position.set(side * 0.105, 0.10, 0.04);
    gg.add(gGem);

    bone.add(gg);
    armorGroups.push(gg);
  };
  attachGauntlet(anchorMap.lowerArmL?.bone || null, 1, 'L');
  attachGauntlet(anchorMap.lowerArmR?.bone || null, -1, 'R');

  // -------------------------------------------------------------------------
  // F. GREBAS Y BOTAS REFORZADAS (LowerLeg / Foot bones found dynamically)
  // -------------------------------------------------------------------------
  const lowerLegL = findBoneByNames(clone, ['lowerleg.l', 'lowerlegl', 'shin.l', 'calf.l', 'leg.l', 'upperleg.l']);
  const lowerLegR = findBoneByNames(clone, ['lowerleg.r', 'lowerlegr', 'shin.r', 'calf.r', 'leg.r', 'upperleg.r']);
  const attachGreave = (bone: THREE.Bone | null, label: string) => {
    if (!bone) return;
    const gr = new THREE.Group();
    gr.name = `Necromancer_Greave_${label}`;
    const shinGeo = trackGeo(new THREE.CylinderGeometry(0.10, 0.125, 0.24, 7));
    const shin = makeMesh(shinGeo, blackMetalMat, `NecroGreaveShin_${label}`);
    shin.position.set(0, 0.10, 0.02);
    const kneeGeo = trackGeo(new THREE.OctahedronGeometry(0.08, 0));
    const knee = makeMesh(kneeGeo, agedSteelMat, `NecroKneeCop_${label}`);
    knee.scale.set(1.0, 0.9, 0.65);
    knee.position.set(0, 0.20, 0.10);
    gr.add(shin, knee);
    bone.add(gr);
    armorGroups.push(gr);
  };
  attachGreave(lowerLegL, 'L');
  attachGreave(lowerLegR, 'R');

  // -------------------------------------------------------------------------
  // G. BASTÓN LEGENDARIO DEL NIGROMANTE (calavera + cristal + aro rúnico giratorio)
  // -------------------------------------------------------------------------
  if (options?.staffObject) {
    options.staffObject.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      const cloneStaffMat = (orig: THREE.Material): THREE.Material => {
        const cm = orig.clone();
        materials.push(cm);
        const std = cm as THREE.MeshStandardMaterial;
        if (std && std.color) {
          std.color.setHex(0x27202c);
          std.roughness = 0.56;
          std.metalness = 0.38;
          std.userData = {
            ...(std.userData || {}),
            preserveOwnColor: true,
            preserveOriginalEmissive: false,
            preserveOwnPbr: true,
            baseColorHex: 0x27202c
          };
        }
        return cm;
      };
      if (Array.isArray(m.material)) {
        m.material = m.material.map(cloneStaffMat);
      } else if (m.material) {
        m.material = cloneStaffMat(m.material);
      }
    });
  }

  const staffHandBone =
    anchorMap.handSlotR?.bone ||
    anchorMap.handR?.bone ||
    anchorMap.wristR?.bone ||
    anchorMap.lowerArmR?.bone ||
    chestBone;

  // Socket measured from Skeleton_Staff.fbx in handslotr local space
  const staffHeadGroup = new THREE.Group();
  staffHeadGroup.name = 'Necromancer_LegendaryStaffHead';
  if (anchorMap.handSlotR?.bone) {
    staffHeadGroup.position.set(-0.24, 1.06, 0.27);
  } else {
    staffHeadGroup.position.set(-0.35, 0.78, 0.35);
  }
  staffHeadGroup.rotation.set(0.24, 0, -0.18);

  // Ornamental collar rings under the skull finial
  const shaftRingGeo = trackGeo(new THREE.TorusGeometry(0.115, 0.025, 6, 12));
  const shaftRing = makeMesh(shaftRingGeo, agedSteelMat, 'NecroStaffCollar');
  shaftRing.rotation.x = Math.PI / 2;
  shaftRing.position.y = -0.22;
  staffHeadGroup.add(shaftRing);

  // Ceremonial skull finial crowning the staff
  const finialSkull = createMiniSkull(1.32, 'NecroStaffSkullFinial');
  finialSkull.position.set(0, -0.10, 0.02);
  staffHeadGroup.add(finialSkull);

  const finialHornL = makeMesh(smallSpikeGeo, blackMetalMat, 'NecroStaffHornL');
  finialHornL.position.set(0.13, 0.03, -0.02);
  finialHornL.rotation.set(-0.2, 0, -0.62);
  const finialHornR = makeMesh(smallSpikeGeo, blackMetalMat, 'NecroStaffHornR');
  finialHornR.position.set(-0.13, 0.03, -0.02);
  finialHornR.rotation.set(-0.2, 0, 0.62);
  staffHeadGroup.add(finialHornL, finialHornR);

  // Metal prongs clasping the floating violet crystal above the skull
  const prongGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.16, 0.028));
  for (let pi = 0; pi < 4; pi++) {
    const ang = (pi * Math.PI) / 2 + Math.PI / 4;
    const prong = makeMesh(prongGeo, agedSteelMat, `NecroStaffProng_${pi}`);
    prong.position.set(Math.cos(ang) * 0.13, 0.09, Math.sin(ang) * 0.13);
    prong.rotation.z = Math.cos(ang) * -0.28;
    prong.rotation.x = Math.sin(ang) * 0.28;
    staffHeadGroup.add(prong);
  }

  // Faceted glowing violet crystal
  const mainCrystalGeo = trackGeo(new THREE.OctahedronGeometry(1, 0));
  const mainCrystal = makeMesh(mainCrystalGeo, staffCrystalMat, 'NecroStaffCrystalCore', true);
  mainCrystal.scale.set(0.155, 0.275, 0.155);
  mainCrystal.position.y = 0.22;
  mainCrystal.renderOrder = 12;
  staffHeadGroup.add(mainCrystal);

  const auraGeo = trackGeo(new THREE.SphereGeometry(0.24, 12, 10));
  const crystalAuraMesh = makeMesh(auraGeo, crystalAuraMat, 'NecroStaffCrystalAura', true);
  crystalAuraMesh.position.y = 0.22;
  crystalAuraMesh.renderOrder = 13;
  staffHeadGroup.add(crystalAuraMesh);

  // Rotating runic halo ring with 6 geometric rune studs
  const runeRingGroup = new THREE.Group();
  runeRingGroup.name = 'necro_staff_rune_ring';
  runeRingGroup.position.y = 0.22;
  const runeHaloGeo = trackGeo(new THREE.TorusGeometry(0.30, 0.018, 6, 20));
  const runeHalo = makeMesh(runeHaloGeo, agedSteelMat, 'NecroStaffRuneHalo', true);
  runeRingGroup.add(runeHalo);

  const runeStudGeo = trackGeo(new THREE.OctahedronGeometry(0.032, 0));
  for (let ri = 0; ri < 6; ri++) {
    const ang = (ri * Math.PI * 2) / 6;
    const stud = makeMesh(runeStudGeo, violetCrystalMat, `NecroStaffRuneStud_${ri}`, true);
    stud.position.set(Math.cos(ang) * 0.30, Math.sin(ang) * 0.30, 0);
    runeRingGroup.add(stud);
  }
  staffHeadGroup.add(runeRingGroup);

  if (staffHandBone) {
    staffHandBone.add(staffHeadGroup);
  } else {
    clone.add(staffHeadGroup);
  }
  armorGroups.push(staffHeadGroup);

  // Apply unified WorldStyle while preserving custom colors, PBR contrast, and crystal emissives
  applyWorldStyle(clone, team, { force: true });

  return {
    materials,
    geometries,
    armorGroups,
    anchorMap,
    proportions: p,
    crystalMat: staffCrystalMat,
    crystalAuraMat,
    crystalAuraMesh,
    runeRingGroup,
    staffHeadGroup,
    necroArms: {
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
