import * as THREE from 'three';
import {
  inspectKayKitBoneHierarchy,
  type KayKitBoneAnchorMap
} from './kaykitHelpers';
import { applyWorldStyle } from './worldStyle';

export interface DruidFxHandles {
  tankLiquidMesh: THREE.Mesh;
  tankLiquidMat: THREE.MeshStandardMaterial;
  tankCrystals: THREE.Mesh[];
  staffCrystalMat: THREE.MeshStandardMaterial;
  staffCrystalCoreMat: THREE.MeshBasicMaterial;
  staffCrystalGroup: THREE.Group;
  staffOrbitGroup: THREE.Group;
  magicCircleGroup: THREE.Group;
  magicCircleRingMat: THREE.MeshBasicMaterial;
  magicCircleInnerMat: THREE.MeshBasicMaterial;
  magicLeafGroup: THREE.Group;
  magicLeafMat: THREE.MeshBasicMaterial;
  elixirOrbMesh: THREE.Mesh;
  elixirOrbMat: THREE.MeshBasicMaterial;
  backpackGroup: THREE.Group;
  vialLiquids: THREE.MeshStandardMaterial[];
}

export interface DruidEquipmentResult {
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  armorGroups: THREE.Group[];
  anchorMap: KayKitBoneAnchorMap<THREE.Bone>;
  rightWeaponObject: THREE.Object3D;
  rightHandBone: THREE.Bone | null;
  druidArms: {
    upperArmR: THREE.Bone | null;
    lowerArmR: THREE.Bone | null;
    wristR: THREE.Bone | null;
    upperArmL: THREE.Bone | null;
    lowerArmL: THREE.Bone | null;
    wristL: THREE.Bone | null;
    chest: THREE.Bone | null;
    head: THREE.Bone | null;
  };
  fxHandles: DruidFxHandles;
}

export interface DruidChannelPose {
  chestPitch: number;
  chestYaw: number;
  chestRoll: number;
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
  crystalGlow: number;
  circleOpacity: number;
  orbScale: number;
  orbRise: number;
}

function easeInOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Computes the smooth 9-phase magical elixir channeling sequence for the Druida de Elixir.
 * Designed to layer gently onto the Guerrero Arcano (skeleton_mage) rig without distorting bones.
 */
export function computeDruidChannelPose(progress: number): DruidChannelPose {
  const p = Math.max(0, Math.min(1, progress));

  if (p < 0.18) {
    // Phase 1: Focus / concentration posture (bow slightly, hold staff closer)
    const t = easeInOut(p / 0.18);
    return {
      chestPitch: 0.10 * t,
      chestYaw: -0.06 * t,
      chestRoll: 0,
      headPitch: 0.12 * t,
      armRX: -0.28 * t,
      armRY: -0.10 * t,
      armRZ: 0.12 * t,
      forearmRX: -0.35 * t,
      wristRX: 0.14 * t,
      armLX: -0.32 * t,
      armLY: 0.18 * t,
      armLZ: -0.16 * t,
      forearmLX: -0.38 * t,
      crystalGlow: 0.25 * t,
      circleOpacity: 0.35 * t,
      orbScale: 0,
      orbRise: 0
    };
  }

  if (p < 0.42) {
    // Phase 2-3: Raise & tilt staff forward-upward, magic circle awakens
    const t = easeInOut((p - 0.18) / 0.24);
    return {
      chestPitch: 0.10 - 0.18 * t,
      chestYaw: -0.06 + 0.10 * t,
      chestRoll: 0,
      headPitch: 0.12 - 0.22 * t,
      armRX: -0.28 - 0.58 * t,
      armRY: -0.10 + 0.16 * t,
      armRZ: 0.12 - 0.18 * t,
      forearmRX: -0.35 - 0.12 * t,
      wristRX: 0.14 + 0.18 * t,
      armLX: -0.32 - 0.32 * t,
      armLY: 0.18 + 0.14 * t,
      armLZ: -0.16 - 0.08 * t,
      forearmLX: -0.38 + 0.10 * t,
      crystalGlow: 0.25 + 0.55 * t,
      circleOpacity: 0.35 + 0.55 * t,
      orbScale: 0.18 * t,
      orbRise: 0.08 * t
    };
  }

  if (p < 0.72) {
    // Phase 4-6: Peak energy channeling & orb condensation
    const t = (p - 0.42) / 0.30;
    const sway = Math.sin(t * Math.PI * 2);
    return {
      chestPitch: -0.08 - 0.03 * sway,
      chestYaw: 0.04 + 0.06 * sway,
      chestRoll: 0.03 * sway,
      headPitch: -0.10 - 0.04 * Math.sin(t * Math.PI),
      armRX: -0.86 - 0.08 * Math.sin(t * Math.PI),
      armRY: 0.06 + 0.06 * sway,
      armRZ: -0.06,
      forearmRX: -0.47,
      wristRX: 0.32 + 0.06 * sway,
      armLX: -0.64 - 0.06 * sway,
      armLY: 0.32 - 0.06 * sway,
      armLZ: -0.24,
      forearmLX: -0.28,
      crystalGlow: 0.80 + 0.45 * Math.sin(t * Math.PI),
      circleOpacity: 0.90 + 0.10 * Math.sin(t * Math.PI * 3),
      orbScale: 0.18 + 0.82 * easeInOut(t),
      orbRise: 0.08 + 0.34 * easeInOut(t)
    };
  }

  if (p < 0.88) {
    // Phase 7-8: Release glowing elixir orb upward
    const t = easeInOut((p - 0.72) / 0.16);
    return {
      chestPitch: -0.08 - 0.08 * Math.sin(t * Math.PI),
      chestYaw: 0.04 * (1 - t),
      chestRoll: 0,
      headPitch: -0.10 - 0.08 * Math.sin(t * Math.PI),
      armRX: -0.86 - 0.16 * Math.sin(t * Math.PI),
      armRY: 0.06 * (1 - t),
      armRZ: -0.06 * (1 - t),
      forearmRX: -0.47 + 0.18 * t,
      wristRX: 0.32 - 0.12 * t,
      armLX: -0.64 + 0.18 * t,
      armLY: 0.32 - 0.10 * t,
      armLZ: -0.24 + 0.08 * t,
      forearmLX: -0.28 + 0.12 * t,
      crystalGlow: 1.25 - 0.65 * t,
      circleOpacity: 0.92 * (1 - 0.45 * t),
      orbScale: 1.0 * (1 - 0.28 * t),
      orbRise: 0.42 + 1.85 * t
    };
  }

  // Phase 9: Smooth settle back to calm idle pose
  const t = easeInOut((p - 0.88) / 0.12);
  return {
    chestPitch: -0.08 * (1 - t),
    chestYaw: 0,
    chestRoll: 0,
    headPitch: -0.10 * (1 - t),
    armRX: -0.86 * (1 - t) - 0.16 * t,
    armRY: 0,
    armRZ: 0.08 * t,
    forearmRX: -0.29 * (1 - t) - 0.22 * t,
    wristRX: 0.20 * (1 - t),
    armLX: -0.46 * (1 - t) - 0.12 * t,
    armLY: 0.22 * (1 - t) + 0.10 * t,
    armLZ: -0.16 * (1 - t) - 0.08 * t,
    forearmLX: -0.16 * (1 - t) - 0.18 * t,
    crystalGlow: 0.60 * (1 - t),
    circleOpacity: 0.50 * (1 - t),
    orbScale: 0,
    orbRise: 0
  };
}

/**
 * Equips an INDEPENDENT cloned KayKit Guerrero Arcano (skeleton_mage) as the
 * colorful, friendly Druida de Elixir. Never mutates the original Guerrero Arcano
 * or Nigromante templates or shared materials.
 */
export function attachDruidOfElixirEquipment(
  clone: THREE.Object3D,
  team: 'blue' | 'red',
  options?: { castShadow?: boolean; staffObject?: THREE.Object3D | null }
): DruidEquipmentResult {
  const castShadow = options?.castShadow ?? false;
  const anchorMap = inspectKayKitBoneHierarchy<THREE.Bone>(clone);

  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const armorGroups: THREE.Group[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const makeMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    name: string,
    shadow = castShadow
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.castShadow = shadow;
    m.receiveShadow = true;
    return m;
  };

  // --- Hide the original mage's dark hat & weapon so the Druid has a 100% distinct silhouette ---
  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const nl = (mesh.name || '').toLowerCase();
    if (nl.includes('hat') || nl.includes('hood') || nl.includes('cape')) {
      mesh.visible = false;
      return;
    }
    if (nl.includes('staff') || nl.includes('wand') || nl.includes('book') || nl.includes('spellbook')) {
      mesh.visible = false;
      return;
    }
    if (mesh.material) {
      // Clone materials individually so the original Guerrero Arcano is never affected
      const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = origMats.map((om) => {
        const cloned = om.clone();
        const std = cloned as THREE.MeshStandardMaterial;
        if (std.isMeshStandardMaterial) {
          if (nl.includes('skull') || nl.includes('head') || nl.includes('jaw')) {
            // Warm, friendly peach-cream face base
            std.color.setHex(0xf6cba8);
            std.roughness = 0.62;
            std.metalness = 0.04;
            std.userData.preserveOwnColor = true;
            std.userData.baseColorHex = 0xf6cba8;
          } else if (nl.includes('body') || nl.includes('torso') || nl.includes('robe') || nl.includes('skirt')) {
            // Rich forest emerald druid robe
            std.color.setHex(0x16a34a);
            std.roughness = 0.78;
            std.metalness = 0.05;
            std.userData.preserveOwnColor = true;
            std.userData.baseColorHex = 0x16a34a;
          } else if (nl.includes('arm') || nl.includes('hand')) {
            // Emerald sleeve with warm tones
            std.color.setHex(0x15803d);
            std.roughness = 0.74;
            std.metalness = 0.06;
            std.userData.preserveOwnColor = true;
            std.userData.baseColorHex = 0x15803d;
          } else if (nl.includes('leg') || nl.includes('foot')) {
            // Warm adventurer boots
            std.color.setHex(0x6b4226);
            std.roughness = 0.72;
            std.metalness = 0.08;
            std.userData.preserveOwnColor = true;
            std.userData.baseColorHex = 0x6b4226;
          }
        }
        trackMat(cloned);
        return cloned;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    }
  });
  if (options?.staffObject) {
    options.staffObject.visible = false;
  }

  // --- Shared Druid Materials (colorful, friendly, cartoonish PBR) ---
  const emeraldMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.72,
    metalness: 0.05
  }));
  const darkEmeraldMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x14532d,
    roughness: 0.78,
    metalness: 0.04
  }));
  const brightLeafMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x15803d,
    emissiveIntensity: 0.16,
    roughness: 0.56,
    metalness: 0.04
  }));
  const violetRobeMat = trackMat(new THREE.MeshStandardMaterial({
    color: team === 'red' ? 0x9333ea : 0x7c3aed,
    roughness: 0.66,
    metalness: 0.08
  }));
  const goldMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0x92400e,
    emissiveIntensity: 0.18,
    roughness: 0.28,
    metalness: 0.82
  }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x784421,
    roughness: 0.84,
    metalness: 0.04
  }));
  const darkWoodMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x4a2511,
    roughness: 0.88,
    metalness: 0.03
  }));
  const leatherMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x8b5a2b,
    roughness: 0.70,
    metalness: 0.08
  }));
  const beardMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.86,
    metalness: 0.02
  }));
  const skinMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xf6cba8,
    roughness: 0.62,
    metalness: 0.03
  }));
  const blushMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.68,
    metalness: 0.02
  }));
  const eyeMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.20,
    metalness: 0.15
  }));
  const eyeSparkMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0xffffff
  }));
  const glassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xe9d5ff,
    roughness: 0.10,
    metalness: 0.08,
    transparent: true,
    opacity: 0.42,
    depthWrite: false
  }));
  const corkMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.90,
    metalness: 0.0
  }));

  const staffCrystalMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xd946ef,
    emissive: 0xa855f7,
    emissiveIntensity: 1.15,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.90
  }));
  staffCrystalMat.userData.isDruidCrystal = true;

  const staffCrystalCoreMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0xf5d0fe,
    transparent: true,
    opacity: 0.95
  }));

  const tankLiquidMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xd946ef,
    emissive: 0x9333ea,
    emissiveIntensity: 0.95,
    roughness: 0.18,
    metalness: 0.15
  }));

  // Tag all druid custom materials so worldStyle & healTint know their exact base colors
  for (const m of materials) {
    const std = m as THREE.MeshStandardMaterial;
    if (std.isMeshStandardMaterial) {
      std.userData.preserveOwnColor = true;
      std.userData.baseColorHex = std.color.getHex();
      std.userData.baseEmissiveHex = std.emissive.getHex();
      std.userData.baseEmissiveIntensity = std.emissiveIntensity;
    }
  }

  const headBone = anchorMap.head?.bone || null;
  const chestBone = anchorMap.chest?.bone || anchorMap.spine?.bone || null;
  const hipsBone = anchorMap.hips?.bone || null;
  const upperArmR = anchorMap.upperArmR?.bone || null;
  const lowerArmR = anchorMap.lowerArmR?.bone || null;
  const wristR = anchorMap.wristR?.bone || null;
  const upperArmL = anchorMap.upperArmL?.bone || null;
  const lowerArmL = anchorMap.lowerArmL?.bone || null;
  const wristL = anchorMap.wristL?.bone || null;
  const handSlotR = anchorMap.handSlotR?.bone || wristR || lowerArmR;

  // --- 1. HEAD: Friendly face, abundant beard, cozy green-and-gold Druid Hat ---
  const headGroup = new THREE.Group();
  headGroup.name = 'druid_head_accessories';

  // Cozy round nose + rosy cheeks + friendly eyes
  const noseGeo = trackGeo(new THREE.SphereGeometry(0.11, 10, 8));
  const nose = makeMesh(noseGeo, skinMat, 'druid_nose');
  nose.position.set(0, 0.36, 0.44);
  headGroup.add(nose);

  const cheekGeo = trackGeo(new THREE.SphereGeometry(0.085, 8, 6));
  for (const side of [-1, 1]) {
    const cheek = makeMesh(cheekGeo, blushMat, `druid_cheek_${side}`);
    cheek.scale.set(1.15, 0.65, 0.55);
    cheek.position.set(side * 0.25, 0.32, 0.38);
    headGroup.add(cheek);

    const eye = makeMesh(trackGeo(new THREE.SphereGeometry(0.068, 10, 8)), eyeMat, `druid_eye_${side}`);
    eye.position.set(side * 0.17, 0.46, 0.40);
    headGroup.add(eye);

    const spark = makeMesh(trackGeo(new THREE.SphereGeometry(0.025, 6, 6)), eyeSparkMat, `druid_eye_spark_${side}`);
    spark.position.set(side * 0.19, 0.485, 0.455);
    headGroup.add(spark);

    // Friendly fluffy eyebrows
    const brow = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.032, 0.11, 4, 6)), beardMat, `druid_brow_${side}`);
    brow.rotation.z = Math.PI * 0.5 + side * 0.16;
    brow.position.set(side * 0.18, 0.55, 0.42);
    headGroup.add(brow);
  }

  // Abundant, soft, expressive druid beard
  const beardMain = makeMesh(trackGeo(new THREE.SphereGeometry(0.38, 14, 12)), beardMat, 'druid_beard_main');
  beardMain.scale.set(1.06, 1.15, 0.68);
  beardMain.position.set(0, 0.12, 0.28);
  headGroup.add(beardMain);

  const beardTip = makeMesh(trackGeo(new THREE.ConeGeometry(0.24, 0.42, 10)), beardMat, 'druid_beard_tip');
  beardTip.rotation.x = Math.PI;
  beardTip.position.set(0, -0.22, 0.28);
  headGroup.add(beardTip);

  for (const side of [-1, 1]) {
    const stache = makeMesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), beardMat, `druid_mustache_${side}`);
    stache.scale.set(1.45, 0.68, 0.72);
    stache.rotation.z = side * -0.26;
    stache.position.set(side * 0.16, 0.28, 0.41);
    headGroup.add(stache);
  }

  // Cozy Druid Hat (wide rounded forest brim + curved green cone + violet band + gold leaf emblem)
  const hatGroup = new THREE.Group();
  hatGroup.name = 'druid_hat';
  hatGroup.position.set(0, 0.76, -0.02);

  const brim = makeMesh(trackGeo(new THREE.CylinderGeometry(0.76, 0.86, 0.09, 20)), darkEmeraldMat, 'druid_hat_brim');
  hatGroup.add(brim);

  const brimGold = makeMesh(trackGeo(new THREE.TorusGeometry(0.80, 0.032, 6, 22)), goldMat, 'druid_hat_brim_gold');
  brimGold.rotation.x = Math.PI / 2;
  brimGold.position.y = 0.02;
  hatGroup.add(brimGold);

  const band = makeMesh(trackGeo(new THREE.CylinderGeometry(0.49, 0.54, 0.18, 18)), violetRobeMat, 'druid_hat_band');
  band.position.y = 0.11;
  hatGroup.add(band);

  // Sculpted cozy hat crown
  const crownLow = makeMesh(trackGeo(new THREE.ConeGeometry(0.50, 0.62, 16)), emeraldMat, 'druid_hat_crown_low');
  crownLow.position.set(0, 0.44, 0);
  crownLow.rotation.x = -0.10;
  hatGroup.add(crownLow);

  const crownTip = makeMesh(trackGeo(new THREE.ConeGeometry(0.24, 0.54, 12)), emeraldMat, 'druid_hat_crown_tip');
  crownTip.position.set(0.06, 0.78, -0.20);
  crownTip.rotation.set(-0.55, 0, -0.22);
  hatGroup.add(crownTip);

  // Tiny glowing leaf bud on the curled tip of the druid hat
  const hatTipGem = makeMesh(trackGeo(new THREE.OctahedronGeometry(0.09, 0)), staffCrystalMat, 'druid_hat_tip_crystal');
  hatTipGem.position.set(0.14, 0.90, -0.44);
  hatGroup.add(hatTipGem);

  // Front golden buckle & two sprouting bright leaves on the hat band
  const hatBadge = makeMesh(trackGeo(new THREE.OctahedronGeometry(0.11, 0)), goldMat, 'druid_hat_badge');
  hatBadge.scale.set(1.1, 1.2, 0.55);
  hatBadge.position.set(0, 0.12, 0.53);
  hatGroup.add(hatBadge);

  const leafGeo = trackGeo(new THREE.SphereGeometry(0.12, 8, 6));
  for (let i = 0; i < 2; i++) {
    const lf = makeMesh(leafGeo, brightLeafMat, `druid_hat_leaf_${i}`);
    lf.scale.set(0.62, 1.65, 0.24);
    lf.position.set(0.32 + i * 0.10, 0.28 + i * 0.04, 0.36 - i * 0.08);
    lf.rotation.set(0.18, 0.4, -0.58 - i * 0.28);
    hatGroup.add(lf);
  }

  headGroup.add(hatGroup);
  if (headBone) {
    headBone.add(headGroup);
  } else {
    headGroup.position.set(0, 1.35, 0);
    clone.add(headGroup);
  }
  armorGroups.push(headGroup);

  // --- 2. CHEST / TORSO: Violet shawl, golden rune medallion, leaf pauldrons, elixir belt & backpack ---
  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'druid_torso_accessories';

  // Decorative violet druid stole/collar with gold trim
  const shawl = makeMesh(trackGeo(new THREE.TorusGeometry(0.46, 0.13, 8, 18)), violetRobeMat, 'druid_shawl');
  shawl.rotation.x = Math.PI / 2;
  shawl.position.set(0, 0.44, 0);
  torsoGroup.add(shawl);

  const shawlTrim = makeMesh(trackGeo(new THREE.TorusGeometry(0.48, 0.032, 6, 18)), goldMat, 'druid_shawl_trim');
  shawlTrim.rotation.x = Math.PI / 2;
  shawlTrim.position.set(0, 0.36, 0);
  torsoGroup.add(shawlTrim);

  // Golden nature rune medallion on chest
  const medallion = makeMesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 12)), goldMat, 'druid_medallion');
  medallion.rotation.x = Math.PI / 2;
  medallion.position.set(0, 0.22, 0.42);
  torsoGroup.add(medallion);

  const medallionGem = makeMesh(trackGeo(new THREE.OctahedronGeometry(0.075, 0)), staffCrystalMat, 'druid_medallion_gem');
  medallionGem.position.set(0, 0.22, 0.46);
  torsoGroup.add(medallionGem);

  // Leafy rounded shoulder pauldrons
  for (const side of [-1, 1]) {
    const pad = makeMesh(trackGeo(new THREE.SphereGeometry(0.24, 10, 8)), emeraldMat, `druid_pauldron_${side}`);
    pad.scale.set(1.15, 0.62, 1.05);
    pad.position.set(side * 0.56, 0.42, 0);
    pad.rotation.z = side * -0.26;
    torsoGroup.add(pad);

    const padLeaf = makeMesh(leafGeo, brightLeafMat, `druid_pauldron_leaf_${side}`);
    padLeaf.scale.set(0.75, 1.35, 0.25);
    padLeaf.position.set(side * 0.66, 0.52, 0.08);
    padLeaf.rotation.z = side * -0.78;
    torsoGroup.add(padLeaf);
  }

  // Magical Druid Backpack with Elixir Glass Tank & 4 Progressive Violet Crystals
  const backpackGroup = new THREE.Group();
  backpackGroup.name = 'druid_backpack';
  backpackGroup.position.set(0, 0.16, -0.48);

  const packBody = makeMesh(trackGeo(new THREE.BoxGeometry(0.68, 0.64, 0.30)), leatherMat, 'druid_pack_body');
  backpackGroup.add(packBody);

  const packTrimTop = makeMesh(trackGeo(new THREE.BoxGeometry(0.74, 0.08, 0.34)), goldMat, 'druid_pack_trim_top');
  packTrimTop.position.y = 0.28;
  backpackGroup.add(packTrimTop);

  // Glass Elixir Tank centered on backpack
  const tankShell = makeMesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.60, 14)), glassMat, 'druid_tank_glass', false);
  tankShell.position.set(0, 0.14, -0.20);
  backpackGroup.add(tankShell);

  const tankCapTop = makeMesh(trackGeo(new THREE.CylinderGeometry(0.20, 0.20, 0.08, 14)), goldMat, 'druid_tank_cap_top');
  tankCapTop.position.set(0, 0.45, -0.20);
  backpackGroup.add(tankCapTop);

  const tankCapBot = makeMesh(trackGeo(new THREE.CylinderGeometry(0.20, 0.20, 0.08, 14)), goldMat, 'druid_tank_cap_bot');
  tankCapBot.position.set(0, -0.17, -0.20);
  backpackGroup.add(tankCapBot);

  const tankLiquidGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.50, 12));
  tankLiquidGeo.translate(0, 0.25, 0); // scale.y grows cleanly from bottom!
  const tankLiquidMesh = makeMesh(tankLiquidGeo, tankLiquidMat, 'druid_tank_liquid', false);
  tankLiquidMesh.position.set(0, -0.12, -0.20);
  tankLiquidMesh.scale.y = 0.25;
  backpackGroup.add(tankLiquidMesh);

  // 4 glowing violet elixir crystals sprouting around the backpack frame
  const tankCrystals: THREE.Mesh[] = [];
  const cryGeo = trackGeo(new THREE.OctahedronGeometry(0.12, 0));
  const cryOffsets: Array<[number, number, number, number]> = [
    [-0.28, 0.44, -0.06, 0.35],
    [0.28, 0.44, -0.06, -0.35],
    [-0.36, 0.16, -0.12, 0.65],
    [0.36, 0.16, -0.12, -0.65]
  ];
  for (let i = 0; i < cryOffsets.length; i++) {
    const [cx, cy, cz, rz] = cryOffsets[i];
    const cm = makeMesh(cryGeo, staffCrystalMat, `druid_pack_crystal_${i}`, false);
    cm.scale.set(0.75, 1.45, 0.75);
    cm.position.set(cx, cy, cz);
    cm.rotation.z = rz;
    backpackGroup.add(cm);
    tankCrystals.push(cm);
  }

  torsoGroup.add(backpackGroup);

  if (chestBone) {
    chestBone.add(torsoGroup);
  } else {
    torsoGroup.position.set(0, 0.75, 0);
    clone.add(torsoGroup);
  }
  armorGroups.push(torsoGroup);

  // --- 3. BELT: Leather waist belt with 3 glowing mini Elixir Vials ---
  const beltGroup = new THREE.Group();
  beltGroup.name = 'druid_belt';
  const beltBand = makeMesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.48, 0.13, 18)), leatherMat, 'druid_belt_band');
  beltGroup.add(beltBand);

  const beltBuckle = makeMesh(trackGeo(new THREE.BoxGeometry(0.22, 0.16, 0.08)), goldMat, 'druid_belt_buckle');
  beltBuckle.position.set(0, 0, 0.46);
  beltGroup.add(beltBuckle);

  const vialLiquids: THREE.MeshStandardMaterial[] = [];
  const vialAngles = [-0.75, 0.75, 1.25];
  for (let i = 0; i < vialAngles.length; i++) {
    const a = vialAngles[i];
    const vh = new THREE.Group();
    vh.position.set(Math.sin(a) * 0.48, -0.06, Math.cos(a) * 0.48);
    vh.rotation.z = Math.sin(a) * -0.18;

    const vBody = makeMesh(trackGeo(new THREE.SphereGeometry(0.085, 8, 8)), glassMat, `druid_vial_glass_${i}`, false);
    const vMat = trackMat(new THREE.MeshStandardMaterial({
      color: i === 1 ? 0x4ade80 : 0xd946ef,
      emissive: i === 1 ? 0x16a34a : 0xa855f7,
      emissiveIntensity: 0.90,
      roughness: 0.16,
      metalness: 0.10
    }));
    vMat.userData.preserveOwnColor = true;
    vMat.userData.baseColorHex = vMat.color.getHex();
    vMat.userData.baseEmissiveHex = vMat.emissive.getHex();
    vMat.userData.baseEmissiveIntensity = vMat.emissiveIntensity;
    vialLiquids.push(vMat);

    const vLiq = makeMesh(trackGeo(new THREE.SphereGeometry(0.065, 8, 6)), vMat, `druid_vial_liq_${i}`, false);
    vLiq.position.y = -0.012;
    const vCork = makeMesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.030, 0.055, 6)), corkMat, `druid_vial_cork_${i}`);
    vCork.position.y = 0.085;
    vh.add(vBody, vLiq, vCork);
    beltGroup.add(vh);
  }

  if (hipsBone) {
    beltGroup.position.y = 0.04;
    hipsBone.add(beltGroup);
  } else {
    beltGroup.position.set(0, 0.56, 0);
    clone.add(beltGroup);
  }
  armorGroups.push(beltGroup);

  // --- 4. HERO WEAPON: Wooden Druid Staff with Large Glowing Faceted Violet Crystal ---
  const staffGroup = new THREE.Group();
  staffGroup.name = 'druid_elixir_staff';

  // Slightly curved gnarled wooden shaft
  const shaft = makeMesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.072, 2.35, 10)), woodMat, 'druid_staff_shaft');
  shaft.position.set(0, 0.55, 0);
  staffGroup.add(shaft);

  // Decorative dark-wood grip wraps + golden rings
  for (const wy of [-0.15, 0.35, 0.98, 1.48]) {
    const ring = makeMesh(trackGeo(new THREE.TorusGeometry(0.068, 0.022, 6, 12)), wy === 1.48 ? goldMat : darkWoodMat, `druid_staff_ring_${wy}`);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = wy;
    staffGroup.add(ring);
  }

  // Sculpted wooden claw cradle holding the grand crystal
  const staffCrystalGroup = new THREE.Group();
  staffCrystalGroup.name = 'druid_staff_crystal_head';
  staffCrystalGroup.position.set(0, 1.92, 0);

  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const branch = makeMesh(trackGeo(new THREE.ConeGeometry(0.058, 0.42, 6)), darkWoodMat, `druid_staff_branch_${i}`);
    branch.position.set(Math.cos(ang) * 0.16, -0.18, Math.sin(ang) * 0.16);
    branch.rotation.set(Math.sin(ang) * 0.35, 0, -Math.cos(ang) * 0.35);
    staffCrystalGroup.add(branch);
  }

  // Two small sprouting green leaves near the staff crown
  for (const side of [-1, 1]) {
    const sLeaf = makeMesh(leafGeo, brightLeafMat, `druid_staff_leaf_${side}`);
    sLeaf.scale.set(0.65, 1.45, 0.22);
    sLeaf.position.set(side * 0.20, -0.34, 0.08);
    sLeaf.rotation.z = side * -0.95;
    staffCrystalGroup.add(sLeaf);
  }

  // Main faceted large violet crystal (outer translucent shell + inner bright core)
  const mainCrystal = makeMesh(trackGeo(new THREE.OctahedronGeometry(0.28, 0)), staffCrystalMat, 'druid_staff_main_crystal', false);
  mainCrystal.scale.set(0.88, 1.42, 0.88);
  staffCrystalGroup.add(mainCrystal);

  const innerCore = makeMesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), staffCrystalCoreMat, 'druid_staff_crystal_core', false);
  innerCore.scale.set(0.82, 1.32, 0.82);
  staffCrystalGroup.add(innerCore);

  // Tiny orbiting magical crystal shards & golden halo ring around the crystal
  const staffOrbitGroup = new THREE.Group();
  const orbitRing = makeMesh(trackGeo(new THREE.TorusGeometry(0.40, 0.022, 6, 20)), goldMat, 'druid_staff_orbit_ring', false);
  orbitRing.rotation.x = Math.PI * 0.42;
  staffOrbitGroup.add(orbitRing);

  const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.068, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const sh = makeMesh(shardGeo, staffCrystalMat, `druid_staff_shard_${i}`, false);
    sh.position.set(Math.cos(a) * 0.42, Math.sin(a * 2) * 0.06, Math.sin(a) * 0.42);
    staffOrbitGroup.add(sh);
  }
  staffCrystalGroup.add(staffOrbitGroup);

  // Floating Elixir Orb (forms during channeling & lifts toward the elixir HUD)
  const elixirOrbMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0xf0abfc,
    transparent: true,
    opacity: 0.92
  }));
  const elixirOrbMesh = makeMesh(trackGeo(new THREE.SphereGeometry(0.22, 14, 12)), elixirOrbMat, 'druid_channel_orb', false);
  elixirOrbMesh.position.set(0, 0.55, 0);
  elixirOrbMesh.scale.setScalar(0.001);
  elixirOrbMesh.visible = false;
  staffCrystalGroup.add(elixirOrbMesh);

  staffGroup.add(staffCrystalGroup);

  if (handSlotR) {
    staffGroup.position.set(0.0, 0.06, 0.04);
    staffGroup.rotation.set(0.18, 0, -0.06);
    handSlotR.add(staffGroup);
  } else {
    staffGroup.position.set(0.62, 0.40, 0.28);
    clone.add(staffGroup);
  }
  armorGroups.push(staffGroup);

  // --- 5. GROUND MAGIC CIRCLE & FLOATING MAGIC LEAVES (under the Druid's feet) ---
  const magicCircleGroup = new THREE.Group();
  magicCircleGroup.name = 'druid_magic_circle';
  magicCircleGroup.position.set(0, 0.04, 0);

  const magicCircleRingMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  }));
  const magicCircleInnerMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0x4ade80,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  }));

  const outerRing = makeMesh(trackGeo(new THREE.RingGeometry(0.95, 1.18, 28)), magicCircleRingMat, 'druid_circle_outer', false);
  outerRing.rotation.x = -Math.PI / 2;
  magicCircleGroup.add(outerRing);

  const innerRing = makeMesh(trackGeo(new THREE.RingGeometry(0.56, 0.72, 24)), magicCircleInnerMat, 'druid_circle_inner', false);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.01;
  magicCircleGroup.add(innerRing);

  const magicLeafGroup = new THREE.Group();
  const magicLeafMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0x86efac,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false
  }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lf = makeMesh(trackGeo(new THREE.OctahedronGeometry(0.09, 0)), magicLeafMat, `druid_orbit_leaf_${i}`, false);
    lf.scale.set(0.6, 1.4, 0.2);
    lf.position.set(Math.cos(a) * 0.92, 0.25 + (i % 3) * 0.35, Math.sin(a) * 0.92);
    magicLeafGroup.add(lf);
  }
  magicCircleGroup.add(magicLeafGroup);
  clone.add(magicCircleGroup);
  armorGroups.push(magicCircleGroup);

  // Re-apply world style gently so lighting matches the rest of the arena
  applyWorldStyle(clone, team);

  return {
    materials,
    geometries,
    armorGroups,
    anchorMap,
    rightWeaponObject: staffGroup,
    rightHandBone: handSlotR,
    druidArms: {
      upperArmR,
      lowerArmR,
      wristR,
      upperArmL,
      lowerArmL,
      wristL,
      chest: chestBone,
      head: headBone
    },
    fxHandles: {
      tankLiquidMesh,
      tankLiquidMat,
      tankCrystals,
      staffCrystalMat,
      staffCrystalCoreMat,
      staffCrystalGroup,
      staffOrbitGroup,
      magicCircleGroup,
      magicCircleRingMat,
      magicCircleInnerMat,
      magicLeafGroup,
      magicLeafMat,
      elixirOrbMesh,
      elixirOrbMat,
      backpackGroup,
      vialLiquids
    }
  };
}
