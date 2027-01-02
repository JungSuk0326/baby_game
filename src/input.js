import { makeInput } from './sim/baby.js';
import { clamp } from './sim/util.js';

/**
 * Keyboard + mouse.
 *   Mouse        look / steer (pointer lock)
 *   W            toddle forward          Shift   sprint (wobbly!)
 *   A / D        lean left / right to keep balance
 *   S or Ctrl    plop down and slide on the nappy (also brakes)
 *   Space        hop - and mash it to get back up after a tumble
 */
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.yaw = 0;
    this.pitch = 0.24;
    this.sens = Number(localStorage.getItem('baby.sens')) || 1;
    this.jumpQueued = 0;
    this.locked = false;
    this.onLockChange = null;
    this.onKey = null;
    this.state = makeInput();

    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && this.locked) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Space') this.jumpQueued++;
      if (this.onKey) this.onKey(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      // some browsers report a wild jump right after locking - ignore it
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.yaw -= e.movementX * 0.0023 * this.sens;
      this.pitch = clamp(this.pitch + e.movementY * 0.0016 * this.sens, -0.12, 0.85);
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) this.keys.clear();
      if (this.onLockChange) this.onLockChange(this.locked);
    });
  }

  lock() {
    const p = this.canvas.requestPointerLock?.();
    if (p && p.catch) p.catch(() => {});
  }

  unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  setSens(v) {
    this.sens = v;
    localStorage.setItem('baby.sens', String(v));
  }

  down(...codes) {
    for (const c of codes) if (this.keys.has(c)) return true;
    return false;
  }

  /** Called once per fixed simulation step. */
  poll() {
    const s = this.state;
    s.fwd = this.down('KeyW', 'ArrowUp');
    s.sprint = this.down('ShiftLeft', 'ShiftRight');
    s.lean = (this.down('KeyD', 'ArrowRight') ? 1 : 0) - (this.down('KeyA', 'ArrowLeft') ? 1 : 0);
    s.down = this.down('KeyS', 'ArrowDown', 'ControlLeft', 'ControlRight');
    s.jump = this.jumpQueued > 0;
    if (s.jump) this.jumpQueued--;
    s.aimYaw = this.yaw;
    return s;
  }
}
