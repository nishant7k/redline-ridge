/* Shader code shared by everything: procedural noise, the sky's colours, mist, soft shadows. */
'use strict';
/* At night the sun's place is taken by the moon. City air keeps a warm haze from the street lamps; the mountains stay blue. */
const MOON = CITY ? { el: .60, cool: [.030, .036, .062], warm: [.080, .062, .056], zen: [.006, .010, .027], glow: [.10, .12, .17], sun: '#a9c0ff', power: .9, haze: PLACE.light.haze * .7 } : { el: .62, cool: [.030, .044, .082], warm: [.046, .060, .100], zen: [.008, .017, .046], glow: [.11, .14, .20], sun: '#a9c4ff', power: 1.7, haze: PLACE.light.haze * .7 };
const LIGHT = NIGHT ? { ...PLACE.light, ...MOON } : PLACE.light, SUN_AZ = LIGHT.az, SUN_EL = LIGHT.el, v3 = a => `vec3(${a.map(glf).join(',')})`; // the sun sits ahead and to the right, over the open side
const SUN = new THREE.Vector3(-Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), Math.cos(SUN_AZ) * Math.cos(SUN_EL));
function glf(v) { const s = String(v); return /[.e]/.test(s) ? s : s + '.'; }
const glv = v => `vec3(${glf(v.x)},${glf(v.y)},${glf(v.z)})`;

const NOISE = `
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
`;
/* The light of each place is passed in as settings, so every destination shares one set of shaders. */
const airU = { SUND: { value: SUN }, airC: { value: new THREE.Vector3(...LIGHT.cool) }, airW: { value: new THREE.Vector3(...LIGHT.warm) }, airG: { value: new THREE.Vector3(...LIGHT.glow) }, airH: { value: new THREE.Vector2(.00042 * LIGHT.haze, CITY ? 20 : 90) } };
for (const k of ['standard', 'physical', 'basic', 'lambert']) Object.assign(THREE.ShaderLib[k].uniforms, airU);
/* Colour of the air itself in a given direction. Mist and sky share it, so hills melt into the horizon. */
const AIR = `
uniform vec3 SUND,airC,airW,airG;uniform vec2 airH;
vec3 airCol(vec3 d){
  float m=max(dot(normalize(vec3(d.x,max(d.y,0.)*.5,d.z)+1e-5),SUND),0.),side=.5+.5*dot(normalize(d.xz+1e-5),normalize(SUND.xz));
  vec3 c=mix(airC,airW,side*side*side);
  return c*.62+airG*(pow(m,6.)*.15+pow(m,40.)*.30);
}`;
const FOG_FN = AIR + `
vec3 applyAir(vec3 c,vec3 w,vec3 cam){
  vec3 r=w-cam;float L=length(r);r/=max(L,1e-4);
  float H=150.,b=airH.x*exp(-(cam.y-airH.y)/H),k=r.y/H; // mist pools in the valley and thins with height
  float o=b*(abs(k*L)<1e-3?L:(1.-exp(-clamp(k*L,-9.,9.)))/k);
  vec3 T=exp(-max(o,0.)*vec3(.82,1.,1.28)); // blue scatters away first, so distance turns warm toward the sun
  return c*T+airCol(r)*(1.-T);
}`;

/* Percentage-closer soft shadows: a shadow is crisp where it touches the thing casting it and blurs with distance. */
const SOFT = `
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float getShadow(sampler2D sm,vec2 size,float bias,float radius,vec4 sc){
  sc.xyz/=sc.w;sc.z+=bias;
  vec2 e=min(sc.xy,1.-sc.xy);float edge=smoothstep(0.,.05,min(e.x,e.y));
  if(edge<=0.||sc.z>1.)return 1.;
  vec2 tx=1./size;float a=ign(gl_FragCoord.xy)*6.2832,sum=0.,n=0.;
  for(int i=0;i<SH_FIND;i++){float f=float(i)+.5,r=sqrt(f/float(SH_FIND))*9.,t=f*2.39996+a;float z=unpackRGBAToDepth(texture2D(sm,sc.xy+vec2(cos(t),sin(t))*r*tx));if(z<sc.z-.0004){sum+=z;n++;}}
  if(n<.5)return 1.;
  float pen=clamp((sc.z-sum/n)*radius,.9,11.),lit=0.;
  for(int i=0;i<SH_TAPS;i++){float f=float(i)+.5,r=sqrt(f/float(SH_TAPS))*pen,t=f*2.39996+a;lit+=step(sc.z-r*.00005,unpackRGBAToDepth(texture2D(sm,sc.xy+vec2(cos(t),sin(t))*r*tx)));}
  return mix(1.,lit/float(SH_TAPS),edge);
}
`;
/* Your headlights: where they are, where they point, and how strong. near is the light close around the car, from its own lamps and the street lamps it passes.
   cars holds the nearest other vehicles: position and direction on the ground. */
const nightU = { hlP: { value: new THREE.Vector3(0, -999, 0) }, hlD: { value: new THREE.Vector3(0, 0, 1) }, hlOn: { value: 0 }, near: { value: 0 }, cars: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -1e5, 0, 1)) } };
const NIGHT_PARS = `uniform vec3 hlP,hlD;uniform float hlOn,near;`, HEADLIGHTS = `
#ifdef USE_FOG
if(hlOn>.001){vec3 hl=vAirPos-hlP;float hd=length(hl);hl/=max(hd,.01);
  if(hd<150.){vec2 fl=normalize(hl.xz+1e-5),fd=normalize(hlD.xz+1e-5);float c=dot(fl,fd),up=hl.y-hlD.y;
    float beam=(smoothstep(.80,.985,c)*.45+smoothstep(.93,.998,c)*.75)*smoothstep(.20,.0,up)*smoothstep(-1.,-.25,up)/(1.+hd*hd/620.)*smoothstep(150.,95.,hd)*smoothstep(.2,1.6,hd);
    vec3 E=vec3(1.,.93,.80)*beam*11.*hlOn;IncidentLight h;h.color=E;h.direction=normalize((viewMatrix*vec4(-hl,0.)).xyz);h.visible=true;
    RE_Direct(h,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    reflectedLight.directDiffuse+=E*1.05*BRDF_Lambert(material.diffuseColor);} // tarmac and grass bounce some light straight back
  reflectedLight.directDiffuse+=vec3(1.,.80,.56)*near*smoothstep(11.,2.5,hd)*(.55+.45*inverseTransformDirection(geometryNormal,viewMatrix).y)*BRDF_Lambert(material.diffuseColor);}
#endif
`;
function installChunks(q) {
  const C = THREE.ShaderChunk; if (NIGHT) { C.lights_physical_pars_fragment += '\n' + NIGHT_PARS; C.lights_fragment_end += HEADLIGHTS; }
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vAirPos;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n{vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvAirPos=(modelMatrix*wq).xyz;}\n#endif';
  C.fog_pars_fragment = '#ifdef USE_FOG\nvarying vec3 vAirPos;\n' + FOG_FN + '\n#endif';
  C.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb=applyAir(gl_FragColor.rgb,vAirPos,cameraPosition);\n#endif';
  const s = C.shadowmap_pars_fragment, a = s.indexOf('float getShadow('), b = s.indexOf('vec2 cubeToUV(');
  C.shadowmap_pars_fragment = s.slice(0, a) + SOFT.replace(/SH_FIND/g, q.shadowFind).replace(/SH_TAPS/g, q.shadowTaps) + s.slice(b);
}

/* One full-screen triangle, for every image effect. */
const FSQ = { scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mesh: null };
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); FSQ.mesh = new THREE.Mesh(g); FSQ.mesh.frustumCulled = false; FSQ.scene.add(FSQ.mesh); }
function fsMat(frag, uniforms, extra = {}) {
  if (frag.includes('airCol')) Object.assign(uniforms, airU);
  return new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vUv;\n' + frag, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, ...extra });
}
function fsPass(r, mat, target, face) { FSQ.mesh.material = mat; r.setRenderTarget(target, face); r.render(FSQ.scene, FSQ.cam); }

/* Adds code to three.js's physically based material at named points. */
function patch(mat, key, { uniforms = {}, vHead = '', vert = '', head = '', color = '', rough = '', normal = '', light = '', ao = '', out = '', end = '' }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms, NIGHT ? nightU : null);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vHead).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vert);
    let f = s.fragmentShader; const after = (n, c) => { if (c) f = f.replace(`#include <${n}>`, `#include <${n}>\n${c}`); };
    after('common', head); after('color_fragment', color); after('metalnessmap_fragment', rough); after('normal_fragment_maps', normal); after('aomap_fragment', ao); after('opaque_fragment', end);
    if (out) f = f.replace('#include <opaque_fragment>', out + '\n#include <opaque_fragment>');
    if (light) f = f.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + light);
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => key; return mat;
}
/* Light passing through thin things. Leaves and grass glow when the sun is behind them.
   The shadow is already folded into directLight.color. */
const SSS_PARS = `
vec3 gThin=vec3(0.);
#define THROUGH(L,V,N,c) gThin+=(c)*(pow(saturate(dot((V),-normalize((L)+(N)*.35))),5.)*1.5+.34*saturate(dot(-(N),(L))*.6+.4));
`;
function withSSS(mat) { // wraps an already patched material
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + SSS_PARS)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/(directLight\.color \*= [^;]*getShadow\( directionalShadowMap[^;]*;)/, '$1\n').replace(/(RE_Direct\( directLight[^;]*;)(?![\s\S]*RE_Direct\( directLight)/, '$1\nTHROUGH(directLight.direction,geometryViewDir,normal,directLight.color*thin)'))
      .replace('#include <opaque_fragment>', 'outgoingLight+=gThin*.3183;\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => key + '-sss'; return mat;
}
