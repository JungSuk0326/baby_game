/**
 * Digital clay. A shape is a soft blend of simple primitives (a signed-distance field);
 * polygonize() turns it into one watertight, seamless triangle mesh (naive surface nets).
 * Pure maths: no three.js, no DOM, so it also runs in Node.
 */

export function smin(a, b, k) {
  const h = k - Math.abs(a - b);
  const m = a < b ? a : b;
  return h > 0 ? m - (h * h) / (4 * k) : m;
}

export function smax(a, b, k) {
  return -smin(-a, -b, k);
}

const SPHERE = 0;
const ELLIPSOID = 1;
const CONE = 2;
const TORUS = 3;

// Every primitive has the same fields, in the same order, so the hot loop stays monomorphic.
function prim(type, bone, k, a, b, r1, r2, r3, m, q, qr) {
  return { type, bone, k, g: 0, ax: a[0], ay: a[1], az: a[2], bx: b[0], by: b[1], bz: b[2], r1, r2, r3, m, qx: q[0], qy: q[1], qz: q[2], qr };
}

function dist(p, x, y, z) {
  const dx = x - p.ax;
  const dy = y - p.ay;
  const dz = z - p.az;
  switch (p.type) {
    case SPHERE:
      return Math.sqrt(dx * dx + dy * dy + dz * dz) - p.r1;
    case ELLIPSOID: {
      let lx = dx;
      let ly = dy;
      let lz = dz;
      const m = p.m;
      if (m) {
        lx = m[0] * dx + m[1] * dy + m[2] * dz;
        ly = m[3] * dx + m[4] * dy + m[5] * dz;
        lz = m[6] * dx + m[7] * dy + m[8] * dz;
      }
      const ux = lx / p.r1;
      const uy = ly / p.r2;
      const uz = lz / p.r3;
      const k0 = Math.sqrt(ux * ux + uy * uy + uz * uz);
      if (k0 < 1e-5) return -Math.min(p.r1, p.r2, p.r3);
      const vx = ux / p.r1;
      const vy = uy / p.r2;
      const vz = uz / p.r3;
      return (k0 * (k0 - 1)) / Math.sqrt(vx * vx + vy * vy + vz * vz);
    }
    case CONE: {
      let t = (dx * p.bx + dy * p.by + dz * p.bz) * p.r3;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = dx - p.bx * t;
      const ey = dy - p.by * t;
      const ez = dz - p.bz * t;
      return Math.sqrt(ex * ex + ey * ey + ez * ez) - (p.r1 + (p.r2 - p.r1) * t);
    }
    default: {
      const h = dx * p.bx + dy * p.by + dz * p.bz;
      const rad = Math.sqrt(Math.max(dx * dx + dy * dy + dz * dz - h * h, 0)) - p.r1;
      return Math.sqrt(rad * rad + h * h) - p.r2;
    }
  }
}

const ZERO = [0, 0, 0];

export class Sculpt {
  /** `cut`: the field is exact only within this distance of the surface (and capped beyond it). */
  constructor(cut = 0.04) {
    this.cut = cut;
    this.groups = [];
    this.carves = [];
    this.cur = null;
    this.acc = null;
  }

  /** Start a lump of clay. Its primitives blend with each other, then the lump joins the rest with blend `k`. */
  group(k = 0) {
    this.cur = { k, prims: [] };
    this.groups.push(this.cur);
    return this.groups.length - 1;
  }

  /** Keep adding to an earlier lump. */
  into(g) {
    this.cur = this.groups[g];
    return this;
  }

  sphere(bone, c, r, k = 0.02) {
    this.cur.prims.push(prim(SPHERE, bone, k, c, ZERO, r, 0, 0, null, c, r));
    return this;
  }

  /** `basis`: optional three unit axes [u, v, w]; radii are then measured along them. */
  ellipsoid(bone, c, radii, k = 0.02, basis = null) {
    this.cur.prims.push(ellipsoidPrim(bone, c, radii, k, basis));
    return this;
  }

  /** Tapered capsule from a (radius ra) to b (radius rb). */
  cone(bone, a, b, ra, rb, k = 0.02) {
    const ba = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l2 = ba[0] * ba[0] + ba[1] * ba[1] + ba[2] * ba[2];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    this.cur.prims.push(prim(CONE, bone, k, a, ba, ra, rb, 1 / l2, null, mid, Math.sqrt(l2) / 2 + Math.max(ra, rb)));
    return this;
  }

  torus(bone, c, axis, R, r, k = 0.02) {
    this.cur.prims.push(torusPrim(bone, c, axis, R, r, k));
    return this;
  }

  carveSphere(c, r, k = 0.01) {
    this.carves.push(prim(SPHERE, -1, k, c, ZERO, r, 0, 0, null, c, r));
    return this;
  }

  carveEllipsoid(c, radii, k = 0.01, basis = null) {
    this.carves.push(ellipsoidPrim(-1, c, radii, k, basis));
    return this;
  }

  /** A groove all the way round a limb: the crease of a chubby wrist or ankle. */
  carveTorus(c, axis, R, r, k = 0.008) {
    this.carves.push(torusPrim(-1, c, axis, R, r, k));
    return this;
  }

  /**
   * Call once the sculpt is finished: sorts the clay into a coarse grid over lo..hi so that a field
   * query only has to look at what is nearby. (Adding more clay afterwards needs another call.)
   */
  accelerate(lo, hi, size = 0.04) {
    const nx = Math.ceil((hi[0] - lo[0]) / size);
    const ny = Math.ceil((hi[1] - lo[1]) / size);
    const nz = Math.ceil((hi[2] - lo[2]) / size);
    const half = (size * Math.sqrt(3)) / 2;
    const none = [];
    const cells = new Array(nx * ny * nz);
    const carves = new Array(nx * ny * nz);
    this.groups.forEach((g, gi) => g.prims.forEach((p) => (p.g = gi)));
    const near = (p, cx, cy, cz, lim) => (cx - p.qx) ** 2 + (cy - p.qy) ** 2 + (cz - p.qz) ** 2 <= lim * lim;
    for (let k = 0; k < nz; k++) {
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          const cx = lo[0] + (i + 0.5) * size;
          const cy = lo[1] + (j + 0.5) * size;
          const cz = lo[2] + (k + 0.5) * size;
          const a = [];
          for (const g of this.groups) for (const p of g.prims) if (near(p, cx, cy, cz, p.qr + this.cut + p.k + half)) a.push(p);
          const c = this.carves.filter((p) => near(p, cx, cy, cz, p.qr + p.k + 0.02 + half));
          const id = i + nx * (j + ny * k);
          cells[id] = a.length ? a : none;
          carves[id] = c.length ? c : none;
        }
      }
    }
    this.acc = { lx: lo[0], ly: lo[1], lz: lo[2], inv: 1 / size, nx, ny, nz, cells, carves };
    return this;
  }

  field(x, y, z) {
    const cut = this.cut;
    const A = this.acc;
    if (A) {
      const i = Math.floor((x - A.lx) * A.inv);
      const j = Math.floor((y - A.ly) * A.inv);
      const k = Math.floor((z - A.lz) * A.inv);
      if (i >= 0 && j >= 0 && k >= 0 && i < A.nx && j < A.ny && k < A.nz) {
        const id = i + A.nx * (j + A.ny * k);
        const ps = A.cells[id];
        const groups = this.groups;
        let d = cut;
        let dg = cut;
        let g = -1;
        let first = true;
        for (let n = 0; n < ps.length; n++) {
          const p = ps[n];
          if (p.g !== g) {
            if (g >= 0) {
              d = first ? dg : groups[g].k > 0 ? smin(d, dg, groups[g].k) : Math.min(d, dg);
              first = false;
            }
            g = p.g;
            dg = cut;
          }
          const ex = x - p.qx;
          const ey = y - p.qy;
          const ez = z - p.qz;
          const lim = p.qr + cut + p.k;
          if (ex * ex + ey * ey + ez * ez > lim * lim) continue;
          dg = smin(dg, dist(p, x, y, z), p.k);
        }
        if (g >= 0) d = first ? dg : groups[g].k > 0 ? smin(d, dg, groups[g].k) : Math.min(d, dg);
        const cs = A.carves[id];
        for (let n = 0; n < cs.length; n++) d = smax(d, -dist(cs[n], x, y, z), cs[n].k);
        return d;
      }
    }
    const groups = this.groups;
    let d = cut;
    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi];
      const ps = g.prims;
      let dg = cut;
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        const ex = x - p.qx;
        const ey = y - p.qy;
        const ez = z - p.qz;
        const lim = p.qr + cut + p.k;
        if (ex * ex + ey * ey + ez * ez > lim * lim) continue;
        dg = smin(dg, dist(p, x, y, z), p.k);
      }
      d = gi === 0 ? dg : g.k > 0 ? smin(d, dg, g.k) : Math.min(d, dg);
    }
    const cs = this.carves;
    for (let i = 0; i < cs.length; i++) {
      const p = cs[i];
      const ex = x - p.qx;
      const ey = y - p.qy;
      const ez = z - p.qz;
      const lim = p.qr + p.k + 0.02;
      if (ex * ex + ey * ey + ez * ez > lim * lim) continue;
      d = smax(d, -dist(p, x, y, z), p.k);
    }
    return d;
  }

  /** Distance from a point to the clay belonging to each bone (for skin weights). */
  boneDists(x, y, z, out) {
    out.fill(1e3);
    for (const g of this.groups) {
      for (const p of g.prims) {
        const d = dist(p, x, y, z);
        if (d < out[p.bone]) out[p.bone] = d;
      }
    }
    return out;
  }

  /** March a ray into the clay. Returns the distance travelled, or -1 for a miss. */
  hit(o, dir, maxT = 1) {
    let t = 0;
    for (let i = 0; i < 400 && t < maxT; i++) {
      const d = this.field(o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t);
      if (d < 2e-5) return t;
      t += Math.max(d * 0.9, 1e-4);
    }
    return -1;
  }

  /** z of the surface seen from the front at (x, y). */
  front(x, y) {
    return 0.45 - this.hit([x, y, 0.45], [0, 0, -1], 0.9);
  }

  /** z of the surface seen from behind at (x, y). */
  back(x, y) {
    return -0.45 + this.hit([x, y, -0.45], [0, 0, 1], 0.9);
  }
}

function ellipsoidPrim(bone, c, radii, k, basis) {
  const m = basis ? [...basis[0], ...basis[1], ...basis[2]] : null;
  return prim(ELLIPSOID, bone, k, c, ZERO, radii[0], radii[1], radii[2], m, c, Math.max(radii[0], radii[1], radii[2]));
}

function torusPrim(bone, c, axis, R, r, k) {
  const l = Math.hypot(axis[0], axis[1], axis[2]);
  return prim(TORUS, bone, k, c, [axis[0] / l, axis[1] / l, axis[2] / l], R, r, 0, null, c, R + r);
}

/** Stand-alone ellipsoid distance, for fields written by hand. */
export function ellipsoid(c, radii) {
  const p = ellipsoidPrim(0, c, radii, 0, null);
  return (x, y, z) => dist(p, x, y, z);
}

/**
 * Mesh the zero surface of `field` inside the box lo..hi, sampling every `cell` metres.
 * `far`: beyond this distance the field may be capped (see Sculpt.cut).
 * Returns { position, normal, index } with shared vertices and analytic (gradient) normals.
 */
export function polygonize(field, lo, hi, cell, far = 0.04) {
  // Space is scanned in blocks; a block whose centre is far from the surface is skipped whole.
  let B = 4;
  while (B > 1 && cell * B * 0.866 * 1.25 >= far * 0.95) B >>= 1;
  const thresh = cell * B * 0.866 * 1.25;
  const nbx = Math.ceil((hi[0] - lo[0]) / (cell * B));
  const nby = Math.ceil((hi[1] - lo[1]) / (cell * B));
  const nbz = Math.ceil((hi[2] - lo[2]) / (cell * B));
  const nx = nbx * B;
  const ny = nby * B;
  const nz = nbz * B;
  const sx = nx + 1;
  const sy = ny + 1;
  const sz = nz + 1;
  const vals = new Float32Array(sx * sy * sz).fill(NaN);
  const x0 = lo[0];
  const y0 = lo[1];
  const z0 = lo[2];

  const S = (i, j, k) => {
    const id = i + sx * (j + sy * k);
    let v = vals[id];
    if (v !== v) {
      v = field(x0 + i * cell, y0 + j * cell, z0 + k * cell);
      vals[id] = v;
    }
    return v;
  };

  const half = B >> 1;
  for (let bk = 0; bk < nbz; bk++) {
    for (let bj = 0; bj < nby; bj++) {
      for (let bi = 0; bi < nbx; bi++) {
        const i0 = bi * B;
        const j0 = bj * B;
        const k0 = bk * B;
        const c = B > 1 ? S(i0 + half, j0 + half, k0 + half) : 0;
        if (Math.abs(c) > thresh) continue;
        for (let k = k0; k <= k0 + B; k++) for (let j = j0; j <= j0 + B; j++) for (let i = i0; i <= i0 + B; i++) S(i, j, k);
      }
    }
  }

  // one vertex per cell the surface passes through: the average of its edge crossings
  const cellV = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const c8 = new Float64Array(8);
  const vertexAt = (i, j, k) => {
    const cid = i + nx * (j + ny * k);
    const have = cellV[cid];
    if (have >= 0) return have;
    for (let n = 0; n < 8; n++) c8[n] = S(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2));
    let px = 0;
    let py = 0;
    let pz = 0;
    let cnt = 0;
    for (let a = 0; a < 3; a++) {
      const bit = 1 << a;
      for (let n = 0; n < 8; n++) {
        if (n & bit) continue;
        const v0 = c8[n];
        const v1 = c8[n | bit];
        if (v0 < 0 === v1 < 0) continue;
        const t = v0 / (v0 - v1);
        px += (n & 1) + (a === 0 ? t : 0);
        py += ((n >> 1) & 1) + (a === 1 ? t : 0);
        pz += (n >> 2) + (a === 2 ? t : 0);
        cnt++;
      }
    }
    if (!cnt) {
      px = py = pz = 0.5;
      cnt = 1;
    }
    const v = pos.length / 3;
    pos.push(x0 + (i + px / cnt) * cell, y0 + (j + py / cnt) * cell, z0 + (k + pz / cnt) * cell);
    cellV[cid] = v;
    return v;
  };

  // one quad per grid edge that crosses the surface, joining the four cells around that edge
  const index = [];
  const quad = (a, b, c, d, flip) => {
    if (flip) {
      const t = b;
      b = d;
      d = t;
    }
    const e0 = (pos[a * 3] - pos[c * 3]) ** 2 + (pos[a * 3 + 1] - pos[c * 3 + 1]) ** 2 + (pos[a * 3 + 2] - pos[c * 3 + 2]) ** 2;
    const e1 = (pos[b * 3] - pos[d * 3]) ** 2 + (pos[b * 3 + 1] - pos[d * 3 + 1]) ** 2 + (pos[b * 3 + 2] - pos[d * 3 + 2]) ** 2;
    if (e0 <= e1) index.push(a, b, c, a, c, d);
    else index.push(a, b, d, b, c, d);
  };
  for (let k = 1; k < nz; k++) {
    for (let j = 1; j < ny; j++) {
      for (let i = 1; i < nx; i++) {
        const id = i + sx * (j + sy * k);
        const v0 = vals[id];
        if (v0 !== v0) continue;
        const in0 = v0 < 0;
        const vx = vals[id + 1];
        if (vx === vx && vx < 0 !== in0) quad(vertexAt(i, j - 1, k - 1), vertexAt(i, j, k - 1), vertexAt(i, j, k), vertexAt(i, j - 1, k), !in0);
        const vy = vals[id + sx];
        if (vy === vy && vy < 0 !== in0) quad(vertexAt(i - 1, j, k - 1), vertexAt(i - 1, j, k), vertexAt(i, j, k), vertexAt(i, j, k - 1), !in0);
        const vz = vals[id + sx * sy];
        if (vz === vz && vz < 0 !== in0) quad(vertexAt(i - 1, j - 1, k), vertexAt(i, j - 1, k), vertexAt(i, j, k), vertexAt(i - 1, j, k), !in0);
      }
    }
  }

  // pull each vertex exactly onto the surface, and read its normal straight off the field
  const position = new Float32Array(pos);
  const normal = new Float32Array(pos.length);
  const h = cell * 0.25;
  const maxStep = cell * 0.5;
  for (let v = 0; v < position.length; v += 3) {
    let x = position[v];
    let y = position[v + 1];
    let z = position[v + 2];
    let gx = 0;
    let gy = 0;
    let gz = 0;
    for (let it = 0; it < 2; it++) {
      const d = field(x, y, z);
      gx = (field(x + h, y, z) - field(x - h, y, z)) / (2 * h);
      gy = (field(x, y + h, z) - field(x, y - h, z)) / (2 * h);
      gz = (field(x, y, z + h) - field(x, y, z - h)) / (2 * h);
      const g2 = gx * gx + gy * gy + gz * gz;
      if (g2 < 1e-6) break;
      let s = d / g2;
      const len = Math.abs(s) * Math.sqrt(g2);
      if (len > maxStep) s *= maxStep / len;
      x -= gx * s;
      y -= gy * s;
      z -= gz * s;
    }
    position[v] = x;
    position[v + 1] = y;
    position[v + 2] = z;
    const gl = Math.hypot(gx, gy, gz) || 1;
    normal[v] = gx / gl;
    normal[v + 1] = gy / gl;
    normal[v + 2] = gz / gl;
  }

  return { position, normal, index: new Uint32Array(index) };
}
