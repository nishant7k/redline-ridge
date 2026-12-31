/* The mountain pass: wet road, rock cuttings, forested slopes, trees, grass, rails and signs. */
'use strict';
const CHUNK = 120;
const reflectU = { reflTex: { value: null }, reflMat: { value: new THREE.Matrix4() }, reflPlane: { value: new THREE.Vector4(0, 1, 0, 0) }, reflOn: { value: 1 }, time: { value: 0 } };

/* How the land lies either side: 1 is a hillside, -1 a drop to the valley. */
const bandOf = (s, list) => list.reduce((m, [a, b]) => Math.max(m, smooth(a - 45, a + 45, s) * (1 - smooth(b - 45, b + 45, s))), 0);
const landR = s => -1 + 2 * bandOf(s, PLACE.hillR);
const landL = s => 1 - 2 * bandOf(s, PLACE.dropL);
const land = (s, side) => side > 0 ? landR(s) : landL(s);

function terrainAt(T, s, x, o) {
  if (CITY) return cityGround(T, s, x, o); if (PLACE.flat) return desertAt(T, s, x, o);
  const side = Math.sign(x), ax = Math.abs(x), d = ax - 8.25, p = T.at(s, side * Math.min(ax, 8.9), o), near = ax < 12 ? ax : 12 + 22 * (1 - Math.exp(-(ax - 12) / 22));
  const cx = p.x + Math.cos(p.h) * side * Math.min(ax, 8.9), cz = p.z - Math.sin(p.h) * side * Math.min(ax, 8.9);
  const wx = cx - Math.cos(p.h) * side * near - side * (ax - near), wz = cz + Math.sin(p.h) * side * near, y0 = p.y;
  const t = land(s, side) * .5 + .5, big = fbm(wx / 330, wz / 330, 3), mid = fbm(wx / 46 + 9, wz / 46, 4), cut = 5.2 + 5.5 * noise2(s / 70, side * 7) + 2 * mid;
  const crag = (1 - Math.abs(fbm(wx / 120 + 31, wz / 120, 4)) * 2.6) * 62 * smooth(180, 520, d);
  const hill = -.35 * smooth(.2, .9, d) + smooth(1.5, 5.6, d + mid * .8) * Math.max(1.6, cut) + Math.max(0, d - 5.5) * .52 * Math.exp(-d / 900) + mid * 9 * smooth(4, 50, d) + big * 120 * smooth(60, 420, d) + crag - 200 * smooth(500, 1500, d);
  const drop = -125 * (1 - Math.exp(-Math.max(0, d - 1.3) * .62 / 125)) + mid * 10 * smooth(2, 45, d) + (190 + big * 330 + crag * 1.5) * smooth(330, 1050, d) - .12 * smooth(0, 1, d);
  return { x: wx, y: y0 + lerp(drop, hill, t), z: wz, t };
}

/* Open desert: gentle dunes, with the odd cutting */
function desertAt(T, s, x, o) {
  const side = Math.sign(x), ax = Math.abs(x), d = ax - 8.25, p = T.at(s, side * Math.min(ax, 8.9), o), near = ax < 12 ? ax : 12 + 22 * (1 - Math.exp(-(ax - 12) / 22)), cx = p.x + Math.cos(p.h) * side * Math.min(ax, 8.9), cz = p.z - Math.sin(p.h) * side * Math.min(ax, 8.9), wx = cx - Math.cos(p.h) * side * near - side * (ax - near), wz = cz + Math.sin(p.h) * side * near, y0 = p.y;
  const t = land(s, side) * .5 + .5, big = fbm(wx / 260, wz / 260, 3), mid = fbm(wx / 38 + 9, wz / 38, 4), flat = -.5 * smooth(.5, 2.5, d) + mid * 3.2 * smooth(3, 30, d) + big * 26 * smooth(30, 300, d) + (40 + big * 160) * smooth(700, 1400, d), hill = smooth(1.5, 6, d + mid) * (5 + 4 * noise2(s / 60, side)) + mid * 5 * smooth(6, 40, d) + big * 30 * smooth(40, 300, d);
  return { x: wx, y: y0 + lerp(flat, hill, t), z: wz, t };
}

/* A grid of points over the land, with smooth normals taken from the shape itself. */
function sheet(ss, xs, pos, extra) {
  const P = [], N = [], U = [], W = [], I = [], m = xs.length, e = .35, a = new THREE.Vector3(), b = new THREE.Vector3(), v = q => [q.x, q.y, q.z];
  for (let i = 0; i < ss.length; i++) { let arc = 0, last = null;
    for (let j = 0; j < m; j++) {
      const s = ss[i], x = xs[j], p = v(pos(s, x)), p1 = v(pos(s + e, x)), p2 = v(pos(s, x + e)); P.push(...p);
      a.set(p1[0] - p[0], p1[1] - p[1], p1[2] - p[2]); b.set(p2[0] - p[0], p2[1] - p[1], p2[2] - p[2]); b.cross(a).normalize(); if (b.y < 0) b.negate(); N.push(b.x, b.y, b.z);
      if (last) arc += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]); last = p; const w = extra(s, x, b, arc); U.push(w[0], w[1]); if (w[2]) W.push(...w[2]);
      if (i && j) { const k = i * m + j; I.push(k - m - 1, k, k - 1, k - m - 1, k - m, k); }
    } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (W.length) g.setAttribute('mixw', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); g.computeBoundingSphere(); return g;
}
const steps = (a, b, d) => { const n = Math.round((b - a) / d); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };

const MAT = {};
function makeMaterials() {
  const T = n => ({ [n + 'A']: { value: TEX[n][0] }, [n + 'B']: { value: TEX[n][1] } }), dec = (...n) => n.map(k => `uniform sampler2D ${k}A,${k}B;`).join('');
  const std = o => new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o });

const NZ = { noiseT: { value: TEX.noise[0] } }, NZG = 'uniform sampler2D noiseT;float nz(vec2 p){return texture2D(noiseT,p/16.).r;}float nq(vec2 p){return texture2D(noiseT,p/16.).g;}';
  MAT.road = patch(std({}), 'road', {
    uniforms: { ...NZ, ...T('asphalt'), ...reflectU }, vHead: 'varying vec2 vR;varying vec3 vW;varying vec4 vRef;uniform mat4 reflMat;', vert: 'vR=uv;vW=(modelMatrix*vec4(position,1.)).xyz;vRef=reflMat*vec4(vW,1.);',
    head: NOISE + NZG + TEX_GLSL + dec('asphalt') + `varying vec2 vR;varying vec3 vW;varying vec4 vRef;uniform sampler2D reflTex;uniform vec4 reflPlane;uniform float reflOn,time;${NIGHT ? 'uniform vec4 cars[6];' : ''}Surf rs;float wet,pud,line_;
      float band(float x,float c,float w){float f=fwidth(x)+.004;return smoothstep(w+f,w-f,abs(x-c));}`,
    color: `rs=surf(asphaltA,asphaltB,vR/3.2);{float ax=abs(vR.x);
      float m1=nz(vR*vec2(.33,.085)),m2=nz(vR*vec2(.9,.5)+20.),dist=length(vViewPosition);
      vec3 c=rs.c*(.62+.85*m1);
      float inLane=abs(fract((ax-.1)/3.6)-.5);float rut=smoothstep(.13,.0,abs(inLane-.23));c*=1.-.24*rut; // tyres polish two dark tracks in every lane
      float patchy=smoothstep(.02,.0,abs(vn(vec2(floor(vR.y/23.),3.))-.5)-.17)*step(fract(vR.y/23.),.28)*step(abs(vR.x-3.6*sign(vn(vec2(floor(vR.y/23.),8.))-.5)),1.7);c*=1.-.38*patchy;
      float tar=smoothstep(.05,.0,abs(vR.x+2.6*(nz(vec2(vR.y*.05,7.))-.5)+1.2)-.015)*smoothstep(.5,.6,vn(vec2(vR.y*.03,2.)));c*=1.-.6*tar;
      float dash=smoothstep(.0,.04,fract(vR.y/12.))*smoothstep(.37,.33,fract(vR.y/12.));
      line_=max(max(band(ax,7.05,.075),band(ax,.15,.055)),band(ax,3.6,.065)*dash);float worn=smoothstep(.24,.50,m2*.65+rs.h*.55);line_*=worn*.92;
      c=mix(c,vec3(.60,.59,.55)*(.75+.35*m2),line_);
      float lowSpot=nz(vR*vec2(.24,.066)+40.)+.10*rut+.05*smoothstep(5.8,7.6,ax);
      pud=smoothstep(.555,.655,lowSpot-.10*(rs.h-.5));pud*=${glf(Math.min(1, PLACE.wet))};wet=clamp((smoothstep(.30,.60,lowSpot)*.75+.25)*${glf(PLACE.wet)}+pud,0.,1.);c*=${glf(PLACE.wet ? 1 : 1.5)};
      c*=mix(1.,.52,wet);diffuseColor.rgb=c;}`,
    rough: 'roughnessFactor=mix(mix(rs.r,.36+.22*(rs.r-.6),wet*.85),.035,pud);roughnessFactor=mix(roughnessFactor,roughnessFactor*.8,line_);',
    normal: `{vec2 rip=(vec2(nq(vR*vec2(9.,7.)+time*vec2(1.1,.7)),nq(vR*vec2(8.,9.)-time*vec2(.8,1.2)))-.5)*.022;vec2 q=mix(rs.n*mix(1.,.5,wet)*(1.-.6*smoothstep(8.,70.,length(vViewPosition))),rip,pud);normal=bump(normal,-vViewPosition,vR,q);}`,
    ao: `${NIGHT ? `{vec3 E=vec3(0.);${CITY ? `float ds=abs(mod(vR.y+14.,28.)-14.),lx=abs(vR.x)-7.2;E+=vec3(1.,.70,.38)*exp(-ds*ds/64.-lx*lx/26.)*5.;` : ''} // street lamps, then the beams and tail lights of other cars
      for(int i=0;i<CARS;i++){vec2 r=vW.xz-cars[i].xy;float f=dot(r,cars[i].zw),w=abs(r.x*cars[i].w-r.y*cars[i].z);if(f>1.5&&f<60.)E+=vec3(1.,.92,.78)*smoothstep(1.+f*.30,.3,w)*exp(-f/17.)*smoothstep(1.5,5.,f)*8.;else if(f<-1.5&&f>-9.)E+=vec3(1.,.05,.02)*exp((f+2.)/2.4)*smoothstep(2.6,.2,w)*3.2;}
      reflectedLight.directDiffuse+=E*BRDF_Lambert(material.diffuseColor);reflectedLight.directDiffuse*=mix(2.4,1.,line_);}`.replace('CARS', Q.lean ? 4 : 6) : ''}{float ao=mix(rs.ao,1.,pud);ao*=mix(.55,1.,smoothstep(8.5,7.5,abs(vR.x)));reflectedLight.indirectDiffuse*=ao;
      /* The planar reflection: the scene drawn again from below the road, blurred more where the tarmac is rough. */
      vec3 wn=inverseTransformDirection(normal,viewMatrix)-reflPlane.xyz;float nv=saturate(dot(normal,normalize(vViewPosition)));
      float off=abs(dot(reflPlane.xyz,vW)+reflPlane.w),ok=reflOn*(1.-smoothstep(.5,2.6,off));vec2 q=vRef.xy/vRef.w+wn.xz*vec2(.10,.16)*mix(.55,1.,pud);
      float lod=roughnessFactor*6.5,st=roughnessFactor*.075;vec3 R=(textureLod(reflTex,q,lod).rgb*2.+textureLod(reflTex,q+vec2(0,st),lod).rgb+textureLod(reflTex,q-vec2(0,st),lod).rgb+textureLod(reflTex,q+vec2(0,st*2.),lod+.6).rgb*.5+textureLod(reflTex,q-vec2(0,st*2.),lod+.6).rgb*.5)/5.;
      float F=.022+.978*pow(1.-nv,5.);F*=mix(.62*wet,1.,pud)*mix(1.,.8,line_);reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular*ao,R*F,ok);
      /* The shine levels off before it whites out, and paint keeps showing through it, so the road stays readable with the sun ahead. */
      vec3 g=reflectedLight.indirectSpecular+reflectedLight.directSpecular;float top=max(g.r,max(g.g,g.b));g/=1.+top*mix(2.5,2.0,pud);reflectedLight.directSpecular=g*(1.-.35*line_);reflectedLight.indirectSpecular=vec3(0.);reflectedLight.directDiffuse*=1.+1.1*line_;reflectedLight.indirectDiffuse*=1.25+.9*line_;}` });

  MAT.land = patch(std({}), 'land', {
    uniforms: { ...NZ, ...T('rock'), ...T('soil'), ...T('grass'), ...T('forest') }, vHead: 'attribute vec4 mixw;varying vec4 vMix;varying vec2 vG;varying vec3 vW;', vert: 'vMix=mixw;vG=uv;vW=(modelMatrix*vec4(position,1.)).xyz;',
    head: NOISE + NZG + TEX_GLSL + dec('rock', 'soil', 'grass', 'forest') + 'varying vec4 vMix;varying vec2 vG;varying vec3 vW;Surf gs;' + `Surf tone(Surf a){a.c*=${v3(PLACE.tint.soil || [1, 1, 1])};return a;}`,
    color: `{if(vMix.w<0.)discard;float big=nz(vW.xz*.021),mid=nz(vW.xz*.19+5.);
      gs=blend(surf(grassA,grassB,vG/3.),tone(surf(soilA,soilB,vG/5.)),clamp(vMix.y+(mid-.5)*.9,0.,1.));
      gs.c*=mix(vec3(.75,.85,.7),vec3(1.35,1.12,.72),big)*${v3(PLACE.tint.grass || [1, 1, 1])};
      ${CITY ? `{gs.c=vec3(.27,.262,.25)*(.62+.6*mid);gs.r=.62+.25*mid;gs.n*=.12;gs.ao=1.;vec2 sl=abs(fract(vG/vec2(1.2,.8))-.5);float nr=smoothstep(40.,8.,length(vViewPosition));gs.c*=1.-.45*nr*max(smoothstep(.485,.495,sl.x),smoothstep(.48,.49,sl.y));gs.c*=.9+.2*h12(floor(vG/vec2(1.2,.8)))*nr;}` : ''}
      if(vMix.z>.01){vec3 gn=normalize(cross(dFdx(vW),dFdy(vW)));Surf f=blend(surf(forestA,forestB,vW.zx/46.),surf(forestA,forestB,vW.zy/46.+.4),smoothstep(.35,.75,abs(gn.x)));f.c*=mix(vec3(.62,.85,.72),vec3(1.5,1.02,.55),smoothstep(.35,.72,big))*${v3(PLACE.tint.forest || [1, 1, 1])};gs=blend(gs,f,vMix.z);}
      if(vMix.x>.01){Surf r=surf(rockA,rockB,vG/8.),r2=surf(rockA,rockB,vG.yx/31.+.3);r.c*=(.55+1.5*r2.h*.8)*${v3(PLACE.tint.rock || [1, 1, 1])};r.n+=r2.n*.8;r.ao*=.4+.6*r2.ao;float t=clamp(vMix.x+(mid-.5)*.7,0.,1.);gs=blend(gs,r,t);
        float seep=smoothstep(.56,.72,nz(vec2(vG.x*.30,vG.y*.03+2.)))*t;gs.c*=1.-.5*seep;gs.r=mix(gs.r,.28,seep);}
      diffuseColor.rgb=gs.c;}`,
    rough: 'roughnessFactor=gs.r;', normal: 'normal=bump(normal,-vViewPosition,vG,gs.n);', ao: 'reflectedLight.indirectDiffuse*=gs.ao*vMix.w;reflectedLight.indirectSpecular*=gs.ao*vMix.w*vMix.w;reflectedLight.directDiffuse*=mix(1.,gs.ao,.45);' });

  // Leaves: light shines through them, and their edges stay soft
  const WIND = `{vec3 ip=vec3(0.);\n#ifdef USE_INSTANCING\nip=instanceMatrix[3].xyz;\n#endif\nfloat ph=dot(ip.xz,vec2(.13,.17)),k=color.a;transformed+=vec3(sin(time*1.5+ph+position.y*.5),.35*sin(time*2.3+ph*2.+position.x*2.),cos(time*1.2+ph+position.x*.7))*k;}`;
  const leaf = (map, key, thin, o = {}) => withSSS(patch(std({ map, side: THREE.DoubleSide, vertexColors: true, alphaTest: .42, alphaToCoverage: true, roughness: .62, ...o }), 'leaf' + key, {
    uniforms: { time: reflectU.time }, vHead: 'uniform float time;', vert: WIND,
    color: `{vec4 tx=texture2D(map,vMapUv);diffuseColor.rgb*=1./max(tx.a,.25);diffuseColor.a=clamp((tx.a*(1.+.35*max(0.,log2(length(fwidth(vMapUv))*512.)))-.42)/max(fwidth(tx.a),.02)+.5,0.,1.);if(diffuseColor.a<.3)discard;}vec3 thin=diffuseColor.rgb*${thin};`,
    normal: 'normal=normalize(vNormal);', ao: '{float ao=vColor.g/max(vColor.g,1e-3);reflectedLight.indirectSpecular*=.35;reflectedLight.directSpecular*=.5;}', end: 'gl_FragColor.a=max(diffuseColor.a,.01);' }));
  MAT.leaf = leaf(TEX.leaf, 'a', 'vec3(1.9,1.75,.85)'); MAT.pine = leaf(TEX.pine, 'b', 'vec3(1.1,1.2,.6)', { roughness: .7 }); MAT.tuft = leaf(TEX.tuft, 'c', 'vec3(1.9,1.8,.8)');
  const solid = (n, scale, o = {}, key = n) => patch(std({ vertexColors: true, ...o }), 'solid' + key, { uniforms: T(n), vHead: 'varying vec2 vG;', vert: 'vG=uv;', head: TEX_GLSL + dec(n) + 'varying vec2 vG;Surf gs;', color: `gs=surf(${n}A,${n}B,vG/${glf(scale)});diffuseColor.rgb*=gs.c;`, rough: 'roughnessFactor=gs.r;', normal: 'normal=bump(normal,-vViewPosition,vG,gs.n);', ao: 'reflectedLight.indirectDiffuse*=gs.ao;reflectedLight.indirectSpecular*=gs.ao;' });
  MAT.bark = solid('bark', 1); MAT.concrete = solid('concrete', 2.2, { side: THREE.DoubleSide }); MAT.stone = solid('rock', 1.6);
  MAT.steel = patch(std({ vertexColors: true, metalness: .85, roughness: .42, side: THREE.DoubleSide }), 'steel', { vHead: 'varying vec2 vG;', vert: 'vG=uv;', head: NOISE + 'varying vec2 vG;float ru;', color: 'ru=smoothstep(.60,.78,fbm(vG*vec2(.8,5.)));diffuseColor.rgb*=.65+.6*fbm(vG*vec2(3.,14.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.07,.03),ru*.8);', rough: 'roughnessFactor=mix(.30+.3*fbm(vG*6.),.9,ru);metalnessFactor*=1.-ru*.9;' });
}

/* ---------- plants ---------- */
const PLANT = {};
function makePlants() {
  const rng = makeRng(77), quad = (w, h, seg = 1) => { const g = new THREE.PlaneGeometry(w, h, seg, 1); return g; };
  const finish = (P, N, C, U, I) => { const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', P, 3); f('normal', N, 3); f('color', C, 4); f('uv', U, 2); g.setIndex(I); g.computeBoundingSphere(); return g; };
  const cards = () => ({ P: [], N: [], C: [], U: [], I: [] });
  const add = (o, g, m, centre, shade, sway, up = .35) => { const off = o.P.length / 3, v = new THREE.Vector3(), n = new THREE.Vector3(); for (let i = 0; i < g.attributes.position.count; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m); o.P.push(v.x, v.y, v.z); n.copy(v).sub(centre).normalize(); n.y += up; n.normalize(); o.N.push(n.x, n.y, n.z); const c = typeof shade === 'function' ? shade(v) : shade; o.C.push(c, c, c, sway); o.U.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); } for (const k of g.index.array) o.I.push(k + off); };
  const M = (x, y, z, rx, ry, rz) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
  const trunk = (h, r0, r1, bend = 0, limbs = []) => { const b = new Builder(), tube = (pts, ra, rb, seg) => { const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, seg, 1, 7), P = g.attributes.position, U = g.attributes.uv, L = c.getLength(), q = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { const t = U.getX(i), r = lerp(ra, rb, t) * (1 + .7 * Math.max(0, .06 - t) / .06 * (ra > .15 ? 1 : 0)); c.getPointAt(clamp(t, 0, 1), q); P.setXYZ(i, q.x + (P.getX(i) - q.x) * r, q.y + (P.getY(i) - q.y) * r, q.z + (P.getZ(i) - q.z) * r); U.setXY(i, U.getY(i), t * L * .5); } b.put(g, new THREE.Matrix4()); }; const V = (x, y, z) => new THREE.Vector3(x, y, z); tube([V(0, -1.2, 0), V(bend * .3, h * .35, 0), V(bend, h, bend * .4)], r0, r1, 6); for (const l of limbs) tube([V(...l[0]), V(...l[1]), V(...l[2])], r0 * .42, .03, 4); return b.geometry(); };

  const broad = (n, size) => { // a round-headed tree made of overlapping leafy lobes
    const o = cards(), lobes = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? 1.9 + rng() * .9 : 0; lobes.push([Math.cos(a) * r, 5.6 + rng.range(-1, 1.5) + (i ? 0 : 1.6), Math.sin(a) * r, rng.range(1.35, 1.95)]); }
    const c = new THREE.Vector3(0, 5.2, 0); for (let i = 0; i < n; i++) { const L = lobes[i % 9], a = rng() * TAU, y = rng.range(-.75, 1), q = Math.sqrt(1 - y * y), R = L[3] * rng.range(.72, 1), x = L[0] + Math.cos(a) * q * R, Y = L[1] + y * R * .8, z = L[2] + Math.sin(a) * q * R, w = size * rng.range(.8, 1.15); const lc = new THREE.Vector3(L[0], L[1] - .3, L[2]).lerp(c, .4);
      add(o, quad(w, w), M(x, Y, z, rng.range(-.7, .7), rng() * TAU, rng() * TAU), lc, v => clamp(.32 + .13 * v.distanceTo(c) + .055 * (v.y - 4), .25, 1), .07); }
    return finish(...Object.values(o)); };
  const pine = (tiers, per, H, wide = .74, seg = 2) => { const o = cards(), c = new THREE.Vector3(); for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), y0 = lerp(1.6, H - .3, t ** .92), L = lerp(3.1, .55, t ** .85) * rng.range(.9, 1.08); for (let k = 0; k < per; k++) { const y = y0 + rng.range(-.5, .5) * (1 - t) * 1.3, a = k / per * TAU + i * 1.9 + rng.range(-.35, .35), l = L * rng.range(.75, 1.12), g = quad(l, l * wide, seg), P = g.attributes.position; for (let j = 0; j < P.count; j++) { const x = P.getX(j) + l / 2, z = P.getY(j); P.setXYZ(j, x, -x * x * .13 / Math.max(1, l * .5) - Math.abs(z) * .22 - .16 * x, z); } c.set(0, y - .9, 0); add(o, g, M(0, y, 0, rng.range(-.35, .35), a, .1 + t * .45), c, v => clamp(.26 + .3 * Math.hypot(v.x, v.z) / L + .5 * Math.hypot(v.x, v.z) / 3 + .3 * t, .2, 1), .05, .25); } } return finish(...Object.values(o)); };
  const limbs = [[[0, 2.4, 0], [1, 3.9, .3], [2.2, 5.4, .8]], [[0, 2.8, 0], [-1, 4.2, .6], [-2, 5.6, 1.4]], [[0, 3.1, 0], [.2, 4.6, -1.1], [.6, 6, -2.2]]];
  PLANT.broad = { hi: broad(150, 1.75), lo: broad(34, 3.1), mat: 'leaf', trunk: trunk(6.2, .24, .07, .35, limbs) };
  PLANT.pine = { hi: pine(21, 7, 12), lo: pine(11, 4, 12, 1.3, 1), mat: 'pine', trunk: trunk(11.6, .24, .03) };
  for (const k of ['pine', 'broad']) PLANT[k + 'F'] = { hi: PLANT[k].lo, lo: k === 'pine' ? pine(8, 3, 12, 1.7, 1) : broad(18, 4), mat: PLANT[k].mat };
  PLANT.palm = { hi: palm(finish), mat: 'pine', trunk: trunk(8.2, .19, .12, .5) }; PLANT.palm.lo = PLANT.palm.hi;
  { const o = cards(), c = new THREE.Vector3(0, -.4, 0); for (let i = 0; i < 26; i++) { const a = rng() * TAU, r = rng.range(.1, .75), w = rng.range(.8, 1.15); add(o, quad(w, w), M(Math.cos(a) * r, .45 + rng() * .55 - r * .3, Math.sin(a) * r, rng.range(-.7, .3), a, rng() * TAU), c, v => clamp(.3 + .55 * v.y, .22, 1), .025, .6); } PLANT.bush = { hi: finish(...Object.values(o)), mat: 'leaf' }; PLANT.bush.lo = PLANT.bush.hi; }
  { const o = cards(), c = new THREE.Vector3(0, -1.2, 0); for (let i = 0; i < 3; i++) add(o, quad(.95, .62), M(0, .27, 0, 0, i / 3 * Math.PI, 0), c, v => clamp(.32 + 1.1 * v.y, .3, 1), .02, 1.4); PLANT.tuft = { hi: finish(...Object.values(o)), mat: 'tuft' }; }
  { const g = new THREE.IcosahedronGeometry(1, 3), P = g.attributes.position, n = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { n.fromBufferAttribute(P, i); const r = .75 + .5 * Math.abs(fbm(n.x * 1.3 + 4, n.y * 1.3 + n.z * 1.7, 3)) + .1 * Math.sign(n.x + n.y * .4) * Math.max(0, Math.abs(n.x) - .5); P.setXYZ(i, n.x * r, n.y * r * .72, n.z * r); } g.computeVertexNormals(); const U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) + P.getY(i) * .7, P.getZ(i) + P.getY(i) * .7); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(P.count * 3).fill(1), 3)); PLANT.boulder = { hi: g, lo: g, mat: 'stone' }; }
}

/* ---------- the whole pass ---------- */
class World {
  constructor(scene, q) { this.scene = scene; this.q = q; this.track = new Track(PLACE.road); this.chunks = []; this.rng = makeRng(2024); this.count = Math.ceil((this.track.len + 340 + 150) / CHUNK); this.near = []; this.lights = []; }
  build(i) {
    const T = this.track, q = this.q, a = -150 + i * CHUNK, b = a + CHUNK, g = new THREE.Group(), C = { a, b, g, plants: [], tufts: [], far: [] }, ss = steps(a, b, 3), rng = this.rng;
    const mesh = (geo, mat, cast, recv = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; g.add(m); return m; };
    C.road = mesh(sheet(steps(a, b, 2), [-8.6, -6, -3, 0, 3, 6, 8.6], (s, x) => T.at(s, x, {}), (s, x) => [x, s]), MAT.road, false); C.road.layers.set(1); // layer 1 is left out of reflections
    const xs = [8.2, 8.6, 9, 9.5, 10.2, 11, 12, 13.2, 14.6, 16.5, 19, 22, 26, 31, 38, 47, 58, 74, 95, 122, 160, 210, 275, 330, 385, 440, 500, 560, 625, 695, 770, 850, 940, 1050, 1200, 1400], o = {};
    for (const side of [1, -1]) mesh(sheet(ss, side > 0 ? xs : xs.map(x => -x).reverse(), (s, x) => terrainAt(T, s, x, o), (s, x, n, arc) => {
      const d = Math.abs(x) - 8.25, steep = 1 - n.y, rock = smooth(.24, .46, steep) * (1 - smooth(70, 200, d) * .75), forest = smooth(24, 75, d) * (1 - rock), t = land(s, side) * .5 + .5; if (CITY) return [s, side > 0 ? arc : 3000 - arc, [0, 0, CITY === 'sf' && d > 300 ? .9 : 0, d > .95 && onBridge(s) > .01 ? -1 : 1]];
      return [s, side > 0 ? arc : 3000 - arc, [rock, (1 - smooth(.4, 2.6, d)) * .95 + .12, forest, 1 - .45 * t * smooth(3.4, 1, Math.abs(d - 1.2))]]; }), MAT.land, true);
    // rails: steel over a drop, concrete under a hillside
    for (const side of [1, -1]) { let run = a; const kind = s => !CITY && land(s, side) < .1; for (let s = a + 4; s <= b + .01; s += 4) { const k = kind(run + 2), end = s >= b - .01; if (end || kind(s + 2) !== k) { this.rail(mesh, run, Math.min(s, b), side, k); run = s; } } }
    // trees, thickest where the ground is gentle
    const place = { palm: [], broad: [], pine: [], bush: [], boulder: [], tuft: [], pineF: [], broadF: [] }, dens = CITY || PLACE.desert ? 0 : q.trees;
    const put = (k, s, x, sc, tint, sink = 0) => { const p = terrainAt(T, s, x, o); place[k].push([p.x, p.y - sink, p.z, sc, rng() * TAU, tint, s]); };
    const autumn = () => rng.pick(['#ffd23a', '#ff9e2a', '#ffb52e', '#f2742a', '#e8c84a']), green = () => rng.pick(['#dfe8c8', '#c4d8a4', '#e9e3b4', '#b9cf9e']);
    for (let k = 0; k < 118 * dens; k++) { const s = rng.range(a, b), side = rng() < .5 ? 1 : -1, t = land(s, side), d = 6.5 + 125 * rng() ** 1.9, x = side * (8.3 + d), grove = noise2(s / 55 + side * 9, d / 40); if (t < 0 && side > 0 && d < 16 && grove < .15) continue; // keep views open toward the sun
      if (t > -.2 && d < 8.5) continue; const isPine = noise2(s / 130 + 40, side * 3 + d / 60) + rng.range(-.35, .35) > -.1; put(isPine ? 'pine' : 'broad', s, x, isPine ? rng.range(.75, 1.35) : rng.range(.75, 1.3), isPine ? green() : rng() < .62 ? autumn() : green(), .2); }
    for (let k = 0; k < 210 * dens; k++) { const s = rng.range(a, b), side = rng() < .5 ? 1 : -1, d = rng.range(42, 330); if (noise2(s / 70 + 60, side * 5 + d / 50) < -.25) continue; const isPine = noise2(s / 150 + 40, side * 3 + d / 90) + rng.range(-.4, .4) > -.15; put(isPine ? 'pineF' : 'broadF', s, side * (8.3 + d), rng.range(.8, 1.6), isPine ? green() : rng() < .55 ? autumn() : green(), .4); }
    for (let k = 0; k < 75 * dens; k++) { const s = rng.range(a, b), side = rng() < .5 ? 1 : -1, t = land(s, side), d = t > 0 ? rng.range(5.8, 24) : rng.range(1.9, 15); put('bush', s, side * (8.3 + d), rng.range(.6, 1.5), rng() < .3 ? autumn() : green(), .12); }
    for (let k = 0; k < (CITY ? 0 : PLACE.desert ? 60 : 16); k++) { const s = rng.range(a, b), side = rng() < .5 ? 1 : -1; if (PLACE.desert) put('boulder', s, side * (8.3 + 2 + 60 * rng() ** 2), rng.range(.2, 1.5) ** 1.3, '#d9764a', .08); else if (land(s, side) > 0) put('boulder', s, side * (8.3 + rng.range(1.7, 3)), rng.range(.18, .62) ** 1.2, '#ffffff', .05); }
    if (PLACE.desert) for (let k = 0; k < 170 * q.trees; k++) put('bush', rng.range(a, b), (rng() < .5 ? 1 : -1) * (10 + 90 * rng() ** 1.6), rng.range(.45, 1.1), rng.pick(['#cfd6b8', '#b9c4a4', '#d8cf9e']), .1);
    if (CITY) street(this, C, mesh, put, rng);
    for (let k = 0; k < (CITY ? 0 : PLACE.desert ? 700 : 1500) * q.grass; k++) { const s = rng.range(a, b), side = rng() < .5 ? 1 : -1, t = land(s, side), d = t > 0 ? rng.range(.75, 2.4) + (rng() < .3 ? rng.range(3.4, 9) : 0) : .7 + 7 * rng() ** 1.7; if (noise2(s / 5, side * 5 + d) < -.35) continue; put('tuft', s, side * (8.3 + d), rng.range(.6, 1.35), PLACE.desert ? rng.pick(['#ffdf9a', '#e8c98a', '#d9d3a0']) : rng() < .4 ? '#ffe9a0' : green(), .03); }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), col = new THREE.Color(), V = new THREE.Vector3(), S = new THREE.Vector3();
    for (const k in place) { const L = place[k]; if (!L.length) continue; const P = PLANT[k], one = (geo, mat, cast) => { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((p, n) => { M.compose(V.set(p[0], p[1], p[2]), Q.setFromEuler(E.set(0, p[4], 0)), S.setScalar(p[3])); m.setMatrixAt(n, M); if (geo !== P.trunk) m.setColorAt(n, col.set(p[5])); }); m.castShadow = cast && !k.endsWith('F'); m.receiveShadow = true; m.computeBoundingSphere(); m.matrixAutoUpdate = false; g.add(m); return m; };
      const m = one(P.hi, MAT[P.mat], k !== 'tuft'); m.userData.p = P; if (k === 'tuft') { C.tufts.push(m); m.layers.set(1); } else { C.plants.push(m); if (k.endsWith('F')) m.layers.set(3); } if (P.trunk) C.far.push(one(P.trunk, MAT.bark, true)); }
    this.signs(C, mesh); this.scene.add(g); this.chunks.push(C);
  }
  rail(mesh, a, b, side, steel) {
    const T = this.track, prof = steel ? [[8.62, .40], [8.62, .46], [8.54, .51], [8.54, .57], [8.62, .62], [8.54, .67], [8.54, .73], [8.62, .78], [8.62, .84]] : [[8.38, -.05], [8.40, .10], [8.58, .34], [8.66, .84], [8.70, .87], [8.84, .87], [8.88, .84], [8.95, .34], [9.1, -.3]];
    const P = [], N = [], U = [], C = [], I = [], ss = steps(a, b, 2), m = prof.length, o = {}, A = new THREE.Vector3(); let arc = [0]; for (let j = 1; j < m; j++) arc[j] = arc[j - 1] + Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]);
    ss.forEach((s, i) => { for (let j = 0; j < m; j++) { const p = T.at(s, side * prof[j][0], o); P.push(p.x, p.y + prof[j][1], p.z); const u = prof[Math.max(0, j - 1)], v = prof[Math.min(m - 1, j + 1)], nx = -(v[1] - u[1]), ny = v[0] - u[0]; A.set(-Math.cos(p.h) * side * nx, ny, Math.sin(p.h) * side * nx).normalize(); N.push(A.x, A.y, A.z); U.push(s, arc[j]); const c = steel ? .72 : .95; C.push(c, c, c); if (i && j) { const k = i * m + j; side > 0 ? I.push(k - m - 1, k, k - 1, k - m - 1, k - m, k) : I.push(k - m - 1, k - 1, k, k - m - 1, k, k - m); } } });
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', P, 3); f('normal', N, 3); f('uv', U, 2); f('color', C, 3); g.setIndex(I); g.computeBoundingSphere(); mesh(g, steel ? MAT.steel : MAT.concrete, true);
    if (steel) { const B = new Builder(), post = new THREE.BoxGeometry(.09, 1.3, .14), cap = new THREE.BoxGeometry(.03, .09, .07); for (let s = Math.ceil(a / 4) * 4; s < b; s += 4) { B.put(post, T.matrix(s, side * 8.71, .15), '#8d9094'); B.put(cap, T.matrix(s, side * 8.52, .62), side * ROAD.side > 0 ? '#ff3a12' : '#ffb020'); } if (B.i.length) mesh(B.geometry(), MAT.steel, true); }
  }
  signs(C, mesh) {
    const T = this.track; if (!this.signMat) {
      const chev = paint(256, 256, (g, w) => { g.fillStyle = '#f7c325'; g.fillRect(0, 0, w, w); g.strokeStyle = '#111'; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, w - 20); g.fillStyle = '#111'; g.beginPath(); g.moveTo(70, 40); g.lineTo(130, 40); g.lineTo(196, 128); g.lineTo(130, 216); g.lineTo(70, 216); g.lineTo(136, 128); g.fill(); });
      this.signMat = new THREE.MeshStandardMaterial({ map: chev, roughness: .42, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: chev, emissiveIntensity: NIGHT ? .32 : .10 });
      this.board = (txt, sub, bg = '#0b5d3b') => { const t = paint(1024, 256, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 26); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 128px Khand, sans-serif'; g.fillText(txt, w / 2, 135); g.font = '500 66px Khand, sans-serif'; g.fillText(sub, w / 2, 212); }); return new THREE.MeshStandardMaterial({ map: t, roughness: .45, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: NIGHT ? .34 : .12 }); };
      this.flag = paint(1024, 160, (g, w, h) => { for (let x = 0; x < 26; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#f4f4f0' : '#141414'; g.fillRect(x * 40, y * 40, 40, 40); } });
    }
    const posts = new Builder(), cyl = new THREE.CylinderGeometry(.04, .04, 2.6, 8), plate = new THREE.PlaneGeometry(.95, .95);
    for (let s = Math.ceil(C.a / 22) * 22; s < C.b; s += 22) { const k = T.at(s).k; if (Math.abs(k) < .0062 || s < 60) continue; const side = k > 0 ? 1 : -1, m = T.matrix(s, side * 9.25, 1.75, Math.PI + side * .28); if (k > 0) m.multiply(new THREE.Matrix4().makeRotationZ(Math.PI)); const p = mesh(plate, this.signMat, true); p.matrix.copy(m); posts.put(cyl, T.matrix(s, side * 9.28, .7), '#9a9da1'); }
    const gantry = (s, txt, sub, flag) => { if (s < C.a || s >= C.b) return; const tube = new THREE.CylinderGeometry(.13, .15, 7, 12), beam = bevelBox(19.6, .16, .16, .03, 1), strut = new THREE.CylinderGeometry(.035, .035, 1.25, 6); for (const x of [-9.7, 9.7]) for (const z of [0, .7]) posts.put(tube, T.matrix(s + z, x, 3.1), '#a4a8ad'); for (const y of [5.5, 6.55]) for (const z of [0, .7]) posts.put(beam, T.matrix(s + z, 0, y), '#a4a8ad'); for (let x = -9.2; x < 9.5; x += 1.1) posts.put(strut, T.matrix(s, x, 6.02).multiply(new THREE.Matrix4().makeRotationZ(Math.round(x / 1.1) % 2 ? .7 : -.7)), '#a4a8ad');
      const p = mesh(new THREE.PlaneGeometry(7.6, 1.9), this.board(txt, sub), true); p.matrix.copy(T.matrix(s - .12, 0, 6.05, Math.PI)); if (flag) { const f = mesh(new THREE.PlaneGeometry(19, .8), new THREE.MeshStandardMaterial({ map: this.flag, roughness: .5, side: THREE.DoubleSide }), true); f.matrix.copy(T.matrix(s - .1, 0, 7.35, Math.PI)); } };
    for (const [at, txt, sub, flag] of PLACE.signs) gantry(at, txt, sub, flag); gantry(T.len, PLACE.end, 'Finish', true);
    if (posts.i.length) mesh(posts.geometry(), MAT.steel, true);
  }
  update(s, view, face = 1, p = null) { if (p) this.marks?.update(s, p, reflectU.time.value); // detail close by, simpler shapes far away
    for (const c of this.chunks) { const d = c.a > s ? c.a - s : c.b < s ? s - c.b : 0, back = face > 0 ? c.b < s - 160 : c.a > s + 160; c.g.visible = back ? d < 420 : d < view; const hi = d < this.q.lod; for (const p of c.plants) { const g = hi ? p.userData.p.hi : p.userData.p.lo; if (p.geometry !== g) p.geometry = g; if (p.userData.p.trunk || p.userData.p === PLANT.bush || p.userData.p === PLANT.boulder) p.castShadow = d < 170; } for (const t of c.far) t.visible = d < 380; for (const t of c.tufts) t.visible = d < 130; }
  }
}
