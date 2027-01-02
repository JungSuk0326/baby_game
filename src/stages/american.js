import { StageBuilder, B, S } from './builder.js';
import * as P from './props.js';
import { mat, tex, texMat, C } from '../render/materials.js';

/**
 * Stage 1 - big American suburban house, two floors (18 m x 12 m each).
 *
 *  1F   z=0 ┌────────────┬──────┬───────────────┐        2F  ┌────────────┬──────┬───────────────┐
 *           │  playroom  │ hall │    kitchen    │            │  nursery   │ land │   bathroom    │
 *       z=5 ├────  ──────┤stairs├──────  ───────┤ z=6        ├────────────┤ ing  ├───────────────┤
 *           │   living   │  ↑   │    dining     │            │   master   │      │   kids room   │
 *      z=12 └────────────┴─door─┴───────────────┘            └────────────┴──────┴───────────────┘
 *           x=0          8     11              18
 */
export function buildAmerican() {
  const b = new StageBuilder({ wallH: 2.8, levelY: [0, 3.0] });
  const W = 18;
  const D = 12;

  const oak = texMat(tex.wood('#c98d55'), 0xc98d55, 0.9, { rough: 0.45 });
  const maple = texMat(tex.wood('#e2b783'), 0xe2b783, 0.9, { rough: 0.45 });
  const walnut = texMat(tex.wood('#a06c46'), 0xa06c46, 0.9, { rough: 0.45 });
  const kTile = texMat(tex.checker('#f6f1e3', '#9ad9c4'), 0xdfeee2, 0.9, { rough: 0.3 });
  const bTile = texMat(tex.tiles('#eef8ff', '#9cc4dd'), 0xeaf6ff, 0.6, { rough: 0.25 });
  const carpet = texMat(tex.plain('#c4e6d6', 0.06), 0xc4e6d6, 0.5, { rough: 1 });
  const carpet2 = texMat(tex.plain('#f2d5a8', 0.06), 0xf2d5a8, 0.5, { rough: 1 });

  const wp = {
    living: texMat(tex.stripes('#f7e8c9', '#f2ddb4'), 0xf7e8c9, [0.8, 0.8]),
    play: texMat(tex.dots('#fff3c4', ['#ff8fb1', '#3d8bfd', '#58b368', '#ff8a3d']), 0xfff3c4, 1.1),
    hall: texMat(tex.plain('#cfe3c4'), 0xcfe3c4, 1),
    kitchen: texMat(tex.plain('#fdf0cf'), 0xfdf0cf, 1),
    dining: texMat(tex.stripes('#ffd9c2', '#ffcbad'), 0xffd9c2, [0.8, 0.8]),
    nursery: texMat(tex.stars('#d9d3f6', '#fff6c9'), 0xd9d3f6, 1.2),
    master: texMat(tex.plain('#c7d8ec'), 0xc7d8ec, 1),
    bath: texMat(tex.tiles('#ffffff', '#a6dcd6', 4), 0xe9f7f5, 0.7, { rough: 0.3 }),
    kids: texMat(tex.stripes('#cfe9ff', '#ffffff', 4), 0xcfe9ff, [1.2, 1.2]),
    out: mat(C.cream),
  };

  /* =============================== 1st floor =============================== */
  b.level(0);
  b.ground(0x9fd18b);
  b.floor(0, 5, 8, 12, oak);
  b.floor(0, 0, 8, 5, maple);
  b.floor(8, 0, 11, 12, oak, { swap: true });
  b.floor(11, 0, 18, 6, kTile);
  b.floor(11, 6, 18, 12, oak);

  // outer walls
  b.wall(0, 0, 8, 0, { sides: [wp.out, wp.play] });
  b.wall(8, 0, 11, 0, { sides: [wp.out, wp.hall] });
  b.wall(11, 0, W, 0, { sides: [wp.out, wp.kitchen] });
  b.wall(0, D, 8, D, { sides: [wp.living, wp.out] });
  b.wall(8, D, 11, D, { sides: [wp.hall, wp.out] });
  b.wall(11, D, W, D, { sides: [wp.dining, wp.out] });
  b.wall(0, 0, 0, 5, { sides: [wp.out, wp.play] });
  b.wall(0, 5, 0, D, { sides: [wp.out, wp.living] });
  b.wall(W, 0, W, 6, { sides: [wp.kitchen, wp.out] });
  b.wall(W, 6, W, D, { sides: [wp.dining, wp.out] });
  // inner walls
  b.wall(8, 0, 8, 5, { sides: [wp.play, wp.hall], open: [[0.8, 2.4]] });
  b.wall(8, 5, 8, D, { sides: [wp.living, wp.hall], open: [[9.4, 11.6, 2.3]] });
  b.wall(0, 5, 8, 5, { sides: [wp.play, wp.living], open: [[3, 5, 2.3]] });
  b.wall(11, 0, 11, 6, { sides: [wp.hall, wp.kitchen], open: [[1.5, 3.5, 2.3]] });
  b.wall(11, 6, 11, D, { sides: [wp.hall, wp.dining], open: [[8, 10.5, 2.3]] });
  b.wall(11, 6, W, 6, { sides: [wp.kitchen, wp.dining], open: [[13.5, 16, 2.3]] });

  b.stairs(8.08, 3.0, 9.6, 9.0, { axis: 'z', dir: -1, rise: 3.0, steps: 15, rail: 1, name: 'stair' });

  // windows
  b.window('z', 0, 7.6, 9.6, 1, { y0: 1.25, y1: 2.15 });
  b.window('x', D, 4.2, 5.6, -1);
  b.window('x', 0, 3.4, 5.0, 1);
  b.window('z', 0, 3.5, 4.5, 1);
  b.window('x', 0, 12.1, 13.7, 1, { y0: 1.2, y1: 2.05 });
  b.window('x', D, 13.6, 16.4, -1);
  b.window('z', W, 7.2, 8.4, -1);

  // --- living room (the finish!) ---
  P.rug(b, 3.0, 8.6, 0, { w: 3.0, d: 3.6, colors: ['#3d6fb5', '#fff3d6', '#e8453c', '#fff3d6', '#3d6fb5'] });
  P.sofa(b, 0.6, 8.6, 1, { len: 2.6, color: 0x2f9d98, accent: C.yellow });
  P.coffeeTable(b, 3.3, 8.6, 1);
  P.tvUnit(b, 7.68, 7.3, 3, { color: C.white });
  P.sofa(b, 5.6, 11.2, 2, { len: 1.0, color: C.orange, accent: C.cream });
  P.bookshelf(b, 2.5, 11.72, 2, { w: 1.2, h: 1.5, color: C.white });
  P.plant(b, 0.45, 11.45, { h: 1.1 });
  P.floorLamp(b, 0.45, 5.6);
  P.ball(b, 6.9, 5.8, { r: 0.22, color: C.red, stripe: C.white });
  P.picture(b, 'x', 5, 1.5, 1, { i: 0, frame: C.red });
  P.picture(b, 'x', 5, 6.5, 1, { i: 2, frame: C.blue });
  P.picture(b, 'x', D, 7.0, -1, { i: 1, frame: C.green });

  // --- playroom ---
  P.rug(b, 3.8, 2.6, 0, { w: 3.4, d: 2.8, colors: ['#58b368', '#ffc93c', '#ff8a3d', '#3d8bfd'] });
  P.teddy(b, 0.75, 0.8, 0, { s: 1.3 });
  P.toyBox(b, 2.8, 0.45, 0, { color: C.red });
  P.teepee(b, 6.6, 4.0, 3, { color: C.cream, trim: C.red });
  P.blockTower(b, 0.6, 3.7, 0, { n: 4 });
  P.ball(b, 1.3, 4.4, { r: 0.18, color: C.blue, stripe: C.yellow });
  P.stackRings(b, 5.4, 0.5);
  P.rocket(b, 7.3, 0.45);
  P.robot(b, 5.5, 4.55, 2);
  P.bookshelf(b, 0.25, 2.5, 1, { w: 1.2, h: 1.2, color: C.yellow, rows: 3 });
  P.picture(b, 'x', 0, 1.6, 1, { i: 3, frame: C.blue });
  P.picture(b, 'x', 0, 6.6, 1, { i: 1, frame: C.pink });

  // --- hall ---
  P.rug(b, 10.28, 5.6, 0, { w: 0.95, d: 4.6, colors: ['#b5453c', '#f1d9a8', '#b5453c'] });
  P.cabinet(b, 8.6, 11.72, 2, { w: 0.9, h: 0.5, d: 0.3, color: C.wood, doors: 2 });
  b.prop(10.35, 11.9, 2, (g) => {
    B(g, 0.95, 2.05, 0.06, mat(C.red, { rough: 0.45 }), 0, 0, 0, 0.02);
    B(g, 0.6, 0.5, 0.02, mat(0xbfe6ff, { emissive: 0xbfe6ff, ei: 0.6, rough: 0.2 }), 0, 1.35, 0.03, 0.01);
    S(g, 0.04, mat(C.yellow, { metal: 0.5, rough: 0.3 }), 0.36, 1.0, 0.06);
  });
  P.picture(b, 'z', 11, 6.4, -1, { i: 2, frame: C.darkwood, w: 0.5, h: 0.5 });
  P.picture(b, 'z', 11, 4.9, -1, { i: 0, frame: C.darkwood, w: 0.5, h: 0.5 });

  // --- kitchen ---
  P.counter(b, 13.9, 0.42, 0, { len: 5.2, color: C.mint, top: C.lightwood, sink: -1.3, stove: 1.2, upper: false });
  P.fridge(b, 17.3, 0.5, 0, { art: 0 });
  P.counter(b, 14.3, 3.2, 0, { len: 2.0, d: 0.9, color: C.mint, top: C.wood, upper: false });
  P.cabinet(b, 17.7, 3.4, 3, { w: 1.2, h: 1.9, d: 0.45, color: C.mint, doors: 2, knob: C.grey });
  b.puddle(15.9, 1.75, 0.55, 0xffffff);
  P.picture(b, 'z', W, 1.8, -1, { i: 3, frame: C.orange, w: 0.45, h: 0.45 });

  // --- dining ---
  P.rug(b, 15.0, 9.4, 0, { w: 3.4, d: 2.6, colors: ['#8c5a3c', '#f1d9a8', '#8c5a3c'] });
  P.diningTable(b, 15.0, 9.4, 0, { w: 2.4, d: 1.1, cloth: C.red });
  P.chair(b, 14.3, 8.45, 0, { seat: C.red });
  P.chair(b, 15.7, 8.45, 0, { seat: C.red });
  P.chair(b, 14.3, 10.35, 2, { seat: C.red });
  P.chair(b, 15.7, 10.35, 2, { seat: C.red });
  P.cabinet(b, 17.72, 9.4, 3, { w: 1.6, h: 0.9, d: 0.42, color: C.darkwood, top: C.wood, doors: 3 });
  P.plant(b, 17.5, 11.5, { h: 1.2, pot: C.blue });
  P.plant(b, 11.5, 11.5, { h: 0.8, pot: C.yellow });

  // --- waypoints 1F ---
  b.node('start', 10.25, 10.6).node('h1', 10.28, 9.4).node('h2', 10.28, 6.0).node('h3', 10.28, 2.5);
  b.node('hN', 9.0, 1.6).node('stair0', 8.84, 9.5, 0.3);
  b.node('kDoor', 11.0, 2.5, 0.3).node('k1', 12.2, 1.75).node('k2', 16.4, 4.6).node('archKD', 14.75, 6.0, 0.5);
  b.node('d1', 12.1, 8.5).node('dArch', 11.0, 9.25, 0.5);
  b.node('lvArch', 8.0, 10.5, 0.4).node('lv2', 6.5, 10.4).node('lv3', 3.6, 10.2).node('lv1', 3.6, 6.2);
  b.node('archPL', 4.0, 5.0, 0.4).node('p2', 4.0, 4.0).node('pDoor', 8.0, 1.6, 0.3).node('p1', 7.0, 1.7);

  b.checkpoint('fridge', '냉장고', '🧊', 17.3, 1.55, 0.85);
  b.goal('sofa', '거실 소파', '🛋️', 1.5, 8.6, 1.05, [
    [0.72, 0.48, 8.33, Math.PI / 2], [0.72, 0.48, 8.87, Math.PI / 2], [0.72, 0.48, 7.79, Math.PI / 2], [0.72, 0.48, 9.41, Math.PI / 2],
  ]);

  b.path('start', 'h1', 'h2', 'h3', 'kDoor', 'k1', 'fridge', 'k2', 'archKD', 'd1', 'dArch', 'h1');
  b.path('h3', 'hN', 'pDoor', 'p1');
  b.path('start', 'stair0', 'h1');
  b.path('stair0', 'stairBot');
  b.path('start', 'lvArch', 'stair0');
  b.path('lvArch', 'lv2', 'lv3', 'sofa', 'lv1', 'archPL', 'p2', 'p1');
  b.path('lv2', 'lv1');

  b.start([[9.95, 10.9], [10.6, 10.9], [9.95, 11.5], [10.6, 11.5]], Math.PI);

  b.hazard('car', 10.2, 8.3);
  b.hazard('blocks', 10.45, 6.0);
  b.hazard('milk', 12.3, 7.6);
  b.hazard('blocks', 5.5, 1.75);
  b.hazard('car', 3.9, 5.7);

  /* =============================== 2nd floor =============================== */
  b.level(1);
  const Y = 3.0;
  b.slab(0, 0, 8.08, D, Y);
  b.slab(9.6, 0, W, D, Y);
  b.slab(8.08, 0, 9.6, 3.0, Y);
  b.slab(8.08, 9.0, 9.6, D, Y);

  b.floor(0, 0, 8, 6, carpet);
  b.floor(0, 6, 8, 12, walnut);
  b.floor(9.6, 0, 11, 12, oak, { swap: true });
  b.floor(8, 0, 9.6, 3.0, oak, { swap: true });
  b.floor(8, 9.0, 9.6, 12, oak, { swap: true });
  b.floor(11, 0, 18, 5, bTile);
  b.floor(11, 5, 18, 12, carpet2);
  b.ceiling(0, 0, W, D, Y + 2.8);

  b.wall(0, 0, 8, 0, { sides: [wp.out, wp.nursery] });
  b.wall(8, 0, 11, 0, { sides: [wp.out, wp.hall] });
  b.wall(11, 0, W, 0, { sides: [wp.out, wp.bath] });
  b.wall(0, D, 8, D, { sides: [wp.master, wp.out] });
  b.wall(8, D, 11, D, { sides: [wp.hall, wp.out] });
  b.wall(11, D, W, D, { sides: [wp.kids, wp.out] });
  b.wall(0, 0, 0, 6, { sides: [wp.out, wp.nursery] });
  b.wall(0, 6, 0, D, { sides: [wp.out, wp.master] });
  b.wall(W, 0, W, 5, { sides: [wp.bath, wp.out] });
  b.wall(W, 5, W, D, { sides: [wp.kids, wp.out] });
  b.wall(8, 0, 8, 6, { sides: [wp.nursery, wp.hall], open: [[0.8, 2.4]] });
  b.wall(8, 6, 8, D, { sides: [wp.master, wp.hall], open: [[9.6, 11.4]] });
  b.wall(0, 6, 8, 6, { sides: [wp.nursery, wp.master] });
  b.wall(11, 0, 11, 5, { sides: [wp.hall, wp.bath], open: [[1.0, 2.6]] });
  b.wall(11, 5, 11, D, { sides: [wp.hall, wp.kids], open: [[9.6, 11.4]] });
  b.wall(11, 5, W, 5, { sides: [wp.bath, wp.kids] });
  b.railing(9.6, 3.0, 9.6, 9.0, { solid: false });
  b.railing(8.08, 9.0, 9.6, 9.0);

  b.window('x', 0, 3.0, 5.0, 1);
  b.window('z', 0, 3.2, 4.4, 1);
  b.window('x', D, 3.0, 5.0, -1);
  b.window('x', D, 9.0, 10.4, -1);
  b.window('x', 0, 15.4, 16.8, 1, { y0: 1.3, y1: 2.05 });
  b.window('z', W, 7.5, 9.0, -1);

  // --- nursery ---
  P.rug(b, 4.2, 3.0, 0, { w: 3.0, d: 3.0, round: true, colors: ['#fff6c9', '#ffb3c7', '#fff6c9', '#9ad9c4'] });
  P.crib(b, 0.5, 1.15, 1);
  P.cabinet(b, 4.0, 5.68, 2, { w: 1.4, h: 0.9, d: 0.5, color: C.white, top: C.lightwood, drawers: 3, knob: C.pink });
  P.sofa(b, 0.75, 4.6, 1, { len: 1.0, color: 0xf2b5c4, accent: C.white });
  P.bookshelf(b, 7.74, 4.2, 3, { w: 1.4, h: 1.1, color: C.white, rows: 3 });
  P.teddy(b, 7.4, 5.5, 3, { s: 0.7, color: 0xe9c79a, bow: C.blue });
  P.stackRings(b, 2.4, 4.9);
  P.ball(b, 6.2, 5.3, { r: 0.16, color: C.yellow, stripe: C.red });
  P.floorLamp(b, 0.45, 5.55, { color: C.pink });
  P.picture(b, 'x', 0, 1.6, 1, { i: 1, frame: C.pink });
  P.picture(b, 'x', 0, 6.4, 1, { i: 2, frame: C.yellow });

  // --- master bedroom ---
  P.rug(b, 4.0, 9.0, 0, { w: 2.4, d: 3.0, colors: ['#6f86b5', '#e9eef7', '#6f86b5'] });
  P.bed(b, 1.27, 9.0, 1, { w: 1.8, l: 2.1, color: 0x6f86b5, frame: C.darkwood });
  P.cabinet(b, 0.36, 7.7, 1, { w: 0.5, h: 0.5, d: 0.42, color: C.darkwood, drawers: 2 });
  P.cabinet(b, 0.36, 10.3, 1, { w: 0.5, h: 0.5, d: 0.42, color: C.darkwood, drawers: 2 });
  P.cabinet(b, 4.5, 6.38, 0, { w: 2.4, h: 2.0, d: 0.55, color: C.white, doors: 4, knob: C.grey });
  P.plant(b, 7.5, 6.5, { h: 1.0, pot: C.white });

  // --- bathroom ---
  P.bathtub(b, 17.42, 2.4, 1);
  P.toilet(b, 14.6, 0.46, 0);
  P.sink(b, 12.4, 0.33, 0, { color: C.sky });
  P.rug(b, 16.2, 2.4, 0, { w: 0.8, d: 1.2, colors: ['#ff8fb1', '#fff'] });

  // --- kids room ---
  P.rug(b, 14.3, 8.4, 0, { w: 2.8, d: 2.8, round: true, colors: ['#3d8bfd', '#fff', '#e8453c', '#fff'] });
  P.bed(b, 17.35, 10.8, 2, { w: 1.0, l: 2.0, color: C.red, frame: C.blue, pillows: 1 });
  P.bookshelf(b, 13.0, 5.26, 0, { w: 1.6, h: 1.4, color: C.blue });
  P.rocket(b, 14.8, 8.0);
  P.robot(b, 13.6, 9.0, 1);
  P.blockTower(b, 15.4, 6.6, 0, { n: 3 });
  P.toyBox(b, 16.8, 5.45, 0, { color: C.green });

  // --- landing ---
  P.rug(b, 10.28, 6.0, 0, { w: 0.95, d: 5.0, colors: ['#3d6fb5', '#f1d9a8', '#3d6fb5'] });
  P.plant(b, 10.5, 11.5, { h: 1.0, pot: C.red });

  b.node('L1', 8.84, 2.3).node('L2', 10.28, 2.3).node('L3', 10.28, 10.5).node('L4', 8.84, 10.5);
  b.node('nDoor', 8.0, 1.6, 0.3).node('n1', 7.0, 1.6);
  b.node('bathDoor', 11.0, 1.8, 0.3).node('bath1', 13.2, 2.6);
  b.node('kidsDoor', 11.0, 10.5, 0.3).node('kids1', 13.0, 10.2);
  b.node('mDoor', 8.0, 10.5, 0.3).node('m1', 6.0, 10.2);
  b.checkpoint('crib', '2층 아기침대', '🍼', 1.75, 1.2, 0.85);
  b.checkpoint('duck', '2층 욕조 오리', '🦆', 16.3, 2.4, 0.85);
  b.path('stairTop', 'L1', 'nDoor', 'n1', 'crib');
  b.path('L1', 'L2', 'bathDoor', 'bath1', 'duck');
  b.path('L2', 'L3', 'kidsDoor', 'kids1');
  b.path('L3', 'L4', 'mDoor', 'm1');
  b.hazard('blocks', 4.6, 1.45);
  b.hazard('milk', 5.8, 3.2);

  // last checkpoint is back downstairs in the playroom
  b.level(0);
  b.checkpoint('teddy', '놀이방 곰인형', '🧸', 1.7, 1.75, 0.85);
  b.path('p1', 'teddy', 'p2');

  return b.done({
    id: 'american',
    name: '미국 2층 주택',
    tagline: '계단을 기어오르고, 엉덩이로 내려와라!',
    sky: 0xbfe6ff,
    light: { sun: 0xfff1d6, sunI: 2.3, hemiSky: 0xfff6e6, hemiGround: 0xd8b48c, hemiI: 1.15 },
    bounds: { x0: 0, z0: 0, x1: W, z1: D },
  });
}
