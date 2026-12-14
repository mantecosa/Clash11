import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  attachRockGolemEquipment,
  computeRockGolemAttackPose,
  computeRockGolemWalkPose,
  computeRockGolemDeathPose
} from './rockGolem3d';
import {
  MELEE_VISUAL_APPROACH_DIST,
  resolveKayKitTemplateKey,
  isKayKitModelKind
} from './kaykitHelpers';

test('attachRockGolemEquipment builds independent articulated Gólem de Piedra from Skeleton_Warrior without mutating Guardián template', () => {
  (globalThis as unknown as { document: unknown }).document = {
    createElementNS: () => ({
      style: {},
      addEventListener: () => {},
      removeEventListener: () => {}
    })
  };

  const loadFbx = (p: string) => {
    const buf = fs.readFileSync(p);
    return new FBXLoader().parse(
      buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
      'assets/personajes/'
    );
  };

  const warriorTemplate = loadFbx('assets/personajes/Skeleton_Warrior.fbx');
  const movClips = loadFbx('assets/personajes/Rig_Medium_MovementBasic.fbx');

  const templateHelmet = warriorTemplate.getObjectByName('Skeleton_Warrior_Helmet');
  assert.ok(templateHelmet && templateHelmet.visible === true, 'Guardián template helmet must start visible');

  const cloneBlue = SkeletonUtils.clone(warriorTemplate);
  const equipBlue = attachRockGolemEquipment(cloneBlue, 'blue', { castShadow: false });

  // Absolute rule: original Guardián template remains 100% untouched
  assert.equal(templateHelmet.visible, true, 'Original Guardián template must never be mutated');
  assert.equal(
    cloneBlue.getObjectByName('Skeleton_Warrior_Helmet')?.visible,
    false,
    'Thin Guardián mesh should be hidden only on rock golem clone'
  );
  assert.equal(resolveKayKitTemplateKey('skeleton_guard'), 'skeleton_warrior');
  assert.equal(isKayKitModelKind('skeleton_warrior'), true);

  // Verify clearly separated articulated stone parts, narrow waist, sculpted hands/toes & colossal hammer
  const expectedParts = [
    'RockGolem_Torso',
    'RockGolem_Abdomen',
    'GolemAbdomenSegment_0',
    'GolemAbdomenSegment_1',
    'RockGolem_Pelvis',
    'RockGolem_Head',
    'RockGolem_Shoulder_L',
    'GolemShoulderFlank_L',
    'RockGolem_UpperArm_L',
    'RockGolem_Forearm_L',
    'GolemElbowSpur_L',
    'RockGolem_Hand_L',
    'GolemHandFinger_L_0',
    'RockGolem_Shoulder_R',
    'GolemShoulderSpire_R',
    'RockGolem_UpperArm_R',
    'RockGolem_Forearm_R',
    'GolemElbowSpur_R',
    'RockGolem_Hand_R',
    'GolemHandFinger_R_0',
    'RockGolem_Thigh_L',
    'RockGolem_Shin_L',
    'GolemKneeCap_L',
    'RockGolem_Foot_L',
    'GolemFootToes_L_0',
    'RockGolem_Thigh_R',
    'RockGolem_Shin_R',
    'GolemKneeCap_R',
    'RockGolem_Foot_R',
    'GolemFootToes_R_0',
    'RockGolem_ColossalHammer',
    'RockGolem_HammerHead',
    'GolemHammerStrikeFront',
    'GolemHammerStrikeBack',
    'rock_golem_chest_core',
    'rock_golem_hammer_core'
  ];
  for (const partName of expectedParts) {
    assert.ok(cloneBlue.getObjectByName(partName), `Missing articulated Rock Golem part: ${partName}`);
  }

  // Verify organic V-taper (broad chest substantially wider than narrow segmented waist)
  cloneBlue.updateMatrixWorld(true);
  const torsoSize = new THREE.Vector3();
  const waistSize = new THREE.Vector3();
  new THREE.Box3().setFromObject(cloneBlue.getObjectByName('RockGolem_Torso')!).getSize(torsoSize);
  new THREE.Box3().setFromObject(cloneBlue.getObjectByName('RockGolem_Abdomen')!).getSize(waistSize);
  assert.ok(torsoSize.x > waistSize.x * 1.8, `Expected V-taper chest (${torsoSize.x.toFixed(2)}) >> waist (${waistSize.x.toFixed(2)})`);

  // Verify asymmetric forearms (hammer right forearm bulkier than left)
  const foreRSize = new THREE.Vector3();
  const foreLSize = new THREE.Vector3();
  new THREE.Box3().setFromObject(cloneBlue.getObjectByName('RockGolem_Forearm_R')!).getSize(foreRSize);
  new THREE.Box3().setFromObject(cloneBlue.getObjectByName('RockGolem_Forearm_L')!).getSize(foreLSize);
  assert.ok(foreRSize.x > foreLSize.x, 'Hammer forearm should be bulkier than off-hand forearm');

  // Hammer must be attached to right hand slot bone and follow Walking_A animation cleanly
  assert.ok(equipBlue.rightHandBone, 'Right hand slot bone must resolve');
  assert.ok(
    equipBlue.rightHandBone!.children.includes(equipBlue.rightWeaponObject),
    'Colossal hammer must be parented to handSlotR'
  );

  // Verify stone vs glowing amber materials & blue/red team rune differentiation
  assert.ok(equipBlue.materials.length >= 8);
  assert.ok(equipBlue.geometries.length >= 25);
  assert.ok(equipBlue.fxHandles.amberCoreMat.emissive.getHex() !== 0x000000);
  assert.ok(equipBlue.fxHandles.amberCrackMat.emissive.getHex() !== 0x000000);
  assert.ok(equipBlue.fxHandles.amberEyeMat.emissive.getHex() !== 0x000000);
  assert.ok(equipBlue.fxHandles.amberCoreMat.roughness <= 0.30);

  const stoneMats = equipBlue.materials.filter(
    (m): m is THREE.MeshStandardMaterial =>
      (m as THREE.MeshStandardMaterial).isMeshStandardMaterial &&
      m !== equipBlue.fxHandles.amberCoreMat &&
      m !== equipBlue.fxHandles.amberCrackMat &&
      m !== equipBlue.fxHandles.amberEyeMat &&
      m !== equipBlue.fxHandles.teamRuneMat
  );
  assert.ok(
    stoneMats.some((m) => m.roughness >= 0.84 && m.flatShading === true),
    'Carved stone materials should keep high roughness and faceted flat shading'
  );

  const cloneRed = SkeletonUtils.clone(warriorTemplate);
  const equipRed = attachRockGolemEquipment(cloneRed, 'red', { castShadow: false });
  assert.notEqual(
    equipBlue.fxHandles.teamRuneMat.color.getHex(),
    equipRed.fxHandles.teamRuneMat.color.getHex(),
    'Blue and Red team rune crystals must visually distinguish teams'
  );

  // Verify Walking_A moves both rock feet (with forward toes) & right hammer cleanly without NaN
  const mixer = new THREE.AnimationMixer(cloneBlue);
  const walkClip = movClips.animations.find((c) => c.name === 'Walking_A');
  assert.ok(walkClip, 'Expected KayKit Walking_A clip');
  cloneBlue.updateMatrixWorld(true);
  const lFoot0 = new THREE.Vector3();
  const rFoot0 = new THREE.Vector3();
  const hammer0 = new THREE.Vector3();
  equipBlue.fxHandles.footLAnchor.getWorldPosition(lFoot0);
  equipBlue.fxHandles.footRAnchor.getWorldPosition(rFoot0);
  equipBlue.fxHandles.hammerHeadAnchor.getWorldPosition(hammer0);

  const act = mixer.clipAction(walkClip!);
  act.reset().play();
  mixer.update(0.01);
  cloneBlue.updateMatrixWorld(true);
  const lToePlanted = new THREE.Vector3();
  const lFootPlanted = new THREE.Vector3();
  cloneBlue.getObjectByName('GolemFootToes_L_1')!.getWorldPosition(lToePlanted);
  equipBlue.fxHandles.footLAnchor.getWorldPosition(lFootPlanted);
  assert.ok(lToePlanted.z > lFootPlanted.z, 'Stone toes must point forward (+Z) ahead of the planted arch');

  mixer.update(0.32);
  cloneBlue.updateMatrixWorld(true);

  const lFoot1 = new THREE.Vector3();
  const rFoot1 = new THREE.Vector3();
  const hammer1 = new THREE.Vector3();
  equipBlue.fxHandles.footLAnchor.getWorldPosition(lFoot1);
  equipBlue.fxHandles.footRAnchor.getWorldPosition(rFoot1);
  equipBlue.fxHandles.hammerHeadAnchor.getWorldPosition(hammer1);

  assert.ok(lFoot0.distanceTo(rFoot0) > 0.15, 'Feet must remain clearly separated laterally');
  assert.ok(lFoot0.distanceTo(lFoot1) > 0.01 || rFoot0.distanceTo(rFoot1) > 0.01, 'Both rock legs must animate');
  assert.ok(hammer0.distanceTo(hammer1) > 0.01, 'Hammer follows bone motion cleanly');
  act.stop();

  for (const equip of [equipBlue, equipRed]) {
    for (const m of equip.materials) m.dispose();
    for (const g of equip.geometries) g.dispose();
  }
});

test('Rock Golem attack, walk, and death poses compute heavy articulated choreography', () => {
  const idle = computeRockGolemAttackPose(0);
  assert.equal(idle.armRX, -0.20);
  assert.equal(idle.coreBoost, 0.15);

  const crouch = computeRockGolemAttackPose(0.12);
  const windup = computeRockGolemAttackPose(0.34);
  const slam = computeRockGolemAttackPose(0.60);
  const recovery = computeRockGolemAttackPose(0.92);

  // Crouch flexes knees; windup raises hammer arm backward/up; slam drives full body & hammer down
  assert.ok(crouch.lowerLegFlex > 0.25 && crouch.upperLegFlex < -0.15, 'Attack crouch must bend knees');
  assert.ok(windup.armRX < -1.2, 'Windup must raise hammer arm high overhead');
  assert.ok(windup.chestPitch < 0 && windup.hipsYaw < -0.15, 'Windup coils torso & hips back');
  assert.ok(slam.armRX > 0.4 && slam.chestPitch > 0.35 && slam.hipsYaw > 0.1, 'Impact at p=0.60 drives full body into slam');
  assert.ok(slam.coreBoost > 1.0, 'Amber core flares brightly at slam impact');
  assert.ok(Math.abs(recovery.chestPitch) < Math.abs(slam.chestPitch), 'Recovery eases torso back upright');

  const walkRest = computeRockGolemWalkPose(0.5, false);
  assert.equal(walkRest.chestYaw, 0);
  assert.ok(walkRest.legSpreadZ > 0.05, 'Idle stance keeps feet comfortably spread');
  assert.ok(Math.abs(walkRest.rigBobY) <= 0.015);

  const walkA = computeRockGolemWalkPose(Math.PI * 0.5, true);
  const walkB = computeRockGolemWalkPose(Math.PI * 1.5, true);
  assert.ok(walkA.chestYaw * walkB.chestYaw < 0, 'Walk alternates chest yaw cleanly each half-stride');
  assert.ok(walkA.hipsRollZ * walkB.hipsRollZ < 0, 'Walk alternates heavy hip weight shift');
  assert.ok(walkA.lowerLegRPitch > walkA.lowerLegLPitch, 'Right leg swing flexes right knee at phase=pi/2');
  assert.ok(walkB.lowerLegLPitch > walkB.lowerLegRPitch, 'Left leg swing flexes left knee at phase=3pi/2');
  assert.ok(walkA.rigRollZ * walkB.rigRollZ < 0, 'Walk alternates heavy lateral weight roll');

  const deathStart = computeRockGolemDeathPose(0);
  const deathEnd = computeRockGolemDeathPose(1);
  assert.equal(deathStart.coreFade, 1);
  assert.ok(deathEnd.coreFade < 0.05, 'Amber core dims out upon collapse');
  assert.ok(deathEnd.hipsDropY < -0.5, 'Golem collapses down to the ground');
  assert.ok(deathEnd.upperLegLPitch < -0.5 && deathEnd.lowerLegLPitch > 0.9, 'Knees buckle heavily during collapse');
  assert.ok(deathEnd.hammerDropY < -0.15, 'Colossal hammer drops with collapsing arm');

  for (const obj of [idle, crouch, windup, slam, recovery, walkRest, walkA, walkB, deathStart, deathEnd]) {
    for (const v of Object.values(obj)) {
      assert.ok(Number.isFinite(v), 'Pose outputs must all be finite numbers');
    }
  }
});

test('Rock Golem keeps independent melee engage distance alongside untouched Guardián', () => {
  assert.equal(MELEE_VISUAL_APPROACH_DIST.rock_golem, 11.5);
  assert.equal(MELEE_VISUAL_APPROACH_DIST.skeleton_guard, 8.5);
});
