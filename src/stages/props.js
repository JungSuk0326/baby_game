import * as THREE from 'three';
import { B, Cy, S, Cone, Pl } from './builder.js';
import { mat, tex, texMat, canvasTex, C } from '../render/materials.js';

/*
 * Furniture & toys. Every prop faces local +Z and is placed with
 * (x, z, rot) where rot counts quarter turns: 0 = faces +Z, 1 = +X, 2 = -Z, 3 = -X.
 * `col(x0,y0,z0, x1,y1,z1)` registers a collider in the same local space.
 */

/** Module-level materials shared by every stage; marked so stage disposal leaves them alone. */
const lazy = (fn) => {
  let v;
  return () => {
    if (v === undefined) {
      v = fn();
      v.userData.shared = true;
    }
    return v;
  };
};
const drawMat = [0, 1, 2, 3].map((i) => lazy(() => texMat(tex.drawing(i), 0xfffdf4, null, { rough: 0.8 })));
const tvMat = lazy(() => texMat(tex.tv(), 0x9fd8ff, null, { emissive: 0xffffff, ei: 0.75, rough: 0.2 }));
const wood = (c = C.wood) => mat(c, { rough: 0.5 });
const soft = (c) => mat(c, { rough: 0.95 });
const shiny = (c) => mat(c, { rough: 0.25 });
const TOY = [C.red, C.yellow, C.blue, C.green, C.orange, C.purple, C.pink, C.teal];

function decalMat(t, fallback) {
  const m = texMat(t, fallback, null, { rough: 0.9 });
  m.transparent = true;
  m.alphaTest = 0.4;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  return m;
}

/* ------------------------------------------------------------------ seating */

export function sofa(b, x, z, rot, { len = 2.4, color = C.teal, accent = C.yellow, low = false } = {}) {
  const f = soft(color);
  const f2 = soft(new THREE.Color(color).offsetHSL(0, -0.05, 0.08).getHex());
  const base = low ? 0.02 : 0.08;
  const seat = low ? 0.2 : 0.44;
  return b.prop(x, z, rot, (g, col) => {
    B(g, len, seat - base - 0.1, 0.9, f, 0, base, 0, 0.05);
    B(g, len, (low ? 0.5 : 0.6), 0.24, f, 0, seat - 0.12, -0.33, 0.08);
    for (const s of [-1, 1]) {
      B(g, 0.22, low ? 0.22 : 0.3, 0.9, f, s * (len / 2 - 0.11), seat - 0.1, 0, 0.09);
      if (!low) for (const zz of [-0.36, 0.36]) Cy(g, 0.03, 0.025, base, wood(C.darkwood), s * (len / 2 - 0.1), 0, zz, 8);
    }
    const inner = len - 0.44;
    const n = Math.max(1, Math.round(inner / 0.72));
    const cw = inner / n;
    for (let i = 0; i < n; i++) {
      const cx = -inner / 2 + cw * (i + 0.5);
      B(g, cw - 0.03, 0.15, 0.62, f2, cx, seat - 0.11, 0.1, 0.06);
      const bk = B(g, cw - 0.06, 0.36, 0.17, f2, cx, seat + 0.02, -0.17, 0.07);
      bk.rotation.x = -0.18;
    }
    const p = B(g, 0.34, 0.34, 0.12, soft(accent), -inner / 2 + 0.15, seat + 0.04, -0.02, 0.05);
    p.rotation.set(-0.3, 0.3, 0.2);
    col(-len / 2, 0, -0.45, len / 2, seat + 0.04, 0.45, { soft: true });
    col(-len / 2, 0, -0.45, len / 2, seat + 0.5, -0.2, { soft: true });
    col(-len / 2, 0, -0.45, -len / 2 + 0.22, seat + 0.22, 0.45, { soft: true });
    col(len / 2 - 0.22, 0, -0.45, len / 2, seat + 0.22, 0.45, { soft: true });
  });
}

export function chair(b, x, z, rot, { color = C.wood, seat = C.cream } = {}) {
  const w = wood(color);
  return b.prop(x, z, rot, (g, col) => {
    B(g, 0.42, 0.05, 0.42, w, 0, 0.4, 0, 0.02);
    B(g, 0.36, 0.04, 0.36, soft(seat), 0, 0.445, 0.01, 0.018);
    B(g, 0.42, 0.14, 0.04, w, 0, 0.76, -0.19, 0.018);
    for (const sx of [-0.18, 0.18]) {
      B(g, 0.04, 0.9, 0.04, w, sx, 0, -0.19, 0.012);
      B(g, 0.04, 0.4, 0.04, w, sx, 0, 0.18, 0.012);
    }
    col(-0.21, 0, -0.21, 0.21, 0.9, 0.21);
  });
}

/* ------------------------------------------------------------------- tables */

export function coffeeTable(b, x, z, rot, { w = 1.2, d = 0.65, h = 0.42, color = C.wood } = {}) {
  const m = wood(color);
  return b.prop(x, z, rot, (g, col) => {
    B(g, w, 0.06, d, m, 0, h - 0.06, 0, 0.025);
    B(g, w - 0.2, 0.03, d - 0.16, m, 0, 0.12, 0, 0.012);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, 0.06, h - 0.06, 0.06, m, sx * (w / 2 - 0.07), 0, sz * (d / 2 - 0.07), 0.015);
    B(g, 0.26, 0.035, 0.19, shiny(C.red), -0.25, h, 0.05, 0.01).rotation.y = 0.3;
    Cy(g, 0.045, 0.035, 0.09, shiny(C.yellow), 0.28, h, -0.08);
    col(-w / 2, 0, -d / 2, w / 2, h, d / 2);
  });
}

/** Tall table: its top is a separate collider, so a sliding baby fits underneath. */
export function diningTable(b, x, z, rot, { w = 2.4, d = 1.1, h = 0.74, color = C.wood, cloth = null } = {}) {
  const m = wood(color);
  return b.prop(x, z, rot, (g, col) => {
    B(g, w, 0.06, d, m, 0, h - 0.06, 0, 0.025);
    if (cloth) B(g, w * 0.35, 0.008, d + 0.01, soft(cloth), 0, h, 0, 0);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const lx = sx * (w / 2 - 0.09);
        const lz = sz * (d / 2 - 0.09);
        B(g, 0.08, h - 0.06, 0.08, m, lx, 0, lz, 0.02);
        col(lx - 0.04, 0, lz - 0.04, lx + 0.04, h, lz + 0.04);
      }
    Cy(g, 0.17, 0.1, 0.08, shiny(C.sky), 0, h, 0);
    S(g, 0.055, shiny(C.red), -0.05, h + 0.1, 0.02);
    S(g, 0.055, shiny(C.orange), 0.06, h + 0.1, -0.03);
    S(g, 0.05, shiny(C.yellow), 0.01, h + 0.12, 0.07, 1.6, 0.8, 0.8);
    col(-w / 2, h - 0.07, -d / 2, w / 2, h, d / 2);
  });
}

/* ------------------------------------------------------------------ storage */

export function cabinet(b, x, z, rot, { w = 1.2, h = 0.9, d = 0.45, color = C.white, top = null, doors = 2, drawers = 0, knob = C.yellow, legs = 0 } = {}) {
  const m = wood(color);
  const groove = mat(new THREE.Color(color).multiplyScalar(0.72).getHex(), { rough: 0.7 });
  const kn = mat(knob, { rough: 0.3, metal: 0.4 });
  return b.prop(x, z, rot, (g, col) => {
    B(g, w, h - legs, d, m, 0, legs, 0, 0.03);
    if (legs) for (const sx of [-1, 1]) for (const sz of [-1, 1]) Cy(g, 0.025, 0.02, legs, m, sx * (w / 2 - 0.07), 0, sz * (d / 2 - 0.07), 8);
    if (top) B(g, w + 0.04, 0.04, d + 0.04, wood(top), 0, h, 0, 0.015);
    const fz = d / 2 + 0.002;
    const bodyH = h - legs;
    if (drawers) {
      for (let i = 1; i < drawers; i++) B(g, w - 0.06, 0.012, 0.01, groove, 0, legs + (bodyH * i) / drawers, fz, 0);
      for (let i = 0; i < drawers; i++) {
        const yy = legs + (bodyH * (i + 0.5)) / drawers;
        for (const sx of w > 0.9 ? [-w / 4, w / 4] : [0]) S(g, 0.022, kn, sx, yy, fz + 0.015);
      }
    } else {
      for (let i = 1; i < doors; i++) B(g, 0.012, bodyH - 0.08, 0.01, groove, -w / 2 + (w * i) / doors, legs + 0.04, fz, 0);
      for (let i = 0; i < doors; i++) {
        const side = i % 2 ? -1 : 1;
        S(g, 0.022, kn, -w / 2 + (w * (i + 0.5)) / doors + side * (w / doors / 2 - 0.07), legs + bodyH * 0.5, fz + 0.015);
      }
    }
    col(-w / 2, 0, -d / 2, w / 2, h + (top ? 0.04 : 0), d / 2);
  });
}

export function bookshelf(b, x, z, rot, { w = 1.0, h = 1.5, d = 0.32, color = C.white, rows = 4 } = {}) {
  const m = wood(color);
  return b.prop(x, z, rot, (g, col) => {
    B(g, w, h, 0.03, m, 0, 0, -d / 2 + 0.015, 0);
    for (const sx of [-1, 1]) B(g, 0.04, h, d, m, sx * (w / 2 - 0.02), 0, 0, 0.01);
    for (let r = 0; r <= rows; r++) B(g, w, 0.035, d, m, 0, (r * (h - 0.035)) / rows, 0, 0.01);
    let k = Math.round(x * 7 + z * 13);
    for (let r = 0; r < rows; r++) {
      const y0 = (r * (h - 0.035)) / rows + 0.035;
      const rh = (h - 0.035) / rows - 0.05;
      let cx = -w / 2 + 0.07;
      while (cx < w / 2 - 0.1) {
        k = (k * 31 + 7) % 97;
        const bw = 0.035 + (k % 4) * 0.012;
        if (k % 9 === 0) {
          S(g, 0.07, shiny(TOY[k % 8]), cx + 0.08, y0 + 0.07, 0);
          cx += 0.2;
        } else {
          const bk = B(g, bw, rh * (0.7 + (k % 3) * 0.12), d * 0.7, mat(TOY[k % 8], { rough: 0.8 }), cx + bw / 2, y0, 0.02, 0.006);
          if (k % 11 === 0) bk.rotation.z = -0.2;
          cx += bw + 0.006;
        }
      }
    }
    col(-w / 2, 0, -d / 2, w / 2, h, d / 2);
  });
}

export function toyBox(b, x, z, rot, { color = C.red } = {}) {
  return b.prop(x, z, rot, (g, col) => {
    B(g, 0.9, 0.42, 0.55, shiny(color), 0, 0, 0, 0.05);
    B(g, 0.8, 0.03, 0.45, mat(C.dark, { rough: 0.9 }), 0, 0.405, 0, 0);
    const lid = B(g, 0.9, 0.05, 0.55, shiny(C.yellow), 0, 0.62, -0.42, 0.02);
    lid.rotation.x = -1.15;
    S(g, 0.13, shiny(C.blue), -0.22, 0.48, 0.02);
    Cone(g, 0.1, 0.24, shiny(C.green), 0.1, 0.4, -0.05);
    B(g, 0.16, 0.16, 0.16, shiny(C.orange), 0.28, 0.4, 0.08, 0.02).rotation.y = 0.5;
    S(g, 0.09, shiny(C.pink), 0, 0.5, 0.14);
    col(-0.45, 0, -0.275, 0.45, 0.46, 0.275);
  });
}

/* --------------------------------------------------------------------- beds */

export function bed(b, x, z, rot, { w = 1.6, l = 2.1, color = C.blue, frame = C.wood, pillows = 2 } = {}) {
  const fm = wood(frame);
  return b.prop(x, z, rot, (g, col) => {
    B(g, w + 0.1, 0.28, l + 0.08, fm, 0, 0.04, 0, 0.03);
    B(g, w, 0.22, l, soft(C.white), 0, 0.3, 0, 0.08);
    B(g, w + 0.05, 0.1, l * 0.62, soft(color), 0, 0.46, l * 0.19, 0.05);
    B(g, w + 0.05, 0.1, 0.18, soft(C.white), 0, 0.47, l * 0.19 - l * 0.31, 0.045);
    B(g, w + 0.1, 1.0, 0.1, fm, 0, 0, -l / 2 - 0.04, 0.04);
    for (let i = 0; i < pillows; i++) {
      const px = pillows === 1 ? 0 : (i - 0.5) * (w * 0.5);
      B(g, w / pillows - 0.16, 0.14, 0.4, soft(C.cream), px, 0.5, -l / 2 + 0.3, 0.065);
    }
    col(-w / 2 - 0.05, 0, -l / 2 - 0.09, w / 2 + 0.05, 0.56, l / 2 + 0.04, { soft: true });
    col(-w / 2 - 0.05, 0, -l / 2 - 0.09, w / 2 + 0.05, 1.0, -l / 2 + 0.02);
  });
}

export function crib(b, x, z, rot, { color = C.white, sheet = C.mint } = {}) {
  const m = wood(color);
  return b.prop(x, z, rot, (g, col) => {
    const w = 1.3;
    const d = 0.75;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, 0.06, 1.0, 0.06, m, sx * (w / 2 - 0.03), 0, sz * (d / 2 - 0.03), 0.02);
    B(g, w - 0.06, 0.1, d - 0.06, soft(sheet), 0, 0.36, 0, 0.04);
    B(g, w, 0.05, d, m, 0, 0.32, 0, 0.01);
    for (const sz of [-1, 1]) {
      B(g, w, 0.05, 0.04, m, 0, 0.93, sz * (d / 2 - 0.03), 0.015);
      for (let i = 1; i < 12; i++) Cy(g, 0.013, 0.013, 0.58, m, -w / 2 + (w * i) / 12, 0.36, sz * (d / 2 - 0.03), 6);
    }
    for (const sx of [-1, 1]) {
      B(g, 0.04, 0.05, d, m, sx * (w / 2 - 0.03), 0.93, 0, 0.015);
      for (let i = 1; i < 6; i++) Cy(g, 0.013, 0.013, 0.58, m, sx * (w / 2 - 0.03), 0.36, -d / 2 + (d * i) / 6, 6);
    }
    B(g, 0.3, 0.09, 0.24, soft(C.yellow), -0.38, 0.45, 0, 0.04);
    // mobile
    B(g, 0.035, 0.75, 0.035, m, -w / 2 + 0.03, 0.95, -d / 2 + 0.03, 0.01);
    const arm = B(g, 0.5, 0.03, 0.03, m, -w / 2 + 0.26, 1.68, -d / 2 + 0.16, 0.01);
    arm.rotation.y = -0.5;
    const mob = new THREE.Group();
    mob.position.set(-w / 2 + 0.46, 1.62, -d / 2 + 0.28);
    Cy(mob, 0.16, 0.16, 0.012, m, 0, 0, 0, 16);
    [C.yellow, C.pink, C.sky, C.green].forEach((c, i) => {
      const a = (i * Math.PI) / 2;
      Cy(mob, 0.004, 0.004, 0.2, mat(C.grey), Math.cos(a) * 0.14, -0.2, Math.sin(a) * 0.14, 4);
      S(mob, 0.05, shiny(c), Math.cos(a) * 0.14, -0.24, Math.sin(a) * 0.14);
    });
    g.add(mob);
    b.spinners.push({ obj: mob, kind: 'spin', speed: 0.8 });
    col(-w / 2, 0, -d / 2, w / 2, 1.0, d / 2);
  });
}

/* --------------------------------------------------------------------- toys */

export function teddy(b, x, z, rot, { s = 1, color = 0xc98d5a, bow = C.red } = {}) {
  const f = soft(color);
  const light = soft(0xf3d9b5);
  const black = mat(0x22201e, { rough: 0.2 });
  return b.prop(x, z, rot, (g, col) => {
    const t = new THREE.Group();
    t.scale.setScalar(s);
    g.add(t);
    S(t, 0.24, f, 0, 0.26, 0, 1, 1.05, 0.95);
    S(t, 0.13, light, 0, 0.24, 0.15, 1, 1.1, 0.6);
    S(t, 0.2, f, 0, 0.62, 0.02);
    for (const sx of [-1, 1]) {
      S(t, 0.075, f, sx * 0.15, 0.79, 0);
      S(t, 0.04, light, sx * 0.15, 0.79, 0.04);
      S(t, 0.024, black, sx * 0.075, 0.66, 0.18);
      S(t, 0.085, f, sx * 0.26, 0.36, 0.08, 1, 1.5, 1).rotation.z = sx * 0.7;
      S(t, 0.1, f, sx * 0.16, 0.09, 0.22, 1, 0.9, 1.5);
      S(t, 0.055, light, sx * 0.16, 0.09, 0.355, 1, 1, 0.4);
    }
    S(t, 0.085, light, 0, 0.575, 0.17, 1, 0.8, 0.8);
    S(t, 0.028, black, 0, 0.6, 0.235);
    for (const sx of [-1, 1]) Cone(t, 0.05, 0.11, soft(bow), sx * 0.06, 0.43, 0.17, 8).rotation.z = sx * 1.57;
    S(t, 0.028, soft(bow), 0, 0.485, 0.18);
    col(-0.3 * s, 0, -0.26 * s, 0.3 * s, 0.85 * s, 0.32 * s, { soft: true });
  });
}

const LETTERS = ['A', 'B', 'C', '1', '2', '3', '★', '♥'];
const letterMats = LETTERS.map((ch, i) => lazy(() => texMat(tex.letter(ch, `#${new THREE.Color(TOY[i]).getHexString()}`), TOY[i], null, { rough: 0.45 })));

/** A single alphabet block (no collider) - building brick for towers and hazards. */
export function letterBlock(g, x, y, z, s, i, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), letterMats[i % 8]());
  m.position.set(x, y + s / 2, z);
  m.rotation.y = ry;
  g.add(m);
  return m;
}

export function blockTower(b, x, z, rot, { n = 4 } = {}) {
  return b.prop(x, z, rot, (g, col) => {
    const s = 0.17;
    for (let i = 0; i < n; i++) letterBlock(g, (i % 2) * 0.02, i * s, 0, s, i + Math.round(x), i * 0.4);
    letterBlock(g, 0.24, 0, 0.05, s, 5, 0.6);
    letterBlock(g, -0.2, 0, 0.12, s, 6, -0.3);
    col(-0.12, 0, -0.12, 0.12, n * s, 0.12, { soft: true });
  });
}

export function ball(b, x, z, { r = 0.2, color = C.red, stripe = C.white } = {}) {
  return b.prop(x, z, 0, (g, col) => {
    S(g, r, shiny(color), 0, r, 0);
    const t = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, r * 0.12, 8, 24), shiny(stripe));
    t.position.y = r;
    t.rotation.set(1.2, 0.3, 0);
    g.add(t);
    S(g, r * 0.3, shiny(stripe), 0, r * 1.78, r * 0.4, 1, 0.5, 1);
    col(-r * 0.7, 0, -r * 0.7, r * 0.7, r * 2, r * 0.7, { soft: true });
  });
}

export function stackRings(b, x, z) {
  return b.prop(x, z, 0, (g, col) => {
    Cy(g, 0.13, 0.15, 0.03, shiny(C.white), 0, 0, 0);
    Cy(g, 0.018, 0.018, 0.34, shiny(C.white), 0, 0, 0, 8);
    [C.red, C.orange, C.yellow, C.green, C.blue].forEach((c, i) => {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.11 - i * 0.015, 0.032, 10, 20), shiny(c));
      t.rotation.x = Math.PI / 2;
      t.position.y = 0.06 + i * 0.062;
      g.add(t);
    });
    col(-0.1, 0, -0.1, 0.1, 0.36, 0.1, { soft: true });
  });
}

export function rocket(b, x, z, rot = 0) {
  return b.prop(x, z, rot, (g, col) => {
    Cy(g, 0.1, 0.11, 0.38, shiny(C.white), 0, 0.12, 0, 16);
    Cone(g, 0.1, 0.2, shiny(C.red), 0, 0.5, 0);
    S(g, 0.045, shiny(C.sky), 0, 0.36, 0.09, 1, 1, 0.5);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const f = B(g, 0.03, 0.2, 0.14, shiny(C.blue), Math.cos(a) * 0.13, 0.02, Math.sin(a) * 0.13, 0.01);
      f.rotation.y = -a + Math.PI / 2;
    }
    col(-0.12, 0, -0.12, 0.12, 0.7, 0.12, { soft: true });
  });
}

export function robot(b, x, z, rot = 0) {
  return b.prop(x, z, rot, (g, col) => {
    const body = shiny(C.green);
    B(g, 0.24, 0.24, 0.17, body, 0, 0.14, 0, 0.03);
    B(g, 0.2, 0.16, 0.16, shiny(C.grey), 0, 0.4, 0, 0.03);
    for (const sx of [-1, 1]) {
      S(g, 0.028, mat(C.yellow, { emissive: C.yellow, ei: 0.8 }), sx * 0.05, 0.49, 0.08);
      B(g, 0.07, 0.14, 0.09, shiny(C.grey), sx * 0.07, 0, 0, 0.02);
      B(g, 0.05, 0.2, 0.06, shiny(C.grey), sx * 0.155, 0.16, 0, 0.02);
    }
    Cy(g, 0.008, 0.008, 0.1, mat(C.grey), 0, 0.56, 0, 6);
    S(g, 0.025, shiny(C.red), 0, 0.67, 0);
    B(g, 0.1, 0.06, 0.01, shiny(C.red), 0, 0.22, 0.09, 0.005);
    col(-0.14, 0, -0.1, 0.14, 0.6, 0.1, { soft: true });
  });
}

/** Rubber duck, added straight into a group (bath tubs, shelves...). */
export function duck(g, x, y, z, s = 1, ry = 0) {
  const d = new THREE.Group();
  d.position.set(x, y, z);
  d.rotation.y = ry;
  d.scale.setScalar(s);
  const yel = shiny(0xffd42a);
  S(d, 0.09, yel, 0, 0.06, 0, 1, 0.8, 1.25);
  S(d, 0.062, yel, 0, 0.16, 0.06);
  Cone(d, 0.03, 0.06, shiny(C.orange), 0, 0.14, 0.13, 8).rotation.x = Math.PI / 2;
  for (const sx of [-1, 1]) S(d, 0.012, mat(0x222222, { rough: 0.2 }), sx * 0.03, 0.18, 0.105);
  S(d, 0.04, yel, 0, 0.09, -0.1, 0.6, 0.8, 1).rotation.x = -0.6;
  g.add(d);
  return d;
}

export function teepee(b, x, z, rot, { color = C.cream, trim = C.red } = {}) {
  return b.prop(x, z, rot, (g, col) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.5, 6, 1, true, 0.55, Math.PI * 2 - 1.1), mat(color, { rough: 0.95, side: THREE.DoubleSide }));
    cone.position.y = 0.75;
    cone.rotation.y = -Math.PI / 2 + Math.PI / 6;
    g.add(cone);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const p = Cy(g, 0.016, 0.016, 1.95, wood(C.darkwood), Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36, 6);
      p.rotation.set(Math.sin(a) * 0.44, 0, -Math.cos(a) * 0.44);
    }
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 6, 6), soft(trim));
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.82;
    g.add(band);
    B(g, 0.9, 0.04, 0.9, soft(C.pink), 0, 0, 0, 0.02).rotation.y = 0.78;
    col(-0.55, 0, -0.55, 0.55, 1.5, 0.55, { soft: true });
  });
}

/* ------------------------------------------------------------------ kitchen */

export function fridge(b, x, z, rot, { w = 0.95, h = 1.85, d = 0.8, color = C.steel, twoDoor = false, art = 0 } = {}) {
  const m = mat(color, { rough: 0.3, metal: 0.25 });
  const dark = mat(C.grey, { rough: 0.5 });
  return b.prop(x, z, rot, (g, col) => {
    B(g, w, h, d, m, 0, 0, 0, 0.05);
    const fz = d / 2 + 0.003;
    if (twoDoor) {
      B(g, 0.012, h - 0.1, 0.01, dark, 0, 0.05, fz, 0);
      for (const sx of [-1, 1]) B(g, 0.03, 0.7, 0.04, dark, sx * 0.07, h * 0.42, fz + 0.02, 0.012);
    } else {
      B(g, w - 0.06, 0.012, 0.01, dark, 0, h * 0.62, fz, 0);
      B(g, 0.03, 0.4, 0.04, dark, w / 2 - 0.1, h * 0.66, fz + 0.02, 0.012);
      B(g, 0.03, 0.5, 0.04, dark, w / 2 - 0.1, h * 0.3, fz + 0.02, 0.012);
    }
    const pic = Pl(g, 0.26, 0.26, drawMat[art % 4](), -w * 0.18, h * 0.42, fz + 0.004);
    pic.rotation.z = 0.08;
    [C.red, C.yellow, C.blue, C.green].forEach((c, i) => Cy(g, 0.025, 0.025, 0.012, shiny(c), -w * 0.3 + i * 0.09, h * 0.42 + 0.17 + (i % 2) * 0.03, fz + 0.005).rotation.x = Math.PI / 2);
    col(-w / 2, 0, -d / 2, w / 2, h, d / 2);
  });
}

export function counter(b, x, z, rot, { len = 2, d = 0.64, h = 0.88, color = C.white, top = C.lightwood, sink = null, stove = null, upper = true, upperColor = null } = {}) {
  const m = wood(color);
  const groove = mat(new THREE.Color(color).multiplyScalar(0.75).getHex());
  const kn = mat(C.grey, { rough: 0.3, metal: 0.5 });
  return b.prop(x, z, rot, (g, col) => {
    B(g, len, h, d, m, 0, 0, 0, 0.02);
    B(g, len + 0.02, 0.05, d + 0.04, wood(top), 0, h, 0.01, 0.015);
    const n = Math.max(1, Math.round(len / 0.55));
    for (let i = 0; i < n; i++) {
      const cx = -len / 2 + (len * (i + 0.5)) / n;
      if (i) B(g, 0.012, h - 0.12, 0.01, groove, -len / 2 + (len * i) / n, 0.08, d / 2 + 0.002, 0);
      B(g, 0.12, 0.02, 0.025, kn, cx, h - 0.16, d / 2 + 0.018, 0.008);
    }
    if (sink !== null) {
      B(g, 0.6, 0.02, 0.4, mat(C.steel, { rough: 0.25, metal: 0.6 }), sink, h + 0.04, 0, 0.008);
      B(g, 0.5, 0.012, 0.3, mat(0x8d949e, { rough: 0.3, metal: 0.6 }), sink, h + 0.052, 0.01, 0.005);
      Cy(g, 0.018, 0.018, 0.22, kn, sink, h + 0.05, -0.22, 8);
      B(g, 0.03, 0.03, 0.16, kn, sink, h + 0.25, -0.15, 0.01);
    }
    if (stove !== null) {
      B(g, 0.62, 0.015, 0.5, mat(C.dark, { rough: 0.2 }), stove, h + 0.05, 0, 0.005);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) Cy(g, 0.085, 0.085, 0.012, mat(0x4a4a55, { rough: 0.4 }), stove + sx * 0.15, h + 0.06, sz * 0.12, 16);
      Cy(g, 0.13, 0.11, 0.12, shiny(C.red), stove - 0.15, h + 0.07, -0.12, 16);
      Cy(g, 0.135, 0.135, 0.015, shiny(C.red), stove - 0.15, h + 0.19, -0.12, 16);
      S(g, 0.02, mat(C.dark), stove - 0.15, h + 0.215, -0.12);
    }
    if (upper) {
      const um = wood(upperColor ?? color);
      B(g, len, 0.62, 0.34, um, 0, 1.5, -d / 2 + 0.17, 0.02);
      for (let i = 0; i < n; i++) {
        if (i) B(g, 0.012, 0.54, 0.01, groove, -len / 2 + (len * i) / n, 1.54, -d / 2 + 0.342, 0);
        B(g, 0.02, 0.1, 0.025, kn, -len / 2 + (len * (i + 0.5)) / n, 1.56, -d / 2 + 0.356, 0.008);
      }
    }
    col(-len / 2, 0, -d / 2, len / 2, h + 0.05, d / 2 + 0.03);
  });
}

/* ----------------------------------------------------------------- bathroom */

export function bathtub(b, x, z, rot, { l = 1.7, w = 0.8, h = 0.55, color = C.white, woodTub = false } = {}) {
  const m = woodTub ? wood(C.lightwood) : mat(color, { rough: 0.2 });
  const water = mat(0x8fdcf5, { rough: 0.05, emissive: 0x3aa7d0, ei: 0.25 });
  return b.prop(x, z, rot, (g, col) => {
    B(g, l, h, w, m, 0, 0, 0, woodTub ? 0.02 : 0.12);
    B(g, l - 0.16, 0.02, w - 0.16, water, 0, h - 0.015, 0, woodTub ? 0.004 : 0.008);
    if (woodTub) {
      for (const yy of [0.12, h - 0.14]) B(g, l + 0.02, 0.035, w + 0.02, mat(C.darkwood, { rough: 0.4 }), 0, yy, 0, 0.01);
    } else {
      Cy(g, 0.02, 0.02, 0.2, mat(C.steel, { metal: 0.6, rough: 0.25 }), -l / 2 + 0.1, h, 0, 8);
      B(g, 0.14, 0.03, 0.03, mat(C.steel, { metal: 0.6, rough: 0.25 }), -l / 2 + 0.16, h + 0.18, 0, 0.01);
      for (let i = 0; i < 7; i++) S(g, 0.04 + (i % 3) * 0.02, mat(C.white, { rough: 0.3 }), -0.3 + (i % 4) * 0.1, h + 0.01, -0.2 + (i % 3) * 0.12, 1, 0.7, 1);
    }
    const dk = duck(g, l * 0.22, h - 0.03, 0.05, 1.1, -0.6);
    b.spinners.push({ obj: dk, kind: 'bob', speed: 2, amp: 0.012 });
    col(-l / 2, 0, -w / 2, l / 2, h, w / 2);
  });
}

export function toilet(b, x, z, rot) {
  const m = mat(C.white, { rough: 0.2 });
  return b.prop(x, z, rot, (g, col) => {
    B(g, 0.38, 0.38, 0.5, m, 0, 0, 0.05, 0.08);
    B(g, 0.4, 0.04, 0.46, m, 0, 0.38, 0.07, 0.02);
    B(g, 0.42, 0.42, 0.18, m, 0, 0.36, -0.27, 0.04);
    B(g, 0.06, 0.02, 0.03, mat(C.steel, { metal: 0.6, rough: 0.3 }), 0.12, 0.79, -0.27, 0.008);
    col(-0.22, 0, -0.36, 0.22, 0.8, 0.32);
  });
}

export function sink(b, x, z, rot, { color = C.white, w = 0.8 } = {}) {
  return b.prop(x, z, rot, (g, col) => {
    B(g, w, 0.78, 0.45, wood(color), 0, 0, 0, 0.02);
    B(g, w + 0.04, 0.06, 0.5, mat(C.white, { rough: 0.2 }), 0, 0.78, 0.01, 0.02);
    B(g, w * 0.55, 0.012, 0.28, mat(0xdfe8ee, { rough: 0.15 }), 0, 0.835, 0.03, 0.005);
    Cy(g, 0.016, 0.016, 0.16, mat(C.steel, { metal: 0.6, rough: 0.25 }), 0, 0.84, -0.17, 8);
    const mirror = Pl(g, w * 0.8, 0.7, mat(0xcfe9f5, { rough: 0.05, metal: 0.4 }), 0, 1.5, -0.21);
    mirror.userData.noCast = true;
    B(g, w * 0.8 + 0.06, 0.76, 0.02, wood(C.white), 0, 1.12, -0.225, 0.008);
    col(-w / 2, 0, -0.23, w / 2, 0.85, 0.26);
  });
}

/* --------------------------------------------------------------- living bits */

export function tvUnit(b, x, z, rot, { w = 1.8, color = C.white, h = 0.45, tv = 1.3 } = {}) {
  return b.prop(x, z, rot, (g, col) => {
    B(g, w, h - 0.06, 0.42, wood(color), 0, 0.06, 0, 0.025);
    for (const sx of [-1, 1]) B(g, 0.06, 0.06, 0.3, wood(C.darkwood), sx * (w / 2 - 0.1), 0, 0, 0.01);
    B(g, 0.012, h - 0.14, 0.01, mat(C.grey), 0, 0.1, 0.212, 0);
    const th = tv * 0.58;
    B(g, tv, th, 0.05, mat(0x1d1d22, { rough: 0.3 }), 0, h + 0.09, 0, 0.015);
    Pl(g, tv - 0.06, th - 0.06, tvMat(), 0, h + 0.09 + th / 2, 0.027);
    B(g, 0.3, 0.09, 0.16, mat(0x1d1d22, { rough: 0.3 }), 0, h, 0, 0.01);
    col(-w / 2, 0, -0.21, w / 2, h, 0.21);
    col(-tv / 2, h, -0.06, tv / 2, h + 0.1 + th, 0.06);
  });
}

export function plant(b, x, z, { h = 1.0, pot = C.orange, leaf = 0x3f9b57 } = {}) {
  return b.prop(x, z, 0, (g, col) => {
    Cy(g, 0.17, 0.12, 0.28, mat(pot, { rough: 0.7 }), 0, 0, 0, 16);
    Cy(g, 0.15, 0.15, 0.02, mat(0x4b3526, { rough: 1 }), 0, 0.27, 0, 16);
    Cy(g, 0.02, 0.025, h * 0.5, mat(0x5d7a3a), 0, 0.28, 0, 6);
    const lm = mat(leaf, { rough: 0.6 });
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      const rr = 0.1 + (i % 3) * 0.05;
      const l = S(g, 0.16, lm, Math.cos(a) * rr, 0.28 + h * (0.35 + (i % 4) * 0.16), Math.sin(a) * rr, 0.45, 1.25, 0.9);
      l.rotation.set(Math.sin(a) * 0.5, -a, -Math.cos(a) * 0.5);
    }
    col(-0.16, 0, -0.16, 0.16, 0.3 + h, 0.16, { soft: true });
  });
}

export function floorLamp(b, x, z, { color = C.yellow, h = 1.5 } = {}) {
  b.lamp(x, h - 0.1, z, 0xffd9a0, 1);
  return b.prop(x, z, 0, (g, col) => {
    Cy(g, 0.14, 0.16, 0.03, mat(C.dark, { rough: 0.4 }), 0, 0, 0, 16);
    Cy(g, 0.015, 0.015, h - 0.25, mat(C.dark, { rough: 0.4 }), 0, 0.03, 0, 8);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 0.3, 20, 1, true), mat(color, { rough: 0.8, emissive: 0xffc46b, ei: 0.7, side: THREE.DoubleSide }));
    sh.position.y = h - 0.1;
    sh.userData.noCast = true;
    g.add(sh);
    col(-0.1, 0, -0.1, 0.1, h, 0.1, { soft: true });
  });
}

/** Rug / mat decal on the floor (no collider). */
export function rug(b, x, z, rot, { w = 2, d = 1.4, colors = ['#e8453c', '#fff3d6', '#3d8bfd', '#fff3d6'], round = false } = {}) {
  return b.prop(x, z, rot, (g) => {
    const m = decalMat(tex.rug(colors, round), new THREE.Color(colors[0]).getHex());
    Pl(g, w, d, m, 0, 0.008, 0, true);
  });
}

/** Picture frame on a wall. axis 'x' = wall along x at z=c; side = which side the room is on. */
export function picture(b, axis, c, a, side, { y = 1.45, w = 0.55, h = 0.55, i = 0, frame = C.yellow } = {}) {
  const g = new THREE.Group();
  B(g, w + 0.08, h + 0.08, 0.03, mat(frame, { rough: 0.4 }), 0, -h / 2 - 0.04, 0, 0.012);
  Pl(g, w, h, drawMat[i % 4](), 0, 0, 0.018);
  const off = side * (b.wallT / 2 + 0.018);
  if (axis === 'x') {
    g.position.set(a, b.y + y, c + off);
    g.rotation.y = side > 0 ? 0 : Math.PI;
  } else {
    g.position.set(c + off, b.y + y, a);
    g.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  g.traverse((o) => (o.userData.noCast = true));
  return b.add(g);
}

/* ------------------------------------------------------------------- Korea */

/** Folding foam play mat - every Korean living room with a baby has one. */
export function playMat(b, x, z, rot, { w = 2.4, d = 1.6, colors = [0xf7c8c8, 0xf9e7b8, 0xc9e6d3, 0xc7dcf2] } = {}) {
  return b.prop(x, z, rot, (g) => {
    const n = colors.length;
    for (let i = 0; i < n; i++) {
      const m = B(g, w / n - 0.01, 0.035, d, soft(colors[i]), -w / 2 + (w * (i + 0.5)) / n, 0, 0, 0.012);
      m.userData.noCast = true;
    }
  });
}

export function kidSlide(b, x, z, rot, { color = C.yellow, side = C.blue } = {}) {
  return b.prop(x, z, rot, (g, col) => {
    const sm = shiny(side);
    for (let i = 0; i < 3; i++) B(g, 0.5, 0.06, 0.18, shiny(C.green), 0, 0.14 + i * 0.2, -0.75 + i * 0.16, 0.02);
    for (const sx of [-1, 1]) {
      B(g, 0.05, 0.95, 0.55, sm, sx * 0.27, 0, -0.55, 0.02);
      const r = B(g, 0.05, 0.14, 1.25, sm, sx * 0.27, 0.32, 0.27, 0.02);
      r.rotation.x = 0.52;
    }
    B(g, 0.5, 0.05, 0.3, shiny(color), 0, 0.68, -0.3, 0.02);
    const chute = B(g, 0.5, 0.04, 1.25, shiny(color), 0, 0.3, 0.27, 0.015);
    chute.rotation.x = 0.52;
    col(-0.3, 0, -0.85, 0.3, 0.95, 0.85);
  });
}

export function aircon(b, x, z, rot) {
  return b.prop(x, z, rot, (g, col) => {
    B(g, 0.36, 1.85, 0.34, mat(C.white, { rough: 0.3 }), 0, 0, 0, 0.12);
    Cy(g, 0.13, 0.13, 0.012, mat(0x2b2f3a, { rough: 0.3 }), 0, 1.42, 0.172, 24).rotation.x = Math.PI / 2;
    Cy(g, 0.1, 0.1, 0.014, mat(0x6fd0ff, { emissive: 0x3aa7ff, ei: 0.6 }), 0, 1.42, 0.174, 24).rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) B(g, 0.22, 0.012, 0.01, mat(C.grey), 0, 0.5 + i * 0.07, 0.172, 0);
    col(-0.18, 0, -0.17, 0.18, 1.85, 0.17);
  });
}

/** Laundry rack with tiny baby clothes. */
export function dryingRack(b, x, z, rot) {
  const steel = mat(C.steel, { rough: 0.3, metal: 0.5 });
  return b.prop(x, z, rot, (g, col) => {
    for (const sx of [-0.6, 0.6])
      for (const s of [-1, 1]) {
        const leg = Cy(g, 0.013, 0.013, 1.12, steel, sx, 0, 0, 6);
        leg.rotation.x = s * 0.42;
      }
    for (let i = 0; i < 6; i++) {
      const bar = Cy(g, 0.008, 0.008, 1.3, steel, 0, 0, 0, 6);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 1.0, -0.25 + i * 0.1);
    }
    const cols = [C.pink, C.sky, C.yellow, C.mint, C.white, C.orange];
    for (let i = 0; i < 6; i++) {
      const cx = -0.5 + i * 0.2;
      const cz = -0.25 + ((i * 2) % 6) * 0.1;
      const m = soft(cols[i]);
      B(g, 0.16, 0.2, 0.015, m, cx, 0.78, cz, 0.006);
      for (const s of [-1, 1]) B(g, 0.07, 0.06, 0.015, m, cx + s * 0.1, 0.92, cz, 0.006);
    }
    col(-0.66, 0, -0.27, 0.66, 1.02, 0.27);
  });
}

/* -------------------------------------------------------------------- Japan */

/** Low round tea table. */
export function chabudai(b, x, z, { r = 0.5 } = {}) {
  const m = wood(C.darkwood);
  return b.prop(x, z, 0, (g, col) => {
    Cy(g, r, r, 0.045, m, 0, 0.27, 0, 32);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.5708 + 0.785;
      Cy(g, 0.035, 0.03, 0.27, m, Math.cos(a) * r * 0.65, 0, Math.sin(a) * r * 0.65, 8);
    }
    Cy(g, 0.075, 0.065, 0.1, mat(0x3d5a4a, { rough: 0.5 }), 0.05, 0.315, 0, 16);
    Cy(g, 0.02, 0.014, 0.08, mat(0x3d5a4a, { rough: 0.5 }), 0.14, 0.34, 0, 8).rotation.z = -0.9;
    for (const [cx, cz] of [[-0.2, 0.15], [-0.15, -0.2]]) Cy(g, 0.04, 0.03, 0.05, mat(0xe9e4d4, { rough: 0.4 }), cx, 0.315, cz, 12);
    col(-r * 0.85, 0, -r * 0.85, r * 0.85, 0.32, r * 0.85);
  });
}

export function zabuton(b, x, z, { color = C.purple, ry = 0 } = {}) {
  return b.prop(x, z, 0, (g) => {
    const m = B(g, 0.55, 0.07, 0.55, soft(color), 0, 0, 0, 0.032);
    m.rotation.y = ry;
    S(g, 0.02, soft(C.yellow), 0, 0.07, 0);
  });
}

export function futon(b, x, z, rot, { color = C.navy } = {}) {
  return b.prop(x, z, rot, (g, col) => {
    B(g, 1.0, 0.09, 2.0, soft(C.white), 0, 0, 0, 0.04);
    B(g, 1.08, 0.08, 1.3, soft(color), 0, 0.06, 0.32, 0.038);
    B(g, 1.08, 0.08, 0.16, soft(C.white), 0, 0.065, -0.34, 0.038);
    B(g, 0.46, 0.09, 0.28, soft(0xe9dcc0), 0, 0.09, -0.78, 0.04);
    col(-0.5, 0, -1.0, 0.5, 0.1, 1.0, { soft: true });
  });
}

/** Paper floor lantern. */
export function andon(b, x, z) {
  b.lamp(x, 0.45, z, 0xffcf8a, 0.8);
  return b.prop(x, z, 0, (g, col) => {
    const w = wood(C.darkwood);
    B(g, 0.26, 0.5, 0.26, mat(0xfff1cc, { rough: 0.9, emissive: 0xffc46b, ei: 0.9 }), 0, 0.12, 0, 0.01).userData.noCast = true;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, 0.03, 0.68, 0.03, w, sx * 0.14, 0, sz * 0.14, 0.008);
    B(g, 0.32, 0.03, 0.32, w, 0, 0.62, 0, 0.008);
    B(g, 0.32, 0.03, 0.32, w, 0, 0.1, 0, 0.008);
    col(-0.16, 0, -0.16, 0.16, 0.7, 0.16, { soft: true });
  });
}

export function bonsai(g, x, y, z, s = 1) {
  const t = new THREE.Group();
  t.position.set(x, y, z);
  t.scale.setScalar(s);
  B(t, 0.3, 0.08, 0.2, mat(0x3b5f7a, { rough: 0.5 }), 0, 0, 0, 0.02);
  const tr = Cy(t, 0.02, 0.035, 0.24, mat(0x5a4030), 0.02, 0.07, 0, 6);
  tr.rotation.z = -0.35;
  const lm = mat(0x3d8a4a, { rough: 0.8 });
  S(t, 0.11, lm, 0.1, 0.34, 0, 1.3, 0.6, 1);
  S(t, 0.08, lm, -0.06, 0.27, 0.02, 1.3, 0.6, 1);
  S(t, 0.07, lm, 0.03, 0.42, -0.02, 1.2, 0.6, 1);
  g.add(t);
  return t;
}

/** Display alcove with a hanging scroll and a bonsai. */
export function tokonoma(b, x, z, rot, { w = 1.7 } = {}) {
  const dark = wood(C.darkwood);
  return b.prop(x, z, rot, (g, col) => {
    B(g, w, 0.12, 0.72, dark, 0, 0, 0, 0.01);
    B(g, 0.1, 2.4, 0.1, wood(0x7a5232), w / 2 - 0.05, 0, 0.31, 0.03);
    B(g, w, 0.1, 0.06, dark, 0, 1.95, 0.33, 0.01);
    const sm = texMat(tex.scroll(), 0xf7f0dc, null, { rough: 0.9 });
    Pl(g, 0.5, 1.1, sm, -0.25, 1.25, -0.34);
    for (const yy of [0.68, 1.8]) Cy(g, 0.016, 0.016, 0.58, dark, -0.25, yy, -0.335, 8).rotation.z = Math.PI / 2;
    bonsai(g, 0.32, 0.12, -0.02, 1.25);
    Cy(g, 0.05, 0.07, 0.2, mat(0xe9e4d4, { rough: 0.35 }), -0.55, 0.12, 0.08, 12);
    const br = Cy(g, 0.006, 0.006, 0.4, mat(0x5a4030), -0.53, 0.3, 0.08, 5);
    br.rotation.z = -0.25;
    for (let i = 0; i < 4; i++) S(g, 0.022, mat(C.pink, { rough: 0.6 }), -0.5 + i * 0.03, 0.5 + i * 0.05, 0.08 + (i % 2) * 0.03);
    col(-w / 2, 0, -0.36, w / 2, 1.3, 0.36);
  });
}

/** Heated table with a quilt - jump on top for a shortcut. */
export function kotatsu(b, x, z, { quilt = C.red } = {}) {
  return b.prop(x, z, 0, (g, col) => {
    B(g, 1.3, 0.3, 1.3, soft(quilt), 0, 0, 0, 0.13);
    B(g, 1.32, 0.02, 1.32, soft(C.cream), 0, 0.005, 0, 0.008);
    B(g, 1.0, 0.05, 1.0, wood(C.darkwood), 0, 0.33, 0, 0.02);
    Cy(g, 0.14, 0.09, 0.06, wood(C.wood), 0, 0.38, 0, 16);
    for (let i = 0; i < 4; i++) S(g, 0.05, shiny(C.orange), Math.cos(i * 1.6) * 0.06, 0.45 + (i === 3 ? 0.06 : 0), Math.sin(i * 1.6) * 0.06, 1, 0.85, 1);
    col(-0.55, 0, -0.55, 0.55, 0.38, 0.55, { soft: true });
  });
}

/** Beckoning lucky cat on a cushion. */
export function luckyCat(b, x, z, rot) {
  const white = mat(0xfffdf6, { rough: 0.3 });
  const red = shiny(C.red);
  const gold = mat(0xffc93c, { rough: 0.25, metal: 0.5 });
  return b.prop(x, z, rot, (g, col) => {
    B(g, 0.6, 0.1, 0.6, soft(C.red), 0, 0, 0, 0.045);
    S(g, 0.2, white, 0, 0.3, 0, 1, 1.1, 0.95);
    S(g, 0.17, white, 0, 0.62, 0.02, 1.1, 0.95, 1);
    for (const sx of [-1, 1]) {
      Cone(g, 0.06, 0.1, white, sx * 0.11, 0.74, 0, 8).rotation.z = -sx * 0.3;
      Cone(g, 0.03, 0.06, red, sx * 0.11, 0.75, 0.02, 8).rotation.z = -sx * 0.3;
      S(g, 0.026, mat(0x222222, { rough: 0.2 }), sx * 0.07, 0.65, 0.17, 1, 1.3, 0.6);
      for (const k of [-1, 0, 1]) B(g, 0.09, 0.004, 0.004, mat(0x333333), sx * 0.15, 0.6 + k * 0.018, 0.14, 0).rotation.z = sx * k * 0.2;
      S(g, 0.07, white, sx * 0.1, 0.12, 0.16, 1, 0.8, 1.2);
    }
    S(g, 0.018, mat(C.pink), 0, 0.605, 0.19);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.022, 8, 20), red);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.48;
    g.add(collar);
    S(g, 0.035, gold, 0, 0.45, 0.14);
    Cy(g, 0.09, 0.09, 0.02, gold, -0.12, 0.3, 0.19, 16).rotation.x = Math.PI / 2;
    const paw = new THREE.Group();
    paw.position.set(0.2, 0.52, 0.05);
    S(paw, 0.055, white, 0, 0.13, 0.02, 1, 1.9, 1);
    S(paw, 0.05, white, 0, 0.26, 0.06);
    g.add(paw);
    b.spinners.push({ obj: paw, kind: 'wave', speed: 3.2 });
    col(-0.3, 0, -0.3, 0.3, 0.85, 0.3, { soft: true });
  });
}

/** Round red wishing doll on a cushion. */
export function daruma(b, x, z, rot) {
  const red = shiny(0xd93a2b);
  return b.prop(x, z, rot, (g, col) => {
    B(g, 0.62, 0.1, 0.62, soft(C.purple), 0, 0, 0, 0.045);
    S(g, 0.27, red, 0, 0.36, 0, 1, 1.08, 1);
    S(g, 0.17, mat(0xfff1dc, { rough: 0.5 }), 0, 0.43, 0.15, 1.05, 0.9, 0.6);
    for (const sx of [-1, 1]) {
      S(g, 0.05, mat(C.white, { rough: 0.3 }), sx * 0.075, 0.46, 0.235, 1, 1, 0.5);
      S(g, 0.024, mat(0x1d1d1d, { rough: 0.2 }), sx * 0.075, 0.46, 0.262, 1, 1, 0.5);
      B(g, 0.11, 0.025, 0.02, mat(0x1d1d1d), sx * 0.08, 0.53, 0.225, 0.008).rotation.z = -sx * 0.35;
    }
    B(g, 0.09, 0.02, 0.02, mat(0x1d1d1d), 0, 0.345, 0.245, 0.008);
    for (const sx of [-1, 0, 1]) B(g, 0.02, 0.16, 0.012, mat(0xffc93c, { rough: 0.3, metal: 0.4 }), sx * 0.07, 0.14, 0.255 - Math.abs(sx) * 0.02, 0.005);
    col(-0.31, 0, -0.31, 0.31, 0.7, 0.31, { soft: true });
  });
}

/** Wind chime hanging from the eaves. */
export function windChime(b, x, yRel, z) {
  const g = new THREE.Group();
  g.position.set(x, b.y + yRel, z);
  Cy(g, 0.003, 0.003, 0.22, mat(C.dark), 0, 0, 0, 4);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 10, 0, 7, 0, 1.75), mat(0x9fe0ff, { rough: 0.1, opacity: 0.75, side: THREE.DoubleSide }));
  bell.position.y = -0.04;
  g.add(bell);
  const tail = new THREE.Group();
  Cy(tail, 0.002, 0.002, 0.2, mat(C.dark), 0, -0.28, 0, 4);
  const paper = Pl(tail, 0.07, 0.22, mat(C.red, { rough: 0.9, side: THREE.DoubleSide }), 0, -0.39, 0);
  paper.userData.noCast = true;
  g.add(tail);
  b.spinners.push({ obj: tail, kind: 'swing', speed: 2.2 });
  g.traverse((o) => (o.userData.noCast = true));
  return b.add(g);
}

/** Split door curtain; babies run right under it. */
export function noren(b, axis, c, a, w, { y = 2.05, color = 0x2f5fa8, mark = 'ゆ' } = {}) {
  const t = canvasTex(256, 128, (g2, cw, ch) => {
    g2.fillStyle = `#${new THREE.Color(color).getHexString()}`;
    g2.fillRect(0, 0, cw, ch);
    g2.fillStyle = '#fff';
    g2.font = 'bold 84px serif';
    g2.textAlign = 'center';
    g2.textBaseline = 'middle';
    g2.fillText(mark, cw / 2, ch / 2 + 4);
    g2.fillStyle = 'rgba(0,0,0,0.35)';
    g2.fillRect(cw / 3 - 1, 40, 2, ch);
    g2.fillRect((cw * 2) / 3 - 1, 40, 2, ch);
  });
  const m = texMat(t, color, null, { rough: 0.95, side: THREE.DoubleSide });
  const g = new THREE.Group();
  Pl(g, w, 0.6, m, 0, -0.3, 0);
  Cy(g, 0.015, 0.015, w + 0.1, wood(C.darkwood), 0, -0.01, 0, 6).rotation.z = Math.PI / 2;
  if (axis === 'x') g.position.set(a, b.y + y, c);
  else {
    g.position.set(c, b.y + y, a);
    g.rotation.y = Math.PI / 2;
  }
  g.traverse((o) => (o.userData.noCast = true));
  return b.add(g);
}
