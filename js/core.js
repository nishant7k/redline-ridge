/* Shared helpers, the road's shape, and the smooth-surface builder used for car bodies. */
'use strict';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)); // frame-rate independent smoothing
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const R = (a, b) => a + Math.random() * (b - a);
const $ = id => document.getElementById(id);
function makeRng(seed) { // mulberry32
  const f = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}
/* Value noise for placing things on the CPU; the shaders have their own. */
const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise2(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v) * 2 - 1;
}
function fbm(x, y, o = 4) { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s; }

/* Track coordinates: s = metres along the road, x = metres right of the centre line. */
const ROAD = { half: 7.6, wall: 8.55, lane: [1.85, 5.4], side: 1 }; // side: 1 drives on the right (US, Europe), -1 on the left (UK, India)

/* Each entry is [metres, degrees turned]. The heading stays within about 60 degrees of
   straight ahead, so the hillside can be built as a simple sheet that never folds over itself. */
const ROUTE = [[300, 0], [140, 36], [90, 0], [175, -72], [110, 0], [120, 58], [70, 0], [110, -44], [240, 14], [150, 48], [80, 0], [190, -84], [170, 0], [120, 50], [80, -22], [120, 58], [210, 0], [175, -82], [90, 0], [130, 66], [60, 0], [140, -64], [280, 18], [140, 40], [110, 0], [170, -76], [150, 0], [125, 56], [90, 0], [120, -42], [260, 8], [150, 52], [90, 0], [170, -66], [200, 24], [500, 0]];

class Track {
  constructor(plan) {
    const pre = 200, step = this.step = 2; this.s0 = -pre;
    this.len = plan.reduce((a, p) => a + p[0], 0) - 420; // the finish line; the road carries on past it
    const n = this.n = Math.floor((pre + this.len + 400) / step);
    let k = new Float32Array(n), i = pre / step;
    for (const [l, d] of plan) for (let j = 0; j < l / step && i < n; j++) k[i++] = d / 180 * Math.PI / l;
    for (let pass = 0; pass < 2; pass++) { // easing in and out of every bend
      const o = new Float32Array(n), r = 11; for (let a = 0; a < n; a++) { let t = 0; for (let b = -r; b <= r; b++) t += k[clamp(a + b, 0, n - 1)]; o[a] = t / (2 * r + 1); } k = o;
    }
    const A = () => new Float32Array(n); this.K = k; this.H = A(); this.X = A(); this.Y = A(); this.Z = A(); this.G = A(); this.B = A();
    let h = 0, x = 0, z = 0;
    for (let a = 0; a < n; a++) {
      const s = this.s0 + a * step; h += k[a] * step; this.H[a] = h; this.X[a] = x; this.Z[a] = z; x += Math.sin(h) * step; z += Math.cos(h) * step;
      this.Y[a] = PLACE.y(s);
      this.B[a] = clamp(k[a] * 5, -.055, .055); // banking
    }
    for (let a = 0; a < n; a++) { const p = Math.max(0, a - 1), q = Math.min(n - 1, a + 1); this.G[a] = (this.Y[q] - this.Y[p]) / ((q - p) * step); }
    this.out = {};
  }
  at(s, x = 0, o = this.out) {
    const f = clamp((s - this.s0) / this.step, 0, this.n - 1.001), i = f | 0, t = f - i, L = A => A[i] + (A[i + 1] - A[i]) * t;
    const h = L(this.H); o.h = h; o.k = L(this.K); o.g = L(this.G); o.b = L(this.B);
    o.x = L(this.X) - Math.cos(h) * x; o.z = L(this.Z) + Math.sin(h) * x;
    o.y = L(this.Y) + (Math.abs(x) < 9 ? x : Math.sign(x) * 9) * o.b; // left turns (positive heading) lift the right side
    return o;
  }
  /* World position back to (s, x), starting from a nearby guess. */
  find(px, pz, s) {
    const o = {}; for (let i = 0; i < 4; i++) { this.at(s, 0, o); const dx = px - o.x, dz = pz - o.z; const f = dx * Math.sin(o.h) + dz * Math.cos(o.h), x = -dx * Math.cos(o.h) + dz * Math.sin(o.h); s += f / Math.max(.3, 1 + o.k * x); }
    this.at(s, 0, o); return { s, x: -(px - o.x) * Math.cos(o.h) + (pz - o.z) * Math.sin(o.h) };
  }
  matrix(s, x, y = 0, turn = 0) { const p = this.at(s, x); return new THREE.Matrix4().makeRotationY(p.h + turn).setPosition(p.x, p.y + y, p.z); }
}

/* Joins many coloured shapes into one mesh, so a whole truck is one draw call. */
const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();
class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  add(geo, x, y, z, sx = 1, sy = 1, sz = 1, color = '#fff', rx = 0, ry = 0, rz = 0) {
    _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); return this.put(geo, _m, color);
  }
  put(geo, m, color = '#fff') {
    _n.getNormalMatrix(m); _c.set(color); const off = this.p.length / 3, P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, C = geo.attributes.color;
    for (let k = 0; k < P.count; k++) {
      _v.fromBufferAttribute(P, k).applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, k).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(_c.r * (C ? C.getX(k) : 1), _c.g * (C ? C.getY(k) : 1), _c.b * (C ? C.getZ(k) : 1)); this.u.push(U ? U.getX(k) : 0, U ? U.getY(k) : 0);
    }
    const I = geo.index; if (I) for (let k = 0; k < I.count; k++) this.i.push(I.getX(k) + off); else for (let k = 0; k < P.count; k++) this.i.push(k + off);
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('uv', this.u, 2); g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
/* A box with rounded edges: real objects always catch a highlight along their edges. */
function bevelBox(w, h, d, r = .03, seg = 2) {
  r = Math.min(r, w / 2, h / 2, d / 2); const g = new THREE.BoxGeometry(w, h, d, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1), P = g.attributes.position, N = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3();
  const snap = (v, L) => { const i = Math.round((v / L + .5) * (seg * 2 + 1)); return i <= seg ? -L / 2 + r * i / seg : L / 2 - r * (seg * 2 + 1 - i) / seg; };
  for (let i = 0; i < P.count; i++) {
    a.set(snap(P.getX(i), w), snap(P.getY(i), h), snap(P.getZ(i), d)); b.set(clamp(a.x, -w / 2 + r, w / 2 - r), clamp(a.y, -h / 2 + r, h / 2 - r), clamp(a.z, -d / 2 + r, d / 2 - r));
    const e = a.clone().sub(b); if (e.lengthSq() < 1e-10) e.fromBufferAttribute(N, i); e.normalize(); P.setXYZ(i, b.x + e.x * r, b.y + e.y * r, b.z + e.z * r); N.setXYZ(i, e.x, e.y, e.z);
  }
  return g;
}

/* A smooth body panel: a cubic B-spline sheet pulled over rings of control points, the way
   real car surfaces are drawn. rings[i] is a closed loop of [x, y, z]. */
function loft(rings, nu, nv, tweak) {
  const R = [rings[0], rings[0], ...rings, rings[rings.length - 1], rings[rings.length - 1]], U = R.length - 3, V = rings[0].length;
  const B = t => { const a = 1 - t; return [a * a * a / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, t * t * t / 6]; };
  const at = (u, v) => {
    const fu = clamp(u, 0, 1) * U, iu = Math.min(U - 1, fu | 0), bu = B(fu - iu), fv = ((v % 1) + 1) % 1 * V, iv = (fv | 0), bv = B(fv - iv), o = [0, 0, 0];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const p = R[iu + a][(iv + b + V - 1) % V], w = bu[a] * bv[b]; o[0] += p[0] * w; o[1] += p[1] * w; o[2] += p[2] * w; }
    return tweak ? tweak(o, u, v) : o;
  };
  const P = [], N = [], T = [], I = [], a = new THREE.Vector3(), b = new THREE.Vector3(), e = 1e-3;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = j / nv, p = at(u, v); P.push(...p); T.push(u, v);
    const uu = clamp(u, .004, .996), q = at(uu - e, v), r = at(uu + e, v), s = at(uu, v - e), t = at(uu, v + e);
    a.set(r[0] - q[0], r[1] - q[1], r[2] - q[2]); b.set(t[0] - s[0], t[1] - s[1], t[2] - s[2]); b.cross(a).normalize(); a.copy(b); N.push(a.x, a.y, a.z);
    if (i < nu && j < nv) { const k = i * (nv + 1) + j; I.push(k, k + 1, k + nv + 1, k + 1, k + nv + 2, k + nv + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('rest', g.attributes.position.clone()); g.setAttribute('restN', g.attributes.normal.clone()); g.setIndex(I); g.computeBoundingSphere(); return g; // "rest" remembers the undamaged shape
}
/* Mirrors half a cross-section, listed from the bottom centre up to the top centre. */
const ring = (half, z) => { const f = half.map(([x, y, dz = 0]) => [x, y, z + dz]), b = half.slice(1, -1).reverse().map(([x, y, dz = 0]) => [-x, y, z + dz]); return [...f, ...b]; };

/* Draws text and shapes to a texture, for signs and number plates. */
function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
