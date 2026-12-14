import * as THREE from 'three';
import {
  computeKayKitArmorProportions,
  inspectKayKitBoneHierarchy,
  type KayKitArmorProportions,
  type KayKitBoneAnchorMap,
  type KayKitCharacterMeasurement
} from './kaykitHelpers';
import { applyWorldStyle } from './worldStyle';

export interface ElixirMinerFxHandles {
  lampMat: THREE.MeshStandardMaterial;
  pickCrystalMat: THREE.MeshStandardMaterial;
  tankLiquidMat: THREE.MeshStandardMaterial;
  crystalGlowMat: THREE.MeshStandardMaterial;
  tankLiquidMesh: THREE.Mesh;
  tankLiquidBaseHeight: number;
  tankCrystals: THREE.Mesh[];
  pickaxeTipAnchor: THREE.Object3D;
  backpackTopAnchor: THREE.Object3D;
}

export interface ElixirMinerEquipmentResult {
  rightWeaponObject: THREE.Object3D;
  rightHandBone: THREE.Bone | null;
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  armorGroups: THREE.Group[];
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>;
  proportions: KayKitArmorProportions;
  fxHandles: ElixirMinerFxHandles;
  minerArms: {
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

export interface ElixirMinerMinePose {
  chestPitch: number;
  chestYaw: number;
  headPitch: number;
  armRX: number;
  armRY: number;
  armRZ: number;
  forearmRX: number;
  wristRX: number;
  armLX: number;
  armLY: number;
  armLZ: number;
  forearmLX: number;
  rigPitchX: number;
  rigBobY: number;
  rigLungeZ: number;
  pickGlow: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep01(v: number): number {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Procedural excavation animation cycle (0..1):
 * - 0.00 - 0.30: Anticipación — bend down, raise pickaxe high overhead
 * - 0.30 - 0.48: Golpe — powerful overhead slam into the ground (synced with crystals/cracks!)
 * - 0.48 - 0.72: Recolección — reach down with left hand to gather glowing crystals
 * - 0.72 - 0.88: Guardar en mochila — sweep hand back toward extractor tank
 * - 0.88 - 1.00: Recuperación — return smoothly to ready stance
 */
export function computeElixirMinerMinePose(progress: number): ElixirMinerMinePose {
  const p = clamp01(progress);

  if (p < 0.30) {
    const e = smoothstep01(p / 0.30);
    return {
      chestPitch: lerp(0, -0.26, e),
      chestYaw: lerp(0, -0.18, e),
      headPitch: lerp(0, -0.14, e),
      armRX: lerp(-0.22, -1.68, e),
      armRY: lerp(-0.10, -0.16, e),
      armRZ: lerp(0.10, -0.14, e),
      forearmRX: lerp(-0.24, -0.52, e),
      wristRX: lerp(0, -0.25, e),
      armLX: lerp(-0.22, -1.18, e),
      armLY: lerp(0.12, 0.28, e),
      armLZ: lerp(-0.12, 0.14, e),
      forearmLX: lerp(-0.24, -0.45, e),
      rigPitchX: lerp(0, -0.12, e),
      rigBobY: lerp(0, 0.06, e),
      rigLungeZ: lerp(0, -0.04, e),
      pickGlow: lerp(0.1, 0.9, e)
    };
  } else if (p < 0.48) {
    const t = (p - 0.30) / 0.18;
    const e = t * t; // accelerating gravity strike
    return {
      chestPitch: lerp(-0.26, 0.44, e),
      chestYaw: lerp(-0.18, 0.10, e),
      headPitch: lerp(-0.14, 0.26, e),
      armRX: lerp(-1.68, -0.24, e),
      armRY: lerp(-0.16, 0.06, e),
      armRZ: lerp(-0.14, 0.12, e),
      forearmRX: lerp(-0.52, -0.06, e),
      wristRX: lerp(-0.25, 0.44, e),
      armLX: lerp(-1.18, -0.28, e),
      armLY: lerp(0.28, -0.08, e),
      armLZ: lerp(0.14, -0.10, e),
      forearmLX: lerp(-0.45, -0.12, e),
      rigPitchX: lerp(-0.12, 0.24, e),
      rigBobY: lerp(0.06, -0.08, e),
      rigLungeZ: lerp(-0.04, 0.16, e),
      pickGlow: lerp(0.9, 2.2, e)
    };
  } else if (p < 0.72) {
    const e = smoothstep01((p - 0.48) / 0.24);
    return {
      chestPitch: lerp(0.44, 0.34, e),
      chestYaw: lerp(0.10, 0.18, e),
      headPitch: lerp(0.26, 0.22, e),
      armRX: lerp(-0.24, -0.34, e),
      armRY: lerp(0.06, -0.10, e),
      armRZ: lerp(0.12, 0.14, e),
      forearmRX: lerp(-0.06, -0.24, e),
      wristRX: lerp(0.44, 0.10, e),
      armLX: lerp(-0.28, -0.82, e),
      armLY: lerp(-0.08, 0.24, e),
      armLZ: lerp(-0.10, -0.18, e),
      forearmLX: lerp(-0.12, -0.46, e),
      rigPitchX: lerp(0.24, 0.14, e),
      rigBobY: lerp(-0.08, -0.05, e),
      rigLungeZ: lerp(0.16, 0.08, e),
      pickGlow: lerp(2.2, 0.7, e)
    };
  } else if (p < 0.88) {
    const e = smoothstep01((p - 0.72) / 0.16);
    return {
      chestPitch: lerp(0.34, 0.06, e),
      chestYaw: lerp(0.18, -0.26, e),
      headPitch: lerp(0.22, 0.02, e),
      armRX: lerp(-0.34, -0.24, e),
      armRY: lerp(-0.10, -0.10, e),
      armRZ: lerp(0.14, 0.10, e),
      forearmRX: lerp(-0.24, -0.22, e),
      wristRX: lerp(0.10, 0, e),
      armLX: lerp(-0.82, -1.24, e),
      armLY: lerp(0.24, -0.58, e),
      armLZ: lerp(-0.18, 0.36, e),
      forearmLX: lerp(-0.46, -0.84, e),
      rigPitchX: lerp(0.14, 0.02, e),
      rigBobY: lerp(-0.05, 0, e),
      rigLungeZ: lerp(0.08, 0.02, e),
      pickGlow: lerp(0.7, 0.2, e)
    };
  } else {
    const e = smoothstep01((p - 0.88) / 0.12);
    return {
      chestPitch: lerp(0.06, 0, e),
      chestYaw: lerp(-0.26, 0, e),
      headPitch: lerp(0.02, 0, e),
      armRX: lerp(-0.24, -0.22, e),
      armRY: lerp(-0.10, -0.10, e),
      armRZ: lerp(0.10, 0.10, e),
      forearmRX: lerp(-0.22, -0.24, e),
      wristRX: 0,
      armLX: lerp(-1.24, -0.22, e),
      armLY: lerp(-0.58, 0.12, e),
      armLZ: lerp(0.36, -0.12, e),
      forearmLX: lerp(-0.84, -0.24, e),
      rigPitchX: lerp(0.02, 0, e),
      rigBobY: 0,
      rigLungeZ: lerp(0.02, 0, e),
      pickGlow: lerp(0.2, 0.1, e)
    };
  }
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
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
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

function measureBaseProportions(
  clone: THREE.Object3D,
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>
): {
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
    if (
      nl.includes('helmet') ||
      nl.includes('cloak') ||
      nl.includes('hood') ||
      nl.includes('cape') ||
      nl.includes('axe') ||
      nl.includes('shield') ||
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
  const torsoSize = new THREE.Vector3(0.82, 0.92, 0.72);
  const torsoCenter = new THREE.Vector3(0, -0.14, 0);
  if (torsoBox) {
    torsoBox.getSize(torsoSize);
    torsoBox.getCenter(torsoCenter);
  }

  let shoulderSpan = 0.44;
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
  let armRadius = 0.12;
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
  let waistWidth = torsoSize.x * 0.98;
  let hipsBeltY = 0.08;
  if (hipsTorsoBox) {
    const hSize = new THREE.Vector3();
    hipsTorsoBox.getSize(hSize);
    waistWidth = Math.max(0.32, hSize.x * 0.98);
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

  return { proportions, headCenter, headSize, armCenterYOffset, chestCenterY, hipsBeltY };
}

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
 * Equips a cloned KayKit Skeleton Warrior as the veteran Excavador de Elixir:
 * - Never modifies the original template or shared materials.
 * - Metallic miner helmet with glowing violet headlamp + thick stylized beard.
 * - Brown leather work vest, chest plate, tool belt, pouches, violet crystal charms.
 * - Heavy gauntlets, knee pads, excavation boots.
 * - Signature Elixir Extractor Backpack with glass tank, rising violet elixir fill,
 *   progressive crystals, brass/steel tubes & gauges.
 * - Large Elixir Pickaxe with dark wood handle, steel wedge & glowing violet crystal point.
 */
export function attachElixirMinerEquipment(
  clone: THREE.Object3D,
  team: 'blue' | 'red',
  options?: { castShadow?: boolean }
): ElixirMinerEquipmentResult {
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

  // 1. Hide original medieval helmet/cloak/axe/shield & clone base materials on this instance only
  clone.traverse((child) => {
    const nl = (child.name || '').toLowerCase();
    if (
      nl.includes('helmet') ||
      nl.includes('cloak') ||
      nl.includes('hood') ||
      nl.includes('cape') ||
      nl.includes('axe') ||
      nl.includes('shield')
    ) {
      child.visible = false;
      return;
    }
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const isEye = nl.includes('eye');
      const cloneMat = (orig: THREE.Material): THREE.Material => {
        const cloned = orig.clone();
        materials.push(cloned);
        const std = cloned as THREE.MeshStandardMaterial;
        if (std && std.color) {
          if (isEye) {
            std.color.setHex(0xe9d5ff);
            std.emissive.setHex(0xc026d3);
            std.emissiveIntensity = 0.7;
            std.userData = {
              ...(std.userData || {}),
              preserveOwnColor: true,
              preserveOriginalEmissive: true,
              preserveOwnPbr: true
            };
          } else {
            // Warm work-worn miner silhouette
            std.color.setHex(0x6b5344);
            std.roughness = 0.85;
            std.metalness = 0.12;
            std.userData = {
              ...(std.userData || {}),
              preserveOwnColor: true,
              preserveOriginalEmissive: false,
              preserveOwnPbr: true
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

  const anchorMap = inspectKayKitBoneHierarchy<THREE.Bone>(clone);
  const {
    proportions: p,
    headCenter,
    headSize,
    armCenterYOffset,
    chestCenterY,
    hipsBeltY
  } = measureBaseProportions(clone, anchorMap);

  // 2. Stylized Miner Materials (Leather, Steel, Brass, Wood, Skin, Beard, Violet Elixir Crystals)
  const steelMat = trackStdMat({ color: 0x64748b, metalness: 0.82, roughness: 0.30 });
  const darkSteelMat = trackStdMat({ color: 0x334155, metalness: 0.80, roughness: 0.36 });
  const brassMat = trackStdMat({ color: 0xd97706, metalness: 0.84, roughness: 0.28 });
  const leatherMat = trackStdMat({ color: 0x6d3f22, metalness: 0.08, roughness: 0.82 });
  const darkLeatherMat = trackStdMat({ color: 0x452414, metalness: 0.08, roughness: 0.88 });
  const woodMat = trackStdMat({ color: 0x4a2c1a, metalness: 0.04, roughness: 0.86 });
  const skinMat = trackStdMat({ color: 0xe2b08a, metalness: 0.02, roughness: 0.78 });
  const beardMat = trackStdMat({ color: 0x3b2a22, metalness: 0.04, roughness: 0.90 });
  const trousersMat = trackStdMat({ color: 0x334155, metalness: 0.06, roughness: 0.88 });

  const lampMat = trackStdMat({
    color: 0xf5d0fe,
    metalness: 0.1,
    roughness: 0.18,
    emissive: 0xd946ef,
    emissiveIntensity: 1.45,
    preserveOriginalEmissive: true
  });
  const crystalGlowMat = trackStdMat({
    color: 0xe879f9,
    metalness: 0.18,
    roughness: 0.16,
    emissive: 0xa855f7,
    emissiveIntensity: 1.25,
    preserveOriginalEmissive: true
  });
  const pickCrystalMat = trackStdMat({
    color: 0xf0abfc,
    metalness: 0.20,
    roughness: 0.14,
    emissive: 0xc026d3,
    emissiveIntensity: 1.20,
    preserveOriginalEmissive: true
  });
  const tankLiquidMat = trackStdMat({
    color: 0xd946ef,
    metalness: 0.12,
    roughness: 0.18,
    emissive: 0x9333ea,
    emissiveIntensity: 1.10,
    transparent: true,
    opacity: 0.88,
    preserveOriginalEmissive: true
  });
  const tankGlassMat = trackStdMat({
    color: 0xe9d5ff,
    metalness: 0.25,
    roughness: 0.10,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    preserveOriginalEmissive: false
  });

  // -------------------------------------------------------------------------
  // A. CABEZA: Casco de minero metálico + lámpara violeta + rostro + barba espesa
  // -------------------------------------------------------------------------
  const headBone = anchorMap.head?.bone || anchorMap.chest?.bone || anchorMap.hips?.bone;
  const hx = headSize.x * 0.56;
  const hy = headSize.y * 0.56;
  const hz = headSize.z * 0.56;
  const cy = headCenter.y;

  if (headBone) {
    const hg = new THREE.Group();
    hg.name = 'ElixirMiner_HeadAndHelm';

    // Robust miner face wrapping the skull
    const faceGeo = trackGeo(new THREE.SphereGeometry(1, 10, 8));
    const face = makeMesh(faceGeo, skinMat, 'MinerFace');
    face.scale.set(hx * 0.98, hy * 0.92, hz * 0.98);
    face.position.set(0, cy - hy * 0.04, hz * 0.06);
    hg.add(face);

    // Nose
    const noseGeo = trackGeo(new THREE.SphereGeometry(hx * 0.22, 7, 6));
    const nose = makeMesh(noseGeo, skinMat, 'MinerNose');
    nose.position.set(0, cy - hy * 0.06, hz * 0.98);
    hg.add(nose);

    // Focused eyebrows
    const browGeo = trackGeo(new THREE.BoxGeometry(hx * 0.34, hy * 0.11, hz * 0.16));
    for (const side of [-1, 1] as const) {
      const brow = makeMesh(browGeo, beardMat, side < 0 ? 'MinerBrowR' : 'MinerBrowL');
      brow.position.set(side * hx * 0.30, cy + hy * 0.18, hz * 0.90);
      brow.rotation.z = side * -0.22;
      hg.add(brow);
    }

    // Thick stylized veteran beard & mustache
    const beardGeo = trackGeo(new THREE.CylinderGeometry(hx * 0.72, hx * 0.44, hy * 0.62, 8));
    const beard = makeMesh(beardGeo, beardMat, 'MinerThickBeard');
    beard.scale.set(1.06, 1.0, 0.78);
    beard.position.set(0, cy - hy * 0.50, hz * 0.56);
    beard.rotation.x = 0.22;
    hg.add(beard);

    const stacheGeo = trackGeo(new THREE.BoxGeometry(hx * 0.78, hy * 0.16, hz * 0.26));
    const stache = makeMesh(stacheGeo, beardMat, 'MinerMustache');
    stache.position.set(0, cy - hy * 0.22, hz * 0.94);
    hg.add(stache);

    // Metallic miner hard-hat dome + rim brim + reinforcement ridge
    const domeGeo = trackGeo(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54));
    const dome = makeMesh(domeGeo, steelMat, 'MinerHardHatDome');
    dome.scale.set(hx * 1.18, hy * 0.98, hz * 1.18);
    dome.position.set(0, cy + hy * 0.22, 0);
    hg.add(dome);

    const brimGeo = trackGeo(new THREE.CylinderGeometry(hx * 1.24, hx * 1.38, hy * 0.12, 14));
    const brim = makeMesh(brimGeo, brassMat, 'MinerHatBrim');
    brim.position.set(0, cy + hy * 0.22, hz * 0.04);
    hg.add(brim);

    const ribGeo = trackGeo(new THREE.BoxGeometry(hx * 0.20, hy * 0.22, hz * 2.08));
    const rib = makeMesh(ribGeo, darkSteelMat, 'MinerHatRib');
    rib.position.set(0, cy + hy * 0.96, 0);
    hg.add(rib);

    // Violet Headlamp on front of helmet
    const bezelGeo = trackGeo(new THREE.CylinderGeometry(hx * 0.26, hx * 0.30, hz * 0.24, 10));
    bezelGeo.rotateX(Math.PI / 2);
    const bezel = makeMesh(bezelGeo, brassMat, 'MinerLampBezel');
    bezel.position.set(0, cy + hy * 0.58, hz * 1.06);
    hg.add(bezel);

    const lensGeo = trackGeo(new THREE.CylinderGeometry(hx * 0.20, hx * 0.20, hz * 0.08, 10));
    lensGeo.rotateX(Math.PI / 2);
    const lens = makeMesh(lensGeo, lampMat, 'MinerLampLens', true);
    lens.position.set(0, cy + hy * 0.58, hz * 1.18);
    lens.renderOrder = 12;
    hg.add(lens);

    headBone.add(hg);
    armorGroups.push(hg);
  }

  // -------------------------------------------------------------------------
  // B. TORSO: Chaleco de cuero, placa metálica, cinturón, bolsas y MOCHILA EXTRACTORA
  // -------------------------------------------------------------------------
  const chestBone = anchorMap.chest?.bone || anchorMap.spine?.bone || anchorMap.hips?.bone;
  const tankCrystals: THREE.Mesh[] = [];
  let tankLiquidMesh = new THREE.Mesh();
  const tankLiquidBaseHeight = 0.62;
  const backpackTopAnchor = new THREE.Object3D();
  backpackTopAnchor.name = 'ElixirMiner_BackpackTopAnchor';

  if (chestBone) {
    const cg = new THREE.Group();
    cg.name = 'ElixirMiner_VestAndBackpack';
    cg.position.set(0, chestCenterY, 0);

    const cw = p.cuirassWidth * 1.05;
    const ch = p.cuirassHeight * 1.02;
    const cd = p.cuirassDepth * 1.02;

    // Brown leather vest
    const vestGeo = trackGeo(new THREE.BoxGeometry(cw * 0.94, ch * 0.94, cd * 0.92));
    const vest = makeMesh(vestGeo, leatherMat, 'MinerLeatherVest');
    cg.add(vest);

    // Metallic chest protection plate + brass straps
    const plateGeo = trackGeo(new THREE.BoxGeometry(cw * 0.68, ch * 0.48, cd * 0.16));
    const plate = makeMesh(plateGeo, steelMat, 'MinerChestPlate');
    plate.position.set(0, ch * 0.18, cd * 0.46);
    cg.add(plate);

    const strapGeo = trackGeo(new THREE.BoxGeometry(cw * 0.14, ch * 0.98, cd * 0.98));
    for (const side of [-1, 1] as const) {
      const strap = makeMesh(strapGeo, darkLeatherMat, side < 0 ? 'MinerStrapR' : 'MinerStrapL');
      strap.position.set(side * cw * 0.28, 0, 0);
      cg.add(strap);
    }

    // Small glowing violet crystal badge on chest
    const chestCrystalGeo = trackGeo(new THREE.OctahedronGeometry(cw * 0.11, 0));
    const chestCrystal = makeMesh(chestCrystalGeo, crystalGlowMat, 'MinerChestCrystal', true);
    chestCrystal.scale.set(0.9, 1.35, 0.7);
    chestCrystal.position.set(0, ch * 0.20, cd * 0.56);
    chestCrystal.renderOrder = 12;
    cg.add(chestCrystal);

    // -----------------------------------------------------------------------
    // MOCHILA EXTRACTORA DE ELIXIR (Signature glass tank + tubes + crystals)
    // -----------------------------------------------------------------------
    const bp = new THREE.Group();
    bp.name = 'ElixirMiner_ExtractorBackpack';
    bp.position.set(0, ch * 0.08, -cd * 0.66);

    // Reinforced steel frame & brass end caps
    const frameGeo = trackGeo(new THREE.BoxGeometry(cw * 0.88, ch * 0.92, cd * 0.34));
    const frame = makeMesh(frameGeo, darkSteelMat, 'BackpackSteelFrame');
    frame.position.set(0, 0, cd * 0.08);
    bp.add(frame);

    const tankRadius = cw * 0.26;
    const capGeo = trackGeo(new THREE.CylinderGeometry(tankRadius * 1.18, tankRadius * 1.18, 0.12, 12));
    const capTop = makeMesh(capGeo, brassMat, 'BackpackCapTop');
    capTop.position.set(0, tankLiquidBaseHeight * 0.54, -cd * 0.14);
    const capBot = makeMesh(capGeo, brassMat, 'BackpackCapBot');
    capBot.position.set(0, -tankLiquidBaseHeight * 0.54, -cd * 0.14);
    bp.add(capTop, capBot);

    // Transparent glass cylinder
    const glassGeo = trackGeo(new THREE.CylinderGeometry(tankRadius, tankRadius, tankLiquidBaseHeight, 12));
    const glass = makeMesh(glassGeo, tankGlassMat, 'BackpackGlassTank', true);
    glass.position.set(0, 0, -cd * 0.14);
    glass.renderOrder = 12;
    bp.add(glass);

    // Rising violet elixir fill column (starts partially filled, scales up per extraction!)
    const liquidGeo = trackGeo(new THREE.CylinderGeometry(tankRadius * 0.84, tankRadius * 0.84, tankLiquidBaseHeight, 10));
    liquidGeo.translate(0, tankLiquidBaseHeight * 0.5, 0);
    tankLiquidMesh = makeMesh(liquidGeo, tankLiquidMat, 'BackpackElixirFill', true);
    tankLiquidMesh.position.set(0, -tankLiquidBaseHeight * 0.5, -cd * 0.14);
    tankLiquidMesh.scale.y = 0.22;
    tankLiquidMesh.renderOrder = 11;
    bp.add(tankLiquidMesh);

    // 4 progressive stored crystal shards inside the tank
    const tankCrysGeo = trackGeo(new THREE.OctahedronGeometry(0.095, 0));
    for (let i = 0; i < 4; i++) {
      const cMesh = makeMesh(tankCrysGeo, crystalGlowMat, `BackpackCrystal_${i}`, true);
      const ang = (i / 4) * Math.PI * 2;
      cMesh.scale.set(0.75, 1.35, 0.75);
      cMesh.position.set(
        Math.cos(ang) * tankRadius * 0.42,
        -tankLiquidBaseHeight * 0.30 + i * 0.14,
        -cd * 0.14 + Math.sin(ang) * tankRadius * 0.42
      );
      cMesh.rotation.set(0.25, ang, 0.2);
      cMesh.visible = i === 0;
      cMesh.renderOrder = 13;
      bp.add(cMesh);
      tankCrystals.push(cMesh);
    }

    // Side metallic extraction tubes & small gauge wheel
    const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, ch * 0.80, 7));
    for (const side of [-1, 1] as const) {
      const pipe = makeMesh(pipeGeo, steelMat, side < 0 ? 'BackpackPipeR' : 'BackpackPipeL');
      pipe.position.set(side * (tankRadius + 0.09), 0, -cd * 0.08);
      bp.add(pipe);
    }

    const valveGeo = trackGeo(new THREE.TorusGeometry(0.085, 0.018, 6, 10));
    const valve = makeMesh(valveGeo, brassMat, 'BackpackValveWheel');
    valve.rotation.y = Math.PI / 2;
    valve.position.set(tankRadius + 0.14, 0.12, -cd * 0.12);
    bp.add(valve);

    // Glowing indicator bulb on top
    const indGeo = trackGeo(new THREE.SphereGeometry(0.072, 8, 6));
    const ind = makeMesh(indGeo, lampMat, 'BackpackIndicator', true);
    ind.position.set(0, tankLiquidBaseHeight * 0.64, -cd * 0.14);
    ind.renderOrder = 13;
    bp.add(ind);

    backpackTopAnchor.position.set(0, tankLiquidBaseHeight * 0.72, -cd * 0.14);
    bp.add(backpackTopAnchor);

    cg.add(bp);
    chestBone.add(cg);
    armorGroups.push(cg);
  }

  // -------------------------------------------------------------------------
  // C. CINTURÓN DE HERRAMIENTAS Y BOLSAS (Hips Anchor)
  // -------------------------------------------------------------------------
  const hipsBone = anchorMap.hips?.bone || anchorMap.spine?.bone || chestBone;
  if (hipsBone) {
    const wg = new THREE.Group();
    wg.name = 'ElixirMiner_ToolBelt';
    wg.position.set(0, hipsBeltY, 0);

    const beltGeo = trackGeo(new THREE.CylinderGeometry(0.53, 0.55, p.beltHeight * 1.12, 12));
    const belt = makeMesh(beltGeo, darkLeatherMat, 'MinerBelt');
    belt.scale.set(p.beltWidth * 1.05, 1, p.beltDepth * 1.05);
    wg.add(belt);

    const buckleGeo = trackGeo(new THREE.BoxGeometry(p.beltHeight * 1.35, p.beltHeight * 0.95, 0.10));
    const buckle = makeMesh(buckleGeo, brassMat, 'MinerBeltBuckle');
    buckle.position.set(0, 0, p.beltDepth * 0.55);
    wg.add(buckle);

    const pouchGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.22, 0.16));
    for (const side of [-1, 1] as const) {
      const pouch = makeMesh(pouchGeo, leatherMat, side < 0 ? 'MinerPouchR' : 'MinerPouchL');
      pouch.position.set(side * p.beltWidth * 0.50, -0.06, 0.08);
      wg.add(pouch);
    }

    const vialGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.18, 7));
    const vial = makeMesh(vialGeo, crystalGlowMat, 'MinerBeltVial', true);
    vial.position.set(-p.beltWidth * 0.32, -0.04, p.beltDepth * 0.46);
    vial.rotation.z = 0.22;
    vial.renderOrder = 12;
    wg.add(vial);

    hipsBone.add(wg);
    armorGroups.push(wg);
  }

  // -------------------------------------------------------------------------
  // D. BRAZALES Y GUANTES GRUESOS (LowerArm L & R)
  // -------------------------------------------------------------------------
  const attachGloveBracer = (bone: THREE.Bone | null, label: string) => {
    if (!bone) return;
    const gg = new THREE.Group();
    gg.name = `ElixirMiner_Bracer_${label}`;
    const cuffGeo = trackGeo(new THREE.CylinderGeometry(0.125, 0.145, 0.24, 8));
    const cuff = makeMesh(cuffGeo, darkLeatherMat, `MinerBracerLeather_${label}`);
    cuff.position.y = 0.09;
    const bandGeo = trackGeo(new THREE.TorusGeometry(0.135, 0.020, 6, 10));
    const band = makeMesh(bandGeo, steelMat, `MinerBracerBand_${label}`);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.15;
    gg.add(cuff, band);
    bone.add(gg);
    armorGroups.push(gg);
  };
  attachGloveBracer(anchorMap.lowerArmL?.bone || null, 'L');
  attachGloveBracer(anchorMap.lowerArmR?.bone || null, 'R');

  // -------------------------------------------------------------------------
  // E. RODILLERAS Y BOTAS PESADAS (LowerLeg L & R)
  // -------------------------------------------------------------------------
  const lowerLegL = findBoneByNames(clone, ['lowerleg.l', 'lowerlegl', 'shin.l', 'calf.l', 'leg.l', 'upperleg.l']);
  const lowerLegR = findBoneByNames(clone, ['lowerleg.r', 'lowerlegr', 'shin.r', 'calf.r', 'leg.r', 'upperleg.r']);
  const attachWorkBoot = (bone: THREE.Bone | null, label: string) => {
    if (!bone) return;
    const gr = new THREE.Group();
    gr.name = `ElixirMiner_Boot_${label}`;
    const shinGeo = trackGeo(new THREE.CylinderGeometry(0.125, 0.148, 0.26, 8));
    const shin = makeMesh(shinGeo, trousersMat, `MinerTrouser_${label}`);
    shin.position.set(0, 0.10, 0.01);
    const kneeGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.14, 0.10));
    const knee = makeMesh(kneeGeo, steelMat, `MinerKneePad_${label}`);
    knee.position.set(0, 0.20, 0.11);
    gr.add(shin, knee);
    bone.add(gr);
    armorGroups.push(gr);
  };
  attachWorkBoot(lowerLegL, 'L');
  attachWorkBoot(lowerLegR, 'R');

  // -------------------------------------------------------------------------
  // F. PICO DE ELIXIR 3D (Anchored to right hand bone)
  // -------------------------------------------------------------------------
  const pickHandBone =
    anchorMap.handSlotR?.bone ||
    anchorMap.handR?.bone ||
    anchorMap.wristR?.bone ||
    anchorMap.lowerArmR?.bone ||
    chestBone;

  const pickGroup = new THREE.Group();
  pickGroup.name = 'ElixirMiner_ElixirPickaxe';

  const handleGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.048, 1.38, 7));
  const handle = makeMesh(handleGeo, woodMat, 'PickaxeWoodHandle');
  handle.position.y = 0.42;
  pickGroup.add(handle);

  const collarGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.20, 0.18));
  const collar = makeMesh(collarGeo, darkSteelMat, 'PickaxeHeadCollar');
  collar.position.y = 1.04;
  pickGroup.add(collar);

  const steelBandGeo = trackGeo(new THREE.TorusGeometry(0.056, 0.014, 5, 8));
  const band1 = makeMesh(steelBandGeo, brassMat, 'PickaxeGripBand');
  band1.rotation.x = Math.PI / 2;
  band1.position.y = -0.14;
  pickGroup.add(band1);

  // Back heavy steel chisel wedge
  const backWedgeGeo = trackGeo(new THREE.ConeGeometry(0.095, 0.48, 4));
  backWedgeGeo.rotateZ(-Math.PI * 0.54);
  const backWedge = makeMesh(backWedgeGeo, steelMat, 'PickaxeSteelBack');
  backWedge.scale.set(1.0, 1.0, 0.72);
  backWedge.position.set(0.30, 1.02, 0);
  pickGroup.add(backWedge);

  // Front striking side: glowing Violet Elixir Crystal Point!
  const crystalPointGeo = trackGeo(new THREE.ConeGeometry(0.115, 0.56, 5));
  crystalPointGeo.rotateZ(Math.PI * 0.54);
  const crystalPoint = makeMesh(crystalPointGeo, pickCrystalMat, 'elixir_miner_pick_crystal', true);
  crystalPoint.position.set(-0.34, 1.01, 0);
  crystalPoint.renderOrder = 12;
  pickGroup.add(crystalPoint);

  // Central small crystal core embedded inside collar
  const headGemGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0));
  const headGem = makeMesh(headGemGeo, crystalGlowMat, 'PickaxeCoreGem', true);
  headGem.position.set(0, 1.04, 0);
  headGem.renderOrder = 13;
  pickGroup.add(headGem);

  const pickaxeTipAnchor = new THREE.Object3D();
  pickaxeTipAnchor.name = 'ElixirMiner_PickTipAnchor';
  pickaxeTipAnchor.position.set(-0.62, 0.96, 0);
  pickGroup.add(pickaxeTipAnchor);

  // Orient naturally in right hand
  pickGroup.position.set(0, 0.06, 0.08);
  pickGroup.rotation.set(Math.PI * 0.44, 0, 0.06);

  if (pickHandBone) {
    pickHandBone.add(pickGroup);
  } else {
    clone.add(pickGroup);
  }
  armorGroups.push(pickGroup);

  applyWorldStyle(clone, team, { force: true });

  const fxHandles: ElixirMinerFxHandles = {
    lampMat,
    pickCrystalMat,
    tankLiquidMat,
    crystalGlowMat,
    tankLiquidMesh,
    tankLiquidBaseHeight,
    tankCrystals,
    pickaxeTipAnchor,
    backpackTopAnchor
  };

  return {
    rightWeaponObject: pickGroup,
    rightHandBone: pickHandBone || null,
    materials,
    geometries,
    armorGroups,
    anchorMap,
    proportions: p,
    fxHandles,
    minerArms: {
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
