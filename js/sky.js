/* The sky is a high dynamic range picture: the sun's glow really is many times brighter than
   the clouds. It is painted once into a cube, then also lights and reflects in everything. */
'use strict';
const SKY_FRAG = NOISE + AIR + `
uniform vec3 fx,fy,fz;uniform float sunOn;
float dens(vec2 p){vec2 w=p+.55*vec2(fbm(p*.9),fbm(p*.9+4.));float a=fbm(w*1.15);return smoothstep(.47,.80,a+.13*fbm(p*5.)-.05+(${glf(LIGHT.cloud)}));}
float ridge(float a,float f,float s){return fbm(vec2(a*f+s,s*3.))*.75+.25*fbm(vec2(a*f*5.+s,1.));}
void main(){
  vec2 q=vUv*2.-1.;vec3 d=normalize(fx*q.x+fy*q.y+fz);float mu=max(dot(d,SUND),0.),y=max(d.y,0.);
  vec3 zen=${v3(LIGHT.zen)},c=mix(airCol(d),zen*1.05,1.-exp(-y*3.4));
  c+=airG*(pow(mu,10.)*.12+pow(mu,90.)*.45+pow(mu,900.)*4.);
  if(d.y>.005){ // two decks of cloud, lit from behind near the sun
    vec2 p=d.xz/(d.y+.16)*1.15+3.7;float a=dens(p);
    if(a>.001){vec2 l=normalize(SUND.xz)*.13;float th=dens(p+l)*.6+dens(p+l*2.2)*.4;float lit=exp(-th*2.2),rim=(1.-a)*pow(mu,3.);
      vec3 k=mix(vec3(.23,.26,.36),vec3(1.45,.98,.66),lit*.8)*(.72+.5*mu)+vec3(1.9,1.15,.55)*rim*(.8+3.*pow(mu,24.));k*=${NIGHT ? 'vec3(.034,.044,.075)' : '1.'};c=mix(c,mix(airCol(d),k,smoothstep(.0,.22,d.y)),a*smoothstep(.01,.14,d.y)*.94);}
    vec2 e=d.xz/(d.y+.3)*vec2(.8,2.6);e=mat2(.8,.6,-.6,.8)*e;float ci=smoothstep(.45,.95,fbm(e*1.7+fbm(e*3.)))*.38*smoothstep(.05,.3,d.y);c=mix(c,vec3(1.15,.83,.62)*(.7+mu)*${NIGHT ? 'vec3(.034,.050,.085)' : '1.'},ci*(1.-a));
  }
  ${NIGHT ? `{float open=1.-(d.y>.005?smoothstep(.0,.5,dens(d.xz/(d.y+.16)*1.15+3.7)):1.);vec3 g=floor(d*170.),f=fract(d*170.)-.5;float r=h12(g.xy+g.z*37.7),s=smoothstep(.36,.05,length(f))*step(.9930,r)*(.25+1.6*fract(r*7919.));
    c+=mix(vec3(.65,.78,1.),vec3(1.,.86,.66),fract(r*311.))*s*smoothstep(.02,.25,d.y)*open*.75; // stars, hidden by cloud
    float m=smoothstep(.99930,.99942,mu);vec2 q2=(d.xz-SUND.xz)*60.;c=mix(c,vec3(1.75,1.85,2.05)*(.72+.45*vn(q2*1.6+3.)),m*sunOn);}` : 'c+=sunOn*vec3(1.,.80,.52)*smoothstep(.99970,.99984,mu)*70.;'}
  float az=atan(d.x,d.z); // far mountain ranges, paler as they recede
  for(int i=0;i<4;i++){float f=float(i),h=(.105-.018*f)*ridge(az+10.,3.2+f*1.3,2.+f*7.)*1.55*${glf(LIGHT.ridge)}-.012*f*${glf(LIGHT.ridge)};float m=smoothstep(-.0012,.0012,h-d.y);vec3 rc=mix(vec3(.035,.055,.045)*${NIGHT ? '.12' : '1.'},airCol(d),.86-.13*f);c=mix(c,rc,m*step(0.,3.5-f));}
  float g=smoothstep(.0,-.16,d.y);c=mix(c,mix(${PLACE.desert ? 'vec3(.16,.08,.04),vec3(.26,.14,.08)' : 'vec3(.045,.055,.028),vec3(.10,.085,.06)'},.5+.5*d.y)*${NIGHT ? '.10' : '1.'},g); // the ground, for light bouncing up
  gl_FragColor=vec4(c,1.);
}`;
function makeSky(r, scene, size) {
  const opt = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter };
  const u = { fx: { value: new THREE.Vector3() }, fy: { value: new THREE.Vector3() }, fz: { value: new THREE.Vector3() }, sunOn: { value: 1 } }, m = fsMat(SKY_FRAG, u);
  const F = [[[0, 0, -1], [0, -1, 0], [1, 0, 0]], [[0, 0, 1], [0, -1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, 1]], [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]];
  const draw = (rt, sun) => { u.sunOn.value = sun; F.forEach((f, i) => { u.fx.value.fromArray(f[0]); u.fy.value.fromArray(f[1]); u.fz.value.fromArray(f[2]); fsPass(r, m, rt, i); }); r.setRenderTarget(null); };
  const cube = new THREE.WebGLCubeRenderTarget(size, opt), soft = new THREE.WebGLCubeRenderTarget(256, opt); draw(cube, 1); draw(soft, 0);
  // The cube is sampled with real directions in our own shader, so there is no mirrored axis to undo.
  const box = tex => { const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { sky: { value: tex } }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}', fragmentShader: 'uniform samplerCube sky;varying vec3 d;void main(){gl_FragColor=vec4(textureCube(sky,d).rgb,1.);}' })); m.frustumCulled = false; m.renderOrder = -10; return m; }, dome = box(cube.texture); scene.add(dome);
  const env = new THREE.Scene(); env.add(box(soft.texture));
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(env, 0, .1, 100).texture; pm.dispose();
  return { cube, dome };
}
