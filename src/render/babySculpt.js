import { Sculpt, polygonize, smin, smax, ellipsoid } from './sculpt.js';

/**
 * The toddler, sculpted. One seamless skin (head, chubby cheeks, ears, tummy, creased wrists and
 * ankles, fingers, toes), a puffy nappy, its waistband, and hair: all meshed from soft clay and
 * rigged to a 15-bone skeleton. Everything is in "body space": origin at the hips, y up, z forward.
 * Pure maths, so it can be checked in Node.
 */

// ---------- skeleton ----------
export const ARM_REST = 0.78; // arms are sculpted held out from the sides (radians from straight down)
export const LEG_REST = 0.1; // ...and the legs a little apart
const UPPER = 0.092;
const FORE = 0.085;
const THIGH = 0.092;
const SHIN = 0.078;

export const B = { pelvis: 0, chest: 1, head: 2, arm: [3, 6], fore: [4, 7], hand: [5, 8], leg: [9, 12], shin: [10, 13], foot: [11, 14] };
const NB = 15;

const CHEST = [0, 0.16, 0];
export const NECK = [0, 0.296, -0.004];
const shoulder = (s) => [s * 0.124, 0.256, -0.002];
const hip = (s) => [s * 0.074, -0.03, 0];
const armDir = (s) => [s * Math.sin(ARM_REST), -Math.cos(ARM_REST), 0];
const legDir = (s) => [s * Math.sin(LEG_REST), -Math.cos(LEG_REST), 0];

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));
const along = (p, d, t) => add(p, mul(d, t));
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Bones in parent-first order: rest position relative to the parent, and rest roll about z. */
export const RIG = (() => {
  const rig = [
    { name: 'pelvis', parent: -1, pos: [0, 0, 0], rz: 0 },
    { name: 'chest', parent: 0, pos: CHEST, rz: 0 },
    { name: 'head', parent: 1, pos: sub(NECK, CHEST), rz: 0 },
  ];
  for (const s of [-1, 1]) {
    const a = rig.length;
    rig.push({ name: 'arm', parent: 1, pos: sub(shoulder(s), CHEST), rz: s * ARM_REST });
    rig.push({ name: 'fore', parent: a, pos: [0, -UPPER, 0], rz: 0 });
    rig.push({ name: 'hand', parent: a + 1, pos: [0, -FORE, 0], rz: 0 });
  }
  for (const s of [-1, 1]) {
    const a = rig.length;
    rig.push({ name: 'leg', parent: 0, pos: hip(s), rz: s * LEG_REST });
    rig.push({ name: 'shin', parent: a, pos: [0, -THIGH, 0], rz: 0 });
    rig.push({ name: 'foot', parent: a + 1, pos: [0, -SHIN, 0], rz: 0 });
  }
  return rig;
})();

// ---------- face layout (body space) ----------
const EYE_X = 0.083;
const EYE_Y = 0.448;
const NOSE_Y = 0.418;
const MOUTH_Y = 0.363;
const BROW_Y = 0.516;
const HEAD_C = [0, 0.472, 0.004];
const HEAD_R = [0.192, 0.182, 0.195];

// the torso the nappy wraps round (shared by the skin and the nappy)
const HIPS = { c: [0, -0.005, -0.012], r: [0.128, 0.098, 0.112] };
const TUMMY = { c: [0, 0.118, 0.02], r: [0.147, 0.122, 0.143] };

const SKIN_BOX = [[-0.43, -0.27, -0.25], [0.43, 0.69, 0.26]];

function sculptSkin() {
  const S = new Sculpt();
  const marks = {};

  // --- torso ---
  S.group();
  S.ellipsoid(B.pelvis, HIPS.c, HIPS.r, 0.04);
  S.ellipsoid(B.pelvis, TUMMY.c, TUMMY.r, 0.05);
  S.ellipsoid(B.chest, [0, 0.21, -0.002], [0.13, 0.082, 0.102], 0.06);
  S.cone(B.chest, [0, 0.262, -0.008], [0, 0.318, -0.002], 0.06, 0.056, 0.03);

  // --- head: big skull, chubby cheeks low down, small chin ---
  const HEAD = S.group(0.034);
  S.ellipsoid(B.head, HEAD_C, HEAD_R, 0.03);
  S.ellipsoid(B.head, [0, 0.408, 0.032], [0.166, 0.122, 0.155], 0.06);
  for (const s of [-1, 1]) S.sphere(B.head, [s * 0.098, 0.39, 0.098], 0.074, 0.045);
  S.sphere(B.head, [0, 0.322, 0.106], 0.036, 0.05);
  for (const s of [-1, 1]) S.ellipsoid(B.head, [s * 0.19, 0.432, -0.012], [0.021, 0.046, 0.034], 0.012);

  // --- arms ---
  marks.elbow = [];
  marks.knuckle = [];
  [-1, 1].forEach((s, i) => {
    const d = armDir(s);
    const sh = shoulder(s);
    const E = along(sh, d, UPPER);
    const W = along(E, d, FORE);
    S.group(0.034);
    S.cone(B.arm[i], sh, E, 0.05, 0.043, 0.03);
    S.sphere(B.arm[i], along(sh, d, 0.05), 0.0485, 0.025);
    S.cone(B.fore[i], E, W, 0.044, 0.0345, 0.025);
    S.sphere(B.fore[i], along(E, d, 0.032), 0.0465, 0.022);
    // mitten hand with a thumb and four stubby fingers
    const fw = [0, 0, 1];
    const palm = mul(cross(d, fw), s); // points down, out of the palm
    const H = along(W, d, 0.03);
    S.ellipsoid(B.hand[i], H, [0.038, 0.027, 0.037], 0.02, [d, palm, fw]);
    const len = [0.03, 0.035, 0.033, 0.026];
    for (let f = 0; f < 4; f++) {
      const base = add(along(H, d, 0.024), mul(fw, 0.027 - f * 0.018));
      const tip = add(along(base, d, len[f]), mul(palm, 0.008));
      S.cone(B.hand[i], base, tip, 0.0118, 0.0104, 0.008);
    }
    const tb = add(along(H, d, -0.004), mul(fw, 0.026));
    S.cone(B.hand[i], tb, along(tb, norm(add(mul(fw, 0.75), mul(d, 0.65))), 0.026), 0.0126, 0.0114, 0.01);
    S.carveTorus(along(W, d, -0.006), d, 0.0392, 0.009, 0.01);
    marks.elbow.push(add(E, [0, -0.03, -0.02]));
    marks.knuckle.push(along(H, d, 0.03));
  });

  // --- legs ---
  marks.knee = [];
  marks.toe = [];
  [-1, 1].forEach((s, i) => {
    const d = legDir(s);
    const hp = hip(s);
    const K = along(hp, d, THIGH);
    const An = along(K, d, SHIN);
    S.group(0.03);
    S.cone(B.leg[i], hp, K, 0.067, 0.054, 0.03);
    S.sphere(B.leg[i], add(along(hp, d, 0.046), [s * 0.003, 0, 0.004]), 0.068, 0.025);
    S.cone(B.shin[i], K, An, 0.052, 0.0385, 0.025);
    S.sphere(B.shin[i], add(along(K, d, 0.03), [0, 0, -0.005]), 0.0525, 0.022);
    const fx = An[0] + s * 0.003;
    S.ellipsoid(B.foot[i], [fx, -0.2135, 0.028], [0.039, 0.0265, 0.058], 0.018);
    S.sphere(B.foot[i], [An[0], -0.209, -0.014], 0.031, 0.018);
    const size = [0.0135, 0.0108, 0.0102, 0.0096, 0.009];
    const tz = [0.086, 0.0855, 0.082, 0.077, 0.071];
    for (let t = 0; t < 5; t++) S.sphere(B.foot[i], [fx - s * (0.025 - t * 0.0125), -0.238 + size[t], tz[t]], size[t], 0.006);
    S.carveTorus(K, d, 0.0595, 0.009, 0.01);
    S.carveTorus(along(An, d, -0.014), d, 0.0455, 0.009, 0.01);
    marks.knee.push(add(K, [0, 0.004, 0.05]));
    marks.toe.push([fx, -0.225, 0.082]);
  });

  // --- the details that need the surface to exist first ---
  const eyeZ = S.front(EYE_X, EYE_Y);
  for (const s of [-1, 1]) S.carveSphere([s * EYE_X, EYE_Y, eyeZ + 0.056 - 0.0075], 0.056, 0.016);
  const noseZ = S.front(0, NOSE_Y);
  S.into(HEAD).sphere(B.head, [0, NOSE_Y, noseZ - 0.001], 0.0145, 0.014);
  for (const s of [-1, 1]) S.carveEllipsoid([s * 0.2085, 0.432, -0.004], [0.012, 0.03, 0.02], 0.008);
  const navelY = 0.1;
  const navelZ = S.front(0, navelY);
  S.carveSphere([0, navelY, navelZ + 0.0035], 0.0095, 0.008);

  S.accelerate(SKIN_BOX[0], SKIN_BOX[1]);

  marks.eye = [EYE_X, EYE_Y, S.front(EYE_X, EYE_Y)];
  marks.nose = [0, NOSE_Y, S.front(0, NOSE_Y)];
  marks.mouth = [0, MOUTH_Y, S.front(0, MOUTH_Y)];
  marks.brow = [EYE_X, BROW_Y, S.front(EYE_X, BROW_Y)];
  marks.cheek = [0.114, 0.386, S.front(0.114, 0.386)];
  marks.ear = [0.2, 0.432, -0.01];
  marks.navel = [0, navelY, navelZ];
  marks.chin = [0, 0.31, S.front(0, 0.31)];
  marks.crown = [0, HEAD_C[1] + HEAD_R[1], HEAD_C[2]];
  return { S, marks };
}

// ---------- skin weights ----------
/**
 * Each vertex follows the bone whose clay it sits on, sharing with any other bone whose clay is
 * nearly as close. That gives soft, rubber-hose joints with no seams.
 */
function skinWeights(S, position, allowed) {
  // how far (in metres of "nearly as close") each bone's pull reaches: shoulders and hips blend widest
  const reach = new Float64Array(NB).fill(0.02);
  for (const i of B.arm) reach[i] = 0.036;
  for (const i of B.leg) reach[i] = 0.03;
  const n = position.length / 3;
  const skinIndex = new Uint16Array(n * 4);
  const skinWeight = new Float32Array(n * 4);
  const d = new Float64Array(NB);
  const m = new Float64Array(NB);
  for (let v = 0; v < n; v++) {
    S.boneDists(position[v * 3], position[v * 3 + 1], position[v * 3 + 2], d);
    let own = -1;
    for (let b = 0; b < NB; b++) if ((!allowed || allowed[b]) && (own < 0 || d[b] < d[own])) own = b;
    for (let b = 0; b < NB; b++) {
      const t = allowed && !allowed[b] ? 0 : 1 - (d[b] - d[own]) / Math.max(reach[b], reach[own]);
      m[b] = t <= 0 ? 0 : t * t * (3 - 2 * t);
    }
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      let best = 0;
      for (let b = 1; b < NB; b++) if (m[b] > m[best]) best = b;
      skinIndex[v * 4 + k] = best;
      skinWeight[v * 4 + k] = m[best];
      sum += m[best];
      m[best] = 0;
    }
    for (let k = 0; k < 4; k++) skinWeight[v * 4 + k] /= sum;
  }
  return { skinIndex, skinWeight };
}

// ---------- painting ----------
/**
 * Soft shadow in the creases: is there less open space above the surface than a flat patch would
 * have? (Measured against the local slope of the field, so soft blends don't count as creases.)
 */
function occlusion(field, position, normal, v) {
  const x = position[v];
  const y = position[v + 1];
  const z = position[v + 2];
  const nx = normal[v];
  const ny = normal[v + 1];
  const nz = normal[v + 2];
  const at = (h) => field(x + nx * h, y + ny * h, z + nz * h);
  const f0 = at(0);
  const slope = Math.max((at(0.003) - f0) / 0.003, 0.3);
  const a = clamp01((at(0.012) - f0) / (slope * 0.012));
  const b = clamp01((at(0.03) - f0) / (slope * 0.03));
  return 1 - (a + b) / 2;
}

/**
 * Vertex tints that multiply the skin colour: warm shade in the creases, and a rosy flush on the
 * cheeks, nose, ears, knees, elbows, knuckles, toes and the soles of the feet.
 */
function paintSkin(S, mesh, marks, skinIndex) {
  const { position, normal } = mesh;
  const color = new Float32Array(position.length);
  const field = (x, y, z) => S.field(x, y, z);
  const spots = [];
  const spot = (p, r, a, mirror) => {
    spots.push([p[0], p[1], p[2], r, a]);
    if (mirror) spots.push([-p[0], p[1], p[2], r, a]);
  };
  spot(marks.cheek, 0.046, 0.78, true);
  spot(marks.nose, 0.018, 0.3);
  spot(marks.ear, 0.032, 0.34, true);
  spot(marks.chin, 0.03, 0.16);
  for (const p of marks.knee) spot(p, 0.036, 0.4);
  for (const p of marks.elbow) spot(p, 0.032, 0.32);
  for (const p of marks.knuckle) spot(p, 0.03, 0.36);
  for (const p of marks.toe) spot(p, 0.028, 0.42);
  const feet = new Set(B.foot);
  const hands = new Set(B.hand);
  for (let v = 0; v < position.length; v += 3) {
    const x = position[v];
    const y = position[v + 1];
    const z = position[v + 2];
    let flush = 0;
    for (const sp of spots) {
      const q = ((x - sp[0]) ** 2 + (y - sp[1]) ** 2 + (z - sp[2]) ** 2) / (sp[3] * sp[3]);
      if (q < 6) flush += sp[4] * Math.exp(-q);
    }
    const bone = skinIndex[(v / 3) * 4];
    if (feet.has(bone)) flush += 0.5 * clamp01((-normal[v + 1] - 0.25) / 0.5); // pink soles
    if (hands.has(bone)) flush += 0.12;
    flush = Math.min(flush, 0.8);
    const shade = occlusion(field, position, normal, v) * 0.8;
    color[v] = (1 - shade * 0.16) * (1 - flush * 0.02);
    color[v + 1] = (1 - shade * 0.4) * (1 - flush * 0.42);
    color[v + 2] = (1 - shade * 0.44) * (1 - flush * 0.36);
  }
  return color;
}

/** Downy baby hair: how much of it grows at this point of the scalp (0..1). */
export function fuzzMask(x, y, z) {
  const ux = (x - HEAD_C[0]) / HEAD_R[0];
  const uy = (y - HEAD_C[1]) / HEAD_R[1];
  const uz = (z - HEAD_C[2]) / HEAD_R[2];
  const r = Math.hypot(ux, uy, uz);
  if (r < 0.9 || r > 1.12) return 0;
  // hairline: high over the forehead, dipping behind the ears to the nape
  const line = 0.42 + 0.5 * Math.max(uz, 0) - 0.62 * Math.max(-uz, 0) ** 1.5 + 0.1 * ux * ux;
  const t = clamp01((uy - line) / 0.5);
  return t * t * (3 - 2 * t);
}

// ---------- nappy ----------
function sculptNappy() {
  const T = new Sculpt(0.07); // what it wraps
  T.group();
  T.ellipsoid(0, HIPS.c, HIPS.r, 0.04);
  T.ellipsoid(0, TUMMY.c, TUMMY.r, 0.05);
  for (const s of [-1, 1]) T.sphere(0, hip(s), 0.062, 0.03);
  const P = new Sculpt(0.07); // padding, and the gathered leg cuffs
  P.group();
  P.ellipsoid(0, [0, -0.03, -0.072], [0.13, 0.1, 0.105], 0.03);
  P.ellipsoid(0, [0, -0.028, 0.045], [0.118, 0.092, 0.092], 0.03);
  for (const s of [-1, 1]) {
    const d = legDir(s);
    P.torus(0, along(hip(s), d, 0.034), add(d, [s * 0.3, 0, 0]), 0.0675, 0.012, 0.014);
  }
  const wrap = (x, y, z) => T.field(x, y, z);
  const nappy = (x, y, z) => smax(smin(T.field(x, y, z) - 0.013, P.field(x, y, z), 0.03), y - 0.079, 0.012);
  const band = (x, y, z) => smax(T.field(x, y, z) - 0.0168, Math.abs(y - 0.0655) - 0.0145, 0.006);
  return { wrap, nappy, band };
}

// ---------- hair ----------
const skull = ellipsoid(HEAD_C, HEAD_R);

function hairField(style) {
  const top = HEAD_C[1] + HEAD_R[1];
  if (style === 'bowl' || style === 'bow') {
    // a cap of hair hugging the skull, cut along a tilted plane; the fringe is gently scalloped
    const bowl = style === 'bowl';
    const tilt = bowl ? 0.24 : 0.42;
    const ay = Math.cos(tilt);
    const az = -Math.sin(tilt);
    const level = bowl ? 0.019 : 0.04;
    const wave = bowl ? 0.006 : 0.004;
    const buns = new Sculpt();
    buns.group();
    if (!bowl) for (const s of [-1, 1]) buns.sphere(0, [s * 0.163, HEAD_C[1] + 0.135, -0.03], 0.056, 0.02);
    return (x, y, z) => {
      const ang = Math.atan2(x, z);
      const fringe = z > 0 ? wave * Math.cos(ang * 9) * Math.min(1, z * 12) : 0;
      const plane = level + fringe - ((y - HEAD_C[1]) * ay + (z - HEAD_C[2]) * az);
      const cap = smax(skull(x, y, z) - 0.0105, plane, 0.012);
      return bowl ? cap : smin(cap, buns.field(x, y, z), 0.018);
    };
  }
  const S = new Sculpt();
  S.group();
  if (style === 'curl') {
    // one fat curl that loops over on itself
    const c = [0.004, top + 0.036, 0.03];
    const turn = 0.45;
    let prev = null;
    const n = 18;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = -Math.PI / 2 + t * Math.PI * 2.25;
      const rho = 0.04 - 0.027 * t;
      const u = Math.cos(a) * rho;
      const p = [c[0] + u * Math.sin(turn) + t * 0.012, c[1] + Math.sin(a) * rho, c[2] + u * Math.cos(turn) - t * 0.01];
      const r = 0.0145 - 0.0085 * t;
      if (prev) S.cone(0, prev.p, p, prev.r, r, 0.004);
      prev = { p, r };
    }
    S.ellipsoid(0, [0.004, top - 0.004, 0.02], [0.026, 0.012, 0.026], 0.012);
  } else {
    // three cheeky spikes
    const root = [0, top - 0.006, 0.006];
    for (const [lx, lz, h] of [[0, 0.1, 0.1], [0.55, 0.3, 0.078], [-0.5, -0.25, 0.082]]) {
      let prev = null;
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const p = [root[0] + lx * h * t * (0.6 + 0.7 * t), root[1] + h * t, root[2] + lz * h * t * (0.6 + 0.7 * t)];
        const r = 0.021 * (1 - t) ** 0.8 + 0.0035;
        if (prev) S.cone(0, prev.p, p, prev.r, r, 0.006);
        prev = { p, r };
      }
    }
    S.ellipsoid(0, root, [0.04, 0.012, 0.04], 0.014);
  }
  return (x, y, z) => S.field(x, y, z);
}

const HAIR_BOX = {
  bowl: [[-0.23, 0.38, -0.23], [0.23, 0.68, 0.23]],
  bow: [[-0.25, 0.4, -0.23], [0.25, 0.69, 0.23]],
  curl: [[-0.08, 0.62, -0.06], [0.09, 0.76, 0.1]],
  tuft: [[-0.1, 0.6, -0.08], [0.1, 0.77, 0.08]],
};

let hairCache = {};
/** Rigid hair mesh for a style (body space, rest pose). */
export function buildHair(style) {
  if (!hairCache[style]) {
    const fine = style === 'curl' || style === 'tuft';
    const f = hairField(style);
    const [lo, hi] = HAIR_BOX[style];
    hairCache[style] = polygonize(f, lo, hi, fine ? 0.003 : 0.0055);
  }
  return hairCache[style];
}

// ---------- everything together ----------
let built = null;

/**
 * Sculpt the baby (once; every toddler shares the result).
 * `cell` is the sculpting resolution in metres: smaller = more triangles.
 */
export function buildBaby(cell = 0.0062) {
  if (built) return built;
  const { S, marks } = sculptSkin();
  const skin = polygonize((x, y, z) => S.field(x, y, z), SKIN_BOX[0], SKIN_BOX[1], cell);
  Object.assign(skin, skinWeights(S, skin.position));
  skin.color = paintSkin(S, skin, marks, skin.skinIndex);

  const N = sculptNappy();
  const nappy = polygonize(N.nappy, [-0.2, -0.17, -0.21], [0.2, 0.11, 0.2], cell, 0.055);
  const soft = new Uint8Array(NB);
  soft[B.pelvis] = soft[B.leg[0]] = soft[B.leg[1]] = 1;
  Object.assign(nappy, skinWeights(S, nappy.position, soft));
  nappy.color = new Float32Array(nappy.position.length);
  for (let v = 0; v < nappy.position.length; v += 3) {
    const shade = occlusion(N.nappy, nappy.position, nappy.normal, v);
    nappy.color[v] = 1 - shade * 0.16;
    nappy.color[v + 1] = 1 - shade * 0.13;
    nappy.color[v + 2] = 1 - shade * 0.07;
  }
  const band = polygonize(N.band, [-0.2, 0.03, -0.18], [0.2, 0.1, 0.2], 0.0058, 0.05);

  // where the face, the nappy tabs and the badge on the bottom go
  const ray = (field, o, dir) => {
    let t = 0;
    for (let i = 0; i < 300; i++) {
      const d = field(o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t);
      if (d < 2e-5) break;
      t += Math.max(d * 0.9, 1e-4);
    }
    return along(o, dir, t);
  };
  marks.bandFront = (ang) => ray(N.band, [Math.sin(ang) * 0.4, 0.0655, Math.cos(ang) * 0.4], [-Math.sin(ang), 0, -Math.cos(ang)]);
  marks.seat = (x, y) => ray(N.nappy, [x, y, -0.4], [0, 0, 1]);
  marks.face = (x, y) => [x, y, S.front(x, y)];

  built = { skin, nappy, band, marks };
  return built;
}
