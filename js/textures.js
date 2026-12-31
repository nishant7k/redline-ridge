/* Every surface is made from noise on the graphics card at load time: colour, height,
   normal, roughness and ambient occlusion maps. No image files. */
'use strict';
const TILE = `
/* Noise that repeats every "n" cells, so textures tile without a seam. */
float pn(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  #define C(o) h12(mod(i+o,n)+n*1.7)
  return mix(mix(C(vec2(0,0)),C(vec2(1,0)),f.x),mix(C(vec2(0,1)),C(vec2(1,1)),f.x),f.y);}
float pf(vec2 u,float n){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*pn(u*n,n);n*=2.;a*=.5;}return s;}
/* Cells: x = distance to the nearest point, y = distance to the border, z = a random number per cell. */
vec3 cell(vec2 u,float n){vec2 p=u*n,i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,n),o=g+h22(c+n*3.1)-f;float d=dot(o,o);if(d<a){b=a;a=d;id=h12(c+n*5.3);}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b)-sqrt(a),id);}
`;
const RECIPES = {
  noise: { n: 1, f: `c=vec3(pf(u,16.),pn(u*16.,16.),pf(u+.37,16.));h=c.x;r=1.;` }, // soft noise, looked up instead of recomputed for every pixel
  asphalt: { n: 3.2, f: `
    vec3 s=cell(u,150.),s2=cell(u+.37,74.);float m=pf(u,5.),fine=pf(u+.3,60.);
    float stone=smoothstep(.62,.12,s.x)*(.5+.5*s.z),big=smoothstep(.5,.1,s2.x)*step(.62,s2.z);
    vec2 w=u+.05*vec2(pf(u,6.),pf(u+.5,6.));vec3 k=cell(w,4.);float crack=smoothstep(.028,.0,k.y)*smoothstep(.52,.66,pf(u+.7,3.));
    h=.45+.3*stone+.22*big+.12*(fine-.5)-.6*crack;
    c=mix(vec3(.030,.030,.033),vec3(.115,.110,.104),stone*(.25+.75*s.z)*.75);c=mix(c,vec3(.17,.16,.145),big*s2.z*.5);c*=.72+.6*m;c=mix(c,vec3(.012),crack);
    r=.80-.12*stone+.1*fine;` },
  rock: { n: 9, f: `
    vec2 w=u+.07*vec2(pf(u,4.),pf(u+.4,4.));vec3 a=cell(w*vec2(1.,1.),5.),b=cell(w+.21,13.);float f=pf(u,5.),g=pf(u+.6,24.);
    float lay=.5+.5*sin((w.y*9.+pf(u,3.)*2.5)*6.2832),ridge=1.-abs(pf(w,6.)*2.-1.);
    h=.34*a.z+.22*b.z+.30*ridge+.10*lay+.22*g-.35*smoothstep(.10,.0,a.y)-.14*smoothstep(.08,.0,b.y);
    c=mix(vec3(.080,.076,.074),vec3(.265,.245,.220),clamp(h*1.1,0.,1.));c=mix(c,vec3(.23,.165,.105),smoothstep(.5,.75,f)*.45);c*=.65+.7*g;
    float moss=smoothstep(.5,.7,pf(u+.13,4.))*smoothstep(.85,.35,h);c=mix(c,vec3(.065,.095,.022)*(.6+g),moss*.85);
    r=.74+.16*g+.1*moss;` },
  soil: { n: 5, f: `
    vec3 s=cell(u,34.),t=cell(u+.5,90.);float m=pf(u,6.),g=pf(u+.2,40.);float peb=smoothstep(.42,.12,s.x)*step(.55,s.z),grit=smoothstep(.45,.1,t.x)*step(.4,t.z);
    h=.3+.4*m+.4*peb+.16*grit+.12*g;c=mix(vec3(.070,.047,.030),vec3(.185,.130,.082),m*.8+g*.3);c=mix(c,vec3(.24,.2,.165)*(.6+.6*s.z),peb*.85);
    float leaf=step(.86,h12(floor(u*46.)))*smoothstep(.4,.2,length(fract(u*46.)-.5));c=mix(c,vec3(.23,.12,.03),leaf*.6);r=.93-.12*peb;` },
  grass: { n: 6, f: `
    h=0.;float tone=0.;for(int i=0;i<7;i++){float fi=float(i),a=fi*.9+.3;vec2 q=vec2(u.x*(68.+0.)+pn(u*9.+fi,9.)*3.,u.y*11.);if(i%2==1)q=vec2(u.y*68.+pn(u*9.+fi,9.)*3.,u.x*11.);vec2 id=floor(q);float z=h12(mod(id,68.)+fi*31.),e=abs(fract(q.x)-.5)*2.;float bl=smoothstep(1.,.2,e)*(1.-abs(fract(q.y+z)-.5)*1.4)*(.45+.55*z);if(bl>h){h=bl;tone=z;}}
    float m=pf(u,4.);c=mix(vec3(.022,.042,.008),mix(vec3(.075,.130,.020),vec3(.17,.185,.045),tone*tone),h);c*=.6+.8*m;r=.78;h=h*.8+.3*m;` },
  forest: { n: 5, f: `
    vec2 w=u+.012*vec2(pf(u,20.),pf(u+.5,20.));vec3 a=cell(w,9.),b=cell(w+.3,21.);float g=pf(u,48.),l=pf(u+.7,110.);
    float t1=sqrt(max(0.,1.-a.x*a.x*1.5)),t2=sqrt(max(0.,1.-b.x*b.x*1.6))*.7;h=max(t1*(.7+.3*a.z),t2)*.72+.22*g+.14*l;
    float id=t1*(.7+.3*a.z)>t2?a.z:b.z;c=mix(vec3(.028,.052,.012),vec3(.105,.150,.030),id);c=mix(c,vec3(.17,.16,.035),step(.9,id)*.6);c*=(.35+1.*h)*(.6+.8*l);r=.86;` },
  concrete: { n: 2.2, f: `
    float m=pf(u,4.),g=pf(u+.3,50.);vec3 s=cell(u,60.);float pit=smoothstep(.26,.1,s.x)*step(.8,s.z);h=.6+.18*g+.15*m-.55*pit;
    float run=pf(vec2(u.x*3.,u.y*.0+.3)+.1,8.)*smoothstep(.3,.9,pf(u+.8,3.));c=vec3(.40,.385,.355)*(.62+.6*m)*(.85+.3*g);c=mix(c,vec3(.09,.085,.07),run*.75);c=mix(c,vec3(.07,.1,.03),smoothstep(.56,.75,pf(u+.45,5.))*.5);c*=1.-.5*pit;r=.82+.1*g;` },
  bark: { n: 6, f: `
    vec2 q=vec2(u.x+.05*pf(u,6.),u.y);float a=pn(q*vec2(16.,4.),16.),b=pn(q*vec2(34.,9.)+3.,34.),g=pf(u,30.);h=.55*(1.-abs(a*2.-1.))+.3*(1.-abs(b*2.-1.))+.2*g;
    c=mix(vec3(.045,.032,.022),vec3(.20,.155,.115),h);c=mix(c,vec3(.1,.13,.05),smoothstep(.5,.75,pf(u+.4,3.))*.5);r=.9;` }
};
const TEX = {};
const TEX_GLSL = `
struct Surf{vec3 c;float h;vec2 n;float r;float ao;};
Surf surf(sampler2D A,sampler2D B,vec2 u){vec4 a=texture2D(A,u),b=texture2D(B,u);return Surf(a.rgb,a.a,b.xy*2.-1.,b.z,b.w);}
Surf blend(Surf a,Surf b,float t){float w=clamp((t*1.6-.3)+(b.h-a.h)*.7*step(.001,t)*step(t,.999),0.,1.);w=mix(w,t,.25);return Surf(mix(a.c,b.c,w),mix(a.h,b.h,w),mix(a.n,b.n,w),mix(a.r,b.r,w),mix(a.ao,b.ao,w));}
/* Turns a normal-map value into a real direction, using how the texture lies on the surface. */
vec3 bump(vec3 N,vec3 p,vec2 u,vec2 n){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(u),d=dFdy(u);vec3 x=cross(b,N),y=cross(N,a),T=x*c.x+y*d.x,B=x*c.y+y*d.y;float m=max(dot(T,T),dot(B,B));if(m<=0.)return N;m=inversesqrt(m);return normalize(T*m*n.x+B*m*n.y+N);}
`;
function makeTextures(r, size) {
  const aniso = Math.min(16, r.capabilities.getMaxAnisotropy());
  for (const [name, { n, f }] of Object.entries(RECIPES)) {
    const opt = { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: aniso };
    const A = new THREE.WebGLRenderTarget(size, size, { ...opt, type: THREE.HalfFloatType }), B = new THREE.WebGLRenderTarget(size, size, opt);
    const fn = NOISE + TILE + `void make(vec2 u,out vec3 c,out float h,out float r){${f}}`;
    const m1 = fsMat(fn + 'void main(){vec3 c;float h,r;make(vUv,c,h,r);gl_FragColor=vec4(c,h);}', {});
    const m2 = fsMat(fn + `uniform sampler2D A;uniform float px;float H(vec2 o){return texture2D(A,vUv+o*px).a;}
      void main(){vec3 c;float h,r;make(vUv,c,h,r);h=H(vec2(0));
      vec2 d=vec2(H(vec2(-1,0))-H(vec2(1,0)),H(vec2(0,-1))-H(vec2(0,1)))*.6+vec2(H(vec2(-3,0))-H(vec2(3,0)),H(vec2(0,-3))-H(vec2(0,3)))*.4;
      float o=0.;for(int i=0;i<24;i++){float t=float(i)*2.39996,q=2.+float(i)*.9;o+=clamp((H(vec2(cos(t),sin(t))*q)-h)*2.2,0.,1.);}
      gl_FragColor=vec4(clamp(d*${glf(n)}*.5+.5,0.,1.),clamp(r,0.,1.),clamp(1.-o/24.*2.6,0.,1.));}`, { A: { value: A.texture }, px: { value: 1 / size } });
    fsPass(r, m1, A); fsPass(r, m2, B); m1.dispose(); m2.dispose(); TEX[name] = [A.texture, B.texture];
  }
  r.setRenderTarget(null);
}
/* Leaves are painted once on a canvas: a sprig, a pine branch and a tuft of grass. */
function leafTextures() {
  const rng = makeRng(5), S = 512;
  const leaf = (g, x, y, a, l, w, col) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .25, -w, l * .7, -w * .8, l, 0); g.bezierCurveTo(l * .7, w * .8, l * .25, w, 0, 0); g.fillStyle = col; g.fill(); g.strokeStyle = 'rgba(215,230,120,.30)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * .95, 0); g.stroke(); g.fillStyle = 'rgba(0,15,0,.16)'; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .25, w, l * .7, w * .8, l, 0); g.fill(); g.restore(); };
  const tone = (h, l) => `hsl(${h + rng.range(-9, 9)},${rng.range(42, 62)}%,${l * rng.range(.72, 1.3)}%)`;
  TEX.leaf = paint(S, S, g => { // several twigs, leaves on both sides
    for (let k = 0; k < 15; k++) { let x = S / 2 + rng.range(-70, 70), y = S / 2 + rng.range(-70, 70), a = k / 15 * TAU + rng.range(-.3, .3); const n = 9;
      for (let i = 0; i < n; i++) { const nx = x + Math.cos(a) * 21, ny = y + Math.sin(a) * 21; if (Math.hypot(nx - S / 2, ny - S / 2) > 205) break; g.strokeStyle = '#3a2f18'; g.lineWidth = 3 - i * .25; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += rng.range(-.16, .16); for (const d of [-1, 1]) leaf(g, x, y, a + d * rng.range(.5, 1.1), rng.range(34, 52), rng.range(8, 12), tone(88, 27)); } leaf(g, x, y, a, 48, 11, tone(80, 32)); }
  });
  TEX.pine = paint(S, 256, g => { // one drooping conifer branch: a stem, side shoots, needles
    const needle = (x, y, a, l) => { g.strokeStyle = tone(112, 19); g.lineWidth = 1.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); };
    const shoot = (x, y, a, l) => { g.strokeStyle = '#4a3823'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); for (let t = 0; t < l; t += 2.3) for (const d of [-1, 1]) needle(x + Math.cos(a) * t, y + Math.sin(a) * t, a + d * rng.range(.5, 1), rng.range(11, 17)); };
    for (let x = 10; x < S - 30; x += 15) for (const d of [-1, 1]) shoot(x, 128, d * rng.range(.75, 1.05), Math.min(108, (S - x) * .42 + 12) * rng.range(.75, 1) * Math.min(1, .45 + x / 160));
    shoot(0, 128, 0, S - 22); });
  TEX.tuft = paint(S, S, g => { for (let i = 0; i < 95; i++) { const x = rng.range(.12, .88) * S, h = rng.range(.35, .95) * S, b = (x / S - .5) * 190 + rng.range(-70, 70), w = rng.range(4, 8), gr = g.createLinearGradient(0, S, 0, S - h); gr.addColorStop(0, `hsl(88,45%,${rng.range(9, 13)}%)`); gr.addColorStop(1, `hsl(${rng.range(60, 88)},55%,${rng.range(27, 42)}%)`); g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, S); g.quadraticCurveTo(x - w * .4 + b * .2, S - h * .6, x + b, S - h); g.quadraticCurveTo(x + w * .8 + b * .2, S - h * .55, x + w, S); g.fill(); } });
  for (const k of ['leaf', 'pine', 'tuft']) { TEX[k].anisotropy = 4; }
}
