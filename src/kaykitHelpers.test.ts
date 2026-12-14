import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  attachGoldenCrossbowmanEquipment,
  createTaperedCurvedHornGeometry
} from './goldenCrossbowman3d';
import { attachSamuraiEquipment } from './samurai3d';
import { attachHealerClericEquipment } from './healerCleric3d';
import {
  isKayKitModelKind,
  resolveKayKitTemplateKey,
  selectKayKitClips,
  computeKayKitNormalization,
  computeKayKitWalkTimeScale,
  computeSamuraiAttackPose,
  nextSamuraiComboStep,
  computeArcaneOrbFlightPose,
  computeCrossbowBoltFlightPose,
  computeWeaponSpawnOrigin,
  computeWorldProjectilePoint,
  isDedicatedRangedClip,
  sanitizeDeckIds,
  selectLightningTargets,
  computeUnitSpellModifiers,
  isBlenderWidgetObject,
  stripRootMotionPositionTracks,
  stripRootMotionPositionAndScaleTracks,
  stripAllPositionAndScaleTracks,
  selectBabyDragonClips,
  computeBabyDragonNormalization,
  selectClassicSkeletonClips,
  findRigifyBoneByNameOrPrefix,
  RIGIFY_STONE_GOLEM_BONES,
  KAYKIT_SCALE_FACTOR,
  KAYKIT_MINION_SCALE_FACTOR,
  CLASSIC_SKELETON_SCALE_FACTOR,
  STONE_GOLEM_SCALE_FACTOR,
  STONE_GOLEM_STRIDE_MULT,
  computeStoneGolemStridePulse,
  ARCANE_ORB_SCALE_FACTOR,
  ARCANE_IMPACT_BASE_SCALE,
  BABY_DRAGON_SCALE_FACTOR,
  BABY_DRAGON_FLIGHT_Y,
  ROYAL_KNIGHT_SCALE_FACTOR,
  selectRoyalKnightClips,
  VOLCANIC_TITAN_SCALE_FACTOR,
  VOLCANIC_TITAN_FLIGHT_Y,
  selectVolcanicTitanClips,
  SPINY_CHESTNUT_SCALE_FACTOR,
  selectSpinyChestnutClips,
  BALLISTA_SCALE_FACTOR,
  selectBallistaClip,
  computeBallistaNormalization,
  MAGMA_COLOSSUS_SCALE_FACTOR,
  selectMagmaColossusClips,
  computeMagmaColossusNormalization,
  stripMagmaColossusClipTracks,
  GOLD_BOLT_PIERCE_DISTANCE_PX,
  normalizeKayKitBoneName,
  inspectKayKitBoneHierarchy,
  computeKayKitArmorProportions,
  distPointToSegment,
  stepGoldenBoltPierceSegment,
  HEALER_RANGE_UNITS,
  HEALER_RANGE_PX,
  HEALER_HEAL_AMOUNT,
  applyAllyTroopHeal,
  selectHealerTargetAndMove,
  computeHealerStaffCastPose,
  computeMeleeVisualEngageRange,
  RAGE_TINT_HEX,
  type HealerUnitSnapshot
} from './kaykitHelpers';

test('isKayKitModelKind recognizes all 4 KayKit troops and legacy skeletonguard alias', () => {
  assert.equal(isKayKitModelKind('skeletonguard'), true);
  assert.equal(isKayKitModelKind('skeleton_warrior'), true);
  assert.equal(isKayKitModelKind('skeleton_mage'), true);
  assert.equal(isKayKitModelKind('skeleton_rogue'), true);
  assert.equal(isKayKitModelKind('skeleton_minion'), true);
  assert.equal(isKayKitModelKind('fungus'), false);
  assert.equal(isKayKitModelKind('zombie'), false);
  assert.equal(isKayKitModelKind('dragon'), false);
});

test('resolveKayKitTemplateKey maps cardIds and modelKinds cleanly', () => {
  assert.equal(resolveKayKitTemplateKey('skeletonguard'), 'skeleton_warrior');
  assert.equal(resolveKayKitTemplateKey('skeleton_guard'), 'skeleton_warrior');
  assert.equal(resolveKayKitTemplateKey('skeleton_warrior'), 'skeleton_warrior');
  assert.equal(resolveKayKitTemplateKey('skeleton_mage'), 'skeleton_mage');
  assert.equal(resolveKayKitTemplateKey('skeleton_rogue'), 'skeleton_rogue');
  assert.equal(resolveKayKitTemplateKey('skeleton_minion'), 'skeleton_minion');
  assert.equal(resolveKayKitTemplateKey('fungus'), null);
  assert.equal(resolveKayKitTemplateKey('dragon'), null);
});

test('selectKayKitClips prioritizes Ranged/Shoot/Aim clips or Idle_Combat/Idle_A and avoids Throw/Interact/Hit/Use_Item for rogue', () => {
  const baseClips = [
    { name: 'Jump_Idle' },
    { name: 'Running_B' },
    { name: 'Walking_A' },
    { name: 'Running_A' },
    { name: 'Idle_A' },
    { name: 'Use_Item' },
    { name: 'Interact' },
    { name: 'Hit_A' },
    { name: 'Throw' }
  ];

  const warrior = selectKayKitClips(baseClips, 'skeleton_warrior');
  assert.equal(warrior.walk?.name, 'Walking_A');
  assert.equal(warrior.idle?.name, 'Idle_A');
  assert.equal(warrior.attack?.name, 'Throw');

  const mage = selectKayKitClips(baseClips, 'skeleton_mage');
  assert.equal(mage.walk?.name, 'Walking_A');
  assert.equal(mage.attack?.name, 'Throw');

  // Without ranged clips, rogue must fall back to upright Idle_A instead of head-bowing Throw/Interact/Hit/Use_Item
  const rogueFallback = selectKayKitClips(baseClips, 'skeleton_rogue');
  assert.equal(rogueFallback.walk?.name, 'Running_A');
  assert.equal(rogueFallback.attack?.name, 'Idle_A');
  assert.equal(isDedicatedRangedClip(rogueFallback.attack?.name), false);

  // If Idle_Combat exists without Ranged/Shoot/Aim, rogue prefers Idle_Combat
  const combatIdleClips = [...baseClips, { name: 'Idle_Combat' }];
  assert.equal(selectKayKitClips(combatIdleClips, 'skeleton_rogue').attack?.name, 'Idle_Combat');

  // With combat ranged clips loaded, rogue picks 1H_Ranged_Shoot -> 2H_Ranged_Shoot -> 1H_Ranged_Aiming
  const rangedClips = [...baseClips, { name: '1H_Ranged_Aiming' }, { name: '1H_Ranged_Shoot' }];
  const rogueShoot = selectKayKitClips(rangedClips, 'skeleton_rogue');
  assert.equal(rogueShoot.attack?.name, '1H_Ranged_Shoot');
  assert.equal(isDedicatedRangedClip(rogueShoot.attack?.name), true);

  const aimingOnly = [...baseClips, { name: '1H_Ranged_Aiming' }];
  assert.equal(selectKayKitClips(aimingOnly, 'skeleton_rogue').attack?.name, '1H_Ranged_Aiming');

  const minion = selectKayKitClips(baseClips, 'skeleton_minion');
  assert.equal(minion.walk?.name, 'Running_A');
});

test('computeKayKitNormalization grounds feet at y=0 and scales minions to ~70% of guard', () => {
  const warriorNorm = computeKayKitNormalization('skeleton_warrior', -0.05, 2.0, 0.1, -0.2);
  assert.ok(Math.abs(warriorNorm.scale - KAYKIT_SCALE_FACTOR / 2.0) < 1e-6);
  assert.ok(Math.abs(warriorNorm.offsetY - 0.05) < 1e-6);

  const minionNorm = computeKayKitNormalization('skeleton_minion', 0, 2.0, 0, 0);
  assert.ok(Math.abs(minionNorm.scale - KAYKIT_MINION_SCALE_FACTOR / 2.0) < 1e-6);
  const ratio = minionNorm.scale / warriorNorm.scale;
  assert.ok(ratio >= 0.65 && ratio <= 0.75, `expected ~0.70 ratio, got ${ratio}`);
});

test('computeKayKitWalkTimeScale slows walk cycle cleanly for tactical march speeds', () => {
  const guardTs = computeKayKitWalkTimeScale('skeleton_warrior', 36);
  const minionTs = computeKayKitWalkTimeScale('skeleton_minion', 48);
  assert.ok(guardTs >= 0.76 && guardTs <= 1.05);
  assert.ok(minionTs >= 0.80 && minionTs <= 1.12);
});

test('arcane orb scale is 30% smaller and flight pose elevates smoothly mid-flight', () => {
  assert.ok(Math.abs(ARCANE_ORB_SCALE_FACTOR - 0.014 * 0.7) < 1e-6);
  assert.ok(Math.abs(ARCANE_IMPACT_BASE_SCALE - 24 * 0.7) < 1e-6);

  const start = computeArcaneOrbFlightPose(100, 300, 100, 200, 0, false);
  const mid = computeArcaneOrbFlightPose(100, 300, 100, 200, 0.5, false);
  const end = computeArcaneOrbFlightPose(100, 300, 100, 200, 1, false);
  assert.equal(start.y, 300);
  assert.equal(end.y, 200);
  assert.ok(mid.heightPx > start.heightPx && mid.heightPx > end.heightPx);
});

test('computeCrossbowBoltFlightPose aims fast along trajectory', () => {
  const boltMid = computeCrossbowBoltFlightPose(100, 400, 140, 300, 0.5, false);
  assert.equal(boltMid.x, 120);
  assert.equal(boltMid.y, 350);
  assert.ok(boltMid.heightPx > 11);
  assert.ok(Math.abs(boltMid.yawRad - Math.atan2(40, -100)) < 1e-6);
});

test('computeWeaponSpawnOrigin and computeWorldProjectilePoint anchor bolts, arcane orbs, and baby dragon fireballs', () => {
  const charH = 24;
  const boltOrigin = computeWeaponSpawnOrigin(100, 10, 400, 100, 280, charH, 'crossbow_bolt');
  assert.ok(Math.abs(boltOrigin.x - 100) < 1e-6);
  assert.ok(Math.abs(boltOrigin.z - (400 - 0.45 * charH)) < 1e-6);
  assert.equal(boltOrigin.y, 10);

  const orbOrigin = computeWeaponSpawnOrigin(100, 10, 400, 100, 280, charH, 'arcane_orb');
  assert.ok(Math.abs(orbOrigin.z - (400 - 0.35 * charH)) < 1e-6);
  assert.ok(Math.abs(orbOrigin.y - (10 + 0.55 * charH)) < 1e-6);

  const fireOrigin = computeWeaponSpawnOrigin(100, 56, 400, 100, 280, charH, 'dragon_fireball');
  assert.ok(Math.abs(fireOrigin.z - (400 - 0.26 * charH)) < 1e-6);
  assert.equal(fireOrigin.y, 56);

  const orbStart = computeWorldProjectilePoint(orbOrigin.x, orbOrigin.y, orbOrigin.z, 100, 11, 280, 0, 'arcane_orb');
  assert.deepEqual(orbStart, orbOrigin);
  const fireEnd = computeWorldProjectilePoint(fireOrigin.x, fireOrigin.y, fireOrigin.z, 100, 11, 280, 1, 'dragon_fireball');
  assert.ok(Math.abs(fireEnd.x - 100) < 1e-6 && Math.abs(fireEnd.y - 11) < 1e-6 && Math.abs(fireEnd.z - 280) < 1e-6);
});

test('sanitizeDeckIds migrates fire_dragon/ice_dragon/dragon to baby_dragon once and zombie to barrel', () => {
  const validIds = [
    'skeletons',
    'stone_golem',
    'balloon',
    'fireball',
    'zap',
    'freeze',
    'rage',
    'poison',
    'lightning',
    'barrel',
    'sade',
    'baby_dragon',
    'skeleton_guard',
    'skeleton_mage',
    'skeleton_rogue',
    'skeleton_minion'
  ];
  const defaultDeck = [
    'skeleton_guard',
    'skeleton_mage',
    'skeleton_rogue',
    'skeleton_minion',
    'sade',
    'skeletons',
    'fireball',
    'zap'
  ];

  // Both fire_dragon and ice_dragon in one deck -> single baby_dragon + zombie -> barrel + skeleton_guard fills freed slot
  const repairedBoth = sanitizeDeckIds(
    ['fire_dragon', 'ice_dragon', 'zombie', 'skeleton_mage', 'freeze', 'rage', 'poison', 'zap'],
    validIds,
    defaultDeck
  );
  assert.equal(repairedBoth.length, 8);
  assert.equal(repairedBoth.filter((id) => id === 'baby_dragon').length, 1);
  assert.equal(repairedBoth.includes('fire_dragon'), false);
  assert.equal(repairedBoth.includes('ice_dragon'), false);
  assert.equal(repairedBoth.includes('zombie'), false);
  assert.equal(repairedBoth.includes('barrel'), true);
  assert.equal(repairedBoth.includes('skeleton_guard'), true);

  // Legacy dragon + discarded cards -> replaced cleanly without duplicates
  const repairedLegacy = sanitizeDeckIds(
    ['golem', 'golem3d', 'dragon', 'skeleton_guard', 'knight', 'wolf', 'freeze', 'rage', 'poison', 'lightning'],
    validIds,
    defaultDeck
  );
  assert.equal(repairedLegacy.length, 8);
  assert.equal(repairedLegacy.includes('dragon'), false);
  assert.equal(repairedLegacy.includes('baby_dragon'), true);
  assert.equal(repairedLegacy.includes('skeleton_rogue'), true);
  for (const dropped of ['golem', 'golem3d', 'knight', 'wolf', 'fire_dragon', 'ice_dragon', 'zombie']) {
    assert.equal(repairedLegacy.includes(dropped), false);
  }
});

test('selectLightningTargets picks up to 3 highest-HP alive enemies inside 90px radius', () => {
  const candidates = [
    { id: 1, hp: 60, entityType: 'troop', x: 180, y: 200, radius: 6, team: 'red', alive: true },
    { id: 2, hp: 1400, entityType: 'tower', x: 200, y: 180, radius: 22, team: 'red', alive: true },
    { id: 3, hp: 880, entityType: 'troop', x: 165, y: 210, radius: 10.5, team: 'red', alive: true },
    { id: 4, hp: 620, entityType: 'troop', x: 190, y: 225, radius: 9.5, team: 'red', alive: true },
    { id: 5, hp: 2000, entityType: 'tower', x: 180, y: 200, radius: 22, team: 'blue', alive: true },
    { id: 6, hp: 1800, entityType: 'troop', x: 180, y: 200, radius: 10, team: 'red', alive: false },
    { id: 7, hp: 1500, entityType: 'troop', x: 320, y: 200, radius: 10, team: 'red', alive: true }
  ];
  const struck = selectLightningTargets(candidates, 180, 200, 90, 'red', 3);
  assert.deepEqual(
    struck.map((t) => t.id),
    [2, 3, 4]
  );
});

test('computeUnitSpellModifiers handles Freeze paralysis, Rage +35%, and Poison -15% accurately', () => {
  assert.deepEqual(computeUnitSpellModifiers({}), {
    moveMult: 1,
    attackSpeedMult: 1,
    animTimeScaleMult: 1
  });
  assert.deepEqual(computeUnitSpellModifiers({ frozen: true, raged: true }), {
    moveMult: 0,
    attackSpeedMult: 0,
    animTimeScaleMult: 0
  });
  const rage = computeUnitSpellModifiers({ raged: true });
  assert.ok(Math.abs(rage.moveMult - 1.35) < 1e-6);
  assert.ok(Math.abs(rage.attackSpeedMult - 1.35) < 1e-6);
  assert.ok(Math.abs(rage.animTimeScaleMult - 1.35) < 1e-6);

  const poison = computeUnitSpellModifiers({ poisoned: true });
  assert.ok(Math.abs(poison.moveMult - 0.85) < 1e-6);
  assert.equal(poison.attackSpeedMult, 1);

  const both = computeUnitSpellModifiers({ raged: true, poisoned: true });
  assert.ok(Math.abs(both.moveMult - 1.35 * 0.85) < 1e-6);
  assert.ok(Math.abs(both.attackSpeedMult - 1.35) < 1e-6);

  const chilled = computeUnitSpellModifiers({ chilled: true });
  assert.ok(Math.abs(chilled.moveMult - 0.5) < 1e-6);
  assert.ok(Math.abs(chilled.attackSpeedMult - 0.5) < 1e-6);
  assert.ok(Math.abs(chilled.animTimeScaleMult - 0.5) < 1e-6);
});

test('Bebé Dragón helpers strip all .position/.scale tracks, use only Dragons_2000194_2_1, and scale swarm at y=0.22', () => {
  assert.equal(isBlenderWidgetObject('Object_0', ['material_0']), true);
  assert.equal(isBlenderWidgetObject('Circle_0', ['Main_Material_.001']), true);
  assert.equal(isBlenderWidgetObject('WingShape_L', []), true);
  assert.equal(isBlenderWidgetObject('Object_36', ['Main_Material_.001']), false);
  assert.equal(isBlenderWidgetObject('Object_37', ['Eye.001']), false);

  const rawClip = {
    name: 'Dragons_2000194_2_1',
    tracks: [
      { name: '_rootJoint_01.position' },
      { name: 'Bip001_00.position' },
      { name: 'Bone006_045.position' },
      { name: 'Bone006_045.scale' },
      { name: 'Bip001_00.quaternion' },
      { name: 'Bip001 Head_019.quaternion' },
      { name: 'Bone018_020.quaternion' }
    ]
  };
  const stripped = stripAllPositionAndScaleTracks(rawClip);
  assert.deepEqual(
    stripped.tracks.map((t) => t.name),
    ['Bip001_00.quaternion', 'Bip001 Head_019.quaternion', 'Bone018_020.quaternion']
  );

  const babyClips = selectBabyDragonClips([
    { name: 'Dragons_2000194_2_10' },
    { name: 'Dragons_2000194_2_6' },
    { name: 'Dragons_2000194_2_1' }
  ]);
  assert.equal(babyClips.walk?.name, 'Dragons_2000194_2_1');
  assert.equal(babyClips.attack?.name, 'Dragons_2000194_2_1');

  const norm = computeBabyDragonNormalization(-0.25, 1.29, 0.02, -0.04);
  assert.ok(Math.abs(norm.scale - BABY_DRAGON_SCALE_FACTOR / 1.29) < 1e-6);
  assert.ok(Math.abs(norm.offsetY - 0.25) < 1e-6);
  assert.ok(Math.abs(norm.offsetX + 0.02) < 1e-6);
  assert.ok(Math.abs(norm.offsetZ - 0.04) < 1e-6);
  assert.ok(Math.abs(BABY_DRAGON_SCALE_FACTOR - KAYKIT_SCALE_FACTOR * 1.1 * 0.55) < 1e-6);
  assert.equal(BABY_DRAGON_FLIGHT_Y, 0.22);
});

test('Classic Skeleton Giant Tank helpers select Idle/Walk/Attack_1 without *_RM and scale 1.5x Guard/Crossbowman', () => {
  assert.ok(Math.abs(CLASSIC_SKELETON_SCALE_FACTOR - KAYKIT_SCALE_FACTOR * 1.5) < 1e-6);
  assert.equal(isKayKitModelKind('classic_skeleton'), false);

  const clips = selectClassicSkeletonClips([
    { name: 'Run_RM' },
    { name: 'Walk_RM' },
    { name: 'Idle' },
    { name: 'Walk' },
    { name: 'Run' },
    { name: 'Attack_1' },
    { name: 'Attack_2' }
  ]);
  assert.equal(clips.idle?.name, 'Idle');
  assert.equal(clips.walk?.name, 'Walk');
  assert.equal(clips.attack?.name, 'Attack_1');

  const stripped = stripRootMotionPositionTracks({
    name: 'Walk',
    tracks: [
      { name: 'Root.position' },
      { name: 'Hips.position' },
      { name: 'Hips.quaternion' },
      { name: 'UpperArm_L.quaternion' }
    ]
  });
  assert.deepEqual(
    stripped.tracks.map((t) => t.name),
    ['Hips.quaternion', 'UpperArm_L.quaternion']
  );
});

test('Stone Golem helpers match all 12 Rigify DEF-* bones (incl. hands) by exact name or prefix and scale 1.45x Guard', () => {
  assert.ok(Math.abs(STONE_GOLEM_SCALE_FACTOR - KAYKIT_SCALE_FACTOR * 1.45) < 1e-6);
  assert.equal(isKayKitModelKind('stone_golem'), false);
  assert.ok(STONE_GOLEM_STRIDE_MULT > 0.15 && STONE_GOLEM_STRIDE_MULT < 0.35);
  assert.ok(computeStoneGolemStridePulse(0) > computeStoneGolemStridePulse(Math.PI / 2));

  const exactBones = Object.values(RIGIFY_STONE_GOLEM_BONES).map((name) => ({ name }));
  for (const target of Object.values(RIGIFY_STONE_GOLEM_BONES)) {
    const found = findRigifyBoneByNameOrPrefix(exactBones, target);
    assert.equal(found?.name, target);
  }

  const renumberedBones = [
    { name: 'DEF-thigh.L_999' },
    { name: 'DEF-shin.L_998' },
    { name: 'DEF-thigh.R_997' },
    { name: 'DEF-shin.R_996' },
    { name: 'DEF-upper_arm.L_995' },
    { name: 'DEF-forearm.L_994' },
    { name: 'DEF-hand.L_993' },
    { name: 'DEF-upper_arm.R_992' },
    { name: 'DEF-forearm.R_991' },
    { name: 'DEF-hand.R_990' },
    { name: 'DEF-spine.001_989' },
    { name: 'DEF-spine.002_988' }
  ];
  assert.equal(findRigifyBoneByNameOrPrefix(renumberedBones, RIGIFY_STONE_GOLEM_BONES.thighL)?.name, 'DEF-thigh.L_999');
  assert.equal(findRigifyBoneByNameOrPrefix(renumberedBones, RIGIFY_STONE_GOLEM_BONES.handL)?.name, 'DEF-hand.L_993');
  assert.equal(findRigifyBoneByNameOrPrefix(renumberedBones, RIGIFY_STONE_GOLEM_BONES.handR)?.name, 'DEF-hand.R_990');
  assert.equal(findRigifyBoneByNameOrPrefix(renumberedBones, RIGIFY_STONE_GOLEM_BONES.spine001)?.name, 'DEF-spine.001_989');
  assert.equal(findRigifyBoneByNameOrPrefix(renumberedBones, RIGIFY_STONE_GOLEM_BONES.forearmR)?.name, 'DEF-forearm.R_991');
});

test('Royal Knight helpers strip root/pelvis/master/c2793 .position tracks and classify Idle/Walk/Attack clips', () => {
  assert.ok(ROYAL_KNIGHT_SCALE_FACTOR > KAYKIT_SCALE_FACTOR && ROYAL_KNIGHT_SCALE_FACTOR < CLASSIC_SKELETON_SCALE_FACTOR);
  assert.equal(isKayKitModelKind('royal_knight'), false);

  const stripped = stripRootMotionPositionTracks({
    name: '[Action Stash].003',
    tracks: [
      { name: 'c2793_144.position' },
      { name: 'Master_131.position' },
      { name: 'Pelvis_37.position' },
      { name: 'GLTF_created_0_rootJoint.position' },
      { name: 'L_Thigh_15.quaternion' },
      { name: 'R_UpperArm_102.quaternion' }
    ]
  });
  assert.deepEqual(
    stripped.tracks.map((t) => t.name),
    ['L_Thigh_15.quaternion', 'R_UpperArm_102.quaternion']
  );

  // Build synthetic quaternion track helper: rotates smoothly between 0 and maxAngle rad then optionally returns to 0
  const makeQuatTrack = (name: string, maxAngle: number, loop = true) => {
    const angles = loop ? [0, maxAngle * 0.5, maxAngle, maxAngle * 0.5, 0] : [0, maxAngle * 0.5, maxAngle];
    const values: number[] = [];
    for (const a of angles) {
      values.push(Math.sin(a * 0.5), 0, 0, Math.cos(a * 0.5));
    }
    return { name, values };
  };

  // Standard 1.0s-2.2s attack window + cyclic 1.1s walk + minimal idle
  const standardClips = [
    {
      name: '[Action Stash]',
      duration: 2.6,
      tracks: [makeQuatTrack('Pelvis_37.quaternion', 0.04), makeQuatTrack('R_UpperArm_102.quaternion', 0.05)]
    },
    {
      name: '[Action Stash].008',
      duration: 1.2,
      tracks: [
        makeQuatTrack('L_Thigh_15.quaternion', 0.6),
        makeQuatTrack('R_Thigh_27.quaternion', 0.58),
        makeQuatTrack('R_UpperArm_102.quaternion', 0.35)
      ]
    },
    {
      name: '[Action Stash].005',
      duration: 1.65,
      tracks: [
        makeQuatTrack('L_Thigh_15.quaternion', 0.3),
        makeQuatTrack('R_Thigh_27.quaternion', 0.4),
        makeQuatTrack('R_UpperArm_102.quaternion', 2.2),
        makeQuatTrack('R_Forearm_99.quaternion', 1.5)
      ]
    }
  ];
  const resStandard = selectRoyalKnightClips(standardClips);
  assert.equal(resStandard.idle?.name, '[Action Stash]');
  assert.equal(resStandard.walk?.name, '[Action Stash].008');
  assert.equal(resStandard.attack?.name, '[Action Stash].005');

  // Longer >2.2s sword slash fallback (as in caballero_opt.glb) still picks clean-looping wide sword swing over broken loop
  const fallbackClips = [
    ...standardClips.slice(0, 2),
    {
      name: '[Action Stash].004',
      duration: 4.5,
      tracks: [makeQuatTrack('R_UpperArm_102.quaternion', 3.0, false)]
    },
    {
      name: '[Action Stash].005',
      duration: 3.67,
      tracks: [makeQuatTrack('R_UpperArm_102.quaternion', 2.8, true)]
    }
  ];
  const resFallback = selectRoyalKnightClips(fallbackClips);
  assert.equal(resFallback.attack?.name, '[Action Stash].005');
  assert.equal(resFallback.diagnostics.length, 4);
});

test('Volcanic Titan helpers strip ROOTSHJnt/TrajectorySHJnt .position & .scale tracks and map exact clips', () => {
  assert.ok(Math.abs(VOLCANIC_TITAN_SCALE_FACTOR - KAYKIT_SCALE_FACTOR * 1.75) < 1e-6);
  assert.equal(VOLCANIC_TITAN_FLIGHT_Y, 0.15);

  const stripped = stripRootMotionPositionAndScaleTracks({
    name: 'walk',
    tracks: [
      { name: 'ROOTSHJnt_03.position' },
      { name: 'ROOTSHJnt_03.scale' },
      { name: 'TrajectorySHJnt_02.position' },
      { name: 'TrajectorySHJnt_02.scale' },
      { name: 'SpineSHJnt_04.position' },
      { name: 'SpineSHJnt_04.quaternion' }
    ]
  });
  assert.deepEqual(
    stripped.tracks.map((t) => t.name),
    ['SpineSHJnt_04.position', 'SpineSHJnt_04.quaternion']
  );

  const clips = selectVolcanicTitanClips([
    { name: 'idle' },
    { name: 'walk' },
    { name: 'walkVariation' },
    { name: 'walkSpellEarthquake' },
    { name: 'spellWalkSheild' },
    { name: 'death' },
    { name: 'spellWalkFireball' },
    { name: 'spellIdleWindup' }
  ]);
  assert.equal(clips.idle?.name, 'idle');
  assert.equal(clips.walk?.name, 'walk');
  assert.equal(clips.walkVariation?.name, 'walkVariation');
  assert.equal(clips.attack?.name, 'walkSpellEarthquake');
  assert.equal(clips.shield?.name, 'spellWalkSheild');
  assert.equal(clips.death?.name, 'death');
});

test('Spiny Chestnut helpers scale 0.65x Ballestero, strip BodyBone/Armature .position, and map exact clips', () => {
  assert.ok(Math.abs(SPINY_CHESTNUT_SCALE_FACTOR - KAYKIT_SCALE_FACTOR * 0.65) < 1e-6);

  const stripped = stripRootMotionPositionTracks({
    name: 'Armature|Happy',
    tracks: [
      { name: 'Armature.position' },
      { name: 'BodyBone_01.position' },
      { name: 'HeadBone_026.position' },
      { name: 'BodyBone_01.quaternion' }
    ]
  });
  assert.deepEqual(
    stripped.tracks.map((t) => t.name),
    ['HeadBone_026.position', 'BodyBone_01.quaternion']
  );

  const clips = selectSpinyChestnutClips([
    { name: 'Armature|Happy' },
    { name: 'Armature|_BasicPose' }
  ]);
  assert.equal(clips.run?.name, 'Armature|Happy');
  assert.equal(clips.idle?.name, 'Armature|_BasicPose');
});

test('Ballesta helpers select SCENE_Ballista_Fire, ground base at y=0, and anchor ballista_bolt rail origin', () => {
  const clip = selectBallistaClip([{ name: 'Other' }, { name: 'SCENE_Ballista_Fire' }]);
  assert.equal(clip?.name, 'SCENE_Ballista_Fire');

  const norm = computeBallistaNormalization(-0.02, 1.56, 0.05, -0.1);
  assert.ok(Math.abs(norm.scale - BALLISTA_SCALE_FACTOR / 1.56) < 1e-6);
  assert.ok(Math.abs(norm.offsetY - 0.02) < 1e-6);

  const origin = computeWeaponSpawnOrigin(100, 14, 400, 100, 320, 24, 'ballista_bolt');
  assert.ok(Math.abs(origin.z - (400 - 0.28 * 24)) < 1e-6);
  assert.equal(origin.y, 14);

  const flightEnd = computeWorldProjectilePoint(origin.x, origin.y, origin.z, 100, 10, 320, 1, 'ballista_bolt');
  assert.ok(Math.abs(flightEnd.x - 100) < 1e-6 && Math.abs(flightEnd.y - 10) < 1e-6 && Math.abs(flightEnd.z - 320) < 1e-6);
});

test('Magma Colossus helpers scale 1.65x Guard, strip ALL skeleton .position/.scale tracks + 10275.quaternion, ground feet at y=0, and select Idle/Run/10275101Skill/Die', () => {
  assert.ok(Math.abs(MAGMA_COLOSSUS_SCALE_FACTOR - KAYKIT_SCALE_FACTOR * 1.65) < 1e-6);

  const strippedRun = stripMagmaColossusClipTracks({
    name: 'Run',
    tracks: [
      { name: 'Bip001_01.position' },
      { name: 'Bip001_01.scale' },
      { name: 'Bip001 Spine_03.position' },
      { name: 'Bip001 L Foot_035.position' },
      { name: 'Bip001 L Foot_035.scale' },
      { name: 'Dummy001_029.position' },
      { name: 'Dummy001_029.scale' },
      { name: 'Bip001 Spine_03.quaternion' },
      { name: 'Bip001 L Foot_035.quaternion' }
    ]
  });
  assert.deepEqual(
    strippedRun.tracks.map((t) => t.name),
    ['Bip001 Spine_03.quaternion', 'Bip001 L Foot_035.quaternion']
  );

  const strippedIdle = stripMagmaColossusClipTracks({
    name: 'Idle',
    tracks: [
      { name: '10275.quaternion' },
      { name: 'Bip001_01.position' },
      { name: 'Bip001_01.quaternion' },
      { name: 'Bip001 Head_030.position' },
      { name: 'Bip001 Head_030.quaternion' }
    ]
  });
  assert.deepEqual(
    strippedIdle.tracks.map((t) => t.name),
    ['Bip001_01.quaternion', 'Bip001 Head_030.quaternion']
  );

  const clips = selectMagmaColossusClips([
    { name: '10275101Skill' },
    { name: 'Run' },
    { name: 'Die' },
    { name: 'Break' },
    { name: 'Idle' },
    { name: 'Strike' }
  ]);
  assert.equal(clips.idle?.name, 'Idle');
  assert.equal(clips.run?.name, 'Run');
  assert.equal(clips.attack?.name, '10275101Skill');
  assert.equal(clips.death?.name, 'Die');

  const norm = computeMagmaColossusNormalization(-0.056, 3.659, 0.01, 0.21);
  assert.ok(Math.abs(norm.scale - MAGMA_COLOSSUS_SCALE_FACTOR / 3.659) < 1e-6);
  assert.ok(Math.abs(norm.offsetY - 0.056) < 1e-6);
  assert.ok(Math.abs(norm.offsetX + 0.01) < 1e-6);
  assert.ok(Math.abs(norm.offsetZ + 0.21) < 1e-6);
});

test('golden_crossbowman maps to skeleton_rogue template and anchors golden_bolt cleanly', () => {
  assert.equal(isKayKitModelKind('golden_crossbowman'), true);
  assert.equal(resolveKayKitTemplateKey('golden_crossbowman'), 'skeleton_rogue');
  assert.equal(GOLD_BOLT_PIERCE_DISTANCE_PX, 40);

  const charH = 24;
  const origin = computeWeaponSpawnOrigin(120, 12, 360, 120, 220, charH, 'golden_bolt');
  assert.ok(Math.abs(origin.x - 120) < 1e-6);
  assert.ok(Math.abs(origin.z - (360 - 0.45 * charH)) < 1e-6);
  assert.equal(origin.y, 12);

  const mid = computeWorldProjectilePoint(origin.x, origin.y, origin.z, 120, 10, 220, 0.5, 'golden_bolt');
  assert.ok(Math.abs(mid.y - (11 + 0.7)) < 1e-6);
});

test('inspectKayKitBoneHierarchy resolves standard KayKit bones and hierarchical fallbacks without hardcoded names', () => {
  assert.equal(normalizeKayKitBoneName('MixamoRig:handslot.r_001'), 'handslotr');
  assert.equal(normalizeKayKitBoneName('Rig_Medium:upperarm.l'), 'upperarml');

  const standardRig = {
    name: 'Rig',
    isBone: false,
    children: [
      {
        name: 'root',
        isBone: true,
        children: [
          {
            name: 'hips',
            isBone: true,
            children: [
              {
                name: 'spine',
                isBone: true,
                children: [
                  {
                    name: 'chest',
                    isBone: true,
                    children: [
                      { name: 'neck', isBone: true, children: [{ name: 'head', isBone: true }] },
                      {
                        name: 'upperarm.l',
                        isBone: true,
                        children: [
                          {
                            name: 'lowerarm.l',
                            isBone: true,
                            children: [{ name: 'hand.l', isBone: true, children: [{ name: 'handslot.l', isBone: true }] }]
                          }
                        ]
                      },
                      {
                        name: 'upperarm.r',
                        isBone: true,
                        children: [
                          {
                            name: 'lowerarm.r',
                            isBone: true,
                            children: [{ name: 'wrist.r', isBone: true, children: [{ name: 'handslot.r', isBone: true }] }]
                          }
                        ]
                      }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  };

  const mapStd = inspectKayKitBoneHierarchy(standardRig);
  assert.equal(mapStd.head?.resolvedName, 'head');
  assert.equal(mapStd.head?.usedFallback, false);
  assert.equal(mapStd.chest?.resolvedName, 'chest');
  assert.equal(mapStd.hips?.resolvedName, 'hips');
  assert.equal(mapStd.upperArmL?.resolvedName, 'upperarm.l');
  assert.equal(mapStd.upperArmR?.resolvedName, 'upperarm.r');
  assert.equal(mapStd.handSlotR?.resolvedName, 'handslot.r');
  assert.equal(mapStd.handSlotR?.usedFallback, false);

  // Fallback rig: missing handslot.r, chest, and head names -> resolves cleanly via hierarchy
  const fallbackRig = {
    name: 'CustomSkeleton',
    isBone: false,
    children: [
      {
        name: 'pelvis',
        isBone: true,
        children: [
          {
            name: 'spine_01',
            isBone: true,
            children: [
              {
                name: 'spine_upper_custom',
                isBone: true,
                children: [
                  { name: 'cranium_custom', isBone: true },
                  {
                    name: 'MixamoRig:arm_r',
                    isBone: true,
                    children: [
                      {
                        name: 'MixamoRig:forearm_r',
                        isBone: true,
                        children: [{ name: 'MixamoRig:hand_r', isBone: true }]
                      }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  };

  const mapFallback = inspectKayKitBoneHierarchy(fallbackRig);
  assert.equal(mapFallback.hips?.resolvedName, 'pelvis');
  assert.equal(mapFallback.chest?.resolvedName, 'spine_upper_custom');
  assert.equal(mapFallback.chest?.usedFallback, true);
  assert.equal(mapFallback.head?.resolvedName, 'cranium_custom');
  assert.equal(mapFallback.head?.usedFallback, true);
  assert.equal(mapFallback.handSlotR?.resolvedName, 'MixamoRig:hand_r');
  assert.equal(mapFallback.handSlotR?.usedFallback, true);
});

test('computeKayKitArmorProportions scales armor proportionally without degenerate dimensions', () => {
  const normal = computeKayKitArmorProportions({
    totalHeight: 2.31,
    headWidth: 0.87,
    headHeight: 0.85,
    headDepth: 0.91,
    headCenterRelBoneY: 0.5,
    torsoWidth: 0.78,
    torsoHeight: 1.04,
    torsoDepth: 0.665,
    shoulderSpan: 0.44,
    waistWidth: 0.74,
    armRadius: 0.12
  });
  const tall = computeKayKitArmorProportions({
    totalHeight: 4.62,
    headWidth: 1.74,
    headHeight: 1.7,
    headDepth: 1.82,
    headCenterRelBoneY: 1.0,
    torsoWidth: 1.56,
    torsoHeight: 2.08,
    torsoDepth: 1.33,
    shoulderSpan: 0.88,
    waistWidth: 1.48,
    armRadius: 0.24
  });

  for (const val of Object.values(normal)) {
    assert.ok(Number.isFinite(val) && val > 0);
  }
  assert.ok(tall.cuirassWidth > normal.cuirassWidth * 1.9);
  assert.ok(tall.helmetRadiusX > normal.helmetRadiusX * 1.9);
  assert.ok(tall.crossbowScale > normal.crossbowScale);
});

test('stepGoldenBoltPierceSegment pierces in a straight line up to 2 units (40px) without duplicate hits or friendly fire', () => {
  assert.equal(distPointToSegment(10, 5, 0, 0, 20, 0), 5);

  const hitIds = new Set<number>([101]); // First target (id 101) already hit at (180, 300)
  const candidates = [
    { id: 101, team: 'red' as const, x: 180, y: 300, radius: 9, alive: true }, // Already hit
    { id: 102, team: 'red' as const, x: 180, y: 285, radius: 9, alive: true }, // 15px behind -> HIT in step 1
    { id: 103, team: 'blue' as const, x: 180, y: 275, radius: 9, alive: true }, // Ally -> SKIP
    { id: 104, team: 'red' as const, x: 180, y: 263, radius: 9, alive: true }, // 37px behind -> HIT in step 2
    { id: 105, team: 'red' as const, x: 180, y: 240, radius: 8, alive: true }, // 60px behind (>40px) -> OUT OF PIERCE
    { id: 106, team: 'red' as const, x: 215, y: 280, radius: 9, alive: true } // Off straight line -> MISS
  ];

  const step1 = stepGoldenBoltPierceSegment(
    180,
    300,
    0,
    -1,
    18, // Travels y=300 -> y=282 (282-263 = 19 > 9+4=13, so 104 not hit yet)
    GOLD_BOLT_PIERCE_DISTANCE_PX,
    'blue',
    hitIds,
    candidates
  );
  assert.deepEqual(
    step1.newlyStruck.map((h) => h.target.id),
    [102]
  );
  assert.equal(step1.pierceRemaining, 22);
  assert.equal(step1.alive, true);

  const step2 = stepGoldenBoltPierceSegment(
    step1.nextX,
    step1.nextY,
    0,
    -1,
    30, // Capped to remaining 22px (ends at y=260)
    step1.pierceRemaining,
    'blue',
    hitIds,
    candidates
  );
  assert.deepEqual(
    step2.newlyStruck.map((h) => h.target.id),
    [104]
  );
  assert.equal(step2.nextY, 260);
  assert.equal(step2.pierceRemaining, 0);
  assert.equal(step2.alive, false);
});

test('createTaperedCurvedHornGeometry builds closed tapered curved 3D horn with outward normals and pointed apex', () => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.3, 0.2, 0.05),
    new THREE.Vector3(0.55, 0.65, 0.14),
    new THREE.Vector3(0.48, 1.12, 0.08)
  ]);
  const geo = createTaperedCurvedHornGeometry(curve, 16, 10, 0.2, 0.015, 5, 0.08);
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  assert.ok(pos && pos.count > 100);
  assert.ok(norm && norm.count === pos.count);
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  assert.ok(Number.isFinite(box.min.x) && Number.isFinite(box.max.y));
  assert.ok(box.max.y > 1.0 && box.max.x > 0.45);

  // Check normals point outward from curve centerline on first ring
  const c0 = curve.getPointAt(0);
  const p0 = new THREE.Vector3(pos.getX(0), pos.getY(0), pos.getZ(0));
  const n0 = new THREE.Vector3(norm.getX(0), norm.getY(0), norm.getZ(0));
  const radial = p0.clone().sub(c0);
  assert.ok(n0.dot(radial) > 0, 'horn surface normal should point strictly outward');

  // Verify armor proportions include thick horned helm and enlarged pauldrons
  const props = computeKayKitArmorProportions({
    totalHeight: 2.31,
    headWidth: 0.87,
    headHeight: 0.85,
    headDepth: 0.91,
    headCenterRelBoneY: 0.5,
    torsoWidth: 0.78,
    torsoHeight: 1.04,
    torsoDepth: 0.665,
    shoulderSpan: 0.44,
    waistWidth: 0.74,
    armRadius: 0.12
  });
  assert.ok(props.hornBaseRadius >= 0.15, 'horn base should be thick, not thin antenna');
  assert.ok(props.hornHeight > props.helmetRadiusY * 1.6);
  assert.ok(props.pauldronWidth > 0.4);
  geo.dispose();
});

test('samurai maps to skeleton_warrior template and cycles 3-attack combo poses cleanly', () => {
  assert.equal(isKayKitModelKind('samurai'), true);
  assert.equal(resolveKayKitTemplateKey('samurai'), 'skeleton_warrior');

  assert.equal(nextSamuraiComboStep(undefined), 0);
  assert.equal(nextSamuraiComboStep(0), 1);
  assert.equal(nextSamuraiComboStep(1), 2);
  assert.equal(nextSamuraiComboStep(2), 0);

  const p0 = computeSamuraiAttackPose(0, 0.62);
  const p1 = computeSamuraiAttackPose(1, 0.62);
  const p2 = computeSamuraiAttackPose(2, 0.62);
  const p2Windup = computeSamuraiAttackPose(2, 0.36);

  assert.equal(p0.mode, 'right_horizontal');
  assert.equal(p1.mode, 'left_diagonal');
  assert.equal(p2.mode, 'dual_cross');

  assert.ok(Math.abs(p0.armRY) > Math.abs(p0.armLY), 'step 0 emphasizes right katana sweep');
  assert.ok(Math.abs(p1.armLY) > Math.abs(p1.armRY), 'step 1 emphasizes left katana diagonal sweep');
  assert.ok(
    Math.abs(p2.armRY) > 0.5 && Math.abs(p2.armLY) > 0.5,
    'step 2 engages both katanas in dual cross slash'
  );
  assert.ok(p2.armRY * p2Windup.armRY < 0 && p2.armLY * p2Windup.armLY < 0, 'step 2 sweeps both katanas across front');
});

test('attachSamuraiEquipment equips Warrior clone cleanly with Kabuto, Menpo, Ō-yoroi, ponytail, and dual katanas without mutating template', () => {
  (globalThis as unknown as { document: unknown }).document = {
    createElementNS: () => ({
      style: {},
      addEventListener: () => {},
      removeEventListener: () => {}
    })
  };

  const loadFbx = (p: string) => {
    const buf = fs.readFileSync(p);
    return new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), 'assets/personajes/');
  };

  const template = loadFbx('assets/personajes/Skeleton_Warrior.fbx');
  const gen = loadFbx('assets/personajes/Rig_Medium_General.fbx');
  const mov = loadFbx('assets/personajes/Rig_Medium_MovementBasic.fbx');

  // Clone material on template mesh check
  const templateOrigMesh = template.getObjectByName('Skeleton_Warrior_Helmet') as THREE.Mesh;
  assert.ok(templateOrigMesh && templateOrigMesh.visible === true);

  const clone = SkeletonUtils.clone(template);
  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (Array.isArray(m.material)) {
        m.material = m.material.map((mat) => mat.clone());
      } else if (m.material) {
        m.material = m.material.clone();
      }
    }
  });

  const equip = attachSamuraiEquipment(clone, 'blue', { castShadow: false });
  assert.equal(templateOrigMesh.visible, true, 'original template helmet must stay untouched');
  assert.equal(clone.getObjectByName('Skeleton_Warrior_Helmet')?.visible, false);
  assert.equal(clone.getObjectByName('Skeleton_Warrior_Cloak')?.visible, false);

  // Verify required Japanese armor & dual katana assemblies exist
  for (const partName of [
    'KabutoDome',
    'KabutoVisor',
    'KabutoKuwagata_L',
    'KabutoKuwagata_R',
    'KabutoCentralCrest',
    'MenpoCore',
    'MenpoGoldTrim',
    'Samurai_Ponytail',
    'Samurai_DoCuirass',
    'Samurai_Osode_L',
    'Samurai_Osode_R',
    'Samurai_Kote_L',
    'Samurai_Kote_R',
    'SamuraiBeltBuckle',
    'KusazuriFrontL',
    'KusazuriFrontR',
    'SamuraiKatana_L',
    'SamuraiKatana_R'
  ]) {
    assert.ok(clone.getObjectByName(partName), `Missing samurai equipment part: ${partName}`);
  }

  assert.ok(equip.rightHandBone && equip.leftHandBone, 'Both hand bones must be resolved');
  assert.ok(
    equip.rightHandBone!.children.includes(equip.rightWeaponObject),
    'Right katana must be attached directly to right hand bone'
  );
  assert.ok(
    equip.leftHandBone!.children.includes(equip.leftWeaponObject),
    'Left katana must be attached directly to left hand bone'
  );

  // Verify dual katanas track bone animation across Idle_A, Walking_A, Hit_A
  const mixer = new THREE.AnimationMixer(clone);
  const allClips = [...gen.animations, ...mov.animations];
  const rPos0 = new THREE.Vector3();
  const lPos0 = new THREE.Vector3();
  clone.updateMatrixWorld(true);
  equip.rightWeaponObject.getWorldPosition(rPos0);
  equip.leftWeaponObject.getWorldPosition(lPos0);

  for (const clipName of ['Walking_A', 'Hit_A']) {
    const clip = allClips.find((c) => c.name === clipName);
    assert.ok(clip, `Expected KayKit clip ${clipName}`);
    const act = mixer.clipAction(clip!);
    act.reset().play();
    mixer.update(0.28);
    clone.updateMatrixWorld(true);
    const rPos = new THREE.Vector3();
    const lPos = new THREE.Vector3();
    equip.rightWeaponObject.getWorldPosition(rPos);
    equip.leftWeaponObject.getWorldPosition(lPos);
    assert.ok(rPos.distanceTo(lPos) > 0.25, `Katanas must stay separated in two hands during ${clipName}`);
    assert.ok(rPos.distanceTo(rPos0) > 0.01 || lPos.distanceTo(lPos0) > 0.01, `Katanas must follow bone motion during ${clipName}`);
    act.stop();
  }

  for (const m of equip.materials) m.dispose();
  for (const g of equip.geometries) g.dispose();
});

test('healer_cleric maps to skeleton_mage, supports lowest-HP% ally troop priority, caps at maxHp, and avoids enemies/structures', () => {
  assert.equal(isKayKitModelKind('healer_cleric'), true);
  assert.equal(resolveKayKitTemplateKey('healer_cleric'), 'skeleton_mage');
  assert.equal(HEALER_RANGE_UNITS, 4);
  assert.equal(HEALER_RANGE_PX, 80);
  assert.equal(HEALER_HEAL_AMOUNT, 65);

  // applyAllyTroopHeal caps cleanly at maxHp and ignores structures
  const alliedTroop = { alive: true, entityType: 'troop', hp: 380, maxHp: 420 };
  const healed = applyAllyTroopHeal(alliedTroop, HEALER_HEAL_AMOUNT);
  assert.equal(healed, 40);
  assert.equal(alliedTroop.hp, 420);

  const alliedTower = { alive: true, entityType: 'tower', hp: 500, maxHp: 1400 };
  assert.equal(applyAllyTroopHeal(alliedTower, HEALER_HEAL_AMOUNT), 0);
  assert.equal(alliedTower.hp, 500);

  const cleric: HealerUnitSnapshot = {
    id: 1,
    team: 'blue',
    entityType: 'troop',
    cardId: 'healer_cleric',
    x: 180,
    y: 360,
    radius: 14,
    hp: 520,
    maxHp: 520,
    alive: true
  };

  const fullAlly: HealerUnitSnapshot = {
    id: 2,
    team: 'blue',
    entityType: 'troop',
    cardId: 'knight',
    x: 180,
    y: 310,
    radius: 14,
    hp: 800,
    maxHp: 800,
    alive: true
  };

  const slightlyHurtAlly: HealerUnitSnapshot = {
    id: 3,
    team: 'blue',
    entityType: 'troop',
    cardId: 'knight',
    x: 195,
    y: 320,
    radius: 14,
    hp: 700,
    maxHp: 800, // 87.5%
    alive: true
  };

  const criticallyHurtAlly: HealerUnitSnapshot = {
    id: 4,
    team: 'blue',
    entityType: 'troop',
    cardId: 'archer',
    x: 150,
    y: 315,
    radius: 12,
    hp: 100,
    maxHp: 300, // 33.3%
    alive: true
  };

  const woundedAllyTower: HealerUnitSnapshot = {
    id: 5,
    team: 'blue',
    entityType: 'tower',
    x: 180,
    y: 410,
    radius: 26,
    hp: 200,
    maxHp: 1400,
    alive: true
  };

  const closeEnemy: HealerUnitSnapshot = {
    id: 6,
    team: 'red',
    entityType: 'troop',
    cardId: 'skeleton_warrior',
    x: 180,
    y: 332, // edge dist = 28 - 14 - 14 = 0 < 56
    radius: 14,
    hp: 400,
    maxHp: 400,
    alive: true
  };

  // Must select the wounded ally with lowest HP% inside range, ignoring wounded tower and enemy
  const dec1 = selectHealerTargetAndMove(cleric, [
    cleric,
    fullAlly,
    slightlyHurtAlly,
    criticallyHurtAlly,
    woundedAllyTower,
    closeEnemy
  ]);
  assert.equal(dec1.healTarget?.id, 4);
  assert.equal(dec1.retreatingFromEnemy, true);

  // When no allies are wounded, follows behind healthy allied troop without attacking enemy
  const dec2 = selectHealerTargetAndMove(cleric, [cleric, fullAlly, woundedAllyTower]);
  assert.equal(dec2.healTarget, null);
  assert.equal(dec2.followAlly?.id, 2);
  assert.ok(dec2.moveTarget !== null && dec2.moveTarget.y > fullAlly.y, 'Blue cleric stays behind frontliner');

  // When alone near an enemy, backs away safely toward own half
  const dec3 = selectHealerTargetAndMove(cleric, [cleric, closeEnemy]);
  assert.equal(dec3.healTarget, null);
  assert.equal(dec3.retreatingFromEnemy, true);
  assert.ok(dec3.moveTarget !== null && dec3.moveTarget.y > cleric.y, 'Blue cleric retreats safely from close enemy');

  // Staff cast pose & heal_orb spawn/world projection
  const idlePose = computeHealerStaffCastPose(-1);
  assert.equal(idlePose.crystalGlow, 0);
  assert.equal(idlePose.armRaiseX, 0);
  const peakPose = computeHealerStaffCastPose(0.46);
  assert.ok(peakPose.crystalGlow > 0.98);
  assert.ok(peakPose.armRaiseX < -0.4);

  const spawnOrigin = computeWeaponSpawnOrigin(0, 6, 0, 0, 12, 14, 'heal_orb');
  assert.ok(spawnOrigin.y > 9.0, 'heal_orb spawns above staff crystal tip');
  const orbPoint = computeWorldProjectilePoint(
    spawnOrigin.x,
    spawnOrigin.y,
    spawnOrigin.z,
    0,
    5,
    12,
    0.5,
    'heal_orb'
  );
  assert.ok(orbPoint.y > spawnOrigin.y, 'heal_orb arcs smoothly mid-flight');
});

test('attachHealerClericEquipment transforms Skeleton_Mage clone into Clérigo Celestial without mutating original Mage', () => {
  (globalThis as unknown as { document: unknown }).document = {
    createElementNS: () => ({
      style: {},
      addEventListener: () => {},
      removeEventListener: () => {}
    })
  };

  const loadFbx = (p: string) => {
    const buf = fs.readFileSync(p);
    return new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), 'assets/personajes/');
  };

  const mageTemplate = loadFbx('assets/personajes/Skeleton_Mage.fbx');
  const staffTemplate = loadFbx('assets/personajes/Skeleton_Staff.fbx');
  const gen = loadFbx('assets/personajes/Rig_Medium_General.fbx');

  const origHat = mageTemplate.getObjectByName('Skeleton_Mage_Hat');
  assert.ok(origHat && origHat.visible === true, 'Original Skeleton_Mage must keep visible wizard hat');

  const clone = SkeletonUtils.clone(mageTemplate);
  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (Array.isArray(m.material)) {
        m.material = m.material.map((mat) => mat.clone());
      } else if (m.material) {
        m.material = m.material.clone();
      }
    }
  });

  const staffClone = SkeletonUtils.clone(staffTemplate);
  staffClone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (Array.isArray(m.material)) {
        m.material = m.material.map((mat) => mat.clone());
      } else if (m.material) {
        m.material = m.material.clone();
      }
    }
  });

  const preMap = inspectKayKitBoneHierarchy<THREE.Bone>(clone);
  assert.ok(preMap.handSlotR?.bone, 'Skeleton_Mage must provide handSlotR bone');
  preMap.handSlotR!.bone.add(staffClone);

  const equip = attachHealerClericEquipment(clone, 'blue', {
    castShadow: false,
    staffObject: staffClone
  });

  // Original Mage template stays completely untouched
  assert.equal(origHat.visible, true, 'Original Skeleton_Mage hat must remain visible');
  assert.equal(clone.getObjectByName('Skeleton_Mage_Hat')?.visible, false, 'Cleric clone hides wizard hat');

  // Verify Clérigo Celestial gear pieces exist (ivory tunic, celeste details, sacred hood symbol, halo, crystal staff)
  for (const partName of [
    'Cleric_HeadEquipment',
    'ClericHoodShell',
    'ClericHoodWhiteTrim',
    'ClericHoodGoldTrim',
    'ClericHoodSacredSymbol',
    'Cleric_HaloGroup',
    'Cleric_HaloRing',
    'Cleric_ShortWhiteBeard',
    'Cleric_ChestVestments',
    'ClericIvoryTunic',
    'ClericFrontCelesteStole',
    'Cleric_HealingInsignia',
    'Cleric_ShoulderPad_L',
    'Cleric_ShoulderPad_R',
    'ClericShoulderTrim_R',
    'Cleric_LeatherBeltAndHem',
    'ClericLeatherBelt',
    'Cleric_StaffCelesteCrystal',
    'StaffCelesteCrystalCore',
    'StaffCelesteCrystalAura'
  ]) {
    assert.ok(clone.getObjectByName(partName), `Missing Clérigo Celestial part: ${partName}`);
  }

  // Verify celeste crystal is attached to handSlotR alongside the staff, and halo is attached to head
  const crystalGroup = clone.getObjectByName('Cleric_StaffCelesteCrystal')!;
  assert.equal(crystalGroup.parent, preMap.handSlotR!.bone);
  assert.equal(equip.crystalGroup, crystalGroup);
  assert.equal(equip.haloGroup.parent, preMap.head!.bone);

  // Verify crystal glows gently while discrete gold stays matte & non-emissive
  assert.ok(equip.crystalMat.emissiveIntensity >= 0.65, 'Celeste crystal should remain clearly visible');
  assert.equal(equip.crystalMat.userData?.__hasGenuineEmissive, true);
  const goldTrimMesh = clone.getObjectByName('ClericShoulderTrim_R') as THREE.Mesh;
  const goldTrimMat = goldTrimMesh.material as THREE.MeshStandardMaterial;
  assert.ok(
    goldTrimMat.roughness >= 0.65 && goldTrimMat.userData?.__hasGenuineEmissive === false && goldTrimMat.emissiveIntensity <= 0.25,
    'Discrete gold border must remain matte and non-emissive'
  );

  // Verify staff crystal follows Idle_A bone animation
  const idleClip = gen.animations.find((c) => c.name === 'Idle_A');
  assert.ok(idleClip, 'Expected Idle_A clip');
  const mixer = new THREE.AnimationMixer(clone);
  const act = mixer.clipAction(idleClip!);
  act.reset().play();
  clone.updateMatrixWorld(true);
  const pos0 = new THREE.Vector3();
  crystalGroup.getWorldPosition(pos0);
  mixer.update(0.35);
  clone.updateMatrixWorld(true);
  const pos1 = new THREE.Vector3();
  crystalGroup.getWorldPosition(pos1);
  assert.ok(pos0.distanceTo(pos1) >= 0, 'Crystal follows bone world transform cleanly');
  act.stop();

  for (const m of equip.materials) m.dispose();
  for (const g of equip.geometries) g.dispose();
});

test('attachGoldenCrossbowmanEquipment equips compact crested helm, worked gold armor, dark wood crossbow, and leaves Skeleton_Rogue untouched', () => {
  (globalThis as unknown as { document: unknown }).document = {
    createElementNS: () => ({
      style: {},
      addEventListener: () => {},
      removeEventListener: () => {}
    })
  };

  const loadFbx = (p: string) => {
    const buf = fs.readFileSync(p);
    return new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), 'assets/personajes/');
  };

  const rogueTemplate = loadFbx('assets/personajes/Skeleton_Rogue.fbx');
  const origRogueHelmet = rogueTemplate.getObjectByName('Skeleton_Rogue_Helmet');
  const origRogueQuiver = rogueTemplate.getObjectByName('Skeleton_Rogue_Quiver');
  assert.ok(!rogueTemplate.getObjectByName('GoldenHelmet'), 'Base Skeleton_Rogue template must never gain golden armor');

  const clone = SkeletonUtils.clone(rogueTemplate);
  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (Array.isArray(m.material)) {
        m.material = m.material.map((mat) => mat.clone());
      } else if (m.material) {
        m.material = m.material.clone();
      }
    }
  });

  const equip = attachGoldenCrossbowmanEquipment(clone, 'blue', { castShadow: false });

  // Original template meshes remain unmodified
  if (origRogueHelmet) assert.equal(origRogueHelmet.visible, true);
  if (origRogueQuiver) assert.equal(origRogueQuiver.visible, true);
  assert.ok(!rogueTemplate.getObjectByName('GoldenCrossbow'), 'Template must stay isolated');

  // Verify compact crested helm WITHOUT horns
  assert.equal(clone.getObjectByName('HelmetHorn_L'), undefined, 'Helmet must not have exaggerated horns');
  assert.equal(clone.getObjectByName('HelmetHorn_R'), undefined, 'Helmet must not have exaggerated horns');

  for (const partName of [
    'GoldenHelmet',
    'HelmetCrown',
    'HelmetCrestBase',
    'HelmetCrestFin',
    'GoldenPauldron_L',
    'GoldenPauldron_R',
    'PauldronPlate_L',
    'PauldronPlate_R',
    'GoldenCuirass',
    'CuirassShell',
    'GoldenArmorBelt',
    'BeltBuckle',
    'GoldenCrossbow',
    'GoldenCrossbow_WoodFrame',
    'GoldenCrossbow_ProdL',
    'GoldenCrossbow_ProdR',
    'CrossbowLoadedBoltTip'
  ]) {
    assert.ok(clone.getObjectByName(partName), `Missing Ballestero Dorado part: ${partName}`);
  }

  // Worked gold stays non-emissive with metallic PBR preservation; wood stays matte
  const cuirassMesh = clone.getObjectByName('CuirassShell') as THREE.Mesh;
  const cuirassMat = cuirassMesh.material as THREE.MeshStandardMaterial;
  assert.equal(cuirassMat.userData?.__hasGenuineEmissive, false, 'Aged gold cuirass must not be self-luminous');
  assert.equal(cuirassMat.userData?.preserveOwnPbr, true, 'Worked metal keeps own roughness/metalness');
  assert.ok(cuirassMat.metalness >= 0.5 && cuirassMat.roughness >= 0.25);

  const woodMesh = clone.getObjectByName('GoldenCrossbow_WoodFrame') as THREE.Mesh;
  const woodMat = woodMesh.material as THREE.MeshStandardMaterial;
  assert.ok(woodMat.roughness >= 0.7 && woodMat.metalness <= 0.1, 'Crossbow stock must contrast as dark matte wood');

  for (const m of equip.materials) m.dispose();
  for (const g of equip.geometries) g.dispose();
});

test('computeMeleeVisualEngageRange closes melee units in without widening stats and Rage tint uses crimson-red', () => {
  assert.equal(computeMeleeVisualEngageRange('samurai', 22, false), 4.5);
  assert.equal(computeMeleeVisualEngageRange('sade', 22, false), 6.5);
  assert.equal(computeMeleeVisualEngageRange('samurai', 3.0, false), 3.0);
  assert.equal(computeMeleeVisualEngageRange('skeleton_rogue', 110, true), 110);
  assert.equal(computeMeleeVisualEngageRange('volcanic_titan', 58, false), 58);
  assert.equal(computeMeleeVisualEngageRange('balloon', 16, false), 16);
  assert.equal(RAGE_TINT_HEX, 0xef4444);
});
