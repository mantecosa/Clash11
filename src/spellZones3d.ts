import * as THREE from 'three';

export type BuffZoneKind = 'freeze' | 'rage' | 'poison';

export interface BuffZoneSyncInput {
  id: number;
  kind: 'freeze' | 'rage' | 'poison' | 'magma';
  team: 'blue' | 'red';
  x: number;
  y: number;
  radius: number;
  elapsed: number;
  duration: number;
}

export interface OrganicOffsetPoint {
  x: number;
  z: number;
  distFrac: number;
  angle: number;
}

export interface ZoneChoreographyState {
  phase: 'activation' | 'active' | 'disappearing';
  activationProgress: number;
  fadeIn: number;
  fadeOut: number;
  activeFade: number;
  crackProgress: number;
  burstPulse: number;
}

const CAM_PITCH_RAD = (48 * Math.PI) / 180;
const GOLDEN_ANGLE = 2.399963229728653;

const MAX_POOLED_SHARDS = 320;
const MAX_POOLED_BUBBLES = 220;
const MAX_POOLED_SPARKLES = 320;
const MAX_POOLED_VAPORS = 260;

// Module-scope reusable math objects (zero runtime GC)
const _tmpMat4 = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();
const _tmpCol = new THREE.Color();
const _zeroMat4 = new THREE.Matrix4().makeScale(0, 0, 0);

const FREEZE_SHARD_PALETTE = [0xe0f2fe, 0xbae6fd, 0x7dd3fc, 0x38bdf8];
const RAGE_MOTE_PALETTE = [0xef4444, 0xf97316, 0xdc2626, 0xfdba74];
const POISON_BUBBLE_PALETTE = [0x4ade80, 0x22c55e, 0x84cc16, 0xa3e635];
const POISON_VAPOR_PALETTE = [0x22c55e, 0x4ade80, 0x65a30d, 0x16a34a];
const FREEZE_MIST_PALETTE = [0xbae6fd, 0xe0f2fe, 0x7dd3fc];

export function hashZoneSeed(zoneId: number, index: number, salt = 0): number {
  let h = (Math.imul(zoneId | 0, 374761393) + Math.imul(index | 0, 668265263) + Math.imul(salt | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

/**
 * Generates deterministically jittered organic points inside a zone without
 * creating artificial concentric rings or circular borders.
 */
export function generateOrganicOffsets(
  zoneId: number,
  count: number,
  minFrac = 0.08,
  maxFrac = 0.88,
  minSepFrac = 0.14
): OrganicOffsetPoint[] {
  const pts: OrganicOffsetPoint[] = [];
  const lo = Math.max(0, minFrac);
  const hi = Math.max(lo + 0.05, Math.min(0.96, maxFrac));
  const loSq = lo * lo;
  const hiSq = hi * hi;

  for (let i = 0; i < count; i++) {
    let bestPt: OrganicOffsetPoint | null = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      const uR = hashZoneSeed(zoneId, i * 13 + attempt, 11);
      const uA = hashZoneSeed(zoneId, i * 17 + attempt, 29);
      const distFrac = Math.sqrt(loSq + uR * (hiSq - loSq));
      const angle = i * GOLDEN_ANGLE + (uA - 0.5) * 1.15 + hashZoneSeed(zoneId, 0, 3) * Math.PI * 2;
      const x = Math.cos(angle) * distFrac;
      const z = Math.sin(angle) * distFrac;
      const candidate: OrganicOffsetPoint = { x, z, distFrac, angle };

      let tooClose = false;
      if (minSepFrac > 0) {
        for (let j = 0; j < pts.length; j++) {
          const dx = pts[j].x - x;
          const dz = pts[j].z - z;
          if (dx * dx + dz * dz < minSepFrac * minSepFrac) {
            tooClose = true;
            break;
          }
        }
      }
      bestPt = candidate;
      if (!tooClose) break;
    }
    if (bestPt) pts.push(bestPt);
  }
  return pts;
}

export function computeZoneChoreography(
  kind: BuffZoneKind,
  elapsed: number,
  duration: number
): ZoneChoreographyState {
  const safeDur = Math.max(0.4, duration);
  const safeEl = Math.max(0, elapsed);
  const remaining = Math.max(0, safeDur - safeEl);

  const actDur = kind === 'rage' ? 0.36 : 0.42;
  const disDur = kind === 'rage' ? 0.52 : 0.62;

  const activationProgress = Math.min(1, safeEl / actDur);
  const fadeIn = Math.min(1, safeEl / (kind === 'rage' ? 0.14 : 0.18));
  const fadeOut = Math.min(1, remaining / disDur);
  const activeFade = Math.max(0, Math.min(fadeIn, fadeOut));

  let phase: 'activation' | 'active' | 'disappearing' = 'active';
  if (safeEl < actDur && remaining > disDur * 0.5) {
    phase = 'activation';
  } else if (remaining <= disDur) {
    phase = 'disappearing';
  }

  const crackProgress = phase === 'disappearing' ? Math.min(1, Math.max(0, 1 - remaining / disDur)) : 0;
  const burstPulse = safeEl < actDur ? Math.sin(activationProgress * Math.PI) : 0;

  return {
    phase,
    activationProgress,
    fadeIn,
    fadeOut,
    activeFade,
    crackProgress,
    burstPulse
  };
}

function buildCrystalGeometry(variant: 0 | 1 | 2): THREE.BufferGeometry {
  const positions: number[] = [];

  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  };

  const addFacetedSpire = (
    sides: number,
    baseRadius: number,
    midRadius: number,
    midY: number,
    tipY: number,
    offsetX: number,
    offsetZ: number,
    tiltX: number,
    tiltZ: number,
    tipBiasX: number,
    tipBiasZ: number
  ) => {
    const euler = new THREE.Euler(tiltX, 0, tiltZ);
    const quat = new THREE.Quaternion().setFromEuler(euler);
    const xform = (x: number, y: number, z: number): [number, number, number] => {
      const v = new THREE.Vector3(x, y, z).applyQuaternion(quat);
      return [v.x + offsetX, v.y, v.z + offsetZ];
    };

    const botRing: Array<[number, number, number]> = [];
    const midRing: Array<[number, number, number]> = [];

    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const jitterR = 0.86 + ((i * 37) % 10) * 0.028;
      const jitterH = 0.92 + ((i * 53) % 7) * 0.025;
      botRing.push(xform(Math.cos(a) * baseRadius * jitterR, 0, Math.sin(a) * baseRadius * jitterR));
      midRing.push(xform(Math.cos(a + 0.08) * midRadius * jitterR, midY * jitterH, Math.sin(a + 0.08) * midRadius * jitterR));
    }
    const apex = xform(tipBiasX, tipY, tipBiasZ);
    const botCenter = xform(0, 0, 0);

    for (let i = 0; i < sides; i++) {
      const n = (i + 1) % sides;
      const b0 = botRing[i];
      const b1 = botRing[n];
      const m0 = midRing[i];
      const m1 = midRing[n];

      // Lower faceted shaft (CCW outward)
      pushTri(b0[0], b0[1], b0[2], m0[0], m0[1], m0[2], m1[0], m1[1], m1[2]);
      pushTri(b0[0], b0[1], b0[2], m1[0], m1[1], m1[2], b1[0], b1[1], b1[2]);

      // Upper pyramidal crystal tip
      pushTri(m0[0], m0[1], m0[2], apex[0], apex[1], apex[2], m1[0], m1[1], m1[2]);

      // Base cap
      pushTri(botCenter[0], botCenter[1], botCenter[2], b1[0], b1[1], b1[2], b0[0], b0[1], b0[2]);
    }
  };

  if (variant === 0) {
    // Tall sharp primary spire + tiny basal ice tooth
    addFacetedSpire(6, 0.38, 0.24, 0.66, 1.0, 0, 0, 0.05, -0.04, 0.05, -0.03);
    addFacetedSpire(5, 0.20, 0.12, 0.28, 0.44, 0.20, 0.08, -0.26, 0.22, 0.02, 0.02);
  } else if (variant === 1) {
    // Asymmetric twin fused crystal cluster
    addFacetedSpire(6, 0.34, 0.22, 0.60, 0.94, -0.06, 0.02, -0.10, -0.14, -0.04, 0.02);
    addFacetedSpire(5, 0.26, 0.16, 0.42, 0.68, 0.18, -0.06, 0.18, 0.26, 0.03, -0.02);
  } else {
    // Broad jagged glacial crystal chunk
    addFacetedSpire(5, 0.46, 0.32, 0.54, 0.84, 0, 0, 0.08, 0.06, -0.05, 0.04);
    addFacetedSpire(5, 0.24, 0.15, 0.30, 0.50, -0.20, -0.12, 0.24, -0.24, -0.02, -0.02);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildWavyEnergyRingGeometry(): THREE.BufferGeometry {
  // 3D undulating shockwave ribbon hovering vertically off ground
  const segs = 48;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * Math.PI * 2;
    const wave = Math.sin(a * 5) * 0.28 + Math.cos(a * 3) * 0.16;
    const rInner = 0.84 + Math.sin(a * 4) * 0.03;
    const rOuter = 1.0 + Math.cos(a * 6) * 0.03;

    // Inner bottom vertex
    positions.push(Math.cos(a) * rInner, 0.15, Math.sin(a) * rInner);
    uvs.push(u, 0);

    // Outer crest vertex (lifted in 3D Y!)
    positions.push(Math.cos(a) * rOuter, 0.85 + wave, Math.sin(a) * rOuter);
    uvs.push(u, 1);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildKineticStreakGeometry(seed: number): THREE.BufferGeometry {
  // Irregular sinuous ground energy path (normalized to unit radius 1)
  const steps = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const baseAngle = hashZoneSeed(seed, 1, 7) * Math.PI * 2;
  const bendFreq = 2.4 + hashZoneSeed(seed, 2, 13) * 1.8;
  const bendAmp = 0.18 + hashZoneSeed(seed, 3, 19) * 0.14;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const along = -0.82 + t * 1.64;
    const perp = Math.sin(t * Math.PI * bendFreq + seed * 1.7) * bendAmp * Math.sin(t * Math.PI);
    const cos = Math.cos(baseAngle);
    const sin = Math.sin(baseAngle);
    const cx = along * cos - perp * sin;
    const cz = along * sin + perp * cos;
    const width = (0.042 + 0.03 * Math.sin(t * Math.PI)) * (t < 0.12 ? t / 0.12 : t > 0.88 ? (1 - t) / 0.12 : 1);
    const nx = -sin * width;
    const nz = cos * width;
    const yLift = 0.4 + Math.sin(t * Math.PI) * 0.9;

    positions.push(cx - nx, yLift, cz - nz);
    uvs.push(t, 0);
    positions.push(cx + nx, yLift, cz + nz);
    uvs.push(t, 1);
  }

  for (let i = 0; i < steps; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeCanvasTexture(
  sizeW: number,
  sizeH: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = sizeW;
  canvas.height = sizeH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, sizeW, sizeH);
  draw(ctx, sizeW, sizeH);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFrostCrustTexture(): THREE.CanvasTexture | null {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    // Asymmetric overlapping frost patches (no hard circular ring!)
    const lobes = 14;
    for (let i = 0; i < lobes; i++) {
      const ang = i * GOLDEN_ANGLE;
      const dist = (i === 0 ? 0 : 0.12 + ((i * 23) % 34) * 0.01) * w;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist;
      const r = w * (0.16 + ((i * 17) % 14) * 0.011);
      const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
      grad.addColorStop(0, i % 3 === 0 ? 'rgba(224, 247, 255, 0.58)' : 'rgba(125, 211, 252, 0.44)');
      grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.24)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine crystalline frost needles across terrain
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.42)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 42; i++) {
      const ang = hashZoneSeed(91, i, 3) * Math.PI * 2;
      const dist = Math.sqrt(hashZoneSeed(91, i, 7)) * w * 0.36;
      const sx = cx + Math.cos(ang) * dist;
      const sy = cy + Math.sin(ang) * dist;
      const len = 6 + hashZoneSeed(91, i, 13) * 14;
      const a = hashZoneSeed(91, i, 19) * Math.PI * 2;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(sx - Math.cos(a) * len, sy - Math.sin(a) * len);
      ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
      ctx.stroke();
    }
  });
}

function createFrostCrackTexture(): THREE.CanvasTexture | null {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const branches = 11;
    for (let b = 0; b < branches; b++) {
      let ang = (b / branches) * Math.PI * 2 + (hashZoneSeed(42, b, 1) - 0.5) * 0.38;
      let px = cx + Math.cos(ang) * 6;
      let py = cy + Math.sin(ang) * 6;
      const segs = 6;
      const pts: Array<[number, number]> = [[px, py]];
      for (let s = 1; s <= segs; s++) {
        ang += (hashZoneSeed(42, b * 11 + s, 5) - 0.5) * 0.72;
        const step = (w * 0.068) * (0.7 + hashZoneSeed(42, b * 13 + s, 9) * 0.5);
        px += Math.cos(ang) * step;
        py += Math.sin(ang) * step;
        pts.push([px, py]);
      }

      // Outer icy glow fissure
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
      ctx.stroke();

      // Crisp bright cyan-white fracture core
      ctx.strokeStyle = 'rgba(240, 249, 255, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
      ctx.stroke();

      // Secondary side fork
      if (pts.length > 3) {
        const fp = pts[2];
        const fAng = ang + (b % 2 === 0 ? 0.65 : -0.65);
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.68)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(fp[0], fp[1]);
        ctx.lineTo(fp[0] + Math.cos(fAng) * 26, fp[1] + Math.sin(fAng) * 26);
        ctx.stroke();
      }
    }
  });
}

function createRageEnergyTexture(): THREE.CanvasTexture | null {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    // Soft broken crimson/orange kinetic aura patches (no solid circle edge)
    for (let i = 0; i < 10; i++) {
      const a = i * GOLDEN_ANGLE;
      const dist = i === 0 ? 0 : w * (0.14 + (i % 4) * 0.055);
      const px = cx + Math.cos(a) * dist;
      const py = cy + Math.sin(a) * dist;
      const r = w * (0.20 + (i % 3) * 0.05);
      const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
      grad.addColorStop(0, i % 2 === 0 ? 'rgba(249, 115, 22, 0.34)' : 'rgba(239, 68, 68, 0.36)');
      grad.addColorStop(0.55, 'rgba(220, 38, 38, 0.16)');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dynamic kinetic arc tendrils
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const baseA = (i / 9) * Math.PI * 2 + 0.2;
      const rA = w * (0.22 + (i % 3) * 0.08);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(251, 146, 60, 0.62)' : 'rgba(248, 113, 113, 0.58)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy, rA, baseA, baseA + 0.72);
      ctx.stroke();
    }
  });
}

function createPoisonMiasmaTexture(): THREE.CanvasTexture | null {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    // Irregular organic toxic miasma lobes — zero circular outline
    for (let i = 0; i < 15; i++) {
      const ang = i * GOLDEN_ANGLE;
      const dist = i === 0 ? 0 : w * (0.10 + ((i * 19) % 30) * 0.01);
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist;
      const r = w * (0.18 + ((i * 13) % 12) * 0.012);
      const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
      grad.addColorStop(0, i % 3 === 0 ? 'rgba(132, 204, 22, 0.38)' : 'rgba(34, 197, 94, 0.36)');
      grad.addColorStop(0.55, 'rgba(22, 163, 74, 0.20)');
      grad.addColorStop(1, 'rgba(22, 163, 74, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function createMistPuffTexture(): THREE.CanvasTexture | null {
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    // Multi-lobe fluffy stylized toxic mist cloud puff
    const blobs = [
      [0, 0, 0.36],
      [-0.14, 0.06, 0.25],
      [0.15, 0.05, 0.26],
      [-0.06, -0.14, 0.24],
      [0.09, -0.12, 0.22]
    ];
    for (const [ox, oy, rad] of blobs) {
      const px = cx + ox * w;
      const py = cy + oy * h;
      const r = rad * w;
      const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.52)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function createSparkleTexture(): THREE.CanvasTexture | null {
  return makeCanvasTexture(64, 64, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.45);
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    halo.addColorStop(0.28, 'rgba(255, 255, 255, 0.55)');
    halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // 4-point crisp glint star
    ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
    ctx.beginPath();
    ctx.moveTo(cx, 3);
    ctx.quadraticCurveTo(cx + 3.5, cy - 3.5, w - 3, cy);
    ctx.quadraticCurveTo(cx + 3.5, cy + 3.5, cx, h - 3);
    ctx.quadraticCurveTo(cx - 3.5, cy + 3.5, 3, cy);
    ctx.quadraticCurveTo(cx - 3.5, cy - 3.5, cx, 3);
    ctx.closePath();
    ctx.fill();
  });
}

function createStreakTexture(): THREE.CanvasTexture | null {
  return makeCanvasTexture(128, 64, (ctx, w, h) => {
    const gradH = ctx.createLinearGradient(0, 0, w, 0);
    gradH.addColorStop(0, 'rgba(255, 255, 255, 0)');
    gradH.addColorStop(0.22, 'rgba(255, 255, 255, 0.85)');
    gradH.addColorStop(0.55, 'rgba(255, 255, 255, 1)');
    gradH.addColorStop(0.85, 'rgba(255, 255, 255, 0.85)');
    gradH.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gradH;
    ctx.fillRect(0, h * 0.25, w, h * 0.5);

    const maskV = ctx.createLinearGradient(0, 0, 0, h);
    maskV.addColorStop(0, 'rgba(255, 255, 255, 0)');
    maskV.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
    maskV.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = maskV;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  });
}

interface ShardParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  sx: number;
  sy: number;
  sz: number;
  life: number;
  maxLife: number;
  bounceGround: boolean;
  colorHex: number;
}

interface BubbleParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  baseX: number;
  baseZ: number;
  vy: number;
  wobbleAmp: number;
  wobbleFreq: number;
  phase: number;
  radius: number;
  life: number;
  maxLife: number;
  popped: boolean;
  colorHex: number;
}

interface SparkleParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  vSpin: number;
  baseSize: number;
  life: number;
  maxLife: number;
  colorHex: number;
}

interface VaporParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  vSpin: number;
  startSize: number;
  endSize: number;
  life: number;
  maxLife: number;
  colorHex: number;
}

interface FreezeCrystalEntry {
  mesh: THREE.Mesh;
  mat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  baseX: number;
  baseZ: number;
  burialY: number;
  targetScaleXZ: number;
  targetScaleY: number;
  baseRotX: number;
  baseRotY: number;
  baseRotZ: number;
  delay: number;
  baseEmissiveIntensity: number;
  shattered: boolean;
}

interface PoisonCloudPuffEntry {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseScale: number;
  orbitSpeed: number;
  orbitRadius: number;
  phase: number;
  baseOpacity: number;
  spinSpeed: number;
}

interface RageLineEntry {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  geo: THREE.BufferGeometry;
  phase: number;
  speed: number;
  baseOpacity: number;
}

interface ActiveBuffZoneRecord {
  id: number;
  kind: BuffZoneKind;
  group: THREE.Group;
  x: number;
  z: number;
  radius: number;
  disposableGeos: THREE.BufferGeometry[];
  disposableMats: THREE.Material[];
  particleAccum: number;
  secondaryAccum: number;
  activationBurstDone: boolean;

  // Freeze parts
  frostCrustMat?: THREE.MeshBasicMaterial;
  frostCrustMesh?: THREE.Mesh;
  frostCrackMat?: THREE.MeshBasicMaterial;
  frostCrackMesh?: THREE.Mesh;
  frostWaveMat?: THREE.MeshBasicMaterial;
  frostWaveMesh?: THREE.Mesh;
  crystals?: FreezeCrystalEntry[];

  // Rage parts
  rageBaseMat?: THREE.MeshBasicMaterial;
  rageBaseMesh?: THREE.Mesh;
  rageWaveAMat?: THREE.MeshBasicMaterial;
  rageWaveAMesh?: THREE.Mesh;
  rageWaveBMat?: THREE.MeshBasicMaterial;
  rageWaveBMesh?: THREE.Mesh;
  rageBurstMat?: THREE.MeshBasicMaterial;
  rageBurstMesh?: THREE.Mesh;
  rageLines?: RageLineEntry[];

  // Poison parts
  poisonBaseMat?: THREE.MeshBasicMaterial;
  poisonBaseMesh?: THREE.Mesh;
  cloudPuffs?: PoisonCloudPuffEntry[];
}

export class SpellZones3DManager {
  private scene: THREE.Scene | null = null;
  private isSoftwareGl = false;

  // Shared geometries & textures (created lazily, disposed on dispose())
  private groundQuadGeo: THREE.PlaneGeometry | null = null;
  private billboardGeo: THREE.PlaneGeometry | null = null;
  private wavyRingGeo: THREE.BufferGeometry | null = null;
  private crystalGeos: THREE.BufferGeometry[] = [];
  private shardGeo: THREE.OctahedronGeometry | null = null;
  private bubbleGeo: THREE.SphereGeometry | null = null;

  private frostCrustTex: THREE.CanvasTexture | null = null;
  private frostCrackTex: THREE.CanvasTexture | null = null;
  private rageEnergyTex: THREE.CanvasTexture | null = null;
  private poisonMiasmaTex: THREE.CanvasTexture | null = null;
  private mistPuffTex: THREE.CanvasTexture | null = null;
  private sparkleTex: THREE.CanvasTexture | null = null;
  private streakTex: THREE.CanvasTexture | null = null;

  // Pooled InstancedMeshes (zero runtime mesh/material allocations for particles)
  private shardInstanced: THREE.InstancedMesh | null = null;
  private shardMat: THREE.MeshBasicMaterial | null = null;
  private shardPool: ShardParticle[] = [];
  private shardCursor = 0;

  private bubbleInstanced: THREE.InstancedMesh | null = null;
  private bubbleMat: THREE.MeshStandardMaterial | null = null;
  private bubblePool: BubbleParticle[] = [];
  private bubbleCursor = 0;

  private sparkleInstanced: THREE.InstancedMesh | null = null;
  private sparkleMat: THREE.MeshBasicMaterial | null = null;
  private sparklePool: SparkleParticle[] = [];
  private sparkleCursor = 0;

  private vaporInstanced: THREE.InstancedMesh | null = null;
  private vaporMat: THREE.MeshBasicMaterial | null = null;
  private vaporPool: VaporParticle[] = [];
  private vaporCursor = 0;

  private activeZones = new Map<number, ActiveBuffZoneRecord>();

  constructor(isSoftwareGl = false) {
    this.isSoftwareGl = isSoftwareGl;
    this._initPools();
  }

  private _initPools(): void {
    this.shardPool = Array.from({ length: MAX_POOLED_SHARDS }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      gravity: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      vrz: 0,
      sx: 1,
      sy: 1,
      sz: 1,
      life: 0,
      maxLife: 0.5,
      bounceGround: false,
      colorHex: 0xffffff
    }));
    this.bubblePool = Array.from({ length: MAX_POOLED_BUBBLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      baseX: 0,
      baseZ: 0,
      vy: 8,
      wobbleAmp: 1.5,
      wobbleFreq: 4,
      phase: 0,
      radius: 1.5,
      life: 0,
      maxLife: 1.0,
      popped: false,
      colorHex: 0x4ade80
    }));
    this.sparklePool = Array.from({ length: MAX_POOLED_SPARKLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      vSpin: 0,
      baseSize: 2,
      life: 0,
      maxLife: 0.4,
      colorHex: 0xffffff
    }));
    this.vaporPool = Array.from({ length: MAX_POOLED_VAPORS }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      vSpin: 0,
      startSize: 6,
      endSize: 14,
      life: 0,
      maxLife: 0.9,
      colorHex: 0x22c55e
    }));
  }

  public attachToScene(scene: THREE.Scene, isSoftwareGl?: boolean): void {
    if (typeof isSoftwareGl === 'boolean') {
      this.isSoftwareGl = isSoftwareGl;
    }
    if (this.scene === scene && this.shardInstanced) return;
    this.detachFromScene();
    this.scene = scene;
    this._ensureSharedResources();

    if (this.shardGeo && this.shardMat) {
      const im = new THREE.InstancedMesh(this.shardGeo, this.shardMat, MAX_POOLED_SHARDS);
      im.frustumCulled = false;
      im.renderOrder = 14;
      for (let i = 0; i < MAX_POOLED_SHARDS; i++) {
        im.setMatrixAt(i, _zeroMat4);
        im.setColorAt(i, _tmpCol.setHex(0xffffff));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      scene.add(im);
      this.shardInstanced = im;
    }

    if (this.bubbleGeo && this.bubbleMat) {
      const im = new THREE.InstancedMesh(this.bubbleGeo, this.bubbleMat, MAX_POOLED_BUBBLES);
      im.frustumCulled = false;
      im.renderOrder = 14;
      for (let i = 0; i < MAX_POOLED_BUBBLES; i++) {
        im.setMatrixAt(i, _zeroMat4);
        im.setColorAt(i, _tmpCol.setHex(0x4ade80));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      scene.add(im);
      this.bubbleInstanced = im;
    }

    if (this.billboardGeo && this.sparkleMat) {
      const im = new THREE.InstancedMesh(this.billboardGeo, this.sparkleMat, MAX_POOLED_SPARKLES);
      im.frustumCulled = false;
      im.renderOrder = 15;
      for (let i = 0; i < MAX_POOLED_SPARKLES; i++) {
        im.setMatrixAt(i, _zeroMat4);
        im.setColorAt(i, _tmpCol.setHex(0xffffff));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      scene.add(im);
      this.sparkleInstanced = im;
    }

    if (this.billboardGeo && this.vaporMat) {
      const im = new THREE.InstancedMesh(this.billboardGeo, this.vaporMat, MAX_POOLED_VAPORS);
      im.frustumCulled = false;
      im.renderOrder = 13;
      for (let i = 0; i < MAX_POOLED_VAPORS; i++) {
        im.setMatrixAt(i, _zeroMat4);
        im.setColorAt(i, _tmpCol.setHex(0x22c55e));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      scene.add(im);
      this.vaporInstanced = im;
    }
  }

  private _ensureSharedResources(): void {
    if (!this.groundQuadGeo) {
      this.groundQuadGeo = new THREE.PlaneGeometry(2, 2);
    }
    if (!this.billboardGeo) {
      this.billboardGeo = new THREE.PlaneGeometry(1, 1);
    }
    if (!this.wavyRingGeo) {
      this.wavyRingGeo = buildWavyEnergyRingGeometry();
    }
    if (this.crystalGeos.length === 0) {
      this.crystalGeos = [buildCrystalGeometry(0), buildCrystalGeometry(1), buildCrystalGeometry(2)];
    }
    if (!this.shardGeo) {
      this.shardGeo = new THREE.OctahedronGeometry(0.5, 0);
    }
    if (!this.bubbleGeo) {
      this.bubbleGeo = new THREE.SphereGeometry(0.5, 10, 8);
    }

    if (!this.frostCrustTex) this.frostCrustTex = createFrostCrustTexture();
    if (!this.frostCrackTex) this.frostCrackTex = createFrostCrackTexture();
    if (!this.rageEnergyTex) this.rageEnergyTex = createRageEnergyTexture();
    if (!this.poisonMiasmaTex) this.poisonMiasmaTex = createPoisonMiasmaTexture();
    if (!this.mistPuffTex) this.mistPuffTex = createMistPuffTexture();
    if (!this.sparkleTex) this.sparkleTex = createSparkleTexture();
    if (!this.streakTex) this.streakTex = createStreakTexture();

    if (!this.shardMat) {
      this.shardMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      });
    }
    if (!this.bubbleMat) {
      this.bubbleMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x16a34a,
        emissiveIntensity: 0.36,
        roughness: 0.14,
        metalness: 0.08,
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      });
    }
    if (!this.sparkleMat) {
      this.sparkleMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        ...(this.sparkleTex ? { map: this.sparkleTex } : {}),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
    }
    if (!this.vaporMat) {
      this.vaporMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        ...(this.mistPuffTex ? { map: this.mistPuffTex } : {}),
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        side: THREE.DoubleSide
      });
    }
  }

  public getActiveZoneCount(): number {
    return this.activeZones.size;
  }

  public hasActive(): boolean {
    if (this.activeZones.size > 0) return true;
    for (let i = 0; i < this.shardPool.length; i++) if (this.shardPool[i].active) return true;
    for (let i = 0; i < this.bubblePool.length; i++) if (this.bubblePool[i].active) return true;
    for (let i = 0; i < this.sparklePool.length; i++) if (this.sparklePool[i].active) return true;
    for (let i = 0; i < this.vaporPool.length; i++) if (this.vaporPool[i].active) return true;
    return false;
  }

  public getActiveParticleCounts(): { shards: number; bubbles: number; sparkles: number; vapors: number } {
    let shards = 0;
    let bubbles = 0;
    let sparkles = 0;
    let vapors = 0;
    for (let i = 0; i < this.shardPool.length; i++) if (this.shardPool[i].active) shards++;
    for (let i = 0; i < this.bubblePool.length; i++) if (this.bubblePool[i].active) bubbles++;
    for (let i = 0; i < this.sparklePool.length; i++) if (this.sparklePool[i].active) sparkles++;
    for (let i = 0; i < this.vaporPool.length; i++) if (this.vaporPool[i].active) vapors++;
    return { shards, bubbles, sparkles, vapors };
  }

  private _spawnShard(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    gravity: number,
    sx: number,
    sy: number,
    sz: number,
    life: number,
    colorHex: number,
    bounceGround = false
  ): void {
    const idx = this.shardCursor;
    this.shardCursor = (this.shardCursor + 1) % MAX_POOLED_SHARDS;
    const p = this.shardPool[idx];
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.gravity = gravity;
    p.rx = Math.random() * Math.PI * 2;
    p.ry = Math.random() * Math.PI * 2;
    p.rz = Math.random() * Math.PI * 2;
    p.vrx = (Math.random() - 0.5) * 9;
    p.vry = (Math.random() - 0.5) * 9;
    p.vrz = (Math.random() - 0.5) * 9;
    p.sx = sx;
    p.sy = sy;
    p.sz = sz;
    p.life = Math.max(0.05, life);
    p.maxLife = p.life;
    p.bounceGround = bounceGround;
    p.colorHex = colorHex;
  }

  private _spawnBubble(
    x: number,
    y: number,
    z: number,
    vy: number,
    radius: number,
    life: number,
    colorHex: number
  ): void {
    const idx = this.bubbleCursor;
    this.bubbleCursor = (this.bubbleCursor + 1) % MAX_POOLED_BUBBLES;
    const p = this.bubblePool[idx];
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.baseX = x;
    p.baseZ = z;
    p.vy = vy;
    p.wobbleAmp = 1.2 + Math.random() * 2.2;
    p.wobbleFreq = 3.2 + Math.random() * 2.8;
    p.phase = Math.random() * Math.PI * 2;
    p.radius = radius;
    p.life = Math.max(0.1, life);
    p.maxLife = p.life;
    p.popped = false;
    p.colorHex = colorHex;
  }

  private _spawnSparkle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    baseSize: number,
    life: number,
    colorHex: number
  ): void {
    const idx = this.sparkleCursor;
    this.sparkleCursor = (this.sparkleCursor + 1) % MAX_POOLED_SPARKLES;
    const p = this.sparklePool[idx];
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.spin = Math.random() * Math.PI * 2;
    p.vSpin = (Math.random() - 0.5) * 5.0;
    p.baseSize = baseSize;
    p.life = Math.max(0.05, life);
    p.maxLife = p.life;
    p.colorHex = colorHex;
  }

  private _spawnVapor(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    startSize: number,
    endSize: number,
    life: number,
    colorHex: number
  ): void {
    const idx = this.vaporCursor;
    this.vaporCursor = (this.vaporCursor + 1) % MAX_POOLED_VAPORS;
    const p = this.vaporPool[idx];
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.spin = Math.random() * Math.PI * 2;
    p.vSpin = (Math.random() - 0.5) * 1.4;
    p.startSize = startSize;
    p.endSize = endSize;
    p.life = Math.max(0.08, life);
    p.maxLife = p.life;
    p.colorHex = colorHex;
  }

  public emitUnitRageParticles(
    x: number,
    y3d: number,
    z: number,
    dx: number,
    dy: number,
    unitHeight3d: number,
    isMoving: boolean
  ): void {
    const ang = Math.random() * Math.PI * 2;
    const spread = 4.5 + Math.random() * 4.0;
    const px = x - dx * (isMoving ? 3.5 : 0) + Math.cos(ang) * spread;
    const py = Math.max(2, y3d + unitHeight3d * (0.24 + Math.random() * 0.45));
    const pz = z - dy * (isMoving ? 3.5 : 0) + Math.sin(ang) * spread;
    const col = RAGE_MOTE_PALETTE[Math.floor(Math.random() * RAGE_MOTE_PALETTE.length)];

    this._spawnShard(
      px,
      py,
      pz,
      -dx * 10 + (Math.random() - 0.5) * 7,
      16 + Math.random() * 14,
      -dy * 10 + (Math.random() - 0.5) * 7,
      -10,
      0.85,
      1.65,
      0.85,
      0.30 + Math.random() * 0.14,
      col,
      false
    );

    if (Math.random() < 0.65) {
      const sAng = Math.random() * Math.PI * 2;
      this._spawnSparkle(
        x + Math.cos(sAng) * (5 + Math.random() * 5),
        Math.max(3, y3d + unitHeight3d * (0.35 + Math.random() * 0.5)),
        z + Math.sin(sAng) * (5 + Math.random() * 5),
        Math.cos(sAng) * 4,
        10 + Math.random() * 10,
        Math.sin(sAng) * 4,
        3.6 + Math.random() * 2.4,
        0.24 + Math.random() * 0.12,
        Math.random() < 0.5 ? 0xfca5a5 : 0xfdba74
      );
    }
  }

  private _createFreezeZone(z: BuffZoneSyncInput): ActiveBuffZoneRecord {
    const group = new THREE.Group();
    const radius = Math.max(10, z.radius);
    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    // 1. Irregular dendritic frost terrain patch (no circle edge)
    const frostCrustMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      ...(this.frostCrustTex ? { map: this.frostCrustTex } : {}),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const frostCrustMesh = new THREE.Mesh(this.groundQuadGeo!, frostCrustMat);
    frostCrustMesh.rotation.set(-Math.PI / 2, 0, hashZoneSeed(z.id, 1, 2) * Math.PI * 2);
    frostCrustMesh.position.y = 0.25;
    frostCrustMesh.scale.set(radius * 1.12, radius * 1.12, 1);
    frostCrustMesh.renderOrder = 2;
    group.add(frostCrustMesh);
    disposableMats.push(frostCrustMat);

    // 2. Jagged glacial ground fissures radiating across the frozen terrain
    const frostCrackMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      ...(this.frostCrackTex ? { map: this.frostCrackTex } : {}),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const frostCrackMesh = new THREE.Mesh(this.groundQuadGeo!, frostCrackMat);
    frostCrackMesh.rotation.set(-Math.PI / 2, 0, hashZoneSeed(z.id, 2, 5) * Math.PI * 2);
    frostCrackMesh.position.y = 0.38;
    frostCrackMesh.scale.set(radius * 0.98, radius * 0.98, 1);
    frostCrackMesh.renderOrder = 3;
    group.add(frostCrackMesh);
    disposableMats.push(frostCrackMat);

    // 3. Activation frost shockwave ring (3D sculpted wave, hidden after activation)
    const frostWaveMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const frostWaveMesh = new THREE.Mesh(this.wavyRingGeo!, frostWaveMat);
    frostWaveMesh.position.y = 0.15;
    frostWaveMesh.renderOrder = 5;
    group.add(frostWaveMesh);
    disposableMats.push(frostWaveMat);

    // 4. Organic 3D faceted ice spikes & clusters distributed naturally inside the buff radius
    const crystalCount = Math.max(12, Math.min(20, Math.round(radius * 0.21)));
    const offsets = generateOrganicOffsets(z.id, crystalCount, 0.08, 0.88, 0.17);
    const crystals: FreezeCrystalEntry[] = [];

    for (let i = 0; i < offsets.length; i++) {
      const pt = offsets[i];
      const variant = Math.floor(hashZoneSeed(z.id, i, 31) * 3) % 3;
      const cGeo = this.crystalGeos[variant];
      const tintPick = hashZoneSeed(z.id, i, 41);
      const baseColor = tintPick < 0.35 ? 0xbae6fd : tintPick < 0.72 ? 0x7dd3fc : 0xe0f2fe;
      const baseEmissive = tintPick < 0.5 ? 0x0ea5e9 : 0x38bdf8;
      const baseEmissiveIntensity = 0.24 + hashZoneSeed(z.id, i, 47) * 0.16;

      const mat = this.isSoftwareGl
        ? new THREE.MeshStandardMaterial({
            color: baseColor,
            emissive: baseEmissive,
            emissiveIntensity: baseEmissiveIntensity,
            roughness: 0.18,
            metalness: 0.10,
            flatShading: true,
            transparent: true,
            opacity: 0.86
          })
        : new THREE.MeshPhysicalMaterial({
            color: baseColor,
            emissive: baseEmissive,
            emissiveIntensity: baseEmissiveIntensity,
            roughness: 0.14,
            metalness: 0.04,
            clearcoat: 1.0,
            clearcoatRoughness: 0.10,
            ior: 1.31,
            flatShading: true,
            transparent: true,
            opacity: 0.86
          });

      const mesh = new THREE.Mesh(cGeo, mat);
      const hScale = (6.5 + hashZoneSeed(z.id, i, 53) * 11.5) * (1.08 - pt.distFrac * 0.24);
      const xzScale = (3.4 + hashZoneSeed(z.id, i, 59) * 4.4) * (variant === 2 ? 1.18 : 1.0);
      const burialY = -(0.6 + hashZoneSeed(z.id, i, 61) * 1.6);
      const tiltX = (hashZoneSeed(z.id, i, 67) - 0.5) * 0.52;
      const tiltZ = (hashZoneSeed(z.id, i, 71) - 0.5) * 0.52;
      const yawY = hashZoneSeed(z.id, i, 73) * Math.PI * 2;
      const bx = pt.x * radius;
      const bz = pt.z * radius;

      mesh.position.set(bx, burialY, bz);
      mesh.rotation.set(tiltX, yawY, tiltZ);
      mesh.scale.set(0.01, 0.01, 0.01);
      mesh.renderOrder = 6;
      group.add(mesh);
      disposableMats.push(mat);

      crystals.push({
        mesh,
        mat,
        baseX: bx,
        baseZ: bz,
        burialY,
        targetScaleXZ: xzScale,
        targetScaleY: hScale,
        baseRotX: tiltX,
        baseRotY: yawY,
        baseRotZ: tiltZ,
        delay: pt.distFrac * 0.20 + hashZoneSeed(z.id, i, 79) * 0.08,
        baseEmissiveIntensity,
        shattered: false
      });
    }

    group.position.set(z.x, 0, z.y);
    this.scene?.add(group);

    return {
      id: z.id,
      kind: 'freeze',
      group,
      x: z.x,
      z: z.y,
      radius,
      disposableGeos,
      disposableMats,
      particleAccum: 0,
      secondaryAccum: 0,
      activationBurstDone: false,
      frostCrustMat,
      frostCrustMesh,
      frostCrackMat,
      frostCrackMesh,
      frostWaveMat,
      frostWaveMesh,
      crystals
    };
  }

  private _createRageZone(z: BuffZoneSyncInput): ActiveBuffZoneRecord {
    const group = new THREE.Group();
    const radius = Math.max(10, z.radius);
    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    // 1. Irregular organic crimson-orange kinetic terrain aura
    const rageBaseMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      ...(this.rageEnergyTex ? { map: this.rageEnergyTex } : {}),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const rageBaseMesh = new THREE.Mesh(this.groundQuadGeo!, rageBaseMat);
    rageBaseMesh.rotation.set(-Math.PI / 2, 0, hashZoneSeed(z.id, 3, 9) * Math.PI * 2);
    rageBaseMesh.position.y = 0.28;
    rageBaseMesh.scale.set(radius * 1.08, radius * 1.08, 1);
    rageBaseMesh.renderOrder = 2;
    group.add(rageBaseMesh);
    disposableMats.push(rageBaseMat);

    // 2. Two undulating 3D kinetic shockwave crests expanding dynamically
    const rageWaveAMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const rageWaveAMesh = new THREE.Mesh(this.wavyRingGeo!, rageWaveAMat);
    rageWaveAMesh.position.y = 0.2;
    rageWaveAMesh.renderOrder = 4;
    group.add(rageWaveAMesh);
    disposableMats.push(rageWaveAMat);

    const rageWaveBMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const rageWaveBMesh = new THREE.Mesh(this.wavyRingGeo!, rageWaveBMat);
    rageWaveBMesh.position.y = 0.25;
    rageWaveBMesh.renderOrder = 4;
    group.add(rageWaveBMesh);
    disposableMats.push(rageWaveBMat);

    // 3. Activation 3D energy burst wave
    const rageBurstMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const rageBurstMesh = new THREE.Mesh(this.wavyRingGeo!, rageBurstMat);
    rageBurstMesh.position.y = 0.3;
    rageBurstMesh.renderOrder = 5;
    group.add(rageBurstMesh);
    disposableMats.push(rageBurstMat);

    // 4. Irregular luminous kinetic lines running across the battlefield surface
    const rageLines: RageLineEntry[] = [];
    for (let i = 0; i < 4; i++) {
      const geo = buildKineticStreakGeometry(z.id * 19 + i * 7);
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xf87171 : 0xfb923c,
        ...(this.streakTex ? { map: this.streakTex } : {}),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.scale.set(radius * 0.94, 1, radius * 0.94);
      mesh.position.y = 0.22;
      mesh.renderOrder = 3;
      group.add(mesh);
      disposableGeos.push(geo);
      disposableMats.push(mat);
      rageLines.push({
        mesh,
        mat,
        geo,
        phase: hashZoneSeed(z.id, i, 83) * Math.PI * 2,
        speed: 2.2 + hashZoneSeed(z.id, i, 89) * 1.8,
        baseOpacity: 0.45 + hashZoneSeed(z.id, i, 97) * 0.25
      });
    }

    group.position.set(z.x, 0, z.y);
    this.scene?.add(group);

    return {
      id: z.id,
      kind: 'rage',
      group,
      x: z.x,
      z: z.y,
      radius,
      disposableGeos,
      disposableMats,
      particleAccum: 0,
      secondaryAccum: 0,
      activationBurstDone: false,
      rageBaseMat,
      rageBaseMesh,
      rageWaveAMat,
      rageWaveAMesh,
      rageWaveBMat,
      rageWaveBMesh,
      rageBurstMat,
      rageBurstMesh,
      rageLines
    };
  }

  private _createPoisonZone(z: BuffZoneSyncInput): ActiveBuffZoneRecord {
    const group = new THREE.Group();
    const radius = Math.max(10, z.radius);
    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    // 1. Irregular organic ground miasma base (no hard green disc)
    const poisonBaseMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      ...(this.poisonMiasmaTex ? { map: this.poisonMiasmaTex } : {}),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const poisonBaseMesh = new THREE.Mesh(this.groundQuadGeo!, poisonBaseMat);
    poisonBaseMesh.rotation.set(-Math.PI / 2, 0, hashZoneSeed(z.id, 4, 12) * Math.PI * 2);
    poisonBaseMesh.position.y = 0.25;
    poisonBaseMesh.scale.set(radius * 1.06, radius * 1.06, 1);
    poisonBaseMesh.renderOrder = 2;
    group.add(poisonBaseMesh);
    disposableMats.push(poisonBaseMat);

    // 2. Multi-layered translucent 3D volumetric toxic mist cloud puffs hovering low over terrain
    const puffOffsets = generateOrganicOffsets(z.id, 13, 0.05, 0.80, 0.18);
    const cloudPuffs: PoisonCloudPuffEntry[] = [];

    for (let i = 0; i < puffOffsets.length; i++) {
      const pt = puffOffsets[i];
      const palettePick = POISON_VAPOR_PALETTE[i % POISON_VAPOR_PALETTE.length];
      const baseOpacity = 0.19 + hashZoneSeed(z.id, i, 101) * 0.12;
      const mat = new THREE.MeshBasicMaterial({
        color: palettePick,
        ...(this.mistPuffTex ? { map: this.mistPuffTex } : {}),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(this.billboardGeo!, mat);
      const bx = pt.x * radius;
      const bz = pt.z * radius;
      const by = 3.2 + hashZoneSeed(z.id, i, 103) * 6.5;
      const baseScale = radius * (0.44 + hashZoneSeed(z.id, i, 107) * 0.26);

      mesh.position.set(bx, by, bz);
      mesh.rotation.set(-CAM_PITCH_RAD, 0, hashZoneSeed(z.id, i, 109) * Math.PI * 2, 'XYZ');
      mesh.scale.setScalar(baseScale);
      mesh.renderOrder = 13;
      group.add(mesh);
      disposableMats.push(mat);

      cloudPuffs.push({
        mesh,
        mat,
        baseX: bx,
        baseY: by,
        baseZ: bz,
        baseScale,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.45 + hashZoneSeed(z.id, i, 113) * 0.45),
        orbitRadius: 3.5 + hashZoneSeed(z.id, i, 127) * 5.0,
        phase: hashZoneSeed(z.id, i, 131) * Math.PI * 2,
        baseOpacity,
        spinSpeed: (i % 2 === 0 ? 0.22 : -0.22)
      });
    }

    group.position.set(z.x, 0, z.y);
    this.scene?.add(group);

    return {
      id: z.id,
      kind: 'poison',
      group,
      x: z.x,
      z: z.y,
      radius,
      disposableGeos,
      disposableMats,
      particleAccum: 0,
      secondaryAccum: 0,
      activationBurstDone: false,
      poisonBaseMat,
      poisonBaseMesh,
      cloudPuffs
    };
  }

  private _triggerActivationBurst(rec: ActiveBuffZoneRecord): void {
    rec.activationBurstDone = true;
    const { x, z, radius, kind } = rec;

    if (kind === 'freeze') {
      // Outward icy mist puffs & cyan-white crystal sparkles
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
        const spd = 28 + Math.random() * 24;
        this._spawnVapor(
          x + Math.cos(ang) * 8,
          2.5 + Math.random() * 2,
          z + Math.sin(ang) * 8,
          Math.cos(ang) * spd,
          4 + Math.random() * 6,
          Math.sin(ang) * spd,
          10,
          24,
          0.42 + Math.random() * 0.16,
          FREEZE_MIST_PALETTE[i % FREEZE_MIST_PALETTE.length]
        );
      }
      for (let i = 0; i < 16; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.random() * radius * 0.72;
        this._spawnSparkle(
          x + Math.cos(ang) * dist,
          3 + Math.random() * 10,
          z + Math.sin(ang) * dist,
          Math.cos(ang) * 16,
          14 + Math.random() * 16,
          Math.sin(ang) * 16,
          5.2 + Math.random() * 4.0,
          0.35 + Math.random() * 0.18,
          i % 2 === 0 ? 0xe0f2fe : 0x7dd3fc
        );
      }
    } else if (kind === 'rage') {
      // Rising crimson-orange kinetic motes & sharp empowerment flashes
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.25;
        const dist = radius * (0.15 + Math.random() * 0.65);
        this._spawnShard(
          x + Math.cos(ang) * dist,
          2 + Math.random() * 4,
          z + Math.sin(ang) * dist,
          Math.cos(ang) * 20,
          28 + Math.random() * 22,
          Math.sin(ang) * 20,
          -12,
          1.1,
          2.2,
          1.1,
          0.38 + Math.random() * 0.18,
          RAGE_MOTE_PALETTE[i % RAGE_MOTE_PALETTE.length],
          false
        );
      }
      for (let i = 0; i < 10; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.random() * radius * 0.68;
        this._spawnSparkle(
          x + Math.cos(ang) * dist,
          3 + Math.random() * 7,
          z + Math.sin(ang) * dist,
          Math.cos(ang) * 14,
          12 + Math.random() * 12,
          Math.sin(ang) * 14,
          6.0 + Math.random() * 4.5,
          0.26 + Math.random() * 0.14,
          i % 2 === 0 ? 0xfca5a5 : 0xfdba74
        );
      }
    } else if (kind === 'poison') {
      // Compact toxic green cloud burst, outward particles, and initial bubbles
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + Math.random() * 0.35;
        const spd = 22 + Math.random() * 20;
        this._spawnVapor(
          x + Math.cos(ang) * 6,
          3.5 + Math.random() * 3,
          z + Math.sin(ang) * 6,
          Math.cos(ang) * spd,
          6 + Math.random() * 8,
          Math.sin(ang) * spd,
          14,
          32,
          0.52 + Math.random() * 0.20,
          POISON_VAPOR_PALETTE[i % POISON_VAPOR_PALETTE.length]
        );
      }
      for (let i = 0; i < 10; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.random() * radius * 0.72;
        this._spawnBubble(
          x + Math.cos(ang) * dist,
          2.0 + Math.random() * 2,
          z + Math.sin(ang) * dist,
          10 + Math.random() * 8,
          1.2 + Math.random() * 1.4,
          0.65 + Math.random() * 0.45,
          POISON_BUBBLE_PALETTE[i % POISON_BUBBLE_PALETTE.length]
        );
      }
    }
  }

  private _updateFreezeZone(rec: ActiveBuffZoneRecord, z: BuffZoneSyncInput, dt: number, time: number): void {
    const ch = computeZoneChoreography('freeze', z.elapsed, z.duration);
    const radius = rec.radius;

    if (rec.frostCrustMat && rec.frostCrustMesh) {
      const spreadScale = radius * (0.45 + 0.67 * Math.min(1, ch.activationProgress * 1.25));
      rec.frostCrustMesh.scale.set(spreadScale, spreadScale, 1);
      rec.frostCrustMat.opacity = 0.78 * ch.activeFade;
    }

    if (rec.frostCrackMat && rec.frostCrackMesh) {
      const crackScale = radius * (0.35 + 0.64 * Math.min(1, ch.activationProgress * 1.4));
      rec.frostCrackMesh.scale.set(crackScale, crackScale, 1);
      const actGlow = ch.phase === 'activation' ? 0.35 * ch.burstPulse : 0;
      rec.frostCrackMat.opacity = Math.min(0.95, (0.58 + actGlow) * ch.activeFade);
    }

    if (rec.frostWaveMesh && rec.frostWaveMat) {
      if (ch.activationProgress < 0.99) {
        rec.frostWaveMesh.visible = true;
        const rWave = radius * (0.18 + 0.96 * ch.activationProgress);
        const hWave = 3.2 * (1 - ch.activationProgress * 0.4);
        rec.frostWaveMesh.scale.set(rWave, hWave, rWave);
        rec.frostWaveMat.opacity = (1 - ch.activationProgress) * 0.75;
      } else {
        rec.frostWaveMesh.visible = false;
      }
    }

    if (rec.crystals) {
      for (let i = 0; i < rec.crystals.length; i++) {
        const cr = rec.crystals[i];
        // Staggered emergence during activation
        const localAct = Math.max(0, Math.min(1, (z.elapsed - cr.delay) / 0.22));
        // Elastic pop-in
        const emergeScale =
          localAct <= 0
            ? 0.001
            : localAct < 1
              ? Math.sin(localAct * Math.PI * 0.5) * (1 + Math.sin(localAct * Math.PI) * 0.14)
              : 1;

        let shatterShrink = 1;
        let jitterX = 0;
        let jitterZ = 0;
        let crackGlow = 0;

        if (ch.phase === 'disappearing') {
          const cp = ch.crackProgress;
          if (cp < 0.55) {
            const vib = Math.sin(time * 52 + i * 2.1) * (0.4 + cp * 0.9);
            jitterX = vib;
            jitterZ = Math.cos(time * 48 + i * 1.7) * (0.4 + cp * 0.9);
            crackGlow = 0.45 * (cp / 0.55);
          }
          if (cp >= 0.42 && !cr.shattered) {
            cr.shattered = true;
            const wx = rec.x + cr.baseX;
            const wz = rec.z + cr.baseZ;
            const pieces = 3;
            for (let p = 0; p < pieces; p++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 16 + Math.random() * 24;
              this._spawnShard(
                wx + Math.cos(ang) * 2,
                3 + Math.random() * (cr.targetScaleY * 0.55),
                wz + Math.sin(ang) * 2,
                Math.cos(ang) * spd,
                18 + Math.random() * 22,
                Math.sin(ang) * spd,
                72,
                1.4 + Math.random() * 1.3,
                2.0 + Math.random() * 1.5,
                1.4 + Math.random() * 1.3,
                0.42 + Math.random() * 0.22,
                FREEZE_SHARD_PALETTE[(i + p) % FREEZE_SHARD_PALETTE.length],
                true
              );
            }
          }
          shatterShrink = Math.max(0.001, 1 - Math.pow(cp, 1.35));
        }

        const finalXZ = cr.targetScaleXZ * emergeScale * shatterShrink;
        const finalY = cr.targetScaleY * emergeScale * shatterShrink;
        cr.mesh.position.set(cr.baseX + jitterX, cr.burialY * shatterShrink, cr.baseZ + jitterZ);
        cr.mesh.scale.set(finalXZ, finalY, finalXZ);
        cr.mat.opacity = 0.86 * Math.min(1, localAct * 1.4) * (1 - ch.crackProgress * 0.85);
        cr.mat.emissiveIntensity =
          cr.baseEmissiveIntensity +
          crackGlow +
          0.12 * Math.sin(time * 3.8 + i * 1.7);
      }
    }

    // Persistent snow flakes & subtle cyan glints
    if (ch.phase !== 'disappearing' || ch.fadeOut > 0.35) {
      rec.particleAccum += dt;
      while (rec.particleAccum >= 0.065) {
        rec.particleAccum -= 0.065;
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * radius * 0.88;
        this._spawnShard(
          rec.x + Math.cos(ang) * dist,
          12 + Math.random() * 18,
          rec.z + Math.sin(ang) * dist,
          (Math.random() - 0.5) * 8,
          -(5 + Math.random() * 6),
          (Math.random() - 0.5) * 8,
          0,
          0.75,
          0.75,
          0.75,
          0.72 + Math.random() * 0.35,
          Math.random() < 0.65 ? 0xf0f9ff : 0xbae6fd,
          false
        );
      }
      rec.secondaryAccum += dt;
      while (rec.secondaryAccum >= 0.14) {
        rec.secondaryAccum -= 0.14;
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * radius * 0.84;
        this._spawnSparkle(
          rec.x + Math.cos(ang) * dist,
          2.5 + Math.random() * 10,
          rec.z + Math.sin(ang) * dist,
          0,
          2.5 + Math.random() * 4,
          0,
          3.4 + Math.random() * 2.8,
          0.32 + Math.random() * 0.18,
          Math.random() < 0.5 ? 0x7dd3fc : 0xe0f2fe
        );
      }
    }
  }

  private _updateRageZone(rec: ActiveBuffZoneRecord, z: BuffZoneSyncInput, dt: number, time: number): void {
    const ch = computeZoneChoreography('rage', z.elapsed, z.duration);
    const radius = rec.radius;

    if (rec.rageBaseMesh && rec.rageBaseMat) {
      rec.rageBaseMesh.rotation.z += dt * 0.55;
      const pulse = 0.96 + 0.05 * Math.sin(time * 6.5 + z.id);
      rec.rageBaseMesh.scale.set(radius * 1.06 * pulse, radius * 1.06 * pulse, 1);
      rec.rageBaseMat.opacity = 0.64 * ch.activeFade;
    }

    // Dual staggered 3D kinetic shockwave crests expanding smoothly
    const waveSpeed = 1.05;
    if (rec.rageWaveAMesh && rec.rageWaveAMat) {
      const pA = (time * waveSpeed + z.id * 0.17) % 1;
      const rA = radius * (0.22 + 0.78 * pA);
      rec.rageWaveAMesh.scale.set(rA, 2.8 * (1 - pA * 0.45), rA);
      rec.rageWaveAMesh.rotation.y = time * 1.4;
      rec.rageWaveAMat.opacity = Math.sin(pA * Math.PI) * 0.52 * ch.activeFade;
    }

    if (rec.rageWaveBMesh && rec.rageWaveBMat) {
      const pB = (time * waveSpeed + 0.5 + z.id * 0.17) % 1;
      const rB = radius * (0.22 + 0.78 * pB);
      rec.rageWaveBMesh.scale.set(rB, 2.4 * (1 - pB * 0.45), rB);
      rec.rageWaveBMesh.rotation.y = -time * 1.1;
      rec.rageWaveBMat.opacity = Math.sin(pB * Math.PI) * 0.46 * ch.activeFade;
    }

    if (rec.rageBurstMesh && rec.rageBurstMat) {
      if (ch.activationProgress < 0.99) {
        rec.rageBurstMesh.visible = true;
        const rBurst = radius * (0.15 + 0.98 * ch.activationProgress);
        rec.rageBurstMesh.scale.set(rBurst, 4.2 * (1 - ch.activationProgress * 0.35), rBurst);
        rec.rageBurstMat.opacity = (1 - ch.activationProgress) * 0.85;
      } else {
        rec.rageBurstMesh.visible = false;
      }
    }

    if (rec.rageLines) {
      for (let i = 0; i < rec.rageLines.length; i++) {
        const line = rec.rageLines[i];
        const flicker = 0.5 + 0.5 * Math.sin(time * line.speed * 4.0 + line.phase);
        line.mesh.rotation.y += dt * (i % 2 === 0 ? 0.85 : -0.70);
        const s = radius * (0.78 + 0.18 * Math.sin(time * 3.5 + line.phase));
        line.mesh.scale.set(s, 1 + 0.4 * flicker, s);
        line.mat.opacity = line.baseOpacity * (0.55 + 0.45 * flicker) * ch.activeFade;
      }
    }

    // Persistent ascending incandescent kinetic motes & dynamic flashes
    if (ch.phase !== 'disappearing' || ch.fadeOut > 0.30) {
      rec.particleAccum += dt;
      while (rec.particleAccum >= 0.055) {
        rec.particleAccum -= 0.055;
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * radius * 0.86;
        this._spawnShard(
          rec.x + Math.cos(ang) * dist,
          1.5 + Math.random() * 2.5,
          rec.z + Math.sin(ang) * dist,
          (Math.random() - 0.5) * 9,
          24 + Math.random() * 22,
          (Math.random() - 0.5) * 9,
          -14,
          0.95,
          2.0,
          0.95,
          0.42 + Math.random() * 0.18,
          RAGE_MOTE_PALETTE[Math.floor(Math.random() * RAGE_MOTE_PALETTE.length)],
          false
        );
      }

      rec.secondaryAccum += dt;
      while (rec.secondaryAccum >= 0.14) {
        rec.secondaryAccum -= 0.14;
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * radius * 0.82;
        this._spawnSparkle(
          rec.x + Math.cos(ang) * dist,
          2.0 + Math.random() * 8,
          rec.z + Math.sin(ang) * dist,
          (Math.random() - 0.5) * 6,
          10 + Math.random() * 10,
          (Math.random() - 0.5) * 6,
          3.8 + Math.random() * 2.6,
          0.25 + Math.random() * 0.14,
          Math.random() < 0.5 ? 0xf87171 : 0xfb923c
        );
      }
    }
  }

  private _updatePoisonZone(rec: ActiveBuffZoneRecord, z: BuffZoneSyncInput, dt: number, time: number): void {
    const ch = computeZoneChoreography('poison', z.elapsed, z.duration);
    const radius = rec.radius;

    if (rec.poisonBaseMesh && rec.poisonBaseMat) {
      const breath = 0.96 + 0.04 * Math.sin(time * 2.8 + z.id);
      rec.poisonBaseMesh.rotation.z -= dt * 0.18;
      rec.poisonBaseMesh.scale.set(radius * 1.06 * breath, radius * 1.06 * breath, 1);
      rec.poisonBaseMat.opacity = 0.68 * ch.activeFade;
    }

    // Soft volumetric low-lying toxic cloud puffs drifting smoothly without blocking unit visibility
    if (rec.cloudPuffs) {
      for (let i = 0; i < rec.cloudPuffs.length; i++) {
        const puff = rec.cloudPuffs[i];
        const tAngle = time * puff.orbitSpeed + puff.phase;
        const ox = Math.cos(tAngle) * puff.orbitRadius;
        const oz = Math.sin(tAngle) * puff.orbitRadius;
        const bob = Math.sin(time * 1.9 + puff.phase) * 1.6;
        const swell = 0.88 + 0.16 * Math.sin(time * 2.3 + puff.phase);
        const expandOut = ch.phase === 'disappearing' ? 1 + ch.crackProgress * 0.25 : 1;

        puff.mesh.position.set(
          puff.baseX * expandOut + ox,
          puff.baseY + bob + (ch.phase === 'disappearing' ? ch.crackProgress * 4.5 : 0),
          puff.baseZ * expandOut + oz
        );
        puff.mesh.rotation.z += dt * puff.spinSpeed;
        const s = puff.baseScale * swell * (0.55 + 0.45 * ch.fadeIn);
        puff.mesh.scale.setScalar(s);
        puff.mat.opacity = puff.baseOpacity * ch.activeFade;
      }
    }

    // Stop spawning new bubbles/vapors during disappearance so cloud cleanly dissolves
    if (ch.phase !== 'disappearing' || ch.fadeOut > 0.42) {
      rec.particleAccum += dt;
      while (rec.particleAccum >= 0.085) {
        rec.particleAccum -= 0.085;
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * radius * 0.84;
        this._spawnBubble(
          rec.x + Math.cos(ang) * dist,
          1.8 + Math.random() * 3.0,
          rec.z + Math.sin(ang) * dist,
          8 + Math.random() * 8,
          1.1 + Math.random() * 1.45,
          0.62 + Math.random() * 0.52,
          POISON_BUBBLE_PALETTE[Math.floor(Math.random() * POISON_BUBBLE_PALETTE.length)]
        );
      }

      rec.secondaryAccum += dt;
      while (rec.secondaryAccum >= 0.10) {
        rec.secondaryAccum -= 0.10;
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * radius * 0.82;
        this._spawnVapor(
          rec.x + Math.cos(ang) * dist,
          2.5 + Math.random() * 4.5,
          rec.z + Math.sin(ang) * dist,
          (Math.random() - 0.5) * 6,
          7 + Math.random() * 7,
          (Math.random() - 0.5) * 6,
          10 + Math.random() * 6,
          20 + Math.random() * 10,
          0.72 + Math.random() * 0.35,
          POISON_VAPOR_PALETTE[Math.floor(Math.random() * POISON_VAPOR_PALETTE.length)]
        );
      }
    }
  }

  private _stepParticles(dt: number): void {
    // 1. Shards (ice shattering fragments, falling snowflakes, rage ascending motes, poison pop droplets)
    if (this.shardInstanced) {
      let dirty = false;
      for (let i = 0; i < this.shardPool.length; i++) {
        const p = this.shardPool[i];
        if (!p.active) continue;
        dirty = true;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          this.shardInstanced.setMatrixAt(i, _zeroMat4);
          continue;
        }
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.bounceGround && p.y < 0.6) {
          p.y = 0.6;
          p.vy = Math.abs(p.vy) * 0.32;
          p.vx *= 0.68;
          p.vz *= 0.68;
        }
        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        p.rz += p.vrz * dt;

        const r = Math.max(0, p.life / p.maxLife);
        const fadeScale = r < 0.35 ? r / 0.35 : 1;
        _tmpPos.set(p.x, Math.max(0.2, p.y), p.z);
        _tmpEuler.set(p.rx, p.ry, p.rz);
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpScale.set(p.sx * fadeScale, p.sy * fadeScale, p.sz * fadeScale);
        _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.shardInstanced.setMatrixAt(i, _tmpMat4);
        this.shardInstanced.setColorAt(i, _tmpCol.setHex(p.colorHex));
      }
      if (dirty) {
        this.shardInstanced.instanceMatrix.needsUpdate = true;
        if (this.shardInstanced.instanceColor) this.shardInstanced.instanceColor.needsUpdate = true;
      }
    } else {
      for (let i = 0; i < this.shardPool.length; i++) {
        const p = this.shardPool[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      }
    }

    // 2. Bubbles (3D toxic spheres that rise, swell slightly, and pop into droplets + glint!)
    let bubbleDirty = false;
    for (let i = 0; i < this.bubblePool.length; i++) {
      const b = this.bubblePool[i];
      if (!b.active) continue;
      bubbleDirty = true;
      b.life -= dt;
      if (b.life <= 0) {
        if (!b.popped) {
          b.popped = true;
          this._spawnSparkle(b.x, b.y, b.z, 0, 2, 0, b.radius * 3.0, 0.16, 0xa3e635);
          for (let d = 0; d < 2; d++) {
            const ang = Math.random() * Math.PI * 2;
            this._spawnShard(
              b.x,
              b.y,
              b.z,
              Math.cos(ang) * 14,
              6 + Math.random() * 10,
              Math.sin(ang) * 14,
              32,
              0.55,
              0.55,
              0.55,
              0.24,
              0x84cc16,
              false
            );
          }
        }
        b.active = false;
        this.bubbleInstanced?.setMatrixAt(i, _zeroMat4);
        continue;
      }

      const age = b.maxLife - b.life;
      const progress = Math.min(1, age / b.maxLife);
      b.y += b.vy * dt;
      b.x = b.baseX + Math.sin(age * b.wobbleFreq + b.phase) * b.wobbleAmp;
      b.z = b.baseZ + Math.cos(age * b.wobbleFreq * 0.85 + b.phase) * b.wobbleAmp;

      // Smooth swell near pop
      const scaleCurve =
        progress < 0.18
          ? progress / 0.18
          : progress > 0.88
            ? 1 + ((progress - 0.88) / 0.12) * 0.35
            : 1;
      const diam = b.radius * 2 * scaleCurve;
      if (this.bubbleInstanced) {
        _tmpPos.set(b.x, b.y, b.z);
        _tmpQuat.identity();
        _tmpScale.set(diam, diam * (1 + Math.sin(age * 9 + b.phase) * 0.08), diam);
        _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.bubbleInstanced.setMatrixAt(i, _tmpMat4);
        this.bubbleInstanced.setColorAt(i, _tmpCol.setHex(b.colorHex));
      }
    }
    if (bubbleDirty && this.bubbleInstanced) {
      this.bubbleInstanced.instanceMatrix.needsUpdate = true;
      if (this.bubbleInstanced.instanceColor) this.bubbleInstanced.instanceColor.needsUpdate = true;
    }

    // 3. Sparkles (camera-facing 4-point starburst glints)
    let sparkleDirty = false;
    for (let i = 0; i < this.sparklePool.length; i++) {
      const s = this.sparklePool[i];
      if (!s.active) continue;
      sparkleDirty = true;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        this.sparkleInstanced?.setMatrixAt(i, _zeroMat4);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.spin += s.vSpin * dt;

      if (this.sparkleInstanced) {
        const progress = 1 - s.life / s.maxLife;
        const sizePulse = Math.sin(progress * Math.PI) * s.baseSize;
        _tmpPos.set(s.x, s.y, s.z);
        _tmpEuler.set(-CAM_PITCH_RAD, 0, s.spin, 'XYZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpScale.set(sizePulse, sizePulse, 1);
        _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.sparkleInstanced.setMatrixAt(i, _tmpMat4);
        this.sparkleInstanced.setColorAt(i, _tmpCol.setHex(s.colorHex));
      }
    }
    if (sparkleDirty && this.sparkleInstanced) {
      this.sparkleInstanced.instanceMatrix.needsUpdate = true;
      if (this.sparkleInstanced.instanceColor) this.sparkleInstanced.instanceColor.needsUpdate = true;
    }

    // 4. Rising Vapors (camera-facing soft mist puffs)
    let vaporDirty = false;
    for (let i = 0; i < this.vaporPool.length; i++) {
      const v = this.vaporPool[i];
      if (!v.active) continue;
      vaporDirty = true;
      v.life -= dt;
      if (v.life <= 0) {
        v.active = false;
        this.vaporInstanced?.setMatrixAt(i, _zeroMat4);
        continue;
      }
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      v.z += v.vz * dt;
      v.vx *= Math.max(0, 1 - dt * 1.4);
      v.vz *= Math.max(0, 1 - dt * 1.4);
      v.spin += v.vSpin * dt;

      if (this.vaporInstanced) {
        const progress = 1 - v.life / v.maxLife;
        const envelope = progress < 0.25 ? progress / 0.25 : (1 - progress) / 0.75;
        const sz = (v.startSize + (v.endSize - v.startSize) * progress) * Math.max(0.15, envelope);
        _tmpPos.set(v.x, v.y, v.z);
        _tmpEuler.set(-CAM_PITCH_RAD, 0, v.spin, 'XYZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpScale.set(sz, sz, 1);
        _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.vaporInstanced.setMatrixAt(i, _tmpMat4);
        this.vaporInstanced.setColorAt(i, _tmpCol.setHex(v.colorHex));
      }
    }
    if (vaporDirty && this.vaporInstanced) {
      this.vaporInstanced.instanceMatrix.needsUpdate = true;
      if (this.vaporInstanced.instanceColor) this.vaporInstanced.instanceColor.needsUpdate = true;
    }
  }

  public sync(zones: BuffZoneSyncInput[], dt: number, time: number): void {
    const safeDt = Math.max(0, Math.min(0.1, dt));
    const seenIds = new Set<number>();

    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      if (!z || typeof z.x !== 'number' || typeof z.y !== 'number') continue;
      if (z.kind !== 'freeze' && z.kind !== 'rage' && z.kind !== 'poison') continue;
      seenIds.add(z.id);

      let rec = this.activeZones.get(z.id);
      if (!rec) {
        this._ensureSharedResources();
        rec =
          z.kind === 'freeze'
            ? this._createFreezeZone(z)
            : z.kind === 'rage'
              ? this._createRageZone(z)
              : this._createPoisonZone(z);
        this.activeZones.set(z.id, rec);
      }

      if (!rec.activationBurstDone) {
        this._triggerActivationBurst(rec);
      }

      if (rec.kind === 'freeze') {
        this._updateFreezeZone(rec, z, safeDt, time);
      } else if (rec.kind === 'rage') {
        this._updateRageZone(rec, z, safeDt, time);
      } else {
        this._updatePoisonZone(rec, z, safeDt, time);
      }
    }

    // Remove expired zones cleanly
    for (const [id, rec] of this.activeZones.entries()) {
      if (!seenIds.has(id)) {
        this._removeZoneRecord(rec);
        this.activeZones.delete(id);
      }
    }

    this._stepParticles(safeDt);
  }

  private _removeZoneRecord(rec: ActiveBuffZoneRecord): void {
    if (this.scene) {
      this.scene.remove(rec.group);
    }
    for (let i = 0; i < rec.disposableGeos.length; i++) {
      rec.disposableGeos[i].dispose();
    }
    for (let i = 0; i < rec.disposableMats.length; i++) {
      rec.disposableMats[i].dispose();
    }
  }

  public clear(): void {
    for (const rec of this.activeZones.values()) {
      this._removeZoneRecord(rec);
    }
    this.activeZones.clear();

    for (let i = 0; i < this.shardPool.length; i++) {
      this.shardPool[i].active = false;
      this.shardInstanced?.setMatrixAt(i, _zeroMat4);
    }
    if (this.shardInstanced) this.shardInstanced.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.bubblePool.length; i++) {
      this.bubblePool[i].active = false;
      this.bubbleInstanced?.setMatrixAt(i, _zeroMat4);
    }
    if (this.bubbleInstanced) this.bubbleInstanced.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.sparklePool.length; i++) {
      this.sparklePool[i].active = false;
      this.sparkleInstanced?.setMatrixAt(i, _zeroMat4);
    }
    if (this.sparkleInstanced) this.sparkleInstanced.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.vaporPool.length; i++) {
      this.vaporPool[i].active = false;
      this.vaporInstanced?.setMatrixAt(i, _zeroMat4);
    }
    if (this.vaporInstanced) this.vaporInstanced.instanceMatrix.needsUpdate = true;
  }

  public detachFromScene(): void {
    this.clear();
    if (this.scene) {
      if (this.shardInstanced) this.scene.remove(this.shardInstanced);
      if (this.bubbleInstanced) this.scene.remove(this.bubbleInstanced);
      if (this.sparkleInstanced) this.scene.remove(this.sparkleInstanced);
      if (this.vaporInstanced) this.scene.remove(this.vaporInstanced);
    }
    this.shardInstanced = null;
    this.bubbleInstanced = null;
    this.sparkleInstanced = null;
    this.vaporInstanced = null;
    this.scene = null;
  }

  public dispose(): void {
    this.detachFromScene();

    this.groundQuadGeo?.dispose();
    this.groundQuadGeo = null;
    this.billboardGeo?.dispose();
    this.billboardGeo = null;
    this.wavyRingGeo?.dispose();
    this.wavyRingGeo = null;
    for (const g of this.crystalGeos) g.dispose();
    this.crystalGeos = [];
    this.shardGeo?.dispose();
    this.shardGeo = null;
    this.bubbleGeo?.dispose();
    this.bubbleGeo = null;

    this.frostCrustTex?.dispose();
    this.frostCrustTex = null;
    this.frostCrackTex?.dispose();
    this.frostCrackTex = null;
    this.rageEnergyTex?.dispose();
    this.rageEnergyTex = null;
    this.poisonMiasmaTex?.dispose();
    this.poisonMiasmaTex = null;
    this.mistPuffTex?.dispose();
    this.mistPuffTex = null;
    this.sparkleTex?.dispose();
    this.sparkleTex = null;
    this.streakTex?.dispose();
    this.streakTex = null;

    this.shardMat?.dispose();
    this.shardMat = null;
    this.bubbleMat?.dispose();
    this.bubbleMat = null;
    this.sparkleMat?.dispose();
    this.sparkleMat = null;
    this.vaporMat?.dispose();
    this.vaporMat = null;
  }
}
