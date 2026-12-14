import * as THREE from 'three';
import {
  computeKayKitArmorProportions,
  inspectKayKitBoneHierarchy,
  type KayKitArmorProportions,
  type KayKitBoneAnchorMap,
  type KayKitCharacterMeasurement
} from './kaykitHelpers';
import { applyWorldStyle } from './worldStyle';

export interface ValkyrieFxHandles {
  ponytailRoot: THREE.Group;
  ponytailMid: THREE.Group;
  ponytailTip: THREE.Group;
  capeSeg0: THREE.Group;
  capeSeg1: THREE.Group;
  skirtFlaps: Array<{
    group: THREE.Group;
    baseRotX: number;
    baseRotZ: number;
    sideWeight: number;
    frontWeight: number;
  }>;
  axeGroup: THREE.Group;
  axeBladeAnchor: THREE.Object3D;
  spinTrailGroup: THREE.Group;
  spinTrailOuterMat: THREE.MeshBasicMaterial;
  spinTrailCoreMat: THREE.MeshBasicMaterial;
  teamTrimMat: THREE.MeshStandardMaterial;
  steelBladeMat: THREE.MeshStandardMaterial;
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
}

export interface ValkyrieEquipmentResult {
  rightWeaponObject: THREE.Object3D;
  rightHandBone: THREE.Bone | null;
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  armorGroups: THREE.Group[];
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>;
  proportions: KayKitArmorProportions;
  fxHandles: ValkyrieFxHandles;
  valkyrieArms: {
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

export interface ValkyrieWalkPose {
  hipsRollZ: number;
  hipsYawY: number;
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
  rigRollZ: number;
  rigBobY: number;
  ponytailSwingX: number;
  ponytailSwingZ: number;
  capeWaveX: number;
  capeWaveZ: number;
  skirtFlare: number;
}

export interface ValkyrieAttackPose {
  hipsPitch: number;
  hipsYaw: number;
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
  ponytailFlareX: number;
  ponytailWhipZ: number;
  capeFlareX: number;
  skirtFlare: number;
  spinSpeedNorm: number;
  trailOpacity: number;
  trailSweepScale: number;
  axeBladeFlatMix: number;
}

export interface ValkyrieDeathPose {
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
  axeTiltX: number;
  axeTiltZ: number;
  axeDropY: number;
  ponytailDropX: number;
  capeDropX: number;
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
 * Agile, grounded female warrior stride & idle carry for Valquiria.
 * Walking_A drives alternating leg steps while this layers athletic hip sway,
 * confident upright torso counter-twist, ready diagonal battleaxe carry, and
 * flowing secondary ponytail/cape motion.
 */
export function computeValkyrieWalkPose(
  walkPhase: number,
  isMoving: boolean
): ValkyrieWalkPose {
  const s = Math.sin(walkPhase);
  const c = Math.cos(walkPhase);
  const strideBounce = Math.abs(s);

  if (!isMoving) {
    const breath = Math.sin(walkPhase * 0.45);
    return {
      hipsRollZ: 0,
      hipsYawY: 0,
      chestPitch: 0.02 + breath * 0.012,
      chestYaw: -0.05,
      chestRoll: 0,
      headPitch: -0.015 + breath * 0.01,
      headYaw: 0.05,
      armRX: -0.22 + breath * 0.02,
      armRY: -0.14,
      armRZ: -0.22,
      forearmRX: -0.34,
      wristRX: 0.14,
      wristRZ: -0.08,
      armLX: -0.16 - breath * 0.02,
      armLY: 0.12,
      armLZ: 0.18,
      forearmLX: -0.28,
      rigPitchX: 0.01,
      rigRollZ: 0,
      rigBobY: breath * 0.008,
      ponytailSwingX: 0.05 + breath * 0.04,
      ponytailSwingZ: Math.sin(walkPhase * 0.35) * 0.04,
      capeWaveX: 0.06 + breath * 0.03,
      capeWaveZ: Math.cos(walkPhase * 0.35) * 0.03,
      skirtFlare: 0.03 + breath * 0.015
    };
  }

  return {
    hipsRollZ: s * 0.055,
    hipsYawY: -s * 0.070,
    chestPitch: 0.045 + strideBounce * 0.022,
    chestYaw: s * 0.11 - 0.04,
    chestRoll: -s * 0.038,
    headPitch: -0.035,
    headYaw: -s * 0.05 + 0.04,
    armRX: -0.28 + s * 0.18,
    armRY: -0.16 - c * 0.08,
    armRZ: -0.26,
    forearmRX: -0.36 - strideBounce * 0.08,
    wristRX: 0.14 + c * 0.06,
    wristRZ: -0.10,
    armLX: -0.20 - s * 0.24,
    armLY: 0.14 + c * 0.08,
    armLZ: 0.22,
    forearmLX: -0.32 - Math.max(0, -s) * 0.12,
    rigPitchX: 0.035,
    rigRollZ: -s * 0.026,
    rigBobY: -strideBounce * 0.020,
    ponytailSwingX: 0.20 + strideBounce * 0.12,
    ponytailSwingZ: -s * 0.20,
    capeWaveX: 0.24 + strideBounce * 0.10,
    capeWaveZ: -s * 0.14,
    skirtFlare: 0.10 + strideBounce * 0.07
  };
}

/**
 * 5-stage procedural choreography for Valquiria's signature **Giro de Hacha** (360° Whirlwind Cleave):
 * - Duration = 1.45s (`attackInterval`).
 * 1. 0.00 -> 0.14: Dip & coil torso slightly, open right arm clear of body.
 * 2. 0.14 -> 0.27: Extend right arm horizontally (`armRZ = -1.38`) so double-bit axe sweeps wide clear of torso.
 * 3. 0.27 -> 0.51 (0.24 * 1.45 = 0.348s ≈ 0.35s): Explosive 360° (2*PI) continuous whirlwind rotation of visual rig;
 *    peak cleave damage executes right at `hitThreshold = 0.50` without altering combat damage or facing!
 * 4. 0.51 -> 0.72: Decelerate follow-through & fade 3D orange-gold slash ribbon.
 * 5. 0.72 -> 1.00: Recover balanced ready stance with zero permanent orientation drift.
 */
export function computeValkyrieAttackPose(attackProgress: number): ValkyrieAttackPose {
  const p = clamp01(attackProgress);

  if (p < 0.14) {
    // Stage 1: Athletic coil & initial arm flare outward (-armRZ moves right arm away from body)
    const e = smoothstep01(p / 0.14);
    return {
      hipsPitch: lerp(0, 0.06, e),
      hipsYaw: lerp(0, -0.22, e),
      upperLegFlex: lerp(0, -0.20, e),
      lowerLegFlex: lerp(0, 0.30, e),
      chestPitch: lerp(0.02, 0.06, e),
      chestYaw: lerp(-0.05, -0.36, e),
      chestRoll: lerp(0, -0.06, e),
      headPitch: lerp(-0.015, -0.04, e),
      headYaw: lerp(0.05, 0.28, e),
      armRX: lerp(-0.22, -0.26, e),
      armRY: lerp(-0.14, -0.34, e),
      armRZ: lerp(-0.22, -0.78, e),
      forearmRX: lerp(-0.34, -0.10, e),
      wristRX: lerp(0.14, 0.08, e),
      wristRZ: lerp(-0.08, -0.22, e),
      armLX: lerp(-0.16, -0.24, e),
      armLY: lerp(0.12, 0.24, e),
      armLZ: lerp(0.18, 0.42, e),
      forearmLX: lerp(-0.28, -0.38, e),
      rigPitchX: lerp(0.01, 0.04, e),
      rigYawY: lerp(0, -0.28, e),
      rigRollZ: lerp(0, -0.04, e),
      rigBobY: lerp(0, -0.045, e),
      rigLungeZ: lerp(0, -0.04, e),
      ponytailFlareX: lerp(0.05, 0.22, e),
      ponytailWhipZ: lerp(0, 0.28, e),
      capeFlareX: lerp(0.06, 0.20, e),
      skirtFlare: lerp(0.03, 0.14, e),
      spinSpeedNorm: 0.12 * e,
      trailOpacity: 0,
      trailSweepScale: 0.4,
      axeBladeFlatMix: 0.35 * e
    };
  }

  if (p < 0.27) {
    // Stage 2: Snap right arm out horizontally to full battleaxe reach & ignite trail
    const e = smoothstep01((p - 0.14) / 0.13);
    return {
      hipsPitch: lerp(0.06, 0.08, e),
      hipsYaw: lerp(-0.22, 0.04, e),
      upperLegFlex: lerp(-0.20, -0.24, e),
      lowerLegFlex: lerp(0.30, 0.36, e),
      chestPitch: lerp(0.06, 0.09, e),
      chestYaw: lerp(-0.36, 0.12, e),
      chestRoll: lerp(-0.06, 0.04, e),
      headPitch: lerp(-0.04, -0.05, e),
      headYaw: lerp(0.28, 0.0, e),
      armRX: lerp(-0.26, -0.18, e),
      armRY: lerp(-0.34, -0.16, e),
      armRZ: lerp(-0.78, -1.38, e),
      forearmRX: lerp(-0.10, 0.12, e),
      wristRX: lerp(0.08, 0.08, e),
      wristRZ: lerp(-0.22, -0.28, e),
      armLX: lerp(-0.24, -0.28, e),
      armLY: lerp(0.24, -0.06, e),
      armLZ: lerp(0.42, 0.58, e),
      forearmLX: lerp(-0.38, -0.26, e),
      rigPitchX: lerp(0.04, 0.07, e),
      rigYawY: lerp(-0.28, 0.0, e),
      rigRollZ: lerp(-0.04, 0.04, e),
      rigBobY: lerp(-0.045, -0.035, e),
      rigLungeZ: lerp(-0.04, 0.06, e),
      ponytailFlareX: lerp(0.22, 0.62, e),
      ponytailWhipZ: lerp(0.28, -0.48, e),
      capeFlareX: lerp(0.20, 0.66, e),
      skirtFlare: lerp(0.14, 0.34, e),
      spinSpeedNorm: lerp(0.12, 0.88, e),
      trailOpacity: lerp(0, 0.85, clamp01((e - 0.35) / 0.65)),
      trailSweepScale: lerp(0.45, 0.95, e),
      axeBladeFlatMix: lerp(0.35, 1.0, e)
    };
  }

  if (p < 0.51) {
    // Stage 3 (0.24 * 1.45s = 0.348s ≈ 0.35s): Full 360° Whirlwind Axe Spin!
    const t = (p - 0.27) / 0.24;
    const spinCurve = lerp(t, smoothstep01(t), 0.35);
    const spinYaw = spinCurve * Math.PI * 2;
    const peakSin = Math.sin(t * Math.PI);
    return {
      hipsPitch: 0.08,
      hipsYaw: 0.12,
      upperLegFlex: -0.24 + 0.06 * peakSin,
      lowerLegFlex: 0.34 - 0.06 * peakSin,
      chestPitch: 0.09 + 0.03 * peakSin,
      chestYaw: 0.18,
      chestRoll: 0.05 * peakSin,
      headPitch: -0.05,
      headYaw: -0.10,
      armRX: -0.18,
      armRY: -0.16,
      armRZ: -1.38 - 0.05 * peakSin,
      forearmRX: 0.12,
      wristRX: 0.08,
      wristRZ: -0.28,
      armLX: -0.28,
      armLY: -0.10,
      armLZ: 0.60,
      forearmLX: -0.22,
      rigPitchX: 0.07,
      rigYawY: spinYaw,
      rigRollZ: 0.05 * peakSin,
      rigBobY: -0.025 + 0.035 * peakSin,
      rigLungeZ: 0.08 * peakSin,
      ponytailFlareX: 0.88 + 0.24 * peakSin,
      ponytailWhipZ: -0.80 - 0.18 * peakSin,
      capeFlareX: 0.94 + 0.28 * peakSin,
      skirtFlare: 0.44 + 0.14 * peakSin,
      spinSpeedNorm: 0.90 + 0.10 * peakSin,
      trailOpacity: 0.92 + 0.08 * peakSin,
      trailSweepScale: 0.95 + 0.12 * peakSin,
      axeBladeFlatMix: 1.0
    };
  }

  if (p < 0.72) {
    // Stage 4: Rotational follow-through & progressive 3D slash ribbon fade
    const e = smoothstep01((p - 0.51) / 0.21);
    return {
      hipsPitch: lerp(0.08, 0.04, e),
      hipsYaw: lerp(0.12, 0.04, e),
      upperLegFlex: lerp(-0.24, -0.12, e),
      lowerLegFlex: lerp(0.34, 0.18, e),
      chestPitch: lerp(0.09, 0.05, e),
      chestYaw: lerp(0.18, 0.06, e),
      chestRoll: lerp(0.02, 0, e),
      headPitch: lerp(-0.05, -0.025, e),
      headYaw: lerp(-0.10, 0.0, e),
      armRX: lerp(-0.18, -0.26, e),
      armRY: lerp(-0.16, -0.14, e),
      armRZ: lerp(-1.38, -0.64, e),
      forearmRX: lerp(0.12, -0.22, e),
      wristRX: lerp(0.08, 0.14, e),
      wristRZ: lerp(-0.28, -0.16, e),
      armLX: lerp(-0.28, -0.20, e),
      armLY: lerp(-0.10, 0.08, e),
      armLZ: lerp(0.60, 0.28, e),
      forearmLX: lerp(-0.22, -0.28, e),
      rigPitchX: lerp(0.07, 0.03, e),
      rigYawY: Math.PI * 2 + Math.sin(e * Math.PI) * 0.14,
      rigRollZ: 0,
      rigBobY: lerp(-0.025, -0.01, e),
      rigLungeZ: lerp(0.05, 0.01, e),
      ponytailFlareX: lerp(0.88, 0.26, e),
      ponytailWhipZ: lerp(-0.80, -0.20, e),
      capeFlareX: lerp(0.94, 0.30, e),
      skirtFlare: lerp(0.44, 0.14, e),
      spinSpeedNorm: lerp(0.85, 0.12, e),
      trailOpacity: lerp(0.92, 0, e),
      trailSweepScale: lerp(1.02, 1.12, e),
      axeBladeFlatMix: lerp(1.0, 0.3, e)
    };
  }

  // Stage 5: Smooth recovery back to battle ready stance
  const e = smoothstep01((p - 0.72) / 0.28);
  return {
    hipsPitch: lerp(0.04, 0, e),
    hipsYaw: lerp(0.04, 0, e),
    upperLegFlex: lerp(-0.12, 0, e),
    lowerLegFlex: lerp(0.18, 0, e),
    chestPitch: lerp(0.05, 0.02, e),
    chestYaw: lerp(0.06, -0.05, e),
    chestRoll: 0,
    headPitch: lerp(-0.025, -0.015, e),
    headYaw: lerp(0.0, 0.05, e),
    armRX: lerp(-0.26, -0.22, e),
    armRY: -0.14,
    armRZ: lerp(-0.64, -0.22, e),
    forearmRX: lerp(-0.22, -0.34, e),
    wristRX: 0.14,
    wristRZ: lerp(-0.16, -0.08, e),
    armLX: lerp(-0.20, -0.16, e),
    armLY: lerp(0.08, 0.12, e),
    armLZ: lerp(0.28, 0.18, e),
    forearmLX: -0.28,
    rigPitchX: lerp(0.03, 0.01, e),
    rigYawY: Math.PI * 2,
    rigRollZ: 0,
    rigBobY: lerp(-0.01, 0, e),
    rigLungeZ: lerp(0.01, 0, e),
    ponytailFlareX: lerp(0.26, 0.05, e),
    ponytailWhipZ: lerp(-0.20, 0, e),
    capeFlareX: lerp(0.30, 0.06, e),
    skirtFlare: lerp(0.14, 0.03, e),
    spinSpeedNorm: lerp(0.12, 0, e),
    trailOpacity: 0,
    trailSweepScale: 1.0,
    axeBladeFlatMix: lerp(0.3, 0, e)
  };
}

/**
 * Natural collapse pose on death: knees give way, torso falls off-balance,
 * ponytail & cape drape downward, double-bit axe accompanies fall cleanly.
 */
export function computeValkyrieDeathPose(deathProgress: number): ValkyrieDeathPose {
  const p = clamp01(deathProgress);
  const buckle = smoothstep01(p / 0.44);
  const fall = smoothstep01((p - 0.16) / 0.62);
  return {
    hipsPitch: lerp(0, 0.36, fall),
    hipsDropY: lerp(0, -0.52, fall),
    chestPitch: lerp(0, 0.82, fall),
    chestRoll: lerp(0, -0.24, fall),
    upperLegLPitch: lerp(0, -0.74, buckle),
    lowerLegLPitch: lerp(0, 1.32, buckle),
    upperLegRPitch: lerp(0, -0.56, buckle),
    lowerLegRPitch: lerp(0, 1.18, buckle),
    armRX: lerp(-0.24, 0.48, fall),
    armRZ: lerp(0.20, 0.62, fall),
    armLX: lerp(-0.18, 0.44, fall),
    armLZ: lerp(-0.16, -0.54, fall),
    axeTiltX: lerp(0, 0.78, fall),
    axeTiltZ: lerp(0, -0.36, fall),
    axeDropY: lerp(0, -0.14, fall),
    ponytailDropX: lerp(0.08, -0.45, fall),
    capeDropX: lerp(0.08, -0.38, fall)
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

function measureGuardBaseMetrics(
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
    waistWidth: torsoSize.x * 0.92,
    armRadius: 0.13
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
 * Smooth athletic tapered capsule/limb prism with independent top & bottom radii
 * for feminine arms, legs, neck, waist, and contoured torso armor.
 */
function createSculptedLimbGeo(
  topRx: number,
  topRz: number,
  botRx: number,
  botRz: number,
  height: number,
  radialSegs = 12,
  heightSegs = 3,
  midBulge = 0.0
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(1, 1, height, radialSegs, heightSegs);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const halfH = Math.max(1e-4, height * 0.5);

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = clamp01(v.y / (2 * halfH) + 0.5);
    const bulge = 1 + midBulge * Math.sin(t * Math.PI);
    const rx = lerp(botRx, topRx, t) * bulge;
    const rz = lerp(botRz, topRz, t) * bulge;
    v.set(v.x * rx, v.y, v.z * rz);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Contoured stylized feminine breastplate / torso shell with smooth waist taper
 * and sculpted upper-chest contour.
 */
function createFeminineTorsoGeo(
  shoulderW: number,
  waistW: number,
  height: number,
  chestD: number,
  waistD: number
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(1, 1, height, 14, 4);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const halfH = Math.max(1e-4, height * 0.5);

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = clamp01(v.y / (2 * halfH) + 0.5); // 0 bottom waist .. 1 top collar
    // Slight athletic pinch just above waist (t~0.2) and broad collarbone/chest (t~0.75)
    const pinch = t < 0.35 ? 1 - 0.08 * Math.sin((t / 0.35) * Math.PI) : 1;
    const rx = lerp(waistW * 0.5, shoulderW * 0.5, Math.pow(t, 0.85)) * pinch;
    const rz = lerp(waistD * 0.5, chestD * 0.5, t) * pinch;
    let z = v.z * rz;
    // Sculpted feminine chest contour on front (+Z) between t = 0.42 and t = 0.88
    if (v.z > 0.15 && t > 0.38 && t < 0.92) {
      const bustCurve = Math.sin(((t - 0.38) / 0.54) * Math.PI);
      const twinContour = 0.72 + 0.28 * Math.abs(Math.sin(v.x * 2.1));
      z += bustCurve * twinContour * chestD * 0.14;
    }
    v.set(v.x * rx, v.y, z);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved beveled Nordic battleaxe blade half-wing (extruded crescent with bevel).
 */
function createCurvedAxeBladeGeo(
  innerR: number,
  outerR: number,
  halfSpan: number,
  thickness: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(innerR, -halfSpan * 0.34);
  shape.quadraticCurveTo(outerR * 0.66, -halfSpan * 0.62, outerR * 0.94, -halfSpan);
  shape.quadraticCurveTo(outerR * 1.12, 0, outerR * 0.94, halfSpan);
  shape.quadraticCurveTo(outerR * 0.66, halfSpan * 0.62, innerR, halfSpan * 0.34);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.45,
    bevelSize: thickness * 0.55,
    bevelSegments: 1,
    curveSegments: 8
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved split-skirt tasset panel with subtle outward flare and rounded bottom hem.
 */
function createSkirtPanelGeo(
  topW: number,
  botW: number,
  height: number,
  depth: number
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(1, height, depth, 2, 3, 1);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const halfH = Math.max(1e-4, height * 0.5);

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = clamp01(v.y / (2 * halfH) + 0.5); // 0 bottom hem, 1 top waist
    const w = lerp(botW, topW, t);
    const curveZ = (1 - t) * 0.045 - Math.abs(v.x) * 0.06;
    v.set(v.x * w, v.y, v.z + curveZ);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3D tapered crescent slash ribbon (`Estela de corte`) with orange -> bright-gold -> hot-yellow gradient
 * and vertical bevel ridge so it reads dynamically from isometric & side angles (never a flat circle).
 */
function createValkyrieSlashRibbonGeo(
  innerR: number,
  outerR: number,
  arcAngle: number,
  maxPitchY: number,
  segments = 36,
  isCore = false
): THREE.BufferGeometry {
  // 3 radial rings per angle slice: inner trail edge, glowing center crest, sharp outer blade edge
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cTail = new THREE.Color(isCore ? 0xff7b00 : 0xd93800);
  const cMid = new THREE.Color(isCore ? 0xfbbf24 : 0xff7b00);
  const cLead = new THREE.Color(isCore ? 0xfef9c3 : 0xfde047);
  const cTmp = new THREE.Color();

  for (let i = 0; i <= segments; i++) {
    const u = i / segments; // 0 = trailing tail, 1 = leading axe edge
    const ang = (1 - u) * arcAngle;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    // Taper radial width smoothly from sharp tail to wide fierce slash behind blade
    const widthEnvelope = Math.pow(Math.sin(Math.min(1, u * 1.05) * Math.PI * 0.5), 0.72);
    const curInner = lerp(outerR - 0.02, innerR, widthEnvelope);
    const curOuter = outerR + (isCore ? 0.02 : 0.06) * widthEnvelope;
    const curMid = (curInner + curOuter) * 0.5;
    // Slight helical height wave along trail so it has genuine 3D sweep volume
    const yWave = Math.sin(u * Math.PI * 1.15 - 0.25) * maxPitchY;
    const crestLift = (isCore ? 0.038 : 0.065) * widthEnvelope;

    positions.push(
      ca * curInner, yWave - crestLift * 0.45, sa * curInner,
      ca * curMid, yWave + crestLift, sa * curMid,
      ca * curOuter, yWave, sa * curOuter
    );

    // Vertex color gradient from fiery orange tail -> luminous gold -> incandescent yellow edge
    const fade = Math.pow(u, isCore ? 1.15 : 0.95);
    cTmp.copy(cTail).lerp(cMid, clamp01(u * 1.4)).lerp(cLead, clamp01((u - 0.45) / 0.55));
    const innerTint = fade * (isCore ? 0.45 : 0.35);
    const midTint = fade * (isCore ? 1.0 : 0.92);
    const outerTint = fade * (isCore ? 1.0 : 1.0);
    colors.push(
      cTmp.r * innerTint, cTmp.g * innerTint, cTmp.b * innerTint,
      cTmp.r * midTint, cTmp.g * midTint, cTmp.b * midTint,
      Math.min(1, cTmp.r * outerTint * 1.12), Math.min(1, cTmp.g * outerTint * 1.12), Math.min(1, cTmp.b * outerTint * 1.1)
    );
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
    indices.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an independent, stylized Clash Royale-inspired female warrior **VALQUIRIA**
 * on a cloned `skeleton_warrior` rig:
 * - Zero modifications to Guardián (`skeleton_warrior`), Demonio de Fuego, or Gólem de Piedra.
 * - Sculpted feminine athletic anatomy (defined waist, contoured breastplate, toned arms & legs).
 * - Expressive open female face (large eyes, eyebrows, nose, determined mouth), metallic circlet diadem,
 *   and long coppery-red hair with articulated high ponytail.
 * - Nordic fantasy armor in silver steel, aged gold, brown leather, dark crimson skirt & small fluttering shoulder cape.
 * - Real 3D double-bit Nordic battleaxe properly anchored to `handSlotR`.
 */
export function attachValkyrieEquipment(
  clone: THREE.Object3D,
  team: 'blue' | 'red',
  options?: { castShadow?: boolean }
): ValkyrieEquipmentResult {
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

  // 1. Inspect bone hierarchy & Guard bounds BEFORE hiding original skeleton meshes
  const anchorMap = inspectKayKitBoneHierarchy<THREE.Bone>(clone);
  const {
    proportions: p,
    headCenter,
    headSize,
    chestCenterY,
    cloneMinY
  } = measureGuardBaseMetrics(clone, anchorMap);

  // Hide original skeleton meshes ONLY on Valkyrie's clone while keeping all bones intact
  clone.traverse((child) => {
    if ((child as THREE.Mesh).isMesh || (child as THREE.SkinnedMesh).isSkinnedMesh) {
      child.visible = false;
    }
  });

  // 2. Stylized Clean Nordic Fantasy Palette (Clash Royale aesthetic)
  const skinMat = trackStdMat({
    color: 0xf4c29f,
    roughness: 0.62,
    metalness: 0.02,
    emissive: 0x3a1c10,
    emissiveIntensity: 0.08
  });
  const blushMat = trackStdMat({
    color: 0xe88d7c,
    roughness: 0.68,
    metalness: 0.0
  });
  const lipMat = trackStdMat({
    color: 0xc8645a,
    roughness: 0.52,
    metalness: 0.04
  });
  const eyeWhiteMat = trackStdMat({
    color: 0xfefefe,
    roughness: 0.25,
    metalness: 0.0,
    emissive: 0xffffff,
    emissiveIntensity: 0.14
  });
  const eyeIrisMat = trackStdMat({
    color: 0x1ea896,
    roughness: 0.22,
    metalness: 0.08,
    emissive: 0x0d9488,
    emissiveIntensity: 0.28
  });
  const darkFeatureMat = trackStdMat({
    color: 0x1e1410,
    roughness: 0.42,
    metalness: 0.05
  });
  const copperHairMat = trackStdMat({
    color: 0xc84a1e,
    roughness: 0.48,
    metalness: 0.12,
    emissive: 0x451406,
    emissiveIntensity: 0.12
  });
  const copperHighlightMat = trackStdMat({
    color: 0xe3692c,
    roughness: 0.44,
    metalness: 0.14,
    emissive: 0x4f1a08,
    emissiveIntensity: 0.10
  });
  const browMat = trackStdMat({
    color: 0x8d2f12,
    roughness: 0.54,
    metalness: 0.05
  });
  const silverArmorMat = trackStdMat({
    color: 0xc2cbd8,
    roughness: 0.28,
    metalness: 0.74
  });
  const steelBladeMat = trackStdMat({
    color: 0xdfe6f0,
    roughness: 0.20,
    metalness: 0.84,
    emissive: 0x1e293b,
    emissiveIntensity: 0.08
  });
  const darkSteelMat = trackStdMat({
    color: 0x5c6676,
    roughness: 0.36,
    metalness: 0.68
  });
  const agedGoldMat = trackStdMat({
    color: 0xd8a642,
    roughness: 0.28,
    metalness: 0.78,
    emissive: 0x3b2606,
    emissiveIntensity: 0.12
  });
  const leatherMat = trackStdMat({
    color: 0x6b3e24,
    roughness: 0.72,
    metalness: 0.06
  });
  const darkLeatherMat = trackStdMat({
    color: 0x482817,
    roughness: 0.78,
    metalness: 0.05
  });
  const furTrimMat = trackStdMat({
    color: 0xd8c8b4,
    roughness: 0.86,
    metalness: 0.02
  });
  const crimsonClothMat = trackStdMat({
    color: 0x991f2a,
    roughness: 0.68,
    metalness: 0.04,
    side: THREE.DoubleSide
  });
  const teamTrimMat = trackStdMat({
    color: team === 'blue' ? 0x38bdf8 : 0xf43f5e,
    roughness: 0.26,
    metalness: 0.25,
    emissive: team === 'blue' ? 0x0284c7 : 0xbe123c,
    emissiveIntensity: 0.55,
    preserveOriginalEmissive: true
  });

  // 3. Resolve exact bone chains on cloned rig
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
  // A. SCULPTED ATHLETIC FEMALE TORSO + NORDIC BREASTPLATE + SHOULDER CAPE
  // -------------------------------------------------------------------------
  const capeSeg0 = new THREE.Group();
  capeSeg0.name = 'Valkyrie_Cape_Seg0';
  const capeSeg1 = new THREE.Group();
  capeSeg1.name = 'Valkyrie_Cape_Seg1';

  if (chestBone) {
    const chestGroup = new THREE.Group();
    chestGroup.name = 'Valkyrie_Torso';
    chestGroup.position.set(0, chestCenterY * 0.80 + 0.04, 0);

    const shoulderW = Math.max(0.76, p.cuirassWidth * 0.88);
    const waistW = shoulderW * 0.62;
    const ch = Math.max(0.54, p.cuirassHeight * 0.78);
    const chestD = Math.max(0.45, p.cuirassDepth * 0.76);
    const waistD = chestD * 0.74;

    // Crimson Nordic tunic underlayer framing upper chest & shoulders
    const tunicGeo = trackGeo(createFeminineTorsoGeo(shoulderW * 0.96, waistW * 0.94, ch * 1.00, chestD * 0.94, waistD * 0.95));
    const tunicMesh = makeMesh(tunicGeo, crimsonClothMat, 'ValkyrieTunicBase');
    chestGroup.add(tunicMesh);

    // Sculpted silver Nordic breastplate contoured cleanly to athletic ribcage
    const breastplateGeo = trackGeo(createFeminineTorsoGeo(shoulderW, waistW * 1.02, ch * 0.84, chestD * 1.06, waistD * 1.02));
    const breastplateMesh = makeMesh(breastplateGeo, silverArmorMat, 'ValkyrieBreastplate');
    breastplateMesh.position.y = -ch * 0.03;
    chestGroup.add(breastplateMesh);

    // Overlapping lower ribcage armor plate + aged-gold Nordic chest trim & medallion
    const lowerPlateGeo = trackGeo(createSculptedLimbGeo(waistW * 0.56, waistD * 0.54, waistW * 0.48, waistD * 0.48, ch * 0.30, 12, 2));
    const lowerPlate = makeMesh(lowerPlateGeo, darkSteelMat, 'ValkyrieLowerPlate');
    lowerPlate.position.set(0, -ch * 0.34, 0.01);
    chestGroup.add(lowerPlate);

    const chestTrimGeo = trackGeo(new THREE.TorusGeometry(shoulderW * 0.34, 0.024, 6, 14, Math.PI));
    const chestTrim = makeMesh(chestTrimGeo, agedGoldMat, 'ValkyrieChestGoldTrim');
    chestTrim.position.set(0, ch * 0.22, chestD * 0.42);
    chestTrim.rotation.set(0.28, 0, Math.PI);
    chestGroup.add(chestTrim);

    const broochGeo = trackGeo(new THREE.CylinderGeometry(0.066, 0.066, 0.036, 8));
    broochGeo.rotateX(Math.PI * 0.5);
    const brooch = makeMesh(broochGeo, agedGoldMat, 'ValkyrieChestBrooch');
    brooch.position.set(0, ch * 0.12, chestD * 0.54);
    chestGroup.add(brooch);

    const broochGemGeo = trackGeo(new THREE.OctahedronGeometry(0.036, 0));
    const broochGem = makeMesh(broochGemGeo, teamTrimMat, 'ValkyrieChestTeamGem', true);
    broochGem.position.set(0, ch * 0.12, chestD * 0.57);
    broochGem.scale.set(1, 1.15, 0.55);
    chestGroup.add(broochGem);

    // Upper collarbone neckline kept cleanly BELOW chin clearance!
    const upperSkinGeo = trackGeo(createSculptedLimbGeo(shoulderW * 0.33, chestD * 0.30, shoulderW * 0.42, chestD * 0.36, ch * 0.14, 12, 1));
    const upperSkin = makeMesh(upperSkinGeo, skinMat, 'ValkyrieCollarSkin');
    upperSkin.position.set(0, ch * 0.38, 0.01);
    chestGroup.add(upperSkin);

    const strapGeo = trackGeo(new THREE.BoxGeometry(0.065, ch * 0.72, chestD * 1.06));
    for (const side of [-1, 1] as const) {
      const strap = makeMesh(strapGeo, leatherMat, `ValkyrieHarnessStrap_${side < 0 ? 'R' : 'L'}`);
      strap.position.set(side * shoulderW * 0.25, ch * 0.06, 0);
      strap.rotation.z = side * 0.16;
      chestGroup.add(strap);
    }

    // Articulated crimson Nordic battle cape draped behind shoulders
    const capeMount = new THREE.Group();
    capeMount.name = 'Valkyrie_CapeMount';
    capeMount.position.set(0, ch * 0.34, -chestD * 0.46);

    const claspGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.028, 8));
    claspGeo.rotateX(Math.PI * 0.5);
    for (const side of [-1, 1] as const) {
      const clasp = makeMesh(claspGeo, agedGoldMat, `ValkyrieCapeClasp_${side < 0 ? 'R' : 'L'}`);
      clasp.position.set(side * shoulderW * 0.28, 0.02, 0.03);
      capeMount.add(clasp);
    }

    capeSeg0.position.set(0, 0, 0);
    capeSeg0.rotation.x = 0.18;
    const capeTopGeo = trackGeo(createSkirtPanelGeo(shoulderW * 0.72, shoulderW * 0.88, 0.40, 0.032));
    const capeTopMesh = makeMesh(capeTopGeo, crimsonClothMat, 'ValkyrieCapeUpper');
    capeTopMesh.position.set(0, -0.20, -0.02);
    capeSeg0.add(capeTopMesh);

    capeSeg1.position.set(0, -0.38, -0.02);
    capeSeg1.rotation.x = 0.08;
    const capeBotGeo = trackGeo(createSkirtPanelGeo(shoulderW * 0.88, shoulderW * 1.00, 0.38, 0.028));
    const capeBotMesh = makeMesh(capeBotGeo, crimsonClothMat, 'ValkyrieCapeLower');
    capeBotMesh.position.set(0, -0.18, 0);
    const capeGoldTrimGeo = trackGeo(new THREE.BoxGeometry(shoulderW * 1.00, 0.048, 0.034));
    const capeGoldTrim = makeMesh(capeGoldTrimGeo, agedGoldMat, 'ValkyrieCapeHemTrim');
    capeGoldTrim.position.set(0, -0.34, -0.035);
    capeSeg1.add(capeBotMesh, capeGoldTrim);

    capeSeg0.add(capeSeg1);
    capeMount.add(capeSeg0);
    chestGroup.add(capeMount);

    chestBone.add(chestGroup);
    armorGroups.push(chestGroup);
  }

  // -------------------------------------------------------------------------
  // B. DEFINED ATHLETIC WAIST (spineBone)
  // -------------------------------------------------------------------------
  if (spineBone) {
    const waistGroup = new THREE.Group();
    waistGroup.name = 'Valkyrie_Waist';
    waistGroup.position.set(0, 0.06, 0);

    const ww = Math.max(0.42, p.beltWidth * 0.62);
    const wd = Math.max(0.30, p.beltDepth * 0.60);
    const waistCoreGeo = trackGeo(createSculptedLimbGeo(ww * 0.52, wd * 0.52, ww * 0.48, wd * 0.48, 0.26, 12, 2));
    const waistCore = makeMesh(waistCoreGeo, crimsonClothMat, 'ValkyrieWaistCore');
    waistGroup.add(waistCore);

    const corsetGeo = trackGeo(createSculptedLimbGeo(ww * 0.55, wd * 0.55, ww * 0.52, wd * 0.52, 0.18, 12, 1));
    const corset = makeMesh(corsetGeo, darkLeatherMat, 'ValkyrieWaistCorset');
    corset.position.y = -0.02;
    waistGroup.add(corset);

    spineBone.add(waistGroup);
    armorGroups.push(waistGroup);
  }

  // -------------------------------------------------------------------------
  // C. LEATHER BELT, ORNATE BUCKLE & SPLIT BATTLE SKIRT (hipsBone)
  // -------------------------------------------------------------------------
  const skirtFlaps: ValkyrieFxHandles['skirtFlaps'] = [];
  if (hipsBone) {
    const pelvisGroup = new THREE.Group();
    pelvisGroup.name = 'Valkyrie_Pelvis';
    pelvisGroup.position.set(0, 0.02, 0);

    const bw = Math.max(0.48, p.beltWidth * 0.70);
    const bd = Math.max(0.34, p.beltDepth * 0.68);

    const hipBaseGeo = trackGeo(createSculptedLimbGeo(bw * 0.52, bd * 0.52, bw * 0.46, bd * 0.46, 0.22, 12, 1));
    const hipBase = makeMesh(hipBaseGeo, darkLeatherMat, 'ValkyrieHipBase');
    hipBase.position.y = -0.04;
    pelvisGroup.add(hipBase);

    const beltGeo = trackGeo(createSculptedLimbGeo(bw * 0.58, bd * 0.58, bw * 0.60, bd * 0.60, 0.12, 14, 1));
    const belt = makeMesh(beltGeo, leatherMat, 'ValkyrieLeatherBelt');
    belt.position.y = 0.05;
    pelvisGroup.add(belt);

    const buckleGeo = trackGeo(new THREE.CylinderGeometry(0.078, 0.078, 0.046, 8));
    buckleGeo.rotateX(Math.PI * 0.5);
    const buckle = makeMesh(buckleGeo, agedGoldMat, 'ValkyrieBeltBuckle');
    buckle.position.set(0, 0.05, bd * 0.58);
    pelvisGroup.add(buckle);

    const beltGemGeo = trackGeo(new THREE.OctahedronGeometry(0.040, 0));
    const beltGem = makeMesh(beltGemGeo, teamTrimMat, 'ValkyrieBeltTeamGem', true);
    beltGem.position.set(0, 0.05, bd * 0.62);
    beltGem.scale.set(1, 1.1, 0.55);
    pelvisGroup.add(beltGem);

    const hipPlateGeo = trackGeo(createSkirtPanelGeo(0.16, 0.20, 0.16, 0.034));
    for (const side of [-1, 1] as const) {
      const hp = makeMesh(hipPlateGeo, silverArmorMat, `ValkyrieHipPlate_${side < 0 ? 'R' : 'L'}`);
      hp.position.set(side * bw * 0.62, -0.02, 0.01);
      hp.rotation.set(0, side * Math.PI * 0.5, side * -0.18);
      pelvisGroup.add(hp);
    }

    const flapConfigs = [
      { name: 'FrontL', yaw: 0.34, rx: -0.22, rz: 0.08, w: 0.19, h: 0.30, frontW: 1, sideW: 0.35 },
      { name: 'FrontR', yaw: -0.34, rx: -0.22, rz: -0.08, w: 0.19, h: 0.30, frontW: 1, sideW: -0.35 },
      { name: 'SideL', yaw: Math.PI * 0.5, rx: -0.20, rz: 0.14, w: 0.21, h: 0.31, frontW: 0.2, sideW: 1 },
      { name: 'SideR', yaw: -Math.PI * 0.5, rx: -0.20, rz: -0.14, w: 0.21, h: 0.31, frontW: 0.2, sideW: -1 },
      { name: 'BackL', yaw: Math.PI - 0.38, rx: -0.24, rz: 0.06, w: 0.21, h: 0.32, frontW: -0.9, sideW: 0.4 },
      { name: 'BackR', yaw: -Math.PI + 0.38, rx: -0.24, rz: -0.06, w: 0.21, h: 0.32, frontW: -0.9, sideW: -0.4 }
    ];

    for (const fc of flapConfigs) {
      const flapAnchor = new THREE.Group();
      flapAnchor.name = `Valkyrie_SkirtFlap_${fc.name}`;
      const radX = Math.sin(fc.yaw) * bw * 0.54;
      const radZ = Math.cos(fc.yaw) * bd * 0.54;
      flapAnchor.position.set(radX, 0.01, radZ);

      const flapPivot = new THREE.Group();
      flapPivot.rotation.set(fc.rx, fc.yaw, 0);

      const panelGeo = trackGeo(createSkirtPanelGeo(fc.w * 0.78, fc.w * 1.15, fc.h, 0.030));
      const panelMesh = makeMesh(panelGeo, crimsonClothMat, `ValkyrieSkirtMesh_${fc.name}`);
      panelMesh.position.y = -fc.h * 0.5;
      flapPivot.add(panelMesh);

      const borderGeo = trackGeo(new THREE.BoxGeometry(fc.w * 1.16, 0.044, 0.034));
      const borderMesh = makeMesh(borderGeo, leatherMat, `ValkyrieSkirtTrim_${fc.name}`);
      borderMesh.position.set(0, -fc.h + 0.02, 0.042);
      flapPivot.add(borderMesh);

      const studGeo = trackGeo(new THREE.OctahedronGeometry(0.020, 0));
      const stud = makeMesh(studGeo, agedGoldMat, `ValkyrieSkirtStud_${fc.name}`, true);
      stud.position.set(0, -fc.h * 0.65, 0.036);
      flapPivot.add(stud);

      flapAnchor.add(flapPivot);
      pelvisGroup.add(flapAnchor);
      skirtFlaps.push({
        group: flapPivot,
        baseRotX: fc.rx,
        baseRotZ: 0,
        sideWeight: fc.sideW,
        frontWeight: fc.frontW
      });
    }

    hipsBone.add(pelvisGroup);
    armorGroups.push(pelvisGroup);
  }

  // -------------------------------------------------------------------------
  // D. PROPORTIONED FEMALE HEAD, CLEAR NECK, SYMMETRIC DIADEM & COPPER PONYTAIL
  // -------------------------------------------------------------------------
  const ponytailRoot = new THREE.Group();
  ponytailRoot.name = 'Valkyrie_Ponytail_Root';
  const ponytailMid = new THREE.Group();
  ponytailMid.name = 'Valkyrie_Ponytail_Mid';
  const ponytailTip = new THREE.Group();
  ponytailTip.name = 'Valkyrie_Ponytail_Tip';

  if (headBone) {
    const headGroup = new THREE.Group();
    headGroup.name = 'Valkyrie_Head';

    // Balanced, near-spherical Clash Royale female head (~20% of body height, zero egg distortion,
    // raised cleanly above chest collar so chin NEVER sinks into torso during walk pitch!)
    const hx = 0.215;
    const hy = 0.220;
    const hz = 0.210;
    const cy = 0.345;

    // Clearly defined slender feminine neck connecting collar (y~0.04) up to jawline (y~0.24)
    const neckGeo = trackGeo(createSculptedLimbGeo(hx * 0.34, hz * 0.34, hx * 0.42, hz * 0.40, 0.22, 10, 1));
    const neckMesh = makeMesh(neckGeo, skinMat, 'Valkyrie_Neck');
    neckMesh.position.set(0, 0.13, -0.01);
    headGroup.add(neckMesh);

    // Smooth stylized rounded-oval head + chin resting strictly above collarbone
    const craniumGeo = trackGeo(new THREE.SphereGeometry(1, 16, 14));
    const cranium = makeMesh(craniumGeo, skinMat, 'ValkyrieHeadCranium');
    cranium.position.set(0, cy, 0.015);
    cranium.scale.set(hx, hy, hz);
    headGroup.add(cranium);

    const chinGeo = trackGeo(new THREE.SphereGeometry(1, 12, 10));
    const chin = makeMesh(chinGeo, skinMat, 'ValkyrieChin');
    chin.position.set(0, cy - hy * 0.36, 0.045);
    chin.scale.set(hx * 0.62, hy * 0.36, hz * 0.68);
    headGroup.add(chin);

    // Warm rosy cheek highlights
    const cheekGeo = trackGeo(new THREE.SphereGeometry(0.034, 8, 6));
    for (const side of [-1, 1] as const) {
      const cheek = makeMesh(cheekGeo, blushMat, `ValkyrieCheek_${side < 0 ? 'R' : 'L'}`, true);
      cheek.position.set(side * hx * 0.56, cy - hy * 0.14, hz * 0.76);
      cheek.scale.set(1.15, 0.72, 0.45);
      headGroup.add(cheek);
    }

    // Large expressive Clash-style eyes
    const scleraGeo = trackGeo(new THREE.SphereGeometry(hx * 0.22, 10, 8));
    const irisGeo = trackGeo(new THREE.SphereGeometry(hx * 0.14, 10, 8));
    const pupilGeo = trackGeo(new THREE.SphereGeometry(hx * 0.08, 8, 6));
    const catchGeo = trackGeo(new THREE.SphereGeometry(hx * 0.04, 6, 6));
    const browGeo = trackGeo(new THREE.BoxGeometry(hx * 0.34, hy * 0.08, hz * 0.09));
    const lashGeo = trackGeo(new THREE.BoxGeometry(hx * 0.32, hy * 0.06, hz * 0.08));

    for (const side of [-1, 1] as const) {
      const ex = side * hx * 0.39;
      const ey = cy + hy * 0.06;
      const ez = hz * 0.90;

      const sclera = makeMesh(scleraGeo, eyeWhiteMat, `ValkyrieEyeWhite_${side < 0 ? 'R' : 'L'}`, true);
      sclera.position.set(ex, ey, ez);
      sclera.scale.set(1.0, 1.12, 0.48);

      const iris = makeMesh(irisGeo, eyeIrisMat, `ValkyrieEyeIris_${side < 0 ? 'R' : 'L'}`, true);
      iris.position.set(ex, ey, ez + hz * 0.08);
      iris.scale.set(1.0, 1.10, 0.45);

      const pupil = makeMesh(pupilGeo, darkFeatureMat, `ValkyrieEyePupil_${side < 0 ? 'R' : 'L'}`, true);
      pupil.position.set(ex, ey, ez + hz * 0.12);
      pupil.scale.set(1.0, 1.08, 0.42);

      const catchlight = makeMesh(catchGeo, eyeWhiteMat, `ValkyrieEyeHighlight_${side < 0 ? 'R' : 'L'}`, true);
      catchlight.position.set(ex + hx * 0.05, ey + hy * 0.06, ez + hz * 0.15);

      const lash = makeMesh(lashGeo, darkFeatureMat, `ValkyrieLash_${side < 0 ? 'R' : 'L'}`, true);
      lash.position.set(ex, ey + hy * 0.17, ez + hz * 0.07);
      lash.rotation.z = side * -0.12;

      const brow = makeMesh(browGeo, browMat, `ValkyrieBrow_${side < 0 ? 'R' : 'L'}`, true);
      brow.position.set(ex, ey + hy * 0.31, ez + hz * 0.08);
      brow.rotation.z = side * -0.18;

      headGroup.add(sclera, iris, pupil, catchlight, lash, brow);
    }

    // Stylized feminine nose + confident determined smile
    const noseGeo = trackGeo(new THREE.ConeGeometry(hx * 0.10, hy * 0.18, 6));
    noseGeo.rotateX(Math.PI * 0.36);
    const nose = makeMesh(noseGeo, skinMat, 'ValkyrieNose', true);
    nose.position.set(0, cy - hy * 0.10, hz * 1.00);
    headGroup.add(nose);

    const mouthGeo = trackGeo(new THREE.TorusGeometry(hx * 0.17, hy * 0.036, 5, 10, Math.PI));
    const mouth = makeMesh(mouthGeo, lipMat, 'ValkyrieMouth', true);
    mouth.position.set(0, cy - hy * 0.31, hz * 0.89);
    mouth.rotation.set(0.18, 0, Math.PI);
    headGroup.add(mouth);

    // Snug fitted coppery-red hair crown (hugs cranium without mushrooming during walk)
    const hairCapGeo = trackGeo(new THREE.SphereGeometry(1, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62));
    const hairCap = makeMesh(hairCapGeo, copperHairMat, 'ValkyrieHairCap');
    hairCap.position.set(0, cy + hy * 0.06, -0.01);
    hairCap.rotation.x = -0.24;
    hairCap.scale.set(hx * 1.05, hy * 1.04, hz * 1.06);
    headGroup.add(hairCap);

    const bangGeo = trackGeo(createSculptedLimbGeo(hx * 0.22, hz * 0.16, hx * 0.09, hz * 0.09, hy * 0.50, 8, 2, 0.15));
    const sideLockGeo = trackGeo(createSculptedLimbGeo(hx * 0.16, hz * 0.16, hx * 0.06, hz * 0.06, hy * 0.86, 8, 2, 0.10));
    for (const side of [-1, 1] as const) {
      const bang = makeMesh(bangGeo, side > 0 ? copperHighlightMat : copperHairMat, `ValkyrieHairBang_${side < 0 ? 'R' : 'L'}`);
      bang.position.set(side * hx * 0.42, cy + hy * 0.54, hz * 0.66);
      bang.rotation.set(0.50, side * 0.24, side * -0.58);
      headGroup.add(bang);

      const lock = makeMesh(sideLockGeo, copperHairMat, `ValkyrieHairStrand_${side < 0 ? 'R' : 'L'}`);
      lock.position.set(side * hx * 0.88, cy - hy * 0.10, hz * 0.24);
      lock.rotation.set(0.14, 0, side * 0.14);
      headGroup.add(lock);
    }

    // Bilaterally symmetric open Nordic metallic warrior diadem / circlet centered around x=0
    const diademArc = Math.PI * 1.24;
    const diademBandGeo = trackGeo(new THREE.TorusGeometry(hx * 1.05, 0.022, 6, 18, diademArc));
    // Center arc peak along +Y in XY plane so rotation.x maps it symmetrically onto +Z forehead
    diademBandGeo.rotateZ((Math.PI - diademArc) * 0.5);
    const diademBand = makeMesh(diademBandGeo, silverArmorMat, 'Valkyrie_Diadem');
    diademBand.position.set(0, cy + hy * 0.50, 0.015);
    diademBand.rotation.set(Math.PI * 0.5 - 0.16, 0, 0);
    headGroup.add(diademBand);

    const diademCrestGeo = trackGeo(new THREE.ConeGeometry(hx * 0.15, hy * 0.24, 4));
    const diademCrest = makeMesh(diademCrestGeo, agedGoldMat, 'ValkyrieDiademCrest');
    diademCrest.position.set(0, cy + hy * 0.62, hz * 0.96);
    diademCrest.rotation.x = 0.22;
    headGroup.add(diademCrest);

    const diademGemGeo = trackGeo(new THREE.OctahedronGeometry(0.025, 0));
    const diademGem = makeMesh(diademGemGeo, teamTrimMat, 'ValkyrieDiademGem', true);
    diademGem.position.set(0, cy + hy * 0.54, hz * 1.02);
    diademGem.scale.set(0.9, 1.2, 0.5);
    headGroup.add(diademGem);

    const wingGeo = trackGeo(createSkirtPanelGeo(0.055, 0.10, 0.11, 0.015));
    for (const side of [-1, 1] as const) {
      const wing = makeMesh(wingGeo, agedGoldMat, `ValkyrieDiademWing_${side < 0 ? 'R' : 'L'}`);
      wing.position.set(side * hx * 1.02, cy + hy * 0.54, hz * 0.14);
      wing.rotation.set(-0.32, side * Math.PI * 0.45, side * -0.34);
      headGroup.add(wing);
    }

    // High articulated 3-segment coppery ponytail flowing cleanly behind head (-Z)
    ponytailRoot.position.set(0, cy + hy * 0.46, -hz * 0.90);
    ponytailRoot.rotation.x = 0.32;

    const cuffGeo = trackGeo(new THREE.CylinderGeometry(hx * 0.25, hx * 0.28, 0.065, 10));
    const cuff = makeMesh(cuffGeo, agedGoldMat, 'ValkyriePonytailCuff');
    cuff.rotation.x = Math.PI * 0.42;
    ponytailRoot.add(cuff);

    const tail0Geo = trackGeo(createSculptedLimbGeo(hx * 0.25, hz * 0.24, hx * 0.36, hz * 0.32, hy * 0.88, 10, 2, 0.16));
    const tail0 = makeMesh(tail0Geo, copperHairMat, 'ValkyriePonytailSeg0');
    tail0.position.set(0, -hy * 0.38, -hz * 0.26);
    tail0.rotation.x = -0.44;
    ponytailRoot.add(tail0);

    ponytailMid.position.set(0, -hy * 0.74, -hz * 0.46);
    const tail1Geo = trackGeo(createSculptedLimbGeo(hx * 0.34, hz * 0.30, hx * 0.26, hz * 0.22, hy * 0.88, 10, 2, 0.10));
    const tail1 = makeMesh(tail1Geo, copperHighlightMat, 'ValkyriePonytailSeg1');
    tail1.position.set(0, -hy * 0.40, -hz * 0.10);
    tail1.rotation.x = -0.22;
    ponytailMid.add(tail1);

    ponytailTip.position.set(0, -hy * 0.78, -hz * 0.16);
    const tail2Geo = trackGeo(new THREE.ConeGeometry(hx * 0.25, hy * 0.70, 8));
    tail2Geo.rotateX(Math.PI);
    const tail2 = makeMesh(tail2Geo, copperHairMat, 'ValkyriePonytailTipMesh');
    tail2.position.set(0, -hy * 0.32, -hz * 0.04);
    ponytailTip.add(tail2);

    ponytailMid.add(ponytailTip);
    ponytailRoot.add(ponytailMid);
    headGroup.add(ponytailRoot);

    headBone.add(headGroup);
    armorGroups.push(headGroup);
  }

  // -------------------------------------------------------------------------
  // E. ASYMMETRIC PAULDRONS + ROBUST TONED ARMS + FOREARM BRACERS + GAUNTLETS
  // -------------------------------------------------------------------------
  const buildArmChain = (
    upperBone: THREE.Bone | null,
    lowerBone: THREE.Bone | null,
    handBone: THREE.Bone | null,
    side: -1 | 1,
    label: 'L' | 'R'
  ) => {
    const isLeftBigPauldron = label === 'L';

    if (upperBone) {
      const armSeg = getBoneSegmentVec(upperBone, lowerBone, new THREE.Vector3(0, 0.24, 0));
      const armLen = Math.max(0.22, armSeg.length() * 1.08);
      const armDir = armSeg.clone().normalize();
      const armQuat = new THREE.Quaternion().setFromUnitVectors(UP_Y, armDir);

      const shoulderGroup = new THREE.Group();
      shoulderGroup.name = `Valkyrie_Shoulder_${label}`;
      shoulderGroup.position.set(side * 0.04, 0.025, 0);

      // Differentiated robust asymmetric shoulder pauldrons
      const pScale = isLeftBigPauldron ? 1.24 : 0.98;
      const pauldronMainGeo = trackGeo(new THREE.SphereGeometry(0.168 * pScale, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56));
      const pauldronMain = makeMesh(pauldronMainGeo, silverArmorMat, `Valkyrie_Pauldron_${label}`);
      pauldronMain.position.set(side * 0.055, 0.05, 0);
      pauldronMain.rotation.z = side * -0.46;
      pauldronMain.scale.set(1.08, 0.88, 1.14);
      shoulderGroup.add(pauldronMain);

      const pauldronRimGeo = trackGeo(new THREE.TorusGeometry(0.165 * pScale, 0.020, 5, 12));
      const pauldronRim = makeMesh(pauldronRimGeo, agedGoldMat, `ValkyriePauldronTrim_${label}`);
      pauldronRim.position.set(side * 0.055, 0.04, 0);
      pauldronRim.rotation.set(Math.PI * 0.5, side * -0.46, 0);
      shoulderGroup.add(pauldronRim);

      if (isLeftBigPauldron) {
        const subPlateGeo = trackGeo(new THREE.SphereGeometry(0.145, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.45));
        const subPlate = makeMesh(subPlateGeo, darkSteelMat, 'ValkyriePauldronTier_L');
        subPlate.position.set(side * 0.088, -0.025, 0);
        subPlate.rotation.z = side * -0.62;
        shoulderGroup.add(subPlate);

        const bossGeo = trackGeo(new THREE.ConeGeometry(0.044, 0.07, 6));
        const boss = makeMesh(bossGeo, agedGoldMat, 'ValkyriePauldronBoss_L');
        boss.position.set(side * 0.16, 0.10, 0.02);
        boss.rotation.z = side * -0.82;
        shoulderGroup.add(boss);
      }

      // Strong toned athletic upper arm
      const bicepGroup = new THREE.Group();
      bicepGroup.name = `Valkyrie_UpperArm_${label}`;
      bicepGroup.position.copy(armSeg).multiplyScalar(0.54);
      bicepGroup.quaternion.copy(armQuat);
      const bicepGeo = trackGeo(createSculptedLimbGeo(0.112, 0.112, 0.092, 0.094, armLen, 10, 2, 0.14));
      const bicepMesh = makeMesh(bicepGeo, skinMat, `ValkyrieUpperArmMesh_${label}`);
      bicepGroup.add(bicepMesh);

      const armletGeo = trackGeo(new THREE.TorusGeometry(0.108, 0.016, 5, 12));
      armletGeo.rotateX(Math.PI * 0.5);
      const armlet = makeMesh(armletGeo, agedGoldMat, `ValkyrieArmlet_${label}`);
      armlet.position.y = armLen * 0.05;
      bicepGroup.add(armlet);

      shoulderGroup.add(bicepGroup);
      upperBone.add(shoulderGroup);
      armorGroups.push(shoulderGroup);
    }

    if (lowerBone) {
      const foreSeg = getBoneSegmentVec(lowerBone, handBone, new THREE.Vector3(0, 0.22, 0));
      const foreLen = Math.max(0.20, foreSeg.length() * 1.06);
      const foreDir = foreSeg.clone().normalize();
      const foreQuat = new THREE.Quaternion().setFromUnitVectors(UP_Y, foreDir);

      const forearmGroup = new THREE.Group();
      forearmGroup.name = `Valkyrie_Forearm_${label}`;
      forearmGroup.position.copy(foreSeg).multiplyScalar(0.50);
      forearmGroup.quaternion.copy(foreQuat);

      const foreSkinGeo = trackGeo(createSculptedLimbGeo(0.094, 0.094, 0.072, 0.074, foreLen, 10, 2, 0.09));
      const foreSkin = makeMesh(foreSkinGeo, skinMat, `ValkyrieForearmSkin_${label}`);
      forearmGroup.add(foreSkin);

      const bracerGeo = trackGeo(createSculptedLimbGeo(0.106, 0.108, 0.086, 0.088, foreLen * 0.72, 10, 2));
      const bracer = makeMesh(bracerGeo, silverArmorMat, `Valkyrie_Bracer_${label}`);
      bracer.position.y = foreLen * 0.08;
      forearmGroup.add(bracer);

      const strapBandGeo = trackGeo(createSculptedLimbGeo(0.108, 0.110, 0.106, 0.108, 0.046, 10, 1));
      const strapA = makeMesh(strapBandGeo, leatherMat, `ValkyrieBracerStrap_${label}`);
      strapA.position.y = -foreLen * 0.14;
      const trimB = makeMesh(strapBandGeo, agedGoldMat, `ValkyrieBracerTrim_${label}`);
      trimB.position.y = foreLen * 0.34;
      forearmGroup.add(strapA, trimB);

      lowerBone.add(forearmGroup);
      armorGroups.push(forearmGroup);
    }

    if (handBone) {
      const handGroup = new THREE.Group();
      handGroup.name = `Valkyrie_Gauntlet_${label}`;

      const palmGeo = trackGeo(createSculptedLimbGeo(0.080, 0.068, 0.072, 0.062, 0.13, 8, 1));
      const palm = makeMesh(palmGeo, leatherMat, `ValkyrieGauntletPalm_${label}`);
      palm.position.set(0, 0.045, 0.01);
      handGroup.add(palm);

      const knuckleGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.048, 0.066));
      const knuckle = makeMesh(knuckleGeo, silverArmorMat, `ValkyrieGauntletPlate_${label}`);
      knuckle.position.set(0, 0.08, 0.036);
      handGroup.add(knuckle);

      const fingerGeo = trackGeo(createSculptedLimbGeo(0.026, 0.026, 0.032, 0.032, 0.095, 6, 1));
      for (let f = 0; f < 3; f++) {
        const finger = makeMesh(fingerGeo, darkLeatherMat, `ValkyrieFinger_${label}_${f}`);
        if (label === 'R') {
          finger.position.set(0.042, 0.045 + (f - 1) * 0.040, 0.036);
          finger.rotation.set(0.65, 0, -Math.PI * 0.42);
        } else {
          finger.position.set((f - 1) * 0.040, 0.11, 0.048);
          finger.rotation.x = 0.65;
        }
        handGroup.add(finger);
      }

      handBone.add(handGroup);
      armorGroups.push(handGroup);
    }
  };

  buildArmChain(upperArmL, lowerArmL, wristL, 1, 'L');
  buildArmChain(upperArmR, lowerArmR, wristR, -1, 'R');

  // -------------------------------------------------------------------------
  // F. STRONG MUSCULAR LEGS: THIGHS, KNEE GUARDS, GREAVES & GROUNDED BOOTS
  // -------------------------------------------------------------------------
  const buildLegChain = (
    thighBone: THREE.Bone | null,
    shinBone: THREE.Bone | null,
    footBone: THREE.Bone | null,
    side: -1 | 1,
    label: 'L' | 'R'
  ) => {
    const stanceX = side * 0.035;

    if (thighBone) {
      const thighSeg = getBoneSegmentVec(thighBone, shinBone, new THREE.Vector3(0, 0.26, 0));
      const thighLen = Math.max(0.22, thighSeg.length());
      const thighDir = thighSeg.clone().normalize();
      const thighQuat = new THREE.Quaternion().setFromUnitVectors(UP_Y, thighDir);

      const thighGroup = new THREE.Group();
      thighGroup.name = `Valkyrie_Thigh_${label}`;
      thighGroup.position.set(stanceX, 0, 0);

      const thighBody = new THREE.Group();
      thighBody.position.copy(thighSeg).multiplyScalar(0.52);
      thighBody.quaternion.copy(thighQuat);

      const thighGeo = trackGeo(createSculptedLimbGeo(0.146, 0.152, 0.112, 0.116, thighLen * 0.98, 12, 2, 0.12));
      const thighMesh = makeMesh(thighGeo, skinMat, `ValkyrieThighSkin_${label}`);
      thighBody.add(thighMesh);

      const thighGuardGeo = trackGeo(createSculptedLimbGeo(0.154, 0.158, 0.130, 0.135, thighLen * 0.40, 10, 1));
      const thighGuard = makeMesh(thighGuardGeo, darkLeatherMat, `ValkyrieThighWrap_${label}`);
      thighGuard.position.y = thighLen * 0.24;
      thighBody.add(thighGuard);

      const cuissePlateGeo = trackGeo(createSkirtPanelGeo(0.12, 0.095, thighLen * 0.44, 0.028));
      const cuissePlate = makeMesh(cuissePlateGeo, silverArmorMat, `ValkyrieThighArmor_${label}`);
      cuissePlate.position.set(side * 0.096, 0.02, 0.048);
      cuissePlate.rotation.y = side * Math.PI * 0.36;
      thighBody.add(cuissePlate);

      thighGroup.add(thighBody);
      thighBone.add(thighGroup);
      armorGroups.push(thighGroup);
    }

    if (shinBone) {
      const shinSeg = getBoneSegmentVec(shinBone, footBone, new THREE.Vector3(0, 0.26, 0));
      const shinLen = Math.max(0.20, shinSeg.length());
      const shinDir = shinSeg.clone().normalize();
      const shinQuat = new THREE.Quaternion().setFromUnitVectors(UP_Y, shinDir);

      const shinGroup = new THREE.Group();
      shinGroup.name = `Valkyrie_Shin_${label}`;
      shinGroup.position.set(stanceX, 0, 0);

      const kneeGeo = trackGeo(new THREE.SphereGeometry(0.116, 10, 8));
      const kneeMesh = makeMesh(kneeGeo, silverArmorMat, `Valkyrie_Knee_${label}`);
      kneeMesh.position.set(0, 0.015, 0.082);
      kneeMesh.scale.set(0.96, 1.08, 0.68);
      shinGroup.add(kneeMesh);

      const kneeBossGeo = trackGeo(new THREE.OctahedronGeometry(0.038, 0));
      const kneeBoss = makeMesh(kneeBossGeo, agedGoldMat, `ValkyrieKneeTrim_${label}`, true);
      kneeBoss.position.set(0, 0.015, 0.145);
      kneeBoss.scale.set(0.9, 1.1, 0.5);
      shinGroup.add(kneeBoss);

      const shinBody = new THREE.Group();
      shinBody.position.copy(shinSeg).multiplyScalar(0.52);
      shinBody.quaternion.copy(shinQuat);

      const bootShaftGeo = trackGeo(createSculptedLimbGeo(0.124, 0.130, 0.094, 0.098, shinLen * 0.92, 12, 2, 0.13));
      const bootShaft = makeMesh(bootShaftGeo, leatherMat, `ValkyrieBootShaft_${label}`);
      shinBody.add(bootShaft);

      const furCuffGeo = trackGeo(createSculptedLimbGeo(0.140, 0.145, 0.128, 0.132, shinLen * 0.24, 10, 1));
      const furCuff = makeMesh(furCuffGeo, furTrimMat, `ValkyrieBootFur_${label}`);
      furCuff.position.y = -shinLen * 0.30;
      shinBody.add(furCuff);

      const greaveGeo = trackGeo(createSkirtPanelGeo(0.135, 0.105, shinLen * 0.70, 0.030));
      const greave = makeMesh(greaveGeo, silverArmorMat, `Valkyrie_Greave_${label}`);
      greave.position.set(0, -0.02, 0.095);
      shinBody.add(greave);

      shinGroup.add(shinBody);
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
      footGroup.name = `Valkyrie_Boot_${label}`;
      footGroup.position.set(stanceX, 0, 0);
      // Align footGroup upright in clone space so sole sits flush at y = cloneMinY (never dipping underground!)
      const cloneQuat = new THREE.Quaternion();
      clone.getWorldQuaternion(cloneQuat);
      const footQuat = new THREE.Quaternion();
      footBone.getWorldQuaternion(footQuat);
      footGroup.quaternion.copy(footQuat.invert().multiply(cloneQuat));

      const footH = Math.min(0.14, Math.max(0.10, distToFloor * 0.92));
      const footCenterY = -distToFloor + footH * 0.52;

      const bootSoleGeo = trackGeo(createSculptedLimbGeo(0.108, 0.165, 0.118, 0.180, footH, 10, 1));
      const bootSole = makeMesh(bootSoleGeo, darkLeatherMat, `ValkyrieBootSole_${label}`);
      bootSole.position.set(0, footCenterY, 0.055);
      footGroup.add(bootSole);

      const bootToeGeo = trackGeo(new THREE.SphereGeometry(0.096, 10, 8));
      const bootToe = makeMesh(bootToeGeo, leatherMat, `ValkyrieBootToe_${label}`);
      bootToe.position.set(0, footCenterY + footH * 0.04, 0.18);
      bootToe.scale.set(1.02, 0.72, 1.18);
      footGroup.add(bootToe);

      const toeCapGeo = trackGeo(new THREE.SphereGeometry(0.082, 8, 6));
      const toeCap = makeMesh(toeCapGeo, silverArmorMat, `ValkyrieBootToeCap_${label}`);
      toeCap.position.set(0, footCenterY + footH * 0.03, 0.215);
      toeCap.scale.set(0.96, 0.64, 0.98);
      footGroup.add(toeCap);

      footBone.add(footGroup);
      armorGroups.push(footGroup);
    }
  };

  buildLegChain(upperLegL, lowerLegL, footL, 1, 'L');
  buildLegChain(upperLegR, lowerLegR, footR, -1, 'R');

  // -------------------------------------------------------------------------
  // G. IMPOSING 3D DOUBLE-BIT NORDIC BATTLEAXE (anchored cleanly to handSlotR)
  // -------------------------------------------------------------------------
  const axeHandBone =
    anchorMap.handSlotR?.bone ||
    anchorMap.handR?.bone ||
    anchorMap.wristR?.bone ||
    lowerArmR ||
    chestBone;

  const axeGroup = new THREE.Group();
  axeGroup.name = 'Valkyrie_Battleaxe';

  const haftGeo = trackGeo(createSculptedLimbGeo(0.044, 0.044, 0.050, 0.050, 1.48, 8, 2));
  const haft = makeMesh(haftGeo, darkLeatherMat, 'ValkyrieAxeHaft');
  haft.position.y = 0.42;
  axeGroup.add(haft);

  const gripGeo = trackGeo(createSculptedLimbGeo(0.056, 0.056, 0.056, 0.056, 0.32, 8, 1));
  const grip = makeMesh(gripGeo, leatherMat, 'ValkyrieAxeGrip');
  grip.position.y = 0.04;
  axeGroup.add(grip);

  const pommelGeo = trackGeo(new THREE.SphereGeometry(0.068, 8, 6));
  const pommel = makeMesh(pommelGeo, agedGoldMat, 'ValkyrieAxePommel');
  pommel.position.y = -0.32;
  pommel.scale.set(1, 1.2, 1);
  axeGroup.add(pommel);

  const tasselGeo = trackGeo(new THREE.ConeGeometry(0.044, 0.16, 6));
  tasselGeo.rotateX(Math.PI);
  const tassel = makeMesh(tasselGeo, crimsonClothMat, 'ValkyrieAxeTassel');
  tassel.position.y = -0.43;
  axeGroup.add(tassel);

  const axeHeadPivot = new THREE.Group();
  axeHeadPivot.name = 'Valkyrie_AxeHead';
  axeHeadPivot.position.set(0, 1.02, 0);

  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.108, 0.108, 0.14, 8));
  hubGeo.rotateX(Math.PI * 0.5);
  const hub = makeMesh(hubGeo, darkSteelMat, 'ValkyrieAxeHub');
  axeHeadPivot.add(hub);

  const medallionGeo = trackGeo(new THREE.OctahedronGeometry(0.084, 0));
  const medallion = makeMesh(medallionGeo, agedGoldMat, 'ValkyrieAxeMedallion');
  medallion.scale.set(1.0, 1.25, 1.15);
  axeHeadPivot.add(medallion);

  const topSpikeGeo = trackGeo(new THREE.ConeGeometry(0.054, 0.20, 6));
  const topSpike = makeMesh(topSpikeGeo, agedGoldMat, 'ValkyrieAxeFinial');
  topSpike.position.y = 0.18;
  axeHeadPivot.add(topSpike);

  const bladeWingGeo = trackGeo(createCurvedAxeBladeGeo(0.072, 0.44, 0.33, 0.032));
  const trimArcGeo = trackGeo(new THREE.TorusGeometry(0.17, 0.018, 5, 10, Math.PI * 0.65));

  for (const side of [-1, 1] as const) {
    const wing = makeMesh(
      bladeWingGeo,
      steelBladeMat,
      side > 0 ? 'ValkyrieAxeBlade_Front' : 'ValkyrieAxeBlade_Back'
    );
    if (side < 0) {
      wing.rotation.y = Math.PI;
    }
    axeHeadPivot.add(wing);

    const runeTrim = makeMesh(trimArcGeo, agedGoldMat, `ValkyrieAxeEngraving_${side > 0 ? 'F' : 'B'}`);
    runeTrim.position.set(side * 0.135, 0, 0);
    runeTrim.rotation.z = side > 0 ? -Math.PI * 0.325 : Math.PI * 0.675;
    axeHeadPivot.add(runeTrim);
  }

  const axeBladeAnchor = new THREE.Object3D();
  axeBladeAnchor.name = 'Valkyrie_AxeBladeAnchor';
  axeBladeAnchor.position.set(0.41, 0, 0);
  axeHeadPivot.add(axeBladeAnchor);

  axeGroup.add(axeHeadPivot);

  axeGroup.position.set(0, 0.04, 0);
  axeGroup.rotation.set(0.14, Math.PI * 0.45, -0.14);

  if (axeHandBone) {
    axeHandBone.add(axeGroup);
  } else {
    clone.add(axeGroup);
  }
  armorGroups.push(axeGroup);

  // -------------------------------------------------------------------------
  // H. 3D CURVED ORANGE-GOLD WHIRLWIND SLASH RIBBON (attached inside rig in golem3d.ts)
  // -------------------------------------------------------------------------
  const spinTrailGroup = new THREE.Group();
  spinTrailGroup.name = 'Valkyrie_SpinTrail';
  spinTrailGroup.visible = false;

  const trailOuterGeo = trackGeo(createValkyrieSlashRibbonGeo(0.92, 1.82, Math.PI * 1.50, 0.09, 38, false));
  const spinTrailOuterMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  materials.push(spinTrailOuterMat);
  const trailOuterMesh = new THREE.Mesh(trailOuterGeo, spinTrailOuterMat);
  trailOuterMesh.name = 'Valkyrie_SpinTrailOuter';
  trailOuterMesh.frustumCulled = false;
  trailOuterMesh.renderOrder = 18;

  const trailCoreGeo = trackGeo(createValkyrieSlashRibbonGeo(1.22, 1.80, Math.PI * 1.18, 0.07, 32, true));
  const spinTrailCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  materials.push(spinTrailCoreMat);
  const trailCoreMesh = new THREE.Mesh(trailCoreGeo, spinTrailCoreMat);
  trailCoreMesh.name = 'Valkyrie_SpinTrailCore';
  trailCoreMesh.position.y = 0.015;
  trailCoreMesh.frustumCulled = false;
  trailCoreMesh.renderOrder = 19;

  spinTrailGroup.add(trailOuterMesh, trailCoreMesh);

  // 4. Unify with WorldStyle (preserves Valkyrie's exact palette & PBR contrast)
  applyWorldStyle(clone, team, { force: true });

  const fxHandles: ValkyrieFxHandles = {
    ponytailRoot,
    ponytailMid,
    ponytailTip,
    capeSeg0,
    capeSeg1,
    skirtFlaps,
    axeGroup,
    axeBladeAnchor,
    spinTrailGroup,
    spinTrailOuterMat,
    spinTrailCoreMat,
    teamTrimMat,
    steelBladeMat,
    legBones: {
      upperLegL,
      lowerLegL,
      footL,
      upperLegR,
      lowerLegR,
      footR,
      hips: hipsBone
    },
    baseHitFlashTimer: 0
  };

  return {
    rightWeaponObject: axeGroup,
    rightHandBone: axeHandBone || null,
    materials,
    geometries,
    armorGroups,
    anchorMap,
    proportions: p,
    fxHandles,
    valkyrieArms: {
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
