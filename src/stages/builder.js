import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { World } from '../sim/world.js';
import { Nav } from '../sim/nav.js';
import { mat, tex, texMat, C } from '../render/materials.js';

const rotXZ = (x, z, r) => (r === 0 ? [x, z] : r === 1 ? [z, -x] : r === 2 ? [-x, -z] : [-z, x]);

function alignUV(geo, cx, cy, cz, mats, yBase) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let f = 0; f < 6; f++) {
    const m = Array.isArray(mats) ? mats[f] : mats;
    const tile = m.userData.tile;
    if (!tile) continue;
    const [tu, tv] = Array.isArray(tile) ? tile : [tile, tile];
    for (let i = f * 4; i < f * 4 + 4; i++) {
      const x = pos.getX(i) + cx;
      const y = pos.getY(i) + cy - yBase;
      const z = pos.getZ(i) + cz;
      if (f < 2) uv.setXY(i, z / tu, y / tv);
      else if (f < 4) uv.setXY(i, x / tu, z / tv);
      else uv.setXY(i, x / tu, y / tv);
    }
  }
}

/* ---- tiny mesh helpers used by every prop (bottom-centred boxes & cylinders) ---- */

export function B(g, w, h, d, m, x = 0, y = 0, z = 0, rad = 0.025) {
  const r = Math.min(rad, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const geo = r > 0.004 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y + h / 2, z);
  g.add(mesh);
  return mesh;
}

export function Cy(g, rTop, rBot, h, m, x = 0, y = 0, z = 0, seg = 20) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), m);
  mesh.position.set(x, y + h / 2, z);
  g.add(mesh);
  return mesh;
}

export function S(g, r, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  g.add(mesh);
  return mesh;
}

export function Cone(g, r, h, m, x = 0, y = 0, z = 0, seg = 16) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m);
  mesh.position.set(x, y + h / 2, z);
  g.add(mesh);
  return mesh;
}

/** Flat picture / decal facing +Z (or lying on the floor with `flat`). */
export function Pl(g, w, h, m, x = 0, y = 0, z = 0, flat = false) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.position.set(x, y, z);
  if (flat) mesh.rotation.x = -Math.PI / 2;
  mesh.userData.noCast = true;
  g.add(mesh);
  return mesh;
}

/**
 * Builds one house: meshes for the renderer and, in the same breath,
 * colliders / waypoints / checkpoints for the simulation, so the two can't drift apart.
 */
export class StageBuilder {
  constructor({ wallH = 2.8, levelY = [0, 3.0], trim = C.white } = {}) {
    this.world = new World();
    this.nav = new Nav(this.world);
    this.root = new THREE.Group();
    this.levels = levelY.map(() => new THREE.Group());
    this.levels.forEach((g) => this.root.add(g));
    this.levelY = levelY;
    this.cur = 0;
    this.y = levelY[0];
    this.wallH = wallH;
    this.wallT = 0.15;
    this.trim = mat(trim, { rough: 0.5 });
    this.checkpoints = [];
    this.finish = null;
    this.hazards = [];
    this.starts = [];
    this.lamps = [];
    this.spinners = [];
    this.world.addBox(-80, -2, -80, 80, 0, 80, { tag: 'ground' });
  }

  level(i) {
    this.cur = i;
    this.y = this.levelY[i];
    return this;
  }

  add(obj) {
    obj.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = !o.userData.noCast;
      o.receiveShadow = true;
    });
    this.levels[this.cur].add(obj);
    return obj;
  }

  /** Box given by world-space corners, with wallpaper/floor textures aligned to the world. */
  wbox(x0, y0, z0, x1, y1, z1, mats, { cast = true } = {}) {
    const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const cz = (z0 + z1) / 2;
    alignUV(geo, cx, cy, cz, mats, this.y);
    const mesh = new THREE.Mesh(geo, mats);
    mesh.position.set(cx, cy, cz);
    mesh.userData.noCast = !cast;
    return this.add(mesh);
  }

  floor(x0, z0, x1, z1, m, { dy = 0.002, swap = false } = {}) {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    geo.rotateX(-Math.PI / 2);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const tile = m.userData.tile;
    if (tile) {
      const [tu, tv] = Array.isArray(tile) ? tile : [tile, tile];
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) + cx;
        const z = pos.getZ(i) + cz;
        if (swap) geo.attributes.uv.setXY(i, z / tu, x / tv);
        else geo.attributes.uv.setXY(i, x / tu, z / tv);
      }
    }
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(cx, this.y + dy, cz);
    mesh.userData.noCast = true;
    return this.add(mesh);
  }

  ceiling(x0, z0, x1, z1, yAbs, m = mat(C.white, { rough: 0.9 })) {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    geo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set((x0 + x1) / 2, yAbs, (z0 + z1) / 2);
    mesh.userData.noCast = true;
    mesh.userData.ceiling = true;
    return this.add(mesh);
  }

  /** The world outside the walls (only seen from the menu's doll's-house view). */
  ground(color, y = -0.03, size = 120) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat(color, { rough: 1 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(9, y, 6);
    mesh.userData.noCast = true;
    return this.add(mesh);
  }

  /** Upper-floor slab: something to stand on and a ceiling for the room below. */
  slab(x0, z0, x1, z1, yTop, thick = 0.2) {
    this.world.addBox(x0, yTop - thick, z0, x1, yTop, z1, { tag: 'slab' });
    const mesh = this.wbox(x0, yTop - thick, z0, x1, yTop - 0.004, z1, mat(C.white, { rough: 0.9 }), { cast: false });
    mesh.userData.ceiling = true;
    return mesh;
  }

  /**
   * Axis-aligned wall from (x0,z0) to (x1,z1) with door openings.
   * `open`: [[from, to, top?], ...] in world coordinates along the wall.
   * `sides`: [material facing -axis, material facing +axis].
   */
  wall(x0, z0, x1, z1, o = {}) {
    const t = o.t ?? this.wallT;
    const h = o.h ?? this.wallH;
    const y = this.y;
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const a0 = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
    const a1 = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    const c = alongX ? z0 : x0;
    const [neg, pos] = o.sides || [this.trim, this.trim];
    const edge = o.edge || this.trim;
    const mats = alongX ? [edge, edge, edge, edge, pos, neg] : [pos, neg, edge, edge, edge, edge];
    const box = (s0, s1, y0, y1, m, grow = 0, cast = true) => {
      const g = t / 2 + grow;
      return alongX ? this.wbox(s0, y0, c - g, s1, y1, c + g, m, { cast }) : this.wbox(c - g, y0, s0, c + g, y1, s1, m, { cast });
    };
    const opens = (o.open || []).map(([a, b, top]) => [Math.min(a, b), Math.max(a, b), top ?? Math.min(2.05, h - 0.25)]).sort((p, q) => p[0] - q[0]);
    let cur = a0;
    const segs = [];
    for (const [a, b] of opens) {
      if (a > cur + 1e-6) segs.push([cur, a]);
      cur = b;
    }
    if (cur < a1 - 1e-6) segs.push([cur, a1]);
    for (const [s0, s1] of segs) {
      box(s0, s1, y, y + h, mats);
      if (alongX) this.world.addBox(s0, y, c - t / 2, s1, y + h, c + t / 2, { tag: 'wall' });
      else this.world.addBox(c - t / 2, y, s0, c + t / 2, y + h, s1, { tag: 'wall' });
      if (o.base !== false) box(s0, s1, y, y + 0.1, o.baseMat || this.trim, 0.018, false);
    }
    const fm = o.frameMat || this.trim;
    for (const [a, b, top] of opens) {
      if (top < h - 0.01) box(a, b, y + top, y + h, mats);
      if (o.frame === false) continue;
      box(a - 0.05, a + 0.03, y, y + top, fm, 0.03, false);
      box(b - 0.03, b + 0.05, y, y + top, fm, 0.03, false);
      if (top < h - 0.01) box(a - 0.05, b + 0.05, y + top - 0.02, y + top + 0.07, fm, 0.03, false);
    }
  }

  /**
   * Fake window: a glowing sky panel on the room side of a wall.
   * axis 'x' = wall runs along x at z=c; `side` = +1 if the room is on the + side.
   */
  window(axis, c, a0, a1, side, { y0 = 0.95, y1 = 2.05, frame = this.trim, bars = true } = {}) {
    if (!this._sky) this._sky = texMat(tex.sky(), 0xbfe6ff, null, { emissive: 0xffffff, ei: 0.85, rough: 0.3 });
    const off = side * (this.wallT / 2 + 0.012);
    const g = new THREE.Group();
    const w = a1 - a0;
    const h = y1 - y0;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this._sky);
    pane.userData.noCast = true;
    g.add(pane);
    const f = 0.07;
    const fr = (fw, fh, x, yy) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.05), frame);
      m.position.set(x, yy, 0.02);
      m.userData.noCast = true;
      g.add(m);
    };
    fr(w + f * 2, f, 0, h / 2 + f / 2);
    fr(w + f * 2 + 0.06, f * 1.3, 0, -h / 2 - f / 2);
    fr(f, h, -w / 2 - f / 2, 0);
    fr(f, h, w / 2 + f / 2, 0);
    if (bars) {
      fr(0.04, h, 0, 0);
      fr(w, 0.04, 0, 0);
    }
    const mid = (a0 + a1) / 2;
    if (axis === 'x') {
      g.position.set(mid, this.y + (y0 + y1) / 2, c + off);
      g.rotation.y = side > 0 ? 0 : Math.PI;
    } else {
      g.position.set(c + off, this.y + (y0 + y1) / 2, mid);
      g.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    this.add(g);
    this.lamps.push({ x: axis === 'x' ? mid : c + side * 0.8, y: this.y + 1.6, z: axis === 'x' ? c + side * 0.8 : mid, kind: 'window', level: this.cur });
    return g;
  }

  /**
   * Straight staircase filling the rectangle, climbing along `axis`.
   * dir = -1: climbs toward the min end. Rises to the next level.
   * `rail`: +1 / -1 = which side (across the stairs) gets the banister.
   */
  stairs(x0, z0, x1, z1, { axis = 'z', dir = -1, rise = 3.0, steps = 15, rail = 1, name = 'stair', treadMat, runner = C.red } = {}) {
    const y = this.y;
    const a = dir < 0 ? y + rise : y;
    const b = dir < 0 ? y : y + rise;
    this.world.addRamp(x0, z0, x1, z1, axis, a, b, y, { stairs: true, tag: 'stairs' });
    const len = axis === 'z' ? z1 - z0 : x1 - x0;
    const run = len / steps;
    const wood = treadMat || mat(C.wood, { rough: 0.55 });
    const white = this.trim;
    const red = mat(runner, { rough: 0.9 });
    for (let i = 0; i < steps; i++) {
      // step i counted from the bottom
      const h = ((i + 1) * rise) / steps;
      const s0 = dir < 0 ? (axis === 'z' ? z1 : x1) - (i + 1) * run : (axis === 'z' ? z0 : x0) + i * run;
      const s1 = s0 + run;
      if (axis === 'z') {
        this.wbox(x0, y, s0, x1, y + h - 0.04, s1, white);
        this.wbox(x0, y + h - 0.04, s0 - 0.015, x1, y + h, s1 + 0.015, wood);
        this.wbox(x0 + 0.3, y + h, s0, x1 - 0.3, y + h + 0.012, s1, red, { cast: false });
      } else {
        this.wbox(s0, y, z0, s1, y + h - 0.04, z1, white);
        this.wbox(s0 - 0.015, y + h - 0.04, z0, s1 + 0.015, y + h, z1, wood);
        this.wbox(s0, y + h, z0 + 0.3, s1, y + h + 0.012, z1 - 0.3, red, { cast: false });
      }
    }
    // Banister on the open side: a full-height guard for the sim, posts + handrail to look at.
    const rc = axis === 'z' ? (rail > 0 ? x1 : x0) : rail > 0 ? z1 : z0;
    if (axis === 'z') this.world.addBox(rc - 0.04, y, z0, rc + 0.04, y + rise + 0.95, z1, { noCam: true, noStand: true, tag: 'rail' });
    else this.world.addBox(x0, y, rc - 0.04, x1, y + rise + 0.95, rc + 0.04, { noCam: true, noStand: true, tag: 'rail' });
    const g = new THREE.Group();
    const postM = white;
    const n = steps;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const along = dir < 0 ? (axis === 'z' ? z1 : x1) - t * len : (axis === 'z' ? z0 : x0) + t * len;
      const py = y + t * rise;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.85, 8), postM);
      if (axis === 'z') post.position.set(rc, py + 0.42, along);
      else post.position.set(along, py + 0.42, rc);
      g.add(post);
    }
    const slope = Math.atan2(rise, len);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, Math.hypot(len, rise) + 0.1), mat(C.darkwood, { rough: 0.45 }));
    if (axis === 'z') {
      hand.position.set(rc, y + rise / 2 + 0.86, (z0 + z1) / 2);
      hand.rotation.x = dir < 0 ? slope : -slope;
    } else {
      hand.position.set((x0 + x1) / 2, y + rise / 2 + 0.86, rc);
      hand.rotation.y = Math.PI / 2;
      hand.rotation.z = dir < 0 ? -slope : slope;
    }
    g.add(hand);
    this.add(g);

    // Waypoints at both ends, exactly on the ramp's edges.
    const mid = axis === 'z' ? (x0 + x1) / 2 : (z0 + z1) / 2;
    const lo = dir < 0 ? (axis === 'z' ? z1 : x1) : axis === 'z' ? z0 : x0;
    const hi = dir < 0 ? (axis === 'z' ? z0 : x0) : axis === 'z' ? z1 : x1;
    const bot = axis === 'z' ? [mid, lo] : [lo, mid];
    const top = axis === 'z' ? [mid, hi] : [hi, mid];
    this.nav.addNode(`${name}Bot`, bot[0], y, bot[1], 0.3);
    this.nav.addNode(`${name}Top`, top[0], y + rise, top[1], 0.3);
    this.nav.link(this.nav.id(`${name}Bot`), this.nav.id(`${name}Top`));
  }

  /** Low guard rail (around a stairwell, along a veranda). */
  railing(x0, z0, x1, z1, { h = 0.9, color = null, solid = true } = {}) {
    const y = this.y;
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    if (solid) {
      if (alongX) this.world.addBox(x0, y - 0.2, z0 - 0.04, x1, y + h, z0 + 0.04, { noCam: true, noStand: true, tag: 'rail' });
      else this.world.addBox(x0 - 0.04, y - 0.2, z0, x0 + 0.04, y + h, z1, { noCam: true, noStand: true, tag: 'rail' });
    }
    const g = new THREE.Group();
    const len = alongX ? x1 - x0 : z1 - z0;
    const n = Math.max(2, Math.round(len / 0.22));
    const m = color ? mat(color, { rough: 0.5 }) : this.trim;
    for (let i = 0; i <= n; i++) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, h - 0.05, 8), m);
      if (alongX) p.position.set(x0 + (len * i) / n, y + (h - 0.05) / 2, z0);
      else p.position.set(x0, y + (h - 0.05) / 2, z0 + (len * i) / n);
      g.add(p);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(alongX ? len + 0.08 : 0.07, 0.06, alongX ? 0.07 : len + 0.08), mat(C.darkwood, { rough: 0.45 }));
    top.position.set(alongX ? (x0 + x1) / 2 : x0, y + h - 0.03, alongX ? z0 : (z0 + z1) / 2);
    g.add(top);
    this.add(g);
  }

  /**
   * Place a prop. `build(g, col)` adds meshes to group g in local space (front = +Z)
   * and registers colliders with col(x0,y0,z0, x1,y1,z1, opts) in the same local space.
   */
  prop(x, z, rot, build) {
    const g = new THREE.Group();
    g.position.set(x, this.y, z);
    g.rotation.y = (rot * Math.PI) / 2;
    const col = (x0, y0, z0, x1, y1, z1, opts) => {
      const [ax, az] = rotXZ(x0, z0, rot);
      const [bx, bz] = rotXZ(x1, z1, rot);
      return this.world.addBox(x + ax, this.y + y0, z + az, x + bx, this.y + y1, z + bz, opts);
    };
    build(g, col);
    return this.add(g);
  }

  /* ---------------- gameplay markup ---------------- */

  node(name, x, z, w) {
    this.nav.addNode(name, x, this.y, z, w);
    return this;
  }

  /** Link waypoints in a chain: path('a','b','c') links a-b and b-c. */
  path(...names) {
    for (let i = 0; i + 1 < names.length; i++) this.nav.link(this.nav.id(names[i]), this.nav.id(names[i + 1]));
    return this;
  }

  checkpoint(key, name, icon, x, z, r = 0.85) {
    this.nav.addNode(key, x, this.y, z, 0.1);
    this.checkpoints.push({ key, name, icon, x, y: this.y, z, r, node: this.nav.id(key), level: this.cur });
    return this;
  }

  /** The sofa. `seats` are where the babies end up, in finishing order. */
  goal(key, name, icon, x, z, r, seats) {
    this.nav.addNode(key, x, this.y, z, 0.1);
    this.finish = {
      key, name, icon, x, y: this.y, z, r, node: this.nav.id(key), level: this.cur,
      seats: seats.map((s) => ({ x: s[0], y: this.y + s[1], z: s[2], yaw: s[3] })),
    };
    return this;
  }

  start(points, yaw) {
    this.starts = points.map(([x, z]) => ({ x, y: this.y, z, yaw }));
    return this;
  }

  hazard(type, x, z, extra = {}) {
    const r = { blocks: 0.3, shoes: 0.28, car: 0.24, milk: 0.3, roomba: 0.22 }[type];
    const h = { type, x, y: this.y, z, r, ...extra };
    if (type === 'roomba') h.len = Math.hypot(h.x2 - x, h.z2 - z);
    this.hazards.push(h);
    return this;
  }

  /** Spilled-something: slippery patch with a glossy decal. */
  puddle(x, z, r, color = 0xffffff) {
    this.world.addZone(x - r, z - r, x + r, z + r, this.y, 0.22);
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), mat(color, { rough: 0.05, opacity: 0.8 }));
    m.rotation.x = -Math.PI / 2;
    m.scale.set(1, 0.8, 1);
    m.position.set(x, this.y + 0.006, z);
    m.userData.noCast = true;
    this.add(m);
    const m2 = m.clone();
    m2.scale.set(0.5, 0.45, 1);
    m2.position.set(x + r * 0.75, this.y + 0.006, z + r * 0.45);
    m2.userData.noCast = true;
    this.add(m2);
    return this;
  }

  zone(x0, z0, x1, z1, grip) {
    this.world.addZone(x0, z0, x1, z1, this.y, grip);
    return this;
  }

  lamp(x, yRel, z, color = 0xffd9a0, power = 1) {
    this.lamps.push({ x, y: this.y + yRel, z, color, power, kind: 'lamp', level: this.cur });
    return this;
  }

  done(meta) {
    if (!this.finish) throw new Error('stage has no goal');
    if (this.starts.length < 4) throw new Error('stage needs 4 start spots');
    return {
      ...meta,
      world: this.world,
      nav: this.nav,
      root: this.root,
      levels: this.levels,
      levelY: this.levelY,
      checkpoints: this.checkpoints,
      finish: this.finish,
      hazards: this.hazards,
      starts: this.starts,
      lamps: this.lamps,
      spinners: this.spinners,
    };
  }
}
