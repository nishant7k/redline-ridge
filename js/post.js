/* The camera. Each frame is drawn in high dynamic range, then goes through: ambient occlusion
   and light shafts, particles, motion blur, bloom, film tone and colour grade, edge smoothing. */
'use strict';
const DEPTH_FN = `uniform highp sampler2D tDepth;uniform mat4 invP;uniform mat4 invV;
vec3 vpos(vec2 u){float d=texture2D(tDepth,u).r;vec4 p=invP*vec4(vec3(u,d)*2.-1.,1.);return p.xyz/p.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
class Pipeline {
  constructor(r, q) {
    this.r = r; this.q = q; const HF = { type: THREE.HalfFloatType, depthBuffer: false }, RT = (o = HF) => new THREE.WebGLRenderTarget(4, 4, o), U = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }])), V2 = () => new THREE.Vector2();
    this.scene = RT({ type: THREE.HalfFloatType, samples: q.msaa, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.refl = RT({ type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.airA = RT(); this.airB = RT(); this.hdr = RT(); this.blur = RT(); this.ldr = RT({ depthBuffer: false }); this.fin = RT({ depthBuffer: false }); this.down = Array.from({ length: 6 }, () => RT()); this.up = Array.from({ length: 5 }, () => RT());
    const cam = this.camU = { tDepth: { value: this.scene.depthTexture }, invP: { value: new THREE.Matrix4() }, invV: { value: new THREE.Matrix4() } };
    this.mAir = fsMat(DEPTH_FN + NOISE + AIR + `
#include <packing>
      uniform mat4 proj,shMat;uniform sampler2D shMap;uniform vec2 px;uniform vec3 cam;uniform float time;
      vec2 snap(vec2 q){return(floor(q/px)+.5)*px;} // exactly on a pixel of the full picture: between two, flat road can look like a corner
      void main(){vec2 c0=snap(vUv);vec3 p=vpos(c0);float D=-p.z,j=ign(gl_FragCoord.xy),ao=1.;
        if(D<160.){ // ambient occlusion: how much of the open hemisphere is blocked by things nearby
          vec3 r=vpos(c0+vec2(px.x,0.))-p,l=p-vpos(c0-vec2(px.x,0.)),u=vpos(c0+vec2(0.,px.y))-p,d=p-vpos(c0-vec2(0.,px.y));
          vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));float o=0.,R=.95+D*.012,sr=min(R*proj[1][1]*.5/D,.16);
          for(int i=0;i<AO_TAPS;i++){float f=(float(i)+j)/float(AO_TAPS),t=float(i)*2.39996+j*6.2832;vec2 q=snap(c0+vec2(cos(t)*proj[0][0]/proj[1][1],sin(t))*sr*(.06+f*f*.94));if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue;vec3 v=vpos(q)-p;float L=length(v);o+=max(0.,dot(v/L,n)-.09-.0012*D)*smoothstep(R*1.7,R*.2,L);}
          ao=pow(clamp(1.-o/float(AO_TAPS)*2.3,0.,1.),1.35);ao=mix(ao,1.,smoothstep(90.,160.,D));}
        // light shafts: walk along the view ray and ask the shadow map which parts of the air are sunlit
        vec3 w=(invV*vec4(p,1.)).xyz,rd=w-cam;float L=length(rd),far=min(L,125.);rd/=L;vec4 a=shMat*vec4(cam,1.),b=shMat*vec4(cam+rd*far,1.);float s=0.;
        for(int i=0;i<RAY_STEPS;i++){float f=(float(i)+j)/float(RAY_STEPS);vec3 c=mix(a.xyz,b.xyz,f);float lit=1.;if(all(greaterThan(c.xy,vec2(.004)))&&all(lessThan(c.xy,vec2(.996))))lit=step(c.z-.0006,unpackRGBAToDepth(textureLod(shMap,c.xy,0.)));
          vec3 q=cam+rd*far*f;s+=lit*(.55+.9*vn(q.xz*.16+q.y*.21+time*.25));}
        float mu=max(dot(rd,SUND),0.),ph=.10+.55*pow(mu,3.)+.55*pow(mu,14.);gl_FragColor=vec4(ao,s/float(RAY_STEPS)*far*.0034*ph,D,1.);}`.replace(/AO_TAPS/g, q.ao).replace(/RAY_STEPS/g, q.rays), { ...cam, ...U({ proj: new THREE.Matrix4(), shMat: new THREE.Matrix4(), shMap: null, px: V2(), cam: new THREE.Vector3(), time: 0 }) });
    this.mAirBlur = fsMat(`uniform sampler2D t;uniform vec2 d;void main(){vec4 c=texture2D(t,vUv);vec2 s=c.xy;float w=1.;for(int i=-4;i<=4;i++){if(i==0)continue;vec4 q=texture2D(t,vUv+d*float(i));float k=exp(-float(i*i)*.09)*max(0.,1.-abs(q.z-c.z)/(.12+c.z*.04));s+=q.xy*k;w+=k;}gl_FragColor=vec4(s/w,c.z,1.);}`, U({ t: null, d: V2() }));
    this.mMix = fsMat(`uniform sampler2D t,air;uniform float dbg;void main(){vec4 c=texture2D(t,vUv),a=texture2D(air,vUv);c.rgb=min(c.rgb,vec3(90.));float lum=dot(c.rgb,vec3(.3,.6,.1)),ao=mix(a.x,1.,smoothstep(.6,3.,lum)*.7);c.rgb*=mix(vec3(ao),vec3(1.),vec3(.10,.06,.03)*(1.-ao));c.rgb+=${v3(LIGHT.glow.map((v, i) => v * [1, 1.3, 1.7][i]))}*a.y*${glf(PLACE.desert ? .7 : 1.7)};if(dbg>.5)c.rgb=dbg<1.5?vec3(a.x*.5):vec3(a.y);gl_FragColor=c;}`, U({ t: null, air: null, dbg: 0 }));
    this.mMotion = fsMat(`uniform sampler2D t;uniform highp sampler2D tDepth;uniform mat4 re;uniform float amt,asp;float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){vec4 c=texture2D(t,vUv);float m=smoothstep(.0,.5,c.a);vec4 q=re*vec4(vec3(vUv,texture2D(tDepth,vUv).r)*2.-1.,1.);vec2 v=(vUv-(q.xy/q.w*.5+.5))*amt;v.x*=asp;float L=length(v);v*=min(1.,.075/max(L,1e-5));v.x/=asp; // where was this point a moment ago?
        if(m<.02||L<.0006){gl_FragColor=c;return;}vec3 s=c.rgb*.5;float w=.5,j=ign(gl_FragCoord.xy)-.5;for(int i=0;i<MB;i++){float f=(float(i)+.5+j)/float(MB)-.5;vec4 k=texture2D(t,vUv+v*f);float g=smoothstep(0.,.5,k.a);s+=min(k.rgb,vec3(14.))*g;w+=g;}gl_FragColor=vec4(mix(c.rgb,s/w,m),c.a);}`.replace(/MB/g, q.blurTaps), U({ t: null, tDepth: this.scene.depthTexture, re: new THREE.Matrix4(), amt: 1, asp: 1 }));
    this.mDown = fsMat(`uniform sampler2D t;uniform vec2 px;uniform float first;vec3 s(vec2 o){vec3 c=texture2D(t,vUv+o*px).rgb;if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.85,2.6,l);c/=1.+l*.055;}return c;}void main(){vec3 c=s(vec2(0))*.125+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625+(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125;gl_FragColor=vec4(c,1.);}`, U({ t: null, px: V2(), first: 0 }));
    this.mUp = fsMat(`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture2D(t,vUv+vec2(x,y)*px).rgb*(2.-abs(float(x)))*(2.-abs(float(y)))/16.;gl_FragColor=vec4(texture2D(b,vUv).rgb+c*k,1.);}`, U({ t: null, b: null, px: V2(), k: 1 }));
    /* The grade moves with the action: colder and harder at speed, hot on nitro, drained when you hit something. */
    this.gradeU = U({ t: null, bloom: null, expo: 1, speed: 0, nitro: 0, hit: 0, fade: 0, time: 0, asp: 1 });
    this.mGrade = fsMat(`uniform sampler2D t,bloom;uniform float expo,speed,nitro,hit,fade,time,asp;
      vec3 film(vec3 x){x=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
      void main(){vec2 c=vUv-.5;float r2=dot(c*vec2(asp,1.),c*vec2(asp,1.))/(.25*(asp*asp+1.));vec2 ca=c*r2*(${isTouch ? '.0012*nitro+.006*hit' : '.0014+.0045*nitro+.010*hit'});
        vec3 h=vec3(texture2D(t,vUv+ca).r,texture2D(t,vUv).g,texture2D(t,vUv-ca).b);
        if(nitro>.01){vec3 z=vec3(0.);for(int i=1;i<=6;i++)z+=min(texture2D(t,vUv-c*float(i)*.012*nitro*r2).rgb,vec3(8.));h=mix(h,z/6.,smoothstep(.12,.7,r2)*nitro*${isTouch ? '.4' : '.75'});}
        h+=texture2D(bloom,vUv).rgb*(.115+.05*nitro);h*=expo*(1.-.50*smoothstep(.25,1.25,r2)*(1.+.25*speed));
        h=film(h*1.12);float l=dot(h,vec3(.2126,.7152,.0722));
        vec3 sh=mix(vec3(.90,1.0,1.10),vec3(.84,1.,1.17),speed),hi=mix(vec3(1.05,1.005,.94),vec3(1.10,.99,.86),nitro);h*=mix(sh,hi,smoothstep(.02,.62,l)); // cool shadows, warm light
        float sat=1.10+.05*speed+.16*nitro-.85*hit;h=mix(vec3(l),h,sat);h=mix(h,h*h*(3.-2.*h),.20+.10*speed+.25*hit);h+=vec3(.12,.0,-.01)*hit*r2;
        h=pow(max(h,0.),vec3(1./2.2));h+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*91.7,vec2(12.9898,78.233)))*43758.5453)-.5)*${isTouch ? '.007' : '.020'}*(1.-.5*l);h*=1.-fade;gl_FragColor=vec4(h,dot(h,vec3(.299,.587,.114)));}`, this.gradeU);
    this.mEdge = fsMat(`uniform sampler2D t;uniform vec2 px;void main(){vec4 M=texture2D(t,vUv);float m=M.a,n=texture2D(t,vUv+vec2(0,px.y)).a,s=texture2D(t,vUv-vec2(0,px.y)).a,e=texture2D(t,vUv+vec2(px.x,0)).a,w=texture2D(t,vUv-vec2(px.x,0)).a;
        float hi=max(m,max(max(n,s),max(e,w))),lo=min(m,min(min(n,s),min(e,w)));vec3 c=M.rgb;
        if(hi-lo>${q.msaa ? 'max(.07,hi*.17)' : 'max(.045,hi*.11)'}){float a=texture2D(t,vUv+px*vec2(-1,1)).a,b=texture2D(t,vUv+px).a,p=texture2D(t,vUv-px).a,q=texture2D(t,vUv+px*vec2(1,-1)).a;vec2 d=vec2(-((a+b)-(p+q)),(a+p)-(b+q));float k=1./(min(abs(d.x),abs(d.y))+max((a+b+p+q)*.03125,.0078));d=clamp(d*k,-8.,8.)*px;vec3 A=.5*(texture2D(t,vUv+d*(1./3.-.5)).rgb+texture2D(t,vUv+d*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(t,vUv-d*.5).rgb+texture2D(t,vUv+d*.5).rgb);float L=dot(B,vec3(.299,.587,.114));c=(L<lo||L>hi)?A:B;}
        else{vec3 bl=(texture2D(t,vUv+vec2(0,px.y)).rgb+texture2D(t,vUv-vec2(0,px.y)).rgb+texture2D(t,vUv+vec2(px.x,0)).rgb+texture2D(t,vUv-vec2(px.x,0)).rgb)*.25;c+=(c-bl)*${isTouch ? '.5' : '.32'};}gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`, U({ t: null, px: V2() }));
    /* When the picture is drawn smaller than the screen, enlarge it here instead of leaving it to the browser, which smears it.
       Each new pixel looks at 12 neighbours, finds which way the edge runs, and stretches its filter along that edge (after AMD's FSR 1). */
    this.mGrow = fsMat(`uniform sampler2D t;uniform vec2 src,dst;ivec2 top;vec4 P(ivec2 p){return texelFetch(t,clamp(p,ivec2(0),top),0);}
      void edge(inout vec2 dir,inout float len,float w,float up,float l,float m,float r,float dn){float a=r-l,x=clamp(abs(a)/max(max(abs(r-m),abs(m-l)),1e-5),0.,1.),b=dn-up,y=clamp(abs(b)/max(max(abs(dn-m),abs(m-up)),1e-5),0.,1.);dir+=vec2(a,b)*w;len+=(x*x+y*y)*w;}
      void tap(inout vec3 c,inout float W,vec2 o,vec2 dir,vec2 len,float lob,float lim,vec3 s){vec2 v=vec2(dot(o,dir),dot(o,vec2(-dir.y,dir.x)))*len;float d=min(dot(v,v),lim),b=.4*d-1.,a=lob*d-1.;b=1.5625*b*b-.5625;float w=b*a*a;c+=s*w;W+=w;}
      void main(){top=ivec2(src)-1;vec2 q=gl_FragCoord.xy*src/dst-.5,f0=floor(q);q-=f0;ivec2 F=ivec2(f0);
        vec4 b=P(F+ivec2(0,-1)),c=P(F+ivec2(1,-1)),e=P(F+ivec2(-1,0)),f=P(F),g=P(F+ivec2(1,0)),h=P(F+ivec2(2,0)),i=P(F+ivec2(-1,1)),j=P(F+ivec2(0,1)),k=P(F+ivec2(1,1)),l=P(F+ivec2(2,1)),n=P(F+ivec2(0,2)),o=P(F+ivec2(1,2));
        vec2 dir=vec2(0.);float len=0.;edge(dir,len,(1.-q.x)*(1.-q.y),b.a,e.a,f.a,g.a,j.a);edge(dir,len,q.x*(1.-q.y),c.a,f.a,g.a,h.a,k.a);edge(dir,len,(1.-q.x)*q.y,f.a,i.a,j.a,k.a,n.a);edge(dir,len,q.x*q.y,g.a,j.a,k.a,l.a,o.a);
        float d2=dot(dir,dir);dir=d2<3e-5?vec2(1.,0.):dir/sqrt(d2);len*=.5;len*=len;vec2 L=vec2(1.+(1./max(abs(dir.x),abs(dir.y))-1.)*len,1.-.5*len);float lob=.5-.29*len,lim=1./lob,w=0.;vec3 s=vec3(0.);
        tap(s,w,vec2(0,-1)-q,dir,L,lob,lim,b.rgb);tap(s,w,vec2(1,-1)-q,dir,L,lob,lim,c.rgb);tap(s,w,vec2(-1,0)-q,dir,L,lob,lim,e.rgb);tap(s,w,-q,dir,L,lob,lim,f.rgb);tap(s,w,vec2(1,0)-q,dir,L,lob,lim,g.rgb);tap(s,w,vec2(2,0)-q,dir,L,lob,lim,h.rgb);tap(s,w,vec2(-1,1)-q,dir,L,lob,lim,i.rgb);tap(s,w,vec2(0,1)-q,dir,L,lob,lim,j.rgb);tap(s,w,vec2(1,1)-q,dir,L,lob,lim,k.rgb);tap(s,w,vec2(2,1)-q,dir,L,lob,lim,l.rgb);tap(s,w,vec2(0,2)-q,dir,L,lob,lim,n.rgb);tap(s,w,vec2(1,2)-q,dir,L,lob,lim,o.rgb);
        gl_FragColor=vec4(clamp(s/w,min(min(f.rgb,g.rgb),min(j.rgb,k.rgb)),max(max(f.rgb,g.rgb),max(j.rgb,k.rgb))),1.);}`, U({ t: null, src: V2(), dst: V2() }));
    this.every = 1; this.turn = 0; this.airOn = this.blurOn = true; this.clear = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1); this.clear.needsUpdate = true; this.prev = new THREE.Matrix4(); this.vcam = new THREE.PerspectiveCamera(); this.vcam.layers.enable(2); this.fresh = true;
  }
  /* w, h: the picture being drawn. W, H: the screen's own pixels. */
  size(w, h, W = w, H = h) { this.W = W; this.H = H; this.grow = w < W || h < H; const q = this.q, s = (rt, k) => rt.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))); s(this.scene, 1); s(this.refl, q.refl); s(this.airA, .5); s(this.airB, .5); s(this.hdr, 1); s(this.blur, this.blurOn ? 1 : 0); s(this.ldr, 1); if (this.grow) s(this.fin, 1); this.down.forEach((d, i) => s(d, .5 ** (i + 1))); this.up.forEach((d, i) => s(d, .5 ** (i + 1))); this.w = w; this.h = h; this.fresh = true; }
  /* Draws the scene as seen from below the road, mirrored in the plane the car is standing on. */
  mirror(scene, cam, p, n) {
    const v = this.vcam, V = (this._ ||= [0, 0, 0, 0, 0, 0].map(() => new THREE.Vector3())), [c, f, up, t] = V; c.setFromMatrixPosition(cam.matrixWorld); const d = c.clone().sub(p).dot(n); if (d < .05) return;
    const ref = a => a.addScaledVector(n, -2 * a.dot(n)); f.set(0, 0, -1).transformDirection(cam.matrixWorld); up.set(0, 1, 0).transformDirection(cam.matrixWorld); v.position.copy(c).addScaledVector(n, -2 * d); ref(f); ref(up); v.up.copy(up); v.lookAt(t.copy(v.position).add(f)); v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    reflectU.reflMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse); reflectU.reflPlane.value.set(n.x, n.y, n.z, -n.dot(p));
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, p).applyMatrix4(v.matrixWorldInverse), k = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant + .12), P = v.projectionMatrix.elements, Q = new THREE.Vector4((Math.sign(k.x) + P[8]) / P[0], (Math.sign(k.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); k.multiplyScalar(2 / k.dot(Q)); P[2] = k.x; P[6] = k.y; P[10] = k.z + 1; P[14] = k.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    reflectU.reflTex.value = null; this.r.setRenderTarget(this.refl); this.r.clear(); this.r.render(scene, v); reflectU.reflTex.value = this.refl.texture;
  }
  render(scene, cam, sun, particles, dt, dbg = 0) {
    const r = this.r, q = this.q, u = this.mAir.uniforms; r.setRenderTarget(this.scene); r.clear(); r.render(scene, cam);
    const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), inv = vp.clone().invert(); if (this.fresh) { this.prev.copy(vp); this.fresh = false; }
    this.camU.invP.value.copy(cam.projectionMatrixInverse); this.camU.invV.value.copy(cam.matrixWorld); u.proj.value.copy(cam.projectionMatrix); u.shMat.value.copy(sun.shadow.matrix); u.shMap.value = sun.shadow.map.texture; u.px.value.set(1 / this.w, 1 / this.h); u.cam.value.setFromMatrixPosition(cam.matrixWorld); u.time.value = reflectU.time.value;
    if (this.airOn) { fsPass(r, this.mAir, this.airA); const b = this.mAirBlur.uniforms; b.t.value = this.airA.texture; b.d.value.set(2 / this.w, 0); fsPass(r, this.mAirBlur, this.airB); b.t.value = this.airB.texture; b.d.value.set(0, 2 / this.h); fsPass(r, this.mAirBlur, this.airA); }
    this.mMix.uniforms.t.value = this.scene.texture; this.mMix.uniforms.air.value = this.airOn ? this.airA.texture : this.clear; this.mMix.uniforms.dbg.value = dbg; fsPass(r, this.mMix, this.hdr);
    particles.draw(r, cam, this.hdr, this.scene.depthTexture, sun, this.w, this.h);
    const sharp = this.blurOn ? this.blur : this.hdr; if (this.blurOn) { const m = this.mMotion.uniforms; m.t.value = this.hdr.texture; m.re.value.multiplyMatrices(this.prev, inv); m.amt.value = clamp(.0095 / Math.max(dt, .004), .25, 1.25); m.asp.value = this.w / this.h; fsPass(r, this.mMotion, this.blur); } this.prev.copy(vp);
    let src = sharp; const d = this.mDown.uniforms; this.down.forEach((t, i) => { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i ? 0 : 1; fsPass(r, this.mDown, t); src = t; });
    const up = this.mUp.uniforms; for (let i = 4; i >= 0; i--) { up.t.value = src.texture; up.b.value = this.down[i].texture; up.px.value.set(1 / src.width, 1 / src.height); up.k.value = 1.05; fsPass(r, this.mUp, this.up[i]); src = this.up[i]; }
    const g = this.gradeU; g.t.value = sharp.texture; g.bloom.value = src.texture; g.asp.value = this.w / this.h; g.time.value = reflectU.time.value; fsPass(r, this.mGrade, this.ldr);
    this.mEdge.uniforms.t.value = this.ldr.texture; this.mEdge.uniforms.px.value.set(1 / this.w, 1 / this.h); fsPass(r, this.mEdge, this.grow ? this.fin : null);
    if (this.grow) { const e = this.mGrow.uniforms; e.t.value = this.fin.texture; e.src.value.set(this.w, this.h); e.dst.value.set(this.W, this.H); fsPass(r, this.mGrow, null); }
  }
}
