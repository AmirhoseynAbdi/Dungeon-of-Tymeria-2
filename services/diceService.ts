import { Agent, AgentAction } from '../types';
import { ITEM_DEFINITIONS } from '../static/itemData';

export interface DiceRangeInfo {
  min: number;
  max: number;
  rangeLabel: string;
  flatBonus: number;
  count: number;
  sides: number;
}

export interface DetailedDiceRollResult extends DiceRangeInfo {
  rolls: number[];
  diceSum: number;
  total: number;
}

export interface DiceRollModalConfig {
  title?: string;
  subtitle?: string;
  attribute?: string;
  minRoll?: number;
  maxRoll?: number;
  rangeLabel?: string;
  modifier?: number;
  modifierLabel?: string;
  dc?: number;
  targetLabel?: string;
  predeterminedRoll?: number;
  subResultText?: string;
  scaledResult?: {
    label: string;
    finalValueText: string;
  };
  rollSpeed?: 'normal' | 'quick';
  onComplete?: (roll: number, total: number) => void;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ProjectedD20Face {
  faceIndex: number;
  pointsAttr: string;
  centroidX: number;
  centroidY: number;
  centroidZ: number;
  normalZ: number;
  lighting: number; // 0..1 brightness factor from directional light
  isPrimaryFace: boolean;
}

/**
 * Parses a dice string (e.g., "1d20", "1d6", "1d10+2", "2d6", "1-15") or explicit { min, max }
 * into normalized min/max bounds and a human-readable range label like "1-20", "1-10", "1-15", "1-6".
 */
export function parseDiceRange(
  input: string | { min: number; max: number; flatBonus?: number } | undefined | null
): DiceRangeInfo {
  if (!input) {
    return {
      min: 1,
      max: 20,
      rangeLabel: '1-20',
      flatBonus: 0,
      count: 1,
      sides: 20,
    };
  }

  if (typeof input === 'object') {
    const min = Math.max(1, Math.floor(input.min ?? 1));
    const max = Math.max(min, Math.floor(input.max ?? min));
    const flatBonus = Math.floor(input.flatBonus ?? 0);
    return {
      min,
      max,
      rangeLabel: `${min}-${max}`,
      flatBonus,
      count: 1,
      sides: Math.max(1, max - min + 1),
    };
  }

  const trimmed = String(input).trim().toLowerCase();

  // Match explicit range format "1-10" or "1 - 15"
  const rangeMatch = trimmed.match(/^(\d+)\s*-\s*(\d+)(?:\s*([+-]\s*\d+))?$/);
  if (rangeMatch) {
    const min = Math.max(1, parseInt(rangeMatch[1], 10));
    const max = Math.max(min, parseInt(rangeMatch[2], 10));
    const flatBonus = rangeMatch[3] ? parseInt(rangeMatch[3].replace(/\s+/g, ''), 10) : 0;
    return {
      min,
      max,
      rangeLabel: `${min}-${max}`,
      flatBonus,
      count: 1,
      sides: Math.max(1, max - min + 1),
    };
  }

  // Match standard dice notation "XdY", "XdY+Z", "XdY-Z"
  const diceMatch = trimmed.match(/^(\d+)d(\d+)(?:\s*([+-]\s*\d+))?$/);
  if (diceMatch) {
    const count = Math.max(1, parseInt(diceMatch[1], 10));
    const sides = Math.max(1, parseInt(diceMatch[2], 10));
    const flatBonus = diceMatch[3] ? parseInt(diceMatch[3].replace(/\s+/g, ''), 10) : 0;
    const min = count;
    const max = count * sides;
    return {
      min,
      max,
      rangeLabel: `${min}-${max}`,
      flatBonus,
      count,
      sides,
    };
  }

  // Fallback plain integer
  const parsedInt = parseInt(trimmed, 10);
  if (!Number.isNaN(parsedInt) && parsedInt > 0) {
    return {
      min: 1,
      max: parsedInt,
      rangeLabel: `1-${parsedInt}`,
      flatBonus: 0,
      count: 1,
      sides: parsedInt,
    };
  }

  return {
    min: 1,
    max: 20,
    rangeLabel: '1-20',
    flatBonus: 0,
    count: 1,
    sides: 20,
  };
}

/**
 * Rolls an integer uniformly in [min..max].
 */
export function rollInRange(min: number, max: number, rng: () => number = Math.random): number {
  const safeMin = Math.floor(min);
  const safeMax = Math.max(safeMin, Math.floor(max));
  const span = safeMax - safeMin + 1;
  const raw = Math.floor(rng() * span);
  return safeMin + Math.min(span - 1, Math.max(0, raw));
}

/**
 * Rolls a dice expression ("1d6", "2d6+1", "1-10") and returns detailed roll breakdown.
 */
export function rollDiceDetailed(
  input: string | { min: number; max: number; flatBonus?: number },
  rng: () => number = Math.random
): DetailedDiceRollResult {
  const info = parseDiceRange(input);
  const rolls: number[] = [];

  if (typeof input === 'string' && /^(\d+)d(\d+)/i.test(input.trim())) {
    for (let i = 0; i < info.count; i++) {
      rolls.push(rollInRange(1, info.sides, rng));
    }
  } else {
    rolls.push(rollInRange(info.min, info.max, rng));
  }

  const diceSum = rolls.reduce((sum, val) => sum + val, 0);
  return {
    ...info,
    rolls,
    diceSum,
    total: diceSum + info.flatBonus,
  };
}

/**
 * Maps each of the 20 faces (0..19) of the 3D D20 icosahedron to a valid number
 * within [min..max]. Face 0 always displays `activeRoll` when provided.
 */
export function getD20FaceValueForRange(
  faceIndex: number,
  min: number,
  max: number,
  activeRoll?: number | null
): number {
  const safeMin = Math.floor(min);
  const safeMax = Math.max(safeMin, Math.floor(max));
  const span = safeMax - safeMin + 1;

  if (faceIndex === 0 && typeof activeRoll === 'number' && !Number.isNaN(activeRoll)) {
    return Math.min(safeMax, Math.max(safeMin, Math.floor(activeRoll)));
  }

  const offset = (faceIndex * 7 + 3) % span;
  return safeMin + offset;
}

// --- TRUE 3D ICOSAHEDRON (D20) GEOMETRY & PROJECTION ENGINE ---

const PHI = (1 + Math.sqrt(5)) / 2;

const RAW_ICOSAHEDRON_VERTICES: [number, number, number][] = [
  [-1, PHI, 0],
  [1, PHI, 0],
  [-1, -PHI, 0],
  [1, -PHI, 0],
  [0, -1, PHI],
  [0, 1, PHI],
  [0, -1, -PHI],
  [0, 1, -PHI],
  [PHI, 0, -1],
  [PHI, 0, 1],
  [-PHI, 0, -1],
  [-PHI, 0, 1],
];

export const ICOSAHEDRON_FACES: [number, number, number][] = [
  [0, 11, 5],
  [0, 5, 1],
  [0, 1, 7],
  [0, 7, 10],
  [0, 10, 11],
  [1, 5, 9],
  [5, 11, 4],
  [11, 10, 2],
  [10, 7, 6],
  [7, 1, 8],
  [3, 9, 4],
  [3, 4, 2],
  [3, 2, 6],
  [3, 6, 8],
  [3, 8, 9],
  [4, 9, 5],
  [2, 4, 11],
  [6, 2, 10],
  [8, 6, 7],
  [9, 8, 1],
];

function normalizeVec(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function crossVec(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dotVec(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/**
 * Pre-orients the 12 unit-sphere icosahedron vertices so that at rotation (0, 0, 0):
 * - Face 0's outward normal points directly along +Z (0, 0, 1) toward the viewer,
 * - Face 0's first vertex (vertex 0) points straight up along -Y (0, -r, z).
 */
const REST_ICOSAHEDRON_VERTICES: Vec3[] = (() => {
  const unitVerts: Vec3[] = RAW_ICOSAHEDRON_VERTICES.map(([x, y, z]) =>
    normalizeVec({ x, y, z })
  );

  const [i0, i1, i2] = ICOSAHEDRON_FACES[0];
  const v0 = unitVerts[i0];
  const v1 = unitVerts[i1];
  const v2 = unitVerts[i2];

  // Outward normal of Face 0 -> becomes new +Z axis
  const faceCentroid = normalizeVec({
    x: (v0.x + v1.x + v2.x) / 3,
    y: (v0.y + v1.y + v2.y) / 3,
    z: (v0.z + v1.z + v2.z) / 3,
  });
  const basisZ = faceCentroid;

  // Vector from Face 0 centroid to vertex i0 -> points straight up (-Y in screen coords)
  const toApex = {
    x: v0.x - faceCentroid.x * dotVec(v0, faceCentroid),
    y: v0.y - faceCentroid.y * dotVec(v0, faceCentroid),
    z: v0.z - faceCentroid.z * dotVec(v0, faceCentroid),
  };
  const upDir = normalizeVec(toApex);
  const basisY = { x: -upDir.x, y: -upDir.y, z: -upDir.z }; // +Y is downward in SVG screen coords
  const basisX = normalizeVec(crossVec(basisY, basisZ));

  return unitVerts.map((v) => ({
    x: dotVec(v, basisX),
    y: dotVec(v, basisY),
    z: dotVec(v, basisZ),
  }));
})();

export function rotateVec3(v: Vec3, rx: number, ry: number, rz: number): Vec3 {
  // Rotate around X
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y1 = v.y * cosX - v.z * sinX;
  const z1 = v.y * sinX + v.z * cosX;
  const x1 = v.x;

  // Rotate around Y
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x2 = x1 * cosY + z1 * sinY;
  const z2 = -x1 * sinY + z1 * cosY;
  const y2 = y1;

  // Rotate around Z
  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);
  const x3 = x2 * cosZ - y2 * sinZ;
  const y3 = x2 * sinZ + y2 * cosZ;
  const z3 = z2;

  return { x: x3, y: y3, z: z3 };
}

/**
 * Projects all visible faces of the 3D D20 icosahedron onto 2D SVG coordinates
 * centered at (centerX, centerY) with given radius, sorted back-to-front.
 */
export function projectD20Mesh(params: {
  rx: number;
  ry: number;
  rz: number;
  radius?: number;
  centerX?: number;
  centerY?: number;
}): ProjectedD20Face[] {
  const {
    rx,
    ry,
    rz,
    radius = 76,
    centerX = 100,
    centerY = 100,
  } = params;

  const rotatedVerts = REST_ICOSAHEDRON_VERTICES.map((v) => rotateVec3(v, rx, ry, rz));
  const fov = 340;

  const projectedVerts = rotatedVerts.map((v) => {
    const zScaled = v.z * radius;
    const persp = fov / Math.max(120, fov - zScaled * 0.45);
    return {
      x: centerX + v.x * radius * persp,
      y: centerY + v.y * radius * persp,
      z: v.z,
    };
  });

  const lightDir = normalizeVec({ x: -0.35, y: -0.55, z: 0.85 });
  const visibleFaces: ProjectedD20Face[] = [];

  ICOSAHEDRON_FACES.forEach(([i0, i1, i2], faceIndex) => {
    const rv0 = rotatedVerts[i0];
    const rv1 = rotatedVerts[i1];
    const rv2 = rotatedVerts[i2];

    const normal = normalizeVec({
      x: (rv0.x + rv1.x + rv2.x) / 3,
      y: (rv0.y + rv1.y + rv2.y) / 3,
      z: (rv0.z + rv1.z + rv2.z) / 3,
    });

    // Cull back-facing facets
    if (normal.z <= -0.05) return;

    const pv0 = projectedVerts[i0];
    const pv1 = projectedVerts[i1];
    const pv2 = projectedVerts[i2];

    const centroidX = (pv0.x + pv1.x + pv2.x) / 3;
    const centroidY = (pv0.y + pv1.y + pv2.y) / 3;
    const centroidZ = (rv0.z + rv1.z + rv2.z) / 3;

    const diffuse = Math.max(0, dotVec(normal, lightDir));
    const lighting = Math.min(1, 0.25 + diffuse * 0.75);

    const pointsAttr = `${pv0.x.toFixed(2)},${pv0.y.toFixed(2)} ${pv1.x.toFixed(
      2
    )},${pv1.y.toFixed(2)} ${pv2.x.toFixed(2)},${pv2.y.toFixed(2)}`;

    visibleFaces.push({
      faceIndex,
      pointsAttr,
      centroidX,
      centroidY,
      centroidZ,
      normalZ: normal.z,
      lighting,
      isPrimaryFace: faceIndex === 0,
    });
  });

  // Painter's algorithm: render farthest visible faces first, closest face (Face 0 on settle) last
  visibleFaces.sort((a, b) => a.centroidZ - b.centroidZ);
  return visibleFaces;
}

/**
 * Computes the dice roll animation metadata for a player combat action.
 * Returns null if the action does not involve a dice roll (e.g., Wait / Equip / Pure Buff).
 */
export function getCombatActionRollMeta(
  actor: Agent,
  target: Agent,
  action: AgentAction
): {
  title: string;
  attribute: string;
  minRoll: number;
  maxRoll: number;
  rangeLabel: string;
  modifier: number;
  dc?: number;
  targetLabel?: string;
  damageDiceString: string;
  damageRange: DiceRangeInfo;
  isAttackCheck: boolean;
} | null {
  const strMod = Math.floor(((actor.stats.str || 10) - 10) / 2);
  const dexMod = Math.floor(((actor.stats.dex || 10) - 10) / 2);
  const intMod = Math.floor(((actor.stats.int || 10) - 10) / 2);
  const wisMod = Math.floor(((actor.stats.wis || 10) - 10) / 2);
  const targetAc = target.stats.ac || 10;

  if (action.type === 'attack') {
    const mainHandItem = actor.equipment?.mainHand
      ? ITEM_DEFINITIONS[actor.equipment.mainHand]
      : undefined;
    const damageDiceString =
      action.damage && action.damage !== '0'
        ? action.damage
        : mainHandItem?.damageDice || '1d4';
    const damageRange = parseDiceRange(damageDiceString);
    const atkAttr = mainHandItem?.attackAttribute || 'str';
    const atkMod = atkAttr === 'dex' ? dexMod : strMod;
    const weaponName = action.name || mainHandItem?.name || 'Strike';

    return {
      title: `${weaponName} · Attack`,
      attribute: atkAttr.toUpperCase(),
      minRoll: 1,
      maxRoll: 20,
      rangeLabel: '1-20',
      modifier: atkMod,
      dc: targetAc,
      targetLabel: 'AC',
      damageDiceString,
      damageRange,
      isAttackCheck: true,
    };
  }

  if (action.type === 'ability' || action.type === 'spell') {
    if (!action.damage || action.damage === '0') return null;

    const damageRange = parseDiceRange(action.damage);
    const isSpell = action.type === 'spell';
    const isHeal = Boolean(action.effects?.hp && action.effects.hp > 0);
    const scalingAttr = isSpell ? (isHeal ? 'WIS' : 'INT') : 'STR';
    const mod = isSpell ? (isHeal ? wisMod : intMod) : strMod;

    return {
      title: `${action.name} (${damageRange.rangeLabel})`,
      attribute: scalingAttr,
      minRoll: damageRange.min,
      maxRoll: damageRange.max,
      rangeLabel: damageRange.rangeLabel,
      modifier: mod + damageRange.flatBonus,
      dc: isSpell ? undefined : targetAc,
      targetLabel: isSpell ? undefined : 'AC',
      damageDiceString: action.damage,
      damageRange,
      isAttackCheck: !isSpell,
    };
  }

  return null;
}

export interface DiceDropFrame {
  /** Horizontal offset in px relative to landing center */
  offsetX: number;
  /** Vertical offset in px relative to landing center (negative = above surface, 0 = resting on surface) */
  offsetY: number;
  /** 3D Euler rotation angles in radians (settle to 0, 0, 0 so Face 0 faces the viewer) */
  rx: number;
  ry: number;
  rz: number;
  /** Uniform visual scale of the die */
  scale: number;
  /** Cast ground shadow horizontal/vertical scale (tighter when closer to surface) */
  shadowScale: number;
  /** Cast ground shadow opacity (0..1, darker when resting on surface) */
  shadowOpacity: number;
  /** 0..1 spike right after bounce impact contacts for surface impact ring/dust */
  impactPulse: number;
  /** Which discrete bounce impact just occurred (0 = airborne, 1 = first hit, 2 = second hit, 3 = settled) */
  bounceStage: 0 | 1 | 2 | 3;
}

/**
 * Pure deterministic physics curve for dropping a 3D D20 directly onto the game screen.
 * t in [0..1] progresses through:
 *  - Phase 1 (0.00 -> 0.44): Gravity drop from above viewport with horizontal toss drift
 *  - Phase 2 (0.44 -> 0.74): Primary bounce arc off the screen surface
 *  - Phase 3 (0.74 -> 0.92): Tight secondary micro-hop
 *  - Phase 4 (0.92 -> 1.00): Crisp settle onto Face 0 at (0, 0)
 */
export function computeDiceDropFrame(
  rawT: number,
  options?: {
    isQuick?: boolean;
    dropHeightPx?: number;
    driftXPx?: number;
  }
): DiceDropFrame {
  const t = Math.min(1, Math.max(0, rawT));
  const isQuick = Boolean(options?.isQuick);
  const dropHeight = options?.dropHeightPx ?? 340;
  const driftX = options?.driftXPx ?? -72;

  const startRx = isQuick ? Math.PI * 4 : Math.PI * 6;
  const startRy = isQuick ? -Math.PI * 2 : -Math.PI * 4;
  const startRz = isQuick ? Math.PI * 2 : Math.PI * 2;

  const t1 = 0.44; // first ground contact
  const t2 = 0.74; // second ground contact
  const t3 = 0.92; // final micro-hop land

  let offsetY = 0;
  let bounceStage: 0 | 1 | 2 | 3 = 0;
  let squash = 0;

  if (t < t1) {
    // Free-fall under gravity: y = -H * (1 - u^2)
    const u = t / t1;
    offsetY = -dropHeight * (1 - u * u);
    bounceStage = 0;
  } else if (t < t2) {
    // First parabolic bounce arc: peaks at ~28% of drop height
    const u = (t - t1) / (t2 - t1);
    const arcHeight = dropHeight * 0.28;
    offsetY = -arcHeight * 4 * u * (1 - u);
    bounceStage = 1;
    if (u < 0.16) {
      squash = (1 - u / 0.16) * 0.09;
    }
  } else if (t < t3) {
    // Second smaller hop: peaks at ~8% of drop height
    const u = (t - t2) / (t3 - t2);
    const arcHeight = dropHeight * 0.08;
    offsetY = -arcHeight * 4 * u * (1 - u);
    bounceStage = 2;
    if (u < 0.2) {
      squash = (1 - u / 0.2) * 0.04;
    }
  } else {
    offsetY = 0;
    bounceStage = 3;
  }

  // Horizontal drift eases out smoothly as die rolls to a stop
  const driftEase = 1 - Math.pow(1 - Math.min(1, t / t3), 2.5);
  const offsetX = t >= t3 ? 0 : driftX * (1 - driftEase);

  // 3D tumble slows smoothly down to exact (0, 0, 0) by t = 1
  const rotEase = 1 - Math.pow(1 - t, 3.6);
  const remainingRot = t >= 1 ? 0 : 1 - rotEase;
  const rx = startRx * remainingRot || 0;
  const ry = startRy * remainingRot || 0;
  const rz = startRz * remainingRot || 0;

  // Height ratio [0..1] above surface drives perspective scale & shadow tightness
  const heightRatio = Math.min(1, Math.abs(offsetY) / Math.max(1, dropHeight));
  const scale = 1 + heightRatio * 0.22 - squash;
  const shadowScale = 1 + heightRatio * 0.55;
  const shadowOpacity = Math.max(0.12, 0.58 - heightRatio * 0.42);

  // Impact ring pulse spikes right at t1 and t2
  let impactPulse = 0;
  if (t >= t1 && t <= t1 + 0.18) {
    impactPulse = Math.max(impactPulse, 1 - (t - t1) / 0.18);
  }
  if (t >= t2 && t <= t2 + 0.14) {
    impactPulse = Math.max(impactPulse, (1 - (t - t2) / 0.14) * 0.6);
  }

  return {
    offsetX: Math.abs(offsetX) < 0.01 ? 0 : offsetX,
    offsetY: Math.abs(offsetY) < 0.01 ? 0 : offsetY,
    rx,
    ry,
    rz,
    scale,
    shadowScale,
    shadowOpacity,
    impactPulse,
    bounceStage,
  };
}

