import * as THREE from 'three';
import {
  computeKayKitArmorProportions,
  inspectKayKitBoneHierarchy,
  type KayKitArmorProportions,
  type KayKitBoneAnchorMap,
  type KayKitCharacterMeasurement
} from './kaykitHelpers';
import { applyWorldStyle } from './worldStyle';

export interface SamuraiEquipmentResult {
  rightWeaponObject: THREE.Object3D;
  leftWeaponObject: THREE.Object3D;
  rightHandBone: THREE.Bone | null;
  leftHandBone: THREE.Bone | null;
  materials: THREE.MeshStandardMaterial[];
  geometries: THREE.BufferGeometry[];
  armorGroups: THREE.Group[];
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>;
  proportions: KayKitArmorProportions;
  samuraiArms: {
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

function measureSamuraiProportions(
  clone: THREE.Object3D,
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>
): {
  measurements: KayKitCharacterMeasurement;
  proportions: KayKitArmorProportions;
  armCenterYOffset: number;
  chestCenterY: number;
  hipsBeltY: number;
  forearmSpanY: number;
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
    // Exclude KayKit warrior medieval helmet & fur cloak when measuring base skeleton anatomy
    if (
      nl.includes('helmet') ||
      nl.includes('cloak') ||
      nl.includes('hood') ||
      nl.includes('cape') ||
      nl.includes('lod1') ||
      nl.includes('lod2')
    ) {
      return;
    }
    allBodyMeshes.push(mesh);
    if (nl.includes('head') || nl.includes('skull') || nl.includes('jaw')) {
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
  const totalHeight = fullSize.y > 0.25 ? fullSize.y : 2.18;

  const headBone = anchorMap.head?.bone || anchorMap.chest?.bone || clone;
  const headBox = measureMeshBoundsInBoneSpace(headMeshes, headBone);
  const headSize = new THREE.Vector3(0.84, 0.86, 0.91);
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
  const torsoSize = new THREE.Vector3(0.79, 0.87, 0.69);
  const torsoCenter = new THREE.Vector3(0, -0.15, 0);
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
  let armRadius = 0.116;
  let armCenterYOffset = 0.08;
  if (armBox) {
    const armSize = new THREE.Vector3();
    const armC = new THREE.Vector3();
    armBox.getSize(armSize);
    armBox.getCenter(armC);
    armRadius = Math.max(0.06, Math.min(0.24, Math.min(armSize.x, armSize.z) * 0.5));
    armCenterYOffset = Math.max(0.02, Math.min(0.22, armC.y));
  }

  let forearmSpanY = 0.25;
  if (anchorMap.lowerArmR && anchorMap.wristR) {
    const wPos = new THREE.Vector3();
    anchorMap.wristR.bone.getWorldPosition(wPos);
    anchorMap.lowerArmR.bone.worldToLocal(wPos);
    if (wPos.y > 0.06 && wPos.y < 0.65) {
      forearmSpanY = wPos.y;
    }
  }

  const hipsBone = anchorMap.hips?.bone || anchorMap.spine?.bone || chestBone;
  const hipsTorsoBox = measureMeshBoundsInBoneSpace(
    torsoMeshes.length > 0 ? torsoMeshes : allBodyMeshes,
    hipsBone
  );
  let waistWidth = torsoSize.x * 0.96;
  let hipsBeltY = 0.08;
  if (hipsTorsoBox) {
    const hSize = new THREE.Vector3();
    hipsTorsoBox.getSize(hSize);
    waistWidth = Math.max(0.32, hSize.x * 0.96);
    hipsBeltY = Math.max(-0.04, Math.min(0.22, hipsTorsoBox.min.y + hSize.y * 0.14));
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
    Math.min(0.22, torsoBox ? torsoCenter.y + torsoSize.y * 0.12 : 0.04)
  );

  return {
    measurements,
    proportions,
    armCenterYOffset,
    chestCenterY,
    hipsBeltY,
    forearmSpanY
  };
}

function makeTrackers(
  materials: THREE.MeshStandardMaterial[],
  geometries: THREE.BufferGeometry[],
  castShadow: boolean
) {
  const trackMat = (
    params: THREE.MeshStandardMaterialParameters & {
      preserveOwnColor?: boolean;
      preserveOriginalEmissive?: boolean;
    }
  ): THREE.MeshStandardMaterial => {
    const { preserveOwnColor = true, preserveOriginalEmissive, ...stdParams } = params;
    const mat = new THREE.MeshStandardMaterial(stdParams);
    mat.userData = {
      preserveOwnColor,
      preserveOriginalEmissive,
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
    mat: THREE.MeshStandardMaterial,
    name: string
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 10;
    return mesh;
  };

  return { trackMat, trackGeo, makeMesh };
}

/**
 * Builds a flat, curved Japanese kabuto crest blade (kuwagata) via ExtrudeGeometry
 * so the silhouette reads unmistakably as a samurai from top-down camera angles.
 */
function createKuwagataHornGeometry(
  side: -1 | 1,
  radiusX: number,
  radiusY: number
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const baseW = radiusX * 0.17;
  const spanX = radiusX * 0.96;
  const heightY = radiusY * 1.18;

  s.moveTo(0, 0);
  s.quadraticCurveTo(side * spanX * 0.56, heightY * 0.18, side * spanX * 0.94, heightY * 0.68);
  s.quadraticCurveTo(side * spanX * 1.02, heightY * 0.94, side * spanX * 0.72, heightY * 1.04);
  s.quadraticCurveTo(side * spanX * 0.66, heightY * 0.66, side * spanX * 0.36, heightY * 0.32);
  s.quadraticCurveTo(side * baseW * 0.9, heightY * 0.14, 0, baseW * 0.85);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: radiusX * 0.075,
    bevelEnabled: true,
    bevelThickness: radiusX * 0.016,
    bevelSize: radiusX * 0.014,
    bevelSegments: 1,
    curveSegments: 10
  });
  geo.translate(0, 0, -radiusX * 0.037);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds a lightweight, stylized Japanese katana geometry along +Y (hilt -Y..0, blade 0..length)
 * with subtle single-edge curve (sori) facing +X so mirror orientation works identically in L/R hands.
 */
function buildKatanaParts(
  side: -1 | 1,
  scaleRef: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  makeMesh: (g: THREE.BufferGeometry, m: THREE.MeshStandardMaterial, n: string) => THREE.Mesh,
  mats: {
    steelBladeMat: THREE.MeshStandardMaterial;
    goldTrimMat: THREE.MeshStandardMaterial;
    darkWrapMat: THREE.MeshStandardMaterial;
    crimsonArmorMat: THREE.MeshStandardMaterial;
  }
): THREE.Group {
  const katana = new THREE.Group();
  katana.name = side < 0 ? 'SamuraiKatana_R' : 'SamuraiKatana_L';
  // Mirror across Y so sharp edge (+X local) faces upward in both handslotr & handslotl
  katana.rotation.set(0.14, side < 0 ? Math.PI : 0, 0);
  katana.scale.setScalar(scaleRef);

  // Dark wrapped tsuka hilt (-0.28 .. 0.0)
  const hiltLen = 0.28;
  const hiltGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.036, hiltLen, 8));
  const hilt = makeMesh(hiltGeo, mats.darkWrapMat, 'KatanaTsuka');
  hilt.position.set(0, -hiltLen * 0.5, 0);
  katana.add(hilt);

  // Red diamond wrap accents along hilt
  const wrapRingGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.026, 0.056));
  for (const wy of [-0.07, -0.15, -0.22]) {
    const band = makeMesh(wrapRingGeo, mats.crimsonArmorMat, 'KatanaTsukaAccent');
    band.position.set(0, wy, 0);
    katana.add(band);
  }

  // Gold kashira pommel cap
  const pommelGeo = trackGeo(new THREE.CylinderGeometry(0.039, 0.034, 0.038, 8));
  const pommel = makeMesh(pommelGeo, mats.goldTrimMat, 'KatanaKashira');
  pommel.position.set(0, -hiltLen - 0.015, 0);
  katana.add(pommel);

  // Circular golden tsuba handguard at y = 0
  const tsubaGeo = trackGeo(new THREE.CylinderGeometry(0.092, 0.092, 0.024, 12));
  const tsuba = makeMesh(tsubaGeo, mats.goldTrimMat, 'KatanaTsuba');
  tsuba.position.set(0, 0.01, 0);
  katana.add(tsuba);

  // Gold habaki blade collar
  const habakiGeo = trackGeo(new THREE.BoxGeometry(0.052, 0.055, 0.03));
  const habaki = makeMesh(habakiGeo, mats.goldTrimMat, 'KatanaHabaki');
  habaki.position.set(0.004, 0.045, 0);
  katana.add(habaki);

  // Stylized slightly curved katana blade (ExtrudeGeometry in XY plane -> sharp kissaki point)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.022, 0.04);
  bladeShape.quadraticCurveTo(-0.014, 0.62, 0.044, 1.18);
  bladeShape.lineTo(0.095, 1.32); // sharp kissaki tip
  bladeShape.quadraticCurveTo(0.088, 1.12, 0.068, 0.90);
  bladeShape.quadraticCurveTo(0.032, 0.45, 0.030, 0.04);
  bladeShape.closePath();

  const bladeGeo = trackGeo(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.018,
      bevelEnabled: false,
      curveSegments: 8
    })
  );
  bladeGeo.translate(0, 0, -0.009);
  bladeGeo.computeVertexNormals();
  const blade = makeMesh(bladeGeo, mats.steelBladeMat, 'KatanaBlade');
  katana.add(blade);

  return katana;
}

/**
 * Inspects the cloned KayKit Warrior skeleton and equips it as a classic Japanese
 * Samurai with black Kabuto, curved golden kuwagata, red Menpō facial mask,
 * dark red & black lamellar Ō-yoroi armor (dō, ō-sode, kote, kusazuri, belt),
 * back ponytail (chonmage), and twin procedural katanas (L + R hands).
 */
export function attachSamuraiEquipment(
  clone: THREE.Object3D,
  team: 'blue' | 'red',
  options?: { castShadow?: boolean }
): SamuraiEquipmentResult {
  const castShadow = options?.castShadow ?? true;
  const isRed = team === 'red';
  const materials: THREE.MeshStandardMaterial[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const armorGroups: THREE.Group[] = [];
  const { trackMat, trackGeo, makeMesh } = makeTrackers(materials, geometries, castShadow);

  // 1. Style cloned base meshes ONLY on this instance:
  //    - Hide Skeleton_Warrior medieval Helmet & fur Cloak so Kabuto & Ō-yoroi mount cleanly
  //    - Keep skull ivory & eyes glowing crimson/amber beneath Kabuto & Menpō
  //    - Darken base cloth/limbs into under-kimono charcoal contrast
  clone.traverse((child) => {
    const nl = (child.name || '').toLowerCase();
    if (nl.includes('helmet') || nl.includes('cloak')) {
      child.visible = false;
      return;
    }
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const isEye = nl.includes('eye');
      const isSkull = nl.includes('head') || nl.includes('jaw');
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial | undefined;
        if (!std || !std.color) continue;

        if (isEye) {
          std.color.setHex(0xffe4d6);
          std.emissive.setHex(isRed ? 0xff3b30 : 0xf59e0b);
          std.emissiveIntensity = 0.88;
          std.userData = {
            ...(std.userData || {}),
            preserveOwnColor: true,
            preserveOriginalEmissive: true,
            baseColorHex: 0xffe4d6,
            baseEmissiveHex: isRed ? 0xff3b30 : 0xf59e0b,
            baseEmissiveIntensity: 0.88
          };
        } else if (isSkull) {
          const boneHex = isRed ? 0xf5d6ce : 0xf2e7d3;
          std.color.setHex(boneHex);
          std.userData = {
            ...(std.userData || {}),
            preserveOwnColor: true,
            preserveOriginalEmissive: false,
            baseColorHex: boneHex
          };
        } else {
          const kimonoHex = isRed ? 0x241418 : 0x171b24;
          std.color.setHex(kimonoHex);
          std.userData = {
            ...(std.userData || {}),
            preserveOwnColor: true,
            preserveOriginalEmissive: false,
            baseColorHex: kimonoHex
          };
        }
      }
    }
  });

  // 2. Dynamic bone-anchor map via normalized names & hierarchical fallbacks
  const anchorMap = inspectKayKitBoneHierarchy<THREE.Bone>(clone);

  // 3. Measure actual cloned dimensions
  const { proportions: p, armCenterYOffset, chestCenterY, hipsBeltY, forearmSpanY } =
    measureSamuraiProportions(clone, anchorMap);

  // 4. Isolated per-instance Samurai materials
  const lacquerBlackMat = trackMat({
    color: 0x161820,
    metalness: 0.42,
    roughness: 0.28,
    emissive: 0x050608,
    emissiveIntensity: 0.08,
    preserveOriginalEmissive: false
  });
  const crimsonArmorMat = trackMat({
    color: 0x8f141c,
    metalness: 0.36,
    roughness: 0.34,
    emissive: 0x330608,
    emissiveIntensity: 0.20,
    preserveOriginalEmissive: true
  });
  const menpoRedMat = trackMat({
    color: 0xb91c1c,
    metalness: 0.28,
    roughness: 0.36,
    emissive: 0x450a0a,
    emissiveIntensity: 0.24,
    preserveOriginalEmissive: true
  });
  const goldTrimMat = trackMat({
    color: 0xf5b82e,
    metalness: 0.82,
    roughness: 0.24,
    emissive: 0x5c3704,
    emissiveIntensity: 0.32,
    preserveOriginalEmissive: true
  });
  const steelBladeMat = trackMat({
    color: 0xe2e8f0,
    metalness: 0.90,
    roughness: 0.18,
    emissive: 0x475569,
    emissiveIntensity: 0.22,
    preserveOriginalEmissive: true
  });
  const darkHairMat = trackMat({
    color: 0x18151d,
    metalness: 0.08,
    roughness: 0.68,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const teamSilkMat = trackMat({
    color: isRed ? 0xdc2626 : 0x2563eb,
    metalness: 0.22,
    roughness: 0.48,
    emissive: isRed ? 0x7f1d1d : 0x1e3a8a,
    emissiveIntensity: 0.32,
    preserveOriginalEmissive: true
  });

  // -------------------------------------------------------------------------
  // A. CASCO KABUTO + MÁSCARA MENPŌ + COLETA TRASERA (Head Anchor)
  // -------------------------------------------------------------------------
  const headBone = anchorMap.head?.bone || anchorMap.chest?.bone || anchorMap.hips?.bone;
  if (headBone) {
    const headGroup = new THREE.Group();
    headGroup.name = 'Samurai_HeadEquipment';
    headGroup.position.set(0, p.helmetOffsetY, 0);

    const rx = p.helmetRadiusX * 1.07;
    const ry = p.helmetRadiusY * 0.96;
    const rz = p.helmetRadiusZ * 1.08;

    // 1. Kabuto rounded black hachi dome
    const domeGeo = trackGeo(
      new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)
    );
    const dome = makeMesh(domeGeo, lacquerBlackMat, 'KabutoDome');
    dome.scale.set(rx, ry, rz);
    dome.position.y = ry * 0.14;
    headGroup.add(dome);

    // Subtle vertical suji ribs on the kabuto crown + top tehen brass ring
    const tehenGeo = trackGeo(new THREE.TorusGeometry(rx * 0.16, rx * 0.045, 6, 12));
    const tehen = makeMesh(tehenGeo, goldTrimMat, 'KabutoTehenRing');
    tehen.rotation.x = Math.PI / 2;
    tehen.position.set(0, ry * 1.12, 0);
    headGroup.add(tehen);

    // Lower kabuto brow trim band
    const browBandGeo = trackGeo(new THREE.TorusGeometry(1, 0.055, 7, 20));
    const browBand = makeMesh(browBandGeo, goldTrimMat, 'KabutoBrowRim');
    browBand.rotation.x = Math.PI / 2;
    browBand.scale.set(rx * 1.01, rz * 1.01, 1);
    browBand.position.set(0, ry * 0.15, 0);
    headGroup.add(browBand);

    // 2. Layered flared Japanese shikoro neck-guard plates (3 tiered semi-cylindrical lames)
    for (let tier = 0; tier < 3; tier++) {
      const flare = 1.05 + tier * 0.11;
      const lameH = ry * 0.24;
      const lameGeo = trackGeo(
        new THREE.CylinderGeometry(
          flare - 0.04,
          flare,
          lameH,
          16,
          1,
          false,
          Math.PI * 0.42,
          Math.PI * 1.16
        )
      );
      const lameMat = tier === 1 ? crimsonArmorMat : lacquerBlackMat;
      const lame = makeMesh(lameGeo, lameMat, `KabutoShikoro_${tier}`);
      lame.scale.set(rx * 1.02, 1, rz * 1.04);
      lame.position.set(0, ry * 0.02 - tier * lameH * 0.78, -rz * 0.05);
      lame.rotation.x = 0.16;
      headGroup.add(lame);
    }

    // 3. Marked frontal visor (mabizashi) projecting forward above the glowing eyes
    const visorShape = new THREE.Shape();
    const vw = rx * 0.92;
    const vd = rz * 0.56;
    visorShape.moveTo(-vw, 0);
    visorShape.quadraticCurveTo(-vw * 0.45, vd * 0.42, 0, vd * 0.68);
    visorShape.quadraticCurveTo(vw * 0.45, vd * 0.42, vw, 0);
    visorShape.quadraticCurveTo(vw * 0.4, -vd * 0.06, 0, vd * 0.14);
    visorShape.quadraticCurveTo(-vw * 0.4, -vd * 0.06, -vw, 0);

    const visorGeo = trackGeo(
      new THREE.ExtrudeGeometry(visorShape, {
        depth: ry * 0.11,
        bevelEnabled: true,
        bevelThickness: ry * 0.02,
        bevelSize: rx * 0.02,
        bevelSegments: 1
      })
    );
    visorGeo.rotateX(Math.PI * 0.42);
    const visor = makeMesh(visorGeo, lacquerBlackMat, 'KabutoVisor');
    visor.position.set(0, ry * 0.16, rz * 0.78);
    headGroup.add(visor);

    const visorEdgeGeo = trackGeo(new THREE.BoxGeometry(rx * 0.98, ry * 0.06, rz * 0.12));
    const visorEdge = makeMesh(visorEdgeGeo, goldTrimMat, 'KabutoVisorTrim');
    visorEdge.position.set(0, ry * 0.14, rz * 1.04);
    headGroup.add(visorEdge);

    // 4. Small central crest (maedate boss + compact vertical fin)
    const crestDiscGeo = trackGeo(new THREE.CylinderGeometry(rx * 0.17, rx * 0.17, rz * 0.08, 10));
    crestDiscGeo.rotateX(Math.PI / 2);
    const crestDisc = makeMesh(crestDiscGeo, goldTrimMat, 'KabutoCrestDisc');
    crestDisc.position.set(0, ry * 0.34, rz * 0.98);
    headGroup.add(crestDisc);

    const crestFinGeo = trackGeo(new THREE.BoxGeometry(rx * 0.09, ry * 0.40, rz * 0.10));
    const crestFin = makeMesh(crestFinGeo, goldTrimMat, 'KabutoCentralCrest');
    crestFin.position.set(0, ry * 0.56, rz * 0.96);
    crestFin.rotation.x = -0.18;
    headGroup.add(crestFin);

    // 5. Two curved golden lateral ornaments (kuwagata) sweeping upward & outward
    for (const side of [-1, 1] as const) {
      const kGeo = trackGeo(createKuwagataHornGeometry(side, rx, ry));
      const kuwagata = makeMesh(kGeo, goldTrimMat, side < 0 ? 'KabutoKuwagata_R' : 'KabutoKuwagata_L');
      kuwagata.position.set(side * rx * 0.14, ry * 0.32, rz * 0.92);
      kuwagata.rotation.y = side * -0.26;
      kuwagata.rotation.x = -0.14;
      headGroup.add(kuwagata);
    }

    // 6. Small dark ponytail (chonmage) at the back of the helmet
    const ponyGroup = new THREE.Group();
    ponyGroup.name = 'Samurai_Ponytail';
    ponyGroup.position.set(0, ry * 0.22, -rz * 1.02);
    ponyGroup.rotation.x = 0.36;

    const tieGeo = trackGeo(new THREE.TorusGeometry(rx * 0.12, rx * 0.04, 6, 10));
    const tie = makeMesh(tieGeo, teamSilkMat, 'PonytailCord');
    ponyGroup.add(tie);

    const hairGeo = trackGeo(new THREE.ConeGeometry(rx * 0.14, ry * 0.72, 8));
    hairGeo.rotateX(-Math.PI * 0.58);
    const hair = makeMesh(hairGeo, darkHairMat, 'PonytailHair');
    hair.position.set(0, -ry * 0.06, -rz * 0.28);
    ponyGroup.add(hair);
    headGroup.add(ponyGroup);

    // 7. Máscara Menpō (intimidating red lower-face armor with golden details, leaving eyes visible)
    const menpoGroup = new THREE.Group();
    menpoGroup.name = 'Samurai_MenpoMask';
    menpoGroup.position.set(0, -ry * 0.36, rz * 0.70);

    // Main curved red lower-face mask shell covering jaw & upper cheeks
    const maskCoreGeo = trackGeo(
      new THREE.CylinderGeometry(rx * 0.62, rx * 0.44, ry * 0.50, 12, 1, false, -Math.PI * 0.38, Math.PI * 0.76)
    );
    const maskCore = makeMesh(maskCoreGeo, menpoRedMat, 'MenpoCore');
    maskCore.scale.set(1, 1, 0.72);
    menpoGroup.add(maskCore);

    // Sculpted fierce cheek plates
    const cheekGeo = trackGeo(new THREE.BoxGeometry(rx * 0.28, ry * 0.24, rz * 0.22));
    for (const side of [-1, 1] as const) {
      const cheek = makeMesh(cheekGeo, menpoRedMat, side < 0 ? 'MenpoCheek_R' : 'MenpoCheek_L');
      cheek.position.set(side * rx * 0.42, ry * 0.12, -rz * 0.04);
      cheek.rotation.y = side * -0.45;
      cheek.rotation.z = side * 0.16;
      menpoGroup.add(cheek);
    }

    // Golden intimidating snarl / mustache-crest & fang rim
    const stacheGeo = trackGeo(new THREE.BoxGeometry(rx * 0.54, ry * 0.075, rz * 0.12));
    const stache = makeMesh(stacheGeo, goldTrimMat, 'MenpoGoldTrim');
    stache.position.set(0, ry * 0.05, rz * 0.28);
    menpoGroup.add(stache);

    const fangGeo = trackGeo(new THREE.ConeGeometry(rx * 0.055, ry * 0.12, 4));
    for (const side of [-1, 1] as const) {
      const fang = makeMesh(fangGeo, goldTrimMat, side < 0 ? 'MenpoFang_R' : 'MenpoFang_L');
      fang.position.set(side * rx * 0.16, ry * 0.02, rz * 0.32);
      menpoGroup.add(fang);
    }

    // Chin throat guard (yodarekake) beneath jaw
    const throatGeo = trackGeo(new THREE.BoxGeometry(rx * 0.54, ry * 0.16, rz * 0.14));
    const throat = makeMesh(throatGeo, lacquerBlackMat, 'MenpoThroatGuard');
    throat.position.set(0, -ry * 0.28, rz * 0.14);
    throat.rotation.x = -0.34;
    menpoGroup.add(throat);

    headGroup.add(menpoGroup);

    headBone.add(headGroup);
    armorGroups.push(headGroup);
  }

  // -------------------------------------------------------------------------
  // B. CORAZA JAPONESA DE PLACAS (DŌ) (Chest Anchor)
  // -------------------------------------------------------------------------
  const chestBone = anchorMap.chest?.bone || anchorMap.spine?.bone || anchorMap.hips?.bone;
  if (chestBone) {
    const doGroup = new THREE.Group();
    doGroup.name = 'Samurai_DoCuirass';
    doGroup.position.set(0, chestCenterY, 0);

    const doW = p.cuirassWidth * 0.96;
    const doH = p.cuirassHeight * 1.02;
    const doD = p.cuirassDepth * 0.96;

    // Inner black armored core shell
    const coreGeo = trackGeo(new THREE.BoxGeometry(doW * 0.92, doH * 0.95, doD * 0.88));
    const core = makeMesh(coreGeo, lacquerBlackMat, 'DoCore');
    doGroup.add(core);

    // 4 stacked overlapping lamellar plates (alternating crimson & black) around torso
    const bandCount = 4;
    const bandH = (doH * 0.86) / bandCount;
    for (let i = 0; i < bandCount; i++) {
      const scaleW = 1.02 - i * 0.03;
      const bandGeo = trackGeo(
        new THREE.BoxGeometry(doW * scaleW, bandH * 0.82, doD * (0.98 - i * 0.02))
      );
      const bandMat = i % 2 === 0 ? crimsonArmorMat : lacquerBlackMat;
      const band = makeMesh(bandGeo, bandMat, `DoLamellarBand_${i}`);
      band.position.y = doH * 0.34 - i * bandH;
      doGroup.add(band);
    }

    // Upper chest collar trim + front gold chest plate border
    const topRimGeo = trackGeo(new THREE.BoxGeometry(doW * 0.88, doH * 0.12, doD * 0.92));
    const topRim = makeMesh(topRimGeo, goldTrimMat, 'DoTopRim');
    topRim.position.set(0, doH * 0.48, 0);
    doGroup.add(topRim);

    // Shoulder suspension straps (watagami) in crimson & gold
    const strapGeo = trackGeo(new THREE.BoxGeometry(doW * 0.14, doH * 0.22, doD * 0.68));
    for (const side of [-1, 1] as const) {
      const strap = makeMesh(strapGeo, crimsonArmorMat, side < 0 ? 'DoStrap_R' : 'DoStrap_L');
      strap.position.set(side * doW * 0.32, doH * 0.47, 0);
      doGroup.add(strap);
    }

    // Front team-colored silk cord bow (agemaki) & small central gold mon emblem
    const emblemGeo = trackGeo(new THREE.CylinderGeometry(doW * 0.11, doW * 0.11, doD * 0.12, 8));
    emblemGeo.rotateX(Math.PI / 2);
    const emblem = makeMesh(emblemGeo, goldTrimMat, 'DoFrontMon');
    emblem.position.set(0, doH * 0.22, doD * 0.51);
    doGroup.add(emblem);

    const cordKnotGeo = trackGeo(new THREE.BoxGeometry(doW * 0.24, doH * 0.12, doD * 0.12));
    const cordKnot = makeMesh(cordKnotGeo, teamSilkMat, 'DoFrontCord');
    cordKnot.position.set(0, -doH * 0.04, doD * 0.51);
    doGroup.add(cordKnot);

    // Back agemaki knot
    const backKnot = makeMesh(cordKnotGeo, teamSilkMat, 'DoBackCord');
    backKnot.position.set(0, doH * 0.14, -doD * 0.51);
    doGroup.add(backKnot);

    chestBone.add(doGroup);
    armorGroups.push(doGroup);
  }

  // -------------------------------------------------------------------------
  // C. HOMBRERAS LAMINARES ANCHAS (Ō-SODE) (UpperArmL & UpperArmR Anchors)
  // -------------------------------------------------------------------------
  const attachOsode = (bone: THREE.Bone | null, sideSign: -1 | 1, label: string) => {
    if (!bone) return;
    const sodeGroup = new THREE.Group();
    sodeGroup.name = `Samurai_Osode_${label}`;
    // UpperArm bones extend laterally along local +Y (right = -X world, left = +X world)
    sodeGroup.position.set(0, armCenterYOffset * 0.85, 0);
    sodeGroup.rotation.z = -sideSign * 0.18;

    const plateW = p.pauldronWidth * 0.72;
    const plateD = p.pauldronDepth * 0.96;
    const plateThick = p.pauldronHeight * 0.16;

    // 3 stepped rectangular Japanese lamellar shoulder plates (ō-sode)
    for (let i = 0; i < 3; i++) {
      const wScale = 1.0 - i * 0.08;
      const dScale = 1.0 - i * 0.06;
      const plateGeo = trackGeo(
        new THREE.BoxGeometry(plateW * wScale, plateThick, plateD * dScale)
      );
      const plateMat = i === 1 ? lacquerBlackMat : crimsonArmorMat;
      const plate = makeMesh(plateGeo, plateMat, `OsodePlate_${label}_${i}`);
      plate.position.set(
        sideSign * p.pauldronOutwardOffset * (0.28 + i * 0.14),
        p.pauldronHeight * (0.34 - i * 0.22),
        0
      );
      plate.rotation.z = sideSign * -0.46;
      sodeGroup.add(plate);
    }

    // Gold top border bar on the upper ō-sode crest
    const topGoldGeo = trackGeo(
      new THREE.BoxGeometry(plateW * 1.04, plateThick * 0.65, plateD * 1.02)
    );
    const topGold = makeMesh(topGoldGeo, goldTrimMat, `OsodeGoldRim_${label}`);
    topGold.position.set(sideSign * p.pauldronOutwardOffset * 0.22, p.pauldronHeight * 0.42, 0);
    topGold.rotation.z = sideSign * -0.46;
    sodeGroup.add(topGold);

    bone.add(sodeGroup);
    armorGroups.push(sodeGroup);
  };

  attachOsode(anchorMap.upperArmR?.bone || anchorMap.shoulderR?.bone || null, -1, 'R');
  attachOsode(anchorMap.upperArmL?.bone || anchorMap.shoulderL?.bone || null, 1, 'L');

  // -------------------------------------------------------------------------
  // D. PROTECTORES DE ANTEBRAZOS (KOTE) (LowerArmL & LowerArmR Anchors)
  // -------------------------------------------------------------------------
  const attachKote = (bone: THREE.Bone | null, label: string) => {
    if (!bone) return;
    const koteGroup = new THREE.Group();
    koteGroup.name = `Samurai_Kote_${label}`;
    // lowerArm local +Y runs from elbow to wrist
    koteGroup.position.set(0, forearmSpanY * 0.56, 0);

    const bracerLen = Math.max(0.18, forearmSpanY * 0.88);
    const bracerR = p.pauldronWidth * 0.28;

    const sleeveGeo = trackGeo(
      new THREE.CylinderGeometry(bracerR * 0.94, bracerR * 1.08, bracerLen, 10)
    );
    const sleeve = makeMesh(sleeveGeo, lacquerBlackMat, `KoteSleeve_${label}`);
    koteGroup.add(sleeve);

    // Outer crimson splint plate + gold wrist cuff
    const splintGeo = trackGeo(
      new THREE.BoxGeometry(bracerR * 1.35, bracerLen * 0.84, bracerR * 1.35)
    );
    const splint = makeMesh(splintGeo, crimsonArmorMat, `KoteSplint_${label}`);
    koteGroup.add(splint);

    const cuffGeo = trackGeo(
      new THREE.CylinderGeometry(bracerR * 1.04, bracerR * 1.04, bracerLen * 0.16, 10)
    );
    const cuff = makeMesh(cuffGeo, goldTrimMat, `KoteGoldCuff_${label}`);
    cuff.position.y = bracerLen * 0.42;
    koteGroup.add(cuff);

    bone.add(koteGroup);
    armorGroups.push(koteGroup);
  };

  attachKote(anchorMap.lowerArmR?.bone || null, 'R');
  attachKote(anchorMap.lowerArmL?.bone || null, 'L');

  // -------------------------------------------------------------------------
  // E. CINTURÓN OSCURO CON HEBILLA DORADA Y FALDÓN DE PLACAS VERTICALES (KUSAZURI)
  // -------------------------------------------------------------------------
  const hipsBone = anchorMap.hips?.bone || anchorMap.spine?.bone || chestBone;
  if (hipsBone) {
    const waistGroup = new THREE.Group();
    waistGroup.name = 'Samurai_BeltAndKusazuri';
    waistGroup.position.set(0, hipsBeltY, 0);

    // Dark obi belt band
    const beltGeo = trackGeo(new THREE.CylinderGeometry(0.51, 0.52, p.beltHeight, 12));
    const belt = makeMesh(beltGeo, lacquerBlackMat, 'SamuraiBelt');
    belt.scale.set(p.beltWidth, 1, p.beltDepth);
    waistGroup.add(belt);

    // Team silk sash cord around center of belt
    const sashGeo = trackGeo(new THREE.TorusGeometry(0.51, 0.038, 6, 16));
    const sash = makeMesh(sashGeo, teamSilkMat, 'SamuraiBeltSash');
    sash.rotation.x = Math.PI / 2;
    sash.scale.set(p.beltWidth * 1.01, p.beltDepth * 1.01, 1);
    waistGroup.add(sash);

    // Golden rectangular buckle
    const buckleGeo = trackGeo(
      new THREE.BoxGeometry(p.beltWidth * 0.25, p.beltHeight * 1.15, p.beltDepth * 0.15)
    );
    const buckle = makeMesh(buckleGeo, goldTrimMat, 'SamuraiBeltBuckle');
    buckle.position.set(0, 0, p.beltDepth * 0.53);
    waistGroup.add(buckle);

    // Vertical plated tasset skirt (kusazuri): 6 hinged armored panels hanging down
    const panelH = p.beltHeight * 1.95;
    const panelW = p.beltWidth * 0.34;
    const panelD = p.beltDepth * 0.085;
    const panelPositions: Array<{
      name: string;
      x: number;
      z: number;
      rotY: number;
      tiltX: number;
      tiltZ: number;
    }> = [
      { name: 'KusazuriFrontR', x: -p.beltWidth * 0.23, z: p.beltDepth * 0.50, rotY: 0.14, tiltX: -0.22, tiltZ: 0 },
      { name: 'KusazuriFrontL', x: p.beltWidth * 0.23, z: p.beltDepth * 0.50, rotY: -0.14, tiltX: -0.22, tiltZ: 0 },
      { name: 'KusazuriSideR', x: -p.beltWidth * 0.54, z: 0, rotY: Math.PI / 2, tiltX: 0, tiltZ: -0.24 },
      { name: 'KusazuriSideL', x: p.beltWidth * 0.54, z: 0, rotY: Math.PI / 2, tiltX: 0, tiltZ: 0.24 },
      { name: 'KusazuriBackR', x: -p.beltWidth * 0.23, z: -p.beltDepth * 0.50, rotY: -0.14, tiltX: 0.22, tiltZ: 0 },
      { name: 'KusazuriBackL', x: p.beltWidth * 0.23, z: -p.beltDepth * 0.50, rotY: 0.14, tiltX: 0.22, tiltZ: 0 }
    ];

    const topLameGeo = trackGeo(new THREE.BoxGeometry(panelW, panelH * 0.36, panelD));
    const midLameGeo = trackGeo(new THREE.BoxGeometry(panelW * 1.04, panelH * 0.36, panelD));
    const botLameGeo = trackGeo(new THREE.BoxGeometry(panelW * 1.08, panelH * 0.30, panelD));
    const hemTrimGeo = trackGeo(new THREE.BoxGeometry(panelW * 1.09, panelH * 0.09, panelD * 1.12));

    for (const cfg of panelPositions) {
      const panel = new THREE.Group();
      panel.name = cfg.name;
      panel.position.set(cfg.x, -p.beltHeight * 0.36, cfg.z);
      panel.rotation.set(cfg.tiltX, cfg.rotY, cfg.tiltZ);

      const topLame = makeMesh(topLameGeo, lacquerBlackMat, `${cfg.name}_Lame0`);
      topLame.position.y = -panelH * 0.22;
      panel.add(topLame);

      const midLame = makeMesh(midLameGeo, crimsonArmorMat, `${cfg.name}_Lame1`);
      midLame.position.y = -panelH * 0.56;
      panel.add(midLame);

      const botLame = makeMesh(botLameGeo, lacquerBlackMat, `${cfg.name}_Lame2`);
      botLame.position.y = -panelH * 0.88;
      panel.add(botLame);

      const hemTrim = makeMesh(hemTrimGeo, goldTrimMat, `${cfg.name}_GoldHem`);
      hemTrim.position.y = -panelH * 1.03;
      panel.add(hemTrim);

      waistGroup.add(panel);
    }

    hipsBone.add(waistGroup);
    armorGroups.push(waistGroup);
  }

  // -------------------------------------------------------------------------
  // F. DOS KATANAS JAPONESAS (HandSlotR & HandSlotL Anchors)
  // -------------------------------------------------------------------------
  const rightHandAnchor =
    anchorMap.handSlotR || anchorMap.handR || anchorMap.wristR || anchorMap.lowerArmR;
  const leftHandAnchor =
    anchorMap.handSlotL || anchorMap.handL || anchorMap.wristL || anchorMap.lowerArmL;
  const rightHandBone = rightHandAnchor?.bone || null;
  const leftHandBone = leftHandAnchor?.bone || null;

  const katanaScale = Math.max(0.75, Math.min(1.45, p.crossbowScale * 0.96));
  const katanaMats = {
    steelBladeMat,
    goldTrimMat,
    darkWrapMat: darkHairMat,
    crimsonArmorMat
  };

  const rightKatana = buildKatanaParts(-1, katanaScale, trackGeo, makeMesh, katanaMats);
  const leftKatana = buildKatanaParts(1, katanaScale, trackGeo, makeMesh, katanaMats);

  if (rightHandBone) {
    rightHandBone.add(rightKatana);
  } else if (chestBone) {
    rightKatana.position.set(-0.42, 0.1, 0.28);
    chestBone.add(rightKatana);
  } else {
    clone.add(rightKatana);
  }
  armorGroups.push(rightKatana);

  if (leftHandBone) {
    leftHandBone.add(leftKatana);
  } else if (chestBone) {
    leftKatana.position.set(0.42, 0.1, 0.28);
    chestBone.add(leftKatana);
  } else {
    clone.add(leftKatana);
  }
  armorGroups.push(leftKatana);

  // Apply unified Arena WorldStyle shading & team rim to the model and all new geometries
  applyWorldStyle(clone, team, { force: true });

  return {
    rightWeaponObject: rightKatana,
    leftWeaponObject: leftKatana,
    rightHandBone,
    leftHandBone,
    materials,
    geometries,
    armorGroups,
    anchorMap,
    proportions: p,
    samuraiArms: {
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
