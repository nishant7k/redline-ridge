/* Police chase: patrol cars that ram, flank and box you in, a wanted level that climbs,
   roadblocks, and spike strips. Reach the finish to escape. */
'use strict';
const cops = [], blocks = [], LAW = { timer: 0, next: 0, strip: null, stripS: -1e4, stripX: 0, near: 1e9, told: 0 };
function patrol() { // black and white, with a push bar and a light bar
  const o = new Car('muscle', '#0a0c11'), tex = PART.police ||= paint(512, 512, (g, w) => { g.fillStyle = '#10131a'; g.font = '700 148px Khand, sans-serif'; g.textAlign = 'center'; g.fillText('POLICE', w / 2, 300); });
  for (const m of o.mats) { const u = m.userData.u; u.liv.value.set(5, -.08, .60, .66); u.numT.value = tex; u.stripeC.value.set('#e9ebee'); u.paintB.value.set('#161a22'); }
  PART.copR ||= own({ color: '#300', emissive: '#ff1020', emissiveIntensity: 1, roughness: .3 }); PART.copB ||= own({ color: '#003', emissive: '#1846ff', emissiveIntensity: 1, roughness: .3 }); PART.copK ||= own({ color: '#0c0d0f', roughness: .5 });
  const add = (g, m, x, y, z) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = true; o.body.add(q); }; add(PART.barBase ||= bevelBox(1.16, .05, .24, .02), PART.copK, 0, 1.375, -.32); const lens = PART.barLens ||= bevelBox(.50, .10, .20, .03); add(lens, PART.copR, .28, 1.44, -.32); add(lens, PART.copB, -.28, 1.44, -.32);
  const B = new Builder(); if (!PART.push) { for (const x of [-.36, .36]) B.add(bevelBox(.06, .42, .06, .02), x, .50, 2.46); for (const y of [.36, .62]) B.add(bevelBox(.98, .05, .05, .02), 0, y, 2.46); PART.push = B.geometry(); } add(PART.push, PART.copK, 0, 0, 0);
  // coloured light thrown on the road around the car
  if (!PART.wash) { const t = paint(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.35, '#777'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }); const mk = c => new THREE.MeshBasicMaterial({ map: t, color: c, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); PART.wash = [mk('#ff1020'), mk('#1846ff')]; PART.washG = new THREE.PlaneGeometry(7, 9).rotateX(-Math.PI / 2); }
  PART.wash.forEach((m, i) => { const q = new THREE.Mesh(PART.washG, m); q.position.set(i ? -1.5 : 1.5, .05, 0); q.layers.set(1); o.g.add(q); });
  return o;
}
function makePolice() {
  for (let i = 0; i < 6; i++) { const o = patrol(), n = { o, k: 'race', cop: true, L: 4.6, W: 1.96, s: -1e4, x: 0, v: 0, now: 0, vx: 0, lane: 9, dir: 1, seen: true, out: true, i }; o.g.visible = false; scene.add(o.g); if (i < 4) { n.ai = moveCop; cops.push(n); } else { n.ai = moveBlock; n.slow = true; blocks.push(n); } }
  const B = new Builder(), spike = new THREE.ConeGeometry(.022, .10, 5); B.add(bevelBox(5.4, .035, .42, .01), 0, .02, 0, 1, 1, 1, '#15171a'); for (let x = -2.6; x < 2.65; x += .13) for (const z of [-.13, 0, .13]) B.add(spike, x + z * .3, .08, z, 1, 1, 1, '#d8dbdf'); for (const x of [-2.72, 2.72]) B.add(bevelBox(.16, .10, .5, .03), x, .05, 0, 1, 1, 1, '#ff8a1a');
  LAW.strip = new THREE.Mesh(B.geometry(), own({ vertexColors: true, roughness: .4, metalness: .4 })); LAW.strip.visible = false; LAW.strip.castShadow = LAW.strip.receiveShadow = true; scene.add(LAW.strip);
}
function park(n) { if (n.rb) n.rb = null; if (n.o.dents.length) repair(n.o); Object.assign(n, { out: true, s: -1e4, now: 0, v: 0, vx: 0, y: 0, vy: 0, air: 0, tip: 0, down: 0, fell: false }); n.o.g.visible = false; }
function clearPolice() { cops.forEach(park); blocks.forEach(park); LAW.stripS = -1e4; LAW.strip.visible = false; LAW.timer = 0; LAW.next = 26; LAW.near = 1e9; G.heat = 1; G.bust = 0; G.downs = 0; G.flat = 0; G.busted = false; }
/* Bring a patrol car into the chase from behind */
function sendCop(n, back) { park(n); const v = along(); Object.assign(n, { out: false, s: C.s - heading * back, x: (n.i % 2 ? 1 : -1) * 3, dir: heading, now: Math.max(18, Math.abs(v) + 6), role: 'ram', flank: n.i % 2 ? 1 : -1, think: R(1, 3), turn: 0, cool: .5, touched: 0 }); if (n.s < -110) n.s = -110; n.o.g.visible = true; }
const along = () => me.rb ? 0 : C.v * Math.cos(C.th - T.at(C.s).h); // the player's speed along the road
function moveCop(n, dt) {
  if (n.out) return; if (n.rb) { n.down += dt; if (n.down > 5 || Math.abs(n.s - C.s) > 150) park(n); return; }
  const pv = along() * heading, heat = G.heat, still = pv < 6; if ((n.think -= dt) < 0) { n.think = R(2.2, 4.6); const r = Math.random(); n.role = heat > 2 && r < .25 ? 'box' : r < .62 ? 'side' : 'ram'; n.flank = n.x > C.x ? 1 : -1; }
  let gap = 0, want = C.x; if (still) { gap = (n.s - C.s) * heading > 0 ? n.i < 2 ? 7 : 13 : n.i < 2 ? -6.6 : -12.6; want = clamp(C.x + (n.i > 1 ? 1.8 : 0), -6, 6); } else if (n.role === 'side') { gap = .4; want = C.x + n.flank * (n.think > 1.2 ? 3 : 1.2); } else if (n.role === 'box') { gap = 8.5; if ((n.s - C.s) * heading < 5) want = C.x + n.flank * 2.8; }
  if (G.mode === 'done' && !G.busted) gap = -60; const d = (C.s + heading * gap - n.s) * heading; let km = 0; for (let q = 0; q < 90; q += 15) km = Math.max(km, Math.abs(T.at(n.s + q * n.dir, 0, {}).k) - q * .00004);
  let vt = Math.min(Math.max(still ? -8 : 0, pv + clamp(d * .5, -16, 8 + heat * 2.4)), 60 + heat * 3.2, Math.sqrt((20 + heat * 1.4) / Math.max(km, .001))); if (G.mode === 'count') vt = 0; if (still && Math.abs(d) < 3) vt = 0;
  // traffic, wrecks, roadblocks and ramps
  for (const o of traffic) { if (o === n || o.out) continue; const e = (o.s - n.s) * n.dir, ov = o.rb || o.slow ? 0 : o.now * o.dir * n.dir, dx = o.x - n.x; if (e > 0 && e < 9 + Math.max(0, n.now - ov) * 1.3 && Math.abs(o.x - want) < 2.5) { const l = o.x - 3, r = o.x + 3; want = l < -6.6 ? r : r > 6.6 ? l : Math.abs(l - n.x) < Math.abs(r - n.x) ? l : r; if (Math.abs(dx) < 2.1 && e < 7 + (n.now - ov) * .7) vt = Math.min(vt, Math.max(0, ov)); } }
  const rp = rampAhead(n.s, n.dir, 70); if (rp) { const jump = n.dir > 0 && Math.abs(C.x) < 2.2 && n.i % 2 === 0; want = jump ? 0 : (Math.sign(n.x) || 1) * Math.max(3.9, Math.abs(want)); }
  want = clamp(want, -6.8, 6.8); if (n.dir !== heading) { vt = 0; if (n.now < 3) { n.dir = heading; n.turn = Math.PI; } } // you doubled back: stop and spin round
  const a = n.air ? 0 : n.now < vt ? (15 + heat) * (1 - (Math.max(0, n.now) / 92) ** 1.6) : -Math.min(25, (n.now - vt) * 4); n.now = Math.max(still ? -8 : 0, n.now + a * dt); if (n.turn) { n.turn = Math.max(0, n.turn - 3.6 * dt); n.now = Math.min(n.now, 7); } n.v = n.now;
  n.vx = damp(n.vx, clamp((want - n.x) * 2.1, -8.5, 8.5) * clamp(n.now / 14, 0, 1), n.air ? 0 : 4.5, dt); n.x += n.vx * dt; n.s += n.dir * n.now * dt; n.lane = n.x;
  for (const o of traffic) if (o !== n && !o.rb && !o.out && Math.abs(o.s - n.s) < (o.L + n.L) / 2 + .2) { const dx = o.x - n.x, g = (o.W + n.W) / 2 + .1 - Math.abs(dx); if (g > 0 && !o.slow) n.x -= Math.sign(dx || 1) * Math.min(g, 5 * dt); }
  if (Math.abs(n.x) > 7.1) { const out = n.vx * Math.sign(n.x); n.x = 7.1 * Math.sign(n.x); if (out > 3.2 && G.t - n.touched < 1.1 && n.now > 14) return takedown(n); n.vx *= -.2; if (out > 2) Sound.clank(.3); }
  if (fly(n, dt, n.s, n.x)) n.now *= .97; const tip = nose(n, dt, n.s, n.x, n.now), p = T.at(n.s, n.x); if ((n.s - C.s) * heading < -230) { n.s = C.s - heading * 120; n.now = Math.max(n.now, pv + 6); }
  seat(n.o.g, n.s, n.x, p.h + (n.dir < 0 ? Math.PI : 0) - n.dir * n.vx / Math.max(12, Math.abs(n.now)) + (n.turn || 0), n.o.body, clamp(-p.k * n.now * n.now * .0021, -.05, .05), clamp(-a * .0018, -.03, .04), n.y, tip); n.o.roll(n.now * dt, clamp(p.k * 6 - n.vx * .02, -.4, .4)); n.o.lights(a < -3 ? 1 : 0, 1);
}
/* Shoved into the barrier by the player */
function takedown(n) { if (!n.rb) { const b = solid(n), p = T.at(n.s, 0, {}), sd = Math.sign(n.x); b.vel.x -= Math.cos(p.h) * sd * 5; b.vel.z += Math.sin(p.h) * sd * 5; b.vel.y += 3.4; b.w.set(R(-1, 1), R(-3, 3), 0); b.w.addScaledVector(new THREE.Vector3(Math.sin(p.h), 0, Math.cos(p.h)), sd * n.dir * R(2, 4)); Sound.crash(.6); burst(b.pos.clone(), b.vel, 30, .5); } countDown(n); }
function countDown(n) { if (!n.cop || n.fell) return; n.fell = true; G.downs++; C.nitro = clamp(C.nitro + .3, 0, 1); style(900, 'Takedown'); }
function moveBlock(n, dt) { if (n.out) return; if ((C.s - n.s) * heading > 110 || Math.abs(C.s - n.s) > 700) return park(n); if (n.rb) return; const p = T.at(n.s, n.x); seat(n.o.g, n.s, n.x, p.h + n.face, n.o.body, 0, 0); n.o.lights(0, 1); n.o.g.visible = true; }
/* Two cars across the road with one way past. Placed beyond a ramp when there is one, so you can fly over them. */
function roadblock() {
  const rp = RAMPS.find(r => heading > 0 && r - C.s > 230 && r - C.s < 620), s = rp ? rp + RAMP.L + 27 : C.s + heading * 420, side = Math.random() < .5 ? 1 : -1; if (s < 120 || s > T.len - 80 || !rp && RAMPS.some(r => s > r - 40 && s < r + 130)) return false;
  for (const o of traffic) if (!o.cop && Math.abs(o.s - s) < 70) o.s += heading * 160; blocks.forEach((n, i) => { park(n); Object.assign(n, { out: false, s: s + (i ? 1.2 : 0), x: -side * (i ? .3 : 5.3), face: i ? 1.35 : 1.75, fell: false }); });
  if (rp || G.heat > 2) { LAW.stripS = rp ? s - 6 : s - 14; LAW.stripX = side * 5.2; const p = T.at(LAW.stripS, LAW.stripX); LAW.strip.position.set(p.x, p.y + .01, p.z); LAW.strip.rotation.set(0, p.h, 0); LAW.strip.visible = true; } LAW.block = { s, side, ramp: !!rp, told: false }; return true;
}
function police(dt) { // runs once a frame during a chase
  G.heat = clamp(1 + Math.floor(G.clock / 20) + Math.floor(G.downs / 3), 1, 5); const pv = Math.abs(along()); LAW.timer -= dt * (pv < 6 ? 2.5 : 1); if (LAW.timer <= 0) { LAW.timer = 3.2; const n = cops.find(q => q.out); if (n && cops.filter(q => !q.out && !q.rb).length < Math.min(4, G.heat)) { sendCop(n, G.clock < 2 ? 55 : pv < 6 ? 75 : 95 + 15 * n.i); } }
  if ((LAW.next -= dt) < 0) { const b = LAW.block; if (G.heat > 1 && blocks.every(n => n.out) && roadblock()) LAW.next = 34 - G.heat * 3; else LAW.next = 2; }
  const b = LAW.block; if (b && !b.told && Math.abs(b.s - C.s) < 330) { b.told = true; const right = b.side * heading > 0; say(b.ramp ? 'Roadblock! Take the ramp' : 'Roadblock! Keep ' + (right ? 'right' : 'left'), 2600); Sound.play('horn'); } if (b && (C.s - b.s) * heading > 12) { if (!me.rb && !C.scrape && b.told) style(b.ramp && b.flew ? 700 : 350, b.ramp && b.flew ? 'Over the roadblock' : 'Past the roadblock'); LAW.block = null; } if (b && C.air && Math.abs(C.s - b.s) < 6) b.flew = true;
  if (LAW.strip.visible) { if (Math.abs(C.s - LAW.stripS) < 1.6 && Math.abs(C.x - LAW.stripX) < 3.4 && !C.y && !me.rb && !(G.flat > 0)) { G.flat = 6; Sound.play('spike'); say('Tyres shredded', 1800); G.shake = .7; breakChain(); sparks(0, 26, -1); } if ((C.s - LAW.stripS) * heading > 90) LAW.strip.visible = false; } if (G.flat > 0) { G.flat -= dt; if (G.flat <= 0) say('Tyres back up', 1200); else if (C.v > 8 && Math.random() < .5) sparks(0, 1, Math.random() < .5 ? me.S.zf : me.S.zr); }
  const on = cops.filter(n => !n.out && !n.rb), close = on.filter(n => Math.abs(n.s - C.s) < 15); LAW.near = on.reduce((m, n) => Math.min(m, Math.abs(n.s - C.s)), 1e9);
  if (pv < 5 && !me.rb && Math.abs(C.v) < 5 && G.t > (C.safe || 0) + .5 && close.length) { if (!G.bust) say('Get moving!', 1400); G.bust += dt * (.17 + .05 * close.length); } else G.bust = Math.max(0, G.bust - dt * (pv > 12 ? .5 : .12)); if (G.bust >= 1) { G.bust = 1; G.busted = true; finish(); }
}
/* Light bars, siren and the glow at the screen edges. Kept under two flashes a second. */
function policeLights() {
  const live = G.chase && G.mode !== 'menu', t = (G.t * 1.7) % 1, r = t < .5 ? 1 : .06, k = 1 - r + .06; PART.copR.emissiveIntensity = 13 * r; PART.copB.emissiveIntensity = 17 * k; PART.wash[0].color.setRGB(.9 * r, .02 * r, .04 * r); PART.wash[1].color.setRGB(.02 * k, .10 * k, .95 * k); const near = live ? clamp(1 - LAW.near / 130, 0, 1) : 0; Sound.siren(G.mode === 'race' || G.mode === 'done' ? near : 0, LAW.near < 26);
}
