import * as THREE from 'three';
import {
  computeKayKitArmorProportions,
  inspectKayKitBoneHierarchy,
  type KayKitArmorProportions,
  type KayKitBoneAnchorMap,
  type KayKitCharacterMeasurement
} from './kaykitHelpers';
import { applyWorldStyle } from './worldStyle';

export interface RockGolemFxHandles {
  amberCrackMat: THREE.MeshStandardMaterial;
  amberCoreMat: THREE.MeshStandardMaterial;
  amberEyeMat: THREE.MeshStandardMaterial;
  teamRuneMat: THREE.MeshStandardMaterial;
  chestCoreMesh: THREE.Mesh;
  hammerCoreMesh: THREE.Mesh;
  hammerHeadAnchor: THREE.Object3D;
  hammerGroup: THREE.Object3D;
  footLAnchor: THREE.Object3D;
  footRAnchor: THREE.Object3D;
  legBones: {
    upperLegL: THREE.Bone | null;
    lowerLegL: THREE.Bone | null;
    footL: THREE.Bone | null;
    upperLegR: THREE.Bone | null;
    lowerLegR: THREE.Bone | null;
    footR: THREE.Bone | null;
    hips: THREE.Bone | null;
  };
  baseHitFlashTimer: number;
  lastStepHalf: number;
}

export interface RockGolemEquipmentResult {
  rightWeaponObject: THREE.Object3D;
  rightHandBone: THREE.Bone | null;
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  armorGroups: THREE.Group[];
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>;
  proportions: KayKitArmorProportions;
  fxHandles: RockGolemFxHandles;
  golemArms: {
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

export interface RockGolemAttackPose {
  hipsPitch: number;
  hipsYaw: number;
  hipsBobY: number;
  upperLegFlex: number;
  lowerLegFlex: number;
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
  coreBoost: number;
}

export interface RockGolemWalkPose {
  hipsPitch: number;
  hipsRollZ: number;
  hipsYawY: number;
  hipsBobY: number;
  upperLegLPitch: number;
  lowerLegLPitch: number;
  footLPitch: number;
  upperLegRPitch: number;
  lowerLegRPitch: number;
  footRPitch: number;
  legSpreadZ: number;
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
  armLX: number;
  armLY: number;
  armLZ: number;
  forearmLX: number;
  rigPitchX: number;
  rigRollZ: number;
  rigBobY: number;
}

export interface RockGolemDeathPose {
  hipsPitch: number;
  hipsDropY: number;
  chestPitch: number;
  chestRoll: number;
  upperLegLPitch: number;
  lowerLegLPitch: number;
  upperLegRPitch: number;
  lowerLegRPitch: number;
  armRX: number;
  armRZ: number;
  armLX: number;
  armLZ: number;
  hammerTiltX: number;
  hammerTiltZ: number;
  hammerDropY: number;
  coreFade: number;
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
 * Full-body multi-phase colossal hammer slam for Gólem de Piedra:
 * - 0.00 -> 0.14: Crouch & Load — knees flex, hips settle, weight shifts back.
 * - 0.14 -> 0.36: Twist & Hoist — torso rotates open, hammer lifts high behind right shoulder.
 * - 0.36 -> 0.60: Explosive Downward Slam — body lunges forward, torso twists hard, impact lands at p = 0.60 (exact match to combat hitThreshold).
 * - 0.60 -> 0.74: Impact Recoil — knees absorb shock, amber core surges bright.
 * - 0.74 -> 1.00: Weighted Recovery — deliberate heave back to forward-leaning beast guard.
 */
export function computeRockGolemAttackPose(attackProgress: number): RockGolemAttackPose {
  const p = clamp01(attackProgress);

  if (p < 0.14) {
    // Beat 1: Plant & Crouch
    const e = smoothstep01(p / 0.14);
    return {
      hipsPitch: lerp(-0.04, 0.08, e),
      hipsYaw: lerp(0, -0.14, e),
      hipsBobY: lerp(0, -0.025, e),
      upperLegFlex: lerp(0, -0.22, e),
      lowerLegFlex: lerp(0, 0.36, e),
      chestPitch: lerp(0.14, 0.06, e),
      chestYaw: lerp(0, -0.24, e),
      chestRoll: lerp(0, -0.05, e),
      headPitch: lerp(-0.06, 0.04, e),
      headYaw: lerp(0, 0.14, e),
      armRX: lerp(-0.20, -0.58, e),
      armRY: lerp(0.08, -0.10, e),
      armRZ: lerp(0.34, 0.38, e),
      forearmRX: lerp(-0.28, -0.44, e),
      wristRX: lerp(0.06, -0.12, e),
      wristRZ: lerp(0, -0.04, e),
      armLX: lerp(-0.14, 0.06, e),
      armLY: lerp(0.08, 0.18, e),
      armLZ: lerp(-0.32, -0.38, e),
      forearmLX: lerp(-0.34, -0.46, e),
      rigPitchX: lerp(0.04, 0.02, e),
      rigYawY: lerp(0, -0.10, e),
      rigRollZ: lerp(0, -0.04, e),
      rigBobY: lerp(0, -0.045, e),
      rigLungeZ: lerp(0, -0.05, e),
      coreBoost: lerp(0.15, 0.42, e)
    };
  }

  if (p < 0.36) {
    // Beat 2: Twist & Overhead Hoist
    const e = smoothstep01((p - 0.14) / 0.22);
    return {
      hipsPitch: lerp(0.08, -0.06, e),
      hipsYaw: lerp(-0.14, -0.26, e),
      hipsBobY: lerp(-0.025, 0.015, e),
      upperLegFlex: lerp(-0.22, -0.14, e),
      lowerLegFlex: lerp(0.36, 0.24, e),
      chestPitch: lerp(0.06, -0.24, e),
      chestYaw: lerp(-0.24, -0.54, e),
      chestRoll: lerp(-0.05, -0.11, e),
      headPitch: lerp(0.04, 0.16, e),
      headYaw: lerp(0.14, 0.30, e),
      armRX: lerp(-0.58, -1.92, e),
      armRY: lerp(-0.10, -0.24, e),
      armRZ: lerp(0.38, 0.36, e),
      forearmRX: lerp(-0.44, -0.62, e),
      wristRX: lerp(-0.12, -0.28, e),
      wristRZ: lerp(-0.04, -0.08, e),
      armLX: lerp(0.06, -0.46, e),
      armLY: lerp(0.18, 0.34, e),
      armLZ: lerp(-0.38, -0.50, e),
      forearmLX: lerp(-0.46, -0.52, e),
      rigPitchX: lerp(0.02, -0.12, e),
      rigYawY: lerp(-0.10, -0.22, e),
      rigRollZ: lerp(-0.04, -0.06, e),
      rigBobY: lerp(-0.045, 0.02, e),
      rigLungeZ: lerp(-0.05, -0.08, e),
      coreBoost: lerp(0.42, 0.88, e)
    };
  }

  if (p < 0.60) {
    // Beat 3: Explosive Full-Body Hammer Crash (Impact at p = 0.60)
    const raw = (p - 0.36) / 0.24;
    const e = raw * raw * (1.85 - 0.85 * raw);
    return {
      hipsPitch: lerp(-0.06, 0.14, e),
      hipsYaw: lerp(-0.26, 0.18, e),
      hipsBobY: lerp(0.015, -0.055, e),
      upperLegFlex: lerp(-0.14, -0.32, e),
      lowerLegFlex: lerp(0.24, 0.52, e),
      chestPitch: lerp(-0.24, 0.46, e),
      chestYaw: lerp(-0.54, 0.32, e),
      chestRoll: lerp(-0.11, 0.10, e),
      headPitch: lerp(0.16, -0.20, e),
      headYaw: lerp(0.30, -0.16, e),
      armRX: lerp(-1.92, 0.58, e),
      armRY: lerp(-0.24, 0.28, e),
      armRZ: lerp(0.36, 0.04, e),
      forearmRX: lerp(-0.62, -0.12, e),
      wristRX: lerp(-0.28, 0.38, e),
      wristRZ: lerp(-0.08, 0.06, e),
      armLX: lerp(-0.46, 0.36, e),
      armLY: lerp(0.34, -0.24, e),
      armLZ: lerp(-0.50, -0.34, e),
      forearmLX: lerp(-0.52, -0.24, e),
      rigPitchX: lerp(-0.12, 0.24, e),
      rigYawY: lerp(-0.22, 0.16, e),
      rigRollZ: lerp(-0.06, 0.07, e),
      rigBobY: lerp(0.02, -0.10, e) + Math.sin(raw * Math.PI) * 0.03,
      rigLungeZ: lerp(-0.08, 0.20, e),
      coreBoost: lerp(0.88, 1.42, e)
    };
  }

  if (p < 0.74) {
    // Beat 4: Heavy Ground Quake Recoil
    const e = smoothstep01((p - 0.60) / 0.14);
    const bounce = Math.sin(e * Math.PI);
    return {
      hipsPitch: lerp(0.14, 0.10, e),
      hipsYaw: lerp(0.18, 0.12, e),
      hipsBobY: lerp(-0.055, -0.04, e) - bounce * 0.015,
      upperLegFlex: lerp(-0.32, -0.24, e),
      lowerLegFlex: lerp(0.52, 0.40, e),
      chestPitch: lerp(0.46, 0.38, e) - bounce * 0.06,
      chestYaw: lerp(0.32, 0.22, e),
      chestRoll: lerp(0.10, 0.07, e),
      headPitch: lerp(-0.20, -0.14, e),
      headYaw: lerp(-0.16, -0.10, e),
      armRX: lerp(0.58, 0.40, e) - bounce * 0.12,
      armRY: lerp(0.28, 0.22, e),
      armRZ: lerp(0.04, 0.12, e),
      forearmRX: lerp(-0.12, -0.20, e),
      wristRX: lerp(0.38, 0.22, e),
      wristRZ: lerp(0.06, 0.02, e),
      armLX: lerp(0.36, 0.24, e),
      armLY: lerp(-0.24, -0.14, e),
      armLZ: lerp(-0.34, -0.32, e),
      forearmLX: lerp(-0.24, -0.28, e),
      rigPitchX: lerp(0.24, 0.18, e),
      rigYawY: lerp(0.16, 0.11, e),
      rigRollZ: lerp(0.07, 0.04, e),
      rigBobY: lerp(-0.10, -0.07, e) + bounce * 0.02,
      rigLungeZ: lerp(0.20, 0.15, e),
      coreBoost: lerp(1.42, 0.72, e)
    };
  }

  // Beat 5: Deliberate Weighted Balance Recovery
  const e = smoothstep01((p - 0.74) / 0.26);
  return {
    hipsPitch: lerp(0.10, -0.04, e),
    hipsYaw: lerp(0.12, 0, e),
    hipsBobY: lerp(-0.04, 0, e),
    upperLegFlex: lerp(-0.24, 0, e),
    lowerLegFlex: lerp(0.40, 0, e),
    chestPitch: lerp(0.38, 0.14, e),
    chestYaw: lerp(0.22, 0, e),
    chestRoll: lerp(0.07, 0, e),
    headPitch: lerp(-0.14, -0.06, e),
    headYaw: lerp(-0.10, 0, e),
    armRX: lerp(0.40, -0.20, e),
    armRY: lerp(0.22, 0.08, e),
    armRZ: lerp(0.12, 0.34, e),
    forearmRX: lerp(-0.20, -0.28, e),
    wristRX: lerp(0.22, 0.06, e),
    wristRZ: lerp(0.02, 0, e),
    armLX: lerp(0.24, -0.14, e),
    armLY: lerp(-0.14, 0.08, e),
    armLZ: lerp(-0.32, -0.32, e),
    forearmLX: lerp(-0.28, -0.34, e),
    rigPitchX: lerp(0.18, 0.04, e),
    rigYawY: lerp(0.11, 0, e),
    rigRollZ: lerp(0.04, 0, e),
    rigBobY: lerp(-0.07, 0, e),
    rigLungeZ: lerp(0.15, 0, e),
    coreBoost: lerp(0.72, 0.15, e)
  };
}

/**
 * Heavy lumbering monster march synced with Walking_A:
 * - Drives hip weight-shift & roll, knee flexion on the lifted leg, clear leg spread,
 *   forward-leaning upper torso counter-twist, reactive shoulders, free left fist swing,
 *   and weighted hammer inertia lag.
 */
export function computeRockGolemWalkPose(
  walkPhase: number,
  isMoving: boolean
): RockGolemWalkPose {
  if (!isMoving) {
    const breath = Math.sin(walkPhase * 1.25);
    return {
      hipsPitch: -0.04,
      hipsRollZ: 0,
      hipsYawY: 0,
      hipsBobY: breath * 0.008,
      upperLegLPitch: -0.08,
      lowerLegLPitch: 0.14,
      footLPitch: -0.04,
      upperLegRPitch: -0.06,
      lowerLegRPitch: 0.12,
      footRPitch: -0.04,
      legSpreadZ: 0.08,
      chestPitch: 0.15 + breath * 0.018,
      chestYaw: 0,
      chestRoll: 0,
      headPitch: -0.08 - breath * 0.015,
      headYaw: 0,
      armRX: -0.20 + breath * 0.025,
      armRY: 0.08,
      armRZ: 0.34,
      forearmRX: -0.30,
      wristRX: 0.06,
      armLX: -0.14 - breath * 0.025,
      armLY: 0.08,
      armLZ: -0.32,
      forearmLX: -0.34,
      rigPitchX: 0.03,
      rigRollZ: 0,
      rigBobY: breath * 0.01
    };
  }

  const sway = Math.sin(walkPhase);
  const strideCos = Math.cos(walkPhase);
  const stomp = Math.abs(sway);
  // In Walking_A (duration 1.067s), phase = pi/2 (sway=+1) lifts RIGHT leg forward; phase = 3pi/2 (sway=-1) lifts LEFT leg forward
  const rightSwing = Math.max(0, sway);
  const leftSwing = Math.max(0, -sway);

  return {
    hipsPitch: -0.05 + (1 - stomp) * 0.04,
    hipsRollZ: -sway * 0.085,
    hipsYawY: sway * 0.10,
    hipsBobY: -stomp * 0.022,
    // Expressive additive leg stride & knee bend synced cleanly to Walking_A
    upperLegLPitch: -0.06 + sway * 0.18,
    lowerLegLPitch: 0.12 + leftSwing * 0.30,
    footLPitch: -0.05 - leftSwing * 0.12,
    upperLegRPitch: -0.06 - sway * 0.18,
    lowerLegRPitch: 0.12 + rightSwing * 0.30,
    footRPitch: -0.05 - rightSwing * 0.12,
    legSpreadZ: 0.095,
    // Forward-leaning beast chest counter-twisting smoothly against the hips
    chestPitch: 0.17 + stomp * 0.045,
    chestYaw: -sway * 0.14,
    chestRoll: sway * 0.070,
    headPitch: -0.10,
    headYaw: sway * 0.06,
    // Right hammer arm carries heavy weapon with weight & wrist lag; left fist counter-swings freely
    armRX: -0.22 + sway * 0.20,
    armRY: 0.10 - sway * 0.06,
    armRZ: 0.36 + stomp * 0.04,
    forearmRX: -0.34 - rightSwing * 0.12,
    wristRX: 0.08 + strideCos * 0.11,
    armLX: -0.16 - sway * 0.32,
    armLY: 0.08 + sway * 0.08,
    armLZ: -0.34 - stomp * 0.03,
    forearmLX: -0.36 - leftSwing * 0.20,
    rigPitchX: 0.045,
    rigRollZ: -sway * 0.050,
    rigBobY: -stomp * 0.026
  };
}

/**
 * Heavy stone collapse pose for death: knees buckle, torso crashes forward,
 * hammer drops/tilts down beside the fallen body, amber energy dims out.
 */
export function computeRockGolemDeathPose(deathProgress: number): RockGolemDeathPose {
  const p = clamp01(deathProgress);
  const buckle = smoothstep01(p / 0.42);
  const crash = smoothstep01((p - 0.18) / 0.56);
  return {
    hipsPitch: lerp(0, 0.34, crash),
    hipsDropY: lerp(0, -0.58, crash),
    chestPitch: lerp(0, 0.78, crash),
    chestRoll: lerp(0, 0.14, crash),
    upperLegLPitch: lerp(0, -0.78, buckle),
    lowerLegLPitch: lerp(0, 1.38, buckle),
    upperLegRPitch: lerp(0, -0.62, buckle),
    lowerLegRPitch: lerp(0, 1.24, buckle),
    armRX: lerp(-0.18, 0.55, crash),
    armRZ: lerp(0.32, 0.58, crash),
    armLX: lerp(-0.12, 0.48, crash),
    armLZ: lerp(-0.30, -0.52, crash),
    hammerTiltX: lerp(0, 0.85, crash),
    hammerTiltZ: lerp(0, -0.42, crash),
    hammerDropY: lerp(0, -0.18, crash),
    coreFade: 1 - smoothstep01((p - 0.25) / 0.65)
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

function measureGuardBodyMetrics(
  clone: THREE.Object3D,
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>
): {
  measurements: KayKitCharacterMeasurement;
  proportions: KayKitArmorProportions;
  headCenter: THREE.Vector3;
  headSize: THREE.Vector3;
  chestCenterY: number;
  cloneMinY: number;
} {
  clone.updateMatrixWorld(true);
  const allMeshes: THREE.Mesh[] = [];
  const headMeshes: THREE.Mesh[] = [];
  const torsoMeshes: THREE.Mesh[] = [];

  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      const nl = (m.name || '').toLowerCase();
      if (!m.visible) return;
      if (nl.includes('helmet') || nl.includes('cape') || nl.includes('cloak') || nl.includes('axe') || nl.includes('shield')) {
        return;
      }
      allMeshes.push(m);
      if (nl.includes('head') || nl.includes('skull') || nl.includes('jaw')) {
        headMeshes.push(m);
      } else if (nl.includes('body') || nl.includes('rib') || nl.includes('chest') || nl.includes('torso')) {
        torsoMeshes.push(m);
      }
    }
  });

  const measureInBoneSpace = (meshes: THREE.Mesh[], targetObj: THREE.Object3D): THREE.Box3 | null => {
    if (meshes.length === 0) return null;
    targetObj.updateMatrixWorld(true);
    const invTarget = new THREE.Matrix4().copy(targetObj.matrixWorld).invert();
    const mat = new THREE.Matrix4();
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    let hasAny = false;
    for (const mesh of meshes) {
      const posAttr = mesh.geometry?.attributes?.position;
      if (!posAttr) continue;
      mesh.updateMatrixWorld(true);
      mat.multiplyMatrices(invTarget, mesh.matrixWorld);
      for (let i = 0; i < posAttr.count; i++) {
        v.fromBufferAttribute(posAttr, i).applyMatrix4(mat);
        box.expandByPoint(v);
        hasAny = true;
      }
    }
    return hasAny ? box : null;
  };

  const fullBox = measureInBoneSpace(allMeshes, clone);
  const fullSize = new THREE.Vector3();
  if (fullBox) fullBox.getSize(fullSize);
  const totalHeight = fullSize.y > 0.25 ? fullSize.y : 2.18;
  const cloneMinY = fullBox ? fullBox.min.y : 0;

  const headBone = anchorMap.head?.bone || anchorMap.chest?.bone || clone;
  const headBox = measureInBoneSpace(headMeshes, headBone);
  const headSize = new THREE.Vector3(0.68, 0.72, 0.74);
  const headCenter = new THREE.Vector3(0, 0.44, 0);
  if (headBox) {
    headBox.getSize(headSize);
    headBox.getCenter(headCenter);
  }

  const chestBone = anchorMap.chest?.bone || anchorMap.spine?.bone || clone;
  const torsoBox = measureInBoneSpace(torsoMeshes.length > 0 ? torsoMeshes : allMeshes, chestBone);
  const torsoSize = new THREE.Vector3(0.84, 0.92, 0.72);
  const torsoCenter = new THREE.Vector3(0, -0.10, 0);
  if (torsoBox) {
    torsoBox.getSize(torsoSize);
    torsoBox.getCenter(torsoCenter);
  }

  let shoulderSpan = 0.56;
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
    waistWidth: torsoSize.x * 0.96,
    armRadius: 0.14
  };
  const proportions = computeKayKitArmorProportions(measurements);
  const chestCenterY = Math.max(0.02, Math.min(0.24, torsoBox ? torsoCenter.y + torsoSize.y * 0.16 : 0.12));

  return {
    measurements,
    proportions,
    headCenter,
    headSize,
    chestCenterY,
    cloneMinY
  };
}

/**
 * Organic sculpted polyhedral rock mass: starts from a low-poly icosahedron (mobile-friendly)
 * and applies vertical taper, muscular bulge, and chiseled faceted displacement — zero boxy cubes.
 */
function createOrganicRockMass(
  rx: number,
  ry: number,
  rz: number,
  seed: number,
  options?: {
    taperTop?: number;
    taperBot?: number;
    frontBulge?: number;
    irregularity?: number;
    detail?: 0 | 1;
  }
): THREE.BufferGeometry {
  const detail = options?.detail ?? 1;
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const taperTop = options?.taperTop ?? 1.0;
  const taperBot = options?.taperBot ?? 1.0;
  const frontBulge = options?.frontBulge ?? 0.0;
  const irreg = options?.irregularity ?? 0.15;

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const yn = v.y; // -1 .. 1
    const t = yn * 0.5 + 0.5;
    const taper = lerp(taperBot, taperTop, t);
    // Subtle organic facet ripple
    const n1 = Math.sin(v.x * 4.7 + v.y * 5.9 + seed * 2.13);
    const n2 = Math.cos(v.z * 5.3 - v.y * 4.1 + seed * 3.79);
    const disp = 1 + (n1 * 0.55 + n2 * 0.45) * irreg;
    const zOffset = v.z > 0 ? frontBulge * Math.sin(t * Math.PI) : 0;

    v.set(
      v.x * rx * taper * disp,
      v.y * ry * (1 + (n2 - n1) * irreg * 0.25),
      (v.z * rz * taper + zOffset) * disp
    );
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tapered faceted stone plate / limb segment (7-sided chiseled prism with independent
 * top/bottom X & Z widths + organic rock bevel displacement, never a uniform cylinder or rectangle).
 */
function createTaperedStonePlate(
  topWidth: number,
  botWidth: number,
  height: number,
  topDepth: number,
  botDepth: number,
  seed: number,
  irregularity = 0.11
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(1, 1, height, 7, 2);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const halfH = Math.max(1e-4, height * 0.5);

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = clamp01(v.y / (2 * halfH) + 0.5);
    const wx = lerp(botWidth * 0.5, topWidth * 0.5, t);
    const dz = lerp(botDepth * 0.5, topDepth * 0.5, t);
    const n1 = Math.sin(v.x * 5.1 + t * 6.4 + seed * 1.97);
    const n2 = Math.cos(v.z * 4.9 - t * 5.2 + seed * 3.41);
    const f = 1 + (n1 * 0.55 + n2 * 0.45) * irregularity;

    v.set(v.x * wx * f, v.y, v.z * dz * f);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Jagged organic rock outcrop / horn spire.
 */
function createCraggySpire(
  radius: number,
  height: number,
  seed: number,
  leanX = 0,
  leanZ = 0
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 6, 2);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const halfH = Math.max(1e-4, height * 0.5);

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = clamp01(v.y / (2 * halfH) + 0.5);
    const n1 = Math.sin(v.x * 6.3 + v.z * 5.7 + seed * 2.51);
    const f = 1 + n1 * 0.16 * (1 - t * 0.4);
    v.set(
      v.x * f + leanX * t * t,
      v.y,
      v.z * f + leanZ * t * t
    );
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an independent, muscular, organic fantasy **Gólem de Piedra** on a cloned
 * `skeleton_warrior` rig:
 * - Never modifies Guardián (`skeleton_warrior`) or Demonio de Fuego (`fire_demon`).
 * - Sculpted V-tapered upper torso -> narrow segmented stone abdomen -> distinct compact pelvis.
 * - Asymmetric irregular rock shoulders, articulated muscular arms with fingers, exposed separated
 *   thighs/knees/calves/ankles/3-toed stone feet, glowing amber chest crater core & fissures,
 *   and a raw chiseled colossal stone hammer.
 */
export function attachRockGolemEquipment(
  clone: THREE.Object3D,
  team: 'blue' | 'red',
  options?: { castShadow?: boolean }
): RockGolemEquipmentResult {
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

  // 1. Inspect hierarchy & measure Guard bounds BEFORE hiding base skeleton meshes
  const anchorMap = inspectKayKitBoneHierarchy<THREE.Bone>(clone);
  const {
    proportions: p,
    headCenter,
    headSize,
    chestCenterY,
    cloneMinY
  } = measureGuardBodyMetrics(clone, anchorMap);

  // Hide original thin skeleton meshes ONLY on this clone while preserving all real bones
  clone.traverse((child) => {
    if ((child as THREE.Mesh).isMesh || (child as THREE.SkinnedMesh).isSkinnedMesh) {
      child.visible = false;
    }
  });

  // 2. Natural Grey/Slate Stone Palette + Deep Joint Charcoal + Warm Amber Energy
  const darkBasaltMat = trackStdMat({
    color: 0x3b4250,
    roughness: 0.91,
    metalness: 0.04,
    flatShading: true,
    emissive: 0x15110d,
    emissiveIntensity: 0.12,
    preserveOriginalEmissive: false
  });
  const slateRockMat = trackStdMat({
    color: 0x586375,
    roughness: 0.86,
    metalness: 0.05,
    flatShading: true,
    emissive: 0x19140e,
    emissiveIntensity: 0.10,
    preserveOriginalEmissive: false
  });
  const weatheredLightStoneMat = trackStdMat({
    color: 0x707c8f,
    roughness: 0.84,
    metalness: 0.05,
    flatShading: true,
    emissive: 0x18130e,
    emissiveIntensity: 0.08,
    preserveOriginalEmissive: false
  });
  const jointCoreMat = trackStdMat({
    color: 0x1c2029,
    roughness: 0.95,
    metalness: 0.02,
    flatShading: true,
    emissive: 0x0d0904,
    emissiveIntensity: 0.10,
    preserveOriginalEmissive: false
  });
  const haftWoodMat = trackStdMat({
    color: 0x422f23,
    roughness: 0.90,
    metalness: 0.04,
    flatShading: true,
    emissive: 0x140b05,
    emissiveIntensity: 0.08,
    preserveOriginalEmissive: false
  });
  const amberCrackMat = trackStdMat({
    color: 0xff922b,
    roughness: 0.26,
    metalness: 0.06,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.08,
    preserveOriginalEmissive: true
  });
  const amberCoreMat = trackStdMat({
    color: 0xffd166,
    roughness: 0.18,
    metalness: 0.06,
    emissive: 0xff7b00,
    emissiveIntensity: 1.38,
    preserveOriginalEmissive: true
  });
  const amberEyeMat = trackStdMat({
    color: 0xffe082,
    roughness: 0.16,
    metalness: 0.05,
    emissive: 0xff9100,
    emissiveIntensity: 1.44,
    preserveOriginalEmissive: true
  });
  const teamRuneMat = trackStdMat({
    color: team === 'blue' ? 0x38bdf8 : 0xf87171,
    roughness: 0.25,
    metalness: 0.08,
    emissive: team === 'blue' ? 0x0284c7 : 0xdc2626,
    emissiveIntensity: 0.95,
    preserveOriginalEmissive: true
  });

  // 3. Resolve exact arm & leg bone chains
  const hipsBone = anchorMap.hips?.bone || anchorMap.root?.bone || null;
  const spineBone = anchorMap.spine?.bone || hipsBone;
  const chestBone = anchorMap.chest?.bone || spineBone || hipsBone;
  const headBone = anchorMap.head?.bone || chestBone;
  const upperArmL = anchorMap.upperArmL?.bone || anchorMap.shoulderL?.bone || null;
  const lowerArmL = anchorMap.lowerArmL?.bone || null;
  const wristL = anchorMap.handSlotL?.bone || anchorMap.handL?.bone || anchorMap.wristL?.bone || null;
  const upperArmR = anchorMap.upperArmR?.bone || anchorMap.shoulderR?.bone || null;
  const lowerArmR = anchorMap.lowerArmR?.bone || null;
  const wristR = anchorMap.handSlotR?.bone || anchorMap.handR?.bone || anchorMap.wristR?.bone || null;

  const upperLegL = findBoneByNames(clone, ['upperleg.l', 'upperlegl', 'thigh.l', 'thighl', 'leg.l']);
  const lowerLegL = findBoneByNames(clone, ['lowerleg.l', 'lowerlegl', 'shin.l', 'calf.l', 'knee.l']);
  const footL = findBoneByNames(clone, ['foot.l', 'footl', 'ankle.l', 'toes.l']);
  const upperLegR = findBoneByNames(clone, ['upperleg.r', 'upperlegr', 'thigh.r', 'thighr', 'leg.r']);
  const lowerLegR = findBoneByNames(clone, ['lowerleg.r', 'lowerlegr', 'shin.r', 'calf.r', 'knee.r']);
  const footR = findBoneByNames(clone, ['foot.r', 'footr', 'ankle.r', 'toes.r']);

  const getBoneSegmentVec = (parentBone: THREE.Bone, childBone: THREE.Bone | null, fallbackVec: THREE.Vector3): THREE.Vector3 => {
    if (!childBone || childBone === parentBone) return fallbackVec.clone();
    clone.updateMatrixWorld(true);
    const wp = new THREE.Vector3();
    childBone.getWorldPosition(wp);
    parentBone.worldToLocal(wp);
    if (wp.lengthSq() < 1e-4) return fallbackVec.clone();
    return wp;
  };

  const UP_Y = new THREE.Vector3(0, 1, 0);

  // -------------------------------------------------------------------------
  // A. V-TAPERED MUSCULAR UPPER TORSO + CRATERED AMBER CORE + DORSAL PLATES
  // -------------------------------------------------------------------------
  let chestCoreMesh!: THREE.Mesh;
  if (chestBone) {
    const chestGroup = new THREE.Group();
    chestGroup.name = 'RockGolem_Torso';
    // Raised slightly and pitched subtly forward for a menacing muscular monster posture
    chestGroup.position.set(0, chestCenterY * 0.92 + 0.08, 0.03);
    chestGroup.rotation.x = 0.08;

    const cw = Math.max(0.92, p.cuirassWidth * 1.12);
    const ch = Math.max(0.56, p.cuirassHeight * 0.68);
    const cd = Math.max(0.62, p.cuirassDepth * 1.02);

    // Tapered organic inner stone core (broad ribcage narrowing toward waist)
    const innerChestGeo = trackGeo(createOrganicRockMass(cw * 0.36, ch * 0.50, cd * 0.36, 1.3, {
      taperTop: 1.18,
      taperBot: 0.68,
      frontBulge: 0.08,
      irregularity: 0.09
    }));
    const innerChest = makeMesh(innerChestGeo, jointCoreMat, 'GolemTorsoInnerCore');
    chestGroup.add(innerChest);

    // Sculpted glowing amber energy chamber visible in natural rock gaps
    const coreGlowGeo = trackGeo(createOrganicRockMass(cw * 0.25, ch * 0.32, cd * 0.24, 1.9, {
      taperTop: 1.05,
      taperBot: 0.72,
      irregularity: 0.10,
      detail: 0
    }));
    const coreGlow = makeMesh(coreGlowGeo, amberCrackMat, 'GolemTorsoAmberSeam', true);
    coreGlow.position.set(0, ch * 0.06, cd * 0.06);
    chestGroup.add(coreGlow);

    // Rounded-faceted muscular pectoral plates (distinct left & right + subtle natural asymmetry)
    const pecLGeo = trackGeo(createOrganicRockMass(cw * 0.27, ch * 0.36, cd * 0.25, 2.7, {
      taperTop: 1.12,
      taperBot: 0.78,
      frontBulge: 0.09,
      irregularity: 0.14
    }));
    const pecRGeo = trackGeo(createOrganicRockMass(cw * 0.29, ch * 0.38, cd * 0.26, 3.3, {
      taperTop: 1.16,
      taperBot: 0.76,
      frontBulge: 0.10,
      irregularity: 0.15
    }));
    const pecL = makeMesh(pecLGeo, slateRockMat, 'GolemChestSlabL');
    pecL.position.set(cw * 0.22, ch * 0.14, cd * 0.21);
    pecL.rotation.set(-0.08, -0.24, -0.14);

    const pecR = makeMesh(pecRGeo, slateRockMat, 'GolemChestSlabR');
    pecR.position.set(-cw * 0.23, ch * 0.16, cd * 0.22);
    pecR.rotation.set(-0.06, 0.22, 0.16);
    chestGroup.add(pecL, pecR);

    // Sweeping lateral latissimus rock ridges creating bold upper V-taper silhouette
    const latLGeo = trackGeo(createOrganicRockMass(cw * 0.22, ch * 0.34, cd * 0.22, 4.1, {
      taperTop: 1.24,
      taperBot: 0.62,
      irregularity: 0.15
    }));
    const latRGeo = trackGeo(createOrganicRockMass(cw * 0.23, ch * 0.36, cd * 0.23, 4.7, {
      taperTop: 1.26,
      taperBot: 0.60,
      irregularity: 0.16
    }));
    const latL = makeMesh(latLGeo, darkBasaltMat, 'GolemLatPlateL');
    latL.position.set(cw * 0.34, ch * 0.18, -cd * 0.04);
    latL.rotation.set(0.10, 0.14, -0.30);

    const latR = makeMesh(latRGeo, darkBasaltMat, 'GolemLatPlateR');
    latR.position.set(-cw * 0.35, ch * 0.20, -cd * 0.03);
    latR.rotation.set(0.08, -0.14, 0.32);
    chestGroup.add(latL, latR);

    // Chiseled collarbone rock shelf curving forward around short neck
    const collarGeo = trackGeo(createOrganicRockMass(cw * 0.31, ch * 0.14, cd * 0.22, 5.4, {
      taperTop: 0.90,
      taperBot: 1.15,
      irregularity: 0.13
    }));
    const collar = makeMesh(collarGeo, weatheredLightStoneMat, 'GolemNeckCollar');
    collar.position.set(0, ch * 0.44, -cd * 0.05);
    collar.rotation.x = 0.18;
    chestGroup.add(collar);

    // Integrated Cratered Chest Energy Core (beveled faceted stone ring + pulsing amber crystal)
    const craterGeo = trackGeo(new THREE.TorusGeometry(cw * 0.125, cw * 0.042, 5, 7));
    const craterRim = makeMesh(craterGeo, darkBasaltMat, 'GolemChestCoreRim');
    craterRim.position.set(0, ch * 0.09, cd * 0.40);
    craterRim.scale.set(1.06, 1.16, 0.72);
    chestGroup.add(craterRim);

    const coreCrystalGeo = trackGeo(new THREE.OctahedronGeometry(cw * 0.115, 0));
    chestCoreMesh = makeMesh(coreCrystalGeo, amberCoreMat, 'rock_golem_chest_core', true);
    chestCoreMesh.scale.set(1.0, 1.14, 0.68);
    chestCoreMesh.position.set(0, ch * 0.09, cd * 0.43);
    chestCoreMesh.renderOrder = 12;
    chestGroup.add(chestCoreMesh);

    // Organic branching amber cracks radiating across chest plates
    const fissureDefs = [
      { x: -cw * 0.18, y: ch * 0.19, z: cd * 0.39, rz: 0.56, ry: 0.25, len: cw * 0.16 },
      { x: cw * 0.17, y: ch * 0.18, z: cd * 0.39, rz: -0.52, ry: -0.25, len: cw * 0.15 },
      { x: -cw * 0.13, y: -ch * 0.04, z: cd * 0.36, rz: -0.44, ry: 0.20, len: cw * 0.14 },
      { x: cw * 0.14, y: -ch * 0.05, z: cd * 0.36, rz: 0.48, ry: -0.20, len: cw * 0.13 }
    ];
    for (let i = 0; i < fissureDefs.length; i++) {
      const fd = fissureDefs[i];
      const fGeo = trackGeo(createCraggySpire(0.018, fd.len, 6.2 + i, 0, 0));
      const f = makeMesh(fGeo, amberCrackMat, `GolemChestCrack_${i}`, true);
      f.position.set(fd.x, fd.y, fd.z);
      f.rotation.set(0, fd.ry, fd.rz + Math.PI * 0.5);
      chestGroup.add(f);
    }

    // Muscular dorsal spine plates & asymmetric protruding stone back spikes
    const backUpperGeo = trackGeo(createOrganicRockMass(cw * 0.34, ch * 0.42, cd * 0.24, 6.9, {
      taperTop: 1.15,
      taperBot: 0.72,
      irregularity: 0.14
    }));
    const backUpper = makeMesh(backUpperGeo, darkBasaltMat, 'GolemBackMuscleMass');
    backUpper.position.set(0, ch * 0.14, -cd * 0.24);
    backUpper.rotation.x = -0.20;
    chestGroup.add(backUpper);

    const dorsalOutcrops = [
      { x: -cw * 0.16, y: ch * 0.42, z: -cd * 0.26, r: cw * 0.11, h: ch * 0.48, rx: -0.46, rz: 0.22 },
      { x: cw * 0.14, y: ch * 0.38, z: -cd * 0.25, r: cw * 0.095, h: ch * 0.38, rx: -0.40, rz: -0.20 },
      { x: -cw * 0.04, y: ch * 0.18, z: -cd * 0.38, r: cw * 0.09, h: ch * 0.34, rx: -0.68, rz: 0.08 }
    ];
    for (let i = 0; i < dorsalOutcrops.length; i++) {
      const d = dorsalOutcrops[i];
      const spGeo = trackGeo(createCraggySpire(d.r, d.h, 8.1 + i * 2.3, 0, -0.04));
      const sp = makeMesh(spGeo, i === 0 ? weatheredLightStoneMat : slateRockMat, `GolemBackOutcrop_${i}`);
      sp.position.set(d.x, d.y, d.z);
      sp.rotation.set(d.rx, 0, d.rz);
      chestGroup.add(sp);
    }

    chestBone.add(chestGroup);
    armorGroups.push(chestGroup);
  } else {
    const dummyGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.05, 0.05));
    chestCoreMesh = makeMesh(dummyGeo, amberCoreMat, 'rock_golem_chest_core_fallback', true);
  }

  // -------------------------------------------------------------------------
  // B. NARROW SEGMENTED STONE ABDOMEN / WAIST (spineBone) — KILLS FRIDGE LOOK
  // -------------------------------------------------------------------------
  if (spineBone) {
    const waistGroup = new THREE.Group();
    waistGroup.name = 'RockGolem_Abdomen';
    waistGroup.position.set(0, 0.08, 0.01);

    const ww = Math.max(0.46, p.beltWidth * 0.68);
    const wh = 0.28;
    const wd = Math.max(0.36, p.beltDepth * 0.72);

    // Recessed dark waist column clearly pinching inward below the wide ribcage
    const waistCoreGeo = trackGeo(createTaperedStonePlate(ww * 0.76, ww * 0.64, wh * 1.08, wd * 0.78, wd * 0.68, 7.1, 0.08));
    const waistCore = makeMesh(waistCoreGeo, jointCoreMat, 'GolemWaistJoint');
    waistGroup.add(waistCore);

    // 2 sculpted segmented stone abdominal blocks (noticeably narrower than chest!)
    for (let row = 0; row < 2; row++) {
      const segW = ww * (row === 0 ? 0.90 : 0.78);
      const abGeo = trackGeo(createOrganicRockMass(segW * 0.44, 0.082, wd * 0.36, 7.8 + row * 1.4, {
        taperTop: 1.06,
        taperBot: 0.92,
        frontBulge: 0.04,
        irregularity: 0.12,
        detail: 0
      }));
      const abMesh = makeMesh(abGeo, row === 0 ? slateRockMat : darkBasaltMat, `GolemAbdomenSegment_${row}`);
      abMesh.position.set(0, 0.06 - row * 0.11, wd * 0.10);
      waistGroup.add(abMesh);
    }

    // Glowing waist energy seam peeking between ribcage and abdomen
    const waistCrackGeo = trackGeo(createOrganicRockMass(ww * 0.34, 0.032, wd * 0.30, 8.9, { irregularity: 0.08, detail: 0 }));
    const waistCrack = makeMesh(waistCrackGeo, amberCrackMat, 'GolemAbdomenAmberSeam', true);
    waistCrack.position.set(0, 0.01, wd * 0.08);
    waistGroup.add(waistCrack);

    spineBone.add(waistGroup);
    armorGroups.push(waistGroup);
  }

  // -------------------------------------------------------------------------
  // C. COMPACT SCULPTED PELVIS (hipsBone) — OPEN SIDES SO THIGHS ARE VISIBLE
  // -------------------------------------------------------------------------
  if (hipsBone) {
    const pelvisGroup = new THREE.Group();
    pelvisGroup.name = 'RockGolem_Pelvis';
    pelvisGroup.position.set(0, 0.03, 0);

    const pw = Math.max(0.46, p.beltWidth * 0.70);
    const ph = 0.18;
    const pd = Math.max(0.36, p.beltDepth * 0.72);

    // Compact tapered stone pelvis bridge (narrow at sides so upper legs move unobstructed!)
    const pelvisGeo = trackGeo(createTaperedStonePlate(pw * 0.94, pw * 0.62, ph * 1.05, pd * 0.92, pd * 0.66, 9.2, 0.11));
    const pelvisMesh = makeMesh(pelvisGeo, darkBasaltMat, 'GolemPelvisBlock');
    pelvisGroup.add(pelvisMesh);

    // Front triangular stone loin plate + subtle team rune stone
    const loinGeo = trackGeo(createTaperedStonePlate(pw * 0.42, pw * 0.22, ph * 1.05, pd * 0.24, pd * 0.14, 9.8, 0.10));
    const loinMesh = makeMesh(loinGeo, weatheredLightStoneMat, 'GolemLoinPlate');
    loinMesh.position.set(0, -ph * 0.18, pd * 0.42);
    loinMesh.rotation.x = 0.08;
    pelvisGroup.add(loinMesh);

    const runeGemGeo = trackGeo(new THREE.OctahedronGeometry(ph * 0.26, 0));
    const runeGem = makeMesh(runeGemGeo, teamRuneMat, 'GolemTeamBeltRune', true);
    runeGem.scale.set(0.95, 1.10, 0.52);
    runeGem.position.set(0, -ph * 0.06, pd * 0.52);
    pelvisGroup.add(runeGem);

    hipsBone.add(pelvisGroup);
    armorGroups.push(pelvisGroup);
  }

  // -------------------------------------------------------------------------
  // D. COMPACT FIERCE MONSTER HEAD + HEAVY BROW + GLOWING AMBER EYES
  // -------------------------------------------------------------------------
  if (headBone) {
    const headGroup = new THREE.Group();
    headGroup.name = 'RockGolem_Head';
    const cy = headCenter.y - headSize.y * 0.11;
    const hx = Math.max(0.24, headSize.x * 0.36);
    const hy = Math.max(0.23, headSize.y * 0.34);
    const hz = Math.max(0.25, headSize.z * 0.36);
    headGroup.position.set(0, 0, 0.07);

    // Dark recessed basalt neck joint
    const neckJointGeo = trackGeo(createOrganicRockMass(hx * 0.58, hy * 0.42, hz * 0.56, 10.6, { detail: 0, irregularity: 0.08 }));
    const neckJoint = makeMesh(neckJointGeo, jointCoreMat, 'GolemNeckJoint');
    neckJoint.position.set(0, cy - hy * 0.66, -0.02);
    headGroup.add(neckJoint);

    // Compact chiseled granite cranium
    const skullGeo = trackGeo(createOrganicRockMass(hx * 0.96, hy * 0.88, hz * 0.98, 11.4, {
      taperTop: 0.84,
      taperBot: 1.06,
      frontBulge: 0.03,
      irregularity: 0.15
    }));
    const skull = makeMesh(skullGeo, darkBasaltMat, 'GolemCranium');
    skull.position.set(0, cy, 0);
    headGroup.add(skull);

    // Heavy scowling asymmetric granite brow arch
    const browGeo = trackGeo(createOrganicRockMass(hx * 0.98, hy * 0.28, hz * 0.54, 12.6, {
      taperTop: 0.94,
      taperBot: 1.08,
      irregularity: 0.13,
      detail: 0
    }));
    const brow = makeMesh(browGeo, slateRockMat, 'GolemBrowRidge');
    brow.position.set(0, cy + hy * 0.36, hz * 0.42);
    brow.rotation.set(0.18, 0, -0.05);
    headGroup.add(brow);

    // Asymmetric jagged stone crest / broken horn ridge for character
    const hornBigGeo = trackGeo(createCraggySpire(hx * 0.32, hy * 0.82, 13.1, -0.06, -0.06));
    const hornBig = makeMesh(hornBigGeo, weatheredLightStoneMat, 'GolemHeadRidgeR');
    hornBig.position.set(-hx * 0.52, cy + hy * 0.72, -hz * 0.06);
    hornBig.rotation.set(-0.22, 0, 0.34);

    const hornSmallGeo = trackGeo(createCraggySpire(hx * 0.26, hy * 0.52, 13.9, 0.04, -0.04));
    const hornSmall = makeMesh(hornSmallGeo, slateRockMat, 'GolemHeadRidgeL');
    hornSmall.position.set(hx * 0.48, cy + hy * 0.62, -hz * 0.04);
    hornSmall.rotation.set(-0.18, 0, -0.28);
    headGroup.add(hornBig, hornSmall);

    // Rugged sculpted stone underbite jaw
    const jawGeo = trackGeo(createOrganicRockMass(hx * 0.82, hy * 0.32, hz * 0.68, 14.3, {
      taperTop: 1.06,
      taperBot: 0.78,
      irregularity: 0.14,
      detail: 0
    }));
    const jaw = makeMesh(jawGeo, slateRockMat, 'GolemStoneJaw');
    jaw.position.set(0, cy - hy * 0.40, hz * 0.32);
    headGroup.add(jaw);

    // Glowing amber mouth fissure
    const mouthCrackGeo = trackGeo(createOrganicRockMass(hx * 0.44, hy * 0.065, hz * 0.12, 14.9, { detail: 0, irregularity: 0.08 }));
    const mouthCrack = makeMesh(mouthCrackGeo, amberCrackMat, 'GolemMouthFissure', true);
    mouthCrack.position.set(0, cy - hy * 0.22, hz * 0.82);
    headGroup.add(mouthCrack);

    // Deep dark recessed sockets + intense glowing amber eyes
    const sockGeo = trackGeo(createOrganicRockMass(hx * 0.26, hy * 0.16, hz * 0.14, 15.2, { detail: 0, irregularity: 0.06 }));
    const eyeGeo = trackGeo(new THREE.OctahedronGeometry(hx * 0.15, 0));
    for (const side of [-1, 1] as const) {
      const sock = makeMesh(sockGeo, jointCoreMat, side < 0 ? 'GolemEyeSocketR' : 'GolemEyeSocketL', true);
      sock.position.set(side * hx * 0.40, cy + hy * 0.08, hz * 0.76);
      sock.rotation.z = side * -0.18;
      headGroup.add(sock);

      const eye = makeMesh(eyeGeo, amberEyeMat, side < 0 ? 'GolemEyeR' : 'GolemEyeL', true);
      eye.scale.set(1.35, 0.72, 0.55);
      eye.position.set(side * hx * 0.40, cy + hy * 0.08, hz * 0.88);
      eye.rotation.z = side * -0.18;
      eye.renderOrder = 12;
      headGroup.add(eye);
    }

    headBone.add(headGroup);
    armorGroups.push(headGroup);
  }

  // -------------------------------------------------------------------------
  // E. ASYMMETRIC SHOULDERS + ARTICULATED ARMS + HANDS WITH ROCK FINGERS
  // -------------------------------------------------------------------------
  const buildArmChain = (
    upperBone: THREE.Bone | null,
    lowerBone: THREE.Bone | null,
    handBone: THREE.Bone | null,
    side: -1 | 1,
    label: 'L' | 'R'
  ) => {
    const isHammerArm = label === 'R';
    const bulkMult = isHammerArm ? 1.15 : 0.96;

    if (upperBone) {
      const armSeg = getBoneSegmentVec(upperBone, lowerBone, new THREE.Vector3(0, 0.24, 0));
      const armLen = Math.max(0.22, armSeg.length());
      const armDir = armSeg.clone().normalize();
      const armQuat = new THREE.Quaternion().setFromUnitVectors(UP_Y, armDir);

      const shoulderGroup = new THREE.Group();
      shoulderGroup.name = `RockGolem_Shoulder_${label}`;
      // Clear outward separation from torso so arms never blend into ribs
      shoulderGroup.position.set(side * 0.08, 0.03, 0);

      // Visible dark shoulder joint socket
      const shoulderJointGeo = trackGeo(createOrganicRockMass(0.135, 0.135, 0.135, 20.1, { detail: 0, irregularity: 0.08 }));
      const shoulderJoint = makeMesh(shoulderJointGeo, jointCoreMat, `GolemShoulderJoint_${label}`);
      shoulderGroup.add(shoulderJoint);

      if (isHammerArm) {
        // RIGHT SHOULDER (Hammer Arm): towering craggy boulder monolith + rock horn spire (asymmetric!)
        const mainGeo = trackGeo(createOrganicRockMass(0.245, 0.22, 0.25, 21.7, {
          taperTop: 0.86,
          taperBot: 1.14,
          irregularity: 0.18
        }));
        const mainBoulder = makeMesh(mainGeo, slateRockMat, 'GolemShoulderBoulder_R');
        mainBoulder.position.set(side * 0.09, 0.09, 0.01);
        mainBoulder.rotation.set(0.08, 0, side * -0.26);
        shoulderGroup.add(mainBoulder);

        const ridgeGeo = trackGeo(createCraggySpire(0.145, 0.30, 22.9, side * 0.06, -0.04));
        const ridge = makeMesh(ridgeGeo, weatheredLightStoneMat, 'GolemShoulderSpire_R');
        ridge.position.set(side * 0.14, 0.25, -0.03);
        ridge.rotation.set(-0.14, 0, side * -0.34);
        shoulderGroup.add(ridge);

        const seamGeo = trackGeo(createCraggySpire(0.024, 0.22, 23.4, 0, 0));
        const seam = makeMesh(seamGeo, amberCrackMat, 'GolemShoulderAmberCrack_R', true);
        seam.position.set(side * 0.11, 0.14, 0.15);
        seam.rotation.set(0.3, 0.2, 0.9);
        shoulderGroup.add(seam);
      } else {
        // LEFT SHOULDER: distinct lower rounded-faceted granite shield dome + overlapping flank plate
        const mainGeo = trackGeo(createOrganicRockMass(0.215, 0.185, 0.215, 24.5, {
          taperTop: 0.78,
          taperBot: 1.10,
          irregularity: 0.15
        }));
        const mainBoulder = makeMesh(mainGeo, darkBasaltMat, 'GolemShoulderBoulder_L');
        mainBoulder.position.set(side * 0.08, 0.06, 0);
        mainBoulder.rotation.z = side * -0.20;
        shoulderGroup.add(mainBoulder);

        const flankGeo = trackGeo(createOrganicRockMass(0.155, 0.115, 0.17, 25.8, {
          taperTop: 0.85,
          taperBot: 1.15,
          irregularity: 0.15,
          detail: 0
        }));
        const flank = makeMesh(flankGeo, weatheredLightStoneMat, 'GolemShoulderFlank_L');
        flank.position.set(side * 0.15, 0.02, 0.02);
        flank.rotation.z = side * -0.45;
        shoulderGroup.add(flank);
      }

      const runeGeo = trackGeo(new THREE.OctahedronGeometry(0.056, 0));
      const rune = makeMesh(runeGeo, teamRuneMat, `GolemShoulderTeamRune_${label}`, true);
      rune.scale.set(0.75, 1.25, 0.52);
      rune.position.set(side * 0.25, 0.09, 0.05);
      rune.rotation.z = side * -0.32;
      shoulderGroup.add(rune);

      // Muscular organic stone bicep (bulging middle, narrowing cleanly into shoulder & elbow joints)
      const bicepGroup = new THREE.Group();
      bicepGroup.name = `RockGolem_UpperArm_${label}`;
      bicepGroup.position.copy(armSeg).multiplyScalar(0.55);
      bicepGroup.quaternion.copy(armQuat);

      const bicepGeo = trackGeo(createOrganicRockMass(
        0.132 * bulkMult,
        armLen * 0.46,
        0.138 * bulkMult,
        isHammerArm ? 31.4 : 32.9,
        {
          taperTop: 0.88,
          taperBot: 0.82,
          frontBulge: 0.025,
          irregularity: 0.13
        }
      ));
      const bicepMesh = makeMesh(bicepGeo, darkBasaltMat, `GolemUpperArmBlock_${label}`);
      bicepGroup.add(bicepMesh);

      // Distinct dark basalt elbow joint + jagged rock elbow spur
      const elbowJointGeo = trackGeo(createOrganicRockMass(0.105 * bulkMult, 0.105, 0.105, 34.2, { detail: 0, irregularity: 0.08 }));
      const elbowJoint = makeMesh(elbowJointGeo, jointCoreMat, `GolemElbowJoint_${label}`);
      elbowJoint.position.copy(armSeg).multiplyScalar(0.98);

      const elbowSpurGeo = trackGeo(createCraggySpire(0.068 * bulkMult, 0.14, 35.1, 0, -0.02));
      const elbowSpur = makeMesh(elbowSpurGeo, weatheredLightStoneMat, `GolemElbowSpur_${label}`);
      elbowSpur.position.copy(armSeg).multiplyScalar(0.98).add(new THREE.Vector3(side * 0.04, 0.02, -0.08));
      elbowSpur.rotation.x = -Math.PI * 0.42;

      shoulderGroup.add(bicepGroup, elbowJoint, elbowSpur);
      upperBone.add(shoulderGroup);
      armorGroups.push(shoulderGroup);
    }

    if (lowerBone) {
      const foreSeg = getBoneSegmentVec(lowerBone, handBone, new THREE.Vector3(0, 0.25, 0));
      const foreLen = Math.max(0.20, foreSeg.length());
      const foreDir = foreSeg.clone().normalize();
      const foreQuat = new THREE.Quaternion().setFromUnitVectors(UP_Y, foreDir);

      const forearmGroup = new THREE.Group();
      forearmGroup.name = `RockGolem_Forearm_${label}`;
      forearmGroup.position.copy(foreSeg).multiplyScalar(0.52);
      forearmGroup.quaternion.copy(foreQuat);

      // Flared muscular stone forearm (slimmer at elbow, thick & powerful toward wrist!)
      const foreGeo = trackGeo(createTaperedStonePlate(
        0.31 * bulkMult,
        0.21 * bulkMult,
        foreLen * 0.84,
        0.32 * bulkMult,
        0.21 * bulkMult,
        isHammerArm ? 41.8 : 43.2,
        0.13
      ));
      const foreMesh = makeMesh(foreGeo, slateRockMat, `GolemForearmBlock_${label}`);
      forearmGroup.add(foreMesh);

      // Irregular outer stone bracer ridge + amber crack vein
      const bracerGeo = trackGeo(createOrganicRockMass(0.095 * bulkMult, foreLen * 0.34, 0.135 * bulkMult, isHammerArm ? 44.6 : 45.7, {
        taperTop: 1.15,
        taperBot: 0.75,
        irregularity: 0.16,
        detail: 0
      }));
      const bracer = makeMesh(bracerGeo, weatheredLightStoneMat, `GolemForearmGuard_${label}`);
      bracer.position.set(side * 0.11 * bulkMult, 0.02, 0.02);
      forearmGroup.add(bracer);

      const foreCrackGeo = trackGeo(createCraggySpire(0.020, foreLen * 0.56, 46.1));
      const foreCrack = makeMesh(foreCrackGeo, amberCrackMat, `GolemForearmCrack_${label}`, true);
      foreCrack.position.set(side * 0.13 * bulkMult, 0.02, 0.09);
      forearmGroup.add(foreCrack);

      // Recessed dark wrist collar separating forearm from clawed hand
      const wristJointGeo = trackGeo(createOrganicRockMass(0.098 * bulkMult, 0.075, 0.098 * bulkMult, 47.4, { detail: 0, irregularity: 0.06 }));
      const wristJoint = makeMesh(wristJointGeo, jointCoreMat, `GolemWristJoint_${label}`);
      wristJoint.position.copy(foreSeg).multiplyScalar(0.96);
      wristJoint.quaternion.copy(foreQuat);

      lowerBone.add(forearmGroup, wristJoint);
      armorGroups.push(forearmGroup);
    }

    if (handBone) {
      const handGroup = new THREE.Group();
      handGroup.name = `RockGolem_Hand_${label}`;

      // Sculpted chunky stone palm
      const palmGeo = trackGeo(createOrganicRockMass(0.112 * bulkMult, 0.105 * bulkMult, 0.115 * bulkMult, isHammerArm ? 51.4 : 52.8, {
        taperTop: 1.05,
        taperBot: 0.88,
        irregularity: 0.11,
        detail: 0
      }));
      const palm = makeMesh(palmGeo, darkBasaltMat, `GolemHandPalm_${label}`);
      palm.position.set(isHammerArm ? -0.02 : 0, 0.04, isHammerArm ? -0.02 : 0.02);
      handGroup.add(palm);

      // 3 clearly sculpted rock fingers + opposing thumb (gripping hammer on R, heavy clawed fist on L)
      const fingerGeo = trackGeo(createTaperedStonePlate(0.046 * bulkMult, 0.060 * bulkMult, 0.115 * bulkMult, 0.050 * bulkMult, 0.064 * bulkMult, 54.1, 0.10));
      for (let f = 0; f < 3; f++) {
        const finger = makeMesh(fingerGeo, weatheredLightStoneMat, `GolemHandFinger_${label}_${f}`);
        const spread = (f - 1) * 0.058 * bulkMult;
        if (isHammerArm) {
          // Curled cleanly around the +Y hammer haft
          finger.position.set(0.055, 0.04 + spread * 0.85, 0.045);
          finger.rotation.set(0.65, 0, -Math.PI * 0.42);
        } else {
          // Powerful heavy clenched/clawed stone fingers
          finger.position.set(spread * 0.9, 0.11 - Math.abs(f - 1) * 0.015, 0.07);
          finger.rotation.set(0.75, 0, (1 - f) * 0.14);
        }
        handGroup.add(finger);
      }

      const thumbGeo = trackGeo(createTaperedStonePlate(0.045 * bulkMult, 0.062 * bulkMult, 0.098 * bulkMult, 0.048 * bulkMult, 0.062 * bulkMult, 56.3, 0.10));
      const thumb = makeMesh(thumbGeo, slateRockMat, `GolemHandThumb_${label}`);
      if (isHammerArm) {
        thumb.position.set(-0.055, 0.09, 0.05);
        thumb.rotation.set(0.55, 0, 0.62);
      } else {
        thumb.position.set(side * -0.095 * bulkMult, 0.06, 0.06);
        thumb.rotation.set(0.65, 0, side * 0.65);
      }
      handGroup.add(thumb);

      handBone.add(handGroup);
      armorGroups.push(handGroup);
    }
  };

  buildArmChain(upperArmL, lowerArmL, wristL, 1, 'L');
  buildArmChain(upperArmR, lowerArmR, wristR, -1, 'R');

  // -------------------------------------------------------------------------
  // F. SEPARATED MUSCULAR LEGS: THIGHS, KNEES, CALVES, ANKLES & ORGANIC FEET
  // -------------------------------------------------------------------------
  const buildLegChain = (
    thighBone: THREE.Bone | null,
    shinBone: THREE.Bone | null,
    footBone: THREE.Bone | null,
    side: -1 | 1,
    label: 'L' | 'R'
  ): THREE.Object3D => {
    const footAnchor = new THREE.Object3D();
    footAnchor.name = `RockGolem_FootAnchor_${label}`;
    // Lateral stance offset widens legs cleanly out from under the torso so they are clearly visible
    const stanceX = side * 0.075;

    if (thighBone) {
      const thighSeg = getBoneSegmentVec(thighBone, shinBone, new THREE.Vector3(0, 0.26, 0));
      const thighLen = Math.max(0.20, thighSeg.length());
      const thighDir = thighSeg.clone().normalize();
      const thighQuat = new THREE.Quaternion().setFromUnitVectors(UP_Y, thighDir);

      const thighGroup = new THREE.Group();
      thighGroup.name = `RockGolem_Thigh_${label}`;
      thighGroup.position.set(stanceX, 0, 0);

      // Visible hip socket separating pelvis from muscular thigh
      const hipJointGeo = trackGeo(createOrganicRockMass(0.11, 0.11, 0.11, 60.2, { detail: 0, irregularity: 0.08 }));
      const hipJoint = makeMesh(hipJointGeo, jointCoreMat, `GolemHipJoint_${label}`);
      thighGroup.add(hipJoint);

      // Sculpted bulging stone quad / thigh (wide muscular upper thigh tapering down to knee)
      const thighBody = new THREE.Group();
      thighBody.position.copy(thighSeg).multiplyScalar(0.54);
      thighBody.quaternion.copy(thighQuat);

      const thighGeo = trackGeo(createOrganicRockMass(0.135, thighLen * 0.48, 0.155, label === 'L' ? 61.7 : 62.9, {
        taperTop: 1.18,
        taperBot: 0.80,
        frontBulge: 0.03,
        irregularity: 0.13
      }));
      const thighBlock = makeMesh(thighGeo, darkBasaltMat, `GolemThighBlock_${label}`);
      thighBody.add(thighBlock);

      const thighArmorGeo = trackGeo(createOrganicRockMass(0.105, thighLen * 0.34, 0.085, label === 'L' ? 63.8 : 64.4, {
        taperTop: 1.14,
        taperBot: 0.78,
        irregularity: 0.12,
        detail: 0
      }));
      const thighArmor = makeMesh(thighArmorGeo, slateRockMat, `GolemThighPlate_${label}`);
      thighArmor.position.set(side * 0.04, 0.02, 0.08);
      thighBody.add(thighArmor);

      thighGroup.add(thighBody);
      thighBone.add(thighGroup);
      armorGroups.push(thighGroup);
    }

    if (shinBone) {
      const shinSeg = getBoneSegmentVec(shinBone, footBone, new THREE.Vector3(0, 0.26, 0));
      const shinLen = Math.max(0.18, shinSeg.length());
      const shinDir = shinSeg.clone().normalize();
      const shinQuat = new THREE.Quaternion().setFromUnitVectors(UP_Y, shinDir);

      const shinGroup = new THREE.Group();
      shinGroup.name = `RockGolem_Shin_${label}`;
      shinGroup.position.set(stanceX, 0, 0);

      // Dark basalt knee joint + distinct sculpted stone kneecap
      const kneeJointGeo = trackGeo(createOrganicRockMass(0.108, 0.108, 0.108, 70.4, { detail: 0, irregularity: 0.07 }));
      const kneeJoint = makeMesh(kneeJointGeo, jointCoreMat, `GolemKneeJoint_${label}`);
      shinGroup.add(kneeJoint);

      const kneeCapGeo = trackGeo(createOrganicRockMass(0.112, 0.118, 0.082, label === 'L' ? 71.5 : 72.7, {
        taperTop: 0.92,
        taperBot: 0.82,
        irregularity: 0.14,
        detail: 0
      }));
      const kneeCap = makeMesh(kneeCapGeo, weatheredLightStoneMat, `GolemKneeCap_${label}`);
      kneeCap.position.set(0, 0.02, 0.105);
      shinGroup.add(kneeCap);

      // Heavy sculpted rock calf (bulging mid-calf tapering sharply to narrow basalt ankle!)
      const shinBody = new THREE.Group();
      shinBody.position.copy(shinSeg).multiplyScalar(0.54);
      shinBody.quaternion.copy(shinQuat);

      const shinGeo = trackGeo(createTaperedStonePlate(0.27, 0.175, shinLen * 0.80, 0.28, 0.185, label === 'L' ? 74.1 : 75.3, 0.12));
      const shinBlock = makeMesh(shinGeo, slateRockMat, `GolemShinBlock_${label}`);
      shinBody.add(shinBlock);

      const shinCrackGeo = trackGeo(createCraggySpire(0.019, shinLen * 0.44, 76.2));
      const shinCrack = makeMesh(shinCrackGeo, amberCrackMat, `GolemShinCrack_${label}`, true);
      shinCrack.position.set(side * 0.03, 0, 0.125);
      shinBody.add(shinCrack);

      // Differentiated narrow dark basalt ankle joint
      const ankleJointGeo = trackGeo(createOrganicRockMass(0.088, 0.072, 0.092, 77.6, { detail: 0, irregularity: 0.06 }));
      const ankleJoint = makeMesh(ankleJointGeo, jointCoreMat, `GolemAnkleJoint_${label}`);
      ankleJoint.position.copy(shinSeg).multiplyScalar(0.95);
      ankleJoint.quaternion.copy(shinQuat);

      shinGroup.add(shinBody, ankleJoint);
      shinBone.add(shinGroup);
      armorGroups.push(shinGroup);
    }

    if (footBone) {
      clone.updateMatrixWorld(true);
      const footWorld = new THREE.Vector3();
      footBone.getWorldPosition(footWorld);
      const footInClone = clone.worldToLocal(footWorld.clone());
      const distToFloor = Math.max(0.08, footInClone.y - cloneMinY);

      const footGroup = new THREE.Group();
      footGroup.name = `RockGolem_Foot_${label}`;
      footGroup.position.set(stanceX, 0, 0);
      // Counter-align KayKit footBone (+Y forward-down, -Z up) so arch rests flat & toes point forward (+Z)
      footGroup.rotation.x = -Math.PI * 0.5 - 0.16;

      // Organic beveled heavy rock foot + 3 distinct sculpted stone toes (no cinderblock square!)
      const footHeight = Math.min(0.15, Math.max(0.11, distToFloor * 0.78));
      const footCenterY = -distToFloor + footHeight * 0.5;

      const archGeo = trackGeo(createOrganicRockMass(0.132, footHeight * 0.58, 0.17, label === 'L' ? 81.4 : 82.9, {
        taperTop: 0.74,
        taperBot: 1.08,
        irregularity: 0.10,
        detail: 0
      }));
      const footArch = makeMesh(archGeo, darkBasaltMat, `GolemFootSlab_${label}`);
      footArch.position.set(side * 0.01, footCenterY, 0.04);
      footGroup.add(footArch);

      // 3 articulated heavy stone toes fanned forward cleanly across the ground
      const toeGeo = trackGeo(createOrganicRockMass(0.046, footHeight * 0.42, 0.080, label === 'L' ? 84.3 : 85.6, {
        taperTop: 0.72,
        taperBot: 1.06,
        irregularity: 0.12,
        detail: 0
      }));
      for (let t = 0; t < 3; t++) {
        const toe = makeMesh(toeGeo, weatheredLightStoneMat, `GolemFootToes_${label}_${t}`);
        toe.position.set(side * 0.01 + (t - 1) * 0.070, footCenterY - footHeight * 0.08, 0.185 - Math.abs(t - 1) * 0.018);
        toe.rotation.y = (t - 1) * -0.18;
        footGroup.add(toe);
      }

      footAnchor.position.set(side * 0.01, footCenterY - footHeight * 0.42, 0.05);
      footGroup.add(footAnchor);
      footBone.add(footGroup);
      armorGroups.push(footGroup);
    }

    return footAnchor;
  };

  const footLAnchor = buildLegChain(upperLegL, lowerLegL, footL, 1, 'L');
  const footRAnchor = buildLegChain(upperLegR, lowerLegR, footR, -1, 'R');

  // -------------------------------------------------------------------------
  // G. RAW CHISELED COLOSSAL STONE HAMMER (handSlotR) — BALANCED TO SILHOUETTE
  // -------------------------------------------------------------------------
  const hammerHandBone =
    anchorMap.handSlotR?.bone ||
    anchorMap.handR?.bone ||
    anchorMap.wristR?.bone ||
    lowerArmR ||
    chestBone;

  const hammerGroup = new THREE.Group();
  hammerGroup.name = 'RockGolem_ColossalHammer';

  // Gnarled, thick stone-and-iron-bound haft (tapered organic shaft, not plain pipe)
  const haftGeo = trackGeo(createTaperedStonePlate(0.135, 0.105, 1.24, 0.135, 0.105, 90.2, 0.08));
  const haft = makeMesh(haftGeo, haftWoodMat, 'GolemHammerHaft');
  haft.position.y = 0.36;
  hammerGroup.add(haft);

  const gripCollarGeo = trackGeo(createOrganicRockMass(0.082, 0.042, 0.082, 91.1, { detail: 0, irregularity: 0.08 }));
  for (const gy of [-0.14, 0.08, 0.34, 0.70]) {
    const gc = makeMesh(gripCollarGeo, darkBasaltMat, 'GolemHammerCollar');
    gc.position.y = gy;
    hammerGroup.add(gc);
  }

  const pommelGeo = trackGeo(createOrganicRockMass(0.108, 0.098, 0.108, 91.9, { irregularity: 0.16, detail: 0 }));
  const pommel = makeMesh(pommelGeo, slateRockMat, 'GolemHammerPommel');
  pommel.position.y = -0.28;
  hammerGroup.add(pommel);

  // Massive irregular rock hammer head carved by the golem itself (two beveled impact faces)
  const headPivot = new THREE.Group();
  headPivot.name = 'RockGolem_HammerHead';
  headPivot.position.set(0, 0.96, 0);

  // Inner dark stone housing + chiseled main rock monolith
  const mainHeadGeo = trackGeo(createOrganicRockMass(0.24, 0.23, 0.40, 95.6, {
    taperTop: 0.88,
    taperBot: 1.08,
    irregularity: 0.14
  }));
  const mainHead = makeMesh(mainHeadGeo, darkBasaltMat, 'GolemHammerHeadBlock');
  headPivot.add(mainHead);

  // Two distinct heavy beveled stone striking faces (+Z front impact face, -Z back face)
  const faceGeoFront = trackGeo(createTaperedStonePlate(0.46, 0.52, 0.44, 0.18, 0.22, 97.2, 0.11));
  faceGeoFront.rotateX(Math.PI * 0.5);
  const faceFront = makeMesh(faceGeoFront, weatheredLightStoneMat, 'GolemHammerStrikeFront');
  faceFront.position.set(0, 0, 0.34);

  const faceGeoBack = trackGeo(createTaperedStonePlate(0.42, 0.48, 0.40, 0.16, 0.20, 98.1, 0.13));
  faceGeoBack.rotateX(-Math.PI * 0.5);
  const faceBack = makeMesh(faceGeoBack, slateRockMat, 'GolemHammerStrikeBack');
  faceBack.position.set(0, 0, -0.34);
  headPivot.add(faceFront, faceBack);

  // Embedded jagged rock shards protruding organically from top ridge of hammer
  for (let s = 0; s < 3; s++) {
    const shardGeo = trackGeo(createCraggySpire(0.085 - s * 0.012, 0.24 - s * 0.025, 100 + s * 3.1));
    const shard = makeMesh(shardGeo, s === 1 ? weatheredLightStoneMat : slateRockMat, `GolemHammerShard_${s}`);
    shard.position.set((s - 1) * 0.09, 0.24, (s % 2 === 0 ? -0.10 : 0.09));
    shard.rotation.set((s - 1) * 0.24, 0, (1 - s) * 0.28);
    headPivot.add(shard);
  }

  // Glowing amber cracks running through stone flanks + inset central crystal core
  const crackGeo = trackGeo(createCraggySpire(0.026, 0.54, 104.5));
  const crackL = makeMesh(crackGeo, amberCrackMat, 'GolemHammerAmberSeam_L', true);
  crackL.position.set(0.21, 0.02, 0);
  crackL.rotation.set(Math.PI * 0.5 + 0.18, 0, 0);

  const crackR = makeMesh(crackGeo, amberCrackMat, 'GolemHammerAmberSeam_R', true);
  crackR.position.set(-0.21, -0.02, 0);
  crackR.rotation.set(Math.PI * 0.5 - 0.22, 0, 0);
  headPivot.add(crackL, crackR);

  const hammerCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.115, 0));
  const hammerCoreMesh = makeMesh(hammerCoreGeo, amberCoreMat, 'rock_golem_hammer_core', true);
  hammerCoreMesh.scale.set(1.55, 0.90, 0.90);
  hammerCoreMesh.renderOrder = 12;
  headPivot.add(hammerCoreMesh);

  // Subtle team rune inlays
  const hRuneGeo = trackGeo(new THREE.OctahedronGeometry(0.052, 0));
  for (const side of [-1, 1] as const) {
    const hr = makeMesh(hRuneGeo, teamRuneMat, `GolemHammerTeamRune_${side < 0 ? 'R' : 'L'}`, true);
    hr.scale.set(0.42, 0.85, 1.32);
    hr.position.set(side * 0.23, 0.10, 0);
    headPivot.add(hr);
  }

  const hammerHeadAnchor = new THREE.Object3D();
  hammerHeadAnchor.name = 'RockGolem_HammerImpactAnchor';
  hammerHeadAnchor.position.set(0, 0.04, 0.42);
  headPivot.add(hammerHeadAnchor);

  hammerGroup.add(headPivot);

  // Carried naturally along the forward-up handSlotR grip axis with slight outward framing
  hammerGroup.position.set(0, 0.04, -0.01);
  hammerGroup.rotation.set(0.18, Math.PI * 0.48, -0.20);

  if (hammerHandBone) {
    hammerHandBone.add(hammerGroup);
  } else {
    clone.add(hammerGroup);
  }
  armorGroups.push(hammerGroup);

  // 4. Apply unified WorldStyle while preserving stone PBR contrast & warm amber glow
  applyWorldStyle(clone, team, { force: true });

  const fxHandles: RockGolemFxHandles = {
    amberCrackMat,
    amberCoreMat,
    amberEyeMat,
    teamRuneMat,
    chestCoreMesh,
    hammerCoreMesh,
    hammerHeadAnchor,
    hammerGroup,
    footLAnchor,
    footRAnchor,
    legBones: {
      upperLegL,
      lowerLegL,
      footL,
      upperLegR,
      lowerLegR,
      footR,
      hips: hipsBone
    },
    baseHitFlashTimer: 0,
    lastStepHalf: -1
  };

  return {
    rightWeaponObject: hammerGroup,
    rightHandBone: hammerHandBone || null,
    materials,
    geometries,
    armorGroups,
    anchorMap,
    proportions: p,
    fxHandles,
    golemArms: {
      upperArmR,
      lowerArmR,
      wristR,
      upperArmL,
      lowerArmL,
      wristL,
      chest: chestBone,
      head: headBone
    }
  };
}
