import { T } from '../sim/baby.js';

const $ = (id) => document.getElementById(id);

/** In-race overlay: course checklist, rank, timer, and the all-important wobble gauge. */
export class Hud {
  constructor() {
    this.root = $('hud');
    this.toastEl = $('toast');
    this.countEl = $('countdown');
    this.balance = $('balance');
    this.face = $('gaugeFace');
    this.status = $('hudStatus');
    this.hint = $('gaugeHint');
    this.keyA = $('keyA');
    this.keyD = $('keyD');
    this.mashEl = $('mash');
    this.mashFill = $('mashFill');
    this.rankEl = $('hudRank');
    this.timeEl = $('hudTime');
    this.items = [];
    this.last = {};
    this.hintShown = 0;
  }

  show(on) {
    this.root.classList.toggle('hidden', !on);
  }

  setCourse(stageName, targets) {
    $('hudStage').textContent = stageName;
    const ol = $('hudCourse');
    ol.innerHTML = '';
    this.items = targets.map((t, i) => {
      const li = document.createElement('li');
      const goal = i === targets.length - 1;
      if (goal) li.classList.add('goal');
      li.innerHTML = `<span class="n">${goal ? '★' : i + 1}</span><span>${t.icon} ${t.name}${goal ? '에 앉기!' : ' 찍기'}</span>`;
      ol.appendChild(li);
      return li;
    });
    this.setProgress(0);
    this.hintShown = 0;
    this.hint.style.opacity = 1;
  }

  setProgress(cp) {
    this.items.forEach((li, i) => {
      li.classList.toggle('done', i < cp);
      li.classList.toggle('now', i === cp);
    });
  }

  setRank(rank) {
    if (this.last.rank === rank) return;
    this.last.rank = rank;
    this.rankEl.textContent = rank;
    this.rankEl.parentElement.classList.toggle('first', rank === 1);
  }

  setTime(t) {
    const s = t.toFixed(1);
    if (this.last.time === s) return;
    this.last.time = s;
    this.timeEl.textContent = `⏱ ${s}`;
  }

  setNext(target, dist) {
    if (this.last.target !== target) {
      this.last.target = target;
      $('hudNextIcon').textContent = target.icon;
      $('hudNextName').textContent = target.name;
    }
    const d = Math.max(0, Math.round(dist));
    if (this.last.dist !== d) {
      this.last.dist = d;
      $('hudNextDist').textContent = d;
    }
  }

  /** The wobble gauge follows the baby's lean; the key you should press lights up. */
  setBalance(b, inp, dt) {
    const lean = Math.max(-1, Math.min(1, b.lean));
    this.face.style.transform = `translateX(${lean * 172}px) rotate(${lean * 42}deg)`;
    const danger = Math.abs(lean) > 0.6 && b.state === 'run';
    const calm = b.state !== 'run' || b.stable || b.speed < T.stableSpeed;
    this.balance.classList.toggle('danger', danger);
    this.balance.classList.toggle('calm', calm && !danger);
    this.keyA.classList.toggle('on', inp.lean < 0);
    this.keyD.classList.toggle('on', inp.lean > 0);
    this.keyA.classList.toggle('need', danger && lean > 0 && inp.lean >= 0);
    this.keyD.classList.toggle('need', danger && lean < 0 && inp.lean <= 0);

    let text = '';
    let cls = '';
    if (b.turbo > 0) { text = `🍼 분유 파워! ${b.turbo.toFixed(1)}`; cls = 'turbo'; }
    else if (b.state === 'slide') { text = '엉덩이 슬라이드~'; cls = 'turbo'; }
    else if (b.onStairs) text = b.stairsDir > 0 ? '영차영차 기어오르기' : '엉덩이로 콩콩콩!';
    else if (b.sprinting && b.state === 'run') { text = danger ? '어어어…?!' : '우다다다!'; cls = 'sprint'; }
    else if (b.grip < 0.6 && b.state === 'run') text = '미끌미끌~';
    if (this.last.status !== text) {
      this.last.status = text;
      this.status.textContent = text;
      this.status.className = `status ${cls}`;
    }
    // the hint fades once the player has been sprinting for a while
    if (b.sprinting) this.hintShown += dt;
    if (this.hintShown > 12 && this.hint.style.opacity !== '0') this.hint.style.opacity = 0;
  }

  mash(on, frac) {
    this.mashEl.classList.toggle('hidden', !on);
    if (on) this.mashFill.style.width = `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%`;
  }

  toast(text, kind = '') {
    const el = this.toastEl;
    el.textContent = text;
    el.className = '';
    void el.offsetWidth; // restart the animation
    el.className = `show ${kind}`;
  }

  countdown(text) {
    if (this.last.count === text) return;
    this.last.count = text;
    const el = this.countEl;
    el.textContent = text;
    el.className = '';
    if (text) {
      void el.offsetWidth;
      el.className = 'tick';
    }
  }

  spectate(on) {
    $('spectate').classList.toggle('hidden', !on);
    this.balance.classList.toggle('hidden', on);
    $('hudKeys').classList.toggle('hidden', on);
  }
}
