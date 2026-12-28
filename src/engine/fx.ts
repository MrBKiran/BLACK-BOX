import * as THREE from 'three';
import { MarchingCubes } from 'three/examples/jsm/objects/MarchingCubes.js';
import { rnd } from './glass';
import { GL, wakeMaterial } from './glass';
import { G } from './shaders';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const ease = (u: number) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };

/** Loose banknotes. Each is a small ballistic problem with a known answer, so any moment can be shown directly. */
interface Note { t0: number; p: THREE.Vector3; v: THREE.Vector3; k: number; fall: number; q: THREE.Quaternion; ax: THREE.Vector3; w: number; ph: number; rest: number }
export class Money {
  mesh: THREE.InstancedMesh; notes: Note[] = []; hero = 0; dye!: Float32Array; private m = new THREE.Matrix4(); private p = V(); private q = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private s = V(1, 1, 1); private last = NaN;
  constructor(tex: THREE.Texture, src: (t: number) => THREE.Vector3, blast: { t: number; p: THREE.Vector3; d?: THREE.Vector3 }) {
    const R = rnd(911), N = (n: Partial<Note> & { t0: number; p: THREE.Vector3; v: THREE.Vector3 }) => this.notes.push({ k: 2.1 + R() * 2.2, fall: 0.55 + R() * 0.7, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6.3, R() * 6.3, R() * 6.3)), ax: V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), w: (4 + R() * 15) * (R() < 0.5 ? -1 : 1), ph: R() * 6.3, rest: 0.0035 + R() * 0.004, ...n });
    // the bag bursts: most of the money leaves in the first quarter second
    for (let i = 0; i < 250; i++) { const t0 = 47.15 + Math.pow(R(), 1.8) * 0.30, o = src(t0), a = R() * 6.283, up = 0.15 + R() * 1.0, s = 3.2 + R() * R() * 8.6; const d = V(Math.cos(a) * (1.1 - up * 0.35), up, Math.sin(a) * (1.1 - up * 0.35) - 0.12).normalize(); N({ t0, p: o.clone().add(V((R() - 0.5) * 0.34, 0.10 + R() * 0.08, (R() - 0.5) * 0.2)), v: d.multiplyScalar(s) }); }
    // loose notes on the counter, lifted by the shot through the glass
    for (let i = 0; i < 34; i++) { const p = V(-2.4 + R() * 1.6, 1.088, -2.98 + (R() - 0.5) * 0.42); const d = Math.max(0.25, Math.hypot(p.x - blast.p.x, p.z - blast.p.z)); N({ t0: blast.t + d / 90, p, v: V((p.x - blast.p.x) * 2.2 + (R() - 0.5) * 1.6, 1.6 + R() * 2.4, -(0.4 + R() * 1.9)).multiplyScalar(0.8 / (0.4 + d)), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, R() * 6.3)) }); }
    // a few spilled earlier, while the bag was being filled and carried
    for (let i = 0; i < 16; i++) { const t0 = 10 + R() * 26; N({ t0, p: V(0.4 + (R() - 0.5) * 1.1, 1.2 + R() * 0.3, -2.3 + R() * 0.7), v: V((R() - 0.5) * 0.8, 0.2, R() * 0.9), w: (R() - 0.5) * 9, fall: 0.9 }); }
    const g = new THREE.PlaneGeometry(0.156, 0.067, 10, 3), n = this.notes.length, bend = new Float32Array(n * 3), dye = new Float32Array(n);
    this.notes.forEach((o, i) => { bend[i * 3] = (R() - 0.5) * 11; bend[i * 3 + 1] = (R() - 0.5) * 9; bend[i * 3 + 2] = R(); dye[i] = i < 250 && R() < 0.42 ? 0.35 + R() * 0.65 : 0; });
    this.dye = dye; g.setAttribute('aBend', new THREE.InstancedBufferAttribute(bend, 3)); g.setAttribute('aDye', new THREE.InstancedBufferAttribute(dye, 1));
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, side: THREE.DoubleSide }), depth = new THREE.MeshDepthMaterial();
    const warp = (s: any) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aBend; attribute float aDye; varying vec3 vDye; varying vec2 vP;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal; { float s=position.x, w=position.y; float dx=2.*aBend.x*s+aBend.y*w+ .30*sin(aBend.z*6.3)*cos(s*52.+aBend.z*20.), dy=aBend.y*s; objectNormal=normalize(vec3(-dx,-dy,1.)); }')
      .replace('#include <begin_vertex>', 'vec3 transformed=position; transformed.z+=aBend.x*position.x*position.x+aBend.y*position.x*position.y+.0058*sin(aBend.z*6.3)*sin(position.x*52.+aBend.z*20.); vDye=vec3(aDye,aBend.z,0.); vP=position.xy;'); };
    mat.onBeforeCompile = (s) => { warp(s); s.uniforms.uCut = G.cut; /* a note right in front of the lens leaves as a whole */ s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uCut;').replace('vP=position.xy;', 'vP=position.xy; { float far=length((modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz); transformed*=smoothstep(uCut*.94,uCut*1.02+.0001,far); }'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uCut; varying vec3 vDye; varying vec2 vP; float nh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(nh(i),nh(i+vec2(1,0)),f.x),mix(nh(i+vec2(0,1)),nh(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <map_fragment>', `{ vec2 u=vec2(vMapUv.x,(1.-vMapUv.y)*.5); if(!gl_FrontFacing) u=vec2(1.-u.x,u.y+.5); diffuseColor*=texture2D(map,u); if(vDye.x>0.){ vec2 q=vP*30.+vDye.y*40.; float s=nn(q)+.5*nn(q*2.3)+.25*nn(q*5.); s=smoothstep(1.25-vDye.x*.75,1.45-vDye.x*.7,s+vP.x*4.*(vDye.y-.5)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.34,.13,.80),s*.93); } }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.05;'); };
    depth.onBeforeCompile = (s) => { warp(s); s.vertexShader = s.vertexShader.replace('vDye=vec3(aDye,aBend.z,0.); vP=position.xy;', '').replace('varying vec3 vDye; varying vec2 vP;', ''); };
    this.mesh = new THREE.InstancedMesh(g, mat, n); this.mesh.customDepthMaterial = depth; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  at(i: number, t: number, p: THREE.Vector3, q: THREE.Quaternion) {
    const n = this.notes[i], s = t - n.t0; if (s < 0) { p.copy(n.p); q.copy(n.q); return i >= 250 && i < 284; }
    const e = (1 - Math.exp(-n.k * s)) / n.k; p.set(n.p.x + n.v.x * e, n.p.y + n.v.y * e - n.fall * (s - e), n.p.z + n.v.z * e); const sway = 0.05 * Math.min(1, s * 2); p.x += Math.sin(s * 5 + n.ph) * sway; p.z += Math.cos(s * 4.2 + n.ph) * sway;
    const lip = p.z < -2.54 && p.z > -3.36 && p.x < 2.65 && p.x > -7.2 ? 1.086 : 0; const down = p.y < lip + n.rest; if (down) p.y = lip + n.rest;
    if (down) q.setFromEuler(_e.set(-Math.PI / 2 + 0.03, 0, n.ph)); else q.setFromAxisAngle(n.ax, n.w * (1 - Math.exp(-1.3 * s)) / 1.3).multiply(n.q); return true;
  }
  update(t: number) { if (t === this.last) return; this.last = t; for (let i = 0; i < this.notes.length; i++) { const on = this.at(i, t, this.p, this.q); this.s.setScalar(on ? 1 : 0); this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s)); } this.mesh.instanceMatrix.needsUpdate = true; }
  pickHero(near: THREE.Vector3) { let b = 1e9; const n = V(), f = V(); for (let i = 0; i < 250; i++) { this.at(i, 48, this.p, this.q); f.set(0, 0, 1).applyQuaternion(this.q); const d = this.p.distanceTo(near) + Math.abs(f.y) * 1.6 + (1 - Math.abs(f.z)) * 0.5 + (this.p.y < 0.9 ? 5 : 0) + (this.dye[i] > 0.4 && this.dye[i] < 0.62 ? 0 : 2); if (d < b) { b = d; this.hero = i; } } void n; }
}
const _e = new THREE.Euler();

/**
 * The dye cloud. A dozen jets leave the bag at 10:47:11; the cloud is the space they have filled so far,
 * broken up by noise and lit through its own thickness, one ray per pixel.
 */
export class Dye {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; /** middle and rough radius of the cloud */ mid = new THREE.Vector3(); size = 0; private jets: { t0: number; p: THREE.Vector3; v: THREE.Vector3; r: number }[] = []; private src: (t: number) => THREE.Vector3; private L = Array.from({ length: 12 }, () => new THREE.Vector4());
  constructor(src: (t: number) => THREE.Vector3) {
    this.src = src; const R = rnd(31), S = this.jets; for (let i = 0; i < 12; i++) { const t0 = 47.15 + i * i * 0.0032, a = i * 2.4 + R(), up = i < 3 ? 0.9 : 0.15 + R() * 0.75, sp = (3.4 + R() * 3.9) * (1 - i * 0.035); S.push({ t0, p: src(t0).add(V((R() - 0.5) * 0.3, 0.16, -0.10)), v: V(Math.cos(a) * 0.95, up, Math.sin(a) * 0.95).normalize().multiplyScalar(sp), r: 0.24 + R() * 0.22 }); }
    const N = 48, d = new Uint8Array(N * N * N), g = (c: number, seed: number) => { const r = rnd(seed), G = new Float32Array(c * c * c); for (let i = 0; i < G.length; i++) G[i] = r(); const at = (x: number, y: number, z: number) => G[((x % c) + c) % c + c * (((y % c) + c) % c + c * (((z % c) + c) % c))]; return (x: number, y: number, z: number) => { x *= c; y *= c; z *= c; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const l = (a: number, b: number, t: number) => a + (b - a) * t; return l(l(l(at(i, j, k), at(i + 1, j, k), u), l(at(i, j + 1, k), at(i + 1, j + 1, k), u), v), l(l(at(i, j, k + 1), at(i + 1, j, k + 1), u), l(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), u), v), w); }; };
    const a = g(4, 1), b = g(8, 2), c = g(16, 3); let o = 0; for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / N, Y = y / N, Z = z / N; d[o++] = Math.min(255, Math.max(0, (0.5 + (a(X, Y, Z) - 0.5) * 0.9 + (Math.abs(b(X, Y, Z) - 0.5) * 2 - 0.5) * 0.42 + (c(X, Y, Z) - 0.5) * 0.28) * 255)); }
    const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uN: { value: t }, uL: { value: this.L }, uO: { value: V() }, uB: { value: V() }, uG: { value: 1 }, uThin: { value: 1 }, uFade: { value: 1 }, uMin: { value: V() }, uMax: { value: V() }, uDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uInvP: { value: new THREE.Matrix4() }, uInvV: { value: new THREE.Matrix4() }, uSteps: { value: 30 }, uCut: G.cut },
      vertexShader: 'uniform vec3 uMin,uMax; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(mix(uMin,uMax,position+.5),1.); }',
      fragmentShader: `precision highp sampler3D; uniform sampler3D uN; uniform sampler2D uDepth; uniform vec4 uL[12]; uniform vec3 uO,uB,uMin,uMax; uniform float uG,uFade,uSteps,uCut,uThin; uniform vec2 uRes; uniform mat4 uInvP,uInvV;
        float dens(vec3 p,bool fine){ float d=0.; for(int i=0;i<12;i++){ vec3 a=uL[i].xyz-uB, q=p-uB; float h=clamp(dot(q,a)/max(dot(a,a),1e-5),0.,1.), w=mix(.10,uL[i].w,h*(1.6-.6*h)); q-=a*h; float k=max(1.-dot(q,q)/(w*w),0.); d+=k*k*mix(.80,1.,h); } d=min(d,1.15); if(d<=.002) return 0.; vec3 u=(p-uO)/uG*.62; float n=textureLod(uN,u,0.).r; n=fine?n*.62+textureLod(uN,u*2.9+.37,0.).r*.38:n; if(fine) n=n*.80+textureLod(uN,u*7.1+.11,0.).r*.20; float e=sqrt(d); return smoothstep(0.,1.15,e*1.12+(n-.5)*2.7*(1.15-.35*e)-.40); }
        void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec4 q=uInvP*vec4(uv*2.-1.,texture2D(uDepth,uv).r*2.-1.,1.); vec3 w=(uInvV*vec4(q.xyz/q.w,1.)).xyz, o=cameraPosition, v=w-o; float L=length(v); v/=L;
          vec3 inv=1./v, a=(uMin-o)*inv, b=(uMax-o)*inv; vec3 lo=min(a,b), hi=max(a,b); float t0=max(max(max(lo.x,lo.y),lo.z),.05), t1=min(min(min(hi.x,hi.y),hi.z),L); if(t1<=t0) discard;
          float ds=(t1-t0)/uSteps, j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 c=vec3(0.); float T=1.; vec3 S=vec3(-.922,.386,.0);
          for(float i=0.;i<uSteps;i++){ vec3 p=o+v*(t0+ds*(i+j)); float d=dens(p,true)*uThin; if(uCut>0.) d*=smoothstep(uCut*.8,uCut*1.12,length(p-o)); if(d>.004){ float sh=dens(p+S*.10,false)+dens(p+S*.24,false)*1.4+dens(p+S*.46,false)*1.6; float up=dens(p+vec3(0.,.16,0.),false)+dens(p+vec3(0.,.38,0.),false); 
              float li=exp(-sh*1.55)*.85+exp(-sh*.42)*.15; vec3 alb=mix(vec3(.42,.20,.80),vec3(.22,.055,.60),smoothstep(.05,.85,d)); vec3 lit=alb*(vec3(2.5,2.1,1.6)*li+vec3(.34,.36,.42)*(.18+1.05*exp(-up*1.5))); float k=1.-exp(-d*ds*6.2); c+=T*k*lit; T*=1.-k; if(T<.015) break; } }
          float A=(1.-T)*uFade; gl_FragColor=vec4(c*uFade,A); }` });
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.mat); this.mesh.frustumCulled = false; this.mesh.layers.set(2); this.mesh.renderOrder = -1;
  }
  update(t: number) {
    const on = t > 47.151; this.mesh.visible = on; if (!on) return; const u = this.mat.uniforms, mn = u.uMin.value as THREE.Vector3, mx = u.uMax.value as THREE.Vector3; const B = this.src(t); (u.uB.value as THREE.Vector3).copy(B).add(_v.set(0, 0.16, -0.10)); mn.copy(u.uB.value).addScalar(-0.1); mx.copy(u.uB.value).addScalar(0.1); const s0 = t - 47.15;
    this.jets.forEach((j, i) => { const s = Math.max(0, t - j.t0), e = (1 - Math.exp(-7.2 * s)) / 7.2, r = s > 0 ? j.r * (0.30 + 0.95 * (1 - Math.exp(-5 * s))) + 0.10 * s : 0.0001; this.L[i].set(j.p.x + j.v.x * e, Math.max(r * 0.5, j.p.y + j.v.y * e + 0.08 * s), j.p.z + j.v.z * e, r); mn.min(_v.set(this.L[i].x - r, this.L[i].y - r, this.L[i].z - r)); mx.max(_v.set(this.L[i].x + r, this.L[i].y + r, this.L[i].z + r)); });
    this.mid.copy(mn).add(mx).multiplyScalar(0.5); this.size = (mx.x - mn.x + mx.y - mn.y) * 0.25; mn.y = Math.max(0.01, mn.y); u.uO.value.copy(this.jets[0].p); u.uG.value = 0.30 + 1.0 * (1 - Math.exp(-3.2 * s0)); u.uFade.value = Math.min(1, s0 * 30);
  }
}
const _v = V();

/** Gun smoke: lit puffs, drawn at half size with soft edges against the scene behind them. */
interface Puff { t0: number; p: THREE.Vector3; v: THREE.Vector3; k: number; s0: number; s1: number; rot: number; spin: number; tile: number; red: boolean; a: number }
export class Smoke {
  mesh: THREE.Mesh; puffs: Puff[] = []; private geo: THREE.InstancedBufferGeometry; private A: Float32Array; private B: Float32Array; private order: number[]; private now: { p: THREE.Vector3; s: number; a: number; r: number }[] = []; mat: THREE.ShaderMaterial;
  constructor(tex: THREE.Texture, muzzles: { t: number; p: THREE.Vector3; d: THREE.Vector3; n: number; s: number }[]) {
    const R = rnd(77);
    for (const m of muzzles) for (let i = 0; i < m.n; i++) { const s = m.s * (0.25 + R() * 1.1); this.puffs.push({ t0: m.t + R() * 0.004, p: m.p.clone(), v: m.d.clone().multiplyScalar(s).add(V((R() - 0.5) * s * 0.35, (R() - 0.5) * s * 0.35, (R() - 0.5) * s * 0.35)), k: 9, s0: 0.02, s1: 0.12 + R() * 0.24, rot: R() * 6.28, spin: R() - 0.5, tile: i % 4, red: false, a: 0.20 + R() * 0.16 }); }
    const n = this.puffs.length; this.geo = new THREE.InstancedBufferGeometry(); this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = new Float32Array(n * 4); this.B = new Float32Array(n * 4); this.geo.setAttribute('iA', new THREE.InstancedBufferAttribute(this.A, 4).setUsage(THREE.DynamicDrawUsage)); this.geo.setAttribute('iB', new THREE.InstancedBufferAttribute(this.B, 4).setUsage(THREE.DynamicDrawUsage)); this.geo.instanceCount = 0; this.order = this.puffs.map((_, i) => i);
    this.now = this.puffs.map(() => ({ p: V(), s: 0, a: 0, r: 0 }));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uTex: { value: tex }, uDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNear: { value: 0.05 }, uFar: { value: 60 }, uSunV: { value: V() }, uUpV: { value: V() } },
      vertexShader: 'attribute vec4 iA,iB; varying vec2 vU; varying float vA,vZ,vS; flat varying float vTile,vRed; varying vec2 vR; void main(){ vec4 c=viewMatrix*vec4(iA.xyz,1.); float s=sin(iB.x),k=cos(iB.x); vR=vec2(k,s); vec2 q=mat2(k,s,-s,k)*position.xy; c.xy+=q*iA.w; vZ=-c.z; vS=iA.w; vU=position.xy*.5+.5; vA=iB.y; vTile=iB.z; vRed=iB.w; gl_Position=projectionMatrix*c; }',
      fragmentShader: `uniform sampler2D uTex,uDepth; uniform vec2 uRes; uniform float uNear,uFar; uniform vec3 uSunV,uUpV; varying vec2 vU; varying float vA,vZ,vS; flat varying float vTile,vRed; varying vec2 vR;
        float lin(float d){ return uNear*uFar/(uFar-d*(uFar-uNear)); }
        void main(){ vec2 o=vec2(mod(vTile,2.),floor(vTile*.5)); vec4 t=texture2D(uTex,(vec2(vU.x,1.-vU.y)*.98+.01+o)*.5); float z=lin(texture2D(uDepth,gl_FragCoord.xy/uRes).r);
          float soft=clamp((z-vZ)/(vS*.45),0.,1.)*clamp((vZ-.12)/.5,0.,1.); float a=t.a*vA*soft; if(a<.004) discard;
          vec3 n; n.xy=t.rg*2.-1.; n.z=sqrt(max(0.,1.-dot(n.xy,n.xy))); n.xy=mat2(vR.x,vR.y,-vR.y,vR.x)*n.xy;
          float sun=clamp(dot(n,uSunV)*.6+.4,0.,1.), up=dot(n,uUpV)*.5+.5; vec3 base=mix(vec3(.62,.60,.57),vec3(.24,.07,.58),vRed); float cav=mix(.35,1.35,t.b);
          vec3 L=vec3(.60,.60,.62)*(.08+.72*up*up)+vec3(2.2,1.85,1.35)*pow(sun,2.2)*.62; vec3 c=base*L*cav; c+=vRed*vec3(.02,.006,.05)*(1.-t.a);
          gl_FragColor=vec4(c*a,a); }` });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.layers.set(2);
  }
  update(t: number) { this.puffs.forEach((f, i) => { const n = this.now[i], s = t - f.t0; if (s <= 0) { n.a = 0; return; } const e = (1 - Math.exp(-f.k * s)) / f.k, g = 1 - Math.exp(-s * (f.red ? 5.5 : 40)); n.p.copy(f.p).addScaledVector(f.v, e); n.p.y += 0.12 * s * (f.red ? 1 : 0.5); n.s = f.s0 + (f.s1 - f.s0) * g + s * 0.12; const life = f.red ? 1 : Math.max(0, 1 - s / 1.1); n.a = f.a * Math.min(1, s * (f.red ? 14 : 400)) * life; n.r = f.rot + f.spin * s; if (n.p.y < n.s * 0.5) n.p.y = n.s * 0.5; }); }
  sort(cam: THREE.Camera) {
    const c = cam.position; this.order.sort((a, b) => this.now[b].p.distanceToSquared(c) - this.now[a].p.distanceToSquared(c)); let k = 0;
    for (const i of this.order) { const n = this.now[i]; if (n.a <= 0.003) continue; this.A.set([n.p.x, n.p.y, n.p.z, n.s], k * 4); this.B.set([n.r, n.a, this.puffs[i].tile, this.puffs[i].red ? 1 : 0], k * 4); k++; }
    this.geo.instanceCount = k; this.geo.attributes.iA.needsUpdate = this.geo.attributes.iB.needsUpdate = true; return k;
  }
}

/** One gunshot: flash, light, bullet and the air it disturbs. Everything follows from the instant it was fired. */
export class Shot {
  flash = new THREE.Group(); light = new THREE.PointLight(0xffb060, 0, 7, 1.3); wake?: THREE.Mesh; private fm: THREE.ShaderMaterial; pos = V(); quat = new THREE.Quaternion(); flying = false;
  constructor(public t0: number, public muzzle: THREE.Vector3, public dir: THREE.Vector3, public speed: number, public bullet: THREE.Object3D | null, private size: number, private hold: number) {
    this.fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uSeed: { value: t0 * 10 % 7 } },
      vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float uK,uSeed; varying vec2 vU; float h(float n){ return fract(sin(n*91.7+uSeed)*4375.5); } float n1(float x){ float i=floor(x),f=fract(x); return mix(h(i),h(i+1.),f*f*(3.-2.*f)); }
        void main(){ float x=vU.x, y=abs(vU.y-.5)*2.; float w=.10+.62*pow(x,.55)*(1.-x)*1.9+.07*n1(x*18.); w*=.75+.4*n1(x*7.+9.); float b=smoothstep(w,w*.12,y)*smoothstep(1.,.35,x); float core=smoothstep(w*.55,0.,y)*smoothstep(.72,0.,x); vec3 c=vec3(1.,.42,.10)*b*1.7+vec3(1.,.80,.46)*core*4.2; gl_FragColor=vec4(c*uK,1.); }` });
    for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(1, 0.62); g.translate(0.5, 0, 0); g.rotateY(-Math.PI / 2); g.rotateZ((i * Math.PI) / 4); const m = new THREE.Mesh(g, this.fm); m.layers.set(1); m.renderOrder = 6; m.frustumCulled = false; this.flash.add(m); }
    const star = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: this.fm.uniforms, vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; vec4 c=modelViewMatrix*vec4(0.,0.,.06,1.); c.xy+=position.xy*length(modelMatrix[0].xyz)*.95; gl_Position=projectionMatrix*c; }', fragmentShader: 'uniform float uK,uSeed; varying vec2 vU; void main(){ float r=length(vU), a=atan(vU.y,vU.x); float s=pow(abs(cos(a*2.5+uSeed)),9.)*.8+pow(abs(cos(a*3.5+uSeed*2.)),14.)*.55; float g=exp(-r*7.)*3.+smoothstep(.95,.0,r)*s*exp(-r*2.6)*1.6; gl_FragColor=vec4(vec3(1.,.60,.24)*g*uK,1.); }' })); star.layers.set(1); star.renderOrder = 7; star.frustumCulled = false; this.flash.add(star);
    this.quat.setFromUnitVectors(V(0, 0, 1), dir); this.flash.position.copy(muzzle); this.flash.quaternion.copy(this.quat); this.flash.scale.setScalar(size); this.light.position.copy(muzzle).addScaledVector(dir, 0.30); this.light.position.y += 0.13;
    if (bullet) { const g = new THREE.CylinderGeometry(0.052, 0.005, 1, 26, 40, true); g.translate(0, -0.5, 0); const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setY(i, -g.attributes.position.getY(i)); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = -p.getY(i), r = 0.006 + 0.040 * Math.pow(y, 0.72), l = Math.hypot(p.getX(i), p.getZ(i)); p.setX(i, (p.getX(i) / l) * r); p.setZ(i, (p.getZ(i) / l) * r); } g.rotateX(Math.PI / 2); g.computeVertexNormals(); this.wake = new THREE.Mesh(g, wakeMaterial()); (this.wake.material as THREE.ShaderMaterial).uniforms.uSeed.value = t0 * 77 % 6; this.wake.layers.set(1); this.wake.renderOrder = 4; this.wake.frustumCulled = false; }
  }
  update(t: number) {
    const s = t - this.t0, k = s < 0 ? 0 : s < this.hold ? 1 : Math.exp(-(s - this.hold) * 90); this.fm.uniforms.uK.value = k; this.flash.visible = k > 0.01; this.light.intensity = k * 15 * this.size;
    this.flying = s >= 0; if (!this.bullet) return; const d = Math.max(0, s) * this.speed; this.pos.copy(this.muzzle).addScaledVector(this.dir, d); this.bullet.visible = this.flying; this.bullet.position.copy(this.pos); this.bullet.quaternion.copy(this.quat);
    if (this.wake) { this.wake.visible = this.flying && d > 0.05; const L = Math.min(1.25, d * 0.95); this.wake.position.copy(this.pos).addScaledVector(this.dir, -0.012); this.wake.quaternion.copy(this.quat); this.wake.scale.set(1, 1, Math.max(0.01, L)); (this.wake.material as THREE.ShaderMaterial).uniforms.uLen.value = L; }
  }
}

/** Coffee leaving a cup that has been knocked off the desk: one sheet of liquid tearing into strings, and the drops it throws off. */
export class Coffee {
  mesh = new THREE.Group(); private drops: THREE.InstancedMesh; private pour: MarchingCubes; private d: { p: THREE.Vector3; v: THREE.Vector3; r: number; t: number }[] = []; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private a = V(); private b = V(); private s = V(); private c = V();
  constructor(private t0: number, cup: (t: number) => THREE.Vector3) {
    const R = rnd(5), n = 120, mat = new THREE.MeshPhysicalMaterial({ color: 0x2c1607, roughness: 0.05, specularIntensity: 1, envMapIntensity: 0.9 });
    this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), mat, n); this.pour = new MarchingCubes(50, mat, false, false, 24000); this.pour.isolation = 60; this.pour.scale.setScalar(HALF);
    for (const o of [this.drops, this.pour]) { o.frustumCulled = false; o.castShadow = true; this.mesh.add(o); }
    for (let i = 0; i < n + POUR; i++) {
      const stream = i >= n, k = stream ? (i - n) / POUR : i / n, t = t0 + 0.05 + Math.pow(k, 1.1) * 0.20, c = cup(t), v = cup(t + 0.01).sub(cup(t)).multiplyScalar(100), j = stream ? 0.035 : 1.0, w = k * 5.5;
      if (stream) this.d.push({ t, p: c.add(V(0, 0.035, 0)), v: v.multiplyScalar(1 + (1 - k) * 0.30).add(V(Math.sin(w) * 0.07 + (R() - 0.5) * j, 0.45 + (1 - k) * 0.75 + (R() - 0.5) * j, Math.cos(w * 1.3) * 0.08 + (R() - 0.5) * j)), r: 0.0070 + 0.0050 * Math.sin(Math.PI * Math.min(1, k * 1.15)) + 0.0022 * Math.sin(k * 23) });
      else this.d.push({ t, p: c.add(V((R() - 0.5) * 0.012, 0.04, (R() - 0.5) * 0.012)), v: v.multiplyScalar(1.0 + (1 - k) * 0.45).add(V((R() - 0.5) * j * 1.1, 0.35 + R() * 0.7 * j + (1 - k) * 0.9, (R() - 0.5) * j * 1.1)), r: 0.0010 + R() * R() * R() * 0.0042 });
    }
  }
  private where(d: { p: THREE.Vector3; v: THREE.Vector3; t: number }, s: number) { this.a.copy(d.p).addScaledVector(d.v, s); this.a.y -= 4.9 * s * s; return this.a; }
  update(t: number) {
    this.mesh.visible = t > this.t0 + 0.05; if (!this.mesh.visible) return; const n = this.drops.count;
    for (let i = 0; i < n; i++) { const d = this.d[i], s = t - d.t; if (s <= 0) { this.drops.setMatrixAt(i, this.m.makeScale(0, 0, 0)); continue; } this.where(d, s); this.b.copy(d.v); this.b.y -= 9.8 * s; const flat = this.a.y < 0.002, l = this.b.length(); this.a.y = Math.max(0.0016, this.a.y); this.q.setFromUnitVectors(UP, this.b.divideScalar(l || 1)); if (flat) { this.q.identity(); this.s.set(d.r * 2, 0.0012, d.r * 2); } else this.s.set(d.r * 0.85, d.r * (1.05 + Math.min(1.2, l * 0.3) * (((i * 7) % 10) / 10)), d.r * 0.85); this.drops.setMatrixAt(i, this.m.compose(this.a, this.q, this.s)); }
    this.drops.instanceMatrix.needsUpdate = true;
    // the liquid itself: soft balls along the stream, melted together
    const P = this.d.slice(n).filter((d) => t > d.t); this.pour.visible = P.length > 1; if (!this.pour.visible) return; this.c.set(0, 0, 0); for (const d of P) this.c.add(this.where(d, t - d.t)); this.c.divideScalar(P.length); this.pour.position.copy(this.c); this.pour.reset();
    for (const d of P) { const s = t - d.t; this.where(d, s).sub(this.c).multiplyScalar(0.5 / HALF).addScalar(0.5); const r = (d.r * (1 - Math.min(0.35, s * 0.8))) / (2 * HALF); this.pour.addBall(this.a.x, this.a.y, this.a.z, (60 + 12) * r * r, 12); }
    this.pour.update();
  }
}
const POUR = 84, HALF = 0.20;
const UP = V(0, 1, 0);
void GL;
