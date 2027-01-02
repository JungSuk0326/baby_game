import { STEP_DOWN } from './world.js';
import { clamp, lerp, smoothstep, angDiff, mulberry32, gauss } from './util.js';

/**
 * Tuning for the toddler. The core idea: below `stableSpeed` the baby
 * rights itself, above it the wobble feeds on itself (an inverted pendulum),
 * so sprinting is a constant fight for balance.
 */
export const T = {
  radius: 0.18,
  height: 0.8,
  slideHeight: 0.42,

  walkSpeed: 2.5,
  sprintSpeed: 4.4,
  turboMul: 1.2,
  accel: 6.5,
  decel: 8,
  brake: 13,
  latGrip: 16,
  gravity: 13,
  jumpV: 3.2,

  turnSlow: 10, // rad/s the body can turn when standing
  turnFast: 3.6, // ... and at full sprint

  stableSpeed: 2.75, // at or below this the baby rights itself
  wildSpeed: 3.7, // from here up the wobble is fully unstable
  kStable: 18,
  kUnstable: 7.2,
  leanDamp: 3.2,
  centrif: 0.45,
  leanInput: 8.5,
  leanDrift: 0.3,
  stepNoise: 0.45,
  landJolt: 0.9,

  bonkSpeed: 2.9,
  downTime: 1.7,
  minDown: 0.55,
  mash: 0.17,
  getupTime: 0.35,

  slideFric: 2.3,
  slideMinStart: 1.3,

  stairsUp: 2.0,
  stairsUpSprint: 2.7,
  stairsDown: 3.6,
};

const contacts = [0, 1, 2, 3].map(() => ({ nx: 0, nz: 0, s: null }));

export function makeInput() {
  return { fwd: false, sprint: false, lean: 0, jump: false, down: false, aimYaw: 0 };
}

export class Baby {
  constructor(id, seed = 1) {
    this.id = id;
    this.rng = mulberry32(seed * 7919 + 13);
    this.events = [];
    this.speedMul = 1;
    this.reset(0, 0, 0, 0);
  }

  reset(x, y, z, yaw) {
    this.x = x; this.y = y; this.z = z;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.yaw = yaw; this.yawRate = 0;
    this.lean = 0; this.leanVel = 0;
    this.state = 'run';
    this.stateT = 0;
    this.frozen = false;
    this.grounded = true;
    this.groundSolid = null;
    this.onStairs = false;
    this.stairsDir = 0;
    this.stepPhase = 0;
    this.nextStep = 1;
    this.foot = 1;
    this.h = T.height;
    this.slideCd = 0;
    this.grace = 0;
    this.turbo = 0;
    this.downLeft = 0;
    this.fallDir = 1;
    this.fallKind = 'side';
    this.speed = 0;
    this.grip = 1;
    this.squash = 0;
    this.sprinting = false;
    this.seat = null;
    this.finFrom = null;
    this.events.length = 0;
  }

  emit(type, v = 0) {
    this.events.push({ type, v });
  }

  get stable() {
    return this.onStairs || this.turbo > 0 || this.grace > 0;
  }

  fall(kind = 'side', dir = 0) {
    if (this.state === 'fall' || this.state === 'getup' || this.state === 'finish' || this.state === 'seated') return;
    this.state = 'fall';
    this.stateT = 0;
    this.fallKind = kind;
    this.fallDir = dir || (this.lean >= 0 ? 1 : -1);
    this.downLeft = T.downTime;
    this.h = T.slideHeight;
    this.turbo = 0;
    if (kind !== 'bonk') {
      this.vx *= 0.55;
      this.vz *= 0.55;
    }
    this.emit('fall');
  }

  /** Tripped on something: a shove to the balance that a fast baby rarely survives. */
  stumble(power = 1) {
    if (this.state !== 'run' || this.stable) return false;
    const side = Math.abs(this.lean) > 0.05 ? Math.sign(this.lean) : this.rng() < 0.5 ? -1 : 1;
    this.leanVel += side * 2.6 * power;
    this.lean += side * 0.22 * power;
    this.vx *= 0.62;
    this.vz *= 0.62;
    this.emit('stumble');
    return true;
  }

  /** Forced bum-slide (stepping on a toy car). */
  zoom(speed) {
    if (this.state !== 'run' && this.state !== 'slide') return;
    const s = Math.max(speed, Math.hypot(this.vx, this.vz));
    this.vx = Math.sin(this.yaw) * s;
    this.vz = Math.cos(this.yaw) * s;
    this.state = 'slide';
    this.stateT = 0;
    this.h = T.slideHeight;
    this.emit('zoom');
  }

  sitOn(seat) {
    this.state = 'finish';
    this.stateT = 0;
    this.seat = seat;
    this.finFrom = { x: this.x, y: this.y, z: this.z, yaw: this.yaw };
    this.vx = this.vy = this.vz = 0;
    this.lean = this.leanVel = 0;
    this.turbo = 0;
    this.emit('sit');
  }

  step(dt, inp, world) {
    this.stateT += dt;
    if (this.slideCd > 0) this.slideCd -= dt;
    if (this.grace > 0) this.grace -= dt;
    if (this.turbo > 0) this.turbo -= dt;
    this.squash *= Math.exp(-dt * 9);

    if (this.state === 'seated') {
      this.speed = 0;
      return;
    }
    if (this.state === 'finish') {
      this._finish();
      return;
    }
    if (this.frozen) {
      this.yaw += clamp(angDiff(inp.aimYaw, this.yaw), -6 * dt, 6 * dt);
      this.speed = 0;
      this.sprinting = false;
      return;
    }

    const sp = Math.hypot(this.vx, this.vz);
    this.grip = world.gripAt(this.x, this.y, this.z);

    if (this.state === 'run') this._run(dt, inp, world, sp);
    else if (this.state === 'slide') this._slide(dt, inp, world, sp);
    else this._down(dt, inp, world, sp);

    // --- move & bump ---
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const n = world.collide(this, T.radius, this.h, contacts);
    for (let i = 0; i < n; i++) {
      const c = contacts[i];
      const vn = this.vx * c.nx + this.vz * c.nz;
      if (vn >= 0) continue;
      const impact = -vn;
      this.vx -= vn * c.nx;
      this.vz -= vn * c.nz;
      if (this.state !== 'run' || c.s.soft) continue;
      if (impact > T.bonkSpeed && this.turbo <= 0) {
        this.vx = c.nx * 1.3;
        this.vz = c.nz * 1.3;
        this.fall('bonk');
        this.emit('bonk');
      } else if (impact > 1.1 && !this.stable) {
        this.leanVel += (this.rng() < 0.5 ? -1 : 1) * impact * 0.3;
        this.emit('bump', impact);
      }
    }

    // --- up & down ---
    const gy = world.groundAt(this.x, this.z, this.y);
    if (this.grounded) {
      if (this.vy > 0) {
        this.grounded = false;
        this.y += this.vy * dt;
      } else if (gy >= this.y - STEP_DOWN) {
        this.y = gy;
        this.groundSolid = world.gSolid;
        this.vy = 0;
      } else {
        this.grounded = false;
        this.vy = 0;
      }
    } else {
      this.vy -= T.gravity * dt;
      this.y += this.vy * dt;
      if (this.vy <= 0 && this.y <= gy) {
        const impact = -this.vy;
        this.y = gy;
        this.vy = 0;
        this.grounded = true;
        this.groundSolid = world.gSolid;
        this.squash = Math.min(0.35, impact * 0.07);
        this.emit('land', impact);
        if (this.state === 'run') {
          if (impact > 7.5) this.fall('bonk');
          else if (!this.stable) this.leanVel += gauss(this.rng) * T.landJolt * (0.25 + clamp(sp / T.sprintSpeed, 0, 1));
        }
      }
    }
    this.speed = Math.hypot(this.vx, this.vz);
  }

  _run(dt, inp, world, sp) {
    const spN = clamp(sp / T.sprintSpeed, 0, 1);
    const air = this.grounded ? 1 : 0.3;

    // The camera (aim) turns instantly; the wobbly body catches up.
    const maxTurn = lerp(T.turnSlow, T.turnFast, spN) * (this.grounded ? 1 : 0.5) * dt;
    const turn = clamp(angDiff(inp.aimYaw, this.yaw), -maxTurn, maxTurn);
    this.yaw += turn;
    this.yawRate = turn / dt;
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const rx = -fz;
    const rz = fx;

    let target = 0;
    if (inp.fwd) target = inp.sprint ? T.sprintSpeed : T.walkSpeed;
    if (this.turbo > 0 && inp.fwd) target = T.sprintSpeed * T.turboMul;

    // Stairs: crawl up on all fours, bump down on the diaper.
    const g = this.groundSolid;
    const onStairs = this.grounded && !!g && g.stairs;
    let stairsDir = 0;
    if (onStairs) {
      const up = g.ramp.b > g.ramp.a ? 1 : -1;
      const along = g.ramp.axis === 'x' ? fx : fz;
      stairsDir = along * up > 0 ? 1 : -1;
      if (inp.fwd) target = stairsDir > 0 ? (inp.sprint ? T.stairsUpSprint : T.stairsUp) : T.stairsDown;
    }
    this.onStairs = onStairs;
    this.stairsDir = stairsDir;
    const stable = this.stable;

    target *= this.speedMul * (1 - 0.15 * this.lean * this.lean);
    if (inp.down) target = 0;
    this.sprinting = inp.fwd && (inp.sprint || this.turbo > 0) && !onStairs;

    // Forward speed follows the legs; sideways, the lean drags the baby off line.
    let vf = this.vx * fx + this.vz * fz;
    let vr = this.vx * rx + this.vz * rz;
    const fr = (inp.down ? T.brake : target > vf ? T.accel : T.decel) * this.grip * air;
    vf += clamp(target - vf, -fr * dt, fr * dt);
    const drift = stable ? 0 : this.lean * sp * T.leanDrift;
    const lr = T.latGrip * this.grip * air;
    vr += clamp(drift - vr, -lr * dt, lr * dt);
    this.vx = fx * vf + rx * vr;
    this.vz = fz * vf + rz * vr;

    // Balance.
    let acc;
    if (stable) {
      acc = -30 * this.lean - 9 * this.leanVel;
    } else {
      const s = clamp((sp - T.stableSpeed) / (T.wildSpeed - T.stableSpeed), 0, 1);
      const k = lerp(-T.kStable, T.kUnstable, s);
      acc = k * this.lean - T.leanDamp * this.leanVel + T.centrif * this.yawRate * sp + inp.lean * T.leanInput * air;
    }
    this.leanVel += acc * dt;
    const before = Math.abs(this.lean);
    this.lean += this.leanVel * dt;
    const after = Math.abs(this.lean);
    if (before < 0.62 && after >= 0.62) this.emit('wobble');

    // Footsteps: every step at speed is a little gamble.
    if (this.grounded && sp > 0.35) {
      this.stepPhase += (onStairs ? 4.2 : 2.4 + sp * 0.85) * dt;
      if (this.stepPhase >= this.nextStep) {
        this.nextStep = Math.floor(this.stepPhase) + 1;
        this.foot = -this.foot;
        if (!stable) this.leanVel += gauss(this.rng) * T.stepNoise * smoothstep(2.0, T.sprintSpeed, sp);
        this.emit('step', spN);
      }
    }

    if (after >= 1) {
      this.fall('side', Math.sign(this.lean));
      return;
    }
    if (inp.jump && this.grounded && !onStairs) {
      this.vy = T.jumpV;
      this.emit('jump');
    } else if (inp.down && this.grounded && !onStairs && sp > T.slideMinStart && this.slideCd <= 0) {
      this.state = 'slide';
      this.stateT = 0;
      this.h = T.slideHeight;
      this.emit('slide');
    }
  }

  _slide(dt, inp, world, sp) {
    const turn = clamp(angDiff(inp.aimYaw, this.yaw), -2.6 * dt, 2.6 * dt);
    this.yaw += turn;
    this.yawRate = turn / dt;
    this.onStairs = false;
    this.sprinting = false;
    if (sp > 0.01) {
      const va = Math.atan2(this.vx, this.vz);
      const na = va + clamp(angDiff(this.yaw, va), -1.7 * dt, 1.7 * dt);
      const ns = Math.max(0, sp - T.slideFric * (0.45 + 0.55 * this.grip) * dt);
      this.vx = Math.sin(na) * ns;
      this.vz = Math.cos(na) * ns;
      sp = ns;
    }
    this.lean += (0 - this.lean) * Math.min(1, 10 * dt);
    this.leanVel = 0;
    const wantsUp = (!inp.down && this.stateT > 0.28) || sp < 0.75;
    if (wantsUp) {
      if (!world.blockedAbove(this.x, this.z, T.radius, this.y + T.slideHeight - 0.02, this.y + T.height)) {
        this.state = 'run';
        this.stateT = 0;
        this.h = T.height;
        this.slideCd = 0.45;
        this.grace = 0.35;
        this.emit('slideEnd');
      } else if (sp < 1.0) {
        // Stuck under a table: keep scooting until there is head room.
        this.vx = Math.sin(this.yaw) * 1.0;
        this.vz = Math.cos(this.yaw) * 1.0;
      }
    }
  }

  _down(dt, inp, world, sp) {
    this.yawRate = 0;
    this.onStairs = false;
    this.sprinting = false;
    if (sp > 0) {
      const ns = Math.max(0, sp - 6 * dt);
      this.vx *= ns / sp;
      this.vz *= ns / sp;
    }
    if (this.state === 'fall') {
      if (inp.jump) {
        this.downLeft -= T.mash;
        this.emit('mash');
      }
      this.downLeft -= dt;
      if (this.stateT > T.minDown && this.downLeft <= 0) {
        if (world.blockedAbove(this.x, this.z, T.radius, this.y + T.slideHeight - 0.02, this.y + T.height)) {
          this.vx = Math.sin(this.yaw) * 1.0;
          this.vz = Math.cos(this.yaw) * 1.0;
        } else {
          this.state = 'getup';
          this.stateT = 0;
          this.emit('getup');
        }
      }
    } else if (this.stateT > T.getupTime) {
      this.state = 'run';
      this.stateT = 0;
      this.h = T.height;
      this.lean = 0;
      this.leanVel = 0;
      this.grace = 0.9;
    }
  }

  _finish() {
    const t = clamp(this.stateT / 0.75, 0, 1);
    const e = t * t * (3 - 2 * t);
    const f = this.finFrom;
    const s = this.seat;
    this.x = lerp(f.x, s.x, e);
    this.z = lerp(f.z, s.z, e);
    this.y = lerp(f.y, s.y, e) + Math.sin(t * Math.PI) * 0.35;
    this.yaw = f.yaw + angDiff(s.yaw, f.yaw) * e;
    this.speed = 0;
    this.grounded = true;
    if (t >= 1) {
      this.state = 'seated';
      this.stateT = 0;
      this.emit('seated');
    }
  }
}
