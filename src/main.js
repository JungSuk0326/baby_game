import * as THREE from 'three';
import { STAGES } from './stages/index.js';
import { Race } from './sim/race.js';
import { T, makeInput } from './sim/baby.js';
import { clamp, angDiff } from './sim/util.js';
import { BabyModel } from './render/babyModel.js';
import { Particles, Markers, Trail, HazardViews } from './render/fx.js';
import { Input } from './input.js';
import { Hud } from './ui/hud.js';
import { initAudio, sfx, startMusic, stopMusic, toggleMute } from './audio.js';

const $ = (id) => document.getElementById(id);
const FIXED = 1 / 120;
const DIFF = [0.88, 1.0, 1.1];
const store = {
  get: (k, d) => {
    try {
      const v = localStorage.getItem(k);
      return v === null ? d : JSON.parse(v);
    } catch {
      return d;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch { /* private mode */ }
  },
};

/* ------------------------------------------------------------------ setup */

const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, 1, 0.05, 140);
const hemi = new THREE.HemisphereLight(0xffffff, 0xd8b48c, 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.025;
scene.add(sun, sun.target);
const SUN_DIR = new THREE.Vector3(-0.45, 1, 0.3).normalize();

const particles = new Particles(scene);
const trail = new Trail(scene);
const input = new Input(canvas);
const hud = new Hud();
const idleInput = makeInput();

const G = {
  mode: 'boot', // menu | countdown | race | finished
  stageIdx: store.get('baby.stage', 0),
  difficulty: store.get('baby.diff', 1),
  stage: null,
  race: null,
  models: [],
  markers: null,
  hazards: null,
  lamps: [],
  ceilings: [],
  time: 0,
  acc: 0,
  paused: false,
  spectate: false,
  countdown: 0,
  doneT: 0,
  demoDoneT: 0,
  shake: 0,
  camT: 1,
  camY: 0,
  camYaw: 0,
  fov: 64,
  level: -1,
  trailT: 0,
  sweatT: 0,
  resultsShown: false,
};

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

/* ------------------------------------------------------------ stage life */

function disposeStage() {
  if (!G.stage) return;
  scene.remove(G.stage.root);
  G.stage.root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) {
      if (m.userData.shared) continue;
      if (m.map) m.map.dispose();
      m.dispose();
    }
  });
  for (const m of G.models) {
    scene.remove(m.root);
    m.dispose();
    if (m.tag) {
      m.tag.material.map.dispose();
      m.tag.material.dispose();
    }
  }
  for (const l of G.lamps) scene.remove(l);
  G.markers?.dispose();
  G.hazards?.dispose();
  G.models = [];
  G.lamps = [];
  G.stage = null;
}

function loadStage(idx, { allAI = false } = {}) {
  disposeStage();
  const def = STAGES[idx];
  const stage = def.build();
  G.stage = stage;
  scene.add(stage.root);
  scene.background = new THREE.Color(stage.sky);
  const L = stage.light;
  hemi.color.setHex(L.hemiSky);
  hemi.groundColor.setHex(L.hemiGround);
  hemi.intensity = L.hemiI;
  sun.color.setHex(L.sun);
  sun.intensity = L.sunI;

  for (const lp of stage.lamps) {
    if (lp.kind !== 'lamp' || G.lamps.length >= 6) continue;
    const p = new THREE.PointLight(lp.color, 5 * lp.power, 6, 1.8);
    p.position.set(lp.x, lp.y, lp.z);
    scene.add(p);
    G.lamps.push(p);
  }

  G.ceilings = [];
  stage.root.traverse((o) => {
    if (o.userData.ceiling) G.ceilings.push(o);
  });

  G.race = new Race(stage, { seed: (Math.random() * 1e6) | 0, allAI, difficulty: DIFF[G.difficulty] });
  G.models = G.race.racers.map((r) => {
    const m = new BabyModel(r.look, r.name, r.isPlayer);
    scene.add(m.root);
    return m;
  });
  G.markers = new Markers(scene, stage);
  G.hazards = new HazardViews(scene, G.race);
  particles.clear();
  trail.hide();
  G.level = -1;
  G.acc = 0;
  G.shake = 0;
}

/** Menu view: lift the roof (and the upper floor) off, like a doll's house. */
function setDollhouse(on) {
  for (const c of G.ceilings) c.visible = !on;
  if (G.stage.levels[1]) G.stage.levels[1].visible = !on;
  G.markers.group.visible = !on;
  const s = on ? 15 : 10;
  const sc = sun.shadow.camera;
  sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s;
  sc.near = 1; sc.far = 60;
  sc.updateProjectionMatrix();
}

/* ------------------------------------------------------------ game modes */

function enterMenu() {
  G.mode = 'menu';
  G.paused = false;
  G.spectate = false;
  G.resultsShown = false;
  input.unlock();
  loadStage(G.stageIdx, { allAI: true });
  G.race.start();
  G.demoDoneT = 0;
  setDollhouse(true);
  hud.show(false);
  sfx.slide(false);
  stopMusic();
  $('menu').classList.remove('hidden');
  $('pause').classList.add('hidden');
  $('results').classList.add('hidden');
  renderCards();
}

function startRace(idx, spectate = false) {
  G.stageIdx = idx;
  store.set('baby.stage', idx);
  G.spectate = spectate;
  G.paused = false;
  G.resultsShown = false;
  loadStage(idx, { allAI: spectate });
  setDollhouse(false);
  G.mode = 'countdown';
  G.countdown = 3.3;
  G.doneT = 0;
  const me = G.race.player;
  input.yaw = me.baby.yaw;
  input.pitch = 0.24;
  input.keys.clear();
  input.jumpQueued = 0;
  G.camYaw = me.baby.yaw;
  G.camY = me.baby.y;
  G.camT = 1;
  $('menu').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('results').classList.add('hidden');
  hud.show(true);
  hud.spectate(spectate);
  hud.setCourse(G.stage.name, [...G.stage.checkpoints, G.stage.finish]);
  hud.mash(false, 0);
  hud.last = {};
  initAudio();
  startMusic();
  if (!spectate) input.lock();
}

function onPlayerFinish() {
  const me = G.race.player;
  G.mode = 'finished';
  G.doneT = 0;
  trail.hide();
  if (me.place === 1) sfx.win();
  else sfx.finish();
  if (!G.spectate) {
    const key = `baby.best.${G.stage.id}`;
    const best = store.get(key, null);
    if (!best || me.place < best.place || (me.place === best.place && me.time < best.time)) store.set(key, { place: me.place, time: me.time });
  }
}

function showResults() {
  G.resultsShown = true;
  input.unlock();
  const me = G.race.player;
  const medal = ['🥇', '🥈', '🥉', '🍼'][me.place - 1];
  $('resMedal').textContent = medal;
  $('resTitle').textContent = G.spectate ? '구경 끝!' : me.place === 1 ? '소파 1등! 만세!' : `${me.place}등으로 앉았어요`;
  $('resSub').textContent = G.spectate ? '이제 직접 달려 볼까요?' : me.place === 1 ? `${me.time.toFixed(1)}초 만에 소파 차지!` : '다음엔 꼭 제일 먼저 앉자!';
  $('btnNext').textContent = G.stageIdx < STAGES.length - 1 ? '다음 집으로 ▶' : '첫 번째 집으로 ▶';
  $('results').classList.remove('hidden');
  updateResultList();
}

function updateResultList() {
  const ol = $('resList');
  const rows = [...G.race.racers].sort((a, b) => a.rank - b.rank);
  ol.innerHTML = rows
    .map((r) => {
      const medal = r.finished ? ['🥇', '🥈', '🥉', '4등'][r.place - 1] : '🏃';
      const t = r.finished ? `${r.time.toFixed(1)}초` : '아직 달리는 중…';
      return `<li class="${r === G.race.player && !G.spectate ? 'me' : ''}"><span>${medal}</span><span>${r.name}</span><span class="t">${t}</span></li>`;
    })
    .join('');
}

/* ------------------------------------------------------------- simulation */

function dist2(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.y - b.y) * 2;
}

function processEvents() {
  const race = G.race;
  const me = race.player;
  const live = G.mode !== 'menu';
  for (const r of race.racers) {
    const b = r.baby;
    const mine = live && r === me;
    const near = live && dist2(b, me.baby) < 7;
    for (const e of b.events) {
      switch (e.type) {
        case 'step':
          if (mine || near) sfx.step(e.v, b.foot, mine);
          if (b.sprinting || b.turbo > 0) particles.dust(b.x, b.y, b.z, 1, 1);
          break;
        case 'jump': if (mine) sfx.jump(); break;
        case 'land':
          if (mine) sfx.land();
          particles.dust(b.x, b.y, b.z, 4, 1.2);
          break;
        case 'wobble': if (mine) sfx.wobble(); break;
        case 'fall':
          particles.stars(b.x, b.y + 0.55, b.z);
          if (mine) {
            sfx.fall();
            G.shake = 0.4;
          } else if (near) sfx.bump();
          break;
        case 'bonk': if (mine) sfx.bonk(); break;
        case 'bump': if (mine) sfx.bump(); break;
        case 'mash': if (mine) sfx.mash(); break;
        case 'getup': if (mine) sfx.getup(); break;
        case 'stumble':
          if (mine) {
            sfx.trip();
            hud.toast('아야! 장난감!', '');
          }
          break;
        case 'zoom':
          if (mine) {
            sfx.zoom();
            hud.toast('슝~~~!', 'cool');
          }
          break;
        case 'slide': particles.dust(b.x, b.y, b.z, 4, 1.3); break;
        case 'seated':
          particles.confetti(b.x, b.y + 0.7, b.z, mine ? 46 : 14, mine ? 1.2 : 0.8);
          if (mine) sfx.giggle();
          break;
        default:
      }
    }
    b.events.length = 0;
  }
  for (const e of race.events) {
    const mine = live && e.racer === me;
    const d = e.data;
    switch (e.type) {
      case 'cp':
        if (mine) {
          sfx.checkpoint();
          hud.toast(`${d.icon} 찍었다!`, 'good');
          hud.setProgress(me.cp);
          particles.confetti(d.x, d.y + 0.9, d.z, 26);
        } else if (live) sfx.rivalCheckpoint();
        break;
      case 'finish':
        if (mine) onPlayerFinish();
        else if (live && G.resultsShown) updateResultList();
        break;
      case 'milk':
        for (let i = 0; i < 8; i++) particles.sparkle(d.x, d.y + 0.2, d.z, 0xbfe9ff);
        if (mine) {
          sfx.milk();
          hud.toast('🍼 분유 파워!', 'cool');
        }
        break;
      case 'trip':
      case 'scatter': {
        const b = e.racer.baby;
        particles.scatter(d.x, d.y, d.z, Math.sin(b.yaw), Math.cos(b.yaw));
        if (mine && e.type === 'scatter') sfx.trip();
        break;
      }
      default:
    }
  }
  race.events.length = 0;
}

function stepSim() {
  const race = G.race;
  const inp = G.mode === 'menu' || G.spectate ? idleInput : input.poll();
  race.step(FIXED, inp);
  processEvents();
}

/* ------------------------------------------------------------------ camera */

const vTarget = new THREE.Vector3();
const vDesired = new THREE.Vector3();
const vLook = new THREE.Vector3();

function chaseCamera(dt, b) {
  const world = G.stage.world;
  let yaw;
  let pitch;
  if (G.spectate) {
    G.camYaw += angDiff(b.yaw, G.camYaw) * (1 - Math.exp(-3.5 * dt));
    yaw = G.camYaw;
    pitch = 0.3;
  } else {
    yaw = input.yaw;
    pitch = input.pitch;
  }
  G.camY += (b.y - G.camY) * (1 - Math.exp(-9 * dt));
  vTarget.set(b.x, G.camY + 0.74, b.z);
  const dist = 2.3;
  const back = dist * Math.cos(pitch);
  const up = 0.3 + dist * Math.sin(pitch);
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  vDesired.set(b.x - fx * back, G.camY + 0.74 + up, b.z - fz * back);

  // pull the camera in so walls never get between it and the baby
  let tBest = 1;
  const N = 16;
  for (let i = 1; i <= N; i++) {
    const t = i / N;
    const x = vTarget.x + (vDesired.x - vTarget.x) * t;
    const y = vTarget.y + (vDesired.y - vTarget.y) * t;
    const z = vTarget.z + (vDesired.z - vTarget.z) * t;
    if (world.pointInSolid(x, y, z, 0.14, true)) {
      tBest = (i - 1) / N;
      break;
    }
  }
  tBest = Math.max(tBest, 0.17);
  G.camT += (tBest - G.camT) * (1 - Math.exp(-(tBest < G.camT ? 30 : 4) * dt));
  camera.position.lerpVectors(vTarget, vDesired, G.camT);
  if (G.shake > 0) {
    G.shake -= dt;
    const s = G.shake * 0.12;
    camera.position.x += (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s;
  }
  vLook.set(b.x + fx * 0.7, G.camY + 0.74 + 0.12 - pitch * 0.45, b.z + fz * 0.7);
  camera.lookAt(vLook);

  const spN = clamp(b.speed / T.sprintSpeed, 0, 1.3);
  const fov = 62 + spN * 11 + (b.turbo > 0 ? 5 : 0);
  G.fov += (fov - G.fov) * (1 - Math.exp(-4 * dt));
  if (Math.abs(camera.fov - G.fov) > 0.05) {
    camera.fov = G.fov;
    camera.updateProjectionMatrix();
  }
}

function sofaCamera(dt, racer) {
  const s = G.race.finish.seats[racer.place - 1];
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const sway = Math.sin(G.time * 0.6) * 0.9;
  vDesired.set(s.x + fx * 2.5 - fz * sway, s.y + 0.55, s.z + fz * 2.5 + fx * sway);
  camera.position.lerp(vDesired, 1 - Math.exp(-2.5 * dt));
  // aim a little to the right of the sofa: the babies sit left of centre, clear of the results panel
  const dx = s.x - camera.position.x;
  const dz = s.z - camera.position.z;
  const dl = Math.hypot(dx, dz) || 1;
  vLook.set(s.x + (-dz / dl) * 0.85, s.y + 0.32, s.z + (dx / dl) * 0.85);
  camera.lookAt(vLook);
  if (Math.abs(camera.fov - 50) > 0.1) {
    camera.fov += (50 - camera.fov) * (1 - Math.exp(-3 * dt));
    camera.updateProjectionMatrix();
  }
}

function dollhouseCamera() {
  const bd = G.stage.bounds;
  const cx = (bd.x0 + bd.x1) / 2;
  const cz = (bd.z0 + bd.z1) / 2;
  const w = bd.x1 - bd.x0;
  const d = bd.z1 - bd.z0;
  const h = Math.max(w * 1.08 / Math.min(camera.aspect, 1.9) * 1.25, d * 1.55);
  const a = Math.sin(G.time * 0.16) * 0.22;
  camera.position.set(cx + Math.sin(a) * h * 0.5, h, cz + 2.2 + Math.cos(a) * h * 0.58);
  vLook.set(cx, 0, cz + 2.2);
  camera.lookAt(vLook);
  if (camera.fov !== 46) {
    camera.fov = 46;
    camera.updateProjectionMatrix();
  }
}

/* ------------------------------------------------------------------ frame */

function updateSpinners(dt) {
  const t = G.time;
  for (const s of G.stage.spinners) {
    const o = s.obj;
    if (s.kind === 'spin') o.rotation.y += s.speed * dt;
    else if (s.kind === 'wave') o.rotation.x = Math.sin(t * s.speed) * 0.45 - 0.15;
    else if (s.kind === 'swing') o.rotation.z = Math.sin(t * s.speed + o.parent.position.x) * 0.3;
    else if (s.kind === 'bob') {
      if (s.base === undefined) s.base = o.position.y;
      o.position.y = s.base + Math.sin(t * s.speed) * s.amp;
      o.rotation.y += dt * 0.3;
    } else if (s.kind === 'orbit') {
      const a = t * s.speed + s.phase;
      o.position.x = s.cx + Math.cos(a) * s.r * 1.4;
      o.position.z = s.cz + Math.sin(a) * s.r * 0.8;
      o.rotation.y = -a + Math.PI / 2;
    }
  }
}

function setLevelShadows(level) {
  if (G.level === level) return;
  G.level = level;
  const up = G.stage.levels[1];
  if (!up) return;
  up.traverse((o) => {
    if (o.isMesh) o.castShadow = level === 1 && !o.userData.noCast;
  });
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - frame.last) / 1000 || 0.016);
  frame.last = now;
  if (!G.stage) return;
  const race = G.race;
  const me = race.player;

  const running = !G.paused;
  if (running) {
    G.time += dt;
    if (G.mode === 'countdown') {
      G.countdown -= dt;
      const n = Math.ceil(G.countdown);
      if (G.countdown <= 0) {
        race.start();
        G.mode = 'race';
        hud.countdown('출발!');
        sfx.beep(true);
      } else if (n <= 3) {
        if (hud.last.count !== String(n)) sfx.beep(false);
        hud.countdown(String(n));
      }
    }
    G.acc += dt;
    while (G.acc >= FIXED) {
      stepSim();
      G.acc -= FIXED;
    }
    if (G.mode === 'menu') {
      if (race.finishedCount >= 4) {
        G.demoDoneT += dt;
        if (G.demoDoneT > 4) enterMenu();
      }
    } else if (G.mode === 'finished') {
      G.doneT += dt;
      if (!G.resultsShown && G.doneT > 2.6) showResults();
    }
  }

  // --- visuals ---
  const focus = me.baby;
  const menu = G.mode === 'menu';
  const twoFloors = !!G.stage.levels[1];
  const lvl = twoFloors && !menu && focus.y > 1.6 ? 1 : 0;
  setLevelShadows(menu ? 0 : lvl);
  race.racers.forEach((r, i) => {
    const m = G.models[i];
    m.place = r.place;
    if (running) m.update(dt, r.baby, G.time);
    const bl = twoFloors && r.baby.y > 1.6 ? 1 : 0;
    m.root.visible = !(menu && bl === 1);
    m.setCast(menu ? true : bl === lvl);
    if (m.tag) {
      // keep rival name tags a steady size on screen, and out of the way up close
      const d = camera.position.distanceTo(m.root.position);
      const k = clamp(d / 4, 0.5, 2.2);
      m.tag.scale.set(0.34 * k, 0.096 * k, 1);
      m.tag.visible = d > 1.3 && !(menu && bl === 1);
    }
    if (running && r.baby.turbo > 0 && Math.random() < 0.5) particles.sparkle(r.baby.x, r.baby.y, r.baby.z, 0xbfe9ff);
  });
  if (running) {
    particles.update(dt);
    G.hazards.update(dt, G.time);
    updateSpinners(dt);
  }

  if (menu) {
    dollhouseCamera();
    const bd = G.stage.bounds;
    sun.target.position.set((bd.x0 + bd.x1) / 2, 0, (bd.z0 + bd.z1) / 2);
  } else {
    if (G.mode === 'finished' && focus.state === 'seated') sofaCamera(dt, me);
    else chaseCamera(dt, focus);
    sun.target.position.set(focus.x, focus.y, focus.z);

    const target = race.targetOf(me);
    const tIdx = me.cp;
    G.markers.update(G.time, me.finished ? 99 : tIdx);
    if (running && !me.finished) {
      G.trailT -= dt;
      if (G.trailT <= 0) {
        G.trailT = 0.2;
        const path = race.nav.pathFrom(focus.x, focus.y, focus.z, target.node);
        trail.setPath([{ x: focus.x, y: focus.y, z: focus.z }, ...path]);
      }
      trail.update(G.time, tIdx >= race.checkpoints.length);
    }
    hud.setTime(me.finished ? me.time : race.time);
    hud.setRank(me.rank);
    hud.setNext(target, me.left);
    if (!G.spectate) {
      hud.setBalance(focus, input.state, dt);
      hud.mash(focus.state === 'fall' && running, 1 - focus.downLeft / T.downTime);
      sfx.slide(focus.state === 'slide' && running);
      if (running && focus.state === 'run' && Math.abs(focus.lean) > 0.6) {
        G.sweatT -= dt;
        if (G.sweatT <= 0) {
          G.sweatT = 0.09;
          particles.sweat(focus.x, focus.y + 0.85, focus.z);
        }
      }
    }
  }
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 28);
  renderer.render(scene, camera);
}

/* --------------------------------------------------------------- menu UI */

function renderCards() {
  const wrap = $('stageCards');
  wrap.innerHTML = '';
  STAGES.forEach((s, i) => {
    const best = store.get(`baby.best.${s.id}`, null);
    const el = document.createElement('div');
    el.className = `stage${i === G.stageIdx ? ' sel' : ''}`;
    el.innerHTML = `
      <div class="num">STAGE ${i + 1}</div>
      <div class="head"><div class="emoji">${s.emoji}</div><h2>${s.name}</h2></div>
      <p>${s.blurb}</p>
      <div class="route">${s.course.map((c) => `<span>${c}</span>`).join('→ ')}</div>
      <div class="best">${best ? `내 기록: ${['🥇', '🥈', '🥉', '4등'][best.place - 1]} ${best.time.toFixed(1)}초` : '아직 기록 없음'}</div>
      <button>${i === G.stageIdx ? '출발! ▶' : '이 집 보기'}</button>`;
    el.addEventListener('click', (ev) => {
      if (i === G.stageIdx && ev.target.tagName === 'BUTTON') {
        startRace(i, false);
      } else if (i !== G.stageIdx) {
        G.stageIdx = i;
        store.set('baby.stage', i);
        enterMenu();
      }
    });
    wrap.appendChild(el);
  });
  document.querySelectorAll('#diffSeg button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === G.difficulty));
}

function wireUI() {
  document.querySelectorAll('#diffSeg button').forEach((b) =>
    b.addEventListener('click', () => {
      G.difficulty = Number(b.dataset.v);
      store.set('baby.diff', G.difficulty);
      renderCards();
    }),
  );
  for (const id of ['sens', 'sens2']) {
    const el = $(id);
    el.value = input.sens;
    el.addEventListener('input', () => {
      input.setSens(Number(el.value));
      $('sens').value = $('sens2').value = el.value;
    });
  }
  $('btnWatch').addEventListener('click', () => startRace(G.stageIdx, true));
  $('btnMute').addEventListener('click', () => {
    initAudio();
    $('btnMute').textContent = toggleMute() ? '🔇 음소거' : '🔊 소리';
  });
  $('btnResume').addEventListener('click', () => input.lock());
  $('pause').addEventListener('click', (e) => {
    if (e.target.id === 'pause') input.lock();
  });
  $('btnRestart').addEventListener('click', () => startRace(G.stageIdx, false));
  $('btnQuit').addEventListener('click', enterMenu);
  $('btnAgain').addEventListener('click', () => startRace(G.stageIdx, G.spectate));
  $('btnMenu').addEventListener('click', enterMenu);
  $('btnNext').addEventListener('click', () => startRace((G.stageIdx + 1) % STAGES.length, false));

  input.onLockChange = (locked) => {
    const playing = G.mode === 'race' || G.mode === 'countdown' || (G.mode === 'finished' && !G.resultsShown);
    if (locked) {
      G.paused = false;
      $('pause').classList.add('hidden');
    } else if (playing && !G.spectate) {
      G.paused = true;
      sfx.slide(false);
      $('pause').classList.remove('hidden');
    }
  };
  input.onKey = (code) => {
    if (code === 'KeyM') $('btnMute').click();
    if (code === 'Escape' && G.spectate && G.mode !== 'menu') enterMenu();
    if (code === 'KeyR' && (G.mode === 'race' || G.mode === 'finished') && !G.spectate && input.locked) startRace(G.stageIdx, false);
  };
  // clicking the canvas while playing re-captures the mouse
  canvas.addEventListener('click', () => {
    if ((G.mode === 'race' || G.mode === 'countdown') && !G.spectate && !input.locked) input.lock();
  });
}

/* -------------------------------------------------------------------- go */

try {
  wireUI();
  const q = new URLSearchParams(location.search);
  if (q.has('stage')) G.stageIdx = clamp(Number(q.get('stage')) || 0, 0, STAGES.length - 1);
  G.stageIdx = clamp(G.stageIdx | 0, 0, STAGES.length - 1);
  enterMenu();
  if (q.has('watch')) startRace(G.stageIdx, true);
  requestAnimationFrame(frame);
  window.__baby = { G, startRace, enterMenu, input, STAGES, renderer, scene, sun, camera };
} catch (err) {
  console.error(err);
  const f = $('fatal');
  f.classList.remove('hidden');
  f.textContent = `게임을 시작하지 못했어요 😢\n\n${err && err.message ? err.message : err}\n\n(WebGL을 지원하는 최신 크롬/엣지/사파리에서 열어 주세요)`;
}
