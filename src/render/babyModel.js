import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat, canvasTex } from './materials.js';
import { T } from '../sim/baby.js';
import { clamp, smoothstep } from '../sim/util.js';
import { buildBaby, buildHair, fuzzMask, RIG, B, NECK, LEG_REST } from './babySculpt.js';

/** Four toddlers: the player and three rivals. */
export const LOOKS = [
  { skin: 0xffd7bf, hair: 0x7a4a28, style: 'curl', accent: 0x3d8bfd, tag: '#3d8bfd', iris: ['#b87a45', '#6b3d1e'], fuzz: 0.36, badge: 'star' },
  { skin: 0xf7c9a3, hair: 0x2a1c14, style: 'tuft', accent: 0xe8453c, tag: '#e8453c', iris: ['#9a6236', '#4f2b14'], fuzz: 0.4, badge: 'bolt' },
  { skin: 0xd8a27c, hair: 0x1c1411, style: 'bowl', accent: 0x58b368, tag: '#3f9b57', iris: ['#7d4c28', '#3a1f10'], fuzz: 0, badge: 'paw', pacifier: true },
  { skin: 0xffe1cf, hair: 0xe8b25a, style: 'bow', accent: 0xff8fb1, tag: '#ff6f9c', iris: ['#7fb2d6', '#3f6f96'], fuzz: 0, badge: 'heart', lashes: true },
];

const sphere = new THREE.SphereGeometry(1, 24, 18);

function sph(parent, r, m, x, y, z, sx = 1, sy = 1, sz = 1) {
  const o = new THREE.Mesh(sphere, m);
  o.position.set(x, y, z);
  o.scale.set(r * sx, r * sy, r * sz);
  parent.add(o);
  return o;
}

function geometry(m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3));
  if (m.color) g.setAttribute('color', new THREE.BufferAttribute(m.color, 3));
  if (m.skinIndex) {
    g.setAttribute('skinIndex', new THREE.BufferAttribute(m.skinIndex, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(m.skinWeight, 4));
  }
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0), 0.8);
  return g;
}

// ---------- shared, built once ----------
let shared = null;
const perLook = [];

function sharedParts() {
  if (shared) return shared;
  const baby = buildBaby();
  // a little domed button of an eye; the picture is projected straight on from the front
  const eye = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  eye.rotateX(Math.PI / 2);
  const p = eye.attributes.position;
  const uv = eye.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 0.5 + 0.5, p.getY(i) * 0.5 + 0.5);
  shared = {
    marks: baby.marks,
    skin: geometry(baby.skin),
    skinColor: baby.skin.color,
    nappy: geometry(baby.nappy),
    band: geometry(baby.band),
    eye,
    lid: new THREE.TorusGeometry(0.031, 0.0056, 6, 18, Math.PI),
    smile: new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    disc: new THREE.CircleGeometry(1, 24),
    nappyMat: new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.95, vertexColors: true, emissive: 0xfff6ea, emissiveIntensity: 0.14 }),
    tab: new RoundedBoxGeometry(0.052, 0.021, 0.008, 2, 0.0035),
    hair: {},
  };
  shared.nappyMat.userData.shared = true;
  return shared;
}

function eyeTexture(iris) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#120c0a';
    g.fillRect(0, 0, w, h);
    const ir = g.createRadialGradient(64, 96, 4, 64, 70, 60);
    ir.addColorStop(0, iris[0]);
    ir.addColorStop(0.45, iris[1]);
    ir.addColorStop(1, '#140d0b');
    g.fillStyle = ir;
    g.beginPath();
    g.arc(64, 64, 59, 0, 7);
    g.fill();
    const pu = g.createRadialGradient(64, 60, 2, 64, 60, 31);
    pu.addColorStop(0, '#050303');
    pu.addColorStop(0.78, '#050303');
    pu.addColorStop(1, 'rgba(5,3,3,0)');
    g.fillStyle = pu;
    g.beginPath();
    g.arc(64, 60, 31, 0, 7);
    g.fill();
    const lid = g.createLinearGradient(0, 0, 0, 62);
    lid.addColorStop(0, 'rgba(0,0,0,0.8)');
    lid.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lid;
    g.fillRect(0, 0, w, 62);
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(86, 40, 15, 0, 7);
    g.fill();
    g.globalAlpha = 0.85;
    g.beginPath();
    g.arc(43, 87, 7, 0, 7);
    g.fill();
    g.globalAlpha = 1;
  });
}

/** The little picture printed on the seat of the nappy. */
function badgeTexture(kind, color) {
  return canvasTex(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = color;
    g.strokeStyle = color;
    g.lineJoin = 'round';
    g.lineWidth = 10;
    g.beginPath();
    if (kind === 'star') {
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 22 : 50;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        g.lineTo(64 + Math.cos(a) * r, 66 + Math.sin(a) * r);
      }
      g.closePath();
      g.stroke();
    } else if (kind === 'heart') {
      g.moveTo(64, 108);
      g.bezierCurveTo(8, 66, 22, 18, 64, 44);
      g.bezierCurveTo(106, 18, 120, 66, 64, 108);
    } else if (kind === 'bolt') {
      for (const [x, y] of [[74, 12], [30, 70], [58, 70], [46, 116], [98, 52], [68, 52]]) g.lineTo(x, y);
      g.closePath();
      g.stroke();
    } else {
      g.ellipse(64, 82, 30, 25, 0, 0, 7);
      for (const [x, y, r] of [[26, 50, 12], [50, 30, 13], [78, 30, 13], [102, 50, 12]]) {
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, 7);
      }
    }
    g.fill();
  });
}

function lookParts(i) {
  if (perLook[i]) return perLook[i];
  const L = LOOKS[i];
  const S = sharedParts();
  // same sculpt for everyone; only the painted tint differs (downy hair on the otherwise bald ones)
  let skinGeo = S.skin;
  if (L.fuzz) {
    const hair = new THREE.Color(L.hair);
    const skin = new THREE.Color(L.skin);
    const tint = [hair.r / skin.r, hair.g / skin.g, hair.b / skin.b];
    const pos = S.skin.attributes.position.array;
    const col = new Float32Array(S.skinColor);
    for (let v = 0; v < col.length; v += 3) {
      const f = fuzzMask(pos[v], pos[v + 1], pos[v + 2]) * L.fuzz;
      if (f <= 0) continue;
      for (let c = 0; c < 3; c++) col[v + c] *= 1 + (tint[c] - 1) * f;
    }
    skinGeo = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'skinIndex', 'skinWeight']) skinGeo.setAttribute(name, S.skin.attributes[name]);
    skinGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    skinGeo.setIndex(S.skin.index);
    skinGeo.boundingSphere = S.skin.boundingSphere;
  }
  // a little of the skin's own colour glows back out of the shadows, the way light does through real skin
  const skinMat = new THREE.MeshStandardMaterial({ color: L.skin, vertexColors: true, roughness: 0.56, emissive: L.skin, emissiveIntensity: 0.13 });
  const eyeTex = eyeTexture(L.iris);
  const eyeMat = new THREE.MeshStandardMaterial({ color: eyeTex ? 0xffffff : 0x1e1a1a, map: eyeTex, roughness: 0.12, emissive: 0xffffff, emissiveMap: eyeTex, emissiveIntensity: eyeTex ? 0.3 : 0 });
  const badgeTex = badgeTexture(L.badge, L.tag);
  const badgeMat = new THREE.MeshStandardMaterial({ map: badgeTex, transparent: true, opacity: 0.8, roughness: 0.95, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const m of [skinMat, eyeMat, badgeMat]) m.userData.shared = true;
  if (!S.hair[L.style]) S.hair[L.style] = geometry(buildHair(L.style));

  // the badge follows the curve of the padded bottom
  const n = 8;
  const R = 0.046;
  const bp = [];
  const buv = [];
  const bi = [];
  for (let j = 0; j <= n; j++) {
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      const v = j / n;
      const q = S.marks.seat((0.5 - u) * 2 * R, -0.022 + (v - 0.5) * 2 * R);
      bp.push(q[0], q[1], q[2] - 0.0012);
      buv.push(u, v);
      if (j < n && k < n) {
        const a = j * (n + 1) + k;
        bi.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1);
      }
    }
  }
  const badge = new THREE.BufferGeometry();
  badge.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  badge.setAttribute('uv', new THREE.Float32BufferAttribute(buv, 2));
  badge.setIndex(bi);
  badge.computeVertexNormals();

  perLook[i] = { skinGeo, skinMat, eyeMat, badge, badgeMat, hairGeo: S.hair[L.style] };
  return perLook[i];
}

function nameTag(text, color) {
  const t = canvasTex(256, 72, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = color;
    const r = 30;
    g.beginPath();
    g.roundRect(6, 6, w - 12, h - 12, r);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#fff';
    g.stroke();
    g.fillStyle = '#fff';
    g.font = '900 38px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 3);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
  s.scale.set(0.34, 0.096, 1);
  return s;
}

const POSE = {
  tx: 0, tz: 0, by: 0, bend: 0, twist: 0,
  legL: 0, legR: 0, kneeL: 0.06, kneeR: 0.06, footL: 0, footR: 0, splay: 0,
  armUpL: 0.46, armUpR: 0.46, armSwL: 0, armSwR: 0, elbL: 0.3, elbR: 0.3,
  hx: 0, hy: 0, hz: 0, mw: 1.15, mh: 0.5, joy: 0, ooh: 0,
};

export class BabyModel {
  constructor(look, name, isPlayer) {
    const L = LOOKS[look];
    this.look = L;
    const S = sharedParts();
    const P = lookParts(look);
    const M = S.marks;
    const accent = mat(L.accent, { rough: 0.6 });
    const hair = mat(L.hair, { rough: 0.82 });
    const dark = mat(0x2a1a14, { rough: 0.5 });

    this.root = new THREE.Group();
    this.tilt = new THREE.Group();
    this.body = new THREE.Group();
    this.body.position.y = 0.24;
    this.root.add(this.tilt);
    this.tilt.add(this.body);

    // --- skeleton ---
    const bones = RIG.map((r) => {
      const b = new THREE.Bone();
      b.position.set(r.pos[0], r.pos[1], r.pos[2]);
      b.rotation.z = r.rz;
      return b;
    });
    RIG.forEach((r, i) => {
      if (r.parent >= 0) bones[r.parent].add(bones[i]);
    });
    this.body.add(bones[0]);
    this.chest = bones[B.chest];
    this.head = bones[B.head];
    this.arms = B.arm.map((i) => bones[i]);
    this.fores = B.fore.map((i) => bones[i]);
    this.hands = B.hand.map((i) => bones[i]);
    this.legs = B.leg.map((i) => bones[i]);
    this.shins = B.shin.map((i) => bones[i]);
    this.feet = B.foot.map((i) => bones[i]);

    // --- the sculpted skin and the nappy, both bending with the skeleton ---
    const skin = new THREE.SkinnedMesh(P.skinGeo, P.skinMat);
    const nappy = new THREE.SkinnedMesh(S.nappy, S.nappyMat);
    // skinned bounds are set by hand: cheaper than measuring 40k vertices, and valid in every pose
    skin.boundingSphere = nappy.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0), 0.8);
    this.body.add(skin, nappy);
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(bones);
    skin.bind(this.skeleton);
    nappy.bind(this.skeleton);

    // waistband, tape tabs and the badge on the bottom ride on the hips
    const hips = bones[B.pelvis];
    hips.add(new THREE.Mesh(S.band, accent));
    for (const sx of [-1, 1]) {
      const a = sx * 0.62;
      const q = M.bandFront(a);
      const tab = new THREE.Mesh(S.tab, mat(0xffffff, { rough: 0.7 }));
      tab.position.set(q[0], q[1], q[2]);
      tab.rotation.y = a;
      hips.add(tab);
    }
    hips.add(new THREE.Mesh(P.badge, P.badgeMat));

    // --- face: everything here is placed in body space, on the sculpted surface ---
    const face = new THREE.Group();
    face.position.set(-NECK[0], -NECK[1], -NECK[2]);
    this.head.add(face);
    const [ex, ey, ez] = M.eye;

    this.eyes = [-1, 1].map((sx) => {
      const e = new THREE.Mesh(S.eye, P.eyeMat);
      e.position.set(sx * ex, ey, ez - 0.003);
      e.rotation.y = sx * 0.17;
      e.scale.set(0.039, 0.047, 0.014);
      face.add(e);
      return e;
    });
    // closed eyes: a sleepy curve for a blink, a happy arch for a grin
    this.lids = [-1, 1].map((sx) => {
      const l = new THREE.Mesh(S.lid, dark);
      l.position.set(sx * ex, ey - 0.004, ez + 0.006);
      l.rotation.y = sx * 0.17;
      l.visible = false;
      face.add(l);
      return l;
    });
    // "> <" eyes for when the world is spinning
    this.squints = [-1, 1].map((sx) => {
      const g = new THREE.Group();
      g.position.set(sx * ex, ey, ez + 0.01);
      g.rotation.y = sx * 0.17;
      for (const k of [-1, 1]) {
        const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.04, 4, 8), dark);
        bar.rotation.z = Math.PI / 2 + k * sx * 0.55;
        bar.position.y = k * 0.012;
        g.add(bar);
      }
      g.visible = false;
      face.add(g);
      return g;
    });
    if (L.lashes) {
      for (const sx of [-1, 1]) {
        for (const [dx, dy, rz] of [[0.034, 0.024, -0.9], [0.04, 0.01, -1.25]]) {
          const lash = new THREE.Mesh(new THREE.CapsuleGeometry(0.0028, 0.012, 3, 6), dark);
          const q = M.face(sx * (ex + dx), ey + dy);
          lash.position.set(q[0], q[1], q[2] + 0.002);
          lash.rotation.z = sx * rz;
          face.add(lash);
        }
      }
    }
    for (const sx of [-1, 1]) {
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0046, 0.024, 4, 8), hair);
      brow.position.set(sx * M.brow[0], M.brow[1], M.brow[2] + 0.0015);
      brow.rotation.set(0, sx * 0.4, Math.PI / 2 - sx * 0.2); // inner ends up: wide-eyed, never cross
      face.add(brow);
    }

    // two mouths: a wide open grin (flat on top, like a "D" on its side) and a round "o" of alarm
    this.mouthR = 0.034;
    const mouthM = mat(0x8e2f36, { rough: 0.5 });
    const tongueM = mat(0xff8a9a, { rough: 0.6 });
    const toothM = mat(0xffffff, { rough: 0.3 });
    this.smile = new THREE.Mesh(S.smile, mouthM);
    this.smile.position.set(0, M.mouth[1] + 0.009, M.mouth[2] - 0.006);
    const top = new THREE.Mesh(S.disc, mouthM);
    top.rotation.x = -Math.PI / 2;
    this.smile.add(top);
    sph(this.smile, 1, tongueM, 0, -0.74, 0.36, 0.6, 0.4, 0.62);
    for (const sx of [-1, 1]) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, 0.2), toothM);
      tooth.position.set(sx * 0.15, -0.12, 0.9);
      this.smile.add(tooth);
    }
    face.add(this.smile);
    this.mouth = sph(face, this.mouthR, mouthM, 0, M.mouth[1], M.mouth[2] - 0.005, 1.15, 0.45, 0.4);
    sph(this.mouth, 1, tongueM, 0, -0.5, 0.45, 0.62, 0.5, 0.7);
    this.mouth.visible = false;

    if (L.pacifier) {
      const p = new THREE.Group();
      p.position.set(0, M.mouth[1], M.mouth[2] + 0.012);
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 20), mat(0xfff06a, { rough: 0.3 }));
      shield.rotation.x = Math.PI / 2;
      shield.scale.set(1.25, 1, 0.8);
      p.add(shield);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 18), mat(L.accent, { rough: 0.3 }));
      ring.position.set(0, -0.012, 0.02);
      p.add(ring);
      face.add(p);
      this.dummy = true;
      this.smile.visible = false;
    }

    // --- hair ---
    face.add(new THREE.Mesh(P.hairGeo, hair));
    if (L.style === 'bow') {
      const bow = new THREE.Group();
      bow.position.set(0.02, M.crown[1] + 0.012, 0.075);
      bow.rotation.set(0.5, 0, -0.12);
      for (const sx of [-1, 1]) sph(bow, 0.036, accent, sx * 0.037, 0, 0, 1, 0.72, 0.45).rotation.z = sx * 0.35;
      sph(bow, 0.017, accent, 0, 0, 0.004);
      face.add(bow);
    }

    // dizzy stars
    this.stars = new THREE.Group();
    this.stars.position.set(0, 0.75, 0.012);
    const starM = mat(0xffd54a, { rough: 0.4, emissive: 0xffc400, ei: 0.7 });
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.03), starM);
      s.position.set(Math.cos((i * Math.PI * 2) / 3) * 0.2, 0, Math.sin((i * Math.PI * 2) / 3) * 0.2);
      this.stars.add(s);
    }
    this.stars.visible = false;
    face.add(this.stars);

    this.root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
      }
    });

    if (!isPlayer && typeof document !== 'undefined') {
      this.tag = nameTag(name, L.tag);
      this.tag.position.y = 1.04;
      this.root.add(this.tag);
    }

    this.p = { ...POSE }; // smoothed pose
    this.blinkT = 1 + Math.random() * 3;
    this.place = 0;
  }

  setCast(on) {
    if (this._cast === on) return;
    this._cast = on;
    this.root.traverse((o) => {
      if (o.isMesh) o.castShadow = on;
    });
  }

  dispose() {
    this.skeleton.dispose();
  }

  update(dt, b, time) {
    this.root.position.set(b.x, b.y, b.z);
    this.root.rotation.y = b.yaw;

    const sp = b.speed;
    const spN = clamp(sp / T.sprintSpeed, 0, 1.15);
    const ph = b.stepPhase * Math.PI;
    const swing = Math.sin(ph);
    const lift = Math.cos(ph);
    const wob = smoothstep(0.3, 0.9, Math.abs(b.lean));
    const q = { ...POSE };
    let dizzy = false;
    let k = 18;
    const st = b.state;

    if (st === 'seated') {
      // on the sofa: legs stuck straight out, feet kicking
      const win = this.place === 1;
      q.tx = -0.1;
      q.by = -0.15;
      q.splay = 0.14;
      q.legL = -1.45 + Math.sin(time * 7) * 0.16;
      q.legR = -1.45 + Math.sin(time * 7 + 2) * 0.16;
      q.kneeL = 0.3 + Math.sin(time * 7 + 1) * 0.28;
      q.kneeR = 0.3 + Math.sin(time * 7 + 3) * 0.28;
      q.footL = q.footR = -0.3;
      q.armUpL = win ? 2.45 + Math.sin(time * 11) * 0.3 : 1.0 + Math.sin(time * 6) * 0.25;
      q.armUpR = win ? 2.45 + Math.cos(time * 11) * 0.3 : 1.0 + Math.cos(time * 6) * 0.25;
      q.elbL = q.elbR = win ? 0.45 + Math.sin(time * 11) * 0.3 : 0.7;
      q.hz = Math.sin(time * 5) * 0.12;
      q.mw = 1.35;
      q.mh = 0.95;
      q.joy = win ? 1 : 0;
    } else if (st === 'finish') {
      q.legL = q.legR = -0.9;
      q.kneeL = q.kneeR = 0.7;
      q.armUpL = q.armUpR = 2.6;
      q.elbL = q.elbR = 0.2;
      q.mw = 1.3;
      q.mh = 1.0;
    } else if (st === 'fall' || st === 'getup') {
      dizzy = st === 'fall';
      if (st === 'getup') {
        const u = clamp(b.stateT / T.getupTime, 0, 1);
        q.tx = 0.5 * (1 - u);
        q.by = -0.1 * (1 - u);
        q.kneeL = q.kneeR = 0.9 * (1 - u);
        q.legL = q.legR = -0.7 * (1 - u);
        q.armUpL = q.armUpR = 0.5;
      } else if (b.stateT < 0.42) {
        // splat
        if (b.fallKind === 'bonk') {
          q.tx = -1.5;
          q.by = -0.1;
          q.legL = -1.1 + Math.sin(time * 20) * 0.3;
          q.legR = -1.1 - Math.sin(time * 20) * 0.3;
          q.kneeL = q.kneeR = 0.6;
        } else {
          q.tz = b.fallDir * 1.45;
          q.by = -0.11;
          q.legL = 0.3;
          q.legR = -0.4;
          q.kneeL = 0.3;
          q.kneeR = 0.7;
        }
        q.armUpL = q.armUpR = 1.9;
        q.elbL = q.elbR = 0.2;
        q.mw = 0.8;
        q.mh = 1.1;
        q.ooh = 1;
        k = 26;
      } else {
        // sat on the nappy, seeing stars
        q.tx = -0.42;
        q.tz = b.fallDir * 0.12;
        q.by = -0.135;
        q.splay = 0.22;
        q.legL = -1.3;
        q.legR = -1.25;
        q.kneeL = 0.25;
        q.kneeR = 0.15;
        q.footL = q.footR = -0.25;
        q.armUpL = 0.55 + Math.sin(time * 9) * 0.1;
        q.armUpR = 0.55 - Math.sin(time * 9) * 0.1;
        q.elbL = q.elbR = 0.55;
        q.hz = Math.sin(time * 5) * 0.28;
        q.hx = 0.25;
        q.bend = 0.12;
        q.mw = 0.75;
        q.mh = 0.8;
        q.ooh = 1;
        k = 12;
      }
    } else if (st === 'slide') {
      q.tx = -0.55;
      q.by = -0.13;
      q.splay = 0.12;
      q.legL = -1.4 + Math.sin(time * 15) * 0.08;
      q.legR = -1.4 - Math.sin(time * 15) * 0.08;
      q.kneeL = q.kneeR = 0.12;
      q.footL = q.footR = -0.35;
      q.armUpL = 2.3 + Math.sin(time * 19) * 0.15;
      q.armUpR = 2.3 + Math.cos(time * 17) * 0.15;
      q.elbL = q.elbR = 0.3;
      q.hx = 0.4;
      q.mw = 1.35;
      q.mh = 1.1;
      q.joy = 1;
    } else if (b.onStairs && b.stairsDir > 0) {
      // crawl up on hands and knees
      q.tx = 1.0;
      q.by = -0.08;
      q.legL = -0.75 + swing * 0.4;
      q.legR = -0.75 - swing * 0.4;
      q.kneeL = 1.35 - swing * 0.2;
      q.kneeR = 1.35 + swing * 0.2;
      q.footL = q.footR = 0.5;
      q.armSwL = -1.95 - swing * 0.45;
      q.armSwR = -1.95 + swing * 0.45;
      q.armUpL = q.armUpR = 0.15;
      q.elbL = q.elbR = 0.2;
      q.hx = -0.85;
      q.mw = 1.0;
      q.mh = 0.7;
    } else if (b.onStairs && sp > 0.5) {
      // bump-bump-bump down on the nappy
      q.tx = -0.3;
      q.by = -0.09 + Math.abs(Math.sin(time * 15)) * 0.05;
      q.legL = q.legR = -1.35;
      q.kneeL = q.kneeR = 0.3;
      q.footL = q.footR = -0.2;
      q.armUpL = 1.6 + Math.sin(time * 15) * 0.3;
      q.armUpR = 1.6 - Math.sin(time * 15) * 0.3;
      q.hz = Math.sin(time * 15) * 0.12;
      q.mw = 1.3;
      q.mh = 1.0;
    } else if (!b.grounded) {
      q.tx = 0.1;
      q.legL = -0.85;
      q.legR = -0.45;
      q.kneeL = 1.0;
      q.kneeR = 0.6;
      q.armUpL = q.armUpR = 2.5;
      q.elbL = q.elbR = 0.2;
      q.mw = 1.25;
      q.mh = 1.05;
    } else if (sp < 0.25) {
      // idle: breathe, look about, bounce while waiting for the start
      const hop = b.frozen ? Math.abs(Math.sin(time * 5 + b.id)) : 0;
      q.by = Math.sin(time * 2.3) * 0.004 + hop * 0.014;
      q.hy = Math.sin(time * 0.8 + b.id * 2) * 0.28;
      q.armUpL = q.armUpR = 0.46 + hop * 0.25;
      q.kneeL = q.kneeR = 0.06 + (1 - hop) * (b.frozen ? 0.25 : 0);
      q.legL = q.legR = -(q.kneeL - 0.06) * 0.5;
      q.bend = Math.sin(time * 2.3) * 0.02;
      q.tz = b.lean * 0.55;
    } else {
      // the toddler run: arms out like wings, belly first, knees pumping
      const amp = 0.35 + 0.6 * spN;
      const pump = 0.4 + 0.75 * spN;
      q.legL = swing * amp - 0.1;
      q.legR = -swing * amp - 0.1;
      q.kneeL = 0.2 + pump * Math.max(0, -lift);
      q.kneeR = 0.2 + pump * Math.max(0, lift);
      q.footL = -(q.legL + q.kneeL) * 0.5;
      q.footR = -(q.legR + q.kneeR) * 0.5;
      q.by = Math.abs(swing) * 0.028 * (0.4 + spN);
      q.tx = 0.05 + spN * 0.2 + (b.sprinting ? 0.08 : 0);
      q.tz = b.lean * 0.58 + swing * 0.075 * (0.35 + spN);
      q.twist = swing * 0.17 * (0.4 + spN) * (1 - wob);
      const base = 0.75 + 0.45 * spN + wob * 0.7;
      // the arm on the high side flails up, windmilling when it gets hairy
      q.armUpL = base - b.lean * 0.7 + Math.sin(time * 14) * wob * 0.55;
      q.armUpR = base + b.lean * 0.7 + Math.cos(time * 12) * wob * 0.55;
      q.armSwL = -swing * 0.45 * (1 - wob) + Math.sin(time * 16) * wob * 0.8;
      q.armSwR = swing * 0.45 * (1 - wob) + Math.cos(time * 15) * wob * 0.8;
      q.elbL = 0.55 - wob * 0.35 + Math.sin(time * 16) * wob * 0.3;
      q.elbR = 0.55 - wob * 0.35 + Math.cos(time * 15) * wob * 0.3;
      q.hz = -b.lean * 0.38 + Math.sin(ph + 0.8) * 0.05;
      q.hx = -q.tx * 0.6;
      if (wob > 0.3) {
        q.mw = 0.72;
        q.mh = 1.0;
        q.ooh = 1;
      } else if (b.sprinting) {
        q.mw = 1.3;
        q.mh = 0.95;
      }
    }

    // ease toward the target pose
    const a = 1 - Math.exp(-k * dt);
    const p = this.p;
    for (const key in q) p[key] += (q[key] - p[key]) * a;

    const sq = b.squash;
    this.tilt.rotation.set(p.tx, 0, p.tz);
    this.tilt.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    this.body.position.y = 0.24 + p.by;
    this.chest.rotation.set(p.bend, p.twist, 0);
    this.head.rotation.set(p.hx, p.hy - p.twist * 0.8, p.hz);
    const pose = [
      [p.legL, p.kneeL, p.footL, p.armSwL, p.armUpL, p.elbL],
      [p.legR, p.kneeR, p.footR, p.armSwR, p.armUpR, p.elbR],
    ];
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      const [leg, knee, foot, armSw, armUp, elb] = pose[i];
      this.legs[i].rotation.set(leg, 0, s * (LEG_REST + p.splay));
      this.shins[i].rotation.x = knee;
      this.feet[i].rotation.x = foot;
      this.arms[i].rotation.set(armSw, 0, s * armUp);
      this.fores[i].rotation.x = -elb;
      this.hands[i].rotation.x = -0.12 - elb * 0.25;
    }
    if (!this.dummy) {
      const ooh = p.ooh > 0.5;
      this.mouth.visible = ooh;
      this.smile.visible = !ooh;
      this.mouth.scale.set(this.mouthR * p.mw, this.mouthR * p.mh, this.mouthR * 0.4);
      this.smile.scale.set(this.mouthR * p.mw, this.mouthR * p.mh * 1.55, this.mouthR * 0.42);
    }

    // eyes: open, blinking, grinning shut, or spinning
    this.blinkT -= dt;
    const blink = this.blinkT < 0.12;
    if (this.blinkT < 0) this.blinkT = 1.5 + Math.random() * 3.5;
    const grin = p.joy > 0.5;
    const shut = !dizzy && (blink || grin);
    for (let i = 0; i < 2; i++) {
      this.eyes[i].visible = !dizzy && !shut;
      this.lids[i].visible = shut;
      this.lids[i].rotation.z = grin ? 0 : Math.PI;
      this.lids[i].position.y = this.eyes[i].position.y + (grin ? -0.012 : 0.006);
      this.squints[i].visible = dizzy;
    }
    this.stars.visible = dizzy && b.stateT > 0.3;
    if (this.stars.visible) this.stars.rotation.y = time * 5;
  }
}
