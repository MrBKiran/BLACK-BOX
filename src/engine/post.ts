import * as THREE from 'three';
import { FULL_VS, WINDOWS, SUN, DECODE } from './shaders';

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export const blit = (r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { quad.material = m; r.setRenderTarget(to); r.render(qs, qc); };
export const pass = (fs: string, u: Record<string, THREE.IUniform>, extra: Partial<THREE.ShaderMaterialParameters> = {}) => new THREE.ShaderMaterial({ vertexShader: FULL_VS, fragmentShader: `varying vec2 vUv;\n${fs}`, uniforms: u, depthTest: false, depthWrite: false, ...extra });
const hdr = (o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
const LIN = 'uniform float uNear,uFar; float lin(float d){ return uNear*uFar/(uFar-d*(uFar-uNear)); }';
const IGN = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }';

/** The baked panorama, unpacked to real light values, upright, ready for reflections. */
export function decodeEnv(r: THREE.WebGLRenderer, tex: THREE.Texture) {
  const rt = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); rt.texture.mapping = THREE.EquirectangularReflectionMapping; rt.texture.wrapS = THREE.RepeatWrapping;
  blit(r, pass(`uniform sampler2D t; ${DECODE} void main(){ gl_FragColor=vec4(bbDecode(texture2D(t,vec2(vUv.x,1.-vUv.y)).rgb),1.); }`, { t: { value: tex } }), rt); r.setRenderTarget(null); return rt;
}

export interface Look { focus: number; aperture: number; exposure: number; cctv: number; vignette: number; warp: number; dye: number; fade: number }
export class Post {
  main!: THREE.WebGLRenderTarget; grab = hdr({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); ao = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false }); air = hdr(); pre = hdr(); dof = hdr(); dof2 = hdr(); chain: THREE.WebGLRenderTarget[] = []; up: THREE.WebGLRenderTarget[] = [];
  w = 0; h = 0; samples = 4; useAO = true; useDOF = true; useBloom = true; useShafts = true; private cam = { uNear: { value: 0.05 }, uFar: { value: 60 }, uInvP: { value: new THREE.Matrix4() }, uInvV: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() } };
  private T = { main: { value: null as any }, depth: { value: null as any }, ao: { value: this.ao.texture }, air: { value: this.air.texture }, pre: { value: this.pre.texture }, dof: { value: this.dof.texture }, bloom: { value: null as any } };
  private px = { value: new THREE.Vector2() }; private half = { value: new THREE.Vector2() };
  look: Look = { focus: 8, aperture: 0.4, exposure: 1, cctv: 0, vignette: 1, warp: 0, dye: 0, fade: 0 };
  /** where the subject is in the picture, and how much the exposure follows it */ meter = new THREE.Vector3(0.5, 0.5, 0);
  private uFocus = { value: 8 }; private uAp = { value: 0.4 }; private uDust = { value: 1 }; private uM = { value: 12 };
  private mCopy = pass('uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,vUv); }', { t: this.T.main });
  private mAO = pass(`uniform sampler2D d; uniform mat4 uInvP; uniform vec2 uPx; ${LIN} ${IGN}
    vec3 P(vec2 u){ float z=texture2D(d,u).r; vec4 q=uInvP*vec4(u*2.-1.,z*2.-1.,1.); return q.xyz/q.w; }
    void main(){ float z=texture2D(d,vUv).r; if(z>=1.){ gl_FragColor=vec4(1.,60.,0.,1.); return; } vec3 p=P(vUv); vec2 e=uPx;
      vec3 r=P(vUv+vec2(e.x,0.))-p, l=p-P(vUv-vec2(e.x,0.)), t=P(vUv+vec2(0.,e.y))-p, b=p-P(vUv-vec2(0.,e.y)); vec3 dx=abs(r.z)<abs(l.z)?r:l, dy=abs(t.z)<abs(b.z)?t:b; vec3 n=normalize(cross(dx,dy));
      float R=.42, a0=ign(gl_FragCoord.xy)*6.283, o=0.; float sr=clamp(R/-p.z*.9,.004,.16);
      for(int i=0;i<14;i++){ float k=(float(i)+.5)/14.; float a=a0+float(i)*2.39996; vec2 u=vUv+vec2(cos(a)*uPx.x/uPx.y,sin(a))*sr*k; vec3 v=P(u)-p; float dd=dot(v,v); float f=max(0.,1.-dd/(R*R)); o+=max(0.,dot(v,n)-.004-(-p.z)*.0012)/(sqrt(dd)+.0015)*f; }
      float ao=max(0.,1.-o/14.*2.1); gl_FragColor=vec4(ao,-p.z,0.,1.); }`, { d: this.T.depth, uInvP: this.cam.uInvP, uPx: this.half, uNear: this.cam.uNear, uFar: this.cam.uFar });
  private mAir = pass(`uniform sampler2D d; uniform mat4 uInvP,uInvV; uniform vec3 uCam; uniform float uDust; ${IGN} ${WINDOWS}
    float h3(vec3 p){ return fract(sin(dot(p,vec3(41.3,289.1,97.7)))*43758.5); } float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void main(){ float z=texture2D(d,vUv).r; vec4 q=uInvP*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 w=(uInvV*vec4(q.xyz/q.w,1.)).xyz; vec3 v=w-uCam; float L=min(length(v),16.); v=normalize(v);
      float ds=L/18., j=ign(gl_FragCoord.xy), s=0.; for(int i=0;i<18;i++){ vec3 p=uCam+v*ds*(float(i)+j); if(p.y<0.||p.x<-9.7||p.z<-7.2) continue; float sf=.012+.0045*(p.x+9.6); s+=bbWindow(p,sf)*(.55+.9*n3(p*vec3(1.3,1.7,1.3)))*ds; }
      float c=dot(v,-vec3(${SUN.x.toFixed(5)},${SUN.y.toFixed(5)},${SUN.z.toFixed(5)})); float g=.55, ph=(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.5+.28; vec3 col=vec3(1.,.88,.68)*s*ph*.058*uDust;
      col+=vec3(.5,.55,.62)*(1.-exp(-L*.0035)); gl_FragColor=vec4(col,1.-exp(-L*.004)); }`, { d: this.T.depth, uInvP: this.cam.uInvP, uInvV: this.cam.uInvV, uCam: this.cam.uCam, uDust: this.uDust });
  private bl = { t: { value: null as any }, e: { value: new THREE.Vector2() } };
  private mBlur = pass('uniform sampler2D t; uniform vec2 e; void main(){ gl_FragColor=.25*(texture2D(t,vUv+e*vec2(1.,1.))+texture2D(t,vUv+e*vec2(-1.,1.))+texture2D(t,vUv+e*vec2(1.,-1.))+texture2D(t,vUv+e*vec2(-1.,-1.))); }', this.bl);
  private COMBINE = `uniform sampler2D tMain,tAO,tAir,tDepth; uniform vec2 uHalf; uniform float uUseAO;
    float aoAt(vec2 u,float z){ vec2 q=u/uHalf-.5; vec2 b=floor(q),f=q-b; float s=0.,w=0.; for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec2 a=texture2D(tAO,(b+vec2(x,y)+.5)*uHalf).rg; vec2 dd=abs(vec2(x,y)-f); float k=max(0.,2.-dd.x)*max(0.,2.-dd.y)/(.02+abs(a.y-z)*3./max(.3,z*.12)+.0); s+=a.x*k; w+=k; } return s/max(w,1e-4); }
    vec3 combine(vec2 u){ vec3 c=texture2D(tMain,u).rgb; if(uUseAO>.5){ float z=lin(texture2D(tDepth,u).r); float a=aoAt(u,z); float l=dot(c,vec3(.3,.6,.1)); c*=mix(a,1.,smoothstep(.8,4.,l)); } vec4 v=texture2D(tAir,u); return c*(1.-v.a)+v.rgb; }`;
  private uAOon = { value: 1 };
  private comb = { tMain: this.T.main, tAO: this.T.ao, tAir: this.T.air, tDepth: this.T.depth, uHalf: this.half, uUseAO: this.uAOon, uNear: this.cam.uNear, uFar: this.cam.uFar };
  private COC = 'uniform float uFocus,uAp; float coc(float z){ return clamp((1./uFocus-1./z)*uAp,-1.,1.); }';
  private mPre = pass(`${LIN} ${this.COMBINE} ${this.COC} void main(){ vec3 c=combine(vUv); gl_FragColor=vec4(min(c,vec3(24.)),coc(lin(texture2D(tDepth,vUv).r))); }`, { ...this.comb, uFocus: this.uFocus, uAp: this.uAp });
  private mDof = pass(`uniform sampler2D t; uniform vec2 uHalf; ${IGN} uniform float uM; void main(){ float M=uM; vec4 c0=texture2D(t,vUv); float s0=abs(c0.a)*M; vec3 c=c0.rgb; float w=1.,near=0.; float a=ign(gl_FragCoord.xy)*6.283; float rad=.75; float mx=0.;
      for(int i=0;i<44;i++){ a+=2.39996; vec2 u=vUv+vec2(cos(a),sin(a))*uHalf*rad; vec4 s=texture2D(t,u); float sz=abs(s.a)*M; if(s.a>c0.a) sz=clamp(sz,0.,s0*2.); float m=smoothstep(rad-.7,rad+.7,sz); c+=mix(c/w,s.rgb,m); w+=1.; if(s.a<0.) mx+=m*step(s.a,c0.a+.02); rad+=.75/rad*2.35*(M*M/225.); if(rad>M) break; }
      gl_FragColor=vec4(c/w,max(abs(c0.a),min(1.,mx/w*1.6))); }`, { t: this.T.pre, uHalf: this.half, uM: this.uM });
  private dn = { t: { value: null as any }, e: { value: new THREE.Vector2() }, k: { value: 0 } };
  private mDown = pass('uniform sampler2D t; uniform vec2 e; uniform float k; vec3 q(vec2 o){ vec3 c=texture2D(t,vUv+o*e).rgb; return min(c,vec3(60.)); } void main(){ vec3 c=q(vec2(0.))*4.+q(vec2(-1.))+q(vec2(1.))+q(vec2(1.,-1.))+q(vec2(-1.,1.)); c/=8.; if(k>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.9,3.2,l); } gl_FragColor=vec4(c,1.); }', this.dn);
  private uu = { t: { value: null as any }, b: { value: null as any }, e: { value: new THREE.Vector2() } };
  private mUp = pass('uniform sampler2D t,b; uniform vec2 e; void main(){ vec3 c=vec3(0.); c+=texture2D(t,vUv+e*vec2(-1,-1)).rgb+texture2D(t,vUv+e*vec2(1,-1)).rgb+texture2D(t,vUv+e*vec2(-1,1)).rgb+texture2D(t,vUv+e*vec2(1,1)).rgb; c+=2.*(texture2D(t,vUv+e*vec2(0,-1)).rgb+texture2D(t,vUv+e*vec2(0,1)).rgb+texture2D(t,vUv+e*vec2(-1,0)).rgb+texture2D(t,vUv+e*vec2(1,0)).rgb)+4.*texture2D(t,vUv).rgb; gl_FragColor=vec4(c/16.+texture2D(b,vUv).rgb,1.); }', this.uu);
  private fin = { tDof: this.T.dof, tBloom: this.T.bloom, uDof: { value: 1 }, uBl: { value: 1 }, uExp: { value: 1 }, uTV: { value: 0 }, uVig: { value: 1 }, uWarp: { value: 0 }, uFade: { value: 0 }, uTime: { value: 0 }, uPx: this.px, tGrab: { value: this.grab.texture }, uAuto: { value: 1 }, uMeter: { value: this.meter } };
  private mFin = pass(`${LIN} ${this.COMBINE} uniform sampler2D tDof,tBloom; uniform float uDof,uBl,uExp,uTV,uVig,uWarp,uFade,uTime; uniform vec2 uPx; uniform sampler2D tGrab; uniform float uAuto; uniform vec3 uMeter;
    vec3 fit(vec3 v){ vec3 a=v*(v+.0245786)-.000090537; vec3 b=v*(.983729*v+.4329510)+.238081; return a/b; }
    vec3 aces(vec3 c){ c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=fit(c); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
    /* The camera view uses the curve, tape faults, scanlines, grille and vignette of ThreeUI's CRT screen
       shader (threeui.com, @designcodeio/threeui, MIT licence), fed with the live scene instead of text. */
    float ch(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    vec2 crtCurve(vec2 uv){ uv=uv*2.-1.; vec2 o=uv.yx*uv.yx; uv+=uv*o*vec2(.035,.05); return uv*.5+.5; }
    float crtBand;
    vec2 crtWarp(vec2 v){ vec2 uv=crtCurve(v); float t=uTime, N=.30; float row=floor(uv.y*190.); float gate=step(.905,ch(vec2(row,floor(t*15.)))); uv.x+=(ch(vec2(row*1.7,floor(t*15.)+7.))-.5)*.012*gate*N; float pos=fract(uv.y*.8-t*.17); crtBand=smoothstep(.075,0.,pos); uv.x+=crtBand*(ch(vec2(floor(uv.y*260.),floor(t*26.)))-.5)*.020*N; float head=smoothstep(.022,0.,uv.y); uv.x+=head*(ch(vec2(floor(uv.y*520.),floor(t*22.)))-.32)*.075*N; crtBand=max(crtBand,head); return uv; }
    vec3 crtFinish(vec3 col,vec2 uv){ vec2 inb=step(vec2(0.),uv)*step(uv,vec2(1.)); float inside=inb.x*inb.y; vec2 ed=min(uv,1.-uv); inside*=smoothstep(0.,.012,min(ed.x,ed.y)); float sl=sin(uv.y*3.14159265*min(300.,1./uPx.y*.36)+uTime*4.); col*=mix(.80,1.,sl*sl); vec3 g=.93+.07*cos(gl_FragCoord.x*2.0944+vec3(0.,2.094,4.188)); col*=g*1.10; float bar=fract(uv.y*.5-uTime*.07); bar=smoothstep(0.,.05,bar)*smoothstep(.18,.05,bar); col+=bar*.018; float vig=smoothstep(.98,.30,length((uv-.5)*vec2(1.05,1.))); col*=mix(.62,1.,vig); col+=crtBand*.05*ch(uv+uTime); return mix(vec3(.012,.016,.014),col,inside); }
    float hh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uTime)*43758.5453); }
    vec3 look(vec2 u){ vec3 c=combine(u); if(uDof>.5){ vec4 d=texture2D(tDof,u); c=mix(c,d.rgb,smoothstep(.06,.22,d.a)); } return c; }
    void main(){ vec2 u=vUv, k=u-.5; float r2=dot(k,k); vec3 c;
      if(uTV>.5){ u=crtWarp(vUv); c=look(clamp(u,0.,1.)); }
      else if(uWarp>.001){ c=vec3(0.); for(int i=0;i<7;i++){ float s=1.-uWarp*float(i)*.012*(.25+r2*2.6); vec3 q=texture2D(tMain,.5+k*s).rgb; c+=i==0?look(u):q; } c/=7.; }
      else c=look(u);
      if(uBl>.5) c+=texture2D(tBloom,u).rgb*.060;
      { vec3 a=textureLod(tGrab,vec2(.5),20.).rgb*.5+.125*(textureLod(tGrab,vec2(.35,.5),6.).rgb+textureLod(tGrab,vec2(.65,.5),6.).rgb+textureLod(tGrab,vec2(.5,.35),6.).rgb+textureLod(tGrab,vec2(.5,.65),6.).rgb); float l=max(dot(min(a,vec3(4.)),vec3(.3,.6,.1)),.02); if(uMeter.z>.01){ vec2 m=uMeter.xy, e=vec2(.05,.09); vec3 b=textureLod(tGrab,m,5.).rgb*2.+textureLod(tGrab,m+e*vec2(1.,.6),5.).rgb+textureLod(tGrab,m+e*vec2(-1.,.6),5.).rgb+textureLod(tGrab,m-e*vec2(0.,1.),5.).rgb; float ls=max(dot(min(b/5.,vec3(3.)),vec3(.3,.6,.1))*1.7,.02); l=exp(mix(log(l),log(ls),uMeter.z)); } c*=uExp*mix(1.,clamp(pow(.40/l,.55),.70,2.7),uAuto); }
      if(uTV>.5){ float l=dot(c,vec3(.35,.55,.10)); c=l*vec3(.86,1.,.93)*1.15; c+=.012; }
      c*=1.-uVig*smoothstep(.10,.62,r2)*.62;
      c=aces(c*1.28); c=mix(c,c*c*(3.-2.*c),.28); c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.06); c=pow(max(c,0.),vec3(1./2.2));
      c+=(hh(gl_FragCoord.xy)-.5)*(uTV>.5?.055:.020);
      if(uTV>.5) c=crtFinish(c,u);
      c=mix(c,vec3(.902,.922,.890),uFade); gl_FragColor=vec4(c,1.); }`, { ...this.comb, ...this.fin });
  constructor(private r: THREE.WebGLRenderer) {}
  size(w: number, h: number, samples: number) {
    if (w === this.w && h === this.h && samples === this.samples && this.main) return; this.w = w; this.h = h; this.samples = samples; this.main?.depthTexture?.dispose(); this.main?.dispose();
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); this.T.main.value = this.main.texture; this.T.depth.value = this.main.depthTexture;
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2); for (const t of [this.grab, this.ao, this.air, this.pre, this.dof, this.dof2]) t.setSize(hw, hh); this.px.value.set(1 / w, 1 / h); this.half.value.set(1 / hw, 1 / hh); this.uM.value = Math.min(17, Math.max(6, hh / 30));
    this.chain.forEach((t) => t.dispose()); this.up.forEach((t) => t.dispose()); this.chain = []; this.up = []; let a = hw >> 1, b = hh >> 1; for (let i = 0; i < 6 && b > 6; i++) { this.chain.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false })); this.up.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false })); a >>= 1; b >>= 1; }
  }
  copyGrab() { blit(this.r, this.mCopy, this.grab); }
  finish(cam: THREE.PerspectiveCamera, air: (rt: THREE.WebGLRenderTarget) => void, to: THREE.WebGLRenderTarget | null) {
    const r = this.r, L = this.look, c = this.cam; c.uNear.value = cam.near; c.uFar.value = cam.far; c.uInvP.value.copy(cam.projectionMatrixInverse); c.uInvV.value.copy(cam.matrixWorld); c.uCam.value.setFromMatrixPosition(cam.matrixWorld);
    this.uAOon.value = this.useAO ? 1 : 0; if (this.useAO) blit(r, this.mAO, this.ao); this.uDust.value = this.useShafts ? 1 : 0; blit(r, this.mAir, this.air); for (const k of [1, 2]) { const [a, b] = k & 1 ? [this.air, this.pre] : [this.pre, this.air]; this.bl.t.value = a.texture; this.bl.e.value.set(this.half.value.x * (k === 1 ? 1 : 2.5), this.half.value.y * (k === 1 ? 1 : 2.5)); blit(r, this.mBlur, b); } air(this.air);
    const dof = this.useDOF && L.aperture > 0.01 && L.cctv < 0.5; this.uFocus.value = L.focus; this.uAp.value = L.aperture; if (dof || this.useBloom) blit(r, this.mPre, this.pre); if (dof) { blit(r, this.mDof, this.dof2); this.bl.t.value = this.dof2.texture; this.bl.e.value.copy(this.half.value).multiplyScalar(0.75); blit(r, this.mBlur, this.dof); }
    if (this.useBloom && this.chain.length) { let src = this.pre; this.chain.forEach((t, i) => { this.dn.t.value = src.texture; this.dn.e.value.set(1 / src.width, 1 / src.height); this.dn.k.value = i ? 0 : 1; blit(r, this.mDown, t); src = t; }); let last = this.chain[this.chain.length - 1]; for (let i = this.chain.length - 2; i >= 0; i--) { this.uu.t.value = last.texture; this.uu.b.value = this.chain[i].texture; this.uu.e.value.set(1 / last.width, 1 / last.height); blit(r, this.mUp, this.up[i]); last = this.up[i]; } this.T.bloom.value = last.texture; }
    const f = this.fin; f.uDof.value = dof ? 1 : 0; f.uBl.value = this.useBloom ? 1 : 0; f.uExp.value = L.exposure; f.uTV.value = L.cctv; f.uVig.value = L.vignette; f.uWarp.value = L.warp; f.uFade.value = L.fade; f.uTime.value = (f.uTime.value + 0.37) % 10; blit(r, this.mFin, to);
  }
}
