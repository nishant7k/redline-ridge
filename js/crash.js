/* Crash physics. In a hard hit, a car stops being "driven" and becomes a solid object with weight
   and spin: it can slide, spin, roll and tumble against the road, the rails and other traffic. */
'use strict';
const MASS = { race: 1300, sedan: 1450, suv: 2050, lorry: 9000 };
class Solid {
  constructor(g, o) { // o: mass, w half width, l half length, top, com height, wheel positions
    this.o = o; this.m = o.m; this.pos = new THREE.Vector3(0, o.com, 0).applyQuaternion(g.quaternion).add(g.position); this.q = g.quaternion.clone(); this.vel = new THREE.Vector3(); this.w = new THREE.Vector3(); this.t = 0; this.calm = 0; this.quiet = 0;
    const W = o.w * 2, H = o.top, L = o.l * 2; this.inv = new THREE.Vector3(12 / (this.m * (H * H + L * L)), 12 / (this.m * (W * W + L * L)), 12 / (this.m * (W * W + H * H)));
    const P = this.pts = [], add = (x, y, z, k) => P.push({ p: new THREE.Vector3(x, y - o.com, z), k }); for (const s of [-1, 1]) { add(s * o.w * .92, 0, o.zf, 1); add(s * o.w * .92, 0, o.zr, 1); for (const e of [-1, 1]) { add(s * o.w, .22, e * o.l, 0); add(s * o.w, o.top * .62, e * o.l * .97, 0); add(s * o.w * .62, o.top, o.roof[e < 0 ? 0 : 1], 0); } add(s * o.w, o.top * .5, 0, 0); }
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.c = new THREE.Vector3(); this.d = new THREE.Vector3(); this.iq = new THREE.Quaternion();
  }
  spinFrom(r, j, out) { return out.crossVectors(r, j).applyQuaternion(this.iq.copy(this.q).invert()).multiply(this.inv).applyQuaternion(this.q); }
  push(r, j) { this.vel.addScaledVector(j, 1 / this.m); this.w.add(this.spinFrom(r, j, this.d)); }
  at(r, out) { return out.crossVectors(this.w, r).add(this.vel); }
  soft(r, n) { return 1 / this.m + this.spinFrom(r, n, this.d).cross(r).dot(n); }
  /* One contact: stop it sinking in, bounce a little, and drag along the surface. */
  touch(r, n, depth, e, mu, wheel, hit) {
    const v = this.at(r, this.a), vn = v.dot(n); this.pos.addScaledVector(n, Math.max(0, depth - .01) * .22); if (vn >= 0) return;
    const j = -(1 + (vn < -1.5 ? e : 0)) * vn / this.soft(r, n), t = this.b.copy(v).addScaledVector(n, -vn); let m = mu;
    if (wheel) { const f = this.c.set(0, 0, 1).applyQuaternion(this.q), along = t.dot(f); t.addScaledVector(f, -along * .93); } // tyres roll forwards but grip sideways
    const slide = t.length(); this.push(r, this.c.copy(n).multiplyScalar(j)); if (slide > .02) { t.multiplyScalar(1 / slide); const f = Math.min(m * j, slide / this.soft(r, t)); this.push(r, this.c.copy(t).multiplyScalar(-f)); }
    if (hit) hit(r, n, j / this.m, slide, wheel);
  }
  step(dt, T, s0, hit) {
    const f = T.find(this.pos.x, this.pos.z, s0), p = T.at(f.s, clamp(f.x, -8.4, 8.4), this.road ||= {}), rx = -Math.cos(p.h), rz = Math.sin(p.h), fx = Math.sin(p.h), fz = Math.cos(p.h), up = this.up ||= new THREE.Vector3(), wall = this.wall ||= new THREE.Vector3(), r = this.r ||= new THREE.Vector3(); up.set(rx, p.b, rz).cross(wall.set(fx, p.g, fz)).normalize(); const N = Math.max(1, Math.ceil(dt * 240)), h = dt / N, cx = clamp(f.x, -8.4, 8.4);
    for (let k = 0; k < N; k++) {
      this.vel.y -= 9.81 * 1.15 * h; this.pos.addScaledVector(this.vel, h); const w = this.w, a = w.length(); if (a > 16) w.multiplyScalar(16 / a); if (a > 1e-4) { this.iq.setFromAxisAngle(this.d.copy(w).multiplyScalar(1 / w.length()), w.length() * h); this.q.premultiply(this.iq).normalize(); } this.vel.multiplyScalar(1 - .05 * h); w.multiplyScalar(1 - .35 * h);
      for (const c of this.pts) { r.copy(c.p).applyQuaternion(this.q); const X = this.pos.x + r.x - p.x, Y = this.pos.y + r.y - p.y, Z = this.pos.z + r.z - p.z, y = X * up.x + Y * up.y + Z * up.z; const hr = y < 2 ? rampAt(f.s + X * fx + Z * fz, cx + X * rx + Z * rz) : 0, sink = hr ? hr - y : 0; if (sink > 0 && sink < .5) this.touch(r, up, sink, c.k ? .12 : .24, c.k ? .85 : .42, c.k, hit); else if (y < 0) this.touch(r, up, -y, c.k ? .12 : .24, c.k ? .85 : .42, c.k, hit); const x = cx + X * rx + Z * rz, sd = Math.sign(x), over = Math.abs(x) - 8.42; if (over > 0) { wall.set(-sd * rx, 0, -sd * rz); this.touch(r, wall, over, .26, .30, 0, hit); } }
    }
    this.t += dt; this.s = f.s; this.x = f.x; this.calm = this.vel.lengthSq() < 2.2 && this.w.lengthSq() < .5 ? this.calm + dt : 0; if (this.calm > .2) { this.vel.multiplyScalar(1 - 4 * dt); this.w.multiplyScalar(1 - 5 * dt); }
  }
  seat(g) { g.quaternion.copy(this.q); g.position.set(0, -this.o.com, 0).applyQuaternion(this.q).add(this.pos); }
}
/* Two vehicles meeting: one shared push, split by weight, at the point where they touch. */
function clash(A, B, n, at) {
  const ra = at.clone().sub(A.pos), rb = at.clone().sub(B.pos), rel = A.at(ra, new THREE.Vector3()).sub(B.at(rb, new THREE.Vector3())), vn = rel.dot(n); if (vn >= 0) return 0;
  const j = -1.16 * vn / (A.soft(ra, n) + B.soft(rb, n)), t = rel.addScaledVector(n, -vn), k = t.length(), J = n.clone().multiplyScalar(j); if (k > .1) J.addScaledVector(t, -Math.min(.35 * j, k / (A.soft(ra, n) + B.soft(rb, n)) * .5) / k);
  A.push(ra, J); B.push(rb, J.clone().multiplyScalar(-1)); const lift = Math.min(3.4, -vn * .085); A.vel.y += lift * Math.min(1, B.m / A.m); B.vel.y += lift * Math.min(1, A.m / B.m) * .8; return -vn;
}

/* Bent metal: pushes the bodywork in around the hit, crumpled rather than smooth. */
function dent(car, p, dir, depth) {
  if (!car.shells) return; depth = clamp(depth, .02, .30); const R = .32 + depth * 2.3, u = car.dents ||= []; const same = u.find(d => Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z) < .35); if (same) same.w = Math.min(1.25, same.w + depth * 1.6); else { const v = new THREE.Vector4(p.x, p.y, p.z, Math.min(1.25, .35 + depth * 3)); if (u.length < 8) u.push(v); else { u.sort((a, b) => a.w - b.w); u[0] = v; } } for (let i = 0; i < 8; i++) car.dentU.value[i].copy(u[i] || car.none);
  for (const m of car.shells) { if (!m.userData.mine) { m.geometry = m.geometry.clone(); m.userData.mine = true; } const g = m.geometry, P = g.attributes.position, Q = g.attributes.rest; let any = false;
    for (let i = 0; i < P.count; i++) { const x = Q.getX(i), y = Q.getY(i), z = Q.getZ(i), d = Math.hypot(x - p.x, (y - p.y) * 1.25, z - p.z); if (d > R) continue; const f = (1 - d / R) ** 1.5 * depth * (.62 + .75 * Math.abs(noise2(x * 9 + z * 5, y * 11 - z * 6)) + .35 * noise2(z * 23, y * 21 + x * 17)); const X = P.getX(i) + dir.x * f, Y = P.getY(i) + dir.y * f, Z = P.getZ(i) + dir.z * f, k = Math.min(1, .34 / Math.max(1e-4, Math.hypot(X - x, Y - y, Z - z))); P.setXYZ(i, x + (X - x) * k, y + (Y - y) * k, z + (Z - z) * k); any = true; }
    if (any) { P.needsUpdate = true; g.computeVertexNormals(); g.attributes.normal.needsUpdate = true; } }
}
function repair(car) { if (!car.shells) return; car.dents = []; for (let i = 0; i < 8; i++) car.dentU.value[i].copy(car.none); for (const m of car.shells) if (m.userData.mine) { m.geometry.dispose(); m.geometry = m.userData.fresh; m.userData.mine = false; } if (car.wing) car.wing.visible = true; }

/* Loose pieces: bent panels, trim and the rear wing. */
class Debris {
  constructor(scene, n) {
    const g = new THREE.BoxGeometry(1, .06, .7, 3, 1, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + .28 * P.getX(i) ** 2 + .22 * noise2(P.getX(i) * 4 + 9, P.getZ(i) * 5)); g.computeVertexNormals(); this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: .45, metalness: .35 }), n); this.mesh.frustumCulled = false; this.mesh.castShadow = true; scene.add(this.mesh); this.scene = scene; this.n = n; this.i = 0; this.a = Array.from({ length: n }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: 1 })); this.big = []; this.M = new THREE.Matrix4(); this.S = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.clear();
  }
  clear() { const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < this.n; i++) { this.a[i].on = false; this.mesh.setMatrixAt(i, z); this.mesh.setColorAt(i, _c.set('#000')); } this.mesh.instanceMatrix.needsUpdate = true; for (const b of this.big) this.scene.remove(b.mesh); this.big = []; }
  burst(at, vel, n, colors, s) { for (let k = 0; k < n; k++) { const i = this.i = (this.i + 1) % this.n, d = this.a[i]; d.on = true; d.p.copy(at).add(this.S.set(R(-.4, .4), R(0, .4), R(-.4, .4))); d.v.copy(vel).multiplyScalar(R(.45, 1.05)).add(this.S.set(R(-5, 5), R(1.5, 7), R(-5, 5))); d.w.set(R(-14, 14), R(-14, 14), R(-14, 14)); d.q.setFromEuler(_e.set(R(0, 6), R(0, 6), 0)); d.s = R(.07, .30) ** 1.05; d.sq = R(.4, 1); d.g = s; this.mesh.setColorAt(i, _c.set(colors[k % colors.length])); } if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
  throwPart(src, vel) { src.updateWorldMatrix(true, false); const m = new THREE.Mesh(src.geometry, src.material); m.castShadow = true; m.layers.set(0); src.matrixWorld.decompose(m.position, m.quaternion, m.scale); const off = src.geometry.boundingSphere.center; const h = new THREE.Group(); h.position.copy(off).applyMatrix4(src.matrixWorld); h.quaternion.copy(m.quaternion); m.position.copy(off).negate(); m.quaternion.identity(); h.add(m); this.scene.add(h); this.big.push({ mesh: h, v: vel.clone().multiplyScalar(.75).add(new THREE.Vector3(R(-2, 2), R(4, 7), R(-2, 2))), w: new THREE.Vector3(R(-7, 7), R(-5, 5), R(-5, 5)), s: C.s }); }
  update(dt, T, s0) {
    const turn = (q, w) => { const a = w.length(); if (a > .01) q.premultiply(this.Q.setFromAxisAngle(this.S.copy(w).multiplyScalar(1 / a), a * dt)); }, fall = (p, v, w, r, s) => { v.y -= 9.81 * dt; p.addScaledVector(v, dt); const f = T.find(p.x, p.z, s), y = T.at(f.s, clamp(f.x, -8.4, 8.4)).y + r; if (Math.abs(f.x) < 8.7 && p.y < y) { p.y = y; if (v.y < 0) v.y *= -.32; v.x *= 1 - 3.2 * dt - .06; v.z *= 1 - 3.2 * dt - .06; w.multiplyScalar(.90); } return f.s; };
    for (let i = 0; i < this.n; i++) { const d = this.a[i]; if (!d.on) continue; d.g = fall(d.p, d.v, d.w, .03, d.g); turn(d.q, d.w); if (d.g < s0 - 60) d.on = false; this.mesh.setMatrixAt(i, this.M.compose(d.p, d.q, this.S.set(d.s, d.s, d.s * d.sq))); } this.mesh.instanceMatrix.needsUpdate = true;
    for (const b of this.big) { b.s = fall(b.mesh.position, b.v, b.w, .1, b.s); turn(b.mesh.quaternion, b.w); }
  }
}
