import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  isKayKitModelKind,
  resolveKayKitTemplateKey,
  selectKayKitClips,
  computeKayKitNormalization,
  computeKayKitWalkTimeScale,
  computeArcaneOrbFlightPose,
  computeCrossbowBoltFlightPose,
  computeWeaponSpawnOrigin,
  computeWorldProjectilePoint,
  isDedicatedRangedClip,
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
  FREEZE_TINT_HEX,
  POISON_TINT_HEX,
  RAGE_TINT_HEX,
  KAYKIT_SCALE_FACTOR,
  CLASSIC_SKELETON_SCALE_FACTOR,
  STONE_GOLEM_SCALE_FACTOR,
  STONE_GOLEM_STRIDE_MULT,
  KAYKIT_WEAPON_SCALE,
  ARCANE_ORB_SCALE_FACTOR,
  ARCANE_IMPACT_BASE_SCALE,
  BABY_DRAGON_SCALE_FACTOR,
  BABY_DRAGON_FLIGHT_Y,
  DRAGON_FIREBALL_SCALE_FACTOR,
  DRAGON_FIRE_IMPACT_BASE_SCALE,
  ROYAL_KNIGHT_SCALE_FACTOR,
  selectRoyalKnightClips,
  VOLCANIC_TITAN_SCALE_FACTOR,
  VOLCANIC_TITAN_FLIGHT_Y,
  selectVolcanicTitanClips,
  SPINY_CHESTNUT_SCALE_FACTOR,
  selectSpinyChestnutClips,
  BALLISTA_BOLT_LENGTH_RATIO,
  selectBallistaClip,
  computeBallistaNormalization,
  MAGMA_COLOSSUS_SCALE_FACTOR,
  selectMagmaColossusClips,
  computeMagmaColossusNormalization,
  stripMagmaColossusClipTracks,
  computeSamuraiAttackPose,
  computeHealerStaffCastPose,
  selectHealerTargetAndMove,
  applyAllyTroopHeal,
  computeMeleeVisualEngageRange,
  type KayKitTemplateKey
} from './kaykitHelpers';
import { attachGoldenCrossbowmanEquipment } from './goldenCrossbowman3d';
import { attachSamuraiEquipment } from './samurai3d';
import { attachHealerClericEquipment } from './healerCleric3d';
import { attachNecromancerEquipment } from './necromancer3d';
import { attachFireDemonEquipment, computeFireDemonAttackPose, type FireDemonFxHandles } from './fireDemon3d';
import { attachDruidOfElixirEquipment, computeDruidChannelPose, type DruidFxHandles } from './druidOfElixir3d';
import {
  attachRockGolemEquipment,
  computeRockGolemAttackPose,
  computeRockGolemWalkPose,
  computeRockGolemDeathPose,
  type RockGolemFxHandles
} from './rockGolem3d';
import {
  attachValkyrieEquipment,
  computeValkyrieAttackPose,
  computeValkyrieWalkPose,
  computeValkyrieDeathPose,
  type ValkyrieFxHandles
} from './valkyrie3d';
import { createVictoryCrown3D, type VictoryCrown3DHandle } from './victoryCrown3d';
import { SpellZones3DManager } from './spellZones3d';
import {
  applyWorldStyle,
  WorldLighting,
  ContactShadowSystem,
  DamageFlashSystem,
  computeContactShadowScale,
  worldStyleConfig,
  getWorldStyleConfig,
  setWorldStyleConfig,
  type WorldStyleConfig,
  type WorldStyleTeam,
  type ConfiguredLightingHandle
} from './worldStyle';

const _spellFreezeColor = new THREE.Color(FREEZE_TINT_HEX);
const _spellRageColor = new THREE.Color(RAGE_TINT_HEX);
const _rageEmissiveColor = new THREE.Color(0xdc2626);
const _spellPoisonColor = new THREE.Color(POISON_TINT_HEX);
const _burnEmissiveColor = new THREE.Color(0xf97316);
const _stoneWarmEmissive = new THREE.Color(0xfbbf24);
const _stoneWarmTint = new THREE.Color(0xffe4b5);
const _healTintColor = new THREE.Color(0x99f6e4);
const _healEmissiveColor = new THREE.Color(0x14b8a6);
const HEAL_FLASH_DURATION = 0.62;
const _electricTintColor = new THREE.Color(0x7dd3fc);
const _valkTmpBladePos = new THREE.Vector3();
const _valkTmpSparkWorld = new THREE.Vector3();
const _valkTmpCenterWorld = new THREE.Vector3();

export type ModelKind = 'fbx' | 'runic' | 'zombie' | 'classic_skeleton' | 'stone_golem' | 'royal_knight' | 'volcanic_titan' | 'magma_colossus' | 'spiny_chestnut' | 'fungus' | 'baby_dragon' | 'ballista' | 'skeletonguard' | 'skeleton_warrior' | 'skeleton_mage' | 'skeleton_rogue' | 'golden_crossbowman' | 'skeleton_minion' | 'samurai' | 'healer_cleric' | 'fire_demon' | 'necromancer' | 'elixir_miner' | 'rock_golem' | 'valkyrie';
type UnitMeshMaterial = THREE.MeshStandardMaterial | THREE.MeshToonMaterial;

export interface ArenaViewMetrics {
  cssW: number;
  cssH: number;
  scaleX: number;
  scaleY: number;
  offsetX: number;
  offsetY: number;
}

export interface TowerSyncInput {
  id: number;
  team?: 'blue' | 'red';
  slot?: 'left' | 'right' | 'king';
  x: number;
  y: number;
  alive: boolean;
  hp?: number;
  maxHp?: number;
  spriteKey: string;
  size: number;
  anchorY: number;
  recoilX?: number;
  recoilY?: number;
  turretAngle?: number;
  fireFlash?: number;
  hitFlashMs?: number;
  frozen?: boolean;
  stunned?: boolean;
  electrocuted?: boolean;
  electrocutionIntensity?: number;
  isAwake?: boolean;
  muzzleX?: number;
  muzzleY?: number;
}

export interface UnitSyncInput {
  id: number;
  cardId: string;
  modelKind?: ModelKind;
  team: 'blue' | 'red';
  isGolemite: boolean;
  ix: number;
  iy: number;
  recoilX: number;
  recoilY: number;
  dx: number;
  dy: number;
  isMoving: boolean;
  walkDist: number;
  speed: number;
  dropOffsetY: number;
  dropAlpha: number;
  dropLanded: boolean;
  stompShakeTimer: number;
  flashMs: number;
  stunned: boolean;
  electrocuted?: boolean;
  electrocutionIntensity?: number;
  frozen?: boolean;
  chilled?: boolean;
  burning?: boolean;
  raged?: boolean;
  poisoned?: boolean;
  attackProgress: number; // -1 when not attacking, else 0..1
  attackHand?: 1 | -1; // +1 = Left hook, -1 = Right hook
  attackComboStep?: number; // 0, 1, 2 alternating attack pattern (Samurai)
  targetDx?: number;
  targetDy?: number;
  volcanicShieldActive?: boolean;
  volcanicShieldCast?: boolean;
  elixirMineFill?: number; // 0..1 tank fill level
  elixirMineProgress?: number; // -1 when not excavating, else 0..1
  hp?: number;
  maxHp?: number;
  isDying?: boolean;
  deathProgress?: number;
}

export interface ArcaneProjectileSync {
  id: number;
  shooterId?: number;
  kind?: 'arcane_orb' | 'heal_orb' | 'crossbow_bolt' | 'golden_bolt' | 'dragon_fireball' | 'ballista_bolt';
  team: 'blue' | 'red';
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  currentX?: number;
  currentY?: number;
  dirX?: number;
  dirY?: number;
  progress: number;
  targetIsAir: boolean;
}

export interface SpellZoneSync {
  id: number;
  kind: 'freeze' | 'rage' | 'poison' | 'magma';
  team: 'blue' | 'red';
  x: number;
  y: number;
  radius: number;
  elapsed: number;
  duration: number;
}

export interface SpellFlightSync {
  id: number;
  cardId: string;
  team: 'blue' | 'red';
  startX: number;
  startY: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  progress: number;
  radius: number;
}

export interface SyncRenderPayload {
  view: ArenaViewMetrics;
  arenaW: number;
  shakeX: number;
  shakeY: number;
  dt: number;
  time: number;
  towers: TowerSyncInput[];
  units: UnitSyncInput[];
  projectiles?: ArcaneProjectileSync[];
  spells?: SpellFlightSync[];
  zones?: SpellZoneSync[];
  structureSprites: Record<string, HTMLCanvasElement | HTMLImageElement | undefined>;
}

interface BoneRestEntry {
  bone: THREE.Bone;
  restQuat: THREE.Quaternion;
  side: -1 | 0 | 1; // -1 = right, 0 = center, +1 = left
}

interface AttackBoneRig {
  spines: BoneRestEntry[];
  shoulders: BoneRestEntry[];
  upperArms: BoneRestEntry[];
  forearms: BoneRestEntry[];
}

interface RockUniformBundle {
  uTeamColor: { value: THREE.Color };
  uGlowBoost: { value: number };
  uFlashAmount: { value: number };
  uTime: { value: number };
  uBboxMin: { value: THREE.Vector3 };
  uBboxSize: { value: THREE.Vector3 };
}

interface RunicBoneHandle {
  bone: THREE.Bone;
  initialQuaternion: THREE.Quaternion;
  // Permanent inward closing offset ONLY for upper-half lateral arm bones (_l / _r); identity for all others
  baseOffsetQuat: THREE.Quaternion;
  // Saved reference baseRotation = initialQuaternion * baseOffsetQuat
  baseRotation: THREE.Quaternion;
  // Smoothly interpolated scalar relative angles (THREE.MathUtils.lerp each frame)
  curX: number;
  curY: number;
  curZ: number;
  currentDeltaQuat: THREE.Quaternion;
  hasClipRotation: boolean;
  isCentral: boolean;
  // Model-space XYZ axes converted into this bone's bind-pose local space for clean relative rotations
  localAxisX: THREE.Vector3;
  localAxisY: THREE.Vector3;
  localAxisZ: THREE.Vector3;
}

interface RunicBoneRig {
  allHandles: RunicBoneHandle[];
  // Central bones (root, pelvis, spine, body, neck, head, or |x| ≈ 0) — strictly locked facing straight ahead
  centralHandles: RunicBoneHandle[];
  legL: RunicBoneHandle | null;
  legR: RunicBoneHandle | null;
  kneeL: RunicBoneHandle | null;
  kneeR: RunicBoneHandle | null;
  footL: RunicBoneHandle | null;
  footR: RunicBoneHandle | null;
  // Strictly the 4 upper-half lateral arm bones (_l / _r): upperarm/shoulder L&R + lowerarm/hand L&R
  shoulderL: RunicBoneHandle | null;
  shoulderR: RunicBoneHandle | null;
  handL: RunicBoneHandle | null;
  handR: RunicBoneHandle | null;
}

interface RunicUniformBundle {
  uGlowBoost: { value: number };
  uFlashAmount: { value: number };
  uRedTint: { value: number };
  uRedIntensity: { value: number };
  uRedColor: { value: THREE.Color };
}

interface RunicSwipeUniforms {
  uColor: { value: THREE.Color };
  uCoreColor: { value: THREE.Color };
  uHead: { value: number };
  uTailLen: { value: number };
  uOpacity: { value: number };
}

interface ZombieArmHandle {
  bone: THREE.Bone;
  localAxisX: THREE.Vector3;
  localAxisY: THREE.Vector3;
  localAxisZ: THREE.Vector3;
  curX: number;
  curY: number;
  curZ: number;
}

interface ZombieArmRig {
  clavicleL: ZombieArmHandle | null;
  clavicleR: ZombieArmHandle | null;
  armL: ZombieArmHandle | null;
  armR: ZombieArmHandle | null;
}

interface FungusRightArmRig {
  clavicleR: ZombieArmHandle | null;
  upperArmR: ZombieArmHandle | null;
  forearmR: ZombieArmHandle | null;
}

interface RogueArmRig {
  upperArmR: THREE.Bone | null;
  lowerArmR: THREE.Bone | null;
  wristR: THREE.Bone | null;
  upperArmL: THREE.Bone | null;
  lowerArmL: THREE.Bone | null;
  wristL?: THREE.Bone | null;
  chest: THREE.Bone | null;
  head: THREE.Bone | null;
}

interface StoneGolemBoneHandle {
  bone: THREE.Bone;
  restRotation: THREE.Quaternion;
  restPosition: THREE.Vector3;
  restScale: THREE.Vector3;
  localAxisX: THREE.Vector3;
  localAxisY: THREE.Vector3;
  localAxisZ: THREE.Vector3;
  curPitchX: number;
  curYawY: number;
  curRollZ: number;
}

interface StoneGolemBoneRig {
  thighL: StoneGolemBoneHandle | null;
  shinL: StoneGolemBoneHandle | null;
  thighR: StoneGolemBoneHandle | null;
  shinR: StoneGolemBoneHandle | null;
  shoulderL: StoneGolemBoneHandle | null;
  upperArmL: StoneGolemBoneHandle | null;
  forearmL: StoneGolemBoneHandle | null;
  handL: StoneGolemBoneHandle | null;
  shoulderR: StoneGolemBoneHandle | null;
  upperArmR: StoneGolemBoneHandle | null;
  forearmR: StoneGolemBoneHandle | null;
  handR: StoneGolemBoneHandle | null;
  spine001: StoneGolemBoneHandle | null;
  spine002: StoneGolemBoneHandle | null;
  neck: StoneGolemBoneHandle | null;
  head: StoneGolemBoneHandle | null;
  defNeckLower: StoneGolemBoneHandle | null;
  orgNeckLower: StoneGolemBoneHandle | null;
  defNeckUpper: StoneGolemBoneHandle | null;
  orgNeckUpper: StoneGolemBoneHandle | null;
  defHead: StoneGolemBoneHandle | null;
  orgHead: StoneGolemBoneHandle | null;
}

interface JuiceDustEntry {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  baseScale: number;
  elapsed: number;
  duration: number;
}

interface JuiceElixirEntry {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
  elapsed: number;
  duration: number;
}

interface JuiceRingEntry {
  active: boolean;
  mesh: THREE.Mesh | null;
  mat: THREE.MeshBasicMaterial | null;
  x: number;
  y: number;
  z: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
  elapsed: number;
  duration: number;
}

interface StoneGravelEntry {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  groundY: number;
  gravity: number;
}

interface StoneDustMoteEntry {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
  elapsed: number;
  duration: number;
}

interface ZombieClawFxEntry {
  active: boolean;
  x: number;
  y: number;
  yaw: number;
  slapSide: 1 | -1;
  team: 'blue' | 'red';
  scaleMult: number;
  elapsed: number;
  duration: number;
}

interface ChestnutSpikeEntry {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  elapsed: number;
  duration: number;
}

interface MagmaSparkEntry {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
  elapsed: number;
  duration: number;
}

interface MagmaSmokeEntry {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  startScale: number;
  endScale: number;
  elapsed: number;
  duration: number;
}

interface MagmaEmberMarkEntry {
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  elapsed: number;
  duration: number;
}

interface MagmaDebrisEntry {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  groundY: number;
  gravity: number;
  isHotRock?: boolean;
  trailAccum?: number;
}

interface MagmaCrackEntry {
  active: boolean;
  mesh: THREE.Mesh | null;
  mat: THREE.MeshBasicMaterial | null;
  coreMesh: THREE.Mesh | null;
  coreMat: THREE.MeshBasicMaterial | null;
  x: number;
  y: number;
  z: number;
  rotY: number;
  targetScale: number;
  elapsed: number;
  duration: number;
}

interface ActiveUnitEntry {
  modelKind: ModelKind;
  root: THREE.Group;
  rig: THREE.Group;
  model: THREE.Object3D;
  materials: UnitMeshMaterial[];
  outlineMaterials: THREE.MeshBasicMaterial[];
  uniformsList: RockUniformBundle[];
  runicUniformsList: RunicUniformBundle[];
  swipeTrailMesh: THREE.Mesh | null;
  swipeTrailMat: THREE.ShaderMaterial | null;
  swipeTrailUniforms: RunicSwipeUniforms | null;
  mixer: THREE.AnimationMixer | null;
  walkAction: THREE.AnimationAction | null;
  idleAction: THREE.AnimationAction | null;
  attackAction: THREE.AnimationAction | null;
  activeAnimState: 'idle' | 'walk' | 'attack';
  animSpeedJitter: number;
  walkWeight: number;
  attackBlend: number;
  bones: AttackBoneRig;
  runicBones: RunicBoneRig | null;
  zombieArms: ZombieArmRig | null;
  fungusArms: FungusRightArmRig | null;
  hasSkinnedMesh?: boolean;
  fungusBones?: FungusBoneRig | null;
  rogueArms?: RogueArmRig | null;
  hasDedicatedAttackClip?: boolean;
  rogueAimBlend?: number;
  stoneGolemRig?: StoneGolemBoneRig | null;
  weaponObject?: THREE.Object3D | null;
  leftWeaponObject?: THREE.Object3D | null;
  rightHandBone?: THREE.Bone | null;
  customGeometries?: THREE.BufferGeometry[];
  healerCrystalMat?: THREE.MeshStandardMaterial | null;
  healerCrystalAuraMat?: THREE.MeshBasicMaterial | null;
  healerCrystalAuraMesh?: THREE.Mesh | null;
  healerCrystalGroup?: THREE.Group | null;
  healerHaloGroup?: THREE.Group | null;
  healerHaloBaseY?: number;
  healerCrystalPulse?: number;
  healerStaffParticleAccum?: number;
  healFlashTimer?: number;
  fireDemonFx?: FireDemonFxHandles | null;
  druidFx?: DruidFxHandles | null;
  rockGolemFx?: RockGolemFxHandles | null;
  valkyrieFx?: ValkyrieFxHandles | null;
  valkyrieSparkAccum?: number;
  goldenWeaponParticleAccum?: number;
  goldenShotBurstFired?: boolean;
  yaw: number;
  team: 'blue' | 'red';
  isGolemite: boolean;
  baseTeamColor: THREE.Color;
  landedTimer: number;
  wasLanded: boolean;
  flashRemainingMs: number;
  lastInputFlashMs: number;
  punchSide: 1 | -1;
  prevAttackProgress: number;
  curRigPitchX: number;
  curRigYawY: number;
  curRigRollZ: number;
  curRigBobY: number;
  curRigLungeZ: number;
  walkTime: number;
  curSx: number;
  curSy: number;
  curSz: number;
  gravelTimer?: number;
  gravelImpactFired?: boolean;
  lastFootHalfStep?: number;
  punchFlashTimer?: number;
  royalAuraMats?: Array<{
    mat: THREE.MeshBasicMaterial | THREE.SpriteMaterial;
    baseOpacity: number;
    isWeapon?: boolean;
  }>;
  walkVariationAction?: THREE.AnimationAction | null;
  shieldAction?: THREE.AnimationAction | null;
  deathAction?: THREE.AnimationAction | null;
  walkCycleCount?: number;
  usingWalkVariation?: boolean;
  lastWalkLoopTime?: number;
  volcanicShieldPlaying?: boolean;
  volcanicDeathStarted?: boolean;
  volcanicShieldMesh?: THREE.Mesh | null;
  volcanicShieldWireMesh?: THREE.Mesh | null;
  volcanicShieldMat?: THREE.MeshBasicMaterial | null;
  volcanicShieldWireMat?: THREE.MeshBasicMaterial | null;
  volcanicEmitterBones?: THREE.Bone[];
  volcanicEmberAccum?: number;
  volcanicSmokeAccum?: number;
  dragonAttackTiltTimer?: number;
  babyDragonWingRoots?: THREE.Bone[];
  babyDragonWingTips?: THREE.Bone[];
  babyDragonFlapOffset?: number;
  magmaDeathStarted?: boolean;
  magmaHpSprite?: THREE.Sprite | null;
  magmaHpTexture?: THREE.CanvasTexture | null;
  magmaHpCanvas?: HTMLCanvasElement | null;
  magmaHpCtx?: CanvasRenderingContext2D | null;
  magmaHpLastKey?: string;
  magmaPointLight?: THREE.PointLight | null;
  magmaGroundGlowMesh?: THREE.Mesh | null;
  magmaGroundGlowMat?: THREE.MeshBasicMaterial | null;
  magmaEmberAccum?: number;
  magmaSmokeAccum?: number;
  magmaLastFootStep?: number;
  hitStopTimer?: number;
  hitRecoilTimer?: number;
  hitRecoilYaw?: number;
  electroSparkAccum?: number;
  freezeBlend?: number;
  shieldActivePrev?: boolean;
  shieldRippleTimer?: number;
  rageTrailAccum?: number;
}

interface DyingUnitEntry {
  modelKind: ModelKind;
  root: THREE.Group;
  rig: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  materials: UnitMeshMaterial[];
  outlineMaterials: THREE.MeshBasicMaterial[];
  swipeTrailMat: THREE.ShaderMaterial | null;
  royalAuraMats?: Array<{
    mat: THREE.MeshBasicMaterial | THREE.SpriteMaterial;
    baseOpacity: number;
    isWeapon?: boolean;
  }>;
  volcanicShieldMat?: THREE.MeshBasicMaterial | null;
  volcanicShieldWireMat?: THREE.MeshBasicMaterial | null;
  magmaHpSprite?: THREE.Sprite | null;
  magmaHpTexture?: THREE.CanvasTexture | null;
  magmaPointLight?: THREE.PointLight | null;
  magmaGroundGlowMat?: THREE.MeshBasicMaterial | null;
  rockGolemFx?: RockGolemFxHandles | null;
  valkyrieFx?: ValkyrieFxHandles | null;
  golemArms?: ActiveUnitEntry['rogueArms'];
  uniformsList: RockUniformBundle[];
  runicUniformsList: RunicUniformBundle[];
  customGeometries?: THREE.BufferGeometry[];
  baseTeamColor: THREE.Color;
  baseScale: number;
  elapsed: number;
  duration: number;
}

interface TowerOccluderEntry {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  spriteKey: string;
}

interface TowerSmokeEntry {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  startScale: number;
  endScale: number;
  elapsed: number;
  duration: number;
}

interface TowerShardEntry {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  groundY: number;
  gravity: number;
}

interface TowerVisualEntry {
  id: number;
  team: 'blue' | 'red';
  isKing: boolean;
  root: THREE.Group;
  topGroup: THREE.Group;
  crystalGroup: THREE.Group;
  crystalMesh: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshStandardMaterial;
  crownGroup: THREE.Group | null;
  crownMat: THREE.MeshStandardMaterial | null;
  crownJewelMat: THREE.MeshStandardMaterial | null;
  turretGroup: THREE.Group | null;
  turretHead: THREE.Group | null;
  turretBoltMesh: THREE.Mesh | null;
  turretBoltMat: THREE.MeshStandardMaterial | null;
  turretYaw: number;
  turretRecoil: number;
  wasAwake: boolean;
  awakenProgress: number;
  awakenFlashTimer: number;
  wasAlive: boolean;
  prevHp: number;
  prevHitFlashMs: number;
  hitVibTimer: number;
  hitGlowTimer: number;
  smokeAccum: number;
  crystalSpinAngle: number;
  ringSpinAngle: number;
  crownSpinAngle: number;
  baseCrystalColorHex: number;
  baseEmissiveHex: number;
}

interface FbxNormalization {
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return /swiftshader|llvmpipe|software|mesa offscreen|angle.*swiftshader/i.test(rendererStr);
  } catch {
    return false;
  }
}

function wrapAngleDelta(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

const CAM_PITCH_RAD = (48 * Math.PI) / 180;
const SIN_PITCH = Math.sin(CAM_PITCH_RAD);
const COS_PITCH = Math.cos(CAM_PITCH_RAD);
const TAN_PITCH = Math.tan(CAM_PITCH_RAD);
const CAM_DIST = 900;

// Arena-style dark volcanic stone + selective electric cyan / magma red veins & shoulder crystals
const ROCK_COLOR = 0x282a30;
const ROCK_ROUGHNESS = 0.88;
const ROCK_METALNESS = 0.12;
const BLUE_VEIN_COLOR = 0x00e5ff;
const RED_VEIN_COLOR = 0xff2200;
const OUTLINE_COLOR = 0x111318;

const DEATH_BLUE_CORE = new THREE.Color(0x99f6ff);
const DEATH_RED_CORE = new THREE.Color(0xffb470);

// Pre-allocated math helpers outside the per-frame render loop (zero GC)
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _qDeltaX = new THREE.Quaternion();
const _qDeltaZ = new THREE.Quaternion();
const _qTarget = new THREE.Quaternion();
const _qRunicX = new THREE.Quaternion();
const _qRunicY = new THREE.Quaternion();
const _qRunicZ = new THREE.Quaternion();
const _fxPos = new THREE.Vector3();
const _fxDir = new THREE.Vector3();
const _fxUp = new THREE.Vector3(0, 1, 0);
const _fxEuler = new THREE.Euler();
const _fxQuat = new THREE.Quaternion();
const _fxScale = new THREE.Vector3();
const _fxMat = new THREE.Matrix4();
const _fxColor = new THREE.Color();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

const ZOMBIE_CLAW_BLUE_COLOR = new THREE.Color(0x00e5ff);
const ZOMBIE_CLAW_RED_COLOR = new THREE.Color(0xff3322);
const MAX_ZOMBIE_CLAW_FX = 32;
const MAX_ZOMBIE_ARM_DELTA_RAD = 0.42;
const MAX_JUICE_DUST = 96;
const MAX_JUICE_ELIXIR = 100;
const MAX_JUICE_RINGS = 24;
const MAX_STONE_GRAVEL = 96;
const MAX_STONE_DUST_MOTES = 96;
const MAX_CHESTNUT_SPIKES = 72;
const CHESTNUT_SPIKE_COLORS = [
  new THREE.Color(0x84cc16),
  new THREE.Color(0xfacc15)
];
const ELIXIR_DROP_COLOR_A = new THREE.Color(0xd946ef);
const ELIXIR_DROP_COLOR_B = new THREE.Color(0xf0abfc);
const DUST_COLOR_A = new THREE.Color(0xf5f0e1);
const DUST_COLOR_B = new THREE.Color(0xe7dec8);
const DUST_COLOR_C = new THREE.Color(0xffffff);
const STONE_FOOT_DUST_A = new THREE.Color(0x9c9284);
const STONE_FOOT_DUST_B = new THREE.Color(0x78716c);
const STONE_GRAVEL_COLORS = [
  new THREE.Color(0x5c5346),
  new THREE.Color(0x78716c),
  new THREE.Color(0x5c5346),
  new THREE.Color(0x6b6359)
];
const STONE_DUST_MOTE_COLORS = [
  new THREE.Color(0x78716c),
  new THREE.Color(0x5c5346),
  new THREE.Color(0x9a9186)
];
const MAX_MAGMA_SPARKS = 140;
const MAX_MAGMA_SMOKE = 96;
const MAX_MAGMA_EMBER_MARKS = 48;
const MAX_MAGMA_DEBRIS = 48;
const MAX_MAGMA_CRACKS = 12;
const MAGMA_SPARK_COLORS = [
  new THREE.Color(0xff5500),
  new THREE.Color(0xff8c24),
  new THREE.Color(0xfacc15)
];
const MAGMA_SMOKE_COLORS = [
  new THREE.Color(0x2d2926),
  new THREE.Color(0x24201e),
  new THREE.Color(0x3a3430)
];
const MAGMA_DEBRIS_COLORS = [
  new THREE.Color(0x5c4033),
  new THREE.Color(0x2d2926),
  new THREE.Color(0x9a3412),
  new THREE.Color(0xea580c)
];
const MAX_TOWER_SMOKE = 72;
const MAX_TOWER_SHARDS = 84;
const TOWER_SMOKE_COLORS = [
  new THREE.Color(0x94a3b8),
  new THREE.Color(0x64748b),
  new THREE.Color(0x78716c)
];
const TOWER_BLUE_CRYSTAL_HEX = 0x00d2ff;
const TOWER_RED_CRYSTAL_HEX = 0xff2a55;
const TOWER_CROWN_GOLD_HEX = 0xffd700;

function classifySide(name: string): -1 | 0 | 1 {
  const lower = name.toLowerCase();
  if (lower.includes('left') || lower.endsWith('_l') || lower.includes('.l')) return 1;
  if (lower.includes('right') || lower.endsWith('_r') || lower.includes('.r')) return -1;
  return 0;
}

function collectAttackBones(root: THREE.Object3D): AttackBoneRig {
  const spines: BoneRestEntry[] = [];
  const shoulders: BoneRestEntry[] = [];
  const upperArms: BoneRestEntry[] = [];
  const forearms: BoneRestEntry[] = [];

  root.traverse((obj) => {
    if (!(obj as THREE.Bone).isBone) return;
    const bone = obj as THREE.Bone;
    const n = bone.name.toLowerCase();
    const side = classifySide(bone.name);

    if (n.includes('spine') || n.includes('body_top')) {
      spines.push({ bone, restQuat: bone.quaternion.clone(), side: 0 });
    } else if (n.includes('shoulder') || n.includes('clavicle')) {
      shoulders.push({ bone, restQuat: bone.quaternion.clone(), side });
    } else if (
      n.includes('upperarm') ||
      (n.includes('arm') && (n.includes('top') || n.includes('up'))) ||
      (/^.*(left|right)_?arm$/.test(n) && !n.includes('fore') && !n.includes('bot') && !n.includes('hand'))
    ) {
      upperArms.push({ bone, restQuat: bone.quaternion.clone(), side });
    } else if (n.includes('forearm') || (n.includes('arm') && (n.includes('bot') || n.includes('low')))) {
      forearms.push({ bone, restQuat: bone.quaternion.clone(), side });
    }
  });

  return { spines, shoulders, upperArms, forearms };
}

// Hard upper bound for relative procedural bone rotations during walk (smooth human pendulum swing)
const MAX_RUNIC_WALK_DELTA_RAD = 0.28;
// Hard upper bound for relative shoulder rotations during attack
const MAX_RUNIC_BONE_DELTA_RAD = 0.35;
// Wide lateral sweeping slap cap for detached rigid fist bones (hand_L / hand_R) — never stretches torso skin
const MAX_RUNIC_SLAP_RAD = 0.85;
// Additional 20% more compact than previous 0.75 scale (0.75 * 0.80 = 0.60) so it fits cleanly on bridges & by towers
const RUNIC_SCALE_FACTOR = 0.60;
// Compact light-troop height for Zombie Horde (~21% of full Golem reference height, matching 45-50% arena scale reduction)
const ZOMBIE_SCALE_FACTOR = 0.21;
// Enemies preserve original model colors/materials (no red tint)
const ZOMBIE_RED_TINT_HEX = 0xffffff;
// Medium-tall troop height for Espectro Fúngico (~75% of full Golem height)
const FUNGUS_SCALE_FACTOR = 0.75;
const FUNGUS_ROUGHNESS = 0.72;
const FUNGUS_METALNESS = 0.1;
const FUNGUS_BLUE_COLOR = 0xffffff;
const FUNGUS_BLUE_EMISSIVE = 0x0088ff;
const FUNGUS_BLUE_EMISSIVE_INTENSITY = 0.18;
const FUNGUS_RED_COLOR = 0xffffff;
const FUNGUS_RED_EMISSIVE = 0x0088ff;
const FUNGUS_RED_EMISSIVE_INTENSITY = 0.18;
const MAX_FUNGUS_ARM_DELTA_RAD = 0.62;

function makeRunicBoneHandle(
  bone: THREE.Bone,
  invRootQuat: THREE.Quaternion,
  clipRotTargets: Set<string>,
  isCentral: boolean,
  baseRollZ = 0,
  baseYawY = 0,
  basePitchX = 0
): RunicBoneHandle {
  const boneWorldQ = new THREE.Quaternion();
  bone.getWorldQuaternion(boneWorldQ);
  const boneModelQ = invRootQuat.clone().multiply(boneWorldQ);
  const invBoneModelQ = boneModelQ.clone().invert();

  const localAxisX = new THREE.Vector3(1, 0, 0).applyQuaternion(invBoneModelQ).normalize();
  const localAxisY = new THREE.Vector3(0, 1, 0).applyQuaternion(invBoneModelQ).normalize();
  const localAxisZ = new THREE.Vector3(0, 0, 1).applyQuaternion(invBoneModelQ).normalize();

  const initialQuaternion = bone.quaternion.clone();
  const baseOffsetQuat = new THREE.Quaternion();
  // Central bones (root/pelvis/spine/neck/head or |x| ≈ 0) NEVER receive any closing offset or lateral rotation
  if (!isCentral) {
    if (Math.abs(baseRollZ) > 1e-5) {
      baseOffsetQuat.multiply(_qRunicZ.setFromAxisAngle(localAxisZ, baseRollZ));
    }
    if (Math.abs(baseYawY) > 1e-5) {
      baseOffsetQuat.multiply(_qRunicY.setFromAxisAngle(localAxisY, baseYawY));
    }
    if (Math.abs(basePitchX) > 1e-5) {
      baseOffsetQuat.multiply(_qRunicX.setFromAxisAngle(localAxisX, basePitchX));
    }
  }

  // Save the closed-arm tucked posture as the permanent reference baseRotation (identity offset for central bones)
  const baseRotation = initialQuaternion.clone().multiply(baseOffsetQuat);
  bone.quaternion.copy(baseRotation);

  const sanitized = THREE.PropertyBinding.sanitizeNodeName(bone.name);
  const hasClipRotation = clipRotTargets.has(bone.name) || clipRotTargets.has(sanitized);

  return {
    bone,
    initialQuaternion,
    baseOffsetQuat,
    baseRotation,
    curX: 0,
    curY: 0,
    curZ: 0,
    currentDeltaQuat: new THREE.Quaternion(),
    hasClipRotation,
    isCentral,
    localAxisX,
    localAxisY,
    localAxisZ
  };
}

/**
 * Extracts the real skeletal bones from golem2.glb's SkinnedMesh (skeleton.bones),
 * saving each bone's initialQuaternion and checking which bones are animated by Take 001.
 * NEVER modifies bone.position or bone.scale.
 */
function collectRunicBones(
  clone: THREE.Object3D,
  rawHeight: number,
  clip: THREE.AnimationClip | null
): RunicBoneRig {
  clone.updateMatrixWorld(true);
  const rootWorldQ = new THREE.Quaternion();
  clone.getWorldQuaternion(rootWorldQ);
  const invRootQ = rootWorldQ.clone().invert();
  const invRootMat = clone.matrixWorld.clone().invert();

  const clipRotTargets = new Set<string>();
  if (clip) {
    for (const track of clip.tracks) {
      if (track.name.endsWith('.quaternion')) {
        const nodeName = track.name.slice(0, -'.quaternion'.length);
        clipRotTargets.add(nodeName);
        clipRotTargets.add(THREE.PropertyBinding.sanitizeNodeName(nodeName));
      }
    }
  }

  const boneSet = new Set<THREE.Bone>();
  clone.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = obj as THREE.SkinnedMesh;
      if (sm.skeleton && Array.isArray(sm.skeleton.bones)) {
        for (const b of sm.skeleton.bones) {
          if (b) boneSet.add(b);
        }
      }
    }
    if ((obj as THREE.Bone).isBone) {
      boneSet.add(obj as THREE.Bone);
    }
  });

  const infoList: Array<{ bone: THREE.Bone; pos: THREE.Vector3; lower: string; isCentral: boolean }> = [];
  const tmpV = new THREE.Vector3();
  const centralNameRegex = /(^|[^a-z])(root|pelvis|spine|body_1|body_2|chest|neck|head)/i;
  const centralXThreshold = rawHeight * 0.05;

  for (const bone of boneSet) {
    bone.getWorldPosition(tmpV);
    tmpV.applyMatrix4(invRootMat);
    const lower = bone.name.toLowerCase();
    // Explicitly exclude ALL central bones (root, pelvis, spine_*, body_*, neck_*, head, or initial X ≈ 0)
    const isCentral = centralNameRegex.test(lower) || Math.abs(tmpV.x) < centralXThreshold;
    infoList.push({ bone, pos: tmpV.clone(), lower, isCentral });
  }

  const pickLateral = (pred: (item: { bone: THREE.Bone; pos: THREE.Vector3; lower: string; isCentral: boolean }) => boolean): THREE.Bone | null => {
    const found = infoList.find((item) => !item.isCentral && pred(item));
    return found ? found.bone : null;
  };

  const hasLeftTag = (n: string) => /_l($|[^a-z])|\.l$|left/i.test(n);
  const hasRightTag = (n: string) => /_r($|[^a-z])|\.r$|right/i.test(n);
  const upperHalfMinY = rawHeight * 0.35;

  // Filter STRICTLY the 4 upper-half lateral arm bones (_l / _r, non-central, upper half of model)
  const shoulderLBone = pickLateral(
    (i) =>
      hasLeftTag(i.lower) &&
      i.pos.y > upperHalfMinY &&
      (i.lower.includes('upperarm') || i.lower.includes('shoulder') || i.lower.includes('clavicle'))
  );
  const shoulderRBone = pickLateral(
    (i) =>
      hasRightTag(i.lower) &&
      i.pos.y > upperHalfMinY &&
      (i.lower.includes('upperarm') || i.lower.includes('shoulder') || i.lower.includes('clavicle'))
  );
  const handLBone = pickLateral(
    (i) =>
      hasLeftTag(i.lower) &&
      i.pos.y > upperHalfMinY &&
      (i.lower.includes('lowerarm') || i.lower.includes('forearm') || i.lower.includes('hand')) &&
      !i.lower.includes('thumb') &&
      !i.lower.includes('finger') &&
      !i.lower.includes('index') &&
      !i.lower.includes('middle') &&
      !i.lower.includes('pinky')
  );
  const handRBone = pickLateral(
    (i) =>
      hasRightTag(i.lower) &&
      i.pos.y > upperHalfMinY &&
      (i.lower.includes('lowerarm') || i.lower.includes('forearm') || i.lower.includes('hand')) &&
      !i.lower.includes('thumb') &&
      !i.lower.includes('finger') &&
      !i.lower.includes('index') &&
      !i.lower.includes('middle') &&
      !i.lower.includes('pinky')
  );

  // Lower-half leg bones (pure forward/back X stride only; zero closing offset or lateral twist)
  const legLBone = pickLateral((i) => hasLeftTag(i.lower) && (i.lower.includes('leg') || i.lower.includes('thigh')));
  const legRBone = pickLateral((i) => hasRightTag(i.lower) && (i.lower.includes('leg') || i.lower.includes('thigh')));
  const kneeLBone = pickLateral((i) => hasLeftTag(i.lower) && (i.lower.includes('knee') || i.lower.includes('calf')));
  const kneeRBone = pickLateral((i) => hasRightTag(i.lower) && (i.lower.includes('knee') || i.lower.includes('calf')));
  const footLBone = pickLateral((i) => hasLeftTag(i.lower) && i.lower.includes('foot'));
  const footRBone = pickLateral((i) => hasRightTag(i.lower) && i.lower.includes('foot'));

  const allHandles: RunicBoneHandle[] = [];
  const centralHandles: RunicBoneHandle[] = [];

  for (const item of infoList) {
    if (item.isCentral) {
      const ch = makeRunicBoneHandle(item.bone, invRootQ, clipRotTargets, true, 0, 0, 0);
      centralHandles.push(ch);
      allHandles.push(ch);
    }
  }

  const wrapLateral = (
    b: THREE.Bone | null,
    baseRollZ = 0
  ): RunicBoneHandle | null => {
    if (!b) return null;
    const h = makeRunicBoneHandle(b, invRootQ, clipRotTargets, false, baseRollZ, 0, 0);
    allHandles.push(h);
    return h;
  };

  // Apply the ±0.28 rad inward hip-tuck closing offset STRICTLY to the 4 lateral upper-half arm bones (_l / _r)
  return {
    allHandles,
    centralHandles,
    legL: wrapLateral(legLBone, 0),
    legR: wrapLateral(legRBone, 0),
    kneeL: wrapLateral(kneeLBone, 0),
    kneeR: wrapLateral(kneeRBone, 0),
    footL: wrapLateral(footLBone, 0),
    footR: wrapLateral(footRBone, 0),
    shoulderL: wrapLateral(shoulderLBone, +0.28),
    shoulderR: wrapLateral(shoulderRBone, -0.28),
    handL: wrapLateral(handLBone, +0.28),
    handR: wrapLateral(handRBone, -0.28)
  };
}

/**
 * Smoothly interpolates a lateral bone's procedural rotation toward (tgtX, tgtY, tgtZ) via THREE.MathUtils.lerp,
 * layered cleanly on top of baseRotation without EVER touching central bones, bone.position, or bone.scale.
 */
function stepRunicBoneLerp(
  handle: RunicBoneHandle | null,
  tgtX: number,
  tgtY: number,
  tgtZ: number,
  lerpAlpha: number,
  maxRad = MAX_RUNIC_BONE_DELTA_RAD
): void {
  if (!handle || handle.isCentral) return;
  const cx = Math.max(-maxRad, Math.min(maxRad, tgtX));
  const cy = Math.max(-maxRad, Math.min(maxRad, tgtY));
  const cz = Math.max(-maxRad, Math.min(maxRad, tgtZ));

  handle.curX = THREE.MathUtils.lerp(handle.curX, cx, lerpAlpha);
  handle.curY = THREE.MathUtils.lerp(handle.curY, cy, lerpAlpha);
  handle.curZ = THREE.MathUtils.lerp(handle.curZ, cz, lerpAlpha);

  handle.currentDeltaQuat.identity();
  if (Math.abs(handle.curZ) > 1e-5) {
    handle.currentDeltaQuat.multiply(_qRunicZ.setFromAxisAngle(handle.localAxisZ, handle.curZ));
  }
  if (Math.abs(handle.curY) > 1e-5) {
    handle.currentDeltaQuat.multiply(_qRunicY.setFromAxisAngle(handle.localAxisY, handle.curY));
  }
  if (Math.abs(handle.curX) > 1e-5) {
    handle.currentDeltaQuat.multiply(_qRunicX.setFromAxisAngle(handle.localAxisX, handle.curX));
  }

  if (handle.hasClipRotation) {
    handle.bone.quaternion.multiply(handle.baseOffsetQuat).multiply(handle.currentDeltaQuat);
  } else {
    handle.bone.quaternion.copy(handle.baseRotation).multiply(handle.currentDeltaQuat);
  }
}

/**
 * Collects ONLY identifiable lateral shoulder/arm bones on a cloned zombie skeleton,
 * excluding root, spine, head, and *_scaleCompensation nodes. NEVER touches bone.position or bone.scale.
 */
function collectZombieArmRig(clone: THREE.Object3D): ZombieArmRig {
  clone.updateMatrixWorld(true);
  const rootWorldQ = new THREE.Quaternion();
  clone.getWorldQuaternion(rootWorldQ);
  const invRootQ = rootWorldQ.clone().invert();

  const boneSet = new Set<THREE.Bone>();
  clone.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = obj as THREE.SkinnedMesh;
      if (sm.skeleton && Array.isArray(sm.skeleton.bones)) {
        for (const b of sm.skeleton.bones) {
          if (b) boneSet.add(b);
        }
      }
    }
    if ((obj as THREE.Bone).isBone) {
      boneSet.add(obj as THREE.Bone);
    }
  });

  const makeHandle = (bone: THREE.Bone | null): ZombieArmHandle | null => {
    if (!bone) return null;
    const boneWorldQ = new THREE.Quaternion();
    bone.getWorldQuaternion(boneWorldQ);
    const boneModelQ = invRootQ.clone().multiply(boneWorldQ);
    const invBoneModelQ = boneModelQ.clone().invert();
    return {
      bone,
      localAxisX: new THREE.Vector3(1, 0, 0).applyQuaternion(invBoneModelQ).normalize(),
      localAxisY: new THREE.Vector3(0, 1, 0).applyQuaternion(invBoneModelQ).normalize(),
      localAxisZ: new THREE.Vector3(0, 0, 1).applyQuaternion(invBoneModelQ).normalize(),
      curX: 0,
      curY: 0,
      curZ: 0
    };
  };

  let clavL: THREE.Bone | null = null;
  let clavR: THREE.Bone | null = null;
  let armL: THREE.Bone | null = null;
  let armR: THREE.Bone | null = null;

  for (const bone of boneSet) {
    const lower = bone.name.toLowerCase();
    if (
      lower.includes('scalecompensation') ||
      lower.includes('root') ||
      lower.includes('spine') ||
      lower.includes('pelvis') ||
      lower.includes('head') ||
      lower.includes('neck') ||
      lower.includes('forearm') ||
      lower.includes('hand') ||
      lower.includes('finger')
    ) {
      continue;
    }
    const isLeft = /_l($|[^a-z])|\.l$|left/i.test(lower);
    const isRight = /_r($|[^a-z])|\.r$|right/i.test(lower);
    if (!isLeft && !isRight) continue;

    if (lower.includes('clavicle') || lower.includes('shoulder')) {
      if (isLeft && !clavL) clavL = bone;
      if (isRight && !clavR) clavR = bone;
    } else if (lower.includes('upperarm') || /(^|[^a-z])arm(_|\d|$)/i.test(lower)) {
      if (isLeft && !armL) armL = bone;
      if (isRight && !armR) armR = bone;
    }
  }

  return {
    clavicleL: makeHandle(clavL),
    clavicleR: makeHandle(clavR),
    armL: makeHandle(armL),
    armR: makeHandle(armR)
  };
}

/**
 * Layers a smooth relative quaternion offset onto a zombie shoulder/arm bone AFTER AnimationMixer update,
 * strictly without touching bone.position, bone.scale, or any root/central bone.
 */
function stepZombieArmLerp(
  handle: ZombieArmHandle | null,
  tgtX: number,
  tgtY: number,
  tgtZ: number,
  lerpAlpha: number,
  maxRad = MAX_ZOMBIE_ARM_DELTA_RAD
): void {
  if (!handle) return;
  const cx = Math.max(-maxRad, Math.min(maxRad, tgtX));
  const cy = Math.max(-maxRad, Math.min(maxRad, tgtY));
  const cz = Math.max(-maxRad, Math.min(maxRad, tgtZ));

  handle.curX = THREE.MathUtils.lerp(handle.curX, cx, lerpAlpha);
  handle.curY = THREE.MathUtils.lerp(handle.curY, cy, lerpAlpha);
  handle.curZ = THREE.MathUtils.lerp(handle.curZ, cz, lerpAlpha);

  if (Math.abs(handle.curX) < 1e-4 && Math.abs(handle.curY) < 1e-4 && Math.abs(handle.curZ) < 1e-4) {
    return;
  }

  _qTarget.identity();
  if (Math.abs(handle.curY) > 1e-4) {
    _qTarget.multiply(_qRunicY.setFromAxisAngle(handle.localAxisY, handle.curY));
  }
  if (Math.abs(handle.curX) > 1e-4) {
    _qTarget.multiply(_qRunicX.setFromAxisAngle(handle.localAxisX, handle.curX));
  }
  if (Math.abs(handle.curZ) > 1e-4) {
    _qTarget.multiply(_qRunicZ.setFromAxisAngle(handle.localAxisZ, handle.curZ));
  }
  handle.bone.quaternion.multiply(_qTarget);
}

/**
 * Collects the right branch-arm chain (Clavicle, UpperArm, Forearm) of hongo.fbx for its cross-slash attack.
 * Strictly excludes root, spine, pelvis, head, cape, and accessory bones; never touches bone.position/scale.
 */
function collectFungusRightArmRig(clone: THREE.Object3D): FungusRightArmRig {
  clone.updateMatrixWorld(true);
  const rootWorldQ = new THREE.Quaternion();
  clone.getWorldQuaternion(rootWorldQ);
  const invRootQ = rootWorldQ.clone().invert();

  const boneSet = new Set<THREE.Bone>();
  clone.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = obj as THREE.SkinnedMesh;
      if (sm.skeleton && Array.isArray(sm.skeleton.bones)) {
        for (const b of sm.skeleton.bones) {
          if (b) boneSet.add(b);
        }
      }
    }
    if ((obj as THREE.Bone).isBone) {
      boneSet.add(obj as THREE.Bone);
    }
  });

  const makeHandle = (bone: THREE.Bone | null): ZombieArmHandle | null => {
    if (!bone) return null;
    const boneWorldQ = new THREE.Quaternion();
    bone.getWorldQuaternion(boneWorldQ);
    const boneModelQ = invRootQ.clone().multiply(boneWorldQ);
    const invBoneModelQ = boneModelQ.clone().invert();
    return {
      bone,
      localAxisX: new THREE.Vector3(1, 0, 0).applyQuaternion(invBoneModelQ).normalize(),
      localAxisY: new THREE.Vector3(0, 1, 0).applyQuaternion(invBoneModelQ).normalize(),
      localAxisZ: new THREE.Vector3(0, 0, 1).applyQuaternion(invBoneModelQ).normalize(),
      curX: 0,
      curY: 0,
      curZ: 0
    };
  };

  let clavicleR: THREE.Bone | null = null;
  let upperArmR: THREE.Bone | null = null;
  let forearmR: THREE.Bone | null = null;

  for (const bone of boneSet) {
    const lower = bone.name.toLowerCase();
    if (
      lower.includes('root') ||
      lower.includes('spine') ||
      lower.includes('pelvis') ||
      lower.includes('head') ||
      lower.includes('neck') ||
      lower.includes('cape') ||
      lower.includes('acc') ||
      lower.includes('finger')
    ) {
      continue;
    }
    const isRight = /[-_.]r([-_.]|$)|right/i.test(lower);
    if (!isRight) continue;

    if ((lower.includes('clavicle') || lower.includes('shoulder')) && !clavicleR) {
      clavicleR = bone;
    } else if (lower.includes('upperarm') && !upperArmR) {
      upperArmR = bone;
    } else if (lower.includes('forearm') && !forearmR) {
      forearmR = bone;
    }
  }

  return {
    clavicleR: makeHandle(clavicleR),
    upperArmR: makeHandle(upperArmR),
    forearmR: makeHandle(forearmR)
  };
}

interface FungusBoneRig {
  legs: { bone: THREE.Bone; restQuat: THREE.Quaternion }[];
  arms: { bone: THREE.Bone; restQuat: THREE.Quaternion }[];
}

function collectFungusBones(clone: THREE.Object3D): FungusBoneRig {
  const legs: { bone: THREE.Bone; restQuat: THREE.Quaternion }[] = [];
  const arms: { bone: THREE.Bone; restQuat: THREE.Quaternion }[] = [];
  clone.traverse((obj) => {
    if (!(obj as THREE.Bone).isBone) return;
    const b = obj as THREE.Bone;
    const n = b.name.toLowerCase();
    if (n.includes('thigh') || n.includes('calf') || n.includes('leg') || n.includes('upleg')) {
      legs.push({ bone: b, restQuat: b.quaternion.clone() });
    } else if (n.includes('upperarm') || n.includes('arm') || n.includes('shoulder') || n.includes('forearm')) {
      arms.push({ bone: b, restQuat: b.quaternion.clone() });
    }
  });
  return { legs, arms };
}

/**
 * Clones golem2.glb's original MeshStandardMaterial keeping all original textures intact
 * (rock, moss, normal, roughness/AO, glowing runes).
 * - Blue team: preserves original cyan runes + adds attack glow boost & white hitFlash.
 * - Red team: sets magma-red emissive (0xff2200, intensity 0.65) and remaps cyan rune
 *   emissive luminance to vivid magma red so runes glow crimson instead of darkening.
 */
function cloneRunicMaterial(
  source: THREE.Material,
  team: 'blue' | 'red'
): { material: THREE.MeshStandardMaterial; uniforms: RunicUniformBundle } {
  const mat = (source as THREE.MeshStandardMaterial).isMeshStandardMaterial
    ? (source.clone() as THREE.MeshStandardMaterial)
    : new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.78, metalness: 0.0 });

  mat.emissiveIntensity = Math.max(1.0, mat.emissiveIntensity || 1.0);

  const uniforms: RunicUniformBundle = {
    uGlowBoost: { value: 1.0 },
    uFlashAmount: { value: 0.0 },
    uRedTint: { value: 0.0 },
    uRedIntensity: { value: 1.0 },
    uRedColor: { value: new THREE.Color(RED_VEIN_COLOR) }
  };

  mat.customProgramCacheKey = () => 'golemrunic_orig_neutral_v3';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGlowBoost = uniforms.uGlowBoost;
    shader.uniforms.uFlashAmount = uniforms.uFlashAmount;
    shader.uniforms.uRedTint = uniforms.uRedTint;
    shader.uniforms.uRedIntensity = uniforms.uRedIntensity;
    shader.uniforms.uRedColor = uniforms.uRedColor;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uGlowBoost;
        uniform float uFlashAmount;
        uniform float uRedTint;
        uniform float uRedIntensity;
        uniform vec3 uRedColor;
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#ifdef USE_EMISSIVEMAP
          vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
          if (uRedTint > 0.5) {
            float runeLum = max(emissiveColor.r, max(emissiveColor.g, emissiveColor.b));
            // Remap original cyan runes to glowing magma red + keep subtle 0.65 magma-red emissive tint on enemy rock
            vec3 magmaRunes = uRedColor * (0.28 + runeLum * 2.45);
            totalEmissiveRadiance = magmaRunes * uRedIntensity;
          } else {
            totalEmissiveRadiance *= emissiveColor.rgb;
          }
        #endif
        totalEmissiveRadiance *= uGlowBoost;
        totalEmissiveRadiance += vec3(0.45) * min(uFlashAmount, 0.35);
        `
      );
  };

  return { material: mat, uniforms };
}

/**
 * Creates a customized MeshStandardMaterial via onBeforeCompile:
 * - Main surface: dark volcanic stone (#282a30, roughness 0.88, metalness 0.12, flatShading)
 * - Geometric relief painting: glowing team-colored cracks/veins & upper shoulder/dorsal crystals
 *   without tinting the neutral dark charcoal rock facets.
 */
function createVolcanicRockMaterial(
  teamColorHex: number,
  bboxMin: THREE.Vector3,
  bboxSize: THREE.Vector3
): { material: THREE.MeshStandardMaterial; uniforms: RockUniformBundle } {
  const uniforms: RockUniformBundle = {
    uTeamColor: { value: new THREE.Color(teamColorHex) },
    uGlowBoost: { value: 1.0 },
    uFlashAmount: { value: 0.0 },
    uTime: { value: 0.0 },
    uBboxMin: { value: bboxMin.clone() },
    uBboxSize: { value: bboxSize.clone() }
  };

  const material = new THREE.MeshStandardMaterial({
    color: ROCK_COLOR,
    roughness: ROCK_ROUGHNESS,
    metalness: ROCK_METALNESS,
    flatShading: true
  });

  material.customProgramCacheKey = () => 'golem3d_volcanic_rock_v2';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTeamColor = uniforms.uTeamColor;
    shader.uniforms.uGlowBoost = uniforms.uGlowBoost;
    shader.uniforms.uFlashAmount = uniforms.uFlashAmount;
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uBboxMin = uniforms.uBboxMin;
    shader.uniforms.uBboxSize = uniforms.uBboxSize;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uBboxMin;
        uniform vec3 uBboxSize;
        varying vec3 vRockLocalPos;
        varying vec3 vRockLocalNormal;
        `
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRockLocalPos = (position - uBboxMin) / max(uBboxSize, vec3(0.0001));
        vRockLocalNormal = normalize(normal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uTeamColor;
        uniform float uGlowBoost;
        uniform float uFlashAmount;
        uniform float uTime;
        varying vec3 vRockLocalPos;
        varying vec3 vRockLocalNormal;

        float golemHash3(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float golemNoise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(
              mix(golemHash3(i + vec3(0.0, 0.0, 0.0)), golemHash3(i + vec3(1.0, 0.0, 0.0)), f.x),
              mix(golemHash3(i + vec3(0.0, 1.0, 0.0)), golemHash3(i + vec3(1.0, 1.0, 0.0)), f.x),
              f.y
            ),
            mix(
              mix(golemHash3(i + vec3(0.0, 0.0, 1.0)), golemHash3(i + vec3(1.0, 0.0, 1.0)), f.x),
              mix(golemHash3(i + vec3(0.0, 1.0, 1.0)), golemHash3(i + vec3(1.0, 1.0, 1.0)), f.x),
              f.y
            ),
            f.z
          );
        }

        float golemCrackField(vec3 p) {
          float n1 = golemNoise3(p * 9.5 + vec3(1.3, 0.7, 2.1));
          float n2 = golemNoise3(p * 18.5 + vec3(4.2, 2.9, 1.4));
          float ridge1 = 1.0 - abs(n1 * 2.0 - 1.0);
          float ridge2 = 1.0 - abs(n2 * 2.0 - 1.0);
          float fineCrack = pow(clamp(ridge1, 0.0, 1.0), 7.5);
          float branchCrack = pow(clamp(ridge2, 0.0, 1.0), 10.0) * 0.72;
          return clamp(max(fineCrack, branchCrack), 0.0, 1.0);
        }
        `
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Keep base surface authentic neutral dark volcanic rock with subtle mineral grit & crevice darkening
        float stoneGrain = golemNoise3(vRockLocalPos * 14.0);
        float verticalShade = mix(0.84, 1.12, smoothstep(0.05, 0.88, vRockLocalPos.y));
        float rockTone = mix(0.76, 1.14, stoneGrain) * verticalShade;
        diffuseColor.rgb *= rockTone;
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // 1. Glowing volcanic cracks/veins across torso, chest & massive forearms
        float crackRaw = golemCrackField(vRockLocalPos);
        float bodyHeightMask = smoothstep(0.16, 0.36, vRockLocalPos.y) * smoothstep(0.98, 0.82, vRockLocalPos.y);
        float crackGlow = smoothstep(0.46, 0.86, crackRaw) * bodyHeightMask;

        // 2. Protruding upper shoulder & dorsal back energy crystals (geometric relief mask)
        float distFromSpineX = abs(vRockLocalPos.x - 0.5);
        float shoulderBand = smoothstep(0.55, 0.70, vRockLocalPos.y) * smoothstep(0.95, 0.76, vRockLocalPos.y);
        float shoulderSide = smoothstep(0.16, 0.33, distFromSpineX);
        float upwardFacet = smoothstep(0.22, 0.68, vRockLocalNormal.y);
        float crystalCluster = smoothstep(0.44, 0.72, golemNoise3(vRockLocalPos * 12.5 + vec3(2.7, 5.1, 0.9)));
        float shoulderCrystals = shoulderBand * shoulderSide * upwardFacet * (0.45 + 0.55 * crystalCluster);

        // Dorsal back crystal spines (clearly visible when Blue Golem walks north!)
        float backMask = smoothstep(0.48, 0.24, vRockLocalPos.z) * smoothstep(0.52, 0.74, vRockLocalPos.y) * smoothstep(0.94, 0.78, vRockLocalPos.y);
        float backCrystals = backMask * smoothstep(0.32, 0.76, golemNoise3(vRockLocalPos * 11.0 + vec3(0.4, 3.3, 6.1))) * (0.35 + 0.65 * upwardFacet);

        // Subtle glowing chest core seam
        float chestDist = length((vRockLocalPos - vec3(0.5, 0.60, 0.72)) * vec3(2.4, 2.2, 2.0));
        float chestCore = smoothstep(0.48, 0.12, chestDist) * smoothstep(0.35, 0.75, crackRaw + 0.25);

        float energyMask = clamp(crackGlow * 0.95 + shoulderCrystals * 1.25 + backCrystals * 1.15 + chestCore * 0.9, 0.0, 1.4);
        float veinPulse = 0.86 + 0.14 * sin(uTime * 3.6 + vRockLocalPos.y * 7.5);

        // Deepen rock directly around glowing veins so crystals pop against dark stone
        diffuseColor.rgb *= mix(1.0, 0.35, clamp(energyMask, 0.0, 1.0));

        // Pure team-colored energy strictly inside cracks & crystals (never tints rest of stone)
        vec3 coreHot = mix(uTeamColor, vec3(1.0), smoothstep(0.75, 1.35, energyMask) * 0.45);
        totalEmissiveRadiance += coreHot * (energyMask * 1.85 * veinPulse * uGlowBoost);

        // Subtle impact flash strictly capped to <= 0.35
        totalEmissiveRadiance += vec3(0.45) * min(uFlashAmount, 0.35);
        `
      );
  };

  return { material, uniforms };
}

/**
 * Creates a BackSide Inverted Hull Cartoon Outline material (#111318) that extrudes
 * vertices along their object-space normals BEFORE skeletal skinning so the dark
 * ink contour stays crisp and locked to every animated bone.
 */
function createCartoonOutlineMaterial(outlineWidth: number): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: OUTLINE_COLOR,
    side: THREE.BackSide,
    depthWrite: true
  });
  mat.customProgramCacheKey = () => 'golem3d_inverted_hull_v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOutlineWidth = { value: outlineWidth };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uOutlineWidth;
        `
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed += normalize(normal) * uOutlineWidth;
        `
      );
  };
  return mat;
}

/**
 * Builds a curved horizontal crescent ribbon in the XZ plane for the Runic Golem's sweeping slap VFX.
 * uv.x runs 0 -> 1 from right (+X) across front (+Z) to left (-X); mirror scale.x = -1 for left-hand slaps.
 */
function createRunicSwipeArcGeometry(): THREE.BufferGeometry {
  const segments = 28;
  const halfAngle = 1.32; // ~151 deg wide horizontal sweeping arc
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const theta = halfAngle * (1 - 2 * t); // +halfAngle (right) -> 0 (front) -> -halfAngle (left)
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const taper = Math.sin(t * Math.PI);

    const rOuter = 0.56 + 0.08 * taper;
    const width = 0.07 + 0.23 * Math.pow(Math.max(0, taper), 0.68);
    const rInner = Math.max(0.18, rOuter - width);
    const arcLiftY = taper * 0.035;

    const vi = i * 2;
    // Inner edge vertex (uv.y = 0)
    positions[vi * 3 + 0] = rInner * sinT;
    positions[vi * 3 + 1] = arcLiftY * 0.4;
    positions[vi * 3 + 2] = rInner * cosT;
    uvs[vi * 2 + 0] = t;
    uvs[vi * 2 + 1] = 0;

    // Outer blade vertex (uv.y = 1)
    positions[(vi + 1) * 3 + 0] = rOuter * sinT;
    positions[(vi + 1) * 3 + 1] = arcLiftY;
    positions[(vi + 1) * 3 + 2] = rOuter * cosT;
    uvs[(vi + 1) * 2 + 0] = t;
    uvs[(vi + 1) * 2 + 1] = 1;

    if (i < segments) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function createRunicSwipeArcMaterial(team: 'blue' | 'red'): {
  material: THREE.ShaderMaterial;
  uniforms: RunicSwipeUniforms;
} {
  const isBlue = team === 'blue';
  const uniforms: RunicSwipeUniforms = {
    uColor: { value: new THREE.Color(isBlue ? BLUE_VEIN_COLOR : RED_VEIN_COLOR) },
    uCoreColor: { value: new THREE.Color(isBlue ? 0xe0fcff : 0xffe066) },
    uHead: { value: 0.0 },
    uTailLen: { value: 0.62 },
    uOpacity: { value: 0.0 }
  };

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: uniforms.uColor,
      uCoreColor: uniforms.uCoreColor,
      uHead: uniforms.uHead,
      uTailLen: uniforms.uTailLen,
      uOpacity: uniforms.uOpacity
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uCoreColor;
      uniform float uHead;
      uniform float uTailLen;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        float distBehind = uHead - vUv.x;
        float leadMask = smoothstep(-0.04, 0.04, distBehind);
        float tailMask = smoothstep(uTailLen, 0.02, distBehind);
        float along = leadMask * tailMask;

        float outerCut = smoothstep(1.0, 0.86, vUv.y);
        float radialFade = pow(clamp(vUv.y, 0.0, 1.0), 1.45);
        float coreBand = exp(-pow((vUv.y - 0.82) / 0.11, 2.0)) * smoothstep(uTailLen * 0.72, 0.0, distBehind);
        float tipHead = smoothstep(0.16, 0.0, abs(distBehind)) * smoothstep(0.35, 0.85, vUv.y);
        float endTaper = smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.93, vUv.x);
        float energyStreak = 0.88 + 0.12 * sin(vUv.y * 26.0 - uHead * 14.0);

        float alpha = clamp(along * outerCut * radialFade * endTaper * energyStreak * 1.18, 0.0, 1.0) * uOpacity;
        if (alpha < 0.008) discard;

        vec3 col = mix(uColor, uCoreColor, clamp(coreBand * 0.9 + tipHead * 0.5, 0.0, 1.0));
        gl_FragColor = vec4(col * (1.2 + coreBand * 0.55), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });

  return { material, uniforms };
}

/**
 * Builds ONE shared BufferGeometry representing a crisp 3-line curved claw/slap slash arc
 * (3 parallel tapered crescents in XZ + subtle vertical thickness so it reads clearly from the 48° camera).
 */
function createZombieClawSlashGeometry(): THREE.BufferGeometry {
  const segments = 14;
  const clawSpecs = [
    { yOff: 0.24, rOuter: 0.86, width: 0.13, halfArc: 0.92, zOff: -0.02 },
    { yOff: 0.0, rOuter: 1.0, width: 0.17, halfArc: 1.08, zOff: 0.04 },
    { yOff: -0.24, rOuter: 0.84, width: 0.12, halfArc: 0.88, zOff: -0.02 }
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertBase = 0;

  for (const claw of clawSpecs) {
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const theta = claw.halfArc * (1 - 2 * t);
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const taper = Math.sin(t * Math.PI);
      const bladeW = claw.width * Math.pow(Math.max(0.02, taper), 0.72);
      const rOut = claw.rOuter + 0.05 * taper;
      const rIn = Math.max(0.15, rOut - bladeW);
      const yLift = claw.yOff + taper * 0.06;

      // Inner vertex
      positions.push(rIn * sinT, yLift - bladeW * 0.18, rIn * cosT + claw.zOff);
      uvs.push(t, 0);

      // Outer razor vertex
      positions.push(rOut * sinT, yLift + bladeW * 0.18, rOut * cosT + claw.zOff);
      uvs.push(t, 1);

      if (i < segments) {
        const a = vertBase + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, d, a, d, c);
      }
    }
    vertBase += (segments + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Generates ONE shared procedural glow texture for the 3-claw slash blades (hot core + soft feathered edges).
 */
function createZombieClawTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 32);
    // Horizontal taper along arc (X) & hot outer razor core across blade width (Y)
    const gradX = ctx.createLinearGradient(0, 0, 64, 0);
    gradX.addColorStop(0.0, 'rgba(255,255,255,0)');
    gradX.addColorStop(0.22, 'rgba(255,255,255,0.85)');
    gradX.addColorStop(0.58, 'rgba(255,255,255,1)');
    gradX.addColorStop(0.88, 'rgba(255,255,255,0.95)');
    gradX.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradX;
    ctx.fillRect(0, 0, 64, 32);

    ctx.globalCompositeOperation = 'destination-in';
    const gradY = ctx.createLinearGradient(0, 0, 0, 32);
    gradY.addColorStop(0.0, 'rgba(255,255,255,0)');
    gradY.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    gradY.addColorStop(0.75, 'rgba(255,255,255,1)');
    gradY.addColorStop(1.0, 'rgba(255,255,255,0.12)');
    ctx.fillStyle = gradY;
    ctx.fillRect(0, 0, 64, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createIrregularDodecahedronGeometry(): THREE.DodecahedronGeometry {
  const geo = new THREE.DodecahedronGeometry(0.55, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Deterministic spatial hash so shared vertices stay seamless
    const h = Math.sin(x * 19.7 + y * 31.3 + z * 43.1) * 43758.5453;
    const frac = h - Math.floor(h);
    const scale = 0.72 + frac * 0.56;
    pos.setXYZ(i, x * scale, y * (scale * 0.86), z * scale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createIrregularCrystalShardGeometry(): THREE.OctahedronGeometry {
  const geo = new THREE.OctahedronGeometry(0.65, 0);
  geo.scale(0.62, 1.45, 0.54);
  geo.computeVertexNormals();
  return geo;
}

function createMagmaGroundGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(255, 130, 36, 0.92)');
    g.addColorStop(0.35, 'rgba(255, 85, 0, 0.52)');
    g.addColorStop(0.7, 'rgba(234, 64, 0, 0.16)');
    g.addColorStop(1.0, 'rgba(234, 64, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMagmaEmberMarkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0.0, 'rgba(254, 240, 138, 0.95)');
    g.addColorStop(0.28, 'rgba(255, 106, 0, 0.80)');
    g.addColorStop(0.65, 'rgba(180, 40, 10, 0.35)');
    g.addColorStop(1.0, 'rgba(80, 20, 5, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);

    // Subtle scorched ember veins
    ctx.strokeStyle = 'rgba(255, 210, 90, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 * i) / 5 + 0.3;
      ctx.beginPath();
      ctx.moveTo(32 + Math.cos(a) * 4, 32 + Math.sin(a) * 4);
      ctx.lineTo(32 + Math.cos(a + 0.2) * 18, 32 + Math.sin(a + 0.2) * 18);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMagmaCrackStarTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const cx = 128;
    const cy = 128;

    // Dark scorched crater under-glow
    const crater = ctx.createRadialGradient(cx, cy, 8, cx, cy, 118);
    crater.addColorStop(0.0, 'rgba(255, 120, 20, 0.75)');
    crater.addColorStop(0.32, 'rgba(45, 25, 18, 0.70)');
    crater.addColorStop(0.72, 'rgba(30, 20, 18, 0.28)');
    crater.addColorStop(1.0, 'rgba(20, 12, 10, 0)');
    ctx.fillStyle = crater;
    ctx.fillRect(0, 0, 256, 256);

    // Jagged radiating star cracks (outer orange halo + bright molten gold core)
    const armCount = 7;
    const segmentsList: Array<{ pts: Array<[number, number]>; width: number }> = [];
    for (let i = 0; i < armCount; i++) {
      const baseAngle = (Math.PI * 2 * i) / armCount + ((i % 2) * 0.18 - 0.09);
      const pts: Array<[number, number]> = [[cx, cy]];
      let r = 0;
      let a = baseAngle;
      for (let s = 1; s <= 4; s++) {
        r += 22 + ((i * 7 + s * 11) % 9);
        a += Math.sin(i * 3.1 + s * 2.4) * 0.22;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      segmentsList.push({ pts, width: 6.5 });

      // Side fracture fork
      const mid = pts[2];
      const forkAng = baseAngle + (i % 2 === 0 ? 0.55 : -0.55);
      const forkMid: [number, number] = [mid[0] + Math.cos(forkAng) * 24, mid[1] + Math.sin(forkAng) * 24];
      const forkEnd: [number, number] = [forkMid[0] + Math.cos(forkAng + 0.25) * 22, forkMid[1] + Math.sin(forkAng + 0.25) * 22];
      segmentsList.push({ pts: [mid, forkMid, forkEnd], width: 3.8 });
    }

    const strokeCrack = (pts: Array<[number, number]>, width: number, color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let p = 1; p < pts.length; p++) {
        ctx.lineTo(pts[p][0], pts[p][1]);
      }
      ctx.stroke();
    };

    for (const seg of segmentsList) strokeCrack(seg.pts, seg.width + 6, 'rgba(36, 22, 18, 0.85)');
    for (const seg of segmentsList) strokeCrack(seg.pts, seg.width + 2.5, 'rgba(255, 85, 0, 0.95)');
    for (const seg of segmentsList) strokeCrack(seg.pts, Math.max(1.8, seg.width * 0.45), 'rgba(254, 240, 138, 0.98)');

    const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, 28);
    core.addColorStop(0.0, 'rgba(255, 252, 220, 1)');
    core.addColorStop(0.45, 'rgba(255, 135, 20, 0.92)');
    core.addColorStop(1.0, 'rgba(255, 85, 0, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createScorchedCraterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const cx = 128;
    const cy = 128;

    const outerChar = ctx.createRadialGradient(cx, cy, 14, cx, cy, 122);
    outerChar.addColorStop(0.0, 'rgba(10, 8, 8, 0.92)');
    outerChar.addColorStop(0.45, 'rgba(28, 18, 14, 0.78)');
    outerChar.addColorStop(0.75, 'rgba(42, 24, 16, 0.36)');
    outerChar.addColorStop(1.0, 'rgba(20, 12, 10, 0)');
    ctx.fillStyle = outerChar;
    ctx.beginPath();
    ctx.arc(cx, cy, 122, 0, Math.PI * 2);
    ctx.fill();

    // Radial scorch streaks and glowing ember veins
    for (let i = 0; i < 10; i++) {
      const ang = (Math.PI * 2 * i) / 10 + (i % 2) * 0.14;
      const len = 62 + ((i * 19) % 42);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(249, 115, 22, 0.55)' : 'rgba(15, 12, 12, 0.85)';
      ctx.lineWidth = i % 2 === 0 ? 2.4 : 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 10, cy + Math.sin(ang) * 10);
      ctx.lineTo(cx + Math.cos(ang + 0.08) * (len * 0.55), cy + Math.sin(ang + 0.08) * (len * 0.55));
      ctx.lineTo(cx + Math.cos(ang - 0.04) * len, cy + Math.sin(ang - 0.04) * len);
      ctx.stroke();
    }

    const innerEmber = ctx.createRadialGradient(cx, cy, 2, cx, cy, 38);
    innerEmber.addColorStop(0.0, 'rgba(253, 224, 71, 0.55)');
    innerEmber.addColorStop(0.45, 'rgba(234, 88, 12, 0.32)');
    innerEmber.addColorStop(1.0, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = innerEmber;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

class Golem3DOverlayManager {
  private isSoftwareGl: boolean;
  private fbxTemplate: THREE.Group | null = null;
  private walkClip: THREE.AnimationClip | null = null;
  private fbxNorm: FbxNormalization = { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  private rawGeomMin = new THREE.Vector3(-28, -37, -19);
  private rawGeomSize = new THREE.Vector3(56, 71, 34);
  private rawOutlineWidth = 1.2;

  private runicTemplate: THREE.Group | null = null;
  private runicClip: THREE.AnimationClip | null = null;
  private runicNorm: FbxNormalization = { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  private runicRawHeight = 152.5;

  private zombieTemplate: THREE.Group | null = null;
  private zombieIdleClip: THREE.AnimationClip | null = null;
  private zombieWalkClip: THREE.AnimationClip | null = null;
  private zombieAttackClip: THREE.AnimationClip | null = null;
  private zombieHasDedicatedAttack = false;
  private zombieNorm: FbxNormalization = { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  private zombieRawHeight = 1.15;

  private fungusTemplate: THREE.Group | null = null;
  private fungusTexture: THREE.Texture | null = null;
  private fungusClip: THREE.AnimationClip | null = null;
  private fungusNorm: FbxNormalization = { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  private fungusRawHeight = 2260;

  private skeletonGuardTemplate: THREE.Group | null = null;
  private skeletonGuardIdleClip: THREE.AnimationClip | null = null;
  private skeletonGuardWalkClip: THREE.AnimationClip | null = null;
  private skeletonGuardAttackClip: THREE.AnimationClip | null = null;
  private skeletonGuardNorm: FbxNormalization = { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  private skeletonGuardRawHeight = 1.0;

  private loadPromise: Promise<boolean> | null = null;
  private runicLoadPromise: Promise<boolean> | null = null;
  private zombieLoadPromise: Promise<boolean> | null = null;
  private fungusLoadPromise: Promise<boolean> | null = null;
  private skeletonGuardLoadPromise: Promise<boolean> | null = null;
  private portraitDataUrl: string | null = null;
  private portraitListeners: Array<(url: string) => void> = [];
  private runicPortraitDataUrl: string | null = null;
  private runicPortraitListeners: Array<(url: string) => void> = [];
  private zombiePortraitDataUrl: string | null = null;
  private zombiePortraitListeners: Array<(url: string) => void> = [];
  private fungusPortraitDataUrl: string | null = null;
  private fungusPortraitListeners: Array<(url: string) => void> = [];
  private skeletonGuardPortraitDataUrl: string | null = null;
  private skeletonGuardPortraitListeners: Array<(url: string) => void> = [];

  private babyDragonTemplate: THREE.Group | null = null;
  private babyDragonWalkClip: THREE.AnimationClip | null = null;
  private babyDragonAttackClip: THREE.AnimationClip | null = null;
  private babyDragonNorm: FbxNormalization = { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  private babyDragonLoadPromise: Promise<boolean> | null = null;
  private babyDragonPortraitDataUrl: string | null = null;
  private babyDragonPortraitListeners: Array<(url: string) => void> = [];

  private classicSkeletonTemplate: THREE.Group | null = null;
  private classicSkeletonIdleClip: THREE.AnimationClip | null = null;
  private classicSkeletonWalkClip: THREE.AnimationClip | null = null;
  private classicSkeletonAttackClip: THREE.AnimationClip | null = null;
  private classicSkeletonNorm: FbxNormalization = { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  private classicSkeletonRawHeight = 1.40;
  private classicSkeletonLoadPromise: Promise<boolean> | null = null;
  private classicSkeletonPortraitDataUrl: string | null = null;
  private classicSkeletonPortraitListeners: Array<(url: string) => void> = [];

  private stoneGolemTemplate: THREE.Group | null = null;
  private stoneGolemNorm: FbxNormalization = { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  private stoneGolemRawHeight = 1.93;
  private stoneGolemLoadPromise: Promise<boolean> | null = null;
  private stoneGolemPortraitDataUrl: string | null = null;
  private stoneGolemPortraitListeners: Array<(url: string) => void> = [];

  private royalKnightTemplate: THREE.Group | null = null;
  private royalKnightIdleClip: THREE.AnimationClip | null = null;
  private royalKnightWalkClip: THREE.AnimationClip | null = null;
  private royalKnightAttackClip: THREE.AnimationClip | null = null;
  private royalKnightNorm: FbxNormalization = { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  private royalKnightRawHeight = 2.53;
  private royalKnightLoadPromise: Promise<boolean> | null = null;
  private royalKnightPortraitDataUrl: string | null = null;
  private royalKnightPortraitListeners: Array<(url: string) => void> = [];
  private royalKnightToonGradient: THREE.DataTexture | null = null;

  private volcanicTitanTemplate: THREE.Group | null = null;
  private volcanicTitanIdleClip: THREE.AnimationClip | null = null;
  private volcanicTitanWalkClip: THREE.AnimationClip | null = null;
  private volcanicTitanWalkVariationClip: THREE.AnimationClip | null = null;
  private volcanicTitanAttackClip: THREE.AnimationClip | null = null;
  private volcanicTitanShieldClip: THREE.AnimationClip | null = null;
  private volcanicTitanDeathClip: THREE.AnimationClip | null = null;
  private volcanicTitanNorm: FbxNormalization = { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  private volcanicTitanRawHeight = 0.125;
  private volcanicTitanLoadPromise: Promise<boolean> | null = null;
  private volcanicTitanPortraitDataUrl: string | null = null;
  private volcanicTitanPortraitListeners: Array<(url: string) => void> = [];
  private volcanicToonGradient: THREE.DataTexture | null = null;
  private volcanicShieldSphereGeo = new THREE.SphereGeometry(0.42, 20, 16);
  private volcanicShieldWireGeo = new THREE.IcosahedronGeometry(0.45, 1);
  private volcanicParticleGeo = new THREE.SphereGeometry(1, 7, 6);
  private volcanicParticles: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
    baseScale: number;
    isSmoke: boolean;
  }> = [];

  private magmaColossusTemplate: THREE.Group | null = null;
  private magmaColossusIdleClip: THREE.AnimationClip | null = null;
  private magmaColossusRunClip: THREE.AnimationClip | null = null;
  private magmaColossusAttackClip: THREE.AnimationClip | null = null;
  private magmaColossusDeathClip: THREE.AnimationClip | null = null;
  private magmaColossusNorm: FbxNormalization = { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  private magmaColossusRawHeight = 3.66;
  private magmaColossusLoadPromise: Promise<boolean> | null = null;
  private magmaColossusPortraitDataUrl: string | null = null;
  private magmaColossusPortraitListeners: Array<(url: string) => void> = [];
  private magmaToonGradient: THREE.DataTexture | null = null;
  private magmaEmissiveMaskTex: THREE.CanvasTexture | null = null;
  private magmaGroundGlowTex = createMagmaGroundGlowTexture();
  private magmaEmberMarkTex = createMagmaEmberMarkTexture();
  private magmaCrackStarTex = createMagmaCrackStarTexture();
  private magmaDebrisGeo = createIrregularDodecahedronGeometry();
  private magmaSparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  private magmaSmokeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.44,
    depthWrite: false
  });
  private magmaEmberMarkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: this.magmaEmberMarkTex,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  private magmaDebrisMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.06,
    flatShading: true
  });
  private magmaSparkInstanced: THREE.InstancedMesh | null = null;
  private magmaSparkPool: MagmaSparkEntry[] = Array.from({ length: MAX_MAGMA_SPARKS }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    baseScale: 1,
    elapsed: 0,
    duration: 0.55
  }));
  private magmaSparkCursor = 0;
  private magmaSmokeInstanced: THREE.InstancedMesh | null = null;
  private magmaSmokePool: MagmaSmokeEntry[] = Array.from({ length: MAX_MAGMA_SMOKE }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    startScale: 1,
    endScale: 2,
    elapsed: 0,
    duration: 0.75
  }));
  private magmaSmokeCursor = 0;
  private magmaEmberMarkInstanced: THREE.InstancedMesh | null = null;
  private magmaEmberMarkPool: MagmaEmberMarkEntry[] = Array.from({ length: MAX_MAGMA_EMBER_MARKS }, () => ({
    active: false,
    x: 0,
    y: 0.03,
    z: 0,
    yaw: 0,
    scale: 6,
    elapsed: 0,
    duration: 0.85
  }));
  private magmaEmberMarkCursor = 0;
  private magmaDebrisInstanced: THREE.InstancedMesh | null = null;
  private magmaDebrisPool: MagmaDebrisEntry[] = Array.from({ length: MAX_MAGMA_DEBRIS }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    scale: 1,
    groundY: 0.1,
    gravity: 300,
    isHotRock: false,
    trailAccum: 0
  }));
  private magmaDebrisCursor = 0;
  private magmaCrackPool: MagmaCrackEntry[] = Array.from({ length: MAX_MAGMA_CRACKS }, () => ({
    active: false,
    mesh: null,
    mat: null,
    coreMesh: null,
    coreMat: null,
    x: 0,
    y: 0.04,
    z: 0,
    rotY: 0,
    targetScale: 42,
    elapsed: 0,
    duration: 2.5
  }));
  private magmaCrackCursor = 0;

  private spinyChestnutTemplate: THREE.Group | null = null;
  private spinyChestnutRunClip: THREE.AnimationClip | null = null;
  private spinyChestnutIdleClip: THREE.AnimationClip | null = null;
  private spinyChestnutNorm: FbxNormalization = { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  private spinyChestnutRawHeight = 2.606;
  private spinyChestnutLoadPromise: Promise<boolean> | null = null;
  private spinyChestnutPortraitDataUrl: string | null = null;
  private spinyChestnutPortraitListeners: Array<(url: string) => void> = [];
  private chestnutSpikeGeo = new THREE.ConeGeometry(0.42, 2.3, 5);
  private chestnutSpikeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    depthWrite: false
  });
  private chestnutSpikeInstanced: THREE.InstancedMesh | null = null;
  private chestnutSpikePool: ChestnutSpikeEntry[] = Array.from({ length: MAX_CHESTNUT_SPIKES }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    scale: 1,
    elapsed: 0,
    duration: 0.55
  }));
  private chestnutSpikeCursor = 0;

  private ballistaTemplate: THREE.Group | null = null;
  private ballistaFireClip: THREE.AnimationClip | null = null;
  private ballistaNorm: FbxNormalization = { scale: 1, offsetX: 0, offsetY: 0, offsetZ: 0 };
  private ballistaRawHeight = 1.56;
  private ballistaLoadPromise: Promise<boolean> | null = null;
  private ballistaPortraitDataUrl: string | null = null;
  private ballistaPortraitListeners: Array<(url: string) => void> = [];
  private ballistaBoltTemplate: THREE.Group | null = null;
  private ballistaBoltRawLength = 1.68;
  private ballistaBoltCenter = new THREE.Vector3(0, 0, -0.84);
  private ballistaBoltLoadPromise: Promise<boolean> | null = null;

  private canvas: HTMLCanvasElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.OrthographicCamera | null = null;
  private pmremRT: THREE.WebGLRenderTarget | null = null;
  private arenaLightingHandle: ConfiguredLightingHandle | null = null;
  private contactShadowSystem: ContactShadowSystem | null = null;
  private damageFlashSystem = new DamageFlashSystem();

  private activeUnits = new Map<number, ActiveUnitEntry>();
  private dyingUnits: DyingUnitEntry[] = [];
  private towerOccluders = new Map<number, TowerOccluderEntry>();
  private towerVisuals = new Map<number, TowerVisualEntry>();
  private towerCrystalGeo = (() => {
    const g = new THREE.OctahedronGeometry(1, 0);
    g.scale(0.82, 1.38, 0.82);
    g.computeVertexNormals();
    return g;
  })();
  private towerKingRingGeo = new THREE.TorusGeometry(1, 0.11, 10, 28);
  private towerSideRingGeo = new THREE.TorusGeometry(1, 0.10, 8, 24);
  private towerCrownBandGeo = new THREE.CylinderGeometry(1.04, 0.94, 0.36, 12);
  private towerCrownRimGeo = (() => {
    const g = new THREE.TorusGeometry(0.96, 0.10, 8, 20);
    g.rotateX(Math.PI / 2);
    return g;
  })();
  private towerCrownCapGeo = new THREE.CylinderGeometry(0.86, 0.86, 0.24, 10);
  private towerCrownSpikeGeo = new THREE.ConeGeometry(0.24, 0.78, 4);
  private towerCrownJewelGeo = new THREE.SphereGeometry(0.12, 6, 5);
  private towerTurretBaseGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.34, 12);
  private towerTurretCheekGeo = new THREE.BoxGeometry(0.22, 0.34, 1.25);
  private towerTurretLimbGeo = new THREE.BoxGeometry(0.92, 0.18, 0.24);
  private towerTurretRailGeo = new THREE.BoxGeometry(0.26, 0.20, 1.55);
  private towerTurretBoltGeo = (() => {
    const g = new THREE.ConeGeometry(0.20, 0.62, 6);
    g.rotateX(Math.PI / 2);
    return g;
  })();
  private towerTurretIronMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.65,
    metalness: 0.45
  });
  private towerTurretBronzeMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.30,
    metalness: 0.78
  });
  private towerTurretSteelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.34,
    metalness: 0.72
  });
  private towerTurretRailMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.58
  });
  private towerCrownCapBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.78,
    metalness: 0.08
  });
  private towerCrownCapRedMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.78,
    metalness: 0.08
  });
  private towerSmokeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.38,
    depthWrite: false
  });
  private towerSmokeInstanced: THREE.InstancedMesh | null = null;
  private towerSmokePool: TowerSmokeEntry[] = Array.from({ length: MAX_TOWER_SMOKE }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    startScale: 1,
    endScale: 2,
    elapsed: 0,
    duration: 0.9
  }));
  private towerSmokeCursor = 0;
  private towerShardGeo = createIrregularCrystalShardGeometry();
  private towerShardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.35,
    flatShading: true
  });
  private towerShardInstanced: THREE.InstancedMesh | null = null;
  private towerShardPool: TowerShardEntry[] = Array.from({ length: MAX_TOWER_SHARDS }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    scale: 1,
    groundY: 0.2,
    gravity: 290
  }));
  private towerShardCursor = 0;
  private spriteTextures = new Map<string, THREE.Texture>();
  private occluderGeo = new THREE.PlaneGeometry(1, 1);
  private swipeArcGeo = createRunicSwipeArcGeometry();
  private zombieClawGeo = createZombieClawSlashGeometry();
  private zombieClawTex = createZombieClawTexture();
  private zombieClawMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: this.zombieClawTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  private zombieClawInstanced: THREE.InstancedMesh | null = null;
  private zombieClawPool: ZombieClawFxEntry[] = Array.from({ length: MAX_ZOMBIE_CLAW_FX }, () => ({
    active: false,
    x: 0,
    y: 0,
    yaw: 0,
    slapSide: 1,
    team: 'blue',
    scaleMult: 1,
    elapsed: 0,
    duration: 0.20
  }));
  private zombieClawCursor = 0;

  private arcaneCoreGeo = new THREE.SphereGeometry(1, 14, 10);
  private arcaneRingGeo = new THREE.RingGeometry(0.62, 1.0, 28);
  private juiceSphereGeo = new THREE.SphereGeometry(1, 8, 6);
  private juiceRingGeo = new THREE.RingGeometry(0.70, 1.0, 32);
  private juiceDustMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    depthWrite: false
  });
  private juiceElixirMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.94,
    depthWrite: false
  });
  private juiceDustInstanced: THREE.InstancedMesh | null = null;
  private juiceDustPool: JuiceDustEntry[] = Array.from({ length: MAX_JUICE_DUST }, () => ({
    active: false,
    x: 0,
    y: 0.12,
    z: 0,
    vx: 0,
    vz: 0,
    baseScale: 1,
    elapsed: 0,
    duration: 0.45
  }));
  private juiceDustCursor = 0;
  private juiceElixirInstanced: THREE.InstancedMesh | null = null;
  private juiceElixirPool: JuiceElixirEntry[] = Array.from({ length: MAX_JUICE_ELIXIR }, () => ({
    active: false,
    x: 0,
    y: 3,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    baseScale: 1,
    elapsed: 0,
    duration: 0.6
  }));
  private juiceElixirCursor = 0;
  private juiceRingPool: JuiceRingEntry[] = Array.from({ length: MAX_JUICE_RINGS }, () => ({
    active: false,
    mesh: null,
    mat: null,
    x: 0,
    y: 0.05,
    z: 0,
    startScale: 5,
    endScale: 34,
    baseOpacity: 0.85,
    elapsed: 0,
    duration: 0.3
  }));
  private juiceRingCursor = 0;
  private stoneGravelGeo = new THREE.DodecahedronGeometry(0.5, 0);
  private stoneGravelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.08,
    flatShading: true
  });
  private stoneGravelInstanced: THREE.InstancedMesh | null = null;
  private stoneGravelPool: StoneGravelEntry[] = Array.from({ length: MAX_STONE_GRAVEL }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    scale: 1,
    groundY: 0,
    gravity: 9.8
  }));
  private stoneGravelCursor = 0;
  private stoneDustMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.35,
    depthWrite: false
  });
  private stoneDustInstanced: THREE.InstancedMesh | null = null;
  private stoneDustPool: StoneDustMoteEntry[] = Array.from({ length: MAX_STONE_DUST_MOTES }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    baseScale: 1,
    elapsed: 0,
    duration: 0.55
  }));
  private stoneDustCursor = 0;
  private spellZoneRingGeo = new THREE.RingGeometry(0.88, 1.0, 48);
  private spellZoneSwirlGeo = new THREE.RingGeometry(0.46, 0.72, 32);
  private spellZoneDiscGeo = new THREE.CircleGeometry(1, 48);
  private frostCrystalGeo = new THREE.ConeGeometry(0.55, 1.9, 5);
  private boltShaftGeo = (() => {
    const g = new THREE.CylinderGeometry(0.16, 0.16, 4.4, 6);
    g.rotateX(Math.PI / 2);
    return g;
  })();
  private boltTipGeo = (() => {
    const g = new THREE.ConeGeometry(0.42, 1.35, 6);
    g.rotateX(Math.PI / 2);
    return g;
  })();
  private boltFletchGeo = new THREE.BoxGeometry(0.85, 0.08, 0.95);
  private activeArcaneOrbs = new Map<
    number,
    {
      group: THREE.Group;
      core: THREE.Mesh;
      inner: THREE.Mesh;
      outer: THREE.Mesh;
      ringA?: THREE.Mesh;
      ringB?: THREE.Mesh;
      runeHalo?: THREE.Mesh;
      originX: number;
      originY3d: number;
      originZ: number;
      trailAccum: number;
      lastX: number;
      lastY3d: number;
      lastZ: number;
      team: 'blue' | 'red';
      kind?: 'arcane_orb' | 'heal_orb';
      age: number;
    }
  >();
  private activeSkeletalHands: Array<{
    group: THREE.Group;
    hands: Array<{ pivot: THREE.Group; fingers: THREE.Mesh[]; delay: number; baseRotY: number; reach: number }>;
    crackMat: THREE.MeshBasicMaterial;
    mistMat: THREE.MeshBasicMaterial;
    mistMesh: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
    ringMesh: THREE.Mesh;
    elapsed: number;
    duration: number;
    isSummon: boolean;
    variant: 'hands' | 'curse';
    disposeGeos: THREE.BufferGeometry[];
    disposeMats: THREE.Material[];
  }> = [];
  private activeInfernalArcs: Array<{
    group: THREE.Group;
    arcMat: THREE.MeshBasicMaterial;
    ringMat: THREE.MeshBasicMaterial;
    flashMat: THREE.MeshBasicMaterial;
    arcMesh: THREE.Mesh;
    ringMesh: THREE.Mesh;
    flashMesh: THREE.Mesh;
    elapsed: number;
    duration: number;
    radius: number;
    disposeGeos: THREE.BufferGeometry[];
    disposeMats: THREE.Material[];
  }> = [];
  private activeValkyrieSpins: Array<{
    group: THREE.Group;
    outerArcMat: THREE.MeshBasicMaterial;
    innerArcMat: THREE.MeshBasicMaterial;
    ringMat: THREE.MeshBasicMaterial;
    outerArcMesh: THREE.Mesh;
    innerArcMesh: THREE.Mesh;
    ringMesh: THREE.Mesh;
    baseRotY: number;
    elapsed: number;
    duration: number;
    disposeGeos: THREE.BufferGeometry[];
    disposeMats: THREE.Material[];
  }> = [];
  private activeInfernalWaves: Array<{
    group: THREE.Group;
    waveGroup: THREE.Group;
    outerWaveMat: THREE.MeshBasicMaterial;
    innerWaveMat: THREE.MeshBasicMaterial;
    crestMat: THREE.MeshBasicMaterial;
    startX: number;
    startY: number;
    dirX: number;
    dirY: number;
    angle: number;
    range: number;
    width: number;
    elapsed: number;
    duration: number;
    lastCrackIdx: number;
    cracks: Array<{
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      flameMesh: THREE.Mesh;
      flameMat: THREE.MeshBasicMaterial;
      spawnTime: number;
    }>;
    emberAccum: number;
    disposeGeos: THREE.BufferGeometry[];
    disposeMats: THREE.Material[];
  }> = [];
  private sharedElixirCrystalGeo: THREE.OctahedronGeometry | null = null;
  private sharedElixirCrackGeo: THREE.PlaneGeometry | null = null;
  private activeElixirExtractions: Array<{
    group: THREE.Group;
    crystals: THREE.Mesh[];
    crystalMat: THREE.MeshStandardMaterial;
    crackMat: THREE.MeshBasicMaterial;
    elapsed: number;
    duration: number;
  }> = [];
  // Cached single-instance 3D Victory Crown overlay (zero extra WebGL context!)
  private crownOverlayScene: THREE.Scene | null = null;
  private crownOverlayCamera: THREE.PerspectiveCamera | null = null;
  private crownOverlayBlue: VictoryCrown3DHandle | null = null;
  private crownOverlayRed: VictoryCrown3DHandle | null = null;
  private crownAnimActive = false;
  private crownAnimTeam: 'blue' | 'red' = 'blue';
  private crownAnimElapsed = 0;
  private crownAnimDuration = 2.05;
  private crownAnimTargetNormX = 0.0;
  private crownAnimTargetNormY = 0.86;
  private activeCrossbowBolts = new Map<
    number,
    {
      group: THREE.Group;
      shaft: THREE.Mesh;
      tip: THREE.Mesh;
      glow: THREE.Mesh;
      fletchA: THREE.Mesh;
      fletchB: THREE.Mesh;
      originX: number;
      originY3d: number;
      originZ: number;
      trailAccum: number;
      team: 'blue' | 'red';
    }
  >();
  private activeDragonFireballs = new Map<
    number,
    {
      group: THREE.Group;
      haloLine: THREE.Line;
      midLine: THREE.Line;
      coreLine: THREE.Line;
      haloGeo: THREE.BufferGeometry;
      midGeo: THREE.BufferGeometry;
      coreGeo: THREE.BufferGeometry;
      tipMesh: THREE.Mesh;
      flashLight: THREE.PointLight;
      originX: number;
      originY3d: number;
      originZ: number;
      trailAccum: number;
      age: number;
      team: 'blue' | 'red';
    }
  >();
  private fireballShellGeo = new THREE.IcosahedronGeometry(1, 1);
  private scorchedCraterTex = createScorchedCraterTexture();
  private activeSpellFireballs = new Map<
    number,
    {
      group: THREE.Group;
      core: THREE.Mesh;
      shell: THREE.Mesh;
      corona: THREE.Mesh;
      trailAccum: number;
      team: 'blue' | 'red';
    }
  >();
  private activeScorchedCraters: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    elapsed: number;
    duration: number;
    targetScale: number;
  }> = [];
  private activeFireballBlasts: Array<{
    dome: THREE.Mesh;
    domeMat: THREE.MeshBasicMaterial;
    column: THREE.Mesh;
    columnMat: THREE.MeshBasicMaterial;
    elapsed: number;
    duration: number;
    maxRadius: number;
  }> = [];
  private activeTempPointLights: Array<{
    light: THREE.PointLight;
    baseIntensity: number;
    elapsed: number;
    duration: number;
  }> = [];
  private tempPointLightPool: Array<{
    light: THREE.PointLight;
    active: boolean;
    baseIntensity: number;
    elapsed: number;
    duration: number;
  }> = [];
  private _ensureTempPointLightPool(): void {
    if (!this.scene || this.tempPointLightPool.length > 0) return;
    for (let i = 0; i < 3; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 140, 1.3);
      light.position.set(0, -100, 0);
      this.scene.add(light);
      this.tempPointLightPool.push({
        light,
        active: false,
        baseIntensity: 0,
        elapsed: 0,
        duration: 0.2
      });
    }
  }
  private _flashTempPointLight(
    colorHex: number,
    intensity: number,
    distance: number,
    decay: number,
    x: number,
    y: number,
    z: number,
    duration: number
  ): void {
    if (!this.scene) return;
    this._ensureTempPointLightPool();
    let slot = this.tempPointLightPool.find((p) => !p.active);
    if (!slot) {
      slot = this.tempPointLightPool.reduce((oldest, cur) =>
        (cur.elapsed / Math.max(0.01, cur.duration)) > (oldest.elapsed / Math.max(0.01, oldest.duration)) ? cur : oldest
      );
    }
    slot.light.color.setHex(colorHex);
    slot.light.distance = distance;
    slot.light.decay = decay;
    slot.light.position.set(x, y, z);
    slot.light.intensity = intensity;
    slot.baseIntensity = intensity;
    slot.elapsed = 0;
    slot.duration = Math.max(0.05, duration);
    slot.active = true;
  }
  private activeBallistaBolts = new Map<
    number,
    {
      group: THREE.Group;
      materials: THREE.Material[];
      streakMat: THREE.MeshBasicMaterial;
      originX: number;
      originY3d: number;
      originZ: number;
      trailAccum: number;
      team: 'blue' | 'red';
    }
  >();
  private activeGoldenBolts = new Map<
    number,
    {
      group: THREE.Group;
      shaft: THREE.Mesh;
      tip: THREE.Mesh;
      glow: THREE.Mesh;
      fletchA: THREE.Mesh;
      fletchB: THREE.Mesh;
      streak: THREE.Mesh;
      streakMat: THREE.MeshBasicMaterial;
      originX: number;
      originY3d: number;
      originZ: number;
      trailAccum: number;
      team: 'blue' | 'red';
    }
  >();
  private ballistaTrailStreakGeo = (() => {
    const g = new THREE.ConeGeometry(0.11, 2.2, 6);
    g.rotateX(-Math.PI / 2);
    return g;
  })();
  private goldBoltTrailStreakGeo = (() => {
    const g = new THREE.ConeGeometry(0.30, 3.0, 6);
    g.rotateX(-Math.PI / 2);
    return g;
  })();
  private healSigilRingGeo = new THREE.RingGeometry(3.2, 4.4, 20);
  private healSigilCrossVGeo = new THREE.BoxGeometry(1.15, 4.2, 0.45);
  private healSigilCrossHGeo = new THREE.BoxGeometry(4.2, 1.15, 0.45);
  private recentWeaponOrigins = new Map<number, { x: number; y: number; z: number }>();
  private arcaneParticles: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    vx: number;
    vy: number;
    vz: number;
    gravity?: number;
    life: number;
    maxLife: number;
    baseScale: number;
  }> = [];
  private arcaneImpactBursts: Array<{
    ring: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
    flash: THREE.Mesh;
    flashMat: THREE.MeshBasicMaterial;
    elapsed: number;
    duration: number;
    baseScale: number;
  }> = [];
  private activeHealSigils: Array<{
    group: THREE.Group;
    ringMat: THREE.MeshBasicMaterial;
    crossMat: THREE.MeshBasicMaterial;
    baseY3d: number;
    elapsed: number;
    duration: number;
  }> = [];
  private spellZones3d = new SpellZones3DManager();
  private activeSpellZones = new Map<
    number,
    {
      kind: 'freeze' | 'rage' | 'poison' | 'magma';
      group: THREE.Group;
      ringMat: THREE.MeshBasicMaterial;
      discMat: THREE.MeshBasicMaterial;
      swirlMesh?: THREE.Mesh;
      swirlMat?: THREE.MeshBasicMaterial;
      crystals: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseScale: number }>;
      particleAccum: number;
      radius: number;
      entryBurstDone?: boolean;
    }
  >();
  private activeLightningBolts: Array<{
    group: THREE.Group;
    materials: THREE.Material[];
    geometries: THREE.BufferGeometry[];
    elapsed: number;
    duration: number;
  }> = [];

  private hadRendered3D = false;
  private lastCssW = 0;
  private lastCssH = 0;
  private tmpColor = new THREE.Color();
  private cameraImpulseX = 0;
  private cameraImpulseY = 0;
  private cameraImpulseTimer = 0;
  private cameraImpulseDuration = 0.16;

  constructor() {
    this.isSoftwareGl = detectSoftwareGl();
  }

  public preload(_url = ''): Promise<boolean> {
    return Promise.resolve(false);
  }

  private _unusedLegacyPreload(url = 'assets/personajes/golem.fbx'): Promise<boolean> {
    if (this.loadPromise) return this.loadPromise;
    this.loadPromise = new Promise<boolean>((resolve) => {
      const loader = new FBXLoader();
      loader.load(
        url,
        (fbx) => {
          try {
            fbx.updateMatrixWorld(true);

            // Compute unskinned geometry bounding box for normalized procedural relief coordinates & outline thickness
            const geomBox = new THREE.Box3();
            let foundGeom = false;
            fbx.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                const mesh = obj as THREE.Mesh;
                if (mesh.geometry) {
                  if (!mesh.geometry.attributes.normal) {
                    mesh.geometry.computeVertexNormals();
                  }
                  mesh.geometry.computeBoundingBox();
                  if (mesh.geometry.boundingBox) {
                    geomBox.union(mesh.geometry.boundingBox);
                    foundGeom = true;
                  }
                }
                mesh.frustumCulled = false;
              }
            });

            if (foundGeom) {
              this.rawGeomMin.copy(geomBox.min);
              geomBox.getSize(this.rawGeomSize);
              this.rawOutlineWidth = Math.max(0.015, this.rawGeomSize.y * 0.019);
            }

            // Automatically measure Box3 (handles 100x centimeter FBX scale) so height normalizes to 1.0 with feet at y = 0
            const box = new THREE.Box3().setFromObject(fbx);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);

            const height = Math.max(0.001, size.y);
            const normScale = 1 / height;

            this.fbxNorm = {
              scale: normScale,
              offsetX: -center.x * normScale,
              offsetY: -box.min.y * normScale,
              offsetZ: -center.z * normScale
            };

            const clips = fbx.animations || [];
            const walk =
              clips.find((c) => /walk|run|move/i.test(c.name)) ||
              (clips.length > 0 ? clips[0] : null);
            this.walkClip = walk ? walk.clone() : null;
            this.fbxTemplate = fbx;

            // Generate static 3/4-angle Blue 3D portrait using the new procedural volcanic shader & cartoon outline
            const portrait = this._renderCardPortrait();
            if (portrait) {
              this.portraitDataUrl = portrait;
              for (const cb of this.portraitListeners) {
                try {
                  cb(portrait);
                } catch {
                  // Ignore listener errors
                }
              }
              window.dispatchEvent(new CustomEvent('golem3d-portrait-ready', { detail: portrait }));
            }
            resolve(true);
          } catch (err) {
            console.warn('[Golem3D] Failed to process golem.fbx:', err);
            resolve(false);
          }
        },
        undefined,
        (err) => {
          console.warn('[Golem3D] Failed to load golem.fbx:', err);
          resolve(false);
        }
      );
    });
    return this.loadPromise;
  }

  public preloadRunic(_url = ''): Promise<boolean> {
    return Promise.resolve(false);
  }

  private _unusedLegacyPreloadRunic(url = 'assets/personajes/golem2.glb'): Promise<boolean> {
    if (this.runicLoadPromise) return this.runicLoadPromise;
    this.runicLoadPromise = new Promise<boolean>((resolve) => {
      const loader = new GLTFLoader();
      loader.load(
        url,
        (gltf) => {
          try {
            const root = gltf.scene;
            root.updateMatrixWorld(true);

            root.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                const mesh = obj as THREE.Mesh;
                mesh.frustumCulled = false;
              }
            });

            // Compute Box3 BEFORE starting any animation (static bind pose)
            // Keep feet centered at z = 0 (feet soles sit at z ≈ 0) and exact ground offset -box.min.y
            const box = new THREE.Box3().setFromObject(root);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);

            const height = Math.max(0.001, size.y);
            // 25% smaller than previous 1/height normalization so screen height matches 2D Golem sprite
            const normScale = RUNIC_SCALE_FACTOR / height;

            this.runicRawHeight = height;
            this.runicNorm = {
              scale: normScale,
              offsetX: -center.x,
              offsetY: -box.min.y,
              offsetZ: 0
            };

            const clips = gltf.animations || [];
            const baseClip =
              clips.find((c) => /take\s*001/i.test(c.name)) ||
              (clips.length > 0 ? clips[0] : null);
            this.runicClip = baseClip ? baseClip.clone() : null;
            this.runicTemplate = root;

            const portrait = this._renderRunicCardPortrait();
            if (portrait) {
              this.runicPortraitDataUrl = portrait;
              for (const cb of this.runicPortraitListeners) {
                try {
                  cb(portrait);
                } catch {
                  // Ignore listener errors
                }
              }
              window.dispatchEvent(new CustomEvent('golemrunic-portrait-ready', { detail: portrait }));
            }
            resolve(true);
          } catch (err) {
            console.warn('[GolemRunic] Failed to process golem2.glb:', err);
            resolve(false);
          }
        },
        undefined,
        (err) => {
          console.warn('[GolemRunic] Failed to load golem2.glb:', err);
          resolve(false);
        }
      );
    });
    return this.runicLoadPromise;
  }

  public preloadZombie(url = 'assets/personajes/zombie.glb'): Promise<boolean> {
    if (this.zombieLoadPromise) return this.zombieLoadPromise;
    this.zombieLoadPromise = new Promise<boolean>((resolve) => {
      const loadFrom = (targetUrl: string, allowFallback: boolean) => {
        const loader = new GLTFLoader();
        // Support legacy KHR_materials_pbrSpecularGlossiness diffuseTexture cleanly on standard MeshStandardMaterial (no custom GLSL)
        loader.register((parser) => ({
          name: 'KHR_materials_pbrSpecularGlossiness',
          getMaterialType: () => THREE.MeshStandardMaterial,
          extendMaterialParams: (
            materialIndex: number,
            materialParams: Record<string, unknown>
          ) => {
            const jsonMats = parser.json?.materials as
              | Array<{ extensions?: { KHR_materials_pbrSpecularGlossiness?: Record<string, unknown> } }>
              | undefined;
            const ext = jsonMats?.[materialIndex]?.extensions?.KHR_materials_pbrSpecularGlossiness;
            if (!ext) return Promise.resolve();
            const pending: Promise<unknown>[] = [];
            if (Array.isArray(ext.diffuseFactor) && ext.diffuseFactor.length >= 3) {
              const df = ext.diffuseFactor as number[];
              materialParams.color = new THREE.Color().setRGB(df[0], df[1], df[2], THREE.SRGBColorSpace);
              if (df.length >= 4 && df[3] < 1) {
                materialParams.opacity = df[3];
              }
            }
            if (ext.diffuseTexture) {
              pending.push(
                parser.assignTexture(
                  materialParams,
                  'map',
                  ext.diffuseTexture as { index: number; texCoord?: number },
                  THREE.SRGBColorSpace
                )
              );
            }
            materialParams.metalness = 0.06;
            materialParams.roughness = 0.80;
            return Promise.all(pending);
          }
        }));

        loader.load(
          targetUrl,
          (gltf) => {
            try {
              const root = gltf.scene;
              root.updateMatrixWorld(true);

              root.traverse((obj) => {
                if ((obj as THREE.Mesh).isMesh) {
                  const mesh = obj as THREE.Mesh;
                  mesh.frustumCulled = false;
                }
              });

              // Compute static bind-pose Box3 BEFORE starting any animation
              const box = new THREE.Box3().setFromObject(root);
              const size = new THREE.Vector3();
              const center = new THREE.Vector3();
              box.getSize(size);
              box.getCenter(center);

              const height = Math.max(0.001, size.y);
              const normScale = ZOMBIE_SCALE_FACTOR / height;

              this.zombieRawHeight = height;
              this.zombieNorm = {
                scale: normScale,
                offsetX: -center.x,
                offsetY: -box.min.y,
                offsetZ: -center.z * 0.28
              };

              const clips = gltf.animations || [];
              const idleClip =
                clips.find((c) => /idle|stand|breath|wait/i.test(c.name)) ||
                (clips.length > 0 ? clips[0] : null);
              const walkClip =
                clips.find((c) => /walk/i.test(c.name)) ||
                clips.find((c) => /run|move/i.test(c.name)) ||
                idleClip;
              const dedicatedAttack =
                clips.find((c) => /attack|hit|bite|slash|punch|strike|claw/i.test(c.name)) || null;
              const runClip = clips.find((c) => /run|sprint|charge/i.test(c.name)) || null;
              const attackClip = dedicatedAttack || runClip || walkClip;

              this.zombieHasDedicatedAttack = dedicatedAttack !== null;
              this.zombieIdleClip = idleClip ? idleClip.clone() : null;
              this.zombieWalkClip = walkClip ? walkClip.clone() : null;
              this.zombieAttackClip = attackClip ? attackClip.clone() : null;
              this.zombieTemplate = root;

              const portrait = this._renderZombieCardPortrait();
              if (portrait) {
                this.zombiePortraitDataUrl = portrait;
                for (const cb of this.zombiePortraitListeners) {
                  try {
                    cb(portrait);
                  } catch {
                    // Ignore listener errors
                  }
                }
                window.dispatchEvent(new CustomEvent('zombie-portrait-ready', { detail: portrait }));
              }
              resolve(true);
            } catch (err) {
              console.warn('[Zombie3D] Failed to process zombie.glb:', err);
              resolve(false);
            }
          },
          undefined,
          (err) => {
            if (allowFallback && targetUrl !== 'assets/zombie.glb') {
              loadFrom('assets/zombie.glb', false);
              return;
            }
            console.warn('[Zombie3D] Failed to load zombie.glb:', err);
            resolve(false);
          }
        );
      };

      loadFrom(url, true);
    });
    return this.zombieLoadPromise;
  }

  public preloadFungus(_url = '', _texUrl = ''): Promise<boolean> {
    return Promise.resolve(false);
  }

  private _unusedLegacyPreloadFungus(
    url = 'assets/personajes/hongo.fbx',
    texUrl = 'assets/personajes/hongo_color.webp'
  ): Promise<boolean> {
    if (this.fungusLoadPromise) return this.fungusLoadPromise;

    const loadTextureWithFallback = (primaryUrl: string): Promise<THREE.Texture | null> =>
      new Promise((resolveTex) => {
        const texLoader = new THREE.TextureLoader();
        const tryTex = (targetTexUrl: string, allowFallback: boolean) => {
          texLoader.load(
            targetTexUrl,
            (tex) => {
              tex.colorSpace = THREE.SRGBColorSpace;
              tex.flipY = true;
              tex.anisotropy = this.renderer
                ? Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
                : 4;
              tex.needsUpdate = true;
              resolveTex(tex);
            },
            undefined,
            (err) => {
              if (allowFallback && targetTexUrl !== 'assets/hongo_color.webp') {
                tryTex('assets/hongo_color.webp', false);
                return;
              }
              console.warn('[Fungus3D] Failed to load hongo_color.webp:', err);
              resolveTex(null);
            }
          );
        };
        tryTex(primaryUrl, true);
      });

    const loadFbxWithFallback = (primaryUrl: string): Promise<THREE.Group | null> =>
      new Promise((resolveFbx) => {
        const loader = new FBXLoader();
        const tryFbx = (targetUrl: string, allowFallback: boolean) => {
          loader.load(
            targetUrl,
            (fbx) => resolveFbx(fbx),
            undefined,
            (err) => {
              if (allowFallback && targetUrl !== 'assets/hongo.fbx') {
                tryFbx('assets/hongo.fbx', false);
                return;
              }
              console.warn('[Fungus3D] Failed to load hongo.fbx:', err);
              resolveFbx(null);
            }
          );
        };
        tryFbx(primaryUrl, true);
      });

    this.fungusLoadPromise = Promise.all([
      loadFbxWithFallback(url),
      loadTextureWithFallback(texUrl)
    ]).then(([fbx, colorTex]) => {
      if (!fbx) return false;
      try {
        this.fungusTexture = colorTex;
        fbx.updateMatrixWorld(true);
        fbx.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            if (mesh.geometry && !mesh.geometry.attributes.normal) {
              mesh.geometry.computeVertexNormals();
            }
            mesh.frustumCulled = false;
          }
        });

        // Compute static bind-pose Box3 BEFORE starting any animation
        const box = new THREE.Box3().setFromObject(fbx);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        // Anchor feet/pelvis cleanly over the ground team ring (handles asymmetric right branch-arm width)
        let anchorX = center.x;
        let anchorZ = center.z * 0.35;
        const tmpV = new THREE.Vector3();
        fbx.traverse((obj) => {
          if ((obj as THREE.Bone).isBone && /bip001-pelvis|^pelvis$/i.test(obj.name)) {
            obj.getWorldPosition(tmpV);
            anchorX = tmpV.x;
            anchorZ = tmpV.z;
          }
        });

        const height = Math.max(0.001, size.y);
        const normScale = FUNGUS_SCALE_FACTOR / height;

        this.fungusRawHeight = height;
        this.fungusNorm = {
          scale: normScale,
          offsetX: -anchorX,
          offsetY: -box.min.y,
          offsetZ: -anchorZ
        };

        const clips = fbx.animations || [];
        const clip =
          clips.find((c) => /walk|run|move|action/i.test(c.name)) ||
          (clips.length > 0 ? clips[0] : null);
        this.fungusClip = clip ? clip.clone() : null;
        this.fungusTemplate = fbx;

        const portrait = this._renderFungusCardPortrait();
        if (portrait) {
          this.fungusPortraitDataUrl = portrait;
          for (const cb of this.fungusPortraitListeners) {
            try {
              cb(portrait);
            } catch {
              // Ignore listener errors
            }
          }
          window.dispatchEvent(new CustomEvent('fungus-portrait-ready', { detail: portrait }));
        }
        return true;
      } catch (err) {
        console.warn('[Fungus3D] Failed to process hongo.fbx:', err);
        return false;
      }
    });
    return this.fungusLoadPromise;
  }

  public getPortraitUrl(): string | null {
    return this.portraitDataUrl;
  }

  public onPortraitReady(cb: (url: string) => void): void {
    this.portraitListeners.push(cb);
    if (this.portraitDataUrl) {
      cb(this.portraitDataUrl);
    }
  }

  public getRunicPortraitUrl(): string | null {
    return this.runicPortraitDataUrl;
  }

  public onRunicPortraitReady(cb: (url: string) => void): void {
    this.runicPortraitListeners.push(cb);
    if (this.runicPortraitDataUrl) {
      cb(this.runicPortraitDataUrl);
    }
  }

  public getZombiePortraitUrl(): string | null {
    return this.zombiePortraitDataUrl;
  }

  public onZombiePortraitReady(cb: (url: string) => void): void {
    this.zombiePortraitListeners.push(cb);
    if (this.zombiePortraitDataUrl) {
      cb(this.zombiePortraitDataUrl);
    }
  }

  public getFungusPortraitUrl(): string | null {
    return this.fungusPortraitDataUrl;
  }

  public onFungusPortraitReady(cb: (url: string) => void): void {
    this.fungusPortraitListeners.push(cb);
    if (this.fungusPortraitDataUrl) {
      cb(this.fungusPortraitDataUrl);
    }
  }


  private skeletonTexture: THREE.Texture | null = null;
  private kaykitTemplates: Record<string, THREE.Group> = {};
  private kaykitWeaponTemplates: Record<string, THREE.Group> = {};
  private kaykitClips: THREE.AnimationClip[] = [];
  private kaykitLoadPromise: Promise<boolean> | null = null;
  private kaykitNorms: Record<string, FbxNormalization> = {};
  private kaykitRawHeights: Record<string, number> = {};
  private kaykitPortraits: Record<string, string> = {};
  private kaykitListeners: Record<string, Array<(url: string) => void>> = {
    skeleton_warrior: [],
    skeleton_mage: [],
    skeleton_rogue: [],
    golden_crossbowman: [],
    skeleton_minion: [],
    samurai: [],
    healer_cleric: [],
    valkyrie: []
  };

  public getKayKitPortraitUrl(kind: string): string | null {
    return this.kaykitPortraits[kind] || null;
  }

  public onKayKitPortraitReady(kind: string, cb: (url: string) => void): void {
    if (!this.kaykitListeners[kind]) this.kaykitListeners[kind] = [];
    this.kaykitListeners[kind].push(cb);
    if (this.kaykitPortraits[kind]) {
      cb(this.kaykitPortraits[kind]);
    }
  }

  public getSkeletonGuardPortraitUrl(): string | null {
    return this.kaykitPortraits['skeleton_warrior'] || null;
  }

  public onSkeletonGuardPortraitReady(cb: (url: string) => void): void {
    this.onKayKitPortraitReady('skeleton_warrior', cb);
  }

  public preloadSkeletonGuard(url: string): Promise<boolean> {
    return this.preloadKayKitSkeletons();
  }

  public preloadKayKitSkeletons(): Promise<boolean> {
    if (this.kaykitLoadPromise) return this.kaykitLoadPromise;
    this.kaykitLoadPromise = new Promise<boolean>((resolve) => {
      const loader = new FBXLoader();
      const loadFbx = (url: string): Promise<THREE.Group | null> =>
        new Promise((res) => loader.load(url, (fbx) => res(fbx), undefined, () => res(null)));
      
      const loadTex = (url: string): Promise<THREE.Texture | null> =>
        new Promise((res) => new THREE.TextureLoader().load(url, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.flipY = true;
          tex.anisotropy = this.renderer
            ? Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
            : 4;
          tex.needsUpdate = true;
          res(tex);
        }, undefined, () => res(null)));

      Promise.all([
        loadTex('assets/personajes/skeleton_texture.png'),
        loadFbx('assets/personajes/Rig_Medium_General.fbx'),
        loadFbx('assets/personajes/Rig_Medium_MovementBasic.fbx'),
        loadFbx('assets/personajes/Skeleton_Warrior.fbx'),
        loadFbx('assets/personajes/Skeleton_Mage.fbx'),
        loadFbx('assets/personajes/Skeleton_Rogue.fbx'),
        loadFbx('assets/personajes/Skeleton_Minion.fbx'),
        loadFbx('assets/personajes/Skeleton_Axe.fbx'),
        loadFbx('assets/personajes/Skeleton_Shield_Large_A.fbx'),
        loadFbx('assets/personajes/Skeleton_Staff.fbx'),
        loadFbx('assets/personajes/Skeleton_Crossbow.fbx'),
        loadFbx('assets/personajes/Skeleton_Quiver.fbx'),
        loadFbx('assets/personajes/Skeleton_Blade.fbx')
      ]).then(([tex, genFbx, movFbx, warriorFbx, mageFbx, rogueFbx, minionFbx, axeFbx, shieldFbx, staffFbx, crossbowFbx, quiverFbx, bladeFbx]) => {
        this.skeletonTexture = tex;
        const clips: THREE.AnimationClip[] = [];
        const addClips = (list?: THREE.AnimationClip[]) => {
          if (!list) return;
          for (const c of list) {
            if (!clips.some((existing) => existing.name === c.name)) {
              clips.push(c);
            }
          }
        };
        addClips(genFbx?.animations);
        addClips(movFbx?.animations);
        addClips(warriorFbx?.animations);
        addClips(mageFbx?.animations);
        addClips(rogueFbx?.animations);
        addClips(minionFbx?.animations);
        this.kaykitClips = clips;

        const processModel = (fbx: THREE.Group | null, templateKey?: KayKitTemplateKey) => {
          if (!fbx) return;
          fbx.updateMatrixWorld(true);
          fbx.traverse((child) => {
            child.visible = true;
            child.frustumCulled = false;
            const nameLower = child.name.toLowerCase();
            if (nameLower.includes('lod1') || nameLower.includes('lod2')) {
              child.visible = false;
            }
          });
          if (templateKey) {
            const box = new THREE.Box3().setFromObject(fbx);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);
            const height = Math.max(0.001, size.y);
            this.kaykitRawHeights[templateKey] = height;
            this.kaykitNorms[templateKey] = computeKayKitNormalization(
              templateKey,
              box.min.y,
              height,
              center.x,
              center.z
            );
            this.kaykitTemplates[templateKey] = fbx;
          }
        };

        processModel(warriorFbx, 'skeleton_warrior');
        processModel(mageFbx, 'skeleton_mage');
        processModel(rogueFbx, 'skeleton_rogue');
        processModel(minionFbx, 'skeleton_minion');
        processModel(axeFbx);
        processModel(shieldFbx);
        processModel(staffFbx);
        processModel(crossbowFbx);
        processModel(quiverFbx);
        processModel(bladeFbx);

        if (axeFbx) this.kaykitWeaponTemplates['axe'] = axeFbx;
        if (shieldFbx) this.kaykitWeaponTemplates['shield'] = shieldFbx;
        if (staffFbx) this.kaykitWeaponTemplates['staff'] = staffFbx;
        if (crossbowFbx) this.kaykitWeaponTemplates['crossbow'] = crossbowFbx;
        if (quiverFbx) this.kaykitWeaponTemplates['quiver'] = quiverFbx;
        if (bladeFbx) this.kaykitWeaponTemplates['blade'] = bladeFbx;

        for (const k of ['skeleton_warrior', 'skeleton_mage', 'skeleton_rogue', 'golden_crossbowman', 'skeleton_minion', 'samurai', 'healer_cleric', 'necromancer', 'fire_demon', 'elixir_miner', 'rock_golem', 'valkyrie']) {
          const pUrl = this._renderKayKitPortrait(k);
          if (pUrl) {
            this.kaykitPortraits[k] = pUrl;
            if (this.kaykitListeners[k]) {
              for (const cb of this.kaykitListeners[k]) {
                try { cb(pUrl); } catch {}
              }
            }
            window.dispatchEvent(new CustomEvent(`${k}-portrait-ready`, { detail: pUrl }));
          }
        }
        window.dispatchEvent(new CustomEvent('skeletonguard-portrait-ready', { detail: this.kaykitPortraits['skeleton_warrior'] }));

        resolve(true);
      }).catch((err) => {
        console.warn('[KayKit] Preload failed:', err);
        resolve(false);
      });
    });
    return this.kaykitLoadPromise;
  }

  public preloadBabyDragon(url = 'assets/personajes/bbdragon.glb'): Promise<boolean> {
    if (this.babyDragonLoadPromise) return this.babyDragonLoadPromise;
    this.babyDragonLoadPromise = new Promise<boolean>((resolve) => {
      const candidateUrls = Array.from(
        new Set([
          url,
          'assets/personajes/bbdragon.glb',
          new URL('../assets/personajes/bbdragon.glb', import.meta.url).href,
          'assets/bbdragon.glb'
        ])
      );

      const loadAttempt = (idx: number) => {
        const targetUrl = candidateUrls[idx];
        const loader = new GLTFLoader();
        loader.load(
          targetUrl,
          (gltf) => {
            try {
              const root = gltf.scene;
              root.updateMatrixWorld(true);

              root.traverse((obj) => {
                const mesh = obj as THREE.Mesh;
                const skinned = obj as THREE.SkinnedMesh;
                if (mesh.isMesh || skinned.isSkinnedMesh) {
                  mesh.visible = true;
                  mesh.frustumCulled = false;
                  const meshMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                  for (const rawMat of meshMats) {
                    const stdMat = rawMat as THREE.MeshStandardMaterial | null;
                    if (!stdMat) continue;
                    stdMat.roughnessMap = null;
                    stdMat.metalnessMap = null;
                    stdMat.metalness = 0.14;
                    stdMat.roughness = 0.62;
                    if (stdMat.map) {
                      stdMat.map.colorSpace = THREE.SRGBColorSpace;
                      stdMat.map.needsUpdate = true;
                    }
                    if (stdMat.color) stdMat.color.setRGB(1.22, 1.14, 1.28);
                    if (stdMat.emissive) stdMat.emissive = new THREE.Color(0x3b1764);
                    stdMat.emissiveIntensity = 0.28;
                    stdMat.needsUpdate = true;
                  }
                }
              });

              const { walk } = selectBabyDragonClips(gltf.animations || []);
              const cleanWalk = walk ? stripAllPositionAndScaleTracks(walk, (c) => c.clone()) : null;
              this.babyDragonWalkClip = cleanWalk;
              this.babyDragonAttackClip = cleanWalk;

              // Measure Box3 on a flight-posed clone and subtract box.min.y cleanly
              const probe = SkeletonUtils.clone(root);
              let probeMixer: THREE.AnimationMixer | null = null;
              if (this.babyDragonWalkClip) {
                probeMixer = new THREE.AnimationMixer(probe);
                const act = probeMixer.clipAction(this.babyDragonWalkClip);
                act.play();
                probeMixer.update(0.15);
              }
              probe.updateMatrixWorld(true);
              const box = new THREE.Box3().setFromObject(probe);
              if (probeMixer) {
                probeMixer.stopAllAction();
                probeMixer.uncacheRoot(probe);
              }

              const size = new THREE.Vector3(0.82, 1.29, 0.71);
              const center = new THREE.Vector3(0, 0.4, 0.04);
              let minY = -0.24;
              if (!box.isEmpty()) {
                box.getSize(size);
                box.getCenter(center);
                minY = box.min.y;
              } else {
                const restBox = new THREE.Box3().setFromObject(root);
                if (!restBox.isEmpty()) {
                  restBox.getSize(size);
                  restBox.getCenter(center);
                  minY = restBox.min.y;
                }
              }

              this.babyDragonNorm = computeBabyDragonNormalization(minY, size.y, center.x, center.z);
              this.babyDragonTemplate = root;

              const portrait = this._renderBabyDragonCardPortrait();
              if (portrait) {
                this.babyDragonPortraitDataUrl = portrait;
                for (const cb of this.babyDragonPortraitListeners) {
                  try {
                    cb(portrait);
                  } catch {
                    // Ignore listener errors
                  }
                }
                window.dispatchEvent(new CustomEvent('baby-dragon-portrait-ready', { detail: portrait }));
              }

              resolve(true);
            } catch (err) {
              console.warn('[BebeDragon3D] Failed to process bbdragon.glb:', err);
              resolve(false);
            }
          },
          undefined,
          (err) => {
            console.warn(`[BebeDragon3D] Failed to load bbdragon.glb from "${targetUrl}":`, err);
            if (idx + 1 < candidateUrls.length) {
              loadAttempt(idx + 1);
              return;
            }
            resolve(false);
          }
        );
      };
      loadAttempt(0);
    });
    return this.babyDragonLoadPromise;
  }

  public getBabyDragonPortraitUrl(): string | null {
    return this.babyDragonPortraitDataUrl;
  }

  public onBabyDragonPortraitReady(cb: (url: string) => void): void {
    this.babyDragonPortraitListeners.push(cb);
    if (this.babyDragonPortraitDataUrl) {
      cb(this.babyDragonPortraitDataUrl);
    }
  }

  public preloadClassicSkeleton(url = 'assets/esqueleto.glb'): Promise<boolean> {
    if (this.classicSkeletonLoadPromise) return this.classicSkeletonLoadPromise;
    this.classicSkeletonLoadPromise = new Promise<boolean>((resolve) => {
      const loadFrom = (targetUrl: string, allowFallback: boolean) => {
        const loader = new GLTFLoader();
        loader.load(
          targetUrl,
          (gltf) => {
            try {
              const root = gltf.scene;
              root.updateMatrixWorld(true);

              root.traverse((obj) => {
                if ((obj as THREE.Mesh).isMesh) {
                  const mesh = obj as THREE.Mesh;
                  mesh.visible = true;
                  mesh.frustumCulled = false;
                }
              });

              const box = new THREE.Box3().setFromObject(root);
              const size = new THREE.Vector3();
              const center = new THREE.Vector3();
              box.getSize(size);
              box.getCenter(center);

              const height = Math.max(0.001, size.y);
              this.classicSkeletonRawHeight = height;
              this.classicSkeletonNorm = {
                scale: CLASSIC_SKELETON_SCALE_FACTOR / height,
                offsetX: -center.x || 0,
                offsetY: -box.min.y || 0,
                offsetZ: -center.z || 0
              };

              const { idle, walk, attack } = selectClassicSkeletonClips(gltf.animations || []);
              this.classicSkeletonIdleClip = idle ? stripRootMotionPositionTracks(idle, (c) => c.clone()) : null;
              this.classicSkeletonWalkClip = walk ? stripRootMotionPositionTracks(walk, (c) => c.clone()) : null;
              this.classicSkeletonAttackClip = attack ? stripRootMotionPositionTracks(attack, (c) => c.clone()) : null;
              this.classicSkeletonTemplate = root;

              const portrait = this._renderClassicSkeletonCardPortrait();
              if (portrait) {
                this.classicSkeletonPortraitDataUrl = portrait;
                for (const cb of this.classicSkeletonPortraitListeners) {
                  try {
                    cb(portrait);
                  } catch {
                    // Ignore listener errors
                  }
                }
                window.dispatchEvent(new CustomEvent('classic-skeleton-portrait-ready', { detail: portrait }));
              }
              resolve(true);
            } catch (err) {
              console.warn('[ClassicSkeleton3D] Failed to process esqueleto.glb:', err);
              resolve(false);
            }
          },
          undefined,
          (err) => {
            if (allowFallback && targetUrl !== 'assets/personajes/esqueleto.glb') {
              loadFrom('assets/personajes/esqueleto.glb', false);
              return;
            }
            console.warn('[ClassicSkeleton3D] Failed to load esqueleto.glb:', err);
            resolve(false);
          }
        );
      };
      loadFrom(url, true);
    });
    return this.classicSkeletonLoadPromise;
  }

  public getClassicSkeletonPortraitUrl(): string | null {
    return this.classicSkeletonPortraitDataUrl;
  }

  public onClassicSkeletonPortraitReady(cb: (url: string) => void): void {
    this.classicSkeletonPortraitListeners.push(cb);
    if (this.classicSkeletonPortraitDataUrl) {
      cb(this.classicSkeletonPortraitDataUrl);
    }
  }

  public preloadStoneGolem(url = 'assets/personajes/golemtanque.glb'): Promise<boolean> {
    if (this.stoneGolemLoadPromise) return this.stoneGolemLoadPromise;
    this.stoneGolemLoadPromise = new Promise<boolean>((resolve) => {
      const candidateUrls = Array.from(
        new Set([
          url,
          'assets/personajes/golemtanque.glb',
          new URL('../assets/personajes/golemtanque.glb', import.meta.url).href,
          'assets/golemtanque.glb'
        ])
      );

      const loadAttempt = (idx: number) => {
        const targetUrl = candidateUrls[idx];
        const loader = new GLTFLoader();
        loader.load(
          targetUrl,
          (gltf) => {
            try {
              const root = gltf.scene;
              root.updateMatrixWorld(true);

              const bounds = new THREE.Box3();
              const tmpBox = new THREE.Box3();
              let hasBounds = false;

              root.traverse((obj) => {
                const mesh = obj as THREE.Mesh;
                const skinned = obj as THREE.SkinnedMesh;
                if (mesh.isMesh || skinned.isSkinnedMesh) {
                  mesh.visible = true;
                  mesh.frustumCulled = false;

                  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                  for (const rawMat of mats) {
                    const std = rawMat as THREE.MeshStandardMaterial | null;
                    if (!std) continue;
                    std.visible = true;
                    std.transparent = false;
                    std.depthWrite = true;
                    std.alphaTest = 0;
                    std.opacity = 1;
                    std.side = THREE.DoubleSide;
                    std.metalness = 0.2;
                    std.roughness = 0.65;
                    std.needsUpdate = true;
                  }

                  if (mesh.geometry) {
                    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
                    if (mesh.geometry.boundingBox) {
                      tmpBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
                      bounds.union(tmpBox);
                      hasBounds = true;
                    }
                  }
                }
              });

              if (!hasBounds) {
                bounds.setFromObject(root);
              }
              const size = new THREE.Vector3();
              const center = new THREE.Vector3();
              bounds.getSize(size);
              bounds.getCenter(center);

              const height = Math.max(0.001, size.y);
              this.stoneGolemRawHeight = height;
              this.stoneGolemNorm = {
                scale: STONE_GOLEM_SCALE_FACTOR / height,
                offsetX: -center.x || 0,
                offsetY: -bounds.min.y || 0,
                offsetZ: -center.z || 0
              };

              this.stoneGolemTemplate = root;

              const portrait = this._renderStoneGolemCardPortrait();
              if (portrait) {
                this.stoneGolemPortraitDataUrl = portrait;
                for (const cb of this.stoneGolemPortraitListeners) {
                  try {
                    cb(portrait);
                  } catch {
                    // Ignore listener errors
                  }
                }
                window.dispatchEvent(new CustomEvent('stone-golem-portrait-ready', { detail: portrait }));
              }
              resolve(true);
            } catch (err) {
              console.error('[StoneGolem3D] Failed to process golemtanque.glb:', err);
              resolve(false);
            }
          },
          undefined,
          (err) => {
            console.error(`[StoneGolem3D] Failed to load golemtanque.glb from "${targetUrl}":`, err);
            if (idx + 1 < candidateUrls.length) {
              loadAttempt(idx + 1);
              return;
            }
            resolve(false);
          }
        );
      };
      loadAttempt(0);
    });
    return this.stoneGolemLoadPromise;
  }

  public getStoneGolemPortraitUrl(): string | null {
    return this.stoneGolemPortraitDataUrl;
  }

  public onStoneGolemPortraitReady(cb: (url: string) => void): void {
    this.stoneGolemPortraitListeners.push(cb);
    if (this.stoneGolemPortraitDataUrl) {
      cb(this.stoneGolemPortraitDataUrl);
    }
  }

  private _getRoyalKnightToonGradient(): THREE.DataTexture {
    if (!this.royalKnightToonGradient) {
      const tones = new Uint8Array([120, 195, 255]);
      const tex = new THREE.DataTexture(tones, 3, 1, THREE.RedFormat);
      tex.minFilter = THREE.NearestFilter;
      tex.magFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      this.royalKnightToonGradient = tex;
    }
    return this.royalKnightToonGradient;
  }

  private _toRoyalKnightMaterial(
    rawMat: THREE.Material | null | undefined,
    team: 'blue' | 'red',
    materialIndex = 0
  ): THREE.MeshStandardMaterial {
    const isRed = team === 'red';
    const matName = ((rawMat && 'name' in rawMat ? rawMat.name : '') || '').toLowerCase();

    let baseColorHex = 0x526785;
    let baseEmissiveHex = 0x0f172a;
    let baseEmissiveIntensity = 0.06;
    let metalness = 0.74;
    let roughness = 0.34;

    const looksGold = matName.includes('gold') || matName.includes('trim') || matName.includes('oro');
    const looksCape = matName.includes('cape') || matName.includes('cloth') || matName.includes('capa') || matName.includes('fabric');

    if (looksGold || (!looksCape && materialIndex === 1)) {
      // Material 1: dorado real con alto contraste
      baseColorHex = 0xeab308;
      baseEmissiveHex = 0x713f12;
      baseEmissiveIntensity = 0.14;
      metalness = 0.84;
      roughness = 0.25;
    } else if (looksCape || materialIndex === 2) {
      // Material 2: capa y tela original (sin tinte rojo en enemigos)
      baseColorHex = 0x1d4ed8;
      baseEmissiveHex = 0x0f256e;
      baseEmissiveIntensity = 0.16;
      metalness = 0.06;
      roughness = 0.80;
    } else if (materialIndex === 0) {
      // Material 0: armadura acero azulado / plata oscura con brillo metálico definido
      baseColorHex = 0x4f6482;
      baseEmissiveHex = 0x0f172a;
      baseEmissiveIntensity = 0.06;
      metalness = 0.76;
      roughness = 0.32;
    } else {
      // Material >= 3: hierro oscuro / cuero para contraste
      baseColorHex = 0x334155;
      baseEmissiveHex = 0x0f172a;
      baseEmissiveIntensity = 0.08;
      metalness = 0.48;
      roughness = 0.52;
    }

    const mat = new THREE.MeshStandardMaterial({
      color: baseColorHex,
      emissive: baseEmissiveHex,
      emissiveIntensity: baseEmissiveIntensity,
      metalness,
      roughness,
      map: null,
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
      alphaTest: 0,
      opacity: 1
    });
    mat.visible = true;
    mat.userData = {
      baseColorHex,
      baseEmissiveHex,
      baseEmissiveIntensity
    };
    mat.needsUpdate = true;
    return mat;
  }

  public preloadRoyalKnight(url = 'assets/personajes/caballero_opt.glb'): Promise<boolean> {
    if (this.royalKnightLoadPromise) return this.royalKnightLoadPromise;
    this.royalKnightLoadPromise = new Promise<boolean>((resolve) => {
      const candidateUrls = Array.from(
        new Set([
          url,
          'assets/personajes/caballero_opt.glb',
          new URL('../assets/personajes/caballero_opt.glb', import.meta.url).href,
          'assets/caballero_opt.glb'
        ])
      );

      const loadAttempt = (idx: number) => {
        const targetUrl = candidateUrls[idx];
        const loader = new GLTFLoader();
        loader.load(
          targetUrl,
          (gltf) => {
            try {
              const root = gltf.scene;
              root.updateMatrixWorld(true);

              root.traverse((obj) => {
                const mesh = obj as THREE.Mesh;
                const skinned = obj as THREE.SkinnedMesh;
                if (mesh.isMesh || skinned.isSkinnedMesh) {
                  mesh.visible = true;
                  mesh.frustumCulled = false;
                }
              });

              const bounds = new THREE.Box3().setFromObject(root);
              const size = new THREE.Vector3();
              bounds.getSize(size);

              const height = Math.max(0.001, size.y);
              this.royalKnightRawHeight = height;
              // Keep X/Z centered on boots (0,0) and ground feet cleanly at y = 0
              this.royalKnightNorm = {
                scale: ROYAL_KNIGHT_SCALE_FACTOR / height,
                offsetX: 0,
                offsetY: -bounds.min.y || 0,
                offsetZ: 0
              };

              const rawClips = gltf.animations || [];
              const strippedClips = rawClips.map((c) => stripRootMotionPositionTracks(c, (clip) => clip.clone()));
              const { idle, walk, attack, diagnostics } = selectRoyalKnightClips(strippedClips);

              console.log(
                `[CaballeroReal3D] ${strippedClips.length} clips cargados desde "${targetUrl}":`,
                diagnostics.map((d) => ({
                  index: d.index,
                  name: d.name,
                  duration: Number(d.duration.toFixed(3)),
                  legDisp: Number(d.legDisp.toFixed(2)),
                  swordArmDisp: Number(d.swordArmDisp.toFixed(2)),
                  totalLimbDisp: Number(d.totalLimbDisp.toFixed(2)),
                  role: d.role
                }))
              );

              this.royalKnightIdleClip = idle;
              this.royalKnightWalkClip = walk;
              this.royalKnightAttackClip = attack;
              this.royalKnightTemplate = root;

              const portrait = this._renderRoyalKnightCardPortrait();
              if (portrait) {
                this.royalKnightPortraitDataUrl = portrait;
                for (const cb of this.royalKnightPortraitListeners) {
                  try {
                    cb(portrait);
                  } catch {
                    // Ignore listener errors
                  }
                }
                window.dispatchEvent(new CustomEvent('royal-knight-portrait-ready', { detail: portrait }));
              }
              resolve(true);
            } catch (err) {
              console.error('[CaballeroReal3D] Failed to process caballero_opt.glb:', err);
              resolve(false);
            }
          },
          undefined,
          (err) => {
            console.error(`[CaballeroReal3D] Failed to load caballero_opt.glb from "${targetUrl}":`, err);
            if (idx + 1 < candidateUrls.length) {
              loadAttempt(idx + 1);
              return;
            }
            resolve(false);
          }
        );
      };
      loadAttempt(0);
    });
    return this.royalKnightLoadPromise;
  }

  public getRoyalKnightPortraitUrl(): string | null {
    return this.royalKnightPortraitDataUrl;
  }

  public onRoyalKnightPortraitReady(cb: (url: string) => void): void {
    this.royalKnightPortraitListeners.push(cb);
    if (this.royalKnightPortraitDataUrl) {
      cb(this.royalKnightPortraitDataUrl);
    }
  }

  private _isVolcanicHelperMesh(obj: THREE.Object3D): boolean {
    const name = (obj.name || '').toLowerCase();
    if (name.includes('l_frontleg_vis')) return true;
    const mesh = obj as THREE.Mesh;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    return mats.some((m) => Boolean(m && (m.name || '').toLowerCase() === 'lambert1'));
  }

  private _isVolcanicFurMaterial(meshName: string, matName: string): boolean {
    return /fur/i.test(meshName) || /fur/i.test(matName);
  }

  private _getVolcanicToonGradient(): THREE.DataTexture {
    if (!this.volcanicToonGradient) {
      const tones = new Uint8Array([145, 200, 255]);
      const tex = new THREE.DataTexture(tones, 3, 1, THREE.RedFormat);
      tex.minFilter = THREE.NearestFilter;
      tex.magFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      this.volcanicToonGradient = tex;
    }
    return this.volcanicToonGradient;
  }

  private _toVolcanicTitanMaterial(
    src: THREE.Material | null,
    meshName: string,
    _team: 'blue' | 'red'
  ): UnitMeshMaterial {
    const matName = src?.name || '';
    const isHelper = matName.toLowerCase() === 'lambert1' || /l_frontleg_vis/i.test(meshName);
    if (isHelper) {
      const helperMat = new THREE.MeshStandardMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false
      });
      helperMat.userData = {
        isVolcanicHelperMat: true,
        isVolcanicFur: false
      };
      return helperMat;
    }

    const isFur = this._isVolcanicFurMaterial(meshName, matName);
    const cloned = src ? src.clone() : new THREE.MeshStandardMaterial({ color: 0xffffff });
    const mat = cloned as THREE.MeshStandardMaterial;

    if ('map' in mat && mat.map) {
      mat.map.colorSpace = THREE.SRGBColorSpace;
      mat.map.needsUpdate = true;
    }

    const baseRgb: [number, number, number] = [1, 1, 1];
    if ('color' in mat && mat.color) {
      mat.color.setRGB(1, 1, 1);
    }

    const hasEmissiveMap = 'emissiveMap' in mat && Boolean(mat.emissiveMap);
    const baseEmissiveHex = hasEmissiveMap ? 0xffffff : 0x000000;
    const baseEmissiveIntensity = hasEmissiveMap ? 0.85 : 0;
    if ('emissive' in mat && mat.emissive) {
      mat.emissive.setHex(baseEmissiveHex);
      mat.emissiveIntensity = baseEmissiveIntensity;
    }

    mat.side = THREE.DoubleSide;
    mat.transparent = false;
    mat.depthWrite = true;
    mat.alphaTest = isFur ? 0.35 : 0;
    mat.opacity = 1;

    mat.userData = {
      ...(src?.userData || {}),
      isVolcanicFur: isFur,
      baseRgb,
      baseEmissiveHex,
      baseEmissiveIntensity
    };
    mat.needsUpdate = true;
    return mat;
  }

  public preloadVolcanicTitan(url = 'assets/personajes/volcado.glb'): Promise<boolean> {
    if (this.volcanicTitanLoadPromise) return this.volcanicTitanLoadPromise;
    this.volcanicTitanLoadPromise = new Promise<boolean>((resolve) => {
      const candidateUrls = Array.from(
        new Set([
          url,
          'assets/personajes/volcado.glb',
          new URL('../assets/personajes/volcado.glb', import.meta.url).href,
          'assets/volcado.glb'
        ])
      );

      const loadAttempt = (idx: number) => {
        const targetUrl = candidateUrls[idx];
        const loader = new GLTFLoader();
        loader.load(
          targetUrl,
          (gltf) => {
            try {
              const root = gltf.scene;
              root.updateMatrixWorld(true);

              root.traverse((obj) => {
                const mesh = obj as THREE.Mesh;
                const skinned = obj as THREE.SkinnedMesh;
                if (mesh.isMesh || skinned.isSkinnedMesh) {
                  mesh.visible = true;
                  mesh.frustumCulled = false;

                  if (Array.isArray(mesh.material)) {
                    mesh.material = mesh.material.map((m) =>
                      this._toVolcanicTitanMaterial(m, mesh.name, 'blue')
                    );
                  } else if (mesh.material) {
                    mesh.material = this._toVolcanicTitanMaterial(mesh.material, mesh.name, 'blue');
                  }
                }
              });

              const rawClips = gltf.animations || [];
              const strippedClips = rawClips.map((c) =>
                stripRootMotionPositionAndScaleTracks(c, (clip) => clip.clone())
              );
              const selected = selectVolcanicTitanClips(strippedClips);

              // Measure Box3 on an idle-posed clone so min.y sits accurately at y = 0
              const probe = SkeletonUtils.clone(root);
              const probeClip = selected.idle || selected.walk;
              let probeMixer: THREE.AnimationMixer | null = null;
              if (probeClip) {
                probeMixer = new THREE.AnimationMixer(probe);
                const act = probeMixer.clipAction(probeClip);
                act.play();
                probeMixer.update(0.15);
              }
              probe.updateMatrixWorld(true);
              let bounds = new THREE.Box3().setFromObject(probe);
              if (probeMixer) {
                probeMixer.stopAllAction();
                probeMixer.uncacheRoot(probe);
              }
              if (bounds.isEmpty()) {
                bounds = new THREE.Box3().setFromObject(root);
              }

              const size = new THREE.Vector3(0.1, 0.125, 0.1);
              const center = new THREE.Vector3(0, 0.06, 0);
              if (!bounds.isEmpty()) {
                bounds.getSize(size);
                bounds.getCenter(center);
              }

              const height = Math.max(0.001, size.y);
              this.volcanicTitanRawHeight = height;
              this.volcanicTitanNorm = {
                scale: VOLCANIC_TITAN_SCALE_FACTOR / height,
                offsetX: -center.x || 0,
                offsetY: -bounds.min.y || 0,
                offsetZ: -center.z || 0
              };

              this.volcanicTitanIdleClip = selected.idle;
              this.volcanicTitanWalkClip = selected.walk;
              this.volcanicTitanWalkVariationClip = selected.walkVariation;
              this.volcanicTitanAttackClip = selected.attack;
              this.volcanicTitanShieldClip = selected.shield;
              this.volcanicTitanDeathClip = selected.death;
              this.volcanicTitanTemplate = root;

              const portrait = this._renderVolcanicTitanCardPortrait();
              if (portrait) {
                this.volcanicTitanPortraitDataUrl = portrait;
                for (const cb of this.volcanicTitanPortraitListeners) {
                  try {
                    cb(portrait);
                  } catch {
                    // Ignore listener errors
                  }
                }
                window.dispatchEvent(
                  new CustomEvent('volcanic-titan-portrait-ready', { detail: portrait })
                );
              }
              resolve(true);
            } catch (err) {
              console.error('[TitanVolcanico3D] Failed to process volcado.glb:', err);
              resolve(false);
            }
          },
          undefined,
          (err) => {
            console.error(`[TitanVolcanico3D] Failed to load volcado.glb from "${targetUrl}":`, err);
            if (idx + 1 < candidateUrls.length) {
              loadAttempt(idx + 1);
              return;
            }
            resolve(false);
          }
        );
      };
      loadAttempt(0);
    });
    return this.volcanicTitanLoadPromise;
  }

  public getVolcanicTitanPortraitUrl(): string | null {
    return this.volcanicTitanPortraitDataUrl;
  }

  public onVolcanicTitanPortraitReady(cb: (url: string) => void): void {
    this.volcanicTitanPortraitListeners.push(cb);
    if (this.volcanicTitanPortraitDataUrl) {
      cb(this.volcanicTitanPortraitDataUrl);
    }
  }

  private _getMagmaToonGradient(): THREE.DataTexture {
    if (!this.magmaToonGradient) {
      const tones = new Uint8Array([138, 198, 255]);
      const tex = new THREE.DataTexture(tones, 3, 1, THREE.RedFormat);
      tex.minFilter = THREE.NearestFilter;
      tex.magFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      this.magmaToonGradient = tex;
    }
    return this.magmaToonGradient;
  }

  private _getMagmaEmissiveMask(albedoMap: THREE.Texture | null): THREE.CanvasTexture | null {
    if (this.magmaEmissiveMaskTex) return this.magmaEmissiveMaskTex;
    const img = albedoMap?.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
    if (!img) return null;
    try {
      const size = 256;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img as CanvasImageSource, 0, 0, size, size);
      const imgData = ctx.getImageData(0, 0, size, size);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // Detect molten orange/red/gold veins in golemlava texture vs dark volcanic basalt
        const warmth = Math.max(0, r - b * 1.15);
        const lum = r * 0.55 + g * 0.35 + b * 0.1;
        const crackScore = warmth * 1.45 + Math.max(0, lum - 110) * 0.6;
        const mask = Math.min(255, Math.max(26, Math.round(crackScore * 1.6)));
        data[i] = mask;
        data[i + 1] = mask;
        data[i + 2] = mask;
        data[i + 3] = 255;
      }
      ctx.putImageData(imgData, 0, 0);
      const tex = new THREE.CanvasTexture(c);
      tex.flipY = albedoMap ? albedoMap.flipY : false;
      tex.wrapS = albedoMap ? albedoMap.wrapS : THREE.RepeatWrapping;
      tex.wrapT = albedoMap ? albedoMap.wrapT : THREE.RepeatWrapping;
      tex.colorSpace = THREE.NoColorSpace;
      tex.needsUpdate = true;
      this.magmaEmissiveMaskTex = tex;
      return tex;
    } catch {
      return null;
    }
  }

  private _toMagmaColossusMaterial(
    src: THREE.Material | null,
    team: 'blue' | 'red'
  ): THREE.MeshToonMaterial {
    const isRed = team === 'red';
    const baseRgb: [number, number, number] = isRed
      ? [1.22, 0.88, 0.88]
      : [1.14, 1.06, 1.02];
    const srcStd = src as THREE.MeshStandardMaterial | null;
    const albedoMap = srcStd && 'map' in srcStd ? srcStd.map || null : null;
    if (albedoMap) {
      albedoMap.colorSpace = THREE.SRGBColorSpace;
      albedoMap.needsUpdate = true;
    }
    const emissiveMask = this._getMagmaEmissiveMask(albedoMap);
    const baseEmissiveHex = 0xff5500;
    const baseEmissiveIntensity = 0.45;

    const toonMat = new THREE.MeshToonMaterial({
      color: new THREE.Color().setRGB(baseRgb[0], baseRgb[1], baseRgb[2]),
      map: albedoMap,
      emissive: new THREE.Color(baseEmissiveHex),
      emissiveMap: emissiveMask,
      emissiveIntensity: baseEmissiveIntensity,
      gradientMap: this._getMagmaToonGradient(),
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
      alphaTest: 0,
      opacity: 1
    });

    toonMat.userData = {
      ...(src?.userData || {}),
      baseRgb,
      baseEmissiveHex,
      baseEmissiveIntensity
    };
    toonMat.needsUpdate = true;
    return toonMat;
  }

  public preloadMagmaColossus(url = 'assets/personajes/golemlava.glb'): Promise<boolean> {
    if (this.magmaColossusLoadPromise) return this.magmaColossusLoadPromise;
    this.magmaColossusLoadPromise = new Promise<boolean>((resolve) => {
      const candidateUrls = Array.from(
        new Set([
          url,
          'assets/personajes/golemlava.glb',
          new URL('../assets/personajes/golemlava.glb', import.meta.url).href,
          'assets/golemlava.glb'
        ])
      );

      const loadAttempt = (idx: number) => {
        const targetUrl = candidateUrls[idx];
        const loader = new GLTFLoader();
        loader.load(
          targetUrl,
          (gltf) => {
            try {
              const root = gltf.scene;
              root.updateMatrixWorld(true);

              root.traverse((obj) => {
                const mesh = obj as THREE.Mesh;
                const skinned = obj as THREE.SkinnedMesh;
                if (mesh.isMesh || skinned.isSkinnedMesh) {
                  mesh.visible = true;
                  mesh.frustumCulled = false;

                  if (Array.isArray(mesh.material)) {
                    mesh.material = mesh.material.map((m) =>
                      this._toMagmaColossusMaterial(m, 'blue')
                    );
                  } else if (mesh.material) {
                    mesh.material = this._toMagmaColossusMaterial(mesh.material, 'blue');
                  }
                }
              });

              const rawClips = gltf.animations || [];
              const strippedClips = rawClips.map((c) =>
                stripMagmaColossusClipTracks(c, (clip) => clip.clone())
              );
              const selected = selectMagmaColossusClips(strippedClips);

              // Measure Box3 on an Idle-posed clone (first raw height -> then scaled Box3)
              const probe = SkeletonUtils.clone(root);
              const probeClip = selected.idle || selected.run;
              let probeMixer: THREE.AnimationMixer | null = null;
              if (probeClip) {
                probeMixer = new THREE.AnimationMixer(probe);
                const act = probeMixer.clipAction(probeClip);
                act.play();
                probeMixer.update(0.15);
              }
              probe.updateMatrixWorld(true);
              let rawBounds = new THREE.Box3().setFromObject(probe);
              if (rawBounds.isEmpty()) {
                rawBounds = new THREE.Box3().setFromObject(root);
              }

              const rawSize = new THREE.Vector3(2.4, 3.66, 2.4);
              if (!rawBounds.isEmpty()) {
                rawBounds.getSize(rawSize);
              }
              const rawHeight = Math.max(0.001, rawSize.y);
              this.magmaColossusRawHeight = rawHeight;

              // Apply unit scale and recompute Box3 in Idle pose
              const unitScale = MAGMA_COLOSSUS_SCALE_FACTOR / rawHeight;
              const scaledHolder = new THREE.Group();
              scaledHolder.scale.setScalar(unitScale);
              scaledHolder.add(probe);
              scaledHolder.updateMatrixWorld(true);
              const scaledBounds = new THREE.Box3().setFromObject(scaledHolder);
              const scaledCenter = new THREE.Vector3();
              const scaledSize = new THREE.Vector3(0.4, MAGMA_COLOSSUS_SCALE_FACTOR, 0.4);
              if (!scaledBounds.isEmpty()) {
                scaledBounds.getCenter(scaledCenter);
                scaledBounds.getSize(scaledSize);
              }

              if (probeMixer) {
                probeMixer.stopAllAction();
                probeMixer.uncacheRoot(probe);
              }

              this.magmaColossusNorm = {
                scale: unitScale,
                offsetX: -scaledCenter.x || 0,
                offsetY: -scaledBounds.min.y || 0,
                offsetZ: -scaledCenter.z || 0
              };

              this.magmaColossusIdleClip = selected.idle;
              this.magmaColossusRunClip = selected.run;
              this.magmaColossusAttackClip = selected.attack;
              this.magmaColossusDeathClip = selected.death;
              this.magmaColossusTemplate = root;

              const portrait = this._renderMagmaColossusCardPortrait();
              if (portrait) {
                this.magmaColossusPortraitDataUrl = portrait;
                for (const cb of this.magmaColossusPortraitListeners) {
                  try {
                    cb(portrait);
                  } catch {
                    // Ignore listener errors
                  }
                }
                window.dispatchEvent(
                  new CustomEvent('magma-colossus-portrait-ready', { detail: portrait })
                );
              }
              resolve(true);
            } catch (err) {
              console.error('[ColosoMagma3D] Failed to process golemlava.glb:', err);
              resolve(false);
            }
          },
          undefined,
          (err) => {
            console.error(`[ColosoMagma3D] Failed to load golemlava.glb from "${targetUrl}":`, err);
            if (idx + 1 < candidateUrls.length) {
              loadAttempt(idx + 1);
              return;
            }
            resolve(false);
          }
        );
      };
      loadAttempt(0);
    });
    return this.magmaColossusLoadPromise;
  }

  public getMagmaColossusPortraitUrl(): string | null {
    return this.magmaColossusPortraitDataUrl;
  }

  public onMagmaColossusPortraitReady(cb: (url: string) => void): void {
    this.magmaColossusPortraitListeners.push(cb);
    if (this.magmaColossusPortraitDataUrl) {
      cb(this.magmaColossusPortraitDataUrl);
    }
  }

  private _toSpinyChestnutMaterial(
    rawMat: THREE.Material | null | undefined,
    mesh: THREE.Mesh,
    team: 'blue' | 'red'
  ): THREE.MeshToonMaterial {
    const srcStd = rawMat as THREE.MeshStandardMaterial | null | undefined;
    const map = srcStd && 'map' in srcStd ? srcStd.map || null : null;
    if (map) {
      map.colorSpace = THREE.SRGBColorSpace;
      map.needsUpdate = true;
    }
    const hasVertexColors = Boolean(mesh.geometry?.attributes?.color);
    const isRed = team === 'red';
    const baseColorHex = 0xffffff;
    const baseEmissiveHex = isRed ? 0x991b1b : 0x1a3a08;
    const baseEmissiveIntensity = isRed ? 0.24 : 0.16;

    const mat = new THREE.MeshToonMaterial({
      color: baseColorHex,
      emissive: baseEmissiveHex,
      emissiveIntensity: baseEmissiveIntensity,
      gradientMap: this._getRoyalKnightToonGradient(),
      map,
      vertexColors: hasVertexColors,
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
      alphaTest: 0,
      opacity: 1
    });
    mat.visible = true;
    mat.userData = {
      baseColorHex,
      baseEmissiveHex,
      baseEmissiveIntensity
    };
    mat.needsUpdate = true;
    return mat;
  }

  public preloadSpinyChestnut(url = 'assets/personajes/espinas_opt.glb'): Promise<boolean> {
    if (this.spinyChestnutLoadPromise) return this.spinyChestnutLoadPromise;
    this.spinyChestnutLoadPromise = new Promise<boolean>((resolve) => {
      const candidateUrls = Array.from(
        new Set([
          url,
          'assets/personajes/espinas_opt.glb',
          new URL('../assets/personajes/espinas_opt.glb', import.meta.url).href,
          'assets/personajes/espinas.glb',
          'assets/espinas_opt.glb',
          'assets/espinas.glb'
        ])
      );

      const loadAttempt = (idx: number) => {
        const targetUrl = candidateUrls[idx];
        const loader = new GLTFLoader();
        loader.load(
          targetUrl,
          (gltf) => {
            try {
              const root = gltf.scene;
              root.updateMatrixWorld(true);

              root.traverse((obj) => {
                const mesh = obj as THREE.Mesh;
                const skinned = obj as THREE.SkinnedMesh;
                if (mesh.isMesh || skinned.isSkinnedMesh) {
                  mesh.visible = true;
                  mesh.frustumCulled = false;

                  if (Array.isArray(mesh.material)) {
                    mesh.material = mesh.material.map((m) =>
                      this._toSpinyChestnutMaterial(m, mesh, 'blue')
                    );
                  } else if (mesh.material) {
                    mesh.material = this._toSpinyChestnutMaterial(mesh.material, mesh, 'blue');
                  }
                }
              });

              const bounds = new THREE.Box3().setFromObject(root);
              const size = new THREE.Vector3();
              const center = new THREE.Vector3();
              bounds.getSize(size);
              bounds.getCenter(center);

              const height = Math.max(0.001, size.y);
              this.spinyChestnutRawHeight = height;
              this.spinyChestnutNorm = {
                scale: SPINY_CHESTNUT_SCALE_FACTOR / height,
                offsetX: -center.x || 0,
                offsetY: -bounds.min.y || 0,
                offsetZ: -center.z || 0
              };

              const rawClips = gltf.animations || [];
              const strippedClips = rawClips.map((c) =>
                stripRootMotionPositionTracks(c, (clip) => clip.clone())
              );
              const selected = selectSpinyChestnutClips(strippedClips);
              this.spinyChestnutRunClip = selected.run;
              this.spinyChestnutIdleClip = selected.idle;
              this.spinyChestnutTemplate = root;

              const portrait = this._renderSpinyChestnutCardPortrait();
              if (portrait) {
                this.spinyChestnutPortraitDataUrl = portrait;
                for (const cb of this.spinyChestnutPortraitListeners) {
                  try {
                    cb(portrait);
                  } catch {
                    // Ignore listener errors
                  }
                }
                window.dispatchEvent(
                  new CustomEvent('spiny-chestnut-portrait-ready', { detail: portrait })
                );
              }
              resolve(true);
            } catch (err) {
              console.error('[CastanoEspinoso3D] Failed to process espinas_opt.glb:', err);
              resolve(false);
            }
          },
          undefined,
          (err) => {
            console.error(`[CastanoEspinoso3D] Failed to load espinas_opt.glb from "${targetUrl}":`, err);
            if (idx + 1 < candidateUrls.length) {
              loadAttempt(idx + 1);
              return;
            }
            resolve(false);
          }
        );
      };
      loadAttempt(0);
    });
    return this.spinyChestnutLoadPromise;
  }

  public getSpinyChestnutPortraitUrl(): string | null {
    return this.spinyChestnutPortraitDataUrl;
  }

  public onSpinyChestnutPortraitReady(cb: (url: string) => void): void {
    this.spinyChestnutPortraitListeners.push(cb);
    if (this.spinyChestnutPortraitDataUrl) {
      cb(this.spinyChestnutPortraitDataUrl);
    }
  }

  public preloadBallista(
    fireUrl = 'assets/personajes/Ballista_Fire.glb',
    boltUrl = 'assets/personajes/Ballista_Bolt.glb'
  ): Promise<boolean> {
    this.preloadBallistaBolt(boltUrl);
    if (this.ballistaLoadPromise) return this.ballistaLoadPromise;
    this.ballistaLoadPromise = new Promise<boolean>((resolve) => {
      const candidateUrls = Array.from(
        new Set([
          fireUrl,
          'assets/personajes/Ballista_Fire.glb',
          new URL('../assets/personajes/Ballista_Fire.glb', import.meta.url).href,
          'assets/Ballista_Fire.glb'
        ])
      );

      const loadAttempt = (idx: number) => {
        const targetUrl = candidateUrls[idx];
        const loader = new GLTFLoader();
        loader.load(
          targetUrl,
          (gltf) => {
            try {
              const root = gltf.scene;
              root.updateMatrixWorld(true);

              root.traverse((obj) => {
                const mesh = obj as THREE.Mesh;
                const skinned = obj as THREE.SkinnedMesh;
                if (mesh.isMesh || skinned.isSkinnedMesh) {
                  mesh.visible = true;
                  mesh.frustumCulled = false;
                  const meshMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                  for (const rawMat of meshMats) {
                    const stdMat = rawMat as THREE.MeshStandardMaterial | null;
                    if (!stdMat) continue;
                    if (stdMat.map) {
                      stdMat.map.colorSpace = THREE.SRGBColorSpace;
                      stdMat.map.needsUpdate = true;
                    }
                    stdMat.needsUpdate = true;
                  }
                }
              });

              const fireClip = selectBallistaClip(gltf.animations || []);
              this.ballistaFireClip = fireClip ? fireClip.clone() : null;

              const probe = SkeletonUtils.clone(root);
              let probeMixer: THREE.AnimationMixer | null = null;
              if (this.ballistaFireClip) {
                probeMixer = new THREE.AnimationMixer(probe);
                const act = probeMixer.clipAction(this.ballistaFireClip);
                act.play();
                probeMixer.update(0);
              }
              probe.updateMatrixWorld(true);
              const box = new THREE.Box3().setFromObject(probe);
              if (probeMixer) {
                probeMixer.stopAllAction();
                probeMixer.uncacheRoot(probe);
              }

              const size = new THREE.Vector3(2.02, 1.56, 2.02);
              const center = new THREE.Vector3(0, 0.78, 0);
              let minY = 0;
              if (!box.isEmpty()) {
                box.getSize(size);
                box.getCenter(center);
                minY = box.min.y;
              } else {
                const restBox = new THREE.Box3().setFromObject(root);
                if (!restBox.isEmpty()) {
                  restBox.getSize(size);
                  restBox.getCenter(center);
                  minY = restBox.min.y;
                }
              }

              this.ballistaRawHeight = Math.max(0.001, size.y);
              this.ballistaNorm = computeBallistaNormalization(minY, size.y, center.x, center.z);
              this.ballistaTemplate = root;

              const portrait = this._renderBallistaCardPortrait();
              if (portrait) {
                this.ballistaPortraitDataUrl = portrait;
                for (const cb of this.ballistaPortraitListeners) {
                  try {
                    cb(portrait);
                  } catch {
                    // Ignore listener errors
                  }
                }
                window.dispatchEvent(new CustomEvent('ballista-portrait-ready', { detail: portrait }));
              }
              resolve(true);
            } catch (err) {
              console.error('[Ballesta3D] Failed to process Ballista_Fire.glb:', err);
              resolve(false);
            }
          },
          undefined,
          (err) => {
            console.warn(`[Ballesta3D] Failed to load Ballista_Fire.glb from "${targetUrl}":`, err);
            if (idx + 1 < candidateUrls.length) {
              loadAttempt(idx + 1);
              return;
            }
            resolve(false);
          }
        );
      };
      loadAttempt(0);
    });
    return this.ballistaLoadPromise;
  }

  public preloadBallistaBolt(url = 'assets/personajes/Ballista_Bolt.glb'): Promise<boolean> {
    if (this.ballistaBoltLoadPromise) return this.ballistaBoltLoadPromise;
    this.ballistaBoltLoadPromise = new Promise<boolean>((resolve) => {
      const candidateUrls = Array.from(
        new Set([
          url,
          'assets/personajes/Ballista_Bolt.glb',
          new URL('../assets/personajes/Ballista_Bolt.glb', import.meta.url).href,
          'assets/Ballista_Bolt.glb'
        ])
      );

      const loadAttempt = (idx: number) => {
        const targetUrl = candidateUrls[idx];
        const loader = new GLTFLoader();
        loader.load(
          targetUrl,
          (gltf) => {
            try {
              const root = gltf.scene;
              root.updateMatrixWorld(true);
              root.traverse((obj) => {
                const mesh = obj as THREE.Mesh;
                if (mesh.isMesh) {
                  mesh.visible = true;
                  mesh.frustumCulled = false;
                }
              });
              const box = new THREE.Box3().setFromObject(root);
              if (!box.isEmpty()) {
                const size = new THREE.Vector3();
                box.getSize(size);
                box.getCenter(this.ballistaBoltCenter);
                this.ballistaBoltRawLength = Math.max(0.2, size.z, size.x);
              }
              this.ballistaBoltTemplate = root;
              resolve(true);
            } catch (err) {
              console.warn('[Ballesta3D] Failed to process Ballista_Bolt.glb:', err);
              resolve(false);
            }
          },
          undefined,
          (err) => {
            console.warn(`[Ballesta3D] Failed to load Ballista_Bolt.glb from "${targetUrl}":`, err);
            if (idx + 1 < candidateUrls.length) {
              loadAttempt(idx + 1);
              return;
            }
            resolve(false);
          }
        );
      };
      loadAttempt(0);
    });
    return this.ballistaBoltLoadPromise;
  }

  public getBallistaPortraitUrl(): string | null {
    return this.ballistaPortraitDataUrl;
  }

  public onBallistaPortraitReady(cb: (url: string) => void): void {
    this.ballistaPortraitListeners.push(cb);
    if (this.ballistaPortraitDataUrl) {
      cb(this.ballistaPortraitDataUrl);
    }
  }

  public isBallistaReady(): boolean {
    return this.ballistaTemplate !== null;
  }

  public isModelReady(kind: ModelKind = 'fbx'): boolean {
    if (isKayKitModelKind(kind)) {
      const tKey = resolveKayKitTemplateKey(kind);
      return tKey ? Boolean(this.kaykitTemplates[tKey]) : false;
    }
    if (kind === 'ballista') return this.ballistaTemplate !== null;
    if (kind === 'spiny_chestnut') return this.spinyChestnutTemplate !== null;
    if (kind === 'magma_colossus') return this.magmaColossusTemplate !== null;
    if (kind === 'volcanic_titan') return this.volcanicTitanTemplate !== null;
    if (kind === 'baby_dragon') return this.babyDragonTemplate !== null;
    if (kind === 'classic_skeleton') return this.classicSkeletonTemplate !== null;
    if (kind === 'stone_golem') return this.stoneGolemTemplate !== null;
    if (kind === 'fire_demon' || kind === 'rock_golem' || kind === 'valkyrie') {
      const tKey = resolveKayKitTemplateKey('skeleton_warrior');
      return tKey ? Boolean(this.kaykitTemplates[tKey]) : false;
    }
    if (kind === 'necromancer') {
      const tKey = resolveKayKitTemplateKey('skeleton_mage');
      return tKey ? Boolean(this.kaykitTemplates[tKey]) : false;
    }
    if (kind === 'elixir_miner') {
      const tKey = resolveKayKitTemplateKey('skeleton_mage');
      return tKey ? Boolean(this.kaykitTemplates[tKey]) : false;
    }
    if (kind === 'royal_knight') return this.royalKnightTemplate !== null;
    if (kind === 'fungus') return this.fungusTemplate !== null;
    if (kind === 'zombie') return this.zombieTemplate !== null;
    return kind === 'runic' ? this.runicTemplate !== null : this.fbxTemplate !== null;
  }

  public isRunicReady(): boolean {
    return this.runicTemplate !== null;
  }

  public isZombieReady(): boolean {
    return this.zombieTemplate !== null;
  }

  public isClassicSkeletonReady(): boolean {
    return this.classicSkeletonTemplate !== null;
  }

  public isStoneGolemReady(): boolean {
    return this.stoneGolemTemplate !== null;
  }

  public isRoyalKnightReady(): boolean {
    return this.royalKnightTemplate !== null;
  }

  public isVolcanicTitanReady(): boolean {
    return this.volcanicTitanTemplate !== null;
  }

  public isSpinyChestnutReady(): boolean {
    return this.spinyChestnutTemplate !== null;
  }

  public isFungusReady(): boolean {
    return this.fungusTemplate !== null;
  }

  public isBabyDragonReady(): boolean {
    return this.babyDragonTemplate !== null;
  }

  public attachCanvas(canvas: HTMLCanvasElement | null): boolean {
    if (!canvas) return false;
    if (this.canvas === canvas && this.renderer) return true;
    this.canvas = canvas;

    try {
      const renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
        premultipliedAlpha: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = !this.isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const scene = new THREE.Scene();

      // Unified WorldLighting (ACESFilmicToneMapping 1.08, RoomEnvironment IBL, warm HemisphereLight + single warm DirectionalLight)
      if (this.arenaLightingHandle) {
        this.arenaLightingHandle.dispose();
        this.arenaLightingHandle = null;
      }
      this.arenaLightingHandle = WorldLighting.configureArenaLighting(scene, renderer, {
        isSoftwareGl: this.isSoftwareGl
      });
      this.pmremRT = this.arenaLightingHandle.envRT;

      if (!this.isSoftwareGl) {
        // Transparent ground shadow receiver plane at y = 0.1 so directional shadows project cleanly onto the 2D arena turf
        const shadowPlaneGeo = new THREE.PlaneGeometry(520, 780);
        const shadowPlaneMat = new THREE.ShadowMaterial({
          color: 0x090d16,
          opacity: 0.34,
          depthWrite: false
        });
        const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
        shadowPlane.rotation.x = -Math.PI / 2;
        shadowPlane.position.set(180, 0.1, 320);
        shadowPlane.receiveShadow = true;
        shadowPlane.renderOrder = -2;
        scene.add(shadowPlane);
      }

      if (this.contactShadowSystem) {
        this.contactShadowSystem.dispose();
      }
      this.contactShadowSystem = new ContactShadowSystem(scene);

      const camera = new THREE.OrthographicCamera(-180, 180, 320, -320, 1, 2600);
      camera.up.set(0, 1, 0);

      // Single pooled InstancedMesh sharing 1 BufferGeometry + 1 additive Material for all zombie 3-claw slashes
      const clawInstanced = new THREE.InstancedMesh(this.zombieClawGeo, this.zombieClawMat, MAX_ZOMBIE_CLAW_FX);
      clawInstanced.frustumCulled = false;
      clawInstanced.renderOrder = 8;
      for (let i = 0; i < MAX_ZOMBIE_CLAW_FX; i++) {
        clawInstanced.setMatrixAt(i, _zeroMat);
        clawInstanced.setColorAt(i, _fxColor.setHex(0x000000));
      }
      clawInstanced.instanceMatrix.needsUpdate = true;
      if (clawInstanced.instanceColor) clawInstanced.instanceColor.needsUpdate = true;
      scene.add(clawInstanced);
      this.zombieClawInstanced = clawInstanced;

      // Pooled InstancedMesh for troop deploy dust spheres (shared SphereGeometry, 60 FPS)
      const dustInstanced = new THREE.InstancedMesh(this.juiceSphereGeo, this.juiceDustMat, MAX_JUICE_DUST);
      dustInstanced.frustumCulled = false;
      dustInstanced.renderOrder = 7;
      for (let i = 0; i < MAX_JUICE_DUST; i++) {
        dustInstanced.setMatrixAt(i, _zeroMat);
        dustInstanced.setColorAt(i, DUST_COLOR_A);
      }
      dustInstanced.instanceMatrix.needsUpdate = true;
      if (dustInstanced.instanceColor) dustInstanced.instanceColor.needsUpdate = true;
      scene.add(dustInstanced);
      this.juiceDustInstanced = dustInstanced;

      // Pooled InstancedMesh for death elixir drops (#e040fb, shared SphereGeometry, 60 FPS)
      const elixirInstanced = new THREE.InstancedMesh(this.juiceSphereGeo, this.juiceElixirMat, MAX_JUICE_ELIXIR);
      elixirInstanced.frustumCulled = false;
      elixirInstanced.renderOrder = 15;
      for (let i = 0; i < MAX_JUICE_ELIXIR; i++) {
        elixirInstanced.setMatrixAt(i, _zeroMat);
        elixirInstanced.setColorAt(i, ELIXIR_DROP_COLOR_A);
      }
      elixirInstanced.instanceMatrix.needsUpdate = true;
      if (elixirInstanced.instanceColor) elixirInstanced.instanceColor.needsUpdate = true;
      scene.add(elixirInstanced);
      this.juiceElixirInstanced = elixirInstanced;

      // Pre-allocated ground shockwave/dust ring meshes (shared RingGeometry, zero runtime GC)
      for (let i = 0; i < MAX_JUICE_RINGS; i++) {
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const ringMesh = new THREE.Mesh(this.juiceRingGeo, ringMat);
        ringMesh.rotation.x = -Math.PI / 2;
        ringMesh.visible = false;
        ringMesh.frustumCulled = false;
        ringMesh.renderOrder = 6;
        scene.add(ringMesh);
        this.juiceRingPool[i].mesh = ringMesh;
        this.juiceRingPool[i].mat = ringMat;
        this.juiceRingPool[i].active = false;
      }

      // Pooled InstancedMesh for Stone Golem falling pebbles/gravel (shared DodecahedronGeometry, zero runtime GC)
      const gravelInstanced = new THREE.InstancedMesh(this.stoneGravelGeo, this.stoneGravelMat, MAX_STONE_GRAVEL);
      gravelInstanced.frustumCulled = false;
      gravelInstanced.renderOrder = 11;
      for (let i = 0; i < MAX_STONE_GRAVEL; i++) {
        gravelInstanced.setMatrixAt(i, _zeroMat);
        gravelInstanced.setColorAt(i, STONE_GRAVEL_COLORS[i % STONE_GRAVEL_COLORS.length]);
      }
      gravelInstanced.instanceMatrix.needsUpdate = true;
      if (gravelInstanced.instanceColor) gravelInstanced.instanceColor.needsUpdate = true;
      scene.add(gravelInstanced);
      this.stoneGravelInstanced = gravelInstanced;

      const stoneDustInstanced = new THREE.InstancedMesh(this.juiceSphereGeo, this.stoneDustMat, MAX_STONE_DUST_MOTES);
      stoneDustInstanced.frustumCulled = false;
      stoneDustInstanced.renderOrder = 11;
      for (let i = 0; i < MAX_STONE_DUST_MOTES; i++) {
        stoneDustInstanced.setMatrixAt(i, _zeroMat);
        stoneDustInstanced.setColorAt(i, STONE_DUST_MOTE_COLORS[i % STONE_DUST_MOTE_COLORS.length]);
      }
      stoneDustInstanced.instanceMatrix.needsUpdate = true;
      if (stoneDustInstanced.instanceColor) stoneDustInstanced.instanceColor.needsUpdate = true;
      scene.add(stoneDustInstanced);
      this.stoneDustInstanced = stoneDustInstanced;

      const spikeInstanced = new THREE.InstancedMesh(this.chestnutSpikeGeo, this.chestnutSpikeMat, MAX_CHESTNUT_SPIKES);
      spikeInstanced.frustumCulled = false;
      spikeInstanced.renderOrder = 15;
      for (let i = 0; i < MAX_CHESTNUT_SPIKES; i++) {
        spikeInstanced.setMatrixAt(i, _zeroMat);
        spikeInstanced.setColorAt(i, CHESTNUT_SPIKE_COLORS[i % CHESTNUT_SPIKE_COLORS.length]);
      }
      spikeInstanced.instanceMatrix.needsUpdate = true;
      if (spikeInstanced.instanceColor) spikeInstanced.instanceColor.needsUpdate = true;
      scene.add(spikeInstanced);
      this.chestnutSpikeInstanced = spikeInstanced;

      // Pooled VFX systems exclusively for Coloso de Magma (mobile 60 FPS, zero runtime GC)
      const magmaSparkInstanced = new THREE.InstancedMesh(this.juiceSphereGeo, this.magmaSparkMat, MAX_MAGMA_SPARKS);
      magmaSparkInstanced.frustumCulled = false;
      magmaSparkInstanced.renderOrder = 15;
      for (let i = 0; i < MAX_MAGMA_SPARKS; i++) {
        magmaSparkInstanced.setMatrixAt(i, _zeroMat);
        magmaSparkInstanced.setColorAt(i, MAGMA_SPARK_COLORS[i % MAGMA_SPARK_COLORS.length]);
      }
      magmaSparkInstanced.instanceMatrix.needsUpdate = true;
      if (magmaSparkInstanced.instanceColor) magmaSparkInstanced.instanceColor.needsUpdate = true;
      scene.add(magmaSparkInstanced);
      this.magmaSparkInstanced = magmaSparkInstanced;

      const magmaSmokeInstanced = new THREE.InstancedMesh(this.juiceSphereGeo, this.magmaSmokeMat, MAX_MAGMA_SMOKE);
      magmaSmokeInstanced.frustumCulled = false;
      magmaSmokeInstanced.renderOrder = 13;
      for (let i = 0; i < MAX_MAGMA_SMOKE; i++) {
        magmaSmokeInstanced.setMatrixAt(i, _zeroMat);
        magmaSmokeInstanced.setColorAt(i, MAGMA_SMOKE_COLORS[i % MAGMA_SMOKE_COLORS.length]);
      }
      magmaSmokeInstanced.instanceMatrix.needsUpdate = true;
      if (magmaSmokeInstanced.instanceColor) magmaSmokeInstanced.instanceColor.needsUpdate = true;
      scene.add(magmaSmokeInstanced);
      this.magmaSmokeInstanced = magmaSmokeInstanced;

      const magmaEmberMarkInstanced = new THREE.InstancedMesh(
        this.occluderGeo,
        this.magmaEmberMarkMat,
        MAX_MAGMA_EMBER_MARKS
      );
      magmaEmberMarkInstanced.frustumCulled = false;
      magmaEmberMarkInstanced.renderOrder = 3;
      for (let i = 0; i < MAX_MAGMA_EMBER_MARKS; i++) {
        magmaEmberMarkInstanced.setMatrixAt(i, _zeroMat);
        magmaEmberMarkInstanced.setColorAt(i, _fxColor.setHex(0xffffff));
      }
      magmaEmberMarkInstanced.instanceMatrix.needsUpdate = true;
      if (magmaEmberMarkInstanced.instanceColor) magmaEmberMarkInstanced.instanceColor.needsUpdate = true;
      scene.add(magmaEmberMarkInstanced);
      this.magmaEmberMarkInstanced = magmaEmberMarkInstanced;

      const magmaDebrisInstanced = new THREE.InstancedMesh(this.magmaDebrisGeo, this.magmaDebrisMat, MAX_MAGMA_DEBRIS);
      magmaDebrisInstanced.frustumCulled = false;
      magmaDebrisInstanced.renderOrder = 14;
      for (let i = 0; i < MAX_MAGMA_DEBRIS; i++) {
        magmaDebrisInstanced.setMatrixAt(i, _zeroMat);
        magmaDebrisInstanced.setColorAt(i, MAGMA_DEBRIS_COLORS[i % MAGMA_DEBRIS_COLORS.length]);
      }
      magmaDebrisInstanced.instanceMatrix.needsUpdate = true;
      if (magmaDebrisInstanced.instanceColor) magmaDebrisInstanced.instanceColor.needsUpdate = true;
      scene.add(magmaDebrisInstanced);
      this.magmaDebrisInstanced = magmaDebrisInstanced;

      for (let i = 0; i < MAX_MAGMA_CRACKS; i++) {
        const crackMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          map: this.magmaCrackStarTex,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const crackMesh = new THREE.Mesh(this.occluderGeo, crackMat);
        crackMesh.rotation.x = -Math.PI / 2;
        crackMesh.visible = false;
        crackMesh.frustumCulled = false;
        crackMesh.renderOrder = 4;
        scene.add(crackMesh);

        const coreMat = new THREE.MeshBasicMaterial({
          color: 0xfff3b0,
          map: this.magmaCrackStarTex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const coreMesh = new THREE.Mesh(this.occluderGeo, coreMat);
        coreMesh.rotation.x = -Math.PI / 2;
        coreMesh.visible = false;
        coreMesh.frustumCulled = false;
        coreMesh.renderOrder = 5;
        scene.add(coreMesh);

        this.magmaCrackPool[i].mesh = crackMesh;
        this.magmaCrackPool[i].mat = crackMat;
        this.magmaCrackPool[i].coreMesh = coreMesh;
        this.magmaCrackPool[i].coreMat = coreMat;
        this.magmaCrackPool[i].active = false;
      }

      const towerSmokeInstanced = new THREE.InstancedMesh(this.juiceSphereGeo, this.towerSmokeMat, MAX_TOWER_SMOKE);
      towerSmokeInstanced.frustumCulled = false;
      towerSmokeInstanced.renderOrder = 13;
      for (let i = 0; i < MAX_TOWER_SMOKE; i++) {
        towerSmokeInstanced.setMatrixAt(i, _zeroMat);
        towerSmokeInstanced.setColorAt(i, TOWER_SMOKE_COLORS[i % TOWER_SMOKE_COLORS.length]);
      }
      towerSmokeInstanced.instanceMatrix.needsUpdate = true;
      if (towerSmokeInstanced.instanceColor) towerSmokeInstanced.instanceColor.needsUpdate = true;
      scene.add(towerSmokeInstanced);
      this.towerSmokeInstanced = towerSmokeInstanced;

      const towerShardInstanced = new THREE.InstancedMesh(this.towerShardGeo, this.towerShardMat, MAX_TOWER_SHARDS);
      towerShardInstanced.frustumCulled = false;
      towerShardInstanced.renderOrder = 15;
      for (let i = 0; i < MAX_TOWER_SHARDS; i++) {
        towerShardInstanced.setMatrixAt(i, _zeroMat);
        towerShardInstanced.setColorAt(i, _fxColor.setHex(TOWER_BLUE_CRYSTAL_HEX));
      }
      towerShardInstanced.instanceMatrix.needsUpdate = true;
      if (towerShardInstanced.instanceColor) towerShardInstanced.instanceColor.needsUpdate = true;
      scene.add(towerShardInstanced);
      this.towerShardInstanced = towerShardInstanced;

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.spellZones3d.attachToScene(scene, this.isSoftwareGl);
      return true;
    } catch (err) {
      console.warn('[Golem3D] WebGL initialization failed:', err);
      this.renderer = null;
      return false;
    }
  }

  public resize(cssW: number, cssH: number): void {
    if (!this.renderer) return;
    const w = Math.max(1, Math.round(cssW));
    const h = Math.max(1, Math.round(cssH));
    if (w === this.lastCssW && h === this.lastCssH) return;
    this.lastCssW = w;
    this.lastCssH = h;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
  }

  public clearAll(): void {
    if (this.scene) {
      for (const entry of this.activeUnits.values()) {
        this._cleanupUnit(entry);
      }
      for (const dying of this.dyingUnits) {
        this._cleanupDying(dying);
      }
      for (const occ of this.towerOccluders.values()) {
        this.scene.remove(occ.mesh);
        occ.material.dispose();
      }
      for (const tv of this.towerVisuals.values()) {
        this._cleanupTowerVisual(tv);
      }
      for (const orb of this.activeArcaneOrbs.values()) {
        this.scene.remove(orb.group);
        (orb.core.material as THREE.Material).dispose();
        (orb.inner.material as THREE.Material).dispose();
        (orb.outer.material as THREE.Material).dispose();
      }
      for (const bolt of this.activeCrossbowBolts.values()) {
        this.scene.remove(bolt.group);
        (bolt.shaft.material as THREE.Material).dispose();
        (bolt.tip.material as THREE.Material).dispose();
        (bolt.glow.material as THREE.Material).dispose();
        (bolt.fletchA.material as THREE.Material).dispose();
      }
      for (const fb of this.activeDragonFireballs.values()) {
        this.scene.remove(fb.group);
        fb.haloGeo.dispose();
        fb.midGeo.dispose();
        fb.coreGeo.dispose();
        (fb.haloLine.material as THREE.Material).dispose();
        (fb.midLine.material as THREE.Material).dispose();
        (fb.coreLine.material as THREE.Material).dispose();
        (fb.tipMesh.material as THREE.Material).dispose();
      }
      for (const sf of this.activeSpellFireballs.values()) {
        this.scene.remove(sf.group);
        (sf.core.material as THREE.Material).dispose();
        (sf.shell.material as THREE.Material).dispose();
        (sf.corona.material as THREE.Material).dispose();
      }
      for (const cr of this.activeScorchedCraters) {
        this.scene.remove(cr.mesh);
        cr.mat.dispose();
      }
      for (const bl of this.activeFireballBlasts) {
        this.scene.remove(bl.dome);
        this.scene.remove(bl.column);
        bl.domeMat.dispose();
        bl.columnMat.dispose();
      }
      for (const tl of this.activeTempPointLights) {
        this.scene.remove(tl.light);
      }
      for (const tp of this.tempPointLightPool) {
        tp.active = false;
        tp.light.intensity = 0;
      }
      for (const bb of this.activeBallistaBolts.values()) {
        this.scene.remove(bb.group);
        for (const m of bb.materials) m.dispose();
        bb.streakMat.dispose();
      }
      for (const gb of this.activeGoldenBolts.values()) {
        this.scene.remove(gb.group);
        (gb.shaft.material as THREE.Material).dispose();
        (gb.tip.material as THREE.Material).dispose();
        (gb.glow.material as THREE.Material).dispose();
        (gb.fletchA.material as THREE.Material).dispose();
        gb.streakMat.dispose();
      }
      for (const pt of this.arcaneParticles) {
        this.scene.remove(pt.mesh);
        pt.mat.dispose();
      }
      for (const vp of this.volcanicParticles) {
        this.scene.remove(vp.mesh);
        vp.mat.dispose();
      }
      for (const b of this.arcaneImpactBursts) {
        this.scene.remove(b.ring);
        this.scene.remove(b.flash);
        b.ringMat.dispose();
        b.flashMat.dispose();
      }
      for (const z of this.activeSpellZones.values()) {
        this.scene.remove(z.group);
        z.ringMat.dispose();
        z.discMat.dispose();
        if (z.swirlMat) z.swirlMat.dispose();
        for (const cr of z.crystals) cr.mat.dispose();
      }
      this.spellZones3d.clear();
      for (const lb of this.activeLightningBolts) {
        this.scene.remove(lb.group);
        for (const m of lb.materials) m.dispose();
        for (const g of lb.geometries) g.dispose();
      }
      for (const hs of this.activeHealSigils) {
        this.scene.remove(hs.group);
        hs.ringMat.dispose();
        hs.crossMat.dispose();
      }
      for (const vs of this.activeValkyrieSpins) {
        this.scene.remove(vs.group);
        for (const g of vs.disposeGeos) g.dispose();
        for (const m of vs.disposeMats) m.dispose();
      }
    }
    this.activeUnits.clear();
    this.dyingUnits = [];
    this.activeValkyrieSpins = [];
    this.towerOccluders.clear();
    this.towerVisuals.clear();
    this.activeArcaneOrbs.clear();
    this.activeCrossbowBolts.clear();
    this.activeDragonFireballs.clear();
    this.activeSpellFireballs.clear();
    this.activeScorchedCraters = [];
    this.activeFireballBlasts = [];
    this.activeTempPointLights = [];
    this.activeBallistaBolts.clear();
    this.activeGoldenBolts.clear();
    this.recentWeaponOrigins.clear();
    this.arcaneParticles = [];
    this.volcanicParticles = [];
    this.arcaneImpactBursts = [];
    this.activeHealSigils = [];
    this.activeSpellZones.clear();
    this.activeLightningBolts = [];
    for (let i = 0; i < this.zombieClawPool.length; i++) {
      this.zombieClawPool[i].active = false;
      if (this.zombieClawInstanced) {
        this.zombieClawInstanced.setMatrixAt(i, _zeroMat);
      }
    }
    if (this.zombieClawInstanced) {
      this.zombieClawInstanced.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.stoneGravelPool.length; i++) {
      this.stoneGravelPool[i].active = false;
      if (this.stoneGravelInstanced) {
        this.stoneGravelInstanced.setMatrixAt(i, _zeroMat);
      }
    }
    if (this.stoneGravelInstanced) {
      this.stoneGravelInstanced.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.stoneDustPool.length; i++) {
      this.stoneDustPool[i].active = false;
      if (this.stoneDustInstanced) {
        this.stoneDustInstanced.setMatrixAt(i, _zeroMat);
      }
    }
    if (this.stoneDustInstanced) {
      this.stoneDustInstanced.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.chestnutSpikePool.length; i++) {
      this.chestnutSpikePool[i].active = false;
      if (this.chestnutSpikeInstanced) {
        this.chestnutSpikeInstanced.setMatrixAt(i, _zeroMat);
      }
    }
    if (this.chestnutSpikeInstanced) {
      this.chestnutSpikeInstanced.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.magmaSparkPool.length; i++) {
      this.magmaSparkPool[i].active = false;
      if (this.magmaSparkInstanced) {
        this.magmaSparkInstanced.setMatrixAt(i, _zeroMat);
      }
    }
    if (this.magmaSparkInstanced) {
      this.magmaSparkInstanced.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.magmaSmokePool.length; i++) {
      this.magmaSmokePool[i].active = false;
      if (this.magmaSmokeInstanced) {
        this.magmaSmokeInstanced.setMatrixAt(i, _zeroMat);
      }
    }
    if (this.magmaSmokeInstanced) {
      this.magmaSmokeInstanced.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.magmaEmberMarkPool.length; i++) {
      this.magmaEmberMarkPool[i].active = false;
      if (this.magmaEmberMarkInstanced) {
        this.magmaEmberMarkInstanced.setMatrixAt(i, _zeroMat);
      }
    }
    if (this.magmaEmberMarkInstanced) {
      this.magmaEmberMarkInstanced.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.magmaDebrisPool.length; i++) {
      this.magmaDebrisPool[i].active = false;
      if (this.magmaDebrisInstanced) {
        this.magmaDebrisInstanced.setMatrixAt(i, _zeroMat);
      }
    }
    if (this.magmaDebrisInstanced) {
      this.magmaDebrisInstanced.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.magmaCrackPool.length; i++) {
      this.magmaCrackPool[i].active = false;
      if (this.magmaCrackPool[i].mesh) {
        this.magmaCrackPool[i].mesh!.visible = false;
      }
      if (this.magmaCrackPool[i].coreMesh) {
        this.magmaCrackPool[i].coreMesh!.visible = false;
      }
    }
    for (let i = 0; i < this.towerSmokePool.length; i++) {
      this.towerSmokePool[i].active = false;
      if (this.towerSmokeInstanced) {
        this.towerSmokeInstanced.setMatrixAt(i, _zeroMat);
      }
    }
    if (this.towerSmokeInstanced) {
      this.towerSmokeInstanced.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.towerShardPool.length; i++) {
      this.towerShardPool[i].active = false;
      if (this.towerShardInstanced) {
        this.towerShardInstanced.setMatrixAt(i, _zeroMat);
      }
    }
    if (this.towerShardInstanced) {
      this.towerShardInstanced.instanceMatrix.needsUpdate = true;
    }
    this.damageFlashSystem.clear();
    if (this.contactShadowSystem) {
      this.contactShadowSystem.clear();
    }
    if (this.renderer) {
      this.renderer.clear();
    }
    this.hadRendered3D = false;
  }

  public triggerHitStop(attackerId?: number, targetId?: number, durationSec = 0.052): void {
    const dur = Math.max(0.02, Math.min(0.08, durationSec));
    if (attackerId !== undefined) {
      const att = this.activeUnits.get(attackerId);
      if (att) {
        att.hitStopTimer = Math.max(att.hitStopTimer || 0, dur);
      }
    }
    if (targetId !== undefined) {
      const tgt = this.activeUnits.get(targetId);
      if (tgt) {
        tgt.hitStopTimer = Math.max(tgt.hitStopTimer || 0, dur * 0.9);
        tgt.hitRecoilTimer = Math.max(tgt.hitRecoilTimer || 0, 0.14);
        tgt.hitRecoilYaw = (Math.random() - 0.5) * 0.24;
      }
    }
  }

  public triggerCameraImpulse(strengthX: number, strengthY: number, durationSec = 0.15): void {
    try {
      if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
    } catch {
      // Ignore matchMedia errors
    }
    const maxAmp = 3.2;
    this.cameraImpulseX = THREE.MathUtils.clamp(this.cameraImpulseX + strengthX, -maxAmp, maxAmp);
    this.cameraImpulseY = THREE.MathUtils.clamp(this.cameraImpulseY + strengthY, -maxAmp, maxAmp);
    this.cameraImpulseDuration = Math.max(0.08, Math.min(0.24, durationSec));
    this.cameraImpulseTimer = this.cameraImpulseDuration;
  }

  public triggerLightningStrike(x: number, y: number, isTower = false): void {
    if (!this.scene) return;
    const hitY = (isTower ? 22 : 8) * TAN_PITCH;
    const topY = hitY + 265 * TAN_PITCH;
    const segments = 7;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const py = THREE.MathUtils.lerp(topY, hitY, t);
      const jitterScale = i === 0 || i === segments ? 0 : 14 * (1 - t * 0.3);
      const px = x + (i === 0 || i === segments ? 0 : (Math.random() - 0.5) * 2 * jitterScale);
      const pz = y + (i === 0 || i === segments ? 0 : (Math.random() - 0.5) * jitterScale);
      pts.push(new THREE.Vector3(px, py, pz));
    }

    const group = new THREE.Group();
    const materials: THREE.Material[] = [];
    const geometries: THREE.BufferGeometry[] = [];
    const upAxis = new THREE.Vector3(0, 1, 0);

    const addBoltSegment = (a: THREE.Vector3, b: THREE.Vector3, outerR: number, coreR: number, opacityScale = 1) => {
      const segVec = new THREE.Vector3().subVectors(b, a);
      const segLen = Math.max(0.1, segVec.length());
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);

      const outerGeo = new THREE.CylinderGeometry(outerR, outerR * 0.72, segLen, 5);
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.82 * opacityScale,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const outerMesh = new THREE.Mesh(outerGeo, outerMat);
      outerMesh.position.copy(mid);
      outerMesh.quaternion.setFromUnitVectors(upAxis, segVec.clone().normalize());
      outerMesh.renderOrder = 16;
      group.add(outerMesh);
      geometries.push(outerGeo);
      materials.push(outerMat);

      const coreGeo = new THREE.CylinderGeometry(coreR, coreR * 0.76, segLen, 5);
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.98 * opacityScale,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.position.copy(mid);
      coreMesh.quaternion.copy(outerMesh.quaternion);
      coreMesh.renderOrder = 17;
      group.add(coreMesh);
      geometries.push(coreGeo);
      materials.push(coreMat);
    };

    for (let i = 0; i < pts.length - 1; i++) {
      addBoltSegment(pts[i], pts[i + 1], 2.3, 0.95, 1.0);
    }

    // 2 forked branching sub-bolts splitting off mid-air
    const branchIndices = [2, 4];
    for (let bi = 0; bi < branchIndices.length; bi++) {
      const anchor = pts[branchIndices[bi]];
      if (!anchor) continue;
      let prev = anchor.clone();
      const dirSign = bi === 0 ? 1 : -1;
      for (let s = 1; s <= 3; s++) {
        const next = new THREE.Vector3(
          prev.x + dirSign * (8 + Math.random() * 10),
          Math.max(hitY * 0.7, prev.y - (26 + Math.random() * 14)),
          prev.z + (Math.random() - 0.5) * 14
        );
        addBoltSegment(prev, next, 1.05, 0.42, 0.82);
        prev = next;
      }
    }

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const flash = new THREE.Mesh(this.arcaneCoreGeo, flashMat);
    flash.position.set(x, hitY, y);
    flash.scale.setScalar(13.5);
    flash.renderOrder = 16;
    group.add(flash);
    materials.push(flashMat);

    this.scene.add(group);
    this.activeLightningBolts.push({
      group,
      materials,
      geometries,
      elapsed: 0,
      duration: 0.34
    });

    // Storm sky pooled PointLight illumination + shockwave ground ring (zero shader recompiles)
    this._flashTempPointLight(0x7dd3fc, 3.6, 155, 1.35, x, hitY + 24, y, 0.22);
    this._spawnJuiceRing(x, 0.08, y, 6, isTower ? 54 : 40, 0x38bdf8, 0.92, 0.32);
    this._spawnJuiceRing(x, 0.09, y, 3, isTower ? 36 : 26, 0xe0f2fe, 0.85, 0.22);

    for (let i = 0; i < 14; i++) {
      if (this.arcaneParticles.length >= 180) break;
      const ang = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.4;
      const spd = 30 + Math.random() * 48;
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffffff : i % 3 === 1 ? 0x7dd3fc : 0x38bdf8,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
      const s = 0.95 + Math.random() * 0.95;
      mesh.position.set(x, hitY, y);
      mesh.scale.setScalar(s);
      mesh.renderOrder = 16;
      this.scene.add(mesh);
      this.arcaneParticles.push({
        mesh,
        mat,
        vx: Math.cos(ang) * spd,
        vy: 16 + Math.random() * 28,
        vz: Math.sin(ang) * spd,
        life: 0.24 + Math.random() * 0.12,
        maxLife: 0.36,
        baseScale: s
      });
    }
  }

  public triggerArcaneImpact(
    x: number,
    y: number,
    team: 'blue' | 'red',
    targetIsAir: boolean = false
  ): void {
    if (!this.scene) return;
    const baseY3d = (targetIsAir ? 26 : 10) * TAN_PITCH;

    const ringMat = new THREE.MeshBasicMaterial({
      color: team === 'blue' ? 0xe879f9 : 0xf43f5e,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(this.arcaneRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, Math.max(1.5, baseY3d * 0.35), y);
    ring.renderOrder = 14;
    this.scene.add(ring);

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xf5d0fe,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const flash = new THREE.Mesh(this.arcaneCoreGeo, flashMat);
    flash.position.set(x, baseY3d, y);
    flash.renderOrder = 15;
    this.scene.add(flash);

    this.arcaneImpactBursts.push({
      ring,
      ringMat,
      flash,
      flashMat,
      elapsed: 0,
      duration: 0.34,
      baseScale: ARCANE_IMPACT_BASE_SCALE
    });

    // Secondary electric-cyan arcane ring for unmistakable violet/blue sorcery impact
    const cyanRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const cyanRing = new THREE.Mesh(this.arcaneRingGeo, cyanRingMat);
    cyanRing.rotation.set(-Math.PI * 0.36, 0.35, 0.2);
    cyanRing.position.set(x, Math.max(2.0, baseY3d * 0.55), y);
    cyanRing.renderOrder = 15;
    this.scene.add(cyanRing);
    this.arcaneImpactBursts.push({
      ring: cyanRing,
      ringMat: cyanRingMat,
      flash: cyanRing,
      flashMat: cyanRingMat,
      elapsed: 0,
      duration: 0.28,
      baseScale: ARCANE_IMPACT_BASE_SCALE * 0.78
    });

    const palette =
      team === 'blue'
        ? [0xe879f9, 0xa855f7, 0x38bdf8, 0xf5d0fe]
        : [0xf472b6, 0xd946ef, 0xa855f7, 0x7dd3fc];

    for (let i = 0; i < 14; i++) {
      if (this.arcaneParticles.length >= 140) break;
      const ang = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.35;
      const spd = 22 + Math.random() * 34;
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
      const s = 1.12 + Math.random() * 1.26;
      mesh.position.set(x, baseY3d, y);
      mesh.scale.setScalar(s);
      mesh.renderOrder = 15;
      this.scene.add(mesh);
      this.arcaneParticles.push({
        mesh,
        mat,
        vx: Math.cos(ang) * spd,
        vy: 10 + Math.random() * 24,
        vz: Math.sin(ang) * spd,
        life: 0.28 + Math.random() * 0.14,
        maxLife: 0.42,
        baseScale: s
      });
    }
  }

  private _buildSkeletalHandGroup(
    scale: number,
    boneMat: THREE.Material,
    disposeGeos: THREE.BufferGeometry[]
  ): { pivot: THREE.Group; fingers: THREE.Mesh[] } {
    const pivot = new THREE.Group();
    const armGeo = new THREE.CylinderGeometry(1.1 * scale, 1.45 * scale, 9.0 * scale, 6);
    const palmGeo = new THREE.BoxGeometry(3.4 * scale, 2.8 * scale, 1.5 * scale);
    const fingerGeo = new THREE.BoxGeometry(0.62 * scale, 4.4 * scale, 0.72 * scale);
    fingerGeo.translate(0, 2.0 * scale, 0);
    disposeGeos.push(armGeo, palmGeo, fingerGeo);

    const arm = new THREE.Mesh(armGeo, boneMat);
    arm.position.y = 4.2 * scale;
    const palm = new THREE.Mesh(palmGeo, boneMat);
    palm.position.y = 9.2 * scale;
    pivot.add(arm, palm);

    const fingers: THREE.Mesh[] = [];
    for (let f = 0; f < 4; f++) {
      const fx = (-1.15 + f * 0.77) * scale;
      const finger = new THREE.Mesh(fingerGeo, boneMat);
      finger.position.set(fx, 10.4 * scale, 0.1 * scale);
      finger.rotation.x = 0.28;
      finger.rotation.z = (f - 1.5) * -0.14;
      pivot.add(finger);
      fingers.push(finger);
    }
    return { pivot, fingers };
  }

  public triggerFireDemonSlam(
    x: number,
    y: number,
    attackerX: number,
    attackerY: number,
    angle: number,
    radius: number = 42
  ): void {
    if (!this.scene) return;
    const r = Math.max(26, radius);
    const group = new THREE.Group();
    const disposeGeos: THREE.BufferGeometry[] = [];
    const disposeMats: THREE.Material[] = [];

    // Wide sweeping crescent flame trail (Corte Devastador) instead of a simple flat ground circle
    const arcGeo = new THREE.RingGeometry(r * 0.42, r * 1.18, 24, 1, -Math.PI * 0.70, Math.PI * 1.40);
    arcGeo.rotateX(-Math.PI / 2);
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xff5a00,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    arcMesh.position.set(attackerX, 7.2, attackerY);
    arcMesh.rotation.y = -angle;
    arcMesh.renderOrder = 15;

    // Sharp incandescent yellow inner leading edge following the blade arc
    const ringGeo = new THREE.RingGeometry(r * 0.80, r * 1.06, 24, 1, -Math.PI * 0.64, Math.PI * 1.28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(attackerX, 8.6, attackerY);
    ringMesh.rotation.y = -angle;
    ringMesh.renderOrder = 16;

    const flashGeo = new THREE.SphereGeometry(r * 0.24, 10, 10);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const flashMesh = new THREE.Mesh(flashGeo, flashMat);
    flashMesh.position.set(x, 7.0, y);
    flashMesh.renderOrder = 16;

    disposeGeos.push(arcGeo, ringGeo, flashGeo);
    disposeMats.push(arcMat, ringMat, flashMat);
    group.add(arcMesh, ringMesh, flashMesh);
    this.scene.add(group);
    this.activeInfernalArcs.push({
      group,
      arcMat,
      ringMat,
      flashMat,
      arcMesh,
      ringMesh,
      flashMesh,
      elapsed: 0,
      duration: 0.38,
      radius: r,
      disposeGeos,
      disposeMats
    });

    this._flashTempPointLight(0xff5a00, 3.4, 140, 1.3, x, 16, y, 0.32);

    const fireColors = [0xff5a00, 0xff8c00, 0xfef08a, 0xdc2626];
    for (let i = 0; i < 16; i++) {
      if (this.arcaneParticles.length >= 150) break;
      const spread = (Math.random() - 0.5) * 1.9;
      const ang = angle + spread;
      const spd = 28 + Math.random() * 56;
      const mat = new THREE.MeshBasicMaterial({
        color: fireColors[i % fireColors.length],
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
      const s = 0.9 + Math.random() * 1.25;
      mesh.position.set(x, 5.5, y);
      mesh.scale.setScalar(s);
      mesh.renderOrder = 15;
      this.scene.add(mesh);
      this.arcaneParticles.push({
        mesh,
        mat,
        vx: Math.cos(ang) * spd,
        vy: 16 + Math.random() * 30,
        vz: Math.sin(ang) * spd,
        life: 0.28 + Math.random() * 0.24,
        maxLife: 0.52,
        baseScale: s
      });
    }
  }

  private _spawnValkyrieSpinSpark(
    wx: number,
    wy: number,
    wz: number,
    tx: number,
    tz: number
  ): void {
    if (!this.scene || this.arcaneParticles.length >= 165) return;
    const palette = [0xfef08a, 0xfbbf24, 0xff7b00, 0xf59e0b];
    const col = palette[(Math.random() * palette.length) | 0];
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
    const s = 0.55 + Math.random() * 0.45;
    mesh.position.set(
      wx + (Math.random() - 0.5) * 3.0,
      wy + (Math.random() - 0.5) * 3.5,
      wz + (Math.random() - 0.5) * 3.0
    );
    mesh.scale.setScalar(s);
    mesh.renderOrder = 19;
    this.scene.add(mesh);
    const spd = 42 + Math.random() * 48;
    this.arcaneParticles.push({
      mesh,
      mat,
      vx: tx * spd + (Math.random() - 0.5) * 20,
      vy: 10 + Math.random() * 24,
      vz: tz * spd + (Math.random() - 0.5) * 20,
      life: 0.16 + Math.random() * 0.14,
      maxLife: 0.30,
      baseScale: s
    });
  }

  public triggerValkyrieSpinVfx(
    x: number,
    y: number,
    angle: number = 0,
    radiusPx: number = 42,
    _team: 'blue' | 'red' = 'blue'
  ): void {
    if (!this.scene) return;
    const group = new THREE.Group();
    const disposeGeos: THREE.BufferGeometry[] = [];
    const disposeMats: THREE.Material[] = [];

    const r = Math.max(28, radiusPx);
    // Warm orange-gold 3D crescent slash arcs at blade cleave height (no flat white ground circle)
    const outerGeo = new THREE.RingGeometry(r * 0.58, r * 1.06, 28, 1, 0, Math.PI * 1.42);
    outerGeo.rotateX(-Math.PI / 2);
    const outerArcMat = new THREE.MeshBasicMaterial({
      color: 0xff6b00,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const outerArcMesh = new THREE.Mesh(outerGeo, outerArcMat);
    outerArcMesh.position.y = 21.5;
    outerArcMesh.rotation.x = 0.08;
    outerArcMesh.renderOrder = 17;

    const innerGeo = new THREE.RingGeometry(r * 0.72, r * 1.02, 24, 1, Math.PI * 0.18, Math.PI * 1.15);
    innerGeo.rotateX(-Math.PI / 2);
    const innerArcMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const innerArcMesh = new THREE.Mesh(innerGeo, innerArcMat);
    innerArcMesh.position.y = 22.8;
    innerArcMesh.rotation.x = -0.06;
    innerArcMesh.renderOrder = 18;

    const crestGeo = new THREE.RingGeometry(r * 0.88, r * 1.06, 24, 1, Math.PI * 0.35, Math.PI * 0.85);
    crestGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const ringMesh = new THREE.Mesh(crestGeo, ringMat);
    ringMesh.position.y = 24.0;
    ringMesh.renderOrder = 19;

    disposeGeos.push(outerGeo, innerGeo, crestGeo);
    disposeMats.push(outerArcMat, innerArcMat, ringMat);

    const baseRotY = -angle;
    group.position.set(x, 0, y);
    group.rotation.y = baseRotY;
    group.add(outerArcMesh, innerArcMesh, ringMesh);
    this.scene.add(group);

    this.activeValkyrieSpins.push({
      group,
      outerArcMat,
      innerArcMat,
      ringMat,
      outerArcMesh,
      innerArcMesh,
      ringMesh,
      baseRotY,
      elapsed: 0,
      duration: 0.28,
      disposeGeos,
      disposeMats
    });

    this._flashTempPointLight(0xff9e00, 2.5, 105, 1.15, x, 24, y, 0.22);

    // Warm orange, gold, and yellow spark motes flying tangentially from the cleave rim
    const sparkCount = 14;
    const sparkPalette = [0xfef08a, 0xfbbf24, 0xff7b00];
    for (let i = 0; i < sparkCount; i++) {
      if (this.arcaneParticles.length >= 165) break;
      const ang = angle + (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.24;
      const rimR = r * (0.64 + Math.random() * 0.26);
      const spd = 52 + Math.random() * 54;
      const mat = new THREE.MeshBasicMaterial({
        color: sparkPalette[i % sparkPalette.length],
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
      const s = 0.48 + Math.random() * 0.42;
      mesh.position.set(x + Math.cos(ang) * rimR, 18 + Math.random() * 8, y + Math.sin(ang) * rimR);
      mesh.scale.setScalar(s);
      mesh.renderOrder = 19;
      this.scene.add(mesh);
      this.arcaneParticles.push({
        mesh,
        mat,
        vx: Math.cos(ang) * spd - Math.sin(ang) * 24,
        vy: 14 + Math.random() * 24,
        vz: Math.sin(ang) * spd + Math.cos(ang) * 24,
        life: 0.18 + Math.random() * 0.14,
        maxLife: 0.32,
        baseScale: s
      });
    }
  }

  public triggerInfernalRuptureWave(
    x: number,
    y: number,
    angle: number,
    range: number = 132,
    width: number = 48
  ): void {
    if (!this.scene) return;
    const group = new THREE.Group();
    const disposeGeos: THREE.BufferGeometry[] = [];
    const disposeMats: THREE.Material[] = [];

    const waveGroup = new THREE.Group();
    waveGroup.position.set(x, 0, y);
    waveGroup.rotation.y = -angle;

    // Towering crescent front of fire sweeping forward
    const outerGeo = new THREE.CylinderGeometry(width * 0.62, width * 0.72, 26, 14, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
    outerGeo.rotateZ(Math.PI * 0.08);
    outerGeo.rotateY(Math.PI * 0.5);
    const outerWaveMat = new THREE.MeshBasicMaterial({
      color: 0xff4500,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerWaveMat);
    outerMesh.position.y = 13;
    outerMesh.renderOrder = 16;

    const innerGeo = new THREE.CylinderGeometry(width * 0.48, width * 0.58, 18, 12, 1, true, -Math.PI * 0.36, Math.PI * 0.72);
    innerGeo.rotateY(Math.PI * 0.5);
    const innerWaveMat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerWaveMat);
    innerMesh.position.set(3, 11, 0);
    innerMesh.renderOrder = 17;

    // Ground-skimming crescent shock edge leading the eruption
    const crestGeo = new THREE.RingGeometry(width * 0.32, width * 0.78, 18, 1, -Math.PI * 0.45, Math.PI * 0.90);
    crestGeo.rotateX(-Math.PI / 2);
    const crestMat = new THREE.MeshBasicMaterial({
      color: 0xff8c00,
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const crestMesh = new THREE.Mesh(crestGeo, crestMat);
    crestMesh.position.y = 3.2;
    crestMesh.renderOrder = 15;

    disposeGeos.push(outerGeo, innerGeo, crestGeo);
    disposeMats.push(outerWaveMat, innerWaveMat, crestMat);
    waveGroup.add(outerMesh, innerMesh, crestMesh);
    group.add(waveGroup);
    this.scene.add(group);

    this.activeInfernalWaves.push({
      group,
      waveGroup,
      outerWaveMat,
      innerWaveMat,
      crestMat,
      startX: x,
      startY: y,
      dirX: Math.cos(angle),
      dirY: Math.sin(angle),
      angle,
      range: Math.max(70, range),
      width: Math.max(28, width),
      elapsed: 0,
      duration: 0.85,
      lastCrackIdx: -1,
      cracks: [],
      emberAccum: 0,
      disposeGeos,
      disposeMats
    });

    this._flashTempPointLight(0xff4d00, 4.6, 175, 1.2, x, 18, y, 0.45);
  }

  public triggerVictoryCrown3D(
    team: 'blue' | 'red' = 'blue',
    durationSec = 2.05,
    targetNormX?: number,
    targetNormY?: number
  ): void {
    if (!this.crownOverlayScene) {
      this.crownOverlayScene = new THREE.Scene();
      this.crownOverlayCamera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
      this.crownOverlayCamera.position.set(0, 0.45, 7.6);
      this.crownOverlayCamera.lookAt(0, 0.12, 0);

      const hemi = new THREE.HemisphereLight(0xfffbeb, 0x45351b, 1.55);
      const key = new THREE.DirectionalLight(0xffffff, 2.35);
      key.position.set(2.5, 4.2, 5.4);
      const warmRim = new THREE.DirectionalLight(0xffd93d, 1.45);
      warmRim.position.set(-3.0, 2.2, -2.5);
      this.crownOverlayScene.add(hemi, key, warmRim);
    }
    if (!this.crownOverlayBlue) {
      this.crownOverlayBlue = createVictoryCrown3D('blue');
      this.crownOverlayBlue.group.visible = false;
      this.crownOverlayScene.add(this.crownOverlayBlue.group);
    }
    if (!this.crownOverlayRed) {
      this.crownOverlayRed = createVictoryCrown3D('red');
      this.crownOverlayRed.group.visible = false;
      this.crownOverlayScene.add(this.crownOverlayRed.group);
    }
    this.crownAnimTeam = team === 'red' ? 'red' : 'blue';
    this.crownAnimElapsed = 0;
    this.crownAnimDuration = Math.max(0.75, durationSec);
    this.crownAnimTargetNormX = typeof targetNormX === 'number' && Number.isFinite(targetNormX)
      ? targetNormX
      : (this.crownAnimTeam === 'red' ? -0.42 : 0.42);
    this.crownAnimTargetNormY = typeof targetNormY === 'number' && Number.isFinite(targetNormY)
      ? targetNormY
      : 0.88;
    this.crownAnimActive = true;
    this.crownOverlayBlue.group.visible = this.crownAnimTeam === 'blue';
    this.crownOverlayRed.group.visible = this.crownAnimTeam === 'red';
  }

  public triggerElixirExtraction(x: number, y: number): void {
    if (!this.scene) return;
    if (!this.sharedElixirCrystalGeo) {
      this.sharedElixirCrystalGeo = new THREE.OctahedronGeometry(4.2, 0);
    }
    if (!this.sharedElixirCrackGeo) {
      this.sharedElixirCrackGeo = new THREE.PlaneGeometry(24, 5.5);
      this.sharedElixirCrackGeo.rotateX(-Math.PI / 2);
    }

    const group = new THREE.Group();
    group.position.set(x, 0, y);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xf0abfc,
      emissive: 0xa855f7,
      emissiveIntensity: 1.45,
      metalness: 0.22,
      roughness: 0.16,
      transparent: true,
      opacity: 0.96
    });
    const crackMat = new THREE.MeshBasicMaterial({
      color: 0xd946ef,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    // Crossed glowing ground fissure cracks (no generic flat ring!)
    for (let i = 0; i < 3; i++) {
      const cr = new THREE.Mesh(this.sharedElixirCrackGeo, crackMat);
      cr.position.y = 1.6;
      cr.rotation.y = (i / 3) * Math.PI + (Math.random() - 0.5) * 0.25;
      cr.renderOrder = 13;
      group.add(cr);
    }

    // 3D Violet Elixir Crystal Cluster emerging from the fissure
    const crystals: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const cMesh = new THREE.Mesh(this.sharedElixirCrystalGeo, crystalMat);
      const ang = (i / 4) * Math.PI * 2 + 0.35;
      const dist = i === 0 ? 0 : 7.5;
      cMesh.position.set(Math.cos(ang) * dist, 1.5, Math.sin(ang) * dist);
      cMesh.scale.set(0.65, i === 0 ? 1.85 : 1.15, 0.65);
      cMesh.rotation.set((Math.random() - 0.5) * 0.4, ang, (Math.random() - 0.5) * 0.4);
      cMesh.renderOrder = 15;
      group.add(cMesh);
      crystals.push(cMesh);
    }

    this.scene.add(group);
    this.activeElixirExtractions.push({
      group,
      crystals,
      crystalMat,
      crackMat,
      elapsed: 0,
      duration: 0.95
    });

    // Brief violet crystal sparkle burst (no dynamic lights, capped particle pool)
    for (let i = 0; i < 10; i++) {
      if (this.arcaneParticles.length >= 145) break;
      const ang = (Math.PI * 2 * i) / 10 + Math.random() * 0.3;
      const spd = 16 + Math.random() * 28;
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xf5d0fe : 0xc026d3,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
      const s = 0.72 + Math.random() * 0.65;
      mesh.position.set(x, 4.0, y);
      mesh.scale.setScalar(s);
      mesh.renderOrder = 16;
      this.scene.add(mesh);
      this.arcaneParticles.push({
        mesh,
        mat,
        vx: Math.cos(ang) * spd,
        vy: 18 + Math.random() * 28,
        vz: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.60,
        baseScale: s
      });
    }
  }

  public triggerNecromancerHandAttack(
    x: number,
    y: number,
    radius: number = 28,
    _team: 'blue' | 'red' = 'blue',
    variant: 'hands' | 'curse' = 'hands'
  ): void {
    if (!this.scene) return;
    const r = Math.max(18, radius);
    const group = new THREE.Group();
    group.position.set(x, 0, y);
    const disposeGeos: THREE.BufferGeometry[] = [];
    const disposeMats: THREE.Material[] = [];

    const crackGeo = new THREE.CircleGeometry(r * 0.85, 16);
    crackGeo.rotateX(-Math.PI / 2);
    const crackMat = new THREE.MeshBasicMaterial({
      color: 0x160a24,
      transparent: true,
      opacity: 0.78,
      depthWrite: false
    });
    const crackMesh = new THREE.Mesh(crackGeo, crackMat);
    crackMesh.position.y = 0.6;
    crackMesh.renderOrder = 12;

    const ringGeo = new THREE.RingGeometry(r * 0.62, r * 0.92, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: variant === 'curse' ? 0x9333ea : 0xa855f7,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 1.4;
    ringMesh.renderOrder = 13;

    const mistGeo = new THREE.RingGeometry(r * 0.18, r * 0.78, 12);
    mistGeo.rotateX(-Math.PI / 2);
    const mistMat = new THREE.MeshBasicMaterial({
      color: variant === 'curse' ? 0x6b21a8 : 0x581c87,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const mistMesh = new THREE.Mesh(mistGeo, mistMat);
    mistMesh.position.y = 2.0;
    mistMesh.renderOrder = 14;

    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3d1,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.35,
      roughness: 0.68,
      metalness: 0.1
    });

    disposeGeos.push(crackGeo, ringGeo, mistGeo);
    disposeMats.push(crackMat, ringMat, mistMat, boneMat);
    group.add(crackMesh, ringMesh, mistMesh);

    const handCount = variant === 'curse' ? 6 : 5;
    const hands: Array<{ pivot: THREE.Group; fingers: THREE.Mesh[]; delay: number; baseRotY: number; reach: number }> = [];
    for (let i = 0; i < handCount; i++) {
      const ang = (Math.PI * 2 * i) / handCount + (Math.random() - 0.5) * 0.35;
      const dist = r * (0.28 + Math.random() * 0.36);
      const scale = 0.78 + Math.random() * 0.45;
      const built = this._buildSkeletalHandGroup(scale, boneMat, disposeGeos);
      built.pivot.position.set(Math.cos(ang) * dist, -10, Math.sin(ang) * dist);
      const baseRotY = -ang + Math.PI * 0.5;
      built.pivot.rotation.y = baseRotY;
      built.pivot.rotation.z = (Math.random() - 0.5) * 0.22;
      group.add(built.pivot);
      hands.push({
        pivot: built.pivot,
        fingers: built.fingers,
        delay: i * 0.045,
        baseRotY,
        reach: 12.5 + Math.random() * 4.5
      });
    }

    this.scene.add(group);
    this.activeSkeletalHands.push({
      group,
      hands,
      crackMat,
      mistMat,
      mistMesh,
      ringMat,
      ringMesh,
      elapsed: 0,
      duration: variant === 'curse' ? 0.92 : 0.76,
      isSummon: false,
      variant,
      disposeGeos,
      disposeMats
    });

    const palette = [0xa855f7, 0x7e22ce, 0x3b0764, 0xd8b4fe];
    for (let i = 0; i < 10; i++) {
      if (this.arcaneParticles.length >= 140) break;
      const ang = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.4;
      const spd = 12 + Math.random() * 24;
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0.88,
        blending: i % 3 === 2 ? THREE.NormalBlending : THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
      const s = 1.0 + Math.random() * 1.25;
      mesh.position.set(x + Math.cos(ang) * 5, 3.0, y + Math.sin(ang) * 5);
      mesh.scale.setScalar(s);
      mesh.renderOrder = 15;
      this.scene.add(mesh);
      this.arcaneParticles.push({
        mesh,
        mat,
        vx: Math.cos(ang) * spd,
        vy: 14 + Math.random() * 22,
        vz: Math.sin(ang) * spd,
        life: 0.34 + Math.random() * 0.24,
        maxLife: 0.58,
        baseScale: s
      });
    }
  }

  public triggerNecromancerSummon(
    x: number,
    y: number,
    _team: 'blue' | 'red' = 'blue',
    summonPoints?: Array<{ x: number; y: number }>
  ): void {
    if (!this.scene) return;
    const pts = summonPoints && summonPoints.length > 0 ? summonPoints : [{ x: x - 18, y }, { x, y: y + 12 }, { x: x + 18, y }];
    for (const pt of pts) {
      const r = 16;
      const group = new THREE.Group();
      group.position.set(pt.x, 0, pt.y);
      const disposeGeos: THREE.BufferGeometry[] = [];
      const disposeMats: THREE.Material[] = [];

      const crackGeo = new THREE.CircleGeometry(r * 0.95, 14);
      crackGeo.rotateX(-Math.PI / 2);
      const crackMat = new THREE.MeshBasicMaterial({
        color: 0x12091f,
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      });
      const crackMesh = new THREE.Mesh(crackGeo, crackMat);
      crackMesh.position.y = 0.7;
      crackMesh.renderOrder = 12;

      const ringGeo = new THREE.RingGeometry(r * 0.58, r * 0.92, 18);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.y = 1.6;
      ringMesh.renderOrder = 13;

      const mistGeo = new THREE.RingGeometry(r * 0.2, r * 0.85, 10);
      mistGeo.rotateX(-Math.PI / 2);
      const mistMat = new THREE.MeshBasicMaterial({
        color: 0x7e22ce,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mistMesh = new THREE.Mesh(mistGeo, mistMat);
      mistMesh.position.y = 2.2;
      mistMesh.renderOrder = 13;

      const boneMat = new THREE.MeshStandardMaterial({
        color: 0xe7e5e4,
        emissive: 0x6d28d9,
        emissiveIntensity: 0.42,
        roughness: 0.62,
        metalness: 0.1
      });

      disposeGeos.push(crackGeo, ringGeo, mistGeo);
      disposeMats.push(crackMat, ringMat, mistMat, boneMat);
      group.add(crackMesh, ringMesh, mistMesh);

      const hands: Array<{ pivot: THREE.Group; fingers: THREE.Mesh[]; delay: number; baseRotY: number; reach: number }> = [];
      for (let i = 0; i < 3; i++) {
        const ang = (Math.PI * 2 * i) / 3 + Math.random() * 0.5;
        const dist = 7.5 + Math.random() * 3.5;
        const built = this._buildSkeletalHandGroup(0.92, boneMat, disposeGeos);
        built.pivot.position.set(Math.cos(ang) * dist, -10, Math.sin(ang) * dist);
        const baseRotY = -ang + Math.PI * 0.5;
        built.pivot.rotation.y = baseRotY;
        group.add(built.pivot);
        hands.push({
          pivot: built.pivot,
          fingers: built.fingers,
          delay: i * 0.06,
          baseRotY,
          reach: 14.0
        });
      }

      this.scene.add(group);
      this.activeSkeletalHands.push({
        group,
        hands,
        crackMat,
        mistMat,
        mistMesh,
        ringMat,
        ringMesh,
        elapsed: 0,
        duration: 0.95,
        isSummon: true,
        variant: 'hands',
        disposeGeos,
        disposeMats
      });
    }
    this._flashTempPointLight(0x9333ea, 2.6, 110, 1.35, x, 12, y, 0.45);
  }

  public triggerArcaneNova(
    x: number,
    y: number,
    radius: number = 68,
    _team: 'blue' | 'red' = 'blue'
  ): void {
    if (!this.scene) return;
    const baseY3d = 6;
    const violetMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const violetRing = new THREE.Mesh(this.arcaneRingGeo, violetMat);
    violetRing.rotation.x = -Math.PI / 2;
    violetRing.position.set(x, 2.2, y);
    violetRing.renderOrder = 14;
    this.scene.add(violetRing);

    const cyanMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const cyanRing = new THREE.Mesh(this.arcaneRingGeo, cyanMat);
    cyanRing.rotation.x = -Math.PI / 2;
    cyanRing.position.set(x, 4.0, y);
    cyanRing.renderOrder = 15;
    this.scene.add(cyanRing);

    this.arcaneImpactBursts.push({
      ring: violetRing,
      ringMat: violetMat,
      flash: cyanRing,
      flashMat: cyanMat,
      elapsed: 0,
      duration: 0.42,
      baseScale: radius * 0.95
    });
    this._flashTempPointLight(0xa855f7, 3.0, 140, 1.3, x, 14, y, 0.35);

    const palette = [0xc084fc, 0x38bdf8, 0xe879f9, 0x7dd3fc];
    for (let i = 0; i < 18; i++) {
      if (this.arcaneParticles.length >= 140) break;
      const ang = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.25;
      const spd = 28 + Math.random() * 44;
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
      const s = 1.2 + Math.random() * 1.4;
      mesh.position.set(x, baseY3d, y);
      mesh.scale.setScalar(s);
      mesh.renderOrder = 15;
      this.scene.add(mesh);
      this.arcaneParticles.push({
        mesh,
        mat,
        vx: Math.cos(ang) * spd,
        vy: 12 + Math.random() * 26,
        vz: Math.sin(ang) * spd,
        life: 0.32 + Math.random() * 0.16,
        maxLife: 0.48,
        baseScale: s
      });
    }
  }

  public triggerBoltImpact(
    x: number,
    y: number,
    _team: 'blue' | 'red',
    targetIsAir: boolean = false
  ): void {
    if (!this.scene) return;
    const baseY3d = (targetIsAir ? 26 : 9.5) * TAN_PITCH;
    const palette = [0xffffff, 0xfef08a, 0xfde68a];
    for (let i = 0; i < 6; i++) {
      if (this.arcaneParticles.length >= 140) break;
      const ang = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.45;
      const spd = 16 + Math.random() * 26;
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
      const s = 0.65 + Math.random() * 0.55;
      mesh.position.set(x, baseY3d, y);
      mesh.scale.setScalar(s);
      mesh.renderOrder = 15;
      this.scene.add(mesh);
      this.arcaneParticles.push({
        mesh,
        mat,
        vx: Math.cos(ang) * spd,
        vy: 8 + Math.random() * 16,
        vz: Math.sin(ang) * spd,
        life: 0.16 + Math.random() * 0.08,
        maxLife: 0.24,
        baseScale: s
      });
    }
  }

  public triggerHealImpact(
    x: number,
    y: number,
    targetIsAir: boolean = false,
    targetId?: number
  ): void {
    if (!this.scene) return;
    const baseY3d = (targetIsAir ? 26 : 14) * TAN_PITCH;

    // 1. Soft emerald heal flash on the healed ally unit
    if (targetId !== undefined) {
      const targetEntry = this.activeUnits.get(targetId);
      if (targetEntry) {
        // Refresh duration cleanly without ever accumulating intensity
        targetEntry.healFlashTimer = HEAL_FLASH_DURATION;
      }
    }

    // 2. Green expanding healing wave rings around unit base
    this._spawnJuiceRing(x, 0.08, y, 4, 24, 0x4ade80, 0.88, 0.38);
    this._spawnJuiceRing(x, 0.10, y, 2, 16, 0x86efac, 0.75, 0.28);

    // 3. Crisp floating healing green + warm gold sigil above the healed ally
    const sigilGroup = new THREE.Group();
    sigilGroup.position.set(x, baseY3d + 10, y);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(this.healSigilRingGeo, ringMat);
    ring.rotation.x = -Math.PI * 0.35;
    ring.renderOrder = 16;

    const crossMat = new THREE.MeshBasicMaterial({
      color: 0x86efac,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const crossV = new THREE.Mesh(this.healSigilCrossVGeo, crossMat);
    const crossH = new THREE.Mesh(this.healSigilCrossHGeo, crossMat);
    crossV.rotation.x = -Math.PI * 0.22;
    crossH.rotation.x = -Math.PI * 0.22;
    crossV.renderOrder = 17;
    crossH.renderOrder = 17;

    sigilGroup.add(ring, crossV, crossH);
    this.scene.add(sigilGroup);
    this.activeHealSigils.push({
      group: sigilGroup,
      ringMat,
      crossMat,
      baseY3d: baseY3d + 10,
      elapsed: 0,
      duration: 0.58
    });

    // 4. Ascending healing green, mint-ivory, and warm gold particles around the healed ally
    const palette = [0x4ade80, 0x22c55e, 0xbbf7d0, 0xfde68a];
    for (let i = 0; i < 10; i++) {
      if (this.arcaneParticles.length >= 175) break;
      const ang = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.35;
      const rad = 3.2 + Math.random() * 4.8;
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0.84,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
      const s = 0.58 + Math.random() * 0.42;
      mesh.position.set(
        x + Math.cos(ang) * rad,
        baseY3d * 0.42 + Math.random() * 4,
        y + Math.sin(ang) * rad
      );
      mesh.scale.setScalar(s);
      mesh.renderOrder = 15;
      this.scene.add(mesh);
      this.arcaneParticles.push({
        mesh,
        mat,
        vx: Math.cos(ang) * 4.5,
        vy: 15 + Math.random() * 11,
        vz: Math.sin(ang) * 4.5,
        gravity: -4,
        life: 0.38 + Math.random() * 0.14,
        maxLife: 0.52,
        baseScale: s
      });
    }
  }

  private _spawnHealTrailParticle(
    x: number,
    y3d: number,
    z: number,
    scale: number
  ): void {
    if (!this.scene || this.arcaneParticles.length >= 140) return;
    const mat = new THREE.MeshBasicMaterial({
      color: Math.random() < 0.55 ? 0x4ade80 : 0xbbf7d0,
      transparent: true,
      opacity: 0.74,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
    mesh.position.set(
      x + (Math.random() - 0.5) * 1.6,
      y3d + (Math.random() - 0.5) * 1.6,
      z + (Math.random() - 0.5) * 1.6
    );
    const s = scale * (0.36 + Math.random() * 0.30);
    mesh.scale.setScalar(s);
    mesh.renderOrder = 14;
    this.scene.add(mesh);
    this.arcaneParticles.push({
      mesh,
      mat,
      vx: (Math.random() - 0.5) * 4,
      vy: 4 + Math.random() * 6,
      vz: (Math.random() - 0.5) * 4,
      life: 0.18 + Math.random() * 0.08,
      maxLife: 0.26,
      baseScale: s
    });
  }

  private _spawnArcaneTrailParticle(
    x: number,
    y3d: number,
    z: number,
    team: 'blue' | 'red',
    scale: number
  ): void {
    if (!this.scene || this.arcaneParticles.length >= 140) return;
    const col =
      Math.random() < 0.5
        ? (team === 'blue' ? 0xd946ef : 0xf43f5e)
        : 0xa855f7;
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
    mesh.position.set(
      x + (Math.random() - 0.5) * 2.4,
      y3d + (Math.random() - 0.5) * 2.4,
      z + (Math.random() - 0.5) * 2.4
    );
    const s = scale * (0.45 + Math.random() * 0.45);
    mesh.scale.setScalar(s);
    mesh.renderOrder = 14;
    this.scene.add(mesh);
    this.arcaneParticles.push({
      mesh,
      mat,
      vx: (Math.random() - 0.5) * 8,
      vy: 5 + Math.random() * 10,
      vz: (Math.random() - 0.5) * 8,
      life: 0.20 + Math.random() * 0.10,
      maxLife: 0.30,
      baseScale: s
    });
  }

  public triggerDragonLightningImpact(
    x: number,
    y: number,
    _team: 'blue' | 'red',
    targetIsAir: boolean = false
  ): void {
    if (!this.scene) return;
    const baseY3d = (targetIsAir ? 36 : 11) * TAN_PITCH;

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(this.arcaneRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, Math.max(2.0, baseY3d * 0.4), y);
    ring.renderOrder = 15;
    this.scene.add(ring);

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const flash = new THREE.Mesh(this.arcaneCoreGeo, flashMat);
    flash.position.set(x, baseY3d, y);
    flash.renderOrder = 16;
    this.scene.add(flash);

    this.arcaneImpactBursts.push({
      ring,
      ringMat,
      flash,
      flashMat,
      elapsed: 0,
      duration: 0.28,
      baseScale: DRAGON_FIRE_IMPACT_BASE_SCALE * 0.95
    });

    // Pooled PointLight prevents WebGL shader recompilation freezes when 5 Baby Dragons attack together
    this._flashTempPointLight(0x38bdf8, 3.0, 92, 1.4, x, baseY3d + 4, y, 0.16);

    const electricPalette = [0xffffff, 0x38bdf8, 0x7dd3fc, 0xa855f7];
    for (let i = 0; i < 14; i++) {
      if (this.arcaneParticles.length >= 165) break;
      const ang = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.4;
      const spd = 28 + Math.random() * 44;
      const mat = new THREE.MeshBasicMaterial({
        color: electricPalette[i % electricPalette.length],
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
      const s = 0.85 + Math.random() * 0.95;
      mesh.position.set(x, baseY3d, y);
      mesh.scale.setScalar(s);
      mesh.renderOrder = 16;
      this.scene.add(mesh);
      this.arcaneParticles.push({
        mesh,
        mat,
        vx: Math.cos(ang) * spd,
        vy: 14 + Math.random() * 26,
        vz: Math.sin(ang) * spd,
        life: 0.20 + Math.random() * 0.12,
        maxLife: 0.32,
        baseScale: s
      });
    }
  }

  public triggerFireballImpact(
    x: number,
    y: number,
    team: 'blue' | 'red',
    targetIsAir: boolean = false
  ): void {
    this.triggerDragonLightningImpact(x, y, team, targetIsAir);
  }

  public triggerSpellFireballImpact(x: number, y: number, radiusPx = 55): void {
    if (!this.scene) return;
    const blastScale = Math.max(46, radiusPx * 1.18);

    // 1. Expanding fiery ground shockwave rings
    this._spawnJuiceRing(x, 0.06, y, 7, blastScale, 0xf97316, 0.98, 0.40);
    this._spawnJuiceRing(x, 0.07, y, 4, blastScale * 0.72, 0xfef08a, 0.94, 0.30);

    // 2. Temporary scorched ground crater decal (y = 0.03)
    const craterMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.scorchedCraterTex,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const craterMesh = new THREE.Mesh(this.occluderGeo, craterMat);
    craterMesh.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
    craterMesh.position.set(x, 0.03, y);
    craterMesh.scale.setScalar(blastScale * 0.45);
    craterMesh.renderOrder = 3;
    this.scene.add(craterMesh);
    this.activeScorchedCraters.push({
      mesh: craterMesh,
      mat: craterMat,
      elapsed: 0,
      duration: 3.2,
      targetScale: blastScale * 1.25
    });

    // 3. Rapid expanding shockwave dome + rising vertical fire column
    const domeMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const dome = new THREE.Mesh(this.arcaneCoreGeo, domeMat);
    dome.position.set(x, 3, y);
    dome.scale.setScalar(6);
    dome.renderOrder = 16;
    this.scene.add(dome);

    const columnMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const column = new THREE.Mesh(this.arcaneCoreGeo, columnMat);
    column.position.set(x, 8, y);
    column.scale.set(9, 18, 9);
    column.renderOrder = 17;
    this.scene.add(column);

    this.activeFireballBlasts.push({
      dome,
      domeMat,
      column,
      columnMat,
      elapsed: 0,
      duration: 0.52,
      maxRadius: blastScale * 0.72
    });

    // 4. Brief intense warm blast light (pooled — zero shader recompilation)
    this._flashTempPointLight(0xff6a00, 4.4, 170, 1.2, x, 22, y, 0.36);

    // 5. Ascending fire sparks & billowing dark smoke plume
    const fireColors = [0xfffbeb, 0xfef08a, 0xf97316, 0xdc2626];
    for (let i = 0; i < 22; i++) {
      if (this.arcaneParticles.length >= 195) break;
      const ang = (Math.PI * 2 * i) / 22 + (Math.random() - 0.5) * 0.4;
      const horiz = 18 + Math.random() * 52;
      const mat = new THREE.MeshBasicMaterial({
        color: fireColors[i % fireColors.length],
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
      const s = 1.6 + Math.random() * 1.8;
      mesh.position.set(x + Math.cos(ang) * 4, 4 + Math.random() * 6, y + Math.sin(ang) * 4);
      mesh.scale.setScalar(s);
      mesh.renderOrder = 17;
      this.scene.add(mesh);
      this.arcaneParticles.push({
        mesh,
        mat,
        vx: Math.cos(ang) * horiz,
        vy: 56 + Math.random() * 78,
        vz: Math.sin(ang) * horiz,
        gravity: 32,
        life: 0.42 + Math.random() * 0.24,
        maxLife: 0.66,
        baseScale: s
      });
    }

    let smokeColorDirty = false;
    for (let i = 0; i < 14; i++) {
      const idx = this.magmaSmokeCursor;
      const sm = this.magmaSmokePool[idx];
      this.magmaSmokeCursor = (this.magmaSmokeCursor + 1) % MAX_MAGMA_SMOKE;
      const ang = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.35;
      const spd = 16 + Math.random() * 28;
      sm.active = true;
      sm.x = x + Math.cos(ang) * 6;
      sm.y = 4 + Math.random() * 6;
      sm.z = y + Math.sin(ang) * 6;
      sm.vx = Math.cos(ang) * spd;
      sm.vy = 34 + Math.random() * 34;
      sm.vz = Math.sin(ang) * spd;
      sm.startScale = 4.2 + Math.random() * 2.4;
      sm.endScale = sm.startScale * (2.2 + Math.random() * 0.7);
      sm.elapsed = 0;
      sm.duration = 0.72 + Math.random() * 0.28;
      if (this.magmaSmokeInstanced) {
        this.magmaSmokeInstanced.setColorAt(idx, MAGMA_SMOKE_COLORS[i % MAGMA_SMOKE_COLORS.length]);
        smokeColorDirty = true;
      }
    }
    if (smokeColorDirty && this.magmaSmokeInstanced?.instanceColor) {
      this.magmaSmokeInstanced.instanceColor.needsUpdate = true;
    }
  }

  private _spawnDragonFireTrailParticle(
    x: number,
    y3d: number,
    z: number,
    scale: number
  ): void {
    if (!this.scene || this.arcaneParticles.length >= 165) return;
    const col = Math.random() < 0.35 ? 0xffffff : Math.random() < 0.7 ? 0x38bdf8 : 0xa855f7;
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
    mesh.position.set(
      x + (Math.random() - 0.5) * 2.4,
      y3d + (Math.random() - 0.5) * 2.0,
      z + (Math.random() - 0.5) * 2.4
    );
    const s = scale * (0.38 + Math.random() * 0.36);
    mesh.scale.setScalar(s);
    mesh.renderOrder = 15;
    this.scene.add(mesh);
    this.arcaneParticles.push({
      mesh,
      mat,
      vx: (Math.random() - 0.5) * 14,
      vy: 4 + Math.random() * 12,
      vz: (Math.random() - 0.5) * 14,
      gravity: 12,
      life: 0.16 + Math.random() * 0.10,
      maxLife: 0.26,
      baseScale: s
    });
  }

  private _spawnBoltTrailParticle(
    x: number,
    y3d: number,
    z: number,
    scale: number
  ): void {
    if (!this.scene || this.arcaneParticles.length >= 140) return;
    const col = Math.random() < 0.55 ? 0xfef08a : 0xffffff;
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
    mesh.position.set(
      x + (Math.random() - 0.5) * 1.2,
      y3d + (Math.random() - 0.5) * 1.2,
      z + (Math.random() - 0.5) * 1.2
    );
    const s = scale * (0.28 + Math.random() * 0.24);
    mesh.scale.setScalar(s);
    mesh.renderOrder = 14;
    this.scene.add(mesh);
    this.arcaneParticles.push({
      mesh,
      mat,
      vx: (Math.random() - 0.5) * 4,
      vy: 2 + Math.random() * 5,
      vz: (Math.random() - 0.5) * 4,
      life: 0.14 + Math.random() * 0.08,
      maxLife: 0.22,
      baseScale: s
    });
  }

  public triggerBallistaBoltImpact(
    x: number,
    y: number,
    _team: 'blue' | 'red',
    targetIsAir: boolean = false
  ): void {
    if (!this.scene) return;
    const baseY3d = (targetIsAir ? 26 : 10.5) * TAN_PITCH;
    const palette = [0xffffff, 0xfef9c3, 0xfde047];
    for (let i = 0; i < 5; i++) {
      if (this.arcaneParticles.length >= 150) break;
      const ang = (Math.PI * 2 * i) / 5 + (Math.random() - 0.5) * 0.5;
      const spd = 14 + Math.random() * 20;
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
      const s = 0.45 + Math.random() * 0.35;
      mesh.position.set(x, baseY3d, y);
      mesh.scale.setScalar(s);
      mesh.renderOrder = 15;
      this.scene.add(mesh);
      this.arcaneParticles.push({
        mesh,
        mat,
        vx: Math.cos(ang) * spd,
        vy: 6 + Math.random() * 14,
        vz: Math.sin(ang) * spd,
        life: 0.11 + Math.random() * 0.06,
        maxLife: 0.17,
        baseScale: s
      });
    }
  }

  private _spawnBallistaBoltTrailParticle(
    x: number,
    y3d: number,
    z: number,
    scale: number
  ): void {
    if (!this.scene || this.arcaneParticles.length >= 150) return;
    const col = Math.random() < 0.72 ? 0xffffff : 0xe2e8f0;
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
    mesh.position.set(
      x + (Math.random() - 0.5) * 0.8,
      y3d + (Math.random() - 0.5) * 0.8,
      z + (Math.random() - 0.5) * 0.8
    );
    const s = scale * (0.36 + Math.random() * 0.24);
    mesh.scale.setScalar(s);
    mesh.renderOrder = 14;
    this.scene.add(mesh);
    this.arcaneParticles.push({
      mesh,
      mat,
      vx: (Math.random() - 0.5) * 2.5,
      vy: 1 + Math.random() * 3,
      vz: (Math.random() - 0.5) * 2.5,
      life: 0.08 + Math.random() * 0.05,
      maxLife: 0.13,
      baseScale: s
    });
  }

  public triggerGoldenBoltImpact(
    x: number,
    y: number,
    _team: 'blue' | 'red',
    targetIsAir: boolean = false,
    isPierce: boolean = false
  ): void {
    if (!this.scene) return;
    const baseY3d = (targetIsAir ? 26 : 10) * TAN_PITCH;

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd97706,
      transparent: true,
      opacity: isPierce ? 0.62 : 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(this.arcaneRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, Math.max(1.5, baseY3d * 0.45), y);
    ring.renderOrder = 15;
    this.scene.add(ring);

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.76,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const flash = new THREE.Mesh(this.arcaneCoreGeo, flashMat);
    flash.position.set(x, baseY3d, y);
    flash.renderOrder = 16;
    this.scene.add(flash);

    this.arcaneImpactBursts.push({
      ring,
      ringMat,
      flash,
      flashMat,
      elapsed: 0,
      duration: isPierce ? 0.15 : 0.19,
      baseScale: isPierce ? 6.8 : 8.6
    });

    const palette = [0xfef3c7, 0xfde68a, 0xd97706];
    const count = isPierce ? 5 : 6;
    for (let i = 0; i < count; i++) {
      if (this.arcaneParticles.length >= 165) break;
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 18 + Math.random() * 22;
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0.84,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
      const s = 0.55 + Math.random() * 0.42;
      mesh.position.set(x, baseY3d, y);
      mesh.scale.setScalar(s);
      mesh.renderOrder = 16;
      this.scene.add(mesh);
      this.arcaneParticles.push({
        mesh,
        mat,
        vx: Math.cos(ang) * spd,
        vy: 8 + Math.random() * 14,
        vz: Math.sin(ang) * spd,
        life: 0.14 + Math.random() * 0.08,
        maxLife: 0.22,
        baseScale: s
      });
    }
  }

  private _spawnGoldenBoltTrailParticle(
    x: number,
    y3d: number,
    z: number,
    scale: number
  ): void {
    if (!this.scene || this.arcaneParticles.length >= 165) return;
    const col = Math.random() < 0.45 ? 0xfef3c7 : 0xf59e0b;
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
    mesh.position.set(
      x + (Math.random() - 0.5) * 0.85,
      y3d + (Math.random() - 0.5) * 0.85,
      z + (Math.random() - 0.5) * 0.85
    );
    const s = scale * (0.24 + Math.random() * 0.18);
    mesh.scale.setScalar(s);
    mesh.renderOrder = 14;
    this.scene.add(mesh);
    this.arcaneParticles.push({
      mesh,
      mat,
      vx: (Math.random() - 0.5) * 3.5,
      vy: 1.5 + Math.random() * 4,
      vz: (Math.random() - 0.5) * 3.5,
      life: 0.10 + Math.random() * 0.06,
      maxLife: 0.16,
      baseScale: s
    });
  }

  private _spawnHealerStaffParticle(
    x: number,
    y3d: number,
    z: number,
    isCasting: boolean
  ): void {
    if (!this.scene || this.arcaneParticles.length >= 165) return;
    const isGold = Math.random() < 0.45;
    const mat = new THREE.MeshBasicMaterial({
      color: isGold ? 0xfde68a : 0x7dd3fc,
      transparent: true,
      opacity: isCasting ? 0.74 : 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
    const spread = isCasting ? 2.8 : 2.2;
    mesh.position.set(
      x + (Math.random() - 0.5) * spread,
      y3d + (Math.random() - 0.5) * 2.0,
      z + (Math.random() - 0.5) * spread
    );
    const s = 0.42 + Math.random() * 0.24;
    mesh.scale.setScalar(s);
    mesh.renderOrder = 15;
    this.scene.add(mesh);
    this.arcaneParticles.push({
      mesh,
      mat,
      vx: (Math.random() - 0.5) * 4,
      vy: 6 + Math.random() * 6,
      vz: (Math.random() - 0.5) * 4,
      gravity: -2,
      life: 0.28 + Math.random() * 0.12,
      maxLife: 0.40,
      baseScale: s
    });
  }

  private _spawnCrossbowWeaponParticle(
    x: number,
    y3d: number,
    z: number,
    isMuzzleBurst: boolean
  ): void {
    if (!this.scene || this.arcaneParticles.length >= 165) return;
    const mat = new THREE.MeshBasicMaterial({
      color: Math.random() < 0.55 ? 0xfde68a : 0xf59e0b,
      transparent: true,
      opacity: isMuzzleBurst ? 0.76 : 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
    const spread = isMuzzleBurst ? 2.4 : 1.8;
    mesh.position.set(
      x + (Math.random() - 0.5) * spread,
      y3d + (Math.random() - 0.5) * 1.6,
      z + (Math.random() - 0.5) * spread
    );
    const s = isMuzzleBurst ? (0.48 + Math.random() * 0.22) : (0.38 + Math.random() * 0.18);
    mesh.scale.setScalar(s);
    mesh.renderOrder = 15;
    this.scene.add(mesh);
    this.arcaneParticles.push({
      mesh,
      mat,
      vx: (Math.random() - 0.5) * (isMuzzleBurst ? 14 : 6),
      vy: 4 + Math.random() * (isMuzzleBurst ? 12 : 6),
      vz: (Math.random() - 0.5) * (isMuzzleBurst ? 14 : 6),
      gravity: 16,
      life: 0.14 + Math.random() * 0.06,
      maxLife: 0.20,
      baseScale: s
    });
  }

  public triggerZombieSlash(
    x: number,
    y: number,
    angleRad: number,
    team: 'blue' | 'red',
    slapSide: number = 1,
    scaleMult: number = 1
  ): void {
    const slot = this.zombieClawPool[this.zombieClawCursor];
    this.zombieClawCursor = (this.zombieClawCursor + 1) % MAX_ZOMBIE_CLAW_FX;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    // Convert 2D arena angle atan2(dy, dx) into Three.js Y-up yaw facing +Z
    slot.yaw = Math.atan2(Math.cos(angleRad), Math.sin(angleRad));
    slot.slapSide = slapSide < 0 ? -1 : 1;
    slot.team = team;
    slot.scaleMult = scaleMult;
    slot.elapsed = 0;
    slot.duration = scaleMult > 1.1 ? 0.24 : 0.21;
  }

  public triggerDeath(
    unitId: number,
    x: number,
    y: number,
    team: 'blue' | 'red',
    isGolemite: boolean,
    arenaW = 360,
    modelKind: ModelKind = 'fbx'
  ): void {
    if (!this.scene) return;
    const existing = this.activeUnits.get(unitId);
    if (existing) {
      this.activeUnits.delete(unitId);
      if (existing.swipeTrailMesh) {
        existing.swipeTrailMesh.visible = false;
      }
      if (existing.magmaHpSprite) {
        existing.magmaHpSprite.visible = false;
      }
      const baseScale = existing.root.scale.y || (arenaW * 0.155 * TAN_PITCH * (isGolemite ? 0.45 : 1));
      const kind = existing.modelKind;
      const dur =
        kind === 'stone_golem' || kind === 'magma_colossus' || kind === 'volcanic_titan'
          ? 0.42
          : kind === 'rock_golem'
            ? 0.52
            : kind === 'valkyrie'
              ? 0.36
              : kind === 'royal_knight' || kind === 'baby_dragon' || kind === 'healer_cleric' || kind === 'samurai'
                ? 0.34
                : isGolemite
                  ? 0.28
                  : 0.30;
      if (kind === 'rock_golem') {
        this._spawnStoneGravel(existing, baseScale, 1, 8, true);
      }
      this.dyingUnits.push({
        modelKind: existing.modelKind,
        root: existing.root,
        rig: existing.rig,
        model: existing.model,
        mixer: existing.mixer,
        materials: existing.materials,
        outlineMaterials: existing.outlineMaterials,
        swipeTrailMat: existing.swipeTrailMat,
        royalAuraMats: existing.royalAuraMats,
        volcanicShieldMat: existing.volcanicShieldMat,
        volcanicShieldWireMat: existing.volcanicShieldWireMat,
        magmaHpSprite: existing.magmaHpSprite,
        magmaHpTexture: existing.magmaHpTexture,
        magmaPointLight: existing.magmaPointLight,
        magmaGroundGlowMat: existing.magmaGroundGlowMat,
        rockGolemFx: existing.rockGolemFx,
        valkyrieFx: existing.valkyrieFx,
        golemArms: existing.rogueArms,
        uniformsList: existing.uniformsList,
        runicUniformsList: existing.runicUniformsList,
        customGeometries: existing.customGeometries,
        baseTeamColor: existing.baseTeamColor,
        baseScale,
        elapsed: 0,
        duration: dur
      });
      return;
    }

    const spawned =
      isKayKitModelKind(modelKind)
        ? this._createKayKitClone(modelKind, team)
        : modelKind === 'ballista'
          ? this._createBallistaClone(team)
          : modelKind === 'spiny_chestnut'
          ? this._createSpinyChestnutClone(team)
          : modelKind === 'magma_colossus'
            ? this._createMagmaColossusClone(team)
            : modelKind === 'volcanic_titan'
              ? this._createVolcanicTitanClone(team)
              : modelKind === 'baby_dragon'
                ? this._createBabyDragonClone(team)
                : modelKind === 'classic_skeleton'
                  ? this._createClassicSkeletonClone(team)
                  : modelKind === 'stone_golem'
                    ? this._createStoneGolemClone(team)
                    : modelKind === 'fire_demon'
                      ? this._createFireDemonClone(team)
                      : modelKind === 'rock_golem'
                        ? this._createRockGolemClone(team)
                        : modelKind === 'valkyrie'
                          ? this._createValkyrieClone(team)
                        : modelKind === 'necromancer'
                          ? this._createNecromancerClone(team)
                          : modelKind === 'elixir_miner'
                            ? this._createElixirMinerClone(team)
                          : modelKind === 'royal_knight'
                            ? this._createRoyalKnightClone(team)
                            : modelKind === 'fungus'
                              ? this._createFungusClone(team)
                              : modelKind === 'zombie'
                                ? this._createZombieClone(team)
                                : modelKind === 'runic'
                                  ? this._createRunicClone(team, isGolemite)
                                  : this._createUnitClone(team, isGolemite);
    if (!spawned) return;
    if (spawned.swipeTrailMesh) {
      spawned.swipeTrailMesh.visible = false;
    }
    if (spawned.magmaHpSprite) {
      spawned.magmaHpSprite.visible = false;
    }
    const isDragonKind = modelKind === 'baby_dragon';
    const baseScale =
      arenaW * 0.155 * TAN_PITCH * (isGolemite && modelKind !== 'zombie' && modelKind !== 'classic_skeleton' && modelKind !== 'stone_golem' && modelKind !== 'royal_knight' && modelKind !== 'volcanic_titan' && modelKind !== 'magma_colossus' && modelKind !== 'spiny_chestnut' && modelKind !== 'ballista' && !isKayKitModelKind(modelKind) && modelKind !== 'fungus' && !isDragonKind ? 0.45 : 1);
    spawned.root.position.set(
      x,
      isDragonKind
        ? BABY_DRAGON_FLIGHT_Y * baseScale
        : modelKind === 'volcanic_titan'
          ? VOLCANIC_TITAN_FLIGHT_Y * baseScale
          : 0,
      y
    );
    spawned.root.scale.setScalar(baseScale);
    this.scene.add(spawned.root);
    this.dyingUnits.push({
      modelKind: spawned.modelKind,
      root: spawned.root,
      rig: spawned.rig,
      model: spawned.model,
      mixer: spawned.mixer,
      materials: spawned.materials,
      outlineMaterials: spawned.outlineMaterials,
      swipeTrailMat: spawned.swipeTrailMat,
      royalAuraMats: spawned.royalAuraMats,
      volcanicShieldMat: spawned.volcanicShieldMat,
      volcanicShieldWireMat: spawned.volcanicShieldWireMat,
      magmaHpSprite: spawned.magmaHpSprite,
      magmaHpTexture: spawned.magmaHpTexture,
      magmaPointLight: spawned.magmaPointLight,
      magmaGroundGlowMat: spawned.magmaGroundGlowMat,
      rockGolemFx: spawned.rockGolemFx,
      valkyrieFx: spawned.valkyrieFx,
      golemArms: spawned.rogueArms,
      uniformsList: spawned.uniformsList,
      runicUniformsList: spawned.runicUniformsList,
      customGeometries: spawned.customGeometries,
      baseTeamColor: spawned.baseTeamColor,
      baseScale,
      elapsed: 0,
      duration: modelKind === 'stone_golem' || modelKind === 'magma_colossus' || modelKind === 'volcanic_titan' ? 0.42 : (modelKind === 'rock_golem' ? 0.52 : (modelKind === 'valkyrie' ? 0.36 : (modelKind === 'royal_knight' || modelKind === 'fire_demon' || modelKind === 'elixir_miner' || isDragonKind || modelKind === 'healer_cleric' || modelKind === 'samurai' || modelKind === 'necromancer' ? 0.34 : (isGolemite ? 0.28 : 0.30))))
    });
  }

  public syncAndRender(payload: SyncRenderPayload): void {
    if (!this.renderer || !this.scene || !this.camera) return;
    const {
      view,
      arenaW,
      shakeX,
      shakeY,
      dt,
      time,
      towers,
      units,
      projectiles = [],
      spells = [],
      zones = [],
      structureSprites
    } = payload;
    this.resize(view.cssW, view.cssH);

    const activeCount = units.length;
    const hasActiveClawFx = this.zombieClawPool.some((fx) => fx.active);
    const hasActiveJuiceFx =
      this.juiceDustPool.some((d) => d.active) ||
      this.juiceElixirPool.some((e) => e.active) ||
      this.juiceRingPool.some((r) => r.active) ||
      this.stoneGravelPool.some((g) => g.active) ||
      this.stoneDustPool.some((m) => m.active) ||
      this.chestnutSpikePool.some((s) => s.active) ||
      this.magmaSparkPool.some((sp) => sp.active) ||
      this.magmaSmokePool.some((sm) => sm.active) ||
      this.magmaEmberMarkPool.some((em) => em.active) ||
      this.magmaDebrisPool.some((db) => db.active) ||
      this.magmaCrackPool.some((cr) => cr.active) ||
      this.towerSmokePool.some((ts) => ts.active) ||
      this.towerShardPool.some((sh) => sh.active);
    const hasActiveArcaneFx =
      projectiles.length > 0 ||
      spells.length > 0 ||
      zones.length > 0 ||
      this.activeSpellZones.size > 0 ||
      this.spellZones3d.hasActive() ||
      this.activeLightningBolts.length > 0 ||
      this.activeArcaneOrbs.size > 0 ||
      this.activeSkeletalHands.length > 0 ||
      this.activeInfernalArcs.length > 0 ||
      this.activeInfernalWaves.length > 0 ||
      this.activeElixirExtractions.length > 0 ||
      this.activeValkyrieSpins.length > 0 ||
      this.crownAnimActive ||
      this.activeCrossbowBolts.size > 0 ||
      this.activeDragonFireballs.size > 0 ||
      this.activeSpellFireballs.size > 0 ||
      this.activeScorchedCraters.length > 0 ||
      this.activeFireballBlasts.length > 0 ||
      this.activeTempPointLights.length > 0 ||
      this.activeBallistaBolts.size > 0 ||
      this.activeGoldenBolts.size > 0 ||
      this.arcaneParticles.length > 0 ||
      this.volcanicParticles.length > 0 ||
      this.arcaneImpactBursts.length > 0 ||
      this.activeHealSigils.length > 0;
    if (activeCount === 0 && towers.length === 0 && this.towerVisuals.size === 0 && this.dyingUnits.length === 0 && !hasActiveClawFx && !hasActiveJuiceFx && !hasActiveArcaneFx) {
      if (this.activeUnits.size > 0) {
        for (const entry of this.activeUnits.values()) {
          this._cleanupUnit(entry);
        }
        this.activeUnits.clear();
      }
      if (this.hadRendered3D) {
        this.renderer.clear();
        this.hadRendered3D = false;
      }
      return;
    }

    const hasAnyKayKit = Object.keys(this.kaykitTemplates).length > 0;
    if (towers.length === 0 && !this.fbxTemplate && !this.runicTemplate && !this.zombieTemplate && !this.classicSkeletonTemplate && !this.stoneGolemTemplate && !this.royalKnightTemplate && !this.volcanicTitanTemplate && !this.magmaColossusTemplate && !this.spinyChestnutTemplate && !this.fungusTemplate && !this.skeletonGuardTemplate && !this.babyDragonTemplate && !hasAnyKayKit) return;

    // 1. Sync OrthographicCamera pixel-for-pixel with 2D arena cover transform + screenShake + micro-camera impulse
    if (this.cameraImpulseTimer > 0) {
      this.cameraImpulseTimer = Math.max(0, this.cameraImpulseTimer - dt);
    }
    const impRatio = this.cameraImpulseTimer > 0 ? (this.cameraImpulseTimer / Math.max(0.01, this.cameraImpulseDuration)) : 0;
    const impX = impRatio > 0 ? this.cameraImpulseX * impRatio : 0;
    const impY = impRatio > 0 ? this.cameraImpulseY * impRatio : 0;
    const { cssW, cssH, scaleX, scaleY, offsetX, offsetY } = view;
    const axMin = -offsetX / scaleX - shakeX - impX;
    const axMax = (cssW - offsetX) / scaleX - shakeX - impX;
    const ayMin = -offsetY / scaleY - shakeY - impY;
    const ayMax = (cssH - offsetY) / scaleY - shakeY - impY;

    const camTargetX = (axMin + axMax) * 0.5;
    const camTargetZ = (ayMin + ayMax) * 0.5;
    const halfW = (axMax - axMin) * 0.5;
    const halfH = (ayMax - ayMin) * 0.5 * SIN_PITCH;

    const cam = this.camera;
    cam.left = -halfW;
    cam.right = halfW;
    cam.top = halfH;
    cam.bottom = -halfH;
    cam.near = 1;
    cam.far = 2600;
    cam.position.set(camTargetX, CAM_DIST * SIN_PITCH, camTargetZ + CAM_DIST * COS_PITCH);
    cam.lookAt(camTargetX, 0, camTargetZ);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    const uScale = Math.min(scaleX, scaleY);
    const aspectCorrX = uScale / scaleX;
    const aspectCorrY = uScale / scaleY;

    // 2. Sync vertical depth-only tower occluder planes & procedural 3D tower crowns/crystals/turrets
    this._syncTowerOccluders(towers, structureSprites, aspectCorrX, aspectCorrY);
    this._syncTowerVisuals(towers, aspectCorrX, aspectCorrY, dt, time);

    this.contactShadowSystem?.beginFrame();

    // 3. Sync living 3D Golems, Espectro Fúngico, Zombies, KayKit Skeletons, Caballero Real & Aerial Dragons
    const seenIds = new Set<number>();
    const fullGolemHeight3d = (arenaW * 0.155) * aspectCorrY * TAN_PITCH;

    for (const u of units) {
      seenIds.add(u.id);
      const kaykitKey = resolveKayKitTemplateKey(u.cardId);
      const kind: ModelKind =
        u.modelKind ||
        (u.cardId === 'golden_crossbowman'
          ? 'golden_crossbowman'
          : u.cardId === 'samurai'
            ? 'samurai'
            : u.cardId === 'healer_cleric'
              ? 'healer_cleric'
              : kaykitKey
                ? kaykitKey
            : u.cardId === 'ballista'
            ? 'ballista'
            : u.cardId === 'spiny_chestnut'
            ? 'spiny_chestnut'
            : u.cardId === 'magma_colossus'
              ? 'magma_colossus'
              : u.cardId === 'volcanic_titan'
                ? 'volcanic_titan'
                : u.cardId === 'baby_dragon'
                  ? 'baby_dragon'
                  : u.cardId === 'fungus'
                    ? 'fungus'
                    : u.cardId === 'zombie'
                      ? 'zombie'
                      : u.cardId === 'fire_demon'
                        ? 'fire_demon'
                      : u.cardId === 'rock_golem'
                        ? 'rock_golem'
                      : u.cardId === 'valkyrie'
                        ? 'valkyrie'
                      : u.cardId === 'necromancer'
                        ? 'necromancer'
                        : u.cardId === 'elixir_miner'
                          ? 'elixir_miner'
                      : u.cardId === 'stone_golem'
                        ? 'stone_golem'
                        : u.cardId === 'royal_knight'
                          ? 'royal_knight'
                          : u.cardId === 'skeletons'
                            ? 'classic_skeleton'
                            : u.cardId === 'golemrunic' || u.cardId === 'golemiterunic'
                              ? 'runic'
                              : 'fbx');

      let entry = this.activeUnits.get(u.id);
      if (!entry) {
        const created =
          isKayKitModelKind(kind)
            ? this._createKayKitClone(kind, u.team)
            : kind === 'ballista'
              ? this._createBallistaClone(u.team)
              : kind === 'spiny_chestnut'
              ? this._createSpinyChestnutClone(u.team)
              : kind === 'magma_colossus'
                ? this._createMagmaColossusClone(u.team)
                : kind === 'volcanic_titan'
                  ? this._createVolcanicTitanClone(u.team)
                  : kind === 'baby_dragon'
                    ? this._createBabyDragonClone(u.team)
                    : kind === 'classic_skeleton'
                      ? this._createClassicSkeletonClone(u.team)
                      : kind === 'stone_golem'
                        ? this._createStoneGolemClone(u.team)
                        : kind === 'fire_demon'
                          ? this._createFireDemonClone(u.team)
                          : kind === 'rock_golem'
                            ? this._createRockGolemClone(u.team)
                            : kind === 'valkyrie'
                              ? this._createValkyrieClone(u.team)
                            : kind === 'necromancer'
                            ? this._createNecromancerClone(u.team)
                            : kind === 'elixir_miner'
                              ? this._createElixirMinerClone(u.team)
                            : kind === 'royal_knight'
                              ? this._createRoyalKnightClone(u.team)
                              : kind === 'fungus'
                                ? this._createFungusClone(u.team)
                                : kind === 'zombie'
                                  ? this._createZombieClone(u.team)
                                  : kind === 'runic'
                                    ? this._createRunicClone(u.team, u.isGolemite)
                                    : this._createUnitClone(u.team, u.isGolemite);
        if (!created) continue;
        created.yaw = u.team === 'blue' ? Math.PI : 0;
        created.wasLanded = u.dropLanded;
        this.scene.add(created.root);
        this.activeUnits.set(u.id, created);
        entry = created;
      }

      if (u.dropLanded && !entry.wasLanded) {
        entry.wasLanded = true;
        entry.landedTimer = entry.modelKind === 'zombie' || entry.modelKind === 'classic_skeleton' || entry.modelKind === 'royal_knight' || entry.modelKind === 'spiny_chestnut' || entry.modelKind === 'ballista' || isKayKitModelKind(entry.modelKind) ? 0.14 : 0.20;
      }
      if (entry.landedTimer > 0) {
        entry.landedTimer = Math.max(0, entry.landedTimer - dt);
      }

      const entryIsDragon = entry.modelKind === 'baby_dragon';
      const unitHeight3d =
        fullGolemHeight3d *
        (u.isGolemite && entry.modelKind !== 'zombie' && entry.modelKind !== 'classic_skeleton' && entry.modelKind !== 'stone_golem' && entry.modelKind !== 'royal_knight' && entry.modelKind !== 'volcanic_titan' && entry.modelKind !== 'magma_colossus' && entry.modelKind !== 'spiny_chestnut' && entry.modelKind !== 'ballista' && entry.modelKind !== 'fungus' && !entryIsDragon && !isKayKitModelKind(entry.modelKind)
          ? 0.45
          : 1.0);
      const dropY3d = Math.max(0, -u.dropOffsetY) * aspectCorrY * TAN_PITCH;

      // Smooth yaw toward movement/target direction (frozen/dying units lock exact facing)
      const dirMag = Math.hypot(u.dx, u.dy);
      if (dirMag > 0.05 && !u.frozen && !u.isDying) {
        const targetYaw = Math.atan2(u.dx, u.dy);
        const deltaYaw = wrapAngleDelta(targetYaw - entry.yaw);
        const smoothRate = u.attackProgress >= 0 ? 14 : 9.5;
        entry.yaw = wrapAngleDelta(entry.yaw + deltaYaw * (1 - Math.exp(-smoothRate * dt)));
      }

      if ((entry.hitStopTimer || 0) > 0) {
        entry.hitStopTimer = Math.max(0, (entry.hitStopTimer || 0) - dt);
      }
      if ((entry.hitRecoilTimer || 0) > 0) {
        entry.hitRecoilTimer = Math.max(0, (entry.hitRecoilTimer || 0) - dt);
      }
      if ((entry.shieldRippleTimer || 0) > 0) {
        entry.shieldRippleTimer = Math.max(0, (entry.shieldRippleTimer || 0) - dt);
      }
      const unitDt = (entry.hitStopTimer || 0) > 0 ? 0 : dt;
      entry.freezeBlend = THREE.MathUtils.damp(entry.freezeBlend ?? (u.frozen ? 1 : 0), u.frozen ? 1 : 0, u.frozen ? 18 : 6.5, dt);

      const isAttacking = u.attackProgress >= 0;
      let rigPitchX = 0;
      let rigYawY = 0;
      let rigRollZ = 0;
      let rigBobY = 0;
      let rigLungeZ = 0;
      let sx = 1;
      let sy = 1;
      let sz = 1;
      let glowBoost = 1.0;

      if (isKayKitModelKind(entry.modelKind)) {
        const res = this._updateKayKitUnitAnimation(entry, u, unitDt);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigRollZ = res.rigRollZ;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
      } else if (entry.modelKind === 'ballista') {
        const res = this._updateBallistaUnitAnimation(entry, u, unitDt);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigRollZ = res.rigRollZ;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
      } else if (entry.modelKind === 'spiny_chestnut') {
        const res = this._updateSpinyChestnutUnitAnimation(entry, u, unitDt, time);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigRollZ = res.rigRollZ;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
      } else if (entry.modelKind === 'magma_colossus') {
        const res = this._updateMagmaColossusUnitAnimation(entry, u, unitDt);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigRollZ = res.rigRollZ;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
        glowBoost = res.glowBoost;
        this._updateMagmaColossusHpBar(
          entry,
          u.hp ?? 1,
          u.maxHp ?? 1,
          u.team,
          u.dropLanded && !u.isDying
        );
      } else if (entry.modelKind === 'volcanic_titan') {
        const res = this._updateVolcanicTitanUnitAnimation(entry, u, unitDt, time, unitHeight3d, aspectCorrX);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigRollZ = res.rigRollZ;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
        glowBoost = res.glowBoost;
      } else if (entryIsDragon) {
        const res = this._updateBabyDragonUnitAnimation(entry, u, unitDt, time);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigRollZ = res.rigRollZ;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
      } else if (entry.modelKind === 'classic_skeleton') {
        const res = this._updateClassicSkeletonUnitAnimation(entry, u, unitDt);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigLungeZ = res.rigLungeZ;
      } else if (entry.modelKind === 'stone_golem') {
        const res = this._updateStoneGolemUnitAnimation(entry, u, unitDt);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
      } else if (entry.modelKind === 'royal_knight') {
        const res = this._updateRoyalKnightUnitAnimation(entry, u, unitDt);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigLungeZ = res.rigLungeZ;
      } else if (entry.modelKind === 'fire_demon') {
        const res = this._updateKayKitUnitAnimation(entry, u, unitDt);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigRollZ = res.rigRollZ;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
        const fdFx = entry.fireDemonFx;
        const isSpecialSwing = u.attackProgress >= 0 && ((u.attackComboStep || 0) === 1);
        const poseBoost = u.attackProgress >= 0
          ? computeFireDemonAttackPose(u.attackProgress, isSpecialSwing)
          : null;
        const flameBoost = poseBoost ? poseBoost.flameBoost : (u.isMoving ? 0.32 : 0.15);
        const coreBoost = poseBoost ? poseBoost.coreBoost : 0.12;
        const wave = 0.88 + 0.16 * Math.sin(time * 9.5 + u.id);

        if (fdFx) {
          fdFx.swordCoreMat.emissiveIntensity = (1.30 + coreBoost * 1.15) * wave;
          fdFx.chestCoreMat.emissiveIntensity = (1.15 + coreBoost * 1.05) * wave;
          fdFx.magmaMat.emissiveIntensity = (0.95 + coreBoost * 0.90) * wave;
          fdFx.flameOuterMat.opacity = Math.min(1, 0.72 + flameBoost * 0.16);
          fdFx.flameInnerMat.opacity = Math.min(1, 0.84 + flameBoost * 0.12);

          // Animate living 3D flames hugging the greatsword blade
          for (let i = 0; i < fdFx.bladeFlames.length; i++) {
            const bf = fdFx.bladeFlames[i];
            const flick = 0.80 + 0.30 * Math.sin(time * 15.0 + bf.phase + u.id);
            const hScale = (1 + flameBoost * 0.65) * flick;
            const wScale = 1 + flameBoost * 0.25;
            bf.group.scale.set(bf.baseScaleX * wScale, bf.baseScaleY * hScale, bf.baseScaleZ * wScale);
            bf.group.rotation.z = bf.baseRotZ + Math.sin(time * 12.0 + bf.phase) * 0.12;
          }

          // Animate articulated infernal cape secondary motion & edge flames
          const walkSway = u.isMoving ? 0.22 + 0.12 * Math.sin(time * 11.0 + u.id) : 0.06 * Math.sin(time * 3.0 + u.id);
          const whipX = poseBoost ? poseBoost.capeWhipX : 0;
          const whipZ = poseBoost ? poseBoost.capeWhipZ : 0;
          for (let i = 0; i < fdFx.capeSegments.length; i++) {
            const cs = fdFx.capeSegments[i];
            const mult = 0.55 + i * 0.45;
            cs.group.rotation.x = THREE.MathUtils.lerp(
              cs.group.rotation.x,
              cs.baseRotX + walkSway * mult + whipX * mult * 0.65,
              Math.min(1, unitDt * 12)
            );
            cs.group.rotation.z = THREE.MathUtils.lerp(
              cs.group.rotation.z,
              cs.baseRotZ + whipZ * mult * 0.55 + Math.sin(time * 4.5 + i + u.id) * 0.05 * mult,
              Math.min(1, unitDt * 10)
            );
          }
          for (let i = 0; i < fdFx.capeFlames.length; i++) {
            const cf = fdFx.capeFlames[i];
            cf.mesh.scale.y = cf.baseScaleY * (0.78 + 0.35 * Math.sin(time * 14.0 + cf.phase + u.id) + flameBoost * 0.28);
          }

          // Subtle rising embers from blade tip and tattered cape (capped & pooled)
          fdFx.emberAccum += unitDt * (u.attackProgress >= 0 ? 11.0 : 3.2);
          if (fdFx.emberAccum >= 1 && this.arcaneParticles.length < 135 && this.scene) {
            fdFx.emberAccum = 0;
            const src = Math.random() < 0.7 ? fdFx.swordTipAnchor : fdFx.capeTipAnchor;
            const wp = new THREE.Vector3();
            src.getWorldPosition(wp);
            const mat = new THREE.MeshBasicMaterial({
              color: Math.random() < 0.45 ? 0xfef08a : 0xff5a00,
              transparent: true,
              opacity: 0.92,
              blending: THREE.AdditiveBlending,
              depthWrite: false
            });
            const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
            const s = 0.45 + Math.random() * 0.45;
            mesh.position.set(wp.x + (Math.random() - 0.5) * 3.5, wp.y, wp.z + (Math.random() - 0.5) * 3.5);
            mesh.scale.setScalar(s);
            mesh.renderOrder = 15;
            this.scene.add(mesh);
            this.arcaneParticles.push({
              mesh,
              mat,
              vx: (Math.random() - 0.5) * 14,
              vy: 12 + Math.random() * 18,
              vz: (Math.random() - 0.5) * 14,
              life: 0.35 + Math.random() * 0.30,
              maxLife: 0.65,
              baseScale: s
            });
          }
        }
      } else if (entry.modelKind === 'elixir_miner') {
        const res = this._updateKayKitUnitAnimation(entry, u, unitDt);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigRollZ = res.rigRollZ;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
        const dfx = entry.druidFx;
        if (dfx) {
          const fill = Math.max(0.10, Math.min(1, u.elixirMineFill ?? 0.25));
          dfx.tankLiquidMesh.scale.y = THREE.MathUtils.lerp(dfx.tankLiquidMesh.scale.y, fill, Math.min(1, unitDt * 6));
          for (let i = 0; i < dfx.tankCrystals.length; i++) {
            dfx.tankCrystals[i].visible = fill >= (i + 0.5) / dfx.tankCrystals.length;
          }
          const mineP = u.elixirMineProgress ?? -1;
          const isChanneling = mineP >= 0 && !u.stunned && !u.frozen && !u.isDying;
          const pose = isChanneling ? computeDruidChannelPose(mineP) : null;
          const crystalGlow = pose ? pose.crystalGlow : 0.14;
          const pulse = 0.90 + 0.14 * Math.sin(time * 4.8 + u.id);

          dfx.staffCrystalMat.emissiveIntensity = (0.95 + crystalGlow * 1.35) * pulse;
          dfx.staffCrystalCoreMat.opacity = Math.min(1, 0.72 + crystalGlow * 0.28);
          dfx.staffOrbitGroup.rotation.y += unitDt * (isChanneling ? 3.8 : 1.15);
          dfx.tankLiquidMat.emissiveIntensity = (0.85 + fill * 0.65) * pulse;

          const circleOp = pose ? pose.circleOpacity : 0;
          dfx.magicCircleGroup.visible = circleOp > 0.02;
          if (dfx.magicCircleGroup.visible) {
            dfx.magicCircleRingMat.opacity = circleOp * 0.85;
            dfx.magicCircleInnerMat.opacity = circleOp * 0.72;
            dfx.magicLeafMat.opacity = circleOp * 0.92;
            dfx.magicCircleGroup.rotation.y += unitDt * 1.35;
            dfx.magicLeafGroup.rotation.y -= unitDt * 2.1;
            dfx.magicLeafGroup.position.y = Math.sin(time * 4.0 + u.id) * 0.12 + circleOp * 0.22;
          }

          const orbS = pose ? pose.orbScale : 0;
          dfx.elixirOrbMesh.visible = orbS > 0.02;
          if (dfx.elixirOrbMesh.visible) {
            dfx.elixirOrbMesh.scale.setScalar(orbS * (0.92 + 0.12 * Math.sin(time * 12.0)));
            dfx.elixirOrbMesh.position.y = 0.42 + (pose ? pose.orbRise : 0);
          }

          for (const vm of dfx.vialLiquids) {
            vm.emissiveIntensity = (0.72 + crystalGlow * 0.65) * pulse;
          }
        }
      } else if (entry.modelKind === 'rock_golem') {
        const res = this._updateKayKitUnitAnimation(entry, u, unitDt);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigRollZ = res.rigRollZ;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
        const rgFx = entry.rockGolemFx;
        if (rgFx) {
          if (rgFx.baseHitFlashTimer > 0) {
            rgFx.baseHitFlashTimer = Math.max(0, rgFx.baseHitFlashTimer - unitDt);
          }
          const hitPulse = rgFx.baseHitFlashTimer > 0 ? Math.sin((rgFx.baseHitFlashTimer / 0.16) * Math.PI) * 0.85 : 0;
          const poseBoost = u.attackProgress >= 0 ? computeRockGolemAttackPose(u.attackProgress).coreBoost : 0.14;
          const wave = 0.90 + 0.12 * Math.sin(time * 5.2 + u.id);
          rgFx.amberCrackMat.emissiveIntensity = (0.95 + poseBoost * 0.45 + hitPulse) * wave;
          rgFx.amberCoreMat.emissiveIntensity = (1.28 + poseBoost * 0.65 + hitPulse * 0.85) * wave;
          rgFx.amberEyeMat.emissiveIntensity = (1.36 + poseBoost * 0.40 + hitPulse * 0.45) * wave;
          const coreScale = 1 + poseBoost * 0.12 + hitPulse * 0.10;
          rgFx.chestCoreMesh.scale.set(1.05 * coreScale, 1.15 * coreScale, 0.72 * coreScale);
          rgFx.hammerCoreMesh.scale.set(1.55 * coreScale, 0.92 * coreScale, 0.92 * coreScale);

          // Heavy footstep dust puffs + subtle pebble specks synced directly to Walking_A step phase
          const isWalking = u.isMoving && u.dropLanded && u.attackProgress < 0 && !u.stunned && !u.frozen;
          if (isWalking) {
            const clipDur = entry.walkAction ? Math.max(0.1, entry.walkAction.getClip().duration) : 1.067;
            const walkPhase = entry.walkAction
              ? (entry.walkAction.time / clipDur) * Math.PI * 2
              : entry.walkTime * 6.0;
            const halfStep = Math.floor(walkPhase / Math.PI);
            if (rgFx.lastStepHalf !== halfStep) {
              if (rgFx.lastStepHalf >= 0) {
                const footSide: 1 | -1 = Math.abs(halfStep % 2) === 0 ? 1 : -1;
                this._spawnRockGolemFootstepDust(entry, footSide, unitHeight3d, aspectCorrX);
              }
              rgFx.lastStepHalf = halfStep;
            }
          } else {
            rgFx.lastStepHalf = -1;
          }
        }
      } else if (entry.modelKind === 'valkyrie') {
        const res = this._updateKayKitUnitAnimation(entry, u, unitDt);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigRollZ = res.rigRollZ;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
        const vFx = entry.valkyrieFx;
        if (vFx) {
          if (vFx.baseHitFlashTimer > 0) {
            vFx.baseHitFlashTimer = Math.max(0, vFx.baseHitFlashTimer - unitDt);
          }
          const isAtk = isAttacking && !u.stunned && !u.frozen;
          const isWalk = u.isMoving && u.dropLanded && !isAtk && !u.stunned && !u.frozen;
          const clipDur = entry.walkAction ? Math.max(0.1, entry.walkAction.getClip().duration) : 1.067;
          const walkPhase =
            isWalk && entry.walkAction
              ? (entry.walkAction.time / clipDur) * Math.PI * 2
              : entry.walkTime * 5.6;
          const atkPose = isAtk ? computeValkyrieAttackPose(u.attackProgress) : null;
          const walkPose = isAtk ? null : computeValkyrieWalkPose(walkPhase, isWalk);

          const hairX = atkPose ? atkPose.ponytailFlareX : (walkPose ? walkPose.ponytailSwingX : 0.06);
          const hairZ = atkPose ? atkPose.ponytailWhipZ : (walkPose ? walkPose.ponytailSwingZ : 0);
          const capeX = atkPose ? atkPose.capeFlareX : (walkPose ? walkPose.capeWaveX : 0.06);
          const capeZ = atkPose ? atkPose.ponytailWhipZ * 0.45 : (walkPose ? walkPose.capeWaveZ : 0);
          const skirtF = atkPose ? atkPose.skirtFlare : (walkPose ? walkPose.skirtFlare : 0.04);

          const lerpRate = Math.min(1, unitDt * 14);
          vFx.ponytailRoot.rotation.x = THREE.MathUtils.lerp(vFx.ponytailRoot.rotation.x, 0.28 + hairX, lerpRate);
          vFx.ponytailRoot.rotation.z = THREE.MathUtils.lerp(vFx.ponytailRoot.rotation.z, hairZ * 0.65, lerpRate);
          vFx.ponytailMid.rotation.x = THREE.MathUtils.lerp(vFx.ponytailMid.rotation.x, 0.14 + hairX * 0.65, lerpRate);
          vFx.ponytailMid.rotation.z = THREE.MathUtils.lerp(vFx.ponytailMid.rotation.z, hairZ * 0.45, lerpRate);
          vFx.ponytailTip.rotation.x = THREE.MathUtils.lerp(vFx.ponytailTip.rotation.x, 0.10 + hairX * 0.55, lerpRate);
          vFx.ponytailTip.rotation.z = THREE.MathUtils.lerp(vFx.ponytailTip.rotation.z, hairZ * 0.35, lerpRate);

          vFx.capeSeg0.rotation.x = THREE.MathUtils.lerp(vFx.capeSeg0.rotation.x, 0.14 + capeX * 0.72, lerpRate);
          vFx.capeSeg0.rotation.z = THREE.MathUtils.lerp(vFx.capeSeg0.rotation.z, capeZ * 0.55, lerpRate);
          vFx.capeSeg1.rotation.x = THREE.MathUtils.lerp(vFx.capeSeg1.rotation.x, 0.12 + capeX * 0.85, lerpRate);
          vFx.capeSeg1.rotation.z = THREE.MathUtils.lerp(vFx.capeSeg1.rotation.z, capeZ * 0.45, lerpRate);

          const legStep = isWalk ? Math.sin(walkPhase) * 0.16 : 0;
          for (const flap of vFx.skirtFlaps) {
            const kick = flap.frontWeight * legStep * 0.7 + skirtF;
            flap.group.rotation.x = THREE.MathUtils.lerp(
              flap.group.rotation.x,
              flap.baseRotX + flap.frontWeight * kick,
              lerpRate
            );
            flap.group.rotation.z = THREE.MathUtils.lerp(
              flap.group.rotation.z,
              flap.baseRotZ + flap.sideWeight * skirtF * 0.85,
              lerpRate
            );
          }

          vFx.axeGroup.rotation.y = THREE.MathUtils.lerp(
            Math.PI * 0.45,
            0.04,
            atkPose ? atkPose.axeBladeFlatMix : 0
          );

          // 3D curved orange-gold whirlwind slash ribbon tracking real double-bit blade arc
          if (atkPose && atkPose.trailOpacity > 0.01) {
            entry.rig.updateMatrixWorld(true);
            vFx.axeBladeAnchor.getWorldPosition(_valkTmpBladePos);
            _valkTmpSparkWorld.copy(_valkTmpBladePos);
            entry.rig.worldToLocal(_valkTmpBladePos);

            const bladeRad = Math.hypot(_valkTmpBladePos.x, _valkTmpBladePos.z);
            const bladePhi = Math.atan2(_valkTmpBladePos.z, _valkTmpBladePos.x);
            const rScale = Math.max(0.05, bladeRad / 1.725) * atkPose.trailSweepScale;

            vFx.spinTrailGroup.visible = true;
            vFx.spinTrailGroup.position.set(0, _valkTmpBladePos.y, 0);
            vFx.spinTrailGroup.rotation.y = -bladePhi;
            vFx.spinTrailGroup.scale.set(rScale, rScale, rScale);
            vFx.spinTrailOuterMat.opacity = atkPose.trailOpacity * 0.88;
            vFx.spinTrailCoreMat.opacity = atkPose.trailOpacity * 0.96;

            if (atkPose.spinSpeedNorm > 0.55) {
              entry.valkyrieSparkAccum = (entry.valkyrieSparkAccum || 0) + unitDt;
              if (entry.valkyrieSparkAccum >= 0.024) {
                entry.valkyrieSparkAccum = 0;
                entry.rig.getWorldPosition(_valkTmpCenterWorld);
                const rx = _valkTmpSparkWorld.x - _valkTmpCenterWorld.x;
                const rz = _valkTmpSparkWorld.z - _valkTmpCenterWorld.z;
                const len = Math.max(1e-3, Math.hypot(rx, rz));
                // Tangent in +Y counter-clockwise spin direction: (z, -x)
                const tx = rz / len;
                const tz = -rx / len;
                this._spawnValkyrieSpinSpark(
                  _valkTmpSparkWorld.x,
                  _valkTmpSparkWorld.y,
                  _valkTmpSparkWorld.z,
                  tx,
                  tz
                );
              }
            }
          } else {
            vFx.spinTrailGroup.visible = false;
            vFx.spinTrailOuterMat.opacity = 0;
            vFx.spinTrailCoreMat.opacity = 0;
            entry.valkyrieSparkAccum = 0;
          }

          // Subtle responsive hit recoil impulse layered onto torso & axe when taking hits
          if ((entry.hitRecoilTimer || 0) > 0 && entry.rogueArms && !isAtk) {
            const recWave = Math.sin(((entry.hitRecoilTimer || 0) / 0.14) * Math.PI);
            entry.model.updateMatrixWorld(true);
            this._rotateBoneInCloneSpace(entry.model, entry.rogueArms.chest, -0.18 * recWave, (entry.hitRecoilYaw || 0) * recWave, 0);
          }
        }
      } else if (entry.modelKind === 'necromancer') {
        const res = this._updateKayKitUnitAnimation(entry, u, unitDt);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigRollZ = res.rigRollZ;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
        const runeRing = entry.rig.getObjectByName('necro_staff_rune_ring');
        if (runeRing) {
          runeRing.rotation.z += unitDt * (u.attackProgress >= 0 ? 4.2 : 1.6);
          const pulse = 0.96 + 0.10 * Math.sin(time * 4.5 + u.id);
          runeRing.scale.setScalar(u.attackProgress >= 0 ? pulse * 1.16 : pulse);
        }
      } else if (entry.modelKind === 'fungus') {
        const res = this._updateFungusUnitAnimation(entry, u, unitDt, time);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigRollZ = res.rigRollZ;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
        glowBoost = res.glowBoost;
      } else if (entry.modelKind === 'zombie') {
        const res = this._updateZombieUnitAnimation(entry, u, unitDt);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigLungeZ = res.rigLungeZ;
      } else if (entry.modelKind === 'runic') {
        const res = this._updateRunicUnitAnimation(entry, u, unitDt, time);
        rigPitchX = res.rigPitchX;
        rigYawY = res.rigYawY;
        rigRollZ = res.rigRollZ;
        rigBobY = res.rigBobY;
        rigLungeZ = res.rigLungeZ;
        sx = res.sx;
        sy = res.sy;
        sz = res.sz;
        glowBoost = res.glowBoost;
      } else {
        // A. Advance FBX skeletal Walk AnimationMixer (attenuated during ATTACK, looped in WALK)
        if (entry.mixer && entry.walkAction) {
          const targetWalkWeight = isAttacking ? 0.04 : (u.isMoving && u.dropLanded && !u.stunned ? 1.0 : 0.12);
          entry.walkWeight = THREE.MathUtils.damp(entry.walkWeight, targetWalkWeight, isAttacking ? 12 : 8, unitDt);
          entry.walkAction.setEffectiveWeight(entry.walkWeight);

          if (u.stunned) {
            entry.walkAction.timeScale = 0;
          } else if (u.isMoving && !isAttacking && u.dropLanded) {
            entry.walkAction.timeScale = u.isGolemite ? 1.08 : 0.78;
          } else {
            entry.walkAction.timeScale = 0.15;
          }
          entry.mixer.update(unitDt);
        }

        // B. Procedural bone-driven ATTACK (wind-up overhead lift -> heavy slam -> recovery)
        const targetAttackBlend = isAttacking ? 1.0 : 0.0;
        entry.attackBlend = THREE.MathUtils.damp(entry.attackBlend, targetAttackBlend, isAttacking ? 16 : 9, dt);

        if (entry.attackBlend > 0.005) {
          const p = isAttacking ? Math.max(0, Math.min(1, u.attackProgress)) : 1.0;
          let spineX = 0;
          let shoulderZ = 0;
          let armRaiseX = 0;
          let armSpreadZ = 0;
          let forearmCurlX = 0;

          if (p < 0.45) {
            const t = p / 0.45;
            const e = 1 - Math.pow(1 - t, 2);
            spineX = -0.44 * e;
            shoulderZ = 0.36 * e;
            armRaiseX = 2.28 * e;
            armSpreadZ = 0.34 * e;
            forearmCurlX = -0.25 * e;

            rigBobY = 0.03 * e;
            rigLungeZ = -0.05 * e;
            sy = 1 + 0.04 * e;
            glowBoost = 1.0 + 0.75 * e;
          } else if (p < 0.62) {
            const t = (p - 0.45) / 0.17;
            const e = t * t * t;
            spineX = -0.44 + 1.10 * e;
            shoulderZ = 0.36 - 0.64 * e;
            armRaiseX = 2.28 - 1.38 * e;
            armSpreadZ = 0.34 - 0.52 * e;
            forearmCurlX = -0.25 + 0.40 * e;

            rigBobY = 0.03 * (1 - e);
            rigLungeZ = -0.05 + 0.21 * e;
            sx = 1 + 0.08 * e;
            sy = 1.04 - 0.12 * e;
            sz = 1 + 0.08 * e;
            glowBoost = 1.75 + 0.45 * e;
          } else if (p < 0.80) {
            const t = (p - 0.62) / 0.18;
            const vib = Math.sin(t * Math.PI * 5) * (1 - t);
            spineX = 0.66 * (1 - t * 0.22) + vib * 0.07;
            shoulderZ = -0.28 * (1 - t * 0.25);
            armRaiseX = 0.90 * (1 - t * 0.20) + vib * 0.08;
            armSpreadZ = -0.18 * (1 - t * 0.3);
            forearmCurlX = 0.15 * (1 - t * 0.3);

            rigRollZ = vib * 0.05;
            rigLungeZ = 0.16 * (1 - t * 0.28);
            sx = 1.08 - 0.04 * t;
            sy = 0.92 + 0.04 * t;
            sz = 1.08 - 0.04 * t;
            glowBoost = 2.2 * (1 - t * 0.45);
          } else {
            const t = (p - 0.80) / 0.20;
            const e = t * t * (3 - 2 * t);
            spineX = 0.515 * (1 - e);
            shoulderZ = -0.21 * (1 - e);
            armRaiseX = 0.72 * (1 - e);
            armSpreadZ = -0.126 * (1 - e);
            forearmCurlX = 0.105 * (1 - e);

            rigLungeZ = 0.115 * (1 - e);
            sx = 1.04 - 0.04 * e;
            sy = 0.96 + 0.04 * e;
            sz = 1.04 - 0.04 * e;
            glowBoost = 1.21 - 0.21 * e;
          }

          this._applyAttackBonePose(entry.bones, entry.attackBlend, spineX, shoulderZ, armRaiseX, armSpreadZ, forearmCurlX);
        } else if (u.isMoving && u.dropLanded && !u.stunned) {
          if (u.stompShakeTimer > 0) {
            const s = Math.min(1, u.stompShakeTimer / 0.11);
            sx = 1 + 0.025 * s;
            sy = 1 - 0.03 * s;
            sz = 1 + 0.025 * s;
          }
        } else if (u.dropLanded) {
          const breath = Math.sin(time * 2.4 + u.id * 1.3);
          sy = 1 + breath * 0.012;
          sx = 1 - breath * 0.006;
          sz = 1 - breath * 0.006;
        }
      }

      // Drop-in touchdown squash bounce
      if (entry.landedTimer > 0) {
        const s = entry.landedTimer / 0.20;
        const wave = Math.sin(s * Math.PI);
        sx *= 1 + 0.11 * wave;
        sz *= 1 + 0.11 * wave;
        sy *= 1 - 0.13 * wave;
      }

      if (u.stunned && !u.frozen) {
        rigRollZ += Math.sin(time * 48 + u.id) * 0.08;
      } else if (u.electrocuted && !u.frozen) {
        const eInt = Math.max(0.25, u.electrocutionIntensity ?? 0.7);
        rigRollZ += Math.sin(time * 52 + u.id * 1.9) * 0.045 * eInt;
      }
      if ((entry.hitRecoilTimer || 0) > 0) {
        const recP = (entry.hitRecoilTimer || 0) / 0.14;
        const recWave = Math.sin(recP * Math.PI);
        rigPitchX -= 0.12 * recWave;
        rigYawY += (entry.hitRecoilYaw || 0) * recWave;
        rigLungeZ -= 0.08 * recWave;
      }

      entry.root.position.set(u.ix + u.recoilX, dropY3d, u.iy + u.recoilY);
      entry.root.scale.set(unitHeight3d * aspectCorrX, unitHeight3d, unitHeight3d * aspectCorrX);
      entry.root.rotation.set(0, entry.yaw, 0);

      const flightOffsetY =
        entryIsDragon
          ? BABY_DRAGON_FLIGHT_Y
          : entry.modelKind === 'volcanic_titan'
            ? VOLCANIC_TITAN_FLIGHT_Y * (u.isDying ? Math.max(0, 1 - (u.deathProgress || 0) * 1.15) : 1)
            : 0;
      entry.rig.position.set(0, flightOffsetY + rigBobY, rigLungeZ);
      entry.rig.rotation.set(rigPitchX, rigYawY, rigRollZ);
      entry.rig.scale.set(sx, sy, sz);

      if (entry.weaponObject || entry.rightHandBone) {
        entry.root.updateMatrixWorld(true);
        const wSource = entry.weaponObject || entry.rightHandBone!;
        wSource.getWorldPosition(_fxPos);
        this.recentWeaponOrigins.set(u.id, { x: _fxPos.x, y: _fxPos.y, z: _fxPos.z });
      }

      // Self-expiring hit flash guard + unified 90ms #fff3e0 DamageFlashSystem shader pulse
      const isNewDamageHit =
        u.flashMs > 0 && (entry.lastInputFlashMs <= 0 || u.flashMs > entry.lastInputFlashMs + 4);
      if (isNewDamageHit) {
        this.damageFlashSystem.triggerDamageFlash(entry.model);
        entry.hitRecoilTimer = Math.max(entry.hitRecoilTimer || 0, entry.modelKind === 'rock_golem' ? 0.16 : 0.14);
        entry.hitRecoilYaw = (Math.random() - 0.5) * 0.20;
        if (entry.modelKind === 'rock_golem') {
          this._spawnStoneGravel(entry, unitHeight3d, aspectCorrX, 4, true);
          if (entry.rockGolemFx) {
            entry.rockGolemFx.baseHitFlashTimer = 0.16;
          }
        } else if (entry.modelKind === 'valkyrie' && entry.valkyrieFx) {
          entry.valkyrieFx.baseHitFlashTimer = 0.14;
        }
        if (u.volcanicShieldActive) {
          entry.shieldRippleTimer = 0.24;
        }
      }
      if (u.flashMs > 0) {
        if (isNewDamageHit) {
          entry.flashRemainingMs = Math.min(100, u.flashMs);
        } else {
          entry.flashRemainingMs = Math.max(0, entry.flashRemainingMs - dt * 1000);
        }
      } else {
        entry.flashRemainingMs = 0;
      }
      entry.lastInputFlashMs = u.flashMs;

      // Visual-only Rage kinetic empowerment motes & sparkles + 2.0s Electrocution crackling sparks
      if (u.raged && u.dropLanded && !u.frozen && !u.isDying && this.scene) {
        entry.rageTrailAccum = (entry.rageTrailAccum || 0) + dt;
        const rStep = u.isMoving ? 0.08 : 0.14;
        if (entry.rageTrailAccum >= rStep) {
          entry.rageTrailAccum %= rStep;
          this.spellZones3d.emitUnitRageParticles(u.ix, dropY3d, u.iy, u.dx, u.dy, unitHeight3d, u.isMoving);
        }
      }
      if (u.electrocuted && u.dropLanded && !u.isDying && this.scene) {
        entry.electroSparkAccum = (entry.electroSparkAccum || 0) + dt;
        if (entry.electroSparkAccum >= 0.095) {
          entry.electroSparkAccum %= 0.095;
          if (this.arcaneParticles.length < 185) {
            const ang = Math.random() * Math.PI * 2;
            const mat = new THREE.MeshBasicMaterial({
              color: Math.random() < 0.5 ? 0x7dd3fc : 0xe0f2fe,
              transparent: true,
              opacity: 0.94,
              blending: THREE.AdditiveBlending,
              depthWrite: false
            });
            const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
            const sc = 0.52 + Math.random() * 0.44;
            mesh.position.set(
              u.ix + Math.cos(ang) * 6,
              Math.max(3, unitHeight3d * 0.45 + Math.random() * 6),
              u.iy + Math.sin(ang) * 6
            );
            mesh.scale.setScalar(sc);
            mesh.renderOrder = 16;
            this.scene.add(mesh);
            this.arcaneParticles.push({
              mesh,
              mat,
              vx: Math.cos(ang) * 18,
              vy: 10 + Math.random() * 14,
              vz: Math.sin(ang) * 18,
              life: 0.16,
              maxLife: 0.16,
              baseScale: sc
            });
          }
        }
      }

      if (this.contactShadowSystem && !u.isDying) {
        const shadowDiam = computeContactShadowScale(
          unitHeight3d,
          entry.modelKind,
          entry.isGolemite,
          u.dropOffsetY,
          u.dropAlpha
        );
        if (shadowDiam > 0.01) {
          this.contactShadowSystem.pushShadow(
            u.ix + u.recoilX,
            u.iy + u.recoilY,
            shadowDiam * aspectCorrX,
            shadowDiam * aspectCorrX * 0.86
          );
        }
      }

      if (entry.punchFlashTimer && entry.punchFlashTimer > 0) {
        entry.punchFlashTimer = Math.max(0, entry.punchFlashTimer - dt);
      }
      if (entry.healFlashTimer && entry.healFlashTimer > 0) {
        entry.healFlashTimer = Math.max(0, entry.healFlashTimer - dt);
      }

      if (entry.modelKind === 'healer_cleric' && u.dropLanded && !u.frozen && !u.isDying) {
        const isCasting = (entry.healerCrystalPulse || 0) > 0.22;
        const interval = isCasting ? 0.095 : 0.19;
        entry.healerStaffParticleAccum = (entry.healerStaffParticleAccum || 0) + dt;
        if (entry.healerStaffParticleAccum >= interval) {
          entry.healerStaffParticleAccum %= interval;
          const staffTipSource = entry.healerCrystalGroup || entry.weaponObject;
          if (staffTipSource) {
            staffTipSource.getWorldPosition(_fxPos);
            this._spawnHealerStaffParticle(_fxPos.x, _fxPos.y, _fxPos.z, isCasting);
          }
        }
      } else if (entry.modelKind === 'golden_crossbowman' && u.dropLanded && !u.frozen && !u.isDying) {
        const ap = u.attackProgress;
        if (ap < 0 || ap < 0.2) {
          entry.goldenShotBurstFired = false;
        }
        if (ap >= 0.16 && ap <= 0.64 && entry.weaponObject) {
          entry.goldenWeaponParticleAccum = (entry.goldenWeaponParticleAccum || 0) + dt;
          if (entry.goldenWeaponParticleAccum >= 0.075) {
            entry.goldenWeaponParticleAccum %= 0.075;
            entry.weaponObject.getWorldPosition(_fxPos);
            this._spawnCrossbowWeaponParticle(_fxPos.x, _fxPos.y, _fxPos.z, false);
          }
          if (ap >= 0.44 && !entry.goldenShotBurstFired) {
            entry.goldenShotBurstFired = true;
            entry.weaponObject.getWorldPosition(_fxPos);
            for (let si = 0; si < 3; si++) {
              this._spawnCrossbowWeaponParticle(_fxPos.x, _fxPos.y, _fxPos.z, true);
            }
          }
        }
      }

      if (entry.modelKind === 'stone_golem' && u.dropLanded && !u.frozen) {
        this._stepStoneGolemGravelEmitter(entry, u, dt, unitHeight3d, aspectCorrX, isNewDamageHit);
      } else if (entry.modelKind === 'magma_colossus') {
        const magmaPulse = 0.45 + Math.sin(time * 4.5) * 0.35;
        if (entry.magmaPointLight) {
          const lightDist = 3.8 * Math.max(24, unitHeight3d * 0.62);
          entry.magmaPointLight.distance = lightDist;
          if (u.frozen) {
            entry.magmaPointLight.intensity = 0.25;
          } else {
            entry.magmaPointLight.intensity = (1.1 + (magmaPulse / 0.8) * 0.55) * glowBoost;
          }
        }
        if (entry.magmaGroundGlowMesh && entry.magmaGroundGlowMat) {
          entry.magmaGroundGlowMesh.visible = u.dropLanded && !u.frozen;
          const glowPulse = 0.72 + 0.28 * Math.sin(time * 4.5);
          entry.magmaGroundGlowMat.opacity =
            Math.min(0.68, (0.28 + 0.14 * glowPulse) * glowBoost) * (u.dropAlpha < 0.99 ? u.dropAlpha : 1);
          const groundScale = 0.95 + 0.10 * Math.sin(time * 4.5);
          entry.magmaGroundGlowMesh.scale.set(groundScale, groundScale, 1);
        }
        if (u.dropLanded && !u.frozen && !u.isDying) {
          this._stepMagmaColossusWalkingVfx(entry, u, dt, unitHeight3d, aspectCorrX);
        }
      }

      const useUnifiedFlash = worldStyleConfig.enabled && worldStyleConfig.damageFlashEnabled;
      const flashRatio =
        !useUnifiedFlash && entry.flashRemainingMs > 0
          ? Math.min(0.35, (entry.flashRemainingMs / 100) * 0.35)
          : 0;
      const healShimmer =
        !u.frozen && !u.isDying && flashRatio <= 0 && (entry.healFlashTimer || 0) > 0
          ? Math.sin(Math.max(0, Math.min(1, (entry.healFlashTimer || 0) / HEAL_FLASH_DURATION)) * Math.PI)
          : 0;
      const warmImpactRatio =
        entry.modelKind === 'stone_golem' && entry.punchFlashTimer && entry.punchFlashTimer > 0
          ? Math.min(1, entry.punchFlashTimer / 0.18)
          : 0;
      const needsAlpha = u.dropAlpha < 0.99;

      const freezeAmt = entry.freezeBlend ?? (u.frozen ? 1 : 0);
      const electroFlicker = u.electrocuted
        ? (0.38 + 0.34 * Math.abs(Math.sin(time * 42 + u.id * 1.7))) * Math.max(0.35, u.electrocutionIntensity ?? 0.8)
        : 0;

      for (const unif of entry.uniformsList) {
        unif.uTeamColor.value.copy(entry.baseTeamColor);
        unif.uGlowBoost.value = glowBoost;
        unif.uFlashAmount.value = flashRatio;
        unif.uTime.value = time;
      }
      for (const runicUnif of entry.runicUniformsList) {
        runicUnif.uGlowBoost.value = glowBoost;
        runicUnif.uFlashAmount.value = flashRatio;
      }
      for (const mat of entry.materials) {
        if (!mat) continue;
        if (mat.userData?.isVolcanicHelperMat) {
          mat.transparent = true;
          mat.opacity = 0;
          mat.depthWrite = false;
          continue;
        }
        const targetTransparent = entry.modelKind !== 'stone_golem' && needsAlpha;
        if (mat.transparent !== targetTransparent) {
          mat.transparent = targetTransparent;
          mat.needsUpdate = true;
        }
        mat.opacity = needsAlpha ? u.dropAlpha : 1;
        const colorCapable = 'color' in mat && mat.color && typeof mat.color.setHex === 'function';
        const emissiveCapable = 'emissive' in mat && mat.emissive && typeof mat.emissive.setHex === 'function';
        if (entry.modelKind === 'classic_skeleton' || entry.modelKind === 'stone_golem' || entry.modelKind === 'royal_knight' || entry.modelKind === 'spiny_chestnut') {
          const baseColorHex =
            typeof mat.userData?.baseColorHex === 'number'
              ? mat.userData.baseColorHex
              : entry.modelKind === 'spiny_chestnut'
                ? 0xffffff
                : entry.modelKind === 'stone_golem'
                  ? 0xffffff
                  : entry.modelKind === 'royal_knight'
                    ? 0x4f6482
                    : 0xffffff;
          const baseRgb = Array.isArray(mat.userData?.baseRgb) ? (mat.userData.baseRgb as [number, number, number]) : null;
          const baseEmissiveHex =
            typeof mat.userData?.baseEmissiveHex === 'number'
              ? mat.userData.baseEmissiveHex
              : entry.modelKind === 'royal_knight'
                ? 0x0f172a
                : 0xdbeafe;
          const baseIntensity =
            typeof mat.userData?.baseEmissiveIntensity === 'number'
              ? mat.userData.baseEmissiveIntensity
              : entry.modelKind === 'royal_knight'
                ? 0.08
                : 1.4;
          if (colorCapable) {
            if (entry.modelKind === 'stone_golem') {
              mat.color.setRGB(1.85, 1.9, 2.0);
              if (warmImpactRatio > 0) {
                mat.color.lerp(_stoneWarmTint, 0.18 * warmImpactRatio);
              }
            } else if (baseRgb) {
              mat.color.setRGB(baseRgb[0], baseRgb[1], baseRgb[2]);
            } else {
              mat.color.setHex(baseColorHex);
            }
            if (freezeAmt > 0.03) {
              mat.color.lerp(_spellFreezeColor, Math.min(1, freezeAmt * 0.92));
            } else if (u.poisoned) {
              mat.color.lerp(_spellPoisonColor, 0.42);
            } else if (u.chilled) {
              mat.color.lerp(_spellFreezeColor, 0.46);
            } else if (u.raged) {
              mat.color.lerp(_spellRageColor, 0.26);
            }
          }
          if (emissiveCapable) {
            if (flashRatio > 0) {
              mat.emissive.setHex(0xffffff);
              mat.emissiveIntensity = Math.max(baseIntensity, 0.9 + flashRatio);
            } else if (freezeAmt > 0.08) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = THREE.MathUtils.lerp(baseIntensity, 0.68, freezeAmt);
            } else if (electroFlicker > 0.05) {
              mat.emissive.copy(_electricTintColor);
              mat.emissiveIntensity = Math.max(baseIntensity, 0.38 + electroFlicker * 0.65);
            } else if (u.burning) {
              mat.emissive.copy(_burnEmissiveColor);
              mat.emissiveIntensity = Math.max(0.55, baseIntensity * 0.9 + 0.18 * Math.sin(time * 16 + u.id));
            } else if (u.poisoned) {
              mat.emissive.setHex(POISON_TINT_HEX);
              mat.emissiveIntensity = Math.max(0.45, baseIntensity * 0.75);
            } else if (u.chilled) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = Math.max(0.38, baseIntensity * 0.65);
            } else if (u.raged) {
              mat.emissive.copy(_rageEmissiveColor);
              mat.emissiveIntensity = Math.max(0.44, baseIntensity * 0.85) + 0.12 * Math.sin(time * 9.5 + u.id);
            } else {
              mat.emissive.setHex(baseEmissiveHex);
              if (warmImpactRatio > 0) {
                mat.emissive.lerp(_stoneWarmEmissive, 0.48 * warmImpactRatio);
                mat.emissiveIntensity = baseIntensity + (baseIntensity > 0 ? 0.95 : 0.24) * warmImpactRatio;
              } else {
                mat.emissiveIntensity = baseIntensity;
              }
            }
          }
        } else if (entry.modelKind === 'zombie') {
          const baseColorHex = entry.team === 'red' ? ZOMBIE_RED_TINT_HEX : 0xffffff;
          if (colorCapable) {
            mat.color.setHex(baseColorHex);
            if (freezeAmt > 0.03) {
              mat.color.lerp(_spellFreezeColor, Math.min(1, freezeAmt * 0.92));
            } else if (u.poisoned) {
              mat.color.lerp(_spellPoisonColor, 0.42);
            } else if (u.chilled) {
              mat.color.lerp(_spellFreezeColor, 0.46);
            } else if (u.raged) {
              mat.color.lerp(_spellRageColor, 0.30);
            }
          }
          if (emissiveCapable) {
            if (flashRatio > 0) {
              mat.emissive.setHex(0xffffff);
              mat.emissiveIntensity = flashRatio;
            } else if (freezeAmt > 0.08) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = 0.54 * freezeAmt;
            } else if (electroFlicker > 0.05) {
              mat.emissive.copy(_electricTintColor);
              mat.emissiveIntensity = 0.34 + electroFlicker * 0.55;
            } else if (u.burning) {
              mat.emissive.copy(_burnEmissiveColor);
              mat.emissiveIntensity = 0.48 + 0.16 * Math.sin(time * 16 + u.id);
            } else if (u.poisoned) {
              mat.emissive.setHex(POISON_TINT_HEX);
              mat.emissiveIntensity = 0.34;
            } else if (u.chilled) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = 0.32;
            } else if (u.raged) {
              mat.emissive.setHex(RAGE_TINT_HEX);
              mat.emissiveIntensity = 0.44;
            } else {
              const restHex =
                typeof mat.userData?.baseEmissiveHex === 'number'
                  ? mat.userData.baseEmissiveHex
                  : worldStyleConfig.shadowLiftHex;
              const restInt =
                typeof mat.userData?.baseEmissiveIntensity === 'number'
                  ? mat.userData.baseEmissiveIntensity
                  : worldStyleConfig.shadowLiftIntensity;
              if (mat.emissive.getHex() !== restHex || mat.emissiveIntensity !== restInt) {
                mat.emissive.setHex(restHex);
                mat.emissiveIntensity = restInt;
              }
            }
          }
        } else if (entry.modelKind === 'fungus') {
          const baseEmissiveHex = entry.team === 'blue' ? FUNGUS_BLUE_EMISSIVE : FUNGUS_RED_EMISSIVE;
          const baseIntensity =
            entry.team === 'blue' ? FUNGUS_BLUE_EMISSIVE_INTENSITY : FUNGUS_RED_EMISSIVE_INTENSITY;
          if (emissiveCapable) {
            if (flashRatio > 0) {
              mat.emissive.setHex(baseEmissiveHex).lerp(DEATH_BLUE_CORE, Math.min(0.45, flashRatio));
              mat.emissiveIntensity = Math.min(
                worldStyleConfig.maxPreservedEmissiveIntensity,
                baseIntensity * glowBoost + flashRatio * 0.9
              );
            } else {
              mat.emissive.setHex(baseEmissiveHex);
              mat.emissiveIntensity = Math.min(
                worldStyleConfig.maxPreservedEmissiveIntensity,
                baseIntensity * glowBoost
              );
            }
          }
        } else if (isKayKitModelKind(entry.modelKind)) {
          const baseColorHex =
            mat.userData?.preserveOwnColor && typeof mat.userData?.baseColorHex === 'number'
              ? mat.userData.baseColorHex
              : 0xffffff;
          const baseEmissiveHex =
            typeof mat.userData?.baseEmissiveHex === 'number'
              ? mat.userData.baseEmissiveHex
              : worldStyleConfig.shadowLiftHex;
          const baseIntensity =
            typeof mat.userData?.baseEmissiveIntensity === 'number'
              ? mat.userData.baseEmissiveIntensity
              : worldStyleConfig.shadowLiftIntensity;
          if (colorCapable) {
            mat.color.setHex(baseColorHex);
            if (freezeAmt > 0.03) {
              mat.color.lerp(_spellFreezeColor, Math.min(1, freezeAmt * 0.92));
            } else if (u.poisoned) {
              mat.color.lerp(_spellPoisonColor, 0.45);
            } else if (u.chilled) {
              mat.color.lerp(_spellFreezeColor, 0.46);
            } else if (u.raged) {
              mat.color.lerp(_spellRageColor, 0.26);
            }
          }
          if (emissiveCapable) {
            if (flashRatio > 0) {
              mat.emissive.setHex(0xffffff);
              mat.emissiveIntensity = flashRatio * 0.85;
            } else if (freezeAmt > 0.08) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = THREE.MathUtils.lerp(baseIntensity, 0.58, freezeAmt);
            } else if (electroFlicker > 0.05) {
              mat.emissive.copy(_electricTintColor);
              mat.emissiveIntensity = Math.max(baseIntensity, 0.35 + electroFlicker * 0.55);
            } else if (u.burning) {
              mat.emissive.copy(_burnEmissiveColor);
              mat.emissiveIntensity = 0.52 + 0.16 * Math.sin(time * 16 + u.id);
            } else if (u.poisoned) {
              mat.emissive.setHex(POISON_TINT_HEX);
              mat.emissiveIntensity = 0.36;
            } else if (u.chilled) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = 0.32;
            } else if (u.raged) {
              mat.emissive.copy(_rageEmissiveColor);
              mat.emissiveIntensity = 0.42 + 0.12 * Math.sin(time * 9.5 + u.id);
            } else {
              mat.emissive.setHex(baseEmissiveHex);
              mat.emissiveIntensity = baseIntensity;
            }
          }
        } else if (entry.modelKind === 'fire_demon' || entry.modelKind === 'elixir_miner' || entry.modelKind === 'necromancer' || entry.modelKind === 'rock_golem' || entry.modelKind === 'valkyrie') {
          const isAnimatedCore =
            (entry.modelKind === 'fire_demon' &&
              entry.fireDemonFx &&
              (mat === entry.fireDemonFx.swordCoreMat ||
                mat === entry.fireDemonFx.chestCoreMat ||
                mat === entry.fireDemonFx.magmaMat)) ||
            (entry.modelKind === 'rock_golem' &&
              entry.rockGolemFx &&
              (mat === entry.rockGolemFx.amberCoreMat ||
                mat === entry.rockGolemFx.amberCrackMat ||
                mat === entry.rockGolemFx.amberEyeMat));
          const hasBuffTint =
            flashRatio > 0 ||
            freezeAmt > 0.03 ||
            electroFlicker > 0.05 ||
            u.burning ||
            u.poisoned ||
            u.chilled ||
            u.raged;
          if (hasBuffTint && !isAnimatedCore) {
            if (!mat.userData.__buffTintSaved) {
              mat.userData.__buffTintSaved = true;
              mat.userData.__buffOrigColorHex = colorCapable ? mat.color.getHex() : null;
              mat.userData.__buffOrigEmissiveHex = emissiveCapable ? mat.emissive.getHex() : null;
              mat.userData.__buffOrigEmissiveInt = emissiveCapable ? mat.emissiveIntensity : null;
            }
            const origCol = typeof mat.userData.__buffOrigColorHex === 'number' ? mat.userData.__buffOrigColorHex : 0xffffff;
            const origEm = typeof mat.userData.__buffOrigEmissiveHex === 'number' ? mat.userData.__buffOrigEmissiveHex : 0x000000;
            const origEmInt = typeof mat.userData.__buffOrigEmissiveInt === 'number' ? mat.userData.__buffOrigEmissiveInt : 0;
            if (colorCapable) {
              mat.color.setHex(origCol);
              if (freezeAmt > 0.03) {
                mat.color.lerp(_spellFreezeColor, Math.min(1, freezeAmt * 0.90));
              } else if (u.poisoned) {
                mat.color.lerp(_spellPoisonColor, 0.42);
              } else if (u.chilled) {
                mat.color.lerp(_spellFreezeColor, 0.45);
              } else if (u.raged) {
                mat.color.lerp(_spellRageColor, 0.25);
              }
            }
            if (emissiveCapable) {
              if (flashRatio > 0) {
                mat.emissive.setHex(0xffffff);
                mat.emissiveIntensity = Math.max(origEmInt, flashRatio * 0.85);
              } else if (freezeAmt > 0.08) {
                mat.emissive.setHex(0x38bdf8);
                mat.emissiveIntensity = THREE.MathUtils.lerp(origEmInt, 0.62, freezeAmt);
              } else if (electroFlicker > 0.05) {
                mat.emissive.copy(_electricTintColor);
                mat.emissiveIntensity = Math.max(origEmInt, 0.35 + electroFlicker * 0.55);
              } else if (u.burning) {
                mat.emissive.copy(_burnEmissiveColor);
                mat.emissiveIntensity = Math.max(origEmInt, 0.52 + 0.16 * Math.sin(time * 16 + u.id));
              } else if (u.poisoned) {
                mat.emissive.setHex(origEm).lerp(_spellPoisonColor, 0.72);
                mat.emissiveIntensity = Math.max(origEmInt, 0.40);
              } else if (u.chilled) {
                mat.emissive.setHex(0x38bdf8);
                mat.emissiveIntensity = Math.max(origEmInt, 0.34);
              } else if (u.raged) {
                mat.emissive.setHex(origEm).lerp(_rageEmissiveColor, 0.75);
                mat.emissiveIntensity = Math.max(origEmInt, 0.42) + 0.12 * Math.sin(time * 9.5 + u.id);
              }
            }
          } else if (mat.userData?.__buffTintSaved) {
            if (colorCapable && typeof mat.userData.__buffOrigColorHex === 'number') {
              mat.color.setHex(mat.userData.__buffOrigColorHex);
            }
            if (emissiveCapable) {
              if (typeof mat.userData.__buffOrigEmissiveHex === 'number') {
                mat.emissive.setHex(mat.userData.__buffOrigEmissiveHex);
              }
              if (typeof mat.userData.__buffOrigEmissiveInt === 'number') {
                mat.emissiveIntensity = mat.userData.__buffOrigEmissiveInt;
              }
            }
            mat.userData.__buffTintSaved = false;
          }
        } else if (entry.modelKind === 'magma_colossus') {
          const baseRgb = Array.isArray(mat.userData?.baseRgb)
            ? (mat.userData.baseRgb as [number, number, number])
            : [1.14, 1.06, 1.02];
          const magmaPulseIntensity = 0.45 + Math.sin(time * 4.5) * 0.35;
          if (colorCapable) {
            mat.color.setRGB(baseRgb[0], baseRgb[1], baseRgb[2]);
            if (freezeAmt > 0.03) mat.color.lerp(_spellFreezeColor, Math.min(1, freezeAmt * 0.92));
            else if (u.poisoned) mat.color.lerp(_spellPoisonColor, 0.40);
            else if (u.chilled) mat.color.lerp(_spellFreezeColor, 0.44);
            else if (u.raged) mat.color.lerp(_spellRageColor, 0.30);
          }
          if (emissiveCapable) {
            if (flashRatio > 0) {
              mat.emissive.setHex(0xffffff);
              mat.emissiveIntensity = Math.max(magmaPulseIntensity, 1.15 + flashRatio);
            } else if (freezeAmt > 0.08) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = THREE.MathUtils.lerp(magmaPulseIntensity, 0.72, freezeAmt);
            } else if (electroFlicker > 0.05) {
              mat.emissive.copy(_electricTintColor);
              mat.emissiveIntensity = Math.max(magmaPulseIntensity, 0.65 + electroFlicker * 0.55);
            } else if (u.burning) {
              mat.emissive.copy(_burnEmissiveColor);
              mat.emissiveIntensity = Math.min(worldStyleConfig.maxPreservedEmissiveIntensity, Math.max(magmaPulseIntensity, 0.85));
            } else if (u.poisoned) {
              mat.emissive.setHex(POISON_TINT_HEX);
              mat.emissiveIntensity = 0.75;
            } else if (u.chilled) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = 0.68;
            } else if (u.raged) {
              mat.emissive.setHex(RAGE_TINT_HEX);
              mat.emissiveIntensity = 0.88;
            } else {
              mat.emissive.setHex(0xff5500);
              mat.emissiveIntensity = Math.min(
                worldStyleConfig.maxPreservedEmissiveIntensity,
                magmaPulseIntensity * glowBoost
              );
            }
          }
        } else if (entry.modelKind === 'volcanic_titan') {
          const baseRgb = Array.isArray(mat.userData?.baseRgb)
            ? (mat.userData.baseRgb as [number, number, number])
            : [1, 1, 1];
          const hasEmissiveMap = 'emissiveMap' in mat && Boolean(mat.emissiveMap);
          const baseEmissiveHex =
            typeof mat.userData?.baseEmissiveHex === 'number'
              ? mat.userData.baseEmissiveHex
              : (hasEmissiveMap ? 0xffffff : 0x000000);
          const baseIntensity =
            typeof mat.userData?.baseEmissiveIntensity === 'number'
              ? mat.userData.baseEmissiveIntensity
              : (hasEmissiveMap ? 0.85 : 0);
          if (colorCapable) {
            mat.color.setRGB(baseRgb[0], baseRgb[1], baseRgb[2]);
            if (freezeAmt > 0.03) mat.color.lerp(_spellFreezeColor, Math.min(1, freezeAmt * 0.92));
            else if (u.poisoned) mat.color.lerp(_spellPoisonColor, 0.40);
            else if (u.chilled) mat.color.lerp(_spellFreezeColor, 0.44);
            else if (u.raged) mat.color.lerp(_spellRageColor, 0.30);
          }
          if (emissiveCapable) {
            if (flashRatio > 0) {
              mat.emissive.setHex(0xffffff);
              mat.emissiveIntensity = Math.max(baseIntensity, 1.15 + flashRatio);
            } else if (freezeAmt > 0.08) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = THREE.MathUtils.lerp(baseIntensity, 0.72, freezeAmt);
            } else if (electroFlicker > 0.05) {
              mat.emissive.copy(_electricTintColor);
              mat.emissiveIntensity = Math.max(baseIntensity, 0.65 + electroFlicker * 0.55);
            } else if (u.burning) {
              mat.emissive.copy(_burnEmissiveColor);
              mat.emissiveIntensity = Math.max(baseIntensity, 1.45);
            } else if (u.poisoned) {
              mat.emissive.setHex(POISON_TINT_HEX);
              mat.emissiveIntensity = 0.75;
            } else if (u.chilled) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = 0.68;
            } else if (u.raged) {
              mat.emissive.setHex(RAGE_TINT_HEX);
              mat.emissiveIntensity = 0.88;
            } else {
              mat.emissive.setHex(baseEmissiveHex);
              mat.emissiveIntensity = Math.min(
                worldStyleConfig.maxPreservedEmissiveIntensity,
                baseIntensity * glowBoost
              );
            }
          }
        } else if (entry.modelKind === 'baby_dragon') {
          const baseRgb = Array.isArray(mat.userData?.baseRgb)
            ? (mat.userData.baseRgb as [number, number, number])
            : [1.12, 1.08, 1.15];
          const baseEmissiveHex =
            typeof mat.userData?.baseEmissiveHex === 'number'
              ? mat.userData.baseEmissiveHex
              : worldStyleConfig.shadowLiftHex;
          const baseIntensity =
            typeof mat.userData?.baseEmissiveIntensity === 'number'
              ? mat.userData.baseEmissiveIntensity
              : worldStyleConfig.shadowLiftIntensity;
          if (colorCapable) {
            mat.color.setRGB(baseRgb[0], baseRgb[1], baseRgb[2]);
            if (freezeAmt > 0.03) mat.color.lerp(_spellFreezeColor, Math.min(1, freezeAmt * 0.92));
            else if (u.poisoned) mat.color.lerp(_spellPoisonColor, 0.42);
            else if (u.chilled) mat.color.lerp(_spellFreezeColor, 0.44);
            else if (u.raged) mat.color.lerp(_spellRageColor, 0.30);
          }
          if (emissiveCapable) {
            if (flashRatio > 0) {
              mat.emissive.setHex(0xffffff);
              mat.emissiveIntensity = flashRatio * 0.85;
            } else if (freezeAmt > 0.08) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = THREE.MathUtils.lerp(baseIntensity, 0.65, freezeAmt);
            } else if (electroFlicker > 0.05) {
              mat.emissive.copy(_electricTintColor);
              mat.emissiveIntensity = Math.max(baseIntensity, 0.35 + electroFlicker * 0.55);
            } else if (u.burning) {
              mat.emissive.copy(_burnEmissiveColor);
              mat.emissiveIntensity = 0.55 + 0.16 * Math.sin(time * 16 + u.id);
            } else if (u.poisoned) {
              mat.emissive.setHex(POISON_TINT_HEX);
              mat.emissiveIntensity = 0.36;
            } else if (u.chilled) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = 0.36;
            } else if (u.raged) {
              mat.emissive.setHex(RAGE_TINT_HEX);
              mat.emissiveIntensity = 0.46;
            } else {
              mat.emissive.setHex(baseEmissiveHex);
              mat.emissiveIntensity = baseIntensity;
            }
          }
        } else if (entry.modelKind === 'ballista') {
          const baseRgb = Array.isArray(mat.userData?.baseRgb)
            ? (mat.userData.baseRgb as [number, number, number])
            : [1.0, 1.0, 1.0];
          const baseEmissiveHex =
            typeof mat.userData?.baseEmissiveHex === 'number'
              ? mat.userData.baseEmissiveHex
              : worldStyleConfig.shadowLiftHex;
          const baseIntensity =
            typeof mat.userData?.baseEmissiveIntensity === 'number'
              ? mat.userData.baseEmissiveIntensity
              : worldStyleConfig.shadowLiftIntensity;
          if (colorCapable) {
            mat.color.setRGB(baseRgb[0], baseRgb[1], baseRgb[2]);
            if (freezeAmt > 0.03) mat.color.lerp(_spellFreezeColor, Math.min(1, freezeAmt * 0.92));
            else if (u.poisoned) mat.color.lerp(_spellPoisonColor, 0.42);
            else if (u.chilled) mat.color.lerp(_spellFreezeColor, 0.44);
            else if (u.raged) mat.color.lerp(_spellRageColor, 0.30);
          }
          if (emissiveCapable) {
            if (flashRatio > 0) {
              mat.emissive.setHex(0xffffff);
              mat.emissiveIntensity = flashRatio * 0.85;
            } else if (freezeAmt > 0.08) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = THREE.MathUtils.lerp(baseIntensity, 0.65, freezeAmt);
            } else if (electroFlicker > 0.05) {
              mat.emissive.copy(_electricTintColor);
              mat.emissiveIntensity = Math.max(baseIntensity, 0.35 + electroFlicker * 0.55);
            } else if (u.burning) {
              mat.emissive.copy(_burnEmissiveColor);
              mat.emissiveIntensity = 0.55 + 0.16 * Math.sin(time * 16 + u.id);
            } else if (u.poisoned) {
              mat.emissive.setHex(POISON_TINT_HEX);
              mat.emissiveIntensity = 0.36;
            } else if (u.chilled) {
              mat.emissive.setHex(0x38bdf8);
              mat.emissiveIntensity = 0.36;
            } else if (u.raged) {
              mat.emissive.setHex(RAGE_TINT_HEX);
              mat.emissiveIntensity = 0.46;
            } else {
              mat.emissive.setHex(baseEmissiveHex);
              mat.emissiveIntensity = baseIntensity;
            }
          }
        }
        if (healShimmer > 0 && !u.frozen && !u.isDying && flashRatio <= 0 && !mat.userData?.isDruidCrystal) {
          if (!mat.userData.__healTintActive) {
            mat.userData.__healTintActive = true;
            if (colorCapable) mat.userData.__healOrigColor = mat.color.getHex();
            if (emissiveCapable) {
              mat.userData.__healOrigEmissive = mat.emissive.getHex();
              mat.userData.__healOrigEmissiveInt = mat.emissiveIntensity;
            }
          }
          if (colorCapable && typeof mat.userData.__healOrigColor === 'number') {
            mat.color.setHex(mat.userData.__healOrigColor).lerp(_healTintColor, 0.30 * healShimmer);
          }
          if (emissiveCapable && !u.burning && !u.poisoned && !u.chilled && !u.raged) {
            const origEm = typeof mat.userData.__healOrigEmissive === 'number' ? mat.userData.__healOrigEmissive : 0x000000;
            const origInt = typeof mat.userData.__healOrigEmissiveInt === 'number' ? mat.userData.__healOrigEmissiveInt : 0;
            mat.emissive.setHex(origEm).lerp(_healEmissiveColor, 0.62 * healShimmer);
            mat.emissiveIntensity = Math.min(
              worldStyleConfig.maxPreservedEmissiveIntensity,
              origInt + 0.52 * healShimmer
            );
          }
        } else if (mat.userData?.__healTintActive) {
          if (colorCapable && typeof mat.userData.__healOrigColor === 'number') {
            mat.color.setHex(mat.userData.__healOrigColor);
          }
          if (emissiveCapable) {
            if (typeof mat.userData.__healOrigEmissive === 'number') {
              mat.emissive.setHex(mat.userData.__healOrigEmissive);
            }
            if (typeof mat.userData.__healOrigEmissiveInt === 'number') {
              mat.emissiveIntensity = mat.userData.__healOrigEmissiveInt;
            }
          }
          mat.userData.__healTintActive = false;
        }
      }
      if (entry.modelKind === 'healer_cleric' && entry.healerCrystalMat && !u.frozen && flashRatio <= 0) {
        const pulse = entry.healerCrystalPulse || 0;
        const baseInt =
          typeof entry.healerCrystalMat.userData?.baseEmissiveIntensity === 'number'
            ? entry.healerCrystalMat.userData.baseEmissiveIntensity
            : 0.72;
        entry.healerCrystalMat.emissive.setHex(0x0ea5e9);
        entry.healerCrystalMat.emissiveIntensity = baseInt + pulse * 0.60;
        if (entry.healerCrystalAuraMat) {
          entry.healerCrystalAuraMat.opacity = needsAlpha
            ? 0.22 * u.dropAlpha
            : 0.18 + pulse * 0.18;
        }
        if (entry.healerCrystalAuraMesh) {
          entry.healerCrystalAuraMesh.scale.setScalar(1.0 + pulse * 0.32);
        }
      }
      for (const omat of entry.outlineMaterials) {
        if (omat.userData?.isRoyalShadowDisc) {
          omat.visible = !worldStyleConfig.enabled || !worldStyleConfig.contactShadowsEnabled;
        }
        if (omat.transparent !== needsAlpha) {
          omat.transparent = needsAlpha;
          omat.needsUpdate = true;
        }
        omat.opacity = needsAlpha ? u.dropAlpha : 1;
      }
    }

    // Remove stale living units
    for (const [id, entry] of this.activeUnits.entries()) {
      if (!seenIds.has(id)) {
        this._cleanupUnit(entry);
        this.activeUnits.delete(id);
      }
    }

    // 4. Step dying 3D unit choreography tailored to modelKind
    for (let i = this.dyingUnits.length - 1; i >= 0; i--) {
      const d = this.dyingUnits[i];
      d.elapsed += dt;
      const p = Math.min(1, d.elapsed / d.duration);

      let scX = 1;
      let scY = 1;
      let scZ = 1;
      let glowBoost = 1.0;
      let flashAmt = 0;
      let rotX = 0;
      let rotY = 0;
      let rotZ = 0;
      let offsetY = 0;
      const coreTint = d.baseTeamColor.b > d.baseTeamColor.r ? DEATH_BLUE_CORE : DEATH_RED_CORE;

      if (d.modelKind === 'healer_cleric') {
        const ease = 1 - Math.pow(p, 1.8);
        offsetY = p * 0.9;
        rotY = p * 1.1;
        scX = Math.max(0.08, ease);
        scY = Math.max(0.08, ease * (1 + 0.18 * p));
        scZ = Math.max(0.08, ease);
      } else if (d.modelKind === 'baby_dragon' || d.modelKind === 'volcanic_titan') {
        const ease = 1 - Math.pow(p, 2.0);
        offsetY = -p * 0.65;
        rotX = p * 0.95;
        rotY = p * 2.4;
        rotZ = Math.sin(p * Math.PI) * 0.45;
        scX = Math.max(0.06, ease);
        scY = Math.max(0.06, ease);
        scZ = Math.max(0.06, ease);
      } else if (d.modelKind === 'spiny_chestnut' || d.modelKind === 'fungus') {
        const squash = p < 0.35 ? 1 + 0.25 * (p / 0.35) : Math.max(0.05, 1.25 * (1 - (p - 0.35) / 0.65));
        scX = squash;
        scZ = squash;
        scY = p < 0.35 ? 1 - 0.35 * (p / 0.35) : Math.max(0.04, 0.65 * (1 - (p - 0.35) / 0.65));
        rotY = p * 0.9;
      } else if (d.modelKind === 'royal_knight') {
        // Kneel / fall forward smoothly
        const fall = Math.pow(p, 0.72);
        rotX = fall * 1.28;
        offsetY = -fall * 0.45;
        const shrink = p < 0.5 ? 1 : Math.max(0.1, 1 - (p - 0.5) / 0.5);
        scX = shrink;
        scY = shrink;
        scZ = shrink;
      } else if (d.modelKind === 'rock_golem') {
        const dp = computeRockGolemDeathPose(p);
        const rgFx = d.rockGolemFx;
        if (rgFx) {
          rgFx.amberCrackMat.emissiveIntensity = 0.95 * dp.coreFade;
          rgFx.amberCoreMat.emissiveIntensity = 1.30 * dp.coreFade;
          rgFx.amberEyeMat.emissiveIntensity = 1.35 * dp.coreFade;
          rgFx.hammerGroup.rotation.set(Math.PI * 0.40 + dp.hammerTiltX, 0.08, -0.14 + dp.hammerTiltZ);
          rgFx.hammerGroup.position.y = 0.06 + dp.hammerDropY;
          const lb = rgFx.legBones;
          if (lb.hips) {
            lb.hips.rotation.x = dp.hipsPitch;
          }
          if (lb.upperLegL) lb.upperLegL.rotation.x = dp.upperLegLPitch;
          if (lb.lowerLegL) lb.lowerLegL.rotation.x = dp.lowerLegLPitch;
          if (lb.upperLegR) lb.upperLegR.rotation.x = dp.upperLegRPitch;
          if (lb.lowerLegR) lb.lowerLegR.rotation.x = dp.lowerLegRPitch;
        }
        if (d.golemArms) {
          if (d.golemArms.chest) d.golemArms.chest.rotation.set(dp.chestPitch, 0, dp.chestRoll);
          if (d.golemArms.upperArmR) d.golemArms.upperArmR.rotation.set(dp.armRX, 0, dp.armRZ);
          if (d.golemArms.upperArmL) d.golemArms.upperArmL.rotation.set(dp.armLX, 0, dp.armLZ);
        }
        rotX = dp.chestPitch * 0.35;
        rotZ = dp.chestRoll * 0.5;
        offsetY = dp.hipsDropY * 0.36;
        const shrink = p < 0.65 ? 1 : Math.max(0.08, 1 - (p - 0.65) / 0.35);
        scX = shrink;
        scY = shrink;
        scZ = shrink;
      } else if (d.modelKind === 'valkyrie') {
        const dp = computeValkyrieDeathPose(p);
        const vFx = d.valkyrieFx;
        if (vFx) {
          vFx.spinTrailGroup.visible = false;
          const lb = vFx.legBones;
          if (lb.hips) lb.hips.rotation.x = dp.hipsPitch;
          if (lb.upperLegL) lb.upperLegL.rotation.x = dp.upperLegLPitch;
          if (lb.lowerLegL) lb.lowerLegL.rotation.x = dp.lowerLegLPitch;
          if (lb.upperLegR) lb.upperLegR.rotation.x = dp.upperLegRPitch;
          if (lb.lowerLegR) lb.lowerLegR.rotation.x = dp.lowerLegRPitch;
          vFx.axeGroup.rotation.set(0.14 + dp.axeTiltX, Math.PI * 0.45, -0.14 + dp.axeTiltZ);
          vFx.axeGroup.position.y = 0.04 + dp.axeDropY;
          vFx.ponytailRoot.rotation.x = 0.28 + dp.ponytailDropX;
          vFx.capeSeg0.rotation.x = 0.14 + dp.capeDropX;
        }
        if (d.golemArms) {
          if (d.golemArms.chest) d.golemArms.chest.rotation.set(dp.chestPitch, 0, dp.chestRoll);
          if (d.golemArms.upperArmR) d.golemArms.upperArmR.rotation.set(dp.armRX, 0, dp.armRZ);
          if (d.golemArms.upperArmL) d.golemArms.upperArmL.rotation.set(dp.armLX, 0, dp.armLZ);
        }
        rotX = dp.chestPitch * 0.42;
        rotZ = dp.chestRoll * 0.65;
        offsetY = dp.hipsDropY * 0.42;
        const shrink = p < 0.58 ? 1 : Math.max(0.08, 1 - (p - 0.58) / 0.42);
        scX = shrink;
        scY = shrink;
        scZ = shrink;
      } else if (isKayKitModelKind(d.modelKind) || d.modelKind === 'necromancer' || d.modelKind === 'fire_demon' || d.modelKind === 'elixir_miner' || d.modelKind === 'zombie' || d.modelKind === 'classic_skeleton' || d.modelKind === 'ballista') {
        // Dramatic backward collapse + ground sink
        const fall = Math.pow(p, 0.68);
        rotX = -fall * 1.22;
        rotZ = Math.sin(p * Math.PI * 1.5) * 0.16;
        offsetY = -fall * 0.42;
        const shrink = p < 0.48 ? 1 : Math.max(0.08, 1 - (p - 0.48) / 0.52);
        scX = shrink;
        scY = shrink;
        scZ = shrink;
      } else {
        // Golem / Colossus core overload + shatter shrink
        let sc = 1;
        if (p < 0.28) {
          const t = p / 0.28;
          sc = 1 + 0.14 * Math.sin(t * Math.PI);
          glowBoost = 1.0 + 3.8 * t;
          flashAmt = 0.7 * t;
          this.tmpColor.copy(d.baseTeamColor).lerp(coreTint, t * 0.85);
        } else {
          const t = (p - 0.28) / 0.72;
          const ease = 1 - Math.pow(t, 2.2);
          sc = Math.max(0.015, ease);
          glowBoost = 4.8 * (1 - t * 0.55);
          flashAmt = 0.7 * (1 - t);
          this.tmpColor.copy(coreTint);
        }
        const jitter = (1 - p) * 0.14;
        rotX = Math.sin(p * 34) * jitter;
        rotY = p * 0.55;
        rotZ = Math.cos(p * 41) * jitter;
        scX = sc;
        scY = sc;
        scZ = sc;
      }

      d.rig.position.y = offsetY;
      d.rig.rotation.set(rotX, rotY, rotZ);
      d.root.scale.set(d.baseScale * scX * aspectCorrX, d.baseScale * scY, d.baseScale * scZ * aspectCorrX);

      const alphaVal = Math.max(0, 1 - Math.max(0, (p - 0.42) / 0.58));
      for (const unif of d.uniformsList) {
        unif.uTeamColor.value.copy(this.tmpColor);
        unif.uGlowBoost.value = glowBoost;
        unif.uFlashAmount.value = flashAmt;
        unif.uTime.value = time;
      }
      for (const runicUnif of d.runicUniformsList) {
        runicUnif.uGlowBoost.value = glowBoost;
        runicUnif.uFlashAmount.value = flashAmt;
      }
      for (const mat of d.materials) {
        if (!mat.transparent) {
          mat.transparent = true;
          mat.needsUpdate = true;
        }
        mat.opacity = alphaVal;
      }
      for (const omat of d.outlineMaterials) {
        if (!omat.transparent) {
          omat.transparent = true;
          omat.needsUpdate = true;
        }
        omat.opacity = alphaVal;
      }
      if (d.royalAuraMats) {
        for (const item of d.royalAuraMats) {
          item.mat.opacity = item.baseOpacity * alphaVal;
        }
      }
      if (d.magmaPointLight) {
        d.magmaPointLight.intensity = 1.4 * alphaVal;
      }
      if (d.magmaGroundGlowMat) {
        d.magmaGroundGlowMat.opacity = 0.35 * alphaVal;
      }

      if (p >= 1) {
        this._cleanupDying(d);
        this.dyingUnits.splice(i, 1);
      }
    }

    // 5. Step pooled 3D Zombie 3-claw impact slashes (1 shared geometry + 1 shared additive material = 1 draw call)
    if (this.zombieClawInstanced) {
      let anyFxUpdated = false;
      const baseClawScale = arenaW * 0.024 * aspectCorrX;
      const baseClawY = 7 * aspectCorrY * TAN_PITCH;

      for (let i = 0; i < MAX_ZOMBIE_CLAW_FX; i++) {
        const fx = this.zombieClawPool[i];
        if (!fx.active) continue;
        anyFxUpdated = true;
        fx.elapsed += dt;
        const p = fx.elapsed / fx.duration;

        if (p >= 1) {
          fx.active = false;
          this.zombieClawInstanced.setMatrixAt(i, _zeroMat);
          this.zombieClawInstanced.setColorAt(i, _fxColor.setHex(0x000000));
          continue;
        }

        const easeOut = 1 - Math.pow(1 - p, 3);
        const fade = p < 0.22 ? p / 0.22 : Math.pow(1 - (p - 0.22) / 0.78, 1.35);
        const sc = baseClawScale * fx.scaleMult * (0.68 + 0.54 * easeOut);
        const sweepYaw = fx.yaw + fx.slapSide * (-0.34 + 0.72 * easeOut);

        _fxPos.set(fx.x, baseClawY * (fx.scaleMult > 1.1 ? 1.45 : 1.0), fx.y);
        _fxEuler.set(0.24, sweepYaw, fx.slapSide * 0.44, 'YXZ');
        _fxQuat.setFromEuler(_fxEuler);
        _fxScale.set(sc * fx.slapSide, sc * 0.92, sc);
        _fxMat.compose(_fxPos, _fxQuat, _fxScale);
        this.zombieClawInstanced.setMatrixAt(i, _fxMat);

        const baseCol = fx.team === 'blue' ? ZOMBIE_CLAW_BLUE_COLOR : ZOMBIE_CLAW_RED_COLOR;
        // Boost hot flash on impact peak, then fade smoothly to black (invisible in AdditiveBlending)
        const hotBoost = 1.0 + Math.max(0, 1 - p * 3.5) * 0.65;
        _fxColor.copy(baseCol).multiplyScalar(Math.max(0, fade * hotBoost));
        this.zombieClawInstanced.setColorAt(i, _fxColor);
      }

      if (anyFxUpdated) {
        this.zombieClawInstanced.instanceMatrix.needsUpdate = true;
        if (this.zombieClawInstanced.instanceColor) {
          this.zombieClawInstanced.instanceColor.needsUpdate = true;
        }
      }
    }

    // 6. Sync 3D Mage Arcane Orbs, Crossbow Bolts, Golden Piercing Bolts, Ballista Bolts & Bebé Dragón Fireballs
    const seenOrbIds = new Set<number>();
    const seenBoltIds = new Set<number>();
    const seenGoldenBoltIds = new Set<number>();
    const seenBallistaBoltIds = new Set<number>();
    const seenFireballIds = new Set<number>();
    const orbUnitScale = arenaW * ARCANE_ORB_SCALE_FACTOR * aspectCorrX;
    const boltUnitScale = arenaW * 0.0082 * aspectCorrX;
    const ballistaBoltScale = (arenaW * BALLISTA_BOLT_LENGTH_RATIO * aspectCorrX) / Math.max(0.2, this.ballistaBoltRawLength);
    const fireballUnitScale = arenaW * DRAGON_FIREBALL_SCALE_FACTOR * aspectCorrX;
    const charWorldHeight = KAYKIT_SCALE_FACTOR * fullGolemHeight3d;

    const resolveWeaponOrigin = (
      proj: ArcaneProjectileSync,
      kind: 'arcane_orb' | 'heal_orb' | 'crossbow_bolt' | 'golden_bolt' | 'dragon_fireball' | 'ballista_bolt',
      fallbackHeightPx: number
    ) => {
      let wx = proj.startX;
      let wy = fallbackHeightPx * aspectCorrY * TAN_PITCH;
      let wz = proj.startY;
      const shooter = proj.shooterId !== undefined ? this.activeUnits.get(proj.shooterId) : undefined;
      if (shooter && (shooter.weaponObject || shooter.rightHandBone)) {
        shooter.root.updateMatrixWorld(true);
        const wTarget = shooter.weaponObject || shooter.rightHandBone!;
        wTarget.getWorldPosition(_fxPos);
        wx = _fxPos.x;
        wy = _fxPos.y;
        wz = _fxPos.z;
        if (proj.shooterId !== undefined) {
          this.recentWeaponOrigins.set(proj.shooterId, { x: wx, y: wy, z: wz });
        }
      } else if (proj.shooterId !== undefined && this.recentWeaponOrigins.has(proj.shooterId)) {
        const cached = this.recentWeaponOrigins.get(proj.shooterId)!;
        wx = cached.x;
        wy = cached.y;
        wz = cached.z;
      }
      return computeWeaponSpawnOrigin(wx, wy, wz, proj.targetX, proj.targetY, charWorldHeight, kind);
    };

    for (const proj of projectiles) {
      const endY3d = (proj.targetIsAir ? 36 : 9.5) * aspectCorrY * TAN_PITCH;

      if (proj.kind === 'dragon_fireball') {
        seenFireballIds.add(proj.id);
        let fb = this.activeDragonFireballs.get(proj.id);
        if (!fb) {
          const spawnOrigin = resolveWeaponOrigin(proj, 'dragon_fireball', 20);
          const group = new THREE.Group();
          const segPoints = 7;
          const makeLine = (hex: number, opacity: number, renderOrder: number) => {
            const arr = new Float32Array(segPoints * 3);
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
            const mat = new THREE.LineBasicMaterial({
              color: hex,
              transparent: true,
              opacity,
              blending: THREE.AdditiveBlending,
              depthWrite: false
            });
            const line = new THREE.Line(geo, mat);
            line.frustumCulled = false;
            line.renderOrder = renderOrder;
            return { line, geo };
          };
          const halo = makeLine(0xa855f7, 0.88, 15);
          const mid = makeLine(0x38bdf8, 0.96, 16);
          const core = makeLine(0xffffff, 1.0, 17);
          const tipMat = new THREE.MeshBasicMaterial({
            color: 0xe0f2fe,
            transparent: true,
            opacity: 0.96,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const tipMesh = new THREE.Mesh(this.arcaneCoreGeo, tipMat);
          tipMesh.scale.setScalar(fireballUnitScale * 1.15);
          tipMesh.renderOrder = 17;

          const flashLight = new THREE.PointLight(0x38bdf8, 2.5, 85, 1.4);
          flashLight.position.set(spawnOrigin.x, spawnOrigin.y + 4, spawnOrigin.z);

          group.add(halo.line, mid.line, core.line, tipMesh, flashLight);
          this.scene.add(group);
          fb = {
            group,
            haloLine: halo.line,
            midLine: mid.line,
            coreLine: core.line,
            haloGeo: halo.geo,
            midGeo: mid.geo,
            coreGeo: core.geo,
            tipMesh,
            flashLight,
            originX: spawnOrigin.x,
            originY3d: spawnOrigin.y,
            originZ: spawnOrigin.z,
            trailAccum: 0.02,
            age: 0,
            team: proj.team
          };
          this.activeDragonFireballs.set(proj.id, fb);
        }

        fb.age += dt;
        fb.flashLight.intensity = Math.max(0, 2.5 * (1 - fb.age / 0.14));

        const headT = Math.min(1, proj.progress * 1.35 + 0.18);
        const headX = THREE.MathUtils.lerp(fb.originX, proj.targetX, headT);
        const headY = THREE.MathUtils.lerp(fb.originY3d, endY3d, headT);
        const headZ = THREE.MathUtils.lerp(fb.originZ, proj.targetY, headT);

        const updateZigzag = (geo: THREE.BufferGeometry, jitterMult: number) => {
          const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          const count = posAttr.count;
          for (let s = 0; s < count; s++) {
            const t = s / (count - 1);
            const env = s === 0 || s === count - 1 ? 0 : Math.sin(t * Math.PI);
            const jx = env * (Math.random() - 0.5) * 6.5 * jitterMult;
            const jy = env * (Math.random() - 0.5) * 5.0 * jitterMult;
            const jz = env * (Math.random() - 0.5) * 6.5 * jitterMult;
            arr[s * 3] = THREE.MathUtils.lerp(fb!.originX, headX, t) + jx;
            arr[s * 3 + 1] = THREE.MathUtils.lerp(fb!.originY3d, headY, t) + jy;
            arr[s * 3 + 2] = THREE.MathUtils.lerp(fb!.originZ, headZ, t) + jz;
          }
          posAttr.needsUpdate = true;
        };

        updateZigzag(fb.haloGeo, 1.35);
        updateZigzag(fb.midGeo, 0.95);
        updateZigzag(fb.coreGeo, 0.55);

        const tipFlicker = 0.85 + 0.35 * Math.sin(time * 48 + proj.id);
        fb.tipMesh.position.set(headX, headY, headZ);
        fb.tipMesh.scale.setScalar(fireballUnitScale * 1.05 * tipFlicker);

        fb.trailAccum += dt;
        while (fb.trailAccum >= 0.020) {
          fb.trailAccum -= 0.020;
          this._spawnDragonFireTrailParticle(headX, headY, headZ, fireballUnitScale);
        }
        continue;
      }

      if (proj.kind === 'crossbow_bolt') {
        seenBoltIds.add(proj.id);
        let bolt = this.activeCrossbowBolts.get(proj.id);
        if (!bolt) {
          const spawnOrigin = resolveWeaponOrigin(proj, 'crossbow_bolt', 11.5);
          const group = new THREE.Group();
          const shaftMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
          const tipMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
          const glowMat = new THREE.MeshBasicMaterial({
            color: 0xfef08a,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const fletchMat = new THREE.MeshBasicMaterial({
            color: 0xfde68a,
            transparent: true,
            opacity: 0.92
          });
          const shaft = new THREE.Mesh(this.boltShaftGeo, shaftMat);
          const tip = new THREE.Mesh(this.boltTipGeo, tipMat);
          tip.position.set(0, 0, 2.55);
          const glow = new THREE.Mesh(this.arcaneCoreGeo, glowMat);
          glow.position.set(0, 0, 2.55);
          glow.scale.setScalar(0.82);
          const fletchA = new THREE.Mesh(this.boltFletchGeo, fletchMat);
          fletchA.position.set(0, 0, -1.75);
          const fletchB = new THREE.Mesh(this.boltFletchGeo, fletchMat);
          fletchB.position.set(0, 0, -1.75);
          fletchB.rotation.z = Math.PI / 2;
          shaft.renderOrder = 15;
          tip.renderOrder = 15;
          glow.renderOrder = 15;
          fletchA.renderOrder = 14;
          fletchB.renderOrder = 14;
          group.add(shaft, tip, glow, fletchA, fletchB);
          this.scene.add(group);
          bolt = {
            group,
            shaft,
            tip,
            glow,
            fletchA,
            fletchB,
            originX: spawnOrigin.x,
            originY3d: spawnOrigin.y,
            originZ: spawnOrigin.z,
            trailAccum: 0.014,
            team: proj.team
          };
          this.activeCrossbowBolts.set(proj.id, bolt);
        }

        const pos3d = computeWorldProjectilePoint(
          bolt.originX,
          bolt.originY3d,
          bolt.originZ,
          proj.targetX,
          endY3d,
          proj.targetY,
          proj.progress,
          'crossbow_bolt',
          aspectCorrY * TAN_PITCH
        );
        const look3d = computeWorldProjectilePoint(
          bolt.originX,
          bolt.originY3d,
          bolt.originZ,
          proj.targetX,
          endY3d,
          proj.targetY,
          Math.min(1, proj.progress + 0.08),
          'crossbow_bolt',
          aspectCorrY * TAN_PITCH
        );

        bolt.group.position.set(pos3d.x, pos3d.y, pos3d.z);
        bolt.group.scale.setScalar(boltUnitScale);
        if (Math.hypot(look3d.x - pos3d.x, look3d.z - pos3d.z) > 0.01) {
          bolt.group.lookAt(look3d.x, look3d.y, look3d.z);
        } else {
          bolt.group.rotation.set(0, Math.atan2(proj.targetX - bolt.originX, proj.targetY - bolt.originZ), 0);
        }
        bolt.trailAccum += dt;
        while (bolt.trailAccum >= 0.014) {
          bolt.trailAccum -= 0.014;
          this._spawnBoltTrailParticle(pos3d.x, pos3d.y, pos3d.z, boltUnitScale);
        }
        continue;
      }

      if (proj.kind === 'golden_bolt') {
        seenGoldenBoltIds.add(proj.id);
        let gBolt = this.activeGoldenBolts.get(proj.id);
        if (!gBolt) {
          const spawnOrigin = resolveWeaponOrigin(proj, 'golden_bolt', 11.5);
          const group = new THREE.Group();
          const shaftMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
          const tipMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
          const glowMat = new THREE.MeshBasicMaterial({
            color: 0xfde68a,
            transparent: true,
            opacity: 0.56,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const fletchMat = new THREE.MeshBasicMaterial({
            color: 0xd97706,
            transparent: true,
            opacity: 0.94
          });
          const streakMat = new THREE.MeshBasicMaterial({
            color: 0xfde68a,
            transparent: true,
            opacity: 0.54,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const shaft = new THREE.Mesh(this.boltShaftGeo, shaftMat);
          const tip = new THREE.Mesh(this.boltTipGeo, tipMat);
          tip.position.set(0, 0, 2.75);
          tip.scale.setScalar(1.18);
          const glow = new THREE.Mesh(this.arcaneCoreGeo, glowMat);
          glow.position.set(0, 0, 2.75);
          glow.scale.setScalar(0.78);
          const fletchA = new THREE.Mesh(this.boltFletchGeo, fletchMat);
          fletchA.position.set(0, 0, -1.85);
          const fletchB = new THREE.Mesh(this.boltFletchGeo, fletchMat);
          fletchB.position.set(0, 0, -1.85);
          fletchB.rotation.z = Math.PI / 2;
          const streak = new THREE.Mesh(this.goldBoltTrailStreakGeo, streakMat);
          streak.position.set(0, 0, -2.95);
          shaft.renderOrder = 15;
          tip.renderOrder = 16;
          glow.renderOrder = 16;
          fletchA.renderOrder = 14;
          fletchB.renderOrder = 14;
          streak.renderOrder = 14;
          group.add(streak, shaft, tip, glow, fletchA, fletchB);
          this.scene.add(group);
          gBolt = {
            group,
            shaft,
            tip,
            glow,
            fletchA,
            fletchB,
            streak,
            streakMat,
            originX: spawnOrigin.x,
            originY3d: spawnOrigin.y,
            originZ: spawnOrigin.z,
            trailAccum: 0.014,
            team: proj.team
          };
          this.activeGoldenBolts.set(proj.id, gBolt);
        }

        const p = Math.max(0, Math.min(1, proj.progress));
        const curX = proj.currentX !== undefined
          ? THREE.MathUtils.lerp(gBolt.originX, proj.currentX, Math.min(1, p * 4.5 + 0.12))
          : THREE.MathUtils.lerp(gBolt.originX, proj.targetX, p);
        const curZ = proj.currentY !== undefined
          ? THREE.MathUtils.lerp(gBolt.originZ, proj.currentY, Math.min(1, p * 4.5 + 0.12))
          : THREE.MathUtils.lerp(gBolt.originZ, proj.targetY, p);
        const posY = THREE.MathUtils.lerp(gBolt.originY3d, endY3d, p) + Math.sin(p * Math.PI) * 0.7 * aspectCorrY * TAN_PITCH;

        const dirX = proj.dirX !== undefined ? proj.dirX : (proj.targetX - gBolt.originX);
        const dirZ = proj.dirY !== undefined ? proj.dirY : (proj.targetY - gBolt.originZ);
        const dLen = Math.hypot(dirX, dirZ);
        const lookDist = 14;
        const lookX = dLen > 1e-4 ? curX + (dirX / dLen) * lookDist : proj.targetX;
        const lookZ = dLen > 1e-4 ? curZ + (dirZ / dLen) * lookDist : proj.targetY;

        gBolt.group.position.set(curX, posY, curZ);
        gBolt.group.scale.setScalar(boltUnitScale * 1.12);
        gBolt.group.lookAt(lookX, THREE.MathUtils.lerp(posY, endY3d, 0.2), lookZ);
        const pulse = 0.90 + 0.16 * Math.sin(time * 32 + proj.id);
        gBolt.glow.scale.setScalar(0.78 * pulse);
        gBolt.trailAccum += dt;
        while (gBolt.trailAccum >= 0.024) {
          gBolt.trailAccum -= 0.024;
          this._spawnGoldenBoltTrailParticle(curX, posY, curZ, boltUnitScale * 1.12);
        }
        continue;
      }

      if (proj.kind === 'ballista_bolt') {
        seenBallistaBoltIds.add(proj.id);
        let bBolt = this.activeBallistaBolts.get(proj.id);
        if (!bBolt) {
          const spawnOrigin = resolveWeaponOrigin(proj, 'ballista_bolt', 14);
          const group = new THREE.Group();
          const materials: THREE.Material[] = [];

          if (this.ballistaBoltTemplate) {
            const boltClone = SkeletonUtils.clone(this.ballistaBoltTemplate);
            boltClone.traverse((obj) => {
              const mesh = obj as THREE.Mesh;
              if (mesh.isMesh) {
                mesh.visible = true;
                mesh.frustumCulled = false;
                mesh.renderOrder = 15;
                if (Array.isArray(mesh.material)) {
                  mesh.material = mesh.material.map((m) => {
                    const cm = m.clone();
                    materials.push(cm);
                    return cm;
                  });
                } else if (mesh.material) {
                  const cm = mesh.material.clone();
                  materials.push(cm);
                  mesh.material = cm;
                }
              }
            });
            // Ballista_Bolt.glb tip points along -Z; rotate Math.PI around Y so tip aims along +Z
            const orientHolder = new THREE.Group();
            orientHolder.rotation.y = Math.PI;
            boltClone.position.set(
              -this.ballistaBoltCenter.x,
              -this.ballistaBoltCenter.y,
              -this.ballistaBoltCenter.z
            );
            orientHolder.add(boltClone);
            group.add(orientHolder);
          } else {
            const shaftMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
            const tipMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
            materials.push(shaftMat, tipMat);
            const shaft = new THREE.Mesh(this.boltShaftGeo, shaftMat);
            const tip = new THREE.Mesh(this.boltTipGeo, tipMat);
            tip.position.set(0, 0, 2.55);
            shaft.scale.setScalar(0.32);
            tip.scale.setScalar(0.32);
            group.add(shaft, tip);
          }

          const streakMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.68,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const streak = new THREE.Mesh(this.ballistaTrailStreakGeo, streakMat);
          streak.position.set(0, 0, -this.ballistaBoltRawLength * 0.85);
          streak.renderOrder = 14;
          group.add(streak);

          this.scene.add(group);
          bBolt = {
            group,
            materials,
            streakMat,
            originX: spawnOrigin.x,
            originY3d: spawnOrigin.y,
            originZ: spawnOrigin.z,
            trailAccum: 0.012,
            team: proj.team
          };
          this.activeBallistaBolts.set(proj.id, bBolt);
        }

        const pos3d = computeWorldProjectilePoint(
          bBolt.originX,
          bBolt.originY3d,
          bBolt.originZ,
          proj.targetX,
          endY3d,
          proj.targetY,
          proj.progress,
          'ballista_bolt',
          aspectCorrY * TAN_PITCH
        );
        const look3d = computeWorldProjectilePoint(
          bBolt.originX,
          bBolt.originY3d,
          bBolt.originZ,
          proj.targetX,
          endY3d,
          proj.targetY,
          Math.min(1, proj.progress + 0.08),
          'ballista_bolt',
          aspectCorrY * TAN_PITCH
        );

        bBolt.group.position.set(pos3d.x, pos3d.y, pos3d.z);
        bBolt.group.scale.setScalar(ballistaBoltScale);
        if (Math.hypot(look3d.x - pos3d.x, look3d.z - pos3d.z) > 0.01) {
          bBolt.group.lookAt(look3d.x, look3d.y, look3d.z);
        } else {
          bBolt.group.rotation.set(0, Math.atan2(proj.targetX - bBolt.originX, proj.targetY - bBolt.originZ), 0);
        }
        bBolt.trailAccum += dt;
        while (bBolt.trailAccum >= 0.014) {
          bBolt.trailAccum -= 0.014;
          this._spawnBallistaBoltTrailParticle(pos3d.x, pos3d.y, pos3d.z, ballistaBoltScale * 1.4);
        }
        continue;
      }

      const isHealOrb = proj.kind === 'heal_orb';
      const orbKind = isHealOrb ? 'heal_orb' : 'arcane_orb';
      seenOrbIds.add(proj.id);
      let orb = this.activeArcaneOrbs.get(proj.id);
      if (!orb) {
        const spawnOrigin = resolveWeaponOrigin(proj, orbKind, isHealOrb ? 14 : 12);
        const group = new THREE.Group();
        const coreMat = new THREE.MeshBasicMaterial({ color: isHealOrb ? 0xf0fdf4 : 0xfdf4ff });
        const innerMat = new THREE.MeshBasicMaterial({
          color: isHealOrb ? 0x4ade80 : (proj.team === 'blue' ? 0xe879f9 : 0xf43f5e),
          transparent: true,
          opacity: isHealOrb ? 0.88 : 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const outerMat = new THREE.MeshBasicMaterial({
          color: isHealOrb ? 0x22c55e : (proj.team === 'blue' ? 0x9333ea : 0xc026d3),
          transparent: true,
          opacity: isHealOrb ? 0.42 : 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const core = new THREE.Mesh(this.arcaneCoreGeo, coreMat);
        const inner = new THREE.Mesh(this.arcaneCoreGeo, innerMat);
        const outer = new THREE.Mesh(this.arcaneCoreGeo, outerMat);
        core.scale.setScalar(isHealOrb ? 0.62 : 0.72);
        inner.scale.setScalar(isHealOrb ? 1.15 : 1.35);
        outer.scale.setScalar(isHealOrb ? 1.95 : 2.35);
        core.renderOrder = 15;
        inner.renderOrder = 15;
        outer.renderOrder = 14;
        let ringA: THREE.Mesh | undefined;
        let ringB: THREE.Mesh | undefined;
        let runeHalo: THREE.Mesh | undefined;
        if (!isHealOrb) {
          const ringGeo = new THREE.TorusGeometry(2.15, 0.22, 6, 20);
          const ringMatA = new THREE.MeshBasicMaterial({
            color: 0xc084fc,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const ringMatB = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.88,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const runeGeo = new THREE.RingGeometry(2.55, 3.05, 8);
          const runeMat = new THREE.MeshBasicMaterial({
            color: 0x7dd3fc,
            transparent: true,
            opacity: 0.55,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          ringA = new THREE.Mesh(ringGeo, ringMatA);
          ringB = new THREE.Mesh(ringGeo, ringMatB);
          runeHalo = new THREE.Mesh(runeGeo, runeMat);
          ringA.rotation.set(Math.PI * 0.35, 0, 0);
          ringB.rotation.set(-Math.PI * 0.25, Math.PI * 0.5, 0);
          ringA.renderOrder = 16;
          ringB.renderOrder = 16;
          runeHalo.renderOrder = 14;
          group.add(ringA, ringB, runeHalo);
        }
        group.add(outer, inner, core);
        this.scene.add(group);
        orb = {
          group,
          core,
          inner,
          outer,
          ringA,
          ringB,
          runeHalo,
          originX: spawnOrigin.x,
          originY3d: spawnOrigin.y,
          originZ: spawnOrigin.z,
          trailAccum: 0.03,
          lastX: spawnOrigin.x,
          lastY3d: spawnOrigin.y,
          lastZ: spawnOrigin.z,
          team: proj.team,
          kind: orbKind,
          age: 0
        };
        this.activeArcaneOrbs.set(proj.id, orb);
      }

      orb.age += dt;
      if (orb.ringA) {
        orb.ringA.rotation.x += dt * 9.5;
        orb.ringA.rotation.z += dt * 5.2;
      }
      if (orb.ringB) {
        orb.ringB.rotation.y += dt * 11.0;
        orb.ringB.rotation.x -= dt * 6.4;
      }
      if (orb.runeHalo) {
        orb.runeHalo.rotation.z -= dt * 4.5;
      }

      const orbPos3d = computeWorldProjectilePoint(
        orb.originX,
        orb.originY3d,
        orb.originZ,
        proj.targetX,
        endY3d,
        proj.targetY,
        proj.progress,
        orbKind,
        aspectCorrY * TAN_PITCH
      );
      const pulseScale = computeArcaneOrbFlightPose(
        orb.originX,
        orb.originZ,
        proj.targetX,
        proj.targetY,
        proj.progress,
        proj.targetIsAir
      ).pulseScale;

      orb.group.position.set(orbPos3d.x, orbPos3d.y, orbPos3d.z);
      orb.group.scale.setScalar(orbUnitScale * pulseScale * (isHealOrb ? 0.88 : 1.15));
      orb.lastX = orbPos3d.x;
      orb.lastY3d = orbPos3d.y;
      orb.lastZ = orbPos3d.z;
      orb.trailAccum += dt;
      const trailStep = isHealOrb ? 0.036 : 0.022;
      while (orb.trailAccum >= trailStep) {
        orb.trailAccum -= trailStep;
        if (isHealOrb) {
          this._spawnHealTrailParticle(orbPos3d.x, orbPos3d.y, orbPos3d.z, orbUnitScale);
        } else {
          this._spawnArcaneTrailParticle(orbPos3d.x, orbPos3d.y, orbPos3d.z, proj.team, orbUnitScale);
        }
      }
    }

    for (const cachedUnitId of this.recentWeaponOrigins.keys()) {
      if (!seenIds.has(cachedUnitId)) {
        this.recentWeaponOrigins.delete(cachedUnitId);
      }
    }

    for (const [id, orb] of this.activeArcaneOrbs.entries()) {
      if (!seenOrbIds.has(id)) {
        this.scene.remove(orb.group);
        (orb.core.material as THREE.Material).dispose();
        (orb.inner.material as THREE.Material).dispose();
        (orb.outer.material as THREE.Material).dispose();
        if (orb.ringA) {
          orb.ringA.geometry.dispose();
          (orb.ringA.material as THREE.Material).dispose();
        }
        if (orb.ringB) {
          (orb.ringB.material as THREE.Material).dispose();
        }
        if (orb.runeHalo) {
          orb.runeHalo.geometry.dispose();
          (orb.runeHalo.material as THREE.Material).dispose();
        }
        this.activeArcaneOrbs.delete(id);
      }
    }

    // Step Necromancer skeletal hands emerging from underground
    for (let i = this.activeSkeletalHands.length - 1; i >= 0; i--) {
      const fx = this.activeSkeletalHands[i];
      fx.elapsed += dt;
      const p = Math.min(1, fx.elapsed / fx.duration);
      for (const h of fx.hands) {
        const localT = Math.max(0, Math.min(1, (fx.elapsed - h.delay) / Math.max(0.1, fx.duration - h.delay)));
        // Smooth emerge -> grab curl -> sink back into earth
        const rise =
          localT < 0.28
            ? Math.sin((localT / 0.28) * Math.PI * 0.5)
            : localT < 0.72
              ? 1.0
              : Math.max(0, 1.0 - (localT - 0.72) / 0.28);
        h.pivot.position.y = -10 + rise * h.reach;
        const grabCurl =
          localT < 0.28
            ? 0.08
            : localT < 0.72
              ? 0.08 + 0.65 * Math.sin(((localT - 0.28) / 0.44) * Math.PI)
              : 0.25;
        for (let f = 0; f < h.fingers.length; f++) {
          h.fingers[f].rotation.x = 0.25 + grabCurl * (0.9 + f * 0.06);
        }
        h.pivot.rotation.y = h.baseRotY + Math.sin(fx.elapsed * 4.2 + h.delay * 17.3) * 0.14;
      }
      const ringScale = 0.35 + p * 1.15;
      fx.ringMesh.scale.setScalar(ringScale);
      fx.ringMat.opacity = (1 - p) * (fx.isSummon ? 0.85 : 0.75);
      fx.crackMat.opacity = p < 0.7 ? 0.78 : Math.max(0, 0.78 * (1 - (p - 0.7) / 0.3));
      if (fx.variant === 'curse') {
        fx.mistMesh.rotation.z += dt * 3.4;
        fx.mistMesh.position.y = 4 + p * 12;
        fx.mistMesh.scale.setScalar(0.8 + p * 0.75);
        fx.mistMat.opacity = Math.sin(p * Math.PI) * 0.62;
      } else {
        fx.mistMesh.position.y = 2 + p * 9;
        fx.mistMesh.scale.setScalar(0.65 + p * 0.65);
        fx.mistMat.opacity = Math.sin(p * Math.PI) * 0.42;
      }
      if (p >= 1) {
        this.scene.remove(fx.group);
        for (const g of fx.disposeGeos) g.dispose();
        for (const m of fx.disposeMats) m.dispose();
        this.activeSkeletalHands.splice(i, 1);
      }
    }

    // Step Fire Demon infernal greatsword crescent slash arcs (Corte Devastador)
    for (let i = this.activeInfernalArcs.length - 1; i >= 0; i--) {
      const fx = this.activeInfernalArcs[i];
      fx.elapsed += dt;
      const p = Math.min(1, fx.elapsed / fx.duration);
      const easeOut = 1 - Math.pow(1 - p, 2.4);
      fx.arcMesh.scale.setScalar(0.55 + easeOut * 0.95);
      fx.arcMat.opacity = Math.max(0, 1 - p * 1.28);
      fx.ringMesh.scale.setScalar(0.62 + easeOut * 0.92);
      fx.ringMat.opacity = Math.max(0, (1 - p * 1.35) * 0.96);
      fx.flashMesh.scale.setScalar(0.45 + (1 - p) * 1.35);
      fx.flashMat.opacity = Math.max(0, (1 - p * 2.0) * 0.95);
      if (p >= 1) {
        this.scene.remove(fx.group);
        for (const g of fx.disposeGeos) g.dispose();
        for (const m of fx.disposeMats) m.dispose();
        this.activeInfernalArcs.splice(i, 1);
      }
    }

    // Step Fire Demon Ruptura Infernal frontal waves & progressive ground eruptions
    for (let i = this.activeInfernalWaves.length - 1; i >= 0; i--) {
      const w = this.activeInfernalWaves[i];
      w.elapsed += dt;
      const p = Math.min(1, w.elapsed / w.duration);
      const moveP = Math.min(1, w.elapsed / 0.46); // wave rushes across range in ~0.46s
      const curDist = w.range * moveP;
      const curX = w.startX + w.dirX * curDist;
      const curY = w.startY + w.dirY * curDist;
      w.waveGroup.position.set(curX, 0, curY);
      const waveScaleX = 0.72 + moveP * 0.55;
      const waveScaleY = 0.85 + Math.sin(moveP * Math.PI) * 0.42;
      w.waveGroup.scale.set(waveScaleX, waveScaleY, 1 + moveP * 0.28);

      const waveFade = moveP < 0.75 ? 1 : Math.max(0, 1 - (moveP - 0.75) / 0.25);
      w.outerWaveMat.opacity = 0.92 * waveFade;
      w.innerWaveMat.opacity = 0.96 * waveFade;
      w.crestMat.opacity = 0.90 * waveFade;

      // Spawn progressive incandescent volcanic fissures + flame jets behind the wave front
      const crackSpacing = 22;
      const targetIdx = Math.min(Math.floor(curDist / crackSpacing), 6);
      if (targetIdx > w.lastCrackIdx && this.scene) {
        for (let ci = w.lastCrackIdx + 1; ci <= targetIdx; ci++) {
          const d = ci * crackSpacing + 8;
          const cx = w.startX + w.dirX * d;
          const cy = w.startY + w.dirY * d;

          const fGeo = new THREE.PlaneGeometry(24, 9 + (ci % 2) * 4);
          fGeo.rotateX(-Math.PI / 2);
          const fMat = new THREE.MeshBasicMaterial({
            color: ci % 2 === 0 ? 0xff4500 : 0xffaa00,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          const fMesh = new THREE.Mesh(fGeo, fMat);
          fMesh.position.set(cx, 1.8, cy);
          fMesh.rotation.y = -w.angle + (Math.random() - 0.5) * 0.28;
          fMesh.renderOrder = 14;

          const jetGeo = new THREE.ConeGeometry(7 + (ci % 2) * 2, 22, 6);
          jetGeo.translate(0, 11, 0);
          const jetMat = new THREE.MeshBasicMaterial({
            color: 0xffd166,
            transparent: true,
            opacity: 0.90,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const jetMesh = new THREE.Mesh(jetGeo, jetMat);
          jetMesh.position.set(cx, 1.2, cy);
          jetMesh.renderOrder = 15;

          w.disposeGeos.push(fGeo, jetGeo);
          w.disposeMats.push(fMat, jetMat);
          w.group.add(fMesh, jetMesh);
          w.cracks.push({
            mesh: fMesh,
            mat: fMat,
            flameMesh: jetMesh,
            flameMat: jetMat,
            spawnTime: w.elapsed
          });
        }
        w.lastCrackIdx = targetIdx;
      }

      // Fade cracks & collapse flame jets smoothly
      for (const cr of w.cracks) {
        const age = w.elapsed - cr.spawnTime;
        const cp = Math.min(1, age / 0.52);
        cr.mat.opacity = Math.max(0, (1 - cp) * 0.92);
        const jetP = Math.min(1, age / 0.30);
        const jetScale = jetP < 0.35 ? jetP / 0.35 : Math.max(0.01, 1 - (jetP - 0.35) / 0.65);
        cr.flameMesh.scale.set(0.85 + jetP * 0.35, jetScale, 0.85 + jetP * 0.35);
        cr.flameMat.opacity = Math.max(0, (1 - jetP) * 0.92);
      }

      // Rising ember trail behind moving wave front
      w.emberAccum += dt * (moveP < 1 ? 26 : 0);
      if (w.emberAccum >= 1 && this.arcaneParticles.length < 150 && this.scene) {
        w.emberAccum = 0;
        const sideOff = (Math.random() - 0.5) * w.width * 0.9;
        const px = curX - w.dirY * sideOff;
        const py = curY + w.dirX * sideOff;
        const mat = new THREE.MeshBasicMaterial({
          color: Math.random() < 0.4 ? 0xfef08a : 0xff5a00,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
        const s = 0.75 + Math.random() * 0.85;
        mesh.position.set(px, 6 + Math.random() * 14, py);
        mesh.scale.setScalar(s);
        mesh.renderOrder = 16;
        this.scene.add(mesh);
        this.arcaneParticles.push({
          mesh,
          mat,
          vx: w.dirX * 26 + (Math.random() - 0.5) * 20,
          vy: 18 + Math.random() * 28,
          vz: w.dirY * 26 + (Math.random() - 0.5) * 20,
          life: 0.32 + Math.random() * 0.25,
          maxLife: 0.57,
          baseScale: s
        });
      }

      if (p >= 1) {
        this.scene.remove(w.group);
        for (const g of w.disposeGeos) g.dispose();
        for (const m of w.disposeMats) m.dispose();
        this.activeInfernalWaves.splice(i, 1);
      }
    }

    // Step Elixir Miner 3D crystal extractions
    for (let i = this.activeElixirExtractions.length - 1; i >= 0; i--) {
      const ex = this.activeElixirExtractions[i];
      ex.elapsed += dt;
      const p = Math.min(1, ex.elapsed / ex.duration);
      const pop = p < 0.28 ? (p / 0.28) : (p > 0.72 ? Math.max(0.01, 1 - (p - 0.72) / 0.28) : 1);
      for (let c = 0; c < ex.crystals.length; c++) {
        const cm = ex.crystals[c];
        const baseH = c === 0 ? 1.85 : 1.15;
        cm.scale.y = baseH * Math.max(0.05, pop);
        cm.position.y = 1.5 + pop * (c === 0 ? 5.2 : 2.8);
      }
      ex.crystalMat.opacity = Math.max(0, 1 - Math.max(0, (p - 0.65) / 0.35));
      ex.crackMat.opacity = Math.max(0, (1 - p) * 0.88);
      if (p >= 1) {
        this.scene.remove(ex.group);
        ex.crystalMat.dispose();
        ex.crackMat.dispose();
        this.activeElixirExtractions.splice(i, 1);
      }
    }

    // Step Valkyrie 360° whirlwind cleave arcs
    for (let i = this.activeValkyrieSpins.length - 1; i >= 0; i--) {
      const vs = this.activeValkyrieSpins[i];
      vs.elapsed += dt;
      const p = Math.min(1, vs.elapsed / vs.duration);
      const fade = Math.max(0, 1 - Math.pow(p, 1.5));
      const grow = 0.78 + 0.34 * Math.sin(Math.min(1, p * 1.15) * Math.PI * 0.5);
      vs.outerArcMesh.scale.setScalar(grow);
      vs.innerArcMesh.scale.setScalar(0.84 + 0.28 * p);
      vs.ringMesh.scale.setScalar(0.80 + 0.38 * p);
      vs.group.rotation.y = vs.baseRotY + p * Math.PI * 2.15;
      vs.outerArcMat.opacity = 0.90 * fade;
      vs.innerArcMat.opacity = 0.76 * fade;
      vs.ringMat.opacity = 0.52 * (1 - p);
      if (p >= 1) {
        this.scene.remove(vs.group);
        for (const g of vs.disposeGeos) g.dispose();
        for (const m of vs.disposeMats) m.dispose();
        this.activeValkyrieSpins.splice(i, 1);
      }
    }

    for (const [id, bolt] of this.activeCrossbowBolts.entries()) {
      if (!seenBoltIds.has(id)) {
        this.scene.remove(bolt.group);
        (bolt.shaft.material as THREE.Material).dispose();
        (bolt.tip.material as THREE.Material).dispose();
        (bolt.glow.material as THREE.Material).dispose();
        (bolt.fletchA.material as THREE.Material).dispose();
        this.activeCrossbowBolts.delete(id);
      }
    }

    for (const [id, fb] of this.activeDragonFireballs.entries()) {
      if (!seenFireballIds.has(id)) {
        this.scene.remove(fb.group);
        fb.haloGeo.dispose();
        fb.midGeo.dispose();
        fb.coreGeo.dispose();
        (fb.haloLine.material as THREE.Material).dispose();
        (fb.midLine.material as THREE.Material).dispose();
        (fb.coreLine.material as THREE.Material).dispose();
        (fb.tipMesh.material as THREE.Material).dispose();
        this.activeDragonFireballs.delete(id);
      }
    }

    for (const [id, bb] of this.activeBallistaBolts.entries()) {
      if (!seenBallistaBoltIds.has(id)) {
        this.scene.remove(bb.group);
        for (const m of bb.materials) m.dispose();
        bb.streakMat.dispose();
        this.activeBallistaBolts.delete(id);
      }
    }

    for (const [id, gb] of this.activeGoldenBolts.entries()) {
      if (!seenGoldenBoltIds.has(id)) {
        this.scene.remove(gb.group);
        (gb.shaft.material as THREE.Material).dispose();
        (gb.tip.material as THREE.Material).dispose();
        (gb.glow.material as THREE.Material).dispose();
        (gb.fletchA.material as THREE.Material).dispose();
        gb.streakMat.dispose();
        this.activeGoldenBolts.delete(id);
      }
    }

    // 7. Sync 3D Spell Ground Zones (Redesigned 3D volumetric Freeze/Rage/Poison + preserved Magma)
    try {
      this.spellZones3d.sync(zones, dt, time);

      const seenMagmaZoneIds = new Set<number>();
      for (const z of zones) {
        if (!z || z.kind !== 'magma' || typeof z.x !== 'number' || typeof z.y !== 'number') continue;
        const zRadius = typeof z.radius === 'number' && z.radius > 0 ? z.radius : 75;
        const zDuration = typeof z.duration === 'number' && z.duration > 0 ? z.duration : 4;
        const zElapsed = typeof z.elapsed === 'number' ? z.elapsed : 0;
        seenMagmaZoneIds.add(z.id);
        let zoneObj = this.activeSpellZones.get(z.id);
        if (!zoneObj) {
          const group = new THREE.Group();
          const ringColor = 0xff4500;
          const discColor = 0xffae00;
          const ringMat = new THREE.MeshBasicMaterial({
            color: ringColor,
            transparent: true,
            opacity: 0.88,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          const discMat = new THREE.MeshBasicMaterial({
            color: discColor,
            transparent: true,
            opacity: 0.38,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          const ring = new THREE.Mesh(this.spellZoneRingGeo, ringMat);
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.6;
          ring.scale.set(zRadius, zRadius, 1);
          ring.renderOrder = 3;

          const disc = new THREE.Mesh(this.spellZoneDiscGeo, discMat);
          disc.rotation.x = -Math.PI / 2;
          disc.position.y = 0.45;
          disc.scale.set(zRadius * 0.96, zRadius * 0.96, 1);
          disc.renderOrder = 2;

          const swirlMat = new THREE.MeshBasicMaterial({
            color: 0xffae00,
            transparent: true,
            opacity: 0.32,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          const swirlMesh = new THREE.Mesh(this.spellZoneSwirlGeo, swirlMat);
          swirlMesh.rotation.x = -Math.PI / 2;
          swirlMesh.position.y = 0.55;
          swirlMesh.scale.set(zRadius * 0.85, zRadius * 0.85, 1);
          swirlMesh.renderOrder = 3;

          group.add(disc, swirlMesh, ring);
          group.position.set(z.x, 0, z.y);
          this.scene.add(group);
          this._spawnJuiceRing(
            z.x,
            0.12,
            z.y,
            zRadius * 0.28,
            zRadius * 1.08,
            ringColor,
            0.88,
            0.34
          );
          zoneObj = {
            kind: z.kind,
            group,
            ringMat,
            discMat,
            swirlMesh,
            swirlMat,
            crystals: [],
            particleAccum: 0,
            radius: zRadius,
            entryBurstDone: true
          };
          this.activeSpellZones.set(z.id, zoneObj);
        }

        const remaining = Math.max(0, zDuration - zElapsed);
        const fadeIn = Math.min(1, zElapsed / 0.10);
        const fadeOut = Math.min(1, remaining / 0.35);
        const fade = Math.max(0, Math.min(fadeIn, fadeOut));
        const pulse = 0.5 + 0.5 * Math.sin(time * 9.5 + z.id);

        if (zoneObj.swirlMesh && zoneObj.swirlMat) {
          zoneObj.swirlMesh.rotation.z += dt * 0.9;
          const swirlScale = zRadius * (0.72 + 0.20 * pulse);
          zoneObj.swirlMesh.scale.set(swirlScale, swirlScale, 1);
          zoneObj.swirlMat.opacity = (0.18 + 0.16 * pulse) * fade;
        }

        zoneObj.ringMat.opacity = (0.68 + 0.30 * pulse) * fade;
        zoneObj.discMat.opacity = (0.30 + 0.18 * pulse) * fade;
        zoneObj.group.scale.setScalar(0.95 + 0.06 * pulse);

        zoneObj.particleAccum += dt;
        const emitStep = 0.042;
        while (zoneObj.particleAccum >= emitStep) {
          zoneObj.particleAccum -= emitStep;
          if (this.arcaneParticles.length < 185 && fade > 0.12) {
            const ang = Math.random() * Math.PI * 2;
            const dist = Math.sqrt(Math.random()) * zRadius * 0.88;
            const px = z.x + Math.cos(ang) * dist;
            const pz = z.y + Math.sin(ang) * dist;
            const col = Math.random() < 0.45 ? 0xff4500 : Math.random() < 0.75 ? 0xffae00 : 0xfef08a;
            const mat = new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: 0.90,
              blending: THREE.AdditiveBlending,
              depthWrite: false
            });
            const mesh = new THREE.Mesh(this.arcaneCoreGeo, mat);
            const s = 1.15 + Math.random() * 1.4;
            mesh.position.set(px, 2 + Math.random() * 3, pz);
            mesh.scale.setScalar(s);
            mesh.renderOrder = 14;
            this.scene.add(mesh);
            this.arcaneParticles.push({
              mesh,
              mat,
              vx: (Math.random() - 0.5) * 14,
              vy: 32 + Math.random() * 26,
              vz: (Math.random() - 0.5) * 14,
              gravity: 18,
              life: 0.48,
              maxLife: 0.48,
              baseScale: s
            });
          }
        }
      }

      for (const [id, zObj] of this.activeSpellZones.entries()) {
        if (!seenMagmaZoneIds.has(id)) {
          this.scene.remove(zObj.group);
          zObj.ringMat.dispose();
          zObj.discMat.dispose();
          if (zObj.swirlMat) zObj.swirlMat.dispose();
          for (const cr of zObj.crystals) cr.mat.dispose();
          this.activeSpellZones.delete(id);
        }
      }

      for (let i = this.activeLightningBolts.length - 1; i >= 0; i--) {
        const lb = this.activeLightningBolts[i];
        lb.elapsed += dt;
        const p = lb.elapsed / lb.duration;
        if (p >= 1) {
          this.scene.remove(lb.group);
          for (const m of lb.materials) m.dispose();
          for (const g of lb.geometries) g.dispose();
          this.activeLightningBolts.splice(i, 1);
          continue;
        }
        const flicker = p < 0.25 ? 1 : Math.max(0, 1 - (p - 0.25) / 0.75) * (0.7 + 0.3 * Math.sin(p * 42));
        for (const m of lb.materials) {
          if (m && 'opacity' in m) {
            (m as THREE.MeshBasicMaterial).opacity = flicker;
          }
        }
      }

      // 8. Sync 3D Bola de Fuego Spell Projectiles (incandescent core, rotating flame shell, sparks + dark smoke trail)
      const seenSpellFbIds = new Set<number>();
      for (const sp of spells) {
        if (sp.cardId !== 'fireball') continue;
        seenSpellFbIds.add(sp.id);
        let sf = this.activeSpellFireballs.get(sp.id);
        if (!sf) {
          const group = new THREE.Group();
          const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
          const shellMat = new THREE.MeshBasicMaterial({
            color: 0xffb703,
            transparent: true,
            opacity: 0.94,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const coronaMat = new THREE.MeshBasicMaterial({
            color: 0xff3b00,
            transparent: true,
            opacity: 0.68,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const core = new THREE.Mesh(this.arcaneCoreGeo, coreMat);
          const shell = new THREE.Mesh(this.fireballShellGeo, shellMat);
          const corona = new THREE.Mesh(this.arcaneCoreGeo, coronaMat);
          core.scale.setScalar(6.6);
          shell.scale.setScalar(11.4);
          corona.scale.set(16.0, 14.2, 20.5);
          core.renderOrder = 18;
          shell.renderOrder = 17;
          corona.renderOrder = 16;
          group.add(corona, shell, core);
          this.scene.add(group);
          sf = { group, core, shell, corona, trailAccum: 0.014, team: sp.team };
          this.activeSpellFireballs.set(sp.id, sf);
        }

        const prog = Math.min(1, Math.max(0, sp.progress));
        const lift3d = Math.sin(prog * Math.PI) * 62 * aspectCorrY * TAN_PITCH;
        const posY3d = 12 * aspectCorrY * TAN_PITCH + lift3d;
        sf.group.position.set(sp.x, posY3d, sp.y);
        // Orient fiery corona toward flight direction so it leaves a meteoric tail
        const flightAngle = Math.atan2(sp.targetX - sp.startX, sp.targetY - sp.startY);
        sf.group.rotation.y = flightAngle;
        sf.shell.rotation.x += dt * 13;
        sf.shell.rotation.y += dt * 17;
        sf.corona.rotation.z += dt * 9;
        const pulse = 1 + 0.14 * Math.sin(time * 32 + sp.id);
        sf.group.scale.setScalar(pulse);
        // Warm dynamic glow lighting the turf underneath the flying fireball (pooled, zero shader recompile)
        this._flashTempPointLight(0xff7a1a, 2.2, 110, 1.35, sp.x, posY3d + 4, sp.y, 0.09);

        sf.trailAccum += dt;
        while (sf.trailAccum >= 0.011) {
          sf.trailAccum -= 0.011;
          if (this.arcaneParticles.length < 210) {
            const rnd = Math.random();
            const pColor = rnd < 0.30 ? 0xffffff : (rnd < 0.65 ? 0xfef08a : (rnd < 0.90 ? 0xf97316 : 0xdc2626));
            const pMat = new THREE.MeshBasicMaterial({
              color: pColor,
              transparent: true,
              opacity: 0.96,
              blending: THREE.AdditiveBlending,
              depthWrite: false
            });
            const pMesh = new THREE.Mesh(this.arcaneCoreGeo, pMat);
            const s = 2.2 + Math.random() * 2.1;
            pMesh.position.set(
              sp.x + (Math.random() - 0.5) * 5,
              posY3d + (Math.random() - 0.5) * 4,
              sp.y + (Math.random() - 0.5) * 5
            );
            pMesh.scale.setScalar(s);
            pMesh.renderOrder = 16;
            this.scene.add(pMesh);
            this.arcaneParticles.push({
              mesh: pMesh,
              mat: pMat,
              vx: (Math.random() - 0.5) * 18,
              vy: 8 + Math.random() * 16,
              vz: (Math.random() - 0.5) * 18,
              gravity: 10,
              life: 0.24 + Math.random() * 0.14,
              maxLife: 0.38,
              baseScale: s
            });
          }
          // Dark volcanic smoke trail sphere behind fireball
          const idx = this.magmaSmokeCursor;
          const sm = this.magmaSmokePool[idx];
          this.magmaSmokeCursor = (this.magmaSmokeCursor + 1) % MAX_MAGMA_SMOKE;
          sm.active = true;
          sm.x = sp.x + (Math.random() - 0.5) * 4;
          sm.y = posY3d + (Math.random() - 0.5) * 3;
          sm.z = sp.y + (Math.random() - 0.5) * 4;
          sm.vx = (Math.random() - 0.5) * 10;
          sm.vy = 10 + Math.random() * 12;
          sm.vz = (Math.random() - 0.5) * 10;
          sm.startScale = 3.2 + Math.random() * 1.5;
          sm.endScale = sm.startScale * 2.1;
          sm.elapsed = 0;
          sm.duration = 0.48;
          if (this.magmaSmokeInstanced) {
            this.magmaSmokeInstanced.setColorAt(idx, MAGMA_SMOKE_COLORS[idx % MAGMA_SMOKE_COLORS.length]);
            if (this.magmaSmokeInstanced.instanceColor) {
              this.magmaSmokeInstanced.instanceColor.needsUpdate = true;
            }
          }
        }
      }
      for (const [id, sf] of this.activeSpellFireballs.entries()) {
        if (!seenSpellFbIds.has(id)) {
          this.scene.remove(sf.group);
          (sf.core.material as THREE.Material).dispose();
          (sf.shell.material as THREE.Material).dispose();
          (sf.corona.material as THREE.Material).dispose();
          this.activeSpellFireballs.delete(id);
        }
      }

      // Step scorched craters, fireball explosion domes/columns, and temporary point lights
      for (let i = this.activeScorchedCraters.length - 1; i >= 0; i--) {
        const cr = this.activeScorchedCraters[i];
        cr.elapsed += dt;
        const p = cr.elapsed / cr.duration;
        if (p >= 1) {
          this.scene.remove(cr.mesh);
          cr.mat.dispose();
          this.activeScorchedCraters.splice(i, 1);
          continue;
        }
        const expand = p < 0.08 ? THREE.MathUtils.lerp(0.35, 1.0, p / 0.08) : 1.0;
        const fade = p < 0.62 ? 1.0 : Math.max(0, 1 - (p - 0.62) / 0.38);
        cr.mesh.scale.setScalar(cr.targetScale * expand);
        cr.mat.opacity = 0.92 * fade;
      }

      for (let i = this.activeFireballBlasts.length - 1; i >= 0; i--) {
        const bl = this.activeFireballBlasts[i];
        bl.elapsed += dt;
        const p = bl.elapsed / bl.duration;
        if (p >= 1) {
          this.scene.remove(bl.dome);
          this.scene.remove(bl.column);
          bl.domeMat.dispose();
          bl.columnMat.dispose();
          this.activeFireballBlasts.splice(i, 1);
          continue;
        }
        const easeOut = 1 - Math.pow(1 - p, 2.5);
        bl.dome.scale.setScalar(THREE.MathUtils.lerp(6, bl.maxRadius, easeOut));
        bl.domeMat.opacity = Math.max(0, 0.85 * (1 - p));
        const colRise = THREE.MathUtils.lerp(8, 56, easeOut);
        bl.column.position.y = colRise;
        bl.column.scale.set(
          Math.max(2, 16 * (1 - p * 0.55)),
          THREE.MathUtils.lerp(18, 42, easeOut) * (1 - p * 0.35),
          Math.max(2, 16 * (1 - p * 0.55))
        );
        bl.columnMat.opacity = Math.max(0, 0.92 * Math.pow(1 - p, 1.3));
      }

      for (const tp of this.tempPointLightPool) {
        if (!tp.active) continue;
        tp.elapsed += dt;
        const p = tp.elapsed / tp.duration;
        if (p >= 1) {
          tp.active = false;
          tp.light.intensity = 0;
          continue;
        }
        tp.light.intensity = tp.baseIntensity * (1 - p);
      }
      for (let i = this.activeTempPointLights.length - 1; i >= 0; i--) {
        const tl = this.activeTempPointLights[i];
        tl.elapsed += dt;
        const p = tl.elapsed / tl.duration;
        if (p >= 1) {
          this.scene.remove(tl.light);
          this.activeTempPointLights.splice(i, 1);
          continue;
        }
        tl.light.intensity = tl.baseIntensity * (1 - p);
      }
    } catch (err) {
      console.error('Error updating active 3D spells:', err);
    }

    for (let i = this.arcaneParticles.length - 1; i >= 0; i--) {
      const pt = this.arcaneParticles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        pt.mat.dispose();
        this.arcaneParticles.splice(i, 1);
        continue;
      }
      const ratio = pt.life / pt.maxLife;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.vx *= 0.94;
      pt.vz *= 0.94;
      const g = pt.gravity !== undefined ? pt.gravity : 28;
      pt.vy -= g * dt;
      pt.mesh.scale.setScalar(Math.max(0.15, pt.baseScale * ratio));
      pt.mat.opacity = Math.min(0.95, ratio * 1.15);
    }

    for (let i = this.arcaneImpactBursts.length - 1; i >= 0; i--) {
      const b = this.arcaneImpactBursts[i];
      b.elapsed += dt;
      const p = b.elapsed / b.duration;
      if (p >= 1) {
        this.scene.remove(b.ring);
        this.scene.remove(b.flash);
        b.ringMat.dispose();
        b.flashMat.dispose();
        this.arcaneImpactBursts.splice(i, 1);
        continue;
      }
      const easeOut = 1 - Math.pow(1 - p, 2.2);
      b.ring.scale.setScalar(b.baseScale * (0.28 + 0.95 * easeOut));
      b.ringMat.opacity = Math.max(0, (1 - p) * 0.95);
      const flashScale = p < 0.25 ? (2.8 + 5.6 * (p / 0.25)) : (8.4 * (1 - (p - 0.25) / 0.75));
      b.flash.scale.setScalar(Math.max(0.1, flashScale));
      b.flashMat.opacity = Math.max(0, 1 - p * 1.35);
    }

    for (let i = this.activeHealSigils.length - 1; i >= 0; i--) {
      const hs = this.activeHealSigils[i];
      hs.elapsed += dt;
      const p = hs.elapsed / hs.duration;
      if (p >= 1) {
        this.scene.remove(hs.group);
        hs.ringMat.dispose();
        hs.crossMat.dispose();
        this.activeHealSigils.splice(i, 1);
        continue;
      }
      hs.group.position.y = hs.baseY3d + p * 8;
      const scalePop = 0.78 + 0.30 * Math.sin(Math.min(1, p * 1.35) * Math.PI * 0.5);
      hs.group.scale.setScalar(scalePop);
      const fadeIn = Math.min(1, p / 0.22);
      const fadeOut = p > 0.42 ? Math.max(0, 1 - (p - 0.42) / 0.58) : 1;
      const alpha = fadeIn * fadeOut;
      hs.ringMat.opacity = 0.72 * alpha;
      hs.crossMat.opacity = 0.84 * alpha;
    }

    for (let i = this.volcanicParticles.length - 1; i >= 0; i--) {
      const vp = this.volcanicParticles[i];
      vp.life -= dt;
      if (vp.life <= 0) {
        this.scene.remove(vp.mesh);
        vp.mat.dispose();
        this.volcanicParticles.splice(i, 1);
        continue;
      }
      const ratio = vp.life / vp.maxLife;
      vp.mesh.position.x += vp.vx * dt;
      vp.mesh.position.y += vp.vy * dt;
      vp.mesh.position.z += vp.vz * dt;
      vp.vx *= 0.94;
      vp.vz *= 0.94;
      if (vp.isSmoke) {
        vp.mesh.scale.setScalar(vp.baseScale * (0.85 + (1 - ratio) * 1.45));
        vp.mat.opacity = 0.40 * ratio;
      } else {
        vp.mesh.scale.setScalar(Math.max(0.12, vp.baseScale * (0.35 + 0.65 * ratio)));
        vp.mat.opacity = Math.min(0.95, ratio * 1.15);
      }
    }

    this._stepJuiceFx(dt);
    this.damageFlashSystem.step(dt);
    this.contactShadowSystem?.endFrame();

    this.renderer.render(this.scene, this.camera);
    this._renderVictoryCrownOverlay(dt, time, cssW, cssH);
    this.hadRendered3D = true;
  }

  private _renderVictoryCrownOverlay(dt: number, time: number, cssW: number, cssH: number): void {
    if (!this.crownAnimActive || !this.renderer || !this.crownOverlayScene || !this.crownOverlayCamera) return;
    this.crownAnimElapsed += dt;
    const p = Math.min(1, this.crownAnimElapsed / this.crownAnimDuration);
    const activeHandle = this.crownAnimTeam === 'red' ? this.crownOverlayRed : this.crownOverlayBlue;
    if (!activeHandle) {
      this.crownAnimActive = false;
      return;
    }

    // Update camera aspect smoothly for both mobile portrait and desktop landscape
    const aspect = Math.max(0.45, cssW / Math.max(1, cssH));
    if (Math.abs(this.crownOverlayCamera.aspect - aspect) > 0.01) {
      this.crownOverlayCamera.aspect = aspect;
      this.crownOverlayCamera.updateProjectionMatrix();
    }

    // Convert target HUD normalized screen coordinates (-1..1 NDC) into overlay world coordinates at z = 0
    const dist = this.crownOverlayCamera.position.z;
    const halfH = Math.tan(THREE.MathUtils.degToRad(this.crownOverlayCamera.fov * 0.5)) * dist;
    const halfW = halfH * aspect;
    const targetX = this.crownAnimTargetNormX * halfW;
    const targetY = this.crownAnimTargetNormY * halfH;

    // 3-Phase Reward Animation:
    // Phase 1 (0.00-0.22): Gentle pop-in at screen center with balanced size (no exaggerated zoom!)
    // Phase 2 (0.22-0.64): Playful presentation with 1.5 smooth spins, gentle tilt & elastic bounce
    // Phase 3 (0.64-1.00): Curved Bezier flight straight into the exact HUD crown counter slot
    const baseScale = 0.78;
    const mobileScale = Math.min(1.0, Math.max(0.68, cssW / 460));
    let scale = baseScale;
    let rotY = 0;
    let rotZ = 0;
    let posX = 0;
    let posY = 0.08;
    let sparkOpacity = 0.95;

    if (p < 0.22) {
      const t = p / 0.22;
      const c1 = 1.85;
      const c3 = c1 + 1;
      const easeOutBack = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
      scale = Math.max(0.02, easeOutBack * baseScale);
      rotY = (1 - t) * -0.95;
      posY = -0.22 + easeOutBack * 0.30;
      sparkOpacity = Math.min(1, t * 1.4);
    } else if (p < 0.64) {
      const t = (p - 0.22) / 0.42;
      const smooth = t * t * (3 - 2 * t);
      scale = baseScale * (1.0 + Math.sin(t * Math.PI * 2) * 0.055);
      // 1.5 joyful smooth spins so the player appreciates the rounded toy crown
      rotY = smooth * Math.PI * 2;
      rotZ = Math.sin(t * Math.PI * 2) * 0.09;
      posY = 0.08 + Math.sin(t * Math.PI * 2) * 0.08;
      sparkOpacity = 0.96;
    } else {
      const t = (p - 0.64) / 0.36;
      // Smooth ease-in-out cubic for graceful curved travel
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const oneMinusE = 1 - e;
      // Gentle playful outward arc control point
      const ctrlX = targetX * 0.18 + (this.crownAnimTeam === 'red' ? -0.45 : 0.45);
      const ctrlY = Math.max(0.6, targetY * 0.58);
      posX = oneMinusE * oneMinusE * 0 + 2 * oneMinusE * e * ctrlX + e * e * targetX;
      posY = oneMinusE * oneMinusE * 0.08 + 2 * oneMinusE * e * ctrlY + e * e * targetY;
      scale = Math.max(0.08, baseScale * (1 - 0.84 * e));
      rotY = Math.PI * 2 + e * Math.PI * 0.55;
      rotZ = Math.sin(e * Math.PI) * (this.crownAnimTeam === 'red' ? 0.18 : -0.18);
      sparkOpacity = Math.max(0, 1 - t * 1.15);
    }

    activeHandle.group.scale.setScalar(scale * mobileScale);
    activeHandle.group.rotation.set(0.14, rotY, rotZ);
    activeHandle.group.position.set(posX, posY, 0);
    activeHandle.sparklePoints.visible = sparkOpacity > 0.05;
    activeHandle.sparklePoints.rotation.y = time * 2.2;
    activeHandle.sparklePoints.scale.setScalar(0.92 + Math.sin(time * 8.0) * 0.12);

    const prevAutoClear = this.renderer.autoClear;
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    this.renderer.render(this.crownOverlayScene, this.crownOverlayCamera);
    this.renderer.autoClear = prevAutoClear;

    if (p >= 1) {
      activeHandle.group.visible = false;
      this.crownAnimActive = false;
    }
  }

  public spawnDeployDust(x: number, y: number, isHeavyStoneGolem = false): void {
    const count = isHeavyStoneGolem ? 8 : 7;
    for (let i = 0; i < count; i++) {
      const slot = this.juiceDustPool[this.juiceDustCursor];
      this.juiceDustCursor = (this.juiceDustCursor + 1) % MAX_JUICE_DUST;
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = (isHeavyStoneGolem ? 36 : 24) + Math.random() * 14;
      const startDist = isHeavyStoneGolem ? 8 : 4;
      slot.active = true;
      slot.x = x + Math.cos(ang) * startDist;
      slot.y = 0.12;
      slot.z = y + Math.sin(ang) * startDist;
      slot.vx = Math.cos(ang) * speed;
      slot.vz = Math.sin(ang) * speed;
      slot.baseScale = (isHeavyStoneGolem ? 3.2 : 2.1) + Math.random() * 1.2;
      slot.elapsed = 0;
      slot.duration = 0.45;
      if (this.juiceDustInstanced) {
        const c = i % 3 === 0 ? DUST_COLOR_C : (i % 2 === 0 ? DUST_COLOR_A : DUST_COLOR_B);
        const slotIdx = (this.juiceDustCursor + MAX_JUICE_DUST - 1) % MAX_JUICE_DUST;
        this.juiceDustInstanced.setColorAt(slotIdx, c);
      }
    }
    if (this.juiceDustInstanced?.instanceColor) {
      this.juiceDustInstanced.instanceColor.needsUpdate = true;
    }

    if (isHeavyStoneGolem) {
      this._spawnJuiceRing(x, 0.08, y, 8, 36, 0xe7dec8, 0.68, 0.45);
    }
  }

  public spawnElixirDrops(x: number, y: number, count = 6): void {
    const safeCount = Math.max(3, Math.min(8, count));
    for (let i = 0; i < safeCount; i++) {
      const slotIdx = this.juiceElixirCursor;
      const slot = this.juiceElixirPool[slotIdx];
      this.juiceElixirCursor = (this.juiceElixirCursor + 1) % MAX_JUICE_ELIXIR;
      const ang = (Math.PI * 2 * i) / safeCount + (Math.random() - 0.5) * 0.48;
      const horiz = 18 + Math.random() * 26;
      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 6;
      slot.y = 4.2;
      slot.z = y + (Math.random() - 0.5) * 6;
      slot.vx = Math.cos(ang) * horiz;
      slot.vy = 62 + Math.random() * 28;
      slot.vz = Math.sin(ang) * horiz;
      slot.baseScale = 2.0 + Math.random() * 0.85;
      slot.elapsed = 0;
      slot.duration = 0.72;
      if (this.juiceElixirInstanced) {
        this.juiceElixirInstanced.setColorAt(slotIdx, i % 2 === 0 ? ELIXIR_DROP_COLOR_A : ELIXIR_DROP_COLOR_B);
      }
    }
    this._spawnJuiceRing(x, 0.08, y, 2.5, 16, 0xd946ef, 0.62, 0.28);
    if (this.juiceElixirInstanced?.instanceColor) {
      this.juiceElixirInstanced.instanceColor.needsUpdate = true;
    }
  }

  public spawnStoneGolemShockwave(x: number, y: number, team: 'blue' | 'red'): void {
    const colorHex = team === 'blue' ? 0x38bdf8 : 0xf97316;
    this._spawnJuiceRing(x, 0.05, y, 5, 38, colorHex, 0.92, 0.3);
    this._spawnJuiceRing(x, 0.06, y, 3, 24, 0xfef08a, 0.75, 0.22);
  }

  /**
   * Synchronized 3D impact burst for Gólem de Piedra's colossal hammer slam:
   * - Ground dust burst, flying stone fragments, warm amber shockwave ring, and amber spark flash.
   * - Purely visual VFX (never causes additional combat damage).
   */
  public triggerRockGolemSlam(x: number, y: number, radiusPx = 42): void {
    const outerScale = Math.max(36, radiusPx * 1.12);
    this._spawnJuiceRing(x, 0.05, y, 6, outerScale, 0xf59e0b, 0.94, 0.36);
    this._spawnJuiceRing(x, 0.06, y, 3.5, outerScale * 0.68, 0xfef08a, 0.85, 0.25);

    // 1. Radial ground dust cloud
    for (let i = 0; i < 8; i++) {
      const slotIdx = this.juiceDustCursor;
      const slot = this.juiceDustPool[slotIdx];
      this.juiceDustCursor = (this.juiceDustCursor + 1) % MAX_JUICE_DUST;
      const ang = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.45;
      const spd = 24 + Math.random() * 26;
      slot.active = true;
      slot.x = x + Math.cos(ang) * 4;
      slot.y = 0.22;
      slot.z = y + Math.sin(ang) * 4;
      slot.vx = Math.cos(ang) * spd;
      slot.vz = Math.sin(ang) * spd;
      slot.baseScale = 2.6 + Math.random() * 1.4;
      slot.elapsed = 0;
      slot.duration = 0.42 + Math.random() * 0.14;
      if (this.juiceDustInstanced) {
        this.juiceDustInstanced.setColorAt(slotIdx, i % 2 === 0 ? STONE_FOOT_DUST_A : STONE_FOOT_DUST_B);
      }
    }
    if (this.juiceDustInstanced?.instanceColor) {
      this.juiceDustInstanced.instanceColor.needsUpdate = true;
    }

    // 2. Flying stone chips from hammer impact
    if (this.stoneGravelInstanced) {
      let dirty = false;
      for (let i = 0; i < 9; i++) {
        const idx = this.stoneGravelCursor;
        const slot = this.stoneGravelPool[idx];
        this.stoneGravelCursor = (this.stoneGravelCursor + 1) % MAX_STONE_GRAVEL;
        const ang = (Math.PI * 2 * i) / 9 + (Math.random() - 0.5) * 0.5;
        const spd = 28 + Math.random() * 44;
        slot.active = true;
        slot.x = x + Math.cos(ang) * 3.5;
        slot.y = 2.6 + Math.random() * 2.0;
        slot.z = y + Math.sin(ang) * 3.5;
        slot.vx = Math.cos(ang) * spd;
        slot.vy = 62 + Math.random() * 54;
        slot.vz = Math.sin(ang) * spd;
        slot.rx = Math.random() * Math.PI * 2;
        slot.ry = Math.random() * Math.PI * 2;
        slot.rz = Math.random() * Math.PI * 2;
        slot.vrx = (Math.random() - 0.5) * 12;
        slot.vry = (Math.random() - 0.5) * 12;
        slot.vrz = (Math.random() - 0.5) * 12;
        slot.scale = 1.6 + Math.random() * 1.5;
        slot.groundY = 0.15;
        slot.gravity = 280;
        this.stoneGravelInstanced.setColorAt(idx, STONE_GRAVEL_COLORS[i % STONE_GRAVEL_COLORS.length]);
        dirty = true;
      }
      if (dirty && this.stoneGravelInstanced.instanceColor) {
        this.stoneGravelInstanced.instanceColor.needsUpdate = true;
      }
    }

    // 3. Brief warm amber spark light at impact point
    this._flashTempPointLight(0xff922b, 3.2, 130, 1.3, x, 14, y, 0.28);
  }

  public spawnMagmaColossusShockwave(x: number, y: number, radiusPx = 44): void {
    const outerScale = Math.max(42, radiusPx * 1.15);

    // 1. Expanding orange shockwave rings
    this._spawnJuiceRing(x, 0.05, y, 6, outerScale, 0xff5500, 0.96, 0.38);
    this._spawnJuiceRing(x, 0.06, y, 3.5, outerScale * 0.72, 0xfef08a, 0.90, 0.28);

    // 2. Persistent glowing open magma fissure on the ground (y = 0.04, 2.5s)
    const crackSlot = this.magmaCrackPool[this.magmaCrackCursor];
    this.magmaCrackCursor = (this.magmaCrackCursor + 1) % MAX_MAGMA_CRACKS;
    crackSlot.active = true;
    crackSlot.x = x;
    crackSlot.y = 0.04;
    crackSlot.z = y;
    crackSlot.rotY = Math.random() * Math.PI * 2;
    crackSlot.targetScale = Math.max(48, radiusPx * 1.32);
    crackSlot.elapsed = 0;
    crackSlot.duration = 2.5;
    if (crackSlot.mesh && crackSlot.mat) {
      crackSlot.mesh.visible = true;
      crackSlot.mesh.position.set(x, 0.04, y);
      crackSlot.mesh.rotation.set(-Math.PI / 2, 0, crackSlot.rotY);
      crackSlot.mesh.scale.setScalar(crackSlot.targetScale * 0.35);
      crackSlot.mat.color.setHex(0xffffff);
      crackSlot.mat.opacity = 0.98;
    }
    if (crackSlot.coreMesh && crackSlot.coreMat) {
      crackSlot.coreMesh.visible = true;
      crackSlot.coreMesh.position.set(x, 0.045, y);
      crackSlot.coreMesh.rotation.set(-Math.PI / 2, 0, crackSlot.rotY);
      crackSlot.coreMesh.scale.setScalar(crackSlot.targetScale * 0.30);
      crackSlot.coreMat.color.setHex(0xfff3b0);
      crackSlot.coreMat.opacity = 0.92;
    }

    // 3. 8 hot volcanic earth & molten rock fragments jumping up with smoke & spark trails
    let debrisColorDirty = false;
    for (let i = 0; i < 8; i++) {
      const idx = this.magmaDebrisCursor;
      const d = this.magmaDebrisPool[idx];
      this.magmaDebrisCursor = (this.magmaDebrisCursor + 1) % MAX_MAGMA_DEBRIS;

      const ang = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.42;
      const radialDist = 4 + Math.random() * 8;
      const horizSpeed = 24 + Math.random() * 34;

      d.active = true;
      d.x = x + Math.cos(ang) * radialDist;
      d.y = 2.0 + Math.random() * 2.2;
      d.z = y + Math.sin(ang) * radialDist;
      d.vx = Math.cos(ang) * horizSpeed;
      d.vy = 92 + Math.random() * 58;
      d.vz = Math.sin(ang) * horizSpeed;
      d.rx = Math.random() * Math.PI * 2;
      d.ry = Math.random() * Math.PI * 2;
      d.rz = Math.random() * Math.PI * 2;
      d.vrx = (Math.random() - 0.5) * 14;
      d.vry = (Math.random() - 0.5) * 14;
      d.vrz = (Math.random() - 0.5) * 14;
      d.scale = 3.2 + Math.random() * 2.6;
      d.groundY = 0.1;
      d.gravity = 320;
      d.isHotRock = true;
      d.trailAccum = Math.random() * 0.025;

      if (this.magmaDebrisInstanced) {
        this.magmaDebrisInstanced.setColorAt(idx, MAGMA_DEBRIS_COLORS[i % MAGMA_DEBRIS_COLORS.length]);
        debrisColorDirty = true;
      }
    }
    if (debrisColorDirty && this.magmaDebrisInstanced?.instanceColor) {
      this.magmaDebrisInstanced.instanceColor.needsUpdate = true;
    }

    // 4. Dense dust & volcanic smoke cloud billowing out around impact
    let smokeColorDirty = false;
    for (let i = 0; i < 12; i++) {
      const idx = this.magmaSmokeCursor;
      const sm = this.magmaSmokePool[idx];
      this.magmaSmokeCursor = (this.magmaSmokeCursor + 1) % MAX_MAGMA_SMOKE;

      const ang = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.35;
      const spd = 22 + Math.random() * 28;
      sm.active = true;
      sm.x = x + Math.cos(ang) * (4 + Math.random() * 6);
      sm.y = 2.2 + Math.random() * 2.5;
      sm.z = y + Math.sin(ang) * (4 + Math.random() * 6);
      sm.vx = Math.cos(ang) * spd;
      sm.vy = 16 + Math.random() * 22;
      sm.vz = Math.sin(ang) * spd;
      sm.startScale = 3.6 + Math.random() * 1.8;
      sm.endScale = sm.startScale * (2.1 + Math.random() * 0.6);
      sm.elapsed = 0;
      sm.duration = 0.62 + Math.random() * 0.25;

      if (this.magmaSmokeInstanced) {
        this.magmaSmokeInstanced.setColorAt(idx, MAGMA_SMOKE_COLORS[i % MAGMA_SMOKE_COLORS.length]);
        smokeColorDirty = true;
      }
    }
    if (smokeColorDirty && this.magmaSmokeInstanced?.instanceColor) {
      this.magmaSmokeInstanced.instanceColor.needsUpdate = true;
    }

    // 5. Burst of incandescent sparks shooting outward
    let sparkColorDirty = false;
    for (let i = 0; i < 20; i++) {
      const idx = this.magmaSparkCursor;
      const sp = this.magmaSparkPool[idx];
      this.magmaSparkCursor = (this.magmaSparkCursor + 1) % MAX_MAGMA_SPARKS;

      const ang = (Math.PI * 2 * i) / 20 + (Math.random() - 0.5) * 0.3;
      const horiz = 38 + Math.random() * 52;
      sp.active = true;
      sp.x = x + Math.cos(ang) * 3;
      sp.y = 2.5 + Math.random() * 3.0;
      sp.z = y + Math.sin(ang) * 3;
      sp.vx = Math.cos(ang) * horiz;
      sp.vy = 52 + Math.random() * 64;
      sp.vz = Math.sin(ang) * horiz;
      sp.baseScale = 1.2 + Math.random() * 1.0;
      sp.elapsed = 0;
      sp.duration = 0.42 + Math.random() * 0.24;

      if (this.magmaSparkInstanced) {
        this.magmaSparkInstanced.setColorAt(idx, MAGMA_SPARK_COLORS[i % MAGMA_SPARK_COLORS.length]);
        sparkColorDirty = true;
      }
    }
    if (sparkColorDirty && this.magmaSparkInstanced?.instanceColor) {
      this.magmaSparkInstanced.instanceColor.needsUpdate = true;
    }
  }

  public triggerChestnutImpact(x: number, y: number, radiusPx = 32): void {
    const endScale = Math.max(30, radiusPx * 1.05);
    this._spawnJuiceRing(x, 0.05, y, 4, endScale, 0x84cc16, 0.95, 0.34);
    this._spawnJuiceRing(x, 0.06, y, 2.5, endScale * 0.65, 0xfacc15, 0.80, 0.24);

    const spikeCount = 12;
    let colorDirty = false;
    for (let i = 0; i < spikeCount; i++) {
      const slotIdx = this.chestnutSpikeCursor;
      const slot = this.chestnutSpikePool[slotIdx];
      this.chestnutSpikeCursor = (this.chestnutSpikeCursor + 1) % MAX_CHESTNUT_SPIKES;

      const ang = (Math.PI * 2 * i) / spikeCount + (Math.random() - 0.5) * 0.22;
      const horiz = 52 + Math.random() * 34;
      slot.active = true;
      slot.x = x + Math.cos(ang) * 2.5;
      slot.y = 3.2;
      slot.z = y + Math.sin(ang) * 2.5;
      slot.vx = Math.cos(ang) * horiz;
      slot.vy = 62 + Math.random() * 38;
      slot.vz = Math.sin(ang) * horiz;
      slot.scale = 1.15 + Math.random() * 0.45;
      slot.elapsed = 0;
      slot.duration = 0.56 + Math.random() * 0.14;
      if (this.chestnutSpikeInstanced) {
        this.chestnutSpikeInstanced.setColorAt(slotIdx, CHESTNUT_SPIKE_COLORS[i % CHESTNUT_SPIKE_COLORS.length]);
        colorDirty = true;
      }
    }
    if (colorDirty && this.chestnutSpikeInstanced?.instanceColor) {
      this.chestnutSpikeInstanced.instanceColor.needsUpdate = true;
    }
  }

  private _spawnJuiceRing(
    x: number,
    y: number,
    z: number,
    startScale: number,
    endScale: number,
    colorHex: number,
    baseOpacity: number,
    duration: number
  ): void {
    const slot = this.juiceRingPool[this.juiceRingCursor];
    this.juiceRingCursor = (this.juiceRingCursor + 1) % MAX_JUICE_RINGS;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.baseOpacity = baseOpacity;
    slot.elapsed = 0;
    slot.duration = duration;
    if (slot.mat) {
      slot.mat.color.setHex(colorHex);
      slot.mat.opacity = baseOpacity;
    }
    if (slot.mesh) {
      slot.mesh.visible = true;
      slot.mesh.position.set(x, y, z);
      slot.mesh.scale.setScalar(startScale);
    }
  }

  private _stepJuiceFx(dt: number): void {
    if (this.juiceDustInstanced) {
      let dirty = false;
      for (let i = 0; i < MAX_JUICE_DUST; i++) {
        const d = this.juiceDustPool[i];
        if (!d.active) continue;
        dirty = true;
        d.elapsed += dt;
        const p = d.elapsed / d.duration;
        if (p >= 1) {
          d.active = false;
          this.juiceDustInstanced.setMatrixAt(i, _zeroMat);
          continue;
        }
        d.x += d.vx * dt;
        d.z += d.vz * dt;
        d.vx *= 0.92;
        d.vz *= 0.92;
        const sc = Math.max(0.05, d.baseScale * (1 - p));
        _fxPos.set(d.x, d.y, d.z);
        _fxQuat.identity();
        _fxScale.set(sc, sc * 0.78, sc);
        _fxMat.compose(_fxPos, _fxQuat, _fxScale);
        this.juiceDustInstanced.setMatrixAt(i, _fxMat);
      }
      if (dirty) {
        this.juiceDustInstanced.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.juiceElixirInstanced) {
      let dirty = false;
      for (let i = 0; i < MAX_JUICE_ELIXIR; i++) {
        const e = this.juiceElixirPool[i];
        if (!e.active) continue;
        dirty = true;
        e.elapsed += dt;
        const p = e.elapsed / e.duration;
        if (p >= 1) {
          e.active = false;
          this.juiceElixirInstanced.setMatrixAt(i, _zeroMat);
          continue;
        }
        e.vy -= 245 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.z += e.vz * dt;
        if (e.y < 0.85) {
          e.y = 0.85;
          e.vy = Math.abs(e.vy) * 0.44;
          e.vx *= 0.68;
          e.vz *= 0.68;
        }
        const popIn = p < 0.15 ? 0.65 + (p / 0.15) * 0.45 : 1.1 - Math.min(0.1, (p - 0.15) * 0.25);
        const fade = p < 0.68 ? 1 : Math.max(0, 1 - (p - 0.68) / 0.32);
        const sc = Math.max(0.05, e.baseScale * popIn * fade);
        const stretchY = sc * (1 + Math.min(0.28, Math.abs(e.vy) * 0.0022));
        _fxPos.set(e.x, e.y, e.z);
        _fxQuat.identity();
        _fxScale.set(sc, stretchY, sc);
        _fxMat.compose(_fxPos, _fxQuat, _fxScale);
        this.juiceElixirInstanced.setMatrixAt(i, _fxMat);
      }
      if (dirty) {
        this.juiceElixirInstanced.instanceMatrix.needsUpdate = true;
      }
    }

    for (let i = 0; i < MAX_JUICE_RINGS; i++) {
      const r = this.juiceRingPool[i];
      if (!r.active || !r.mesh || !r.mat) continue;
      r.elapsed += dt;
      const p = r.elapsed / r.duration;
      if (p >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const easeOut = 1 - Math.pow(1 - p, 2.4);
      const sc = THREE.MathUtils.lerp(r.startScale, r.endScale, easeOut);
      r.mesh.position.set(r.x, r.y, r.z);
      r.mesh.scale.setScalar(sc);
      r.mat.opacity = Math.max(0, r.baseOpacity * (1 - p));
    }

    if (this.stoneGravelInstanced) {
      let dirty = false;
      for (let i = 0; i < MAX_STONE_GRAVEL; i++) {
        const g = this.stoneGravelPool[i];
        if (!g.active) continue;
        dirty = true;
        g.vy -= g.gravity * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.z += g.vz * dt;
        if (g.y <= g.groundY) {
          g.active = false;
          this.stoneGravelInstanced.setMatrixAt(i, _zeroMat);
          continue;
        }
        g.rx += g.vrx * dt;
        g.ry += g.vry * dt;
        g.rz += g.vrz * dt;
        _fxPos.set(g.x, g.y, g.z);
        _fxEuler.set(g.rx, g.ry, g.rz);
        _fxQuat.setFromEuler(_fxEuler);
        _fxScale.set(g.scale, g.scale * 0.85, g.scale * 0.92);
        _fxMat.compose(_fxPos, _fxQuat, _fxScale);
        this.stoneGravelInstanced.setMatrixAt(i, _fxMat);
      }
      if (dirty) {
        this.stoneGravelInstanced.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.stoneDustInstanced) {
      let dirty = false;
      for (let i = 0; i < MAX_STONE_DUST_MOTES; i++) {
        const m = this.stoneDustPool[i];
        if (!m.active) continue;
        dirty = true;
        m.elapsed += dt;
        const p = m.elapsed / m.duration;
        if (p >= 1 || m.y <= 0.02) {
          m.active = false;
          this.stoneDustInstanced.setMatrixAt(i, _zeroMat);
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        m.vx *= 0.94;
        m.vz *= 0.94;
        const fadeScale = Math.max(0.01, m.baseScale * (1 - p));
        _fxPos.set(m.x, m.y, m.z);
        _fxQuat.identity();
        _fxScale.setScalar(fadeScale);
        _fxMat.compose(_fxPos, _fxQuat, _fxScale);
        this.stoneDustInstanced.setMatrixAt(i, _fxMat);
      }
      if (dirty) {
        this.stoneDustInstanced.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.chestnutSpikeInstanced) {
      let dirty = false;
      for (let i = 0; i < MAX_CHESTNUT_SPIKES; i++) {
        const sp = this.chestnutSpikePool[i];
        if (!sp.active) continue;
        dirty = true;
        sp.elapsed += dt;
        const p = sp.elapsed / sp.duration;
        sp.vy -= 285 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
        if (p >= 1 || sp.y <= 0.05) {
          sp.active = false;
          this.chestnutSpikeInstanced.setMatrixAt(i, _zeroMat);
          continue;
        }
        _fxPos.set(sp.x, sp.y, sp.z);
        _fxDir.set(sp.vx, sp.vy, sp.vz);
        if (_fxDir.lengthSq() > 1e-5) {
          _fxDir.normalize();
          _fxQuat.setFromUnitVectors(_fxUp, _fxDir);
        } else {
          _fxQuat.identity();
        }
        const fadeScale = Math.max(0.1, sp.scale * (p < 0.75 ? 1 : 1 - (p - 0.75) / 0.25));
        _fxScale.setScalar(fadeScale);
        _fxMat.compose(_fxPos, _fxQuat, _fxScale);
        this.chestnutSpikeInstanced.setMatrixAt(i, _fxMat);
      }
      if (dirty) {
        this.chestnutSpikeInstanced.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.magmaSparkInstanced) {
      let dirty = false;
      for (let i = 0; i < MAX_MAGMA_SPARKS; i++) {
        const sp = this.magmaSparkPool[i];
        if (!sp.active) continue;
        dirty = true;
        sp.elapsed += dt;
        const p = sp.elapsed / sp.duration;
        if (p >= 1) {
          sp.active = false;
          this.magmaSparkInstanced.setMatrixAt(i, _zeroMat);
          continue;
        }
        sp.vy -= 55 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
        sp.vx *= 0.95;
        sp.vz *= 0.95;
        if (sp.y < 0.2) {
          sp.y = 0.2;
          sp.vy = Math.abs(sp.vy) * 0.3;
        }
        const fade = p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.45);
        const sc = Math.max(0.05, sp.baseScale * fade);
        _fxPos.set(sp.x, sp.y, sp.z);
        _fxQuat.identity();
        _fxScale.set(sc, sc * 1.35, sc);
        _fxMat.compose(_fxPos, _fxQuat, _fxScale);
        this.magmaSparkInstanced.setMatrixAt(i, _fxMat);
      }
      if (dirty) {
        this.magmaSparkInstanced.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.magmaSmokeInstanced) {
      let dirty = false;
      for (let i = 0; i < MAX_MAGMA_SMOKE; i++) {
        const sm = this.magmaSmokePool[i];
        if (!sm.active) continue;
        dirty = true;
        sm.elapsed += dt;
        const p = sm.elapsed / sm.duration;
        if (p >= 1) {
          sm.active = false;
          this.magmaSmokeInstanced.setMatrixAt(i, _zeroMat);
          continue;
        }
        sm.x += sm.vx * dt;
        sm.y += sm.vy * dt;
        sm.z += sm.vz * dt;
        sm.vx *= 0.93;
        sm.vz *= 0.93;
        const grow = THREE.MathUtils.lerp(sm.startScale, sm.endScale, 1 - Math.pow(1 - p, 2));
        const fadeOut = p < 0.5 ? 1 : Math.max(0, 1 - (p - 0.5) / 0.5);
        const sc = Math.max(0.05, grow * fadeOut);
        _fxPos.set(sm.x, sm.y, sm.z);
        _fxQuat.identity();
        _fxScale.set(sc, sc * 0.85, sc);
        _fxMat.compose(_fxPos, _fxQuat, _fxScale);
        this.magmaSmokeInstanced.setMatrixAt(i, _fxMat);
      }
      if (dirty) {
        this.magmaSmokeInstanced.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.magmaEmberMarkInstanced) {
      let dirty = false;
      for (let i = 0; i < MAX_MAGMA_EMBER_MARKS; i++) {
        const em = this.magmaEmberMarkPool[i];
        if (!em.active) continue;
        dirty = true;
        em.elapsed += dt;
        const p = em.elapsed / em.duration;
        if (p >= 1) {
          em.active = false;
          this.magmaEmberMarkInstanced.setMatrixAt(i, _zeroMat);
          continue;
        }
        const fade = p < 0.25 ? 1 : Math.max(0, 1 - (p - 0.25) / 0.75);
        const sc = Math.max(0.05, em.scale * (0.85 + 0.15 * (1 - p)) * fade);
        _fxPos.set(em.x, em.y, em.z);
        _fxEuler.set(-Math.PI / 2, em.yaw, 0, 'YXZ');
        _fxQuat.setFromEuler(_fxEuler);
        _fxScale.set(sc, sc, 1);
        _fxMat.compose(_fxPos, _fxQuat, _fxScale);
        this.magmaEmberMarkInstanced.setMatrixAt(i, _fxMat);
      }
      if (dirty) {
        this.magmaEmberMarkInstanced.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.magmaDebrisInstanced) {
      let dirty = false;
      let trailSmokeDirty = false;
      let trailSparkDirty = false;
      for (let i = 0; i < MAX_MAGMA_DEBRIS; i++) {
        const db = this.magmaDebrisPool[i];
        if (!db.active) continue;
        dirty = true;
        db.vy -= db.gravity * dt;
        db.x += db.vx * dt;
        db.y += db.vy * dt;
        db.z += db.vz * dt;
        if (db.y <= db.groundY) {
          db.active = false;
          this.magmaDebrisInstanced.setMatrixAt(i, _zeroMat);
          continue;
        }
        if (db.isHotRock) {
          db.trailAccum = (db.trailAccum || 0) + dt;
          if (db.trailAccum >= 0.038) {
            db.trailAccum = 0;
            const smIdx = this.magmaSmokeCursor;
            const sm = this.magmaSmokePool[smIdx];
            this.magmaSmokeCursor = (this.magmaSmokeCursor + 1) % MAX_MAGMA_SMOKE;
            sm.active = true;
            sm.x = db.x;
            sm.y = db.y;
            sm.z = db.z;
            sm.vx = (Math.random() - 0.5) * 6;
            sm.vy = 8 + Math.random() * 8;
            sm.vz = (Math.random() - 0.5) * 6;
            sm.startScale = 1.6 + Math.random() * 0.9;
            sm.endScale = sm.startScale * 1.9;
            sm.elapsed = 0;
            sm.duration = 0.34;
            if (this.magmaSmokeInstanced) {
              this.magmaSmokeInstanced.setColorAt(smIdx, MAGMA_SMOKE_COLORS[smIdx % MAGMA_SMOKE_COLORS.length]);
              trailSmokeDirty = true;
            }

            const spIdx = this.magmaSparkCursor;
            const sp = this.magmaSparkPool[spIdx];
            this.magmaSparkCursor = (this.magmaSparkCursor + 1) % MAX_MAGMA_SPARKS;
            sp.active = true;
            sp.x = db.x;
            sp.y = db.y;
            sp.z = db.z;
            sp.vx = (Math.random() - 0.5) * 14;
            sp.vy = 6 + Math.random() * 14;
            sp.vz = (Math.random() - 0.5) * 14;
            sp.baseScale = 0.75 + Math.random() * 0.55;
            sp.elapsed = 0;
            sp.duration = 0.24;
            if (this.magmaSparkInstanced) {
              this.magmaSparkInstanced.setColorAt(spIdx, MAGMA_SPARK_COLORS[spIdx % MAGMA_SPARK_COLORS.length]);
              trailSparkDirty = true;
            }
          }
        }
        db.rx += db.vrx * dt;
        db.ry += db.vry * dt;
        db.rz += db.vrz * dt;
        _fxPos.set(db.x, db.y, db.z);
        _fxEuler.set(db.rx, db.ry, db.rz);
        _fxQuat.setFromEuler(_fxEuler);
        _fxScale.set(db.scale, db.scale * 0.88, db.scale * 0.94);
        _fxMat.compose(_fxPos, _fxQuat, _fxScale);
        this.magmaDebrisInstanced.setMatrixAt(i, _fxMat);
      }
      if (dirty) {
        this.magmaDebrisInstanced.instanceMatrix.needsUpdate = true;
      }
      if (trailSmokeDirty && this.magmaSmokeInstanced?.instanceColor) {
        this.magmaSmokeInstanced.instanceColor.needsUpdate = true;
      }
      if (trailSparkDirty && this.magmaSparkInstanced?.instanceColor) {
        this.magmaSparkInstanced.instanceColor.needsUpdate = true;
      }
    }

    for (let i = 0; i < MAX_MAGMA_CRACKS; i++) {
      const cr = this.magmaCrackPool[i];
      if (!cr.active || !cr.mesh || !cr.mat) continue;
      cr.elapsed += dt;
      const p = cr.elapsed / cr.duration;
      if (p >= 1) {
        cr.active = false;
        cr.mesh.visible = false;
        if (cr.coreMesh) cr.coreMesh.visible = false;
        continue;
      }
      const pop = p < 0.08 ? THREE.MathUtils.lerp(0.35, 1.0, p / 0.08) : 1.0;
      const fade = p < 0.65 ? 1.0 : Math.max(0, 1 - (p - 0.65) / 0.35);
      const lavaPulse = 0.68 + 0.32 * Math.sin(cr.elapsed * 9.5);

      cr.mesh.position.set(cr.x, cr.y, cr.z);
      cr.mesh.scale.setScalar(cr.targetScale * pop);
      if (p < 0.45) {
        cr.mat.color.setHex(0xffffff);
      } else {
        const coolT = Math.min(1, (p - 0.45) / 0.55);
        cr.mat.color.setRGB(1.0 - coolT * 0.35, 1.0 - coolT * 0.62, 1.0 - coolT * 0.85);
      }
      cr.mat.opacity = 0.96 * fade;

      if (cr.coreMesh && cr.coreMat) {
        cr.coreMesh.position.set(cr.x, cr.y + 0.005, cr.z);
        cr.coreMesh.scale.setScalar(cr.targetScale * pop * (0.80 + 0.06 * lavaPulse));
        cr.coreMat.opacity = 0.88 * lavaPulse * fade;
      }
    }

    if (this.towerSmokeInstanced) {
      let dirty = false;
      for (let i = 0; i < MAX_TOWER_SMOKE; i++) {
        const ts = this.towerSmokePool[i];
        if (!ts.active) continue;
        dirty = true;
        ts.elapsed += dt;
        const p = ts.elapsed / ts.duration;
        if (p >= 1) {
          ts.active = false;
          this.towerSmokeInstanced.setMatrixAt(i, _zeroMat);
          continue;
        }
        ts.x += ts.vx * dt;
        ts.y += ts.vy * dt;
        ts.z += ts.vz * dt;
        ts.vx *= 0.95;
        ts.vz *= 0.95;
        const grow = THREE.MathUtils.lerp(ts.startScale, ts.endScale, 1 - Math.pow(1 - p, 2));
        const fade = p < 0.45 ? 1 : Math.max(0, 1 - (p - 0.45) / 0.55);
        const sc = Math.max(0.05, grow * fade);
        _fxPos.set(ts.x, ts.y, ts.z);
        _fxQuat.identity();
        _fxScale.set(sc, sc * 0.85, sc);
        _fxMat.compose(_fxPos, _fxQuat, _fxScale);
        this.towerSmokeInstanced.setMatrixAt(i, _fxMat);
      }
      if (dirty) {
        this.towerSmokeInstanced.instanceMatrix.needsUpdate = true;
      }
    }

    if (this.towerShardInstanced) {
      let dirty = false;
      for (let i = 0; i < MAX_TOWER_SHARDS; i++) {
        const sh = this.towerShardPool[i];
        if (!sh.active) continue;
        dirty = true;
        sh.vy -= sh.gravity * dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.z += sh.vz * dt;
        if (sh.y <= sh.groundY) {
          sh.active = false;
          this.towerShardInstanced.setMatrixAt(i, _zeroMat);
          continue;
        }
        sh.rx += sh.vrx * dt;
        sh.ry += sh.vry * dt;
        sh.rz += sh.vrz * dt;
        _fxPos.set(sh.x, sh.y, sh.z);
        _fxEuler.set(sh.rx, sh.ry, sh.rz);
        _fxQuat.setFromEuler(_fxEuler);
        _fxScale.setScalar(sh.scale);
        _fxMat.compose(_fxPos, _fxQuat, _fxScale);
        this.towerShardInstanced.setMatrixAt(i, _fxMat);
      }
      if (dirty) {
        this.towerShardInstanced.instanceMatrix.needsUpdate = true;
      }
    }
  }

  private _stepMagmaColossusWalkingVfx(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number,
    unitHeight3d: number,
    aspectCorrX: number
  ): void {
    const isWalking = entry.activeAnimState === 'walk' && u.isMoving && !u.stunned;
    if (!isWalking) return;

    const baseX = entry.root.position.x;
    const baseZ = entry.root.position.z;
    const scaleX = unitHeight3d * aspectCorrX;
    const sinYaw = Math.sin(entry.yaw);
    const cosYaw = Math.cos(entry.yaw);

    // 1. Continuous rising orange sparks from torso/arms while walking
    entry.magmaEmberAccum = (entry.magmaEmberAccum || 0) + dt;
    let sparkColorDirty = false;
    while (entry.magmaEmberAccum >= 0.065) {
      entry.magmaEmberAccum -= 0.065;
      if (this.magmaSparkInstanced) {
        const idx = this.magmaSparkCursor;
        const sp = this.magmaSparkPool[idx];
        this.magmaSparkCursor = (this.magmaSparkCursor + 1) % MAX_MAGMA_SPARKS;

        const lx = (Math.random() - 0.5) * 0.28;
        const ly = 0.08 + Math.random() * 0.34;
        const lz = (Math.random() - 0.5) * 0.22;
        const wx = (lx * cosYaw + lz * sinYaw) * scaleX;
        const wz = (-lx * sinYaw + lz * cosYaw) * scaleX;

        sp.active = true;
        sp.x = baseX + wx;
        sp.y = ly * unitHeight3d;
        sp.z = baseZ + wz;
        sp.vx = (Math.random() - 0.5) * 14;
        sp.vy = 28 + Math.random() * 26;
        sp.vz = (Math.random() - 0.5) * 14;
        sp.baseScale = 0.85 + Math.random() * 0.75;
        sp.elapsed = 0;
        sp.duration = 0.45 + Math.random() * 0.25;

        this.magmaSparkInstanced.setColorAt(idx, MAGMA_SPARK_COLORS[idx % MAGMA_SPARK_COLORS.length]);
        sparkColorDirty = true;
      }
    }
    if (sparkColorDirty && this.magmaSparkInstanced?.instanceColor) {
      this.magmaSparkInstanced.instanceColor.needsUpdate = true;
    }

    // 2. Volcanic charcoal smoke puffs rising smoothly from shoulders/steps
    entry.magmaSmokeAccum = (entry.magmaSmokeAccum || 0) + dt;
    let smokeColorDirty = false;
    while (entry.magmaSmokeAccum >= 0.11) {
      entry.magmaSmokeAccum -= 0.11;
      if (this.magmaSmokeInstanced) {
        const idx = this.magmaSmokeCursor;
        const sm = this.magmaSmokePool[idx];
        this.magmaSmokeCursor = (this.magmaSmokeCursor + 1) % MAX_MAGMA_SMOKE;

        const lx = (Math.random() - 0.5) * 0.24;
        const ly = 0.14 + Math.random() * 0.24;
        const lz = -0.08 + (Math.random() - 0.5) * 0.16;
        const wx = (lx * cosYaw + lz * sinYaw) * scaleX;
        const wz = (-lx * sinYaw + lz * cosYaw) * scaleX;

        sm.active = true;
        sm.x = baseX + wx;
        sm.y = ly * unitHeight3d;
        sm.z = baseZ + wz;
        sm.vx = (Math.random() - 0.5) * 7;
        sm.vy = 16 + Math.random() * 14;
        sm.vz = (Math.random() - 0.5) * 7;
        sm.startScale = 2.0 + Math.random() * 1.1;
        sm.endScale = sm.startScale * 2.1;
        sm.elapsed = 0;
        sm.duration = 0.65 + Math.random() * 0.22;

        this.magmaSmokeInstanced.setColorAt(idx, MAGMA_SMOKE_COLORS[idx % MAGMA_SMOKE_COLORS.length]);
        smokeColorDirty = true;
      }
    }
    if (smokeColorDirty && this.magmaSmokeInstanced?.instanceColor) {
      this.magmaSmokeInstanced.instanceColor.needsUpdate = true;
    }

    // 3. Footstep ember marks at y = 0.03 + footstep spark/smoke puff
    const stepIndex = Math.floor((u.walkDist || 0) / 11);
    if (entry.magmaLastFootStep === undefined) {
      entry.magmaLastFootStep = stepIndex;
    } else if (stepIndex !== entry.magmaLastFootStep) {
      entry.magmaLastFootStep = stepIndex;
      const footSide = stepIndex % 2 === 0 ? -1 : 1;
      const lx = footSide * 0.11;
      const lz = 0.02;
      const fx = baseX + (lx * cosYaw + lz * sinYaw) * scaleX;
      const fz = baseZ + (-lx * sinYaw + lz * cosYaw) * scaleX;

      if (this.magmaEmberMarkInstanced) {
        const idx = this.magmaEmberMarkCursor;
        const em = this.magmaEmberMarkPool[idx];
        this.magmaEmberMarkCursor = (this.magmaEmberMarkCursor + 1) % MAX_MAGMA_EMBER_MARKS;

        em.active = true;
        em.x = fx;
        em.y = 0.03;
        em.z = fz;
        em.yaw = Math.random() * Math.PI * 2;
        em.scale = 9.5 + Math.random() * 3.0;
        em.elapsed = 0;
        em.duration = 0.85;
      }

      if (this.magmaSparkInstanced) {
        let footSparkDirty = false;
        for (let k = 0; k < 2; k++) {
          const idx = this.magmaSparkCursor;
          const sp = this.magmaSparkPool[idx];
          this.magmaSparkCursor = (this.magmaSparkCursor + 1) % MAX_MAGMA_SPARKS;
          sp.active = true;
          sp.x = fx + (Math.random() - 0.5) * 3;
          sp.y = 1.2;
          sp.z = fz + (Math.random() - 0.5) * 3;
          sp.vx = (Math.random() - 0.5) * 18;
          sp.vy = 26 + Math.random() * 20;
          sp.vz = (Math.random() - 0.5) * 18;
          sp.baseScale = 0.9 + Math.random() * 0.6;
          sp.elapsed = 0;
          sp.duration = 0.42 + Math.random() * 0.16;
          this.magmaSparkInstanced.setColorAt(idx, MAGMA_SPARK_COLORS[(idx + k) % MAGMA_SPARK_COLORS.length]);
          footSparkDirty = true;
        }
        if (footSparkDirty && this.magmaSparkInstanced.instanceColor) {
          this.magmaSparkInstanced.instanceColor.needsUpdate = true;
        }
      }
    }
  }

  private _spawnStoneGravel(
    entry: ActiveUnitEntry,
    unitHeight3d: number,
    aspectCorrX: number,
    count: number,
    burstMode: boolean
  ): void {
    const sinYaw = Math.sin(entry.yaw);
    const cosYaw = Math.cos(entry.yaw);
    const baseX = entry.root.position.x;
    const baseY = entry.root.position.y;
    const baseZ = entry.root.position.z;
    const scaleX = unitHeight3d * aspectCorrX;
    let gravelColorDirty = false;
    let dustColorDirty = false;

    for (let k = 0; k < count; k++) {
      // Random origin around shoulder joints, back, and arms (normalized y ~0.24..0.45)
      const fromShoulderOrArm = Math.random() < 0.55;
      let lx = 0;
      let ly = 0;
      let lz = 0;
      if (fromShoulderOrArm) {
        const side = Math.random() < 0.5 ? -1 : 1;
        lx = side * (0.14 + Math.random() * 0.13);
        ly = 0.24 + Math.random() * 0.20;
        lz = (Math.random() - 0.5) * 0.14;
      } else {
        lx = (Math.random() - 0.5) * 0.30;
        ly = 0.32 + Math.random() * 0.13;
        lz = -0.14 + Math.random() * 0.14;
      }

      const wx = (lx * cosYaw + lz * sinYaw) * scaleX;
      const wz = (-lx * sinYaw + lz * cosYaw) * scaleX;
      const outDirX = Math.abs(lx) > 0.02 ? Math.sign(lx) : (Math.random() < 0.5 ? -1 : 1);

      if (this.stoneGravelInstanced) {
        const idx = this.stoneGravelCursor;
        const slot = this.stoneGravelPool[idx];
        this.stoneGravelCursor = (this.stoneGravelCursor + 1) % MAX_STONE_GRAVEL;

        const sizeNorm = 0.018 + Math.random() * 0.017;
        const localVx = outDirX * (burstMode ? 0.22 + Math.random() * 0.34 : 0.05 + Math.random() * 0.14);
        const localVz = (Math.random() - 0.65) * (burstMode ? 0.45 : 0.16);

        slot.active = true;
        slot.x = baseX + wx;
        slot.y = baseY + ly * unitHeight3d;
        slot.z = baseZ + wz;
        slot.vx = (localVx * cosYaw + localVz * sinYaw) * scaleX;
        slot.vy = (burstMode ? 0.25 + Math.random() * 0.55 : -0.10 + Math.random() * 0.18) * unitHeight3d;
        slot.vz = (-localVx * sinYaw + localVz * cosYaw) * scaleX;
        slot.rx = Math.random() * Math.PI * 2;
        slot.ry = Math.random() * Math.PI * 2;
        slot.rz = Math.random() * Math.PI * 2;
        slot.vrx = (Math.random() - 0.5) * 9;
        slot.vry = (Math.random() - 0.5) * 9;
        slot.vrz = (Math.random() - 0.5) * 9;
        slot.scale = sizeNorm * unitHeight3d;
        slot.groundY = 0.02 * unitHeight3d;
        slot.gravity = 7.2 * unitHeight3d;

        const color = STONE_GRAVEL_COLORS[(idx + k) % STONE_GRAVEL_COLORS.length];
        this.stoneGravelInstanced.setColorAt(idx, color);
        gravelColorDirty = true;
      }

      if (this.stoneDustInstanced) {
        const dIdx = this.stoneDustCursor;
        const dSlot = this.stoneDustPool[dIdx];
        this.stoneDustCursor = (this.stoneDustCursor + 1) % MAX_STONE_DUST_MOTES;

        const localDustVx = outDirX * (0.04 + Math.random() * 0.10);
        const localDustVz = (Math.random() - 0.5) * 0.12;
        dSlot.active = true;
        dSlot.x = baseX + wx + (Math.random() - 0.5) * 1.4;
        dSlot.y = baseY + ly * unitHeight3d;
        dSlot.z = baseZ + wz + (Math.random() - 0.5) * 1.4;
        dSlot.vx = (localDustVx * cosYaw + localDustVz * sinYaw) * scaleX;
        dSlot.vy = -(0.22 + Math.random() * 0.24) * unitHeight3d;
        dSlot.vz = (-localDustVx * sinYaw + localDustVz * cosYaw) * scaleX;
        dSlot.baseScale = (0.014 + Math.random() * 0.014) * unitHeight3d;
        dSlot.elapsed = 0;
        dSlot.duration = 0.42 + Math.random() * 0.22;

        const dColor = STONE_DUST_MOTE_COLORS[(dIdx + k) % STONE_DUST_MOTE_COLORS.length];
        this.stoneDustInstanced.setColorAt(dIdx, dColor);
        dustColorDirty = true;
      }
    }

    if (gravelColorDirty && this.stoneGravelInstanced?.instanceColor) {
      this.stoneGravelInstanced.instanceColor.needsUpdate = true;
    }
    if (dustColorDirty && this.stoneDustInstanced?.instanceColor) {
      this.stoneDustInstanced.instanceColor.needsUpdate = true;
    }
  }

  private _spawnStoneFootstepDust(
    entry: ActiveUnitEntry,
    footSide: 1 | -1,
    unitHeight3d: number,
    aspectCorrX: number
  ): void {
    const sinYaw = Math.sin(entry.yaw);
    const cosYaw = Math.cos(entry.yaw);
    const scaleX = unitHeight3d * aspectCorrX;
    const lx = footSide * 0.16;
    const lz = 0.10;
    const footX = entry.root.position.x + (lx * cosYaw + lz * sinYaw) * scaleX;
    const footZ = entry.root.position.z + (-lx * sinYaw + lz * cosYaw) * scaleX;

    const puffCount = 4;
    for (let i = 0; i < puffCount; i++) {
      const slotIdx = this.juiceDustCursor;
      const slot = this.juiceDustPool[slotIdx];
      this.juiceDustCursor = (this.juiceDustCursor + 1) % MAX_JUICE_DUST;
      const ang = (Math.PI * 2 * i) / puffCount + (Math.random() - 0.5) * 0.7;
      const spd = 12 + Math.random() * 10;
      slot.active = true;
      slot.x = footX + Math.cos(ang) * 2.2;
      slot.y = 0.12;
      slot.z = footZ + Math.sin(ang) * 2.2;
      slot.vx = Math.cos(ang) * spd;
      slot.vz = Math.sin(ang) * spd;
      slot.baseScale = 1.45 + Math.random() * 0.65;
      slot.elapsed = 0;
      slot.duration = 0.30 + Math.random() * 0.08;
      if (this.juiceDustInstanced) {
        this.juiceDustInstanced.setColorAt(slotIdx, i % 2 === 0 ? STONE_FOOT_DUST_A : STONE_FOOT_DUST_B);
      }
    }
    if (this.juiceDustInstanced?.instanceColor) {
      this.juiceDustInstanced.instanceColor.needsUpdate = true;
    }
  }

  private _spawnRockGolemFootstepDust(
    entry: ActiveUnitEntry,
    footSide: 1 | -1,
    unitHeight3d: number,
    aspectCorrX: number
  ): void {
    const sinYaw = Math.sin(entry.yaw);
    const cosYaw = Math.cos(entry.yaw);
    const scaleX = unitHeight3d * aspectCorrX;
    let footX = entry.root.position.x + footSide * 0.22 * cosYaw * scaleX;
    let footZ = entry.root.position.z - footSide * 0.22 * sinYaw * scaleX;

    const anchor = footSide < 0 ? entry.rockGolemFx?.footRAnchor : entry.rockGolemFx?.footLAnchor;
    if (anchor) {
      anchor.getWorldPosition(_fxPos);
      if (Number.isFinite(_fxPos.x) && Number.isFinite(_fxPos.z)) {
        footX = _fxPos.x;
        footZ = _fxPos.z;
      }
    }

    for (let i = 0; i < 4; i++) {
      const slotIdx = this.juiceDustCursor;
      const slot = this.juiceDustPool[slotIdx];
      this.juiceDustCursor = (this.juiceDustCursor + 1) % MAX_JUICE_DUST;
      const ang = (Math.PI * 2 * i) / 4 + (Math.random() - 0.5) * 0.65;
      const spd = 11 + Math.random() * 9;
      slot.active = true;
      slot.x = footX + Math.cos(ang) * 2.0;
      slot.y = 0.14;
      slot.z = footZ + Math.sin(ang) * 2.0;
      slot.vx = Math.cos(ang) * spd;
      slot.vz = Math.sin(ang) * spd;
      slot.baseScale = 1.35 + Math.random() * 0.60;
      slot.elapsed = 0;
      slot.duration = 0.28 + Math.random() * 0.08;
      if (this.juiceDustInstanced) {
        this.juiceDustInstanced.setColorAt(slotIdx, i % 2 === 0 ? STONE_FOOT_DUST_A : STONE_FOOT_DUST_B);
      }
    }
    if (this.juiceDustInstanced?.instanceColor) {
      this.juiceDustInstanced.instanceColor.needsUpdate = true;
    }

    // Subtle stone pebble specks kicked up by heavy stone footstep
    if (this.stoneGravelInstanced) {
      let dirty = false;
      for (let i = 0; i < 2; i++) {
        const idx = this.stoneGravelCursor;
        const slot = this.stoneGravelPool[idx];
        this.stoneGravelCursor = (this.stoneGravelCursor + 1) % MAX_STONE_GRAVEL;
        const ang = Math.random() * Math.PI * 2;
        const spd = 10 + Math.random() * 14;
        slot.active = true;
        slot.x = footX + Math.cos(ang) * 1.5;
        slot.y = 0.8;
        slot.z = footZ + Math.sin(ang) * 1.5;
        slot.vx = Math.cos(ang) * spd;
        slot.vy = 22 + Math.random() * 18;
        slot.vz = Math.sin(ang) * spd;
        slot.rx = Math.random() * Math.PI * 2;
        slot.ry = Math.random() * Math.PI * 2;
        slot.rz = Math.random() * Math.PI * 2;
        slot.vrx = (Math.random() - 0.5) * 8;
        slot.vry = (Math.random() - 0.5) * 8;
        slot.vrz = (Math.random() - 0.5) * 8;
        slot.scale = 0.75 + Math.random() * 0.55;
        slot.groundY = 0.1;
        slot.gravity = 210;
        this.stoneGravelInstanced.setColorAt(idx, STONE_GRAVEL_COLORS[i % STONE_GRAVEL_COLORS.length]);
        dirty = true;
      }
      if (dirty && this.stoneGravelInstanced.instanceColor) {
        this.stoneGravelInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private _stepStoneGolemGravelEmitter(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number,
    unitHeight3d: number,
    aspectCorrX: number,
    isNewDamageHit: boolean
  ): void {
    const isAttacking = u.attackProgress >= 0 && !u.stunned;
    const inStrike = isAttacking && u.attackProgress >= 0.45 && u.attackProgress <= 0.78;
    const isWalking = u.isMoving && u.dropLanded && !isAttacking && !u.stunned;

    if (isWalking) {
      const walkPhase = u.walkDist * STONE_GOLEM_STRIDE_MULT;
      const halfStep = Math.floor((walkPhase - Math.PI * 0.5) / Math.PI);
      if (entry.lastFootHalfStep === undefined) {
        entry.lastFootHalfStep = halfStep;
      } else if (halfStep !== entry.lastFootHalfStep) {
        entry.lastFootHalfStep = halfStep;
        const footSide: 1 | -1 = Math.abs(halfStep % 2) === 0 ? 1 : -1;
        this._spawnStoneFootstepDust(entry, footSide, unitHeight3d, aspectCorrX);
      }
    } else {
      entry.lastFootHalfStep = undefined;
    }

    if (!isAttacking) {
      entry.gravelImpactFired = false;
    } else if (u.attackProgress >= 0.68 && !entry.gravelImpactFired) {
      entry.gravelImpactFired = true;
      entry.punchFlashTimer = 0.18;
      this._spawnStoneGravel(entry, unitHeight3d, aspectCorrX, 3, true);
    }

    if (isNewDamageHit) {
      const dmgCount = Math.random() < 0.45 ? 3 : 2;
      this._spawnStoneGravel(entry, unitHeight3d, aspectCorrX, dmgCount, true);
      entry.gravelTimer = Math.min(entry.gravelTimer ?? 0.2, 0.12);
    }

    const rateMult = inStrike ? 1.8 : 1.0;
    entry.gravelTimer = (entry.gravelTimer ?? (0.15 + Math.random() * 0.10)) - dt * rateMult;
    if (entry.gravelTimer <= 0) {
      entry.gravelTimer = 0.15 + Math.random() * 0.10;
      const count = Math.random() < 0.35 ? 2 : 1;
      this._spawnStoneGravel(entry, unitHeight3d, aspectCorrX, count, inStrike);
    }
  }

  private _applyAttackBonePose(
    rig: AttackBoneRig,
    blend: number,
    spineX: number,
    shoulderZ: number,
    armRaiseX: number,
    armSpreadZ: number,
    forearmCurlX: number
  ): void {
    const spineShare = rig.spines.length > 0 ? spineX / rig.spines.length : 0;
    for (const s of rig.spines) {
      _qDeltaX.setFromAxisAngle(_axisX, spineShare);
      _qTarget.copy(s.restQuat).multiply(_qDeltaX);
      s.bone.quaternion.slerp(_qTarget, blend);
    }

    for (const sh of rig.shoulders) {
      const sign = sh.side !== 0 ? sh.side : 1;
      _qDeltaZ.setFromAxisAngle(_axisZ, shoulderZ * sign);
      _qTarget.copy(sh.restQuat).multiply(_qDeltaZ);
      sh.bone.quaternion.slerp(_qTarget, blend);
    }

    for (const arm of rig.upperArms) {
      const sign = arm.side !== 0 ? arm.side : 1;
      _qDeltaX.setFromAxisAngle(_axisX, armRaiseX);
      _qDeltaZ.setFromAxisAngle(_axisZ, armSpreadZ * sign);
      _qTarget.copy(arm.restQuat).multiply(_qDeltaX).multiply(_qDeltaZ);
      arm.bone.quaternion.slerp(_qTarget, blend);
    }

    for (const fa of rig.forearms) {
      _qDeltaX.setFromAxisAngle(_axisX, forearmCurlX);
      _qTarget.copy(fa.restQuat).multiply(_qDeltaX);
      fa.bone.quaternion.slerp(_qTarget, blend);
    }
  }

  /**
   * Drives Gólem Rúnico's real skeleton with locked body/root alignment & smooth THREE.MathUtils.lerp arm motion:
   * - Main container rotation.y points strictly at Math.atan2(dx, dz) with ZERO extra walk/attack yaw (rigYawY = 0).
   * - Central bones (root, pelvis, spine, body_1, body_2, neck, head, or |x| ≈ 0) are strictly excluded from ANY
   *   closing angle or lateral sway — their rotations remain locked facing straight forward.
   * - Only the 4 upper-half lateral arm bones (_l / _r) receive the ±0.28 rad inward hip-tuck offset, smooth
   *   sinusoidal pendulum swing in WALK, and fluid lateral sweeping slap in ATTACK.
   * - NEVER modifies bone.position or bone.scale.
   */
  private _updateRunicUnitAnimation(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number,
    time: number
  ): {
    rigPitchX: number;
    rigYawY: number;
    rigRollZ: number;
    rigBobY: number;
    rigLungeZ: number;
    sx: number;
    sy: number;
    sz: number;
    glowBoost: number;
  } {
    const isAttacking = u.attackProgress >= 0;

    // Alternate sweeping hand (right <-> left) at the start of every new attack swing
    if (isAttacking && (entry.prevAttackProgress < 0 || u.attackProgress < entry.prevAttackProgress - 0.3)) {
      entry.punchSide = entry.punchSide === 1 ? -1 : 1;
    }
    entry.prevAttackProgress = u.attackProgress;

    // 1. Advance Take 001 clip continuously as the stable base animation
    if (entry.mixer && entry.walkAction) {
      entry.walkAction.setEffectiveWeight(1.0);
      entry.walkAction.timeScale = u.stunned ? 0 : 1.0;
      entry.mixer.update(dt);
    }

    const smoothAlpha = Math.min(1, Math.max(0.01, dt * 10));
    const targetWalkBlend = !isAttacking && u.isMoving && u.dropLanded && !u.stunned ? 1.0 : 0.0;
    entry.walkWeight = THREE.MathUtils.lerp(entry.walkWeight, targetWalkBlend, smoothAlpha);

    const targetAttackBlend = isAttacking ? 1.0 : 0.0;
    entry.attackBlend = THREE.MathUtils.lerp(entry.attackBlend, targetAttackBlend, Math.min(1, dt * 12));

    // Strictly lock torso & rig orientation straight forward (ZERO lateral body/root yaw, ZERO pitch, ZERO roll)
    const rigPitchX = 0;
    const rigYawY = 0;
    const rigRollZ = 0;
    const rigBobY = 0;
    let targetRigLungeZ = 0;
    let targetSx = 1;
    let targetSy = 1;
    let targetSz = 1;
    let glowBoost = 1.0;

    const r = entry.runicBones;
    if (!r) {
      if (entry.swipeTrailMesh) entry.swipeTrailMesh.visible = false;
      return {
        rigPitchX,
        rigYawY,
        rigRollZ,
        rigBobY,
        rigLungeZ: 0,
        sx: 1,
        sy: 1,
        sz: 1,
        glowBoost
      };
    }

    // Lock non-clip central bones strictly to their straight-ahead initialQuaternion (never twisted laterally)
    for (const ch of r.centralHandles) {
      if (!ch.hasClipRotation) {
        ch.bone.quaternion.copy(ch.initialQuaternion);
      }
    }

    // Target relative angles for lateral leg bones (X stride only) & the 4 lateral upper-half arm bones (_l / _r)
    let legLX = 0;
    let legRX = 0;
    let kneeLX = 0;
    let kneeRX = 0;
    let footLX = 0;
    let footRX = 0;

    let shLX = 0;
    let shLY = 0;
    let shLZ = 0;
    let shRX = 0;
    let shRY = 0;
    let shRZ = 0;

    let hdLX = 0;
    let hdLY = 0;
    let hdLZ = 0;
    let hdRX = 0;
    let hdRY = 0;
    let hdRZ = 0;

    // 2. WALK targets: continuous sinusoidal front/back pendulum swing strictly on the 4 lateral arm bones & legs
    const wb = entry.walkWeight * (1 - entry.attackBlend * 0.92);
    if (wb > 0.005) {
      const walkPhase = u.walkDist * (u.isGolemite ? 0.35 : 0.24);
      const sinP = Math.sin(walkPhase);
      const stepCushion = 0.5 - 0.5 * Math.cos(walkPhase * 2);

      // Alternating legs: sinP > 0 => left leg forward (-X), right leg back (+X)
      legLX = -0.24 * sinP * wb;
      legRX = +0.24 * sinP * wb;

      // Smooth continuous knee flex
      kneeLX = (0.5 + 0.5 * sinP) * 0.18 * wb;
      kneeRX = (0.5 - 0.5 * sinP) * 0.18 * wb;

      // Level soles on turf
      footLX = +0.12 * sinP * wb;
      footRX = -0.12 * sinP * wb;

      // Subtle vertical step cushioning (feet remain nailed on y = 0, zero pelvis/body yaw)
      targetSy = 1 - 0.020 * stepCushion * wb;
      targetSx = 1 + 0.008 * stepCushion * wb;
      targetSz = 1 + 0.008 * stepCushion * wb;

      // Pure forward/back counter-phase pendulum swing ONLY on the 4 lateral arm bones (_l / _r)
      // Zero outward lateral splay (Z = 0) and zero body yaw (Y = 0)
      hdRX = -0.24 * sinP * wb;
      hdLX = +0.24 * sinP * wb;
      shRX = -0.16 * sinP * wb;
      shLX = +0.16 * sinP * wb;
    }

    // 3. ATTACK targets: fluid wide lateral sweeping slap strictly on the 4 lateral arm bones (body stays straight ahead)
    let swipeOpacity = 0;
    let swipeHead = 0;
    let activeArmAlpha = smoothAlpha;

    if (entry.attackBlend > 0.005) {
      const ab = entry.attackBlend;
      const p = isAttacking ? Math.max(0, Math.min(1, u.attackProgress)) : 1.0;
      const rightLeads = entry.punchSide === 1;
      const sideSign = rightLeads ? 1 : -1;

      let leadRollZ = 0;
      let leadYawY = 0;
      let leadPitchX = 0;
      let shoulderRollZ = 0;
      let shoulderYawY = 0;
      let shoulderPitchX = 0;
      let offPitchX = 0;

      if (p < 0.44) {
        // Smooth wind-up acceleration (easeInOutCubic) opening active arm outward from hip
        const t = p / 0.44;
        const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        leadRollZ = +0.72 * e;
        leadYawY = +0.48 * e;
        leadPitchX = +0.22 * e;
        shoulderRollZ = +0.32 * e;
        shoulderYawY = +0.26 * e;
        shoulderPitchX = +0.14 * e;
        offPitchX = -0.08 * e;

        targetRigLungeZ = -0.02 * e * ab;
        glowBoost = 1.0 + 0.50 * e;
      } else if (p < 0.62) {
        // Rapid sweeping slap across the front of the chest (smooth cubic whip)
        const t = (p - 0.44) / 0.18;
        const e = t * t * (3 - 2 * t);
        const whip = 1 - Math.pow(1 - t, 3);
        leadRollZ = +0.72 - 1.24 * whip;
        leadYawY = +0.48 - 1.04 * whip;
        leadPitchX = +0.22 - 0.76 * e;
        shoulderRollZ = +0.32 - 0.58 * whip;
        shoulderYawY = +0.26 - 0.56 * whip;
        shoulderPitchX = +0.14 - 0.36 * e;
        offPitchX = -0.08 + 0.20 * e;

        activeArmAlpha = Math.min(1, Math.max(smoothAlpha, dt * 16));
        targetRigLungeZ = (-0.02 + 0.09 * e) * ab;
        targetSx = 1 + 0.025 * whip * ab;
        targetSz = 1 + 0.025 * whip * ab;
        glowBoost = 1.50 + 0.55 * whip;
      } else {
        // Fluid deceleration & natural return back to arms-at-hips posture (p: 0.62 -> 1.00)
        const t = (p - 0.62) / 0.38;
        const settle = 1 - Math.pow(1 - t, 3);
        const k = 1 - settle;
        leadRollZ = -0.52 * k;
        leadYawY = -0.56 * k;
        leadPitchX = -0.54 * k;
        shoulderRollZ = -0.26 * k;
        shoulderYawY = -0.30 * k;
        shoulderPitchX = -0.22 * k;
        offPitchX = +0.12 * k;

        targetRigLungeZ = 0.07 * k * ab;
        targetSx = 1 + 0.025 * k * ab;
        targetSz = 1 + 0.025 * k * ab;
        glowBoost = 1.0 + 1.05 * k;
      }

      if (rightLeads) {
        hdRX += leadPitchX * ab;
        hdRY += leadYawY * sideSign * ab;
        hdRZ += leadRollZ * sideSign * ab;
        shRX += shoulderPitchX * ab;
        shRY += shoulderYawY * sideSign * ab;
        shRZ += shoulderRollZ * sideSign * ab;
        hdLX += offPitchX * ab;
        shLX += offPitchX * 0.4 * ab;
      } else {
        hdLX += leadPitchX * ab;
        hdLY += leadYawY * sideSign * ab;
        hdLZ += leadRollZ * sideSign * ab;
        shLX += shoulderPitchX * ab;
        shLY += shoulderYawY * sideSign * ab;
        shLZ += shoulderRollZ * sideSign * ab;
        hdRX += offPitchX * ab;
        shRX += offPitchX * 0.4 * ab;
      }

      // Curved luminous 3D swipe trail sweeps across the front arc from p = 0.43 -> 0.88
      if (p >= 0.43 && p <= 0.88) {
        const swipeT = (p - 0.43) / 0.45;
        swipeHead = 0.08 + Math.pow(swipeT, 0.62) * 1.32;
        const fadeIn = Math.min(1, swipeT / 0.14);
        const fadeOut = swipeT > 0.36 ? Math.max(0, 1 - (swipeT - 0.36) / 0.64) : 1;
        swipeOpacity = fadeIn * fadeOut * ab;
      }
    } else if (u.dropLanded && entry.walkWeight < 0.05) {
      const pulse = 0.95 + 0.05 * Math.sin(time * 2.6 + u.id);
      glowBoost = pulse;
    }

    // 4. Smoothly interpolate lateral leg & arm bones with THREE.MathUtils.lerp (central bones NEVER touched!)
    const handLAlpha = isAttacking && entry.punchSide === -1 ? activeArmAlpha : smoothAlpha;
    const handRAlpha = isAttacking && entry.punchSide === 1 ? activeArmAlpha : smoothAlpha;
    const armMaxCap = entry.attackBlend > 0.05 ? MAX_RUNIC_SLAP_RAD : MAX_RUNIC_WALK_DELTA_RAD;
    const shMaxCap = entry.attackBlend > 0.05 ? MAX_RUNIC_BONE_DELTA_RAD : MAX_RUNIC_WALK_DELTA_RAD;

    stepRunicBoneLerp(r.legL, legLX, 0, 0, smoothAlpha, MAX_RUNIC_WALK_DELTA_RAD);
    stepRunicBoneLerp(r.legR, legRX, 0, 0, smoothAlpha, MAX_RUNIC_WALK_DELTA_RAD);
    stepRunicBoneLerp(r.kneeL, kneeLX, 0, 0, smoothAlpha, MAX_RUNIC_WALK_DELTA_RAD);
    stepRunicBoneLerp(r.kneeR, kneeRX, 0, 0, smoothAlpha, MAX_RUNIC_WALK_DELTA_RAD);
    stepRunicBoneLerp(r.footL, footLX, 0, 0, smoothAlpha, MAX_RUNIC_WALK_DELTA_RAD);
    stepRunicBoneLerp(r.footR, footRX, 0, 0, smoothAlpha, MAX_RUNIC_WALK_DELTA_RAD);

    stepRunicBoneLerp(r.shoulderL, shLX, shLY, shLZ, handLAlpha, shMaxCap);
    stepRunicBoneLerp(r.shoulderR, shRX, shRY, shRZ, handRAlpha, shMaxCap);
    stepRunicBoneLerp(r.handL, hdLX, hdLY, hdLZ, handLAlpha, armMaxCap);
    stepRunicBoneLerp(r.handR, hdRX, hdRY, hdRZ, handRAlpha, armMaxCap);

    // 5. Smoothly lerp rig-level lunge & step cushion scale (rigYawY stays strictly 0!)
    entry.curRigYawY = 0;
    entry.curRigLungeZ = THREE.MathUtils.lerp(entry.curRigLungeZ, targetRigLungeZ, smoothAlpha);
    entry.curSx = THREE.MathUtils.lerp(entry.curSx, targetSx, smoothAlpha);
    entry.curSy = THREE.MathUtils.lerp(entry.curSy, targetSy, smoothAlpha);
    entry.curSz = THREE.MathUtils.lerp(entry.curSz, targetSz, smoothAlpha);

    // Update curved luminous 3D swipe ribbon attached to the Golem
    if (entry.swipeTrailMesh && entry.swipeTrailUniforms) {
      if (swipeOpacity > 0.015) {
        const sideSign = entry.punchSide;
        entry.swipeTrailMesh.visible = true;
        entry.swipeTrailMesh.scale.set(sideSign, 1, 1);
        entry.swipeTrailMesh.rotation.set(0.14, 0, -0.10 * sideSign);
        entry.swipeTrailUniforms.uHead.value = swipeHead;
        entry.swipeTrailUniforms.uOpacity.value = swipeOpacity;
      } else {
        entry.swipeTrailMesh.visible = false;
        entry.swipeTrailUniforms.uOpacity.value = 0;
      }
    }

    return {
      rigPitchX,
      rigYawY,
      rigRollZ,
      rigBobY,
      rigLungeZ: entry.curRigLungeZ,
      sx: entry.curSx,
      sy: entry.curSy,
      sz: entry.curSz,
      glowBoost
    };
  }

  /**
   * Drives each 3D Zombie via its native GLB clips & THREE.AnimationMixer with smooth crossFadeTo.
   * - If the GLB includes a dedicated attack/hit/punch/bite clip, plays it directly.
   * - Otherwise (zombie.glb only has idle/walk/run), drives an alternating left/right slap/claw swing
   *   on the model container (rotation.y ±0.65, position.z +0.18, rotation.x +0.25) with smooth lerp
   *   plus subtle relative rotation ONLY on identifiable shoulder/arm bones (never touching root or bone positions).
   */
  private _updateZombieUnitAnimation(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number
  ): { rigPitchX: number; rigYawY: number; rigLungeZ: number } {
    if (u.frozen) {
      if (entry.mixer) {
        for (const act of [entry.idleAction, entry.walkAction, entry.attackAction]) {
          if (act) act.timeScale = 0;
        }
      }
      return {
        rigPitchX: entry.curRigPitchX,
        rigYawY: entry.curRigYawY,
        rigLungeZ: entry.curRigLungeZ
      };
    }

    const { animTimeScaleMult } = computeUnitSpellModifiers({
      frozen: u.frozen,
      raged: u.raged,
      poisoned: u.poisoned,
      chilled: u.chilled
    });
    const isAttacking = u.attackProgress >= 0;

    // Alternate right/left slap direction at the start of every new attack swing
    if (isAttacking && (entry.prevAttackProgress < 0 || u.attackProgress < entry.prevAttackProgress - 0.3)) {
      entry.punchSide = entry.punchSide === 1 ? -1 : 1;
    }
    entry.prevAttackProgress = u.attackProgress;

    if (entry.mixer) {
      const targetState: 'idle' | 'walk' | 'attack' = isAttacking
        ? 'attack'
        : u.isMoving && u.dropLanded && !u.stunned
          ? 'walk'
          : 'idle';

      const actionFor = (state: 'idle' | 'walk' | 'attack'): THREE.AnimationAction | null => {
        if (state === 'attack') return entry.attackAction || entry.walkAction || entry.idleAction;
        if (state === 'walk') return entry.walkAction || entry.idleAction;
        return entry.idleAction || entry.walkAction;
      };

      if (targetState !== entry.activeAnimState) {
        const prevAction = actionFor(entry.activeAnimState);
        const nextAction = actionFor(targetState);
        if (nextAction && prevAction && nextAction !== prevAction) {
          nextAction.reset();
          nextAction.enabled = true;
          nextAction.setEffectiveWeight(1);
          nextAction.play();
          prevAction.crossFadeTo(nextAction, 0.16, true);
        } else if (nextAction && !prevAction) {
          nextAction.reset();
          nextAction.enabled = true;
          nextAction.setEffectiveWeight(1);
          nextAction.play();
        }
        entry.activeAnimState = targetState;
      }

      const activeAction = actionFor(entry.activeAnimState);
      if (activeAction) {
        if (u.stunned) {
          activeAction.timeScale = 0;
        } else if (entry.activeAnimState === 'attack') {
          activeAction.timeScale = (this.zombieHasDedicatedAttack ? 1.15 : 1.45) * entry.animSpeedJitter * animTimeScaleMult;
        } else if (entry.activeAnimState === 'walk') {
          activeAction.timeScale = 0.94 * entry.animSpeedJitter * animTimeScaleMult;
        } else {
          activeAction.timeScale = 1.0 * entry.animSpeedJitter * animTimeScaleMult;
        }
      }

      entry.mixer.update(dt);
    }

    // Dynamic physical slap/claw swing when no dedicated attack clip exists in zombie.glb
    let targetYawY = 0;
    let targetPitchX = 0;
    let targetLungeZ = 0;
    let activeArmPitchX = 0;
    let activeArmYawY = 0;
    let activeArmRollZ = 0;
    let offArmPitchX = 0;
    let lerpRate = 11;

    if (!this.zombieHasDedicatedAttack && isAttacking && !u.stunned) {
      const p = Math.max(0, Math.min(1, u.attackProgress));
      const side = entry.punchSide; // +1 = right slap sweeping left, -1 = left slap sweeping right

      if (p < 0.34) {
        // Quick wind-up coil opening shoulder back before the slap
        const t = p / 0.34;
        const e = t * t * (3 - 2 * t);
        targetYawY = -0.30 * side * e;
        targetPitchX = -0.06 * e;
        targetLungeZ = -0.04 * e;
        activeArmPitchX = -0.22 * e;
        activeArmYawY = +0.34 * side * e;
        activeArmRollZ = +0.26 * side * e;
        offArmPitchX = +0.12 * e;
        lerpRate = 13;
      } else if (p < 0.64) {
        // Rapid hip/torso slap snap (±0.65 rad) + forward lunge (+0.18) + aggressive lean (+0.25 rad)
        const t = (p - 0.34) / 0.30;
        const whip = 1 - Math.pow(1 - t, 3);
        targetYawY = (-0.30 + 0.95 * whip) * side; // peaks at ±0.65 rad
        targetPitchX = -0.06 + 0.31 * whip;        // peaks at +0.25 rad
        targetLungeZ = -0.04 + 0.22 * whip;        // peaks at +0.18
        activeArmPitchX = -0.22 + 0.56 * whip;
        activeArmYawY = (+0.34 - 0.74 * whip) * side;
        activeArmRollZ = (+0.26 - 0.52 * whip) * side;
        offArmPitchX = +0.12 - 0.24 * whip;
        lerpRate = 22;
      } else {
        // Smooth recovery back to neutral stance
        const t = (p - 0.64) / 0.36;
        const k = 1 - (t * t * (3 - 2 * t));
        targetYawY = +0.65 * side * k;
        targetPitchX = +0.25 * k;
        targetLungeZ = +0.18 * k;
        activeArmPitchX = +0.34 * k;
        activeArmYawY = -0.40 * side * k;
        activeArmRollZ = -0.26 * side * k;
        offArmPitchX = -0.12 * k;
        lerpRate = 11;
      }
    }

    const alpha = Math.min(1, Math.max(0.01, dt * lerpRate));
    entry.curRigYawY = THREE.MathUtils.lerp(entry.curRigYawY, targetYawY, alpha);
    entry.curRigPitchX = THREE.MathUtils.lerp(entry.curRigPitchX, targetPitchX, alpha);
    entry.curRigLungeZ = THREE.MathUtils.lerp(entry.curRigLungeZ, targetLungeZ, alpha);

    // Subtle relative shoulder/arm swing layered cleanly after AnimationMixer (never modifies bone.position or root)
    if (!this.zombieHasDedicatedAttack && entry.zombieArms) {
      const rightLeads = entry.punchSide === 1;
      const armAlpha = Math.min(1, Math.max(0.01, dt * lerpRate));
      if (rightLeads) {
        stepZombieArmLerp(entry.zombieArms.clavicleR, activeArmPitchX * 0.45, activeArmYawY * 0.55, 0, armAlpha);
        stepZombieArmLerp(entry.zombieArms.armR, activeArmPitchX, activeArmYawY, activeArmRollZ, armAlpha);
        stepZombieArmLerp(entry.zombieArms.clavicleL, offArmPitchX * 0.3, 0, 0, armAlpha);
        stepZombieArmLerp(entry.zombieArms.armL, offArmPitchX, 0, 0, armAlpha);
      } else {
        stepZombieArmLerp(entry.zombieArms.clavicleL, activeArmPitchX * 0.45, activeArmYawY * 0.55, 0, armAlpha);
        stepZombieArmLerp(entry.zombieArms.armL, activeArmPitchX, activeArmYawY, activeArmRollZ, armAlpha);
        stepZombieArmLerp(entry.zombieArms.clavicleR, offArmPitchX * 0.3, 0, 0, armAlpha);
        stepZombieArmLerp(entry.zombieArms.armR, offArmPitchX, 0, 0, armAlpha);
      }
    }

    return {
      rigPitchX: entry.curRigPitchX,
      rigYawY: entry.curRigYawY,
      rigLungeZ: entry.curRigLungeZ
    };
  }

  /**
   * Drives Espectro Fúngico (hongo.fbx):
   * - Plays the native FBX clip via THREE.AnimationMixer as the base skeletal motion.
   * - During WALK, adds rhythmic vertical step bounce (Math.abs(Math.sin(walkTime * 8)) * 0.14),
   *   lateral hip/shoulder sway (Math.sin(walkTime * 8) * 0.08), and a forward marching lean (0.12 rad)
   *   so the creature never slides rigidly.
   * - During ATTACK, alternates rapid side-to-side torso whip (rotation.y ±0.55 rad) with a forward lunge
   *   (position.z +0.22) and right branch-arm diagonal swing.
   */
  private _updateFungusUnitAnimation(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number,
    time: number
  ): {
    rigPitchX: number;
    rigYawY: number;
    rigRollZ: number;
    rigBobY: number;
    rigLungeZ: number;
    glowBoost: number;
  } {
    const isAttacking = u.attackProgress >= 0;
    const isWalking = u.isMoving && u.dropLanded && !isAttacking && !u.stunned;

    if (entry.mixer && entry.walkAction) {
      if (u.stunned) {
        entry.walkAction.timeScale = 0;
      } else if (isAttacking) {
        entry.walkAction.timeScale = 1.2;
      } else if (isWalking) {
        entry.walkAction.timeScale = 1.0;
      } else {
        entry.walkAction.timeScale = 0.4;
      }
      entry.mixer.update(dt);
    }

    if (isAttacking && (entry.prevAttackProgress < 0 || u.attackProgress < entry.prevAttackProgress - 0.15)) {
      entry.punchSide = entry.punchSide === 1 ? -1 : 1;
    }
    entry.prevAttackProgress = u.attackProgress;

    let targetYawY = 0;
    let targetPitchX = 0;
    let targetRollZ = 0;
    let targetBobY = 0.05;
    let targetLungeZ = 0;
    let glowBoost = 1.0;
    let lerpRate = 12;

    if (isAttacking && !u.stunned) {
      const side = entry.punchSide;
      const p = Math.max(0, Math.min(1, u.attackProgress));
      if (p < 0.35) {
        const t = p / 0.35;
        const e = t * t * (3 - 2 * t);
        targetYawY = -0.25 * side * e;
        targetPitchX = -0.05 * e;
        targetRollZ = -0.04 * side * e;
        targetBobY = 0.05 + 0.02 * e;
        targetLungeZ = -0.05 * e;
        glowBoost = 1.0 + 0.6 * e;
        lerpRate = 14;
      } else if (p < 0.65) {
        const t = (p - 0.35) / 0.30;
        const whip = 1 - Math.pow(1 - t, 3);
        targetYawY = (-0.25 + 0.75 * whip) * side;
        targetPitchX = -0.05 + 0.30 * whip;
        targetRollZ = (-0.04 + 0.12 * whip) * side;
        targetBobY = 0.05 + 0.06 * whip;
        targetLungeZ = -0.05 + 0.32 * whip;
        glowBoost = 2.4;
        lerpRate = 22;
      } else {
        const t = (p - 0.65) / 0.35;
        const k = 1 - t * t * (3 - 2 * t);
        targetYawY = 0.50 * side * k;
        targetPitchX = 0.25 * k;
        targetRollZ = 0.08 * side * k;
        targetBobY = 0.05 + 0.04 * k;
        targetLungeZ = 0.27 * k;
        glowBoost = 1.0 + 1.2 * k;
        lerpRate = 10;
      }
    } else if (isWalking) {
      entry.walkTime += dt;
      const t = entry.walkTime * 4;
      targetBobY = 0.05 + Math.sin(t) * 0.03;
      targetPitchX = 0.16;
      targetRollZ = Math.sin(t) * 0.04;
      targetYawY = Math.sin(t * 0.5) * 0.05;
      lerpRate = 14;

      if (entry.hasSkinnedMesh && entry.fungusBones) {
        const sw = Math.sin(t);
        for (const leg of entry.fungusBones.legs) {
          leg.bone.quaternion.copy(leg.restQuat).multiply(_qDeltaX.setFromAxisAngle(_axisX, sw * 0.2));
        }
        for (const arm of entry.fungusBones.arms) {
          arm.bone.quaternion.copy(arm.restQuat).multiply(_qDeltaX.setFromAxisAngle(_axisX, -sw * 0.2));
        }
      }
    } else {
      entry.walkTime += dt;
      const t = entry.walkTime * 2;
      targetBobY = 0.05 + Math.sin(t) * 0.02;
      targetPitchX = 0.08;
      targetRollZ = Math.sin(t * 0.8) * 0.02;
      lerpRate = 8;
    }

    const alpha = Math.min(1, Math.max(0.01, dt * lerpRate));
    entry.curRigYawY = THREE.MathUtils.lerp(entry.curRigYawY, targetYawY, alpha);
    entry.curRigPitchX = THREE.MathUtils.lerp(entry.curRigPitchX, targetPitchX, alpha);
    entry.curRigRollZ = THREE.MathUtils.lerp(entry.curRigRollZ, targetRollZ, alpha);
    entry.curRigBobY = THREE.MathUtils.lerp(entry.curRigBobY, targetBobY, alpha);
    entry.curRigLungeZ = THREE.MathUtils.lerp(entry.curRigLungeZ, targetLungeZ, alpha);

    if (entry.fungusArms && !entry.hasSkinnedMesh) {
      stepZombieArmLerp(entry.fungusArms.clavicleR, targetPitchX, targetYawY, 0, alpha, 0.4);
    }

    return {
      rigPitchX: entry.curRigPitchX,
      rigYawY: entry.curRigYawY,
      rigRollZ: entry.curRigRollZ,
      rigBobY: entry.curRigBobY,
      rigLungeZ: entry.curRigLungeZ,
      glowBoost
    };
  }

  private _syncTowerOccluders(
    towers: TowerSyncInput[],
    structureSprites: Record<string, HTMLCanvasElement | HTMLImageElement | undefined>,
    aspectCorrX: number,
    aspectCorrY: number
  ): void {
    if (!this.scene) return;
    const aliveIds = new Set<number>();

    for (const t of towers) {
      if (!t.alive) continue;
      const sprite = structureSprites[t.spriteKey];
      if (!sprite) continue;
      aliveIds.add(t.id);

      let occ = this.towerOccluders.get(t.id);
      if (!occ) {
        const tex = this._getOrCreateSpriteTexture(t.spriteKey, sprite);
        const mat = new THREE.MeshBasicMaterial({
          map: tex,
          alphaTest: 0.35,
          colorWrite: false,
          depthWrite: true,
          depthTest: true,
          side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(this.occluderGeo, mat);
        mesh.renderOrder = -1;
        this.scene.add(mesh);
        occ = { mesh, material: mat, spriteKey: t.spriteKey };
        this.towerOccluders.set(t.id, occ);
      } else if (occ.spriteKey !== t.spriteKey) {
        occ.material.map = this._getOrCreateSpriteTexture(t.spriteKey, sprite);
        occ.material.needsUpdate = true;
        occ.spriteKey = t.spriteKey;
      }

      const arenaW_sprite = t.size * aspectCorrX;
      const arenaH_sprite = t.size * aspectCorrY;
      const planeH_Y = arenaH_sprite * TAN_PITCH;
      const centerY = (t.anchorY - 0.5) * planeH_Y;

      occ.mesh.position.set(
        t.x + (t.recoilX || 0),
        centerY,
        t.y + (t.recoilY || 0)
      );
      occ.mesh.scale.set(arenaW_sprite, planeH_Y, 1);
      occ.mesh.rotation.set(0, 0, 0);
    }

    for (const [id, occ] of this.towerOccluders.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(occ.mesh);
        occ.material.dispose();
        this.towerOccluders.delete(id);
      }
    }
  }

  private _createTowerVisual(t: TowerSyncInput): TowerVisualEntry {
    const team: 'blue' | 'red' = t.team === 'red' ? 'red' : 'blue';
    const isKing = t.slot === 'king' || t.spriteKey.includes('castillo');
    const isBlue = team === 'blue';
    const baseCrystalColorHex = isBlue ? TOWER_BLUE_CRYSTAL_HEX : TOWER_RED_CRYSTAL_HEX;
    const baseEmissiveHex = isBlue ? 0x0088cc : 0xcc1133;

    const root = new THREE.Group();
    const topGroup = new THREE.Group();
    const crystalGroup = new THREE.Group();

    const crystalMat = new THREE.MeshStandardMaterial({
      color: baseCrystalColorHex,
      emissive: baseEmissiveHex,
      emissiveIntensity: isKing ? 0.55 : 0.72,
      roughness: 0.14,
      metalness: 0.25,
      flatShading: true
    });

    const crystalMesh = new THREE.Mesh(this.towerCrystalGeo, crystalMat);
    const crystalScale = isKing ? 4.3 : 3.2;
    crystalMesh.scale.setScalar(crystalScale);
    crystalMesh.renderOrder = 10;
    crystalGroup.add(crystalMesh);

    const ringMat = new THREE.MeshStandardMaterial({
      color: isKing ? TOWER_CROWN_GOLD_HEX : baseCrystalColorHex,
      emissive: isKing ? 0xb45309 : baseEmissiveHex,
      emissiveIntensity: isKing ? 0.55 : 0.65,
      roughness: 0.24,
      metalness: 0.76
    });
    const ringGeo = isKing ? this.towerKingRingGeo : this.towerSideRingGeo;
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    const ringScale = isKing ? 7.0 : 5.0;
    ringMesh.scale.setScalar(ringScale);
    ringMesh.rotation.set(0.58, 0, -0.32);
    ringMesh.renderOrder = 10;
    crystalGroup.add(ringMesh);

    let crownGroup: THREE.Group | null = null;
    let crownMat: THREE.MeshStandardMaterial | null = null;
    let crownJewelMat: THREE.MeshStandardMaterial | null = null;
    let turretGroup: THREE.Group | null = null;
    let turretHead: THREE.Group | null = null;
    let turretBoltMesh: THREE.Mesh | null = null;
    let turretBoltMat: THREE.MeshStandardMaterial | null = null;

    if (isKing) {
      crownGroup = new THREE.Group();
      const crownScale = 4.9;
      crownMat = new THREE.MeshStandardMaterial({
        color: TOWER_CROWN_GOLD_HEX,
        emissive: 0x92400e,
        emissiveIntensity: 0.36,
        roughness: 0.18,
        metalness: 0.88
      });
      crownJewelMat = new THREE.MeshStandardMaterial({
        color: baseCrystalColorHex,
        emissive: baseEmissiveHex,
        emissiveIntensity: 0.9,
        roughness: 0.12,
        metalness: 0.25
      });

      const band = new THREE.Mesh(this.towerCrownBandGeo, crownMat);
      band.renderOrder = 10;
      crownGroup.add(band);

      const rim = new THREE.Mesh(this.towerCrownRimGeo, crownMat);
      rim.position.y = -0.18;
      rim.renderOrder = 10;
      crownGroup.add(rim);

      const cap = new THREE.Mesh(
        this.towerCrownCapGeo,
        isBlue ? this.towerCrownCapBlueMat : this.towerCrownCapRedMat
      );
      cap.position.y = 0.04;
      cap.renderOrder = 10;
      crownGroup.add(cap);

      // 5 golden spikes around the crown rim with team crystal jewel tips
      for (let i = 0; i < 5; i++) {
        const ang = (Math.PI * 2 * i) / 5;
        const spikeHolder = new THREE.Group();
        spikeHolder.rotation.y = ang;
        const spike = new THREE.Mesh(this.towerCrownSpikeGeo, crownMat);
        spike.position.set(0, 0.44, 0.96);
        spike.rotation.x = 0.16;
        spike.renderOrder = 10;
        spikeHolder.add(spike);

        const jewel = new THREE.Mesh(this.towerCrownJewelGeo, crownJewelMat);
        jewel.position.set(0, 0.85, 1.03);
        jewel.renderOrder = 10;
        spikeHolder.add(jewel);

        crownGroup.add(spikeHolder);
      }
      crownGroup.scale.setScalar(crownScale);
      topGroup.add(crownGroup);
      topGroup.add(crystalGroup);
    } else {
      // Side Tower: Rotating Mini-Turret / Arcane Ballista + Floating Prismatic Gem
      turretGroup = new THREE.Group();
      const turretScale = 4.6;
      const base = new THREE.Mesh(this.towerTurretBaseGeo, this.towerTurretIronMat);
      base.renderOrder = 10;
      turretGroup.add(base);

      turretHead = new THREE.Group();
      turretHead.position.y = 0.26;

      const cheekL = new THREE.Mesh(this.towerTurretCheekGeo, this.towerTurretBronzeMat);
      cheekL.position.set(0.32, 0.06, -0.04);
      cheekL.renderOrder = 10;
      turretHead.add(cheekL);

      const cheekR = new THREE.Mesh(this.towerTurretCheekGeo, this.towerTurretBronzeMat);
      cheekR.position.set(-0.32, 0.06, -0.04);
      cheekR.renderOrder = 10;
      turretHead.add(cheekR);

      const limbL = new THREE.Mesh(this.towerTurretLimbGeo, this.towerTurretSteelMat);
      limbL.position.set(0.62, 0.12, 0.42);
      limbL.rotation.y = -0.34;
      limbL.renderOrder = 10;
      turretHead.add(limbL);

      const limbR = new THREE.Mesh(this.towerTurretLimbGeo, this.towerTurretSteelMat);
      limbR.position.set(-0.62, 0.12, 0.42);
      limbR.rotation.y = 0.34;
      limbR.renderOrder = 10;
      turretHead.add(limbR);

      const rail = new THREE.Mesh(this.towerTurretRailGeo, this.towerTurretRailMat);
      rail.position.set(0, 0.14, 0.12);
      rail.renderOrder = 10;
      turretHead.add(rail);

      turretBoltMat = new THREE.MeshStandardMaterial({
        color: baseCrystalColorHex,
        emissive: baseEmissiveHex,
        emissiveIntensity: 1.05,
        roughness: 0.16,
        metalness: 0.25
      });
      turretBoltMesh = new THREE.Mesh(this.towerTurretBoltGeo, turretBoltMat);
      turretBoltMesh.position.set(0, 0.24, 0.72);
      turretBoltMesh.renderOrder = 10;
      turretHead.add(turretBoltMesh);

      turretGroup.add(turretHead);
      turretGroup.scale.setScalar(turretScale);
      turretGroup.position.set(0, -1.8, 0);

      topGroup.add(turretGroup);
      topGroup.add(crystalGroup);
    }

    // Visual cleanup: remove permanent decorative floating crystals, rings & spiky crown from towers.
    // Keep structural turret, hit flash, wobble, damage smoke (<50% HP) & collapse/rubble smoke!
    crystalGroup.visible = false;
    if (crownGroup) crownGroup.visible = false;

    root.add(topGroup);
    applyWorldStyle(topGroup, team, { cloneSharedMaterials: true });
    if (this.scene) {
      this.scene.add(root);
    }

    const defaultYaw = isBlue ? Math.PI : 0;
    const isAwakeNow = t.isAwake ?? !isKing;
    const entry: TowerVisualEntry = {
      id: t.id,
      team,
      isKing,
      root,
      topGroup,
      crystalGroup,
      crystalMesh,
      crystalMat,
      ringMesh,
      ringMat,
      crownGroup,
      crownMat,
      crownJewelMat,
      turretGroup,
      turretHead,
      turretBoltMesh,
      turretBoltMat,
      turretYaw: defaultYaw,
      turretRecoil: 0,
      wasAwake: isAwakeNow,
      awakenProgress: isAwakeNow ? 1 : 0,
      awakenFlashTimer: 0,
      wasAlive: t.alive,
      prevHp: t.hp ?? 1,
      prevHitFlashMs: t.hitFlashMs ?? 0,
      hitVibTimer: 0,
      hitGlowTimer: 0,
      smokeAccum: Math.random() * 0.15,
      crystalSpinAngle: Math.random() * Math.PI * 2,
      ringSpinAngle: Math.random() * Math.PI * 2,
      crownSpinAngle: Math.random() * Math.PI * 2,
      baseCrystalColorHex,
      baseEmissiveHex
    };
    this.towerVisuals.set(t.id, entry);
    return entry;
  }

  private _cleanupTowerVisual(tv: TowerVisualEntry): void {
    this.damageFlashSystem.unregister(tv.topGroup);
    if (this.scene) {
      this.scene.remove(tv.root);
    }
    const disposed = new Set<THREE.Material>();
    tv.topGroup.traverse((obj) => {
      const m = (obj as THREE.Mesh).material;
      if (!m) return;
      if (Array.isArray(m)) {
        for (const sub of m) {
          if (sub && !disposed.has(sub)) {
            disposed.add(sub);
            sub.dispose();
          }
        }
      } else if (!disposed.has(m)) {
        disposed.add(m);
        m.dispose();
      }
    });
    for (const m of [tv.crystalMat, tv.ringMat, tv.crownMat, tv.crownJewelMat, tv.turretBoltMat]) {
      if (m && !disposed.has(m)) {
        disposed.add(m);
        m.dispose();
      }
    }
  }

  private _emitTowerSmokeWisp(
    x: number,
    y3d: number,
    z: number,
    spreadX: number,
    spreadZ: number,
    scaleBase: number
  ): void {
    if (!this.towerSmokeInstanced) return;
    const idx = this.towerSmokeCursor;
    const ts = this.towerSmokePool[idx];
    this.towerSmokeCursor = (this.towerSmokeCursor + 1) % MAX_TOWER_SMOKE;

    ts.active = true;
    ts.x = x + (Math.random() - 0.5) * spreadX;
    ts.y = y3d + Math.random() * 4.5;
    ts.z = z + (Math.random() - 0.5) * spreadZ;
    ts.vx = (Math.random() - 0.5) * 8;
    ts.vy = 14 + Math.random() * 12;
    ts.vz = (Math.random() - 0.5) * 8;
    ts.startScale = scaleBase * (0.85 + Math.random() * 0.45);
    ts.endScale = ts.startScale * (2.0 + Math.random() * 0.5);
    ts.elapsed = 0;
    ts.duration = 0.78 + Math.random() * 0.34;
    this.towerSmokeInstanced.setColorAt(idx, TOWER_SMOKE_COLORS[idx % TOWER_SMOKE_COLORS.length]);
    if (this.towerSmokeInstanced.instanceColor) {
      this.towerSmokeInstanced.instanceColor.needsUpdate = true;
    }
  }

  private _spawnTowerDestructionBurst(
    t: TowerSyncInput,
    topY3d: number,
    tv: TowerVisualEntry
  ): void {
    const teamColor = _fxColor.setHex(tv.baseCrystalColorHex);
    const goldColor = new THREE.Color(TOWER_CROWN_GOLD_HEX);

    // Expanding crystal shatter shockwave ring
    this._spawnJuiceRing(t.x, topY3d, t.y, 6, tv.isKing ? 54 : 40, tv.baseCrystalColorHex, 0.95, 0.42);
    if (tv.isKing) {
      this._spawnJuiceRing(t.x, topY3d + 3, t.y, 4, 44, TOWER_CROWN_GOLD_HEX, 0.92, 0.34);
    }

    // Crystal fragments (+ gold crown fragments for King)
    const crystalShards = tv.isKing ? 18 : 14;
    const goldShards = tv.isKing ? 10 : 0;
    const total = crystalShards + goldShards;
    if (this.towerShardInstanced) {
      for (let i = 0; i < total; i++) {
        const idx = this.towerShardCursor;
        const sh = this.towerShardPool[idx];
        this.towerShardCursor = (this.towerShardCursor + 1) % MAX_TOWER_SHARDS;

        const ang = (Math.PI * 2 * i) / total + (Math.random() - 0.5) * 0.35;
        const horiz = 26 + Math.random() * 44;
        const isGoldShard = i >= crystalShards;

        sh.active = true;
        sh.x = t.x + Math.cos(ang) * 4;
        sh.y = topY3d + (isGoldShard ? 7 : 0) + (Math.random() - 0.5) * 4;
        sh.z = t.y + Math.sin(ang) * 4;
        sh.vx = Math.cos(ang) * horiz;
        sh.vy = 62 + Math.random() * 68;
        sh.vz = Math.sin(ang) * horiz;
        sh.rx = Math.random() * Math.PI * 2;
        sh.ry = Math.random() * Math.PI * 2;
        sh.rz = Math.random() * Math.PI * 2;
        sh.vrx = (Math.random() - 0.5) * 16;
        sh.vry = (Math.random() - 0.5) * 16;
        sh.vrz = (Math.random() - 0.5) * 16;
        sh.scale = (isGoldShard ? 3.0 : 3.4) + Math.random() * 2.2;
        sh.groundY = 0.2;
        sh.gravity = 290;

        this.towerShardInstanced.setColorAt(idx, isGoldShard ? goldColor : teamColor);
      }
      if (this.towerShardInstanced.instanceColor) {
        this.towerShardInstanced.instanceColor.needsUpdate = true;
      }
    }

    // Initial rubble smoke burst
    for (let i = 0; i < 10; i++) {
      this._emitTowerSmokeWisp(t.x, 4, t.y, 26, 18, 4.2);
    }
  }

  private _syncTowerVisuals(
    towers: TowerSyncInput[],
    aspectCorrX: number,
    aspectCorrY: number,
    dt: number,
    time: number
  ): void {
    if (!this.scene) return;
    const seenIds = new Set<number>();
    const zBias = 2.5;

    for (const t of towers) {
      seenIds.add(t.id);
      let tv = this.towerVisuals.get(t.id);
      if (!tv) {
        tv = this._createTowerVisual(t);
      }

      const crystalOffsetRatio = tv.isKing ? 0.33 : 0.26;
      const crystalScreenOffset = (t.anchorY - 0.5 + crystalOffsetRatio) * t.size;
      const topY3d = (crystalScreenOffset + zBias) * aspectCorrY * TAN_PITCH;

      tv.root.position.set(
        t.x + (t.recoilX || 0),
        0,
        t.y + (t.recoilY || 0) + zBias
      );

      // Detect destruction transition -> crystal/crown shatter burst
      if (tv.wasAlive && !t.alive) {
        tv.wasAlive = false;
        tv.topGroup.visible = false;
        this._spawnTowerDestructionBurst(t, topY3d, tv);
      }

      if (!t.alive) {
        tv.topGroup.visible = false;
        // Smoking ruins state at 0 HP
        tv.smokeAccum += dt;
        const rubbleInterval = 0.22;
        while (tv.smokeAccum >= rubbleInterval) {
          tv.smokeAccum -= rubbleInterval;
          this._emitTowerSmokeWisp(t.x, 2.5, t.y, tv.isKing ? 28 : 20, tv.isKing ? 18 : 14, tv.isKing ? 3.2 : 2.6);
        }
        continue;
      }

      tv.topGroup.visible = true;
      tv.wasAlive = true;

      // Detect hit for micro-vibration & crystal flash
      const hpNow = t.hp ?? tv.prevHp;
      const maxHpNow = Math.max(1, t.maxHp ?? 1);
      const hitFlashNow = t.hitFlashMs ?? 0;
      const isNewHit =
        (hitFlashNow > 0 && (tv.prevHitFlashMs <= 0 || hitFlashNow > tv.prevHitFlashMs + 4)) ||
        tv.prevHp - hpNow >= 4;
      if (isNewHit) {
        tv.hitVibTimer = 0.18;
        tv.hitGlowTimer = 0.18;
        this.damageFlashSystem.triggerDamageFlash(tv.topGroup);
      }
      tv.prevHp = hpNow;
      tv.prevHitFlashMs = hitFlashNow;

      if (tv.hitVibTimer > 0) tv.hitVibTimer = Math.max(0, tv.hitVibTimer - dt);
      if (tv.hitGlowTimer > 0) tv.hitGlowTimer = Math.max(0, tv.hitGlowTimer - dt);

      // Progressive smoke from base below 50% HP
      if (hpNow > 0 && hpNow < maxHpNow * 0.5) {
        tv.smokeAccum += dt;
        const dmgRatio = 1 - hpNow / (maxHpNow * 0.5);
        const smokeStep = THREE.MathUtils.lerp(0.24, 0.11, dmgRatio);
        while (tv.smokeAccum >= smokeStep) {
          tv.smokeAccum -= smokeStep;
          this._emitTowerSmokeWisp(t.x, 4.0, t.y, tv.isKing ? 26 : 18, tv.isKing ? 16 : 12, 2.4 + dmgRatio * 1.1);
        }
      }

      // Micro-vibration at tower summit on hit
      let vibX = 0;
      let vibY = 0;
      let vibZ = 0;
      if (tv.hitVibTimer > 0) {
        const s = tv.hitVibTimer / 0.18;
        const amp = 1.65 * s;
        vibX = Math.sin(time * 78 + t.id) * amp;
        vibY = Math.abs(Math.cos(time * 66 + t.id)) * (amp * 0.85);
        vibZ = Math.cos(time * 72 + t.id) * amp;
      }

      tv.topGroup.position.set(vibX, topY3d + vibY, vibZ);
      tv.topGroup.scale.set(aspectCorrX, aspectCorrY, aspectCorrX);

      const fireBoost = t.fireFlash && t.fireFlash > 0 ? Math.min(1, t.fireFlash / 0.24) : 0;
      const hitGlow =
        !(worldStyleConfig.enabled && worldStyleConfig.damageFlashEnabled) && tv.hitGlowTimer > 0
          ? tv.hitGlowTimer / 0.18
          : 0;
      const isFrozen = !!t.frozen;
      const isElectro = !!t.electrocuted;
      const electroFlash = isElectro
        ? 0.45 + 0.55 * Math.abs(Math.sin(time * 46 + t.id * 2.1))
        : 0;
      const maxTowerEmissive = worldStyleConfig.maxPreservedEmissiveIntensity;

      if (tv.isKing) {
        // Permanent decorative crystals, rings & spiky crown are hidden for clean towers.
        // Only damage flash, wobble, damage smoke & collapse smoke remain active.
        tv.crystalGroup.visible = false;
        if (tv.crownGroup) tv.crownGroup.visible = false;
        tv.wasAwake = !!t.isAwake;
      } else {
        // Side Tower: keep functional rotating mini-turret; hide permanent decorative floating gem & ring
        tv.crystalGroup.visible = false;

        if (tv.turretHead && !isFrozen) {
          const aimAng = t.turretAngle ?? (tv.team === 'blue' ? -Math.PI / 2 : Math.PI / 2);
          const targetYaw = Math.atan2(Math.cos(aimAng), Math.sin(aimAng));
          const deltaYaw = wrapAngleDelta(targetYaw - tv.turretYaw);
          tv.turretYaw = wrapAngleDelta(tv.turretYaw + deltaYaw * (1 - Math.exp(-14 * dt)));
          tv.turretHead.rotation.y = tv.turretYaw;

          const targetRecoil = fireBoost > 0.25 ? -0.32 * fireBoost : 0;
          tv.turretRecoil = THREE.MathUtils.damp(tv.turretRecoil, targetRecoil, 18, dt);
          if (tv.turretBoltMesh) {
            tv.turretBoltMesh.position.z = 0.72 + tv.turretRecoil;
            tv.turretBoltMesh.scale.setScalar(1 + fireBoost * 0.32);
          }
        }

        if (isFrozen) {
          tv.crystalMat.color.setHex(FREEZE_TINT_HEX);
          tv.crystalMat.emissive.setHex(0x38bdf8);
          tv.crystalMat.emissiveIntensity = 0.65;
          tv.ringMat.emissiveIntensity = 0.25;
          if (tv.turretBoltMat) tv.turretBoltMat.emissiveIntensity = 0.25;
        } else if (isElectro) {
          tv.crystalMat.color.setHex(tv.baseCrystalColorHex).lerp(_electricTintColor, 0.35);
          tv.crystalMat.emissive.setHex(0x7dd3fc);
          tv.crystalMat.emissiveIntensity = Math.min(maxTowerEmissive, 0.55 + electroFlash * 0.65);
          tv.ringMat.emissiveIntensity = Math.min(maxTowerEmissive, 0.65 + electroFlash * 0.5);
          if (tv.turretBoltMat) tv.turretBoltMat.emissiveIntensity = Math.min(maxTowerEmissive, 0.6 + electroFlash * 0.4);
        } else {
          tv.crystalMat.color.setHex(tv.baseCrystalColorHex);
          if (hitGlow > 0) {
            tv.crystalMat.emissive.setHex(0xffffff);
            tv.crystalMat.emissiveIntensity = maxTowerEmissive;
          } else {
            tv.crystalMat.emissive.setHex(tv.baseEmissiveHex);
            tv.crystalMat.emissiveIntensity = Math.min(
              maxTowerEmissive,
              0.58 + 0.16 * Math.sin(time * 3.8 + t.id) + fireBoost * 0.25
            );
          }
          tv.ringMat.emissiveIntensity = Math.min(maxTowerEmissive, 0.52 + fireBoost * 0.3);
          if (tv.turretBoltMat) {
            tv.turretBoltMat.emissiveIntensity = Math.min(maxTowerEmissive, 0.70 + fireBoost * 0.15);
          }
        }
      }
    }

    for (const [id, tv] of this.towerVisuals.entries()) {
      if (!seenIds.has(id)) {
        this._cleanupTowerVisual(tv);
        this.towerVisuals.delete(id);
      }
    }
  }

  private _getOrCreateSpriteTexture(
    key: string,
    source: HTMLCanvasElement | HTMLImageElement
  ): THREE.Texture {
    let tex = this.spriteTextures.get(key);
    if (!tex) {
      tex = new THREE.Texture(source);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      this.spriteTextures.set(key, tex);
    }
    return tex;
  }

  private _createUnitClone(team: 'blue' | 'red', isGolemite: boolean): ActiveUnitEntry | null {
    if (!this.fbxTemplate) return null;
    const root = new THREE.Group();
    const rig = new THREE.Group();

    // Independent skeletal clone via SkeletonUtils so each Gólem 3D & Golemita animates independently
    const clone = SkeletonUtils.clone(this.fbxTemplate);
    clone.position.set(this.fbxNorm.offsetX, this.fbxNorm.offsetY, this.fbxNorm.offsetZ);
    clone.scale.setScalar(this.fbxNorm.scale);

    const veinHex = team === 'blue' ? BLUE_VEIN_COLOR : RED_VEIN_COLOR;
    const baseTeamColor = new THREE.Color(veinHex);
    const materials: THREE.MeshStandardMaterial[] = [];
    const outlineMaterials: THREE.MeshBasicMaterial[] = [];
    const uniformsList: RockUniformBundle[] = [];
    const meshesToOutline: Array<{ mesh: THREE.Mesh; parent: THREE.Object3D }> = [];

    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.frustumCulled = false;
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = false;

        const { material, uniforms } = createVolcanicRockMaterial(
          veinHex,
          this.rawGeomMin,
          this.rawGeomSize
        );
        mesh.material = material;
        materials.push(material);
        uniformsList.push(uniforms);

        if (mesh.parent) {
          meshesToOutline.push({ mesh, parent: mesh.parent });
        }
      }
    });

    // Attach crisp cartoon Inverted Hull Outline (#111318 BackSide) bound to the exact same skeleton
    const outlineW = this.rawOutlineWidth * (isGolemite ? 1.35 : 1.0);
    for (const { mesh, parent } of meshesToOutline) {
      const outlineMat = createCartoonOutlineMaterial(outlineW);
      outlineMaterials.push(outlineMat);

      let outlineMesh: THREE.Mesh;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        const sm = mesh as THREE.SkinnedMesh;
        const skinnedOutline = new THREE.SkinnedMesh(sm.geometry, outlineMat);
        skinnedOutline.bind(sm.skeleton, sm.bindMatrix);
        outlineMesh = skinnedOutline;
      } else {
        outlineMesh = new THREE.Mesh(mesh.geometry, outlineMat);
      }
      outlineMesh.position.copy(mesh.position);
      outlineMesh.quaternion.copy(mesh.quaternion);
      outlineMesh.scale.copy(mesh.scale);
      outlineMesh.frustumCulled = false;
      outlineMesh.castShadow = false;
      outlineMesh.receiveShadow = false;
      parent.add(outlineMesh);
    }

    const bones = collectAttackBones(clone);

    let mixer: THREE.AnimationMixer | null = null;
    let walkAction: THREE.AnimationAction | null = null;
    if (this.walkClip) {
      mixer = new THREE.AnimationMixer(clone);
      walkAction = mixer.clipAction(this.walkClip);
      walkAction.setLoop(THREE.LoopRepeat, Infinity);
      walkAction.play();
      walkAction.time = Math.random() * Math.max(0.1, this.walkClip.duration);
      mixer.update(0);
    }

    rig.add(clone);
    root.add(rig);
    applyWorldStyle(clone, team);

    return {
      modelKind: 'fbx',
      root,
      rig,
      model: clone,
      materials,
      outlineMaterials,
      uniformsList,
      runicUniformsList: [],
      swipeTrailMesh: null,
      swipeTrailMat: null,
      swipeTrailUniforms: null,
      mixer,
      walkAction,
      idleAction: null,
      attackAction: null,
      activeAnimState: 'walk',
      animSpeedJitter: 1,
      walkWeight: 1,
      attackBlend: 0,
      bones,
      runicBones: null,
      zombieArms: null,
      fungusArms: null,
      yaw: team === 'blue' ? Math.PI : 0,
      team,
      isGolemite,
      baseTeamColor,
      landedTimer: 0,
      wasLanded: true,
      flashRemainingMs: 0,
      lastInputFlashMs: 0,
      punchSide: 1,
      prevAttackProgress: -1,
      curRigPitchX: 0,
      curRigYawY: 0,
      curRigRollZ: 0,
      curRigBobY: 0,
      curRigLungeZ: 0,
      walkTime: 0,
      curSx: 1,
      curSy: 1,
      curSz: 1
    };
  }

  private _createRunicClone(team: 'blue' | 'red', isGolemite: boolean): ActiveUnitEntry | null {
    if (!this.runicTemplate) return null;
    const root = new THREE.Group();
    const rig = new THREE.Group();
    // Parent holder normalizes scale cleanly while inner model sits at model.position.y = -box.min.y (feet glued to y = 0)
    const modelHolder = new THREE.Group();
    modelHolder.scale.setScalar(this.runicNorm.scale);

    // Independent skeletal clone via SkeletonUtils so each Gólem Rúnico & Golemita Rúnico animates independently
    const clone = SkeletonUtils.clone(this.runicTemplate);
    clone.position.set(this.runicNorm.offsetX, this.runicNorm.offsetY, this.runicNorm.offsetZ);
    modelHolder.add(clone);

    const baseTeamColor = new THREE.Color(team === 'blue' ? BLUE_VEIN_COLOR : RED_VEIN_COLOR);
    const materials: THREE.MeshStandardMaterial[] = [];
    const runicUniformsList: RunicUniformBundle[] = [];

    // Preserve ALL original .glb textures (rock, moss, normal, roughness/AO, glowing runes)
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.frustumCulled = false;
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = false;

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((srcMat) => {
            const { material, uniforms } = cloneRunicMaterial(srcMat, team);
            materials.push(material);
            runicUniformsList.push(uniforms);
            return material;
          });
        } else if (mesh.material) {
          const { material, uniforms } = cloneRunicMaterial(mesh.material, team);
          mesh.material = material;
          materials.push(material);
          runicUniformsList.push(uniforms);
        }
      }
    });

    // Save initialQuaternion & clip rotation metadata for every bone BEFORE mixer playback
    const runicBones = collectRunicBones(clone, this.runicRawHeight, this.runicClip);

    // Play Take 001 clip in LoopRepeat as the floating/breathing base animation
    let mixer: THREE.AnimationMixer | null = null;
    let walkAction: THREE.AnimationAction | null = null;
    if (this.runicClip) {
      mixer = new THREE.AnimationMixer(clone);
      walkAction = mixer.clipAction(this.runicClip);
      walkAction.setLoop(THREE.LoopRepeat, Infinity);
      walkAction.play();
      walkAction.time = Math.random() * Math.max(0.1, this.runicClip.duration);
      mixer.update(0);
    }

    // Curved luminous swipe arc ribbon attached to rig at chest/hand height
    const { material: swipeTrailMat, uniforms: swipeTrailUniforms } = createRunicSwipeArcMaterial(team);
    const swipeTrailMesh = new THREE.Mesh(this.swipeArcGeo, swipeTrailMat);
    swipeTrailMesh.position.set(0, 0.28, 0.08);
    swipeTrailMesh.renderOrder = 5;
    swipeTrailMesh.frustumCulled = false;
    swipeTrailMesh.visible = false;

    rig.add(modelHolder);
    rig.add(swipeTrailMesh);
    root.add(rig);
    applyWorldStyle(clone, team);

    return {
      modelKind: 'runic',
      root,
      rig,
      model: clone,
      materials,
      outlineMaterials: [],
      uniformsList: [],
      runicUniformsList,
      swipeTrailMesh,
      swipeTrailMat,
      swipeTrailUniforms,
      mixer,
      walkAction,
      idleAction: null,
      attackAction: null,
      activeAnimState: 'walk',
      animSpeedJitter: 1,
      walkWeight: 0,
      attackBlend: 0,
      bones: { spines: [], shoulders: [], upperArms: [], forearms: [] },
      runicBones,
      zombieArms: null,
      fungusArms: null,
      yaw: team === 'blue' ? Math.PI : 0,
      team,
      isGolemite,
      baseTeamColor,
      landedTimer: 0,
      wasLanded: true,
      flashRemainingMs: 0,
      lastInputFlashMs: 0,
      punchSide: 1,
      prevAttackProgress: -1,
      curRigPitchX: 0,
      curRigYawY: 0,
      curRigRollZ: 0,
      curRigBobY: 0,
      curRigLungeZ: 0,
      walkTime: 0,
      curSx: 1,
      curSy: 1,
      curSz: 1
    };
  }

  /**
   * Instantiates an independent 3D Zombie horde unit using SkeletonUtils.clone(zombieTemplate).
   * - Reuses cached BufferGeometries & textures without reloading the GLB.
   * - Strictly NO onBeforeCompile / NO custom GLSL shaders.
   * - Keeps original texture for Blue team; applies soft reddish tint (0xff7777) via material.color for Red team.
   * - Creates an independent AnimationMixer with randomized initial clip time and subtle speed variance.
   */
  private _createZombieClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    if (!this.zombieTemplate) return null;
    const root = new THREE.Group();
    const rig = new THREE.Group();
    const modelHolder = new THREE.Group();
    modelHolder.scale.setScalar(this.zombieNorm.scale);

    const clone = SkeletonUtils.clone(this.zombieTemplate);
    clone.position.set(this.zombieNorm.offsetX, this.zombieNorm.offsetY, this.zombieNorm.offsetZ);
    modelHolder.add(clone);

    const isRed = team === 'red';
    const baseTeamColor = new THREE.Color(isRed ? RED_VEIN_COLOR : BLUE_VEIN_COLOR);
    const materials: THREE.MeshStandardMaterial[] = [];

    const cloneStdMat = (src: THREE.Material): THREE.MeshStandardMaterial => {
      const mat = (src as THREE.MeshStandardMaterial).isMeshStandardMaterial
        ? (src.clone() as THREE.MeshStandardMaterial)
        : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.06 });
      if (isRed) {
        mat.color.setHex(ZOMBIE_RED_TINT_HEX);
      } else {
        mat.color.setHex(0xffffff);
      }
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
      materials.push(mat);
      return mat;
    };

    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.frustumCulled = false;
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = false;

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => cloneStdMat(m));
        } else if (mesh.material) {
          mesh.material = cloneStdMat(mesh.material);
        }
      }
    });

    const zombieArms = collectZombieArmRig(clone);

    const mixer = new THREE.AnimationMixer(clone);
    let idleAction: THREE.AnimationAction | null = null;
    let walkAction: THREE.AnimationAction | null = null;
    let attackAction: THREE.AnimationAction | null = null;

    if (this.zombieIdleClip) {
      idleAction = mixer.clipAction(this.zombieIdleClip);
      idleAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (this.zombieWalkClip) {
      walkAction =
        this.zombieWalkClip === this.zombieIdleClip && idleAction
          ? idleAction
          : mixer.clipAction(this.zombieWalkClip);
      walkAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (this.zombieAttackClip) {
      attackAction =
        this.zombieAttackClip === this.zombieWalkClip && walkAction
          ? walkAction
          : this.zombieAttackClip === this.zombieIdleClip && idleAction
            ? idleAction
            : mixer.clipAction(this.zombieAttackClip);
      attackAction.setLoop(THREE.LoopRepeat, Infinity);
    }

    const animSpeedJitter = 0.94 + Math.random() * 0.14;
    const initialAction = walkAction || idleAction;
    const initialState: 'idle' | 'walk' = walkAction ? 'walk' : 'idle';
    if (initialAction) {
      const clipDur = Math.max(0.1, initialAction.getClip().duration);
      initialAction.enabled = true;
      initialAction.setEffectiveWeight(1);
      initialAction.timeScale = (initialState === 'walk' ? 1.35 : 1.0) * animSpeedJitter;
      initialAction.play();
      // Desynchronize horde units with a random initial phase offset
      initialAction.time = Math.random() * clipDur;
      mixer.update(0);
    }

    rig.add(modelHolder);
    root.add(rig);
    applyWorldStyle(clone, team);

    return {
      modelKind: 'zombie',
      root,
      rig,
      model: clone,
      materials,
      outlineMaterials: [],
      uniformsList: [],
      runicUniformsList: [],
      swipeTrailMesh: null,
      swipeTrailMat: null,
      swipeTrailUniforms: null,
      mixer,
      walkAction,
      idleAction,
      attackAction,
      activeAnimState: initialState,
      animSpeedJitter,
      walkWeight: 1,
      attackBlend: 0,
      bones: { spines: [], shoulders: [], upperArms: [], forearms: [] },
      runicBones: null,
      zombieArms,
      fungusArms: null,
      yaw: team === 'blue' ? Math.PI : 0,
      team,
      isGolemite: false,
      baseTeamColor,
      landedTimer: 0,
      wasLanded: true,
      flashRemainingMs: 0,
      lastInputFlashMs: 0,
      punchSide: Math.random() < 0.5 ? 1 : -1,
      prevAttackProgress: -1,
      curRigPitchX: 0,
      curRigYawY: 0,
      curRigRollZ: 0,
      curRigBobY: 0,
      curRigLungeZ: 0,
      walkTime: 0,
      curSx: 1,
      curSy: 1,
      curSz: 1
    };
  }

  private _createKayKitClone(kind: ModelKind, team: 'blue' | 'red', options?: { skipDefaultWeapons?: boolean }): ActiveUnitEntry | null {
    const templateKey = resolveKayKitTemplateKey(kind) || 'skeleton_warrior';
    const template = this.kaykitTemplates[templateKey];

    const root = new THREE.Group();
    const rig = new THREE.Group();
    const isRed = team === 'red';
    const baseTeamColor = new THREE.Color(isRed ? 0xff6666 : 0x00e5ff);

    if (!template) {
      const fallbackGroup = new THREE.Group();
      const geom = new THREE.CylinderGeometry(0.14, 0.18, 0.68, 8);
      const mat = new THREE.MeshStandardMaterial({
        color: isRed ? 0xff6666 : 0x38bdf8,
        roughness: 0.6,
        metalness: 0.1
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.y = 0.34;
      mesh.castShadow = true;
      fallbackGroup.add(mesh);
      rig.add(fallbackGroup);
      root.add(rig);
      applyWorldStyle(fallbackGroup, team);
      return {
        modelKind: kind,
        root,
        rig,
        model: fallbackGroup,
        materials: [mat],
        outlineMaterials: [],
        uniformsList: [],
        runicUniformsList: [],
        swipeTrailMesh: null,
        swipeTrailMat: null,
        swipeTrailUniforms: null,
        mixer: null,
        walkAction: null,
        idleAction: null,
        attackAction: null,
        activeAnimState: 'idle',
        animSpeedJitter: 1,
        walkWeight: 1,
        attackBlend: 0,
        bones: { spines: [], shoulders: [], upperArms: [], forearms: [] },
        runicBones: null,
        zombieArms: null,
        fungusArms: null,
        yaw: team === 'blue' ? Math.PI : 0,
        team,
        isGolemite: false,
        baseTeamColor,
        landedTimer: 0,
        wasLanded: true,
        flashRemainingMs: 0,
        lastInputFlashMs: 0,
        punchSide: 1,
        prevAttackProgress: -1,
        curRigPitchX: 0,
        curRigYawY: 0,
        curRigRollZ: 0,
        curRigBobY: 0,
        curRigLungeZ: 0,
        walkTime: 0,
        curSx: 1,
        curSy: 1,
        curSz: 1
      };
    }

    const norm = this.kaykitNorms[templateKey] || { scale: 0.28, offsetX: 0, offsetY: 0, offsetZ: 0 };
    const modelHolder = new THREE.Group();
    modelHolder.scale.setScalar(norm.scale);

    const clone = SkeletonUtils.clone(template);
    clone.position.set(norm.offsetX, norm.offsetY, norm.offsetZ);
    modelHolder.add(clone);
    clone.updateMatrixWorld(true);

    // Rebind all SkinnedMesh parts to the outermost canonical bone hierarchy so AnimationMixer drives every limb and weapon slot
    const canonicalBones = new Map<string, THREE.Bone>();
    const compactBones = new Map<string, THREE.Bone>();
    clone.traverse((child) => {
      child.visible = true;
      child.frustumCulled = false;
      child.renderOrder = 10;
      const nameLower = child.name.toLowerCase();
      if (nameLower.includes('lod1') || nameLower.includes('lod2')) {
        child.visible = false;
      }
      if ((child as THREE.Bone).isBone) {
        if (!canonicalBones.has(nameLower)) canonicalBones.set(nameLower, child as THREE.Bone);
        const compact = nameLower.replace(/[._-]/g, '');
        if (!compactBones.has(compact)) compactBones.set(compact, child as THREE.Bone);
      }
    });

    clone.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        const sm = obj as THREE.SkinnedMesh;
        if (sm.skeleton && Array.isArray(sm.skeleton.bones)) {
          const reboundBones = sm.skeleton.bones.map(
            (b) => canonicalBones.get(b.name.toLowerCase()) || b
          );
          const inverses = sm.skeleton.boneInverses.map((inv) => inv.clone());
          sm.bind(new THREE.Skeleton(reboundBones, inverses), sm.bindMatrix);
        }
      }
    });

    const materials: THREE.MeshStandardMaterial[] = [];

    const applyMaterial = (src: THREE.Material): THREE.MeshStandardMaterial => {
      const mat = (src as THREE.MeshStandardMaterial).isMeshStandardMaterial
        ? (src.clone() as THREE.MeshStandardMaterial)
        : new THREE.MeshStandardMaterial();
      mat.map = this.skeletonTexture;
      if (isRed) {
        mat.color.setHex(0xff6666);
        mat.emissive.setHex(0x331111);
        mat.emissiveIntensity = 0.25;
      } else {
        mat.color.setHex(0xffffff);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
      mat.roughness = 0.7;
      mat.metalness = 0.15;
      mat.transparent = false;
      mat.opacity = 1.0;
      mat.depthTest = true;
      mat.depthWrite = true;
      mat.side = THREE.FrontSide;
      mat.needsUpdate = true;
      materials.push(mat);
      return mat;
    };

    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.visible = true;
        mesh.frustumCulled = false;
        mesh.renderOrder = 10;
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = false;

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => applyMaterial(m));
        } else if (mesh.material) {
          mesh.material = applyMaterial(mesh.material);
        }
      }
    });

    const findBone = (boneKeywords: string[]): THREE.Bone | null => {
      for (const kw of boneKeywords) {
        const lower = kw.toLowerCase();
        const exact = canonicalBones.get(lower) || compactBones.get(lower.replace(/[._-]/g, ''));
        if (exact) return exact;
      }
      for (const [bName, bObj] of canonicalBones.entries()) {
        if (boneKeywords.some((kw) => bName.includes(kw.toLowerCase()))) {
          return bObj;
        }
      }
      return null;
    };

    const attachToBone = (
      weaponGroup: THREE.Group | undefined,
      boneKeywords: string[],
      localPos?: [number, number, number],
      localRot?: [number, number, number]
    ): THREE.Object3D | null => {
      if (!weaponGroup) return null;
      const targetBone = findBone(boneKeywords);
      if (targetBone) {
        const wClone = SkeletonUtils.clone(weaponGroup);
        // KayKit weapon FBXs are exported at 100x scale relative to the character rig
        wClone.scale.setScalar(KAYKIT_WEAPON_SCALE);
        if (localPos) wClone.position.set(localPos[0], localPos[1], localPos[2]);
        if (localRot) wClone.rotation.set(localRot[0], localRot[1], localRot[2]);
        wClone.traverse((obj) => {
          obj.visible = true;
          obj.frustumCulled = false;
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.visible = true;
            mesh.frustumCulled = false;
            mesh.renderOrder = 10;
            mesh.castShadow = !this.isSoftwareGl;
            mesh.receiveShadow = false;
            if (Array.isArray(mesh.material)) {
              mesh.material = mesh.material.map((m) => applyMaterial(m));
            } else if (mesh.material) {
              mesh.material = applyMaterial(mesh.material);
            }
          }
        });
        targetBone.add(wClone);
        return wClone;
      }
      return null;
    };

    let weaponObject: THREE.Object3D | null = null;
    let leftWeaponObject: THREE.Object3D | null = null;
    let rightHandBone = findBone(['handslot.r', 'handslotr', 'hand.r', 'handr', 'righthand', 'hand_r', 'bip001-r-hand']);
    const customGeometries: THREE.BufferGeometry[] = [];
    let rogueArms: RogueArmRig | null = null;
    let healerCrystalMat: THREE.MeshStandardMaterial | null = null;
    let healerCrystalAuraMat: THREE.MeshBasicMaterial | null = null;
    let healerCrystalAuraMesh: THREE.Mesh | null = null;
    let healerCrystalGroup: THREE.Group | null = null;
    let healerHaloGroup: THREE.Group | null = null;
    let healerHaloBaseY = 0;
    let royalAuraMats: ActiveUnitEntry['royalAuraMats'] | undefined;

    if (templateKey === 'skeleton_warrior') {
      if (kind === 'samurai') {
        const equip = attachSamuraiEquipment(clone, team, {
          castShadow: !this.isSoftwareGl
        });
        weaponObject = equip.rightWeaponObject;
        leftWeaponObject = equip.leftWeaponObject;
        rightHandBone = equip.rightHandBone || rightHandBone;
        materials.push(...equip.materials);
        customGeometries.push(...equip.geometries);
        rogueArms = equip.samuraiArms;
      } else if (!options?.skipDefaultWeapons) {
        weaponObject = attachToBone(this.kaykitWeaponTemplates['axe'], ['handslot.r', 'handslotr', 'hand.r', 'handr', 'righthand', 'hand_r', 'bip001-r-hand']);
        attachToBone(this.kaykitWeaponTemplates['shield'], ['handslot.l', 'handslotl', 'hand.l', 'handl', 'lefthand', 'hand_l', 'bip001-l-hand']);
      }
    } else if (templateKey === 'skeleton_mage') {
      weaponObject = attachToBone(this.kaykitWeaponTemplates['staff'], ['handslot.r', 'handslotr', 'hand.r', 'handr', 'righthand', 'hand_r', 'bip001-r-hand']);
      if (kind === 'healer_cleric') {
        const equip = attachHealerClericEquipment(clone, team, {
          castShadow: !this.isSoftwareGl,
          staffObject: weaponObject
        });
        for (const m of equip.materials) {
          if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            materials.push(m as THREE.MeshStandardMaterial);
          }
        }
        customGeometries.push(...equip.geometries);
        rogueArms = equip.clericArms;
        healerCrystalMat = equip.crystalMat;
        healerCrystalAuraMat = equip.crystalAuraMat;
        healerCrystalAuraMesh = equip.crystalAuraMesh;
        healerCrystalGroup = equip.crystalGroup;
        healerHaloGroup = equip.haloGroup;
        healerHaloBaseY = equip.haloBaseY;
        royalAuraMats = [{ mat: equip.crystalAuraMat, baseOpacity: 0.20 }];
      }
    } else if (templateKey === 'skeleton_rogue') {
      if (kind === 'golden_crossbowman') {
        const equip = attachGoldenCrossbowmanEquipment(clone, team, {
          castShadow: !this.isSoftwareGl
        });
        weaponObject = equip.weaponObject;
        rightHandBone = equip.rightHandBone || rightHandBone;
        materials.push(...equip.materials);
        customGeometries.push(...equip.geometries);
        rogueArms = equip.rogueArms;
      } else {
        // Orient crossbow forward (+Z local of skeleton) with horizontal limbs & grip in right hand slot
        weaponObject = attachToBone(
          this.kaykitWeaponTemplates['crossbow'],
          ['handslot.r', 'handslotr', 'hand.r', 'handr', 'righthand', 'hand_r', 'bip001-r-hand'],
          [0, 0, 0],
          [-Math.PI / 2, 0, Math.PI / 2]
        );
        attachToBone(
          this.kaykitWeaponTemplates['quiver'],
          ['chest', 'spine', 'bip001-spine'],
          [0.06, 0.14, -0.25],
          [0.08, Math.PI, -0.22]
        );
      }
    } else if (templateKey === 'skeleton_minion') {
      weaponObject = attachToBone(this.kaykitWeaponTemplates['blade'], ['handslot.r', 'handslotr', 'hand.r', 'handr', 'righthand', 'hand_r', 'bip001-r-hand']);
    }

    if (templateKey === 'skeleton_rogue' && !rogueArms) {
      rogueArms = {
        upperArmR: findBone(['upperarmr', 'upperarm.r']),
        lowerArmR: findBone(['lowerarmr', 'lowerarm.r']),
        wristR: findBone(['wristr', 'wrist.r']),
        upperArmL: findBone(['upperarml', 'upperarm.l']),
        lowerArmL: findBone(['lowerarml', 'lowerarm.l']),
        chest: findBone(['chest']),
        head: findBone(['head'])
      };
    }

    const mixer = new THREE.AnimationMixer(clone);
    const { idle: idleClip, walk: walkClip, attack: attackClip } = selectKayKitClips(
      this.kaykitClips,
      templateKey
    );
    const hasDedicatedAttackClip =
      kind === 'samurai' || kind === 'healer_cleric'
        ? false
        : templateKey === 'skeleton_rogue'
          ? isDedicatedRangedClip(attackClip?.name)
          : Boolean(attackClip);

    let idleAction: THREE.AnimationAction | null = null;
    let walkAction: THREE.AnimationAction | null = null;
    let attackAction: THREE.AnimationAction | null = null;

    if (idleClip) {
      idleAction = mixer.clipAction(idleClip);
      idleAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (walkClip) {
      walkAction = walkClip === idleClip && idleAction ? idleAction : mixer.clipAction(walkClip);
      walkAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (kind === 'samurai' || kind === 'healer_cleric') {
      attackAction = idleAction || walkAction;
    } else if (attackClip) {
      attackAction =
        attackClip === walkClip
          ? walkAction
          : attackClip === idleClip && idleAction
            ? idleAction
            : mixer.clipAction(attackClip);
      if (attackAction) attackAction.setLoop(THREE.LoopRepeat, Infinity);
    }

    const animSpeedJitter = 0.95 + Math.random() * 0.1;
    const initialAction = walkAction || idleAction;
    const initialState: 'idle' | 'walk' = walkAction ? 'walk' : 'idle';
    if (initialAction) {
      initialAction.enabled = true;
      initialAction.setEffectiveWeight(1);
      initialAction.timeScale = 1.2 * animSpeedJitter;
      initialAction.play();
      initialAction.time = Math.random() * Math.max(0.1, initialAction.getClip().duration);
      mixer.update(0);
    }

    rig.add(modelHolder);
    root.add(rig);
    applyWorldStyle(clone, team);

    return {
      modelKind: kind,
      root,
      rig,
      model: clone,
      materials,
      outlineMaterials: [],
      uniformsList: [],
      runicUniformsList: [],
      swipeTrailMesh: null,
      swipeTrailMat: null,
      swipeTrailUniforms: null,
      mixer,
      walkAction,
      idleAction,
      attackAction,
      activeAnimState: initialState,
      animSpeedJitter,
      walkWeight: 1,
      attackBlend: 0,
      bones: { spines: [], shoulders: [], upperArms: [], forearms: [] },
      runicBones: null,
      zombieArms: null,
      fungusArms: null,
      rogueArms,
      hasDedicatedAttackClip,
      rogueAimBlend: 0,
      weaponObject,
      leftWeaponObject,
      rightHandBone,
      customGeometries,
      royalAuraMats,
      healerCrystalMat,
      healerCrystalAuraMat,
      healerCrystalAuraMesh,
      healerCrystalGroup,
      healerHaloGroup,
      healerHaloBaseY,
      healerCrystalPulse: 0,
      healerStaffParticleAccum: Math.random() * 0.14,
      healFlashTimer: 0,
      goldenWeaponParticleAccum: 0,
      goldenShotBurstFired: false,
      yaw: team === 'blue' ? Math.PI : 0,
      team,
      isGolemite: false,
      baseTeamColor,
      landedTimer: 0,
      wasLanded: true,
      flashRemainingMs: 0,
      lastInputFlashMs: 0,
      punchSide: 1,
      prevAttackProgress: -1,
      curRigPitchX: 0,
      curRigYawY: 0,
      curRigRollZ: 0,
      curRigBobY: 0,
      curRigLungeZ: 0,
      walkTime: 0,
      curSx: 1,
      curSy: 1,
      curSz: 1
    };
  }

  private _updateKayKitUnitAnimation(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number
  ): { rigPitchX: number; rigYawY: number; rigRollZ: number; rigBobY: number; rigLungeZ: number } {
    if (u.frozen) {
      if (entry.mixer) {
        for (const act of [entry.idleAction, entry.walkAction, entry.attackAction]) {
          if (act) act.timeScale = 0;
        }
      }
      return {
        rigPitchX: entry.curRigPitchX,
        rigYawY: entry.curRigYawY,
        rigRollZ: entry.curRigRollZ,
        rigBobY: entry.curRigBobY,
        rigLungeZ: entry.curRigLungeZ
      };
    }

    const { animTimeScaleMult } = computeUnitSpellModifiers({
      frozen: u.frozen,
      raged: u.raged,
      poisoned: u.poisoned,
      chilled: u.chilled
    });
    const isAttacking = u.attackProgress >= 0;
    const tKey = resolveKayKitTemplateKey(entry.modelKind) || 'skeleton_warrior';
    const isCrossbowRogue = tKey === 'skeleton_rogue';

    if (entry.mixer) {
      const targetState: 'idle' | 'walk' | 'attack' = isAttacking
        ? 'attack'
        : u.isMoving && u.dropLanded && !u.stunned
          ? 'walk'
          : 'idle';

      const actionFor = (state: 'idle' | 'walk' | 'attack'): THREE.AnimationAction | null => {
        if (state === 'attack') return entry.attackAction || entry.walkAction || entry.idleAction;
        if (state === 'walk') return entry.walkAction || entry.idleAction;
        return entry.idleAction || entry.walkAction;
      };

      if (targetState !== entry.activeAnimState) {
        const prevAction = actionFor(entry.activeAnimState);
        const nextAction = actionFor(targetState);
        if (nextAction && prevAction && nextAction !== prevAction) {
          nextAction.reset();
          nextAction.enabled = true;
          nextAction.setEffectiveWeight(1);
          nextAction.play();
          prevAction.crossFadeTo(nextAction, 0.14, true);
        } else if (nextAction && !prevAction) {
          nextAction.reset();
          nextAction.enabled = true;
          nextAction.setEffectiveWeight(1);
          nextAction.play();
        }
        entry.activeAnimState = targetState;
      }

      const activeAction = actionFor(entry.activeAnimState);
      if (activeAction) {
        if (u.stunned) {
          activeAction.timeScale = 0;
        } else if (entry.activeAnimState === 'attack') {
          if (entry.modelKind === 'samurai' || entry.modelKind === 'healer_cleric' || entry.modelKind === 'valkyrie') {
            activeAction.timeScale = 1.0 * entry.animSpeedJitter * animTimeScaleMult;
          } else {
            const clipDur = Math.max(0.25, activeAction.getClip().duration);
            activeAction.timeScale = Math.max(1.1, clipDur / 0.85) * entry.animSpeedJitter * animTimeScaleMult;
          }
        } else if (entry.activeAnimState === 'walk') {
          if (entry.modelKind === 'rock_golem') {
            activeAction.timeScale = Math.max(0.56, Math.min(0.86, 0.72 * ((u.speed || 26) / 28))) * entry.animSpeedJitter * animTimeScaleMult;
          } else if (entry.modelKind === 'valkyrie') {
            activeAction.timeScale = Math.max(0.95, Math.min(1.42, 1.16 * ((u.speed || 35) / 34))) * entry.animSpeedJitter * animTimeScaleMult;
          } else {
            activeAction.timeScale = computeKayKitWalkTimeScale(tKey, u.speed, entry.animSpeedJitter) * animTimeScaleMult;
          }
        } else {
          activeAction.timeScale = 1.0 * entry.animSpeedJitter * animTimeScaleMult;
        }
      }

      entry.mixer.update(dt);
    }

    const isSamurai = entry.modelKind === 'samurai';
    const isHealerCleric = entry.modelKind === 'healer_cleric';
    const isFireDemon = entry.modelKind === 'fire_demon';
    const isRockGolem = entry.modelKind === 'rock_golem';
    const isValkyrie = entry.modelKind === 'valkyrie';
    const isElixirMiner = entry.modelKind === 'elixir_miner';

    // Procedural crossbow aiming & shot recoil in character-local space when no Ranged/Shoot/Aim clip exists
    if (isCrossbowRogue && entry.rogueArms && !entry.hasDedicatedAttackClip) {
      const aimTarget = isAttacking && !u.stunned ? 1 : 0;
      const aimAlpha = Math.min(1, Math.max(0.01, dt * 16));
      entry.rogueAimBlend = THREE.MathUtils.lerp(entry.rogueAimBlend || 0, aimTarget, aimAlpha);
      const b = entry.rogueAimBlend;
      if (b > 0.01) {
        const p = isAttacking ? Math.max(0, Math.min(1, u.attackProgress)) : 0;
        let recoil = 0;
        if (p >= 0.42 && p < 0.72) {
          const rt = (p - 0.42) / 0.30;
          recoil = Math.sin(rt * Math.PI) * 0.22;
        }
        const ra = entry.rogueArms;
        entry.model.updateMatrixWorld(true);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmR, (-0.95 - recoil * 0.32) * b, 0.22 * b, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmR, (-0.25 + recoil * 0.22) * b, 0.12 * b, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.wristR, (1.18 + recoil * 0.10) * b, -0.08 * b, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmL, -0.65 * b, -0.35 * b, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmL, -0.35 * b, -0.15 * b, 0);
      }
    } else if (isHealerCleric && entry.rogueArms) {
      // Gentle staff lift & crystal glow envelope when casting heal; calm floating halo behind head
      if (entry.healerHaloGroup) {
        const haloPhase = performance.now() * 0.0028 + u.id * 1.7;
        const baseY = entry.healerHaloBaseY || 0.36;
        entry.healerHaloGroup.position.y = baseY + Math.sin(haloPhase) * 0.032;
        entry.healerHaloGroup.rotation.z = Math.sin(haloPhase * 0.72) * 0.055;
      }
      const castPose =
        isAttacking && !u.stunned
          ? computeHealerStaffCastPose(u.attackProgress)
          : { armRaiseX: 0, armOpenY: 0, forearmBendX: 0, wristLiftX: 0, crystalGlow: 0 };
      entry.healerCrystalPulse = castPose.crystalGlow;
      if (castPose.crystalGlow > 0.01) {
        const ra = entry.rogueArms;
        entry.model.updateMatrixWorld(true);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmR, castPose.armRaiseX, castPose.armOpenY, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmR, castPose.forearmBendX, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.wristR, castPose.wristLiftX, 0, 0);
      }
    } else if (isSamurai && entry.rogueArms) {
      // Subtle ready dual-katana guard in walk/idle + alternating 3-attack slash presentation
      const ra = entry.rogueArms;
      entry.model.updateMatrixWorld(true);
      if (isAttacking && !u.stunned) {
        const sp = computeSamuraiAttackPose(u.attackComboStep ?? 0, u.attackProgress);
        this._rotateBoneInCloneSpace(entry.model, ra.chest, sp.chestPitch, sp.chestYaw, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmR, sp.armRX, sp.armRY, sp.armRZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmR, sp.forearmRX, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmL, sp.armLX, sp.armLY, sp.armLZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmL, sp.forearmLX, 0, 0);
      } else {
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmR, -0.22, -0.12, 0.12);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmR, -0.28, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmL, -0.22, 0.12, -0.12);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmL, -0.28, 0, 0);
      }
    } else if (isFireDemon && entry.rogueArms) {
      // Dedicated wide 5-phase Corte Devastador & charged Ruptura Infernal (isolated from Guardia)
      const ra = entry.rogueArms;
      entry.model.updateMatrixWorld(true);
      if (isAttacking && !u.stunned) {
        const isSpecial = (u.attackComboStep || 0) === 1;
        const fp = computeFireDemonAttackPose(u.attackProgress, isSpecial);
        this._rotateBoneInCloneSpace(entry.model, ra.chest, fp.chestPitch, fp.chestYaw, fp.chestRoll);
        this._rotateBoneInCloneSpace(entry.model, ra.head || null, fp.headPitch, fp.headYaw, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmR, fp.armRX, fp.armRY, fp.armRZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmR, fp.forearmRX, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.wristR, fp.wristRX, 0, fp.wristRZ);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmL, fp.armLX, fp.armLY, fp.armLZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmL, fp.forearmLX, 0, 0);
      } else {
        // Imposing greatsword ready stance
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmR, -0.18, -0.10, 0.12);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmR, -0.22, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmL, -0.14, 0.10, -0.12);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmL, -0.20, 0, 0);
      }
    } else if (isElixirMiner && entry.rogueArms) {
      // Smooth 9-phase Druida de Elixir channeling pose layered onto Guerrero Arcano rig
      const ra = entry.rogueArms;
      const mineP = u.elixirMineProgress ?? -1;
      entry.model.updateMatrixWorld(true);
      if (mineP >= 0 && !u.stunned && !u.frozen) {
        const dp = computeDruidChannelPose(mineP);
        this._rotateBoneInCloneSpace(entry.model, ra.chest, dp.chestPitch, dp.chestYaw, dp.chestRoll);
        this._rotateBoneInCloneSpace(entry.model, ra.head || null, dp.headPitch, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmR, dp.armRX, dp.armRY, dp.armRZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmR, dp.forearmRX, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.wristR, dp.wristRX, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmL, dp.armLX, dp.armLY, dp.armLZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmL, dp.forearmLX, 0, 0);
      } else {
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmR, -0.16, -0.06, 0.08);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmR, -0.22, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmL, -0.12, 0.10, -0.08);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmL, -0.18, 0, 0);
      }
    } else if (isRockGolem && entry.rogueArms) {
      const ra = entry.rogueArms;
      const lb = entry.rockGolemFx?.legBones;
      entry.model.updateMatrixWorld(true);
      if (isAttacking && !u.stunned) {
        const gp = computeRockGolemAttackPose(u.attackProgress);
        if (lb) {
          this._rotateBoneInCloneSpace(entry.model, lb.hips, gp.hipsPitch, gp.hipsYaw, 0);
          this._rotateBoneInCloneSpace(entry.model, lb.upperLegL, gp.upperLegFlex, 0, 0.095);
          this._rotateBoneInCloneSpace(entry.model, lb.lowerLegL, gp.lowerLegFlex, 0, 0);
          this._rotateBoneInCloneSpace(entry.model, lb.upperLegR, gp.upperLegFlex, 0, -0.095);
          this._rotateBoneInCloneSpace(entry.model, lb.lowerLegR, gp.lowerLegFlex, 0, 0);
        }
        this._rotateBoneInCloneSpace(entry.model, ra.chest, gp.chestPitch, gp.chestYaw, gp.chestRoll);
        this._rotateBoneInCloneSpace(entry.model, ra.head || null, gp.headPitch, gp.headYaw, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmR, gp.armRX, gp.armRY, gp.armRZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmR, gp.forearmRX, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.wristR, gp.wristRX, 0, gp.wristRZ);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmL, gp.armLX, gp.armLY, gp.armLZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmL, gp.forearmLX, 0, 0);
      } else {
        const isMovingGolem = u.isMoving && u.dropLanded && !u.stunned;
        const clipDur = entry.walkAction ? Math.max(0.1, entry.walkAction.getClip().duration) : 1.067;
        const walkPhase =
          isMovingGolem && entry.walkAction
            ? (entry.walkAction.time / clipDur) * Math.PI * 2
            : entry.walkTime * 6.0;
        const wp = computeRockGolemWalkPose(walkPhase, isMovingGolem);
        if (lb) {
          this._rotateBoneInCloneSpace(entry.model, lb.hips, wp.hipsPitch, wp.hipsYawY, wp.hipsRollZ);
          this._rotateBoneInCloneSpace(entry.model, lb.upperLegL, wp.upperLegLPitch, 0, wp.legSpreadZ);
          this._rotateBoneInCloneSpace(entry.model, lb.lowerLegL, wp.lowerLegLPitch, 0, 0);
          this._rotateBoneInCloneSpace(entry.model, lb.footL, wp.footLPitch, 0, 0);
          this._rotateBoneInCloneSpace(entry.model, lb.upperLegR, wp.upperLegRPitch, 0, -wp.legSpreadZ);
          this._rotateBoneInCloneSpace(entry.model, lb.lowerLegR, wp.lowerLegRPitch, 0, 0);
          this._rotateBoneInCloneSpace(entry.model, lb.footR, wp.footRPitch, 0, 0);
        }
        this._rotateBoneInCloneSpace(entry.model, ra.chest, wp.chestPitch, wp.chestYaw, wp.chestRoll);
        this._rotateBoneInCloneSpace(entry.model, ra.head || null, wp.headPitch, wp.headYaw, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmR, wp.armRX, wp.armRY, wp.armRZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmR, wp.forearmRX, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.wristR, wp.wristRX, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmL, wp.armLX, wp.armLY, wp.armLZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmL, wp.forearmLX, 0, 0);
      }
    } else if (isValkyrie && entry.rogueArms) {
      const ra = entry.rogueArms;
      const lb = entry.valkyrieFx?.legBones;
      entry.model.updateMatrixWorld(true);
      if (isAttacking && !u.stunned) {
        const vp = computeValkyrieAttackPose(u.attackProgress);
        if (lb) {
          this._rotateBoneInCloneSpace(entry.model, lb.hips, vp.hipsPitch, vp.hipsYaw, 0);
          this._rotateBoneInCloneSpace(entry.model, lb.upperLegL, vp.upperLegFlex, 0, 0.08);
          this._rotateBoneInCloneSpace(entry.model, lb.lowerLegL, vp.lowerLegFlex, 0, 0);
          this._rotateBoneInCloneSpace(entry.model, lb.upperLegR, vp.upperLegFlex, 0, -0.08);
          this._rotateBoneInCloneSpace(entry.model, lb.lowerLegR, vp.lowerLegFlex, 0, 0);
        }
        this._rotateBoneInCloneSpace(entry.model, ra.chest, vp.chestPitch, vp.chestYaw, vp.chestRoll);
        this._rotateBoneInCloneSpace(entry.model, ra.head || null, vp.headPitch, vp.headYaw, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmR, vp.armRX, vp.armRY, vp.armRZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmR, vp.forearmRX, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.wristR, vp.wristRX, 0, vp.wristRZ);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmL, vp.armLX, vp.armLY, vp.armLZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmL, vp.forearmLX, 0, 0);
      } else {
        const isMovingValkyrie = u.isMoving && u.dropLanded && !u.stunned;
        const clipDur = entry.walkAction ? Math.max(0.1, entry.walkAction.getClip().duration) : 1.067;
        const walkPhase =
          isMovingValkyrie && entry.walkAction
            ? (entry.walkAction.time / clipDur) * Math.PI * 2
            : entry.walkTime * 5.6;
        const wp = computeValkyrieWalkPose(walkPhase, isMovingValkyrie);
        if (lb?.hips) {
          this._rotateBoneInCloneSpace(entry.model, lb.hips, 0, wp.hipsYawY, wp.hipsRollZ);
        }
        this._rotateBoneInCloneSpace(entry.model, ra.chest, wp.chestPitch, wp.chestYaw, wp.chestRoll);
        this._rotateBoneInCloneSpace(entry.model, ra.head || null, wp.headPitch, wp.headYaw, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmR, wp.armRX, wp.armRY, wp.armRZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmR, wp.forearmRX, 0, 0);
        this._rotateBoneInCloneSpace(entry.model, ra.wristR, wp.wristRX, 0, wp.wristRZ);
        this._rotateBoneInCloneSpace(entry.model, ra.upperArmL, wp.armLX, wp.armLY, wp.armLZ);
        this._rotateBoneInCloneSpace(entry.model, ra.lowerArmL, wp.forearmLX, 0, 0);
      }
    }

    let targetPitchX = 0;
    let targetYawY = 0;
    let targetRollZ = 0;
    let targetBobY = 0;
    let targetLungeZ = 0;

    if (isCrossbowRogue && isAttacking && !u.stunned) {
      // Steady ranged shooter stance with subtle shot kickback instead of melee forward bow
      const p = Math.max(0, Math.min(1, u.attackProgress));
      if (p >= 0.42 && p < 0.66) {
        const rt = (p - 0.42) / 0.24;
        const kick = Math.sin(rt * Math.PI);
        targetPitchX = -0.05 * kick;
        targetLungeZ = -0.04 * kick;
      }
    } else if (isHealerCleric && isAttacking && !u.stunned) {
      // Calm upright healing stance: slight upward posture as staff rises
      const glow = entry.healerCrystalPulse || 0;
      targetPitchX = -0.04 * glow;
      targetBobY = 0.025 * glow;
    } else if (isSamurai && isAttacking && !u.stunned) {
      const p = Math.max(0, Math.min(1, u.attackProgress));
      const step = (((Math.floor(u.attackComboStep || 0) % 3) + 3) % 3);
      const yawSign = step === 0 ? 1 : step === 1 ? -1 : 0;
      if (p < 0.38) {
        const e = p / 0.38;
        targetPitchX = -0.13 * e;
        targetYawY = -0.30 * yawSign * e;
        targetLungeZ = -0.07 * e;
      } else if (p < 0.64) {
        const e = (p - 0.38) / 0.26;
        targetPitchX = -0.13 + (step === 2 ? 0.42 : 0.32) * e;
        targetYawY = (-0.30 + 0.62 * e) * yawSign;
        targetLungeZ = -0.07 + (step === 2 ? 0.28 : 0.22) * e;
        targetBobY = 0.035 * Math.sin(e * Math.PI);
      } else {
        const k = 1 - (p - 0.64) / 0.36;
        targetPitchX = (step === 2 ? 0.29 : 0.19) * k;
        targetYawY = 0.32 * yawSign * k;
        targetLungeZ = (step === 2 ? 0.21 : 0.15) * k;
      }
    } else if (isFireDemon && isAttacking && !u.stunned) {
      const isSpecial = (u.attackComboStep || 0) === 1;
      const fp = computeFireDemonAttackPose(u.attackProgress, isSpecial);
      targetPitchX = fp.rigPitchX;
      targetYawY = fp.rigYawY;
      targetRollZ = fp.rigRollZ;
      targetBobY = fp.rigBobY;
      targetLungeZ = fp.rigLungeZ;
    } else if (isRockGolem && isAttacking && !u.stunned) {
      const gp = computeRockGolemAttackPose(u.attackProgress);
      targetPitchX = gp.rigPitchX;
      targetYawY = gp.rigYawY;
      targetRollZ = gp.rigRollZ;
      targetBobY = gp.rigBobY + gp.hipsBobY;
      targetLungeZ = gp.rigLungeZ;
    } else if (isValkyrie && isAttacking && !u.stunned) {
      const vp = computeValkyrieAttackPose(u.attackProgress);
      targetPitchX = vp.rigPitchX;
      targetYawY = vp.rigYawY;
      targetRollZ = vp.rigRollZ;
      targetBobY = vp.rigBobY;
      targetLungeZ = vp.rigLungeZ;
    } else if (isElixirMiner && (u.elixirMineProgress ?? -1) >= 0 && !u.stunned && !u.frozen) {
      const dp = computeDruidChannelPose(u.elixirMineProgress ?? 0);
      targetPitchX = dp.chestPitch * 0.45;
      targetBobY = 0.045 * Math.max(0, dp.crystalGlow);
      targetLungeZ = 0;
    } else if (isAttacking && !u.stunned) {
      const p = Math.max(0, Math.min(1, u.attackProgress));
      if (p < 0.35) {
        const e = p / 0.35;
        targetPitchX = -0.12 * e;
        targetYawY = -0.22 * e;
        targetLungeZ = -0.05 * e;
      } else if (p < 0.65) {
        const e = (p - 0.35) / 0.30;
        targetPitchX = -0.12 + 0.34 * e;
        targetYawY = -0.22 + 0.44 * e;
        targetLungeZ = -0.05 + 0.21 * e;
        targetBobY = 0.03 * Math.sin(e * Math.PI);
      } else {
        const k = 1 - (p - 0.65) / 0.35;
        targetPitchX = 0.22 * k;
        targetYawY = 0.22 * k;
        targetLungeZ = 0.16 * k;
      }
    } else if (u.isMoving && u.dropLanded && !u.stunned) {
      if (isRockGolem) {
        entry.walkTime += dt * 0.56 * animTimeScaleMult;
        const clipDur = entry.walkAction ? Math.max(0.1, entry.walkAction.getClip().duration) : 1.067;
        const walkPhase = entry.walkAction
          ? (entry.walkAction.time / clipDur) * Math.PI * 2
          : entry.walkTime * 6.0;
        const wp = computeRockGolemWalkPose(walkPhase, true);
        targetPitchX = wp.rigPitchX;
        targetRollZ = wp.rigRollZ;
        targetBobY = wp.rigBobY + wp.hipsBobY;
      } else if (isValkyrie) {
        entry.walkTime += dt * 0.78 * animTimeScaleMult;
        const clipDur = entry.walkAction ? Math.max(0.1, entry.walkAction.getClip().duration) : 1.067;
        const walkPhase = entry.walkAction
          ? (entry.walkAction.time / clipDur) * Math.PI * 2
          : entry.walkTime * 5.6;
        const wp = computeValkyrieWalkPose(walkPhase, true);
        targetPitchX = wp.rigPitchX;
        targetRollZ = wp.rigRollZ;
        targetBobY = wp.rigBobY;
      } else {
        entry.walkTime += dt * 0.72 * animTimeScaleMult;
        targetPitchX = 0.08;
        targetRollZ = Math.sin(entry.walkTime * 9) * 0.035;
        targetBobY = Math.abs(Math.sin(entry.walkTime * 9)) * 0.025;
      }
    } else if (isRockGolem && !u.stunned) {
      entry.walkTime += dt * 0.35 * animTimeScaleMult;
      const wp = computeRockGolemWalkPose(entry.walkTime * 6.0, false);
      targetPitchX = wp.rigPitchX;
      targetBobY = wp.rigBobY + wp.hipsBobY;
    } else if (isValkyrie && !u.stunned) {
      entry.walkTime += dt * 0.42 * animTimeScaleMult;
      const wp = computeValkyrieWalkPose(entry.walkTime * 5.6, false);
      targetPitchX = wp.rigPitchX;
      targetBobY = wp.rigBobY;
    }

    const alpha = Math.min(1, Math.max(0.01, dt * 15));
    entry.curRigPitchX = THREE.MathUtils.lerp(entry.curRigPitchX, targetPitchX, alpha);
    if (isValkyrie && isAttacking && !u.stunned) {
      entry.curRigYawY = targetYawY;
    } else {
      if (isValkyrie) {
        // Wrap modulo 2*PI into [-PI, PI] so Valkyrie smoothly recovers exact original facing
        entry.curRigYawY = ((entry.curRigYawY + Math.PI) % (Math.PI * 2) + (Math.PI * 2)) % (Math.PI * 2) - Math.PI;
      }
      entry.curRigYawY = THREE.MathUtils.lerp(entry.curRigYawY, targetYawY, alpha);
    }
    entry.curRigRollZ = THREE.MathUtils.lerp(entry.curRigRollZ, targetRollZ, alpha);
    entry.curRigBobY = THREE.MathUtils.lerp(entry.curRigBobY, targetBobY, alpha);
    entry.curRigLungeZ = THREE.MathUtils.lerp(entry.curRigLungeZ, targetLungeZ, alpha);

    return {
      rigPitchX: entry.curRigPitchX,
      rigYawY: entry.curRigYawY,
      rigRollZ: entry.curRigRollZ,
      rigBobY: entry.curRigBobY,
      rigLungeZ: entry.curRigLungeZ
    };
  }

  private _rotateBoneInCloneSpace(
    clone: THREE.Object3D,
    bone: THREE.Bone | null,
    rx: number,
    ry: number,
    rz: number
  ): void {
    if (!bone) return;
    if (Math.abs(rx) < 1e-4 && Math.abs(ry) < 1e-4 && Math.abs(rz) < 1e-4) return;
    const cloneQ = new THREE.Quaternion();
    clone.getWorldQuaternion(cloneQ);
    const boneQ = new THREE.Quaternion();
    bone.getWorldQuaternion(boneQ);
    const relQ = boneQ.invert().multiply(cloneQ);

    _qTarget.identity();
    if (Math.abs(ry) > 1e-4) {
      const axY = new THREE.Vector3(0, 1, 0).applyQuaternion(relQ).normalize();
      _qTarget.multiply(_qRunicY.setFromAxisAngle(axY, ry));
    }
    if (Math.abs(rx) > 1e-4) {
      const axX = new THREE.Vector3(1, 0, 0).applyQuaternion(relQ).normalize();
      _qTarget.multiply(_qRunicX.setFromAxisAngle(axX, rx));
    }
    if (Math.abs(rz) > 1e-4) {
      const axZ = new THREE.Vector3(0, 0, 1).applyQuaternion(relQ).normalize();
      _qTarget.multiply(_qRunicZ.setFromAxisAngle(axZ, rz));
    }
    bone.quaternion.multiply(_qTarget);
    bone.updateMatrixWorld(true);
  }

  private _createSkeletonGuardClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    return this._createKayKitClone('skeletonguard', team);
  }

  private _updateSkeletonGuardUnitAnimation(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number
  ): { rigPitchX: number; rigYawY: number; rigRollZ: number; rigBobY: number; rigLungeZ: number } {
    return this._updateKayKitUnitAnimation(entry, u, dt);
  }

  private _renderKayKitPortrait(kind: string): string | null {
    const templateKey = kind === 'elixir_miner'
      ? 'skeleton_mage'
      : kind === 'rock_golem' || kind === 'valkyrie'
        ? 'skeleton_warrior'
        : (resolveKayKitTemplateKey(kind) || (kind as KayKitTemplateKey));
    const template = this.kaykitTemplates[templateKey];
    if (!template) return null;
    try {
      const w = 200;
      const h = 240;
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;

      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const lighting = WorldLighting.configurePortraitLighting(scene, renderer);

      const wrapper = new THREE.Group();
      const clone = SkeletonUtils.clone(template);
      clone.updateMatrixWorld(true);

      const targetH = kind === 'skeleton_minion' ? 1.20 : 1.55;
      const box = new THREE.Box3().setFromObject(clone);
      const size = new THREE.Vector3();
      box.getSize(size);
      const sf = (size.y < 0.05 || !isFinite(size.y)) ? targetH : (targetH / size.y);
      clone.scale.setScalar(sf);
      clone.updateMatrixWorld(true);
      const boxS = new THREE.Box3().setFromObject(clone);
      const cenS = new THREE.Vector3();
      boxS.getCenter(cenS);
      clone.position.set(-cenS.x, -boxS.min.y, -cenS.z);

      const mats: THREE.Material[] = [];
      const customGeos: THREE.BufferGeometry[] = [];
      let rockGolemPortraitEquip: ReturnType<typeof attachRockGolemEquipment> | null = null;
      let valkyriePortraitEquip: ReturnType<typeof attachValkyrieEquipment> | null = null;
      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.frustumCulled = false;
          const mat = new THREE.MeshStandardMaterial({
            map: this.skeletonTexture,
            color: 0xffffff,
            roughness: 0.75,
            metalness: 0.1
          });
          mesh.material = mat;
          mats.push(mat);
        }
      });
      if (kind === 'golden_crossbowman') {
        const equip = attachGoldenCrossbowmanEquipment(clone, 'blue', { castShadow: false });
        mats.push(...equip.materials);
        customGeos.push(...equip.geometries);
      } else if (kind === 'samurai') {
        const equip = attachSamuraiEquipment(clone, 'blue', { castShadow: false });
        mats.push(...equip.materials);
        customGeos.push(...equip.geometries);
      } else if (kind === 'healer_cleric') {
        const staffTemplate = this.kaykitWeaponTemplates['staff'];
        let staffClone: THREE.Object3D | null = null;
        if (staffTemplate) {
          let handBone: THREE.Bone | null = null;
          clone.traverse((ch) => {
            if (!handBone && (ch as THREE.Bone).isBone && /handslotr|handslot\.r/i.test(ch.name)) {
              handBone = ch as THREE.Bone;
            }
          });
          if (handBone) {
            staffClone = SkeletonUtils.clone(staffTemplate);
            staffClone.scale.setScalar(KAYKIT_WEAPON_SCALE);
            staffClone.traverse((o) => {
              if ((o as THREE.Mesh).isMesh) {
                const m = o as THREE.Mesh;
                m.frustumCulled = false;
                const sm = new THREE.MeshStandardMaterial({
                  map: this.skeletonTexture,
                  color: 0xffffff,
                  roughness: 0.75,
                  metalness: 0.1
                });
                m.material = sm;
                mats.push(sm);
              }
            });
            (handBone as THREE.Bone).add(staffClone);
          }
        }
        const equip = attachHealerClericEquipment(clone, 'blue', {
          castShadow: false,
          staffObject: staffClone
        });
        mats.push(...equip.materials);
        customGeos.push(...equip.geometries);
      } else if (kind === 'necromancer') {
        const staffTemplate = this.kaykitWeaponTemplates['staff'];
        let staffClone: THREE.Object3D | null = null;
        if (staffTemplate) {
          let handBone: THREE.Bone | null = null;
          clone.traverse((ch) => {
            if (!handBone && (ch as THREE.Bone).isBone && /handslotr|handslot\.r/i.test(ch.name)) {
              handBone = ch as THREE.Bone;
            }
          });
          if (handBone) {
            staffClone = SkeletonUtils.clone(staffTemplate);
            staffClone.scale.setScalar(KAYKIT_WEAPON_SCALE);
            staffClone.traverse((o) => {
              if ((o as THREE.Mesh).isMesh) {
                const m = o as THREE.Mesh;
                m.frustumCulled = false;
                const sm = new THREE.MeshStandardMaterial({
                  map: this.skeletonTexture,
                  color: 0xffffff,
                  roughness: 0.72,
                  metalness: 0.18
                });
                m.material = sm;
                mats.push(sm);
              }
            });
            (handBone as THREE.Bone).add(staffClone);
          }
        }
        const equip = attachNecromancerEquipment(clone, 'blue', {
          castShadow: false,
          staffObject: staffClone
        });
        mats.push(...equip.materials);
        customGeos.push(...equip.geometries);
      } else if (kind === 'fire_demon') {
        const equip = attachFireDemonEquipment(clone, 'blue', { castShadow: false });
        mats.push(...equip.materials);
        customGeos.push(...equip.geometries);
      } else if (kind === 'rock_golem') {
        const equip = attachRockGolemEquipment(clone, 'blue', { castShadow: false });
        rockGolemPortraitEquip = equip;
        mats.push(...equip.materials);
        customGeos.push(...equip.geometries);
      } else if (kind === 'valkyrie') {
        const equip = attachValkyrieEquipment(clone, 'blue', { castShadow: false });
        valkyriePortraitEquip = equip;
        mats.push(...equip.materials);
        customGeos.push(...equip.geometries);
      } else if (kind === 'elixir_miner') {
        const equip = attachDruidOfElixirEquipment(clone, 'blue', { castShadow: false });
        mats.push(...equip.materials);
        customGeos.push(...equip.geometries);
        // Show glowing filled crystal tank & soft magic ring in Druid portrait!
        equip.fxHandles.tankLiquidMesh.scale.y = 0.78;
        equip.fxHandles.tankCrystals.forEach((c, idx) => { c.visible = idx < 4; });
        equip.fxHandles.magicCircleRingMat.opacity = 0.35;
        equip.fxHandles.magicCircleInnerMat.opacity = 0.25;
      }
      applyWorldStyle(clone, 'blue');

      let portraitMixer: THREE.AnimationMixer | null = null;
      const clip = this.kaykitClips.find(c => /idle|walking_a/i.test(c.name)) || this.kaykitClips[0];
      if (clip) {
        portraitMixer = new THREE.AnimationMixer(clone);
        const act = portraitMixer.clipAction(clip);
        act.play();
        portraitMixer.update(0.3);
      }
      if (rockGolemPortraitEquip) {
        const ga = rockGolemPortraitEquip.golemArms;
        const lb = rockGolemPortraitEquip.fxHandles.legBones;
        const wp = computeRockGolemWalkPose(0.45, false);
        clone.updateMatrixWorld(true);
        this._rotateBoneInCloneSpace(clone, lb.hips, wp.hipsPitch, -0.06, 0);
        this._rotateBoneInCloneSpace(clone, lb.upperLegL, wp.upperLegLPitch, 0, wp.legSpreadZ);
        this._rotateBoneInCloneSpace(clone, lb.lowerLegL, wp.lowerLegLPitch, 0, 0);
        this._rotateBoneInCloneSpace(clone, lb.upperLegR, wp.upperLegRPitch, 0, -wp.legSpreadZ);
        this._rotateBoneInCloneSpace(clone, lb.lowerLegR, wp.lowerLegRPitch, 0, 0);
        this._rotateBoneInCloneSpace(clone, ga.chest, wp.chestPitch, -0.08, 0.04);
        this._rotateBoneInCloneSpace(clone, ga.head, wp.headPitch, 0.08, 0);
        this._rotateBoneInCloneSpace(clone, ga.upperArmR, wp.armRX - 0.14, wp.armRY, wp.armRZ + 0.08);
        this._rotateBoneInCloneSpace(clone, ga.lowerArmR, wp.forearmRX, 0, 0);
        this._rotateBoneInCloneSpace(clone, ga.wristR, wp.wristRX, 0, 0);
        this._rotateBoneInCloneSpace(clone, ga.upperArmL, wp.armLX, wp.armLY, wp.armLZ);
        this._rotateBoneInCloneSpace(clone, ga.lowerArmL, wp.forearmLX, 0, 0);
      } else if (valkyriePortraitEquip) {
        const va = valkyriePortraitEquip.valkyrieArms;
        const vFx = valkyriePortraitEquip.fxHandles;
        vFx.spinTrailGroup.visible = false;
        vFx.axeGroup.rotation.y = Math.PI * 0.45;
        clone.updateMatrixWorld(true);
        // Confident Clash-style hero pose: face unblocked, double-bit battleaxe proud at right side, ponytail sweeping
        this._rotateBoneInCloneSpace(clone, va.chest, 0.04, -0.14, 0.03);
        this._rotateBoneInCloneSpace(clone, va.head, -0.04, 0.16, 0);
        this._rotateBoneInCloneSpace(clone, va.upperArmR, -0.34, -0.22, -0.34);
        this._rotateBoneInCloneSpace(clone, va.lowerArmR, -0.48, 0, 0);
        this._rotateBoneInCloneSpace(clone, va.wristR, 0.14, 0, -0.10);
        this._rotateBoneInCloneSpace(clone, va.upperArmL, -0.20, 0.16, 0.22);
        this._rotateBoneInCloneSpace(clone, va.lowerArmL, -0.38, 0, 0);
        vFx.ponytailRoot.rotation.set(0.32, 0, 0.24);
        vFx.ponytailMid.rotation.set(0.18, 0, 0.16);
        vFx.capeSeg0.rotation.set(0.26, 0, -0.10);
      }

      const extraLights: THREE.Light[] = [];
      if (kind === 'golden_crossbowman') {
        const rimLight = new THREE.DirectionalLight(0xffe4b5, 0.92);
        rimLight.position.set(-2.4, 2.8, -1.6);
        const sideFill = new THREE.DirectionalLight(0x93c5fd, 0.42);
        sideFill.position.set(2.2, 1.4, 2.0);
        scene.add(rimLight, sideFill);
        extraLights.push(rimLight, sideFill);
      } else if (kind === 'healer_cleric') {
        const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.85);
        rimLight.position.set(-2.2, 2.7, -1.8);
        const warmKey = new THREE.DirectionalLight(0xfffbeb, 0.48);
        warmKey.position.set(1.9, 2.1, 2.2);
        scene.add(rimLight, warmKey);
        extraLights.push(rimLight, warmKey);
      } else if (kind === 'necromancer') {
        const rimLight = new THREE.DirectionalLight(0xc084fc, 1.15);
        rimLight.position.set(-2.4, 2.6, -1.6);
        const keyFill = new THREE.DirectionalLight(0xf3e8ff, 0.65);
        keyFill.position.set(2.0, 2.2, 2.4);
        scene.add(rimLight, keyFill);
        extraLights.push(rimLight, keyFill);
      } else if (kind === 'fire_demon') {
        const rimLight = new THREE.DirectionalLight(0xff8a00, 1.25);
        rimLight.position.set(-2.4, 2.6, -1.6);
        const warmFill = new THREE.DirectionalLight(0xffd166, 0.72);
        warmFill.position.set(2.0, 2.2, 2.4);
        scene.add(rimLight, warmFill);
        extraLights.push(rimLight, warmFill);
      } else if (kind === 'rock_golem') {
        const rimLight = new THREE.DirectionalLight(0xffb74d, 1.12);
        rimLight.position.set(-2.4, 2.6, -1.6);
        const slateFill = new THREE.DirectionalLight(0xe2e8f0, 0.88);
        slateFill.position.set(2.0, 2.2, 2.4);
        scene.add(rimLight, slateFill);
        extraLights.push(rimLight, slateFill);
      } else if (kind === 'valkyrie') {
        const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.05);
        rimLight.position.set(-2.4, 2.8, -1.6);
        const warmKey = new THREE.DirectionalLight(0xffe4b5, 0.92);
        warmKey.position.set(2.1, 2.3, 2.4);
        scene.add(rimLight, warmKey);
        extraLights.push(rimLight, warmKey);
      } else if (kind === 'elixir_miner') {
        const rimLight = new THREE.DirectionalLight(0x86efac, 1.15);
        rimLight.position.set(-2.4, 2.6, -1.6);
        const violetFill = new THREE.DirectionalLight(0xe879f9, 0.85);
        violetFill.position.set(2.0, 2.2, 2.4);
        scene.add(rimLight, violetFill);
        extraLights.push(rimLight, violetFill);
      }

      wrapper.add(clone);
      const isFocusedOverhaul = kind === 'golden_crossbowman' || kind === 'healer_cleric' || kind === 'necromancer' || kind === 'fire_demon' || kind === 'elixir_miner' || kind === 'rock_golem' || kind === 'valkyrie';
      wrapper.rotation.set(
        0.05,
        isFocusedOverhaul ? (kind === 'rock_golem' ? -0.34 : (kind === 'valkyrie' ? -0.22 : 0.28)) : (kind === 'samurai' ? -0.32 : -0.25),
        0
      );
      scene.add(wrapper);

      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
      if (isFocusedOverhaul) {
        wrapper.position.set(0, 0, 0);
        wrapper.updateMatrixWorld(true);
        const posedBox = new THREE.Box3().setFromObject(wrapper);
        const posedCenter = new THREE.Vector3();
        const posedSize = new THREE.Vector3();
        posedBox.getCenter(posedCenter);
        posedBox.getSize(posedSize);
        wrapper.position.set(-posedCenter.x, 0, -posedCenter.z);
        wrapper.updateMatrixWorld(true);
        const fovRad = THREE.MathUtils.degToRad(34);
        const aspect = w / h;
        const distH = (posedSize.y * 0.5) / Math.tan(fovRad * 0.5);
        const distW = (posedSize.x * 0.5) / (Math.tan(fovRad * 0.5) * aspect);
        const camDist = Math.max(3.2, Math.max(distH, distW) * 1.18 + posedSize.z * 0.35);
        camera.position.set(0, posedCenter.y + posedSize.y * 0.05, camDist);
        camera.lookAt(0, posedCenter.y + posedSize.y * 0.01, 0);
      } else if (kind === 'samurai') {
        wrapper.position.set(0, -0.48, 0);
        camera.position.set(0, 0.96, 3.6);
        camera.lookAt(0, 0.84, 0);
      } else {
        wrapper.position.set(0, -0.48, 0);
        camera.position.set(0, 0.9, 3.2);
        camera.lookAt(0, 0.8, 0);
      }

      renderer.render(scene, camera);

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;

      if (kind === 'golden_crossbowman') {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.74);
        bg.addColorStop(0, '#332210');
        bg.addColorStop(0.54, '#141a29');
        bg.addColorStop(1, '#080b12');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const glow = ctx.createRadialGradient(w * 0.5, h * 0.46, 8, w * 0.5, h * 0.46, 82);
        glow.addColorStop(0, 'rgba(217, 155, 48, 0.28)');
        glow.addColorStop(0.55, 'rgba(180, 115, 24, 0.12)');
        glow.addColorStop(1, 'rgba(180, 115, 24, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        ctx.drawImage(glCanvas, 0, 0, w, h);

        const sparks = [
          [26, 56, 2.0], [172, 48, 1.8], [36, 174, 1.7],
          [164, 166, 2.1], [148, 32, 1.5], [48, 112, 1.4]
        ];
        for (const [sx, sy, sr] of sparks) {
          ctx.fillStyle = 'rgba(253, 230, 138, 0.76)';
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 'samurai') {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.74);
        bg.addColorStop(0, '#7f1d1d');
        bg.addColorStop(0.52, '#2a0b10');
        bg.addColorStop(1, '#0b070a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const glow = ctx.createRadialGradient(w * 0.5, h * 0.46, 10, w * 0.5, h * 0.46, 86);
        glow.addColorStop(0, 'rgba(239, 68, 68, 0.38)');
        glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.16)');
        glow.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        ctx.drawImage(glCanvas, 0, 0, w, h);

        // Subtle crimson & gold ember flecks
        const embers = [
          [24, 54, 2.2, 'rgba(252, 165, 165, 0.82)'],
          [174, 46, 2.0, 'rgba(254, 215, 102, 0.85)'],
          [34, 178, 1.8, 'rgba(248, 113, 113, 0.8)'],
          [166, 164, 2.4, 'rgba(254, 240, 138, 0.8)']
        ];
        for (const [sx, sy, sr, col] of embers) {
          ctx.fillStyle = String(col);
          ctx.beginPath();
          ctx.arc(Number(sx), Number(sy), Number(sr), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 'healer_cleric') {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.5, h * 0.74);
        bg.addColorStop(0, '#1e40af');
        bg.addColorStop(0.54, '#0f1f44');
        bg.addColorStop(1, '#070e20');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const glow = ctx.createRadialGradient(w * 0.48, h * 0.38, 8, w * 0.48, h * 0.44, 86);
        glow.addColorStop(0, 'rgba(125, 211, 252, 0.34)');
        glow.addColorStop(0.55, 'rgba(253, 230, 138, 0.14)');
        glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        ctx.drawImage(glCanvas, 0, 0, w, h);

        const motes = [
          [28, 60, 1.9, 'rgba(186, 230, 253, 0.82)'],
          [170, 52, 1.7, 'rgba(253, 230, 138, 0.78)'],
          [40, 174, 1.6, 'rgba(248, 250, 252, 0.74)'],
          [164, 162, 2.0, 'rgba(125, 211, 252, 0.80)']
        ];
        for (const [sx, sy, sr, col] of motes) {
          ctx.fillStyle = String(col);
          ctx.beginPath();
          ctx.arc(Number(sx), Number(sy), Number(sr), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 'elixir_miner') {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.5, h * 0.76);
        bg.addColorStop(0, '#166534');
        bg.addColorStop(0.50, '#3b0764');
        bg.addColorStop(1, '#0f172a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(glCanvas, 0, 0, w, h);
      } else if (kind === 'necromancer') {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.5, h * 0.76);
        bg.addColorStop(0, '#581c87');
        bg.addColorStop(0.52, '#21152d');
        bg.addColorStop(1, '#0d0714');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const glow = ctx.createRadialGradient(w * 0.52, h * 0.36, 8, w * 0.52, h * 0.42, 88);
        glow.addColorStop(0, 'rgba(192, 132, 252, 0.38)');
        glow.addColorStop(0.55, 'rgba(147, 51, 234, 0.16)');
        glow.addColorStop(1, 'rgba(88, 28, 135, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        ctx.drawImage(glCanvas, 0, 0, w, h);

        const motes = [
          [26, 56, 2.0, 'rgba(216, 180, 254, 0.85)'],
          [172, 48, 1.8, 'rgba(192, 132, 252, 0.82)'],
          [38, 174, 1.8, 'rgba(168, 85, 247, 0.74)'],
          [166, 162, 2.2, 'rgba(233, 213, 255, 0.82)']
        ];
        for (const [sx, sy, sr, col] of motes) {
          ctx.fillStyle = String(col);
          ctx.beginPath();
          ctx.arc(Number(sx), Number(sy), Number(sr), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 'fire_demon') {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.76);
        bg.addColorStop(0, '#9a3412');
        bg.addColorStop(0.50, '#29120e');
        bg.addColorStop(1, '#100706');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const glow = ctx.createRadialGradient(w * 0.50, h * 0.40, 8, w * 0.50, h * 0.44, 90);
        glow.addColorStop(0, 'rgba(255, 138, 0, 0.42)');
        glow.addColorStop(0.55, 'rgba(255, 77, 0, 0.18)');
        glow.addColorStop(1, 'rgba(154, 52, 18, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        ctx.drawImage(glCanvas, 0, 0, w, h);

        const embers = [
          [26, 54, 2.1, 'rgba(255, 209, 102, 0.88)'],
          [172, 48, 2.0, 'rgba(255, 138, 0, 0.86)'],
          [38, 174, 1.9, 'rgba(255, 77, 0, 0.80)'],
          [164, 162, 2.2, 'rgba(255, 209, 102, 0.84)']
        ];
        for (const [sx, sy, sr, col] of embers) {
          ctx.fillStyle = String(col);
          ctx.beginPath();
          ctx.arc(Number(sx), Number(sy), Number(sr), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 'rock_golem') {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.76);
        bg.addColorStop(0, '#5a3e1b');
        bg.addColorStop(0.52, '#222834');
        bg.addColorStop(1, '#0c0f16');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const glow = ctx.createRadialGradient(w * 0.50, h * 0.42, 8, w * 0.50, h * 0.46, 88);
        glow.addColorStop(0, 'rgba(245, 158, 11, 0.36)');
        glow.addColorStop(0.55, 'rgba(217, 119, 6, 0.14)');
        glow.addColorStop(1, 'rgba(120, 53, 15, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        ctx.drawImage(glCanvas, 0, 0, w, h);

        const flecks = [
          [26, 54, 2.1, 'rgba(253, 224, 71, 0.84)'],
          [172, 48, 2.0, 'rgba(245, 158, 11, 0.82)'],
          [38, 174, 1.8, 'rgba(148, 163, 184, 0.76)'],
          [164, 162, 2.2, 'rgba(251, 191, 36, 0.84)']
        ];
        for (const [sx, sy, sr, col] of flecks) {
          ctx.fillStyle = String(col);
          ctx.beginPath();
          ctx.arc(Number(sx), Number(sy), Number(sr), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 'valkyrie') {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.5, h * 0.76);
        bg.addColorStop(0, '#7f1d1d');
        bg.addColorStop(0.50, '#1e293b');
        bg.addColorStop(1, '#0b101d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const glow = ctx.createRadialGradient(w * 0.50, h * 0.42, 8, w * 0.50, h * 0.44, 88);
        glow.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
        glow.addColorStop(0.52, 'rgba(239, 68, 68, 0.16)');
        glow.addColorStop(1, 'rgba(127, 29, 29, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        ctx.drawImage(glCanvas, 0, 0, w, h);

        const flecks = [
          [26, 54, 2.1, 'rgba(254, 240, 138, 0.86)'],
          [172, 48, 1.9, 'rgba(186, 230, 253, 0.82)'],
          [38, 174, 1.8, 'rgba(251, 191, 36, 0.78)'],
          [164, 162, 2.1, 'rgba(253, 230, 138, 0.84)']
        ];
        for (const [sx, sy, sr, col] of flecks) {
          ctx.fillStyle = String(col);
          ctx.beginPath();
          ctx.arc(Number(sx), Number(sy), Number(sr), 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.72);
        bg.addColorStop(0, '#1e293b');
        bg.addColorStop(0.52, '#0f172a');
        bg.addColorStop(1, '#090d16');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.drawImage(glCanvas, 0, 0, w, h);
      }

      const vig = ctx.createLinearGradient(0, h * 0.72, 0, h);
      vig.addColorStop(0, 'rgba(9, 13, 22, 0)');
      vig.addColorStop(1, 'rgba(9, 13, 22, 0.65)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.72, w, h);

      const dataUrl = out.toDataURL('image/png');

      if (portraitMixer) {
        portraitMixer.stopAllAction();
        portraitMixer.uncacheRoot(clone);
      }
      for (const l of extraLights) {
        scene.remove(l);
        if (typeof (l as { dispose?: () => void }).dispose === 'function') {
          (l as { dispose: () => void }).dispose();
        }
      }
      for (const m of mats) m.dispose();
      for (const g of customGeos) g.dispose();
      lighting.dispose();
      renderer.dispose();
      const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
      const lose = gl?.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return dataUrl;
    } catch (err) {
      console.warn('[KayKit] Portrait failed:', err);
      return null;
    }
  }

  /**
   * Instantiates an independent 3D Espectro Fúngico unit via SkeletonUtils.clone(fungusTemplate).
   * - Clean standard bioluminescent MeshStandardMaterial per team (NO onBeforeCompile / NO custom GLSL).
   * - Plays native FBX animation clip via THREE.AnimationMixer.
   */
  private _createFungusClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    if (!this.fungusTemplate) return null;
    const root = new THREE.Group();
    const rig = new THREE.Group();
    const modelHolder = new THREE.Group();
    modelHolder.scale.setScalar(this.fungusNorm.scale);

    const clone = SkeletonUtils.clone(this.fungusTemplate);
    clone.position.set(this.fungusNorm.offsetX, this.fungusNorm.offsetY, this.fungusNorm.offsetZ);
    modelHolder.add(clone);

    const isBlue = team === 'blue';
    const baseTeamColor = new THREE.Color(isBlue ? FUNGUS_BLUE_EMISSIVE : FUNGUS_RED_EMISSIVE);
    const materials: THREE.MeshStandardMaterial[] = [];

    let hasSkinnedMesh = false;
    clone.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        hasSkinnedMesh = true;
      }
    });
    const fungusBones = collectFungusBones(clone);

    const makeFungusMat = (): THREE.MeshStandardMaterial => {
      const mat = new THREE.MeshStandardMaterial({
        map: this.fungusTexture,
        color: isBlue ? 0xffffff : 0xff5555,
        roughness: 0.6,
        metalness: 0.0,
        emissive: isBlue ? FUNGUS_BLUE_EMISSIVE : FUNGUS_RED_EMISSIVE,
        emissiveIntensity: isBlue ? FUNGUS_BLUE_EMISSIVE_INTENSITY : FUNGUS_RED_EMISSIVE_INTENSITY
      });
      mat.userData = { preserveOriginalEmissive: true };
      materials.push(mat);
      return mat;
    };

    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.frustumCulled = false;
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = false;
        mesh.material = makeFungusMat();
      }
    });

    const fungusArms = collectFungusRightArmRig(clone);

    let mixer: THREE.AnimationMixer | null = null;
    let walkAction: THREE.AnimationAction | null = null;
    if (this.fungusClip) {
      mixer = new THREE.AnimationMixer(clone);
      walkAction = mixer.clipAction(this.fungusClip);
      walkAction.setLoop(THREE.LoopRepeat, Infinity);
      walkAction.play();
      walkAction.time = Math.random() * Math.max(0.1, this.fungusClip.duration);
      mixer.update(0);
    }

    rig.add(modelHolder);
    root.add(rig);
    applyWorldStyle(clone, team);

    return {
      modelKind: 'fungus',
      root,
      rig,
      model: clone,
      materials,
      outlineMaterials: [],
      uniformsList: [],
      runicUniformsList: [],
      swipeTrailMesh: null,
      swipeTrailMat: null,
      swipeTrailUniforms: null,
      mixer,
      walkAction,
      idleAction: null,
      attackAction: null,
      activeAnimState: 'walk',
      animSpeedJitter: 1,
      walkWeight: 1,
      attackBlend: 0,
      bones: { spines: [], shoulders: [], upperArms: [], forearms: [] },
      runicBones: null,
      zombieArms: null,
      fungusArms,
      hasSkinnedMesh,
      fungusBones,
      yaw: team === 'blue' ? Math.PI : 0,
      team,
      isGolemite: false,
      baseTeamColor,
      landedTimer: 0,
      wasLanded: true,
      flashRemainingMs: 0,
      lastInputFlashMs: 0,
      punchSide: 1,
      prevAttackProgress: -1,
      curRigPitchX: 0,
      curRigYawY: 0,
      curRigRollZ: 0,
      curRigBobY: 0,
      curRigLungeZ: 0,
      walkTime: Math.random() * Math.PI * 2,
      curSx: 1,
      curSy: 1,
      curSz: 1
    };
  }

  /**
   * Instantiates an independent Bebé Dragón (bbdragon.glb) swarm unit via SkeletonUtils.clone.
   * - Small agile swarm proportions (~0.55x prior dragon) flying low at y = 0.22 above its team ring.
   * - Continuously loops 'Dragons_2000194_2_1' (all .position/.scale stripped; never '_2_6')
   *   and drives wing bones procedurally each frame with fast flapping + forward pitch on attack.
   */
  private _createBabyDragonClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    if (!this.babyDragonTemplate) return null;
    const root = new THREE.Group();
    const rig = new THREE.Group();
    const modelHolder = new THREE.Group();
    modelHolder.scale.setScalar(this.babyDragonNorm.scale);

    const clone = SkeletonUtils.clone(this.babyDragonTemplate);
    clone.position.set(this.babyDragonNorm.offsetX, this.babyDragonNorm.offsetY, this.babyDragonNorm.offsetZ);
    modelHolder.add(clone);

    const isBlue = team === 'blue';
    const baseTeamColor = new THREE.Color(isBlue ? 0xa855f7 : 0xef4444);
    const materials: THREE.MeshStandardMaterial[] = [];

    let mouthBone: THREE.Bone | null = null;
    let fallbackHeadBone: THREE.Bone | null = null;
    const babyDragonWingRoots: THREE.Bone[] = [];
    const babyDragonWingTips: THREE.Bone[] = [];
    const fallbackWingBones: THREE.Bone[] = [];

    clone.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        const b = obj as THREE.Bone;
        const bn = b.name.toLowerCase();
        if (bn.includes('jaw') || bn.includes('mouth') || bn.includes('bone018')) {
          mouthBone = b;
        } else if (bn.includes('head')) {
          fallbackHeadBone = b;
        }
        // Primary wing joints in bbdragon.glb: Bone006_045 (L) & Bone012_051 (R), tips Bone013_046 & Bone007_052
        if (/^(?:bone006|bone012)(?:_\d+)?$/.test(bn) || /wing|ala/.test(bn)) {
          babyDragonWingRoots.push(b);
        } else if (/^(?:bone013|bone007)(?:_\d+)?$/.test(bn)) {
          babyDragonWingTips.push(b);
        } else if (/arm|l_|r_/.test(bn) && !/leg|thigh|calf|foot|toe|finger|clavicle|forearm|hand/.test(bn)) {
          fallbackWingBones.push(b);
        }
      }

      const mesh = obj as THREE.Mesh;
      const skinned = obj as THREE.SkinnedMesh;
      if (mesh.isMesh || skinned.isSkinnedMesh) {
        mesh.visible = true;
        mesh.frustumCulled = false;
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = false;
        mesh.renderOrder = 13;

        const cloneMat = (src: THREE.Material | null): THREE.MeshStandardMaterial => {
          if (src && (src as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            const cm = src.clone() as THREE.MeshStandardMaterial;
            cm.roughnessMap = null;
            cm.metalnessMap = null;
            cm.metalness = 0.14;
            cm.roughness = 0.58;
            if (cm.map) {
              cm.map.colorSpace = THREE.SRGBColorSpace;
              cm.map.needsUpdate = true;
            }
            const baseRgb: [number, number, number] = [1.20, 1.12, 1.26];
            cm.color.setRGB(baseRgb[0], baseRgb[1], baseRgb[2]);
            cm.emissive = new THREE.Color(0x3b1764);
            cm.emissiveIntensity = 0.26;
            cm.userData = {
              ...(cm.userData || {}),
              baseRgb,
              baseEmissiveHex: cm.emissive.getHex(),
              baseEmissiveIntensity: cm.emissiveIntensity
            };
            materials.push(cm);
            return cm;
          }
          const baseRgb: [number, number, number] = [1.12, 0.98, 1.22];
          const fallback = new THREE.MeshStandardMaterial({
            color: 0xa855f7,
            roughness: 0.58,
            metalness: 0.14,
            emissive: 0x3b1764,
            emissiveIntensity: 0.26
          });
          fallback.userData = {
            baseRgb,
            baseEmissiveHex: fallback.emissive.getHex(),
            baseEmissiveIntensity: fallback.emissiveIntensity
          };
          materials.push(fallback);
          return fallback;
        };

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => cloneMat(m));
        } else {
          mesh.material = cloneMat(mesh.material);
        }
      }
    });

    if (babyDragonWingRoots.length === 0 && fallbackWingBones.length > 0) {
      babyDragonWingRoots.push(...fallbackWingBones);
    }

    const mixer = new THREE.AnimationMixer(clone);
    let walkAction: THREE.AnimationAction | null = null;
    if (this.babyDragonWalkClip) {
      walkAction = mixer.clipAction(this.babyDragonWalkClip);
      walkAction.setLoop(THREE.LoopRepeat, Infinity);
    }

    const animSpeedJitter = 0.95 + Math.random() * 0.10;
    if (walkAction) {
      walkAction.enabled = true;
      walkAction.setEffectiveWeight(1);
      walkAction.timeScale = 1.0 * animSpeedJitter;
      walkAction.play();
      walkAction.time = Math.random() * Math.max(0.1, walkAction.getClip().duration);
      mixer.update(0);
    }

    rig.add(modelHolder);
    root.add(rig);
    applyWorldStyle(clone, team);

    const resolvedMouth = mouthBone || fallbackHeadBone;
    const babyDragonFlapOffset = Math.random() * Math.PI * 2;

    return {
      modelKind: 'baby_dragon',
      root,
      rig,
      model: clone,
      materials,
      outlineMaterials: [],
      uniformsList: [],
      runicUniformsList: [],
      swipeTrailMesh: null,
      swipeTrailMat: null,
      swipeTrailUniforms: null,
      mixer,
      walkAction,
      idleAction: null,
      attackAction: walkAction,
      activeAnimState: 'walk',
      animSpeedJitter,
      walkWeight: 1,
      attackBlend: 0,
      bones: { spines: [], shoulders: [], upperArms: [], forearms: [] },
      runicBones: null,
      zombieArms: null,
      fungusArms: null,
      weaponObject: resolvedMouth,
      rightHandBone: resolvedMouth,
      yaw: team === 'blue' ? Math.PI : 0,
      team,
      isGolemite: false,
      baseTeamColor,
      landedTimer: 0,
      wasLanded: true,
      flashRemainingMs: 0,
      lastInputFlashMs: 0,
      punchSide: 1,
      prevAttackProgress: -1,
      dragonAttackTiltTimer: 0,
      babyDragonWingRoots,
      babyDragonWingTips,
      babyDragonFlapOffset,
      curRigPitchX: 0,
      curRigYawY: 0,
      curRigRollZ: 0,
      curRigBobY: 0,
      curRigLungeZ: 0,
      walkTime: Math.random() * Math.PI * 2,
      curSx: 1,
      curSy: 1,
      curSz: 1
    };
  }

  private _updateBabyDragonUnitAnimation(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number,
    time: number
  ): { rigPitchX: number; rigYawY: number; rigRollZ: number; rigBobY: number; rigLungeZ: number } {
    if (u.frozen) {
      if (entry.walkAction) entry.walkAction.timeScale = 0;
      return {
        rigPitchX: entry.curRigPitchX,
        rigYawY: entry.curRigYawY,
        rigRollZ: entry.curRigRollZ,
        rigBobY: entry.curRigBobY,
        rigLungeZ: entry.curRigLungeZ
      };
    }

    const { animTimeScaleMult } = computeUnitSpellModifiers({
      frozen: u.frozen,
      raged: u.raged,
      poisoned: u.poisoned,
      chilled: u.chilled
    });

    const FIRE_THRESHOLD = 0.48;
    if (!u.stunned && u.attackProgress >= FIRE_THRESHOLD && entry.prevAttackProgress < FIRE_THRESHOLD) {
      entry.dragonAttackTiltTimer = 0.25;
    }

    if (entry.mixer && entry.walkAction) {
      entry.walkAction.timeScale = u.stunned
        ? 0
        : 1.0 * entry.animSpeedJitter * animTimeScaleMult;
      entry.mixer.update(dt);
    }

    const flapOffset = entry.babyDragonFlapOffset ?? 0;
    if (!u.stunned) {
      const flapAngle = Math.sin(time * 14 + flapOffset) * 0.55;
      if (entry.babyDragonWingRoots) {
        for (const wb of entry.babyDragonWingRoots) {
          wb.rotateZ(flapAngle);
        }
      }
      if (entry.babyDragonWingTips) {
        for (const tip of entry.babyDragonWingTips) {
          tip.rotateZ(flapAngle * 0.35);
        }
      }
    }

    entry.prevAttackProgress = u.attackProgress;

    let targetPitchX = 0;
    const targetYawY = 0;
    let targetRollZ = 0;
    const targetBobY = Math.sin(time * 10 + flapOffset) * 0.04;
    let targetLungeZ = 0;

    const tiltActive = (entry.dragonAttackTiltTimer || 0) > 0 && !u.stunned;
    if (tiltActive) {
      entry.dragonAttackTiltTimer = Math.max(0, (entry.dragonAttackTiltTimer || 0) - dt);
      targetPitchX = 0.30;
      targetLungeZ = 0.10;
    } else if (u.attackProgress >= 0 && u.attackProgress < FIRE_THRESHOLD && !u.stunned) {
      const windup = u.attackProgress / FIRE_THRESHOLD;
      targetPitchX = -0.14 * windup;
      targetLungeZ = -0.06 * windup;
    } else if (u.isMoving && u.dropLanded && !u.stunned) {
      targetPitchX = 0.05;
      targetRollZ = Math.sin(time * 5.2 + flapOffset) * 0.04;
    }

    const pitchLambda = tiltActive ? 22 : 12;
    const smoothAlpha = 1 - Math.exp(-14 * dt);
    entry.curRigPitchX = THREE.MathUtils.damp(entry.curRigPitchX, targetPitchX, pitchLambda, dt);
    entry.curRigYawY = THREE.MathUtils.lerp(entry.curRigYawY, targetYawY, smoothAlpha);
    entry.curRigRollZ = THREE.MathUtils.lerp(entry.curRigRollZ, targetRollZ, smoothAlpha);
    entry.curRigBobY = THREE.MathUtils.lerp(entry.curRigBobY, targetBobY, smoothAlpha);
    entry.curRigLungeZ = THREE.MathUtils.lerp(entry.curRigLungeZ, targetLungeZ, smoothAlpha);

    return {
      rigPitchX: entry.curRigPitchX,
      rigYawY: entry.curRigYawY,
      rigRollZ: entry.curRigRollZ,
      rigBobY: entry.curRigBobY,
      rigLungeZ: entry.curRigLungeZ
    };
  }

  private _restoreHealTintOnMaterials(materials: THREE.Material[] | undefined): void {
    if (!materials) return;
    for (const mat of materials) {
      if (!mat || !mat.userData?.__healTintActive) continue;
      const m = mat as THREE.MeshStandardMaterial;
      if (m.color && typeof m.color.setHex === 'function' && typeof mat.userData.__healOrigColor === 'number') {
        m.color.setHex(mat.userData.__healOrigColor);
      }
      if (m.emissive && typeof m.emissive.setHex === 'function') {
        if (typeof mat.userData.__healOrigEmissive === 'number') {
          m.emissive.setHex(mat.userData.__healOrigEmissive);
        }
        if (typeof mat.userData.__healOrigEmissiveInt === 'number') {
          m.emissiveIntensity = mat.userData.__healOrigEmissiveInt;
        }
      }
      mat.userData.__healTintActive = false;
    }
  }

  private _cleanupUnit(entry: ActiveUnitEntry): void {
    this._restoreHealTintOnMaterials(entry.materials);
    this.damageFlashSystem.unregister(entry.model);
    if (entry.mixer) {
      entry.mixer.stopAllAction();
      entry.mixer.uncacheRoot(entry.model);
    }
    if (this.scene) {
      this.scene.remove(entry.root);
    }
    this._disposeMaterials(
      entry.materials,
      entry.outlineMaterials,
      entry.swipeTrailMat,
      entry.royalAuraMats,
      entry.volcanicShieldMat,
      entry.volcanicShieldWireMat,
      entry.magmaHpSprite?.material as THREE.SpriteMaterial | undefined,
      entry.magmaHpTexture,
      entry.magmaGroundGlowMat,
      entry.customGeometries
    );
  }

  private _cleanupDying(dying: DyingUnitEntry): void {
    this.damageFlashSystem.unregister(dying.model);
    if (dying.mixer) {
      dying.mixer.stopAllAction();
      dying.mixer.uncacheRoot(dying.model);
    }
    if (this.scene) {
      this.scene.remove(dying.root);
    }
    this._disposeMaterials(
      dying.materials,
      dying.outlineMaterials,
      dying.swipeTrailMat,
      dying.royalAuraMats,
      dying.volcanicShieldMat,
      dying.volcanicShieldWireMat,
      dying.magmaHpSprite?.material as THREE.SpriteMaterial | undefined,
      dying.magmaHpTexture,
      dying.magmaGroundGlowMat,
      dying.customGeometries
    );
  }

  private _disposeMaterials(
    materials: UnitMeshMaterial[],
    outlineMaterials: THREE.MeshBasicMaterial[],
    swipeTrailMat?: THREE.ShaderMaterial | null,
    royalAuraMats?: Array<{ mat: THREE.MeshBasicMaterial | THREE.SpriteMaterial; baseOpacity: number; isWeapon?: boolean }>,
    volcanicShieldMat?: THREE.MeshBasicMaterial | null,
    volcanicShieldWireMat?: THREE.MeshBasicMaterial | null,
    magmaHpMat?: THREE.SpriteMaterial | null,
    magmaHpTexture?: THREE.CanvasTexture | null,
    magmaGroundGlowMat?: THREE.MeshBasicMaterial | null,
    customGeometries?: THREE.BufferGeometry[]
  ): void {
    for (const mat of materials) mat.dispose();
    for (const omat of outlineMaterials) omat.dispose();
    if (swipeTrailMat) swipeTrailMat.dispose();
    if (royalAuraMats) {
      for (const item of royalAuraMats) item.mat.dispose();
    }
    if (volcanicShieldMat) volcanicShieldMat.dispose();
    if (volcanicShieldWireMat) volcanicShieldWireMat.dispose();
    if (magmaHpMat) magmaHpMat.dispose();
    if (magmaHpTexture) magmaHpTexture.dispose();
    if (magmaGroundGlowMat) magmaGroundGlowMat.dispose();
    if (customGeometries) {
      for (const g of customGeometries) g.dispose();
    }
  }

  private _renderCardPortrait(): string | null {
    if (!this.fbxTemplate) return null;
    try {
      const w = 200;
      const h = 240;
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;

      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const lighting = WorldLighting.configurePortraitLighting(scene, renderer);

      const wrapper = new THREE.Group();
      const clone = SkeletonUtils.clone(this.fbxTemplate);
      clone.position.set(this.fbxNorm.offsetX, this.fbxNorm.offsetY, this.fbxNorm.offsetZ);
      clone.scale.setScalar(this.fbxNorm.scale);

      const mats: THREE.MeshStandardMaterial[] = [];
      const outlineMats: THREE.MeshBasicMaterial[] = [];
      const toOutline: Array<{ mesh: THREE.Mesh; parent: THREE.Object3D }> = [];

      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.frustumCulled = false;
          const { material, uniforms } = createVolcanicRockMaterial(
            BLUE_VEIN_COLOR,
            this.rawGeomMin,
            this.rawGeomSize
          );
          uniforms.uGlowBoost.value = 1.25;
          mesh.material = material;
          mats.push(material);
          if (mesh.parent) toOutline.push({ mesh, parent: mesh.parent });
        }
      });

      for (const { mesh, parent } of toOutline) {
        const omat = createCartoonOutlineMaterial(this.rawOutlineWidth * 0.95);
        outlineMats.push(omat);
        let om: THREE.Mesh;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          const sm = mesh as THREE.SkinnedMesh;
          const som = new THREE.SkinnedMesh(sm.geometry, omat);
          som.bind(sm.skeleton, sm.bindMatrix);
          om = som;
        } else {
          om = new THREE.Mesh(mesh.geometry, omat);
        }
        om.position.copy(mesh.position);
        om.quaternion.copy(mesh.quaternion);
        om.scale.copy(mesh.scale);
        om.frustumCulled = false;
        parent.add(om);
      }
      applyWorldStyle(clone, 'blue');

      let portraitMixer: THREE.AnimationMixer | null = null;
      if (this.walkClip) {
        portraitMixer = new THREE.AnimationMixer(clone);
        const act = portraitMixer.clipAction(this.walkClip);
        act.play();
        portraitMixer.update(0.18);
      }

      wrapper.add(clone);
      wrapper.position.set(0, -0.49, 0);
      wrapper.rotation.set(0.05, -0.46, 0);
      scene.add(wrapper);

      const camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 20);
      camera.position.set(0, 0.12, 2.25);
      camera.lookAt(0, 0.02, 0);

      renderer.render(scene, camera);

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.72);
      bg.addColorStop(0, '#0c3b5e');
      bg.addColorStop(0.5, '#0f1c2e');
      bg.addColorStop(1, '#090d16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.52, 6, w * 0.5, h * 0.52, 76);
      glow.addColorStop(0, 'rgba(0, 229, 255, 0.34)');
      glow.addColorStop(0.55, 'rgba(0, 229, 255, 0.10)');
      glow.addColorStop(1, 'rgba(0, 229, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.drawImage(glCanvas, 0, 0, w, h);

      const vig = ctx.createLinearGradient(0, h * 0.72, 0, h);
      vig.addColorStop(0, 'rgba(9, 13, 22, 0)');
      vig.addColorStop(1, 'rgba(9, 13, 22, 0.62)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.72, w, h);

      ctx.save();
      ctx.fillStyle = 'rgba(2, 132, 199, 0.92)';
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(w - 50, 10, 40, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('3D', w - 30, 22.5);
      ctx.restore();

      const dataUrl = out.toDataURL('image/png');

      if (portraitMixer) {
        portraitMixer.stopAllAction();
        portraitMixer.uncacheRoot(clone);
      }
      for (const m of mats) m.dispose();
      for (const om of outlineMats) om.dispose();
      lighting.dispose();
      renderer.dispose();
      const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
      const lose = gl?.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      return dataUrl;
    } catch (err) {
      console.warn('[Golem3D] Portrait render failed:', err);
      return null;
    }
  }

  private _renderRunicCardPortrait(): string | null {
    if (!this.runicTemplate) return null;
    try {
      const w = 200;
      const h = 240;
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;

      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const lighting = WorldLighting.configurePortraitLighting(scene, renderer);

      const wrapper = new THREE.Group();
      const modelHolder = new THREE.Group();
      modelHolder.scale.setScalar(1 / Math.max(1e-4, this.runicRawHeight));
      const clone = SkeletonUtils.clone(this.runicTemplate);
      clone.position.set(this.runicNorm.offsetX, this.runicNorm.offsetY, this.runicNorm.offsetZ);
      modelHolder.add(clone);

      const mats: THREE.MeshStandardMaterial[] = [];
      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.frustumCulled = false;
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => {
              const { material, uniforms } = cloneRunicMaterial(m, 'blue');
              uniforms.uGlowBoost.value = 1.35;
              mats.push(material);
              return material;
            });
          } else if (mesh.material) {
            const { material, uniforms } = cloneRunicMaterial(mesh.material, 'blue');
            uniforms.uGlowBoost.value = 1.35;
            mesh.material = material;
            mats.push(material);
          }
        }
      });
      applyWorldStyle(clone, 'blue');

      const portraitBones = collectRunicBones(clone, this.runicRawHeight, this.runicClip);

      let portraitMixer: THREE.AnimationMixer | null = null;
      if (this.runicClip) {
        portraitMixer = new THREE.AnimationMixer(clone);
        const act = portraitMixer.clipAction(this.runicClip);
        act.play();
        portraitMixer.update(0.25);
      }
      // Apply the tucked arms-at-hips base posture to the card portrait so it matches the arena unit
      for (const h of portraitBones.allHandles) {
        if (h.hasClipRotation) {
          h.bone.quaternion.multiply(h.baseOffsetQuat);
        } else {
          h.bone.quaternion.copy(h.baseRotation);
        }
      }

      wrapper.add(modelHolder);
      wrapper.position.set(0, -0.50, 0);
      wrapper.rotation.set(0.06, -0.34, 0);
      scene.add(wrapper);

      // Slightly wider framing so both massive floating fists & mossy shoulders fit cleanly in the card portrait
      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
      camera.position.set(0, 0.14, 2.85);
      camera.lookAt(0, 0.02, 0);

      renderer.render(scene, camera);

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;

      // Deep mossy-emerald to arcane-cyan backdrop distinguishing Gólem Rúnico from volcanic Gólem 3D
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.72);
      bg.addColorStop(0, '#0d4a4e');
      bg.addColorStop(0.52, '#0f252b');
      bg.addColorStop(1, '#081116');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.50, 8, w * 0.5, h * 0.50, 78);
      glow.addColorStop(0, 'rgba(34, 211, 238, 0.34)');
      glow.addColorStop(0.55, 'rgba(52, 211, 153, 0.12)');
      glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.drawImage(glCanvas, 0, 0, w, h);

      const vig = ctx.createLinearGradient(0, h * 0.72, 0, h);
      vig.addColorStop(0, 'rgba(8, 17, 22, 0)');
      vig.addColorStop(1, 'rgba(8, 17, 22, 0.65)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.72, w, h);

      ctx.save();
      ctx.fillStyle = 'rgba(13, 148, 136, 0.94)';
      ctx.strokeStyle = 'rgba(165, 243, 252, 0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(w - 64, 10, 54, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('RUNA', w - 37, 22.5);
      ctx.restore();

      const dataUrl = out.toDataURL('image/png');

      if (portraitMixer) {
        portraitMixer.stopAllAction();
        portraitMixer.uncacheRoot(clone);
      }
      for (const m of mats) m.dispose();
      lighting.dispose();
      renderer.dispose();
      const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
      const lose = gl?.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      return dataUrl;
    } catch (err) {
      console.warn('[GolemRunic] Portrait render failed:', err);
      return null;
    }
  }

  private _renderZombieCardPortrait(): string | null {
    if (!this.zombieTemplate) return null;
    try {
      const w = 200;
      const h = 240;
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;

      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const lighting = WorldLighting.configurePortraitLighting(scene, renderer);

      const mats: THREE.MeshStandardMaterial[] = [];
      const mixers: THREE.AnimationMixer[] = [];
      const clones: THREE.Object3D[] = [];
      const unitScale = 1 / Math.max(1e-4, this.zombieRawHeight);

      // Render a compact 3-zombie horde cluster for the card portrait (front leader + 2 flanking zombies)
      const cluster = [
        { x: 0, y: -0.48, z: 0.14, rotY: -0.22, sc: 1.0, phase: 0.25 },
        { x: -0.44, y: -0.48, z: -0.26, rotY: 0.14, sc: 0.88, phase: 0.72 },
        { x: 0.44, y: -0.48, z: -0.24, rotY: -0.42, sc: 0.88, phase: 0.50 }
      ];

      for (const spec of cluster) {
        const wrapper = new THREE.Group();
        const holder = new THREE.Group();
        holder.scale.setScalar(unitScale * spec.sc);
        const clone = SkeletonUtils.clone(this.zombieTemplate);
        clone.position.set(this.zombieNorm.offsetX, this.zombieNorm.offsetY, this.zombieNorm.offsetZ);
        clone.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.frustumCulled = false;
            if (Array.isArray(mesh.material)) {
              mesh.material = mesh.material.map((m) => {
                const cm = (m as THREE.MeshStandardMaterial).isMeshStandardMaterial
                  ? (m.clone() as THREE.MeshStandardMaterial)
                  : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.06 });
                mats.push(cm);
                return cm;
              });
            } else if (mesh.material) {
              const cm = (mesh.material as THREE.MeshStandardMaterial).isMeshStandardMaterial
                ? (mesh.material.clone() as THREE.MeshStandardMaterial)
                : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.06 });
              mesh.material = cm;
              mats.push(cm);
            }
          }
        });
        applyWorldStyle(clone, 'blue');

        const clip = this.zombieWalkClip || this.zombieIdleClip;
        if (clip) {
          const pm = new THREE.AnimationMixer(clone);
          const act = pm.clipAction(clip);
          act.play();
          pm.update(clip.duration * spec.phase);
          mixers.push(pm);
        }

        clones.push(clone);
        holder.add(clone);
        wrapper.add(holder);
        wrapper.position.set(spec.x, spec.y, spec.z);
        wrapper.rotation.set(0.05, spec.rotY, 0);
        scene.add(wrapper);
      }

      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
      camera.position.set(0, 0.16, 2.55);
      camera.lookAt(0, 0.02, 0);

      renderer.render(scene, camera);

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.72);
      bg.addColorStop(0, '#1e3a2f');
      bg.addColorStop(0.52, '#132028');
      bg.addColorStop(1, '#090d16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.52, 8, w * 0.5, h * 0.52, 76);
      glow.addColorStop(0, 'rgba(132, 204, 22, 0.28)');
      glow.addColorStop(0.55, 'rgba(56, 189, 248, 0.12)');
      glow.addColorStop(1, 'rgba(132, 204, 22, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.drawImage(glCanvas, 0, 0, w, h);

      const vig = ctx.createLinearGradient(0, h * 0.72, 0, h);
      vig.addColorStop(0, 'rgba(9, 13, 22, 0)');
      vig.addColorStop(1, 'rgba(9, 13, 22, 0.65)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.72, w, h);

      ctx.save();
      ctx.fillStyle = 'rgba(22, 163, 74, 0.94)';
      ctx.strokeStyle = 'rgba(187, 247, 208, 0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(w - 56, 10, 46, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('x8 3D', w - 33, 22.5);
      ctx.restore();

      const dataUrl = out.toDataURL('image/png');

      for (let i = 0; i < mixers.length; i++) {
        mixers[i].stopAllAction();
        mixers[i].uncacheRoot(clones[i]);
      }
      for (const m of mats) m.dispose();
      lighting.dispose();
      renderer.dispose();
      const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
      const lose = gl?.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      return dataUrl;
    } catch (err) {
      console.warn('[Zombie3D] Portrait render failed:', err);
      return null;
    }
  }

  private _renderFungusCardPortrait(): string | null {
    if (!this.fungusTemplate) return null;
    try {
      const w = 200;
      const h = 240;
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;

      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const lighting = WorldLighting.configurePortraitLighting(scene, renderer);

      const wrapper = new THREE.Group();
      const modelHolder = new THREE.Group();
      modelHolder.scale.setScalar(1 / Math.max(1e-4, this.fungusRawHeight));
      const clone = SkeletonUtils.clone(this.fungusTemplate);
      clone.position.set(this.fungusNorm.offsetX, this.fungusNorm.offsetY, this.fungusNorm.offsetZ);

      const portraitTex = this.fungusTexture ? this.fungusTexture.clone() : null;
      if (portraitTex) portraitTex.needsUpdate = true;
      const mats: THREE.MeshStandardMaterial[] = [];
      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.frustumCulled = false;
          const m = new THREE.MeshStandardMaterial({
            map: portraitTex,
            color: FUNGUS_BLUE_COLOR,
            roughness: FUNGUS_ROUGHNESS,
            metalness: FUNGUS_METALNESS,
            emissive: FUNGUS_BLUE_EMISSIVE,
            emissiveIntensity: FUNGUS_BLUE_EMISSIVE_INTENSITY
          });
          m.userData = { ...(m.userData || {}), preserveOriginalEmissive: true };
          mesh.material = m;
          mats.push(m);
        }
      });
      applyWorldStyle(clone, 'blue');

      let portraitMixer: THREE.AnimationMixer | null = null;
      if (this.fungusClip) {
        portraitMixer = new THREE.AnimationMixer(clone);
        const act = portraitMixer.clipAction(this.fungusClip);
        act.play();
        portraitMixer.update(0.35);
      }

      modelHolder.add(clone);
      wrapper.add(modelHolder);
      wrapper.position.set(0.02, -0.50, 0);
      wrapper.rotation.set(0.05, -0.32, 0);
      scene.add(wrapper);

      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
      camera.position.set(0, 0.12, 2.55);
      camera.lookAt(0, 0.02, 0);

      renderer.render(scene, camera);

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.72);
      bg.addColorStop(0, '#162d47');
      bg.addColorStop(0.52, '#1a1b34');
      bg.addColorStop(1, '#080b14');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.50, 6, w * 0.5, h * 0.50, 76);
      glow.addColorStop(0, 'rgba(0, 212, 255, 0.34)');
      glow.addColorStop(0.55, 'rgba(99, 102, 241, 0.14)');
      glow.addColorStop(1, 'rgba(0, 212, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.drawImage(glCanvas, 0, 0, w, h);

      // Subtle glowing spore specks floating in the card frame
      const sporeDots = [
        [34, 62, 3.2], [164, 78, 2.8], [46, 158, 2.4],
        [152, 162, 3.4], [136, 44, 2.1], [62, 92, 2.0]
      ];
      for (const [sx, sy, sr] of sporeDots) {
        ctx.fillStyle = 'rgba(0, 212, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      const vig = ctx.createLinearGradient(0, h * 0.72, 0, h);
      vig.addColorStop(0, 'rgba(8, 11, 20, 0)');
      vig.addColorStop(1, 'rgba(8, 11, 20, 0.65)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.72, w, h);

      ctx.save();
      ctx.fillStyle = 'rgba(14, 116, 144, 0.94)';
      ctx.strokeStyle = 'rgba(165, 243, 252, 0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(w - 50, 10, 40, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('3D', w - 30, 22.5);
      ctx.restore();

      const dataUrl = out.toDataURL('image/png');

      if (portraitMixer) {
        portraitMixer.stopAllAction();
        portraitMixer.uncacheRoot(clone);
      }
      for (const m of mats) m.dispose();
      if (portraitTex) portraitTex.dispose();
      lighting.dispose();
      renderer.dispose();
      const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
      const lose = gl?.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      return dataUrl;
    } catch (err) {
      console.warn('[Fungus3D] Portrait render failed:', err);
      return null;
    }
  }

  private _renderBabyDragonCardPortrait(): string | null {
    if (!this.babyDragonTemplate) return null;
    try {
      const w = 200;
      const h = 240;
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;

      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const lighting = WorldLighting.configurePortraitLighting(scene, renderer);

      const wrapper = new THREE.Group();
      const modelHolder = new THREE.Group();
      modelHolder.scale.setScalar(this.babyDragonNorm.scale);
      const clone = SkeletonUtils.clone(this.babyDragonTemplate);
      clone.position.set(this.babyDragonNorm.offsetX, this.babyDragonNorm.offsetY, this.babyDragonNorm.offsetZ);

      const mats: THREE.MeshStandardMaterial[] = [];
      clone.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        const skinned = obj as THREE.SkinnedMesh;
        if (mesh.isMesh || skinned.isSkinnedMesh) {
          mesh.visible = true;
          mesh.frustumCulled = false;

          const cloneMat = (src: THREE.Material | null): THREE.MeshStandardMaterial => {
            if (src && (src as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
              const cm = src.clone() as THREE.MeshStandardMaterial;
              cm.roughnessMap = null;
              cm.metalnessMap = null;
              cm.metalness = 0.14;
              cm.roughness = 0.60;
              if (cm.map) {
                cm.map.colorSpace = THREE.SRGBColorSpace;
                cm.map.needsUpdate = true;
              }
              cm.color.setRGB(1.22, 1.14, 1.28);
              cm.emissive = new THREE.Color(0x3b1764);
              cm.emissiveIntensity = 0.28;
              mats.push(cm);
              return cm;
            }
            const fb = new THREE.MeshStandardMaterial({
              color: 0xa855f7,
              metalness: 0.14,
              roughness: 0.58,
              emissive: new THREE.Color(0x3b1764),
              emissiveIntensity: 0.28
            });
            mats.push(fb);
            return fb;
          };

          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => cloneMat(m));
          } else {
            mesh.material = cloneMat(mesh.material);
          }
        }
      });
      applyWorldStyle(clone, 'blue');

      let portraitMixer: THREE.AnimationMixer | null = null;
      const poseClip = this.babyDragonWalkClip;
      if (poseClip) {
        portraitMixer = new THREE.AnimationMixer(clone);
        const act = portraitMixer.clipAction(poseClip);
        act.play();
        portraitMixer.update(Math.min(0.32, poseClip.duration * 0.24));
      }
      clone.traverse((obj) => {
        if ((obj as THREE.Bone).isBone) {
          const bn = obj.name.toLowerCase();
          if (/^(?:bone006|bone012)(?:_\d+)?$/.test(bn) || /wing|ala/.test(bn)) {
            (obj as THREE.Bone).rotateZ(-0.32);
          }
        }
      });

      modelHolder.add(clone);
      wrapper.add(modelHolder);
      wrapper.rotation.set(0.10, -0.42, 0.03);
      scene.add(wrapper);
      wrapper.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(wrapper);
      const bSize = new THREE.Vector3(0.45, 0.45, 0.45);
      const bCenter = new THREE.Vector3(0, 0.22, 0);
      if (!box.isEmpty()) {
        box.getSize(bSize);
        box.getCenter(bCenter);
      }

      const camera = new THREE.PerspectiveCamera(34, w / h, 0.05, 30);
      const halfTanV = Math.tan((34 * Math.PI) / 360);
      const halfTanH = halfTanV * (w / h);
      const distV = (bSize.y * 1.42) / (2 * halfTanV);
      const distH = (bSize.x * 1.24) / (2 * halfTanH);
      const dist = Math.max(distV, distH);
      camera.position.set(bCenter.x + 0.05 * bSize.x, bCenter.y + 0.16 * bSize.y, bCenter.z + dist * 1.06);
      camera.lookAt(bCenter.x, bCenter.y, bCenter.z);

      renderer.render(scene, camera);

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 8, w * 0.5, h * 0.5, h * 0.74);
      bg.addColorStop(0, '#581c87');
      bg.addColorStop(0.50, '#2e1065');
      bg.addColorStop(1, '#140826');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.46, 6, w * 0.5, h * 0.48, 86);
      glow.addColorStop(0, 'rgba(251, 146, 60, 0.42)');
      glow.addColorStop(0.55, 'rgba(168, 85, 247, 0.24)');
      glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.drawImage(glCanvas, 0, 0, w, h);

      const sparkDots: Array<[number, number, number, string]> = [
        [30, 56, 2.8, 'rgba(251, 191, 36, 0.85)'],
        [168, 66, 2.5, 'rgba(192, 132, 252, 0.85)'],
        [42, 166, 2.2, 'rgba(249, 115, 22, 0.82)'],
        [158, 174, 3.0, 'rgba(251, 191, 36, 0.85)'],
        [142, 38, 2.0, 'rgba(216, 180, 254, 0.85)'],
        [56, 94, 1.9, 'rgba(251, 146, 60, 0.80)']
      ];
      for (const [ex, ey, er, fill] of sparkDots) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
      }

      const vig = ctx.createLinearGradient(0, h * 0.74, 0, h);
      vig.addColorStop(0, 'rgba(16, 6, 30, 0)');
      vig.addColorStop(1, 'rgba(16, 6, 30, 0.72)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.74, w, h);

      const dataUrl = out.toDataURL('image/png');

      if (portraitMixer) {
        portraitMixer.stopAllAction();
        portraitMixer.uncacheRoot(clone);
      }
      for (const m of mats) m.dispose();
      lighting.dispose();
      renderer.dispose();
      const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
      const lose = gl?.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      return dataUrl;
    } catch (err) {
      console.warn('[BebeDragon3D] Portrait render failed:', err);
      return null;
    }
  }

  /**
   * Instantiates an independent Funny Skeletons - Classic (esqueleto.glb) swarm unit
   * via SkeletonUtils.clone so each skeleton animates independently on its own team ring at y = 0.
   */
  private _createClassicSkeletonClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    if (!this.classicSkeletonTemplate) return null;
    const root = new THREE.Group();
    const rig = new THREE.Group();
    const modelHolder = new THREE.Group();
    modelHolder.scale.setScalar(this.classicSkeletonNorm.scale);

    const clone = SkeletonUtils.clone(this.classicSkeletonTemplate);
    clone.position.set(
      this.classicSkeletonNorm.offsetX,
      this.classicSkeletonNorm.offsetY,
      this.classicSkeletonNorm.offsetZ
    );
    modelHolder.add(clone);

    const isRed = team === 'red';
    const baseTeamColor = new THREE.Color(isRed ? RED_VEIN_COLOR : BLUE_VEIN_COLOR);
    const materials: THREE.MeshStandardMaterial[] = [];

    const cloneMat = (src: THREE.Material): THREE.MeshStandardMaterial => {
      const mat = (src as THREE.MeshStandardMaterial).isMeshStandardMaterial
        ? (src.clone() as THREE.MeshStandardMaterial)
        : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.08 });
      mat.color.setHex(0xffffff);
      const baseEmissiveHex = 0xdbeafe;
      const baseEmissiveIntensity = mat.emissiveMap ? 1.4 : 0;
      mat.emissive.setHex(baseEmissiveHex);
      mat.emissiveIntensity = baseEmissiveIntensity;
      mat.userData = {
        ...(mat.userData || {}),
        baseEmissiveHex,
        baseEmissiveIntensity
      };
      materials.push(mat);
      return mat;
    };

    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.visible = true;
        mesh.frustumCulled = false;
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = false;
        mesh.renderOrder = 10;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => cloneMat(m));
        } else if (mesh.material) {
          mesh.material = cloneMat(mesh.material);
        }
      }
    });

    const mixer = new THREE.AnimationMixer(clone);
    let idleAction: THREE.AnimationAction | null = null;
    let walkAction: THREE.AnimationAction | null = null;
    let attackAction: THREE.AnimationAction | null = null;

    if (this.classicSkeletonIdleClip) {
      idleAction = mixer.clipAction(this.classicSkeletonIdleClip);
      idleAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (this.classicSkeletonWalkClip) {
      walkAction =
        this.classicSkeletonWalkClip === this.classicSkeletonIdleClip && idleAction
          ? idleAction
          : mixer.clipAction(this.classicSkeletonWalkClip);
      walkAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (this.classicSkeletonAttackClip) {
      attackAction =
        this.classicSkeletonAttackClip === this.classicSkeletonWalkClip && walkAction
          ? walkAction
          : this.classicSkeletonAttackClip === this.classicSkeletonIdleClip && idleAction
            ? idleAction
            : mixer.clipAction(this.classicSkeletonAttackClip);
      attackAction.setLoop(THREE.LoopRepeat, Infinity);
    }

    const animSpeedJitter = 0.93 + Math.random() * 0.14;
    const initialAction = walkAction || idleAction;
    const initialState: 'idle' | 'walk' = walkAction ? 'walk' : 'idle';
    if (initialAction) {
      const clipDur = Math.max(0.1, initialAction.getClip().duration);
      initialAction.enabled = true;
      initialAction.setEffectiveWeight(1);
      initialAction.timeScale = (initialState === 'walk' ? 0.95 : 1.0) * animSpeedJitter;
      initialAction.play();
      initialAction.time = Math.random() * clipDur;
      mixer.update(0);
    }

    rig.add(modelHolder);
    root.add(rig);
    applyWorldStyle(clone, team);

    return {
      modelKind: 'classic_skeleton',
      root,
      rig,
      model: clone,
      materials,
      outlineMaterials: [],
      uniformsList: [],
      runicUniformsList: [],
      swipeTrailMesh: null,
      swipeTrailMat: null,
      swipeTrailUniforms: null,
      mixer,
      walkAction,
      idleAction,
      attackAction,
      activeAnimState: initialState,
      animSpeedJitter,
      walkWeight: 1,
      attackBlend: 0,
      bones: { spines: [], shoulders: [], upperArms: [], forearms: [] },
      runicBones: null,
      zombieArms: null,
      fungusArms: null,
      yaw: team === 'blue' ? Math.PI : 0,
      team,
      isGolemite: false,
      baseTeamColor,
      landedTimer: 0,
      wasLanded: true,
      flashRemainingMs: 0,
      lastInputFlashMs: 0,
      punchSide: 1,
      prevAttackProgress: -1,
      curRigPitchX: 0,
      curRigYawY: 0,
      curRigRollZ: 0,
      curRigBobY: 0,
      curRigLungeZ: 0,
      walkTime: Math.random() * Math.PI * 2,
      curSx: 1,
      curSy: 1,
      curSz: 1
    };
  }

  private _updateClassicSkeletonUnitAnimation(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number
  ): { rigPitchX: number; rigYawY: number; rigLungeZ: number } {
    if (u.frozen) {
      if (entry.mixer) {
        for (const act of [entry.idleAction, entry.walkAction, entry.attackAction]) {
          if (act) act.timeScale = 0;
        }
      }
      return {
        rigPitchX: entry.curRigPitchX,
        rigYawY: entry.curRigYawY,
        rigLungeZ: 0
      };
    }

    const { animTimeScaleMult } = computeUnitSpellModifiers({
      frozen: u.frozen,
      raged: u.raged,
      poisoned: u.poisoned,
      chilled: u.chilled
    });
    const isAttacking = u.attackProgress >= 0;

    if (entry.mixer) {
      const targetState: 'idle' | 'walk' | 'attack' = isAttacking
        ? 'attack'
        : u.isMoving && u.dropLanded && !u.stunned
          ? 'walk'
          : 'idle';

      const actionFor = (state: 'idle' | 'walk' | 'attack'): THREE.AnimationAction | null => {
        if (state === 'attack') return entry.attackAction || entry.walkAction || entry.idleAction;
        if (state === 'walk') return entry.walkAction || entry.idleAction;
        return entry.idleAction || entry.walkAction;
      };

      if (targetState !== entry.activeAnimState) {
        const prevAction = actionFor(entry.activeAnimState);
        const nextAction = actionFor(targetState);
        if (nextAction && prevAction && nextAction !== prevAction) {
          nextAction.reset();
          nextAction.enabled = true;
          nextAction.setEffectiveWeight(1);
          nextAction.play();
          prevAction.crossFadeTo(nextAction, 0.14, true);
        } else if (nextAction && !prevAction) {
          nextAction.reset();
          nextAction.enabled = true;
          nextAction.setEffectiveWeight(1);
          nextAction.play();
        }
        entry.activeAnimState = targetState;
      }

      const activeAction = actionFor(entry.activeAnimState);
      if (activeAction) {
        if (u.stunned) {
          activeAction.timeScale = 0;
        } else if (entry.activeAnimState === 'attack') {
          const clipDur = Math.max(0.3, activeAction.getClip().duration);
          activeAction.timeScale = (clipDur / 1.6) * entry.animSpeedJitter * animTimeScaleMult;
        } else if (entry.activeAnimState === 'walk') {
          activeAction.timeScale = 0.95 * entry.animSpeedJitter * animTimeScaleMult;
        } else {
          activeAction.timeScale = 1.0 * entry.animSpeedJitter * animTimeScaleMult;
        }
      }

      entry.mixer.update(dt);
    }

    let tgtPitch = u.isMoving && !isAttacking ? 0.06 : 0;
    let tgtYaw = 0;
    let tgtLungeZ = 0;
    if (isAttacking && !u.stunned) {
      const p = Math.max(0, Math.min(1, u.attackProgress));
      if (p < 0.36) {
        const e = p / 0.36;
        tgtPitch = -0.14 * e;
        tgtYaw = -0.18 * e;
        tgtLungeZ = -0.04 * e;
      } else if (p < 0.65) {
        const e = (p - 0.36) / 0.29;
        tgtPitch = -0.14 + 0.36 * e;
        tgtYaw = -0.18 + 0.34 * e;
        tgtLungeZ = -0.04 + 0.19 * e;
      } else {
        const k = 1 - (p - 0.65) / 0.35;
        tgtPitch = 0.22 * k;
        tgtYaw = 0.16 * k;
        tgtLungeZ = 0.15 * k;
      }
    }
    const alpha = Math.min(1, dt * 13);
    entry.curRigPitchX = THREE.MathUtils.lerp(entry.curRigPitchX, tgtPitch, alpha);
    entry.curRigYawY = THREE.MathUtils.lerp(entry.curRigYawY, tgtYaw, alpha);
    entry.curRigLungeZ = THREE.MathUtils.lerp(entry.curRigLungeZ, tgtLungeZ, alpha);

    return {
      rigPitchX: entry.curRigPitchX,
      rigYawY: entry.curRigYawY,
      rigLungeZ: entry.curRigLungeZ
    };
  }

  private _renderClassicSkeletonCardPortrait(): string | null {
    if (!this.classicSkeletonTemplate) return null;
    try {
      const w = 200;
      const h = 240;
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;

      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const lighting = WorldLighting.configurePortraitLighting(scene, renderer);

      const mats: THREE.MeshStandardMaterial[] = [];
      const mixers: THREE.AnimationMixer[] = [];
      const clones: THREE.Object3D[] = [];
      const unitScale = 1.24 / Math.max(1e-4, this.classicSkeletonRawHeight);

      // Single imposing Giant Skeleton heroically framed for the Epic Tank portrait
      const cluster = [
        { x: 0, y: -0.58, z: 0.08, rotY: -0.26, sc: 1.0, clip: this.classicSkeletonAttackClip || this.classicSkeletonWalkClip || this.classicSkeletonIdleClip, phase: 0.34 }
      ];

      for (const spec of cluster) {
        const wrapper = new THREE.Group();
        const holder = new THREE.Group();
        holder.scale.setScalar(unitScale * spec.sc);
        const clone = SkeletonUtils.clone(this.classicSkeletonTemplate);
        clone.position.set(
          this.classicSkeletonNorm.offsetX,
          this.classicSkeletonNorm.offsetY,
          this.classicSkeletonNorm.offsetZ
        );
        clone.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.frustumCulled = false;
            const makeMat = (src: THREE.Material) => {
              const cm = (src as THREE.MeshStandardMaterial).isMeshStandardMaterial
                ? (src.clone() as THREE.MeshStandardMaterial)
                : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.08 });
              cm.color.setHex(0xffffff);
              if (cm.emissiveMap) {
                cm.emissive.setHex(0xe9d5ff);
                cm.emissiveIntensity = 1.65;
              }
              mats.push(cm);
              return cm;
            };
            if (Array.isArray(mesh.material)) {
              mesh.material = mesh.material.map((m) => makeMat(m));
            } else if (mesh.material) {
              mesh.material = makeMat(mesh.material);
            }
          }
        });
        applyWorldStyle(clone, 'blue');

        if (spec.clip) {
          const pm = new THREE.AnimationMixer(clone);
          const act = pm.clipAction(spec.clip);
          act.play();
          pm.update(spec.clip.duration * spec.phase);
          mixers.push(pm);
        }

        clones.push(clone);
        holder.add(clone);
        wrapper.add(holder);
        wrapper.position.set(spec.x, spec.y, spec.z);
        wrapper.rotation.set(0.06, spec.rotY, 0);
        scene.add(wrapper);
      }

      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
      camera.position.set(0, 0.16, 2.55);
      camera.lookAt(0, 0.04, 0);

      renderer.render(scene, camera);

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.72);
      bg.addColorStop(0, '#3b1d5e');
      bg.addColorStop(0.52, '#1e1333');
      bg.addColorStop(1, '#0b0916');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.50, 8, w * 0.5, h * 0.50, 82);
      glow.addColorStop(0, 'rgba(192, 132, 252, 0.34)');
      glow.addColorStop(0.55, 'rgba(139, 92, 246, 0.14)');
      glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.drawImage(glCanvas, 0, 0, w, h);

      const vig = ctx.createLinearGradient(0, h * 0.72, 0, h);
      vig.addColorStop(0, 'rgba(11, 9, 22, 0)');
      vig.addColorStop(1, 'rgba(11, 9, 22, 0.68)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.72, w, h);

      const dataUrl = out.toDataURL('image/png');

      for (let i = 0; i < mixers.length; i++) {
        mixers[i].stopAllAction();
        mixers[i].uncacheRoot(clones[i]);
      }
      for (const m of mats) m.dispose();
      lighting.dispose();
      renderer.dispose();
      const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
      const lose = gl?.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      return dataUrl;
    } catch (err) {
      console.warn('[ClassicSkeleton3D] Portrait render failed:', err);
      return null;
    }
  }

  private _collectStoneGolemBones(clone: THREE.Object3D): StoneGolemBoneRig {
    clone.updateMatrixWorld(true);
    const rootWorldQ = new THREE.Quaternion();
    clone.getWorldQuaternion(rootWorldQ);
    const invRootQ = rootWorldQ.clone().invert();

    const boneSet = new Set<THREE.Bone>();
    clone.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        const sm = obj as THREE.SkinnedMesh;
        if (sm.skeleton && Array.isArray(sm.skeleton.bones)) {
          for (const b of sm.skeleton.bones) {
            if (b) boneSet.add(b);
          }
        }
      }
      if ((obj as THREE.Bone).isBone) {
        boneSet.add(obj as THREE.Bone);
      }
    });
    const bones = Array.from(boneSet);

    const makeHandle = (targetName: string): StoneGolemBoneHandle | null => {
      const bone = findRigifyBoneByNameOrPrefix(bones, targetName);
      if (!bone) return null;
      const boneWorldQ = new THREE.Quaternion();
      bone.getWorldQuaternion(boneWorldQ);
      const boneModelQ = invRootQ.clone().multiply(boneWorldQ);
      const invBoneModelQ = boneModelQ.clone().invert();
      return {
        bone,
        restRotation: bone.quaternion.clone(),
        restPosition: bone.position.clone(),
        restScale: bone.scale.clone(),
        localAxisX: new THREE.Vector3(1, 0, 0).applyQuaternion(invBoneModelQ).normalize(),
        localAxisY: new THREE.Vector3(0, 1, 0).applyQuaternion(invBoneModelQ).normalize(),
        localAxisZ: new THREE.Vector3(0, 0, 1).applyQuaternion(invBoneModelQ).normalize(),
        curPitchX: 0,
        curYawY: 0,
        curRollZ: 0
      };
    };

    return {
      thighL: makeHandle(RIGIFY_STONE_GOLEM_BONES.thighL),
      shinL: makeHandle(RIGIFY_STONE_GOLEM_BONES.shinL),
      thighR: makeHandle(RIGIFY_STONE_GOLEM_BONES.thighR),
      shinR: makeHandle(RIGIFY_STONE_GOLEM_BONES.shinR),
      shoulderL: makeHandle(RIGIFY_STONE_GOLEM_BONES.shoulderL),
      upperArmL: makeHandle(RIGIFY_STONE_GOLEM_BONES.upperArmL),
      forearmL: makeHandle(RIGIFY_STONE_GOLEM_BONES.forearmL),
      handL: makeHandle(RIGIFY_STONE_GOLEM_BONES.handL),
      shoulderR: makeHandle(RIGIFY_STONE_GOLEM_BONES.shoulderR),
      upperArmR: makeHandle(RIGIFY_STONE_GOLEM_BONES.upperArmR),
      forearmR: makeHandle(RIGIFY_STONE_GOLEM_BONES.forearmR),
      handR: makeHandle(RIGIFY_STONE_GOLEM_BONES.handR),
      spine001: makeHandle(RIGIFY_STONE_GOLEM_BONES.spine001),
      spine002: makeHandle(RIGIFY_STONE_GOLEM_BONES.spine002),
      neck: makeHandle(RIGIFY_STONE_GOLEM_BONES.neck),
      head: makeHandle(RIGIFY_STONE_GOLEM_BONES.head),
      defNeckLower: makeHandle('DEF-spine.004_97'),
      orgNeckLower: makeHandle('ORG-spine.004_202'),
      defNeckUpper: makeHandle('DEF-spine.005_96'),
      orgNeckUpper: makeHandle('ORG-spine.005_201'),
      defHead: makeHandle('DEF-spine.006_95'),
      orgHead: makeHandle('ORG-spine.006_200')
    };
  }

  private _createStoneGolemClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    if (!this.stoneGolemTemplate) return null;
    const root = new THREE.Group();
    const rig = new THREE.Group();
    const modelHolder = new THREE.Group();
    modelHolder.scale.setScalar(this.stoneGolemNorm.scale);

    const clone = SkeletonUtils.clone(this.stoneGolemTemplate);
    clone.position.set(
      this.stoneGolemNorm.offsetX,
      this.stoneGolemNorm.offsetY,
      this.stoneGolemNorm.offsetZ
    );
    modelHolder.add(clone);

    const isRed = team === 'red';
    const baseTeamColor = new THREE.Color(isRed ? RED_VEIN_COLOR : BLUE_VEIN_COLOR);
    const materials: THREE.MeshStandardMaterial[] = [];

    const cloneMat = (src: THREE.Material): THREE.MeshStandardMaterial => {
      const mat = (src as THREE.MeshStandardMaterial).isMeshStandardMaterial
        ? (src.clone() as THREE.MeshStandardMaterial)
        : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0.2 });
      // golemtanque.glb baseColor PNG stores grayscale in alpha (alpha < 0.5 on 99.9% of stone!),
      // so force alphaTest = 0 & transparent = false & DoubleSide to render 100% solid rock
      mat.visible = true;
      mat.transparent = false;
      mat.depthWrite = true;
      mat.alphaTest = 0;
      mat.opacity = 1;
      mat.side = THREE.DoubleSide;
      mat.metalness = 0.2;
      mat.roughness = 0.65;
      if (isRed) {
        mat.color.setRGB(2.0, 1.15, 1.15);
      } else {
        mat.color.setRGB(1.85, 1.9, 2.0);
      }
      const baseEmissiveHex = isRed ? 0xff3b2f : 0x7dd3fc;
      const baseEmissiveIntensity = mat.emissiveMap ? (isRed ? 2.4 : 2.0) : 0;
      mat.emissive.setHex(baseEmissiveHex);
      mat.emissiveIntensity = baseEmissiveIntensity;
      mat.needsUpdate = true;
      mat.userData = {
        ...(mat.userData || {}),
        baseEmissiveHex,
        baseEmissiveIntensity
      };
      materials.push(mat);
      return mat;
    };

    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      const skinned = obj as THREE.SkinnedMesh;
      if (mesh.isMesh || skinned.isSkinnedMesh) {
        mesh.visible = true;
        mesh.frustumCulled = false;
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = false;
        mesh.renderOrder = 10;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => cloneMat(m));
        } else if (mesh.material) {
          mesh.material = cloneMat(mesh.material);
        }
      }
    });

    const stoneGolemRig = this._collectStoneGolemBones(clone);

    rig.add(modelHolder);
    root.add(rig);
    applyWorldStyle(clone, team);

    return {
      modelKind: 'stone_golem',
      root,
      rig,
      model: clone,
      materials,
      outlineMaterials: [],
      uniformsList: [],
      runicUniformsList: [],
      swipeTrailMesh: null,
      swipeTrailMat: null,
      swipeTrailUniforms: null,
      mixer: null,
      walkAction: null,
      idleAction: null,
      attackAction: null,
      activeAnimState: 'walk',
      animSpeedJitter: 0.96 + Math.random() * 0.08,
      walkWeight: 1,
      attackBlend: 0,
      bones: { spines: [], shoulders: [], upperArms: [], forearms: [] },
      runicBones: null,
      zombieArms: null,
      fungusArms: null,
      stoneGolemRig,
      yaw: team === 'blue' ? Math.PI : 0,
      team,
      isGolemite: false,
      baseTeamColor,
      landedTimer: 0,
      wasLanded: true,
      flashRemainingMs: 0,
      lastInputFlashMs: 0,
      punchSide: 1,
      prevAttackProgress: -1,
      curRigPitchX: 0,
      curRigYawY: 0,
      curRigRollZ: 0,
      curRigBobY: 0,
      curRigLungeZ: 0,
      walkTime: Math.random() * Math.PI * 2,
      curSx: 1,
      curSy: 1,
      curSz: 1,
      gravelTimer: 0.15 + Math.random() * 0.10,
      gravelImpactFired: false,
      lastFootHalfStep: undefined,
      punchFlashTimer: 0
    };
  }

  private _updateStoneGolemUnitAnimation(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number
  ): { rigPitchX: number; rigYawY: number; rigBobY: number; rigLungeZ: number } {
    if (u.frozen) {
      return {
        rigPitchX: entry.curRigPitchX,
        rigYawY: entry.curRigYawY,
        rigBobY: entry.curRigBobY,
        rigLungeZ: entry.curRigLungeZ
      };
    }

    const { animTimeScaleMult } = computeUnitSpellModifiers({
      frozen: u.frozen,
      raged: u.raged,
      poisoned: u.poisoned,
      chilled: u.chilled
    });
    const isAttacking = u.attackProgress >= 0 && !u.stunned;
    const isWalking = u.isMoving && u.dropLanded && !isAttacking && !u.stunned;

    // Track alternating punch hand (1 = Left hook, -1 = Right hook)
    if (u.attackHand === 1 || u.attackHand === -1) {
      entry.punchSide = u.attackHand;
    } else if (isAttacking && (entry.prevAttackProgress < 0 || u.attackProgress < entry.prevAttackProgress - 0.3)) {
      entry.punchSide = entry.punchSide === 1 ? -1 : 1;
    }
    entry.prevAttackProgress = u.attackProgress;
    const hand: 1 | -1 = entry.punchSide;

    // Continuous heavy breathing clock even while walking/idle/waiting
    entry.walkTime += dt * animTimeScaleMult;
    const breath = Math.sin(entry.walkTime * 1.85);
    const microSway = Math.sin(entry.walkTime * 0.92 + u.id * 1.7);

    // Relative target look angle for organic neck/head tracking
    const tdx = u.targetDx || 0;
    const tdy = u.targetDy || 0;
    const hasTargetVec = Math.hypot(tdx, tdy) > 1.0;
    const rawLookYaw = hasTargetVec
      ? Math.max(-0.34, Math.min(0.34, wrapAngleDelta(Math.atan2(tdx, tdy) - entry.yaw)))
      : microSway * 0.14;

    let tgtThighL = 0;
    let tgtShinL = 0;
    let tgtThighR = 0;
    let tgtShinR = 0;

    let tgtShoulderL = 0;
    let tgtShoulderLYaw = 0;
    let tgtShoulderLRoll = 0;
    let tgtUpperArmL = 0.04;
    let tgtUpperArmLYaw = 0;
    let tgtUpperArmLRoll = 0.03;
    let tgtForearmL = -0.22;
    let tgtForearmLYaw = 0;
    let tgtHandL = -0.10;

    let tgtShoulderR = 0;
    let tgtShoulderRYaw = 0;
    let tgtShoulderRRoll = 0;
    let tgtUpperArmR = 0.04;
    let tgtUpperArmRYaw = 0;
    let tgtUpperArmRRoll = -0.03;
    let tgtForearmR = -0.22;
    let tgtForearmRYaw = 0;
    let tgtHandR = -0.10;

    let tgtSpine001 = 0;
    let tgtSpine001Yaw = 0;
    let tgtSpine001Roll = 0;
    let tgtSpine002 = 0;
    let tgtSpine002Yaw = 0;
    let tgtSpine002Roll = 0;

    let tgtNeckPitch = breath * 0.025;
    let tgtNeckYaw = rawLookYaw * 0.42;
    let tgtHeadPitch = 0.03 + breath * 0.035;
    let tgtHeadYaw = rawLookYaw * 0.58;
    let tgtHeadRoll = microSway * 0.03;

    let tgtRigPitchX = 0;
    let tgtRigYawY = 0;
    let tgtRigBobY = 0;
    let tgtRigLungeZ = 0;
    let boneRate = 12;

    if (isAttacking) {
      const p = Math.max(0, Math.min(1, u.attackProgress));

      // Compute active-side vs balance-side targets first, then map by hand (+1 Left, -1 Right)
      // All punch poses keep elbow and fist strictly below shoulder level (never lifting into the sky)
      let actShoulderPitch = 0;
      let actShoulderYaw = 0;
      let actShoulderRoll = 0;
      let actUpperPitch = 0.04;
      let actUpperYaw = 0;
      let actUpperRoll = 0.03;
      let actForearmPitch = -0.22;
      let actForearmYaw = 0;
      let actHandPitch = -0.10;

      let offShoulderPitch = 0;
      let offShoulderYaw = 0;
      let offShoulderRoll = 0;
      let offUpperPitch = 0.04;
      let offUpperYaw = 0;
      let offUpperRoll = -0.03;
      let offForearmPitch = -0.22;
      let offHandPitch = -0.10;

      if (p < 0.45) {
        // 1. Wind-up (first 45%): coil torso slightly back; pull fist back at chest/hip height
        const t = p / 0.45;
        const e = t * t * (3 - 2 * t);

        tgtSpine001 = -0.06 * e;
        tgtSpine001Yaw = 0.24 * hand * e;
        tgtSpine001Roll = -0.05 * hand * e;
        tgtSpine002 = -0.05 * e;
        tgtSpine002Yaw = 0.28 * hand * e;
        tgtSpine002Roll = -0.04 * hand * e;

        actShoulderPitch = 0.08 * e;
        actShoulderYaw = 0.22 * hand * e;
        actShoulderRoll = -0.06 * hand * e;

        actUpperPitch = THREE.MathUtils.lerp(0.04, 0.48, e);
        actUpperRoll = THREE.MathUtils.lerp(0.03, 0.14, e) * hand;
        actUpperYaw = 0.14 * hand * e;
        actForearmPitch = THREE.MathUtils.lerp(-0.22, -0.78, e);
        actForearmYaw = -0.08 * hand * e;
        actHandPitch = THREE.MathUtils.lerp(-0.10, -0.20, e);

        // Balance arm stays low and tucked near chest
        offShoulderPitch = 0.02 * e;
        offShoulderYaw = -0.12 * hand * e;
        offUpperPitch = THREE.MathUtils.lerp(0.04, -0.14, e);
        offUpperRoll = THREE.MathUtils.lerp(-0.03, -0.06, e) * hand;
        offForearmPitch = THREE.MathUtils.lerp(-0.22, -0.48, e);
        offHandPitch = -0.12;

        tgtThighL = -0.16 * hand * e;
        tgtThighR = 0.16 * hand * e;
        tgtShinL = 0.18 * e;
        tgtShinR = 0.18 * e;

        tgtRigBobY = -0.025 * e;
        tgtRigLungeZ = -0.05 * e;
        tgtRigYawY = 0.14 * hand * e;
        tgtNeckYaw = rawLookYaw * 0.4 - 0.16 * hand * e;
        tgtHeadYaw = rawLookYaw * 0.6 - 0.22 * hand * e;
        tgtHeadPitch = 0.05 * e;
        boneRate = 12;
      } else if (p < 0.75) {
        // 2. Downward diagonal strike (0.45 -> 0.75, peak impact at p = 0.70):
        // Punch drives forward and diagonally downward toward enemy/ground height; upper torso leans forward
        const uImpact = p < 0.70 ? (p - 0.45) / 0.25 : 1.0;
        const followHold = p >= 0.70 ? (p - 0.70) / 0.05 : 0;
        const strike = 1 - Math.pow(1 - uImpact, 3);
        const rebound = 1 - 0.04 * followHold;
        const s = strike * rebound;

        tgtSpine001 = THREE.MathUtils.lerp(-0.06, 0.18, s);
        tgtSpine001Yaw = THREE.MathUtils.lerp(0.24, -0.32, s) * hand;
        tgtSpine001Roll = THREE.MathUtils.lerp(-0.05, 0.08, s) * hand;
        tgtSpine002 = THREE.MathUtils.lerp(-0.05, 0.28, s);
        tgtSpine002Yaw = THREE.MathUtils.lerp(0.28, -0.38, s) * hand;
        tgtSpine002Roll = THREE.MathUtils.lerp(-0.04, 0.07, s) * hand;

        actShoulderPitch = THREE.MathUtils.lerp(0.08, 0.14, s);
        actShoulderYaw = THREE.MathUtils.lerp(0.22, -0.28, s) * hand;
        actShoulderRoll = THREE.MathUtils.lerp(-0.06, -0.14, s) * hand;

        actUpperPitch = THREE.MathUtils.lerp(0.48, -0.74, s);
        actUpperRoll = THREE.MathUtils.lerp(0.14, -0.46, s) * hand;
        actUpperYaw = THREE.MathUtils.lerp(0.14, -0.24, s) * hand;
        actForearmPitch = THREE.MathUtils.lerp(-0.78, 0.12, s);
        actForearmYaw = THREE.MathUtils.lerp(-0.08, -0.18, s) * hand;
        actHandPitch = THREE.MathUtils.lerp(-0.20, 0.08, s);

        // Balance arm pulls back & low to counterweight the downward smash
        offShoulderPitch = THREE.MathUtils.lerp(0.02, 0.10, s);
        offShoulderYaw = THREE.MathUtils.lerp(-0.12, 0.18, s) * hand;
        offUpperPitch = THREE.MathUtils.lerp(-0.14, 0.34, s);
        offUpperRoll = THREE.MathUtils.lerp(-0.06, -0.05, s) * hand;
        offForearmPitch = THREE.MathUtils.lerp(-0.48, -0.36, s);
        offHandPitch = -0.12;

        tgtThighL = THREE.MathUtils.lerp(-0.16, 0.18, s) * hand;
        tgtThighR = THREE.MathUtils.lerp(0.16, -0.18, s) * hand;
        tgtShinL = THREE.MathUtils.lerp(0.18, 0.28, s);
        tgtShinR = THREE.MathUtils.lerp(0.18, 0.24, s);

        tgtRigBobY = THREE.MathUtils.lerp(-0.025, -0.055, s);
        tgtRigLungeZ = THREE.MathUtils.lerp(-0.05, 0.20, s);
        tgtRigPitchX = 0.09 * s;
        tgtRigYawY = THREE.MathUtils.lerp(0.14, -0.22, s) * hand;

        tgtNeckYaw = rawLookYaw * 0.4 + THREE.MathUtils.lerp(-0.16, 0.20, s) * hand;
        tgtHeadYaw = rawLookYaw * 0.6 + THREE.MathUtils.lerp(-0.22, 0.28, s) * hand;
        tgtHeadPitch = THREE.MathUtils.lerp(0.05, 0.12, s);
        boneRate = 28;
      } else {
        // 3. Recovery (final 25%): return smoothly to heavy guard
        const t = (p - 0.75) / 0.25;
        const k = 1 - t * t * (3 - 2 * t);
        const s = 0.96 * k;

        tgtSpine001 = 0.18 * s;
        tgtSpine001Yaw = -0.32 * hand * s;
        tgtSpine001Roll = 0.08 * hand * s;
        tgtSpine002 = 0.28 * s;
        tgtSpine002Yaw = -0.38 * hand * s;
        tgtSpine002Roll = 0.07 * hand * s;

        actShoulderPitch = 0.14 * s;
        actShoulderYaw = -0.28 * hand * s;
        actShoulderRoll = -0.14 * hand * s;
        actUpperPitch = THREE.MathUtils.lerp(0.04, -0.74, s);
        actUpperRoll = THREE.MathUtils.lerp(0.03, -0.46, s) * hand;
        actUpperYaw = -0.24 * hand * s;
        actForearmPitch = THREE.MathUtils.lerp(-0.22, 0.12, s);
        actForearmYaw = -0.18 * hand * s;
        actHandPitch = THREE.MathUtils.lerp(-0.10, 0.08, s);

        offShoulderPitch = 0.10 * s;
        offShoulderYaw = 0.18 * hand * s;
        offUpperPitch = THREE.MathUtils.lerp(0.04, 0.34, s);
        offUpperRoll = THREE.MathUtils.lerp(-0.03, -0.05, s) * hand;
        offForearmPitch = THREE.MathUtils.lerp(-0.22, -0.36, s);
        offHandPitch = -0.12;

        tgtThighL = 0.18 * hand * s;
        tgtThighR = -0.18 * hand * s;
        tgtShinL = 0.28 * s;
        tgtShinR = 0.24 * s;

        tgtRigBobY = -0.055 * s;
        tgtRigLungeZ = 0.20 * s;
        tgtRigPitchX = 0.09 * s;
        tgtRigYawY = -0.22 * hand * s;

        tgtNeckYaw = rawLookYaw * 0.4 + 0.20 * hand * s;
        tgtHeadYaw = rawLookYaw * 0.6 + 0.28 * hand * s;
        tgtHeadPitch = 0.12 * s;
        boneRate = 10;
      }

      if (hand === 1) {
        tgtShoulderL = actShoulderPitch;
        tgtShoulderLYaw = actShoulderYaw;
        tgtShoulderLRoll = actShoulderRoll;
        tgtUpperArmL = actUpperPitch;
        tgtUpperArmLYaw = actUpperYaw;
        tgtUpperArmLRoll = actUpperRoll;
        tgtForearmL = actForearmPitch;
        tgtForearmLYaw = actForearmYaw;
        tgtHandL = actHandPitch;

        tgtShoulderR = offShoulderPitch;
        tgtShoulderRYaw = offShoulderYaw;
        tgtShoulderRRoll = offShoulderRoll;
        tgtUpperArmR = offUpperPitch;
        tgtUpperArmRYaw = offUpperYaw;
        tgtUpperArmRRoll = offUpperRoll;
        tgtForearmR = offForearmPitch;
        tgtHandR = offHandPitch;
      } else {
        tgtShoulderR = actShoulderPitch;
        tgtShoulderRYaw = actShoulderYaw;
        tgtShoulderRRoll = actShoulderRoll;
        tgtUpperArmR = actUpperPitch;
        tgtUpperArmRYaw = actUpperYaw;
        tgtUpperArmRRoll = actUpperRoll;
        tgtForearmR = actForearmPitch;
        tgtForearmRYaw = actForearmYaw;
        tgtHandR = actHandPitch;

        tgtShoulderL = offShoulderPitch;
        tgtShoulderLYaw = offShoulderYaw;
        tgtShoulderLRoll = offShoulderRoll;
        tgtUpperArmL = offUpperPitch;
        tgtUpperArmLYaw = offUpperYaw;
        tgtUpperArmLRoll = offUpperRoll;
        tgtForearmL = offForearmPitch;
        tgtHandL = offHandPitch;
      }
    } else if (isWalking) {
      // Foot-planted colossal stride strictly synced 1:1 with traveled distance (zero skating)
      const walkPhase = u.walkDist * STONE_GOLEM_STRIDE_MULT;
      const stride = Math.sin(walkPhase);
      const swingL = Math.max(0, Math.cos(walkPhase));
      const swingR = Math.max(0, -Math.cos(walkPhase));
      const heavyArmSwing = Math.sin(walkPhase - 0.35) * 0.16; // <= ±9.2 deg (well under ±12 deg)
      const forearmLag = Math.sin(walkPhase - 0.65);
      const handLag = Math.sin(walkPhase - 0.95);

      // Legs plant straight on heel-strike & bend knee cleanly while swinging forward
      tgtThighL = -stride * 0.46;
      tgtThighR = stride * 0.46;
      tgtShinL = swingL * 0.44 + 0.06;
      tgtShinR = swingR * 0.44 + 0.06;

      // Heavy arms hang at the sides with short, slow weight-dragged sway (never lifting like running)
      tgtShoulderL = heavyArmSwing * 0.25 + breath * 0.02;
      tgtShoulderR = -heavyArmSwing * 0.25 + breath * 0.02;
      tgtShoulderLYaw = -stride * 0.06;
      tgtShoulderRYaw = -stride * 0.06;
      tgtShoulderLRoll = 0.03 + breath * 0.015;
      tgtShoulderRRoll = -0.03 - breath * 0.015;

      tgtUpperArmL = 0.04 + heavyArmSwing;
      tgtUpperArmR = 0.04 - heavyArmSwing;
      tgtUpperArmLRoll = 0.03;
      tgtUpperArmRRoll = -0.03;
      tgtForearmL = -0.22 + forearmLag * 0.09;
      tgtForearmR = -0.22 - forearmLag * 0.09;
      tgtHandL = -0.10 + handLag * 0.08;
      tgtHandR = -0.10 - handLag * 0.08;

      // Heavy lateral torso weight shift (DEF-spine.001_100) + subtle counter-twist & breathing
      tgtSpine001 = 0.08 + Math.abs(stride) * 0.04 + breath * 0.02;
      tgtSpine001Yaw = stride * 0.10;
      tgtSpine001Roll = stride * 0.125;
      tgtSpine002 = 0.05 + breath * 0.02;
      tgtSpine002Yaw = stride * 0.08;
      tgtSpine002Roll = stride * 0.05;

      // Head stabilizes & watches target
      tgtNeckYaw = rawLookYaw * 0.42 - stride * 0.06;
      tgtHeadYaw = rawLookYaw * 0.58 - stride * 0.08;
      tgtHeadPitch = 0.02 + Math.abs(stride) * 0.025 + breath * 0.02;

      tgtRigBobY = Math.abs(stride) * 0.035;
      tgtRigPitchX = 0.035;
      boneRate = 16;
    } else {
      // Idle / waiting: deep chest breathing, heavy hanging arms & target-tracking head
      const armLag = Math.sin(entry.walkTime * 1.85 - 0.45);
      tgtSpine001 = 0.035 + breath * 0.030;
      tgtSpine001Yaw = microSway * 0.032;
      tgtSpine001Roll = microSway * 0.02;
      tgtSpine002 = 0.025 + breath * 0.026;
      tgtSpine002Yaw = microSway * 0.038;

      tgtShoulderL = -0.01 + breath * 0.032;
      tgtShoulderR = -0.01 + breath * 0.032;
      tgtShoulderLRoll = 0.03 + breath * 0.022;
      tgtShoulderRRoll = -0.03 - breath * 0.022;

      tgtUpperArmL = 0.04 + armLag * 0.04 + microSway * 0.02;
      tgtUpperArmR = 0.04 + armLag * 0.04 - microSway * 0.02;
      tgtUpperArmLRoll = 0.03 + breath * 0.02;
      tgtUpperArmRRoll = -0.03 - breath * 0.02;
      tgtForearmL = -0.22 - armLag * 0.04;
      tgtForearmR = -0.22 - armLag * 0.04;
      tgtHandL = -0.10 - armLag * 0.025;
      tgtHandR = -0.10 - armLag * 0.025;

      tgtNeckPitch = 0.02 + breath * 0.03;
      tgtNeckYaw = rawLookYaw * 0.45;
      tgtHeadPitch = 0.04 + breath * 0.035;
      tgtHeadYaw = rawLookYaw * 0.62;
      tgtHeadRoll = microSway * 0.035;

      tgtRigBobY = breath * 0.01;
      boneRate = 8;
    }

    const alpha = Math.min(1, Math.max(0.01, dt * boneRate));
    const applyBone = (
      h: StoneGolemBoneHandle | null | undefined,
      targetPitchX: number,
      targetYawY = 0,
      targetRollZ = 0
    ) => {
      if (!h) return;
      h.curPitchX = THREE.MathUtils.lerp(h.curPitchX, targetPitchX, alpha);
      h.curYawY = THREE.MathUtils.lerp(h.curYawY, targetYawY, alpha);
      h.curRollZ = THREE.MathUtils.lerp(h.curRollZ, targetRollZ, alpha);
      h.bone.quaternion
        .copy(h.restRotation)
        .multiply(_qDeltaX.setFromAxisAngle(h.localAxisX, h.curPitchX));
      if (Math.abs(h.curYawY) > 1e-4) {
        h.bone.quaternion.multiply(_qRunicY.setFromAxisAngle(h.localAxisY, h.curYawY));
      }
      if (Math.abs(h.curRollZ) > 1e-4) {
        h.bone.quaternion.multiply(_qDeltaZ.setFromAxisAngle(h.localAxisZ, h.curRollZ));
      }
    };

    const rig = entry.stoneGolemRig;
    if (rig) {
      applyBone(rig.thighL, tgtThighL);
      applyBone(rig.shinL, tgtShinL);
      applyBone(rig.thighR, tgtThighR);
      applyBone(rig.shinR, tgtShinR);
      applyBone(rig.shoulderL, tgtShoulderL, tgtShoulderLYaw, tgtShoulderLRoll);
      applyBone(rig.upperArmL, tgtUpperArmL, tgtUpperArmLYaw, tgtUpperArmLRoll);
      applyBone(rig.forearmL, tgtForearmL, tgtForearmLYaw);
      applyBone(rig.handL, tgtHandL);
      applyBone(rig.shoulderR, tgtShoulderR, tgtShoulderRYaw, tgtShoulderRRoll);
      applyBone(rig.upperArmR, tgtUpperArmR, tgtUpperArmRYaw, tgtUpperArmRRoll);
      applyBone(rig.forearmR, tgtForearmR, tgtForearmRYaw);
      applyBone(rig.handR, tgtHandR);
      applyBone(rig.spine001, tgtSpine001, tgtSpine001Yaw, tgtSpine001Roll);
      applyBone(rig.spine002, tgtSpine002, tgtSpine002Yaw, tgtSpine002Roll);

      // Subtle continuous chest expansion & vertical lift on DEF-spine.002_99
      if (rig.spine002) {
        const chestExpand = isAttacking ? 0.014 : (isWalking ? 0.018 : 0.028);
        const chestLift = (breath * 0.5 + 0.5) * (isWalking ? 0.008 : 0.014);
        rig.spine002.bone.position.set(
          rig.spine002.restPosition.x,
          rig.spine002.restPosition.y + chestLift,
          rig.spine002.restPosition.z
        );
        rig.spine002.bone.scale.set(
          rig.spine002.restScale.x * (1 + breath * chestExpand),
          rig.spine002.restScale.y,
          rig.spine002.restScale.z * (1 + breath * chestExpand * 1.15)
        );
      }

      // Neck & head controls + paired deforming DEF/ORG bones (keeps skull, glowing eyes & jaw together)
      applyBone(rig.neck, tgtNeckPitch, tgtNeckYaw);
      applyBone(rig.defNeckLower, tgtNeckPitch * 0.55, tgtNeckYaw * 0.55);
      applyBone(rig.orgNeckLower, tgtNeckPitch * 0.55, tgtNeckYaw * 0.55);
      applyBone(rig.defNeckUpper, tgtNeckPitch * 0.45, tgtNeckYaw * 0.45);
      applyBone(rig.orgNeckUpper, tgtNeckPitch * 0.45, tgtNeckYaw * 0.45);

      applyBone(rig.head, tgtHeadPitch, tgtHeadYaw, tgtHeadRoll);
      applyBone(rig.defHead, tgtHeadPitch, tgtHeadYaw, tgtHeadRoll);
      applyBone(rig.orgHead, tgtHeadPitch, tgtHeadYaw, tgtHeadRoll);
    }

    entry.curRigPitchX = THREE.MathUtils.lerp(entry.curRigPitchX, tgtRigPitchX, alpha);
    entry.curRigYawY = THREE.MathUtils.lerp(entry.curRigYawY, tgtRigYawY, alpha);
    entry.curRigBobY = THREE.MathUtils.lerp(entry.curRigBobY, tgtRigBobY, alpha);
    entry.curRigLungeZ = THREE.MathUtils.lerp(entry.curRigLungeZ, tgtRigLungeZ, alpha);

    return {
      rigPitchX: entry.curRigPitchX,
      rigYawY: entry.curRigYawY,
      rigBobY: entry.curRigBobY,
      rigLungeZ: entry.curRigLungeZ
    };
  }

  private _renderStoneGolemCardPortrait(): string | null {
    if (!this.stoneGolemTemplate) return null;
    try {
      const w = 200;
      const h = 240;
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;

      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const lighting = WorldLighting.configurePortraitLighting(scene, renderer);

      const mats: THREE.MeshStandardMaterial[] = [];
      const unitScale = 1.16 / Math.max(1e-4, this.stoneGolemRawHeight);

      const wrapper = new THREE.Group();
      const holder = new THREE.Group();
      holder.scale.setScalar(unitScale);

      const clone = SkeletonUtils.clone(this.stoneGolemTemplate);
      clone.position.set(
        this.stoneGolemNorm.offsetX,
        this.stoneGolemNorm.offsetY,
        this.stoneGolemNorm.offsetZ
      );
      clone.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        const skinned = obj as THREE.SkinnedMesh;
        if (mesh.isMesh || skinned.isSkinnedMesh) {
          mesh.visible = true;
          mesh.frustumCulled = false;
          const makeMat = (src: THREE.Material) => {
            const cm = (src as THREE.MeshStandardMaterial).isMeshStandardMaterial
              ? (src.clone() as THREE.MeshStandardMaterial)
              : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0.2 });
            cm.visible = true;
            cm.transparent = false;
            cm.depthWrite = true;
            cm.alphaTest = 0;
            cm.opacity = 1;
            cm.side = THREE.DoubleSide;
            cm.metalness = 0.2;
            cm.roughness = 0.65;
            cm.color.setRGB(1.85, 1.9, 2.0);
            if (cm.emissiveMap) {
              cm.emissive.setHex(0x7dd3fc);
              cm.emissiveIntensity = 2.0;
            }
            cm.needsUpdate = true;
            mats.push(cm);
            return cm;
          };
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => makeMat(m));
          } else if (mesh.material) {
            mesh.material = makeMat(mesh.material);
          }
        }
      });
      applyWorldStyle(clone, 'blue');

      // Slight heroic combat hunch & raised fists for the portrait
      const portraitRig = this._collectStoneGolemBones(clone);
      const poseBone = (h: StoneGolemBoneHandle | null, pitch: number) => {
        if (!h) return;
        h.bone.quaternion.copy(h.restRotation).multiply(_qDeltaX.setFromAxisAngle(h.localAxisX, pitch));
      };
      poseBone(portraitRig.upperArmL, -0.45);
      poseBone(portraitRig.forearmL, -0.55);
      poseBone(portraitRig.upperArmR, -0.35);
      poseBone(portraitRig.forearmR, -0.65);
      poseBone(portraitRig.spine001, 0.12);

      holder.add(clone);
      wrapper.add(holder);
      wrapper.position.set(0, -0.56, 0.04);
      wrapper.rotation.set(0.06, -0.24, 0);
      scene.add(wrapper);

      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
      camera.position.set(0, 0.14, 3.25);
      camera.lookAt(0, 0.04, 0);

      renderer.render(scene, camera);

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.72);
      bg.addColorStop(0, '#3b1d5e');
      bg.addColorStop(0.52, '#1e1b3a');
      bg.addColorStop(1, '#090b14');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.50, 8, w * 0.5, h * 0.50, 84);
      glow.addColorStop(0, 'rgba(192, 132, 252, 0.34)');
      glow.addColorStop(0.55, 'rgba(56, 189, 248, 0.16)');
      glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.drawImage(glCanvas, 0, 0, w, h);

      const vig = ctx.createLinearGradient(0, h * 0.72, 0, h);
      vig.addColorStop(0, 'rgba(9, 11, 20, 0)');
      vig.addColorStop(1, 'rgba(9, 11, 20, 0.70)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.72, w, h);

      const dataUrl = out.toDataURL('image/png');

      for (const m of mats) m.dispose();
      lighting.dispose();
      renderer.dispose();
      const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
      const lose = gl?.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      return dataUrl;
    } catch (err) {
      console.error('[StoneGolem3D] Portrait render failed:', err);
      return null;
    }
  }

  /**
   * Instantiates an independent Caballero Real (`caballero_opt.glb`) unit normalized strictly by Box3
   * with a robust Clash Royale-style chubby silhouette (`normScale * 1.65, normScale * 1.05, normScale * 1.65`),
   * leaving internal bone scales untouched at (1,1,1) and using vibrant MeshToonMaterial colors.
   */
  private _createFireDemonClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    const entry = this._createKayKitClone('skeleton_warrior', team);
    if (!entry) return null;
    entry.modelKind = 'fire_demon';

    const equip = attachFireDemonEquipment(entry.model, team, {
      castShadow: !this.isSoftwareGl
    });
    for (const m of equip.materials) {
      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        entry.materials.push(m as THREE.MeshStandardMaterial);
      }
    }
    if (!entry.customGeometries) entry.customGeometries = [];
    entry.customGeometries.push(...equip.geometries);
    entry.weaponObject = equip.rightWeaponObject;
    entry.rightHandBone = equip.rightHandBone || entry.rightHandBone;
    entry.rogueArms = equip.demonArms;
    entry.fireDemonFx = equip.fxHandles;
    entry.rig.scale.multiplyScalar(1.24);
    entry.baseTeamColor.setHex(0xff4d00);
    return entry;
  }

  private _createRockGolemClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    const entry = this._createKayKitClone('skeleton_warrior', team);
    if (!entry) return null;
    entry.modelKind = 'rock_golem';

    const equip = attachRockGolemEquipment(entry.model, team, {
      castShadow: !this.isSoftwareGl
    });
    for (const m of equip.materials) {
      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        entry.materials.push(m as THREE.MeshStandardMaterial);
      }
    }
    if (!entry.customGeometries) entry.customGeometries = [];
    entry.customGeometries.push(...equip.geometries);
    entry.weaponObject = equip.rightWeaponObject;
    entry.rightHandBone = equip.rightHandBone || entry.rightHandBone;
    entry.rogueArms = equip.golemArms;
    entry.rockGolemFx = equip.fxHandles;
    // Hold grounded combat legs during attack while computeRockGolemAttackPose drives torso/arms/hammer slam
    entry.attackAction = entry.idleAction || entry.walkAction;
    entry.rig.scale.multiplyScalar(1.42);
    entry.baseTeamColor.setHex(team === 'blue' ? 0x38bdf8 : 0xf87171);
    return entry;
  }

  private _createValkyrieClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    const entry = this._createKayKitClone('skeleton_warrior', team, { skipDefaultWeapons: true });
    if (!entry) return null;
    entry.modelKind = 'valkyrie';

    const equip = attachValkyrieEquipment(entry.model, team, {
      castShadow: !this.isSoftwareGl
    });
    for (const m of equip.materials) {
      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        entry.materials.push(m as THREE.MeshStandardMaterial);
      }
    }
    if (!entry.customGeometries) entry.customGeometries = [];
    entry.customGeometries.push(...equip.geometries);
    entry.weaponObject = equip.rightWeaponObject;
    entry.rightHandBone = equip.rightHandBone || entry.rightHandBone;
    entry.rogueArms = equip.valkyrieArms;
    entry.valkyrieFx = equip.fxHandles;
    entry.rig.add(equip.fxHandles.spinTrailGroup);
    // Steady grounded legs during custom 360° Giro de Hacha spin
    entry.attackAction = entry.idleAction || entry.walkAction;
    // Calibrate world height to ~0.435 (heroic Clash warrior stature, larger than Guardián 0.38 & Minion 0.27)
    entry.rig.scale.multiplyScalar(1.62);
    entry.baseTeamColor.setHex(team === 'blue' ? 0x38bdf8 : 0xf43f5e);
    return entry;
  }

  private _createElixirMinerClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    // Independent clone of Guerrero Arcano (skeleton_mage) transformed into Druida de Elixir
    const entry = this._createKayKitClone('skeleton_mage', team);
    if (!entry) return null;
    entry.modelKind = 'elixir_miner';

    const equip = attachDruidOfElixirEquipment(entry.model, team, {
      castShadow: !this.isSoftwareGl,
      staffObject: entry.weaponObject
    });
    for (const m of equip.materials) {
      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        entry.materials.push(m as THREE.MeshStandardMaterial);
      }
    }
    if (!entry.customGeometries) entry.customGeometries = [];
    entry.customGeometries.push(...equip.geometries);
    entry.weaponObject = equip.rightWeaponObject;
    entry.rightHandBone = equip.rightHandBone || entry.rightHandBone;
    entry.rogueArms = equip.druidArms;
    entry.druidFx = equip.fxHandles;
    entry.rig.scale.multiplyScalar(1.08);
    entry.baseTeamColor.setHex(0x16a34a);
    return entry;
  }

  private _createNecromancerClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    const entry = this._createKayKitClone('skeleton_mage', team);
    if (!entry) return null;
    entry.modelKind = 'necromancer';

    const equip = attachNecromancerEquipment(entry.model, team, {
      castShadow: !this.isSoftwareGl,
      staffObject: entry.weaponObject
    });
    for (const m of equip.materials) {
      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        entry.materials.push(m as THREE.MeshStandardMaterial);
      }
    }
    if (!entry.customGeometries) entry.customGeometries = [];
    entry.customGeometries.push(...equip.geometries);
    entry.rogueArms = equip.necroArms;
    entry.royalAuraMats = [{ mat: equip.crystalAuraMat, baseOpacity: 0.28 }];
    entry.rig.scale.multiplyScalar(1.10);
    entry.baseTeamColor.setHex(0x9333ea);
    return entry;
  }

  private _createRoyalKnightClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    if (!this.royalKnightTemplate) return null;
    const root = new THREE.Group();
    const rig = new THREE.Group();
    const modelHolder = new THREE.Group();
    const scaleBase = this.royalKnightNorm.scale;
    modelHolder.scale.set(scaleBase * 1.65, scaleBase * 1.05, scaleBase * 1.65);

    const clone = SkeletonUtils.clone(this.royalKnightTemplate);
    clone.position.set(
      this.royalKnightNorm.offsetX,
      this.royalKnightNorm.offsetY,
      this.royalKnightNorm.offsetZ
    );
    modelHolder.add(clone);

    const isRed = team === 'red';
    const baseTeamColor = new THREE.Color(isRed ? 0xef4444 : 0x3b82f6);
    const materials: UnitMeshMaterial[] = [];
    let meshMatIdx = 0;

    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      const skinned = obj as THREE.SkinnedMesh;
      if (mesh.isMesh || skinned.isSkinnedMesh) {
        mesh.visible = true;
        mesh.frustumCulled = false;
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = false;
        mesh.renderOrder = 10;

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            const tm = this._toRoyalKnightMaterial(m, team, meshMatIdx++);
            materials.push(tm);
            return tm;
          });
        } else if (mesh.material) {
          const tm = this._toRoyalKnightMaterial(mesh.material, team, meshMatIdx++);
          materials.push(tm);
          mesh.material = tm;
        }
      }
    });

    const mixer = new THREE.AnimationMixer(clone);
    let idleAction: THREE.AnimationAction | null = null;
    let walkAction: THREE.AnimationAction | null = null;
    let attackAction: THREE.AnimationAction | null = null;

    if (this.royalKnightIdleClip) {
      idleAction = mixer.clipAction(this.royalKnightIdleClip);
      idleAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (this.royalKnightWalkClip) {
      walkAction =
        this.royalKnightWalkClip === this.royalKnightIdleClip && idleAction
          ? idleAction
          : mixer.clipAction(this.royalKnightWalkClip);
      walkAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (this.royalKnightAttackClip) {
      attackAction =
        this.royalKnightAttackClip === this.royalKnightWalkClip && walkAction
          ? walkAction
          : this.royalKnightAttackClip === this.royalKnightIdleClip && idleAction
            ? idleAction
            : mixer.clipAction(this.royalKnightAttackClip);
      attackAction.setLoop(THREE.LoopRepeat, Infinity);
    }

    const animSpeedJitter = 0.95 + Math.random() * 0.1;
    const initialAction = walkAction || idleAction;
    const initialState: 'idle' | 'walk' = walkAction ? 'walk' : 'idle';
    if (initialAction) {
      const clipDur = Math.max(0.1, initialAction.getClip().duration);
      initialAction.enabled = true;
      initialAction.setEffectiveWeight(1);
      initialAction.timeScale = (initialState === 'walk' ? 1.05 : 1.0) * animSpeedJitter;
      initialAction.play();
      initialAction.time = Math.random() * clipDur;
      mixer.update(0);
    }

    rig.add(modelHolder);

    // Crisp ground contact shadow & outline ring under Caballero's boots for sharp arena contrast
    const knightShadowMat = new THREE.MeshBasicMaterial({
      color: 0x050814,
      transparent: true,
      opacity: 0.46,
      depthWrite: false
    });
    knightShadowMat.userData = { isRoyalShadowDisc: true };
    knightShadowMat.visible = !worldStyleConfig.enabled || !worldStyleConfig.contactShadowsEnabled;
    const knightShadowDisc = new THREE.Mesh(this.spellZoneDiscGeo, knightShadowMat);
    knightShadowDisc.rotation.x = -Math.PI / 2;
    knightShadowDisc.position.set(0, 0.015, 0);
    knightShadowDisc.scale.setScalar(0.24);
    knightShadowDisc.renderOrder = 2;

    const knightRimMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.78,
      depthWrite: false
    });
    const knightRimRing = new THREE.Mesh(this.juiceRingGeo, knightRimMat);
    knightRimRing.rotation.x = -Math.PI / 2;
    knightRimRing.position.set(0, 0.018, 0);
    knightRimRing.scale.setScalar(0.25);
    knightRimRing.renderOrder = 3;

    rig.add(knightShadowDisc, knightRimRing);
    root.add(rig);
    applyWorldStyle(clone, team);

    return {
      modelKind: 'royal_knight',
      root,
      rig,
      model: clone,
      materials,
      outlineMaterials: [knightShadowMat, knightRimMat],
      uniformsList: [],
      runicUniformsList: [],
      swipeTrailMesh: null,
      swipeTrailMat: null,
      swipeTrailUniforms: null,
      mixer,
      walkAction,
      idleAction,
      attackAction,
      activeAnimState: initialState,
      animSpeedJitter,
      walkWeight: 1,
      attackBlend: 0,
      bones: { spines: [], shoulders: [], upperArms: [], forearms: [] },
      runicBones: null,
      zombieArms: null,
      fungusArms: null,
      yaw: team === 'blue' ? Math.PI : 0,
      team,
      isGolemite: false,
      baseTeamColor,
      landedTimer: 0,
      wasLanded: true,
      flashRemainingMs: 0,
      lastInputFlashMs: 0,
      punchSide: 1,
      prevAttackProgress: -1,
      curRigPitchX: 0,
      curRigYawY: 0,
      curRigRollZ: 0,
      curRigBobY: 0,
      curRigLungeZ: 0,
      walkTime: Math.random() * Math.PI * 2,
      curSx: 1,
      curSy: 1,
      curSz: 1
    };
  }

  private _updateRoyalKnightUnitAnimation(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number
  ): { rigPitchX: number; rigYawY: number; rigLungeZ: number } {
    if (u.frozen) {
      if (entry.mixer) {
        for (const act of [entry.idleAction, entry.walkAction, entry.attackAction]) {
          if (act) act.timeScale = 0;
        }
      }
      return {
        rigPitchX: entry.curRigPitchX,
        rigYawY: entry.curRigYawY,
        rigLungeZ: entry.curRigLungeZ
      };
    }

    const { animTimeScaleMult } = computeUnitSpellModifiers({
      frozen: u.frozen,
      raged: u.raged,
      poisoned: u.poisoned,
      chilled: u.chilled
    });
    const isAttacking = u.attackProgress >= 0;

    if (entry.mixer) {
      const targetState: 'idle' | 'walk' | 'attack' = isAttacking
        ? 'attack'
        : u.isMoving && u.dropLanded && !u.stunned
          ? 'walk'
          : 'idle';

      const actionFor = (state: 'idle' | 'walk' | 'attack'): THREE.AnimationAction | null => {
        if (state === 'attack') return entry.attackAction || entry.walkAction || entry.idleAction;
        if (state === 'walk') return entry.walkAction || entry.idleAction;
        return entry.idleAction || entry.walkAction;
      };

      const isNewSwing =
        isAttacking &&
        entry.activeAnimState === 'attack' &&
        u.attackProgress < entry.prevAttackProgress - 0.35;

      if (targetState !== entry.activeAnimState) {
        const prevAction = actionFor(entry.activeAnimState);
        const nextAction = actionFor(targetState);
        if (nextAction && prevAction && nextAction !== prevAction) {
          nextAction.reset();
          nextAction.enabled = true;
          nextAction.setEffectiveWeight(1);
          nextAction.play();
          prevAction.crossFadeTo(nextAction, 0.12, true);
        } else if (nextAction && !prevAction) {
          nextAction.reset();
          nextAction.enabled = true;
          nextAction.setEffectiveWeight(1);
          nextAction.play();
        }
        entry.activeAnimState = targetState;
      } else if (isNewSwing && entry.attackAction) {
        entry.attackAction.reset();
        entry.attackAction.enabled = true;
        entry.attackAction.setEffectiveWeight(1);
        entry.attackAction.play();
      }

      const activeAction = actionFor(entry.activeAnimState);
      if (activeAction) {
        if (u.stunned) {
          activeAction.timeScale = 0;
        } else if (entry.activeAnimState === 'attack') {
          const clipDur = Math.max(0.3, activeAction.getClip().duration);
          activeAction.timeScale = (clipDur / 1.3) * animTimeScaleMult;
        } else if (entry.activeAnimState === 'walk') {
          const speedScale = Math.max(0.82, ((u.speed || 35) / 35) * 1.05);
          activeAction.timeScale = speedScale * entry.animSpeedJitter * animTimeScaleMult;
        } else {
          activeAction.timeScale = 1.0 * entry.animSpeedJitter * animTimeScaleMult;
        }
      }

      entry.mixer.update(dt);
    }

    entry.prevAttackProgress = isAttacking ? u.attackProgress : -1;

    let tgtPitch = u.isMoving && !isAttacking ? 0.06 : 0;
    let tgtYaw = 0;
    let tgtLungeZ = 0;

    if (isAttacking && !u.stunned) {
      const p = Math.max(0, Math.min(1, u.attackProgress));
      if (p < 0.28) {
        const e = p / 0.28;
        tgtPitch = -0.10 * e;
        tgtYaw = -0.22 * e;
        tgtLungeZ = -0.04 * e;
      } else if (p < 0.58) {
        const strikeT = Math.sin(((p - 0.28) / 0.30) * Math.PI);
        tgtPitch = 0.22 * strikeT;
        tgtYaw = 0.24 * strikeT;
        tgtLungeZ = 0.15 * strikeT;
      } else {
        const k = 1 - (p - 0.58) / 0.42;
        tgtPitch = 0.08 * k;
        tgtLungeZ = 0.05 * k;
      }
    }

    const dampAlpha = Math.min(1, dt * 14);
    entry.curRigPitchX = THREE.MathUtils.lerp(entry.curRigPitchX, tgtPitch, dampAlpha);
    entry.curRigYawY = THREE.MathUtils.lerp(entry.curRigYawY, tgtYaw, dampAlpha);
    entry.curRigLungeZ = THREE.MathUtils.lerp(entry.curRigLungeZ, tgtLungeZ, dampAlpha);

    return {
      rigPitchX: entry.curRigPitchX,
      rigYawY: entry.curRigYawY,
      rigLungeZ: entry.curRigLungeZ
    };
  }

  private _renderRoyalKnightCardPortrait(): string | null {
    if (!this.royalKnightTemplate) return null;
    try {
      const w = 200;
      const h = 240;
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;

      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const lighting = WorldLighting.configurePortraitLighting(scene, renderer);

      const mats: UnitMeshMaterial[] = [];
      const unitScale = 0.92 / Math.max(1e-4, this.royalKnightRawHeight);

      const wrapper = new THREE.Group();
      const holder = new THREE.Group();
      holder.scale.set(unitScale * 1.65, unitScale * 1.05, unitScale * 1.65);

      const clone = SkeletonUtils.clone(this.royalKnightTemplate);
      clone.position.set(
        this.royalKnightNorm.offsetX,
        this.royalKnightNorm.offsetY,
        this.royalKnightNorm.offsetZ
      );
      let meshMatIdx = 0;
      clone.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        const skinned = obj as THREE.SkinnedMesh;
        if (mesh.isMesh || skinned.isSkinnedMesh) {
          mesh.visible = true;
          mesh.frustumCulled = false;
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => {
              const tm = this._toRoyalKnightMaterial(m, 'blue', meshMatIdx++);
              mats.push(tm);
              return tm;
            });
          } else if (mesh.material) {
            const tm = this._toRoyalKnightMaterial(mesh.material, 'blue', meshMatIdx++);
            mats.push(tm);
            mesh.material = tm;
          }
        }
      });
      applyWorldStyle(clone, 'blue');

      const poseClip = this.royalKnightAttackClip || this.royalKnightWalkClip || this.royalKnightIdleClip;
      let portraitMixer: THREE.AnimationMixer | null = null;
      if (poseClip) {
        portraitMixer = new THREE.AnimationMixer(clone);
        const act = portraitMixer.clipAction(poseClip);
        act.play();
        portraitMixer.update(poseClip === this.royalKnightAttackClip ? poseClip.duration * 0.18 : 0.25);
      }

      holder.add(clone);
      wrapper.add(holder);
      wrapper.position.set(0.02, -0.50, 0.04);
      wrapper.rotation.set(0.05, -0.30, 0);
      scene.add(wrapper);

      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
      camera.position.set(0, 0.16, 3.55);
      camera.lookAt(0, 0.0, 0);

      renderer.render(scene, camera);

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.72);
      bg.addColorStop(0, '#3b2478');
      bg.addColorStop(0.54, '#1b264f');
      bg.addColorStop(1, '#090f24');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.48, 8, w * 0.5, h * 0.48, 88);
      glow.addColorStop(0, 'rgba(56, 189, 248, 0.30)');
      glow.addColorStop(0.55, 'rgba(168, 85, 247, 0.14)');
      glow.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.drawImage(glCanvas, 0, 0, w, h);

      const vig = ctx.createLinearGradient(0, h * 0.72, 0, h);
      vig.addColorStop(0, 'rgba(9, 15, 36, 0)');
      vig.addColorStop(1, 'rgba(9, 15, 36, 0.65)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.72, w, h);

      const dataUrl = out.toDataURL('image/png');

      if (portraitMixer) {
        portraitMixer.stopAllAction();
        portraitMixer.uncacheRoot(clone);
      }
      for (const m of mats) m.dispose();
      lighting.dispose();
      renderer.dispose();
      const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
      const lose = gl?.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      return dataUrl;
    } catch (err) {
      console.error('[CaballeroReal3D] Portrait render failed:', err);
      return null;
    }
  }

  private _createVolcanicTitanClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    if (!this.volcanicTitanTemplate) return null;
    const root = new THREE.Group();
    const rig = new THREE.Group();
    const modelHolder = new THREE.Group();
    modelHolder.scale.set(
      this.volcanicTitanNorm.scale * 1.45,
      this.volcanicTitanNorm.scale,
      this.volcanicTitanNorm.scale * 1.35
    );

    const clone = SkeletonUtils.clone(this.volcanicTitanTemplate);
    clone.position.set(
      this.volcanicTitanNorm.offsetX,
      this.volcanicTitanNorm.offsetY,
      this.volcanicTitanNorm.offsetZ
    );
    modelHolder.add(clone);

    const isRed = team === 'red';
    const baseTeamColor = new THREE.Color(isRed ? 0xef4444 : 0xff6a00);
    const materials: UnitMeshMaterial[] = [];
    const volcanicEmitterBones: THREE.Bone[] = [];

    clone.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        const b = obj as THREE.Bone;
        const bn = (b.name || '').toLowerCase();
        if (
          bn.includes('shouldershjnt') ||
          bn.includes('chain_01_')
        ) {
          volcanicEmitterBones.push(b);
        }
      }

      const mesh = obj as THREE.Mesh;
      const skinned = obj as THREE.SkinnedMesh;
      if (mesh.isMesh || skinned.isSkinnedMesh) {
        mesh.visible = true;
        mesh.frustumCulled = false;
        mesh.castShadow = !this.isSoftwareGl && !this._isVolcanicHelperMesh(obj);
        mesh.receiveShadow = false;
        mesh.renderOrder = 13;

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            const vm = this._toVolcanicTitanMaterial(m, mesh.name, team);
            materials.push(vm);
            return vm;
          });
        } else if (mesh.material) {
          const vm = this._toVolcanicTitanMaterial(mesh.material, mesh.name, team);
          materials.push(vm);
          mesh.material = vm;
        }
      }
    });

    const volcanicShieldMat = new THREE.MeshBasicMaterial({
      color: 0xff5500,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const volcanicShieldMesh = new THREE.Mesh(this.volcanicShieldSphereGeo, volcanicShieldMat);
    volcanicShieldMesh.position.set(0, 0.34, 0);
    volcanicShieldMesh.visible = false;
    volcanicShieldMesh.renderOrder = 15;

    const volcanicShieldWireMat = new THREE.MeshBasicMaterial({
      color: 0xffae00,
      transparent: true,
      opacity: 0.56,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const volcanicShieldWireMesh = new THREE.Mesh(this.volcanicShieldWireGeo, volcanicShieldWireMat);
    volcanicShieldWireMesh.position.set(0, 0.34, 0);
    volcanicShieldWireMesh.visible = false;
    volcanicShieldWireMesh.renderOrder = 16;

    const mixer = new THREE.AnimationMixer(clone);
    let idleAction: THREE.AnimationAction | null = null;
    let walkAction: THREE.AnimationAction | null = null;
    let walkVariationAction: THREE.AnimationAction | null = null;
    let attackAction: THREE.AnimationAction | null = null;
    let shieldAction: THREE.AnimationAction | null = null;
    let deathAction: THREE.AnimationAction | null = null;

    if (this.volcanicTitanIdleClip) {
      idleAction = mixer.clipAction(this.volcanicTitanIdleClip);
      idleAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (this.volcanicTitanWalkClip) {
      walkAction =
        this.volcanicTitanWalkClip === this.volcanicTitanIdleClip && idleAction
          ? idleAction
          : mixer.clipAction(this.volcanicTitanWalkClip);
      walkAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (this.volcanicTitanWalkVariationClip) {
      walkVariationAction = mixer.clipAction(this.volcanicTitanWalkVariationClip);
      walkVariationAction.setLoop(THREE.LoopOnce, 1);
      walkVariationAction.clampWhenFinished = false;
    }
    if (this.volcanicTitanAttackClip) {
      attackAction = mixer.clipAction(this.volcanicTitanAttackClip);
      attackAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (this.volcanicTitanShieldClip) {
      shieldAction = mixer.clipAction(this.volcanicTitanShieldClip);
      shieldAction.setLoop(THREE.LoopOnce, 1);
      shieldAction.clampWhenFinished = false;
    }
    if (this.volcanicTitanDeathClip) {
      deathAction = mixer.clipAction(this.volcanicTitanDeathClip);
      deathAction.setLoop(THREE.LoopOnce, 1);
      deathAction.clampWhenFinished = true;
    }

    const animSpeedJitter = 0.95 + Math.random() * 0.1;
    const initialAction = walkAction || idleAction;
    const initialState: 'idle' | 'walk' = walkAction ? 'walk' : 'idle';
    if (initialAction) {
      const clipDur = Math.max(0.1, initialAction.getClip().duration);
      initialAction.enabled = true;
      initialAction.setEffectiveWeight(1);
      initialAction.timeScale = animSpeedJitter;
      initialAction.play();
      initialAction.time = Math.random() * clipDur;
      mixer.update(0);
    }

    rig.add(modelHolder);
    rig.add(volcanicShieldMesh);
    rig.add(volcanicShieldWireMesh);
    root.add(rig);
    applyWorldStyle(clone, team);

    return {
      modelKind: 'volcanic_titan',
      root,
      rig,
      model: clone,
      materials,
      outlineMaterials: [],
      uniformsList: [],
      runicUniformsList: [],
      swipeTrailMesh: null,
      swipeTrailMat: null,
      swipeTrailUniforms: null,
      mixer,
      walkAction,
      idleAction,
      attackAction,
      walkVariationAction,
      shieldAction,
      deathAction,
      activeAnimState: initialState,
      animSpeedJitter,
      walkWeight: 1,
      attackBlend: 0,
      walkCycleCount: 0,
      usingWalkVariation: false,
      lastWalkLoopTime: 0,
      volcanicShieldPlaying: false,
      volcanicDeathStarted: false,
      volcanicShieldMesh,
      volcanicShieldWireMesh,
      volcanicShieldMat,
      volcanicShieldWireMat,
      volcanicEmitterBones,
      volcanicEmberAccum: Math.random() * 0.04,
      volcanicSmokeAccum: Math.random() * 0.08,
      bones: { spines: [], shoulders: [], upperArms: [], forearms: [] },
      runicBones: null,
      zombieArms: null,
      fungusArms: null,
      yaw: team === 'blue' ? Math.PI : 0,
      team,
      isGolemite: false,
      baseTeamColor,
      landedTimer: 0,
      wasLanded: true,
      flashRemainingMs: 0,
      lastInputFlashMs: 0,
      punchSide: 1,
      prevAttackProgress: -1,
      curRigPitchX: 0,
      curRigYawY: 0,
      curRigRollZ: 0,
      curRigBobY: 0,
      curRigLungeZ: 0,
      walkTime: Math.random() * Math.PI * 2,
      curSx: 1,
      curSy: 1,
      curSz: 1
    };
  }

  private _updateVolcanicTitanUnitAnimation(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number,
    time: number,
    unitHeight3d: number,
    aspectCorrX: number
  ): {
    rigPitchX: number;
    rigYawY: number;
    rigRollZ: number;
    rigBobY: number;
    rigLungeZ: number;
    glowBoost: number;
  } {
    const getCurrentActiveAction = (): THREE.AnimationAction | null => {
      if (entry.volcanicDeathStarted && entry.deathAction) return entry.deathAction;
      if (entry.volcanicShieldPlaying && entry.shieldAction) return entry.shieldAction;
      if (entry.activeAnimState === 'attack') return entry.attackAction || entry.walkAction || entry.idleAction;
      if (entry.activeAnimState === 'walk') {
        if (entry.usingWalkVariation && entry.walkVariationAction) return entry.walkVariationAction;
        return entry.walkAction || entry.idleAction;
      }
      return entry.idleAction || entry.walkAction;
    };

    const crossFadeTo = (
      prev: THREE.AnimationAction | null | undefined,
      next: THREE.AnimationAction | null | undefined,
      fadeDur = 0.28
    ) => {
      if (!next) return;
      next.reset();
      next.enabled = true;
      next.setEffectiveWeight(1);
      if (prev && prev !== next) {
        next.crossFadeFrom(prev, fadeDur, true).play();
      } else {
        next.play();
      }
    };

    if (u.isDying) {
      if (entry.volcanicShieldMesh) entry.volcanicShieldMesh.visible = false;
      if (entry.volcanicShieldWireMesh) entry.volcanicShieldWireMesh.visible = false;
      if (entry.mixer && entry.deathAction) {
        if (!entry.volcanicDeathStarted) {
          const prev = getCurrentActiveAction();
          entry.volcanicDeathStarted = true;
          entry.volcanicShieldPlaying = false;
          entry.usingWalkVariation = false;
          entry.deathAction.timeScale = 1.0;
          crossFadeTo(prev, entry.deathAction, 0.25);
        }
        entry.mixer.update(dt);
      }
      const dp = Math.max(0, Math.min(1, u.deathProgress || 0));
      return {
        rigPitchX: dp * 0.14,
        rigYawY: 0,
        rigRollZ: 0,
        rigBobY: -0.05 * dp,
        rigLungeZ: 0,
        glowBoost: 1.0 + 1.4 * Math.sin(dp * Math.PI)
      };
    }

    if (u.frozen) {
      if (entry.mixer) {
        for (const act of [
          entry.idleAction,
          entry.walkAction,
          entry.walkVariationAction,
          entry.attackAction,
          entry.shieldAction
        ]) {
          if (act) act.timeScale = 0;
        }
      }
      if (entry.volcanicShieldMesh) entry.volcanicShieldMesh.visible = Boolean(u.volcanicShieldActive);
      if (entry.volcanicShieldWireMesh) entry.volcanicShieldWireMesh.visible = Boolean(u.volcanicShieldActive);
      return {
        rigPitchX: entry.curRigPitchX,
        rigYawY: entry.curRigYawY,
        rigRollZ: entry.curRigRollZ,
        rigBobY: entry.curRigBobY,
        rigLungeZ: entry.curRigLungeZ,
        glowBoost: 0.7
      };
    }

    const { animTimeScaleMult } = computeUnitSpellModifiers({
      frozen: u.frozen,
      raged: u.raged,
      poisoned: u.poisoned,
      chilled: u.chilled
    });
    const isAttacking = u.attackProgress >= 0;
    const isCastingShield = Boolean(u.volcanicShieldCast && entry.shieldAction);

    if (entry.mixer) {
      if (isCastingShield && entry.shieldAction) {
        if (!entry.volcanicShieldPlaying) {
          const prev = getCurrentActiveAction();
          entry.volcanicShieldPlaying = true;
          entry.usingWalkVariation = false;
          entry.shieldAction.timeScale = 1.0 * animTimeScaleMult;
          crossFadeTo(prev, entry.shieldAction, 0.26);
        } else {
          entry.shieldAction.timeScale = 1.0 * animTimeScaleMult;
        }
        entry.mixer.update(dt);
      } else {
        if (entry.volcanicShieldPlaying) {
          const prevShield = entry.shieldAction;
          entry.volcanicShieldPlaying = false;
          const nextState: 'idle' | 'walk' | 'attack' = isAttacking
            ? 'attack'
            : u.isMoving && u.dropLanded && !u.stunned
              ? 'walk'
              : 'idle';
          const resumeAct =
            nextState === 'attack'
              ? entry.attackAction || entry.walkAction || entry.idleAction
              : nextState === 'walk'
                ? entry.walkAction || entry.idleAction
                : entry.idleAction || entry.walkAction;
          crossFadeTo(prevShield, resumeAct, 0.28);
          entry.activeAnimState = nextState;
        }

        const targetState: 'idle' | 'walk' | 'attack' = isAttacking
          ? 'attack'
          : u.isMoving && u.dropLanded && !u.stunned
            ? 'walk'
            : 'idle';

        if (targetState !== entry.activeAnimState) {
          const prevAction = getCurrentActiveAction();
          entry.usingWalkVariation = false;
          const nextAction =
            targetState === 'attack'
              ? entry.attackAction || entry.walkAction || entry.idleAction
              : targetState === 'walk'
                ? entry.walkAction || entry.idleAction
                : entry.idleAction || entry.walkAction;
          crossFadeTo(prevAction, nextAction, 0.28);
          entry.activeAnimState = targetState;
          entry.lastWalkLoopTime = 0;
        } else if (entry.activeAnimState === 'walk' && entry.walkAction && entry.walkVariationAction) {
          if (entry.usingWalkVariation) {
            const varDur = entry.walkVariationAction.getClip().duration;
            if (!entry.walkVariationAction.isRunning() || entry.walkVariationAction.time >= varDur - 0.12) {
              entry.usingWalkVariation = false;
              crossFadeTo(entry.walkVariationAction, entry.walkAction, 0.28);
              entry.lastWalkLoopTime = 0;
            }
          } else {
            const curTime = entry.walkAction.time;
            const prevTime = entry.lastWalkLoopTime ?? 0;
            if (curTime < prevTime) {
              entry.walkCycleCount = (entry.walkCycleCount || 0) + 1;
              if (entry.walkCycleCount % 3 === 2) {
                entry.usingWalkVariation = true;
                crossFadeTo(entry.walkAction, entry.walkVariationAction, 0.28);
              }
            }
            entry.lastWalkLoopTime = curTime;
          }
        }

        const activeAction = getCurrentActiveAction();
        if (activeAction) {
          if (u.stunned) {
            activeAction.timeScale = 0;
          } else if (entry.activeAnimState === 'attack') {
            const clipDur = Math.max(0.4, activeAction.getClip().duration);
            activeAction.timeScale = (clipDur / 2.0) * animTimeScaleMult;
          } else if (entry.activeAnimState === 'walk') {
            activeAction.timeScale = 1.0 * entry.animSpeedJitter * animTimeScaleMult;
          } else {
            activeAction.timeScale = 1.0 * entry.animSpeedJitter * animTimeScaleMult;
          }
        }
        entry.mixer.update(dt);
      }
    }

    entry.prevAttackProgress = isAttacking ? u.attackProgress : -1;

    // Volcanic Shield aura around body + hit ripple & energetic break burst
    const shieldOn = Boolean(u.volcanicShieldActive);
    if (entry.shieldActivePrev && !shieldOn && !u.isDying && this.scene) {
      // Stage 3: Shield break/expire energetic shatter burst
      this._spawnJuiceRing(u.ix, 0.14, u.iy, 6, 36, 0xff9800, 0.94, 0.34);
      this._spawnJuiceRing(u.ix, 0.16, u.iy, 4, 24, 0xfef08a, 0.88, 0.26);
      for (let bi = 0; bi < 12; bi++) {
        if (this.volcanicParticles.length >= 220) break;
        const ang = (Math.PI * 2 * bi) / 12 + (Math.random() - 0.5) * 0.25;
        const mat = new THREE.MeshBasicMaterial({
          color: bi % 2 === 0 ? 0xff9800 : 0xfef08a,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(this.volcanicParticleGeo, mat);
        const s = 1.4 + Math.random() * 0.8;
        mesh.position.set(u.ix + Math.cos(ang) * 6, VOLCANIC_TITAN_FLIGHT_Y * unitHeight3d + 4, u.iy + Math.sin(ang) * 6);
        mesh.scale.setScalar(s);
        mesh.renderOrder = 16;
        this.scene.add(mesh);
        this.volcanicParticles.push({
          mesh,
          mat,
          vx: Math.cos(ang) * 34,
          vy: 14 + Math.random() * 18,
          vz: Math.sin(ang) * 34,
          life: 0.38,
          maxLife: 0.38,
          baseScale: s,
          isSmoke: false
        });
      }
    }
    entry.shieldActivePrev = shieldOn;

    if (entry.volcanicShieldMesh && entry.volcanicShieldWireMesh && entry.volcanicShieldMat && entry.volcanicShieldWireMat) {
      entry.volcanicShieldMesh.visible = shieldOn;
      entry.volcanicShieldWireMesh.visible = shieldOn;
      if (shieldOn) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 9.0 + u.id);
        const ripple = (entry.shieldRippleTimer || 0) > 0 ? Math.sin(((entry.shieldRippleTimer || 0) / 0.24) * Math.PI) : 0;
        const sc = 1.0 + 0.07 * pulse + 0.14 * ripple;
        entry.volcanicShieldMesh.scale.setScalar(sc);
        entry.volcanicShieldWireMesh.scale.setScalar(sc * 1.02);
        entry.volcanicShieldWireMesh.rotation.y += dt * (2.2 + ripple * 4.5);
        entry.volcanicShieldWireMesh.rotation.x = Math.sin(time * 2.4) * 0.18;
        entry.volcanicShieldMat.color.setHex(ripple > 0.2 ? 0xfef08a : 0xff7700);
        entry.volcanicShieldMat.opacity = Math.min(0.62, 0.22 + 0.12 * pulse + 0.28 * ripple);
        entry.volcanicShieldWireMat.opacity = Math.min(0.96, 0.45 + 0.25 * pulse + 0.30 * ripple);
      }
    }

    // Continuous embers (#ff9800) & dark smoke rising from shoulders and chains
    if (u.dropLanded && !u.stunned && this.scene && entry.volcanicEmitterBones && entry.volcanicEmitterBones.length > 0) {
      entry.root.updateMatrixWorld(true);
      entry.volcanicEmberAccum = (entry.volcanicEmberAccum || 0) + dt;
      entry.volcanicSmokeAccum = (entry.volcanicSmokeAccum || 0) + dt;

      const bodyScale = Math.max(12, unitHeight3d * Math.max(0.8, aspectCorrX));

      while (entry.volcanicEmberAccum >= 0.048) {
        entry.volcanicEmberAccum -= 0.048;
        if (this.volcanicParticles.length < 220) {
          const bone = entry.volcanicEmitterBones[Math.floor(Math.random() * entry.volcanicEmitterBones.length)];
          bone.getWorldPosition(_fxPos);
          const col = Math.random() < 0.72 ? 0xff9800 : 0xffcc33;
          const mat = new THREE.MeshBasicMaterial({
            color: col,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const mesh = new THREE.Mesh(this.volcanicParticleGeo, mat);
          const s = (0.016 + Math.random() * 0.015) * bodyScale;
          mesh.position.set(
            _fxPos.x + (Math.random() - 0.5) * 4,
            _fxPos.y + (Math.random() - 0.5) * 3,
            _fxPos.z + (Math.random() - 0.5) * 4
          );
          mesh.scale.setScalar(s);
          mesh.renderOrder = 15;
          this.scene.add(mesh);
          const maxLife = 0.55 + Math.random() * 0.35;
          this.volcanicParticles.push({
            mesh,
            mat,
            vx: (Math.random() - 0.5) * 14,
            vy: 18 + Math.random() * 18,
            vz: (Math.random() - 0.5) * 14,
            life: maxLife,
            maxLife,
            baseScale: s,
            isSmoke: false
          });
        }
      }

      while (entry.volcanicSmokeAccum >= 0.095) {
        entry.volcanicSmokeAccum -= 0.095;
        if (this.volcanicParticles.length < 220) {
          const bone = entry.volcanicEmitterBones[Math.floor(Math.random() * entry.volcanicEmitterBones.length)];
          bone.getWorldPosition(_fxPos);
          const mat = new THREE.MeshBasicMaterial({
            color: Math.random() < 0.5 ? 0x262220 : 0x171412,
            transparent: true,
            opacity: 0.40,
            depthWrite: false
          });
          const mesh = new THREE.Mesh(this.volcanicParticleGeo, mat);
          const s = (0.024 + Math.random() * 0.020) * bodyScale;
          mesh.position.set(
            _fxPos.x + (Math.random() - 0.5) * 5,
            _fxPos.y + 1 + Math.random() * 3,
            _fxPos.z + (Math.random() - 0.5) * 5
          );
          mesh.scale.setScalar(s);
          mesh.renderOrder = 14;
          this.scene.add(mesh);
          const maxLife = 0.70 + Math.random() * 0.40;
          this.volcanicParticles.push({
            mesh,
            mat,
            vx: (Math.random() - 0.5) * 9,
            vy: 12 + Math.random() * 10,
            vz: (Math.random() - 0.5) * 9,
            life: maxLife,
            maxLife,
            baseScale: s,
            isSmoke: true
          });
        }
      }
    }

    let tgtPitchX = u.isMoving && !isAttacking ? 0.04 : 0;
    let tgtBobY = Math.sin(time * 2.6 + u.id * 1.1) * 0.05;
    let glowBoost = 1.0 + 0.16 * Math.sin(time * 4.5 + u.id);

    if (isCastingShield) {
      glowBoost = 1.65;
      tgtBobY += 0.04;
    } else if (isAttacking) {
      const p = Math.max(0, Math.min(1, u.attackProgress));
      if (p < 0.42) {
        const e = p / 0.42;
        tgtPitchX = -0.07 * e;
        tgtBobY += 0.03 * e;
        glowBoost = 1.1 + 0.55 * e;
      } else if (p < 0.65) {
        const s = Math.sin(((p - 0.42) / 0.23) * Math.PI);
        tgtPitchX = 0.10 * s;
        glowBoost = 1.75;
      }
    }

    const alpha = Math.min(1, Math.max(0.01, dt * 10));
    entry.curRigPitchX = THREE.MathUtils.lerp(entry.curRigPitchX, tgtPitchX, alpha);
    entry.curRigYawY = THREE.MathUtils.lerp(entry.curRigYawY, 0, alpha);
    entry.curRigRollZ = THREE.MathUtils.lerp(entry.curRigRollZ, Math.sin(time * 2.4 + u.id) * 0.02, alpha);
    entry.curRigBobY = THREE.MathUtils.lerp(entry.curRigBobY, tgtBobY, alpha);
    entry.curRigLungeZ = 0;

    return {
      rigPitchX: entry.curRigPitchX,
      rigYawY: entry.curRigYawY,
      rigRollZ: entry.curRigRollZ,
      rigBobY: entry.curRigBobY,
      rigLungeZ: entry.curRigLungeZ,
      glowBoost
    };
  }

  private _renderVolcanicTitanCardPortrait(): string | null {
    if (!this.volcanicTitanTemplate) return null;
    try {
      const w = 200;
      const h = 240;
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;

      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const lighting = WorldLighting.configurePortraitLighting(scene, renderer);

      const wrapper = new THREE.Group();
      const holder = new THREE.Group();
      const unitScale = 1.36 / Math.max(1e-4, this.volcanicTitanRawHeight);
      holder.scale.set(unitScale * 1.45, unitScale, unitScale * 1.35);

      const clone = SkeletonUtils.clone(this.volcanicTitanTemplate);
      clone.position.set(
        this.volcanicTitanNorm.offsetX,
        this.volcanicTitanNorm.offsetY,
        this.volcanicTitanNorm.offsetZ
      );

      const mats: UnitMeshMaterial[] = [];
      clone.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        const skinned = obj as THREE.SkinnedMesh;
        if (mesh.isMesh || skinned.isSkinnedMesh) {
          mesh.visible = true;
          mesh.frustumCulled = false;
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => {
              const vm = this._toVolcanicTitanMaterial(m, mesh.name, 'blue');
              mats.push(vm);
              return vm;
            });
          } else if (mesh.material) {
            const vm = this._toVolcanicTitanMaterial(mesh.material, mesh.name, 'blue');
            mats.push(vm);
            mesh.material = vm;
          }
        }
      });
      applyWorldStyle(clone, 'blue');

      const poseClip =
        this.volcanicTitanAttackClip ||
        this.volcanicTitanShieldClip ||
        this.volcanicTitanIdleClip ||
        this.volcanicTitanWalkClip;
      let portraitMixer: THREE.AnimationMixer | null = null;
      if (poseClip) {
        portraitMixer = new THREE.AnimationMixer(clone);
        const act = portraitMixer.clipAction(poseClip);
        act.play();
        portraitMixer.update(
          poseClip === this.volcanicTitanAttackClip ? poseClip.duration * 0.35 : 0.25
        );
      }

      holder.add(clone);
      wrapper.add(holder);
      wrapper.position.set(0, -0.62, 0);
      wrapper.rotation.set(0.06, -0.26, 0);
      scene.add(wrapper);
      wrapper.updateMatrixWorld(true);

      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
      camera.position.set(0, 0.20, 2.72);
      camera.lookAt(0, 0.04, 0);

      renderer.render(scene, camera);

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.74);
      bg.addColorStop(0, '#7c2d12');
      bg.addColorStop(0.52, '#3b1106');
      bg.addColorStop(1, '#120604');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.48, 8, w * 0.5, h * 0.48, 88);
      glow.addColorStop(0, 'rgba(255, 138, 0, 0.38)');
      glow.addColorStop(0.55, 'rgba(239, 68, 68, 0.18)');
      glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.drawImage(glCanvas, 0, 0, w, h);

      const embers = [
        [28, 62, 2.8], [170, 54, 2.4], [38, 168, 2.2],
        [162, 164, 3.0], [146, 36, 2.0], [52, 108, 1.8]
      ];
      for (const [ex, ey, er] of embers) {
        ctx.fillStyle = 'rgba(255, 174, 0, 0.82)';
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
      }

      const vig = ctx.createLinearGradient(0, h * 0.72, 0, h);
      vig.addColorStop(0, 'rgba(18, 6, 4, 0)');
      vig.addColorStop(1, 'rgba(18, 6, 4, 0.72)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.72, w, h);

      const dataUrl = out.toDataURL('image/png');

      if (portraitMixer) {
        portraitMixer.stopAllAction();
        portraitMixer.uncacheRoot(clone);
      }
      for (const m of mats) m.dispose();
      lighting.dispose();
      renderer.dispose();
      const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
      const lose = gl?.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      return dataUrl;
    } catch (err) {
      console.error('[TitanVolcanico3D] Portrait render failed:', err);
      return null;
    }
  }

  private _createSpinyChestnutClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    if (!this.spinyChestnutTemplate) return null;
    const root = new THREE.Group();
    const rig = new THREE.Group();
    const modelHolder = new THREE.Group();
    modelHolder.scale.setScalar(this.spinyChestnutNorm.scale);

    // espinas_opt.glb faces -Z in bind pose; wrap centered clone with Y=PI so it faces +Z forward
    const facingFix = new THREE.Group();
    facingFix.rotation.y = Math.PI;

    const clone = SkeletonUtils.clone(this.spinyChestnutTemplate);
    clone.position.set(
      this.spinyChestnutNorm.offsetX,
      this.spinyChestnutNorm.offsetY,
      this.spinyChestnutNorm.offsetZ
    );
    facingFix.add(clone);
    modelHolder.add(facingFix);

    const isRed = team === 'red';
    const baseTeamColor = new THREE.Color(isRed ? 0xef4444 : 0x84cc16);
    const materials: UnitMeshMaterial[] = [];

    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      const skinned = obj as THREE.SkinnedMesh;
      if (mesh.isMesh || skinned.isSkinnedMesh) {
        mesh.visible = true;
        mesh.frustumCulled = false;
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = false;
        mesh.renderOrder = 12;

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            const vm = this._toSpinyChestnutMaterial(m, mesh, team);
            materials.push(vm);
            return vm;
          });
        } else if (mesh.material) {
          const vm = this._toSpinyChestnutMaterial(mesh.material, mesh, team);
          materials.push(vm);
          mesh.material = vm;
        }
      }
    });

    const mixer = new THREE.AnimationMixer(clone);
    let walkAction: THREE.AnimationAction | null = null;
    let idleAction: THREE.AnimationAction | null = null;

    if (this.spinyChestnutRunClip) {
      walkAction = mixer.clipAction(this.spinyChestnutRunClip);
      walkAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (this.spinyChestnutIdleClip) {
      idleAction =
        this.spinyChestnutIdleClip === this.spinyChestnutRunClip && walkAction
          ? walkAction
          : mixer.clipAction(this.spinyChestnutIdleClip);
      idleAction.setLoop(THREE.LoopRepeat, Infinity);
    }

    const animSpeedJitter = 0.96 + Math.random() * 0.08;
    const initialAction = walkAction || idleAction;
    if (initialAction) {
      const clipDur = Math.max(0.1, initialAction.getClip().duration);
      initialAction.enabled = true;
      initialAction.setEffectiveWeight(1);
      initialAction.timeScale = 1.4 * animSpeedJitter;
      initialAction.play();
      initialAction.time = Math.random() * clipDur;
      mixer.update(0);
    }

    rig.add(modelHolder);
    root.add(rig);
    applyWorldStyle(clone, team);

    return {
      modelKind: 'spiny_chestnut',
      root,
      rig,
      model: clone,
      materials,
      outlineMaterials: [],
      uniformsList: [],
      runicUniformsList: [],
      swipeTrailMesh: null,
      swipeTrailMat: null,
      swipeTrailUniforms: null,
      mixer,
      walkAction,
      idleAction,
      attackAction: walkAction,
      activeAnimState: walkAction ? 'walk' : 'idle',
      animSpeedJitter,
      walkWeight: 1,
      attackBlend: 0,
      bones: { spines: [], shoulders: [], upperArms: [], forearms: [] },
      runicBones: null,
      zombieArms: null,
      fungusArms: null,
      yaw: team === 'blue' ? Math.PI : 0,
      team,
      isGolemite: false,
      baseTeamColor,
      landedTimer: 0,
      wasLanded: true,
      flashRemainingMs: 0,
      lastInputFlashMs: 0,
      punchSide: 1,
      prevAttackProgress: -1,
      curRigPitchX: 0,
      curRigYawY: 0,
      curRigRollZ: 0,
      curRigBobY: 0,
      curRigLungeZ: 0,
      walkTime: Math.random() * Math.PI * 2,
      curSx: 1,
      curSy: 1,
      curSz: 1
    };
  }

  private _updateSpinyChestnutUnitAnimation(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number,
    time: number
  ): {
    rigPitchX: number;
    rigYawY: number;
    rigRollZ: number;
    rigBobY: number;
    rigLungeZ: number;
  } {
    if (u.frozen) {
      if (entry.mixer) {
        if (entry.walkAction) entry.walkAction.timeScale = 0;
        if (entry.idleAction) entry.idleAction.timeScale = 0;
      }
      return {
        rigPitchX: entry.curRigPitchX,
        rigYawY: entry.curRigYawY,
        rigRollZ: entry.curRigRollZ,
        rigBobY: entry.curRigBobY,
        rigLungeZ: entry.curRigLungeZ
      };
    }

    const { animTimeScaleMult } = computeUnitSpellModifiers({
      frozen: u.frozen,
      raged: u.raged,
      poisoned: u.poisoned,
      chilled: u.chilled
    });
    const isAttacking = u.attackProgress >= 0;
    const isRunning = !u.stunned && (u.isMoving || isAttacking) && u.dropLanded;
    const targetState: 'idle' | 'walk' = isRunning ? 'walk' : 'idle';

    if (entry.mixer) {
      if (targetState !== entry.activeAnimState) {
        const prevAct = entry.activeAnimState === 'walk' ? entry.walkAction : entry.idleAction;
        const nextAct = targetState === 'walk' ? entry.walkAction : entry.idleAction;
        if (nextAct && prevAct && nextAct !== prevAct) {
          nextAct.reset();
          nextAct.enabled = true;
          nextAct.setEffectiveWeight(1);
          nextAct.play();
          prevAct.crossFadeTo(nextAct, 0.12, true);
        } else if (nextAct) {
          nextAct.reset();
          nextAct.enabled = true;
          nextAct.setEffectiveWeight(1);
          nextAct.play();
        }
        entry.activeAnimState = targetState;
      }

      const activeAct = targetState === 'walk' ? entry.walkAction || entry.idleAction : entry.idleAction || entry.walkAction;
      if (activeAct) {
        if (u.stunned) {
          activeAct.timeScale = 0;
        } else if (isAttacking) {
          activeAct.timeScale = 1.65 * entry.animSpeedJitter * animTimeScaleMult;
        } else if (targetState === 'walk') {
          activeAct.timeScale = 1.4 * entry.animSpeedJitter * animTimeScaleMult;
        } else {
          activeAct.timeScale = 1.0 * animTimeScaleMult;
        }
      }
      entry.mixer.update(dt);
    }

    let tgtBobY = 0;
    let tgtPitchX = 0;
    let tgtRollZ = 0;
    let tgtLungeZ = 0;

    if (isAttacking && !u.stunned) {
      const p = Math.max(0, Math.min(1, u.attackProgress));
      if (p < 0.34) {
        const e = p / 0.34;
        tgtBobY = -0.10 * e;
        tgtPitchX = -0.14 * e;
        tgtLungeZ = -0.05 * e;
      } else {
        const s = (p - 0.34) / 0.66;
        tgtBobY = Math.sin(s * Math.PI) * 0.40;
        tgtPitchX = 0.28 * Math.sin(s * Math.PI);
        tgtLungeZ = 0.30 * Math.sin(s * Math.PI * 0.85);
      }
    } else if (isRunning) {
      const hop = Math.abs(Math.sin(time * 10 + u.id * 0.7)) * 0.15;
      tgtBobY = hop;
      tgtPitchX = 0.12;
      tgtRollZ = Math.sin(time * 10 + u.id * 0.7) * 0.08;
    }

    const alpha = Math.min(1, Math.max(0.01, dt * 16));
    entry.curRigBobY = THREE.MathUtils.lerp(entry.curRigBobY, tgtBobY, alpha);
    entry.curRigPitchX = THREE.MathUtils.lerp(entry.curRigPitchX, tgtPitchX, alpha);
    entry.curRigRollZ = THREE.MathUtils.lerp(entry.curRigRollZ, tgtRollZ, alpha);
    entry.curRigLungeZ = THREE.MathUtils.lerp(entry.curRigLungeZ, tgtLungeZ, alpha);

    return {
      rigPitchX: entry.curRigPitchX,
      rigYawY: 0,
      rigRollZ: entry.curRigRollZ,
      rigBobY: entry.curRigBobY,
      rigLungeZ: entry.curRigLungeZ
    };
  }

  private _renderSpinyChestnutCardPortrait(): string | null {
    if (!this.spinyChestnutTemplate) return null;
    try {
      const w = 200;
      const h = 240;
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;

      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const lighting = WorldLighting.configurePortraitLighting(scene, renderer);

      const wrapper = new THREE.Group();
      const holder = new THREE.Group();
      const unitScale = 1.08 / Math.max(1e-4, this.spinyChestnutRawHeight);
      holder.scale.setScalar(unitScale);

      const facingFix = new THREE.Group();
      facingFix.rotation.y = Math.PI;

      const clone = SkeletonUtils.clone(this.spinyChestnutTemplate);
      clone.position.set(
        this.spinyChestnutNorm.offsetX,
        this.spinyChestnutNorm.offsetY,
        this.spinyChestnutNorm.offsetZ
      );

      const mats: THREE.MeshToonMaterial[] = [];
      clone.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        const skinned = obj as THREE.SkinnedMesh;
        if (mesh.isMesh || skinned.isSkinnedMesh) {
          mesh.visible = true;
          mesh.frustumCulled = false;
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => {
              const vm = this._toSpinyChestnutMaterial(m, mesh, 'blue');
              mats.push(vm);
              return vm;
            });
          } else if (mesh.material) {
            const vm = this._toSpinyChestnutMaterial(mesh.material, mesh, 'blue');
            mats.push(vm);
            mesh.material = vm;
          }
        }
      });
      applyWorldStyle(clone, 'blue');

      const poseClip = this.spinyChestnutIdleClip || this.spinyChestnutRunClip;
      let portraitMixer: THREE.AnimationMixer | null = null;
      if (poseClip) {
        portraitMixer = new THREE.AnimationMixer(clone);
        const act = portraitMixer.clipAction(poseClip);
        act.play();
        portraitMixer.update(0);
      }

      facingFix.add(clone);
      holder.add(facingFix);
      wrapper.add(holder);
      wrapper.position.set(0, -0.52, 0);
      wrapper.rotation.set(0.08, -0.28, 0);
      scene.add(wrapper);
      wrapper.updateMatrixWorld(true);

      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
      camera.position.set(0, 0.14, 2.35);
      camera.lookAt(0, 0.02, 0);

      renderer.render(scene, camera);

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.74);
      bg.addColorStop(0, '#365314');
      bg.addColorStop(0.54, '#1a2e05');
      bg.addColorStop(1, '#091103');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.48, 8, w * 0.5, h * 0.48, 84);
      glow.addColorStop(0, 'rgba(132, 204, 22, 0.42)');
      glow.addColorStop(0.55, 'rgba(250, 204, 21, 0.16)');
      glow.addColorStop(1, 'rgba(132, 204, 22, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.drawImage(glCanvas, 0, 0, w, h);

      const vig = ctx.createLinearGradient(0, h * 0.74, 0, h);
      vig.addColorStop(0, 'rgba(9, 17, 3, 0)');
      vig.addColorStop(1, 'rgba(9, 17, 3, 0.68)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.74, w, h);

      const dataUrl = out.toDataURL('image/png');

      if (portraitMixer) {
        portraitMixer.stopAllAction();
        portraitMixer.uncacheRoot(clone);
      }
      for (const m of mats) m.dispose();
      lighting.dispose();
      renderer.dispose();
      const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
      const lose = gl?.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      return dataUrl;
    } catch (err) {
      console.error('[CastanoEspinoso3D] Portrait render failed:', err);
      return null;
    }
  }

  private _createBallistaClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    if (!this.ballistaTemplate) return null;
    const root = new THREE.Group();
    const rig = new THREE.Group();
    const modelHolder = new THREE.Group();
    modelHolder.scale.setScalar(this.ballistaNorm.scale);

    // Ballista_Fire.glb bow aims toward -Z; rotate Math.PI so +Z aims toward target
    const facingFix = new THREE.Group();
    facingFix.rotation.y = Math.PI;

    const clone = SkeletonUtils.clone(this.ballistaTemplate);
    clone.position.set(this.ballistaNorm.offsetX, this.ballistaNorm.offsetY, this.ballistaNorm.offsetZ);
    facingFix.add(clone);
    modelHolder.add(facingFix);

    const isBlue = team === 'blue';
    const baseTeamColor = new THREE.Color(isBlue ? 0x3b82f6 : 0xef4444);
    const materials: THREE.MeshStandardMaterial[] = [];

    let weaponObject: THREE.Object3D | null = null;
    let fallbackAimPitch: THREE.Object3D | null = null;

    clone.traverse((obj) => {
      const oname = obj.name || '';
      if (oname === 'Projectile_Anchor' || oname === 'SOCKET_Ballista_Bolt') {
        weaponObject = obj;
      } else if (oname === 'Aim_Pitch') {
        fallbackAimPitch = obj;
      }

      const mesh = obj as THREE.Mesh;
      const skinned = obj as THREE.SkinnedMesh;
      if (mesh.isMesh || skinned.isSkinnedMesh) {
        mesh.visible = true;
        mesh.frustumCulled = false;
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = false;
        mesh.renderOrder = 11;

        const cloneMat = (src: THREE.Material | null): THREE.MeshStandardMaterial => {
          const baseRgb: [number, number, number] = isBlue ? [1.0, 1.04, 1.12] : [1.18, 0.90, 0.90];
          if (src && (src as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            const cm = src.clone() as THREE.MeshStandardMaterial;
            if (cm.map) {
              cm.map.colorSpace = THREE.SRGBColorSpace;
              cm.map.needsUpdate = true;
            }
            cm.color.multiply(new THREE.Color(baseRgb[0], baseRgb[1], baseRgb[2]));
            const savedRgb: [number, number, number] = [cm.color.r, cm.color.g, cm.color.b];
            cm.emissive = new THREE.Color(isBlue ? 0x0c1e38 : 0x450a0a);
            cm.emissiveIntensity = 0.16;
            cm.userData = {
              ...(cm.userData || {}),
              baseRgb: savedRgb,
              baseEmissiveHex: cm.emissive.getHex(),
              baseEmissiveIntensity: cm.emissiveIntensity
            };
            materials.push(cm);
            return cm;
          }
          const fallback = new THREE.MeshStandardMaterial({
            color: isBlue ? 0x94a3b8 : 0xb91c1c,
            roughness: 0.65,
            metalness: 0.35,
            emissive: isBlue ? 0x0c1e38 : 0x450a0a,
            emissiveIntensity: 0.16
          });
          fallback.userData = {
            baseRgb,
            baseEmissiveHex: fallback.emissive.getHex(),
            baseEmissiveIntensity: fallback.emissiveIntensity
          };
          materials.push(fallback);
          return fallback;
        };

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => cloneMat(m));
        } else {
          mesh.material = cloneMat(mesh.material);
        }
      }
    });

    const mixer = new THREE.AnimationMixer(clone);
    let attackAction: THREE.AnimationAction | null = null;
    if (this.ballistaFireClip) {
      attackAction = mixer.clipAction(this.ballistaFireClip);
      attackAction.setLoop(THREE.LoopOnce, 1);
      attackAction.clampWhenFinished = true;
      attackAction.enabled = true;
      attackAction.setEffectiveWeight(1);
      attackAction.timeScale = 0;
      attackAction.time = 0;
      attackAction.play();
      mixer.update(0);
    }

    rig.add(modelHolder);
    root.add(rig);
    applyWorldStyle(clone, team);

    return {
      modelKind: 'ballista',
      root,
      rig,
      model: clone,
      materials,
      outlineMaterials: [],
      uniformsList: [],
      runicUniformsList: [],
      swipeTrailMesh: null,
      swipeTrailMat: null,
      swipeTrailUniforms: null,
      mixer,
      walkAction: null,
      idleAction: null,
      attackAction,
      activeAnimState: 'idle',
      animSpeedJitter: 1,
      walkWeight: 0,
      attackBlend: 0,
      bones: { spines: [], shoulders: [], upperArms: [], forearms: [] },
      runicBones: null,
      zombieArms: null,
      fungusArms: null,
      weaponObject: weaponObject || fallbackAimPitch,
      rightHandBone: null,
      yaw: team === 'blue' ? Math.PI : 0,
      team,
      isGolemite: false,
      baseTeamColor,
      landedTimer: 0,
      wasLanded: true,
      flashRemainingMs: 0,
      lastInputFlashMs: 0,
      punchSide: 1,
      prevAttackProgress: -1,
      curRigPitchX: 0,
      curRigYawY: 0,
      curRigRollZ: 0,
      curRigBobY: 0,
      curRigLungeZ: 0,
      walkTime: 0,
      curSx: 1,
      curSy: 1,
      curSz: 1
    };
  }

  private _updateBallistaUnitAnimation(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number
  ): { rigPitchX: number; rigYawY: number; rigRollZ: number; rigBobY: number; rigLungeZ: number } {
    if (entry.mixer && entry.attackAction) {
      if (u.frozen || u.stunned) {
        entry.attackAction.timeScale = 0;
      } else if (u.attackProgress >= 0) {
        const clipDur = Math.max(0.2, entry.attackAction.getClip().duration || 1.0);
        // Active bowstring snap & recoil occurs across t = 0..0.60 of SCENE_Ballista_Fire
        const sampleTime = Math.min(clipDur - 0.002, Math.max(0, u.attackProgress) * Math.min(clipDur, 0.60));
        entry.attackAction.enabled = true;
        entry.attackAction.setEffectiveWeight(1);
        entry.attackAction.timeScale = 0;
        entry.attackAction.time = sampleTime;
        entry.mixer.update(0);
      } else {
        // Cocked & ready rest pose at t = 0
        entry.attackAction.enabled = true;
        entry.attackAction.setEffectiveWeight(1);
        entry.attackAction.timeScale = 0;
        entry.attackAction.time = 0;
        entry.mixer.update(0);
      }
    }

    let targetRecoilZ = 0;
    if (!u.frozen && !u.stunned && u.attackProgress >= 0.22 && u.attackProgress <= 0.65) {
      const k = (u.attackProgress - 0.22) / 0.43;
      targetRecoilZ = -Math.sin(k * Math.PI) * 0.045;
    }
    const smoothAlpha = 1 - Math.exp(-20 * dt);
    entry.curRigLungeZ = THREE.MathUtils.lerp(entry.curRigLungeZ, targetRecoilZ, smoothAlpha);

    return {
      rigPitchX: 0,
      rigYawY: 0,
      rigRollZ: 0,
      rigBobY: 0,
      rigLungeZ: entry.curRigLungeZ
    };
  }

  private _renderBallistaCardPortrait(): string | null {
    if (!this.ballistaTemplate) return null;
    try {
      const w = 200;
      const h = 240;
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;

      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const lighting = WorldLighting.configurePortraitLighting(scene, renderer);

      const wrapper = new THREE.Group();
      const holder = new THREE.Group();
      const unitScale = 0.92 / Math.max(1e-4, this.ballistaRawHeight);
      holder.scale.setScalar(unitScale);

      const facingFix = new THREE.Group();
      facingFix.rotation.y = Math.PI;

      const clone = SkeletonUtils.clone(this.ballistaTemplate);
      clone.position.set(
        this.ballistaNorm.offsetX,
        this.ballistaNorm.offsetY,
        this.ballistaNorm.offsetZ
      );

      const mats: THREE.Material[] = [];
      clone.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        const skinned = obj as THREE.SkinnedMesh;
        if (mesh.isMesh || skinned.isSkinnedMesh) {
          mesh.visible = true;
          mesh.frustumCulled = false;
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => {
              const cm = m.clone();
              mats.push(cm);
              return cm;
            });
          } else if (mesh.material) {
            const cm = mesh.material.clone();
            mats.push(cm);
            mesh.material = cm;
          }
        }
      });
      applyWorldStyle(clone, 'blue');

      let portraitMixer: THREE.AnimationMixer | null = null;
      if (this.ballistaFireClip) {
        portraitMixer = new THREE.AnimationMixer(clone);
        const act = portraitMixer.clipAction(this.ballistaFireClip);
        act.play();
        portraitMixer.update(0);
      }

      facingFix.add(clone);
      holder.add(facingFix);
      wrapper.add(holder);
      wrapper.position.set(0, -0.44, 0);
      wrapper.rotation.set(0.20, -0.46, 0);
      scene.add(wrapper);
      wrapper.updateMatrixWorld(true);

      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
      camera.position.set(0, 0.22, 2.35);
      camera.lookAt(0, 0.0, 0);

      renderer.render(scene, camera);

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.74);
      bg.addColorStop(0, '#431407');
      bg.addColorStop(0.54, '#271108');
      bg.addColorStop(1, '#0f0a09');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.48, 8, w * 0.5, h * 0.48, 84);
      glow.addColorStop(0, 'rgba(249, 115, 22, 0.36)');
      glow.addColorStop(0.55, 'rgba(251, 191, 36, 0.14)');
      glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.drawImage(glCanvas, 0, 0, w, h);

      const vig = ctx.createLinearGradient(0, h * 0.74, 0, h);
      vig.addColorStop(0, 'rgba(15, 10, 9, 0)');
      vig.addColorStop(1, 'rgba(15, 10, 9, 0.68)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.74, w, h);

      const dataUrl = out.toDataURL('image/png');

      if (portraitMixer) {
        portraitMixer.stopAllAction();
        portraitMixer.uncacheRoot(clone);
      }
      for (const m of mats) m.dispose();
      lighting.dispose();
      renderer.dispose();
      const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
      const lose = gl?.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      return dataUrl;
    } catch (err) {
      console.error('[Ballesta3D] Portrait render failed:', err);
      return null;
    }
  }

  private _updateMagmaColossusHpBar(
    entry: ActiveUnitEntry,
    hp: number,
    maxHp: number,
    team: 'blue' | 'red',
    visible: boolean
  ): void {
    const sprite = entry.magmaHpSprite;
    const canvas = entry.magmaHpCanvas;
    const ctx = entry.magmaHpCtx;
    const tex = entry.magmaHpTexture;
    if (!sprite || !canvas || !ctx || !tex) return;

    sprite.visible = visible;
    if (!visible) return;

    const clampedHp = Math.max(0, Math.ceil(hp));
    const safeMax = Math.max(1, Math.ceil(maxHp));
    const key = `${clampedHp}/${safeMax}/${team}`;
    if (entry.magmaHpLastKey === key) return;
    entry.magmaHpLastKey = key;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Numeric HP label centered above the bar
    const txt = `${clampedHp}`;
    ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.95)';
    ctx.strokeText(txt, w * 0.5, 28);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(txt, w * 0.5, 28);

    // Health bar track & team-colored fill
    const barW = 114;
    const barH = 14;
    const bx = (w - barW) * 0.5;
    const by = 32;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(bx - 3, by - 3, barW + 6, barH + 6, 6);
    ctx.fill();

    const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    if (ratio > 0) {
      ctx.fillStyle = team === 'blue' ? '#3b82f6' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(bx, by, barW * ratio, barH, 4);
      ctx.fill();
    }

    tex.needsUpdate = true;
  }

  private _createMagmaColossusClone(team: 'blue' | 'red'): ActiveUnitEntry | null {
    if (!this.magmaColossusTemplate) return null;
    const root = new THREE.Group();
    const rig = new THREE.Group();
    const model = new THREE.Group();
    model.scale.setScalar(this.magmaColossusNorm.scale);

    const clone = SkeletonUtils.clone(this.magmaColossusTemplate);
    model.add(clone);

    const isRed = team === 'red';
    const baseTeamColor = new THREE.Color(isRed ? 0xef4444 : 0xff8c24);
    const materials: UnitMeshMaterial[] = [];

    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      const skinned = obj as THREE.SkinnedMesh;
      if (mesh.isMesh || skinned.isSkinnedMesh) {
        mesh.visible = true;
        mesh.frustumCulled = false;
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = false;
        mesh.renderOrder = 12;

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            const vm = this._toMagmaColossusMaterial(m, team);
            materials.push(vm);
            return vm;
          });
        } else if (mesh.material) {
          const vm = this._toMagmaColossusMaterial(mesh.material, team);
          materials.push(vm);
          mesh.material = vm;
        }
      }
    });

    const mixer = new THREE.AnimationMixer(clone);
    let idleAction: THREE.AnimationAction | null = null;
    let walkAction: THREE.AnimationAction | null = null;
    let attackAction: THREE.AnimationAction | null = null;
    let deathAction: THREE.AnimationAction | null = null;

    if (this.magmaColossusIdleClip) {
      idleAction = mixer.clipAction(this.magmaColossusIdleClip);
      idleAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (this.magmaColossusRunClip) {
      walkAction =
        this.magmaColossusRunClip === this.magmaColossusIdleClip && idleAction
          ? idleAction
          : mixer.clipAction(this.magmaColossusRunClip);
      walkAction.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (this.magmaColossusAttackClip) {
      attackAction = mixer.clipAction(this.magmaColossusAttackClip);
      attackAction.setLoop(THREE.LoopOnce, 1);
      attackAction.clampWhenFinished = true;
    }
    if (this.magmaColossusDeathClip) {
      deathAction = mixer.clipAction(this.magmaColossusDeathClip);
      deathAction.setLoop(THREE.LoopOnce, 1);
      deathAction.clampWhenFinished = true;
    }

    // Start Idle pose and compute Box3 AFTER scaling so feet plant solidly at y = 0 inside the team ring
    rig.add(model);
    if (idleAction) {
      idleAction.enabled = true;
      idleAction.setEffectiveWeight(1);
      idleAction.play();
      mixer.update(0.05);
    }
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const boxCenter = new THREE.Vector3();
    if (!box.isEmpty()) {
      box.getCenter(boxCenter);
      model.position.x -= boxCenter.x;
      model.position.z -= boxCenter.z;
      model.position.y -= box.min.y;
    }
    model.updateMatrixWorld(true);
    const groundedBox = new THREE.Box3().setFromObject(model);
    const hpBarY = (!groundedBox.isEmpty() ? groundedBox.max.y : MAGMA_COLOSSUS_SCALE_FACTOR) + 0.35;

    // Now switch cleanly to initial locomotion action if available
    const animSpeedJitter = 0.96 + Math.random() * 0.08;
    const initialAction = walkAction || idleAction;
    const initialState: 'idle' | 'walk' = walkAction ? 'walk' : 'idle';
    if (initialAction) {
      if (idleAction && initialAction !== idleAction) {
        idleAction.stop();
      }
      const clipDur = Math.max(0.1, initialAction.getClip().duration);
      initialAction.reset();
      initialAction.enabled = true;
      initialAction.setEffectiveWeight(1);
      initialAction.timeScale = animSpeedJitter;
      initialAction.play();
      initialAction.time = Math.random() * clipDur;
      mixer.update(0);
    }

    // 3D overhead HP bar Sprite positioned above real Box3 max height with depthTest=false & renderOrder=999
    const hpCanvas = document.createElement('canvas');
    hpCanvas.width = 160;
    hpCanvas.height = 56;
    const hpCtx = hpCanvas.getContext('2d');
    const hpTex = new THREE.CanvasTexture(hpCanvas);
    hpTex.colorSpace = THREE.SRGBColorSpace;
    hpTex.minFilter = THREE.LinearFilter;
    hpTex.magFilter = THREE.LinearFilter;
    const hpMat = new THREE.SpriteMaterial({
      map: hpTex,
      transparent: true,
      depthTest: false,
      depthWrite: false
    });
    const hpSprite = new THREE.Sprite(hpMat);
    hpSprite.renderOrder = 999;
    hpSprite.position.set(0, hpBarY, 0);
    hpSprite.scale.set(0.68, 0.24, 1);
    hpSprite.visible = false;
    rig.add(hpSprite);

    // Warm PointLight at center of torso to cast real orange light onto surroundings
    const magmaPointLight = new THREE.PointLight(0xff6a00, 1.4, 3.8, 0);
    magmaPointLight.position.set(0, 0.34, 0);
    rig.add(magmaPointLight);

    // Soft radial warm glow projected onto ground/bridge beneath feet
    const magmaGroundGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.magmaGroundGlowTex,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const magmaGroundGlowMesh = new THREE.Mesh(this.occluderGeo, magmaGroundGlowMat);
    magmaGroundGlowMesh.rotation.x = -Math.PI / 2;
    magmaGroundGlowMesh.position.set(0, 0.0005, 0);
    magmaGroundGlowMesh.renderOrder = 2;
    root.add(magmaGroundGlowMesh);

    root.add(rig);
    applyWorldStyle(clone, team);

    return {
      modelKind: 'magma_colossus',
      root,
      rig,
      model: clone,
      materials,
      outlineMaterials: [],
      uniformsList: [],
      runicUniformsList: [],
      swipeTrailMesh: null,
      swipeTrailMat: null,
      swipeTrailUniforms: null,
      mixer,
      walkAction,
      idleAction,
      attackAction,
      deathAction,
      activeAnimState: initialState,
      animSpeedJitter,
      walkWeight: 1,
      attackBlend: 0,
      magmaDeathStarted: false,
      magmaHpSprite: hpSprite,
      magmaHpTexture: hpTex,
      magmaHpCanvas: hpCanvas,
      magmaHpCtx: hpCtx,
      magmaHpLastKey: '',
      magmaPointLight,
      magmaGroundGlowMesh,
      magmaGroundGlowMat,
      magmaEmberAccum: Math.random() * 0.06,
      magmaSmokeAccum: Math.random() * 0.1,
      bones: { spines: [], shoulders: [], upperArms: [], forearms: [] },
      runicBones: null,
      zombieArms: null,
      fungusArms: null,
      yaw: team === 'blue' ? Math.PI : 0,
      team,
      isGolemite: false,
      baseTeamColor,
      landedTimer: 0,
      wasLanded: true,
      flashRemainingMs: 0,
      lastInputFlashMs: 0,
      punchSide: 1,
      prevAttackProgress: -1,
      curRigPitchX: 0,
      curRigYawY: 0,
      curRigRollZ: 0,
      curRigBobY: 0,
      curRigLungeZ: 0,
      walkTime: Math.random() * Math.PI * 2,
      curSx: 1,
      curSy: 1,
      curSz: 1
    };
  }

  private _updateMagmaColossusUnitAnimation(
    entry: ActiveUnitEntry,
    u: UnitSyncInput,
    dt: number
  ): {
    rigPitchX: number;
    rigYawY: number;
    rigRollZ: number;
    rigBobY: number;
    rigLungeZ: number;
    glowBoost: number;
  } {
    const actionFor = (state: 'idle' | 'walk' | 'attack'): THREE.AnimationAction | null => {
      if (state === 'attack') return entry.attackAction || entry.walkAction || entry.idleAction;
      if (state === 'walk') return entry.walkAction || entry.idleAction;
      return entry.idleAction || entry.walkAction;
    };

    const crossFadeTo = (
      prev: THREE.AnimationAction | null | undefined,
      next: THREE.AnimationAction | null | undefined,
      fadeDur = 0.25
    ) => {
      if (!next) return;
      next.reset();
      next.enabled = true;
      next.setEffectiveWeight(1);
      if (prev && prev !== next) {
        next.crossFadeFrom(prev, fadeDur, true).play();
      } else {
        next.play();
      }
    };

    if (u.isDying) {
      if (entry.mixer && entry.deathAction) {
        if (!entry.magmaDeathStarted) {
          const prev = actionFor(entry.activeAnimState);
          entry.magmaDeathStarted = true;
          entry.deathAction.timeScale = 1.0;
          crossFadeTo(prev, entry.deathAction, 0.25);
        }
        entry.mixer.update(dt);
      }
      const dp = Math.max(0, Math.min(1, u.deathProgress || 0));
      return {
        rigPitchX: 0,
        rigYawY: 0,
        rigRollZ: 0,
        rigBobY: 0,
        rigLungeZ: 0,
        glowBoost: 1.0 + 0.85 * Math.sin(dp * Math.PI)
      };
    }

    if (u.frozen) {
      if (entry.mixer) {
        for (const act of [entry.idleAction, entry.walkAction, entry.attackAction, entry.deathAction]) {
          if (act) act.timeScale = 0;
        }
      }
      return {
        rigPitchX: entry.curRigPitchX,
        rigYawY: entry.curRigYawY,
        rigRollZ: entry.curRigRollZ,
        rigBobY: entry.curRigBobY,
        rigLungeZ: entry.curRigLungeZ,
        glowBoost: 0.75
      };
    }

    const { animTimeScaleMult } = computeUnitSpellModifiers({
      frozen: u.frozen,
      raged: u.raged,
      poisoned: u.poisoned,
      chilled: u.chilled
    });
    const isAttacking = u.attackProgress >= 0;

    if (entry.mixer) {
      const targetState: 'idle' | 'walk' | 'attack' = isAttacking
        ? 'attack'
        : u.isMoving && u.dropLanded && !u.stunned
          ? 'walk'
          : 'idle';

      const isNewSwing =
        isAttacking &&
        entry.activeAnimState === 'attack' &&
        u.attackProgress < entry.prevAttackProgress - 0.35;

      if (targetState !== entry.activeAnimState) {
        const prevAction = actionFor(entry.activeAnimState);
        const nextAction = actionFor(targetState);
        crossFadeTo(prevAction, nextAction, 0.25);
        entry.activeAnimState = targetState;
      } else if (isNewSwing && entry.attackAction) {
        entry.attackAction.reset();
        entry.attackAction.enabled = true;
        entry.attackAction.setEffectiveWeight(1);
        entry.attackAction.play();
      }

      const activeAction = actionFor(entry.activeAnimState);
      if (activeAction) {
        if (u.stunned) {
          activeAction.timeScale = 0;
        } else if (entry.activeAnimState === 'attack') {
          const clipDur = Math.max(0.4, activeAction.getClip().duration);
          activeAction.timeScale = (clipDur / 2.2) * animTimeScaleMult;
        } else if (entry.activeAnimState === 'walk') {
          const walkMult = Math.max(0.65, ((u.speed || 14) / 14) * 0.92);
          activeAction.timeScale = walkMult * entry.animSpeedJitter * animTimeScaleMult;
        } else {
          activeAction.timeScale = 1.0 * entry.animSpeedJitter * animTimeScaleMult;
        }
      }
      entry.mixer.update(dt);
    }

    entry.prevAttackProgress = isAttacking ? u.attackProgress : -1;

    let glowBoost = 1.0;
    let tgtLungeZ = 0;
    if (isAttacking) {
      const p = Math.max(0, Math.min(1, u.attackProgress));
      if (p >= 0.45 && p <= 0.72) {
        const s = Math.sin(((p - 0.45) / 0.27) * Math.PI);
        glowBoost = 1.0 + 0.95 * s;
        tgtLungeZ = 0.05 * s;
      } else {
        glowBoost = 1.15;
      }
    }
    const alpha = Math.min(1, Math.max(0.01, dt * 10));
    entry.curRigLungeZ = THREE.MathUtils.lerp(entry.curRigLungeZ, tgtLungeZ, alpha);

    return {
      rigPitchX: 0,
      rigYawY: 0,
      rigRollZ: 0,
      rigBobY: 0,
      rigLungeZ: entry.curRigLungeZ,
      glowBoost
    };
  }

  private _renderMagmaColossusCardPortrait(): string | null {
    if (!this.magmaColossusTemplate) return null;
    try {
      const w = 200;
      const h = 240;
      const glCanvas = document.createElement('canvas');
      glCanvas.width = w;
      glCanvas.height = h;

      const renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        alpha: true,
        antialias: !this.isSoftwareGl,
        preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      const scene = new THREE.Scene();
      const lighting = WorldLighting.configurePortraitLighting(scene, renderer);

      const wrapper = new THREE.Group();
      const holder = new THREE.Group();
      const unitScale = 1.38 / Math.max(1e-4, this.magmaColossusRawHeight);
      holder.scale.setScalar(unitScale);

      const clone = SkeletonUtils.clone(this.magmaColossusTemplate);

      const mats: UnitMeshMaterial[] = [];
      clone.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        const skinned = obj as THREE.SkinnedMesh;
        if (mesh.isMesh || skinned.isSkinnedMesh) {
          mesh.visible = true;
          mesh.frustumCulled = false;
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => {
              const vm = this._toMagmaColossusMaterial(m, 'blue');
              vm.emissive.setHex(0xff5500);
              vm.emissiveIntensity = 0.85;
              mats.push(vm);
              return vm;
            });
          } else if (mesh.material) {
            const vm = this._toMagmaColossusMaterial(mesh.material, 'blue');
            vm.emissive.setHex(0xff5500);
            vm.emissiveIntensity = 0.85;
            mats.push(vm);
            mesh.material = vm;
          }
        }
      });
      applyWorldStyle(clone, 'blue');

      const poseClip = this.magmaColossusIdleClip || this.magmaColossusRunClip;
      let portraitMixer: THREE.AnimationMixer | null = null;
      if (poseClip) {
        portraitMixer = new THREE.AnimationMixer(clone);
        const act = portraitMixer.clipAction(poseClip);
        act.play();
        portraitMixer.update(0.35);
      }

      holder.add(clone);
      holder.updateMatrixWorld(true);
      const pBox = new THREE.Box3().setFromObject(holder);
      const pCenter = new THREE.Vector3();
      if (!pBox.isEmpty()) {
        pBox.getCenter(pCenter);
        holder.position.set(-pCenter.x, -pBox.min.y, -pCenter.z);
      }
      wrapper.add(holder);
      wrapper.position.set(0, -0.64, 0);
      wrapper.rotation.set(0.08, -0.28, 0);
      scene.add(wrapper);
      wrapper.updateMatrixWorld(true);

      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
      camera.position.set(0, 0.22, 2.75);
      camera.lookAt(0, 0.04, 0);

      renderer.render(scene, camera);

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.5, h * 0.74);
      bg.addColorStop(0, '#9a3412');
      bg.addColorStop(0.54, '#431407');
      bg.addColorStop(1, '#140804');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.48, 8, w * 0.5, h * 0.48, 88);
      glow.addColorStop(0, 'rgba(255, 140, 36, 0.42)');
      glow.addColorStop(0.55, 'rgba(234, 88, 12, 0.18)');
      glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.drawImage(glCanvas, 0, 0, w, h);

      const embers = [
        [28, 62, 2.8], [170, 54, 2.4], [38, 168, 2.2],
        [162, 164, 3.0], [146, 36, 2.0], [52, 108, 1.8]
      ];
      for (const [ex, ey, er] of embers) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
      }

      const vig = ctx.createLinearGradient(0, h * 0.72, 0, h);
      vig.addColorStop(0, 'rgba(20, 8, 4, 0)');
      vig.addColorStop(1, 'rgba(20, 8, 4, 0.72)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h * 0.72, w, h);

      const dataUrl = out.toDataURL('image/png');

      if (portraitMixer) {
        portraitMixer.stopAllAction();
        portraitMixer.uncacheRoot(clone);
      }
      for (const m of mats) m.dispose();
      lighting.dispose();
      renderer.dispose();
      const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
      const lose = gl?.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      return dataUrl;
    } catch (err) {
      console.error('[ColosoMagma3D] Portrait render failed:', err);
      return null;
    }
  }

  public applyWorldStyle(model: THREE.Object3D, team: WorldStyleTeam = 'neutral'): void {
    applyWorldStyle(model, team);
  }

  public triggerDamageFlash(model: THREE.Object3D): boolean {
    return this.damageFlashSystem.triggerDamageFlash(model);
  }

  public getWorldStyleConfig(): WorldStyleConfig {
    return getWorldStyleConfig();
  }

  public setWorldStyleConfig(partial: Partial<WorldStyleConfig>): WorldStyleConfig {
    return setWorldStyleConfig(partial);
  }
}

const bridge = new Golem3DOverlayManager();
bridge.preloadClassicSkeleton('assets/esqueleto.glb');
bridge.preloadZombie('assets/personajes/zombie.glb');
bridge.preloadStoneGolem('assets/personajes/golemtanque.glb');
bridge.preloadRoyalKnight('assets/personajes/caballero_opt.glb');
bridge.preloadSkeletonGuard('assets/esqueleto.glb');
bridge.preloadBabyDragon('assets/personajes/bbdragon.glb');
bridge.preloadVolcanicTitan('assets/personajes/volcado.glb');
bridge.preloadMagmaColossus('assets/personajes/golemlava.glb');
bridge.preloadSpinyChestnut('assets/personajes/espinas_opt.glb');
bridge.preloadBallista('assets/personajes/Ballista_Fire.glb', 'assets/personajes/Ballista_Bolt.glb');

declare global {
  interface Window {
    __golem3dBridge?: Golem3DOverlayManager;
    __spellHelpers?: {
      selectLightningTargets: typeof selectLightningTargets;
      computeUnitSpellModifiers: typeof computeUnitSpellModifiers;
      selectHealerTargetAndMove: typeof selectHealerTargetAndMove;
      applyAllyTroopHeal: typeof applyAllyTroopHeal;
      computeMeleeVisualEngageRange: typeof computeMeleeVisualEngageRange;
    };
  }
}

window.__golem3dBridge = bridge;
window.__spellHelpers = {
  selectLightningTargets,
  computeUnitSpellModifiers,
  selectHealerTargetAndMove,
  applyAllyTroopHeal,
  computeMeleeVisualEngageRange
};
window.dispatchEvent(new CustomEvent('golem3d-bridge-ready', { detail: bridge }));

export default bridge;
