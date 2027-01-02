import { Baby, T, makeInput } from './baby.js';
import { AIDriver } from './ai.js';
import { clamp, mulberry32 } from './util.js';

export const RIVALS = [
  { name: '콩이', skill: 0.78, look: 1 },
  { name: '밤이', skill: 0.55, look: 2 },
  { name: '보리', skill: 0.34, look: 3 },
];

/**
 * One race on one stage: racers, checkpoints, toys on the floor, ranking.
 * Pure simulation - no rendering - so it can also run headless in tests.
 */
export class Race {
  constructor(stage, { seed = 1, playerName = '나', allAI = false, difficulty = 1 } = {}) {
    this.stage = stage;
    this.world = stage.world;
    this.nav = stage.nav;
    this.time = 0;
    this.started = false;
    this.events = [];
    this.finishedCount = 0;
    this.rng = mulberry32(seed);
    this.rankT = 0;
    this.bumpCool = [];

    this.checkpoints = stage.checkpoints;
    this.finish = stage.finish;
    this.hazards = stage.hazards.map((h, i) => ({
      ...h, id: i, active: true, timer: 0, t: 0, hx: h.x, hz: h.z, cool: new Map(),
    }));

    this.racers = [];
    const names = [playerName, ...RIVALS.map((r) => r.name)];
    for (let i = 0; i < 4; i++) {
      const baby = new Baby(i, seed * 31 + i);
      const st = stage.starts[i];
      baby.reset(st.x, st.y, st.z, st.yaw);
      baby.frozen = true;
      const racer = {
        id: i, name: names[i], baby, isPlayer: i === 0 && !allAI, look: i === 0 ? 0 : RIVALS[i - 1].look,
        cp: 0, finished: false, time: 0, place: 0, rank: i + 1, left: 0, driver: null, inp: makeInput(),
      };
      racer.inp.aimYaw = st.yaw;
      if (!racer.isPlayer) {
        const skill = i === 0 ? 0.6 : RIVALS[i - 1].skill;
        racer.driver = new AIDriver(racer, this, { skill, seed: seed * 17 + i });
        baby.speedMul = (0.8 + skill * 0.14) * difficulty;
        racer.baseMul = baby.speedMul;
      }
      this.racers.push(racer);
    }
    this.player = this.racers[0];
    this._rank();
  }

  start() {
    this.started = true;
    for (const r of this.racers) r.baby.frozen = false;
  }

  targetOf(racer) {
    return racer.cp < this.checkpoints.length ? this.checkpoints[racer.cp] : this.finish;
  }

  emit(type, racer, data) {
    this.events.push({ type, racer, data });
  }

  /** Advance one fixed step. `playerInput` drives racer 0 unless it is AI. */
  step(dt, playerInput) {
    if (this.started) this.time += dt;
    for (const r of this.racers) {
      const inp = r.isPlayer ? playerInput : r.driver.update(dt);
      r.baby.step(dt, inp, this.world);
    }
    this._bumpBabies();
    this._hazards(dt);
    this._checkpoints();
    this.rankT -= dt;
    if (this.rankT <= 0) {
      this.rankT = 0.2;
      this._rank();
    }
  }

  _bumpBabies() {
    const rs = this.racers;
    for (let i = 0; i < rs.length; i++) {
      const a = rs[i].baby;
      if (a.state === 'finish' || a.state === 'seated') continue;
      for (let j = i + 1; j < rs.length; j++) {
        const b = rs[j].baby;
        if (b.state === 'finish' || b.state === 'seated' || Math.abs(a.y - b.y) > 0.6) continue;
        let dx = b.x - a.x;
        let dz = b.z - a.z;
        let d = Math.hypot(dx, dz);
        const min = T.radius * 2;
        if (d >= min) continue;
        if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
        const nx = dx / d;
        const nz = dz / d;
        const push = (min - d) / 2;
        a.x -= nx * push; a.z -= nz * push;
        b.x += nx * push; b.z += nz * push;
        if (a.frozen || b.frozen) continue;
        const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        const pair = i * 4 + j;
        if (rel > 1.0 && (this.bumpCool[pair] || 0) <= this.time) {
          // Shoulder barge: one shove per contact, sideways relative to each baby's heading.
          // Strolling babies just jostle; it only gets dangerous at a sprint.
          this.bumpCool[pair] = this.time + 0.6;
          const k = Math.min(rel, 3.5) * 0.4;
          if (a.state === 'run' && !a.stable) a.leanVel += k * Math.sign(nx * Math.cos(a.yaw) - nz * Math.sin(a.yaw) || 1);
          if (b.state === 'run' && !b.stable) b.leanVel -= k * Math.sign(nx * Math.cos(b.yaw) - nz * Math.sin(b.yaw) || 1);
          this.emit('bump', rs[i]);
        }
      }
    }
  }

  _hazards(dt) {
    for (const h of this.hazards) {
      if (!h.active) {
        h.timer -= dt;
        if (h.timer <= 0) {
          h.active = true;
          this.emit('respawn', null, h);
        }
        continue;
      }
      if (h.type === 'roomba' && this.started) {
        // Patrols back and forth along its path.
        h.t += dt * h.speed / h.len;
        const u = h.t % 2;
        const k = u < 1 ? u : 2 - u;
        h.x = h.hx + (h.x2 - h.hx) * k;
        h.z = h.hz + (h.z2 - h.hz) * k;
      }
      for (const r of this.racers) {
        const b = r.baby;
        if (b.state !== 'run' && b.state !== 'slide') continue;
        if (b.y - h.y > 0.2 || h.y - b.y > 0.3) continue; // hopped over it, or different floor
        if (Math.hypot(b.x - h.x, b.z - h.z) > h.r + T.radius) continue;
        if (h.type === 'milk') {
          b.turbo = 3.5;
          b.lean = 0; b.leanVel = 0;
          this._take(h, 12);
          this.emit('milk', r, h);
        } else if (h.type === 'car') {
          b.zoom(5.8);
          this._take(h, 9);
          this.emit('car', r, h);
        } else if (h.type === 'roomba') {
          if ((h.cool.get(r.id) || 0) > this.time) continue;
          h.cool.set(r.id, this.time + 1.2);
          if (b.stumble(1.1)) this.emit('trip', r, h);
        } else {
          // blocks / shoes: trip if running, bowl through if sliding or turbo
          const tripped = b.stumble(1);
          this._take(h, 8);
          this.emit(tripped ? 'trip' : 'scatter', r, h);
        }
      }
    }
  }

  _take(h, respawn) {
    h.active = false;
    h.timer = respawn;
  }

  _checkpoints() {
    if (!this.started) return;
    for (const r of this.racers) {
      if (r.finished) continue;
      const b = r.baby;
      const t = this.targetOf(r);
      if (Math.abs(b.y - t.y) > 0.7 || Math.hypot(b.x - t.x, b.z - t.z) > t.r) continue;
      if (r.cp < this.checkpoints.length) {
        r.cp++;
        this.emit('cp', r, t);
      } else {
        r.finished = true;
        r.time = this.time;
        r.place = ++this.finishedCount;
        b.sitOn(this.finish.seats[r.place - 1]);
        this.emit('finish', r, t);
      }
    }
  }

  _rank() {
    for (const r of this.racers) {
      if (r.finished) {
        r.progress = 1e6 - r.place;
        r.left = 0;
        continue;
      }
      const t = this.targetOf(r);
      r.left = this.nav.distFrom(r.baby.x, r.baby.y, r.baby.z, t.node);
      r.progress = r.cp * 1000 - r.left;
    }
    const order = [...this.racers].sort((a, b) => b.progress - a.progress);
    order.forEach((r, i) => (r.rank = i + 1));

    // Gentle rubber band so the pack stays a pack.
    const p = this.player;
    if (!p.isPlayer) return;
    for (const r of this.racers) {
      if (r.isPlayer || r.finished) continue;
      let band = 1;
      if (!p.finished) {
        const lead = r.progress - p.progress; // metres ahead of the player (roughly)
        band = lead > 0 ? 1 - clamp(lead / 12, 0, 1) * 0.13 : 1 + clamp(-lead / 14, 0, 1) * 0.07;
      }
      r.baby.speedMul = r.baseMul * band;
    }
  }
}
