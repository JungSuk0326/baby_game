import * as THREE from 'three';
import { StageBuilder, B, S, Cy, Cone } from './builder.js';
import * as P from './props.js';
import { mat, tex, texMat, C } from '../render/materials.js';

/**
 * Stage 3 - traditional Japanese house (18 m x 12 m, one floor).
 *
 *   z=0 ┌───────┬───────────┬────────┬────────┐
 *       │ 현관   │   부엌     │  욕실   │  광    │
 * z=3.5 ├─  ────┴──  ───────┴─  ─────┴─  ────┤
 *       │              복도 (마루)              │
 *   z=5 ├──  ───────┬───  ───────┬───  ──────┤
 *       │  침실      │  다다미방    │   거실     │
 *       │ (이불)     ↔ (도코노마)   ↔  [좌식소파] │
 *  z=10 ├──  ───────┴───  ───────┴───  ──────┤
 *       │        엔가와 (미끄러운 툇마루)         │
 *  z=12 └ ─ ─ ─ ─ ─ ─ ─ 정원 ─ ─ ─ ─ ─ ─ ─ ─ ┘
 *       x=0        6            12          18
 */
export function buildJapanese() {
  const b = new StageBuilder({ wallH: 2.5, levelY: [0], trim: C.darkwood });
  b.wallT = 0.1;
  const W = 18;
  const D = 12;

  const tatami = texMat(tex.tatami(), 0xc9cf8e, [0.9, 1.8], { rough: 0.9 });
  const maru = texMat(tex.wood('#b98250', 7), 0xb98250, 1.0, { rough: 0.22 });
  const stone = texMat(tex.tiles('#9a9c98', '#7c7e7a', 3), 0x9a9c98, 1.2, { rough: 0.7 });
  const bathTile = texMat(tex.tiles('#a9c4c9', '#7fa0a6', 4), 0xa9c4c9, 0.7, { rough: 0.3 });

  const shoji = texMat(tex.shoji(), 0xfbf6e6, [0.9, 2.5], { emissive: 0xffffff, ei: 0.22, rough: 0.9 });
  const fusuma = texMat(tex.fusuma(), 0xefe6cf, [0.9, 2.5], { rough: 0.9 });
  const plaster = texMat(tex.plain('#e7dbbb', 0.05), 0xe7dbbb, 1, { rough: 1 });
  const out = mat(0xd8c9a3);
  const dark = mat(C.darkwood, { rough: 0.5 });

  b.ground(0x86b36a, -0.32);
  b.floor(0, 5, 6, 10, tatami);
  b.floor(6, 5, 12, 10, tatami, { swap: true });
  b.floor(12, 5, 18, 10, tatami);
  b.floor(0, 3.5, W, 5, maru, { swap: true });
  b.floor(0, 10, W, D, maru, { swap: true });
  b.floor(0, 0, 4, 3.5, stone);
  b.floor(4, 0, 10, 3.5, maru);
  b.floor(10, 0, 14, 3.5, bathTile);
  b.floor(14, 0, W, 3.5, maru);
  b.ceiling(0, 0, W, D + 1.2, 2.5, mat(0xd9c29a, { rough: 0.9 }));

  const wo = { edge: dark, frameMat: dark, baseMat: dark };
  // outer walls (the south side is open to the garden)
  b.wall(0, 0, W, 0, { ...wo, sides: [out, plaster] });
  b.wall(0, 0, 0, D, { ...wo, sides: [out, plaster] });
  b.wall(W, 0, W, D, { ...wo, sides: [plaster, out] });
  // north rooms
  b.wall(0, 3.5, 4, 3.5, { ...wo, sides: [plaster, plaster], open: [[0.8, 3.2, 2.1]] });
  b.wall(4, 3.5, 10, 3.5, { ...wo, sides: [plaster, plaster], open: [[6, 8, 2.1]] });
  b.wall(10, 3.5, 14, 3.5, { ...wo, sides: [plaster, plaster], open: [[11.2, 12.8, 2.1]] });
  b.wall(14, 3.5, W, 3.5, { ...wo, sides: [plaster, plaster], open: [[15.2, 16.8, 2.1]] });
  b.wall(4, 0, 4, 3.5, { ...wo, sides: [plaster, plaster] });
  b.wall(10, 0, 10, 3.5, { ...wo, sides: [plaster, plaster] });
  b.wall(14, 0, 14, 3.5, { ...wo, sides: [plaster, plaster] });
  // paper screens between corridor / rooms / veranda
  const so = { ...wo, sides: [shoji, shoji], base: false };
  b.wall(0, 5, 6, 5, { ...so, open: [[2, 3.8, 2.1]] });
  b.wall(6, 5, 12, 5, { ...so, open: [[8, 10, 2.1]] });
  b.wall(12, 5, W, 5, { ...so, open: [[14, 16, 2.1]] });
  b.wall(0, 10, 6, 10, { ...so, open: [[1.5, 4.5, 2.1]] });
  b.wall(6, 10, 12, 10, { ...so, open: [[7, 11, 2.1]] });
  b.wall(12, 10, W, 10, { ...so, open: [[13.5, 16.5, 2.1]] });
  const fo = { ...wo, sides: [fusuma, fusuma], base: false };
  b.wall(6, 5, 6, 10, { ...fo, open: [[6.5, 8.5, 2.1]] });
  b.wall(12, 5, 12, 10, { ...fo, open: [[6.5, 8.5, 2.1]] });

  // veranda edge: posts to look at, an invisible guard so nobody tumbles into the pond
  b.world.addBox(0, 0, D, W, 2.5, D + 0.1, { noCam: true, noStand: true, tag: 'guard' });
  b.zone(0.05, 10.05, W - 0.05, D, 0.45);
  for (const px of [0.1, 3, 6, 9, 12, 15, 17.9]) b.wbox(px - 0.06, 0, D - 0.06, px + 0.06, 2.5, D + 0.06, dark);
  b.wbox(0, 2.3, D - 0.05, W, 2.5, D + 0.05, dark);
  b.wbox(0, -0.3, D, W, 0.0, D + 0.25, dark, { cast: false });

  /* ---- garden (scenery only) ---- */
  const garden = new THREE.Group();
  const moss = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), mat(0x86b36a, { rough: 1 }));
  moss.rotation.x = -Math.PI / 2;
  moss.position.set(9, -0.3, 18);
  garden.add(moss);
  const gravel = new THREE.Mesh(new THREE.PlaneGeometry(20, 2.2), mat(0xd9d4c6, { rough: 1 }));
  gravel.rotation.x = -Math.PI / 2;
  gravel.position.set(9, -0.29, 13.3);
  garden.add(gravel);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28), mat(0x5fb7d6, { rough: 0.05, emissive: 0x1f6f8c, ei: 0.3 }));
  pond.rotation.x = -Math.PI / 2;
  pond.scale.set(1.5, 1, 1);
  pond.position.set(6.5, -0.28, 15.6);
  garden.add(pond);
  for (const [fx, fz, fc] of [[6.0, 15.4, C.orange], [7.2, 15.9, C.white], [6.7, 15.2, C.red]]) {
    const koi = S(garden, 0.1, mat(fc, { rough: 0.3 }), fx, -0.27, fz, 2.2, 0.3, 0.8);
    koi.rotation.y = fx;
    b.spinners.push({ obj: koi, kind: 'orbit', speed: 0.5, cx: 6.5, cz: 15.6, r: 0.7 + (fx % 1) * 0.6, phase: fx * 2 });
  }
  const rock = mat(0x8d8f8a, { rough: 0.95 });
  for (const [rx, rz, rs] of [[4.6, 15.2, 0.5], [8.6, 16.3, 0.4], [8.3, 14.9, 0.28], [13.5, 14.5, 0.45], [2.0, 14.0, 0.35], [15.8, 16.5, 0.6]]) {
    S(garden, rs, rock, rx, -0.25, rz, 1.3, 0.7, 1);
  }
  // stone lantern
  const lan = new THREE.Group();
  lan.position.set(11.2, -0.3, 14.6);
  Cy(lan, 0.22, 0.28, 0.12, rock, 0, 0, 0, 8);
  Cy(lan, 0.09, 0.11, 0.6, rock, 0, 0.12, 0, 8);
  B(lan, 0.36, 0.08, 0.36, rock, 0, 0.72, 0, 0.01);
  B(lan, 0.26, 0.24, 0.26, mat(0xfff1cc, { emissive: 0xffc46b, ei: 0.9 }), 0, 0.8, 0, 0.01);
  Cone(lan, 0.34, 0.22, rock, 0, 1.04, 0, 4).rotation.y = Math.PI / 4;
  garden.add(lan);
  // pines and a maple
  const tree = (tx, tz, s, leaf) => {
    const t = new THREE.Group();
    t.position.set(tx, -0.3, tz);
    t.scale.setScalar(s);
    const tr = Cy(t, 0.09, 0.14, 1.6, mat(0x5a4030, { rough: 0.9 }), 0.1, 0, 0, 7);
    tr.rotation.z = -0.15;
    const lm = mat(leaf, { rough: 0.9 });
    S(t, 0.7, lm, 0.3, 1.8, 0, 1.3, 0.5, 1.1);
    S(t, 0.55, lm, -0.25, 1.45, 0.1, 1.3, 0.5, 1.1);
    S(t, 0.45, lm, 0.35, 2.25, -0.1, 1.2, 0.5, 1.1);
    garden.add(t);
  };
  tree(2.6, 15.8, 1.25, 0x2f7d4f);
  tree(14.6, 15.6, 1.1, 0x2f7d4f);
  tree(17.6, 14.2, 0.9, 0xe2543c);
  tree(-1.5, 14.5, 1.0, 0x3f9b57);
  // bamboo fence and a far hill
  const bamboo = mat(0xc9b26b, { rough: 0.7 });
  for (let i = 0; i <= 44; i++) Cy(garden, 0.045, 0.045, 1.7, bamboo, -4 + i * 0.6, -0.3, 19.2, 6);
  for (const fy of [0.2, 1.05]) B(garden, 27, 0.07, 0.07, mat(0x8a7440), 9.2, fy, 19.15, 0.02);
  const hill = mat(0x8fc79a, { rough: 1 });
  S(garden, 9, hill, 2, -4.5, 30, 1.6, 1, 1);
  S(garden, 12, mat(0xa6d3b0, { rough: 1 }), 18, -6, 36, 1.6, 1, 1);
  b.add(garden);
  garden.traverse((o) => {
    if (o.isMesh) o.castShadow = false;
  });

  // --- 현관 (genkan) ---
  P.cabinet(b, 0.28, 1.6, 1, { w: 1.6, h: 0.9, d: 0.36, color: C.darkwood, doors: 3, knob: 0x2b2b2b });
  b.prop(2.0, 0.08, 0, (g) => {
    for (const sx of [-0.42, 0.42]) {
      B(g, 0.82, 2.0, 0.04, mat(0xfbf6e6, { emissive: 0xffffff, ei: 0.35, rough: 0.9 }), sx, 0, 0, 0.005).userData.noCast = true;
      for (let i = 0; i <= 6; i++) B(g, 0.025, 2.0, 0.05, dark, sx - 0.4 + i * 0.133, 0, 0.005, 0);
      for (const yy of [0, 0.7, 1.96]) B(g, 0.82, 0.04, 0.05, dark, sx, yy, 0.005, 0);
    }
  });
  b.prop(3.55, 0.4, 0, (g, col) => {
    Cy(g, 0.14, 0.12, 0.45, mat(0x3b5f7a, { rough: 0.5 }), 0, 0, 0, 12);
    const u1 = Cy(g, 0.012, 0.012, 0.8, mat(C.red), 0.03, 0.1, 0, 5);
    u1.rotation.z = 0.12;
    const u2 = Cy(g, 0.012, 0.012, 0.75, mat(0x222222), -0.04, 0.1, 0.02, 5);
    u2.rotation.z = -0.1;
    col(-0.14, 0, -0.14, 0.14, 0.5, 0.14, { soft: true });
  });

  // --- 부엌 (kitchen) ---
  P.counter(b, 7.0, 0.42, 0, { len: 4.0, color: 0x9a6a44, top: 0x5b3d2a, sink: -1.0, stove: 0.9, upper: false });
  P.fridge(b, 9.45, 0.48, 0, { w: 0.8, h: 1.5, d: 0.7, color: 0xe9e4d4, art: 3 });
  P.cabinet(b, 4.38, 2.2, 1, { w: 1.2, h: 1.5, d: 0.45, color: C.darkwood, doors: 2, knob: 0x2b2b2b });

  // --- 욕실 (bath): hinoki tub ---
  P.bathtub(b, 12.9, 0.62, 0, { l: 1.8, w: 0.9, h: 0.6, woodTub: true });
  b.prop(10.8, 1.0, 0, (g, col) => {
    B(g, 0.32, 0.22, 0.22, mat(C.lightwood, { rough: 0.5 }), 0, 0, 0, 0.02);
    Cy(g, 0.13, 0.11, 0.16, mat(C.lightwood, { rough: 0.5 }), 0.1, 0, 0.42, 12);
    col(-0.16, 0, -0.11, 0.16, 0.22, 0.11, { soft: true });
  });
  P.noren(b, 'x', 3.5, 12.0, 1.6, { y: 2.1 });
  b.puddle(12.0, 2.8, 0.45, 0xbfe6ff);

  // --- 광 (storage) ---
  P.cabinet(b, 17.7, 1.6, 3, { w: 1.6, h: 1.2, d: 0.5, color: C.darkwood, drawers: 4, knob: 0x2b2b2b });
  b.prop(14.75, 0.7, 0, (g, col) => {
    [C.navy, C.white, 0xb5453c, C.white].forEach((c, i) => B(g, 1.0, 0.16, 0.75, mat(c, { rough: 0.95 }), 0, i * 0.16, 0, 0.06));
    col(-0.5, 0, -0.38, 0.5, 0.64, 0.38, { soft: true });
  });

  // --- 복도 (corridor) ---
  P.andon(b, 17.6, 4.25);
  P.picture(b, 'x', 3.5, 9.0, 1, { i: 2, frame: C.darkwood, w: 0.5, h: 0.4, y: 1.5 });

  // --- 침실 (bedroom: futons you can run right over) ---
  P.futon(b, 1.6, 7.4, 0, { color: C.navy });
  P.futon(b, 4.5, 7.4, 0, { color: 0xb5453c });
  P.cabinet(b, 0.32, 9.0, 1, { w: 1.2, h: 1.1, d: 0.5, color: C.darkwood, drawers: 3, knob: 0x2b2b2b });
  P.andon(b, 5.55, 9.5);

  // --- 다다미방 (zashiki) ---
  P.tokonoma(b, 11.05, 5.44, 0, { w: 1.7 });
  P.chabudai(b, 7.4, 8.8, { r: 0.5 });
  P.zabuton(b, 7.4, 8.0, { color: C.purple, ry: 0.1 });
  P.zabuton(b, 6.62, 8.85, { color: 0xb5453c, ry: -0.2 });
  P.zabuton(b, 8.2, 8.85, { color: C.navy, ry: 0.15 });
  P.andon(b, 6.45, 5.45);

  // --- 거실 (ima): the goal is a low floor sofa ---
  P.sofa(b, 17.45, 7.5, 3, { len: 2.4, color: 0x3d4f8a, accent: 0xb5453c, low: true });
  P.kotatsu(b, 14.6, 7.5, { quilt: 0xb5453c });
  P.zabuton(b, 13.7, 7.5, { color: C.yellow, ry: 0.2 });
  P.zabuton(b, 14.6, 8.5, { color: C.green, ry: -0.1 });
  P.cabinet(b, 12.4, 9.3, 1, { w: 1.0, h: 0.8, d: 0.5, color: C.darkwood, drawers: 2, knob: 0x2b2b2b });
  P.andon(b, 17.55, 5.45);

  // --- 엔가와 (veranda) ---
  P.luckyCat(b, 0.6, 11.0, 1);
  P.windChime(b, 9.0, 2.28, 11.75);
  P.windChime(b, 4.5, 2.28, 11.75);
  P.windChime(b, 13.5, 2.28, 11.75);
  P.daruma(b, 17.4, 11.0, 3);
  P.plant(b, 17.55, 10.42, { h: 0.5, pot: 0x3b5f7a, leaf: 0x3d8a4a });

  // --- waypoints ---
  b.node('start', 2.0, 2.0).node('gDoor', 2.0, 3.5, 0.6);
  b.node('cA', 2.0, 4.25).node('cB', 2.9, 4.25).node('cC', 7.0, 4.25).node('cD', 9.0, 4.25);
  b.node('cE', 12.0, 4.25).node('cF', 15.0, 4.25).node('cG', 16.0, 4.25);
  b.node('bathDoor', 12.0, 3.5, 0.4);
  b.node('kDoor', 7.0, 3.5, 0.5).node('k1', 7.0, 2.2).node('stDoor', 16.0, 3.5, 0.4).node('st1', 16.0, 2.2);
  b.node('bedN', 2.9, 5.0, 0.45).node('bedC', 2.9, 7.5).node('bedS', 3.0, 10.0, 0.8).node('e1', 3.0, 11.0);
  b.node('fusW', 6.0, 7.5, 0.5).node('zN', 9.0, 5.0, 0.5).node('zc', 9.0, 7.5).node('zS', 9.0, 10.0, 1.0).node('e2', 9.0, 11.0);
  b.node('fusE', 12.0, 7.5, 0.5).node('imaA', 13.2, 6.4).node('imaN', 15.0, 6.1).node('imaDoorN', 15.0, 5.0, 0.5);
  b.node('imaS', 15.0, 8.9).node('imaDoorS', 15.0, 10.0, 0.8).node('e3', 15.0, 11.0);

  b.checkpoint('tub', '히노키 욕조', '🛁', 12.3, 1.95, 0.85);
  b.checkpoint('cat', '엔가와 복고양이', '🐱', 1.6, 11.0, 0.8);
  b.checkpoint('daruma', '엔가와 끝 다루마', '🎎', 16.5, 11.0, 0.8);
  b.checkpoint('toko', '도코노마 분재', '🌳', 11.0, 6.75, 0.85);
  b.goal('sofa', '좌식 소파', '🛋️', 16.45, 7.5, 0.95, [
    [17.33, 0.24, 7.23, -Math.PI / 2], [17.33, 0.24, 7.77, -Math.PI / 2], [17.33, 0.24, 6.69, -Math.PI / 2], [17.33, 0.24, 8.31, -Math.PI / 2],
  ]);

  b.path('start', 'gDoor', 'cA', 'cB', 'cC', 'cD', 'cE', 'cF', 'cG');
  b.path('cE', 'bathDoor', 'tub');
  b.path('cC', 'kDoor', 'k1');
  b.path('cG', 'stDoor', 'st1');
  b.path('cA', 'bedN', 'cB');
  b.path('bedN', 'bedC', 'bedS', 'e1', 'cat');
  b.path('bedC', 'fusW', 'zc');
  b.path('cD', 'zN', 'zc', 'zS', 'e2');
  b.path('zc', 'toko', 'fusE', 'zc');
  b.path('fusE', 'imaA', 'imaN', 'sofa', 'imaS', 'imaDoorS', 'e3');
  b.path('imaN', 'imaDoorN', 'cF');
  b.path('e1', 'e2', 'e3', 'daruma');
  b.path('imaS', 'fusE');

  b.start([[1.6, 1.4], [2.4, 1.4], [1.6, 0.75], [2.4, 0.75]], 0);

  b.hazard('shoes', 1.35, 2.75);
  b.hazard('car', 5.0, 4.25);
  b.hazard('blocks', 9.0, 8.7);
  b.hazard('milk', 6.0, 11.0);
  b.hazard('blocks', 4.4, 11.3);
  b.hazard('blocks', 13.4, 4.3);

  return b.done({
    id: 'japanese',
    name: '일본 전통 가옥',
    tagline: '반들반들 엔가와는 미끄러워요!',
    sky: 0xbfe4ff,
    light: { sun: 0xfff0d0, sunI: 2.2, hemiSky: 0xfff4dc, hemiGround: 0xc9b58c, hemiI: 1.15 },
    bounds: { x0: 0, z0: 0, x1: W, z1: D },
  });
}
