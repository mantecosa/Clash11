import * as THREE from 'three';
import {
  computeKayKitArmorProportions,
  inspectKayKitBoneHierarchy,
  type KayKitArmorProportions,
  type KayKitBoneAnchorMap,
  type KayKitCharacterMeasurement
} from './kaykitHelpers';
import { applyWorldStyle } from './worldStyle';

export interface GoldenCrossbowmanEquipmentResult {
  weaponObject: THREE.Object3D;
  rightHandBone: THREE.Bone | null;
  materials: THREE.MeshStandardMaterial[];
  geometries: THREE.BufferGeometry[];
  armorGroups: THREE.Group[];
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>;
  proportions: KayKitArmorProportions;
  rogueArms: {
    upperArmR: THREE.Bone | null;
    lowerArmR: THREE.Bone | null;
    wristR: THREE.Bone | null;
    upperArmL: THREE.Bone | null;
    lowerArmL: THREE.Bone | null;
    chest: THREE.Bone | null;
    head: THREE.Bone | null;
  };
}

/**
 * Generates a tapered, ribbed 3D horn geometry swept along a 3D curve using a
 * twist-free parallel-transport frame, thick muscular base, closed cap, and
 * pointed conical apex. Kept exported for KayKit geometry utility compatibility.
 */
export function createTaperedCurvedHornGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments = 20,
  radialSegments = 12,
  baseRadius = 0.18,
  tipRadius = 0.014,
  ridgeCount = 5,
  ridgeDepth = 0.09
): THREE.BufferGeometry {
  const segsT = Math.max(6, tubularSegments);
  const segsR = Math.max(6, radialSegments);
  const tangents: THREE.Vector3[] = [];
  const centers: THREE.Vector3[] = [];
  const radii: number[] = [];

  for (let i = 0; i <= segsT; i++) {
    const t = i / segsT;
    centers.push(curve.getPointAt(t));
    tangents.push(curve.getTangentAt(t).normalize());
    const smoothTaper = Math.pow(Math.max(0, 1 - t), 0.78);
    const baseBlend = tipRadius + (baseRadius - tipRadius) * smoothTaper;
    const ridgeFade = Math.max(0, 1 - t * 1.15);
    const ridgeWave =
      ridgeCount > 0 && ridgeDepth > 0
        ? 1 + ridgeDepth * ridgeFade * Math.sin(t * Math.PI * 2 * ridgeCount)
        : 1;
    radii.push(Math.max(0.002, baseBlend * ridgeWave));
  }

  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];
  const firstT = tangents[0];
  const refAxis =
    Math.abs(firstT.z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const n0 = new THREE.Vector3().crossVectors(refAxis, firstT).normalize();
  const b0 = new THREE.Vector3().crossVectors(firstT, n0).normalize();
  normals.push(n0);
  binormals.push(b0);

  const rotQ = new THREE.Quaternion();
  for (let i = 1; i <= segsT; i++) {
    rotQ.setFromUnitVectors(tangents[i - 1], tangents[i]);
    const ni = normals[i - 1].clone().applyQuaternion(rotQ).normalize();
    const bi = new THREE.Vector3().crossVectors(tangents[i], ni).normalize();
    normals.push(ni);
    binormals.push(bi);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringStride = segsR + 1;

  for (let i = 0; i <= segsT; i++) {
    const c = centers[i];
    const n = normals[i];
    const b = binormals[i];
    const r = radii[i];
    const v = i / segsT;

    for (let j = 0; j <= segsR; j++) {
      const u = j / segsR;
      const theta = u * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const px = c.x + r * (cos * n.x + sin * b.x);
      const py = c.y + r * (cos * n.y + sin * b.y);
      const pz = c.z + r * (cos * n.z + sin * b.z);
      positions.push(px, py, pz);
      uvs.push(u, v);
    }
  }

  const idx00 = 0;
  const idx10 = ringStride;
  const idx01 = 1;
  const p00 = new THREE.Vector3(positions[idx00 * 3], positions[idx00 * 3 + 1], positions[idx00 * 3 + 2]);
  const p10 = new THREE.Vector3(positions[idx10 * 3], positions[idx10 * 3 + 1], positions[idx10 * 3 + 2]);
  const p01 = new THREE.Vector3(positions[idx01 * 3], positions[idx01 * 3 + 1], positions[idx01 * 3 + 2]);
  const e1 = new THREE.Vector3().subVectors(p10, p00);
  const e2 = new THREE.Vector3().subVectors(p01, p00);
  const triN = new THREE.Vector3().crossVectors(e1, e2);
  const radialOut = new THREE.Vector3().subVectors(p00, centers[0]);
  const flipWinding = triN.dot(radialOut) < 0;

  for (let i = 0; i < segsT; i++) {
    for (let j = 0; j < segsR; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      if (flipWinding) {
        indices.push(a, d, b, b, d, c);
      } else {
        indices.push(a, b, d, b, c, d);
      }
    }
  }

  const tipStart = centers[segsT];
  const tipApex = tipStart
    .clone()
    .addScaledVector(tangents[segsT], Math.max(tipRadius * 2.5, baseRadius * 0.22));
  const tipIndex = positions.length / 3;
  positions.push(tipApex.x, tipApex.y, tipApex.z);
  uvs.push(0.5, 1);

  const lastRingStart = segsT * ringStride;
  for (let j = 0; j < segsR; j++) {
    const a = lastRingStart + j;
    const d = lastRingStart + j + 1;
    if (flipWinding) {
      indices.push(a, d, tipIndex);
    } else {
      indices.push(a, tipIndex, d);
    }
  }

  const baseCenter = centers[0];
  const baseCenterIndex = positions.length / 3;
  positions.push(baseCenter.x, baseCenter.y, baseCenter.z);
  uvs.push(0.5, 0);
  for (let j = 0; j < segsR; j++) {
    const a = j;
    const d = j + 1;
    if (flipWinding) {
      indices.push(baseCenterIndex, a, d);
    } else {
      indices.push(baseCenterIndex, d, a);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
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

function measureCharacterProportions(
  clone: THREE.Object3D,
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>
): {
  measurements: KayKitCharacterMeasurement;
  proportions: KayKitArmorProportions;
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
    // Skip oversized cloth hood/cape when measuring core skeletal anatomy
    if (nl.includes('hood') || nl.includes('cape') || nl.includes('lod1') || nl.includes('lod2')) {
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
  const totalHeight = fullSize.y > 0.25 ? fullSize.y : 2.17;

  const headBone = anchorMap.head?.bone || anchorMap.chest?.bone || clone;
  const headBox = measureMeshBoundsInBoneSpace(headMeshes, headBone);
  const headSize = new THREE.Vector3(0.87, 0.85, 0.91);
  const headCenter = new THREE.Vector3(0, 0.5, 0);
  if (headBox) {
    headBox.getSize(headSize);
    headBox.getCenter(headCenter);
  }

  const chestBone = anchorMap.chest?.bone || anchorMap.spine?.bone || clone;
  const torsoBox = measureMeshBoundsInBoneSpace(
    torsoMeshes.length > 0 ? torsoMeshes : allBodyMeshes,
    chestBone
  );
  const torsoSize = new THREE.Vector3(0.78, 1.04, 0.665);
  const torsoCenter = new THREE.Vector3(0, -0.06, 0);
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
  let armRadius = 0.118;
  let armCenterYOffset = 0;
  if (armBox) {
    const armSize = new THREE.Vector3();
    const armC = new THREE.Vector3();
    armBox.getSize(armSize);
    armBox.getCenter(armC);
    armRadius = Math.max(0.06, Math.min(0.24, Math.min(armSize.y, armSize.z) * 0.5));
    armCenterYOffset = armC.y;
  }

  const hipsBone = anchorMap.hips?.bone || anchorMap.spine?.bone || chestBone;
  const hipsTorsoBox = measureMeshBoundsInBoneSpace(
    torsoMeshes.length > 0 ? torsoMeshes : allBodyMeshes,
    hipsBone
  );
  let waistWidth = torsoSize.x * 0.96;
  let hipsBeltY = 0.06;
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
    Math.min(0.24, torsoBox ? torsoCenter.y + torsoSize.y * 0.11 : 0.07)
  );

  return {
    measurements,
    proportions,
    armCenterYOffset,
    chestCenterY,
    hipsBeltY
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
 * Equips the cloned KayKit Skeleton Rogue via KayKitEquipmentSystem as the
 * redesigned Ballestero Dorado:
 * - Compact golden helmet with short recognizable dorsal crest (ZERO exaggerated horns)
 * - Wide, proportioned metallic pauldrons with recessed bronze edges
 * - Worked-metal warm aged-gold cuirass with defined shadows, seams, and edges
 * - Metallic belt with recessed frame and central buckle
 * - Deep navy / charcoal tunic underneath for rich dark-gold contrast
 * - Heavy crossbow with dark walnut wood frame, warm golden metal hardware, and luminous golden bolt
 */
export function attachGoldenCrossbowmanEquipment(
  clone: THREE.Object3D,
  team: 'blue' | 'red',
  options?: { castShadow?: boolean }
): GoldenCrossbowmanEquipmentResult {
  const castShadow = options?.castShadow ?? true;
  const isRed = team === 'red';
  const materials: THREE.MeshStandardMaterial[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const armorGroups: THREE.Group[] = [];
  const { trackMat, trackGeo, makeMesh } = makeTrackers(materials, geometries, castShadow);

  // 1. Style cloned base meshes ONLY on this instance:
  //    - Hide hood & cape so compact crested helmet & back quiver sit cleanly
  //    - Dark navy (blue) / dark charcoal (red) matte tunic underneath the armor
  //    - Keep skull ivory & subtle golden-amber eyes
  clone.traverse((child) => {
    const nl = (child.name || '').toLowerCase();
    if (nl.includes('hood') || nl.includes('cape')) {
      child.visible = false;
      return;
    }
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const isEye = nl.includes('eye');
      const isSkull = nl.includes('head') || nl.includes('jaw') || nl.includes('skull');
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial | undefined;
        if (!std || !std.color) continue;

        if (isEye) {
          std.color.setHex(0xfef3c7);
          std.emissive.setHex(0xd97706);
          std.emissiveIntensity = 0.46;
          std.userData = {
            ...(std.userData || {}),
            preserveOwnColor: true,
            preserveOriginalEmissive: true,
            preserveOwnPbr: true,
            baseColorHex: 0xfef3c7,
            baseEmissiveHex: 0xd97706,
            baseEmissiveIntensity: 0.46
          };
        } else if (isSkull) {
          const boneHex = isRed ? 0xf6dcd4 : 0xf2e8d2;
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
          // Deep dark blue / charcoal cloth tunic underneath armor
          const darkTunicHex = isRed ? 0x1e1b24 : 0x142038;
          std.color.setHex(darkTunicHex);
          std.roughness = 0.84;
          std.metalness = 0.04;
          std.userData = {
            ...(std.userData || {}),
            preserveOwnColor: true,
            preserveOriginalEmissive: false,
            preserveOwnPbr: true,
            baseColorHex: darkTunicHex
          };
        }
      }
    }
  });

  // 2. Dynamic bone-anchor map & proportion measurements
  const anchorMap = inspectKayKitBoneHierarchy<THREE.Bone>(clone);
  const { proportions: p, armCenterYOffset, chestCenterY, hipsBeltY } =
    measureCharacterProportions(clone, anchorMap);

  // 3. Isolated per-instance materials: warm aged gold (non-emissive!), dark bronze, dark iron, dark wood
  const goldAgedPrimaryMat = trackMat({
    color: 0xc28e2b,
    metalness: 0.64,
    roughness: 0.36,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const goldWorkedTrimMat = trackMat({
    color: 0xd8aa4c,
    metalness: 0.68,
    roughness: 0.30,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const darkBronzeMat = trackMat({
    color: 0x5c3f18,
    metalness: 0.56,
    roughness: 0.46,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const darkIronMat = trackMat({
    color: 0x252c38,
    metalness: 0.52,
    roughness: 0.48,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const darkWoodMat = trackMat({
    color: 0x472915,
    metalness: 0.04,
    roughness: 0.78,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const luminousGoldMat = trackMat({
    color: 0xfef3c7,
    metalness: 0.22,
    roughness: 0.20,
    emissive: 0xd97706,
    emissiveIntensity: 0.62,
    preserveOriginalEmissive: true
  });
  const teamAccentMat = trackMat({
    color: isRed ? 0x991b1b : 0x1e3a8a,
    metalness: 0.14,
    roughness: 0.68,
    emissive: isRed ? 0x450a0a : 0x0f1f4a,
    emissiveIntensity: 0.12,
    preserveOriginalEmissive: true
  });

  // -------------------------------------------------------------------------
  // A. COMPACT GOLDEN HELMET WITH SHORT RECOGNIZABLE CREST (NO HORNS)
  // -------------------------------------------------------------------------
  const headBone = anchorMap.head?.bone || anchorMap.chest?.bone || anchorMap.hips?.bone;
  if (headBone) {
    const helmetGroup = new THREE.Group();
    helmetGroup.name = 'GoldenHelmet';
    helmetGroup.position.set(0, p.helmetOffsetY, 0);

    // Compact rounded war-helm crown hugging the skull cleanly
    const crownGeo = trackGeo(
      new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)
    );
    const crown = makeMesh(crownGeo, goldAgedPrimaryMat, 'HelmetCrown');
    crown.scale.set(p.helmetRadiusX * 1.03, p.helmetRadiusY * 0.94, p.helmetRadiusZ * 1.04);
    crown.position.y = p.helmetRadiusY * 0.08;
    helmetGroup.add(crown);

    // Dark bronze recessed nape guard behind neck
    const napeGeo = trackGeo(
      new THREE.CylinderGeometry(
        1,
        1.07,
        p.helmetRadiusY * 0.62,
        16,
        1,
        true,
        Math.PI * 0.52,
        Math.PI * 0.96
      )
    );
    const napeGuard = makeMesh(napeGeo, darkBronzeMat, 'HelmetNeckGuard');
    napeGuard.scale.set(p.helmetRadiusX * 1.02, 1, p.helmetRadiusZ * 1.03);
    napeGuard.position.y = -p.helmetRadiusY * 0.14;
    helmetGroup.add(napeGuard);

    // Compact angled cheek guards
    const cheekGeo = trackGeo(
      new THREE.BoxGeometry(p.helmetRadiusX * 0.20, p.helmetRadiusY * 0.50, p.helmetRadiusZ * 0.40)
    );
    for (const side of [-1, 1] as const) {
      const cheek = makeMesh(cheekGeo, goldAgedPrimaryMat, side < 0 ? 'HelmetCheekR' : 'HelmetCheekL');
      cheek.position.set(
        side * p.helmetRadiusX * 0.91,
        -p.helmetRadiusY * 0.20,
        p.helmetRadiusZ * 0.25
      );
      cheek.rotation.y = side * -0.24;
      cheek.rotation.z = side * -0.08;
      helmetGroup.add(cheek);
    }

    // Dark bronze shadow seam & raised worked-gold brow rim
    const shadowRimGeo = trackGeo(
      new THREE.TorusGeometry(1, 0.075, 7, 20, Math.PI * 1.38)
    );
    const shadowRim = makeMesh(shadowRimGeo, darkBronzeMat, 'HelmetBrowShadowRim');
    shadowRim.rotation.set(Math.PI / 2, 0, -Math.PI * 0.19);
    shadowRim.scale.set(p.helmetRadiusX * 1.03, p.helmetRadiusZ * 1.05, p.helmetRadiusY * 0.88);
    shadowRim.position.y = p.helmetRadiusY * 0.06;
    helmetGroup.add(shadowRim);

    const browBandGeo = trackGeo(
      new THREE.TorusGeometry(1, 0.065, 8, 20, Math.PI * 1.36)
    );
    const browBand = makeMesh(browBandGeo, goldWorkedTrimMat, 'HelmetBrowBand');
    browBand.rotation.set(Math.PI / 2, 0, -Math.PI * 0.18);
    browBand.scale.set(p.helmetRadiusX * 1.045, p.helmetRadiusZ * 1.06, p.helmetRadiusY * 0.90);
    browBand.position.y = p.helmetRadiusY * 0.12;
    helmetGroup.add(browBand);

    // Compact beveled brow visor (trimmed down so face & eyes read clearly)
    const visorShape = new THREE.Shape();
    const vw = p.visorWidth * 0.44;
    const vd = p.visorDepth * 0.68;
    visorShape.moveTo(-vw, 0);
    visorShape.quadraticCurveTo(-vw * 0.42, vd * 0.34, 0, vd * 0.62);
    visorShape.quadraticCurveTo(vw * 0.42, vd * 0.34, vw, 0);
    visorShape.quadraticCurveTo(vw * 0.45, -vd * 0.08, 0, vd * 0.14);
    visorShape.quadraticCurveTo(-vw * 0.45, -vd * 0.08, -vw, 0);

    const visorGeo = trackGeo(
      new THREE.ExtrudeGeometry(visorShape, {
        depth: p.helmetRadiusY * 0.11,
        bevelEnabled: true,
        bevelThickness: p.helmetRadiusY * 0.024,
        bevelSize: p.helmetRadiusX * 0.024,
        bevelSegments: 2
      })
    );
    visorGeo.rotateX(Math.PI * 0.45);
    const visor = makeMesh(visorGeo, goldWorkedTrimMat, 'HelmetVisor');
    visor.position.set(0, p.helmetRadiusY * 0.17, p.helmetRadiusZ * 0.83);
    helmetGroup.add(visor);

    // Sculpted bronze nasal guard
    const nasalGeo = trackGeo(
      new THREE.BoxGeometry(p.helmetRadiusX * 0.13, p.helmetRadiusY * 0.36, p.helmetRadiusZ * 0.12)
    );
    const nasal = makeMesh(nasalGeo, darkBronzeMat, 'HelmetNasalGuard');
    nasal.position.set(0, p.helmetRadiusY * 0.01, p.helmetRadiusZ * 1.04);
    nasal.rotation.x = -0.10;
    helmetGroup.add(nasal);

    // Compact Short Recognizable Dorsal Crest (bronze base mount + gold fin + short team crest)
    const crestBaseGeo = trackGeo(
      new THREE.BoxGeometry(p.helmetRadiusX * 0.18, p.helmetRadiusY * 0.14, p.helmetRadiusZ * 1.05)
    );
    const crestBase = makeMesh(crestBaseGeo, darkBronzeMat, 'HelmetCrestBase');
    crestBase.position.set(0, p.helmetRadiusY * 0.94, -p.helmetRadiusZ * 0.04);
    helmetGroup.add(crestBase);

    const crestShape = new THREE.Shape();
    crestShape.moveTo(-p.helmetRadiusZ * 0.56, 0);
    crestShape.quadraticCurveTo(
      -p.helmetRadiusZ * 0.08,
      p.helmetRadiusY * 0.38,
      p.helmetRadiusZ * 0.50,
      p.helmetRadiusY * 0.18
    );
    crestShape.lineTo(p.helmetRadiusZ * 0.54, -p.helmetRadiusY * 0.03);
    crestShape.quadraticCurveTo(0, p.helmetRadiusY * 0.08, -p.helmetRadiusZ * 0.52, -p.helmetRadiusY * 0.08);
    crestShape.closePath();

    const crestGeo = trackGeo(
      new THREE.ExtrudeGeometry(crestShape, {
        depth: p.helmetRadiusX * 0.12,
        bevelEnabled: true,
        bevelThickness: p.helmetRadiusX * 0.02,
        bevelSize: p.helmetRadiusX * 0.02,
        bevelSegments: 2
      })
    );
    crestGeo.translate(0, 0, -p.helmetRadiusX * 0.06);
    crestGeo.rotateY(Math.PI / 2);
    const crestFin = makeMesh(crestGeo, goldWorkedTrimMat, 'HelmetCrestFin');
    crestFin.position.set(0, p.helmetRadiusY * 0.96, -p.helmetRadiusZ * 0.04);
    helmetGroup.add(crestFin);

    const plumeGeo = trackGeo(
      new THREE.BoxGeometry(p.helmetRadiusX * 0.13, p.helmetRadiusY * 0.16, p.helmetRadiusZ * 0.72)
    );
    const plume = makeMesh(plumeGeo, teamAccentMat, 'HelmetTeamPlume');
    plume.position.set(0, p.helmetRadiusY * 1.15, -p.helmetRadiusZ * 0.12);
    plume.rotation.x = -0.18;
    helmetGroup.add(plume);

    headBone.add(helmetGroup);
    armorGroups.push(helmetGroup);
  }

  // -------------------------------------------------------------------------
  // B. WORKED-METAL GOLDEN CUIRASS WITH DEFINED SHADOWS & EDGES (Chest Anchor)
  // -------------------------------------------------------------------------
  const chestBone = anchorMap.chest?.bone || anchorMap.spine?.bone || anchorMap.hips?.bone;
  if (chestBone) {
    const cuirassGroup = new THREE.Group();
    cuirassGroup.name = 'GoldenCuirass';
    cuirassGroup.position.set(0, chestCenterY, 0);

    // Worked-metal golden breastplate shell leaving lower dark tunic visible underneath
    const coreGeo = trackGeo(new THREE.CylinderGeometry(0.50, 0.43, p.cuirassHeight * 0.94, 14));
    const core = makeMesh(coreGeo, goldAgedPrimaryMat, 'CuirassShell');
    core.scale.set(p.cuirassWidth * 0.96, 1, p.cuirassDepth * 0.96);
    cuirassGroup.add(core);

    // Recessed dark bronze gorget collar & lower edge rim for crisp plate separation
    const collarGeo = trackGeo(new THREE.TorusGeometry(0.46, 0.075, 8, 18));
    const collar = makeMesh(collarGeo, darkBronzeMat, 'CuirassCollar');
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(p.cuirassWidth * 0.85, p.cuirassDepth * 0.87, 1);
    collar.position.y = p.cuirassHeight * 0.45;
    cuirassGroup.add(collar);

    const collarGoldGeo = trackGeo(new THREE.TorusGeometry(0.47, 0.036, 6, 18));
    const collarGold = makeMesh(collarGoldGeo, goldWorkedTrimMat, 'CuirassCollarTrim');
    collarGold.rotation.x = Math.PI / 2;
    collarGold.scale.set(p.cuirassWidth * 0.87, p.cuirassDepth * 0.89, 1);
    collarGold.position.y = p.cuirassHeight * 0.41;
    cuirassGroup.add(collarGold);

    const lowerRimGeo = trackGeo(new THREE.TorusGeometry(0.44, 0.052, 8, 16));
    const lowerRim = makeMesh(lowerRimGeo, darkBronzeMat, 'CuirassLowerRim');
    lowerRim.rotation.x = Math.PI / 2;
    lowerRim.scale.set(p.cuirassWidth * 0.92, p.cuirassDepth * 0.93, 1);
    lowerRim.position.y = -p.cuirassHeight * 0.44;
    cuirassGroup.add(lowerRim);

    // Sculpted pectoral plates with dark-bronze recessed backing for shadow relief
    const pecBackGeo = trackGeo(
      new THREE.BoxGeometry(p.cuirassWidth * 0.44, p.cuirassHeight * 0.46, p.cuirassDepth * 0.22)
    );
    const pecFrontGeo = trackGeo(
      new THREE.BoxGeometry(p.cuirassWidth * 0.39, p.cuirassHeight * 0.40, p.cuirassDepth * 0.18)
    );
    for (const side of [-1, 1] as const) {
      const pecBack = makeMesh(pecBackGeo, darkBronzeMat, side < 0 ? 'CuirassPecBackR' : 'CuirassPecBackL');
      pecBack.position.set(
        side * p.cuirassWidth * 0.21,
        p.cuirassHeight * 0.13,
        p.cuirassDepth * 0.42
      );
      pecBack.rotation.y = side * -0.22;
      cuirassGroup.add(pecBack);

      const pec = makeMesh(pecFrontGeo, goldWorkedTrimMat, side < 0 ? 'CuirassPecR' : 'CuirassPecL');
      pec.position.set(
        side * p.cuirassWidth * 0.21,
        p.cuirassHeight * 0.13,
        p.cuirassDepth * 0.47
      );
      pec.rotation.y = side * -0.22;
      cuirassGroup.add(pec);
    }

    // Center armor keel & vertical shadow ribs
    const keelGeo = trackGeo(
      new THREE.BoxGeometry(p.cuirassWidth * 0.11, p.cuirassHeight * 0.78, p.cuirassDepth * 0.19)
    );
    const keel = makeMesh(keelGeo, goldWorkedTrimMat, 'CuirassCenterKeel');
    keel.position.set(0, p.cuirassHeight * 0.02, p.cuirassDepth * 0.49);
    cuirassGroup.add(keel);

    // Shoulder straps & rivets
    const strapGeo = trackGeo(
      new THREE.BoxGeometry(p.cuirassWidth * 0.13, p.cuirassHeight * 0.24, p.cuirassDepth * 0.70)
    );
    const rivetGeo = trackGeo(new THREE.SphereGeometry(p.cuirassWidth * 0.04, 8, 6));
    for (const side of [-1, 1] as const) {
      const strap = makeMesh(strapGeo, darkBronzeMat, side < 0 ? 'CuirassStrapR' : 'CuirassStrapL');
      strap.position.set(side * p.cuirassWidth * 0.34, p.cuirassHeight * 0.40, 0);
      cuirassGroup.add(strap);

      const rivet = makeMesh(rivetGeo, goldWorkedTrimMat, side < 0 ? 'CuirassRivetR' : 'CuirassRivetL');
      rivet.position.set(side * p.cuirassWidth * 0.34, p.cuirassHeight * 0.33, p.cuirassDepth * 0.39);
      cuirassGroup.add(rivet);
    }

    // Worked octagonal chest emblem medallion (bronze bezel + raised gold ring + team crest core)
    const insigniaBezelGeo = trackGeo(
      new THREE.CylinderGeometry(p.cuirassWidth * 0.13, p.cuirassWidth * 0.13, p.cuirassDepth * 0.09, 8)
    );
    insigniaBezelGeo.rotateX(Math.PI / 2);
    const insigniaBezel = makeMesh(insigniaBezelGeo, darkBronzeMat, 'CuirassInsigniaBezel');
    insigniaBezel.position.set(0, p.cuirassHeight * 0.13, p.cuirassDepth * 0.55);
    cuirassGroup.add(insigniaBezel);

    const insigniaRingGeo = trackGeo(
      new THREE.TorusGeometry(p.cuirassWidth * 0.10, p.cuirassWidth * 0.022, 6, 12)
    );
    const insigniaRing = makeMesh(insigniaRingGeo, goldWorkedTrimMat, 'CuirassInsigniaRing');
    insigniaRing.position.set(0, p.cuirassHeight * 0.13, p.cuirassDepth * 0.59);
    cuirassGroup.add(insigniaRing);

    const insigniaCoreGeo = trackGeo(new THREE.OctahedronGeometry(p.cuirassWidth * 0.06, 0));
    const insigniaCore = makeMesh(insigniaCoreGeo, teamAccentMat, 'CuirassEmblemCore');
    insigniaCore.scale.set(1, 1.2, 0.5);
    insigniaCore.position.set(0, p.cuirassHeight * 0.13, p.cuirassDepth * 0.61);
    cuirassGroup.add(insigniaCore);

    // Back heraldic tabard & dark-wood/gold bolt quiver behind -Z
    const tabardGeo = trackGeo(
      new THREE.BoxGeometry(p.cuirassWidth * 0.44, p.cuirassHeight * 0.84, p.cuirassDepth * 0.08)
    );
    const tabard = makeMesh(tabardGeo, teamAccentMat, 'CuirassTeamTabard');
    tabard.position.set(0, -p.cuirassHeight * 0.24, -p.cuirassDepth * 0.54);
    tabard.rotation.x = -0.08;
    cuirassGroup.add(tabard);

    const quiverGroup = new THREE.Group();
    quiverGroup.name = 'GoldenArmor_Quiver';
    quiverGroup.position.set(p.cuirassWidth * 0.16, p.cuirassHeight * 0.08, -p.cuirassDepth * 0.58);
    quiverGroup.rotation.set(0.08, 0, -0.32);

    const quiverBodyGeo = trackGeo(
      new THREE.CylinderGeometry(
        p.cuirassWidth * 0.11,
        p.cuirassWidth * 0.082,
        p.cuirassHeight * 0.88,
        8
      )
    );
    const quiverBody = makeMesh(quiverBodyGeo, darkWoodMat, 'QuiverBody');
    quiverGroup.add(quiverBody);

    const quiverRimGeo = trackGeo(
      new THREE.CylinderGeometry(p.cuirassWidth * 0.125, p.cuirassWidth * 0.125, p.cuirassHeight * 0.12, 8)
    );
    const quiverRim = makeMesh(quiverRimGeo, goldAgedPrimaryMat, 'QuiverRim');
    quiverRim.position.y = p.cuirassHeight * 0.40;
    quiverGroup.add(quiverRim);

    const qBoltGeo = trackGeo(
      new THREE.ConeGeometry(p.cuirassWidth * 0.038, p.cuirassHeight * 0.22, 5)
    );
    for (const bx of [-0.04, 0, 0.04]) {
      const qb = makeMesh(qBoltGeo, luminousGoldMat, 'QuiverBoltTip');
      qb.position.set(bx * p.cuirassWidth, p.cuirassHeight * 0.54, 0);
      quiverGroup.add(qb);
    }
    cuirassGroup.add(quiverGroup);

    chestBone.add(cuirassGroup);
    armorGroups.push(cuirassGroup);
  }

  // -------------------------------------------------------------------------
  // C. METALLIC BELT WITH BUCKLE OVER DARK TUNIC (Hips / Spine Anchor)
  // -------------------------------------------------------------------------
  const hipsBone = anchorMap.hips?.bone || anchorMap.spine?.bone || chestBone;
  if (hipsBone) {
    const beltGroup = new THREE.Group();
    beltGroup.name = 'GoldenArmorBelt';
    beltGroup.position.set(0, hipsBeltY, 0);

    const beltBandGeo = trackGeo(new THREE.CylinderGeometry(0.51, 0.52, p.beltHeight, 14));
    const beltBand = makeMesh(beltBandGeo, darkIronMat, 'BeltBand');
    beltBand.scale.set(p.beltWidth, 1, p.beltDepth);
    beltGroup.add(beltBand);

    const trimRingGeo = trackGeo(new THREE.TorusGeometry(0.51, 0.044, 6, 16));
    const trimRing = makeMesh(trimRingGeo, goldAgedPrimaryMat, 'BeltGoldRim');
    trimRing.rotation.x = Math.PI / 2;
    trimRing.scale.set(p.beltWidth, p.beltDepth, 1);
    trimRing.position.y = p.beltHeight * 0.36;
    beltGroup.add(trimRing);

    // Metallic buckle with bronze inset & worked-gold frame
    const buckleFrameGeo = trackGeo(
      new THREE.BoxGeometry(p.beltWidth * 0.30, p.beltHeight * 1.24, p.beltDepth * 0.14)
    );
    const buckleFrame = makeMesh(buckleFrameGeo, darkBronzeMat, 'BeltBuckleFrame');
    buckleFrame.position.set(0, 0, p.beltDepth * 0.50);
    beltGroup.add(buckleFrame);

    const buckleGeo = trackGeo(
      new THREE.BoxGeometry(p.beltWidth * 0.24, p.beltHeight * 1.04, p.beltDepth * 0.16)
    );
    const buckle = makeMesh(buckleGeo, goldWorkedTrimMat, 'BeltBuckle');
    buckle.position.set(0, 0, p.beltDepth * 0.53);
    beltGroup.add(buckle);

    const prongGeo = trackGeo(
      new THREE.BoxGeometry(p.beltWidth * 0.055, p.beltHeight * 0.65, p.beltDepth * 0.08)
    );
    const prong = makeMesh(prongGeo, darkIronMat, 'BeltBuckleProng');
    prong.position.set(0, 0, p.beltDepth * 0.59);
    beltGroup.add(prong);

    // Compact hip tassets leaving dark blue/black tunic visible around waist & thighs
    const sideTassetGeo = trackGeo(
      new THREE.BoxGeometry(p.beltWidth * 0.12, p.beltHeight * 1.45, p.beltDepth * 0.58)
    );
    const frontTassetGeo = trackGeo(
      new THREE.BoxGeometry(p.beltWidth * 0.22, p.beltHeight * 1.05, p.beltDepth * 0.10)
    );
    for (const side of [-1, 1] as const) {
      const sideTasset = makeMesh(sideTassetGeo, goldAgedPrimaryMat, side < 0 ? 'BeltTassetR' : 'BeltTassetL');
      sideTasset.position.set(side * p.beltWidth * 0.53, -p.beltHeight * 0.52, 0);
      sideTasset.rotation.z = side * 0.22;
      beltGroup.add(sideTasset);

      const frontTasset = makeMesh(frontTassetGeo, darkBronzeMat, side < 0 ? 'BeltFrontTassetR' : 'BeltFrontTassetL');
      frontTasset.position.set(side * p.beltWidth * 0.25, -p.beltHeight * 0.48, p.beltDepth * 0.48);
      frontTasset.rotation.x = -0.16;
      frontTasset.rotation.y = side * -0.16;
      beltGroup.add(frontTasset);
    }

    hipsBone.add(beltGroup);
    armorGroups.push(beltGroup);
  }

  // -------------------------------------------------------------------------
  // D. WIDE PROPORTIONED METALLIC PAULDRONS (UpperArmL & UpperArmR Anchors)
  // -------------------------------------------------------------------------
  const attachPauldron = (bone: THREE.Bone | null, sideSign: -1 | 1, label: string) => {
    if (!bone) return;
    const pauldronGroup = new THREE.Group();
    pauldronGroup.name = `GoldenPauldron_${label}`;
    pauldronGroup.position.set(
      sideSign * p.pauldronOutwardOffset * 0.80,
      armCenterYOffset + p.pauldronHeight * 0.24,
      0
    );
    pauldronGroup.rotation.z = -sideSign * 0.24;

    // Wide proportioned dome plate
    const shellGeo = trackGeo(
      new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)
    );
    const shell = makeMesh(shellGeo, goldAgedPrimaryMat, `PauldronPlate_${label}`);
    shell.scale.set(p.pauldronWidth * 0.60, p.pauldronHeight * 0.60, p.pauldronDepth * 0.60);
    pauldronGroup.add(shell);

    // Worked-gold embossed rim + recessed bronze under-trim
    const bronzeRimGeo = trackGeo(new THREE.TorusGeometry(1.0, 0.11, 6, 16));
    const bronzeRim = makeMesh(bronzeRimGeo, darkBronzeMat, `PauldronShadowTrim_${label}`);
    bronzeRim.rotation.x = Math.PI / 2;
    bronzeRim.scale.set(p.pauldronWidth * 0.61, p.pauldronDepth * 0.61, 1);
    bronzeRim.position.y = -p.pauldronHeight * 0.02;
    pauldronGroup.add(bronzeRim);

    const ridgeGeo = trackGeo(new THREE.TorusGeometry(1.0, 0.085, 7, 16));
    const ridge = makeMesh(ridgeGeo, goldWorkedTrimMat, `PauldronTrim_${label}`);
    ridge.rotation.x = Math.PI / 2;
    ridge.scale.set(p.pauldronWidth * 0.60, p.pauldronDepth * 0.60, 1);
    ridge.position.y = p.pauldronHeight * 0.05;
    pauldronGroup.add(ridge);

    // Stepped lower arm lame
    const lowerLameGeo = trackGeo(
      new THREE.CylinderGeometry(
        p.pauldronWidth * 0.42,
        p.pauldronWidth * 0.37,
        p.pauldronHeight * 0.30,
        12,
        1,
        false,
        0,
        Math.PI * 1.4
      )
    );
    const lowerLame = makeMesh(lowerLameGeo, darkBronzeMat, `PauldronLowerLame_${label}`);
    lowerLame.position.set(sideSign * p.pauldronWidth * 0.22, -p.pauldronHeight * 0.15, 0);
    lowerLame.rotation.y = sideSign < 0 ? Math.PI * 0.8 : -Math.PI * 0.2;
    lowerLame.rotation.z = sideSign * -0.28;
    pauldronGroup.add(lowerLame);

    // Subtle crest bar (proportioned, no tall horns)
    const crestGeo = trackGeo(
      new THREE.BoxGeometry(p.pauldronWidth * 0.24, p.pauldronHeight * 0.18, p.pauldronDepth * 0.56)
    );
    const crest = makeMesh(crestGeo, goldWorkedTrimMat, `PauldronCrest_${label}`);
    crest.position.set(sideSign * -p.pauldronWidth * 0.05, p.pauldronHeight * 0.48, 0);
    pauldronGroup.add(crest);

    bone.add(pauldronGroup);
    armorGroups.push(pauldronGroup);
  };

  attachPauldron(anchorMap.upperArmR?.bone || anchorMap.shoulderR?.bone || null, -1, 'R');
  attachPauldron(anchorMap.upperArmL?.bone || anchorMap.shoulderL?.bone || null, 1, 'L');

  // -------------------------------------------------------------------------
  // E. HEAVY CROSSBOW: DARK WOOD FRAME + WARM GOLD METAL + LUMINOUS BOLT
  // -------------------------------------------------------------------------
  const weaponAnchor =
    anchorMap.handSlotR ||
    anchorMap.handR ||
    anchorMap.wristR ||
    anchorMap.lowerArmR;
  const rightHandBone = weaponAnchor?.bone || null;

  const crossbowWrapper = new THREE.Group();
  crossbowWrapper.name = 'GoldenCrossbow';
  crossbowWrapper.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  crossbowWrapper.scale.setScalar(p.crossbowScale * 1.06);

  // Dark walnut heavy wooden stock & body
  const stockGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.16, 1.04));
  const stock = makeMesh(stockGeo, darkWoodMat, 'GoldenCrossbow_WoodFrame');
  stock.position.set(0, 0.04, 0.27);
  crossbowWrapper.add(stock);

  const foreEndGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.14, 0.38));
  const foreEnd = makeMesh(foreEndGeo, darkWoodMat, 'GoldenCrossbow_WoodForeEnd');
  foreEnd.position.set(0, 0.04, 0.62);
  crossbowWrapper.add(foreEnd);

  const gripGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.26, 0.13));
  const grip = makeMesh(gripGeo, darkWoodMat, 'GoldenCrossbow_Grip');
  grip.position.set(0, -0.11, -0.06);
  grip.rotation.x = 0.24;
  crossbowWrapper.add(grip);

  // Golden metallic guide rail, lock plate & reinforced butt plate
  const topRailGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.055, 0.94));
  const topRail = makeMesh(topRailGeo, goldAgedPrimaryMat, 'GoldenCrossbow_TopRail');
  topRail.position.set(0, 0.13, 0.30);
  crossbowWrapper.add(topRail);

  const lockSideGeo = trackGeo(new THREE.BoxGeometry(0.19, 0.10, 0.34));
  const lockSide = makeMesh(lockSideGeo, darkBronzeMat, 'GoldenCrossbow_LockPlate');
  lockSide.position.set(0, 0.05, 0.06);
  crossbowWrapper.add(lockSide);

  const buttGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.20, 0.22));
  const butt = makeMesh(buttGeo, goldWorkedTrimMat, 'GoldenCrossbow_Butt');
  butt.position.set(0, 0.03, -0.30);
  crossbowWrapper.add(butt);

  // Heavy metal yoke + stirrup loop + dual curved composite prods (gold metal over bronze core)
  const yokeGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.18, 0.20));
  const yoke = makeMesh(yokeGeo, darkBronzeMat, 'GoldenCrossbow_Yoke');
  yoke.position.set(0, 0.10, 0.68);
  crossbowWrapper.add(yoke);

  const stirrupGeo = trackGeo(new THREE.TorusGeometry(0.12, 0.026, 6, 14));
  const stirrup = makeMesh(stirrupGeo, goldWorkedTrimMat, 'GoldenCrossbow_Stirrup');
  stirrup.position.set(0, 0.04, 0.86);
  stirrup.rotation.x = Math.PI / 2;
  crossbowWrapper.add(stirrup);

  const prodGeo = trackGeo(new THREE.BoxGeometry(0.52, 0.095, 0.12));
  const tipCapGeo = trackGeo(new THREE.ConeGeometry(0.065, 0.18, 5));
  tipCapGeo.rotateZ(Math.PI / 2);

  for (const side of [-1, 1] as const) {
    const prod = makeMesh(
      prodGeo,
      goldAgedPrimaryMat,
      side < 0 ? 'GoldenCrossbow_ProdR' : 'GoldenCrossbow_ProdL'
    );
    prod.position.set(side * 0.37, 0.11, 0.59);
    prod.rotation.y = side * -0.42;
    crossbowWrapper.add(prod);

    const cap = makeMesh(tipCapGeo, goldWorkedTrimMat, side < 0 ? 'CrossbowTipCapR' : 'CrossbowTipCapL');
    cap.position.set(side * 0.61, 0.11, 0.46);
    cap.rotation.z = side < 0 ? 0 : Math.PI;
    crossbowWrapper.add(cap);

    const forkGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.055, 0.28));
    const fork = makeMesh(forkGeo, goldWorkedTrimMat, side < 0 ? 'CrossbowForkR' : 'CrossbowForkL');
    fork.position.set(side * 0.12, 0.13, 0.88);
    fork.rotation.y = side * 0.08;
    crossbowWrapper.add(fork);
  }

  // Drawn bowstring
  const stringHalfGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.68, 5));
  stringHalfGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1] as const) {
    const str = makeMesh(stringHalfGeo, darkIronMat, side < 0 ? 'CrossbowStringR' : 'CrossbowStringL');
    str.position.set(side * 0.29, 0.11, 0.26);
    str.rotation.y = side * 0.64;
    crossbowWrapper.add(str);
  }

  // Luminous golden loaded bolt resting on the rail
  const boltShaftGeo = trackGeo(new THREE.CylinderGeometry(0.030, 0.030, 0.66, 6));
  boltShaftGeo.rotateX(Math.PI / 2);
  const boltShaft = makeMesh(boltShaftGeo, goldWorkedTrimMat, 'CrossbowLoadedBoltShaft');
  boltShaft.position.set(0, 0.18, 0.58);
  crossbowWrapper.add(boltShaft);

  const boltHeadGeo = trackGeo(new THREE.ConeGeometry(0.072, 0.22, 6));
  boltHeadGeo.rotateX(Math.PI / 2);
  const boltHead = makeMesh(boltHeadGeo, luminousGoldMat, 'CrossbowLoadedBoltTip');
  boltHead.position.set(0, 0.18, 0.99);
  crossbowWrapper.add(boltHead);

  if (rightHandBone) {
    rightHandBone.add(crossbowWrapper);
  } else if (chestBone) {
    crossbowWrapper.position.set(-0.42, 0.1, 0.35);
    crossbowWrapper.rotation.set(0, 0, 0);
    chestBone.add(crossbowWrapper);
  } else {
    clone.add(crossbowWrapper);
  }
  armorGroups.push(crossbowWrapper);

  // Apply unified Arena WorldStyle shading & team rim (preserving custom PBR contrasts!)
  applyWorldStyle(clone, team, { force: true });

  return {
    weaponObject: crossbowWrapper,
    rightHandBone,
    materials,
    geometries,
    armorGroups,
    anchorMap,
    proportions: p,
    rogueArms: {
      upperArmR: anchorMap.upperArmR?.bone || null,
      lowerArmR: anchorMap.lowerArmR?.bone || null,
      wristR: anchorMap.wristR?.bone || null,
      upperArmL: anchorMap.upperArmL?.bone || null,
      lowerArmL: anchorMap.lowerArmL?.bone || null,
      chest: anchorMap.chest?.bone || null,
      head: anchorMap.head?.bone || null
    }
  };
}
