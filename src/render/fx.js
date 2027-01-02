import * as THREE from 'three';
import { mat, canvasTex, C } from './materials.js';
import { letterBlock } from '../stages/props.js';

/* ------------------------------------------------------------ particles */

const geoms = {
  puff: new THREE.SphereGeometry(1, 8, 6),
  bit: new THREE.BoxGeometry(1, 1, 0.25),
  star: new THREE.OctahedronGeometry(1),
  drop: new THREE.SphereGeometry(1, 8, 6),
};
const basic = new Map();
function basicMat(color, soft = false) {
  const key = soft ? -color - 1 : color;
  let m = basic.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial(soft ? { color, transparent: true, opacity: 0.5, depthWrite: false } : { color });
    basic.set(key, m);
  }
  return m;
}
const CONFETTI = [C.red, C.yellow, C.blue, C.green, C.pink, C.orange, C.purple, 0xffffff];

export class Particles {
  constructor(scene, n = 260) {
    this.pool = [];
    this.group = new THREE.Group();
    scene.add(this.group);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geoms.puff, basicMat(0xffffff));
      m.visible = false;
      m.frustumCulled = false;
      this.group.add(m);
      this.pool.push({ m, life: 0, max: 1, vx: 0, vy: 0, vz: 0, g: 0, s: 0.1, spin: 0, grow: 0 });
    }
    this.next = 0;
  }

  spawn(kind, color, x, y, z, vx, vy, vz, life, size, g = 0, grow = 0) {
    const p = this.pool[this.next];
    this.next = (this.next + 1) % this.pool.length;
    p.m.geometry = geoms[kind];
    p.m.material = basicMat(color, kind === 'puff');
    p.m.position.set(x, y, z);
    p.m.visible = true;
    p.life = p.max = life;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.g = g; p.s = size; p.grow = grow;
    p.spin = (Math.random() - 0.5) * 14;
    p.m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
  }

  /** Dust kicked up by little feet. */
  dust(x, y, z, n = 3, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28;
      this.spawn('puff', 0xfff4e0, x, y + 0.04, z, Math.cos(a) * 0.5 * power, 0.35 + Math.random() * 0.4, Math.sin(a) * 0.5 * power, 0.32 + Math.random() * 0.2, 0.035 * power, 0, 0.07);
    }
  }

  stars(x, y, z, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28;
      this.spawn('star', 0xffd54a, x, y, z, Math.cos(a) * 1.6, 1.6 + Math.random(), Math.sin(a) * 1.6, 0.6, 0.028, 5);
    }
  }

  confetti(x, y, z, n = 26, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28;
      const r = (0.6 + Math.random() * 1.6) * power;
      this.spawn('bit', CONFETTI[i % CONFETTI.length], x, y, z, Math.cos(a) * r, 2.2 + Math.random() * 2.4 * power, Math.sin(a) * r, 1.1 + Math.random() * 0.6, 0.04, 6.5);
    }
  }

  /** Toy blocks flying everywhere. */
  scatter(x, y, z, dirX, dirZ) {
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * 6.28;
      this.spawn('star', CONFETTI[i % 6], x, y + 0.1, z, dirX * 1.5 + Math.cos(a) * 1.4, 1.5 + Math.random() * 1.5, dirZ * 1.5 + Math.sin(a) * 1.4, 0.8, 0.07, 9);
    }
  }

  sweat(x, y, z) {
    const a = Math.random() * 6.28;
    this.spawn('drop', 0x9fdcff, x + Math.cos(a) * 0.18, y, z + Math.sin(a) * 0.18, Math.cos(a) * 0.9, 1.1, Math.sin(a) * 0.9, 0.4, 0.022, 6);
  }

  sparkle(x, y, z, color = 0xffffff) {
    this.spawn('star', color, x + (Math.random() - 0.5) * 0.3, y + Math.random() * 0.6, z + (Math.random() - 0.5) * 0.3, 0, 0.5, 0, 0.45, 0.03, 0);
  }

  update(dt) {
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.m.visible = false;
        continue;
      }
      p.vy -= p.g * dt;
      const m = p.m;
      m.position.x += p.vx * dt;
      m.position.y += p.vy * dt;
      m.position.z += p.vz * dt;
      m.rotation.x += p.spin * dt;
      m.rotation.y += p.spin * 0.7 * dt;
      const u = p.life / p.max;
      m.scale.setScalar((p.s + p.grow * (1 - u)) * Math.min(1, u * 2.2));
    }
  }

  clear() {
    for (const p of this.pool) {
      p.life = 0;
      p.m.visible = false;
    }
  }
}

/* ---------------------------------------------------- checkpoint beacons */

function badge(text, bg) {
  const t = canvasTex(160, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = bg;
    g.beginPath();
    g.arc(w / 2, h / 2, 70, 0, 7);
    g.fill();
    g.lineWidth = 9;
    g.strokeStyle = '#fff';
    g.stroke();
    g.font = '86px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 6);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
  return s;
}

export class Markers {
  constructor(scene, stage) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.items = [];
    const targets = [...stage.checkpoints, stage.finish];
    targets.forEach((t, i) => {
      const goal = i === targets.length - 1;
      const col = goal ? 0xff5fa2 : 0xffc93c;
      const g = new THREE.Group();
      g.position.set(t.x, t.y, t.z);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(t.r * 0.82, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: col }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.03;
      g.add(ring);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(t.r * 0.82, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, depthWrite: false }));
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.012;
      g.add(disc);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(t.r * 0.5, t.r * 0.8, 1.9, 28, 1, true),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
      );
      beam.position.y = 0.95;
      g.add(beam);
      const b = badge(t.icon, goal ? '#ff5fa2' : '#ffb300');
      b.position.y = 1.55;
      b.scale.set(0.5, 0.5, 1);
      g.add(b);
      this.group.add(g);
      this.items.push({ g, ring, beam, disc, badge: b, t });
    });
  }

  /** `current` = index of the player's next target. */
  update(time, current) {
    this.items.forEach((it, i) => {
      const on = i === current;
      it.g.visible = i >= current;
      it.ring.visible = it.beam.visible = it.disc.visible = on;
      if (on) {
        const pulse = 1 + Math.sin(time * 5) * 0.06;
        it.ring.scale.set(pulse, pulse, 1);
        it.beam.material.opacity = 0.14 + Math.sin(time * 3) * 0.04;
        it.badge.position.y = 1.55 + Math.sin(time * 3.2) * 0.08;
        it.badge.scale.set(0.55, 0.55, 1);
        it.badge.material.opacity = 1;
      } else {
        it.badge.position.y = 1.35;
        it.badge.scale.set(0.3, 0.3, 1);
        it.badge.material.opacity = 0.55;
      }
    });
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (o.material.map) o.material.map.dispose();
        o.material.dispose();
      }
    });
  }
}

/* ------------------------------------------------------------ guide trail */

/** Little chevrons on the floor that flow toward the next target. */
export class Trail {
  constructor(scene, n = 22) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.1);
    shape.lineTo(0.13, -0.06);
    shape.lineTo(0.07, -0.1);
    shape.lineTo(0, -0.02);
    shape.lineTo(-0.07, -0.1);
    shape.lineTo(-0.13, -0.06);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2); // tip now points to -Z
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9, depthWrite: false });
    this.group = new THREE.Group();
    this.chev = [];
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, this.mat);
      m.visible = false;
      m.renderOrder = 2;
      this.group.add(m);
      this.chev.push(m);
    }
    scene.add(this.group);
    this.pts = [];
  }

  setPath(pts) {
    this.pts = pts;
  }

  update(time, goal) {
    this.mat.color.setHex(goal ? 0xff8fc4 : 0xffe066);
    const pts = this.pts;
    const spacing = 0.5;
    let offset = (time * 1.4) % spacing;
    let idx = 0;
    let travelled = 0;
    for (let i = 0; i + 1 < pts.length && idx < this.chev.length; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 1e-3) continue;
      const yaw = Math.atan2(dx, dz) + Math.PI; // chevron tip (-Z) → travel direction
      let d = offset;
      while (d < len && idx < this.chev.length) {
        if (travelled + d > 0.55) {
          const u = d / len;
          const m = this.chev[idx++];
          m.visible = true;
          m.position.set(a.x + dx * u, a.y + dy * u + 0.03 + Math.abs(dy) * 0.04, a.z + dz * u);
          m.rotation.set(Math.atan2(dy, len) * (Math.abs(dy) > 0.01 ? 1 : 0), yaw, 0, 'YXZ');
          const fade = Math.min(1, (travelled + d - 0.55) / 0.5);
          m.scale.setScalar(0.85 * fade + 0.15);
        }
        d += spacing;
      }
      offset = d - len;
      travelled += len;
    }
    for (; idx < this.chev.length; idx++) this.chev[idx].visible = false;
  }

  hide() {
    for (const m of this.chev) m.visible = false;
    this.pts = [];
  }
}

/* --------------------------------------------------------- hazard visuals */

function rounded(w, h, d, m, x, y, z) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  return o;
}

function buildHazard(h) {
  const g = new THREE.Group();
  if (h.type === 'blocks') {
    const s = 0.15;
    letterBlock(g, -0.1, 0, 0.02, s, 0, 0.2);
    letterBlock(g, 0.08, 0, -0.06, s, 1, -0.3);
    letterBlock(g, 0.0, 0, 0.14, s, 2, 0.5);
    letterBlock(g, -0.02, s, 0.0, s, 3, 0.1);
    letterBlock(g, 0.14, 0, 0.12, s * 0.9, 4, 0.8);
  } else if (h.type === 'shoes') {
    [[-0.1, 0.02, 0.5, C.red], [0.1, -0.05, -0.3, C.red], [0.02, 0.16, 1.9, C.blue]].forEach(([x, z, ry, c]) => {
      const sh = new THREE.Group();
      sh.add(rounded(0.1, 0.05, 0.22, mat(c, { rough: 0.6 }), 0, 0.025, 0));
      sh.add(rounded(0.1, 0.06, 0.1, mat(c, { rough: 0.6 }), 0, 0.075, -0.06));
      sh.add(rounded(0.102, 0.018, 0.222, mat(0xffffff, { rough: 0.6 }), 0, 0.009, 0));
      sh.position.set(x, 0, z);
      sh.rotation.y = ry;
      g.add(sh);
    });
  } else if (h.type === 'car') {
    const body = mat(C.red, { rough: 0.25 });
    g.add(rounded(0.2, 0.07, 0.36, body, 0, 0.07, 0));
    g.add(rounded(0.17, 0.07, 0.17, mat(0xbfe6ff, { rough: 0.15 }), 0, 0.14, -0.02));
    g.add(rounded(0.18, 0.015, 0.18, body, 0, 0.18, -0.02));
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12), mat(0x2b2b2b, { rough: 0.7 }));
        w.rotation.z = Math.PI / 2;
        w.position.set(sx * 0.11, 0.045, sz * 0.11);
        g.add(w);
      }
    for (const sx of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), mat(C.yellow, { emissive: C.yellow, ei: 1 }));
      l.position.set(sx * 0.06, 0.08, 0.18);
      g.add(l);
    }
  } else if (h.type === 'milk') {
    const bottle = new THREE.Group();
    const white = mat(0xffffff, { rough: 0.2, emissive: 0xffffff, ei: 0.25 });
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.17, 14), white);
    b1.position.y = 0.085;
    bottle.add(b1);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.035, 14), mat(C.sky, { rough: 0.3 }));
    cap.position.y = 0.185;
    bottle.add(cap);
    const teat = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), mat(0xffd9a0, { rough: 0.4 }));
    teat.scale.y = 1.5;
    teat.position.y = 0.235;
    bottle.add(teat);
    bottle.position.y = 0.28;
    bottle.rotation.z = 0.35;
    g.add(bottle);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.015, 6, 24), new THREE.MeshBasicMaterial({ color: 0xbfe6ff }));
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.03;
    g.add(halo);
    g.userData.spin = bottle;
  } else if (h.type === 'roomba') {
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.075, 28), mat(0x33363f, { rough: 0.35 }));
    b1.position.y = 0.05;
    g.add(b1);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 24), mat(0x55596a, { rough: 0.25 }));
    top.position.y = 0.092;
    g.add(top);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), mat(0x66ff9a, { emissive: 0x66ff9a, ei: 1.5 }));
    led.position.set(0, 0.095, 0.13);
    g.add(led);
  }
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return g;
}

export class HazardViews {
  constructor(scene, race) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.views = race.hazards.map((h) => {
      const g = buildHazard(h);
      g.position.set(h.x, h.y, h.z);
      this.group.add(g);
      return { h, g, pop: 1, lx: h.x, lz: h.z };
    });
  }

  update(dt, time) {
    for (const v of this.views) {
      const { h, g } = v;
      if (h.active && !g.visible) v.pop = 0;
      g.visible = h.active;
      if (!h.active) continue;
      v.pop = Math.min(1, v.pop + dt * 4);
      const s = v.pop < 1 ? 1 + Math.sin(v.pop * Math.PI) * 0.35 : 1;
      g.scale.setScalar(v.pop * s);
      if (h.type === 'roomba') {
        const dx = h.x - v.lx;
        const dz = h.z - v.lz;
        if (dx * dx + dz * dz > 1e-8) g.rotation.y = Math.atan2(dx, dz);
        v.lx = h.x;
        v.lz = h.z;
        g.position.set(h.x, h.y, h.z);
      } else if (h.type === 'milk') {
        g.userData.spin.rotation.y = time * 2.5;
        g.userData.spin.position.y = 0.28 + Math.sin(time * 3) * 0.05;
      } else if (h.type === 'car') {
        g.rotation.y = Math.sin(time * 1.3 + h.x) * 0.25 + h.x;
      }
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
  }
}
