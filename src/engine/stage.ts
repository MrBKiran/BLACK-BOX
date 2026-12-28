import * as THREE from 'three';
import { World, PEOPLE } from './world';
import { buildSpots, type Spot, type View } from './spots';
import { decodeEnv, Post } from './post';
import { G, patchChunks } from './shaders';
import { GL } from './glass';
import { texture } from './assets';
import { inHall, insideSolid, rayHall } from './occluders';
import { T_END } from '../case/clock';

export type Mode = 'orbit' | 'focus' | 'view';
export type Tier = 0 | 1 | 2 | 3;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), D = Math.PI / 180;
/** Frame-rate independent smoothing. */
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** Scroll position runs 0 to 1. The last stretch is slowed right down, so bullets crawl back into their barrels. */
const KN: [number, number][] = [[0, 0], [0.72, 45], [0.84, 47.4], [0.92, 47.985], [1, T_END]];
export const toTime = (s: number) => { s = clamp(s, 0, 1); for (let i = 1; i < KN.length; i++) if (s <= KN[i][0]) { const [a, b] = KN[i - 1], [c, d] = KN[i]; return b + ((s - a) / (c - a)) * (d - b); } return T_END; };
export const toScroll = (t: number) => { t = clamp(t, 0, T_END); for (let i = 1; i < KN.length; i++) if (t <= KN[i][1]) { const [a, b] = KN[i - 1], [c, d] = KN[i]; return a + ((t - b) / (d - b)) * (c - a); } return 1; };

/** How much of a person's own body, in metres from the eye, is left out of their own view. Hands and sleeves that come very close stay whole. */
const ownCut = (id: string, t: number) => id === 'walter' ? 0.42 : id === 'maya' && t > 45 ? 0.52
  : id === 'kit' || (id === 'theo' && t > 46) || (id === 'pell' && t > 44) || (id === 'wren' && t > 30) || (id === 'dom' && t > 14 && t < 38) ? 0.07 : 0.2;
export class Stage {
  r: THREE.WebGLRenderer; world = new World(); cam = new THREE.PerspectiveCamera(48, 1, 0.05, 60); post: Post; spots: Record<string, Spot> = {}; mode: Mode = 'orbit'; id: string | null = null;
  s = 1; sTo = 1; t = T_END; mx = 0; my = 0; private sx = 0; private sy = 0; dragX = 0; private dragS = 0; /** the visitor prefers up and down the other way round */ flip = false; /** where the pointer was when a drag began */ held = 0; /** the pointer rests on something: hold still so it is easy to click */ calm = false; private calmS = 0; tier: Tier = 3; auto = true; reduced = false; ready = false; paused = false; drift = 0;
  onTime?: (t: number) => void; onFrame?: (dt: number) => void; onEnd?: () => void; onTier?: (t: Tier) => void;
  private envRT!: THREE.WebGLRenderTarget; private pm!: THREE.Texture; private refl = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); private vcam = new THREE.PerspectiveCamera();
  private contact: THREE.WebGLRenderTarget[] = [0, 1].map(() => new THREE.WebGLRenderTarget(640, 576, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false })); private ccam = new THREE.OrthographicCamera(-10, 10, 10, -8, 0, 5); private cmat!: THREE.ShaderMaterial; private bmat!: THREE.ShaderMaterial; private bq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private bs = new THREE.Scene(); private bc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private pos = V(0.3, 1.9, 8.3); private quat = new THREE.Quaternion(); private fov = 48; private from: View = { p: V(), q: new THREE.Quaternion(), fov: 48 }; private blend = 1; private blendT = 1.5; private fyaw = 0; private fyawTo = 0; private focusP = V(); private focusD = 8; private ap = 0.4; private last = 0; private ft: number[] = []; private dirty = 4; private w = 1; private h = 1; private lastKey = '';
  constructor(public canvas: HTMLCanvasElement) {
    patchChunks(); this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); this.r.autoClear = true; this.r.toneMapping = THREE.NoToneMapping; this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.shadowMap.autoUpdate = false; this.r.info.autoReset = false; this.post = new Post(this.r);
  }
  async load() {
    const [env] = await Promise.all([texture('env.webp', { mip: false }), this.world.load()]); const r = this.r, sc = this.world.scene;
    this.envRT = decodeEnv(r, env); const pg = new THREE.PMREMGenerator(r); this.pm = pg.fromEquirectangular(this.envRT.texture).texture; sc.environment = this.pm; sc.environmentIntensity = 0.78; GL.env.value = this.envRT.texture; G.refl.value = this.refl.texture;
    this.setupContact(); this.spots = buildSpots(this.world); this.world.update(T_END); this.r.shadowMap.needsUpdate = true; this.ready = true; this.resize(); this.touch(); return this;
  }
  private setupContact() {
    this.ccam.position.set(0, -0.2, 0); this.ccam.matrixAutoUpdate = false; this.ccam.matrix.makeBasis(V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)).setPosition(0, -0.2, 0); this.ccam.updateMatrixWorld(true); this.ccam.layers.set(3);
    this.cmat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying float vH; void main(){\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 p=vec4(transformed,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\nvec4 w=modelMatrix*p; vH=w.y; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'varying float vH; void main(){ float h=max(vH,0.); gl_FragColor=vec4(exp(-h*9.),exp(-h*1.9),0.,1.); }' });
    this.bmat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; uniform vec2 d; varying vec2 u; void main(){ vec2 s=vec2(0.); float a=0.,b=0.; for(int i=-8;i<=8;i++){ float x=float(i); float g=exp(-x*x/22.); s.r+=texture2D(t,u+d*x*.42).r*g; s.g+=texture2D(t,u+d*x*2.1).g*g; a+=g; } gl_FragColor=vec4(s/a,0.,1.); }' });
    this.bq.frustumCulled = false; this.bs.add(this.bq); this.bq.material = this.bmat; G.contact.value = this.contact[0].texture;
  }
  private renderContact() {
    const r = this.r, sc = this.world.scene; const bg = r.getClearColor(new THREE.Color()).clone(), ba = r.getClearAlpha(); r.setClearColor(0x000000, 0); sc.overrideMaterial = this.cmat; r.setRenderTarget(this.contact[0]); r.clear(); r.render(sc, this.ccam); sc.overrideMaterial = null;
    for (const [a, b, x, y] of [[0, 1, 1, 0], [1, 0, 0, 1]] as const) { this.bmat.uniforms.t.value = this.contact[a].texture; this.bmat.uniforms.d.value.set(x / 640, y / 576); r.setRenderTarget(this.contact[b]); r.render(this.bs, this.bc); } r.setClearColor(bg, ba);
  }

  resize() { const p = this.canvas.parentElement ?? document.body; this.w = p.clientWidth || innerWidth; this.h = p.clientHeight || innerHeight; const cap = [0.62, 0.8, 1, 1.35][this.tier], dpr = Math.min(devicePixelRatio || 1, 2); let k = dpr * (this.tier === 3 ? 1 : cap); const px = this.w * this.h * k * k, max = [0.55e6, 0.95e6, 1.7e6, 2.9e6][this.tier]; if (px > max) k *= Math.sqrt(max / px); this.r.setPixelRatio(k); this.r.setSize(this.w, this.h, false); const W = Math.floor(this.w * k), H = Math.floor(this.h * k);
    this.post.size(W, H, this.tier === 0 ? 0 : this.tier === 1 ? 2 : 4); this.post.useAO = this.tier > 0; this.post.useDOF = this.tier > 1; this.post.useBloom = true; const rk = this.tier > 2 ? 0.5 : 0.4; this.refl.setSize(Math.floor(W * rk), Math.floor(H * rk)); G.reflOn.value = this.tier > 0 ? 1 : 0; GL.res.value.set(W, H); this.cam.aspect = this.w / this.h; this.touch(3); }
  setTier(t: Tier, manual = false) { if (manual) this.auto = false; if (t === this.tier) return; this.tier = t; const s = this.world.sun.shadow, m = t > 1 ? 4096 : 2048; if (s.mapSize.x !== m) { s.mapSize.set(m, m); s.map?.dispose(); (s as any).map = null; this.r.shadowMap.needsUpdate = true; } this.resize(); this.onTier?.(t); }
  /** seconds of robbery per real second while playing */ rate = 0;
  get settled() { return this.blend >= 1; }
  get speed() { return this.post.look.warp; }
  touch(n = 2) { this.dirty = Math.max(this.dirty, n); }

  // ---- moving about
  private cut(sec: number) { this.from.p.copy(this.pos); this.from.q.copy(this.quat); this.from.fov = this.fov; this.blend = this.reduced ? 1 : 0; this.blendT = sec; this.touch(); }
  orbit() { this.showHeads(null); this.mode = 'orbit'; this.id = null; this.cut(1.7); }
  focus(id: string) { if (!this.spots[id]) return; this.showHeads(null); const far = this.mode !== 'focus' || this.id !== id; this.mode = 'focus'; this.id = id; if (far) { this.fyaw = this.fyawTo = this.yawFor(id); this.dragX = 0; this.cut(1.5); } }
  view(id: string) { if (!this.spots[id]) return; this.mode = 'view'; this.id = id; this.dragX = 0; this.cut(1.4); this.headAt = this.reduced ? 0 : 0.72; }
  private headAt = 0;
  private showHeads(id: string | null) { for (const p of PEOPLE) this.world.actors[p].heads.forEach((h) => h.layers.mask = p === id ? 0 : (1 | 8)); }
  seek(t: number, now = false) { this.sTo = toScroll(t); if (now || this.reduced) { this.s = this.sTo; if (now && this.world.update(toTime(this.s))) { this.t = this.world.t; this.onTime?.(this.t); this.r.shadowMap.needsUpdate = this.contactDirty = true; } } this.touch(); }
  /** Choose the angle for the moment we are heading to, not the one we are leaving. */
  private yawFor(id: string) { const t = this.world.t, to = toTime(this.sTo); if (Math.abs(t - to) < 0.02) return this.pickYaw(id); this.world.update(to); this.t = this.world.t; const y = this.pickYaw(id); this.world.update(t); this.t = this.world.t; return y; }
  scrub(ds: number) { this.sTo = clamp(this.sTo + ds, 0, 1); this.touch(); }

  /** Find a clear angle to look at something from, starting with the one we would like. */
  private pickYaw(id: string, near?: number): number {
    const S = this.spots[id], p = S.at(this.t, V()); let want = near ?? S.yaw * D; if (near === undefined && Number.isNaN(S.yaw)) { const q = new THREE.Quaternion(); const o = S.person ? id : id === 'wphone' ? 'wren' : id === 'case' ? (this.t < 36.1 ? 'ines' : 'voss') : 'dom'; this.world.actors[o].look(q); const f = V(0, 0, 1).applyQuaternion(q); want = Math.atan2(f.x, f.z) + (id === 'duffel' ? Math.PI * 0.8 : id === 'shotgun' ? -1.15 : 0.45); if (id === 'maya') want = this.t > 47.4 ? -0.3 : 1.3; if (id === 'note' || id === 'wphone') { if (id === 'note') this.world.money.at(this.world.money.hero, this.t, V(), q); else q.copy(this.world.prop.wphone.quaternion); f.set(0, 0, 1).applyQuaternion(q); if (id === 'note' && f.dot(this.pos.clone().sub(p)) < 0) f.negate(); want = Math.atan2(f.x, f.z) + 0.25; } }
    let best = want, score = 1e9; for (let i = 0; i < 25; i++) { const y = want + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * 15) * D; const c = this.blocked(S, p, y) * 4 + Math.abs(y - want); if (c < score) { score = c; best = y; } } return best;
  }
  private place(S: Spot, p: THREE.Vector3, yaw: number, o: THREE.Vector3, el = 0) { const d = S.dist * (this.w < this.h ? 1.35 : 1), e = Math.atan(S.lift) + el; return o.set(p.x + Math.sin(yaw) * Math.cos(e) * d, p.y + Math.sin(e) * d, p.z + Math.cos(yaw) * Math.cos(e) * d); }
  private blocked(S: Spot, p: THREE.Vector3, yaw: number): number { const c = this.place(S, p, yaw, V()); if (!inHall(c, 0.12) || insideSolid(c, 0.08)) return 3; const d = p.clone().sub(c), L = d.length(); d.divideScalar(L); let s = rayHall(c, d) < L - Math.max(0.12, S.r) ? 2 : 0; for (const id of PEOPLE) { if (id === S.id) continue; const own = (S.id === 'case' && id === 'voss') || (S.id === 'duffel' && id === 'dom') || (S.id === 'shotgun' && id === 'dom') || (S.id === 'pistol' && id === 'ines') || (S.id === 'casing' && id === 'ines') || (S.id === 'revolver' && id === 'pell') || (S.id === 'wphone' && id === 'wren') || (S.id === 'phone' && id === 'voss'); let n = 0; for (const [a, b, r] of this.capsules(id)) { if (ptSeg(c, a, b) < r + 0.14) { s += 2; break; } if (own && ptSeg(p, a, b) < r + 0.10) continue; if (segSeg(c, p, a, b) < r + (own ? 0.02 : 0.05)) n++; } s += own ? Math.min(1.5, n * 0.6) : n ? 1.2 : 0; if (!own) { const h = this.world.actors[id].head.getWorldPosition(V()).sub(c), k = h.dot(d); if (k > 0.05 && k < L * 0.82 && h.addScaledVector(d, -k).length() < k * 0.62 + 0.28) s += 0.32; } } { const z = -2.78, u = (z - c.z) / (p.z - c.z || 1e-6); if (u > 0 && u < 1) { const x = c.x + (p.x - c.x) * u, y = c.y + (p.y - c.y) * u; if (x > -7.15 && x < (this.t < 47.45 ? -0.95 : -3.05) && y > 1.08 && y < 2.3) s += 0.9; } } return s; }

  // ---- picking
  private cap = new Map<string, [THREE.Vector3, THREE.Vector3, number][]>(); private capT = NaN;
  capsules(id: string) {
    if (this.capT !== this.t) { this.cap.clear(); this.capT = this.t; } let c = this.cap.get(id); if (c) return c; const A = this.world.actors[id], g = (n: string) => { const o = A.root.getObjectByName('Bip01_' + n); return o ? o.getWorldPosition(V()) : V(); };
    const hd = g('Head'), ne = g('Neck'), pe = g('Pelvis'); const top = hd.clone().add(hd.clone().sub(ne).normalize().multiplyScalar(0.12)); c = [[hd, top, 0.115], [ne, g('Spine1'), 0.17], [g('Spine1'), pe, 0.165]]; for (const s of ['L', 'R']) { c.push([g(s + '_Thigh'), g(s + '_Calf'), 0.095], [g(s + '_Calf'), g(s + '_Foot'), 0.07], [g(s + '_UpperArm'), g(s + '_Forearm'), 0.062], [g(s + '_Forearm'), g(s + '_Hand'), 0.05], [g(s + '_Hand'), g(s + '_Hand'), 0.075], [g(s + '_Foot'), g(s + '_Toe0'), 0.06]); } this.cap.set(id, c); return c;
  }
  private vis(id: string) { const P = this.world.prop, t = this.t; switch (id) { case 'phone': return t >= 13.75; case 'pistol': return P.pistol.visible; case 'casing': return P.casing.visible; case 'bullet9': return this.world.shot9.flying; case 'bullet38': return this.world.shot38.flying; case 'note': return t > 47.2; case 'shard': return t > 47.45; case 'case': return t > 29.2; default: return true; } }
  present(id: string) { return this.vis(id); }
  /** What is under this point of the screen? Small things get a little help, and nothing is picked through a wall. */
  pick(px: number, py: number): string | null {
    const nd = V((px / this.w) * 2 - 1, -(py / this.h) * 2 + 1, 0.5).unproject(this.cam), o = this.cam.getWorldPosition(V()), d = nd.sub(o).normalize(); const wall = rayHall(o, d), pxAng = (this.cam.fov * D) / this.h; let best: string | null = null, bs = 1e9; const p = V();
    for (const id of Object.keys(this.spots)) {
      const S = this.spots[id]; if (!this.vis(id) || (this.mode === 'view' && id === this.id)) continue;
      if (S.person) { let hit = 1e9; for (const [a, b, r] of this.capsules(id)) { const k = rayCapsule(o, d, a, b, r); if (k < hit) hit = k; } if (hit < 1e8 && hit < wall + 0.25 && hit < bs) { bs = hit; best = id; } continue; }
      S.at(this.t, p); const k = p.clone().sub(o).dot(d); if (k < 0.05) continue; const miss = p.clone().addScaledVector(d, -k).distanceTo(o); const big = id === 'vault' || id === 'lane' || id === 'clock', tol = Math.max(S.r, big ? 0 : Math.min(0.30, k * pxAng * 15)); if (miss > tol) continue; if (k - S.r - 0.15 > wall && !(id === 'alarm' || id === 'lane' || id === 'vault' || id === 'clock' || id === 'keypad' || id === 'camera' || id === 'box117')) continue;
      if ((id === 'clock' || id === 'lane' || id === 'camera' || id === 'vault' || id === 'keypad' || id === 'box117' || id === 'alarm') && k - S.r - 0.4 > wall) continue;
      const score = big ? 500 + k : k - (S.r > 0.16 ? 0.05 : 0.75) + (miss / tol) * 0.35; if (score < bs) { bs = score; best = id; }
    }
    // the dye cloud belongs to the bag it came out of
    if (!best && this.world.dye.mesh.visible && this.id !== 'duffel') { const c = this.world.dye, k = p.copy(c.mid).sub(o).dot(d); if (k > 0.3 && k < wall && p.copy(c.mid).addScaledVector(d, -k).distanceTo(o) < c.size * 0.72) best = 'duffel'; }
    return best;
  }
  /** Screen position of an entity, and whether it can be seen from here. */
  project(id: string, out: { x: number; y: number; on: boolean; d: number }) { const p = this.spots[id].at(this.t, V()); const o = this.cam.position, d = p.clone().sub(o), L = d.length(); d.divideScalar(L); const n = p.clone().project(this.cam); out.x = (n.x * 0.5 + 0.5) * this.w; out.y = (-n.y * 0.5 + 0.5) * this.h; out.d = L; out.on = this.vis(id) && n.z < 1 && Math.abs(n.x) < 1 && Math.abs(n.y) < 1 && rayHall(o, d) > L - Math.max(0.3, this.spots[id].r + 0.1); return out; }

  /** Where the words about the dye go: just over the cloud. */
  dyeSpot(out: { x: number; y: number; on: boolean; d: number }) { const c = this.world.dye, o = this.cam.position, p = c.mid.clone(); p.y += c.size * 0.95; const d = p.clone().sub(o), L = d.length(); d.divideScalar(L); const n = p.project(this.cam); out.x = (n.x * 0.5 + 0.5) * this.w; out.y = (-n.y * 0.5 + 0.5) * this.h; out.d = L; out.on = c.mesh.visible && this.t > 47.6 && n.z < 1 && Math.abs(n.x) < 0.9 && Math.abs(n.y) < 0.95 && rayHall(o, d) > L - 0.5; return out; }

  // ---- per frame
  /** Sideways reach of the pointer in each mode, in degrees. */
  private reach() { return this.mode === 'orbit' ? 56 : this.mode === 'focus' ? 26 : (this.spots[this.id!]?.look ?? [60, 35])[0]; }
  /** Point the view with the mouse. x and y run from -1 to 1, y is -1 at the top of the window. */
  aim(x: number, y: number) { this.mx = soft(x); this.my = soft(y); this.touch(); }
  /** The hand lets go after a drag: carry on from here without a jump. */
  aimAfterDrag(x: number, y: number) { const m = soft(x), d = m - this.mx; this.dragX -= d * this.reach(); this.dragS -= d * this.reach(); this.sx += d; this.mx = m; this.my = soft(y); this.touch(); }
  private target(o: View, dt: number) {
    // One rule everywhere: pointer up shows what is higher, pointer down shows what is lower.
    const sx = this.sx, up = this.sy * (this.flip ? 1 : -1); o.near = 0.05;
    if (this.mode === 'orbit') { const az = (sx * 56 + this.dragS) * D + 0.10 + Math.sin(this.drift * 0.11) * 0.012, wide = this.w / this.h, tgt = V(-0.25, 1.32 - this.low * 1.05 + Math.sin(this.drift * 0.17) * 0.012, 0.35); const el = 9 * D, R = clamp(8.0 * Math.max(1, 1.35 / Math.max(0.6, wide)), 7, 9.6); o.p.set(tgt.x + Math.sin(az) * Math.cos(el) * R, Math.max(0.35, tgt.y + Math.sin(el) * R), tgt.z + Math.cos(az) * Math.cos(el) * R); o.p.x = clamp(o.p.x, -9.0, 9.0); o.p.z = clamp(o.p.z, -6, 9.0); o.p.y += up * 0.42; tgt.y += up * (up > 0 ? 2.0 : 1.6); m4.lookAt(o.p, tgt, UP); o.q.setFromRotationMatrix(m4); o.fov = wide > 1.2 ? 46 : 60; this.focusTo(R - 1.1, 0.75); this.fillTo = 0.07; this.meterTo = 0; return; }
    const S = this.spots[this.id!];
    if (this.mode === 'focus') { S.at(this.t, this.focusP); if (this.blocked(S, this.focusP, this.fyawTo) >= 2) this.fyawTo = this.pickYaw(this.id!, this.fyawTo); this.fyaw = damp(this.fyaw, this.fyawTo, 5, dt); this.place(S, this.focusP, this.fyaw + (sx * 26 + this.dragS) * D, o.p); const rise = up * o.p.distanceTo(this.focusP) * Math.tan((S.fov ?? 40) * D / 2); o.p.y += rise * 0.22; if (o.p.y < 0.12) o.p.y = 0.12; if (insideSolid(o.p, 0.04)) this.place(S, this.focusP, this.fyaw, o.p); const d = o.p.distanceTo(this.focusP); this.tgtD = this.id === 'note' || this.id === 'shard' ? d * 0.6 : d; o.fov = S.fov ?? 40; m4.lookAt(o.p, a1.copy(this.focusP).setY(this.focusP.y + rise * 0.62), UP); o.q.setFromRotationMatrix(m4); o.near = Math.min(0.05, d * 0.1); this.focusTo(d, S.person ? 0.46 : 0.42 * Math.min(1, d * 0.9 + 0.1)); this.fillTo = S.fill ?? (S.person ? 0.34 : 0.24); this.meterTo = S.person ? 0.62 : 0.5; return; }
    S.view(this.t, o); const L = S.look ?? [60, 35]; q3.setFromEuler(eu.set(clamp(up * L[1], -75, 75) * D, 0, 0)); eu.setFromQuaternion(o.q, 'YXZ'); const lvl = q4.setFromEuler(eu.set(eu.x, eu.y, S.person ? eu.z * 0.08 : eu.z * 0.15, 'YXZ')); o.q.copy(qY(lvl, -(sx * L[0] + this.dragS) * D)).multiply(q3); this.id === 'bullet9' || this.id === 'bullet38' ? this.focusTo(0.9, 0.08) : S.person ? this.focusTo(1.3, 0.035) : this.id === 'phone' || this.id === 'wphone' ? this.focusTo(0.5, 0.03) : this.focusTo(1.5, 0.04); this.fillTo = S.person ? 0.12 : 0.10; this.meterTo = 0;
  }
  /** Slides the picture sideways, like a shift lens, so a close-up sits beside the panel and not under it. */
  shift: [number, number] = [0, 0]; private lens = [0, 0]; /** 0 to 1: lift the picture to leave room for the title */ lower = 0; private low = 0; private tgtD = 1;
  private fTo = 7; private aTo = 1; private focusTo(d: number, a: number) { this.fTo = Math.max(0.12, d); this.aTo = a; }
  /** a close-up brings its own soft light, and is exposed for its subject and not for the windows behind it */ private fillTo = 0; private fill = 0; private meterTo = 0;
  private tgtV: View = { p: V(), q: new THREE.Quaternion(), fov: 48 };
  step(dt: number): boolean {
    const s0 = this.s; if (this.rate) { const n = Math.min(T_END, this.world.t + dt * this.rate); this.s = this.sTo = toScroll(n); if (n >= T_END) { this.rate = 0; this.onEnd?.(); } } this.s = Math.abs(this.s - this.sTo) < 1e-6 ? this.sTo : damp(this.s, this.sTo, this.reduced ? 40 : 7.5, dt); const t = toTime(this.s), moved = this.world.update(t); this.t = this.world.t; if (moved) { this.onTime?.(this.t); this.r.shadowMap.needsUpdate = true; this.contactDirty = true; }
    this.calmS = damp(this.calmS, this.calm ? 1 : 0, 8, dt); const kq = this.reduced ? 30 : 3.6 - 3.0 * this.calmS; this.sx = damp(this.sx, this.mx, kq, dt); this.sy = damp(this.sy, this.my, kq, dt); this.dragS = damp(this.dragS, this.dragX, 6, dt); this.low = damp(this.low, this.lower, 2.2, dt); if (!this.reduced) this.drift += dt;
    const o = this.tgtV; this.target(o, dt); if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / this.blendT); const u = this.blend, e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; this.pos.lerpVectors(this.from.p, o.p, e); const lift = Math.sin(Math.PI * e) * Math.min(0.5, this.from.p.distanceTo(o.p) * 0.07); this.pos.y += lift; this.quat.slerpQuaternions(this.from.q, o.q, e); this.fov = this.from.fov + (o.fov - this.from.fov) * e; if (this.mode === 'view' && this.blend >= this.headAt) this.showHeads(this.spots[this.id!].person ? this.id : null); } else { this.pos.copy(o.p); this.quat.copy(o.q); this.fov = o.fov; if (this.mode === 'view') this.showHeads(this.spots[this.id!].person ? this.id : null); }
    const c = this.cam; c.position.copy(this.pos); c.quaternion.copy(this.quat); c.fov = this.fov; c.near = this.blend < 1 ? 0.05 : o.near ?? 0.05; c.updateProjectionMatrix(); { const on = this.mode === 'focus' ? 1 : 0, k = this.reduced ? 40 : 4; this.lens[0] = damp(this.lens[0], this.shift[0] * on, k, dt); this.lens[1] = damp(this.lens[1], this.shift[1] * on, k, dt); c.projectionMatrix.elements[8] += this.lens[0]; c.projectionMatrix.elements[9] += this.lens[1]; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); } c.updateMatrixWorld(); this.focusD = damp(this.focusD, this.fTo, 5, dt); this.ap = damp(this.ap, this.aTo, 5, dt);
    G.cut.value = this.mode === 'focus' && this.blend > 0.4 ? Math.max(0, this.tgtD - (this.spots[this.id!].person ? 0.24 : 0.10)) * Math.min(1, (this.blend - 0.4) * 2) : 0;
    G.own.value = this.mode === 'view' && this.blend > 0.7 && this.spots[this.id!].person ? ownCut(this.id!, this.t) : 0;
    { const px = Math.abs(1 / Math.max(0.1, this.focusD) - 1 / (this.focusD + 4)) * this.ap * 15; GL.soft.value = this.post.useDOF ? Math.max(0, Math.log2(Math.max(1, px)) * 1.15) : 0; }
    { const u = this.world.dye.mat.uniforms.uThin; u.value = damp(u.value, this.mode === 'focus' && (this.id === 'dom' || this.id === 'shotgun') ? 0.16 : 1, 4, dt); }
    this.fill = damp(this.fill, this.fillTo, this.reduced ? 40 : 3, dt); G.fill.value.set(1, 0.94, 0.86).multiplyScalar(this.fill); this.post.meter.z = damp(this.post.meter.z, this.meterTo, this.reduced ? 40 : 3, dt); if (this.mode === 'focus') { a2.copy(this.focusP).project(this.cam); this.post.meter.x = clamp(a2.x * 0.5 + 0.5, 0.1, 0.9); this.post.meter.y = clamp(a2.y * 0.5 + 0.5, 0.1, 0.9); }
    this.detail(dt); const L = this.post.look; L.focus = this.focusD; L.aperture = this.ap; L.cctv = this.mode === 'view' && this.id === 'camera' && this.blend > 0.86 ? 1 : 0; L.warp = this.reduced ? 0 : damp(L.warp, clamp(Math.abs(this.s - s0) / Math.max(dt, 1e-3) * 2.2, 0, 1), 9, dt); const key = [...c.position.toArray(), ...c.quaternion.toArray(), ...this.lens, c.fov, this.t, this.focusD, this.ap, L.warp, this.world.dye.mat.uniforms.uThin.value].map((x) => x.toFixed(4)).join(); const ch = key !== this.lastKey; this.lastKey = key; return ch;
  }
  private contactDirty = true;
  /** The rounder models are worked out one person at a time after the start, and used for whoever is near. */
  private fine: string[] = []; private queue: string[] = [...PEOPLE]; private rest = 0;
  prepareAll() { while (this.queue.length) this.world.actors[this.queue.shift()!].prepare(); }
  private detail(dt: number) {
    if (this.tier > 0 && this.queue.length && !this.paused && (this.rest -= dt) <= 0 && (this.blend >= 1 || this.queue.length === PEOPLE.length)) { this.rest = 0.12; const near = this.id && this.queue.includes(this.id) ? this.id : this.queue[0]; this.queue.splice(this.queue.indexOf(near), 1); this.world.actors[near].prepare(); this.touch(); }
    const R = [0, 2.6, 4, 6][this.tier]; this.fine.length = 0; for (const id of PEOPLE) { const A = this.world.actors[id]; A.head.getWorldPosition(a2); const on = this.tier > 0 && (a2.distanceTo(this.cam.position) < R || (this.id === id && this.mode !== 'orbit')); if (on) this.fine.push(id); A.detail(on); }
  }
  render() {
    const r = this.r, sc = this.world.scene, c = this.cam; r.info.reset(); if (this.contactDirty) { this.renderContact(); this.contactDirty = false; }
    c.layers.set(0); if (this.tier > 0) this.mirror(); r.setRenderTarget(this.post.main); r.clear(); r.render(sc, c); this.post.copyGrab(); GL.grab.value = this.post.grab.texture; r.autoClear = false; r.setRenderTarget(this.post.main); c.layers.set(1); r.render(sc, c); r.autoClear = true;
    const sm = this.world.smoke; this.post.finish(c, (rt) => { const n = sm.sort(c); sm.mesh.visible = n > 0; const dy = this.world.dye, y = dy.mat.uniforms; if (!n && !dy.mesh.visible) return; y.uDepth.value = this.post.main.depthTexture; y.uRes.value.set(rt.width, rt.height); y.uInvP.value.copy(c.projectionMatrixInverse); y.uInvV.value.copy(c.matrixWorld); y.uSteps.value = [12, 18, 28, 34][this.tier]; const u = sm.mat.uniforms; u.uDepth.value = this.post.main.depthTexture; u.uRes.value.set(rt.width, rt.height); u.uNear.value = c.near; u.uFar.value = c.far; u.uSunV.value.set(-0.92, 0.385, 0.075).transformDirection(c.matrixWorldInverse); u.uUpV.value.set(0, 1, 0).transformDirection(c.matrixWorldInverse); r.autoClear = false; r.setRenderTarget(rt); c.layers.set(2); r.render(sc, c); r.autoClear = true; }, null); c.layers.set(0);
  }
  private mirror() { // the polished floor shows a true mirror image of the room
    const c = this.cam, v = this.vcam, f = this.world.floor; const e = c.matrixWorld.elements; v.projectionMatrix.copy(c.projectionMatrix); v.projectionMatrix.elements[8] *= -1; v.near = c.near; v.far = c.far; const pos = V(e[12], -e[13], e[14]); if (e[13] < 0.02) return; const look = V(0, 0, -1).applyQuaternion(c.quaternion).add(c.position); look.y = -look.y; const up = V(0, 1, 0).applyQuaternion(c.quaternion); up.y = -up.y; v.position.copy(pos); v.up.copy(up); v.lookAt(look); v.updateMatrixWorld(true); 
    G.reflM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const plane = new THREE.Plane(V(0, 1, 0), 0).applyMatrix4(v.matrixWorldInverse), cp = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), pm = v.projectionMatrix, q = new THREE.Vector4((Math.sign(cp.x) + pm.elements[8]) / pm.elements[0], (Math.sign(cp.y) + pm.elements[9]) / pm.elements[5], -1, (1 + pm.elements[10]) / pm.elements[14]); cp.multiplyScalar(2 / cp.dot(q)); pm.elements[2] = cp.x; pm.elements[6] = cp.y; pm.elements[10] = cp.z + 1 - 0.002; pm.elements[14] = cp.w; v.projectionMatrixInverse.copy(pm).invert();
    f.visible = false; for (const id of PEOPLE) this.world.actors[id].detail(false); const on = G.reflOn.value; G.reflOn.value = 0; const su = this.r.shadowMap.needsUpdate; this.r.setRenderTarget(this.refl); this.r.clear(); this.r.render(this.world.scene, v); void su; f.visible = true; G.reflOn.value = on; for (const id of this.fine) this.world.actors[id].detail(true);
  }
  start() { this.last = performance.now(); const loop = (n: number) => { requestAnimationFrame(loop); if (this.paused || document.hidden || !this.ready) { this.last = n; return; } const raw = (n - this.last) / 1000; this.last = n; const dt = Math.min(raw, 0.1); const ch = this.step(dt); if (ch || this.dirty > 0) { if (this.dirty > 0) this.dirty--; this.render(); this.govern(raw); } this.onFrame?.(dt); }; requestAnimationFrame(loop); }
  /** Watch the frame rate and trade detail for smoothness when a computer needs it. Slow frames while things are still being
   *  prepared say nothing about the computer, one slow spell is not enough to step down, and a level lost can be won back once. */
  private slow = 0; private quick = 0; private settle = 0; private lost = [0, 0, 0, 0]; /** the best level to try */ top: Tier = 3;
  private govern(dt: number) {
    if (!this.auto) return; if (this.queue.length && this.tier > 0) this.settle = 1.5; if (this.settle > 0 || dt > 0.3) { this.settle -= Math.min(dt, 0.1); this.ft = []; return; }
    this.ft.push(dt); if (this.ft.length < 40) return; const med = [...this.ft].sort((x, y) => x - y)[20]; this.ft = [];
    this.slow = med > 1 / 33 ? this.slow + (med > 1 / 18 ? 2 : 1) : 0; this.quick = med < 1 / 50 ? this.quick + 1 : 0;
    if (this.slow >= 2 && this.tier > 0) { this.lost[this.tier]++; this.setTier((this.tier - 1) as Tier); this.slow = this.quick = 0; this.settle = 1; }
    else if (this.quick >= 5 && this.tier < this.top && this.lost[this.tier + 1] < 2) { this.setTier((this.tier + 1) as Tier); this.slow = this.quick = 0; this.settle = 1; }
  }
  /** Test hook: jump to a state and draw one finished frame. */
  still(o: { t?: number; mode?: Mode; id?: string; mx?: number; my?: number }) { this.reduced = true; this.prepareAll(); if (o.t !== undefined) { this.sTo = this.s = toScroll(o.t); this.step(0.001); } this.mx = o.mx ?? 0; this.my = o.my ?? 0; if (o.mode === 'focus') { this.mode = 'orbit'; this.focus(o.id!); } else if (o.mode === 'view') this.view(o.id!); else if (o.mode === 'orbit') this.orbit(); for (let i = 0; i < 40; i++) this.step(0.1); this.render(); this.onFrame?.(0.001); }
}
/** Quiet in the middle of the window, stronger toward the edges. */
const soft = (v: number) => { const a = Math.min(1, Math.max(0, (Math.abs(v) - 0.05) / 0.95)); return Math.sign(v) * (0.45 * a + 0.55 * a * a * (1.5 - 0.5 * a)); };
const a1 = V(), a2 = V(), m4 = new THREE.Matrix4(), UP = V(0, 1, 0), q3 = new THREE.Quaternion(), q4 = new THREE.Quaternion(), q5 = new THREE.Quaternion(), eu = new THREE.Euler();
const qY = (q: THREE.Quaternion, y: number) => q5.setFromAxisAngle(UP, y).multiply(q);
function rayCapsule(o: THREE.Vector3, d: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, r: number) { const ba = b.clone().sub(a), oa = o.clone().sub(a), bb = ba.dot(ba), bd = ba.dot(d), ob = ba.dot(oa), rd = d.dot(oa), oo = oa.dot(oa); let A = bb - bd * bd, B = bb * rd - ob * bd, C = bb * oo - ob * ob - r * r * bb, h = B * B - A * C; if (bb > 1e-8 && A > 1e-9 && h >= 0) { const t = (-B - Math.sqrt(h)) / A, y = ob + t * bd; if (y > 0 && y < bb && t > 0) return t; } let best = 1e9; for (const c of [a, b]) { const oc = o.clone().sub(c), k = d.dot(oc), q = k * k - (oc.dot(oc) - r * r); if (q >= 0) { const t = -k - Math.sqrt(q); if (t > 0 && t < best) best = t; } } return best; }
const ptSeg = (p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) => { const ab = b.clone().sub(a), t = clamp(p.clone().sub(a).dot(ab) / Math.max(1e-9, ab.dot(ab)), 0, 1); return p.distanceTo(a.clone().addScaledVector(ab, t)); };
function segSeg(p1: THREE.Vector3, q1: THREE.Vector3, p2: THREE.Vector3, q22: THREE.Vector3) { const d1 = q1.clone().sub(p1), d2 = q22.clone().sub(p2), r = p1.clone().sub(p2), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r), c = d1.dot(r); let s = 0, t = 0; if (e < 1e-9) { s = clamp(-c / a, 0, 1); } else { const b = d1.dot(d2), dn = a * e - b * b; s = dn > 1e-9 ? clamp((b * f - c * e) / dn, 0, 1) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); } } return p1.clone().addScaledVector(d1, s).distanceTo(p2.clone().addScaledVector(d2, t)); }
