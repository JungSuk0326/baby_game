import { StageBuilder, B, S, Cy } from './builder.js';
import * as P from './props.js';
import { mat, tex, texMat, C } from '../render/materials.js';

/**
 * Stage 2 - Korean apartment (16 m x 11 m, one floor).
 *
 *   z=0 ┌────────┬───────────────────┬──────────┐
 *       │ 작은방  │   주방 / 식당       │   욕실    │
 * z=3.5 ├──  ────┤                   ├──────────┤ z=3
 *       │ 현관    →      거실          →   안방    │
 *   z=6 ├──  ────┤                   │          │
 *       │ 아기방  │  [소파]      [TV]  │          │
 * z=9.5 ├──  ────┴──── 큰 창문 ───────┤          │
 *       │        발코니                │          │
 *  z=11 └────────────────────────────┴──────────┘
 *       x=0      4                   11         16
 */
export function buildKorean() {
  const b = new StageBuilder({ wallH: 2.4, levelY: [0] });
  const W = 16;
  const D = 11;

  const maru = texMat(tex.wood('#e6cda6', 5), 0xe6cda6, 1.0, { rough: 0.35 });
  const entryTile = texMat(tex.tiles('#8d8f96', '#6f7178', 2), 0x8d8f96, 0.8, { rough: 0.4 });
  const balTile = texMat(tex.tiles('#cfd3d6', '#a9aeb3', 3), 0xcfd3d6, 0.9, { rough: 0.5 });
  const bathTile = texMat(tex.tiles('#f4f6f7', '#b9c4cc', 4), 0xf4f6f7, 0.6, { rough: 0.25 });

  const wp = {
    white: texMat(tex.plain('#f5f2ea', 0.025), 0xf5f2ea, 1),
    art: texMat(tex.stripes('#d9d2c5', '#d2cabb', 6), 0xd9d2c5, [1.2, 1.2]),
    baby: texMat(tex.dots('#fff6d9', ['#ffb3c7', '#9ad9c4', '#8fd0ff', '#ffc93c']), 0xfff6d9, 1.0),
    master: texMat(tex.plain('#e9e2d6', 0.03), 0xe9e2d6, 1),
    bath: texMat(tex.tiles('#ffffff', '#c9d4dc', 3), 0xf4f6f7, 0.9, { rough: 0.3 }),
    out: mat(C.cream),
  };
  const w = wp.white;

  b.ground(0xd8d3c8);
  b.floor(0, 0, W, 9.5, maru);
  b.floor(0.08, 3.58, 1.7, 5.92, entryTile, { dy: 0.005 });
  b.floor(0, 9.5, 11, D, balTile, { dy: 0.004 });
  b.floor(11, 0, 16, 3, bathTile, { dy: 0.004 });
  b.ceiling(0, 0, W, D, 2.4);

  // outer walls
  b.wall(0, 0, 4, 0, { sides: [wp.out, w] });
  b.wall(4, 0, 11, 0, { sides: [wp.out, w] });
  b.wall(11, 0, W, 0, { sides: [wp.out, wp.bath] });
  b.wall(0, D, 11, D, { sides: [w, wp.out] });
  b.wall(11, D, W, D, { sides: [wp.master, wp.out] });
  b.wall(0, 0, 0, 6, { sides: [wp.out, w] });
  b.wall(0, 6, 0, 9.5, { sides: [wp.out, wp.baby] });
  b.wall(0, 9.5, 0, D, { sides: [wp.out, w] });
  b.wall(W, 0, W, 3, { sides: [wp.bath, wp.out] });
  b.wall(W, 3, W, D, { sides: [wp.master, wp.out] });
  // inner walls
  b.wall(0, 3.5, 4, 3.5, { sides: [w, w], open: [[1.5, 2.9]] });
  b.wall(0, 6, 4, 6, { sides: [w, wp.baby], open: [[1.5, 2.9]] });
  b.wall(4, 0, 4, 3.5, { sides: [w, w] });
  b.wall(4, 6, 4, 9.5, { sides: [wp.baby, w] });
  b.wall(0, 9.5, 4, 9.5, { sides: [wp.baby, w], open: [[1.2, 2.6]] });
  b.wall(4, 9.5, 11, 9.5, { sides: [w, w], open: [[5.5, 9.5, 2.15]] });
  b.wall(11, 0, 11, 3, { sides: [w, wp.bath], open: [[1.0, 2.2]] });
  b.wall(11, 3, 11, D, { sides: [wp.art, wp.master], open: [[4.0, 5.4]] });
  b.wall(11, 3, W, 3, { sides: [wp.bath, wp.master] });

  // the big balcony windows, and a few more
  b.window('x', D, 0.5, 5.2, -1, { y0: 0.45, y1: 2.1 });
  b.window('x', D, 5.8, 10.5, -1, { y0: 0.45, y1: 2.1 });
  b.window('x', D, 12.5, 14.8, -1, { y0: 1.0, y1: 2.0 });
  b.window('x', 0, 1.2, 2.8, 1, { y0: 1.0, y1: 2.0 });
  b.window('z', W, 4.6, 6.4, -1, { y0: 1.0, y1: 2.0 });

  // --- 현관 (entry) ---
  P.cabinet(b, 0.9, 3.8, 0, { w: 1.4, h: 1.0, d: 0.36, color: C.white, doors: 3, knob: C.grey });
  b.prop(0.11, 4.9, 1, (g) => {
    B(g, 0.95, 2.05, 0.05, mat(0x6b7f94, { rough: 0.4 }), 0, 0, 0, 0.015);
    B(g, 0.08, 0.22, 0.05, mat(0x2b2f3a, { rough: 0.3 }), 0.33, 0.95, 0.04, 0.015);
  });

  // --- 작은방 (dressing room / study) ---
  P.cabinet(b, 2.0, 0.42, 0, { w: 2.6, h: 2.0, d: 0.58, color: C.lightwood, doors: 4, knob: C.grey });
  P.bookshelf(b, 0.26, 2.2, 1, { w: 1.2, h: 1.6, color: C.white });
  P.ball(b, 3.4, 2.9, { r: 0.18, color: C.green, stripe: C.white });

  // --- 아기방 (baby room) ---
  P.playMat(b, 2.1, 7.8, 0, { w: 1.6, d: 2.2, colors: [0xcfe8f7, 0xfde7c2] });
  P.kidSlide(b, 0.65, 7.6, 0);
  P.bookshelf(b, 3.72, 7.6, 3, { w: 1.4, h: 1.0, color: C.white, rows: 3 });
  P.teddy(b, 3.4, 9.0, 2, { s: 0.8, color: 0xe9c79a, bow: C.pink });
  P.picture(b, 'z', 0, 8.9, 1, { i: 1, frame: C.pink, w: 0.45, h: 0.45 });
  P.picture(b, 'z', 4, 6.5, -1, { i: 2, frame: C.yellow, w: 0.4, h: 0.4, y: 1.55 });

  // --- 발코니 (balcony) ---
  P.dryingRack(b, 0.62, 10.25, 1);
  P.plant(b, 10.5, 10.55, { h: 1.1, pot: 0xd9d2c5 });
  P.plant(b, 9.95, 10.72, { h: 0.6, pot: C.white, leaf: 0x58b368 });
  P.cabinet(b, 10.62, 9.9, 3, { w: 0.6, h: 0.85, d: 0.6, color: C.white, doors: 1, knob: C.grey });
  b.puddle(4.4, 10.25, 0.5, 0xbfe6ff);

  // --- 거실 (living room, the finish) ---
  P.sofa(b, 4.55, 7.7, 1, { len: 2.6, color: 0x8c9bb0, accent: C.yellow });
  P.tvUnit(b, 10.7, 7.7, 3, { w: 2.0, color: C.lightwood, h: 0.4, tv: 1.5 });
  P.playMat(b, 7.6, 7.7, 0, { w: 2.8, d: 2.0 });
  P.aircon(b, 10.6, 9.15, 3);
  P.stackRings(b, 9.7, 8.75);
  P.ball(b, 9.85, 6.25, { r: 0.16, color: C.pink, stripe: C.white });
  P.plant(b, 4.4, 9.25, { h: 0.9, pot: C.white });
  P.picture(b, 'z', 4, 7.7, 1, { i: 0, frame: C.darkwood, w: 0.7, h: 0.5, y: 1.55 });

  // --- 주방 (kitchen) ---
  P.counter(b, 6.7, 0.42, 0, { len: 5.0, color: C.white, top: 0xd9d2c5, sink: -1.2, stove: 1.3, upper: true });
  b.prop(8.9, 0.42, 0, (g) => {
    // rice cooker
    Cy(g, 0.14, 0.15, 0.2, mat(C.white, { rough: 0.25 }), 0, 0.93, 0);
    S(g, 0.14, mat(0x2b2f3a, { rough: 0.3 }), 0, 1.13, 0, 1, 0.45, 1);
    B(g, 0.08, 0.05, 0.02, mat(0xff8a3d, { emissive: 0xff8a3d, ei: 0.8 }), 0, 0.98, 0.14, 0.008);
  });
  P.fridge(b, 10.25, 0.5, 0, { w: 1.1, twoDoor: true, color: 0xe9e2d6, art: 1 });
  P.diningTable(b, 6.2, 2.5, 0, { w: 1.4, d: 0.8, color: C.lightwood });
  P.chair(b, 5.85, 1.78, 0, { color: C.lightwood, seat: C.grey });
  P.chair(b, 6.55, 1.78, 0, { color: C.lightwood, seat: C.grey });
  P.chair(b, 5.85, 3.22, 2, { color: C.lightwood, seat: C.grey });
  P.chair(b, 6.55, 3.22, 2, { color: C.lightwood, seat: C.grey });

  // --- 안방 (master bedroom) ---
  P.rug(b, 13.0, 8.0, 0, { w: 1.6, d: 2.4, colors: ['#b9a58c', '#efe7d8', '#b9a58c'] });
  P.bed(b, 14.85, 8.0, 3, { w: 1.6, l: 2.1, color: 0xb7c4d6, frame: C.lightwood });
  P.cabinet(b, 14.5, 3.34, 0, { w: 1.2, h: 0.75, d: 0.4, color: C.white, drawers: 2, knob: C.grey });
  P.cabinet(b, 13.6, 10.62, 2, { w: 4.4, h: 2.2, d: 0.6, color: C.white, doors: 6, knob: C.grey });
  P.cabinet(b, 15.7, 6.75, 3, { w: 0.45, h: 0.5, d: 0.4, color: C.lightwood, drawers: 2 });
  P.floorLamp(b, 15.6, 9.35, { color: C.cream, h: 1.4 });

  // --- 욕실 (bathroom) ---
  P.bathtub(b, 15.5, 1.5, 1);
  P.toilet(b, 13.6, 0.46, 0);
  P.sink(b, 12.2, 0.33, 0, { color: C.white });

  // --- waypoints ---
  b.node('start', 0.9, 4.85).node('hall2', 2.2, 4.75).node('hallE', 3.8, 4.75, 0.4);
  b.node('kit1', 8.8, 3.6).node('lvE', 10.1, 4.7).node('lvA', 5.9, 5.6).node('lvS', 7.5, 8.9);
  b.node('mDoor', 11.0, 4.7, 0.3).node('m1', 11.9, 4.7);
  b.node('balDoor', 7.5, 9.5, 0.6).node('bal1', 7.5, 10.25, 0.15).node('balM', 6.3, 10.25, 0.15).node('slideW', 6.3, 9.5, 0.4);
  b.node('babyBal', 1.9, 9.5, 0.3).node('babyDoor', 2.2, 6.0, 0.3);
  b.node('r2Door', 2.2, 3.5, 0.3).node('r2', 2.2, 2.3);
  b.node('bathDoor', 11.0, 1.6, 0.25).node('bath1', 12.6, 1.8);

  b.checkpoint('fridge', '주방 냉장고', '🧊', 10.2, 1.55, 0.8);
  b.checkpoint('slide', '아기방 미끄럼틀', '🛝', 1.75, 7.9, 0.75);
  b.checkpoint('bed', '안방 침대', '🛏️', 13.1, 8.0, 0.85);
  b.checkpoint('rack', '발코니 빨래건조대', '👕', 1.75, 10.25, 0.8);
  b.goal('sofa', '거실 소파', '🛋️', 5.5, 7.7, 0.95, [
    [4.67, 0.48, 7.43, Math.PI / 2], [4.67, 0.48, 7.97, Math.PI / 2], [4.67, 0.48, 6.89, Math.PI / 2], [4.67, 0.48, 8.51, Math.PI / 2],
  ]);

  b.path('start', 'hall2', 'hallE', 'kit1', 'fridge', 'lvE', 'mDoor', 'm1', 'bed');
  b.path('kit1', 'lvE', 'hallE');
  b.path('hallE', 'lvA', 'sofa', 'lvS', 'lvE');
  b.path('lvA', 'lvS', 'balDoor', 'bal1', 'balM', 'rack', 'babyBal', 'slide', 'babyDoor', 'hall2');
  b.path('balM', 'slideW', 'sofa');
  b.path('hall2', 'r2Door', 'r2');
  b.path('fridge', 'bathDoor', 'bath1');

  b.start([[1.1, 4.5], [1.1, 5.2], [0.5, 4.5], [0.5, 5.2]], Math.PI / 2);

  b.hazard('shoes', 2.4, 4.9);
  b.hazard('roomba', 5.6, 5.4, { x2: 9.6, z2: 5.4, speed: 0.7 });
  b.hazard('blocks', 12.45, 6.2);
  b.hazard('car', 6.6, 10.25);
  b.hazard('milk', 3.0, 8.9);
  b.hazard('blocks', 9.2, 2.6);

  return b.done({
    id: 'korean',
    name: '한국 아파트',
    tagline: '로봇청소기를 피해 발코니까지 우다다!',
    sky: 0xcfeaff,
    light: { sun: 0xfffaf0, sunI: 2.2, hemiSky: 0xffffff, hemiGround: 0xdccfb8, hemiI: 1.2 },
    bounds: { x0: 0, z0: 0, x1: W, z1: D },
  });
}
