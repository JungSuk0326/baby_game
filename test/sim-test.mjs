// Headless checks: every house must be walkable, and rival babies must be able to finish it.
// Run with: npm test
import { STAGES } from '../src/stages/index.js';
import { Race } from '../src/sim/race.js';
import { T, makeInput } from '../src/sim/baby.js';
import { buildBaby, buildHair, RIG } from '../src/render/babySculpt.js';

const DT = 1 / 120;
let failures = 0;
const fail = (msg) => { failures++; console.log('  ✗ ' + msg); };

for (const def of STAGES) {
  const stage = def.build();
  const { world, nav } = stage;
  console.log(`\n■ ${def.name}  (${world.solids.length} solids, ${nav.nodes.length} waypoints)`);

  // 1. every waypoint link must be a straight, unobstructed walk
  let links = 0;
  for (const n of nav.nodes) {
    for (const e of nav.adj[n.id]) {
      if (e.to < n.id) continue;
      links++;
      const m = nav.nodes[e.to];
      if (!world.walkClear(n.x, n.y, n.z, m.x, m.y, m.z, 0.18)) fail(`blocked link ${n.name} → ${m.name}`);
    }
    if (world.pointInSolid(n.x, n.y + 0.3, n.z, 0.1)) fail(`waypoint ${n.name} is inside something`);
    if (Math.abs(world.groundAt(n.x, n.z, n.y + 0.05) - n.y) > 0.12) fail(`waypoint ${n.name} is not on the floor (ground ${world.groundAt(n.x, n.z, n.y + 0.05).toFixed(2)} vs ${n.y})`);
  }
  // 2. the course must be connected, start → checkpoints → sofa
  const targets = [...stage.checkpoints, stage.finish];
  let from = nav.id('start');
  let total = 0;
  for (const t of targets) {
    const d = nav.field(t.node).dist[from];
    if (!isFinite(d)) fail(`no route to ${t.name}`);
    total += d;
    from = t.node;
  }
  for (const s of stage.starts) if (world.pointInSolid(s.x, s.y + 0.3, s.z, T.radius)) fail('start spot inside a solid');
  for (const h of stage.hazards) if (world.pointInSolid(h.x, h.y + 0.2, h.z, 0.05)) fail(`hazard ${h.type} at ${h.x},${h.z} inside a solid`);
  console.log(`  ${links} links ok · course ${total.toFixed(0)} m: ${targets.map((t) => t.name).join(' → ')}`);

  // 3. full races with four AI babies
  const times = [];
  let falls = 0;
  const seeds = 12;
  for (let seed = 1; seed <= seeds; seed++) {
    const race = new Race(def.build(), { seed, allAI: true });
    race.start();
    const inp = makeInput();
    let t = 0;
    while (race.finishedCount < 4 && t < 240) {
      race.step(DT, inp);
      t += DT;
      for (const r of race.racers) {
        for (const e of r.baby.events) if (e.type === 'fall') falls++;
        r.baby.events.length = 0;
        const b = r.baby;
        if (b.y < -0.5 || b.x < stage.bounds.x0 - 0.5 || b.x > stage.bounds.x1 + 0.5 || b.z < stage.bounds.z0 - 0.5 || b.z > stage.bounds.z1 + 0.5) {
          fail(`seed ${seed}: ${r.name} escaped the house at ${b.x.toFixed(1)}, ${b.y.toFixed(1)}, ${b.z.toFixed(1)}`);
          t = 999;
        }
      }
      race.events.length = 0;
    }
    if (race.finishedCount < 4) {
      const stuck = race.racers.filter((r) => !r.finished).map((r) => `${r.name}@(${r.baby.x.toFixed(1)},${r.baby.y.toFixed(1)},${r.baby.z.toFixed(1)}) cp${r.cp} ${r.baby.state}`);
      fail(`seed ${seed}: only ${race.finishedCount}/4 finished — ${stuck.join('; ')}`);
    }
    for (const r of race.racers) if (r.finished) times.push(r.time);
  }
  times.sort((a, b) => a - b);
  if (times.length) {
    console.log(`  ${seeds} AI races: fastest ${times[0].toFixed(1)}s · median ${times[times.length >> 1].toFixed(1)}s · slowest ${times[times.length - 1].toFixed(1)}s · ${(falls / (seeds * 4)).toFixed(1)} falls per baby`);
  }
}

// --- the sculpted toddler: every mesh must be one closed, seamless surface, fully rigged ---
console.log('\n👶 Baby sculpt');
function openEdges(m) {
  const seen = new Map();
  for (let t = 0; t < m.index.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = m.index[t + e];
      const b = m.index[t + ((e + 1) % 3)];
      const key = a < b ? a * 1e6 + b : b * 1e6 + a;
      seen.set(key, (seen.get(key) || 0) + 1);
    }
  }
  let open = 0;
  for (const c of seen.values()) if (c === 1) open++;
  return open;
}
{
  const t0 = performance.now();
  const baby = buildBaby();
  const parts = { skin: baby.skin, nappy: baby.nappy, waistband: baby.band };
  for (const style of ['curl', 'tuft', 'bowl', 'bow']) parts[`hair (${style})`] = buildHair(style);
  const ms = performance.now() - t0;
  for (const [name, m] of Object.entries(parts)) {
    const open = openEdges(m);
    if (open) fail(`${name}: ${open} open edges (the surface has a hole, or touches its sculpting box)`);
    for (const v of m.position) if (!Number.isFinite(v)) { fail(`${name}: bad vertex`); break; }
  }
  const { skinIndex, skinWeight } = baby.skin;
  const used = new Set();
  for (let v = 0; v < skinWeight.length; v += 4) {
    const sum = skinWeight[v] + skinWeight[v + 1] + skinWeight[v + 2] + skinWeight[v + 3];
    if (Math.abs(sum - 1) > 1e-3) { fail('skin: weights do not add up to 1'); break; }
    used.add(skinIndex[v]);
  }
  if (used.size !== RIG.length) fail(`skin: only ${used.size}/${RIG.length} bones move any skin`);
  console.log(`  skin ${baby.skin.position.length / 3} vertices · nappy ${baby.nappy.position.length / 3} · ${RIG.length} bones · sculpted in ${ms.toFixed(0)} ms`);
}

console.log(failures ? `\n${failures} problem(s) found` : '\nAll houses and the baby OK ✔');
process.exit(failures ? 1 : 0);
