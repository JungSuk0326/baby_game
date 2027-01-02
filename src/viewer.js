// Model viewer: the baby on its own, away from the race. Same model, same lights as the game.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BabyModel, LOOKS } from './render/babyModel.js';
import { T } from './sim/baby.js';
import { canvasTex } from './render/materials.js';
import { clamp } from './sim/util.js';

const $ = (id) => document.getElementById(id);
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

const BABIES = [
  { name: '우리 아기', note: '곱슬 한 가닥' },
  { name: '콩이', note: '삐죽 머리' },
  { name: '밤이', note: '바가지 머리 · 쪽쪽이' },
  { name: '보리', note: '양갈래 · 리본' },
];

const LAYOUTS = [
  { id: 'one', label: '한 명' },
  { id: 'four', label: '네 명 나란히' },
  { id: 'turn', label: '앞·옆·뒤' },
];
const TURN = [
  { label: '앞', yaw: 0 },
  { label: '반측면', yaw: Math.PI / 4 },
  { label: '옆', yaw: Math.PI / 2 },
  { label: '뒤', yaw: Math.PI },
];
const GAP = 0.8;

const VIEWS = [
  { id: 'paint', label: '색칠' },
  { id: 'clay', label: '찰흙' },
  { id: 'wire', label: '그물' },
];

/* ------------------------------------------------------------------ poses */
// Each pose fakes the handful of numbers the game's simulation would hand the model.
const BASE = {
  x: 0, y: 0, z: 0, yaw: 0, speed: 0, stepPhase: 0, lean: 0, state: 'run', stateT: 1, fallKind: 'trip', fallDir: 1,
  onStairs: false, stairsDir: 0, grounded: true, frozen: false, id: 0, sprinting: false, squash: 0, turbo: 0,
};
const cadence = (sp) => 2.4 + sp * 0.85; // steps per second, as in sim/baby.js
// `lift` raises a pose that the game sinks into a cushion, a stair or its own padded bottom,
// so that here it rests on the flat floor
const SEATED = { state: 'seated', lift: 0.05 };
const running = (t, speed, sprinting = false) => ({ speed, sprinting, stepPhase: t * cadence(speed) });

/** Run, go down, sit seeing stars, scramble up, and again. */
function tumble(kind) {
  const RUN = 0.9;
  const DOWN = T.downTime;
  const UP = T.getupTime;
  const LOOP = RUN + DOWN + UP + 0.45;
  return (t) => {
    const n = Math.floor(t / LOOP);
    const u = t - n * LOOP;
    const fallDir = n % 2 ? -1 : 1;
    if (u < RUN) return { ...running(t, T.sprintSpeed, true), lean: kind === 'trip' ? fallDir * (u / RUN) ** 2 * 0.95 : 0 };
    if (u < RUN + DOWN) return { state: 'fall', stateT: u - RUN, fallKind: kind, fallDir, lift: u - RUN > 0.42 ? 0.065 : kind === 'bonk' ? 0.16 : 0.1 };
    if (u < RUN + DOWN + UP) return { state: 'getup', stateT: u - RUN - DOWN };
    return {};
  };
}

const POSES = [
  { id: 'idle', label: '서 있기', b: () => ({}) },
  { id: 'ready', label: '출발 준비', b: () => ({ frozen: true }) },
  { id: 'walk', label: '아장아장', b: (t) => running(t, T.walkSpeed) },
  { id: 'run', label: '우다다', b: (t) => running(t, T.sprintSpeed, true) },
  { id: 'wobble', label: '휘청휘청', b: (t) => ({ ...running(t, T.sprintSpeed, true), lean: Math.sin(t * 2.1) * 0.88 }) },
  { id: 'slide', label: '슬라이드', b: () => ({ state: 'slide', speed: 3, lift: 0.07 }) },
  {
    id: 'jump', label: '점프',
    b: (t) => {
      const AIR = 0.55;
      const u = t % 1.25;
      if (u < AIR) return { ...running(t, 3), grounded: false, y: 0.9 * (u / AIR) * (1 - u / AIR) };
      return { ...running(t, 3), squash: 0.28 * Math.exp(-(u - AIR) * 9) };
    },
  },
  { id: 'crawl', label: '계단 오르기', b: (t) => ({ onStairs: true, stairsDir: 1, speed: 2, stepPhase: t * 4.2, lift: 0.11 }) },
  { id: 'bump', label: '계단 내려오기', b: () => ({ onStairs: true, stairsDir: -1, speed: 3 }) },
  { id: 'trip', label: '옆으로 꽈당', b: tumble('trip') },
  { id: 'bonk', label: '벽에 쿵', b: tumble('bonk') },
  { id: 'dazed', label: '어질어질', b: () => ({ state: 'fall', stateT: 1.2, lift: 0.065 }) },
  {
    id: 'goal', label: '소파로 폴짝', place: 1,
    b: (t) => {
      const RUN = 0.9;
      const HOP = 0.75;
      const u = t % 4.4;
      if (u < RUN) return running(t, T.sprintSpeed, true);
      if (u < RUN + HOP) return { state: 'finish', stateT: u - RUN, y: Math.sin(((u - RUN) / HOP) * Math.PI) * 0.35 };
      return SEATED;
    },
  },
  { id: 'win', label: '소파 1등!', place: 1, b: () => SEATED },
  { id: 'sit', label: '소파 도착', place: 2, b: () => SEATED },
];

/* ------------------------------------------------------------------ state */
const state = { look: 0, layout: 'one', pose: 'idle', view: 'paint', bones: false, spin: false, dark: false, play: true, speed: 1 };
{
  const q = new URLSearchParams(location.hash.slice(1));
  const pick = (key, list) => {
    if (list.some((o) => o.id === q.get(key))) state[key] = q.get(key);
  };
  if (q.has('look')) state.look = clamp(Number(q.get('look')) | 0, 0, LOOKS.length - 1);
  pick('layout', LAYOUTS);
  pick('pose', POSES);
  pick('view', VIEWS);
  for (const key of ['bones', 'spin', 'dark']) if (q.has(key)) state[key] = q.get(key) === '1';
  if (q.has('play')) state.play = q.get('play') !== '0';
  if (q.has('speed')) state.speed = clamp(Number(q.get('speed')) || 1, 0.1, 1.5);
}
function remember() {
  const q = new URLSearchParams({
    look: state.look, layout: state.layout, pose: state.pose, view: state.view,
    bones: +state.bones, spin: +state.spin, dark: +state.dark, play: +state.play, speed: state.speed,
  });
  history.replaceState(null, '', `#${q}`);
}

/* ------------------------------------------------------------------ scene */
const canvas = $('view');
const stageEl = $('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const BG = { light: 0xefe9df, dark: 0x2a2623 };
const scene = new THREE.Scene();
scene.background = new THREE.Color(BG.light);
const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 60);

// the game's own daylight, so colours here are the colours in the race
scene.add(new THREE.HemisphereLight(0xffffff, 0xd8b48c, 1.1));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.position.set(-0.45, 1, 0.3).multiplyScalar(6);
sun.target.position.set(0, 0.3, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.012;
Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.2, bottom: -1.4, near: 0.5, far: 14 });
scene.add(sun, sun.target);

// studio floor: the backdrop's own colour, a soft pool of light, and the shadows
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: BG.light, toneMapped: false }));
ground.rotation.x = -Math.PI / 2;
ground.renderOrder = -3;
const pool = new THREE.Mesh(
  new THREE.CircleGeometry(1, 64),
  new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    map: canvasTex(256, 256, (g) => {
      const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      r.addColorStop(0, 'rgba(255,255,255,0.75)');
      r.addColorStop(0.55, 'rgba(255,255,255,0.3)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 256, 256);
    }),
  })
);
pool.rotation.x = -Math.PI / 2;
pool.renderOrder = -2;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.24, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
floor.renderOrder = -1;
scene.add(ground, pool, floor);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.12;
controls.minDistance = 0.2;
controls.maxDistance = 14;
controls.maxPolarAngle = Math.PI * 0.97;
controls.zoomToCursor = true;
controls.autoRotateSpeed = 2.6;

/* ------------------------------------------------------------- view modes */
const clayMat = new THREE.MeshStandardMaterial({ color: 0xcfc1b3, roughness: 0.82 });
const fillMat = new THREE.MeshStandardMaterial({ color: 0xf4eee7, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const wireMat = new THREE.MeshBasicMaterial({ color: 0x4a2f1b, wireframe: true, transparent: true, opacity: 0.42, depthWrite: false });
const MESH_LAYER = 1; // the baby's meshes only: lets the wire pass leave the floor and labels alone

function applyView() {
  const flat = state.view === 'paint' ? null : state.view === 'clay' ? clayMat : fillMat;
  for (const s of slots) {
    s.model.root.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.userData.paint) o.userData.paint = o.material;
      o.layers.enable(MESH_LAYER);
      const printed = o.userData.paint.transparent && o.userData.paint.map; // the badge on the nappy
      if (printed) o.visible = !flat;
      else o.material = flat || o.userData.paint;
    });
  }
}

/** Joints as dots and bones as lines, drawn over the skin. */
class BoneView {
  constructor(model) {
    this.bones = model.skeleton.bones;
    // leaf bones get a tip so the head, hands and feet show a length too
    this.tips = [
      [model.head, new THREE.Vector3(0, 0.33, 0.01)],
      ...model.hands.map((b) => [b, new THREE.Vector3(0, -0.06, 0)]),
      ...model.feet.map((b) => [b, new THREE.Vector3(0, -0.03, 0.075)]),
    ];
    this.links = [];
    this.bones.forEach((b, i) => {
      const p = this.bones.indexOf(b.parent);
      if (p >= 0) this.links.push([p, i]);
    });
    const nl = this.links.length + this.tips.length;
    const np = this.bones.length + this.tips.length;
    this.lineGeo = new THREE.BufferGeometry();
    this.lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nl * 6), 3));
    this.dotGeo = new THREE.BufferGeometry();
    this.dotGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(np * 3), 3));
    this.group = new THREE.Group();
    const lines = new THREE.LineSegments(this.lineGeo, BoneView.lineMat);
    const dots = new THREE.Points(this.dotGeo, BoneView.dotMat);
    lines.frustumCulled = dots.frustumCulled = false;
    lines.renderOrder = 10;
    dots.renderOrder = 11;
    this.group.add(lines, dots);
  }

  update() {
    const L = this.lineGeo.attributes.position;
    const D = this.dotGeo.attributes.position;
    const v = BoneView.v;
    const at = (b) => v.setFromMatrixPosition(b.matrixWorld);
    this.bones.forEach((b, i) => {
      at(b);
      D.setXYZ(i, v.x, v.y, v.z);
    });
    let k = 0;
    for (const [p, c] of this.links) {
      at(this.bones[p]);
      L.setXYZ(k++, v.x, v.y, v.z);
      at(this.bones[c]);
      L.setXYZ(k++, v.x, v.y, v.z);
    }
    this.tips.forEach(([b, tip], i) => {
      at(b);
      L.setXYZ(k++, v.x, v.y, v.z);
      v.copy(tip).applyMatrix4(b.matrixWorld);
      L.setXYZ(k++, v.x, v.y, v.z);
      D.setXYZ(this.bones.length + i, v.x, v.y, v.z);
    });
    L.needsUpdate = D.needsUpdate = true;
  }

  dispose() {
    this.lineGeo.dispose();
    this.dotGeo.dispose();
  }
}
BoneView.v = new THREE.Vector3();
BoneView.lineMat = new THREE.LineBasicMaterial({ color: 0x1d7df2, depthTest: false, transparent: true, toneMapped: false });
BoneView.dotMat = new THREE.PointsMaterial({
  color: 0xffffff, size: 11, sizeAttenuation: false, depthTest: false, transparent: true, toneMapped: false,
  map: canvasTex(32, 32, (g) => {
    g.clearRect(0, 0, 32, 32);
    g.fillStyle = '#1d7df2';
    g.beginPath();
    g.arc(16, 16, 14, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(16, 16, 8, 0, 7);
    g.fill();
  }),
});

/* ----------------------------------------------------------------- models */
/** One baby on the floor: { model, bones, x, yaw, id, phase }. */
let slots = [];
let snap = 0; // frames left in which the pose jumps straight to its target instead of easing
let sculptMs = 0;

function clearSlots() {
  for (const s of slots) {
    scene.remove(s.model.root, s.bones.group);
    s.model.dispose();
    s.bones.dispose();
    if (s.model.tag) {
      s.model.tag.material.map.dispose();
      s.model.tag.material.dispose();
    }
  }
  slots = [];
}

function build() {
  clearSlots();
  const t0 = performance.now();
  let plan;
  if (state.layout === 'four') plan = LOOKS.map((_, i) => ({ look: i, yaw: 0, id: i, phase: i * 0.37, tag: BABIES[i].name }));
  else if (state.layout === 'turn') plan = TURN.map((a) => ({ look: state.look, yaw: a.yaw, id: 0, phase: 0, tag: a.label }));
  else plan = [{ look: state.look, yaw: 0, id: 0, phase: 0, tag: null }];
  plan.forEach((p, i) => {
    const model = new BabyModel(p.look, p.tag || '', !p.tag);
    const bones = new BoneView(model);
    scene.add(model.root, bones.group);
    slots.push({ ...p, model, bones, x: (i - (plan.length - 1) / 2) * GAP, lift: 0 });
  });
  if (!sculptMs) sculptMs = performance.now() - t0;
  const wide = ((slots.length - 1) * GAP) / 2 + 0.75;
  pool.scale.set(wide * 1.25, 1.15, 1);
  applyView();
  snap = 2;
  showStats();
}

/** The baby the camera buttons are about. */
function focus() {
  return state.layout === 'four' ? slots[state.look] : slots[0];
}

function showStats() {
  let tris = 0;
  let verts = 0;
  slots[0].model.root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry;
    verts += g.attributes.position.count;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  const n = (x) => Math.round(x).toLocaleString('ko-KR');
  $('stats').innerHTML =
    `아기 한 명 · 삼각형 ${n(tris)}개 · 꼭짓점 ${n(verts)}개 · 뼈 ${slots[0].model.skeleton.bones.length}개<br>` +
    `처음 조각하는 데 ${(sculptMs / 1000).toFixed(2)}초`;
}

/* ----------------------------------------------------------------- camera */
const orbit = (target, az, el, dist) =>
  new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(target);

function polar(pos, target) {
  const d = pos.clone().sub(target);
  const dist = d.length() || 1;
  return { az: Math.atan2(d.x, d.z), el: Math.asin(clamp(d.y / dist, -1, 1)), dist };
}

let fly = null;
function flyTo(target, az, el, dist, instant) {
  if (instant) {
    fly = null;
    controls.target.copy(target);
    camera.position.copy(orbit(target, az, el, dist));
    controls.update();
    return;
  }
  const from = polar(camera.position, controls.target);
  let turn = (az - from.az) % (Math.PI * 2);
  if (turn > Math.PI) turn -= Math.PI * 2;
  if (turn < -Math.PI) turn += Math.PI * 2;
  fly = { u: 0, from, fromT: controls.target.clone(), toT: target.clone(), turn, el, dist };
}
controls.addEventListener('start', () => {
  fly = null;
});

/** Whole line-up in frame. */
function frameAll(instant) {
  const halfW = ((slots.length - 1) * GAP) / 2 + 0.5;
  const halfH = 0.62;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dist = Math.max(halfH / t, halfW / (t * camera.aspect));
  flyTo(new THREE.Vector3(0, 0.49, 0), slots.length === 1 ? 0.32 : 0, 0.07, dist, instant);
}

const PARTS = [
  { id: 'full', label: '전신', go: () => frameAll() },
  {
    id: 'face', label: '얼굴',
    go: (s) => flyTo(s.model.head.localToWorld(new THREE.Vector3(0, 0.165, 0.03)), s.yaw + 0.22, 0.04, 1.4),
  },
  {
    id: 'hand', label: '손',
    go: (s) => flyTo(s.model.hands[1].localToWorld(new THREE.Vector3(0, -0.03, 0)), s.yaw + 0.75, 0.3, 0.55),
  },
  {
    id: 'feet', label: '발',
    go: (s) => {
      const a = s.model.feet[0].getWorldPosition(new THREE.Vector3());
      const b = s.model.feet[1].getWorldPosition(new THREE.Vector3());
      flyTo(a.add(b).multiplyScalar(0.5), s.yaw + 0.5, 0.42, 0.75);
    },
  },
  {
    id: 'tummy', label: '배·배꼽',
    go: (s) => flyTo(s.model.chest.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.06, 0)), s.yaw + 0.3, 0.1, 0.95),
  },
  {
    id: 'nappy', label: '기저귀 뒤',
    go: (s) => flyTo(s.model.legs[0].parent.getWorldPosition(new THREE.Vector3()), s.yaw + Math.PI - 0.25, 0.12, 1.15),
  },
];
const ANGLES = [
  { id: 'front', label: '앞', az: 0, el: 0.05 },
  { id: 'q', label: '반측면', az: 0.7, el: 0.12 },
  { id: 'side', label: '옆', az: Math.PI / 2, el: 0.05 },
  { id: 'back', label: '뒤', az: Math.PI, el: 0.05 },
  { id: 'top', label: '위', az: 0, el: 1.3 },
  { id: 'under', label: '아래', az: 0, el: -1.15 },
];
function lookFrom(a) {
  const now = polar(camera.position, controls.target);
  flyTo(controls.target.clone(), focus().yaw + a.az, a.el, now.dist);
}

// double-click a spot on the baby to bring it to the middle, closer
const ray = new THREE.Raycaster();
canvas.addEventListener('dblclick', (e) => {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  const meshes = [];
  for (const s of slots) s.model.root.traverse((o) => o.isMesh && o.visible && meshes.push(o));
  const hit = ray.intersectObjects(meshes, false)[0];
  if (!hit) return;
  const now = polar(camera.position, controls.target);
  flyTo(hit.point, now.az, now.el, Math.max(0.32, Math.min(now.dist * 0.55, 1.1)));
});

function resize() {
  const w = Math.max(1, stageEl.clientWidth);
  const h = Math.max(1, stageEl.clientHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stageEl);

/* --------------------------------------------------------------------- UI */
function buttons(host, items, html, onPick) {
  host.innerHTML = '';
  return items.map((it, i) => {
    const b = document.createElement('button');
    b.innerHTML = html(it, i);
    b.addEventListener('click', () => onPick(it, i));
    host.append(b);
    return b;
  });
}

const ui = {};
function paintUI() {
  ui.look.forEach((b, i) => b.classList.toggle('on', i === state.look));
  ui.layout.forEach((b, i) => b.classList.toggle('on', LAYOUTS[i].id === state.layout));
  ui.pose.forEach((b, i) => b.classList.toggle('on', POSES[i].id === state.pose));
  ui.view.forEach((b, i) => b.classList.toggle('on', VIEWS[i].id === state.view));
  $('btnBones').classList.toggle('on', state.bones);
  $('btnSpin').classList.toggle('on', state.spin);
  $('btnDark').classList.toggle('on', state.dark);
  $('btnPlay').textContent = state.play ? '⏸ 멈춤' : '▶ 재생';
  $('speed').value = state.speed;
  $('speedVal').textContent = `${state.speed.toFixed(2)}×`;
  document.body.classList.toggle('dark', state.dark);
  scene.background.set(state.dark ? BG.dark : BG.light);
  ground.material.color.copy(scene.background);
  pool.material.opacity = state.dark ? 0.16 : 1;
  floor.material.opacity = state.dark ? 0.45 : 0.24;
  controls.autoRotate = state.spin;
  remember();
}

function set(patch, rebuild) {
  Object.assign(state, patch);
  if (rebuild) {
    build();
    if ('layout' in patch) frameAll();
  } else {
    applyView();
  }
  if ('pose' in patch && !state.play) snap = 2; // nothing eases while time stands still
  paintUI();
}

function wireUI() {
  ui.look = buttons(
    $('uiLook'), BABIES,
    (b, i) => `<i class="dot" style="background:${hex(LOOKS[i].skin)};--hair:${hex(LOOKS[i].hair)}"></i><span>${b.name}<small>${b.note}</small></span>`,
    (_, i) => set({ look: i }, state.layout !== 'four')
  );
  ui.layout = buttons($('uiLayout'), LAYOUTS, (l) => l.label, (l) => set({ layout: l.id }, true));
  ui.pose = buttons($('uiPose'), POSES, (p) => p.label, (p) => set({ pose: p.id }));
  ui.view = buttons($('uiView'), VIEWS, (v) => v.label, (v) => set({ view: v.id }));
  buttons($('uiPart'), PARTS, (p) => p.label, (p) => p.go(focus()));
  buttons($('uiAngle'), ANGLES, (a) => a.label, (a) => lookFrom(a));
  $('btnBones').addEventListener('click', () => set({ bones: !state.bones }));
  $('btnSpin').addEventListener('click', () => set({ spin: !state.spin }));
  $('btnDark').addEventListener('click', () => set({ dark: !state.dark }));
  $('btnPlay').addEventListener('click', () => set({ play: !state.play }));
  $('speed').addEventListener('input', (e) => set({ speed: Number(e.target.value) }));
  $('btnShot').addEventListener('click', () => {
    wantShot = true;
  });
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'INPUT') return;
    const i = POSES.findIndex((p) => p.id === state.pose);
    if (e.code === 'Space') set({ play: !state.play });
    else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') set({ pose: POSES[(i + 1) % POSES.length].id });
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') set({ pose: POSES[(i + POSES.length - 1) % POSES.length].id });
    else if (e.code === 'KeyF') frameAll();
    else if (/^Digit[1-4]$/.test(e.code)) set({ look: Number(e.code.slice(5)) - 1 }, state.layout !== 'four');
    else return;
    e.preventDefault();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  });
}

/* ------------------------------------------------------------------- loop */
let wantShot = false;
let time = 0;
let last = performance.now();

function savePNG() {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `baby-${state.layout === 'four' ? 'all' : state.look + 1}-${state.pose}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, 'image/png');
}

function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(0.05, (now - last) / 1000);
  last = now;
  const dt = state.play ? real * state.speed : 0;
  time += dt;

  const pose = POSES.find((p) => p.id === state.pose);
  for (const s of slots) {
    const t = time + s.phase;
    const b = { ...BASE, ...pose.b(t), id: s.id, x: s.x, z: 0, yaw: s.yaw };
    s.lift += ((b.lift || 0) - s.lift) * (snap ? 1 : 1 - Math.exp(-14 * dt));
    b.y += s.lift;
    s.model.place = pose.place || 0;
    if (snap) {
      s.model.blinkT = 99; // no blink caught mid-way by a frozen frame
      s.model.update(1, b, t);
      s.model.blinkT = 1 + Math.random() * 3;
    } else {
      s.model.update(dt, b, t);
    }
    s.bones.group.visible = state.bones;
    if (s.model.tag) {
      const d = camera.position.distanceTo(s.model.root.position);
      const k = clamp(d / 5, 0.45, 2.4);
      s.model.tag.scale.set(0.34 * k, 0.096 * k, 1);
      s.model.tag.visible = d > 1.5;
    }
  }
  if (snap) snap--;

  if (fly) {
    fly.u = Math.min(1, fly.u + real / 0.45);
    const e = fly.u * fly.u * (3 - 2 * fly.u);
    const f = fly.from;
    controls.target.lerpVectors(fly.fromT, fly.toT, e);
    camera.position.copy(orbit(controls.target, f.az + fly.turn * e, f.el + (fly.el - f.el) * e, f.dist + (fly.dist - f.dist) * e));
    if (fly.u >= 1) fly = null;
  }
  controls.update(real);

  if (state.bones) {
    scene.updateMatrixWorld();
    for (const s of slots) s.bones.update();
  }

  renderer.render(scene, camera);
  if (state.view === 'wire') {
    // second pass: the same meshes again as lines, over the pale fill
    // from far away the lines crowd into a solid mass, so they thin out with distance
    wireMat.opacity = clamp(0.62 / camera.position.distanceTo(controls.target), 0.06, 0.45);
    const bg = scene.background;
    scene.background = null;
    scene.overrideMaterial = wireMat;
    camera.layers.set(MESH_LAYER);
    renderer.autoClear = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = true;
    renderer.autoClear = true;
    camera.layers.set(0);
    scene.overrideMaterial = null;
    scene.background = bg;
  }
  if (wantShot) {
    wantShot = false;
    savePNG();
  }
}

try {
  wireUI();
  resize();
  build();
  frameAll(true);
  paintUI();
  requestAnimationFrame(frame);
  window.__viewer = { state, set, scene, camera, controls, renderer, slots: () => slots, POSES, flyTo, frameAll, PARTS, ANGLES, focus };
} catch (err) {
  console.error(err);
  const f = $('fatal');
  f.classList.remove('hidden');
  f.textContent = `모델 뷰어를 열지 못했어요 😢\n\n${err && err.message ? err.message : err}\n\n(WebGL을 지원하는 최신 크롬/엣지/사파리에서 열어 주세요)`;
}
