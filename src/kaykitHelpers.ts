export type KayKitKind =
  | 'skeletonguard'
  | 'skeleton_warrior'
  | 'skeleton_mage'
  | 'skeleton_rogue'
  | 'golden_crossbowman'
  | 'skeleton_minion'
  | 'samurai'
  | 'healer_cleric';

export type KayKitTemplateKey =
  | 'skeleton_warrior'
  | 'skeleton_mage'
  | 'skeleton_rogue'
  | 'skeleton_minion';

// Clash Royale-like arena proportions: ~1.0 to 1.25 grass tiles tall (~21px on 360px arena)
export const KAYKIT_SCALE_FACTOR = 0.38;
// Minions are ~70% of Guard's height (0.27 / 0.38 = 0.71) for a compact horde
export const KAYKIT_MINION_SCALE_FACTOR = 0.27;
// Funny Skeletons - Classic Giant Tank: ~1.5x taller than Guard/Crossbowman (1.5 * 0.38 = 0.57)
export const CLASSIC_SKELETON_SCALE_FACTOR = 0.57;
// Gólem Piedra (golemtanque.glb): ~1.45x taller than Guard (1.45 * 0.38 = 0.551) and extra wide
export const STONE_GOLEM_SCALE_FACTOR = 0.551;
// Caballero Real (caballero_opt.glb): ~1.21x taller than Guard (~1.25 tiles heroic knight)
export const ROYAL_KNIGHT_SCALE_FACTOR = 0.437;
// Synchronizes Gólem Piedra leg cycle 1:1 with arena distance traveled (2*PI / ~27.1px full stride)
export const STONE_GOLEM_STRIDE_MULT = 0.232;
// KayKit weapon FBXs are exported at 100x scale relative to the character rig
export const KAYKIT_WEAPON_SCALE = 0.01;

// 30% smaller arcane orb & impact burst for Mago Oseo
export const ARCANE_ORB_SCALE_FACTOR = 0.0098;
export const ARCANE_IMPACT_BASE_SCALE = 16.8;

// Bebé Dragón (bbdragon.glb): 5-unit agile swarm (~0.55x prior dragon scale) flying low at y = 0.22
export const BABY_DRAGON_SCALE_FACTOR = KAYKIT_SCALE_FACTOR * 1.1 * 0.55;
export const BABY_DRAGON_FLIGHT_Y = 0.22;
export const DRAGON_FIREBALL_SCALE_FACTOR = 0.015;
export const DRAGON_FIRE_IMPACT_BASE_SCALE = 16.0;

// Legendary Titán Volcánico (volcado.glb): colossal ~1.75x Guard height (0.665) hovering low at y = 0.15
export const VOLCANIC_TITAN_SCALE_FACTOR = KAYKIT_SCALE_FACTOR * 1.75;
export const VOLCANIC_TITAN_FLIGHT_Y = 0.15;

// Castaño Espinoso (espinas_opt.glb): ~0.65x Ballestero (0.247), nimble ground siege unit
export const SPINY_CHESTNUT_SCALE_FACTOR = KAYKIT_SCALE_FACTOR * 0.65;

// Ballesta (Ballista_Fire.glb + Ballista_Bolt.glb): medium defensive turret seated at y = 0
export const BALLISTA_SCALE_FACTOR = 0.46;
export const BALLISTA_BOLT_LENGTH_RATIO = 0.044;

// Coloso de Magma (golemlava.glb): imposing ~1.65x Guard height (0.627) seated firmly at y = 0
export const MAGMA_COLOSSUS_SCALE_FACTOR = KAYKIT_SCALE_FACTOR * 1.65;

// Ballestero Dorado piercing distance: 2 arena units (1 tile/unit = 20px -> 40px)
export const GOLD_BOLT_PIERCE_DISTANCE_PX = 40;

export const DISCARDED_CARD_IDS = [
  'golem',
  'golem3d',
  'golemite3d',
  'golemrunic',
  'golemiterunic',
  'fungus',
  'knight',
  'wolf',
  'cannon',
  'archer',
  'dragon',
  'fire_dragon',
  'ice_dragon'
] as const;

export function isKayKitModelKind(kind: string | undefined | null): kind is KayKitKind {
  return (
    kind === 'skeletonguard' ||
    kind === 'skeleton_warrior' ||
    kind === 'skeleton_mage' ||
    kind === 'skeleton_rogue' ||
    kind === 'golden_crossbowman' ||
    kind === 'skeleton_minion' ||
    kind === 'samurai' ||
    kind === 'healer_cleric'
  );
}

export function resolveKayKitTemplateKey(kind: string | undefined | null): KayKitTemplateKey | null {
  if (kind === 'skeletonguard' || kind === 'skeleton_warrior' || kind === 'skeleton_guard' || kind === 'samurai') {
    return 'skeleton_warrior';
  }
  if (kind === 'skeleton_mage' || kind === 'healer_cleric') return 'skeleton_mage';
  if (kind === 'skeleton_rogue' || kind === 'golden_crossbowman') return 'skeleton_rogue';
  if (kind === 'skeleton_minion') return 'skeleton_minion';
  return null;
}

export function getKayKitScaleFactor(templateKey: KayKitTemplateKey): number {
  return templateKey === 'skeleton_minion' ? KAYKIT_MINION_SCALE_FACTOR : KAYKIT_SCALE_FACTOR;
}

export function computeKayKitWalkTimeScale(
  templateKey: KayKitTemplateKey,
  unitSpeed: number,
  jitter = 1
): number {
  const safeSpeed = Math.max(10, unitSpeed || 36);
  const usesRunClip = templateKey === 'skeleton_minion' || templateKey === 'skeleton_rogue';
  if (usesRunClip) {
    const raw = 0.94 * (safeSpeed / 42);
    return Math.min(1.12, Math.max(0.80, raw)) * jitter;
  }
  const raw = 0.88 * (safeSpeed / 36);
  return Math.min(1.05, Math.max(0.76, raw)) * jitter;
}

export function isDedicatedRangedClip(clipName?: string | null): boolean {
  if (!clipName) return false;
  return /ranged|shoot|aim/i.test(clipName);
}

export interface ArcaneOrbFlightPose {
  x: number;
  y: number;
  heightPx: number;
  pulseScale: number;
}

export function computeArcaneOrbFlightPose(
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  progress: number,
  targetIsAir = false
): ArcaneOrbFlightPose {
  const p = Math.min(1, Math.max(0, progress));
  const startH = 12;
  const endH = targetIsAir ? 26 : 10;
  const arcLift = Math.sin(p * Math.PI) * 8;
  return {
    x: startX + (targetX - startX) * p,
    y: startY + (targetY - startY) * p,
    heightPx: startH + (endH - startH) * p + arcLift,
    pulseScale: 1 + 0.12 * Math.sin(p * Math.PI * 6)
  };
}

export interface CrossbowBoltFlightPose {
  x: number;
  y: number;
  heightPx: number;
  yawRad: number;
}

export function computeCrossbowBoltFlightPose(
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  progress: number,
  targetIsAir = false
): CrossbowBoltFlightPose {
  const p = Math.min(1, Math.max(0, progress));
  const startH = 11.5;
  const endH = targetIsAir ? 26 : 9.5;
  const microArc = Math.sin(p * Math.PI) * 3.2;
  return {
    x: startX + (targetX - startX) * p,
    y: startY + (targetY - startY) * p,
    heightPx: startH + (endH - startH) * p + microArc,
    yawRad: Math.atan2(targetX - startX, targetY - startY)
  };
}

export interface WorldPoint3D {
  x: number;
  y: number;
  z: number;
}

export type Projectile3DKind =
  | 'arcane_orb'
  | 'heal_orb'
  | 'crossbow_bolt'
  | 'golden_bolt'
  | 'dragon_fireball'
  | 'ballista_bolt';

/**
 * Computes the 3D projectile spawn point from a unit's weapon/mouth world position:
 * - crossbow_bolt / golden_bolt: +0.45 character units horizontally toward target at weapon Y height (never feet/body center)
 * - ballista_bolt: +0.28 character units forward from the ballista rail muzzle at rail Y height
 * - arcane_orb / heal_orb: +0.55 character units up in Y and +0.35 character units toward target (top gem/crystal of the staff)
 * - dragon_fireball: +0.26 character units forward from Bebé Dragón's mouth/head toward the target
 */
export function computeWeaponSpawnOrigin(
  weaponWorldX: number,
  weaponWorldY: number,
  weaponWorldZ: number,
  targetX: number,
  targetZ: number,
  charWorldHeight: number,
  kind: Projectile3DKind
): WorldPoint3D {
  const dx = targetX - weaponWorldX;
  const dz = targetZ - weaponWorldZ;
  const dist = Math.hypot(dx, dz);
  const dirX = dist > 1e-4 ? dx / dist : 0;
  const dirZ = dist > 1e-4 ? dz / dist : 1;
  const unitH = Math.max(1, charWorldHeight);

  if (kind === 'crossbow_bolt' || kind === 'golden_bolt') {
    const forwardDist = 0.45 * unitH;
    return {
      x: weaponWorldX + dirX * forwardDist,
      y: Math.max(weaponWorldY, unitH * 0.28),
      z: weaponWorldZ + dirZ * forwardDist
    };
  }

  if (kind === 'ballista_bolt') {
    const forwardDist = 0.28 * unitH;
    return {
      x: weaponWorldX + dirX * forwardDist,
      y: Math.max(weaponWorldY, unitH * 0.42),
      z: weaponWorldZ + dirZ * forwardDist
    };
  }

  if (kind === 'dragon_fireball') {
    const forwardDist = 0.26 * unitH;
    return {
      x: weaponWorldX + dirX * forwardDist,
      y: Math.max(weaponWorldY, unitH * 0.55),
      z: weaponWorldZ + dirZ * forwardDist
    };
  }

  if (kind === 'heal_orb') {
    const forwardDist = 0.26 * unitH;
    const upDist = 0.32 * unitH;
    return {
      x: weaponWorldX + dirX * forwardDist,
      y: Math.max(weaponWorldY, unitH * 0.35) + upDist,
      z: weaponWorldZ + dirZ * forwardDist
    };
  }

  const forwardDist = 0.35 * unitH;
  const upDist = 0.55 * unitH;
  return {
    x: weaponWorldX + dirX * forwardDist,
    y: Math.max(weaponWorldY, unitH * 0.25) + upDist,
    z: weaponWorldZ + dirZ * forwardDist
  };
}

/**
 * Computes the 3D projectile position along its flight from a 3D weapon/mouth origin to the target.
 */
export function computeWorldProjectilePoint(
  originX: number,
  originY: number,
  originZ: number,
  targetX: number,
  targetY: number,
  targetZ: number,
  progress: number,
  kind: Projectile3DKind,
  arcScale = 1
): WorldPoint3D {
  const p = Math.min(1, Math.max(0, progress));
  const arcBase =
    kind === 'arcane_orb'
      ? 5.0
      : kind === 'heal_orb'
        ? 4.2
      : kind === 'dragon_fireball'
        ? 1.4
        : kind === 'ballista_bolt'
          ? 0.9
          : kind === 'golden_bolt'
            ? 0.7
            : 2.2;
  const arcLift = Math.sin(p * Math.PI) * arcBase * arcScale;
  return {
    x: originX + (targetX - originX) * p,
    y: originY + (targetY - originY) * p + arcLift,
    z: originZ + (targetZ - originZ) * p
  };
}

export function sanitizeDeckIds(
  savedIds: unknown,
  validIds: readonly string[],
  defaultDeck: readonly string[],
  deckSize = 8
): string[] {
  const validSet = new Set(validIds);
  const result: string[] = [];
  if (Array.isArray(savedIds)) {
    for (const rawId of savedIds) {
      const id =
        rawId === 'phoenix'
          ? 'balloon'
          : rawId === 'dragon' || rawId === 'fire_dragon' || rawId === 'ice_dragon'
            ? 'baby_dragon'
            : rawId === 'zombie'
              ? 'barrel'
              : String(rawId || '');
      if (validSet.has(id) && !result.includes(id)) {
        result.push(id);
        if (result.length >= deckSize) return result;
      }
    }
  }
  const preferredFillOrder = ['skeleton_guard', 'skeleton_rogue', ...defaultDeck];
  for (const id of preferredFillOrder) {
    if (validSet.has(id) && !result.includes(id)) {
      result.push(id);
      if (result.length >= deckSize) return result;
    }
  }
  for (const id of validIds) {
    if (!result.includes(id)) {
      result.push(id);
      if (result.length >= deckSize) return result;
    }
  }
  return result;
}

export interface KayKitClipSelection<T extends { name: string }> {
  idle: T | null;
  walk: T | null;
  attack: T | null;
}

export function selectKayKitClips<T extends { name: string }>(
  clips: T[],
  templateKey: KayKitTemplateKey
): KayKitClipSelection<T> {
  if (!clips.length) {
    return { idle: null, walk: null, attack: null };
  }

  const byExact = (name: string): T | undefined =>
    clips.find((c) => c.name.toLowerCase() === name.toLowerCase());

  const idle =
    byExact('Idle_Combat') ||
    byExact('Idle_A') ||
    byExact('Idle_B') ||
    clips.find((c) => /^idle/i.test(c.name)) ||
    clips[0] ||
    null;

  const preferRun = templateKey === 'skeleton_minion' || templateKey === 'skeleton_rogue';
  const walk = preferRun
    ? byExact('Running_A') ||
      byExact('Walking_A') ||
      clips.find((c) => /^walking_a|^running_a/i.test(c.name)) ||
      idle
    : byExact('Walking_A') ||
      byExact('Running_A') ||
      clips.find((c) => /^walking_a|^running_a/i.test(c.name)) ||
      idle;

  let attack: T | null = null;
  if (templateKey === 'skeleton_rogue') {
    // Search for Ranged/Shoot/Aim clips; if missing, fall back to steady Idle_Combat/Idle_A (never Throw/Interact/Hit/Use_Item)
    attack =
      byExact('1H_Ranged_Shoot') ||
      byExact('2H_Ranged_Shoot') ||
      byExact('1H_Ranged_Aiming') ||
      clips.find((c) => /ranged|shoot|aim/i.test(c.name)) ||
      byExact('Idle_Combat') ||
      byExact('Idle_A') ||
      byExact('Idle_B') ||
      idle ||
      walk;
  } else {
    attack =
      byExact('Throw') ||
      byExact('Use_Item') ||
      byExact('Interact') ||
      byExact('Hit_A') ||
      clips.find((c) => /^(attack|melee|cast|shoot|slash|punch|throw|hit_a)/i.test(c.name)) ||
      walk;
  }

  return { idle, walk, attack };
}

export interface KayKitNormalizationResult {
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
}

export function computeKayKitNormalization(
  templateKey: KayKitTemplateKey,
  minY: number,
  sizeY: number,
  centerX: number,
  centerZ: number
): KayKitNormalizationResult {
  const safeHeight = Math.max(0.001, sizeY);
  const scaleFactor = getKayKitScaleFactor(templateKey);
  return {
    scale: scaleFactor / safeHeight,
    offsetX: -centerX || 0,
    offsetY: -minY || 0,
    offsetZ: -centerZ || 0
  };
}

export const FREEZE_TINT_HEX = 0x77ddff;
export const POISON_TINT_HEX = 0x44ff55;
export const RAGE_TINT_HEX = 0xef4444;

export interface SpellTargetCandidate {
  id: number;
  hp: number;
  entityType: string;
  x: number;
  y: number;
  radius: number;
  team: string;
  alive: boolean;
}

/**
 * Selects up to `maxTargets` alive enemy troops, buildings, or towers inside a circular spell area,
 * prioritized strictly by highest current HP descending (Clash Royale Lightning behavior).
 */
export function selectLightningTargets<T extends SpellTargetCandidate>(
  candidates: readonly T[],
  centerX: number,
  centerY: number,
  radius: number,
  enemyTeam: string,
  maxTargets = 3
): T[] {
  const inRange: Array<{ item: T; dist: number }> = [];
  for (const c of candidates) {
    if (!c.alive || c.team !== enemyTeam) continue;
    const dist = Math.hypot(c.x - centerX, c.y - centerY);
    if (dist <= radius + (c.radius || 0)) {
      inRange.push({ item: c, dist });
    }
  }
  inRange.sort((a, b) => {
    if (b.item.hp !== a.item.hp) return b.item.hp - a.item.hp;
    if (Math.abs(a.dist - b.dist) > 1e-4) return a.dist - b.dist;
    return a.item.id - b.item.id;
  });
  return inRange.slice(0, Math.max(0, maxTargets)).map((entry) => entry.item);
}

export interface UnitSpellModifiers {
  moveMult: number;
  attackSpeedMult: number;
  animTimeScaleMult: number;
}

/**
 * Computes effective movement, attack cadence, and AnimationMixer playback multipliers
 * from Freeze (paralyzes completely), Ice Dragon Chill (-50% move & attack speed),
 * Rage (+35% move & attack speed), and Poison (-15% move speed).
 */
export function computeUnitSpellModifiers(flags: {
  frozen?: boolean;
  raged?: boolean;
  poisoned?: boolean;
  chilled?: boolean;
}): UnitSpellModifiers {
  if (flags.frozen) {
    return { moveMult: 0, attackSpeedMult: 0, animTimeScaleMult: 0 };
  }
  const rageMult = flags.raged ? 1.35 : 1.0;
  const poisonSlow = flags.poisoned ? 0.85 : 1.0;
  const chillSlow = flags.chilled ? 0.5 : 1.0;
  return {
    moveMult: rageMult * poisonSlow * chillSlow,
    attackSpeedMult: rageMult * chillSlow,
    animTimeScaleMult: rageMult * chillSlow
  };
}

/**
 * Detects Blender rig helper widget meshes/nodes (Circle_0, *Shape*, or 'material_0')
 * that must be hidden/excluded before computing bounds or rendering dragon_opt.glb.
 */
export function isBlenderWidgetObject(
  objectName: string,
  materialNames: readonly string[] = []
): boolean {
  if (materialNames.some((m) => m.trim().toLowerCase() === 'material_0')) {
    return true;
  }
  const lower = (objectName || '').toLowerCase();
  return /^circle(?:_\d+)?$/.test(lower) || lower.includes('shape');
}

/**
 * Returns true if an AnimationClip track name targets a skeleton/scene root
 * translation (.position) property (e.g. Root_Bone_149.position, Root Bone_149.position,
 * Armature_151.position, Pelvis_140.position, Hips.position), accounting for Three.js
 * PropertyBinding sanitization of spaces and dots.
 */
export function isRootMotionPositionTrack(trackName: string): boolean {
  const lower = (trackName || '').trim().toLowerCase();
  if (!lower.endsWith('.position')) return false;
  const nodePart = lower.slice(0, -'.position'.length);
  const rawNodeSegment = nodePart.split(/[\/|]/).pop() || nodePart;
  const segment = nodePart.split(/[./|]/).pop() || nodePart;
  const normalized = segment.replace(/[^a-z0-9]+/g, ' ').trim();
  return (
    /(?:^|\b)(?:root(?:\s*bone)?|armature|pelvis|hips|master)(?:\b|$)/.test(normalized) ||
    /(?:hips|pelvis|armature|rootbone|master)(?:_\d+|\d+)?$/.test(segment) ||
    /^_?rootjoint(?:_\d+)?$/i.test(segment) ||
    /^rootshjnt(?:_\d+)?$/i.test(segment) ||
    /^trajectoryshjnt(?:_\d+)?$/i.test(segment) ||
    /^bodybone(?:_\d+)?$/i.test(segment) ||
    /^bip001(?:_\d+)?$/i.test(segment) ||
    /^bip001[\s_]*pelvis(?:_\d+)?$/i.test(segment) ||
    /^spine004(?:_\d+)?$/i.test(segment) ||
    /^spine\.004(?:_\d+)?$/i.test(rawNodeSegment) ||
    /^gltf\s*(?:created|scenerootnode)\b/.test(normalized) ||
    /^c2793(?:_\d+)?$/.test(segment) ||
    /^sketchfab\s*model\b/.test(normalized)
  );
}

/**
 * Strips Root / Armature / Pelvis / Hips translation (.position) tracks from an AnimationClip
 * while keeping all .quaternion rotations intact so the dragon stays centered above its team ring.
 */
export function stripRootMotionPositionTracks<T extends { tracks: Array<{ name: string }> }>(
  clip: T,
  cloneFn?: (c: T) => T
): T {
  const target = cloneFn ? cloneFn(clip) : ({ ...clip } as T);
  target.tracks = clip.tracks.filter((tr) => !isRootMotionPositionTrack(tr.name));
  return target;
}

export function isPositionOrScaleTrack(trackName: string): boolean {
  const lower = (trackName || '').trim().toLowerCase();
  return lower.endsWith('.position') || lower.endsWith('.scale');
}

export function isRootMotionPositionOrScaleTrack(trackName: string): boolean {
  const trimmed = (trackName || '').trim();
  const lower = trimmed.toLowerCase();
  if (lower.endsWith('.position')) {
    return isRootMotionPositionTrack(trimmed);
  }
  if (lower.endsWith('.scale')) {
    return isRootMotionPositionTrack(`${trimmed.slice(0, -'.scale'.length)}.position`);
  }
  return false;
}

/**
 * Strips root/trajectory .position and .scale tracks from an AnimationClip while keeping
 * limb positions and all .quaternion rotations intact so units stay grounded and centered.
 */
export function stripRootMotionPositionAndScaleTracks<T extends { tracks: Array<{ name: string }> }>(
  clip: T,
  cloneFn?: (c: T) => T
): T {
  const target = cloneFn ? cloneFn(clip) : ({ ...clip } as T);
  target.tracks = clip.tracks.filter((tr) => !isRootMotionPositionOrScaleTrack(tr.name));
  return target;
}

/**
 * Strips ALL bone .position and .scale tracks from an AnimationClip while keeping
 * .quaternion rotations intact so rigs like Dragón de Hielo never twist or deform.
 */
export function stripAllPositionAndScaleTracks<T extends { tracks: Array<{ name: string }> }>(
  clip: T,
  cloneFn?: (c: T) => T
): T {
  const target = cloneFn ? cloneFn(clip) : ({ ...clip } as T);
  target.tracks = clip.tracks.filter((tr) => !isPositionOrScaleTrack(tr.name));
  return target;
}

/**
 * Strips ALL .position and .scale tracks from every skeleton bone of Coloso de Magma (`golemlava.glb`)
 * plus the container rotation track `10275.quaternion` on `'Idle'` so `'Idle'` and `'Run'` share the same
 * upright ground orientation without lifting or tipping the mesh.
 */
export function stripMagmaColossusClipTracks<T extends { tracks: Array<{ name: string }> }>(
  clip: T,
  cloneFn?: (c: T) => T
): T {
  const target = cloneFn ? cloneFn(clip) : ({ ...clip } as T);
  target.tracks = clip.tracks.filter((tr) => {
    const lower = (tr.name || '').trim().toLowerCase();
    if (lower.endsWith('.position') || lower.endsWith('.scale')) return false;
    if (lower === '10275.quaternion') return false;
    return true;
  });
  return target;
}

export function selectDragonClips<T extends { name: string }>(
  clips: readonly T[]
): { walk: T | null; attack: T | null } {
  const usable = clips.filter((c) => !/poselib/i.test(c.name));
  if (!usable.length) {
    return { walk: null, attack: null };
  }
  // Always discard ground walk/run clips when aerial or action clips are available
  const nonWalkClips = usable.filter((c) => !/\b(walk|run)\b|walk\s*loop/i.test(c.name));
  const aerialPool = nonWalkClips.length ? nonWalkClips : usable;

  const fly =
    aerialPool.find((c) => /fly|flight|glide|hover|wing|flap|soar|\bair\b/i.test(c.name)) ||
    aerialPool.find((c) => /^action\.001$/i.test(c.name.trim())) ||
    aerialPool.find((c) => /^action/i.test(c.name.trim())) ||
    aerialPool[0] ||
    null;

  const attack =
    aerialPool.find((c) => /attack|fire|breath|bite|roar|cast/i.test(c.name)) ||
    aerialPool.find((c) => /^action\.001$/i.test(c.name.trim())) ||
    aerialPool.find((c) => /^action/i.test(c.name.trim())) ||
    fly;

  return { walk: fly, attack };
}

/**
 * Selects only the continuous flight clip from Bebé Dragón (`bbdragon.glb`):
 * - walk/fly & attack: 'Dragons_2000194_2_1' (continuous LoopRepeat; never 'Dragons_2000194_2_6')
 */
export function selectBabyDragonClips<T extends { name: string }>(
  clips: readonly T[]
): { walk: T | null; attack: T | null } {
  const byExact = (name: string): T | null =>
    clips.find((c) => c.name === name) ||
    clips.find((c) => c.name.toLowerCase() === name.toLowerCase()) ||
    null;

  const usable = clips.filter((c) => !/_2_6$/i.test(c.name) && c.name.toLowerCase() !== 'dragons_2000194_2_6');
  const pool = usable.length ? usable : clips;

  const walk =
    byExact('Dragons_2000194_2_1') ||
    pool.find((c) => /_2_1$/i.test(c.name)) ||
    pool[0] ||
    null;

  return { walk, attack: walk };
}

export function computeBabyDragonNormalization(
  minY: number,
  sizeY: number,
  centerX: number,
  centerZ: number
): KayKitNormalizationResult {
  const safeHeight = Math.max(0.001, sizeY);
  return {
    scale: BABY_DRAGON_SCALE_FACTOR / safeHeight,
    offsetX: -centerX || 0,
    offsetY: -minY || 0,
    offsetZ: -centerZ || 0
  };
}

export interface VolcanicTitanClipSelection<T> {
  idle: T | null;
  walk: T | null;
  walkVariation: T | null;
  attack: T | null;
  shield: T | null;
  death: T | null;
}

export function selectVolcanicTitanClips<T extends { name: string }>(
  clips: readonly T[]
): VolcanicTitanClipSelection<T> {
  const byExact = (name: string) =>
    clips.find((c) => c.name === name) ||
    clips.find((c) => c.name.toLowerCase() === name.toLowerCase()) ||
    null;

  const idle = byExact('idle') || clips.find((c) => /^idle/i.test(c.name)) || clips[0] || null;
  const walk = byExact('walk') || clips.find((c) => /^walk$/i.test(c.name)) || idle;
  const walkVariation =
    byExact('walkVariation') ||
    clips.find((c) => /walkvariation/i.test(c.name)) ||
    walk;
  const attack =
    byExact('walkSpellEarthquake') ||
    byExact('spellWalkFireball') ||
    clips.find((c) => /earthquake|fireball|spell/i.test(c.name)) ||
    walk;
  const shield =
    byExact('spellWalkSheild') ||
    byExact('spellWalkShield') ||
    clips.find((c) => /sheild|shield/i.test(c.name)) ||
    idle;
  const death =
    byExact('death') ||
    clips.find((c) => /death|die/i.test(c.name)) ||
    null;

  return { idle, walk, walkVariation, attack, shield, death };
}

export interface SpinyChestnutClipSelection<T> {
  run: T | null;
  idle: T | null;
}

export function selectSpinyChestnutClips<T extends { name: string }>(
  clips: readonly T[]
): SpinyChestnutClipSelection<T> {
  const byExact = (name: string) =>
    clips.find((c) => c.name === name) ||
    clips.find((c) => c.name.toLowerCase() === name.toLowerCase()) ||
    null;

  const run =
    byExact('Armature|Happy') ||
    clips.find((c) => /happy|run|walk/i.test(c.name)) ||
    clips[0] ||
    null;
  const idle =
    byExact('Armature|_BasicPose') ||
    clips.find((c) => /basicpose|idle|pose/i.test(c.name)) ||
    run;

  return { run, idle };
}

export interface MagmaColossusClipSelection<T> {
  idle: T | null;
  run: T | null;
  attack: T | null;
  death: T | null;
}

/**
 * Selects exact clips from Coloso de Magma (`golemlava.glb`):
 * - idle: 'Idle'
 * - run: 'Run'
 * - attack: '10275101Skill'
 * - death: 'Die'
 */
export function selectMagmaColossusClips<T extends { name: string }>(
  clips: readonly T[]
): MagmaColossusClipSelection<T> {
  const byExact = (name: string) =>
    clips.find((c) => c.name === name) ||
    clips.find((c) => c.name.toLowerCase() === name.toLowerCase()) ||
    null;

  const idle = byExact('Idle') || clips.find((c) => /^idle/i.test(c.name)) || clips[0] || null;
  const run = byExact('Run') || clips.find((c) => /^(?:run|walk)/i.test(c.name)) || idle;
  const attack =
    byExact('10275101Skill') ||
    clips.find((c) => /10275101skill|skill|strike|attack/i.test(c.name)) ||
    run;
  const death = byExact('Die') || clips.find((c) => /^die|death/i.test(c.name)) || null;

  return { idle, run, attack, death };
}

export function computeMagmaColossusNormalization(
  minY: number,
  sizeY: number,
  centerX: number,
  centerZ: number
): KayKitNormalizationResult {
  const safeHeight = Math.max(0.001, sizeY);
  return {
    scale: MAGMA_COLOSSUS_SCALE_FACTOR / safeHeight,
    offsetX: -centerX || 0,
    offsetY: -minY || 0,
    offsetZ: -centerZ || 0
  };
}

export function selectBallistaClip<T extends { name: string }>(
  clips: readonly T[]
): T | null {
  return (
    clips.find((c) => c.name === 'SCENE_Ballista_Fire') ||
    clips.find((c) => /ballista|fire|shoot/i.test(c.name)) ||
    clips[0] ||
    null
  );
}

export function computeBallistaNormalization(
  minY: number,
  sizeY: number,
  centerX: number,
  centerZ: number
): KayKitNormalizationResult {
  const safeHeight = Math.max(0.001, sizeY);
  return {
    scale: BALLISTA_SCALE_FACTOR / safeHeight,
    offsetX: -centerX || 0,
    offsetY: -minY || 0,
    offsetZ: -centerZ || 0
  };
}

/**
 * Selects Idle, Walk/Run, and melee Attack clips from Funny Skeletons - Classic (esqueleto.glb),
 * strictly skipping *_RM root-motion variants so the giant skeleton stays centered on its ring.
 */
export function selectClassicSkeletonClips<T extends { name: string }>(
  clips: readonly T[]
): { idle: T | null; walk: T | null; attack: T | null } {
  const inPlace = clips.filter((c) => !/_rm$/i.test(c.name.trim()));
  const pool = inPlace.length ? inPlace : clips;
  if (!pool.length) {
    return { idle: null, walk: null, attack: null };
  }
  const idle =
    pool.find((c) => /^idle$/i.test(c.name.trim())) ||
    pool.find((c) => /^idle/i.test(c.name.trim())) ||
    pool[0] ||
    null;
  const walk =
    pool.find((c) => /^walk$/i.test(c.name.trim())) ||
    pool.find((c) => /^run$/i.test(c.name.trim())) ||
    pool.find((c) => /^(?:walk|run)/i.test(c.name.trim())) ||
    idle;
  const attack =
    pool.find((c) => /^attack_1$/i.test(c.name.trim())) ||
    pool.find((c) => /^attack_2$/i.test(c.name.trim())) ||
    pool.find((c) => /^attack/i.test(c.name.trim())) ||
    walk;
  return { idle, walk, attack };
}

export const RIGIFY_STONE_GOLEM_BONES = {
  thighL: 'DEF-thigh.L_159',
  shinL: 'DEF-shin.L_157',
  thighR: 'DEF-thigh.R_178',
  shinR: 'DEF-shin.R_176',
  shoulderL: 'DEF-shoulder.L_223',
  upperArmL: 'DEF-upper_arm.L_314',
  forearmL: 'DEF-forearm.L_312',
  handL: 'DEF-hand.L_310',
  shoulderR: 'DEF-shoulder.R_328',
  upperArmR: 'DEF-upper_arm.R_419',
  forearmR: 'DEF-forearm.R_417',
  handR: 'DEF-hand.R_415',
  spine001: 'DEF-spine.001_100',
  spine002: 'DEF-spine.002_99',
  neck: 'neck_209',
  head: 'head_203'
} as const;

export function computeStoneGolemStridePulse(walkPhase: number): number {
  return 0.55 + 0.72 * Math.abs(Math.cos(walkPhase));
}

function stripTrailingNumericSuffix(name: string): string {
  return (name || '').trim().replace(/_\d+$/, '');
}

/**
 * Finds a Rigify DEF-* bone by exact name first, or by prefix matching
 * without the trailing numeric GLTF node suffix (e.g. DEF-thigh.L_159 -> DEF-thigh.L).
 */
export function findRigifyBoneByNameOrPrefix<T extends { name: string }>(
  bones: readonly T[],
  targetName: string
): T | null {
  const exact = bones.find((b) => b.name === targetName);
  if (exact) return exact;

  const targetPrefix = stripTrailingNumericSuffix(targetName);
  const byPrefix = bones.find((b) => stripTrailingNumericSuffix(b.name) === targetPrefix);
  if (byPrefix) return byPrefix;

  const targetSanitized = targetPrefix.replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    bones.find(
      (b) => stripTrailingNumericSuffix(b.name).replace(/[^a-zA-Z0-9_-]/g, '') === targetSanitized
    ) || null
  );
}

export interface RoyalKnightClipInput {
  name: string;
  duration: number;
  tracks: ReadonlyArray<{ name: string; values: ArrayLike<number> }>;
}

export interface RoyalKnightClipDiagnostic {
  index: number;
  name: string;
  duration: number;
  leftLegDisp: number;
  rightLegDisp: number;
  legDisp: number;
  swordArmDisp: number;
  totalLimbDisp: number;
  loopError: number;
  role: 'idle' | 'walk' | 'attack' | 'other';
}

function measureQuaternionTrackMotion(values: ArrayLike<number>): {
  stepDisp: number;
  loopDiff: number;
} {
  const count = Math.floor((values?.length || 0) / 4);
  if (count < 2) return { stepDisp: 0, loopDiff: 0 };

  let stepDisp = 0;
  for (let i = 1; i < count; i++) {
    const a = (i - 1) * 4;
    const b = i * 4;
    const dot = Math.min(
      1,
      Math.abs(
        values[a] * values[b] +
          values[a + 1] * values[b + 1] +
          values[a + 2] * values[b + 2] +
          values[a + 3] * values[b + 3]
      )
    );
    stepDisp += 2 * Math.acos(dot);
  }

  const last = (count - 1) * 4;
  const loopDot = Math.min(
    1,
    Math.abs(
      values[0] * values[last] +
        values[1] * values[last + 1] +
        values[2] * values[last + 2] +
        values[3] * values[last + 3]
    )
  );
  return { stepDisp, loopDiff: 2 * Math.acos(loopDot) };
}

/**
 * Classifies the 10 `[Action Stash]*` animations of Caballero Real (`caballero_opt.glb`)
 * by duration, cyclic loop smoothness, leg alternation, and sword-arm travel:
 * - idle: lowest limb displacement (tie-break: shortest duration)
 * - walk: cyclic medium-duration clip (0.7s - 1.45s) with alternating left/right legs
 * - attack: wide sword-arm swing (preferring 1.0s - 2.2s when available, else highest clean sword sweep)
 */
export function selectRoyalKnightClips<T extends RoyalKnightClipInput>(clips: readonly T[]): {
  idle: T | null;
  walk: T | null;
  attack: T | null;
  diagnostics: RoyalKnightClipDiagnostic[];
} {
  if (!clips.length) {
    return { idle: null, walk: null, attack: null, diagnostics: [] };
  }

  const metrics = clips.map((clip, index) => {
    let leftLegDisp = 0;
    let rightLegDisp = 0;
    let swordArmDisp = 0;
    let totalLimbDisp = 0;
    let loopError = 0;

    for (const tr of clip.tracks || []) {
      const lower = (tr.name || '').toLowerCase();
      if (!lower.endsWith('.quaternion')) continue;
      const { stepDisp, loopDiff } = measureQuaternionTrackMotion(tr.values);
      totalLimbDisp += stepDisp;
      if (loopDiff > loopError) loopError = loopDiff;

      if (/(?:^|[./|])(?:l_(?:thigh|calf|foot)|left.*(?:thigh|leg)|thigh\.l)/i.test(lower)) {
        leftLegDisp += stepDisp;
      } else if (/(?:^|[./|])(?:r_(?:thigh|calf|foot)|right.*(?:thigh|leg)|thigh\.r)/i.test(lower)) {
        rightLegDisp += stepDisp;
      }

      if (
        /(?:^|[./|])(?:r_(?:clavicle|upperarm|forearm|hand|weapon)|weapon|sword|blade|(?:upperarm|forearm|hand)\.r)/i.test(
          lower
        )
      ) {
        swordArmDisp += stepDisp;
      }
    }

    const legDisp = leftLegDisp + rightLegDisp;
    const minLeg = Math.min(leftLegDisp, rightLegDisp);
    const maxLeg = Math.max(leftLegDisp, rightLegDisp);
    const legSymmetry = maxLeg > 1e-4 ? minLeg / maxLeg : 0;

    return {
      clip,
      index,
      name: clip.name || `Clip_${index}`,
      duration: Number(clip.duration) || 0,
      leftLegDisp,
      rightLegDisp,
      legDisp,
      legSymmetry,
      swordArmDisp,
      totalLimbDisp,
      loopError
    };
  });

  // 1. Idle: lowest limb displacement (preferring clips with <= 0.08 loopError, shortest duration tie-break)
  const idleSorted = [...metrics].sort((a, b) => {
    const aQuiet = a.totalLimbDisp;
    const bQuiet = b.totalLimbDisp;
    if (Math.abs(aQuiet - bQuiet) > 0.35) return aQuiet - bQuiet;
    return a.duration - b.duration;
  });
  const idleEntry = idleSorted[0] || null;

  // 2. Walk: cyclic medium-duration (0.7s - 1.45s) clip with alternating left & right legs
  const nonIdle = metrics.filter((m) => m !== idleEntry);
  const walkCandidates = nonIdle.filter(
    (m) =>
      m.duration >= 0.68 &&
      m.duration <= 1.48 &&
      m.loopError <= 0.15 &&
      m.leftLegDisp >= 0.2 &&
      m.rightLegDisp >= 0.2 &&
      m.legSymmetry >= 0.45
  );
  const walkPool = walkCandidates.length ? walkCandidates : nonIdle;
  const walkSorted = [...walkPool].sort((a, b) => {
    // Prefer natural marching cadence (~0.9s - 1.45s) with arm swing over stiff-arm cycles or sprints
    const aNatural = a.duration >= 0.9 && a.duration <= 1.45 ? 1 : 0;
    const bNatural = b.duration >= 0.9 && b.duration <= 1.45 ? 1 : 0;
    if (aNatural !== bNatural) return bNatural - aNatural;

    const aHasArmSway = a.swordArmDisp > 0.08 && a.swordArmDisp < 2.0 ? 1 : 0;
    const bHasArmSway = b.swordArmDisp > 0.08 && b.swordArmDisp < 2.0 ? 1 : 0;
    if (aHasArmSway !== bHasArmSway) return bHasArmSway - aHasArmSway;

    const aLoopGood = a.loopError <= 0.05 ? 1 : 0;
    const bLoopGood = b.loopError <= 0.05 ? 1 : 0;
    if (aLoopGood !== bLoopGood) return bLoopGood - aLoopGood;

    return b.legDisp - a.legDisp;
  });
  const walkEntry = walkSorted[0] || idleEntry;

  // 3. Attack: wide sword-arm swing; prefer 1.0s - 2.2s if present, else highest clean-looping sword-arm travel
  const remaining = metrics.filter((m) => m !== idleEntry && m !== walkEntry);
  const attackPoolBase = remaining.length ? remaining : nonIdle.length ? nonIdle : metrics;
  const inWindow = attackPoolBase.filter(
    (m) => m.duration >= 1.0 && m.duration <= 2.2 && m.swordArmDisp >= 1.5
  );
  const wideSword = attackPoolBase.filter((m) => m.swordArmDisp >= 1.5);
  const attackPool = inWindow.length ? inWindow : wideSword.length ? wideSword : attackPoolBase;
  const attackSorted = [...attackPool].sort((a, b) => {
    const aClean = a.loopError <= 0.08 ? 1 : 0;
    const bClean = b.loopError <= 0.08 ? 1 : 0;
    if (aClean !== bClean) return bClean - aClean;
    return b.swordArmDisp - a.swordArmDisp;
  });
  const attackEntry = attackSorted[0] || walkEntry || idleEntry;

  const diagnostics: RoyalKnightClipDiagnostic[] = metrics.map((m) => ({
    index: m.index,
    name: m.name,
    duration: m.duration,
    leftLegDisp: m.leftLegDisp,
    rightLegDisp: m.rightLegDisp,
    legDisp: m.legDisp,
    swordArmDisp: m.swordArmDisp,
    totalLimbDisp: m.totalLimbDisp,
    loopError: m.loopError,
    role:
      m === idleEntry
        ? 'idle'
        : m === walkEntry
          ? 'walk'
          : m === attackEntry
            ? 'attack'
            : 'other'
  }));

  return {
    idle: idleEntry ? idleEntry.clip : null,
    walk: walkEntry ? walkEntry.clip : null,
    attack: attackEntry ? attackEntry.clip : null,
    diagnostics
  };
}

export type KayKitAnchorRole =
  | 'root'
  | 'hips'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'shoulderL'
  | 'shoulderR'
  | 'upperArmL'
  | 'upperArmR'
  | 'lowerArmL'
  | 'lowerArmR'
  | 'wristL'
  | 'wristR'
  | 'handL'
  | 'handR'
  | 'handSlotL'
  | 'handSlotR';

export interface BoneHierarchyNode {
  name: string;
  isBone?: boolean;
  children?: readonly BoneHierarchyNode[];
  parent?: BoneHierarchyNode | null;
}

export interface ResolvedBoneAnchor<T extends BoneHierarchyNode> {
  role: KayKitAnchorRole;
  bone: T;
  resolvedName: string;
  normalizedName: string;
  usedFallback: boolean;
}

export type KayKitBoneAnchorMap<T extends BoneHierarchyNode> = Record<
  KayKitAnchorRole,
  ResolvedBoneAnchor<T> | null
>;

/**
 * Normalizes a skeleton bone name by stripping common rig prefixes, punctuation,
 * spaces, and trailing numeric suffixes while preserving L/R handedness markers.
 */
export function normalizeKayKitBoneName(name: string): string {
  const raw = (name || '').trim().toLowerCase();
  if (!raw) return '';
  return raw
    .replace(/^(?:mixamorig[:_]?|rig(?:_medium)?[:_.]?|bip001[\s_-]*|armature[:_.]?)/i, '')
    .replace(/(?:[._]\d{3,})$/, '')
    .replace(/[^a-z0-9]/g, '');
}

function detectBoneSide(norm: string, rawLower: string): 'l' | 'r' | null {
  if (/(?:^|[._\s-])left(?:$|[._\s-])|^l[._-]|[._-]l$/i.test(rawLower) || /(?:arm|hand|wrist|handslot|shoulder|clavicle|leg|foot|toes)l$/.test(norm)) {
    return 'l';
  }
  if (/(?:^|[._\s-])right(?:$|[._\s-])|^r[._-]|[._-]r$/i.test(rawLower) || /(?:arm|hand|wrist|handslot|shoulder|clavicle|leg|foot|toes)r$/.test(norm)) {
    return 'r';
  }
  return null;
}

/**
 * Inspects an arbitrary KayKit (or variant) skeleton tree and constructs a reusable anchor map
 * using normalized bone names AND parent/child hierarchical fallbacks—never hardcoding exact names
 * or disconnected world coordinates.
 */
export function inspectKayKitBoneHierarchy<T extends BoneHierarchyNode>(
  root: BoneHierarchyNode
): KayKitBoneAnchorMap<T> {
  const bones: Array<{
    node: T;
    rawLower: string;
    norm: string;
    depth: number;
    parent: T | null;
    children: T[];
    side: 'l' | 'r' | null;
  }> = [];
  const byNode = new Map<BoneHierarchyNode, (typeof bones)[number]>();

  const walk = (node: BoneHierarchyNode, parentBone: T | null, depth: number) => {
    const isBoneNode = node.isBone === undefined ? true : Boolean(node.isBone);
    let currentParentBone = parentBone;
    if (isBoneNode && node.name) {
      const rawLower = node.name.trim().toLowerCase();
      const norm = normalizeKayKitBoneName(node.name);
      const entry = {
        node: node as T,
        rawLower,
        norm,
        depth,
        parent: parentBone,
        children: [] as T[],
        side: detectBoneSide(norm, rawLower)
      };
      bones.push(entry);
      byNode.set(node, entry);
      if (parentBone) {
        const pEntry = byNode.get(parentBone);
        if (pEntry) pEntry.children.push(node as T);
      }
      currentParentBone = node as T;
    }
    if (Array.isArray(node.children)) {
      for (const ch of node.children) {
        walk(ch, currentParentBone, depth + 1);
      }
    }
  };
  walk(root, null, 0);

  const findByCandidates = (
    exactNorms: readonly string[],
    containsPatterns: readonly RegExp[],
    side?: 'l' | 'r'
  ): { node: T; norm: string } | null => {
    for (const ex of exactNorms) {
      const hit = bones.find(
        (b) => b.norm === ex && (side === undefined || b.side === side || b.side === null)
      );
      if (hit) return { node: hit.node, norm: hit.norm };
    }
    for (const pat of containsPatterns) {
      const hit = bones.find(
        (b) => pat.test(b.norm) && (side === undefined || b.side === side)
      );
      if (hit) return { node: hit.node, norm: hit.norm };
    }
    return null;
  };

  const makeAnchor = (
    role: KayKitAnchorRole,
    hit: { node: T; norm: string } | null,
    usedFallback: boolean
  ): ResolvedBoneAnchor<T> | null => {
    if (!hit) return null;
    return {
      role,
      bone: hit.node,
      resolvedName: hit.node.name,
      normalizedName: hit.norm,
      usedFallback
    };
  };

  const rootMatch =
    findByCandidates(['root', 'master', 'pelvisroot'], [/^root/]) ||
    (bones[0] ? { node: bones[0].node, norm: bones[0].norm } : null);
  const hipsMatch =
    findByCandidates(['hips', 'pelvis', 'hip'], [/^(?:hips?|pelvis)/]) ||
    rootMatch;

  const spineMatches = bones.filter((b) => /^spine\d*$/.test(b.norm) || b.norm.includes('spine'));
  spineMatches.sort((a, b) => a.depth - b.depth);
  const spineMatch =
    findByCandidates(['spine', 'spine1', 'spine01'], [/^spine/]) ||
    (spineMatches[0] ? { node: spineMatches[0].node, norm: spineMatches[0].norm } : null) ||
    hipsMatch;

  const chestDirect = findByCandidates(
    ['chest', 'upperchest', 'spine2', 'spine02', 'thorax', 'torso'],
    [/chest|thorax|torso/]
  );
  const chestMatch =
    chestDirect ||
    (spineMatches.length > 1
      ? { node: spineMatches[spineMatches.length - 1].node, norm: spineMatches[spineMatches.length - 1].norm }
      : spineMatch);

  const headDirect = findByCandidates(['head', 'skull', 'cranium'], [/^head|skull/]);
  const neckDirect = findByCandidates(['neck', 'neck1'], [/^neck/]);

  // Hierarchical fallback for head/neck via chest child branch
  let headHierarchy: { node: T; norm: string } | null = null;
  if (!headDirect && chestMatch) {
    const cEntry = byNode.get(chestMatch.node);
    const nonArmChild = cEntry?.children.find((ch) => {
      const ce = byNode.get(ch);
      return ce && !ce.side && !/arm|shoulder|clavicle|leg|thigh/.test(ce.norm);
    });
    if (nonArmChild) {
      const ne = byNode.get(nonArmChild)!;
      headHierarchy = { node: ne.node, norm: ne.norm };
    }
  }
  const headMatch = headDirect || headHierarchy || neckDirect || chestMatch;
  const neckMatch = neckDirect || (headMatch && byNode.get(headMatch.node)?.parent ? { node: byNode.get(headMatch.node)!.parent!, norm: byNode.get(byNode.get(headMatch.node)!.parent!)?.norm || '' } : null) || chestMatch;

  const resolveArmChain = (side: 'l' | 'r') => {
    const s = side;
    const shoulderDirect = findByCandidates(
      [`shoulder${s}`, `clavicle${s}`, `${s}shoulder`, `${s}clavicle`],
      [/shoulder|clavicle/],
      side
    );
    const upperDirect = findByCandidates(
      [`upperarm${s}`, `arm${s}`, `${s}upperarm`, `humerus${s}`],
      [/upperarm|humerus/],
      side
    );
    const lowerDirect = findByCandidates(
      [`lowerarm${s}`, `forearm${s}`, `${s}forearm`, `elbow${s}`],
      [/lowerarm|forearm|elbow/],
      side
    );
    const wristDirect = findByCandidates(
      [`wrist${s}`, `${s}wrist`],
      [/wrist/],
      side
    );
    const handDirect = findByCandidates(
      [`hand${s}`, `${s}hand`, `palm${s}`],
      [/^(?:left|right|[lr])?hand(?![a-z]*slot)/],
      side
    );
    const handSlotDirect = findByCandidates(
      [`handslot${s}`, `weaponslot${s}`, `weapon${s}`, `${s}handslot`],
      [/handslot|weaponslot|weapon/],
      side
    );

    const upper = upperDirect || shoulderDirect || chestMatch;
    const shoulder = shoulderDirect || upper || chestMatch;
    const lower =
      lowerDirect ||
      (upper && byNode.get(upper.node)?.children[0]
        ? {
            node: byNode.get(upper.node)!.children[0],
            norm: byNode.get(byNode.get(upper.node)!.children[0])?.norm || ''
          }
        : null) ||
      upper;
    const wrist = wristDirect || handDirect || lower;
    const hand =
      handDirect ||
      (wrist && byNode.get(wrist.node)?.children.find((ch) => !/finger|thumb/i.test(ch.name))
        ? {
            node: byNode.get(wrist.node)!.children.find((ch) => !/finger|thumb/i.test(ch.name))!,
            norm: ''
          }
        : null) ||
      wrist ||
      lower;
    const handSlot = handSlotDirect || hand || wrist || lower;

    return {
      shoulder: makeAnchor(side === 'l' ? 'shoulderL' : 'shoulderR', shoulder, !shoulderDirect),
      upperArm: makeAnchor(side === 'l' ? 'upperArmL' : 'upperArmR', upper, !upperDirect),
      lowerArm: makeAnchor(side === 'l' ? 'lowerArmL' : 'lowerArmR', lower, !lowerDirect),
      wrist: makeAnchor(side === 'l' ? 'wristL' : 'wristR', wrist, !wristDirect),
      hand: makeAnchor(side === 'l' ? 'handL' : 'handR', hand, !handDirect),
      handSlot: makeAnchor(side === 'l' ? 'handSlotL' : 'handSlotR', handSlot, !handSlotDirect)
    };
  };

  const leftChain = resolveArmChain('l');
  const rightChain = resolveArmChain('r');

  return {
    root: makeAnchor('root', rootMatch, !bones.some((b) => b.norm === 'root')),
    hips: makeAnchor('hips', hipsMatch, hipsMatch === rootMatch),
    spine: makeAnchor('spine', spineMatch, spineMatch === hipsMatch),
    chest: makeAnchor('chest', chestMatch, !chestDirect),
    neck: makeAnchor('neck', neckMatch, !neckDirect),
    head: makeAnchor('head', headMatch, !headDirect),
    shoulderL: leftChain.shoulder,
    shoulderR: rightChain.shoulder,
    upperArmL: leftChain.upperArm,
    upperArmR: rightChain.upperArm,
    lowerArmL: leftChain.lowerArm,
    lowerArmR: rightChain.lowerArm,
    wristL: leftChain.wrist,
    wristR: rightChain.wrist,
    handL: leftChain.hand,
    handR: rightChain.hand,
    handSlotL: leftChain.handSlot,
    handSlotR: rightChain.handSlot
  };
}

export interface KayKitCharacterMeasurement {
  totalHeight: number;
  headWidth: number;
  headHeight: number;
  headDepth: number;
  headCenterRelBoneY: number;
  torsoWidth: number;
  torsoHeight: number;
  torsoDepth: number;
  shoulderSpan: number;
  waistWidth: number;
  armRadius: number;
}

export interface KayKitArmorProportions {
  helmetRadiusX: number;
  helmetRadiusY: number;
  helmetRadiusZ: number;
  helmetOffsetY: number;
  hornSpanX: number;
  hornHeight: number;
  hornBaseRadius: number;
  hornTipRadius: number;
  visorWidth: number;
  visorDepth: number;
  cuirassWidth: number;
  cuirassHeight: number;
  cuirassDepth: number;
  cuirassOffsetY: number;
  beltWidth: number;
  beltHeight: number;
  beltDepth: number;
  pauldronWidth: number;
  pauldronHeight: number;
  pauldronDepth: number;
  pauldronOutwardOffset: number;
  crossbowScale: number;
}

/**
 * Computes proportional armor, horned war-helm, and crossbow dimensions directly
 * from inspected character geometry/bone measurements so pieces fit cleanly
 * with bold medieval silhouette while keeping KayKit's cartoon proportions.
 */
export function computeKayKitArmorProportions(
  m: KayKitCharacterMeasurement
): KayKitArmorProportions {
  const h = Math.max(0.5, m.totalHeight || 2.2);
  const headW = Math.max(0.25 * h, Math.min(0.60 * h, m.headWidth || 0.87));
  const headH = Math.max(0.25 * h, Math.min(0.58 * h, m.headHeight || 0.85));
  const headD = Math.max(0.25 * h, Math.min(0.60 * h, m.headDepth || 0.91));
  const torsoW = Math.max(0.22 * h, Math.min(0.52 * h, m.torsoWidth || 0.78));
  const torsoH = Math.max(0.28 * h, Math.min(0.60 * h, m.torsoHeight || 1.04));
  const torsoD = Math.max(0.18 * h, Math.min(0.45 * h, m.torsoDepth || 0.66));
  const waistW = Math.max(0.20 * h, Math.min(0.48 * h, m.waistWidth || torsoW * 0.94));
  const armR = Math.max(0.035 * h, Math.min(0.11 * h, m.armRadius || 0.12));

  const helmetRadiusX = headW * 0.61;
  const helmetRadiusY = headH * 0.58;
  const helmetRadiusZ = headD * 0.61;

  return {
    helmetRadiusX,
    helmetRadiusY,
    helmetRadiusZ,
    helmetOffsetY: Number.isFinite(m.headCenterRelBoneY) ? m.headCenterRelBoneY : headH * 0.56,
    hornSpanX: helmetRadiusX * 1.12,
    hornHeight: helmetRadiusY * 1.92,
    hornBaseRadius: helmetRadiusX * 0.36,
    hornTipRadius: helmetRadiusX * 0.025,
    visorWidth: helmetRadiusX * 1.65,
    visorDepth: helmetRadiusZ * 0.72,
    cuirassWidth: torsoW * 1.18,
    cuirassHeight: torsoH * 0.58,
    cuirassDepth: torsoD * 1.22,
    cuirassOffsetY: torsoH * 0.05,
    beltWidth: waistW * 1.16,
    beltHeight: Math.max(0.07 * h, torsoH * 0.18),
    beltDepth: torsoD * 1.18,
    pauldronWidth: Math.max(armR * 3.4, Math.min(0.32 * h, (m.shoulderSpan || 0.42) * 1.08)),
    pauldronHeight: armR * 2.95,
    pauldronDepth: armR * 3.6,
    pauldronOutwardOffset: armR * 1.05,
    crossbowScale: Math.max(0.65, Math.min(1.55, (h / 2.25) * 1.06))
  };
}

/**
 * Shortest distance between a point (px, py) and a 2D line segment [a -> b].
 */
export function distPointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-8) {
    return Math.hypot(px - ax, py - ay);
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const projX = ax + vx * t;
  const projY = ay + vy * t;
  return Math.hypot(px - projX, py - projY);
}

export interface GoldenBoltTargetCandidate {
  id: number;
  team: 'blue' | 'red';
  x: number;
  y: number;
  radius: number;
  alive: boolean;
  cardId?: string;
}

export interface GoldenBoltPierceStepResult<T extends GoldenBoltTargetCandidate> {
  nextX: number;
  nextY: number;
  pierceRemaining: number;
  alive: boolean;
  newlyStruck: Array<{ target: T; distAlong: number }>;
}

/**
 * Advances a piercing golden bolt along a straight trajectory `(dirX, dirY)` for up to
 * `pierceRemaining` units (max 2 arena units = 40 px behind first impact), returning
 * ordered unique enemy hits so each target receives damage at most once per bolt.
 */
export function stepGoldenBoltPierceSegment<T extends GoldenBoltTargetCandidate>(
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  stepDist: number,
  pierceRemaining: number,
  attackerTeam: 'blue' | 'red',
  hitEntityIds: Set<number>,
  candidates: readonly T[],
  boltRadius = 4
): GoldenBoltPierceStepResult<T> {
  const len = Math.hypot(dirX, dirY);
  const ux = len > 1e-6 ? dirX / len : 0;
  const uy = len > 1e-6 ? dirY / len : (attackerTeam === 'blue' ? -1 : 1);
  const actualStep = Math.max(0, Math.min(stepDist, pierceRemaining));
  const nextX = x + ux * actualStep;
  const nextY = y + uy * actualStep;
  const nextRemaining = Math.max(0, pierceRemaining - actualStep);
  const enemyTeam = attackerTeam === 'blue' ? 'red' : 'blue';

  const newlyStruck: Array<{ target: T; distAlong: number }> = [];
  for (const c of candidates) {
    if (!c.alive || c.team !== enemyTeam || hitEntityIds.has(c.id)) continue;
    const cy = c.cardId === 'balloon' ? c.y - 34 : c.y;
    const segDist = distPointToSegment(c.x, cy, x, y, nextX, nextY);
    if (segDist <= (c.radius || 0) + boltRadius) {
      const distAlong = (c.x - x) * ux + (cy - y) * uy;
      newlyStruck.push({ target: c, distAlong });
    }
  }

  newlyStruck.sort((a, b) => a.distAlong - b.distAlong || a.target.id - b.target.id);
  for (const hit of newlyStruck) {
    hitEntityIds.add(hit.target.id);
  }

  return {
    nextX,
    nextY,
    pierceRemaining: nextRemaining,
    alive: nextRemaining > 0.05,
    newlyStruck
  };
}

export interface SamuraiComboPose {
  comboStep: 0 | 1 | 2;
  mode: 'right_horizontal' | 'left_diagonal' | 'dual_cross';
  chestYaw: number;
  chestPitch: number;
  armRX: number;
  armRY: number;
  armRZ: number;
  forearmRX: number;
  armLX: number;
  armLY: number;
  armLZ: number;
  forearmLX: number;
}

export function nextSamuraiComboStep(currentStep: number | undefined | null): 0 | 1 | 2 {
  if (typeof currentStep !== 'number' || !Number.isFinite(currentStep) || currentStep < 0) {
    return 0;
  }
  return (((Math.floor(currentStep) + 1) % 3) as 0 | 1 | 2);
}

export const MELEE_VISUAL_APPROACH_DIST: Record<string, number> = {
  samurai: 4.5,
  sade: 6.5,
  zombie: 4.5,
  skeleton_minion: 5.0,
  spiny_chestnut: 6.0,
  skeleton_guard: 8.5,
  valkyrie: 8.5,
  royal_knight: 9.0,
  skeletons: 11.0,
  stone_golem: 11.0,
  rock_golem: 11.5,
  magma_colossus: 12.0
};

/**
 * Returns the visual close-in approach distance for melee troops so units like Samurái
 * step visibly into blade-contact range before swinging, without reducing their actual
 * stat `range` or altering hit validation / balance.
 */
export function computeMeleeVisualEngageRange(
  cardId: string,
  actualRange: number,
  hasProjectile: boolean = false
): number {
  if (hasProjectile || !Number.isFinite(actualRange)) return actualRange;
  const targetDist = MELEE_VISUAL_APPROACH_DIST[cardId];
  if (targetDist === undefined) return actualRange;
  return Math.min(actualRange, targetDist);
}

/**
 * Computes alternating 3-attack dual-katana upper-body & arm presentation angles
 * (0: right horizontal slash, 1: left diagonal slash, 2: twin cross slash)
 * without altering the underlying Warrior skeleton clip cadence.
 */
export function computeSamuraiAttackPose(
  comboStep: number | undefined | null,
  attackProgress: number
): SamuraiComboPose {
  const step = (((Math.floor(comboStep || 0) % 3) + 3) % 3) as 0 | 1 | 2;
  const p = Math.min(1, Math.max(0, attackProgress));
  // Coiled martial anticipation (0..0.38) -> explosive snap slash (0.38..0.64) -> crisp follow-through (0.64..1.0)
  let swing = 0; // -1 windup -> +1 follow-through
  let envelope = 0;
  if (p < 0.38) {
    const t = p / 0.38;
    const ease = t * t * (3 - 2 * t);
    swing = -ease;
    envelope = ease;
  } else if (p < 0.64) {
    const t = (p - 0.38) / 0.26;
    const snap = 1 - Math.pow(1 - t, 3);
    swing = -1 + 2 * snap;
    envelope = 1;
  } else {
    const t = (p - 0.64) / 0.36;
    const decay = 1 - t * t;
    swing = 1 * decay;
    envelope = decay;
  }

  if (step === 0) {
    // 1st attack: fierce horizontal sweep with right katana
    return {
      comboStep: 0,
      mode: 'right_horizontal',
      chestYaw: -0.44 * swing,
      chestPitch: 0.20 * envelope,
      armRX: -0.86 * envelope,
      armRY: -1.12 * swing,
      armRZ: 0.28 * envelope,
      forearmRX: -0.44 * envelope,
      armLX: -0.26 * envelope,
      armLY: 0.28 * envelope,
      armLZ: 0.18 * envelope,
      forearmLX: -0.32 * envelope
    };
  }

  if (step === 1) {
    // 2nd attack: rising-to-falling diagonal cut with left katana
    return {
      comboStep: 1,
      mode: 'left_diagonal',
      chestYaw: 0.44 * swing,
      chestPitch: 0.22 * envelope,
      armRX: -0.26 * envelope,
      armRY: -0.24 * envelope,
      armRZ: -0.18 * envelope,
      forearmRX: -0.30 * envelope,
      armLX: -1.04 * envelope + 0.64 * swing,
      armLY: 1.02 * swing,
      armLZ: -0.38 * envelope,
      forearmLX: -0.48 * envelope
    };
  }

  // 3rd attack: twin cross finisher with both katanas sweeping forcefully inward
  return {
    comboStep: 2,
    mode: 'dual_cross',
    chestYaw: 0,
    chestPitch: 0.30 * Math.max(0, swing) - 0.16 * Math.max(0, -swing),
    armRX: -1.02 * envelope + 0.50 * swing,
    armRY: -1.04 * swing,
    armRZ: -0.30 * swing,
    forearmRX: -0.48 * envelope,
    armLX: -1.02 * envelope + 0.50 * swing,
    armLY: 1.04 * swing,
    armLZ: 0.30 * swing,
    forearmLX: -0.48 * envelope
  };
}

export const HEALER_RANGE_UNITS = 4;
export const HEALER_RANGE_PX = 80; // 4 arena units (1 unit = 20px)
export const HEALER_HEAL_AMOUNT = 65;

export interface HealerUnitSnapshot {
  id: number;
  team: 'blue' | 'red';
  entityType: string;
  cardId?: string;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  isDying?: boolean;
}

export interface HealerDecision<T extends HealerUnitSnapshot> {
  healTarget: T | null;
  followAlly: T | null;
  moveTarget: { x: number; y: number } | null;
  retreatingFromEnemy: boolean;
}

/**
 * Applies a healing pulse strictly to an allied troop without ever exceeding maxHp
 * and never healing structures/buildings/towers.
 */
export function applyAllyTroopHeal(
  target: { alive: boolean; entityType: string; hp: number; maxHp: number },
  healAmount: number
): number {
  if (!target.alive || target.entityType !== 'troop' || healAmount <= 0) return 0;
  const before = Math.max(0, target.hp);
  const capped = Math.min(target.maxHp, before + healAmount);
  const gained = Math.max(0, capped - before);
  target.hp = capped;
  return gained;
}

/**
 * Pure support AI for Clérigo Sanador:
 * - Never targets or pursues enemies.
 * - Heals wounded allied troops inside healRange prioritizing the lowest HP percentage.
 * - Walks behind allied troops (preferring non-healer frontliners or wounded allies)
 *   and keeps safe distance from nearby enemies.
 */
export function selectHealerTargetAndMove<T extends HealerUnitSnapshot>(
  cleric: T,
  allUnits: readonly T[],
  bounds: { minX: number; maxX: number; minY: number; maxY: number; riverY: number } = {
    minX: 20,
    maxX: 340,
    minY: 50,
    maxY: 530,
    riverY: 290
  }
): HealerDecision<T> {
  const healRange = HEALER_RANGE_PX;
  const backSign = cleric.team === 'blue' ? 1 : -1;

  let healTarget: T | null = null;
  let lowestRatio = 1;
  let bestHealDist = Infinity;

  let nearestWoundedOutside: T | null = null;
  let lowestOutsideRatio = 1;
  let bestOutsideDist = Infinity;

  let bestEscortAlly: T | null = null;
  let bestEscortScore = Infinity;

  let nearestEnemy: T | null = null;
  let nearestEnemyDist = Infinity;

  for (const other of allUnits) {
    if (!other.alive || other.isDying || other.id === cleric.id) continue;
    const edgeDist = Math.hypot(other.x - cleric.x, other.y - cleric.y) - other.radius - cleric.radius;

    if (other.team !== cleric.team) {
      if (other.entityType === 'troop' && edgeDist < nearestEnemyDist) {
        nearestEnemyDist = edgeDist;
        nearestEnemy = other;
      }
      continue;
    }

    // Only allied troops (never buildings/structures)
    if (other.entityType !== 'troop') continue;

    const maxHp = Math.max(1, other.maxHp);
    const ratio = other.hp / maxHp;
    const isWounded = other.hp < maxHp - 0.5;

    if (isWounded && edgeDist <= healRange) {
      if (
        ratio < lowestRatio - 0.005 ||
        (Math.abs(ratio - lowestRatio) <= 0.005 && edgeDist < bestHealDist)
      ) {
        lowestRatio = ratio;
        bestHealDist = edgeDist;
        healTarget = other;
      }
    } else if (isWounded) {
      if (
        ratio < lowestOutsideRatio - 0.04 ||
        (Math.abs(ratio - lowestOutsideRatio) <= 0.04 && edgeDist < bestOutsideDist)
      ) {
        lowestOutsideRatio = ratio;
        bestOutsideDist = edgeDist;
        nearestWoundedOutside = other;
      }
    }

    // Escort scoring: prefer frontline non-cleric troops ahead of/near cleric
    const nonClericPenalty = other.cardId === 'healer_cleric' ? 160 : 0;
    const score = edgeDist + nonClericPenalty;
    if (score < bestEscortScore) {
      bestEscortScore = score;
      bestEscortAlly = other;
    }
  }

  const followAlly = nearestWoundedOutside || bestEscortAlly;
  const safeEnemyDist = 56;
  const enemyTooClose = Boolean(nearestEnemy && nearestEnemyDist < safeEnemyDist);

  if (healTarget) {
    // Hold casting position unless an enemy gets dangerously close while idle
    return {
      healTarget,
      followAlly,
      moveTarget: null,
      retreatingFromEnemy: enemyTooClose
    };
  }

  let targetX = cleric.x;
  let targetY = cleric.y;
  let shouldMove = false;

  if (followAlly) {
    // Position behind the allied troop (toward cleric's side of the arena)
    const offsetBehind = Math.min(42, Math.max(28, healRange * 0.48));
    targetX = followAlly.x;
    targetY = followAlly.y + backSign * offsetBehind;
    shouldMove = Math.hypot(targetX - cleric.x, targetY - cleric.y) > 9;
  } else if (enemyTooClose && nearestEnemy) {
    // Alone with enemy approaching: fall back cautiously toward friendly half
    const dx = cleric.x - nearestEnemy.x;
    const dy = cleric.y - nearestEnemy.y;
    const d = Math.hypot(dx, dy) || 1;
    targetX = cleric.x + (dx / d) * 32;
    targetY = cleric.y + ((dy / d) * 0.65 + backSign * 0.35) * 38;
    shouldMove = true;
  }

  if (enemyTooClose && nearestEnemy && followAlly) {
    // Blend safety bias away from nearby enemy while staying behind ally
    const rx = cleric.x - nearestEnemy.x;
    const ry = cleric.y - nearestEnemy.y;
    const rd = Math.hypot(rx, ry) || 1;
    targetX += (rx / rd) * 22;
    targetY += ((ry / rd) * 0.55 + backSign * 0.45) * 22;
    shouldMove = true;
  }

  if (!shouldMove) {
    return {
      healTarget: null,
      followAlly,
      moveTarget: null,
      retreatingFromEnemy: enemyTooClose
    };
  }

  const clampedX = Math.max(bounds.minX + cleric.radius, Math.min(bounds.maxX - cleric.radius, targetX));
  const clampedY = Math.max(bounds.minY + cleric.radius, Math.min(bounds.maxY - cleric.radius, targetY));

  return {
    healTarget: null,
    followAlly,
    moveTarget: { x: clampedX, y: clampedY },
    retreatingFromEnemy: enemyTooClose
  };
}

/**
 * Smooth staff raise & crystal pulse envelope for Clérigo Sanador during heal casts.
 */
export function computeHealerStaffCastPose(attackProgress: number): {
  armRaiseX: number;
  armOpenY: number;
  forearmBendX: number;
  wristLiftX: number;
  crystalGlow: number;
} {
  if (attackProgress < 0) {
    return { armRaiseX: 0, armOpenY: 0, forearmBendX: 0, wristLiftX: 0, crystalGlow: 0 };
  }
  const p = Math.min(1, Math.max(0, attackProgress));
  // Smooth bell curve peaking at p = 0.46 (release moment of the healing sphere)
  const bell = p <= 0.46
    ? Math.sin((p / 0.46) * (Math.PI * 0.5))
    : Math.cos(((p - 0.46) / 0.54) * (Math.PI * 0.5));
  const env = Math.max(0, bell);
  return {
    armRaiseX: -0.48 * env,
    armOpenY: 0.16 * env,
    forearmBendX: -0.24 * env,
    wristLiftX: 0.18 * env,
    crystalGlow: env
  };
}







