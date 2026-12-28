import * as THREE from 'three';
import { G } from './shaders';

/**
 * Glass and heat-haze share one shader: they look through a copy of the finished scene,
 * bent by the surface, and add the reflection of the hall. No second render of the room is needed.
 */
export const GL = { grab: { value: null as THREE.Texture | null }, env: { value: null as THREE.Texture | null }, res: { value: new THREE.Vector2(1, 1) }, /** how soft the background is right now, so what we see through glass matches it */ soft: { value: 0 } };

export function glassMaterial(o: { frost?: boolean; shard?: boolean } = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: !!o.shard, uniforms: { uGrab: GL.grab, uEnv: GL.env, uRes: GL.res, uCut: G.cut, uSoft: GL.soft },
    defines: { GAIN: o.shard ? '4.2' : '1.9', ...(o.shard ? { SHARD: '' } : {}) },
    vertexShader: `attribute vec3 aRest; attribute float aEdge; varying vec3 vN,vW,vR; varying float vE;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vR=aRest; vE=aEdge; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D uGrab,uEnv; uniform vec2 uRes; uniform float uCut,uSoft; varying vec3 vN,vW,vR; varying float vE;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5); }
      vec3 env(vec3 d){ return textureLod(uEnv,vec2(atan(d.z,d.x)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5),0.).rgb; }
      void main(){
        
        #ifdef SHARD
          if(distance(vW,cameraPosition)<uCut) discard;
        #endif
        vec3 v=normalize(vW-cameraPosition); vec3 n=normalize(vN); if(dot(n,v)>0.) n=-n; float c=-dot(n,v);
        float F=.04+.96*pow(1.-c,5.); F=min(F*GAIN,1.);
        vec2 uv=gl_FragCoord.xy/uRes; vec3 vn=mat3(viewMatrix)*n;
        // the lower band is etched: a sand-blasted border with clear stripes
        float y=vR.y; float fr=smoothstep(1.128,1.132,y)*smoothstep(1.468,1.464,y); float st=step(.5,fract((y-1.13)*12.)); fr*=y>1.40||y<1.17?st:1.;
        float lod=max(fr*4.2,uSoft); 
        #ifdef SHARD
          vec2 off=vn.xy*(.010+.055*(1.-c))*(1.+vE);
        #else
          vec2 off=vn.xy*.0025;
        #endif
        off+=fr*(vec2(h(gl_FragCoord.xy),h(gl_FragCoord.yx+7.))-.5)*.012;
        vec3 t; t.r=textureLod(uGrab,uv+off*.92,lod).r; t.g=textureLod(uGrab,uv+off,lod).g; t.b=textureLod(uGrab,uv+off*1.08,lod).b;
        t=mix(t*vec3(.93,.97,.95),t*.80+vec3(.055,.065,.06),fr);
        vec3 r=reflect(v,n); vec3 s=env(r); s=min(s,vec3(9.)); s+=vec3(9.,7.8,6.)*pow(max(dot(r,vec3(-.922,.386,.0)),0.),90.);
        vec3 col=mix(t,s,F*(1.-.7*fr));
        #ifdef SHARD
          col=mix(col,vec3(.16,.42,.34)*(.7+t)+s*.45,vE*.8); 
        #endif
        gl_FragColor=vec4(col,1.); }`,
  });
}

/** Rings of disturbed air behind a bullet. */
export function wakeMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.FrontSide, transparent: true, depthWrite: true, uniforms: { uGrab: GL.grab, uRes: GL.res, uSoft: GL.soft, uLen: { value: 1 }, uSeed: { value: 0 } },
    vertexShader: 'varying vec3 vN,vW; varying vec2 vU; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D uGrab; uniform vec2 uRes; uniform float uLen,uSeed,uSoft; varying vec3 vN,vW; varying vec2 vU;
      void main(){ vec3 v=normalize(vW-cameraPosition), n=normalize(vN); float nv=abs(dot(v,n)); float rim=smoothstep(.02,.42,nv)*(1.-.62*nv)*1.5; float x=vU.y*uLen; 
        float ring=sin(x*235.+uSeed+sin(vU.x*12.566+uSeed)*.35)*.5+.5; ring=pow(ring,5.); float fade=smoothstep(0.,.05,vU.y)*pow(1.-vU.y,1.35);
        float k=ring*fade*rim; if(k<.03) discard; float e=smoothstep(.03,.55,k);
        vec3 vn=mat3(viewMatrix)*n; vec2 uv=gl_FragCoord.xy/uRes+vn.xy*.024*e;
        vec3 c=textureLod(uGrab,uv,uSoft).rgb; c=c*(1.+.22*e)+vec3(.62,.60,.55)*e*e*.24; gl_FragColor=vec4(c,1.); }`,
  });
}

interface Shard { c: THREE.Vector3; base: Float32Array; nrm: Float32Array; first: number; count: number; v: THREE.Vector3; ax: THREE.Vector3; w: number; delay: number; stuck: boolean; r: number }
const rnd = (s: number) => { let a = s | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** Intact pane as a thin slab. */
export function pane(x0: number, x1: number, y0: number, y1: number, z: number, mat: THREE.Material) {
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, z); const n = g.attributes.position.count;
  g.setAttribute('aRest', g.attributes.position.clone()); g.setAttribute('aEdge', new THREE.BufferAttribute(new Float32Array(n), 1)); const m = new THREE.Mesh(g, mat); m.layers.set(1); return m;
}

/** The pane the shotgun hit: cells of a fracture pattern centred on the impact, each with its own flight. */
export class Shatter {
  mesh: THREE.Mesh; shards: Shard[] = []; intact: THREE.Mesh; hero = 0;
  private pos: Float32Array; private nor: Float32Array; private last = NaN; private q = new THREE.Quaternion(); private a = new THREE.Vector3(); private b = new THREE.Vector3();
  dust: THREE.Points; private dustP: Float32Array; private dustS: { p: THREE.Vector3; v: THREE.Vector3; d: number }[] = [];
  constructor(private x0: number, private x1: number, private y0: number, private y1: number, private z: number, public t0: number, hit: THREE.Vector3, dir: THREE.Vector3) {
    const R = rnd(47), pts: [number, number][] = []; const hx = Math.min(x1 - 0.25, Math.max(x0 + 0.25, hit.x)), hy = Math.min(y1 - 0.2, Math.max(y0 + 0.2, hit.y));
    for (let ring = 0; ring < 13; ring++) { const rr = 0.035 * Math.pow(1.42, ring), n = ring < 2 ? 6 : Math.round(9 + ring * 1.7); for (let k = 0; k < n; k++) { const a = ((k + R() * 0.75) / n) * Math.PI * 2 + ring * 0.37, q = rr * (0.8 + R() * 0.45); const x = hx + Math.cos(a) * q, y = hy + Math.sin(a) * q * 0.85; if (x > x0 && x < x1 && y > y0 && y < y1) pts.push([x, y]); } }
    const P: number[] = [], N: number[] = [], RST: number[] = [], E: number[] = [], th = 0.0042;
    pts.forEach(([px, py], i) => {
      let poly: [number, number][] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      pts.forEach(([qx, qy], j) => { if (i === j || !poly.length) return; const nx = qx - px, ny = qy - py, d = (qx * qx + qy * qy - px * px - py * py) / 2, out: [number, number][] = []; for (let k = 0; k < poly.length; k++) { const A = poly[k], B = poly[(k + 1) % poly.length], a = A[0] * nx + A[1] * ny - d, b = B[0] * nx + B[1] * ny - d; if (a <= 0) out.push(A); if (a * b < 0) { const u = a / (a - b); out.push([A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u]); } } poly = out; });
      if (poly.length < 3) return; const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length; const first = P.length / 3;
      const tri = (a: number[], b: number[], c: number[], n: number[], e: number) => { for (const v of [a, b, c]) { P.push(v[0], v[1], v[2]); N.push(n[0], n[1], n[2]); RST.push(v[0], v[1], z); E.push(e); } };
      const rim = Math.max(...poly.map((p) => Math.hypot(p[0] - cx, p[1] - cy)));
      for (let k = 0; k < poly.length; k++) { const A = poly[k], B = poly[(k + 1) % poly.length]; tri([cx, cy, z + th], [A[0], A[1], z + th], [B[0], B[1], z + th], [0, 0, 1], 0); tri([cx, cy, z - th], [B[0], B[1], z - th], [A[0], A[1], z - th], [0, 0, -1], 0); const ex = B[1] - A[1], ey = -(B[0] - A[0]), l = Math.hypot(ex, ey) || 1, n = [ex / l, ey / l, 0]; tri([A[0], A[1], z + th], [A[0], A[1], z - th], [B[0], B[1], z - th], n, 1); tri([A[0], A[1], z + th], [B[0], B[1], z - th], [B[0], B[1], z + th], n, 1); }
      const count = P.length / 3 - first, d = Math.hypot(cx - hx, cy - hy), edge = poly.some((p) => p[0] < x0 + 0.002 || p[0] > x1 - 0.002 || p[1] < y0 + 0.002 || p[1] > y1 - 0.002);
      const push = 7.5 / (1 + (d / 0.30) ** 1.6), back = R() < 0.48 ? -0.62 : 1, sp = (R() - 0.5);
      const v = back < 0 ? new THREE.Vector3((cx - hx) * 2.2 + sp * 4.6, 1.0 + R() * 3.2, (1.0 + R() * 4.6) / (1 + d * 0.5)) : new THREE.Vector3((cx - hx) * 1.9 + sp * 0.9 + dir.x * push * 0.4, (cy - hy) * 1.2 + 1.1 + R() * 2.3, -(push * (0.45 + R() * 0.55) + 0.35));
      this.shards.push({ c: new THREE.Vector3(cx, cy, z), base: new Float32Array(P.slice(first * 3)), nrm: new Float32Array(N.slice(first * 3)), first, count, v, ax: new THREE.Vector3(R() - 0.5, R() - 0.5, (R() - 0.5) * 0.4).normalize(), w: (3 + R() * 15) * (R() < 0.5 ? -1 : 1) / (1 + rim * 5), delay: d / 900 + (d > 0.45 ? (d - 0.45) * 0.10 * (0.6 + R()) : 0), stuck: edge && d > 0.42 && R() < 0.5, r: rim });
    });
    this.pos = new Float32Array(P); this.nor = new Float32Array(N); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aRest', new THREE.Float32BufferAttribute(RST, 3)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(E, 1));
    this.mesh = new THREE.Mesh(g, glassMaterial({ shard: true })); this.mesh.frustumCulled = false; this.mesh.layers.set(1); this.mesh.renderOrder = 2;
    this.intact = pane(x0, x1, y0, y1, z, glassMaterial());
    for (let i = 0; i < 900; i++) { const a = R() * 6.283, r = Math.pow(R(), 0.7) * 0.42, s = 1 + R() * 7; this.dustS.push({ p: new THREE.Vector3(hx + Math.cos(a) * r, hy + Math.sin(a) * r * 0.8, z), v: new THREE.Vector3((R() - 0.5) * 3 + Math.cos(a) * 1.2, R() * 3.6 - 0.2, (R() < 0.35 ? 0.55 : -1) * s * (0.35 + R() * 0.5)), d: R() }); }
    this.dustP = new Float32Array(900 * 3); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(this.dustP, 3)); dg.setAttribute('aR', new THREE.Float32BufferAttribute(this.dustS.map((x) => x.d), 1));
    this.dust = new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uRes: GL.res }, vertexShader: 'attribute float aR; varying float vR; uniform vec2 uRes; void main(){ vR=aR; vec4 p=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=clamp((.0025+.006*aR*aR)*uRes.y*projectionMatrix[1][1]*.5/-p.z,1.,14.); }', fragmentShader: 'varying float vR; void main(){ vec2 p=gl_PointCoord-.5; float a=fract(vR*37.)*6.28; p=mat2(cos(a),-sin(a),sin(a),cos(a))*p; float d=max(abs(p.x)*1.3+p.y*.75,-p.y*1.2); if(d>.38) discard; float g=pow(fract(vR*91.7),7.); gl_FragColor=vec4(mix(vec3(.55,.68,.64),vec3(2.6,2.5,2.3),g),.55+.45*g); }' })); this.dust.frustumCulled = false; this.dust.layers.set(1); this.dust.renderOrder = 3;
    const cand = this.shards.map((s, i) => ({ i, k: s.stuck || s.r > 0.16 || s.r < 0.06 ? 1e9 : Math.abs(s.v.z - 1.1) + Math.abs(s.c.y - 1.75) * 2 })).sort((a, b) => a.k - b.k); this.hero = cand[0].i;
  }
  private fall(p: THREE.Vector3, v: THREE.Vector3, s: number, o: THREE.Vector3, r = 0) {
    const k = 0.9, e = (1 - Math.exp(-k * s)) / k; o.set(p.x + v.x * e, p.y + v.y * e - 0.5 * 5.2 * s * s, p.z + v.z * e);
    const lip = o.z < -2.55 && o.z > -3.36 && o.x > -7.2 && o.x < 2.6 ? 1.084 : 0.004; if (o.y < lip + r * 0.1) o.y = lip + r * 0.1; if (o.z < -6.5) o.z = -6.5; return o;
  }
  at(i: number, t: number, p: THREE.Vector3, q: THREE.Quaternion) { const s = this.shards[i], u = Math.max(0, t - this.t0 - s.delay); if (s.stuck) { p.copy(s.c); q.identity(); return; } this.fall(s.c, s.v, u, p, s.r); q.setFromAxisAngle(s.ax, s.w * u); }
  update(t: number) {
    const on = t > this.t0; this.mesh.visible = this.dust.visible = on; this.intact.visible = !on; if (t === this.last) return; this.last = t; if (!on) return;
    this.shards.forEach((s, i) => { this.at(i, t, this.a, this.q); for (let k = 0; k < s.count; k++) { const o = k * 3, w = (s.first + k) * 3; this.b.set(s.base[o] - s.c.x, s.base[o + 1] - s.c.y, s.base[o + 2] - s.c.z).applyQuaternion(this.q).add(this.a); this.pos[w] = this.b.x; this.pos[w + 1] = this.b.y; this.pos[w + 2] = this.b.z; this.b.set(s.nrm[o], s.nrm[o + 1], s.nrm[o + 2]).applyQuaternion(this.q); this.nor[w] = this.b.x; this.nor[w + 1] = this.b.y; this.nor[w + 2] = this.b.z; } });
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.normal.needsUpdate = true;
    const u = Math.max(0, t - this.t0); this.dustS.forEach((d, i) => { this.fall(d.p, d.v, u, this.a); this.dustP[i * 3] = this.a.x; this.dustP[i * 3 + 1] = this.a.y; this.dustP[i * 3 + 2] = this.a.z; }); this.dust.geometry.attributes.position.needsUpdate = true;
  }
}
export { rnd };
