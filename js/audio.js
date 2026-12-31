/* All sound is synthesised with Web Audio, so there are no files to load. */
'use strict';
const Sound = {
  ctx: null, muted: false, playing: false, pitch: 1, body: 240,
  /* A crash is a deep thud, crunching sheet metal, ringing panels and a shower of glass. */
  crash(k) { this.tone('sine', 105, 26, .55, .7 + k * .5); this.tone('triangle', 62, 24, .7, .5 * k); this.hiss(320, .30 + k * .4, 1.5, 0, 'lowpass'); for (let i = 0; i < 4 + k * 9; i++) { const t = Math.random() ** 1.6 * (.25 + k * .5); this.hiss(700 + Math.random() * 1900, .05 + Math.random() * .12, .55 * (.5 + k), t); } for (let i = 0; i < 2 + k * 5; i++) this.tone('triangle', 260 + Math.random() * 1500, 200 + Math.random() * 500, .10 + Math.random() * .25, .13, Math.random() * .3); if (k > .25) for (let i = 0; i < 6 + k * 16; i++) this.hiss(5200 + Math.random() * 5200, .03 + Math.random() * .07, .28, .07 + Math.random() * .8, 'highpass'); if (k > .4) this.hiss(2300, .9, .30, .25); },
  clank(k) { this.tone('sine', 125, 42, .18, .7 * k); this.hiss(520, .16, 1.1 * k, 0, 'lowpass'); for (let i = 0; i < 3; i++) { this.hiss(1100 + Math.random() * 2400, .07, .5 * k, i * .03); this.tone('triangle', 330 + Math.random() * 1300, 220, .13, .11 * k, i * .025); } },
  start() {
    if (this.ctx) { this.unlock(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A(isTouch ? { latencyHint: 'balanced' } : undefined), comp = c.createDynamicsCompressor(); comp.connect(c.destination); const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.out = G(this.muted ? 0 : .8, comp); this.sfx = G(this.level('fx'), this.out); this.menu = G(0, this.out);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Engine: harmonics of a six-cylinder's firing order, roughened, then shaped by the exhaust
    const e = this.eng = { o: [] }, sh = c.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 2.6 + .25) - .2; } sh.curve = this.dirt = cv; e.g = G(0, this.sfx); e.f = c.createBiquadFilter(); e.f.type = 'lowpass'; e.f.Q.value = 1.2; e.f.connect(e.g); const body = c.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 240; body.gain.value = 7; body.connect(e.f); e.body = body; sh.connect(body); const mixer = G(.5, sh);
    for (const [t, r, v] of [['sawtooth', 1, .50], ['sawtooth', .5, .36], ['triangle', 1.5, .26], ['sawtooth', 2.01, .16], ['sine', .25, .40]]) { const o = c.createOscillator(); o.type = t; o.connect(G(v, mixer)); o.start(); e.o.push([o, r]); }
    const loop = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = G(0, this.sfx); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); s.start(); return { g, b }; };
    { const o = this.sir = c.createOscillator(), f = c.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 1250; f.Q.value = 1.1; o.connect(f); f.connect(this.sirG = G(0, this.sfx)); o.start(); }
    this.wind = loop('bandpass', 700, .6); this.wet = loop('highpass', 3200, .4); this.turbo = loop('bandpass', 3000, 9); this.tyre = loop('bandpass', 1150, 7); this.tyre2 = loop('bandpass', 1720, 9);
    // Guitar amp for the menu music: heavy distortion, then a speaker cabinet. And an echo for the lead.
    { const amp = this.amp = c.createWaveShaper(), k = new Float32Array(1025), eq = (type, f, g, q) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = g; b.Q.value = q; return b; }; for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; k[i] = Math.tanh(x * 7); } amp.curve = k; amp.oversample = '2x'; const chain = [amp, eq('highpass', 85, 0, .7), eq('peaking', 480, -4, 1), eq('peaking', 1900, 5, .9), eq('lowpass', 4600, 0, .7), G(.30, this.menu)]; chain.reduce((a, b) => (a.connect(b), b));
      const echo = this.echo = G(1, this.menu), d = c.createDelay(1), f = c.createBiquadFilter(), wet = G(.34, d); d.delayTime.value = 60 / 146 * .75; f.type = 'lowpass'; f.frequency.value = 2600; echo.connect(wet); d.connect(f); f.connect(G(.55, this.menu)); f.connect(wet); }
    this.faders(); this.next = c.currentTime + .1; this.beat = 0; if (!c.startRendering) setInterval(() => this.music(), 60);
  },
  /* Called on every tap or key press. Phones pause sound after a call, a lock or a switch of app, and only a tap may start it again.
     iPhones also silence web pages while the ring switch is off, unless the page says it is playing media. */
  unlock() {
    if (!this.ctx || this.muted || document.hidden) return; const s = navigator.audioSession; if (s) try { if (s.type !== 'playback') s.type = 'playback'; } catch { }
    else if (/iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) { const a = this.quiet ||= this.silence(); if (a.paused) a.play().catch(() => { }); }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => { });
  },
  silence() { const n = 4000, b = new DataView(new ArrayBuffer(44 + n)), w = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); b.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, 'data'); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); const a = new Audio(URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }))); a.loop = true; a.setAttribute('playsinline', ''); return a; },
  /* Police siren: a slow wail from far off, a quick yelp when they are on you. near runs from 0 to 1. */
  siren(near, close) { if (!this.ctx) return; const t = this.ctx.currentTime, w = close ? (t * 2.7) % 1 : (t * .24) % 1, k = close ? w : w < .5 ? w * 2 : 2 - w * 2; this.sir.frequency.setTargetAtTime(620 + 780 * k, t, .012); this.sirG.gain.setTargetAtTime(near ** 1.6 * .20, t, .08); },
  land(k) { this.tone('sine', 110, 32, .3, .4 + k * .6); this.hiss(420, .22, .5 + k * .9, 0, 'lowpass'); this.hiss(1500, .16, .3 + k * .3, .02); if (k > .4) { this.clank(k * .5); this.tone('triangle', 190, 70, .16, .25, .05); } },
  mute(m) { this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : .8, this.ctx.currentTime, .03); },
  engine(on, rpm, load, v, nitro, slip) {
    if (!this.ctx) return; const t = this.ctx.currentTime, set = (p, x, k = .04) => p.setTargetAtTime(x, t, k), hz = (38 + rpm * 172) * this.pitch; for (const [o, r] of this.eng.o) set(o.frequency, hz * r, .025);
    set(this.eng.f.frequency, 300 + rpm * 1500 * (.45 + .55 * load) + nitro * 1200); set(this.eng.g.gain, on ? .13 + .13 * load + .05 * nitro : 0); set(this.eng.body.frequency, this.body); const k = clamp(v / 75, 0, 1.2); set(this.wind.g.gain, on ? k * k * .30 : 0); set(this.wet.g.gain, on ? k * .07 : 0); set(this.turbo.b.frequency, 2200 + rpm * 3200); set(this.turbo.g.gain, on ? load * rpm * .07 : 0);
    set(this.tyre.g.gain, on ? slip * .55 : 0, .06); set(this.tyre2.g.gain, on ? slip * .32 : 0, .06); set(this.tyre.b.frequency, 1050 + slip * 260 + Math.sin(t * 23) * 40); set(this.tyre2.b.frequency, 1650 + slip * 300 + Math.sin(t * 31) * 60);
  },
  tone(type, f0, f1, dur, vol, at = 0, dest) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur); },
  hiss(freq, dur, vol, at = 0, type = 'bandpass', dest) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(dest || this.sfx); s.start(t, Math.random()); s.stop(t + dur); },
  play(n) {
    if (!this.ctx) return; ({
      crash: () => { this.tone('sine', 95, 28, .5, 1); this.hiss(480, .7, 1.2, 0, 'lowpass'); this.hiss(3400, .45, .5); for (let i = 0; i < 6; i++) { this.hiss(2600 + Math.random() * 2400, .12, .35, .08 + i * .07); this.tone('square', 300 + Math.random() * 900, 120, .08, .12, i * .06); } },
      scrape: () => { this.hiss(2700, .22, .4); this.hiss(700, .2, .4); this.tone('sine', 120, 45, .14, .5); }, near: () => { this.hiss(900, .35, .7); this.hiss(420, .4, .6, .03); }, nitro: () => { this.hiss(700, 1, .8); this.hiss(2600, .5, .35, .05); this.tone('sine', 55, 130, .6, .6); }, shift: () => { this.hiss(1800, .09, .22); this.tone('sine', 90, 50, .08, .3); }, blow: () => this.hiss(4200, .28, .20, .02),
      spike: () => { for (let i = 0; i < 4; i++) { this.tone('sine', 170 - i * 14, 40, .16, .8, i * .07); this.hiss(900, .12, 1, i * .07, 'lowpass'); } this.hiss(3600, .9, .5, .1); }, bust: () => [440, 370, 311, 220].forEach((f, i) => this.tone('sawtooth', f, f * .97, i === 3 ? .9 : .28, .16, i * .26)),
      horn: () => { for (const f of [330, 415]) this.tone('sawtooth', f, f * .96, .55, .12); }, count: () => this.tone('triangle', 440, 440, .2, .4), go: () => { this.tone('triangle', 880, 880, .5, .45); this.tone('triangle', 1320, 1320, .5, .2); }, win: () => [523, 659, 784, 1046].forEach((f, i) => this.tone('triangle', f, f, .5, .3, i * .12)), bank: () => [784, 1175].forEach((f, i) => this.tone('triangle', f, f, .16, .22, i * .06))
    })[n]();
  },
  /* One piece of music throughout: up front on the landing page ('menu'), and tucked behind the engine while driving ('race'). */
  theme(n) { this.tune = n; this.playing = true; this.faders(); },
  faders() { if (!this.ctx) return; const t = this.ctx.currentTime; this.menu.gain.setTargetAtTime((this.tune === 'menu' ? .5 : .19) * this.level('music'), t, .25); this.sfx.gain.setTargetAtTime(this.level('fx'), t, .05); },
  /* The player's volume sliders: 80% is the normal level, which leaves room to go louder */
  level(k) { return ((save[k] ?? .8) / .8) ** 1.6; },
  music() {
    const c = this.ctx; if (!this.playing || c.state !== 'running') { this.next = c.currentTime + .1; return; } if (this.next < c.currentTime) this.next = c.currentTime + .05;
    while (this.next < c.currentTime + .4) { this.menuStep(this.next - c.currentTime); this.next += 60 / 146 / 4; this.beat++; }
  },
  /* The theme: fast rock in E minor. Eight bars of riff, eight with a lead line, a tense breakdown with a car screaming past, then the riff at full power. */
  menuStep(at) {
    const n = this.beat % 512, bar = n >> 4, i = n % 16, m = this.menu, hz = k => 82.41 * 2 ** (k / 12), s16 = 60 / 146 / 4, calm = bar >= 16 && bar < 20, rise = bar >= 20 && bar < 24, big = bar >= 24, loud = !calm && !rise;
    const root = [0, 0, -4, -2, 0, 0, 3, -5][bar % 8];
    if (i === 0 && (bar === 0 || bar === 8 || bar === 24)) { this.tone('sine', 120, 27, 1.1, 1, at, m); this.hiss(5200, 1.7, .55, at, 'highpass', m); this.hiss(300, .5, .9, at, 'lowpass', m); }
    if (this.tune === 'menu') { if (n === 0) this.rev(at, 1); if (bar === 17 && i === 0) this.flyby(at, 1); if (bar === 19 && i === 0) this.flyby(at, -1); if (bar === 22 && i === 8) this.rev(at, 1); } // while driving, your own engine does this
    if (big && bar % 4 === 0 && i === 0) this.hiss(5600, 1.3, .4, at, 'highpass', m);
    // drums
    const kick = loud ? [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0][i] || big && i % 4 === 0 : i % 8 === 0, fill = bar % 8 === 7 && i >= 10 && loud;
    if (kick) { this.tone('sine', 175, 46, .20, .95, at, m); this.hiss(3200, .012, .5, at, 'bandpass', m); }
    if (loud && i % 8 === 4 || fill) { this.hiss(1900, .17, .85, at, 'bandpass', m); this.hiss(6200, .10, .28, at, 'highpass', m); this.tone('triangle', fill ? 300 - i * 11 : 215, 130, .13, .6, at, m); }
    if (rise) { const every = bar < 22 ? 4 : bar < 23 ? 2 : 1; if (i % every === 0) { const k = (n - 320) / 64; this.hiss(1700 + k * 900, .09, .25 + k * .5, at, 'bandpass', m); this.tone('triangle', 200 + k * 90, 150, .07, .15 + k * .3, at, m); } if (n === 320) this.riser(at, 64 * s16); }
    if (i % 2 === 0) this.hiss(8600, i % 4 === 2 ? .07 : .03, loud ? i % 4 === 2 ? .30 : .16 : .12, at, 'highpass', m);
    // bass: straight, driving sixteenths
    if (i % 4 || !loud) { this.tone('sawtooth', hz(root) / 2, hz(root) / 2, .10, loud ? .30 : .20, at, m); this.tone('sine', hz(root) / 2, hz(root) / 2, .11, .35, at, m); }
    // guitar: muted gallop, then two ringing chords
    if (loud) { const hit = { 0: [0, 0], 2: [0, 0], 3: [0, 0], 4: [0, 0], 6: [0, 0], 7: [0, 0], 8: [3, 1], 11: [5, 1], 14: bar % 2 ? [6, 2] : [3, 2] }[i]; if (hit) this.chord(hz(root + (!hit[1] ? 0 : root === 0 ? hit[0] : hit[0] === 5 ? (root === -5 ? 3 : 2) : 0)), hit[1] === 1 ? s16 * 2.9 : hit[1] === 2 ? s16 * 1.9 : .075, hit[1], at); }
    // lead line, and the arpeggio that carries the breakdown
    if (bar >= 8 && bar < 16 || big) { const L = [[0, 24, 3], [3, 27, 3], [6, 31, 4], [10, 29, 2], [12, 27, 4]], M = [[0, 31, 3], [3, 34, 3], [6, 36, 6], [12, 34, 2], [14, 31, 2]], K = [[0, 29, 6], [6, 27, 2], [8, 26, 4], [12, bar % 8 === 3 ? 22 : 23, 4]]; for (const [w, k, len] of [L, M, L, K][bar % 4]) if (w === i) this.lead(hz(k), s16 * len, at, big ? .16 : .13); }
    if (!loud || big) { const k = [0, 7, 12, root ? 16 : 15, 19, root ? 16 : 15, 12, 7][i % 8]; this.tone('sawtooth', hz(root + k + 12), hz(root + k + 12), .13, (big ? .05 : .11) * (rise ? 1.2 : 1), at, this.echo); }
  },
  chord(f, len, open, at) { const c = this.ctx, t = c.currentTime + at, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(open ? 5200 : 1500, t); lp.frequency.exponentialRampToValueAtTime(open ? 2600 : 420, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(open ? .5 : .62, t + .004); g.gain.setValueAtTime(open ? .5 : .62, t + len * .6); g.gain.linearRampToValueAtTime(0, t + len); lp.connect(g); g.connect(this.amp); for (const [r, d] of [[1, -5], [1, 6], [1.4983, 3], [2, -4]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * r; o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + len + .02); } },
  lead(f, len, at, v) { const c = this.ctx, t = c.currentTime + at, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.setTargetAtTime(v * .6, t + .02, .12); g.gain.setTargetAtTime(0, t + len * .85, .03); g.connect(this.echo); for (const d of [-9, 8]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.setValueAtTime(d, t); if (len > .35) { o.detune.setValueAtTime(d, t + .2); for (let k = 1; k < 9; k++) o.detune.linearRampToValueAtTime(d + (k % 2 ? 22 : -14), t + .2 + k * .045); } o.connect(g); o.start(t); o.stop(t + len + .2); } },
  riser(at, len) { const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(7500, t + len); g.gain.setValueAtTime(.02, t); g.gain.exponentialRampToValueAtTime(.75, t + len); g.gain.linearRampToValueAtTime(0, t + len + .03); s.connect(f); f.connect(g); g.connect(this.menu); s.start(t); s.stop(t + len + .05); },
  /* A run of engine notes: freqs and gains are [seconds, value] points. */
  motor(at, len, freqs, gains, cut, pan) { const c = this.ctx, t = c.currentTime + at, sh = c.createWaveShaper(), lp = c.createBiquadFilter(), g = c.createGain(), mix = c.createGain(); sh.curve = this.dirt; lp.type = 'lowpass'; lp.Q.value = 1.4; mix.gain.value = .5; const go = (p, pts) => { p.setValueAtTime(pts[0][1], t); for (const [w, v] of pts.slice(1)) p.linearRampToValueAtTime(v, t + w); }; go(lp.frequency, cut); go(g.gain, gains); mix.connect(sh); sh.connect(lp); lp.connect(g); let end = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); go(p.pan, pan); g.connect(p); end = p; } end.connect(this.tune === 'menu' ? this.menu : this.sfx); for (const [type, r, v] of [['sawtooth', 1, .5], ['sawtooth', .5, .45], ['triangle', 1.5, .25], ['sine', .25, .4]]) { const o = c.createOscillator(), q = c.createGain(); o.type = type; q.gain.value = v; go(o.frequency, freqs.map(([w, f]) => [w, f * r])); o.connect(q); q.connect(mix); o.start(t); o.stop(t + len); } },
  rev(at = 0, k = .8) { if (!this.ctx || this.ctx.state === 'suspended') return; const p = this.pitch; this.motor(at, 1.75, [[0, 55 * p], [.16, 185 * p], [.34, 95 * p], [.62, 235 * p], [.85, 205 * p], [1.7, 52 * p]], [[0, 0], [.04, .7 * k], [.34, .4 * k], [.6, .85 * k], [.9, .5 * k], [1.7, 0]], [[0, 700], [.16, 2600], [.34, 900], [.62, 3600], [1.7, 400]]); },
  flyby(at, d) { this.motor(at, 2.7, [[0, 255], [1.15, 268], [1.5, 186], [2.6, 172]], [[0, 0], [.8, .25], [1.25, 1], [1.7, .4], [2.6, 0]], [[0, 700], [1.2, 5200], [1.6, 1600], [2.6, 500]], [[0, -.9 * d], [1.05, -.6 * d], [1.5, .7 * d], [2.6, .95 * d]]); this.hiss(900, 1.1, .5, at + 1.1, 'bandpass', this.menu); }
};
