/* Jump ramps down the middle of the straights, and the flight that follows. */
'use strict';
const RAMP = { L: 15, H: 1.6, W: 2.1 }, RAMPS = []; // RAMPS: where each one starts, in metres along the road
const rampRise = d => RAMP.H * clamp(d / RAMP.L, 0, 1) ** 1.7;
function rampAt(s, x) { if (Math.abs(x) < RAMP.W) for (const r of RAMPS) { const d = s - r; if (d > 0 && d < RAMP.L) return rampRise(d); } return 0; }
/* The next ramp for something travelling dir (1 or -1) from s, if it is within range */
function rampAhead(s, dir, range) { for (const r of RAMPS) { const d = dir > 0 ? r - s : s - r - RAMP.L; if (d > -RAMP.L - 4 && d < range) return { r, d }; } return null; }
/* Pick the straightest stretches, well apart and clear of overhead signs. */
function findRamps() {
  const L = []; for (let s = 340; s < T.len - 300; s += 10) { if (PLACE.signs.some(g => g[0] > s - 15 && g[0] < s + 150)) continue; let k = 0; for (let d = -30; d < 130; d += 10) k = Math.max(k, Math.abs(T.at(s + d, 0, {}).k)); if (k < .0075) L.push([k + Math.abs(T.at(s).g) * .004, s]); }
RAMPS.length = 0; const from = 340, span_ = (T.len - 640) / 6; for (let i = 0; i < 6; i++) { const best = L.filter(q => q[1] >= from + i * span_ && q[1] < from + (i + 1) * span_ && RAMPS.every(r => q[1] - r > 330)).sort((a, b) => a[0] - b[0])[0]; if (best) RAMPS.push(best[1]); } // one in each sixth of the route
}
/* No shine at all, so the arrows can be read with the sun straight ahead */
const matte = o => patch(new THREE.MeshStandardMaterial(o), 'matte', { ao: 'reflectedLight.directSpecular*=.0;reflectedLight.indirectSpecular*=.0;' });
function buildRamps(scene) {
  findRamps(); const N = 18, face = paint(256, 1024, (g, w, h) => { // orange deck with arrows pointing the way up
    g.fillStyle = '#d9480c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(20,14,10,${Math.random() * .16})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 20 + Math.random() * 90); }
    g.fillStyle = '#fbf6ea'; for (let y = 90; y < h; y += 190) { g.beginPath(); g.moveTo(w / 2, y - 60); g.lineTo(w - 34, y + 40); g.lineTo(w - 34, y + 92); g.lineTo(w / 2, y - 8); g.lineTo(34, y + 92); g.lineTo(34, y + 40); g.fill(); } g.fillStyle = '#17191c'; g.fillRect(0, 0, 12, h); g.fillRect(w - 12, 0, 12, h); }), hazard = paint(512, 64, (g, w, h) => { g.fillStyle = '#f5b70f'; g.fillRect(0, 0, w, h); g.fillStyle = '#15171a'; for (let x = -64; x < w; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 64, 0); g.lineTo(x + 32, 0); g.fill(); } }); hazard.wrapS = THREE.RepeatWrapping;
  const mk = (map, glow) => matte({ map, roughness: 1, metalness: 0, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glow }), top = mk(face, NIGHT ? .30 : .22), side = mk(hazard, NIGHT ? .26 : .16), lamp = own({ color: '#402000', emissive: '#ff9a1a', emissiveIntensity: 7, roughness: .4 });
  const strip = (rows, uv, mat) => { const P = [], U = [], I = [], m = rows[0].length; rows.forEach((q, i) => q.forEach((v, j) => { P.push(v.x, v.y, v.z); U.push(...uv(i, j)); if (i && j) { const k = i * m + j; I.push(k - m - 1, k, k - 1, k - m - 1, k - m, k); } })); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); const q = new THREE.Mesh(g, mat); q.castShadow = q.receiveShadow = true; q.matrixAutoUpdate = false; scene.add(q); };
  for (const r of RAMPS) {
    const at = (d, x, y) => { const p = T.at(r + d, x, {}); return new THREE.Vector3(p.x, p.y + y, p.z); }, S = steps(0, RAMP.L, RAMP.L / N), w = RAMP.W;
    strip(S.map(d => [-w, -w / 2, 0, w / 2, w].map(x => at(d, x, rampRise(d) + .012))), (i, j) => [j / 4, i / N], top); for (const x of [-w, w]) strip(S.map(d => [at(d, x, -.05), at(d, x, rampRise(d) + .012)]), (i, j) => [i / N * 5, j * rampRise(S[i]) / RAMP.H], side); strip([-w, 0, w].map(x => [at(RAMP.L, x, -.05), at(RAMP.L, x, RAMP.H + .012)]), (i, j) => [i * .75, j], side);
    const B = new Builder(), bar = bevelBox(.07, .05, .9, .015); for (const x of [-w, w]) for (let d = 1; d < RAMP.L; d += 1.9) { const m = T.matrix(r + d, x, rampRise(d) + .04); m.multiply(new THREE.Matrix4().makeRotationX(-Math.atan((rampRise(d + .4) - rampRise(d - .4)) / .8))); B.put(bar, m); } const q = new THREE.Mesh(B.geometry(), lamp); q.matrixAutoUpdate = false; scene.add(q);
  }
}
/* Height above the road for anything that drives. Returns the landing, once, when it comes down from a real jump. */
function fly(o, dt, s, x) {
  const h = rampAt(s, x); o.y ||= 0; if (o.y > h + .002) { o.air = (o.air || 0) + dt; o.vy = (o.vy || 0) - 12.5 * dt; o.y += o.vy * dt; if (o.y <= h) { const t = o.air, hit = -o.vy; o.y = h; o.vy = 0; o.air = 0; return hit > 2 ? { t, hit } : null; } } else { o.vy = clamp((h - o.y) / dt, 0, 7.5); o.y = h; o.air = 0; } return null;
}
/* Nose angle: follows the ramp, then the arc of the jump */
function nose(o, dt, s, x, v) { const d = .7, want = o.air ? Math.atan((o.vy || 0) / Math.max(v, 9)) * .8 : o.y > 0 ? Math.atan((rampAt(s + d, x) - rampAt(s - d, x)) / (2 * d)) : 0; return o.tip = damp(o.tip || 0, clamp(want, -.22, .22), o.air ? 4 : 16, dt); }

/* The player: take-off, landing, and bumping into the parts of a ramp that are not the way up */
function flyMe(dt) {
  for (const r of RAMPS) { const d = C.s - r, ax = Math.abs(C.x), h = rampRise(d); if (d < 0 || d > RAMP.L || ax > RAMP.W + .9 || h - C.y < .35) continue;
    if (ax < RAMP.W && d > RAMP.L - 3.5 && Math.cos(C.th - T.at(C.s).h) * C.v < 0) { // drove at the tall end
      const hard = Math.abs(C.v); C.s = r + RAMP.L + 2.4; const p = T.at(C.s, C.x, {}); C.px = p.x; C.pz = p.z; if (hard > 13) { seat(me.g, C.s, C.x, C.th + C.beta, me.body, 0, 0); const b = solid(ME); b.vel.multiplyScalar(-.18); b.vel.y = 1.5 + hard * .05; b.w.x += hard * .03; dent(me, new THREE.Vector3(0, .5, me.S.len / 2 - .1), new THREE.Vector3(0, 0, -1), hard * .008); hurtMe(hard / 60, { z: 1 }); Sound.crash(clamp(hard / 40, .3, 1)); G.slow = .6; G.shake = 1; G.hit = .5; } else { if (hard > 2) Sound.play('scrape'); C.v *= -.2; } return; }
    const sd = Math.sign(C.x) || 1, p = T.at(C.s, sd * (RAMP.W + .92), {}); C.x = sd * (RAMP.W + .92); C.px = p.x; C.pz = p.z; if (!C.scrape && Math.abs(C.v) > 6) { Sound.play('scrape'); if (C.v > 0) sparks(-sd, 8); } C.scrape = .3; C.v *= 1 - .4 * dt; }
  const was = C.air, down = fly(C, dt, C.s, C.x); if (C.air && !was) C.leap = C.s; nose(C, dt, C.s, C.x, C.v);
  if (down) { const far = Math.abs(C.s - C.leap), k = clamp(down.hit / 9, 0, 1); C.bounce = -1.6 * k; G.shake = Math.max(G.shake, .2 + k * .5); Sound.land(k); C.v *= 1 - .03 * k; for (let i = 0; i < 10 + k * 26; i++) { const p = local(R(-1, 1), .1, R(-1.9, 1.9)), v = C.v * R(.3, .8); parts.add(Math.random() < .3 ? P_SPARK : P_SMOKE, p.x, p.y, p.z, Math.sin(C.th) * v + R(-3, 3), R(.4, 2.5), Math.cos(C.th) * v + R(-3, 3), R(.4, 1.1), Math.random() < .3 ? .014 : .2, 1.3, .8, .76, .70, .3); }
    if (down.t > .45 && far > 10 && G.mode === 'race') { G.jumps++; G.leap = Math.max(G.leap, far); C.nitro = clamp(C.nitro + .2, 0, 1); style(Math.round(far * 9), 'Jump ' + span(far)); } }
}
const span = m => save.unit === 'mph' ? Math.round(m * 3.281) + ' ft' : Math.round(m) + ' m';
