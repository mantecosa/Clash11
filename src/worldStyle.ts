import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type WorldStyleTeam = 'blue' | 'red' | 'neutral';

export const WORLD_STYLE_TEAM_RIM_HEX: Record<WorldStyleTeam, number> = {
  blue: 0xfff5e4,
  red: 0xfff5e4,
  neutral: 0xfff5e4
};

export const WORLD_STYLE_SHADOW_LIFT_HEX = 0x2a211b;
export const WORLD_STYLE_SHADOW_LIFT_INTENSITY = 0.22;
export const WORLD_STYLE_ROUGHNESS = 0.78;
export const WORLD_STYLE_METALNESS = 0.08;
export const WORLD_STYLE_ENV_INTENSITY = 0.35;
export const WORLD_STYLE_MAX_EMISSIVE_INTENSITY = 0.85;
export const WORLD_STYLE_FLASH_HEX = 0xfff3e0;
export const WORLD_STYLE_FLASH_DURATION_SEC = 0.09;
export const WORLD_STYLE_CONTACT_SHADOW_Y = 0.02;
export const WORLD_STYLE_CONTACT_SHADOW_OPACITY = 0.38;

export interface WorldStyleConfig {
  enabled: boolean;
  materialNormalizationEnabled: boolean;
  rimLightingEnabled: boolean;
  contactShadowsEnabled: boolean;
  damageFlashEnabled: boolean;
  worldLightingEnabled: boolean;
  roughness: number;
  metalness: number;
  envMapIntensity: number;
  shadowLiftHex: number;
  shadowLiftIntensity: number;
  maxPreservedEmissiveIntensity: number;
  rimPower: number;
  rimStrength: number;
  rimNeutralStrength: number;
  damageFlashDurationSec: number;
  damageFlashColorHex: number;
  contactShadowMaxOpacity: number;
  contactShadowY: number;
}

export const worldStyleConfig: WorldStyleConfig = {
  enabled: true,
  materialNormalizationEnabled: true,
  rimLightingEnabled: true,
  contactShadowsEnabled: true,
  damageFlashEnabled: true,
  worldLightingEnabled: true,
  roughness: WORLD_STYLE_ROUGHNESS,
  metalness: WORLD_STYLE_METALNESS,
  envMapIntensity: WORLD_STYLE_ENV_INTENSITY,
  shadowLiftHex: WORLD_STYLE_SHADOW_LIFT_HEX,
  shadowLiftIntensity: WORLD_STYLE_SHADOW_LIFT_INTENSITY,
  maxPreservedEmissiveIntensity: WORLD_STYLE_MAX_EMISSIVE_INTENSITY,
  rimPower: 3.0,
  rimStrength: 0.42,
  rimNeutralStrength: 0.28,
  damageFlashDurationSec: WORLD_STYLE_FLASH_DURATION_SEC,
  damageFlashColorHex: WORLD_STYLE_FLASH_HEX,
  contactShadowMaxOpacity: WORLD_STYLE_CONTACT_SHADOW_OPACITY,
  contactShadowY: WORLD_STYLE_CONTACT_SHADOW_Y
};

const _globalRimEnabledUniform = { value: 1.0 };
const _globalFlashEnabledUniform = { value: 1.0 };
const _globalFlashColorUniform = { value: new THREE.Color(WORLD_STYLE_FLASH_HEX) };

function syncGlobalUniformsFromConfig(): void {
  const active = worldStyleConfig.enabled;
  _globalRimEnabledUniform.value = active && worldStyleConfig.rimLightingEnabled ? 1.0 : 0.0;
  _globalFlashEnabledUniform.value = active && worldStyleConfig.damageFlashEnabled ? 1.0 : 0.0;
  _globalFlashColorUniform.value.setHex(worldStyleConfig.damageFlashColorHex);
}

export function getWorldStyleConfig(): WorldStyleConfig {
  return { ...worldStyleConfig };
}

export function setWorldStyleConfig(partial: Partial<WorldStyleConfig>): WorldStyleConfig {
  Object.assign(worldStyleConfig, partial);
  syncGlobalUniformsFromConfig();
  return getWorldStyleConfig();
}

export function getTeamRimColorHex(team: WorldStyleTeam): number {
  return WORLD_STYLE_TEAM_RIM_HEX[team] ?? WORLD_STYLE_TEAM_RIM_HEX.neutral;
}

export type SupportedLitMaterial =
  | THREE.MeshStandardMaterial
  | THREE.MeshPhysicalMaterial
  | THREE.MeshToonMaterial
  | THREE.MeshLambertMaterial
  | THREE.MeshPhongMaterial;

export function isSupportedLitMaterial(mat: THREE.Material | null | undefined): mat is SupportedLitMaterial {
  if (!mat) return false;
  if (
    (mat as THREE.ShaderMaterial).isShaderMaterial ||
    (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial ||
    (mat as THREE.PointsMaterial).isPointsMaterial ||
    (mat as THREE.LineBasicMaterial).isLineBasicMaterial ||
    (mat as THREE.SpriteMaterial).isSpriteMaterial ||
    (mat as THREE.ShadowMaterial).isShadowMaterial
  ) {
    return false;
  }
  return Boolean(
    (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial ||
      (mat as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial ||
      (mat as THREE.MeshToonMaterial).isMeshToonMaterial ||
      (mat as THREE.MeshLambertMaterial).isMeshLambertMaterial ||
      (mat as THREE.MeshPhongMaterial).isMeshPhongMaterial
  );
}

export function hasGenuineSelfEmission(mat: THREE.Material): boolean {
  if (!mat) return false;
  if (mat.userData?.preserveOriginalEmissive === false) return false;
  if (mat.userData?.preserveOriginalEmissive === true) return true;
  if (mat.userData?.__hasGenuineEmissive === true) return true;
  if ('emissiveMap' in mat && Boolean((mat as THREE.MeshStandardMaterial).emissiveMap)) {
    return true;
  }
  const emissiveMat = mat as THREE.MeshStandardMaterial;
  if ('emissive' in emissiveMat && emissiveMat.emissive) {
    const intensity = typeof emissiveMat.emissiveIntensity === 'number' ? emissiveMat.emissiveIntensity : 0;
    const lum =
      emissiveMat.emissive.r * 0.299 +
      emissiveMat.emissive.g * 0.587 +
      emissiveMat.emissive.b * 0.114;
    if (intensity >= 0.32 && lum > 0.05) {
      return true;
    }
  }
  return false;
}

export interface WorldStyleModelState {
  team: WorldStyleTeam;
  uRimColor: { value: THREE.Color };
  uRimStrength: { value: number };
  uRimPower: { value: number };
  uFlashAmount: { value: number };
  flashRemaining: number;
  flashDuration: number;
}

export interface ApplyWorldStyleOptions {
  force?: boolean;
  cloneSharedMaterials?: boolean;
  rimStrength?: number;
}

const WORLD_STYLE_SHADER_FRAGMENT_MARKER = '// __WORLD_STYLE_SHADER_V1__';

function createModelState(team: WorldStyleTeam, customRimStrength?: number): WorldStyleModelState {
  const defaultStrength =
    team === 'neutral' ? worldStyleConfig.rimNeutralStrength : worldStyleConfig.rimStrength;
  return {
    team,
    uRimColor: { value: new THREE.Color(getTeamRimColorHex(team)) },
    uRimStrength: { value: customRimStrength ?? defaultStrength },
    uRimPower: { value: worldStyleConfig.rimPower },
    uFlashAmount: { value: 0 },
    flashRemaining: 0,
    flashDuration: worldStyleConfig.damageFlashDurationSec
  };
}

function injectWorldStyleShader(
  shader: THREE.WebGLProgramParametersWithUniforms,
  state: WorldStyleModelState
): void {
  if (shader.fragmentShader.includes(WORLD_STYLE_SHADER_FRAGMENT_MARKER)) return;
  if (!shader.fragmentShader.includes('#include <opaque_fragment>')) return;

  shader.uniforms.uWorldRimColor = state.uRimColor;
  shader.uniforms.uWorldRimStrength = state.uRimStrength;
  shader.uniforms.uWorldRimPower = state.uRimPower;
  shader.uniforms.uWorldRimEnabled = _globalRimEnabledUniform;
  shader.uniforms.uWorldFlashAmount = state.uFlashAmount;
  shader.uniforms.uWorldFlashEnabled = _globalFlashEnabledUniform;
  shader.uniforms.uWorldFlashColor = _globalFlashColorUniform;

  const uniformDecls = `
uniform vec3 uWorldRimColor;
uniform float uWorldRimStrength;
uniform float uWorldRimPower;
uniform float uWorldRimEnabled;
uniform float uWorldFlashAmount;
uniform float uWorldFlashEnabled;
uniform vec3 uWorldFlashColor;
`;

  if (shader.fragmentShader.includes('#include <common>')) {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>\n${uniformDecls}`
    );
  } else {
    shader.fragmentShader = `${uniformDecls}\n${shader.fragmentShader}`;
  }

  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `${WORLD_STYLE_SHADER_FRAGMENT_MARKER}
if (uWorldRimEnabled > 0.5 && uWorldRimStrength > 0.001) {
  float wsNdotV = max(dot(normalize(normal), normalize(vViewPosition)), 0.0);
  float wsRim = pow(1.0 - wsNdotV, uWorldRimPower);
  outgoingLight += uWorldRimColor * (wsRim * uWorldRimStrength);
}
if (uWorldFlashEnabled > 0.5 && uWorldFlashAmount > 0.001) {
  float wsFlashAmt = clamp(uWorldFlashAmount, 0.0, 1.0);
  outgoingLight = mix(outgoingLight, uWorldFlashColor * 1.18, wsFlashAmt * 0.72) + uWorldFlashColor * (wsFlashAmt * 0.16);
}
#include <opaque_fragment>`
  );
}

function attachShaderHookToMaterial(
  mat: SupportedLitMaterial,
  state: WorldStyleModelState,
  team: WorldStyleTeam
): void {
  if (mat.userData?.__worldStyleShaderAttached && mat.userData.__worldStyleState === state) {
    return;
  }

  const prevOnBeforeCompile = mat.onBeforeCompile;
  const prevCacheKey =
    typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey.bind(mat) : null;

  mat.customProgramCacheKey = () => {
    const prevKey = prevCacheKey ? prevCacheKey() : '';
    return `${prevKey}|ws_v1_${team}`;
  };

  mat.onBeforeCompile = (shader, renderer) => {
    if (typeof prevOnBeforeCompile === 'function') {
      prevOnBeforeCompile.call(mat, shader, renderer);
    }
    injectWorldStyleShader(shader, state);
  };

  mat.userData = {
    ...(mat.userData || {}),
    __worldStyleShaderAttached: true,
    __worldStyleState: state
  };
  mat.needsUpdate = true;
}

function normalizeLitMaterial(
  mat: SupportedLitMaterial,
  state: WorldStyleModelState,
  team: WorldStyleTeam
): void {
  if (mat.userData?.isVolcanicHelperMat) return;
  if (mat.userData?.__worldStyleNormalized && mat.userData.__worldStyleTeam === team) {
    if (mat.userData.__worldStyleState !== state) {
      attachShaderHookToMaterial(mat, state, team);
    }
    return;
  }

  if (worldStyleConfig.materialNormalizationEnabled) {
    // Preserve all original maps, UVs, and transparencies while enforcing cohesive matte PBR response
    if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
      const std = mat as THREE.MeshStandardMaterial;
      if (!std.userData?.preserveOwnPbr) {
        std.roughness = worldStyleConfig.roughness;
        std.metalness = worldStyleConfig.metalness;
        std.envMapIntensity = worldStyleConfig.envMapIntensity;
      }
    } else if ((mat as THREE.MeshPhongMaterial).isMeshPhongMaterial) {
      const phong = mat as THREE.MeshPhongMaterial;
      phong.shininess = Math.min(phong.shininess ?? 30, 12);
    }

    if ('emissive' in mat && mat.emissive) {
      const genuine = hasGenuineSelfEmission(mat);
      if (genuine) {
        const clampedIntensity = Math.min(
          worldStyleConfig.maxPreservedEmissiveIntensity,
          Math.max(0, typeof mat.emissiveIntensity === 'number' ? mat.emissiveIntensity : 0.6)
        );
        mat.emissiveIntensity = clampedIntensity;
        mat.userData = {
          ...(mat.userData || {}),
          __hasGenuineEmissive: true,
          baseEmissiveHex: mat.emissive.getHex(),
          baseEmissiveIntensity: clampedIntensity
        };
      } else {
        mat.emissive.setHex(worldStyleConfig.shadowLiftHex);
        mat.emissiveIntensity = worldStyleConfig.shadowLiftIntensity;
        mat.userData = {
          ...(mat.userData || {}),
          __hasGenuineEmissive: false,
          baseEmissiveHex: worldStyleConfig.shadowLiftHex,
          baseEmissiveIntensity: worldStyleConfig.shadowLiftIntensity
        };
      }
    }
  }

  attachShaderHookToMaterial(mat, state, team);

  mat.userData = {
    ...(mat.userData || {}),
    __worldStyleNormalized: true,
    __worldStyleTeam: team
  };
  mat.needsUpdate = true;
}

export class WorldStyleNormalizer {
  public static applyWorldStyle(
    model: THREE.Object3D,
    team: WorldStyleTeam = 'neutral',
    options: ApplyWorldStyleOptions = {}
  ): WorldStyleModelState | null {
    if (!model || !worldStyleConfig.enabled) return null;

    const existingState = model.userData?.__worldStyleState as WorldStyleModelState | undefined;
    if (
      !options.force &&
      model.userData?.__worldStyleApplied &&
      model.userData?.__worldStyleTeam === team &&
      existingState
    ) {
      return existingState;
    }

    const state = existingState ?? createModelState(team, options.rimStrength);
    state.team = team;
    state.uRimColor.value.setHex(getTeamRimColorHex(team));
    state.uRimStrength.value =
      options.rimStrength ??
      (team === 'neutral' ? worldStyleConfig.rimNeutralStrength : worldStyleConfig.rimStrength);
    state.uRimPower.value = worldStyleConfig.rimPower;

    model.userData = {
      ...(model.userData || {}),
      __worldStyleApplied: true,
      __worldStyleTeam: team,
      __worldStyleState: state
    };

    const ownerKey = model.uuid;
    const processedInModel = new Map<THREE.Material, THREE.Material>();

    model.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh && !(obj as THREE.SkinnedMesh).isSkinnedMesh) return;
      if (!mesh.material) return;

      const processMat = (src: THREE.Material): THREE.Material => {
        if (!src || src.userData?.isVolcanicHelperMat) return src;
        if (!isSupportedLitMaterial(src)) return src;

        const alreadyMapped = processedInModel.get(src);
        if (alreadyMapped) return alreadyMapped;

        let target = src;
        const ownedByAnother =
          Boolean(src.userData?.__worldStyleOwnerId) && src.userData.__worldStyleOwnerId !== ownerKey;
        const needsClone =
          ownedByAnother ||
          (options.cloneSharedMaterials && !src.userData?.__worldStyleOwnerId) ||
          (src.userData?.__worldStyleNormalized && src.userData.__worldStyleTeam !== team);

        if (needsClone) {
          target = src.clone();
          // Preserve custom onBeforeCompile / customProgramCacheKey if the source had its own shader before world style
          if (typeof src.onBeforeCompile === 'function' && !src.userData?.__worldStyleShaderAttached) {
            target.onBeforeCompile = src.onBeforeCompile;
            target.customProgramCacheKey = src.customProgramCacheKey;
          }
          target.userData = { ...(src.userData || {}) };
          delete target.userData.__worldStyleShaderAttached;
          delete target.userData.__worldStyleNormalized;
          delete target.userData.__worldStyleState;
        }

        target.userData = {
          ...(target.userData || {}),
          __worldStyleOwnerId: ownerKey
        };

        normalizeLitMaterial(target as SupportedLitMaterial, state, team);
        processedInModel.set(src, target);
        return target;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => processMat(m));
      } else {
        mesh.material = processMat(mesh.material);
      }
    });

    return state;
  }
}

export function applyWorldStyle(
  model: THREE.Object3D,
  team: WorldStyleTeam = 'neutral',
  options: ApplyWorldStyleOptions = {}
): WorldStyleModelState | null {
  return WorldStyleNormalizer.applyWorldStyle(model, team, options);
}

export interface ConfiguredLightingHandle {
  envRT: THREE.WebGLRenderTarget;
  hemiLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  dispose: () => void;
}

export interface ArenaLightingOptions {
  isSoftwareGl?: boolean;
}

export class WorldLighting {
  public static configureArenaLighting(
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    options: ArenaLightingOptions = {}
  ): ConfiguredLightingHandle {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    // Remove any previously managed world lights to avoid duplicate lights
    for (let i = scene.children.length - 1; i >= 0; i--) {
      const child = scene.children[i];
      if (child.userData?.__worldStyleLight) {
        scene.remove(child);
      }
    }

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = worldStyleConfig.envMapIntensity;
    roomEnv.dispose();
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x6c8c4f, 0.85);
    hemiLight.userData.__worldStyleLight = true;
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 1.95);
    keyLight.position.set(-160, 480, 140);
    keyLight.target.position.set(180, 0, 320);
    keyLight.userData.__worldStyleLight = true;
    keyLight.target.userData.__worldStyleLight = true;
    scene.add(keyLight);
    scene.add(keyLight.target);

    if (!options.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 60;
      keyLight.shadow.camera.far = 1250;
      keyLight.shadow.camera.left = -240;
      keyLight.shadow.camera.right = 240;
      keyLight.shadow.camera.top = 380;
      keyLight.shadow.camera.bottom = -380;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }

    return {
      envRT,
      hemiLight,
      keyLight,
      dispose: () => {
        scene.remove(hemiLight);
        scene.remove(keyLight);
        scene.remove(keyLight.target);
        if (scene.environment === envRT.texture) {
          scene.environment = null;
        }
        envRT.dispose();
      }
    };
  }

  public static configurePortraitLighting(
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer
  ): ConfiguredLightingHandle {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = worldStyleConfig.envMapIntensity;
    roomEnv.dispose();
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x6c8c4f, 0.85);
    hemiLight.userData.__worldStyleLight = true;
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 2.05);
    keyLight.position.set(-2.2, 3.5, 3.2);
    keyLight.userData.__worldStyleLight = true;
    scene.add(keyLight);

    return {
      envRT,
      hemiLight,
      keyLight,
      dispose: () => {
        scene.remove(hemiLight);
        scene.remove(keyLight);
        if (scene.environment === envRT.texture) {
          scene.environment = null;
        }
        envRT.dispose();
      }
    };
  }
}

export function computeDamageFlashAmount(remainingSec: number, durationSec: number): number {
  if (remainingSec <= 0 || durationSec <= 0) return 0;
  const ratio = Math.min(1, Math.max(0, remainingSec / durationSec));
  return Math.pow(ratio, 1.35);
}

function findWorldStyleState(obj: THREE.Object3D | null | undefined): WorldStyleModelState | null {
  if (!obj) return null;
  if (obj.userData?.__worldStyleState) {
    return obj.userData.__worldStyleState as WorldStyleModelState;
  }
  let found: WorldStyleModelState | null = null;
  obj.traverse((child) => {
    if (found) return;
    if (child.userData?.__worldStyleState) {
      found = child.userData.__worldStyleState as WorldStyleModelState;
    }
  });
  if (found) {
    obj.userData = { ...(obj.userData || {}), __worldStyleState: found };
  }
  return found;
}

export class DamageFlashSystem {
  private activeFlashes = new Set<WorldStyleModelState>();

  public triggerDamageFlash(
    model: THREE.Object3D | null | undefined,
    durationSec = worldStyleConfig.damageFlashDurationSec
  ): boolean {
    if (!model || !worldStyleConfig.enabled || !worldStyleConfig.damageFlashEnabled) {
      return false;
    }
    const state = findWorldStyleState(model);
    if (!state) return false;

    const dur = Math.max(0.01, durationSec);
    state.flashDuration = dur;
    state.flashRemaining = dur;
    state.uFlashAmount.value = 1.0;
    this.activeFlashes.add(state);
    return true;
  }

  public step(dt: number): void {
    if (this.activeFlashes.size === 0) return;
    const safeDt = Math.max(0, dt);

    for (const state of this.activeFlashes) {
      if (!worldStyleConfig.enabled || !worldStyleConfig.damageFlashEnabled) {
        state.flashRemaining = 0;
        state.uFlashAmount.value = 0;
        this.activeFlashes.delete(state);
        continue;
      }

      state.flashRemaining -= safeDt;
      if (state.flashRemaining <= 0) {
        state.flashRemaining = 0;
        state.uFlashAmount.value = 0;
        this.activeFlashes.delete(state);
      } else {
        state.uFlashAmount.value = computeDamageFlashAmount(
          state.flashRemaining,
          state.flashDuration
        );
      }
    }
  }

  public unregister(model: THREE.Object3D | null | undefined): void {
    if (!model) return;
    const state = model.userData?.__worldStyleState as WorldStyleModelState | undefined;
    if (state) {
      state.flashRemaining = 0;
      state.uFlashAmount.value = 0;
      this.activeFlashes.delete(state);
    }
  }

  public clear(): void {
    for (const state of this.activeFlashes) {
      state.flashRemaining = 0;
      state.uFlashAmount.value = 0;
    }
    this.activeFlashes.clear();
  }

  public getActiveCount(): number {
    return this.activeFlashes.size;
  }
}

export const defaultDamageFlashSystem = new DamageFlashSystem();

export function triggerDamageFlash(
  model: THREE.Object3D | null | undefined,
  durationSec = worldStyleConfig.damageFlashDurationSec
): boolean {
  return defaultDamageFlashSystem.triggerDamageFlash(model, durationSec);
}

const MAX_CONTACT_SHADOWS = 192;
const _csPos = new THREE.Vector3();
const _csQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
const _csScale = new THREE.Vector3();
const _csMat = new THREE.Matrix4();
const _csZero = new THREE.Matrix4().makeScale(0, 0, 0);

export function computeContactShadowScale(
  unitHeight3d: number,
  modelKind: string,
  isGolemite: boolean,
  dropOffsetY = 0,
  dropAlpha = 1
): number {
  if (dropAlpha <= 0.05) return 0;
  let widthRatio = 0.62;
  if (modelKind === 'magma_colossus' || modelKind === 'volcanic_titan') {
    widthRatio = 0.92;
  } else if (modelKind === 'stone_golem' || (modelKind === 'fbx' && !isGolemite) || (modelKind === 'runic' && !isGolemite)) {
    widthRatio = 0.84;
  } else if (modelKind === 'classic_skeleton' || modelKind === 'royal_knight' || modelKind === 'ballista') {
    widthRatio = 0.68;
  } else if (modelKind === 'baby_dragon') {
    widthRatio = 0.56;
  } else if (modelKind === 'zombie' || modelKind === 'skeleton_minion' || modelKind === 'spiny_chestnut') {
    widthRatio = 0.52;
  } else if (isGolemite) {
    widthRatio = 0.64;
  }

  const heightAtten = dropOffsetY > 0 ? Math.max(0.45, 1 - dropOffsetY * 0.008) : 1.0;
  const alphaAtten = dropAlpha < 0.99 ? Math.max(0.25, dropAlpha) : 1.0;
  return Math.max(0, unitHeight3d * widthRatio * heightAtten * alphaAtten);
}

export class ContactShadowSystem {
  private scene: THREE.Scene;
  private texture: THREE.CanvasTexture;
  private geometry: THREE.PlaneGeometry;
  private material: THREE.MeshBasicMaterial;
  private instanced: THREE.InstancedMesh;
  private cursor = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.texture = this._createRadialShadowTexture();
    this.geometry = new THREE.PlaneGeometry(1, 1);
    this.material = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      depthTest: true
    });

    this.instanced = new THREE.InstancedMesh(this.geometry, this.material, MAX_CONTACT_SHADOWS);
    this.instanced.frustumCulled = false;
    this.instanced.renderOrder = 1;
    this.instanced.count = 0;
    for (let i = 0; i < MAX_CONTACT_SHADOWS; i++) {
      this.instanced.setMatrixAt(i, _csZero);
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.instanced);
  }

  private _createRadialShadowTexture(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const half = size * 0.5;
      const maxAlpha = worldStyleConfig.contactShadowMaxOpacity;
      const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
      grad.addColorStop(0.0, `rgba(0, 0, 0, ${maxAlpha.toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(0, 0, 0, ${(maxAlpha * 0.58).toFixed(3)})`);
      grad.addColorStop(0.78, `rgba(0, 0, 0, ${(maxAlpha * 0.16).toFixed(3)})`);
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  public beginFrame(): void {
    this.cursor = 0;
  }

  public pushShadow(x: number, z: number, diameterX: number, diameterZ = diameterX): void {
    if (!worldStyleConfig.enabled || !worldStyleConfig.contactShadowsEnabled) return;
    if (diameterX <= 0.01 || diameterZ <= 0.01) return;
    if (this.cursor >= MAX_CONTACT_SHADOWS) return;

    _csPos.set(x, worldStyleConfig.contactShadowY, z);
    _csScale.set(diameterX, diameterZ, 1);
    _csMat.compose(_csPos, _csQuat, _csScale);
    this.instanced.setMatrixAt(this.cursor, _csMat);
    this.cursor++;
  }

  public endFrame(): void {
    if (!worldStyleConfig.enabled || !worldStyleConfig.contactShadowsEnabled) {
      this.instanced.visible = false;
      this.instanced.count = 0;
      return;
    }
    this.instanced.visible = this.cursor > 0;
    this.instanced.count = this.cursor;
    if (this.cursor > 0) {
      this.instanced.instanceMatrix.needsUpdate = true;
    }
  }

  public clear(): void {
    this.cursor = 0;
    this.instanced.count = 0;
    this.instanced.visible = false;
  }

  public dispose(): void {
    this.scene.remove(this.instanced);
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}
