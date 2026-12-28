import * as THREE from 'three';
import { bytes, glb, texture } from './assets';
import { Performance } from './timeline';
import { Actor } from './actor';
import { loadHall } from './hall';
import { G, SUN } from './shaders';
import { glassMaterial, pane, Shatter } from './glass';
import { Coffee, Dye, ease, Money, Shot, Smoke } from './fx';
import * as CV from './canvases';
import { T_END } from '../case/clock';

export const PEOPLE = ['voss', 'ines', 'dom', 'theo', 'wren', 'pell', 'maya', 'leo', 'walter', 'grace', 'marcus', 'arjun', 'nina', 'helen', 'kit', 'samuel'] as const;
/** The people who are down on the floor or on their knees. */
export const LOW = new Set(['leo', 'pell', 'walter', 'grace', 'marcus', 'arjun', 'helen', 'kit']);
export const T_9MM = 47.9903, T_38 = 47.9915, T_DYE = 47.15, T_GLASS = 47.45, T_CUP = 47.5;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TRAY = V(1.72, 1.08, -2.74), CUP0 = V(-3.12, 1.0, 2.62), SAU = V(-3.12, 1.004, 2.62);
const v1 = V(), q1 = new THREE.Quaternion();

export class World {
  scene = new THREE.Scene(); perf!: Performance; actors: Record<string, Actor> = {}; prop: Record<string, THREE.Group> = {}; floor!: THREE.Mesh; solid: THREE.Mesh[] = [];
  sun = new THREE.DirectionalLight(0xffe6bd, 11); policeL = new THREE.PointLight(0x2a5cff, 0, 15, 1.4); vaultL = new THREE.PointLight(0xffd29a, 1.6, 5, 1.6);
  shatter!: Shatter; money!: Money; smoke!: Smoke; dye!: Dye; shot9!: Shot; shot38!: Shot; blast!: Shot; coffee!: Coffee; t = NaN; note = new THREE.Group();
  private bag!: THREE.Mesh; private screens: Record<string, THREE.Texture> = {}; private phoneMat!: THREE.MeshStandardMaterial; private wMat!: THREE.MeshStandardMaterial; private wTimer = -1; private padMat!: THREE.MeshStandardMaterial; private straps!: THREE.InstancedMesh; private hands: THREE.Object3D[] = [];

  async load() {
    const s = this.scene; const files = new Set<string>(await fetchList());
    const [perf, hall, props, puff] = await Promise.all([Performance.load(), loadHall(), glb('props.glb'), texture('puff.webp')]);
    this.perf = perf; perf.seek(T_END); this.floor = hall.floor; this.solid = hall.solid; s.add(hall.root);
    await Promise.all(PEOPLE.map(async (id) => { const a = await new Actor(id).load(perf, files); this.actors[id] = a; s.add(a.root); a.root.traverse((o) => o.layers.enable(3)); }));
    this.buildProps(props.scene); this.lights();
    // gunshots: read muzzle positions straight from the performance at the instant of firing
    const at = (name: string, t: number, local: THREE.Vector3) => { perf.seek(t); const p = V(), q = new THREE.Quaternion(); perf.prop(name, p, q); const d = V(0, 0, 1).applyQuaternion(q); return { p: local.clone().applyQuaternion(q).add(p), d }; };
    const toward = (a: { p: THREE.Vector3; d: THREE.Vector3 }, target: THREE.Vector3) => target.clone().sub(a.p).normalize();
    const g9 = at('pistol', T_9MM, V(0, 0.053, 0.138)), g38 = at('revolver', T_38, V(0, 0.05, 0.131)), gs = at('shotgun', T_GLASS, V(0, 0.052, 0.71));
    perf.seek(47.99); this.actors.voss.update(perf); this.actors.dom.update(perf); const back = this.actors.voss.chest.getWorldPosition(V()), dchest = this.actors.dom.chest.getWorldPosition(V());
    const d9 = toward(g9, back.clone().add(V(0.0, 0.02, 0))), d38 = toward(g38, dchest.clone().add(V(-0.02, 0.05, 0.02)));
    (window as any).__aim = { nine: +(g9.d.angleTo(d9) * 57.3).toFixed(1), thirtyEight: +(g38.d.angleTo(d38) * 57.3).toFixed(1), shotgun: [gs.p.toArray().map((x) => +x.toFixed(2)), gs.d.toArray().map((x) => +x.toFixed(2))], back: back.toArray() };
    const b9 = this.clone(props.scene, 'bullet9'), b38 = this.clone(props.scene, 'bullet38'); b9.scale.setScalar(2.1); b38.scale.setScalar(2.1);
    this.shot9 = new Shot(T_9MM, g9.p, d9, 300, b9, 0.36, 0.05); this.shot38 = new Shot(T_38, g38.p, d38, 265, b38, 0.40, 0.05); this.blast = new Shot(T_GLASS, gs.p, gs.d, 0, null, 0.75, 0.02);
    for (const k of [this.shot9, this.shot38, this.blast]) { s.add(k.flash, k.light); if (k.bullet) s.add(k.bullet); if (k.wake) s.add(k.wake); }
    // glass on the counter; the third pane takes the shotgun blast
    const gm = glassMaterial(); s.add(pane(-7.1, -5.15, 1.1, 2.25, -2.78, gm), pane(-5.05, -3.1, 1.1, 2.25, -2.78, gm));
    const k = (-2.78 - gs.p.z) / gs.d.z, hit = gs.p.clone().addScaledVector(gs.d, k > 0 && k < 9 ? k : 3); this.shatter = new Shatter(-3.0, -1.0, 1.1, 2.25, -2.78, T_GLASS, hit, gs.d); s.add(this.shatter.mesh, this.shatter.intact, this.shatter.dust);
    // money and smoke start wherever the bag is when the dye pack goes off
    const bagAt = (t: number) => { perf.seek(Math.min(T_END, t)); const p = V(); perf.prop('duffel', p, q1); return p; }; const nt = CV.toTexture(CV.banknote());
    this.money = new Money(nt, bagAt, { t: T_GLASS, p: hit }); s.add(this.money.mesh); this.money.mesh.layers.enable(3);
    this.dye = new Dye(bagAt); s.add(this.dye.mesh); this.smoke = new Smoke(puff, [{ t: T_9MM, p: g9.p, d: d9, n: 9, s: 28 }, { t: T_38, p: g38.p, d: d38, n: 10, s: 30 }, { t: T_GLASS, p: gs.p, d: gs.d, n: 26, s: 13 }]); s.add(this.smoke.mesh);
    this.coffee = new Coffee(T_CUP, (t) => this.cup(t, V(), q1)); s.add(this.coffee.mesh);
    this.update(T_END); this.money.pickHero(V(0.5, 1.75, 0.9)); return this;
  }

  private clone(src: THREE.Object3D, name: string) { const g = new THREE.Group(); const o = src.getObjectByName(name); if (!o) throw new Error('missing prop ' + name); g.add(o); g.name = name; g.traverse((m) => { if ((m as THREE.Mesh).isMesh) { const M = m as THREE.Mesh; M.castShadow = M.receiveShadow = true; M.layers.enable(3); this.tune(M); } }); return g; }
  private tune(m: THREE.Mesh) { const a = m.material as THREE.MeshStandardMaterial; if (a.name === 'noteedge' || a.name === 'paper') a.roughness = 0.9; a.envMapIntensity = 1; if (/^(vaultsteel|vaultbrass|boxdoor)$/.test(a.name)) machined(a); }

  private buildProps(src: THREE.Object3D) {
    const s = this.scene, P = this.prop; const mk = (key: string, name = key) => (P[key] = this.clone(src, name)); const put = (key: string, p: THREE.Vector3, ry = 0) => { P[key].position.copy(p); P[key].rotation.y = ry; };
    const copy = (key: string, n: number) => Array.from({ length: n }, () => P[key].clone(true));
    for (const k of ['pistol', 'revolver', 'shotgun', 'phone', 'wphone', 'case', 'strap']) s.add(mk(k)); mk('dyepack'); P.pack1 = P.dyepack; s.add(P.pack1); [P.pack2, P.pack3] = copy('dyepack', 2); s.add(P.pack2, P.pack3);
    const duf = new THREE.Group(); for (const k of ['duffel_straps', 'duffel_bag', 'duffel_inside']) duf.add(mk(k)); P.duffel = duf; s.add(duf); duf.traverse((o) => { if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).morphTargetInfluences) this.bag = o as THREE.Mesh; });
    for (const k of ['tray', 'camera', 'keypad', 'alarm', 'cup', 'saucer', 'box117_door', 'box117_inner', 'vaultdoor', 'hand_h', 'hand_m', 'hand_s', 'monitor', 'kbd']) s.add(mk(k)); mk('casing'); s.add(P.casing); P.casing.scale.setScalar(1.5);
    put('tray', TRAY); put('saucer', SAU); P.camera.position.set(9.28, 4.6, 4.4); P.camera.lookAt(-1.2, 1.1, -1.0); put('keypad', V(4.46, 1.38, -7.2)); put('alarm', V(-2.43, 0.90, -3.318)); P.alarm.rotation.x = Math.PI / 2; put('box117_door', V(6.2, 1.43, -10.675)); put('box117_inner', V(6.2, 1.43, -10.68));
    P.camera.traverse((o) => o.layers.disable(3));
    [-6.1, -4.1, -2.75].forEach((x, i) => { const m = i ? P.monitor.clone(true) : P.monitor, k = i ? P.kbd.clone(true) : P.kbd; m.position.set(x, 1.08, -3.02); m.rotation.y = Math.PI + (i === 2 ? 0.25 : 0); k.position.set(x + (i === 2 ? 0.05 : 0.02), 1.08, -3.24); s.add(m, k); });
    const screen = (root: THREE.Object3D, tex: THREE.Texture, glow = 1.1) => { let out!: THREE.MeshStandardMaterial; root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).name === 'screen') { out = new THREE.MeshPhysicalMaterial({ name: 'screen', color: 0x050505, roughness: 0.2, specularIntensity: 0.22, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: glow }); m.material = out; } }); return out; };
    const tx = (c: HTMLCanvasElement) => { const t = CV.toTexture(c); return t; };
    this.screens = { typing: tx(CV.burnerScreen('typing')), sent: tx(CV.burnerScreen('sent')), reply: tx(CV.burnerScreen('reply')), locked: tx(CV.keypadScreen(false)), open: tx(CV.keypadScreen(true)) };
    this.phoneMat = screen(P.phone, this.screens.sent); this.wMat = screen(P.wphone, tx(CV.timerScreen(102))); P.keypad.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).name === 'screen') planar(m); }); this.padMat = screen(P.keypad, this.screens.open, 0.9); const teller = tx(CV.tellerScreen()); s.children.filter((o) => o.name === 'monitor').forEach((m) => screen(m, teller, 0.7));
    P.case.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).name === 'paperplan') m.material = decal(tx(CV.docket())); });
    // floor plan, creased where it was folded
    const pg = new THREE.PlaneGeometry(0.42, 0.294, 12, 8); { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.006 * Math.abs(Math.sin(x * 22.4)) * 0.6 + 0.004 * Math.abs(y) * 6 * (0.5 + 0.5 * Math.sin(x * 9))); } pg.computeVertexNormals(); } const pt = CV.toTexture(CV.floorPlan(), 12); pt.flipY = false; const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    const plan = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: pt, roughness: 0.9, side: THREE.DoubleSide })); plan.receiveShadow = plan.castShadow = true; const pl = new THREE.Group(); plan.rotation.x = -Math.PI / 2; pl.add(plan); pl.position.set(1.18, 1.082, -2.80); pl.rotation.y = 0.14; P.plan = pl; s.add(pl);
    // stacked bundles on the cash trolley, taken one by one
    let sg: THREE.Mesh | null = null; const parts: THREE.Mesh[] = []; P.strap.traverse((o) => { if ((o as THREE.Mesh).isMesh) parts.push(o as THREE.Mesh); }); sg = parts[0]; void sg;
    for (const m of parts) { const im = new THREE.InstancedMesh(m.geometry, m.material as THREE.Material, 60); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; m.updateWorldMatrix(true, false); im.userData.local = m.matrixWorld.clone(); s.add(im); this.piles.push(im); }
    // noteface texture for bundles
    this.hands = [P.hand_h, P.hand_m, P.hand_s]; this.hands.forEach((h, i) => h.position.set(0, 4.92, -7.155 + i * 0.008));
    s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material)?.name === 'noteface') (m.material as THREE.MeshStandardMaterial).color.set(0xb9c3ac); });
  }
  private piles: THREE.InstancedMesh[] = [];
  private setPiles(t: number) {
    const taken = Math.max(0, Math.min(9, Math.floor((t - 9.4) / 1.75) + 1)), m = new THREE.Matrix4(), z = new THREE.Matrix4().makeScale(0, 0, 0); const L: THREE.Matrix4[] = [];
    for (let i = 0; i < 27; i++) { const col = i % 9, lay = Math.floor(i / 9), a = ((i * 37) % 10) / 90 - 0.05; L.push(m.clone().makeRotationY(a + Math.PI / 2).setPosition(0.20 + (col % 3) * 0.19, 0.797 + lay * 0.0135, -4.64 + Math.floor(col / 3) * 0.14)); }
    for (let i = 0; i < 21; i++) { const col = i % 9, lay = Math.floor(i / 9); L.push(m.clone().makeRotationY(Math.PI / 2 + ((i * 53) % 10) / 80).setPosition(0.20 + (col % 3) * 0.19, 0.287 + lay * 0.0135, -4.64 + Math.floor(col / 3) * 0.14)); }
    for (let i = 0; i < 6; i++) L.push(m.clone().makeRotationY(0.4 + i * 0.9).setPosition(0.15 - (i % 3) * 0.13, 1.087 + Math.floor(i / 3) * 0.0135, -3.12 + (i % 2) * 0.09));
    const w = new THREE.Matrix4(); for (const im of this.piles) { for (let i = 0; i < 60; i++) im.setMatrixAt(i, i < L.length && !(i < 27 && i >= 27 - taken) ? w.multiplyMatrices(L[i], im.userData.local) : z); im.instanceMatrix.needsUpdate = true; }
  }
  private lights() {
    const s = this.scene, L = this.sun; L.position.copy(SUN).multiplyScalar(-20).add(V(-1, 0, 2)); L.target.position.set(-1, 0, 2); L.castShadow = true; const c = L.shadow.camera; c.left = -11; c.right = 11; c.top = 10.8; c.bottom = -9; c.near = 4; c.far = 36; L.shadow.mapSize.set(4096, 4096); L.shadow.bias = -0.0004; L.shadow.normalBias = 0.022; L.shadow.radius = 2.2;
    s.add(L, L.target); this.policeL.position.set(9.75, 2.3, 2.5); s.add(this.policeL); this.vaultL.position.set(6.2, 2.45, -9.0); s.add(this.vaultL);
  }

  cup(t: number, p: THREE.Vector3, q: THREE.Quaternion) { const u = Math.max(0, t - T_CUP); p.set(CUP0.x - 1.15 * u, CUP0.y + 0.007 + 0.95 * u - 4.9 * u * u, CUP0.z + 0.22 * u); if (p.y < 0.035) p.y = 0.035; q.setFromEuler(new THREE.Euler(-1.2 * u * 3, 0.6, 1.0 * u * 3.4)); return p; }
  casing(t: number, p: THREE.Vector3, q: THREE.Quaternion) { const u = Math.max(0, t - T_9MM - 0.0012); const g = this.prop.pistol; p.set(-0.018, 0.062, 0.045).applyQuaternion(g.quaternion).add(g.position); const r = v1.set(-1, 0.55, -0.12).normalize().applyQuaternion(g.quaternion); p.addScaledVector(r, u * 9.5); q.copy(g.quaternion).multiply(q1.setFromAxisAngle(v1.set(0.4, 1, 0).normalize(), u * 130)); return u > 0; }
  boxAngle(t: number) { return ease((t - 28.9) / 1.1) * 1.95; }
  vaultAngle(t: number) { return ease((t - 3.5) / 4.6) * 1.84; }

  update(t: number) {
    t = Math.max(0, Math.min(T_END, t)); if (t === this.t) return false; this.t = t; const p = this.perf, P = this.prop; p.seek(t);
    for (const id of PEOPLE) this.actors[id].update(p);
    for (const k of ['phone', 'case', 'pistol', 'shotgun', 'duffel', 'strap', 'pack1', 'pack2', 'pack3', 'wphone', 'revolver']) P[k].visible = p.prop(k, P[k].position, P[k].quaternion);
    if (t < 30.45) { P.case.visible = true; P.case.position.set(6.5, 1.305, -10.72); P.case.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, Math.PI / 2, 0, 'YXZ')); }
    if (this.bag.morphTargetInfluences) this.bag.morphTargetInfluences[0] = ease((t - T_DYE) / 0.05); P.duffel_inside.visible = t > 9.4;
    // vault door hangs on its right-hand hinge
    const a = this.vaultAngle(t), hx = 6.2 + 1.2, hz = -7.02; P.vaultdoor.rotation.y = a; P.vaultdoor.position.set(hx - Math.cos(a) * 1.2 - Math.sin(a) * 0.02, 1.3, hz + Math.sin(a) * 1.2); P.box117_door.rotation.y = -this.boxAngle(t);
    const c = 10 * 3600 + 46 * 60 + 24 + t; [c / 43200, (c % 3600) / 3600, (c % 60) / 60].forEach((f, i) => (this.hands[i].rotation.z = -f * Math.PI * 2)); this.hands[2].rotation.z = -(Math.floor(c % 60) / 60) * Math.PI * 2;
    this.cup(t, P.cup.position, P.cup.quaternion); if (t < T_CUP) P.cup.quaternion.setFromEuler(new THREE.Euler(0, 0.6, 0)); P.casing.visible = this.casing(t, P.casing.position, P.casing.quaternion);
    const st = t < 17 ? 'typing' : t < 41 ? 'sent' : 'reply'; if (this.phoneMat.emissiveMap !== this.screens[st]) { this.phoneMat.emissiveMap = this.screens[st]; this.phoneMat.needsUpdate = true; } this.phoneMat.emissiveIntensity = t > 22 && t < 41 ? 0.12 : 1.2;
    const w = Math.floor(t) + 54; if (w !== this.wTimer) { this.wTimer = w; const n = CV.toTexture(CV.timerScreen(w)); this.wMat.emissiveMap?.dispose(); this.wMat.emissiveMap = n; } const pm = t > 3.4 ? this.screens.open : this.screens.locked; if (this.padMat.emissiveMap !== pm) this.padMat.emissiveMap = pm;
    this.setPiles(t); this.shatter.update(t); this.money.update(t); this.smoke.update(t); this.dye.update(t); this.coffee.update(t); for (const k of [this.shot9, this.shot38, this.blast]) k.update(t);
    const on = ease((t - 34.4) / 0.5), ph = Math.cos((t - 48) * Math.PI * 2 * 1.15); G.police.value = on * (0.10 + 0.9 * Math.pow(Math.max(0, ph), 1.5)); this.policeL.intensity = G.police.value * 20;
    this.scene.updateMatrixWorld(); return true;
  }
}
/** simple front-on texture coordinates for a small flat part */
const planar = (m: THREE.Mesh) => { const g = (m.geometry = m.geometry.clone()), p = g.attributes.position, n = p.count, u = new Float32Array(n * 2); g.computeBoundingBox(); const b = g.boundingBox!, w = b.max.x - b.min.x, h = b.max.y - b.min.y; for (let i = 0; i < n; i++) { u[i * 2] = (p.getX(i) - b.min.x) / w; u[i * 2 + 1] = 1 - (p.getY(i) - b.min.y) / h; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); };
const decal = (tex: THREE.Texture) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, color: 0xffffff }); m.onBeforeCompile = (s) => { s.uniforms.uT = { value: tex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vD; uniform sampler2D uT;').replace('#include <map_fragment>', 'diffuseColor*=texture2D(uT,vec2(vD.x+.4231,(vD.y-1.8846)/.7692));'); }; m.defines = { ...(m.defines ?? {}), USE_UV: '' }; return m; };
export async function fetchList(): Promise<string[]> { return JSON.parse(new TextDecoder().decode(await bytes('files.json'))) as string[]; }

/** Metal that was turned on a lathe: fine rings that catch the light in a fan. */
function machined(m: THREE.MeshStandardMaterial) {
  const door = m.name === 'boxdoor'; if (door) m.color.setRGB(0.36, 0.285, 0.175); else m.color.multiplyScalar(0.86);
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM; float mh(float n){ return fract(sin(n*127.1)*43758.5); } float mn(float x){ float i=floor(x),f=fract(x); return mix(mh(i),mh(i+1.),f*f*(3.-2.*f)); }')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nfloat mr=${door ? 'vM.y*1.0' : 'length(vM.xy)'}; float mf=fwidth(mr); float mk=mix(.5,mn(mr*900.),1.-smoothstep(.25,.9,mf*900.))*.5+mix(.5,mn(mr*260.),1.-smoothstep(.25,.9,mf*260.))*.3+mn(mr*37.)*.2; roughnessFactor=clamp(roughnessFactor+.26*(mk-.42),.12,.8);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 rd=normalize((viewMatrix*vec4(${door ? '0.,1.,0.' : 'normalize(vec3(vM.xy,1e-4))'},0.)).xyz); normal=normalize(normal+rd*(mn(mr*700.)-.5)*.10*(1.-smoothstep(.25,.9,mf*700.))); }`);
  };
  m.customProgramCacheKey = () => (door ? 'boxdoor' : 'machined');
}
