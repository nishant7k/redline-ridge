/* Cars. Bodies are smooth sculpted surfaces; panel gaps, windows, grilles and lamps are drawn
   on them by the paint shader, so they stay razor sharp at any distance. +z is forward. */
'use strict';
const PAINTS = [['Solar orange', '#e2500a', '#ffb050'], ['Glacier blue', '#0a4fae', '#58c8ff'], ['Racing red', '#b0060c', '#ff5a3c'], ['Volt lime', '#86b800', '#f0ff70'], ['Pearl white', '#cfd2d4', '#fff0dc'], ['Midnight violet', '#2c0d6b', '#c860ff']];
const liveU = { liveCube: { value: null }, liveOn: { value: 0 } };
function numberTex(n) { return (PART.nums ||= {})[n] ||= paint(256, 256, (g, w) => { g.fillStyle = '#f4f2ec'; g.beginPath(); g.arc(128, 128, 122, 0, TAU); g.fill(); g.strokeStyle = '#15171a'; g.lineWidth = 7; g.beginPath(); g.arc(128, 128, 110, 0, TAU); g.stroke(); g.fillStyle = '#15171a'; g.font = '700 172px Khand, sans-serif'; g.textAlign = 'center'; g.fillText(n, w / 2, 188); }); }
const mapRing = (z, f, cx, cy) => ring(f.map(([x, y]) => [cx * x, lerp(cy, y, cx)]), z);

/* Body cross-section: b floor, w width, h shoulder height, t top edge, c centre height */
const sec = (z, b, w, h, t, c, nose = 0) => ring([[0, b], [w * .72, b], [w * .955, b + .02], [w * .985, b + .15], [w * .992, lerp(b, h, .62)], [w, h - .10], [w * .955, h + .012], [w * .56, t], [0, c]].map(([x, y]) => [x, y, nose * (x / w) ** 2]), z);
const shut = (z, b, w, h, t, c, nose, k) => { const my = lerp(b, c, .5); return sec(z, b, w, h, t, c, nose).map(([x, y, q]) => [x * k, my + (y - my) * k, z + (q - z) * k * k]); };
/* Cabin cross-section: wb width at the waist, wt at the roof, t height */
const cab = (z, wb, wt, t, by = .76) => ring([[0, by - .21], [wb * .8, by - .21], [wb, by - .14], [wb * .995, by], [lerp(wb, wt, .5), lerp(by, t, .52)], [wt * 1.04, t - .095], [wt * .90, t - .012], [wt * .5, t + .006], [0, t + .012]], z);

const SHAPES = {
  hyper: { zf: 1.38, zr: -1.32, wr: .35, len: 4.5, w: 1.0,
    body: () => [...[.02, .6, .95].map(k => shut(-2.2, .36, .96, .80, .85, .85, .12, k)), sec(-2.1, .32, .98, .85, .90, .90, .09), sec(-1.75, .2, 1.01, .92, .94, .95), sec(-1.32, .15, 1.02, .93, .95, .97), sec(-.8, .13, .985, .80, .90, .94), sec(-.2, .12, .94, .70, .80, .84), sec(.45, .12, .94, .69, .75, .78), sec(.95, .125, .975, .78, .73, .74), sec(1.38, .13, 1.0, .86, .71, .69), sec(1.8, .145, .97, .72, .59, .60, -.06), sec(2.08, .155, .90, .51, .49, .51, -.2), ...[.94, .6, .02].map(k => shut(2.25, .16, .86, .46, .45, .46, -.3, k))],
    cabin: () => [cab(-1.95, .42, .3, .82), cab(-1.55, .58, .40, .94), cab(-1.0, .70, .47, 1.05), cab(-.45, .78, .53, 1.13), cab(.05, .80, .55, 1.145), cab(.48, .79, .55, 1.07, .74), cab(.88, .75, .53, .93, .70), cab(1.22, .68, .49, .75, .62), cab(1.42, .56, .42, .62, .56)] },
  muscle: { zf: 1.45, zr: -1.40, wr: .36, len: 4.75, w: .97,
    body: () => [...[.02, .6, .97].map(k => shut(-2.34, .36, .94, .96, 1.01, 1.01, .05, k)), sec(-2.25, .31, .96, .99, 1.04, 1.04, .04), sec(-1.85, .24, .985, .99, 1.02, 1.03), sec(-1.4, .18, .995, .98, 1.01, 1.02), sec(-.85, .17, .975, .91, .97, .98), sec(0, .16, .955, .88, .95, .96), sec(.7, .16, .96, .88, .95, .98), sec(1.1, .17, .975, .92, .95, 1.0), sec(1.45, .18, .99, .94, .94, .99), sec(1.9, .2, .97, .89, .91, .95, -.02), sec(2.22, .22, .945, .85, .88, .90, -.05), ...[.97, .6, .02].map(k => shut(2.37, .23, .93, .83, .86, .87, -.09, k))],
    cabin: () => [cab(-1.95, .6, .5, .92, .86), cab(-1.6, .72, .56, 1.06, .86), cab(-1.15, .79, .61, 1.24, .86), cab(-.7, .81, .625, 1.345, .86), cab(-.2, .82, .63, 1.375, .86), cab(.2, .81, .625, 1.34, .86), cab(.55, .80, .615, 1.2, .86), cab(.9, .77, .6, 1.03, .86), cab(1.2, .7, .57, .9, .80), cab(1.4, .6, .5, .8, .74)] },
  rally: { zf: 1.28, zr: -1.26, wr: .34, len: 4.15, w: .98,
    body: () => [...[.02, .6, .95].map(k => shut(-2.0, .36, .92, .95, 1.03, 1.03, .06, k)), sec(-1.92, .3, .95, .98, 1.05, 1.05, .04), sec(-1.6, .24, .99, .98, 1.03, 1.04), sec(-1.26, .19, 1.005, .97, 1.02, 1.03), sec(-.72, .17, .945, .88, .97, .99), sec(0, .16, .92, .85, .94, .96), sec(.62, .16, .935, .86, .93, .95), sec(.95, .17, .975, .91, .92, .94), sec(1.28, .18, 1.005, .94, .90, .92), sec(1.68, .19, .965, .84, .84, .86, -.05), sec(1.93, .2, .90, .73, .77, .79, -.12), ...[.95, .6, .02].map(k => shut(2.08, .2, .86, .68, .72, .74, -.18, k))],
    cabin: () => [cab(-1.99, .68, .54, 1.05, .82), cab(-1.88, .74, .58, 1.28, .82), cab(-1.62, .775, .60, 1.39, .82), cab(-1.1, .79, .62, 1.445, .82), cab(-.5, .80, .625, 1.455, .82), cab(.05, .80, .625, 1.42, .82), cab(.5, .79, .615, 1.28, .82), cab(.9, .76, .6, 1.08, .82), cab(1.2, .70, .57, .9, .78), cab(1.38, .6, .5, .78, .72)] },
  proto: { zf: 1.52, zr: -1.42, wr: .345, len: 4.75, w: 1.0,
    body: () => [...[.02, .6, .95].map(k => shut(-2.32, .24, .97, .70, .64, .64, .05, k)), sec(-2.22, .19, .98, .75, .66, .66, .04), sec(-1.85, .13, 1.0, .88, .67, .68), sec(-1.42, .11, 1.0, .94, .69, .73), sec(-.92, .1, .985, .80, .66, .76), sec(-.3, .1, .96, .57, .56, .72), sec(.5, .1, .96, .56, .54, .64), sec(1.08, .1, .985, .80, .52, .55), sec(1.52, .11, 1.0, .93, .50, .50), sec(1.93, .12, .98, .78, .44, .43, -.04), sec(2.22, .13, .93, .46, .36, .36, -.12), ...[.94, .6, .02].map(k => shut(2.40, .13, .88, .36, .31, .31, -.2, k))],
    cabin: () => [cab(-2.0, .2, .1, .72, .60), cab(-1.5, .32, .17, .87, .60), cab(-.9, .47, .27, .99, .60), cab(-.35, .56, .36, 1.05, .60), cab(.1, .60, .40, 1.05, .60), cab(.5, .58, .39, .97, .58), cab(.85, .52, .36, .81, .54), cab(1.15, .42, .3, .62, .48), cab(1.32, .3, .2, .5, .42)] },
  coupe: { zf: 1.34, zr: -1.33, wr: .345, len: 4.5, w: .98,
    body: () => [shut(-2.23, .34, .92, .84, .93, .94, .14, .02), shut(-2.235, .34, .92, .84, .93, .94, .14, .6), shut(-2.225, .34, .92, .84, .93, .94, .14, .95), sec(-2.12, .30, .945, .87, .965, .975, .12), sec(-1.75, .22, .99, .885, .955, .97), sec(-1.33, .16, 1.0, .875, .93, .95), sec(-.88, .14, .965, .815, .90, .92), sec(-.25, .13, .925, .76, .84, .86), sec(.42, .13, .93, .75, .82, .84), sec(.95, .14, .965, .80, .82, .835), sec(1.34, .15, .99, .845, .80, .81), sec(1.75, .165, .96, .745, .715, .735, -.05), sec(2.06, .175, .90, .575, .60, .635, -.16), shut(2.235, .185, .85, .53, .55, .575, -.26, .94), shut(2.25, .185, .85, .53, .55, .575, -.26, .6), shut(2.25, .185, .85, .53, .55, .575, -.26, .02)],
    cabin: () => [cab(-2.02, .52, .42, .82), cab(-1.72, .68, .53, .95), cab(-1.25, .765, .59, 1.10), cab(-.78, .80, .605, 1.205), cab(-.28, .81, .61, 1.25), cab(.16, .81, .605, 1.235), cab(.56, .795, .595, 1.10), cab(.95, .765, .585, .93), cab(1.3, .70, .56, .77), cab(1.5, .6, .5, .66)] },
  sedan: { zf: 1.40, zr: -1.36, wr: .335, len: 4.6, w: .92,
    body: () => [shut(-2.3, .36, .87, .92, 1.02, 1.03, .10, .02), shut(-2.3, .36, .87, .92, 1.02, 1.03, .10, .6), shut(-2.29, .36, .87, .92, 1.02, 1.03, .10, .95), sec(-2.16, .30, .89, .95, 1.05, 1.06, .07), sec(-1.75, .22, .92, .95, 1.05, 1.07), sec(-1.36, .19, .925, .94, 1.03, 1.05), sec(-.8, .18, .915, .92, 1.0, 1.02), sec(0, .18, .91, .90, .97, .99), sec(.7, .18, .915, .89, .96, .98), sec(1.4, .19, .92, .86, .92, .955), sec(1.85, .2, .90, .80, .85, .89, -.05), sec(2.1, .21, .86, .72, .77, .80, -.12), shut(2.27, .22, .82, .68, .72, .74, -.2, .95), shut(2.29, .22, .82, .68, .72, .74, -.2, .6), shut(2.29, .22, .82, .68, .72, .74, -.2, .02)],
    cabin: () => [cab(-2.05, .6, .5, .95), cab(-1.75, .72, .56, 1.08), cab(-1.3, .775, .60, 1.30), cab(-.85, .795, .625, 1.44), cab(-.3, .80, .63, 1.48), cab(.2, .80, .63, 1.46), cab(.62, .79, .62, 1.31), cab(1.02, .76, .6, 1.10), cab(1.4, .70, .58, .90), cab(1.6, .6, .5, .78)] },
  suv: { zf: 1.42, zr: -1.38, wr: .39, len: 4.7, w: .96,
    body: () => [shut(-2.32, .42, .92, 1.02, 1.08, 1.08, .06, .02), shut(-2.32, .42, .92, 1.02, 1.08, 1.08, .06, .6), shut(-2.31, .42, .92, 1.02, 1.08, 1.08, .06, .96), sec(-2.22, .38, .94, 1.03, 1.1, 1.1, .05), sec(-1.75, .3, .965, 1.04, 1.1, 1.11), sec(-1.38, .28, .97, 1.03, 1.1, 1.1), sec(-.8, .27, .955, 1.02, 1.08, 1.09), sec(0, .27, .95, 1.01, 1.07, 1.08), sec(.7, .27, .955, 1.0, 1.07, 1.09), sec(1.42, .28, .97, .98, 1.05, 1.08), sec(1.9, .3, .945, .94, 1.0, 1.03, -.04), sec(2.15, .32, .91, .88, .94, .96, -.09), shut(2.31, .34, .88, .84, .9, .92, -.13, .96), shut(2.33, .34, .88, .84, .9, .92, -.13, .6), shut(2.33, .34, .88, .84, .9, .92, -.13, .02)],
    cabin: () => [cab(-2.27, .74, .60, 1.2), cab(-2.16, .78, .64, 1.52), cab(-1.95, .80, .655, 1.68), cab(-1.3, .81, .665, 1.74), cab(-.5, .815, .67, 1.76), cab(.2, .815, .665, 1.72), cab(.68, .805, .655, 1.52), cab(1.05, .78, .64, 1.28), cab(1.38, .73, .61, 1.06), cab(1.55, .62, .5, .92)] }
};
const PAINT_HEAD = NOISE + `
varying vec3 vP;varying vec3 vNo;varying vec2 vL;uniform vec4 dents[8];uniform vec4 liv;uniform vec3 stripeC;uniform sampler2D numT;uniform vec3 paintB;uniform float brake,rev,lamps,isCabin,time;uniform vec4 whl;uniform float flat_;uniform samplerCube liveCube;uniform float liveOn;
float rbox(vec2 p,vec2 c,vec2 h,float r){vec2 q=abs(p-c)-h+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
float ink(float d){float f=fwidth(d);return smoothstep(f*.75,-f*.75,d);}
float groove(float d,float w){float f=fwidth(d);return smoothstep(w+f,w-f*.3,abs(d))*clamp(w*2.5/f,.0,1.);}
float mBlack=0.,mGlass=0.,mGap=0.,mMesh=0.,mLens=0.,flake=0.,hurt=0.,bare=0.,cracks=0.;vec3 glow=vec3(0.);`;
/* What each point of the body is made of. Written per car; these are the sports car's lines. */
const f2 = glf;
const HEAD = {
  slim: y => `vec2 h=vec2(ax,y-.10*(ax-.6)-.03*(z-2.));float lens=rbox(h,vec2(.665,${f2(y)}),vec2(.150,.036),.026);mLens=max(mLens,ink(lens));mBlack=max(mBlack,ink(lens-.010));float dots=0.;for(int i=0;i<3;i++)dots+=smoothstep(.019,.010,length(h-vec2(.585+.075*float(i),${f2(y - .007)})));glow+=vec3(1.,.95,.86)*(ink(rbox(h,vec2(.665,${f2(y + .021)}),vec2(.135,.006),.005))*5.+dots*9.*(.35+lamps));`,
  blade: y => `vec2 h=vec2(ax,y-.32*(ax-.7));float lens=rbox(h,vec2(.70,${f2(y)}),vec2(.165,.030),.02);mLens=max(mLens,ink(lens));mBlack=max(mBlack,ink(lens-.012));glow+=vec3(.86,.94,1.)*(ink(rbox(h,vec2(.70,${f2(y + .012)}),vec2(.150,.0065),.006))*9.+ink(rbox(h,vec2(.62,${f2(y - .012)}),vec2(.045,.006),.005))*6.);`,
  round: y => `float band=rbox(vec2(ax,y),vec2(0.,${f2(y)}),vec2(.845,.088),.05);mMesh=max(mMesh,ink(band)*step(ax,.47));mBlack=max(mBlack,ink(band-.012)*(1.-mMesh));for(int i=0;i<2;i++){float r=length(vec2(ax,y)-vec2(.575+.165*float(i),${f2(y)}));mLens=max(mLens,ink(r-.066));mBlack=max(mBlack,ink(r-.066));glow+=vec3(1.,.92,.78)*(ink(abs(r-.058)-.005)*5.+smoothstep(.040,.012,r)*(3.+4.*lamps)*(i==0?.55:1.));}`,
  rally: y => `vec2 h=vec2(ax,y);float lens=rbox(h,vec2(.665,${f2(y)}),vec2(.15,.068),.05);mLens=max(mLens,ink(lens));mBlack=max(mBlack,ink(lens-.012));for(int i=0;i<2;i++){float r=length(h-vec2(.60+.125*float(i),${f2(y)}));glow+=vec3(1.,.94,.82)*(ink(abs(r-.050)-.004)*4.+smoothstep(.034,.010,r)*(3.+4.*lamps));}`,
  stack: y => `vec2 h=vec2(ax+.10*(y-${f2(y)}),y);float lens=rbox(h,vec2(.79,${f2(y)}),vec2(.062,.115),.04);mLens=max(mLens,ink(lens));mBlack=max(mBlack,ink(lens-.012));for(int i=0;i<3;i++)glow+=vec3(1.,.97,.80)*smoothstep(.030,.012,length(h-vec2(.79,${f2(y - .066)}+.066*float(i))))*(5.+5.*lamps);`
};
const TAIL = {
  loop: y => `float pan=rbox(vec2(ax,y),vec2(0.,${f2(y)}),vec2(.835,.060),.045);mBlack=max(mBlack,ink(pan));mLens=max(mLens,ink(pan));float ringA=abs(rbox(vec2(ax,y),vec2(.655,${f2(y)}),vec2(.145,.036),.032))-.0068;glow+=RED*(ink(ringA)*(3.2+9.*brake)+ink(rbox(vec2(ax,y),vec2(0.,${f2(y)}),vec2(.52,.0055),.005))*(2.2+7.*brake)+ink(rbox(vec2(ax,y),vec2(.655,${f2(y)}),vec2(.105,.010),.009))*(.35+13.*brake)+ink(pan)*(.035+.25*brake));`,
  line: y => `float pan=rbox(vec2(ax,y),vec2(0.,${f2(y)}),vec2(.90,.075),.05);mBlack=max(mBlack,ink(pan));mMesh=max(mMesh,ink(pan+.012)*step(ax,.60));glow+=RED*(ink(rbox(vec2(ax,y),vec2(0.,${f2(y + .040)}),vec2(.86,.0062),.006))*(4.+9.*brake)+ink(rbox(vec2(ax-.25*(y-${f2(y)}),y),vec2(.80,${f2(y)}),vec2(.010,.046),.008))*(3.5+10.*brake)+ink(rbox(vec2(ax-.25*(y-${f2(y)}),y),vec2(.73,${f2(y - .008)}),vec2(.010,.036),.008))*(1.5+11.*brake));`,
  bars: y => `float pan=rbox(vec2(ax,y),vec2(0.,${f2(y)}),vec2(.86,.092),.03);mBlack=max(mBlack,ink(pan));for(int i=0;i<3;i++){float b=rbox(vec2(ax,y),vec2(.49+.135*float(i),${f2(y)}),vec2(.046,.066),.014);mLens=max(mLens,ink(b));glow+=RED*(ink(b)*(1.1+6.*brake)*(.7+.3*smoothstep(.2,.5,abs(fract(y*42.)-.5)))+ink(abs(b)-.004)*2.5);}`,
  rings: y => `for(int i=0;i<2;i++){float r=length(vec2(ax,y)-vec2(.545+.185*float(i),${f2(y)}));mBlack=max(mBlack,ink(r-.082));mLens=max(mLens,ink(r-.075));glow+=RED*(ink(abs(r-.060)-.008)*(3.5+8.*brake)+smoothstep(.040,.005,r)*(.5+9.*brake));}`,
  edge: y => `float pan=rbox(vec2(ax,y),vec2(.865,${f2(y)}),vec2(.040,.15),.03);mBlack=max(mBlack,ink(pan));glow+=RED*ink(rbox(vec2(ax,y),vec2(.865,${f2(y)}),vec2(.012,.125),.011))*(5.+11.*brake);mMesh=max(mMesh,ink(rbox(vec2(ax,y),vec2(0.,${f2(y - .06)}),vec2(.70,.11),.04)));`
};
/* door, window and bonnet positions are given in metres along (z) and up (y) the car */
const sporty = o => `
  float ax=abs(vP.x),z=vP.z,y=vP.y;vec3 n=normalize(vNo);float vv=min(vL.y,1.-vL.y);const vec3 RED=vec3(1.,.035,.012);
  if(isCabin>.5){float side=vv*2.6;
    float win=rbox(vec2(z+(side-.72)*.55,side),vec2(${f2(o.win[0])},.705),vec2(${f2(o.win[1])},.150),.09);win=max(win,-(abs(z-(${f2(o.pillar)})+(side-.7)*.25)-.022));
    float ws=max(max(.985-side,${f2(o.ws[0])}-z),z-${f2(o.ws[1])});float rg=max(max(1.0-side,z-(${f2(o.rg[0])})),${f2(o.rg[1])}-z);
    float glass=min(min(win,ws),rg);mGlass=ink(glass);mBlack=ink(glass-.022)*(1.-mGlass);${o.roof ? `mBlack=max(mBlack,ink(max(.955-side,-min(${f2(o.ws[0])}-z,z-(${f2(o.rg[0])})))));` : ''}
  }else{float s=step(.55,ax);
    mGap=max(mGap,groove(rbox(vec2(z+(y-.5)*.12,y),vec2(${f2(o.door[0])},${f2(o.door[1])}),vec2(${f2(o.door[2])},${f2(o.door[3])}),.10),.0045)*s*step(y,${f2(o.belt)}));
    ${o.hood ? `if(n.y>.4&&z>.8)mGap=max(mGap,max(groove(ax-${f2(o.hood[0])}+.11*(z-1.),.0042)*step(z,${f2(o.hood[1])}),groove(z-${f2(o.hood[1])}+.18*ax*ax,.0042)*step(ax,${f2(o.hood[0] - .10)})));if(z<-1.45&&n.y>.3)mGap=max(mGap,groove(ax-.70,.004)*step(${f2(o.seam[1] - .22)},z));` : ''}
    if(z>1.5)mGap=max(mGap,groove(z-${f2(o.seam[0])}+.35*(y-.4),.004)*step(.70,ax));if(z<-1.5)mGap=max(mGap,groove(z-(${f2(o.seam[1])})-.25*(y-.5),.004)*step(.6,ax));
    mBlack=max(mBlack,ink(y-${f2(o.skirt)}-.03*smoothstep(-1.,-1.9,z)));
    ${o.vents.map(v => `mMesh=max(mMesh,ink(rbox(vec2(z+(y-${f2(v[1])})*(${f2(v[4])}),y),vec2(${f2(v[0])},${f2(v[1])}),vec2(${f2(v[2])},${f2(v[3])}),.03))*s);`).join('')}
    ${(o.bonnet || []).map(v => `if(n.y>.5)mMesh=max(mMesh,ink(rbox(vec2(ax-.06*(z-1.4),z),vec2(${f2(v[0])},${f2(v[1])}),vec2(${f2(v[2])},${f2(v[3])}),.05)));`).join('')}
    if(z>1.4){float hole=min(rbox(vec2(ax,y),vec2(0.,${f2(o.grille[0])}),vec2(${f2(o.grille[1])}+.35*(y-${f2(o.grille[0])}),${f2(o.grille[2])}),.05),rbox(vec2(ax+(y-${f2(o.grille[0])})*.35,y),vec2(.70,${f2(o.grille[0])}),vec2(.095,${f2(o.grille[2] + .012)}),.04));mMesh=max(mMesh,ink(hole)*step(.2,n.z));mBlack=max(mBlack,ink(hole-.018)*step(.2,n.z));mBlack=max(mBlack,ink(y-${f2(o.skirt + .01)}));if(n.z>.08){${HEAD[o.head[0]](o.head[1])}}}
    if(z<-1.6&&n.z<-.25){mBlack=max(mBlack,ink(y-${f2(o.low)}-.05*smoothstep(.35,.75,ax)));${TAIL[o.tail[0]](o.tail[1])}
      mBlack=max(mBlack,ink(rbox(vec2(ax,y),vec2(0.,${f2(o.plate[0])}),vec2(.30,.082),.03)));glow+=vec3(1.,.97,.9)*rev*7.*ink(rbox(vec2(ax,y),vec2(.44,${f2(o.plate[0])}),vec2(.050,.018),.012));glow+=vec3(.5,.01,.005)*ink(rbox(vec2(ax,y),vec2(.70,${f2(o.low + .055)}),vec2(.085,.012),.008))*.6;}
  }`;
/* The five race cars: how they are drawn and how they drive.
   top m/s, pull = acceleration, grip and slide = cornering in m/s2, kg, pitch = engine note */
const RACERS = [
  { id: 'coupe', name: 'Apex GT', about: 'The all-rounder. Does everything well.', num: '27', top: 73, pull: 15.5, grip: 26, slide: 31, kg: 1350, pitch: 1, body: 240, roof: 0,
    lines: { door: [-.18, .56, .66, .33], belt: .86, win: [-.13, .92], pillar: -.42, ws: [.20, 1.42], rg: [-.80, -1.66], hood: [.72, 1.98], seam: [1.80, -1.86], skirt: .215, vents: [[.86, .52, .035, .13, .45], [-.77, .62, .075, .085, -.5]], bonnet: [[.34, 1.42, .085, .15]], grille: [.315, .50, .085], head: ['slim', .525], tail: ['loop', .735], low: .40, plate: [.545, -2.262] },
    stripe: [4, '#f2efe8'], rim: [10, 1, '#a9a399'], wing: [1.235, -1.98, 1.62, .145, .46, 1.09], split: [2.05, .165, 1.58], diff: [-2.07, .265], pipes: [[-.66, .325], [-.535, .325], [.535, .325], [.66, .325]], pz: -2.2, mirror: [.985, .935, .62] },
  { id: 'hyper', name: 'Comet R', about: 'Hypercar. Fearsome top speed, needs a steady hand.', num: '08', top: 83, pull: 17.5, grip: 25, slide: 28, kg: 1280, pitch: 1.28, body: 340,
    lines: { door: [-.02, .50, .62, .33], belt: .80, win: [.02, .74], pillar: -.95, ws: [.12, 1.36], rg: [-.72, -1.5], roof: 1, hood: null, seam: [1.86, -1.80], skirt: .20, vents: [[-.80, .55, .13, .17, -.35], [.90, .42, .05, .12, .5]], bonnet: [[.40, 1.62, .16, .10]], grille: [.27, .30, .055], head: ['blade', .475], tail: ['line', .715], low: .42, plate: [.52, -2.235] },
    stripe: [2, '#15171a'], rim: [5, 1, '#3a3b3e'], wing: [1.16, -1.93, 1.72, .13, .62, 1.02], split: [2.05, .15, 1.62], diff: [-2.05, .25], pipes: [[-.10, .60], [.10, .60]], pz: -2.24, mirror: [.97, .90, .72] },
  { id: 'muscle', name: 'Brawler V8', about: 'Heavy and loud. Made to go sideways.', num: '66', top: 77, pull: 17, grip: 23, slide: 34, kg: 1720, pitch: .70, body: 150,
    lines: { door: [-.08, .60, .72, .36], belt: .93, win: [-.12, .86], pillar: -.52, ws: [.22, 1.36], rg: [-.72, -1.75], hood: [.76, 2.16], seam: [2.02, -1.98], skirt: .25, vents: [[-.72, .72, .10, .045, 0]], bonnet: [[.16, 1.35, .07, .26]], grille: [.40, .52, .060], head: ['round', .70], tail: ['bars', .81], low: .42, plate: [.60, -2.365] },
    stripe: [1, '#f2efe8'], rim: [5, 0, '#c9c4ba'], wing: null, duck: [1.075, -2.22, 1.7], split: [2.20, .20, 1.66], diff: [-2.16, .30], pipes: [[-.62, .30], [-.50, .30], [.50, .30], [.62, .30]], pz: -2.30, mirror: [.97, 1.02, .66] },
  { id: 'rally', name: 'Storm RS', about: 'Rally hatch. Grips like glue, flicks into any bend.', num: '31', top: 69, pull: 17.5, grip: 30, slide: 35, kg: 1230, pitch: .92, body: 280,
    lines: { door: [-.02, .58, .62, .36], belt: .92, win: [-.28, 1.14], pillar: -.50, ws: [.18, 1.36], rg: [-1.40, -2.1], hood: [.72, 1.84], seam: [1.70, -1.74], skirt: .25, vents: [[.76, .56, .04, .10, .4]], bonnet: [[.30, 1.30, .10, .13]], grille: [.38, .52, .095], head: ['rally', .665], tail: ['rings', .85], low: .46, plate: [.62, -2.045] },
    stripe: [3, '#f2efe8'], rim: [7, 0, '#e9e6df'], wing: [1.56, -1.86, 1.36, .15, .42, 1.42], split: [1.92, .18, 1.6], diff: [-1.88, .30], pipes: [[.60, .31]], pz: -1.98, mirror: [.95, 1.02, .60], extra: 'rally' },
  { id: 'proto', name: 'LM-9', about: 'Endurance prototype. Huge grip, hates a slide.', num: '09', top: 85, pull: 16.5, grip: 32, slide: 25, kg: 960, pitch: 1.45, body: 420,
    lines: { door: [.05, .42, .46, .20], belt: .58, win: [.04, .50], pillar: -3, ws: [.10, 1.20], rg: [-3, -4], roof: 0, hood: null, seam: [2.02, -1.92], skirt: .17, vents: [[-.66, .50, .16, .10, -.4], [.92, .42, .10, .16, .3]], bonnet: [[.30, 1.78, .16, .06]], grille: [.23, .34, .040], head: ['stack', .60], tail: ['edge', .60], low: .32, plate: [.42, -2.345] },
    stripe: [2, '#f2efe8'], rim: [12, 0, '#2c2d30'], wing: [1.12, -2.18, 1.86, .17, .55, .88], split: [2.22, .115, 1.72], diff: [-2.16, .21], pipes: [[-.12, .30], [.12, .30]], pz: -2.34, mirror: [.80, .98, 1.18], extra: 'fin' }
];
const RACER = Object.fromEntries(RACERS.map(r => [r.id, r]));
const LINES = {
  sedan: `
  float ax=abs(vP.x),z=vP.z,y=vP.y;vec3 n=normalize(vNo);float vv=min(vL.y,1.-vL.y),T=isCabin;
  if(isCabin>.5){float side=vv*2.6;float win=rbox(vec2(z+(side-.72)*.5,side),vec2(-.20,.70),vec2(1.08+.35*flat_,.150),.07);win=max(win,-(abs(z+.22)-.035));win=max(win,-(abs(z+1.22)-.03));
    float ws=max(max(.985-side,.26-z),z-1.5);float rg=max(1.0-side,z+mix(1.02,2.0,flat_));mGlass=ink(min(min(win,ws),rg));mBlack=ink(min(win,ws)-.02)*(1.-mGlass);
  }else{float s=step(.55,ax);mGap=max(mGap,groove(rbox(vec2(z,y),vec2(.32,.60),vec2(.53,.42),.06),.0045)*s);mGap=max(mGap,groove(rbox(vec2(z,y),vec2(-.74,.60),vec2(.50,.42),.06),.0045)*s);
    for(int i=0;i<2;i++)mBlack=max(mBlack,ink(rbox(vec2(z,y),vec2(-.10-1.03*float(i),.80),vec2(.09,.012),.01))*s*.8);
    if(y>.6&&z>1.)mGap=max(mGap,groove(ax-.74,.004)*step(z,2.05));mBlack=max(mBlack,ink(y-.27-.12*flat_));
    if(z>1.7){float t=mix(.60,.80,flat_);float g=rbox(vec2(ax,y),vec2(0.,t-.05),vec2(.36,.07),.04);mMesh=max(mMesh,ink(g));mMesh=max(mMesh,ink(rbox(vec2(ax,y),vec2(0.,.34+.08*flat_),vec2(.6,.05),.03)));float l=rbox(vec2(ax,y-.06*(ax-.6)),vec2(.64,t+.02),vec2(.17,.05),.04);mLens=max(mLens,ink(l));mBlack=max(mBlack,ink(l));glow+=vec3(1.,.93,.80)*(smoothstep(.045,.015,length(vec2(ax,y)-vec2(.60,t+.015)))+smoothstep(.04,.015,length(vec2(ax,y)-vec2(.71,t+.02))))*(5.+5.*lamps);}
    if(z<-1.9&&n.z<-.2){float t=mix(.80,.92,flat_);float l=rbox(vec2(ax,y),vec2(.68,t),vec2(.17,.07+.06*flat_),.03);mLens=max(mLens,ink(l));float bars=.45+.55*smoothstep(.3,.5,abs(fract(y*28.)-.5));glow+=vec3(1.,.03,.012)*ink(l)*(.75+7.*brake)*bars;mBlack=max(mBlack,ink(y-.42));mBlack=max(mBlack,ink(rbox(vec2(ax,y),vec2(0.,t-.1),vec2(.28,.07),.02)));mGap=max(mGap,groove(rbox(vec2(ax,y),vec2(0.,.84),vec2(.76,.32),.05),.004));}
  }`
};
LINES.suv = LINES.sedan; for (const r of RACERS) LINES[r.id] = sporty(r.lines);
const NONE = new THREE.Vector4(99, 99, 99, 0); let blankNum = null;
function paintMat(kind, color, cabin, live, dentU) {
  const rc = RACER[kind]; blankNum ||= paint(4, 4, () => { });
  const S = SHAPES[kind], c = PAINTS.find(p => p[1] === color), m = new THREE.MeshPhysicalMaterial({ color, metalness: .55, roughness: .34, clearcoat: 1, clearcoatRoughness: .035, side: cabin ? THREE.FrontSide : THREE.DoubleSide });
  m.userData.u = { paintB: { value: new THREE.Color(c ? c[2] : color) }, brake: { value: 0 }, rev: { value: 0 }, lamps: { value: .6 }, isCabin: { value: cabin ? 1 : 0 }, whl: { value: new THREE.Vector4(S.zf, S.zr, S.wr, S.wr * 1.13) }, flat_: { value: kind === 'suv' ? 1 : 0 }, time: reflectU.time, dents: dentU, liv: { value: rc ? new THREE.Vector4(rc.stripe[0], rc.lines.door[0], rc.lines.door[1] - .015, Math.min(.21, rc.lines.door[3] * .78)) : new THREE.Vector4() }, stripeC: { value: new THREE.Color(rc ? rc.stripe[1] : '#fff') }, numT: { value: rc ? numberTex(rc.num) : blankNum }, ...liveU };
  patch(m, 'paint-' + kind + live, { uniforms: m.userData.u, vHead: 'attribute vec3 rest,restN;varying vec3 vP;varying vec3 vNo;varying vec2 vL;', vert: 'vP=rest;vNo=restN;vL=uv;', head: PAINT_HEAD,
    color: `if(isCabin<.5&&abs(vP.x)>.52&&vP.y<whl.z+whl.w){if(min(length(vec2(vP.z-whl.x,vP.y-whl.z)),length(vec2(vP.z-whl.y,vP.y-whl.z)))<whl.w)discard;}
      {${LINES[kind]}}
      if(isCabin<.5&&abs(vP.x)>.6){float a=min(length(vec2(vP.z-whl.x,vP.y-whl.z)),length(vec2(vP.z-whl.y,vP.y-whl.z)))-whl.w;mBlack=max(mBlack,ink(a-.018));}
      float nvp=saturate(dot(normalize(vNormal),normalize(vViewPosition)));flake=h12(floor(vP.zy*430.+vP.x*210.))*h12(floor(vP.xz*430.+vP.y*190.));flake=mix(.25,flake,max(.12,1.-smoothstep(.25,.9,length(fwidth(vP))*430.))); /* too fine to see from here: settle to an even coat instead of speckle */
      diffuseColor.rgb=mix(paintB,diffuseColor.rgb,smoothstep(.0,.62,nvp))*(.85+.5*flake);
      float solidC=0.;if(liv.x>.5){float ax=abs(vP.x),st=0.; // racing stripes, then the door number
        if(liv.x<1.5)st=ink(abs(ax-.20)-.095)*step(.12,abs(vNo.y)+step(1.9,abs(vP.z)));else if(liv.x<2.5)st=max(ink(abs(ax-.055)-.040),ink(abs(ax-.135)-.012))*step(.12,abs(vNo.y)+step(1.9,abs(vP.z)));
        else if(liv.x<3.5){float t=vP.z+vP.y*.7;st=max(ink(abs(t+.72)-.17),max(ink(abs(t+.42)-.05),ink(abs(t+.27)-.02)))*step(.5,ax);}else if(liv.x>4.5)st=max(isCabin,ink(rbox(vec2(vP.z,vP.y),vec2(-.10,.55),vec2(.92,.60),.04))*step(.6,ax));else st=max(ink(abs(vP.x+.26)-.10),ink(abs(vP.x+.11)-.018))*step(.12,abs(vNo.y)+step(1.9,abs(vP.z)));
        diffuseColor.rgb=mix(diffuseColor.rgb,stripeC,st);solidC=st;
        if(isCabin<.5&&ax>.6){vec2 q=vec2(.5-sign(vP.x)*(vP.z-liv.y)/(2.*liv.w),.5+(vP.y-liv.z)/(2.*liv.w));if(all(greaterThan(q,vec2(.0)))&&all(lessThan(q,vec2(1.)))){vec4 nt=texture2D(numT,q);diffuseColor.rgb=mix(diffuseColor.rgb,nt.rgb,nt.a);solidC=max(solidC,nt.a);}}}
      hurt=0.;for(int i=0;i<8;i++){float dd=distance(vP,dents[i].xyz),w=dents[i].w;hurt=max(hurt,min(1.,w*1.3)*smoothstep(.20+.42*w,.02,dd+.34*(vn(vP.zy*7.+vP.x*5.)-.5)));}
      float hex=smoothstep(.10,.22,abs(fract((vP.x+vP.y+vP.z*.6)*36.)-.5))*smoothstep(.10,.22,abs(fract((vP.x-vP.y-vP.z*.6)*36.)-.5));
      float dark=max(max(mBlack,mGlass),max(mMesh,mGap));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014),max(mBlack,mGap));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.008,.010),mGlass);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035)*(1.-hex),mMesh);diffuseColor.rgb*=1.-.85*mGap;
      if(hurt>.001){float scr=vn(vec2(vP.y*85.+vP.x*30.,vP.z*4.))*.6+vn(vP.zy*24.+vP.x*9.)*.55;bare=smoothstep(.62,.40,scr+.62*(1.-hurt))*(1.-mGlass); // paint scraped to primer and bright metal
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.06,.06,.065),vec3(.42,.41,.40),smoothstep(.5,.72,scr)),bare*(1.-mMesh));diffuseColor.rgb*=1.-.35*hurt;
        if(mGlass>.01){vec2 g=vP.zy*9.+vP.x*7.,ig=floor(g),fg=fract(g);float a=9.,b=9.;for(int yy=-1;yy<=1;yy++)for(int xx=-1;xx<=1;xx++){vec2 o=vec2(xx,yy)+h22(ig+vec2(xx,yy))-fg;float dq=dot(o,o);if(dq<a){b=a;a=dq;}else if(dq<b)b=dq;}cracks=smoothstep(.07,.0,sqrt(b)-sqrt(a))*smoothstep(.12,.5,hurt)*mGlass;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.60,.62),cracks*.8);}
        glow*=1.-smoothstep(.35,.6,hurt);}`,
    rough: 'metalnessFactor*=1.-dark;roughnessFactor=mix(roughnessFactor+.10*(flake-.25),.32,dark);roughnessFactor=mix(roughnessFactor,.55,mMesh);roughnessFactor=mix(roughnessFactor,.04,max(mGlass,mLens));metalnessFactor*=1.-solidC*.9;roughnessFactor=mix(roughnessFactor,.62,max(bare,cracks));',
    ao: 'float cav=(1.-.9*mGap)*(1.-.75*mMesh)*mix(1.,.55,smoothstep(.45,.16,vP.y));reflectedLight.indirectDiffuse*=cav;reflectedLight.indirectSpecular*=cav;reflectedLight.directSpecular*=1.-mGap;',
    out: `outgoingLight+=glow;`, end: live ? 'gl_FragColor.a=0.;' : '' });
  const prev = m.onBeforeCompile; m.onBeforeCompile = s => { prev(s); // the top coat mirrors the real surroundings, redrawn as you drive
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace(/(clearcoatRadiance \+= getIBLRadiance[^;]*;)/, `$1\n{vec3 rw=inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix);clearcoatRadiance=mix(clearcoatRadiance,textureLod(liveCube,rw,.6).rgb,liveOn);}`))
      .replace('vec3 Fcc = F_Schlick', 'clearcoatSpecularDirect*=(1.-mMesh)*(1.-.9*bare);clearcoatSpecularIndirect*=(1.-.8*mMesh)*(1.-.88*bare)*(1.-.7*mGap)*mix(1.,.45,smoothstep(.42,.15,vP.y)*(1.-isCabin));vec3 Fcc = F_Schlick'); };
  return m;
}

const PART = {};
function makeParts() {
  const prof = [[.205, -.118], [.225, -.128], [.262, -.134], [.300, -.132], [.328, -.121], [.341, -.100], [.345, -.06], [.346, 0], [.345, .06], [.341, .100], [.328, .121], [.300, .132], [.262, .134], [.225, .128], [.205, .118]];
  PART.tyre = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), 56).rotateZ(Math.PI / 2);
  const lip = new THREE.LatheGeometry([[.196, -.118], [.214, -.124], [.222, -.112], [.206, -.098], [.196, -.05], [.196, .09]].map(p => new THREE.Vector2(...p)), 56).rotateZ(-Math.PI / 2), cyl = new THREE.CylinderGeometry(1, 1, 1, 28); // outer face at +x
  PART.makeRim = (n, pair, col) => PART['rim' + n + pair + col] ||= (() => { const B = new Builder(); B.put(lip, new THREE.Matrix4(), '#d8d4cb'); const w = n > 8 ? 1 : n > 5 || pair ? 1.35 : 2.1, sp = new THREE.Shape(); sp.moveTo(-.021 * w, .035); sp.lineTo(-.013 * w, .206); sp.lineTo(.013 * w, .206); sp.lineTo(.021 * w, .035); sp.closePath(); const spoke = new THREE.ExtrudeGeometry(sp, { depth: .016, bevelSize: .005, bevelThickness: .008, bevelSegments: 2 }), N = pair ? (n > 5 ? n : n * 2) : n;
    for (let i = 0; i < N; i++) { const a = pair ? Math.floor(i / 2) / (N / 2) * TAU + (i % 2 ? .17 : -.17) : i / N * TAU; B.put(spoke, new THREE.Matrix4().makeRotationX(a).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationX(.12)).setPosition(.068, 0, 0), col); }
    B.add(cyl, .078, 0, 0, .052, .05, .052, col, 0, 0, Math.PI / 2); B.add(cyl, .108, 0, 0, .026, .012, .026, '#b8babd', 0, 0, Math.PI / 2); for (let i = 0; i < 5; i++) { const a = (i + .5) / 5 * TAU; B.add(cyl, .105, Math.cos(a) * .038, Math.sin(a) * .038, .006, .012, .006, '#c8cacd', 0, 0, Math.PI / 2); } return B.geometry(); })();
  PART.rim = PART.makeRim(10, 1, '#a9a399');
  const D = new Builder(); D.add(cyl, 0, 0, 0, .165, .022, .165, '#8b8d90', 0, 0, Math.PI / 2); D.add(cyl, .008, 0, 0, .085, .03, .085, '#3c3e41', 0, 0, Math.PI / 2); PART.disc = D.geometry(); PART.caliper = bevelBox(.06, .19, .085, .02);
  PART.well = new THREE.CylinderGeometry(.415, .415, .44, 30, 1, true).rotateZ(Math.PI / 2);
  // Spokes smear into a disc at speed
  PART.blur = paint(256, 256, (g, w) => { const c = w / 2; for (let r = 0; r < 118; r++) { const k = r < 26 ? .9 : .34 + .16 * Math.sin(r * .35); g.strokeStyle = `rgba(${120 + r * .4},${116 + r * .4},${110 + r * .4},${k})`; g.lineWidth = 1.6; g.beginPath(); g.arc(c, c, r, 0, TAU); g.stroke(); } });
}
const own = (o, me) => patch(new THREE.MeshStandardMaterial(o), 'own' + (me ? 1 : 0) + (o.map ? 'm' : ''), { end: me ? 'gl_FragColor.a=0.;' : '' });
class Car {
  constructor(kind, color, me = false) {
    const S = this.S = SHAPES[kind], shape = me ? kind : kind + '_', g = this.g = new THREE.Group(), body = this.body = new THREE.Group(); this.kind = kind; this.me = me; this.spin = 0; g.add(body);
    if (!PART[shape]) { const fat = (o) => { if (Math.abs(o[0]) > .5) for (const z of [S.zf, S.zr]) { const r = Math.hypot(o[2] - z, o[1] - S.wr), R = S.wr * 1.13, f = Math.exp(-(((r - R) / .085) ** 2)) * .024; o[0] += Math.sign(o[0]) * f; } return o; }; const n = Q.lean ? me ? [104, 88, 60, 64] : [48, 40, 30, 32] : me ? [150, 128, 90, 96] : [70, 56, 44, 48]; PART[shape] = [loft(S.body(), n[0], n[1], fat), loft(S.cabin(), n[2], n[3])]; }
    this.none = NONE; this.dents = []; this.dentU = { value: Array.from({ length: 8 }, () => NONE.clone()) }; const rc = this.rc = RACER[kind]; this.mats = [paintMat(kind, color, false, me, this.dentU), paintMat(kind, color, true, me, this.dentU)];
    const M = PART.mats ||= {}, k = me ? 'me' : 'npc'; const m = M[k] ||= { rubber: own({ color: '#101011', roughness: .86 }, me), metal: own({ vertexColors: true, metalness: .9, roughness: .3 }, me), black: own({ color: '#0b0b0c', roughness: .42 }, me), dark: own({ color: '#020202', roughness: 1, side: THREE.DoubleSide }, me), red: own({ color: '#c01008', roughness: .35 }, me), steel: own({ color: '#a9abad', metalness: 1, roughness: .22 }, me) };
    const add = (geo, mat, p = body, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.castShadow = true; q.receiveShadow = true; p.add(q); return q; };
    this.shells = [add(PART[shape][0], this.mats[0]), add(PART[shape][1], this.mats[1])]; for (const q of this.shells) q.userData.fresh = q.geometry; const under = add(new THREE.BoxGeometry(S.w * 1.2, .16, S.len * .86), m.dark, body, 0, .32, 0); under.receiveShadow = false;
    this.wheels = []; const track = S.w - .135; for (const [x, z] of [[track, S.zf], [-track, S.zf], [track, S.zr], [-track, S.zr]]) {
      const hub = new THREE.Group(), roll = new THREE.Group(), sc = S.wr / .345; hub.position.set(x, S.wr, z); if (x < 0) hub.rotation.y = Math.PI; const inner = new THREE.Group(); inner.scale.setScalar(sc); hub.add(inner); inner.add(roll); add(PART.tyre, m.rubber, roll); const rim = add(rc ? PART.makeRim(...rc.rim) : PART.rim, m.metal, roll);
      let blur = null; if (me) { add(PART.disc, m.metal, roll, .02); add(PART.caliper, m.red, inner, .03, .02, x > 0 ? -.12 : .12); blur = new THREE.Mesh(new THREE.CircleGeometry(.2, 32).rotateY(Math.PI / 2), own({ map: PART.blur, transparent: true, metalness: .6, roughness: .35, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, false)); blur.position.x = .094; inner.add(blur); }
      const well = add(PART.well, m.dark, body, Math.sign(x) * (S.w - .26), S.wr + .01, z); well.castShadow = false; well.scale.setScalar(S.wr * 1.125 / .415); g.add(hub); this.wheels.push({ hub, roll, blur, front: z > 0, left: x > 0, rim }); }
    if (rc) this.trim(add, m, rc);
    else { for (const x of [-1, 1]) { const e = add(new THREE.SphereGeometry(.1, 14, 10), this.mats[1].clone ? m.black : m.black, body, x * (S.w + .02), kind === 'suv' ? 1.16 : 1.02, .72); e.scale.set(1.1, .75, .6); } }
    if (!me && !rc) this.plate(add, kind === 'suv' ? .82 : .70, -S.len / 2 - .035);
    const big = new Set([...this.shells, this.wing]); this.fine = []; g.traverse(o => { if (!o.isMesh) return; o.layers.set(me ? 2 : 0); if (Q.lean && !big.has(o)) { if (o.geometry !== PART.tyre) { o.layers.set(1); o.castShadow = false; if (!me) this.fine.push(o); } } }); // small parts: left out of reflections and shadows on phones, and hidden far away
  }
  plate(add, y, z) { PART.plates ||= {}; const txt = this.me ? 'RDLN ' + this.rc.num : ['NRT 482', 'SKY 77', 'LKE 209', 'PNE 315'][Math.floor(Math.random() * 4)], t = PART.plates[txt] ||= paint(256, 64, (g, w, h) => { g.fillStyle = '#e9e9e4'; g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, 8); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#16181c'; g.font = '700 52px Khand, sans-serif'; g.textAlign = 'center'; g.fillText(txt, w / 2, 51); }); const p = add(new THREE.PlaneGeometry(.50, .125).rotateY(Math.PI), own({ map: t, roughness: .4 }, this.me), this.body, 0, y, z); return p; }
  trim(add, m, r) {
    const b = this.body, B = new Builder(), S = this.S, [sz, sy, sw] = r.split, [dz, dy] = r.diff;
    B.add(bevelBox(sw, .022, .26, .01), 0, sy, sz); for (const x of [-1, 1]) { B.add(bevelBox(.025, .10, .30, .01), x * sw * .506, sy + .035, sz - .07, 1, 1, 1, '#fff', 0, x * .2); B.add(bevelBox(.05, .05, S.zf - S.zr - .84, .015), x * (S.w - .025), sy - .01, (S.zf + S.zr) / 2); } // splitter, skirts
    B.add(bevelBox(1.5, .03, .50, .01), 0, dy - .065, dz + .05, 1, 1, 1, '#fff', .16); for (const x of [-.52, -.31, -.105, .105, .31, .52]) B.add(bevelBox(.016, .17, .44, .006), x, dy, dz, 1, 1, 1, '#fff', .12); // diffuser
    if (r.duck) B.add(bevelBox(r.duck[2], .035, .20, .015), 0, r.duck[0], r.duck[1], 1, 1, 1, '#fff', .32);
    if (r.extra === 'rally') { for (const x of [-1, 1]) for (const z of [S.zf, S.zr]) B.add(bevelBox(.26, .24, .02, .01), x * (S.w - .13), .27, z - .46); B.add(bevelBox(.34, .10, .34, .05, 3), 0, 1.475, -.12); }
    if (r.extra === 'fin') { const q = new THREE.Shape(); q.moveTo(0, 0); q.lineTo(1.35, -.32); q.lineTo(1.5, .02); q.lineTo(1.42, .10); q.closePath(); B.put(new THREE.ExtrudeGeometry(q, { depth: .014, bevelEnabled: false }), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-.007, 1.02, -.62)); }
    add(B.geometry(), m.black, b);
    if (r.wing) { const [wy, wz, ww, ch, mx, my] = r.wing, W = new Builder(), foil = []; for (let i = 0; i <= 22; i++) { const t = i / 22 * TAU, c = Math.cos(t), s = Math.sin(t); foil.push(new THREE.Vector2(c * ch, s * .020 * (1 + .75 * c) - .028 * (1 - c * c))); } // a true aerofoil
      W.put(new THREE.ExtrudeGeometry(new THREE.Shape(foil), { depth: ww, bevelEnabled: false, curveSegments: 4 }), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-ww / 2, wy, wz).multiply(new THREE.Matrix4().makeRotationZ(-.12))); const mh = (wy - my) * 2 + .02; for (const x of [-1, 1]) { W.add(bevelBox(.016, .115, .31, .007), x * (ww / 2 + .005), wy - .01, wz); W.add(bevelBox(.022, mh, .10, .008), x * mx, my, wz + .08, 1, 1, 1, '#fff', -.22); } this.wing = add(W.geometry(), m.black, b); }
    if (r.extra === 'rally') for (const x of [-.36, -.13, .13, .36]) { const L = add(new THREE.CylinderGeometry(.088, .07, .07, 24).rotateX(Math.PI / 2), m.black, b, x, .80, 1.99); add(new THREE.CircleGeometry(.074, 24), PART.spotL ||= own({ color: '#fff', emissive: '#ffe7a0', emissiveIntensity: 5, roughness: .2 }, true), b, x, .80, 2.03); }
    const [ex, ey, ez] = r.mirror; for (const x of [-1, 1]) { const e = add(new THREE.SphereGeometry(.105, 24, 16), m.black, b, x * ex, ey, ez); e.scale.set(1.15, .62, .62); add(bevelBox(.24, .03, .06, .01), m.black, b, x * (ex - .125), ey - .05, ez + .01); }
    const pipe = new THREE.LatheGeometry([[.036, -.12], [.046, -.12], [.052, .02], [.052, .055], [.046, .06], [.044, .05], [.042, -.1]].map(p => new THREE.Vector2(...p)), 28).rotateX(-Math.PI / 2); this.pipes = []; for (const [x, y] of r.pipes) { add(pipe, m.steel, b, x, y, r.pz); add(new THREE.CircleGeometry(.043, 20).rotateY(Math.PI), m.dark, b, x, y, r.pz + .06); this.pipes.push(new THREE.Vector3(x, y, r.pz - .08)); }
    this.plate(add, ...r.lines.plate);
  }
  dispose() { this.g.parent?.remove(this.g); for (const q of this.shells) if (q.userData.mine) q.geometry.dispose(); }
  setPaint(i) { const p = PAINTS[i]; for (const m of this.mats) { m.color.set(p[1]); m.userData.u.paintB.value.set(p[2]); } }
  lights(brake, lamps = .6, rev = 0) { for (const m of this.mats) { m.userData.u.rev.value = rev; m.userData.u.brake.value = brake; m.userData.u.lamps.value = lamps; } }
  roll(dist, steer, fast = 0) { this.spin = (this.spin + dist / this.S.wr) % TAU; for (const w of this.wheels) { w.hub.rotation.y = (w.left ? 0 : Math.PI) + (w.front ? steer : 0); w.roll.rotation.x = w.left ? this.spin : -this.spin; if (w.blur) { w.blur.material.opacity = fast; w.blur.visible = fast > .02; } } }
}

/* A box lorry and a coach, built from rounded panels */
class Lorry {
  constructor(i) {
    const g = this.g = new THREE.Group(), M = PART.lorry ||= { paint: own({ vertexColors: true, roughness: .42, metalness: .1 }), chrome: own({ vertexColors: true, roughness: .25, metalness: .9 }), glass: own({ color: '#080b0e', roughness: .05 }), rubber: own({ color: '#101011', roughness: .9 }) };
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; }; const [name, bg, fg, cabc] = [['ALPINE FREIGHT', '#e9e6df', '#15477c', '#1c4f86'], ['NORTHLINE', '#1f5b46', '#f3efe4', '#e8e4da'], ['SUMMIT DAIRY', '#f1d9a8', '#8b2f1d', '#a33420']][i % 3];
    const B = new Builder(); B.add(bevelBox(2.35, .95, 1.75, .13, 3), 0, 1.12, 3.35, 1, 1, 1, cabc); B.add(bevelBox(2.28, 1.35, 1.6, .16, 3), 0, 2.10, 3.24, 1, 1, 1, cabc, 0); B.add(bevelBox(2.1, .5, 1.1, .18, 3), 0, 2.98, 3.05, 1, 1, 1, cabc, -.25);
    B.add(bevelBox(2.5, .16, 7.1, .03), 0, 1.02, -.95, 1, 1, 1, '#24272a'); B.add(bevelBox(2.42, .28, .22, .05), 0, .62, 4.22, 1, 1, 1, '#2a2d30'); B.add(bevelBox(2.44, .16, .14, .04), 0, .62, -4.5, 1, 1, 1, '#c9341e'); for (const x of [-1, 1]) { B.add(bevelBox(.05, .55, 2.6, .02), x * 1.2, .72, -.4, 1, 1, 1, '#8d9195'); B.add(bevelBox(.16, .5, .1, .03), x * 1.38, 2.2, 3.95, 1, 1, 1, '#1a1c1e'); } add(B.geometry(), M.paint);
    const side = PART['box' + i % 3] ||= own({ map: paint(1024, 400, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.globalAlpha = .9; c.beginPath(); c.moveTo(0, h); c.lineTo(230, 120); c.lineTo(330, 235); c.lineTo(420, 160); c.lineTo(640, h); c.fill(); c.globalAlpha = 1; c.textAlign = 'right'; c.font = '700 124px Khand, sans-serif'; c.fillText(name, w - 40, 175); for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(60,45,30,${Math.random() * .05})`; c.fillRect(Math.random() * w, h - Math.random() ** 2 * h, 30 + Math.random() * 60, 2 + Math.random() * 18); } for (let x = 0; x < w; x += 64) { c.fillStyle = 'rgba(0,0,0,.10)'; c.fillRect(x, 0, 2, h); } }), roughness: .5 });
    const box = new THREE.BoxGeometry(2.5, 2.75, 7.0), U = box.attributes.uv; for (let k = 8; k < 16; k++) U.setXY(k, .02, .98); for (let k = 16; k < 24; k++) U.setXY(k, .44 + U.getX(k) * .55, U.getY(k)); add(box, side, 0, 2.47, -.98);
    const E = new Builder(); for (const x of [-1.22, 1.22]) for (const y of [1.12, 3.82]) E.add(bevelBox(.08, .08, 7.06, .02), x, y, -.98, 1, 1, 1, '#a7abaf'); for (const z of [-4.48, 2.52]) { for (const x of [-1.22, 1.22]) E.add(bevelBox(.08, 2.75, .08, .02), x, 2.47, z, 1, 1, 1, '#a7abaf'); for (const y of [1.12, 3.82]) E.add(bevelBox(2.5, .08, .08, .02), 0, y, z, 1, 1, 1, '#a7abaf'); } for (const x of [-.45, .45]) E.add(bevelBox(.035, 2.5, .035, .01), x, 2.45, -4.53, 1, 1, 1, '#c5c8cb'); add(E.geometry(), M.chrome);
    add(bevelBox(2.02, .74, .1, .05, 3), M.glass, 0, 2.28, 4.03); for (const x of [-1, 1]) add(bevelBox(.06, .62, .86, .03, 2), M.glass, x * 1.125, 2.25, 3.42);
    this.tail = own({ color: '#300', emissive: '#ff1408', emissiveIntensity: 1.6, roughness: .3 }); for (const x of [-1, 1]) { add(bevelBox(.26, .13, .05, .02), this.tail, x * 1.0, .80, -4.55); add(bevelBox(.3, .16, .06, .03), PART.lampW ||= own({ color: '#fff', emissive: '#ffe9c4', emissiveIntensity: 7, roughness: .2 }), x * .88, .95, 4.23); }
    this.wheels = []; for (const z of [2.95, -2.35, -3.35]) for (const x of [-1, 1]) { const r = new THREE.Group(); r.position.set(x * 1.05, .5, z); r.scale.set(1.35, 1.45, 1.45); if (x < 0) r.rotation.y = Math.PI; for (const [q, m] of [[PART.tyre, M.rubber], [PART.rim, M.chrome]]) { const w = new THREE.Mesh(q, m); w.castShadow = true; r.add(w); } g.add(r); this.wheels.push(r); }
  }
  lights(b) { this.tail.emissiveIntensity = 1.6 + b * 7; }
  roll(d) { for (const w of this.wheels) w.children.forEach(c => c.rotation.x += (w.rotation.y ? -1 : 1) * d / .5); }
}

/* A city bus: a red double-decker, or a single deck in Mumbai */
class Bus {
  constructor(two) {
    const g = this.g = new THREE.Group(), M = PART.lorry ||= { paint: own({ vertexColors: true, roughness: .42, metalness: .1 }), chrome: own({ vertexColors: true, roughness: .25, metalness: .9 }), glass: own({ color: '#080b0e', roughness: .05 }), rubber: own({ color: '#101011', roughness: .9 }) }, H = two ? 4.15 : 2.95, B = new Builder(), W = new Builder(), red = '#b3140f';
    B.add(bevelBox(2.5, H - .42, 9.1, .16, 3), 0, (H + .42) / 2, 0, 1, 1, 1, red); B.add(bevelBox(2.52, .10, 9.12, .03), 0, two ? 2.42 : 1.12, 0, 1, 1, 1, '#eee3cc'); B.add(bevelBox(2.3, .25, 8.8, .05), 0, .42, 0, 1, 1, 1, '#17181a');
    for (const y of two ? [1.78, 3.28] : [1.95]) { for (let z = -3.85; z < 4; z += 1.28) for (const x of [-1, 1]) W.add(bevelBox(.05, .86, 1.16, .02), x * 1.24, y, z); W.add(bevelBox(2.16, y < 2 ? 1.1 : .92, .06, .03), 0, y, 4.55); W.add(bevelBox(1.9, .7, .06, .03), 0, y, -4.55); }
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; }; add(B.geometry(), M.paint); add(W.geometry(), M.glass);
    this.tail = own({ color: '#300', emissive: '#ff1408', emissiveIntensity: 1.6, roughness: .3 }); for (const x of [-1, 1]) { add(bevelBox(.18, .34, .05, .02), this.tail, x * 1.05, 1.05, -4.57); add(bevelBox(.3, .18, .06, .03), PART.lampW ||= own({ color: '#fff', emissive: '#ffe9c4', emissiveIntensity: 7, roughness: .2 }), x * .92, .82, 4.56); }
    const sign = PART.dest ||= own({ map: paint(256, 48, (c, w, h) => { c.fillStyle = '#0a0a0a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffc23c'; c.font = '700 40px Khand, sans-serif'; c.textAlign = 'center'; c.fillText(PLACE.name.toUpperCase() + '  27', w / 2, 38); }), emissive: '#fff', emissiveIntensity: 0 }); add(new THREE.PlaneGeometry(1.6, .3), sign, 0, two ? 2.56 : 2.68, 4.565);
    this.wheels = []; for (const z of [2.95, -2.7]) for (const x of [-1, 1]) { const r = new THREE.Group(); r.position.set(x * 1.06, .5, z); r.scale.set(1.35, 1.45, 1.45); if (x < 0) r.rotation.y = Math.PI; for (const [q, m] of [[PART.tyre, M.rubber], [PART.rim, M.chrome]]) { const w = new THREE.Mesh(q, m); w.castShadow = true; r.add(w); } g.add(r); this.wheels.push(r); }
  }
  lights(b) { this.tail.emissiveIntensity = 1.6 + b * 7; }
  roll(d) { for (const w of this.wheels) w.children.forEach(c => c.rotation.x += (w.rotation.y ? -1 : 1) * d / .5); }
}
/* A local taxi: yellow in New York, black with a yellow roof in Mumbai */
function taxi(color) { const o = new Car('sedan', color); if (placeId === 'mumbai') o.mats[1].color.set('#e8a90c'); const t = PART.cab ||= own({ map: paint(128, 48, (c, w, h) => { c.fillStyle = '#fff6d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.font = '700 42px Khand, sans-serif'; c.textAlign = 'center'; c.fillText('TAXI', w / 2, 39); }), emissive: '#ffdf9a', emissiveIntensity: NIGHT ? 1.6 : .35 }), q = new THREE.Mesh(new THREE.BoxGeometry(.62, .2, .16), t); q.position.set(0, 1.52, -.25); o.body.add(q); return o; }
