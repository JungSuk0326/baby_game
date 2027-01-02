import * as THREE from 'three';

const hasDOM = typeof document !== 'undefined';
const cache = new Map();

/** Plain toy-plastic material, cached by colour + options. */
export function mat(color, o = {}) {
  const key = `${color}|${o.rough ?? 0.6}|${o.metal ?? 0}|${o.emissive ?? 0}|${o.ei ?? 1}|${o.opacity ?? 1}|${o.side ?? 0}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: o.rough ?? 0.6,
      metalness: o.metal ?? 0,
      emissive: o.emissive ?? 0x000000,
      emissiveIntensity: o.ei ?? 1,
      transparent: (o.opacity ?? 1) < 1,
      opacity: o.opacity ?? 1,
      side: o.side ?? THREE.FrontSide,
    });
    m.userData.shared = true;
    cache.set(key, m);
  }
  return m;
}

/** Draw a texture on a canvas. Returns null when there is no DOM (headless tests). */
export function canvasTex(w, h, draw) {
  if (!hasDOM) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/**
 * Material from a texture. `tile` = metres covered by one repeat ([u, v] or a number);
 * world-aligned geometry reads it from userData. `fallback` colours the headless case.
 */
export function texMat(tex, fallback, tile, o = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: tex ? 0xffffff : fallback,
    map: tex,
    roughness: o.rough ?? 0.7,
    metalness: 0,
    emissive: o.emissive ?? 0x000000,
    emissiveMap: o.emissive ? tex : null,
    emissiveIntensity: o.ei ?? 1,
    side: o.side ?? THREE.FrontSide,
  });
  if (tile) m.userData.tile = tile;
  return m;
}

const rnd = (() => {
  let s = 12345;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
})();

function speckle(g, w, h, n, alpha) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

function shade(hex, k) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return `#${c.getHexString()}`;
}

export const tex = {
  wood: (base, planks = 6) =>
    canvasTex(512, 512, (g, w, h) => {
      const pw = w / planks;
      for (let i = 0; i < planks; i++) {
        let y = -rnd() * h * 0.6;
        while (y < h) {
          const len = h * (0.45 + rnd() * 0.5);
          g.fillStyle = shade(base, 0.86 + rnd() * 0.22);
          g.fillRect(i * pw, y, pw, len);
          g.strokeStyle = 'rgba(60,30,10,0.12)';
          for (let k = 0; k < 5; k++) {
            const gx = i * pw + 4 + rnd() * (pw - 8);
            g.beginPath();
            g.moveTo(gx, y);
            g.bezierCurveTo(gx + 5, y + len * 0.3, gx - 5, y + len * 0.7, gx + 2, y + len);
            g.stroke();
          }
          g.fillStyle = 'rgba(50,25,8,0.4)';
          g.fillRect(i * pw, y + len - 2, pw, 2);
          y += len;
        }
        g.fillStyle = 'rgba(50,25,8,0.35)';
        g.fillRect(i * pw, 0, 2, h);
      }
    }),

  checker: (c1, c2) =>
    canvasTex(256, 256, (g, w, h) => {
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 2; j++) {
          g.fillStyle = (i + j) % 2 ? c1 : c2;
          g.fillRect(i * w / 2, j * h / 2, w / 2, h / 2);
        }
      g.strokeStyle = 'rgba(0,0,0,0.12)';
      g.lineWidth = 3;
      g.strokeRect(0, 0, w / 2, h / 2);
      g.strokeRect(w / 2, h / 2, w / 2, h / 2);
      speckle(g, w, h, 300, 0.04);
    }),

  tiles: (c, grout, n = 4) =>
    canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = grout;
      g.fillRect(0, 0, w, h);
      const s = w / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          g.fillStyle = shade(c, 0.94 + rnd() * 0.1);
          g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
        }
    }),

  tatami: () =>
    canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = '#c9cf8e';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 3) {
        g.fillStyle = `rgba(${90 + rnd() * 40},${110 + rnd() * 40},40,0.16)`;
        g.fillRect(x, 0, 1.5, h);
      }
      g.fillStyle = '#3f5138';
      g.fillRect(0, 0, 14, h);
      g.fillRect(w - 14, 0, 14, h);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      for (let y = 6; y < h; y += 22) {
        g.fillRect(4, y, 6, 6);
        g.fillRect(w - 10, y, 6, 6);
      }
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(0, 0, w, 2);
      g.fillRect(0, h - 2, w, 2);
    }),

  stripes: (c1, c2, n = 8) =>
    canvasTex(256, 64, (g, w, h) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = i % 2 ? c1 : c2;
        g.fillRect((i * w) / n, 0, w / n + 1, h);
      }
      speckle(g, w, h, 150, 0.03);
    }),

  dots: (bg, colors) =>
    canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      let k = 0;
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          g.fillStyle = colors[k++ % colors.length];
          g.beginPath();
          g.arc(i * 64 + (j % 2 ? 48 : 16), j * 64 + 32, 11, 0, 7);
          g.fill();
        }
    }),

  stars: (bg, color) =>
    canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = color;
      const star = (cx, cy, r) => {
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const rr = i % 2 ? r * 0.45 : r;
          g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        }
        g.fill();
      };
      star(50, 60, 20); star(180, 40, 12); star(120, 140, 16); star(220, 190, 20); star(40, 210, 11);
    }),

  plain: (c, grain = 0.03) =>
    canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = c;
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 500, grain);
    }),

  /** Paper screen: wooden lattice over glowing paper, solid board at the bottom. */
  shoji: () =>
    canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = '#fbf6e6';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 600, 0.025);
      const wood = '#6b4a2f';
      g.fillStyle = wood;
      for (let i = 0; i <= 3; i++) g.fillRect((i * w) / 3 - 4, 0, 8, h);
      const rows = 6;
      const top = h * 0.8;
      for (let j = 0; j <= rows; j++) g.fillRect(0, (j * top) / rows - 3, w, 6);
      g.fillStyle = '#8a6240';
      g.fillRect(0, top, w, h - top);
      g.fillStyle = wood;
      g.fillRect(0, top, w, 8);
      g.fillRect(0, h - 10, w, 10);
      g.fillRect(0, 0, w, 10);
    }),

  fusuma: () =>
    canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = '#efe6cf';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(196,160,80,0.28)';
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        g.ellipse(40 + rnd() * 180, 150 + rnd() * 250, 50 + rnd() * 30, 12, 0, 0, 7);
        g.fill();
      }
      g.strokeStyle = '#2d241c';
      g.lineWidth = 12;
      g.strokeRect(0, 0, w, h);
      g.fillStyle = '#2d241c';
      g.beginPath();
      g.arc(w - 40, h * 0.55, 10, 0, 7);
      g.fill();
    }),

  sky: () =>
    canvasTex(128, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#6ec3ff');
      gr.addColorStop(0.7, '#d7f1ff');
      gr.addColorStop(1, '#a8e08a');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.95)';
      for (const [x, y, r] of [[30, 38, 13], [46, 32, 17], [62, 40, 12], [92, 62, 9], [104, 58, 12]]) {
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
      }
    }),

  rug: (colors, round = false) =>
    canvasTex(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < colors.length; i++) {
        g.fillStyle = colors[i];
        const k = (i / colors.length) * (w / 2 - 6);
        if (round) {
          g.beginPath();
          g.arc(w / 2, h / 2, w / 2 - 4 - k, 0, 7);
          g.fill();
        } else {
          g.fillRect(k, k, w - 2 * k, h - 2 * k);
        }
      }
    }),

  /** A child's crayon drawing, for picture frames and the fridge door. */
  drawing: (i) =>
    canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#fffdf4';
      g.fillRect(0, 0, w, h);
      g.lineWidth = 5;
      g.lineCap = 'round';
      const k = i % 4;
      if (k === 0) {
        g.strokeStyle = '#ffb300';
        g.beginPath(); g.arc(94, 32, 14, 0, 7); g.stroke();
        g.strokeStyle = '#e53935';
        g.strokeRect(28, 62, 50, 40);
        g.beginPath(); g.moveTo(22, 64); g.lineTo(53, 36); g.lineTo(84, 64); g.stroke();
        g.strokeStyle = '#43a047';
        g.beginPath(); g.moveTo(6, 110); g.lineTo(122, 110); g.stroke();
      } else if (k === 1) {
        g.strokeStyle = '#8e24aa';
        g.beginPath(); g.arc(64, 70, 30, 0, 7); g.stroke();
        g.beginPath(); g.moveTo(42, 48); g.lineTo(38, 24); g.lineTo(56, 42); g.stroke();
        g.beginPath(); g.moveTo(86, 48); g.lineTo(90, 24); g.lineTo(72, 42); g.stroke();
        g.fillStyle = '#222';
        g.beginPath(); g.arc(54, 66, 4, 0, 7); g.arc(74, 66, 4, 0, 7); g.fill();
        g.strokeStyle = '#ec407a';
        g.beginPath(); g.arc(64, 78, 8, 0.2, 2.9); g.stroke();
      } else if (k === 2) {
        const cols = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5'];
        cols.forEach((c, j) => {
          g.strokeStyle = c;
          g.beginPath(); g.arc(64, 100, 70 - j * 9, Math.PI, 0); g.stroke();
        });
      } else {
        g.strokeStyle = '#1e88e5';
        g.beginPath(); g.moveTo(64, 18); g.lineTo(44, 60); g.lineTo(84, 60); g.closePath(); g.stroke();
        g.strokeRect(46, 60, 36, 36);
        g.strokeStyle = '#e53935';
        g.beginPath(); g.moveTo(52, 100); g.lineTo(46, 118); g.moveTo(76, 100); g.lineTo(82, 118); g.stroke();
        g.fillStyle = '#fdd835';
        g.beginPath(); g.arc(20, 24, 5, 0, 7); g.arc(108, 40, 4, 0, 7); g.arc(100, 100, 5, 0, 7); g.fill();
      }
    }),

  tv: () =>
    canvasTex(256, 144, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#74d0ff');
      gr.addColorStop(1, '#c8f2ff');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#7ed957';
      g.beginPath(); g.ellipse(128, 170, 190, 70, 0, 0, 7); g.fill();
      g.fillStyle = '#ffd54f';
      g.beginPath(); g.arc(200, 40, 22, 0, 7); g.fill();
      g.fillStyle = '#ff8a65';
      g.beginPath(); g.arc(90, 92, 24, 0, 7); g.fill();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(82, 86, 6, 0, 7); g.arc(100, 86, 6, 0, 7); g.fill();
      g.fillStyle = '#333';
      g.beginPath(); g.arc(83, 87, 3, 0, 7); g.arc(101, 87, 3, 0, 7); g.fill();
    }),

  letter: (ch, bg) =>
    canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 5;
      g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = '#fff';
      g.font = 'bold 40px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(ch, w / 2, h / 2 + 3);
    }),

  scroll: () =>
    canvasTex(128, 256, (g, w, h) => {
      g.fillStyle = '#f7f0dc';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#d7e8d0';
      g.beginPath(); g.moveTo(0, 200); g.lineTo(40, 130); g.lineTo(70, 180); g.lineTo(100, 110); g.lineTo(128, 190); g.lineTo(128, 256); g.lineTo(0, 256); g.fill();
      g.fillStyle = '#e53935';
      g.beginPath(); g.arc(92, 52, 18, 0, 7); g.fill();
      g.strokeStyle = '#333';
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(20, 250); g.quadraticCurveTo(30, 170, 18, 120); g.stroke();
      g.beginPath(); g.moveTo(22, 170); g.lineTo(44, 150); g.moveTo(20, 140); g.lineTo(4, 122); g.stroke();
    }),
};

/** Shared palette so the three houses feel like one toy box. */
export const C = {
  white: 0xfffaf0,
  cream: 0xf6ead2,
  red: 0xe8453c,
  orange: 0xff8a3d,
  yellow: 0xffc93c,
  green: 0x58b368,
  mint: 0x9ad9c4,
  teal: 0x2fa4a0,
  blue: 0x3d8bfd,
  sky: 0x8fd0ff,
  navy: 0x34507d,
  purple: 0x9b6fd6,
  pink: 0xff8fb1,
  brown: 0x8a5a3c,
  darkwood: 0x5b3d2a,
  wood: 0xc68a55,
  lightwood: 0xe4b98a,
  grey: 0xb9bcc4,
  dark: 0x2f2f36,
  steel: 0xd9dee5,
};
