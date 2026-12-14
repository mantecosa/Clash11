import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  applyWorldStyle,
  computeContactShadowScale,
  computeDamageFlashAmount,
  DamageFlashSystem,
  getWorldStyleConfig,
  hasGenuineSelfEmission,
  isSupportedLitMaterial,
  setWorldStyleConfig,
  WORLD_STYLE_ENV_INTENSITY,
  WORLD_STYLE_MAX_EMISSIVE_INTENSITY,
  WORLD_STYLE_METALNESS,
  WORLD_STYLE_ROUGHNESS,
  WORLD_STYLE_SHADOW_LIFT_HEX,
  WORLD_STYLE_SHADOW_LIFT_INTENSITY,
  WORLD_STYLE_TEAM_RIM_HEX
} from './worldStyle';

test('applyWorldStyle normalizes MeshStandardMaterial PBR properties and preserves textures/transparency', () => {
  const map = new THREE.Texture();
  const normalMap = new THREE.Texture();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    normalMap,
    roughness: 0.15,
    metalness: 0.9,
    transparent: true,
    opacity: 0.82,
    alphaTest: 0.3
  });
  mat.envMapIntensity = 1.4;

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  const group = new THREE.Group();
  group.add(mesh);

  const state = applyWorldStyle(group, 'blue');
  assert.ok(state);
  assert.equal(state.team, 'blue');
  assert.equal(state.uRimColor.value.getHex(), WORLD_STYLE_TEAM_RIM_HEX.blue);

  assert.equal(mat.roughness, WORLD_STYLE_ROUGHNESS);
  assert.equal(mat.metalness, WORLD_STYLE_METALNESS);
  assert.equal(mat.envMapIntensity, WORLD_STYLE_ENV_INTENSITY);
  assert.equal(mat.map, map);
  assert.equal(mat.normalMap, normalMap);
  assert.equal(mat.transparent, true);
  assert.equal(mat.opacity, 0.82);
  assert.equal(mat.alphaTest, 0.3);

  // Non-emissive material gets warm shadow lift
  assert.equal(mat.emissive.getHex(), WORLD_STYLE_SHADOW_LIFT_HEX);
  assert.equal(mat.emissiveIntensity, WORLD_STYLE_SHADOW_LIFT_INTENSITY);
});

test('applyWorldStyle preserves genuine self-emission and clamps emissiveIntensity <= 0.85', () => {
  const emissiveMap = new THREE.Texture();
  const mappedMat = new THREE.MeshStandardMaterial({
    emissive: new THREE.Color(0x00e5ff),
    emissiveMap,
    emissiveIntensity: 1.65
  });
  const forcedMat = new THREE.MeshStandardMaterial({
    emissive: new THREE.Color(0x22d3ee),
    emissiveIntensity: 0.25
  });
  forcedMat.userData.preserveOriginalEmissive = true;

  const lavaMat = new THREE.MeshStandardMaterial({
    emissive: new THREE.Color(0xff5500),
    emissiveIntensity: 1.2
  });

  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mappedMat));
  group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), forcedMat));
  group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), lavaMat));

  assert.equal(hasGenuineSelfEmission(mappedMat), true);
  assert.equal(hasGenuineSelfEmission(forcedMat), true);
  assert.equal(hasGenuineSelfEmission(lavaMat), true);

  applyWorldStyle(group, 'red');

  assert.equal(mappedMat.emissive.getHex(), 0x00e5ff);
  assert.equal(mappedMat.emissiveIntensity, WORLD_STYLE_MAX_EMISSIVE_INTENSITY);
  assert.equal(forcedMat.emissive.getHex(), 0x22d3ee);
  assert.equal(forcedMat.emissiveIntensity, 0.25);
  assert.equal(lavaMat.emissive.getHex(), 0xff5500);
  assert.equal(lavaMat.emissiveIntensity, WORLD_STYLE_MAX_EMISSIVE_INTENSITY);
});

test('applyWorldStyle supports MeshToonMaterial and skips MeshBasicMaterial / ShaderMaterial / helper mats', () => {
  const toonMat = new THREE.MeshToonMaterial({ color: 0x84cc16 });
  const basicMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const shaderMat = new THREE.ShaderMaterial();
  const helperMat = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  helperMat.userData.isVolcanicHelperMat = true;

  assert.equal(isSupportedLitMaterial(toonMat), true);
  assert.equal(isSupportedLitMaterial(basicMat), false);
  assert.equal(isSupportedLitMaterial(shaderMat), false);

  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), toonMat));
  group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), basicMat));
  group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), shaderMat));
  group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), helperMat));

  applyWorldStyle(group, 'neutral');

  assert.equal(Boolean(toonMat.userData.__worldStyleNormalized), true);
  assert.equal(Boolean(basicMat.userData.__worldStyleNormalized), false);
  assert.equal(Boolean(shaderMat.userData.__worldStyleNormalized), false);
  assert.equal(Boolean(helperMat.userData.__worldStyleNormalized), false);
});

test('applyWorldStyle is idempotent, clones shared materials across owners, and chains onBeforeCompile', () => {
  let prevCompileCalled = 0;
  const sharedMat = new THREE.MeshStandardMaterial({ color: 0x999999 });
  sharedMat.customProgramCacheKey = () => 'custom_rock_v1';
  sharedMat.onBeforeCompile = () => {
    prevCompileCalled++;
  };

  const meshA = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sharedMat);
  const modelA = new THREE.Group();
  modelA.add(meshA);

  const meshB = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sharedMat);
  const modelB = new THREE.Group();
  modelB.add(meshB);

  const stateA1 = applyWorldStyle(modelA, 'blue', { cloneSharedMaterials: true });
  const stateA2 = applyWorldStyle(modelA, 'blue');
  assert.equal(stateA1, stateA2);
  assert.notEqual(meshA.material, sharedMat);

  const stateB = applyWorldStyle(modelB, 'red', { cloneSharedMaterials: true });
  assert.notEqual(stateB, stateA1);
  assert.notEqual(meshA.material, meshB.material);

  const matA = meshA.material as THREE.MeshStandardMaterial;
  const matB = meshB.material as THREE.MeshStandardMaterial;
  assert.equal(matA.customProgramCacheKey(), 'custom_rock_v1|ws_v1_blue');
  assert.equal(matB.customProgramCacheKey(), 'custom_rock_v1|ws_v1_red');

  const fakeShader = {
    uniforms: {},
    vertexShader: '',
    fragmentShader: '#include <common>\nvoid main() {\n#include <opaque_fragment>\n}'
  } as unknown as THREE.WebGLProgramParametersWithUniforms;

  matA.onBeforeCompile(fakeShader, {} as THREE.WebGLRenderer);
  assert.equal(prevCompileCalled, 1);
  assert.ok(fakeShader.fragmentShader.includes('uWorldRimColor'));
  assert.ok(fakeShader.fragmentShader.includes('uWorldFlashAmount'));
  assert.ok(fakeShader.fragmentShader.includes('__WORLD_STYLE_SHADER_V1__'));
  assert.ok(fakeShader.uniforms.uWorldRimColor);
  assert.ok(fakeShader.uniforms.uWorldFlashAmount);
});

test('DamageFlashSystem triggers immediate peak, decays over 90ms without stacking, and cleans up', () => {
  const prevConfig = getWorldStyleConfig();
  try {
    setWorldStyleConfig({ enabled: true, damageFlashEnabled: true });

    const model = new THREE.Group();
    model.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()));
    const state = applyWorldStyle(model, 'blue');
    assert.ok(state);

    const flashSys = new DamageFlashSystem();
    assert.equal(flashSys.triggerDamageFlash(model), true);
    assert.equal(state.uFlashAmount.value, 1.0);
    assert.equal(flashSys.getActiveCount(), 1);

    flashSys.step(0.045);
    assert.ok(state.uFlashAmount.value > 0 && state.uFlashAmount.value < 1);
    const midValue = state.uFlashAmount.value;

    // Re-triggering resets cleanly instead of stacking > 1.0
    assert.equal(flashSys.triggerDamageFlash(model), true);
    assert.equal(state.uFlashAmount.value, 1.0);
    assert.equal(flashSys.getActiveCount(), 1);
    assert.ok(state.uFlashAmount.value > midValue);

    // Finish 90ms window
    flashSys.step(0.095);
    assert.equal(state.uFlashAmount.value, 0);
    assert.equal(flashSys.getActiveCount(), 0);

    // Disabled config blocks flash
    setWorldStyleConfig({ damageFlashEnabled: false });
    assert.equal(flashSys.triggerDamageFlash(model), false);
    assert.equal(computeDamageFlashAmount(0.045, 0.09) > 0, true);
    assert.equal(computeDamageFlashAmount(0, 0.09), 0);
  } finally {
    setWorldStyleConfig(prevConfig);
  }
});

test('computeContactShadowScale adapts cleanly to unit type, golemites, and drop-in height', () => {
  const golemShadow = computeContactShadowScale(1.8, 'fbx', false, 0, 1);
  const minionShadow = computeContactShadowScale(0.75, 'skeleton_minion', false, 0, 1);
  const droppingShadow = computeContactShadowScale(1.8, 'fbx', false, 20, 0.5);

  assert.ok(golemShadow > minionShadow);
  assert.ok(droppingShadow < golemShadow && droppingShadow > 0);
  assert.equal(computeContactShadowScale(1.8, 'fbx', false, 10, 0.01), 0);
});

test('applyWorldStyle preserves roughness/metalness/envMapIntensity when preserveOwnPbr is true', () => {
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xc28e2b,
    roughness: 0.34,
    metalness: 0.66
  });
  metalMat.envMapIntensity = 0.72;
  metalMat.userData.preserveOwnPbr = true;

  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), metalMat));

  applyWorldStyle(group, 'blue');

  assert.equal(metalMat.roughness, 0.34);
  assert.equal(metalMat.metalness, 0.66);
  assert.equal(metalMat.envMapIntensity, 0.72);
  assert.equal(metalMat.emissive.getHex(), WORLD_STYLE_SHADOW_LIFT_HEX);
});
