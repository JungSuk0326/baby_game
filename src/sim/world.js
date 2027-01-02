import { clamp } from './util.js';

/** A toddler can step over this much without jumping. */
export const STEP_UP = 0.16;
/** Walking off a drop smaller than this keeps the feet glued to the ground. */
export const STEP_DOWN = 0.32;

/** Top height of a solid at (x, z). Ramps slope along one axis. */
export function topAt(s, x, z) {
  if (!s.ramp) return s.y1;
  const r = s.ramp;
  const t = r.axis === 'x' ? (x - s.x0) / (s.x1 - s.x0) : (z - s.z0) / (s.z1 - s.z0);
  return r.a + (r.b - r.a) * clamp(t, 0, 1);
}

function segBox(ax, ay, az, bx, by, bz, x0, y0, z0, x1, y1, z1) {
  let t0 = 0;
  let t1 = 1;
  const a = [ax, ay, az];
  const d = [bx - ax, by - ay, bz - az];
  const lo = [x0, y0, z0];
  const hi = [x1, y1, z1];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (a[i] < lo[i] || a[i] > hi[i]) return false;
    } else {
      let ta = (lo[i] - a[i]) / d[i];
      let tb = (hi[i] - a[i]) / d[i];
      if (ta > tb) [ta, tb] = [tb, ta];
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
      if (t0 > t1) return false;
    }
  }
  return true;
}

/**
 * Collision world made of axis-aligned boxes and ramps.
 * Everything a baby can bump into or stand on is a "solid".
 */
export class World {
  constructor() {
    this.solids = [];
    this.zones = [];
    this.gSolid = null;
  }

  addBox(x0, y0, z0, x1, y1, z1, opts = {}) {
    const s = {
      x0: Math.min(x0, x1), x1: Math.max(x0, x1),
      y0: Math.min(y0, y1), y1: Math.max(y0, y1),
      z0: Math.min(z0, z1), z1: Math.max(z0, z1),
      ramp: null, stairs: false, soft: false, noCam: false, noStand: false,
      ...opts,
    };
    this.solids.push(s);
    return s;
  }

  /** Ramp whose top goes from `a` (at the min end of axis) to `b` (at the max end). */
  addRamp(x0, z0, x1, z1, axis, a, b, base, opts = {}) {
    return this.addBox(x0, base, z0, x1, Math.max(a, b), z1, { ramp: { axis, a, b }, ...opts });
  }

  /** Slippery (or sticky) floor patch. */
  addZone(x0, z0, x1, z1, y, grip) {
    this.zones.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y, grip });
  }

  gripAt(x, y, z) {
    let g = 1;
    for (const zn of this.zones) {
      if (x >= zn.x0 && x <= zn.x1 && z >= zn.z0 && z <= zn.z1 && Math.abs(y - zn.y) < 0.3 && zn.grip < g) g = zn.grip;
    }
    return g;
  }

  /** Highest walkable surface under (x, z) that the feet at height y can reach. */
  groundAt(x, z, y) {
    let best = -Infinity;
    let bs = null;
    const lim = y + STEP_UP;
    for (const s of this.solids) {
      if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1 || s.noStand) continue;
      const t = s.ramp ? topAt(s, x, z) : s.y1;
      if (t <= lim && t > best) {
        best = t;
        bs = s;
      }
    }
    this.gSolid = bs;
    return best;
  }

  /**
   * Push a vertical cylinder (feet at p.y, radius r, height h) out of solids.
   * Writes up to 4 contacts into `out` ({nx, nz, s}) and returns how many.
   */
  collide(p, r, h, out) {
    let n = 0;
    const yTop = p.y + h;
    const yStep = p.y + STEP_UP;
    for (let iter = 0; iter < 3; iter++) {
      let any = false;
      for (const s of this.solids) {
        if (s.y0 >= yTop || s.y1 <= yStep) continue;
        if (p.x < s.x0 - r || p.x > s.x1 + r || p.z < s.z0 - r || p.z > s.z1 + r) continue;
        const cx = clamp(p.x, s.x0, s.x1);
        const cz = clamp(p.z, s.z0, s.z1);
        if (s.ramp && topAt(s, cx, cz) <= yStep) continue;
        const dx = p.x - cx;
        const dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        let nx;
        let nz;
        let pen;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          nx = dx / d;
          nz = dz / d;
          pen = r - d;
        } else {
          const l = p.x - s.x0;
          const rr = s.x1 - p.x;
          const f = p.z - s.z0;
          const bk = s.z1 - p.z;
          const m = Math.min(l, rr, f, bk);
          if (m === l) { nx = -1; nz = 0; pen = l + r; }
          else if (m === rr) { nx = 1; nz = 0; pen = rr + r; }
          else if (m === f) { nx = 0; nz = -1; pen = f + r; }
          else { nx = 0; nz = 1; pen = bk + r; }
        }
        p.x += nx * pen;
        p.z += nz * pen;
        any = true;
        if (iter === 0 && n < 4) {
          const c = out[n++];
          c.nx = nx;
          c.nz = nz;
          c.s = s;
        }
      }
      if (!any) break;
    }
    return n;
  }

  /** True if something (e.g. a table top) sits between yLo and yHi above this spot. */
  blockedAbove(x, z, r, yLo, yHi) {
    for (const s of this.solids) {
      if (s.y0 >= yHi || s.y0 < yLo) continue;
      const cx = clamp(x, s.x0, s.x1);
      const cz = clamp(z, s.z0, s.z1);
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  pointInSolid(x, y, z, m, forCam = false) {
    for (const s of this.solids) {
      if (forCam && s.noCam) continue;
      if (x < s.x0 - m || x > s.x1 + m || z < s.z0 - m || z > s.z1 + m || y < s.y0 - m) continue;
      const t = s.ramp ? topAt(s, x, z) : s.y1;
      if (y <= t + m) return true;
    }
    return false;
  }

  /** Is the straight segment free of solids (inflated by m)? */
  segClear(ax, ay, az, bx, by, bz, m) {
    const len = Math.hypot(bx - ax, by - ay, bz - az);
    for (const s of this.solids) {
      if (s.ramp) {
        const n = Math.max(2, Math.ceil(len / 0.1));
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const x = ax + (bx - ax) * t;
          const y = ay + (by - ay) * t;
          const z = az + (bz - az) * t;
          if (x < s.x0 - m || x > s.x1 + m || z < s.z0 - m || z > s.z1 + m || y < s.y0 - m) continue;
          if (y <= topAt(s, clamp(x, s.x0, s.x1), clamp(z, s.z0, s.z1)) + m) return false;
        }
      } else if (segBox(ax, ay, az, bx, by, bz, s.x0 - m, s.y0 - m, s.z0 - m, s.x1 + m, s.y1 + m, s.z1 + m)) {
        return false;
      }
    }
    return true;
  }

  /** Can a standing baby walk the straight line a → b (feet heights ay / by)? */
  walkClear(ax, ay, az, bx, by, bz, m = 0.18) {
    return (
      this.segClear(ax, ay + 0.36, az, bx, by + 0.36, bz, m) &&
      this.segClear(ax, ay + 0.6, az, bx, by + 0.6, bz, m)
    );
  }
}
