/* What a phone needs: a steady frame rate, tilt steering, a screen that stays awake, and sound that plays. */
'use strict';
const params = new URLSearchParams(location.search), isTouch = matchMedia('(hover: none) and (pointer: coarse)').matches;
/* Steps down in quality, first to last: sharpness, redraw the wet-road reflection every n frames, soft shading and light shafts, motion blur, and how many of the screen's own dots the finished picture fills.
   Phones give up what you would not miss first. Sharpness goes last. */
const STEPS = isTouch ? [[1, 1, 1, 1, 3], [.88, 2, 1, 1, 3], [.78, 2, 0, 1, 3], [.64, 3, 0, 0, 2.5], [.55, 3, 0, 0, 2]] : [[1, 1, 1, 1], [.9, 1, 1, 1], [.8, 1, 1, 1], [.68, 1, 1, 1], [.55, 1, 1, 1]];
const Pace = {
  lvl: 0, best: 0, probe: null, sum: 0, n: 0, wait: 1, good: 0, bad: 0, patience: 12, climbed: false,
  set(l) { this.lvl = l; const q = STEPS[l]; pipe.every = q[1]; pipe.airOn = !!q[2]; pipe.blurOn = !!q[3] && !save.noBlur; this.pause(.35); resize(); },
  keep(l) { this.set(l); if (isTouch) { save.pace = Math.min(l, STEPS.length - 2); store(); } },
  /* Two levels have been timed, this one and the last. Frame time mostly follows the number of dots drawn, so work out the sharpest level that should run smoothly.
     The screen's own refresh can hide how fast the last one really was, so take the kinder of two estimates. If it was too kind, the next slow second steps down once more. */
  fit(from, slow, fast) { const end = STEPS.length - 1, px = l => STEPS[l][0] ** 2 * (STEPS[l][2] ? 1.15 : 1), goal = Math.max(17.6, fast) * 1.06; for (let l = from + 1; l < end; l++) if (Math.min(fast + (slow - fast) * (px(l) - px(end)) / (px(from) - px(end)), slow * (.25 + .75 * px(l) / px(from))) < goal) return l; return end; },
  /* Leave out moments that are always uneven, such as the start of a run */
  pause(s) { this.wait = Math.max(this.wait, s); this.sum = this.n = 0; },
  /* Called before each frame is drawn. When frames come slowly, try the lightest picture for a second. If even that is no faster,
     the phone itself is holding the frame rate down (battery saver does this), so a worse picture would gain nothing: go back to the sharp one. */
  tune(ms) {
    if (params.has('fix')) return; if (ms > 250) return this.pause(.5); if (this.wait > 0) { this.wait -= ms / 1000; return; }
    this.sum += ms; this.n++; if (this.sum < 900 || this.n < 12) return; const avg = this.sum / this.n, end = STEPS.length - 1, spell = this.sum / 1000; this.sum = this.n = 0;
    if (this.probe) { const p = this.probe; this.probe = null; this.best = avg; if (avg > p.avg * .87) return this.keep(p.lvl); if (avg > 21 && !isTouch && !save.qSet && save.q !== 'low') G.lower = true; return this.keep(isTouch ? this.fit(p.lvl, p.avg, avg) : Math.min(p.lvl + 1, end)); }
    if (this.best && avg < this.best * .8) this.best = avg; // the limit has been lifted
    const limit = Math.max(17.6, this.best) * 1.15;
    if (avg > limit) {
      if (avg < limit * 1.35 && ++this.bad < 2) return; // one uneven second is no reason to change anything
      this.bad = this.good = 0; if (this.lvl === end) return; if (this.climbed) { this.climbed = false; this.patience = Math.min(300, this.patience * 2.5); } // the sharper picture was too much, so wait longer before trying it again
      if (this.best) this.keep(this.lvl + 1); else { this.probe = { avg, lvl: this.lvl }; this.set(end); }
    } else { // running smoothly: a slow spell is often something else on the computer, so after a while try the sharper picture again
      this.bad = 0; this.good += spell; if (this.climbed && this.good > 20) { this.climbed = false; this.patience = 12; }
      if (this.lvl > 0 && this.good > (avg < 12 ? 3 : this.patience)) { this.good = 0; this.climbed = true; this.keep(this.lvl - 1); }
    }
  }
};
/* The finished picture matches the screen's own pixels, so the browser never has to stretch it */
const screenRatio = (w, h) => Math.min(devicePixelRatio || 1, isTouch ? STEPS[Pace.lvl][4] : Math.sqrt(1.5e7 / (w * h)));
/* What is drawn before enlarging never has more pixels than this kind of device can fill */
function pixelRatio(w, h) { const f = Number(params.get('fix')); if (f) return f; const d = screenRatio(w, h), top = isTouch ? Math.max(1, Math.min(devicePixelRatio || 1, 2.4, Math.sqrt((Math.min(w, h) > 600 ? 3.4e6 : 2.1e6) / (w * h)))) : Math.min(d, Math.max(Q.ratio, Math.sqrt(Q.fill / (w * h)))), r = Math.max(isTouch ? .8 : .5, top * STEPS[Pace.lvl][0]); return r > d * .94 ? d : r; }

/* Tilt steering: hold the phone like a wheel. Works out which way is up from the motion sensor, whichever way round the phone is held. */
const Tilt = {
  on: false, live: 0, steer: 0,
  async ask() { // iPhones only allow the question straight after a tap
    const D = window.DeviceOrientationEvent; if (!D || !isSecureContext && location.protocol !== 'file:') return false;
    if (D.requestPermission) try { if (await D.requestPermission() !== 'granted') return false; } catch { return false; }
    if (!this.on) { this.on = true; addEventListener('deviceorientation', e => this.read(e)); } return true;
  },
  read(e) {
    if (e.beta === null || e.gamma === null) return; this.live = performance.now(); const r = Math.PI / 180, b = e.beta * r, g = e.gamma * r, a = (screen.orientation?.angle ?? window.orientation ?? 0) * r;
    const left = Math.asin(clamp(-Math.cos(b) * Math.sin(g) * Math.cos(a) - Math.sin(b) * Math.sin(a), -1, 1)) / r, k = clamp((Math.abs(left) - 1.5) / 22, 0, 1); // degrees tipped to the left, with a small dead zone
    this.steer = lerp(this.steer, Math.sign(left) * k ** 1.15, .5);
  },
  get ready() { return performance.now() - this.live < 1000; }
};

/* Steering wheel: put a thumb anywhere on it and turn. Full lock is 85 degrees, and it springs back when you let go. */
const Wheel = {
  a: 0, steer: 0, id: null, last: 0, hub: false,
  show() { const e = $('wheel'); e.firstElementChild.style.transform = `rotate(${this.a}deg)`; const k = clamp((Math.abs(this.a) - 1.5) / 83.5, 0, 1); this.steer = -Math.sign(this.a) * k ** 1.15; e.setAttribute('aria-valuenow', Math.round(-this.steer * 100)); },
  free() { this.id = null; this.a = 0; $('wheel').classList.remove('on'); this.show(); },
  start(e) { e.preventDefault(); if (this.id !== null) return; const t = e.changedTouches[0], b = $('wheel').getBoundingClientRect(); Object.assign(this, { id: t.identifier, cx: b.left + b.width / 2, cy: b.top + b.height / 2, r: b.width / 2 }); this.at(t, true); $('wheel').classList.add('on'); },
  at(t, first) { // near the middle a turn is impossible to read, so there a sideways slide steers instead
    const x = t.clientX - this.cx, y = t.clientY - this.cy, hub = Math.hypot(x, y) < this.r * .34, now = Math.atan2(y, x) * 180 / Math.PI;
    if (!first) { let d = hub || this.hub ? (t.clientX - this.x) / this.r * 85 : now - this.last; if (d > 180) d -= 360; if (d < -180) d += 360; this.a = clamp(this.a + d, -95, 95); }
    this.hub = hub; this.last = now; this.x = t.clientX; this.show();
  },
  move(e) { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === this.id) this.at(t); },
  end(e) { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === this.id) this.free(); }
};

/* Three ways to steer on a phone: arrows on both sides, a wheel, or tilting the phone */
const STEER = { buttons: 'arrows', wheel: 'wheel', tilt: 'tilt' };
async function steerWith(m) {
  const was = save.steer === 'tilt' ? 'buttons' : save.steer; save.steer = m; store(); drawSteer(); if (G.mode === 'menu') { $('bestLine').textContent = 'Steer: ' + STEER[m]; clearTimeout(steerWith.t); steerWith.t = setTimeout(() => G.mode === 'menu' && drawMenu(), 2200); }
  if (m !== 'tilt') return; const ok = await Tilt.ask(); if (ok) await new Promise(r => setTimeout(r, 1500)); if (save.steer === 'tilt' && !(ok && Tilt.ready)) { save.steer = was; store(); drawSteer(); say('Tilt is not available, so steering stays on the ' + (was === 'wheel' ? 'wheel' : 'buttons'), 4000); $('tiltNote').textContent = ok ? 'No motion sensor found.' : 'Motion access was not allowed.'; $('tiltNote').hidden = false; }
}
function drawSteer() { if (!STEER[save.steer]) save.steer = save.tilt ? 'tilt' : 'buttons'; for (const m in STEER) document.body.classList.toggle('by-' + m, save.steer === m); $('tiltNote').hidden = true; Wheel.free(); for (const b of document.querySelectorAll('.steer button')) b.setAttribute('aria-pressed', b.dataset.steer === save.steer); }

/* Keep the screen on while driving */
let awake = null; async function stayAwake(on) { if (!isTouch || !navigator.wakeLock) return; try { if (on && !awake) { awake = await navigator.wakeLock.request('screen'); awake.addEventListener('release', () => awake = null); } else if (!on) awake?.release(); } catch { } }
const buzz = ms => { if (isTouch && !matchMedia('(prefers-reduced-motion:reduce)').matches) try { navigator.vibrate?.(ms); } catch { } };

/* The clear part of the menu, where the car stands */
const phoneMenu = matchMedia('(max-width:560px),(max-height:480px)'); let stage = null, gap = null;
function findStage() { stage = null; if ($('menu').hidden) return; if (!phoneMenu.matches) { const a = $('nextCar').getBoundingClientRect().right, b = document.querySelector('.go:not([hidden])').getBoundingClientRect().left; gap = b - a > 120 ? { x: (a + b) / innerWidth - 1, w: (b - a) / innerHeight } : null; return; } const w = innerWidth, h = innerHeight, go = document.querySelector('.go:not([hidden])').getBoundingClientRect(), top = document.querySelector('header').getBoundingClientRect().bottom, bottom = document.querySelector('.paint').getBoundingClientRect().top, side = go.left > w * .35, x1 = side ? go.left : w, y0 = side ? top * .55 : top; if (bottom - y0 > 40) stage = { cx: x1 / w - 1, cy: 1 - (y0 + bottom) / h, w: x1, h: bottom - y0, H: h }; }
