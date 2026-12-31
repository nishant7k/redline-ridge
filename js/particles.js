/* Tyre smoke, road spray, sparks, nitro flame, drifting leaves and dust in the light. They fade
   where they meet solid things, and are lit or shaded by the same sun shadows as the road. */
'use strict';
const P_SMOKE = 0, P_SPRAY = 1, P_SPARK = 2, P_FLAME = 3, P_LEAF = 4, P_MOTE = 5;
class Particles {
  constructor(max) {
    this.max = max; this.n = 0; this.head = 0; this.a = Array.from({ length: max }, () => ({ life: 0 })); const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, s] of [['pp', 4], ['pv', 4], ['pc', 4]]) { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); }
    this.u = { tDepth: { value: null }, shMap: { value: null }, shMat: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() } };
    this.mat = new THREE.ShaderMaterial({ uniforms: Object.assign(this.u, airU), depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `#include <packing>
        attribute vec4 pp,pv,pc;varying vec2 q;varying vec4 c;varying float kind,vz,lit,seed,mu;uniform sampler2D shMap;uniform mat4 shMat;
${AIR}
        void main(){q=position.xy;c=pc;kind=pv.w;seed=pc.x*7.+pp.w;vec4 v=viewMatrix*vec4(pp.xyz,1.);vec2 o=position.xy*pp.w;
          if(kind>1.5&&kind<2.5){vec3 d=(viewMatrix*vec4(pv.xyz,0.)).xyz;vec2 t=normalize(d.xy+1e-4);float L=pp.w+length(d)*.016;o=t*position.x*L+vec2(-t.y,t.x)*position.y*pp.w;}
          else{float a=pv.x;o=mat2(cos(a),sin(a),-sin(a),cos(a))*o;if(kind>3.5&&kind<4.5)o.y*=.25+.75*abs(sin(pv.y));}
          v.xy+=o;vz=-v.z;gl_Position=projectionMatrix*v;vec4 s=shMat*vec4(pp.xyz,1.);lit=1.;if(all(greaterThan(s.xy,vec2(0.)))&&all(lessThan(s.xy,vec2(1.))))lit=step(s.z-.001,unpackRGBAToDepth(textureLod(shMap,s.xy,0.)));mu=max(dot(normalize(pp.xyz-cameraPosition),SUND),0.);}`,
      fragmentShader: NOISE + `uniform highp sampler2D tDepth;uniform vec2 res,nf;varying vec2 q;varying vec4 c;varying float kind,vz,lit,seed,mu;
        void main(){float d=texture2D(tDepth,gl_FragCoord.xy/res).r*2.-1.,z=2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x)),r=length(q),a,soft;if(z<vz)discard;vec3 col=c.rgb;
          vec3 light=${NIGHT ? 'vec3(.060,.062,.080)+vec3(.05,.06,.09)*lit' : 'vec3(.42,.46,.55)+vec3(1.,.70,.42)*lit*(.9+3.2*pow(mu,5.))'};
          if(kind<1.5){float n=fbm(q*1.7+seed*3.7);a=smoothstep(1.,.15,r+.62*(n-.5))*c.a;soft=clamp((z-vz)/.7,0.,1.)*smoothstep(.3,1.6,vz);a*=soft;gl_FragColor=vec4(col*light*(.75+.5*n)*a,a);}
          else if(kind<2.5){a=smoothstep(1.,.0,abs(q.y))*smoothstep(1.,.2,abs(q.x));gl_FragColor=vec4(col*a*c.a*9.,0.);}
          else if(kind<3.5){a=smoothstep(1.,.0,r)*c.a;gl_FragColor=vec4(mix(col,vec3(1.),a*a*.5)*a*7.,0.);}
          else if(kind<4.5){a=step(abs(q.y),.62*(1.-q.x*q.x))*c.a*smoothstep(1.8,4.5,vz);gl_FragColor=vec4(col*light*a,a);}
          else{a=smoothstep(1.,.1,r)*c.a*(.12+lit*(.25+3.*pow(mu,3.)));gl_FragColor=vec4(vec3(1.,.78,.5)*a,0.);}
        }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.mesh);
  }
  add(kind, x, y, z, vx, vy, vz, life, size, grow, r, g, b, a) { const p = this.a[this.head]; this.head = (this.head + 1) % this.max; Object.assign(p, { kind, x, y, z, vx, vy, vz, life, age: 0, size, grow, r, g, b, a, rot: Math.random() * TAU, sp: (Math.random() - .5) * 2 }); }
  update(dt, floor) {
    const A = this.geo.attributes, P = A.pp.array, V = A.pv.array, C = A.pc.array; let n = 0;
    for (const p of this.a) { if (p.life <= 0) continue; p.age += dt; const t = p.age / p.life; if (t >= 1) { p.life = 0; continue; }
      const k = p.kind, drag = k === P_SMOKE ? 1.8 : k === P_SPRAY ? 1.6 : k === P_LEAF ? .9 : k === P_SPARK ? .4 : 0, f = Math.exp(-drag * dt); p.vx *= f; p.vz *= f; p.vy = p.vy * f + (k === P_SPARK ? -13 : k === P_SPRAY ? -2.4 : k === P_SMOKE ? .55 : k === P_LEAF ? -.9 : 0) * dt; if (k === P_LEAF) { p.vx += Math.sin(p.age * 2.3 + p.rot) * 2.2 * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (k === P_SPARK && p.y < floor + .03) { p.y = floor + .03; p.vy = Math.abs(p.vy) * .4; } p.rot += p.sp * dt;
      const i = n * 4; P[i] = p.x; P[i + 1] = p.y; P[i + 2] = p.z; P[i + 3] = p.size + p.grow * Math.sqrt(t); if (k === P_SPARK) { V[i] = p.vx; V[i + 1] = p.vy; V[i + 2] = p.vz; } else { V[i] = p.rot; V[i + 1] = p.age * 4 + p.rot; V[i + 2] = 0; } V[i + 3] = k; C[i] = p.r; C[i + 1] = p.g; C[i + 2] = p.b; C[i + 3] = p.a * (k === P_SMOKE || k === P_SPRAY ? Math.min(1, t * 9) * (1 - t) ** 1.4 : k === P_MOTE || k === P_LEAF ? Math.min(1, t * 5, (1 - t) * 5) : 1 - t); n++; }
    this.geo.instanceCount = n; A.pp.needsUpdate = A.pv.needsUpdate = A.pc.needsUpdate = true; this.n = n;
  }
  draw(r, cam, target, depth, sun, w, h) { if (!this.n) return; this.u.tDepth.value = depth; this.u.shMap.value = sun.shadow.map.texture; this.u.shMat.value.copy(sun.shadow.matrix); this.u.res.value.set(w, h); this.u.nf.value.set(cam.near, cam.far); r.setRenderTarget(target); r.render(this.sc, cam); }
}
