import { makeInput } from './baby.js';
import { angDiff, clamp, mulberry32 } from './util.js';

/**
 * Rival baby brain. It plays through the very same inputs as the player
 * (W / Shift / A-D / Space), so rivals wobble, trip and fall for real.
 */
export class AIDriver {
  constructor(racer, race, { skill = 0.5, seed = 1 } = {}) {
    this.racer = racer;
    this.race = race;
    this.baby = racer.baby;
    this.skill = skill;
    this.rng = mulberry32(seed * 104729 + 7);
    this.inp = makeInput();
    this.path = [];
    this.pi = 0;
    this.replanT = 0;
    this.targetRef = null;
    this.lane = (this.rng() - 0.5) * 2;
    this.obsLean = 0;
    this.obsVel = 0;
    this.lag = 0.3 - skill * 0.14;
    this.distracted = 0;
    this.fumble = 0;
    this.fumbleDir = 1;
    this.nextDistract = 2 + this.rng() * 4;
    this.burst = 1;
    this.burstT = 1 + this.rng() * 2;
    this.mashT = 0;
    this.stuckT = 0;
    this.lastX = 0;
    this.lastZ = 0;
    this.checkT = 0;
    this.wiggle = 0;
    this.jumpSeen = new Map();
  }

  update(dt) {
    const b = this.baby;
    const inp = this.inp;
    const rng = this.rng;
    inp.fwd = true;
    inp.sprint = false;
    inp.lean = 0;
    inp.jump = false;
    inp.down = false;
    inp.aimYaw = b.yaw;
    if (this.racer.finished) {
      inp.fwd = false;
      return inp;
    }

    // --- where to? ---
    const target = this.race.targetOf(this.racer);
    this.replanT -= dt;
    if (this.replanT <= 0 || this.targetRef !== target) {
      this.path = this.race.nav.pathFrom(b.x, b.y, b.z, target.node);
      this.pi = 0;
      this.replanT = 0.7 + rng() * 0.5;
      this.targetRef = target;
    }
    let p = this.path[this.pi];
    while (p && this.pi < this.path.length - 1 && Math.hypot(p.x - b.x, p.z - b.z) < 0.5 && Math.abs(p.y - b.y) < 0.8) {
      p = this.path[++this.pi];
    }
    if (!p) {
      inp.fwd = false;
      return inp;
    }
    const nx = this.path[this.pi + 1];
    let tx = p.x;
    let tz = p.z;
    if (nx) {
      // Each rival keeps to its own side of the corridor.
      const dx = nx.x - p.x;
      const dz = nx.z - p.z;
      const l = Math.hypot(dx, dz) || 1;
      tx += (-dz / l) * this.lane * p.w;
      tz += (dx / l) * this.lane * p.w;
    }
    const dist = Math.hypot(tx - b.x, tz - b.z);
    inp.aimYaw = Math.atan2(tx - b.x, tz - b.z);
    const off = Math.abs(angDiff(inp.aimYaw, b.yaw));

    let turnAhead = 0;
    if (nx) turnAhead = Math.abs(angDiff(Math.atan2(nx.x - p.x, nx.z - p.z), inp.aimYaw));

    // --- how fast? sprint in bursts, ease off for corners and when wobbling ---
    this.burstT -= dt;
    if (this.burstT <= 0) {
      this.burst = this.burst ? 0 : 1;
      this.burstT = this.burst ? 1.2 + rng() * (1.5 + this.skill * 3) : 0.3 + rng() * (1.3 - this.skill);
    }
    const cornering = dist < 0.7 + this.skill * 0.9 && turnAhead > 0.9;
    // Careful babies ease off when they feel the wobble; reckless ones keep charging.
    const nerve = 0.5 + (1 - this.skill) * 0.4;
    const steady = this.distracted > 0 || Math.abs(this.obsLean) < nerve;
    inp.sprint = this.burst === 1 && off < 0.45 && steady && !cornering;
    if (off > 1.5 && b.speed > 2.2) inp.fwd = false;
    if (b.onStairs) inp.sprint = this.skill > 0.5;

    // --- balance: a child's PD controller with slow reactions and lapses ---
    const a = Math.min(1, dt / this.lag);
    this.obsLean += (b.lean - this.obsLean) * a;
    this.obsVel += (b.leanVel - this.obsVel) * a;
    this.nextDistract -= dt;
    if (this.nextDistract <= 0) {
      // "Ooh, a toy!" The clumsier the baby, the longer it forgets to balance.
      this.distracted = 0.5 + rng() * (1.9 - this.skill * 1.3);
      this.nextDistract = 2.5 + rng() * (3 + this.skill * 6);
      // ...and it starts the lapse by mashing the wrong lean key for a moment.
      this.fumble = rng() < 0.75 - this.skill * 0.5 ? 0.1 + (1 - this.skill) * 0.16 : 0;
      this.fumbleDir = rng() < 0.5 ? -1 : 1;
    }
    if (this.distracted > 0) {
      this.distracted -= dt;
      if (this.fumble > 0) {
        this.fumble -= dt;
        inp.lean = this.fumbleDir;
      }
    } else {
      const u = -(this.obsLean * 3.0 + this.obsVel * 0.5);
      inp.lean = u > 0.25 ? 1 : u < -0.25 ? -1 : 0;
    }

    // --- down? mash to get up ---
    if (b.state === 'fall') {
      this.mashT -= dt;
      if (this.mashT <= 0) {
        inp.jump = true;
        this.mashT = 1 / (2 + this.skill * 4.5);
      }
    }

    // --- toys on the floor: sometimes hop over them ---
    if (b.state === 'run' && b.grounded) {
      const fx = Math.sin(b.yaw);
      const fz = Math.cos(b.yaw);
      for (const h of this.race.hazards) {
        if (!h.active || (h.type !== 'blocks' && h.type !== 'roomba' && h.type !== 'shoes')) continue;
        if (Math.abs(h.y - b.y) > 0.3) continue;
        const dx = h.x - b.x;
        const dz = h.z - b.z;
        const d = Math.hypot(dx, dz);
        const reach = 0.45 + b.speed * 0.2;
        if (d > reach + h.r || d < 0.05 || (dx * fx + dz * fz) / d < 0.8) continue;
        let will = this.jumpSeen.get(h);
        if (will === undefined || will.until < this.race.time) {
          will = { yes: rng() < 0.35 + this.skill * 0.5, until: this.race.time + 3 };
          this.jumpSeen.set(h, will);
        }
        if (will.yes) inp.jump = true;
      }
    }

    // --- stuck? wiggle free, and as a last resort hop back onto the route ---
    this.checkT += dt;
    if (this.checkT > 0.75) {
      const moved = Math.hypot(b.x - this.lastX, b.z - this.lastZ);
      this.lastX = b.x;
      this.lastZ = b.z;
      this.checkT = 0;
      if (b.state === 'run' && moved < 0.25) this.stuckT += 0.75;
      else this.stuckT = 0;
      if (this.stuckT >= 1.5) {
        this.wiggle = 0.5;
        this.wiggleDir = rng() < 0.5 ? -1 : 1;
        this.replanT = 0;
      }
      if (this.stuckT >= 5) {
        b.x = p.x;
        b.y = p.y;
        b.z = p.z;
        this.stuckT = 0;
      }
    }
    if (this.wiggle > 0) {
      this.wiggle -= dt;
      inp.aimYaw += this.wiggleDir * 1.3;
      inp.jump = inp.jump || this.wiggle > 0.4;
      inp.sprint = false;
    }
    inp.lean = clamp(inp.lean, -1, 1);
    return inp;
  }
}
