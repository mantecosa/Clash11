import * as THREE from 'three';
import {
  computeKayKitArmorProportions,
  inspectKayKitBoneHierarchy,
  type KayKitArmorProportions,
  type KayKitBoneAnchorMap,
  type KayKitCharacterMeasurement
} from './kaykitHelpers';
import { applyWorldStyle } from './worldStyle';

export interface FireDemonFxHandles {
  swordCoreMat: THREE.MeshStandardMaterial;
  chestCoreMat: THREE.MeshStandardMaterial;
  magmaMat: THREE.MeshStandardMaterial;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameInnerMat: THREE.MeshBasicMaterial;
  bladeFlames: Array<{
    group: THREE.Group;
    baseScaleX: number;
    baseScaleY: number;
    baseScaleZ: number;
    baseRotZ: number;
    phase: number;
  }>;
  capeSegments: Array<{
    group: THREE.Group;
    baseRotX: number;
    baseRotZ: number;
  }>;
  capeFlames: Array<{
    mesh: THREE.Mesh;
    baseScaleY: number;
    phase: number;
  }>;
  swordTipAnchor: THREE.Object3D;
  capeTipAnchor: THREE.Object3D;
  emberAccum: number;
  specialChargedSoundPlayed: boolean;
}

export interface FireDemonEquipmentResult {
  rightWeaponObject: THREE.Object3D;
  rightHandBone: THREE.Bone | null;
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  armorGroups: THREE.Group[];
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>;
  proportions: KayKitArmorProportions;
  swordCoreMat: THREE.MeshStandardMaterial;
  chestCoreMat: THREE.MeshStandardMaterial;
  fxHandles: FireDemonFxHandles;
  demonArms: {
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

export interface FireDemonAttackPose {
  chestPitch: number;
  chestYaw: number;
  chestRoll: number;
  headPitch: number;
  headYaw: number;
  armRX: number;
  armRY: number;
  armRZ: number;
  forearmRX: number;
  wristRX: number;
  wristRZ: number;
  armLX: number;
  armLY: number;
  armLZ: number;
  forearmLX: number;
  rigPitchX: number;
  rigYawY: number;
  rigRollZ: number;
  rigBobY: number;
  rigLungeZ: number;
  flameBoost: number;
  coreBoost: number;
  capeWhipX: number;
  capeWhipZ: number;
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
 * Procedural 5-phase attack pose for the Fire Demon:
 * - Normal attack (`Corte Devastador`): wide anticipation coil, explosive forward step,
 *   huge horizontal full-body cleave well past centerline, weighted follow-through, smooth recovery.
 * - Special attack (`Ruptura Infernal`, `isSpecial = true`): brief volcanic charge pause with
 *   maximum core/blade flare, deep windup, colossal sweeping strike launching the frontal fire wave.
 */
export function computeFireDemonAttackPose(
  attackProgress: number,
  isSpecial: boolean
): FireDemonAttackPose {
  const p = clamp01(attackProgress);

  if (!isSpecial) {
    // CORTE DEVASTADOR (5 phases)
    if (p < 0.28) {
      // Phase 1: Anticipación — crouch, twist torso right, pull greatsword far back & wide
      const e = smoothstep01(p / 0.28);
      return {
        chestPitch: lerp(0, -0.14, e),
        chestYaw: lerp(0, -0.78, e),
        chestRoll: lerp(0, -0.10, e),
        headPitch: lerp(0, 0.08, e),
        headYaw: lerp(0, 0.34, e),
        armRX: lerp(-0.18, -0.82, e),
        armRY: lerp(0, -0.92, e),
        armRZ: lerp(0.10, -0.45, e),
        forearmRX: lerp(-0.22, -0.34, e),
        wristRX: lerp(0, -0.25, e),
        wristRZ: lerp(0, -0.18, e),
        armLX: lerp(-0.14, -0.42, e),
        armLY: lerp(0.10, 0.44, e),
        armLZ: lerp(-0.12, -0.30, e),
        forearmLX: lerp(-0.20, -0.48, e),
        rigPitchX: lerp(0, -0.14, e),
        rigYawY: lerp(0, -0.36, e),
        rigRollZ: lerp(0, -0.06, e),
        rigBobY: lerp(0, -0.06, e),
        rigLungeZ: lerp(0, -0.08, e),
        flameBoost: lerp(0.15, 0.85, e),
        coreBoost: lerp(0.1, 0.55, e),
        capeWhipX: lerp(0, -0.35, e),
        capeWhipZ: lerp(0, 0.26, e)
      };
    } else if (p < 0.42) {
      // Phase 2: Impulso — firm forward step, hips & torso begin uncoiling
      const e = smoothstep01((p - 0.28) / 0.14);
      return {
        chestPitch: lerp(-0.14, 0.10, e),
        chestYaw: lerp(-0.78, -0.18, e),
        chestRoll: lerp(-0.10, 0.04, e),
        headPitch: lerp(0.08, -0.04, e),
        headYaw: lerp(0.34, 0.10, e),
        armRX: lerp(-0.82, -0.58, e),
        armRY: lerp(-0.92, -0.25, e),
        armRZ: lerp(-0.45, -0.10, e),
        forearmRX: lerp(-0.34, -0.18, e),
        wristRX: lerp(-0.25, 0.08, e),
        wristRZ: lerp(-0.18, 0.04, e),
        armLX: lerp(-0.42, -0.24, e),
        armLY: lerp(0.44, 0.16, e),
        armLZ: lerp(-0.30, -0.18, e),
        forearmLX: lerp(-0.48, -0.30, e),
        rigPitchX: lerp(-0.14, 0.12, e),
        rigYawY: lerp(-0.36, -0.06, e),
        rigRollZ: lerp(-0.06, 0.02, e),
        rigBobY: lerp(-0.06, 0.04, e),
        rigLungeZ: lerp(-0.08, 0.18, e),
        flameBoost: lerp(0.85, 1.35, e),
        coreBoost: lerp(0.55, 0.90, e),
        capeWhipX: lerp(-0.35, 0.42, e),
        capeWhipZ: lerp(0.26, -0.18, e)
      };
    } else if (p < 0.62) {
      // Phase 3: Corte — sweeping wide horizontal cleave across entire combat front past centerline
      const t = (p - 0.42) / 0.20;
      const e = 1 - Math.pow(1 - t, 2.4);
      return {
        chestPitch: lerp(0.10, 0.24, e),
        chestYaw: lerp(-0.18, 0.92, e),
        chestRoll: lerp(0.04, 0.12, e),
        headPitch: lerp(-0.04, -0.08, e),
        headYaw: lerp(0.10, -0.40, e),
        armRX: lerp(-0.58, -0.42, e),
        armRY: lerp(-0.25, 1.12, e),
        armRZ: lerp(-0.10, 0.48, e),
        forearmRX: lerp(-0.18, -0.08, e),
        wristRX: lerp(0.08, 0.34, e),
        wristRZ: lerp(0.04, 0.24, e),
        armLX: lerp(-0.24, 0.26, e),
        armLY: lerp(0.16, -0.34, e),
        armLZ: lerp(-0.18, -0.42, e),
        forearmLX: lerp(-0.30, -0.22, e),
        rigPitchX: lerp(0.12, 0.26, e),
        rigYawY: lerp(-0.06, 0.48, e),
        rigRollZ: lerp(0.02, 0.08, e),
        rigBobY: lerp(0.04, -0.02, e),
        rigLungeZ: lerp(0.18, 0.34, e),
        flameBoost: lerp(1.35, 1.65, Math.sin(t * Math.PI)),
        coreBoost: lerp(0.90, 1.10, Math.sin(t * Math.PI)),
        capeWhipX: lerp(0.42, 0.68, e),
        capeWhipZ: lerp(-0.18, -0.46, e)
      };
    } else if (p < 0.78) {
      // Phase 4: Impacto y seguimiento — inertia carries blade further past body
      const e = smoothstep01((p - 0.62) / 0.16);
      return {
        chestPitch: lerp(0.24, 0.20, e),
        chestYaw: lerp(0.92, 1.06, e),
        chestRoll: lerp(0.12, 0.10, e),
        headPitch: lerp(-0.08, -0.05, e),
        headYaw: lerp(-0.40, -0.46, e),
        armRX: lerp(-0.42, -0.30, e),
        armRY: lerp(1.12, 1.24, e),
        armRZ: lerp(0.48, 0.54, e),
        forearmRX: lerp(-0.08, -0.16, e),
        wristRX: lerp(0.34, 0.38, e),
        wristRZ: lerp(0.24, 0.22, e),
        armLX: lerp(0.26, 0.30, e),
        armLY: lerp(-0.34, -0.40, e),
        armLZ: lerp(-0.42, -0.46, e),
        forearmLX: lerp(-0.22, -0.26, e),
        rigPitchX: lerp(0.26, 0.22, e),
        rigYawY: lerp(0.48, 0.52, e),
        rigRollZ: lerp(0.08, 0.06, e),
        rigBobY: lerp(-0.02, -0.04, e),
        rigLungeZ: lerp(0.34, 0.28, e),
        flameBoost: lerp(1.35, 0.75, e),
        coreBoost: lerp(0.90, 0.45, e),
        capeWhipX: lerp(0.68, 0.34, e),
        capeWhipZ: lerp(-0.46, -0.28, e)
      };
    } else {
      // Phase 5: Recuperación — natural smooth return to fighting guard
      const e = smoothstep01((p - 0.78) / 0.22);
      return {
        chestPitch: lerp(0.20, 0, e),
        chestYaw: lerp(1.06, 0, e),
        chestRoll: lerp(0.10, 0, e),
        headPitch: lerp(-0.05, 0, e),
        headYaw: lerp(-0.46, 0, e),
        armRX: lerp(-0.30, -0.18, e),
        armRY: lerp(1.24, 0, e),
        armRZ: lerp(0.54, 0.10, e),
        forearmRX: lerp(-0.16, -0.22, e),
        wristRX: lerp(0.38, 0, e),
        wristRZ: lerp(0.22, 0, e),
        armLX: lerp(0.30, -0.14, e),
        armLY: lerp(-0.40, 0.10, e),
        armLZ: lerp(-0.46, -0.12, e),
        forearmLX: lerp(-0.26, -0.20, e),
        rigPitchX: lerp(0.22, 0, e),
        rigYawY: lerp(0.52, 0, e),
        rigRollZ: lerp(0.06, 0, e),
        rigBobY: lerp(-0.04, 0, e),
        rigLungeZ: lerp(0.28, 0, e),
        flameBoost: lerp(0.75, 0.15, e),
        coreBoost: lerp(0.45, 0.10, e),
        capeWhipX: lerp(0.34, 0, e),
        capeWhipZ: lerp(-0.28, 0, e)
      };
    }
  }

  // RUPTURA INFERNAL (Special charged wave attack)
  if (p < 0.30) {
    // Phase 1: Carga — plant feet, chest & magma cracks blaze brightly
    const e = smoothstep01(p / 0.30);
    return {
      chestPitch: lerp(0, -0.20, e),
      chestYaw: lerp(0, -0.58, e),
      chestRoll: lerp(0, -0.08, e),
      headPitch: lerp(0, -0.10, e),
      headYaw: lerp(0, 0.25, e),
      armRX: lerp(-0.18, -1.08, e),
      armRY: lerp(0, -0.78, e),
      armRZ: lerp(0.10, -0.52, e),
      forearmRX: lerp(-0.22, -0.46, e),
      wristRX: lerp(0, -0.30, e),
      wristRZ: lerp(0, -0.22, e),
      armLX: lerp(-0.14, -0.64, e),
      armLY: lerp(0.10, 0.50, e),
      armLZ: lerp(-0.12, -0.26, e),
      forearmLX: lerp(-0.20, -0.58, e),
      rigPitchX: lerp(0, -0.18, e),
      rigYawY: lerp(0, -0.28, e),
      rigRollZ: lerp(0, -0.05, e),
      rigBobY: lerp(0, -0.10, e),
      rigLungeZ: lerp(0, -0.12, e),
      flameBoost: lerp(0.25, 1.55, e),
      coreBoost: lerp(0.20, 1.45, e),
      capeWhipX: lerp(0, -0.45, e),
      capeWhipZ: lerp(0, 0.30, e)
    };
  } else if (p < 0.46) {
    // Phase 2: Preparación máxima — draw blade far back at shoulder height
    const e = smoothstep01((p - 0.30) / 0.16);
    return {
      chestPitch: lerp(-0.20, -0.24, e),
      chestYaw: lerp(-0.58, -1.06, e),
      chestRoll: lerp(-0.08, -0.14, e),
      headPitch: lerp(-0.10, 0.08, e),
      headYaw: lerp(0.25, 0.52, e),
      armRX: lerp(-1.08, -0.94, e),
      armRY: lerp(-0.78, -1.24, e),
      armRZ: lerp(-0.52, -0.62, e),
      forearmRX: lerp(-0.46, -0.26, e),
      wristRX: lerp(-0.30, -0.36, e),
      wristRZ: lerp(-0.22, -0.28, e),
      armLX: lerp(-0.64, -0.50, e),
      armLY: lerp(0.50, 0.62, e),
      armLZ: lerp(-0.26, -0.36, e),
      forearmLX: lerp(-0.58, -0.42, e),
      rigPitchX: lerp(-0.18, -0.20, e),
      rigYawY: lerp(-0.28, -0.54, e),
      rigRollZ: lerp(-0.05, -0.09, e),
      rigBobY: lerp(-0.10, -0.12, e),
      rigLungeZ: lerp(-0.12, -0.16, e),
      flameBoost: lerp(1.55, 2.10, e),
      coreBoost: lerp(1.45, 1.85, e),
      capeWhipX: lerp(-0.45, -0.25, e),
      capeWhipZ: lerp(0.30, 0.55, e)
    };
  } else if (p < 0.66) {
    // Phase 3: Ataque masivo — huge horizontal cleave launching Ruptura Infernal
    const t = (p - 0.46) / 0.20;
    const e = 1 - Math.pow(1 - t, 2.8);
    return {
      chestPitch: lerp(-0.24, 0.30, e),
      chestYaw: lerp(-1.06, 1.18, e),
      chestRoll: lerp(-0.14, 0.16, e),
      headPitch: lerp(0.08, -0.10, e),
      headYaw: lerp(0.52, -0.52, e),
      armRX: lerp(-0.94, -0.36, e),
      armRY: lerp(-1.24, 1.32, e),
      armRZ: lerp(-0.62, 0.60, e),
      forearmRX: lerp(-0.26, -0.05, e),
      wristRX: lerp(-0.36, 0.42, e),
      wristRZ: lerp(-0.28, 0.30, e),
      armLX: lerp(-0.50, 0.34, e),
      armLY: lerp(0.62, -0.44, e),
      armLZ: lerp(-0.36, -0.50, e),
      forearmLX: lerp(-0.42, -0.18, e),
      rigPitchX: lerp(-0.20, 0.32, e),
      rigYawY: lerp(-0.54, 0.60, e),
      rigRollZ: lerp(-0.09, 0.11, e),
      rigBobY: lerp(-0.12, 0.04, e),
      rigLungeZ: lerp(-0.16, 0.46, e),
      flameBoost: lerp(2.10, 2.40, Math.sin(t * Math.PI)),
      coreBoost: lerp(1.85, 2.15, Math.sin(t * Math.PI)),
      capeWhipX: lerp(-0.25, 0.85, e),
      capeWhipZ: lerp(0.55, -0.62, e)
    };
  } else {
    // Phase 4: Recuperación pesada tras desatar la onda
    const e = smoothstep01((p - 0.66) / 0.34);
    return {
      chestPitch: lerp(0.30, 0, e),
      chestYaw: lerp(1.18, 0, e),
      chestRoll: lerp(0.16, 0, e),
      headPitch: lerp(-0.10, 0, e),
      headYaw: lerp(-0.52, 0, e),
      armRX: lerp(-0.36, -0.18, e),
      armRY: lerp(1.32, 0, e),
      armRZ: lerp(0.60, 0.10, e),
      forearmRX: lerp(-0.05, -0.22, e),
      wristRX: lerp(0.42, 0, e),
      wristRZ: lerp(0.30, 0, e),
      armLX: lerp(0.34, -0.14, e),
      armLY: lerp(-0.44, 0.10, e),
      armLZ: lerp(-0.50, -0.12, e),
      forearmLX: lerp(-0.18, -0.20, e),
      rigPitchX: lerp(0.32, 0, e),
      rigYawY: lerp(0.60, 0, e),
      rigRollZ: lerp(0.11, 0, e),
      rigBobY: lerp(0.04, 0, e),
      rigLungeZ: lerp(0.46, 0, e),
      flameBoost: lerp(1.60, 0.15, e),
      coreBoost: lerp(1.35, 0.10, e),
      capeWhipX: lerp(0.85, 0, e),
      capeWhipZ: lerp(-0.62, 0, e)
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

function measureGuardProportions(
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
 * Equips a cloned KayKit Skeleton Warrior (Guardia) as the evolved legendary Demonio de Fuego:
 * - Never mutates the original Guardia (`skeleton_warrior`) template or its materials.
 * - Full 3D Demonic Helm with layered volcanic plates, luminous slits, jaw, tusks & curved horns.
 * - Articulated tattered Infernal Cape with ash-charred ends and edge flames.
 * - Volcanic obsidian cuirass with glowing magma cracks, chest core, dorsal spines, asymmetric pauldrons.
 * - Legendary Infernal Greatsword with beveled wide obsidian blade, diagonal magma cracks,
 *   winged horned crossguard, demon barbs, and animated 3D flame tongues clinging to the edge.
 */
export function attachFireDemonEquipment(
  clone: THREE.Object3D,
  team: 'blue' | 'red',
  options?: { castShadow?: boolean }
): FireDemonEquipmentResult {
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

  const trackBasicMat = (params: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial => {
    const mat = new THREE.MeshBasicMaterial(params);
    mat.userData = {
      preserveOwnColor: true,
      preserveOriginalEmissive: true,
      preserveOwnPbr: true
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

  // 1. Hide Guard's medieval helmet/cloak/axe/shield & clone base materials ONLY on this instance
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
            std.color.setHex(0xffd166);
            std.emissive.setHex(0xff4d00);
            std.emissiveIntensity = 1.25;
            std.roughness = 0.18;
            std.metalness = 0.1;
            std.userData = {
              ...(std.userData || {}),
              preserveOwnColor: true,
              preserveOriginalEmissive: true,
              preserveOwnPbr: true,
              baseColorHex: 0xffd166,
              baseEmissiveHex: 0xff4d00,
              baseEmissiveIntensity: 1.25
            };
          } else {
            std.color.setHex(0x262023);
            std.roughness = 0.72;
            std.metalness = 0.25;
            std.emissive.setHex(0x3a0f00);
            std.emissiveIntensity = 0.16;
            std.userData = {
              ...(std.userData || {}),
              preserveOwnColor: true,
              preserveOriginalEmissive: false,
              preserveOwnPbr: true,
              baseColorHex: 0x262023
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
  } = measureGuardProportions(clone, anchorMap);

  // 3. Stylized Volcanic / Obsidian / Magma / Flame PBR Materials
  const obsidianMat = trackStdMat({
    color: 0x141118,
    metalness: 0.78,
    roughness: 0.26,
    emissive: 0x1f0802,
    emissiveIntensity: 0.10,
    preserveOriginalEmissive: false
  });
  const volcanicRockMat = trackStdMat({
    color: 0x292125,
    metalness: 0.26,
    roughness: 0.80,
    emissive: 0x280b02,
    emissiveIntensity: 0.12,
    preserveOriginalEmissive: false
  });
  const darkMetalMat = trackStdMat({
    color: 0x221c21,
    metalness: 0.84,
    roughness: 0.30,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const agedIronMat = trackStdMat({
    color: 0x5c4b50,
    metalness: 0.88,
    roughness: 0.26,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const magmaMat = trackStdMat({
    color: 0xff4d00,
    metalness: 0.12,
    roughness: 0.22,
    emissive: 0xff4d00,
    emissiveIntensity: 1.05,
    preserveOriginalEmissive: true
  });
  const chestCoreMat = trackStdMat({
    color: 0xffd166,
    metalness: 0.10,
    roughness: 0.16,
    emissive: 0xff8a00,
    emissiveIntensity: 1.25,
    preserveOriginalEmissive: true
  });
  const swordCoreMat = trackStdMat({
    color: 0xfff099,
    metalness: 0.10,
    roughness: 0.14,
    emissive: 0xff7000,
    emissiveIntensity: 1.45,
    preserveOriginalEmissive: true
  });
  const fangBoneMat = trackStdMat({
    color: 0xe8decb,
    metalness: 0.05,
    roughness: 0.65,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const socketDarkMat = trackStdMat({
    color: 0x0d080a,
    metalness: 0.12,
    roughness: 0.92,
    emissive: 0x000000,
    emissiveIntensity: 0,
    preserveOriginalEmissive: false
  });
  const capeUpperMat = trackStdMat({
    color: 0x240c10,
    metalness: 0.08,
    roughness: 0.92,
    emissive: 0x2a0802,
    emissiveIntensity: 0.12,
    side: THREE.DoubleSide,
    preserveOriginalEmissive: false
  });
  const capeLowerMat = trackStdMat({
    color: 0x3b0f0a,
    metalness: 0.06,
    roughness: 0.94,
    emissive: 0x5c1800,
    emissiveIntensity: 0.28,
    side: THREE.DoubleSide,
    preserveOriginalEmissive: false
  });
  const capeAshMat = trackStdMat({
    color: 0x161113,
    metalness: 0.04,
    roughness: 0.98,
    emissive: 0xff4500,
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
    preserveOriginalEmissive: false
  });
  const flameOuterMat = trackBasicMat({
    color: 0xff4d00,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const flameInnerMat = trackBasicMat({
    color: 0xffe066,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  // Reusable small geometries
  const rivetGeo = trackGeo(new THREE.SphereGeometry(0.024, 6, 5));
  const spikeGeo = trackGeo(new THREE.ConeGeometry(0.058, 0.30, 6));
  const smallSpikeGeo = trackGeo(new THREE.ConeGeometry(0.038, 0.18, 6));
  const flameConeGeo = trackGeo(new THREE.ConeGeometry(0.085, 0.36, 5));
  flameConeGeo.translate(0, 0.16, 0);

  const createDemonHorn = (side: -1 | 1, scale: number, namePrefix: string): THREE.Group => {
    const hg = new THREE.Group();
    hg.name = namePrefix;
    const s1Geo = trackGeo(new THREE.CylinderGeometry(0.074 * scale, 0.106 * scale, 0.25 * scale, 7));
    const s2Geo = trackGeo(new THREE.CylinderGeometry(0.048 * scale, 0.074 * scale, 0.28 * scale, 7));
    const s3Geo = trackGeo(new THREE.ConeGeometry(0.050 * scale, 0.34 * scale, 7));
    const ringGeo = trackGeo(new THREE.TorusGeometry(0.082 * scale, 0.017 * scale, 5, 10));

    const s1 = makeMesh(s1Geo, obsidianMat, `${namePrefix}_S1`);
    s1.position.set(side * 0.07 * scale, 0.09 * scale, 0.02 * scale);
    s1.rotation.z = side * -0.62;
    s1.rotation.x = -0.10;

    const magmaBand = makeMesh(ringGeo, magmaMat, `${namePrefix}_MagmaBand`, true);
    magmaBand.position.set(side * 0.14 * scale, 0.18 * scale, -0.01 * scale);
    magmaBand.rotation.x = Math.PI * 0.42;
    magmaBand.rotation.y = side * -0.40;

    const s2 = makeMesh(s2Geo, obsidianMat, `${namePrefix}_S2`);
    s2.position.set(side * 0.20 * scale, 0.30 * scale, -0.06 * scale);
    s2.rotation.z = side * -0.26;
    s2.rotation.x = -0.32;

    const ironRing = makeMesh(ringGeo, agedIronMat, `${namePrefix}_IronRing`);
    ironRing.scale.setScalar(0.72);
    ironRing.position.set(side * 0.22 * scale, 0.42 * scale, -0.10 * scale);
    ironRing.rotation.x = Math.PI * 0.32;

    const s3 = makeMesh(s3Geo, obsidianMat, `${namePrefix}_Tip`);
    s3.position.set(side * 0.20 * scale, 0.58 * scale, -0.10 * scale);
    s3.rotation.z = side * 0.20;
    s3.rotation.x = 0.22; // tips curve menacingly forward

    hg.add(s1, magmaBand, s2, ironRing, s3);
    return hg;
  };

  // -------------------------------------------------------------------------
  // A. CASCO DEMONÍACO 3D (Head Anchor — replaces basic head visually)
  // -------------------------------------------------------------------------
  const headBone = anchorMap.head?.bone || anchorMap.chest?.bone || anchorMap.hips?.bone;
  const hx = headSize.x * 0.58;
  const hy = headSize.y * 0.58;
  const hz = headSize.z * 0.58;
  const cy = headCenter.y;

  if (headBone) {
    const helmGroup = new THREE.Group();
    helmGroup.name = 'FireDemon_DemonicHelm';

    // Dark recessed inner skull core (so creature identity stays under armor plates)
    const innerGeo = trackGeo(new THREE.DodecahedronGeometry(1, 1));
    const innerCore = makeMesh(innerGeo, socketDarkMat, 'HelmInnerCore', true);
    innerCore.scale.set(hx * 1.00, hy * 0.98, hz * 1.00);
    innerCore.position.set(0, cy + hy * 0.04, 0);
    helmGroup.add(innerCore);

    // Sculpted obsidian dome / crown shell
    const domeGeo = trackGeo(new THREE.SphereGeometry(1, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62));
    const dome = makeMesh(domeGeo, obsidianMat, 'HelmCrownDome');
    dome.scale.set(hx * 1.18, hy * 1.14, hz * 1.18);
    dome.position.set(0, cy + hy * 0.14, -hz * 0.04);
    helmGroup.add(dome);

    // Heavy volcanic metallic forehead crest & dorsal ridge
    const crestShape = new THREE.Shape();
    crestShape.moveTo(0, -0.18);
    crestShape.lineTo(0.28, -0.12);
    crestShape.lineTo(0.46, 0.34);
    crestShape.lineTo(0.16, 0.48);
    crestShape.lineTo(-0.34, 0.32);
    crestShape.lineTo(-0.48, -0.05);
    crestShape.closePath();
    const crestGeo = trackGeo(
      new THREE.ExtrudeGeometry(crestShape, {
        depth: hx * 0.18,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.02,
        bevelSegments: 2
      })
    );
    crestGeo.center();
    crestGeo.rotateY(Math.PI / 2);
    const crest = makeMesh(crestGeo, agedIronMat, 'HelmCentralCrest');
    crest.scale.set(1, hy * 1.15, hz * 1.15);
    crest.position.set(0, cy + hy * 0.86, hz * 0.04);
    helmGroup.add(crest);

    // Heavy angular brow visor plates with luminous magma slit between them
    const browPlateGeo = trackGeo(new THREE.BoxGeometry(hx * 0.78, hy * 0.30, hz * 0.38));
    for (const side of [-1, 1] as const) {
      const bp = makeMesh(browPlateGeo, darkMetalMat, side < 0 ? 'HelmBrowR' : 'HelmBrowL');
      bp.position.set(side * hx * 0.36, cy + hy * 0.40, hz * 0.78);
      bp.rotation.z = side * -0.18;
      bp.rotation.y = side * -0.22;
      bp.rotation.x = 0.24;
      helmGroup.add(bp);
    }

    // Glowing magma fissure slits between helm plates
    const browSlitGeo = trackGeo(new THREE.BoxGeometry(hx * 0.12, hy * 0.46, hz * 0.12));
    const browSlit = makeMesh(browSlitGeo, magmaMat, 'HelmForeheadMagmaSlit', true);
    browSlit.position.set(0, cy + hy * 0.44, hz * 0.94);
    helmGroup.add(browSlit);

    // Cheekplate guards with magma seams underneath
    const cheekPlateGeo = trackGeo(new THREE.BoxGeometry(hx * 0.44, hy * 0.44, hz * 0.68));
    const cheekSlitGeo = trackGeo(new THREE.BoxGeometry(hx * 0.08, hy * 0.34, hz * 0.56));
    for (const side of [-1, 1] as const) {
      const cp = makeMesh(cheekPlateGeo, obsidianMat, side < 0 ? 'HelmCheekR' : 'HelmCheekL');
      cp.position.set(side * hx * 0.84, cy - hy * 0.04, hz * 0.40);
      cp.rotation.y = side * 0.28;
      cp.rotation.z = side * 0.10;
      helmGroup.add(cp);

      const cs = makeMesh(cheekSlitGeo, magmaMat, side < 0 ? 'HelmCheekSlitR' : 'HelmCheekSlitL', true);
      cs.position.set(side * hx * 0.70, cy + hy * 0.08, hz * 0.62);
      cs.rotation.y = side * 0.34;
      helmGroup.add(cs);
    }

    // Aggressive demonic jaw guard + glowing mouth vent + tusks/fangs
    const jawGeo = trackGeo(new THREE.BoxGeometry(hx * 1.16, hy * 0.36, hz * 0.44));
    const jaw = makeMesh(jawGeo, obsidianMat, 'HelmDemonicJaw');
    jaw.position.set(0, cy - hy * 0.40, hz * 0.74);
    helmGroup.add(jaw);

    const chinGeo = trackGeo(new THREE.ConeGeometry(hx * 0.26, hy * 0.34, 4));
    chinGeo.rotateX(Math.PI);
    const chin = makeMesh(chinGeo, agedIronMat, 'HelmChinGuard');
    chin.position.set(0, cy - hy * 0.56, hz * 0.90);
    helmGroup.add(chin);

    const mouthGlowGeo = trackGeo(new THREE.BoxGeometry(hx * 0.72, hy * 0.10, hz * 0.10));
    const mouthGlow = makeMesh(mouthGlowGeo, magmaMat, 'HelmMouthEmberVent', true);
    mouthGlow.position.set(0, cy - hy * 0.22, hz * 0.90);
    helmGroup.add(mouthGlow);

    const fangGeo = trackGeo(new THREE.ConeGeometry(hx * 0.095, hy * 0.32, 5));
    for (const side of [-1, 1] as const) {
      const fang = makeMesh(fangGeo, fangBoneMat, side < 0 ? 'HelmTuskR' : 'HelmTuskL');
      fang.position.set(side * hx * 0.36, cy - hy * 0.18, hz * 0.96);
      fang.rotation.z = side * -0.18;
      fang.rotation.x = 0.22;
      helmGroup.add(fang);
    }

    // Sharp incandescent eyes inside recessed dark sockets
    const sockGeo = trackGeo(new THREE.BoxGeometry(hx * 0.42, hy * 0.22, hz * 0.22));
    const eyeOuterGeo = trackGeo(new THREE.BoxGeometry(hx * 0.32, hy * 0.11, hz * 0.10));
    const eyeCoreGeo = trackGeo(new THREE.BoxGeometry(hx * 0.18, hy * 0.065, hz * 0.12));
    for (const side of [-1, 1] as const) {
      const sock = makeMesh(sockGeo, socketDarkMat, side < 0 ? 'HelmSocketR' : 'HelmSocketL', true);
      sock.position.set(side * hx * 0.34, cy + hy * 0.16, hz * 0.84);
      sock.rotation.z = side * -0.22;
      helmGroup.add(sock);

      const eyeOuter = makeMesh(eyeOuterGeo, magmaMat, side < 0 ? 'HelmEyeOuterR' : 'HelmEyeOuterL', true);
      eyeOuter.position.set(side * hx * 0.34, cy + hy * 0.16, hz * 0.93);
      eyeOuter.rotation.z = side * -0.22;
      eyeOuter.renderOrder = 12;
      helmGroup.add(eyeOuter);

      const eyeCore = makeMesh(eyeCoreGeo, chestCoreMat, side < 0 ? 'HelmEyeCoreR' : 'HelmEyeCoreL', true);
      eyeCore.position.set(side * hx * 0.34, cy + hy * 0.16, hz * 0.97);
      eyeCore.rotation.z = side * -0.22;
      eyeCore.renderOrder = 13;
      helmGroup.add(eyeCore);
    }

    // Back neck guard flange
    const neckGeo = trackGeo(new THREE.CylinderGeometry(hx * 0.88, hx * 1.18, hy * 0.48, 8, 1, true, Math.PI * 0.65, Math.PI * 0.70));
    const neck = makeMesh(neckGeo, obsidianMat, 'HelmNeckFlange');
    neck.position.set(0, cy - hy * 0.36, -hz * 0.24);
    helmGroup.add(neck);

    // Sweeping intimidating curved horns
    const hornR = createDemonHorn(-1, hx * 2.65, 'DemonHorn_R');
    hornR.position.set(-hx * 0.74, cy + hy * 0.42, hz * 0.14);
    const hornL = createDemonHorn(1, hx * 2.65, 'DemonHorn_L');
    hornL.position.set(hx * 0.74, cy + hy * 0.42, hz * 0.14);
    helmGroup.add(hornR, hornL);

    headBone.add(helmGroup);
    armorGroups.push(helmGroup);
  }

  // -------------------------------------------------------------------------
  // B. PECHERA DE OBSIDIANA, GRIETAS DE MAGMA, NÚCLEO DE FUEGO, ESPINAS Y CAPA
  // -------------------------------------------------------------------------
  const chestBone = anchorMap.chest?.bone || anchorMap.spine?.bone || anchorMap.hips?.bone;
  const capeSegments: FireDemonFxHandles['capeSegments'] = [];
  const capeFlames: FireDemonFxHandles['capeFlames'] = [];
  const capeTipAnchor = new THREE.Object3D();
  capeTipAnchor.name = 'FireDemon_CapeTipAnchor';

  if (chestBone) {
    const chestGroup = new THREE.Group();
    chestGroup.name = 'FireDemon_VolcanicCuirass';
    chestGroup.position.set(0, chestCenterY, 0);

    const cw = p.cuirassWidth * 1.08;
    const ch = p.cuirassHeight * 1.06;
    const cd = p.cuirassDepth * 1.06;

    const innerMagmaGeo = trackGeo(new THREE.BoxGeometry(cw * 0.88, ch * 0.84, cd * 0.84));
    const innerMagma = makeMesh(innerMagmaGeo, magmaMat, 'DemonMagmaInnerShell', true);
    chestGroup.add(innerMagma);

    const pecGeo = trackGeo(new THREE.BoxGeometry(cw * 0.44, ch * 0.46, cd * 0.22));
    for (const side of [-1, 1] as const) {
      const pec = makeMesh(pecGeo, obsidianMat, side < 0 ? 'DemonPecR' : 'DemonPecL');
      pec.position.set(side * cw * 0.25, ch * 0.18, cd * 0.44);
      pec.rotation.y = side * -0.18;
      pec.rotation.z = side * -0.06;
      chestGroup.add(pec);
    }

    const abGeo = trackGeo(new THREE.BoxGeometry(cw * 0.72, ch * 0.20, cd * 0.20));
    const abTop = makeMesh(abGeo, darkMetalMat, 'DemonAbTop');
    abTop.position.set(0, -ch * 0.14, cd * 0.42);
    const abBot = makeMesh(abGeo, obsidianMat, 'DemonAbBot');
    abBot.scale.set(0.88, 1, 1);
    abBot.position.set(0, -ch * 0.36, cd * 0.38);
    chestGroup.add(abTop, abBot);

    const flankGeo = trackGeo(new THREE.BoxGeometry(cw * 0.22, ch * 0.72, cd * 0.74));
    for (const side of [-1, 1] as const) {
      const flank = makeMesh(flankGeo, obsidianMat, side < 0 ? 'DemonFlankR' : 'DemonFlankL');
      flank.position.set(side * cw * 0.46, -ch * 0.02, -0.02);
      chestGroup.add(flank);
    }

    const collarGeo = trackGeo(new THREE.TorusGeometry(cw * 0.40, ch * 0.092, 7, 14, Math.PI * 1.4));
    const collar = makeMesh(collarGeo, agedIronMat, 'DemonIronCollar');
    collar.rotation.x = Math.PI / 2;
    collar.rotation.z = -Math.PI * 0.20;
    collar.position.set(0, ch * 0.44, -0.02);
    chestGroup.add(collar);

    const bezelGeo = trackGeo(new THREE.CylinderGeometry(cw * 0.18, cw * 0.22, cd * 0.15, 6));
    bezelGeo.rotateX(Math.PI / 2);
    const bezel = makeMesh(bezelGeo, agedIronMat, 'DemonChestCoreBezel');
    bezel.position.set(0, ch * 0.14, cd * 0.54);
    chestGroup.add(bezel);

    const coreGeo = trackGeo(new THREE.OctahedronGeometry(cw * 0.155, 0));
    const chestCore = makeMesh(coreGeo, chestCoreMat, 'fire_demon_chest_core', true);
    chestCore.scale.set(1.0, 1.24, 0.72);
    chestCore.position.set(0, ch * 0.14, cd * 0.60);
    chestCore.renderOrder = 12;
    chestGroup.add(chestCore);

    for (const [rx, ry] of [
      [-cw * 0.38, ch * 0.34],
      [cw * 0.38, ch * 0.34],
      [-cw * 0.34, -ch * 0.22],
      [cw * 0.34, -ch * 0.22]
    ] as const) {
      const riv = makeMesh(rivetGeo, agedIronMat, 'DemonCuirassRivet', true);
      riv.position.set(rx, ry, cd * 0.52);
      chestGroup.add(riv);
    }

    const backPlateGeo = trackGeo(new THREE.BoxGeometry(cw * 0.78, ch * 0.84, cd * 0.24));
    const backPlate = makeMesh(backPlateGeo, volcanicRockMat, 'DemonBackPlate');
    backPlate.position.set(0, 0.02, -cd * 0.44);
    chestGroup.add(backPlate);

    for (let s = 0; s < 3; s++) {
      const sp = makeMesh(spikeGeo, obsidianMat, `DemonDorsalSpine_${s}`);
      sp.scale.setScalar(1.05 - s * 0.18);
      sp.position.set(0, ch * (0.30 - s * 0.24), -cd * 0.62);
      sp.rotation.x = -Math.PI * 0.52 - s * 0.10;
      chestGroup.add(sp);
    }

    // -----------------------------------------------------------------------
    // CAPA INFERNAL ARTICULADA (3 tattered segments + charred ash tips + flames)
    // -----------------------------------------------------------------------
    const capeRoot = new THREE.Group();
    capeRoot.name = 'FireDemon_InfernalCape';
    capeRoot.position.set(0, ch * 0.42, -cd * 0.56);

    // Shoulder clasp bar holding the cape
    const claspGeo = trackGeo(new THREE.BoxGeometry(cw * 0.86, 0.11, 0.12));
    const clasp = makeMesh(claspGeo, agedIronMat, 'DemonCapeClasp');
    capeRoot.add(clasp);

    // Segment 0 (upper cape)
    const seg0 = new THREE.Group();
    seg0.name = 'DemonCapeSeg0';
    seg0.position.set(0, -0.02, -0.04);
    seg0.rotation.x = 0.26;
    const s0Shape = new THREE.Shape();
    s0Shape.moveTo(-cw * 0.42, 0);
    s0Shape.lineTo(cw * 0.42, 0);
    s0Shape.lineTo(cw * 0.54, -0.46);
    s0Shape.lineTo(-cw * 0.54, -0.46);
    s0Shape.closePath();
    const s0Geo = trackGeo(new THREE.ShapeGeometry(s0Shape));
    const s0Mesh = makeMesh(s0Geo, capeUpperMat, 'DemonCapeUpperMesh');
    seg0.add(s0Mesh);
    capeRoot.add(seg0);
    capeSegments.push({ group: seg0, baseRotX: 0.26, baseRotZ: 0 });

    // Segment 1 (mid cape)
    const seg1 = new THREE.Group();
    seg1.name = 'DemonCapeSeg1';
    seg1.position.set(0, -0.44, -0.02);
    seg1.rotation.x = 0.14;
    const s1Shape = new THREE.Shape();
    s1Shape.moveTo(-cw * 0.54, 0);
    s1Shape.lineTo(cw * 0.54, 0);
    s1Shape.lineTo(cw * 0.62, -0.50);
    s1Shape.lineTo(cw * 0.22, -0.44);
    s1Shape.lineTo(-cw * 0.18, -0.52);
    s1Shape.lineTo(-cw * 0.62, -0.46);
    s1Shape.closePath();
    const s1Geo = trackGeo(new THREE.ShapeGeometry(s1Shape));
    const s1Mesh = makeMesh(s1Geo, capeLowerMat, 'DemonCapeMidMesh');
    seg1.add(s1Mesh);
    seg0.add(seg1);
    capeSegments.push({ group: seg1, baseRotX: 0.14, baseRotZ: 0 });

    // Segment 2 (tattered charred ash tails + edge flames)
    const seg2 = new THREE.Group();
    seg2.name = 'DemonCapeSeg2';
    seg2.position.set(0, -0.44, -0.01);
    seg2.rotation.x = 0.10;
    const tailShape = new THREE.Shape();
    tailShape.moveTo(-cw * 0.60, 0);
    tailShape.lineTo(cw * 0.60, 0);
    tailShape.lineTo(cw * 0.66, -0.42);
    tailShape.lineTo(cw * 0.42, -0.18);
    tailShape.lineTo(cw * 0.24, -0.52);
    tailShape.lineTo(0.04, -0.22);
    tailShape.lineTo(-cw * 0.18, -0.56);
    tailShape.lineTo(-cw * 0.40, -0.24);
    tailShape.lineTo(-cw * 0.64, -0.44);
    tailShape.closePath();
    const tailGeo = trackGeo(new THREE.ShapeGeometry(tailShape));
    const tailMesh = makeMesh(tailGeo, capeAshMat, 'DemonCapeTatterMesh');
    seg2.add(tailMesh);

    const flameOffsets = [-cw * 0.56, -cw * 0.18, cw * 0.24, cw * 0.56];
    const flameHeights = [-0.42, -0.52, -0.48, -0.40];
    for (let i = 0; i < flameOffsets.length; i++) {
      const fMesh = makeMesh(flameConeGeo, i % 2 === 0 ? flameOuterMat : flameInnerMat, `DemonCapeFlame_${i}`, true);
      fMesh.scale.set(0.68, 0.72 + (i % 2) * 0.28, 0.5);
      fMesh.position.set(flameOffsets[i], flameHeights[i] + 0.04, -0.02);
      fMesh.rotation.z = (i - 1.5) * -0.16;
      fMesh.renderOrder = 14;
      seg2.add(fMesh);
      capeFlames.push({ mesh: fMesh, baseScaleY: fMesh.scale.y, phase: i * 1.9 });
    }
    capeTipAnchor.position.set(0, -0.46, -0.03);
    seg2.add(capeTipAnchor);
    seg1.add(seg2);
    capeSegments.push({ group: seg2, baseRotX: 0.10, baseRotZ: 0 });

    chestGroup.add(capeRoot);
    chestBone.add(chestGroup);
    armorGroups.push(chestGroup);
  }

  // -------------------------------------------------------------------------
  // C. HOMBRERAS ASIMÉTRICAS (Left = Heavy Spiked, Right = Angular Magma)
  // -------------------------------------------------------------------------
  const upperArmL = anchorMap.upperArmL?.bone || anchorMap.shoulderL?.bone || null;
  if (upperArmL) {
    const padL = new THREE.Group();
    padL.name = 'FireDemon_Pauldron_L';
    padL.position.set(0, armCenterYOffset * 0.96, 0);

    const r = p.pauldronWidth * 0.62;
    const capGeo = trackGeo(new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56));
    const cap = makeMesh(capGeo, obsidianMat, 'DemonPauldronLCap');
    cap.scale.set(1.18, 0.84, 1.20);
    cap.position.set(p.pauldronOutwardOffset * 0.26, r * 0.36, 0);
    cap.rotation.z = -0.44;
    padL.add(cap);

    const trimGeo = trackGeo(new THREE.TorusGeometry(r * 1.04, r * 0.09, 6, 14));
    const trim = makeMesh(trimGeo, agedIronMat, 'DemonPauldronLTrim');
    trim.rotation.x = Math.PI / 2;
    trim.rotation.y = -0.44;
    trim.position.set(p.pauldronOutwardOffset * 0.28, r * 0.26, 0);
    padL.add(trim);

    const magmaSeam = makeMesh(trimGeo, magmaMat, 'DemonPauldronLSeam', true);
    magmaSeam.scale.setScalar(0.84);
    magmaSeam.rotation.x = Math.PI / 2;
    magmaSeam.rotation.y = -0.44;
    magmaSeam.position.set(p.pauldronOutwardOffset * 0.24, r * 0.44, 0);
    padL.add(magmaSeam);

    for (let i = 0; i < 2; i++) {
      const sp = makeMesh(spikeGeo, volcanicRockMat, `DemonPauldronLSpike_${i}`);
      sp.scale.setScalar(1.20 - i * 0.22);
      sp.position.set(p.pauldronOutwardOffset * (0.28 + i * 0.16), r * (0.94 - i * 0.18), i === 0 ? 0.08 : -0.14);
      sp.rotation.set(i === 0 ? 0.16 : -0.28, 0, -0.36 - i * 0.24);
      padL.add(sp);
    }

    upperArmL.add(padL);
    armorGroups.push(padL);
  }

  const upperArmR = anchorMap.upperArmR?.bone || anchorMap.shoulderR?.bone || null;
  if (upperArmR) {
    const padR = new THREE.Group();
    padR.name = 'FireDemon_Pauldron_R';
    padR.position.set(0, armCenterYOffset * 0.95, 0);

    const r = p.pauldronWidth * 0.50;
    const plateGeo = trackGeo(new THREE.CylinderGeometry(r * 0.66, r * 1.12, r * 0.72, 6));
    const plate = makeMesh(plateGeo, obsidianMat, 'DemonPauldronRPlate');
    plate.position.set(-p.pauldronOutwardOffset * 0.22, r * 0.36, 0);
    plate.rotation.z = 0.48;
    padR.add(plate);

    const magmaRingGeo = trackGeo(new THREE.TorusGeometry(r * 0.88, r * 0.08, 6, 6));
    const magmaRing = makeMesh(magmaRingGeo, magmaMat, 'DemonPauldronRMagma', true);
    magmaRing.rotation.x = Math.PI / 2;
    magmaRing.rotation.y = 0.48;
    magmaRing.position.set(-p.pauldronOutwardOffset * 0.24, r * 0.22, 0);
    padR.add(magmaRing);

    for (let s = 0; s < 3; s++) {
      const sp = makeMesh(smallSpikeGeo, obsidianMat, `DemonPauldronRSpike_${s}`);
      sp.position.set(-p.pauldronOutwardOffset * (0.28 + s * 0.08), r * (0.70 - s * 0.06), (s - 1) * 0.13);
      sp.rotation.set((s - 1) * 0.24, 0, 0.46 + s * 0.14);
      padR.add(sp);
    }

    upperArmR.add(padR);
    armorGroups.push(padR);
  }

  // -------------------------------------------------------------------------
  // D. CINTURÓN VOLCÁNICO Y FALDÓN DE PLACAS (Hips Anchor)
  // -------------------------------------------------------------------------
  const hipsBone = anchorMap.hips?.bone || anchorMap.spine?.bone || chestBone;
  if (hipsBone) {
    const waistGroup = new THREE.Group();
    waistGroup.name = 'FireDemon_BeltAndTassets';
    waistGroup.position.set(0, hipsBeltY, 0);

    const beltGeo = trackGeo(new THREE.CylinderGeometry(0.54, 0.56, p.beltHeight * 1.12, 12));
    const belt = makeMesh(beltGeo, obsidianMat, 'DemonBelt');
    belt.scale.set(p.beltWidth * 1.06, 1, p.beltDepth * 1.06);
    waistGroup.add(belt);

    const buckleGeo = trackGeo(new THREE.OctahedronGeometry(p.beltHeight * 0.68, 0));
    const buckle = makeMesh(buckleGeo, magmaMat, 'DemonBeltMagmaBuckle', true);
    buckle.scale.set(1.15, 0.88, 0.46);
    buckle.position.set(0, 0, p.beltDepth * 0.56);
    waistGroup.add(buckle);

    const tassetGeo = trackGeo(new THREE.BoxGeometry(p.beltWidth * 0.30, p.beltHeight * 1.38, 0.08));
    for (const side of [-1, 1] as const) {
      const tasset = makeMesh(tassetGeo, darkMetalMat, side < 0 ? 'DemonTassetR' : 'DemonTassetL');
      tasset.position.set(side * p.beltWidth * 0.46, -p.beltHeight * 0.85, 0);
      tasset.rotation.z = side * 0.22;
      waistGroup.add(tasset);
    }

    hipsBone.add(waistGroup);
    armorGroups.push(waistGroup);
  }

  // -------------------------------------------------------------------------
  // E. BRAZALES PESADOS, GUANTELETES Y GARRAS (LowerArm L & R)
  // -------------------------------------------------------------------------
  const attachGauntlet = (bone: THREE.Bone | null, side: -1 | 1, label: string) => {
    if (!bone) return;
    const gg = new THREE.Group();
    gg.name = `FireDemon_Gauntlet_${label}`;
    const bracerGeo = trackGeo(new THREE.CylinderGeometry(0.125, 0.145, 0.26, 7));
    const bracer = makeMesh(bracerGeo, obsidianMat, `DemonBracer_${label}`);
    bracer.position.y = 0.09;
    gg.add(bracer);

    const seamGeo = trackGeo(new THREE.TorusGeometry(0.138, 0.020, 6, 10));
    const seam = makeMesh(seamGeo, magmaMat, `DemonBracerMagma_${label}`, true);
    seam.rotation.x = Math.PI / 2;
    seam.position.y = 0.14;
    gg.add(seam);

    const clawSpike = makeMesh(smallSpikeGeo, agedIronMat, `DemonGauntletSpike_${label}`);
    clawSpike.scale.setScalar(0.75);
    clawSpike.position.set(side * 0.12, 0.18, 0.06);
    clawSpike.rotation.z = side * -0.82;
    gg.add(clawSpike);

    bone.add(gg);
    armorGroups.push(gg);
  };
  attachGauntlet(anchorMap.lowerArmL?.bone || null, 1, 'L');
  attachGauntlet(anchorMap.lowerArmR?.bone || null, -1, 'R');

  // -------------------------------------------------------------------------
  // F. GREBAS VOLCÁNICAS Y RODILLERAS (LowerLeg bones)
  // -------------------------------------------------------------------------
  const lowerLegL = findBoneByNames(clone, ['lowerleg.l', 'lowerlegl', 'shin.l', 'calf.l', 'leg.l', 'upperleg.l']);
  const lowerLegR = findBoneByNames(clone, ['lowerleg.r', 'lowerlegr', 'shin.r', 'calf.r', 'leg.r', 'upperleg.r']);
  const attachGreave = (bone: THREE.Bone | null, label: string) => {
    if (!bone) return;
    const gr = new THREE.Group();
    gr.name = `FireDemon_Greave_${label}`;
    const shinGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.145, 0.26, 7));
    const shin = makeMesh(shinGeo, obsidianMat, `DemonGreaveShin_${label}`);
    shin.position.set(0, 0.10, 0.02);

    const kneeGeo = trackGeo(new THREE.OctahedronGeometry(0.095, 0));
    const knee = makeMesh(kneeGeo, agedIronMat, `DemonKneeCop_${label}`);
    knee.scale.set(1.0, 0.9, 0.72);
    knee.position.set(0, 0.22, 0.11);

    const crackGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.18, 0.04));
    const crack = makeMesh(crackGeo, magmaMat, `DemonGreaveMagma_${label}`, true);
    crack.position.set(0, 0.10, 0.13);

    gr.add(shin, knee, crack);
    bone.add(gr);
    armorGroups.push(gr);
  };
  attachGreave(lowerLegL, 'L');
  attachGreave(lowerLegR, 'R');

  // -------------------------------------------------------------------------
  // G. ESPADÓN INFERNAL LEGENDARIO (beveled obsidian blade, magma cracks & living flames)
  // -------------------------------------------------------------------------
  const swordHandBone =
    anchorMap.handSlotR?.bone ||
    anchorMap.handR?.bone ||
    anchorMap.wristR?.bone ||
    anchorMap.lowerArmR?.bone ||
    chestBone;

  const swordGroup = new THREE.Group();
  swordGroup.name = 'FireDemon_InfernalGreatsword';

  // Wrapped hilt & molten diamond pommel
  const gripGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.052, 0.46, 7));
  const grip = makeMesh(gripGeo, volcanicRockMat, 'InfernalSwordGrip');
  grip.position.y = -0.02;
  swordGroup.add(grip);

  const gripRingGeo = trackGeo(new THREE.TorusGeometry(0.052, 0.012, 5, 8));
  for (const ry of [-0.14, 0.0, 0.14]) {
    const gr = makeMesh(gripRingGeo, agedIronMat, 'InfernalGripRing');
    gr.rotation.x = Math.PI / 2;
    gr.position.y = ry;
    swordGroup.add(gr);
  }

  const pommelGeo = trackGeo(new THREE.OctahedronGeometry(0.105, 0));
  const pommel = makeMesh(pommelGeo, magmaMat, 'InfernalSwordPommel', true);
  pommel.position.y = -0.28;
  swordGroup.add(pommel);

  // Aggressive winged demonic crossguard with volcanic heart gem
  const guardCoreGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.14, 0.19));
  const guardCore = makeMesh(guardCoreGeo, agedIronMat, 'InfernalSwordGuard');
  guardCore.position.y = 0.23;
  swordGroup.add(guardCore);

  const guardGemGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0));
  const guardGem = makeMesh(guardGemGeo, swordCoreMat, 'InfernalGuardGem', true);
  guardGem.scale.set(0.92, 1.25, 1.15);
  guardGem.position.set(0, 0.24, 0);
  guardGem.renderOrder = 12;
  swordGroup.add(guardGem);

  const guardWingGeo = trackGeo(new THREE.ConeGeometry(0.085, 0.36, 5));
  for (const side of [-1, 1] as const) {
    const wing = makeMesh(guardWingGeo, obsidianMat, side < 0 ? 'InfernalGuardWingR' : 'InfernalGuardWingL');
    wing.position.set(side * 0.38, 0.34, 0);
    wing.rotation.z = side * -0.68;
    swordGroup.add(wing);

    const spur = makeMesh(smallSpikeGeo, magmaMat, side < 0 ? 'InfernalGuardSpurR' : 'InfernalGuardSpurL', true);
    spur.scale.setScalar(0.85);
    spur.position.set(side * 0.28, 0.14, 0);
    spur.rotation.z = side * -2.2;
    swordGroup.add(spur);
  }

  // Sculpted broad heavy volcanic blade using ExtrudeGeometry for legendary silhouette
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.19, 0.28);
  bladeShape.lineTo(0.19, 0.28);
  bladeShape.lineTo(0.24, 0.62); // wide aggressive flare
  bladeShape.lineTo(0.19, 0.72); // serrated notch
  bladeShape.lineTo(0.25, 1.18);
  bladeShape.lineTo(0.20, 1.28); // second demonic barb
  bladeShape.lineTo(0.24, 1.66);
  bladeShape.lineTo(0.0, 2.24);  // menacing tapered tip
  bladeShape.lineTo(-0.24, 1.66);
  bladeShape.lineTo(-0.20, 1.28);
  bladeShape.lineTo(-0.25, 1.18);
  bladeShape.lineTo(-0.19, 0.72);
  bladeShape.lineTo(-0.24, 0.62);
  bladeShape.closePath();

  const bladeGeo = trackGeo(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.022,
      bevelSegments: 2
    })
  );
  bladeGeo.translate(0, 0, -0.0275);
  const bladeMesh = makeMesh(bladeGeo, obsidianMat, 'InfernalSwordBlade');
  swordGroup.add(bladeMesh);

  // Incandescent magma edges following blade flanks
  const edgeStripGeo = trackGeo(new THREE.BoxGeometry(0.052, 1.38, 0.068));
  for (const side of [-1, 1] as const) {
    const edge = makeMesh(edgeStripGeo, magmaMat, side < 0 ? 'InfernalBladeEdgeR' : 'InfernalBladeEdgeL', true);
    edge.position.set(side * 0.215, 1.02, 0);
    edge.rotation.z = side * -0.02;
    swordGroup.add(edge);
  }

  // Diagonal molten magma cracks slicing across the obsidian blade
  const crackData = [
    { x: -0.02, y: 0.66, rz: 0.58, len: 0.34 },
    { x: 0.03, y: 1.02, rz: -0.62, len: 0.38 },
    { x: -0.02, y: 1.36, rz: 0.52, len: 0.34 },
    { x: 0.02, y: 1.68, rz: -0.45, len: 0.26 }
  ];
  const diagCrackGeo = trackGeo(new THREE.BoxGeometry(0.036, 1.0, 0.118));
  for (let i = 0; i < crackData.length; i++) {
    const cd = crackData[i];
    const cm = makeMesh(diagCrackGeo, magmaMat, `InfernalBladeCrack_${i}`, true);
    cm.scale.y = cd.len;
    cm.position.set(cd.x, cd.y, 0);
    cm.rotation.z = cd.rz;
    cm.renderOrder = 11;
    swordGroup.add(cm);
  }

  // Central pulsing incandescent core vein running up to the tip
  const coreVeinGeo = trackGeo(new THREE.BoxGeometry(0.088, 1.54, 0.12));
  const coreVein = makeMesh(coreVeinGeo, swordCoreMat, 'fire_demon_sword_core', true);
  coreVein.position.y = 1.12;
  coreVein.renderOrder = 12;
  swordGroup.add(coreVein);

  // Dynamic 3D flame tongues clinging directly along the blade edges
  const bladeFlames: FireDemonFxHandles['bladeFlames'] = [];
  const flamePlacements = [
    { x: 0.24, y: 0.58, rz: -0.35, s: 0.88 },
    { x: -0.24, y: 0.82, rz: 0.38, s: 0.96 },
    { x: 0.25, y: 1.14, rz: -0.30, s: 1.08 },
    { x: -0.24, y: 1.42, rz: 0.34, s: 0.94 },
    { x: 0.22, y: 1.68, rz: -0.26, s: 0.85 },
    { x: 0.0, y: 2.02, rz: 0.0, s: 1.24 } // roaring crown flame at blade tip
  ];
  for (let i = 0; i < flamePlacements.length; i++) {
    const fp = flamePlacements[i];
    const fg = new THREE.Group();
    fg.name = `fire_demon_blade_flame_${i}`;
    fg.position.set(fp.x, fp.y, 0);
    fg.rotation.z = fp.rz;

    const outer = makeMesh(flameConeGeo, flameOuterMat, `BladeFlameOuter_${i}`, true);
    outer.scale.set(fp.s * 0.95, fp.s * 1.15, fp.s * 0.60);
    outer.renderOrder = 14;

    const inner = makeMesh(flameConeGeo, flameInnerMat, `BladeFlameInner_${i}`, true);
    inner.scale.set(fp.s * 0.52, fp.s * 0.80, fp.s * 0.42);
    inner.position.y = 0.02;
    inner.renderOrder = 15;

    fg.add(outer, inner);
    swordGroup.add(fg);
    bladeFlames.push({
      group: fg,
      baseScaleX: 1,
      baseScaleY: 1,
      baseScaleZ: 1,
      baseRotZ: fp.rz,
      phase: i * 1.37
    });
  }

  // World-space anchor near blade tip for ember particle emission
  const swordTipAnchor = new THREE.Object3D();
  swordTipAnchor.name = 'FireDemon_SwordTipAnchor';
  swordTipAnchor.position.set(0, 1.85, 0);
  swordGroup.add(swordTipAnchor);

  // Orient greatsword naturally in handslot.r
  swordGroup.position.set(0, 0.06, 0.08);
  swordGroup.rotation.set(Math.PI * 0.42, 0, -0.06);

  if (swordHandBone) {
    swordHandBone.add(swordGroup);
  } else {
    clone.add(swordGroup);
  }
  armorGroups.push(swordGroup);

  // Apply unified WorldStyle while preserving obsidian colors, PBR contrast, and magma glow
  applyWorldStyle(clone, team, { force: true });

  const fxHandles: FireDemonFxHandles = {
    swordCoreMat,
    chestCoreMat,
    magmaMat,
    flameOuterMat,
    flameInnerMat,
    bladeFlames,
    capeSegments,
    capeFlames,
    swordTipAnchor,
    capeTipAnchor,
    emberAccum: 0,
    specialChargedSoundPlayed: false
  };

  return {
    rightWeaponObject: swordGroup,
    rightHandBone: swordHandBone || null,
    materials,
    geometries,
    armorGroups,
    anchorMap,
    proportions: p,
    swordCoreMat,
    chestCoreMat,
    fxHandles,
    demonArms: {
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
