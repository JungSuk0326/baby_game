/**
 * All sound is synthesised with WebAudio - no asset files.
 * The AudioContext is created on the first click (browsers require a gesture).
 */
let ctx = null;
let master = null;
let musicGain = null;
let noiseBuf = null;
let muted = false;
let musicTimer = null;
let slideNode = null;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.16;
  musicGain.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.8;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, { type = 'sine', vol = 0.2, to = null, at = 0, attack = 0.005, dest = null } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest || master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, { vol = 0.2, freq = 1200, q = 1, type = 'bandpass', at = 0, to = null } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t, Math.random());
  s.stop(t + dur + 0.02);
}

export const sfx = {
  /** pitter-patter: bare feet on the floor */
  step(v = 0.5, foot = 1, mine = true) {
    const vol = (mine ? 0.12 : 0.04) * (0.5 + v);
    noise(0.05, { vol, freq: foot > 0 ? 900 : 700, q: 1.4 });
    tone(foot > 0 ? 190 : 160, 0.05, { vol: vol * 0.8, to: 90 });
  },
  jump() {
    tone(420, 0.16, { type: 'triangle', vol: 0.16, to: 880 });
  },
  land() {
    tone(140, 0.09, { vol: 0.2, to: 70 });
    noise(0.06, { vol: 0.08, freq: 500 });
  },
  wobble() {
    tone(520, 0.12, { type: 'triangle', vol: 0.1, to: 680 });
    tone(680, 0.14, { type: 'triangle', vol: 0.1, to: 470, at: 0.12 });
  },
  fall() {
    tone(150, 0.28, { vol: 0.4, to: 45 });
    noise(0.18, { vol: 0.22, freq: 380, q: 0.7 });
    tone(760, 0.3, { type: 'triangle', vol: 0.13, to: 330, at: 0.12 });
  },
  bonk() {
    tone(240, 0.12, { type: 'square', vol: 0.14, to: 110 });
    tone(1300, 0.09, { vol: 0.09, to: 900, at: 0.04 });
  },
  bump() {
    tone(210, 0.07, { vol: 0.14, to: 130 });
  },
  mash() {
    tone(540 + Math.random() * 90, 0.05, { type: 'triangle', vol: 0.09 });
  },
  getup() {
    tone(380, 0.14, { type: 'triangle', vol: 0.14, to: 760 });
  },
  trip() {
    noise(0.16, { vol: 0.18, freq: 2400, q: 2.5 });
    [880, 1180, 990, 1320].forEach((f, i) => tone(f, 0.06, { type: 'square', vol: 0.045, at: i * 0.035 }));
  },
  slide(on) {
    if (!ctx) return;
    if (on && !slideNode) {
      const s = ctx.createBufferSource();
      s.buffer = noiseBuf;
      s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1700;
      f.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      g.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + 0.08);
      s.connect(f).connect(g).connect(master);
      s.start();
      slideNode = { s, g };
    } else if (!on && slideNode) {
      const n = slideNode;
      slideNode = null;
      n.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.15);
      n.s.stop(ctx.currentTime + 0.2);
    }
  },
  zoom() {
    tone(300, 0.5, { type: 'sawtooth', vol: 0.09, to: 1300 });
    noise(0.5, { vol: 0.09, freq: 700, to: 3200, q: 1.5 });
  },
  milk() {
    [660, 880, 1100, 1320, 1760].forEach((f, i) => tone(f, 0.14, { type: 'triangle', vol: 0.12, at: i * 0.055 }));
  },
  checkpoint() {
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.24, { type: 'triangle', vol: 0.15, at: i * 0.07 }));
    tone(640, 0.14, { vol: 0.12, to: 980, at: 0.02 });
  },
  rivalCheckpoint() {
    tone(620, 0.1, { type: 'triangle', vol: 0.05 });
  },
  beep(go) {
    tone(go ? 1047 : 523, go ? 0.5 : 0.16, { type: 'square', vol: 0.11 });
    if (go) tone(1568, 0.5, { type: 'triangle', vol: 0.1 });
  },
  win() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i === 6 ? 0.7 : 0.16, { type: 'triangle', vol: 0.18, at: i * 0.13 }));
    [262, 330, 392].forEach((f) => tone(f, 1.0, { vol: 0.09, at: 0.78 }));
  },
  finish() {
    [659, 587, 523, 587, 659].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.15, at: i * 0.15 }));
  },
  giggle() {
    for (let i = 0; i < 4; i++) tone(820 + i * 70 + Math.random() * 60, 0.08, { type: 'triangle', vol: 0.08, to: 1000 + i * 60, at: i * 0.09 });
  },
};

/* ---- a little nursery tune on a toy piano ---- */
const N = { C4: 262, D4: 294, E4: 330, F4: 349, G4: 392, A4: 440, B4: 494, C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, C3: 131, F3: 175, G3: 196, A3: 220, E3: 165, D3: 147 };
const MELODY = [
  'C5', 'E5', 'G5', 'E5', 'C5', 'E5', 'G5', null,
  'A5', 'G5', 'E5', 'C5', 'D5', null, null, null,
  'D5', 'F5', 'A5', 'F5', 'D5', 'F5', 'A5', null,
  'G5', 'F5', 'D5', 'B4', 'C5', null, 'G4', null,
  'E5', 'E5', 'G5', null, 'F5', 'F5', 'A5', null,
  'G5', 'E5', 'C5', 'E5', 'D5', null, 'G4', null,
  'C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'G5', 'E5',
  'D5', 'G4', 'B4', 'D5', 'C5', null, null, null,
];
const BASS = ['C3', 'G3', 'A3', 'G3', 'D3', 'A3', 'G3', 'G3', 'C3', 'G3', 'C3', 'G3', 'F3', 'C3', 'G3', 'C3'];

export function startMusic(bpm = 138) {
  if (!ctx || musicTimer) return;
  const step = 60 / bpm / 2;
  let i = 0;
  let next = ctx.currentTime + 0.1;
  const tick = () => {
    while (next < ctx.currentTime + 0.25) {
      const at = next - ctx.currentTime;
      const m = MELODY[i % MELODY.length];
      if (m) {
        tone(N[m], 0.28, { type: 'triangle', vol: 0.5, at, dest: musicGain });
        tone(N[m] * 2, 0.12, { vol: 0.14, at, dest: musicGain });
      }
      if (i % 4 === 0) tone(N[BASS[(i / 4) % BASS.length]], 0.3, { vol: 0.5, at, dest: musicGain });
      if (i % 4 === 2) tone(N[BASS[((i - 2) / 4) % BASS.length]] * 2, 0.12, { type: 'triangle', vol: 0.22, at, dest: musicGain });
      i++;
      next += step;
    }
  };
  musicTimer = setInterval(tick, 60);
  tick();
}

export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}
