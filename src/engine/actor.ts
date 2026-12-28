import * as THREE from 'three';
import { G } from './shaders';
import { bytes, glb, texture } from './assets';
import type { ActorTrack, Performance } from './timeline';

const K = 1 / 32767;
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();

/** The robbers wear cloth masks, cut from their own heads by pipeline/masks.py. */
interface MaskHead { bones: string[]; n: number; p: [number, number]; uv: [number, number]; j: [number, number]; w: [number, number]; i: [number, number]; m: [number, number] }
export const MASKED = new Set(['voss', 'ines', 'dom']);
let maskFile: Promise<ArrayBuffer> | null = null;
async function mask(id: string, find: (n: string) => THREE.Object3D | undefined): Promise<THREE.SkinnedMesh> {
  const buf = await (maskFile ??= bytes('masks.bin')), hl = new DataView(buf).getUint32(0, true), h = (JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))) as Record<string, MaskHead>)[id], o = 4 + hl;
  const g = new THREE.BufferGeometry(), f32 = (r: [number, number]) => new Float32Array(buf.slice(o + r[0], o + r[0] + r[1] * 4)), at = (a: ArrayLike<number> & ArrayBufferView, n: number) => new THREE.BufferAttribute(a as never, n);
  g.setAttribute('position', at(f32(h.p), 3)); g.setAttribute('uv', at(f32(h.uv), 2)); g.setAttribute('skinWeight', at(f32(h.w), 4)); g.setAttribute('skinIndex', at(new Uint16Array(buf.slice(o + h.j[0], o + h.j[0] + h.j[1] * 2)), 4)); g.setIndex(at(new Uint16Array(buf.slice(o + h.i[0], o + h.i[0] + h.i[1] * 2)), 1));
  const m16 = new Int16Array(buf.slice(o + h.m[0], o + h.m[0] + h.m[1] * 2)), k = m16.length / (h.n * 3); g.morphTargetsRelative = true; g.morphAttributes.position = Array.from({ length: k }, (_, e) => at(Float32Array.from(m16.subarray(e * h.n * 3, (e + 1) * h.n * 3), (v) => v * 1e-5), 3));
  g.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({ name: 'mask', color: 0x15161a, roughness: 0.94, sheen: 0.55, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x3a3d46), side: THREE.DoubleSide }), mesh = new THREE.SkinnedMesh(g, mat);
  mesh.bind(new THREE.Skeleton(h.bones.map((n) => find(n) as THREE.Bone)), new THREE.Matrix4()); return mesh;
}

/** One person: a Rocketbox body driven straight from the baked performance. */
export class Actor {
  root!: THREE.Object3D; meshes: THREE.SkinnedMesh[] = []; heads: THREE.Object3D[] = [];
  private bones: THREE.Object3D[] = []; private track!: ActorTrack; private hip!: THREE.Object3D;
  head!: THREE.Object3D; eyeL!: THREE.Object3D; eyeR!: THREE.Object3D; chest!: THREE.Object3D;
  private gloves = false; private faceQ = new THREE.Quaternion(); private tq = new THREE.Quaternion(); private e = new THREE.Euler();
  constructor(public id: string) {}
  /** world rotation of the gaze: +z is where the head points */
  look(o: THREE.Quaternion) { return this.head.getWorldQuaternion(o).multiply(this.faceQ); }
  /** same, kept level */
  flat(o: THREE.Quaternion) { this.e.setFromQuaternion(o, 'YXZ'); return o.setFromEuler(this.e.set(0, this.e.y, 0)); }
  async load(perf: Performance, files: Set<string>) {
    const g = await glb(`${this.id}.glb`); this.track = perf.actors[this.id];
    this.root = g.scene; this.root.name = this.id;
    const by: Record<string, THREE.Object3D> = {};
    g.scene.traverse((o) => { by[o.name] = o; });
    const find = (n: string) => by[`Bip01_${n}`.replace(/ /g, '_')] ?? by[`Bip01 ${n}`];
    this.hip = by['Bip01']; this.bones = this.track.bones.map((b) => (b === 'Bip01' ? this.hip : find(b)));
    g.scene.updateMatrixWorld(true); const restHead = find('Head').getWorldQuaternion(new THREE.Quaternion());
    if (MASKED.has(this.id)) { const m = await mask(this.id, (n) => (n === 'Bip01' ? this.hip : find(n))); g.scene.add(m); this.gloves = true; }
    for (const [n, q] of Object.entries(this.track.fixed)) { const b = n === 'Bip01' ? this.hip : find(n); b?.quaternion.fromArray(q).normalize(); }
    this.head = find('Head'); this.eyeL = find('LEye'); this.eyeR = find('REye'); this.chest = find('Spine2');
    // the model stands facing +z before any pose is applied, which tells us how the head bone is oriented
    this.faceQ.copy(restHead).invert();
    const mats: Record<string, THREE.Material> = {};
    const load = (part: string, kind: string, srgb = false) => { const f = `${this.id}_${part}_${kind}.webp`; return files.has(f) ? texture(f, { srgb }) : null; };
    const jobs: Promise<void>[] = [];
    g.scene.traverse((o) => {
      const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
      this.meshes.push(m); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.userData.entity = this.id;
      const part = (m.material as THREE.Material).name; if (part === 'mask') { this.heads.push(m); return; }
      if (part === 'body' && this.gloves) glove(m);
      if (part !== 'body' && part !== 'equip') this.heads.push(m);
      jobs.push((async () => {
        if (!mats[part]) {
          const hair = part === 'opacity', mat = new THREE.MeshPhysicalMaterial({ name: part, roughness: 1, metalness: 0 }); mats[part] = mat;
          const [c, n, r] = await Promise.all([load(part, 'color', true), load(part, 'normal'), load(part, 'specular')]);
          mat.map = c; if (n) { mat.normalMap = n; mat.normalScale.set(1, -1); }
          if (hair) { mat.alphaTest = 0.42; mat.side = THREE.DoubleSide; mat.roughness = 0.62; mat.alphaToCoverage = true; }
          if (part === 'head') { mat.roughness = 0.52; mat.sheen = 0.35; mat.sheenRoughness = 0.55; mat.sheenColor.set(0x7a2f22); mat.specularIntensity = 0.55; }
          if (part === 'body') { mat.roughness = 0.82; mat.specularIntensity = 0.6; }
          if (part === 'equip') mat.roughness = 0.5;
          const gl = part === 'body' && this.gloves; if (gl) mat.defines = { ...mat.defines, GLOVES: '' }; if (part === 'body' || part === 'equip') mat.onBeforeCompile = (s) => { if (gl) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlove; varying float vGlove;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlove=aGlove;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlove;').replace('#include <map_fragment>', '#include <map_fragment>\nfloat gk=smoothstep(.42,.55,vGlove); float gl0=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.010,.010,.012)+gl0*.030,gk);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.52,gk);'); } s.uniforms.uOwn = G.own; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uOwn;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(length(vViewPosition)<uOwn*(.88+.12*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))))) discard;'); };
          void r; mat.needsUpdate = true;
        }
        m.material = mats[part];
      })());
    });
    await Promise.all(jobs);
    this.update(perf);
    return this;
  }
  update(perf: Performance) {
    const { q, root, expr } = this.track, nb = this.bones.length, { i, j, u } = perf;
    for (let b = 0; b < nb; b++) {
      const a = (i * nb + b) * 4, c = (j * nb + b) * 4;
      qa.set(q[a] * K, q[a + 1] * K, q[a + 2] * K, q[a + 3] * K); qb.set(q[c] * K, q[c + 1] * K, q[c + 2] * K, q[c + 3] * K);
      this.bones[b]?.quaternion.copy(qa.slerp(qb, u)).normalize();
    }
    const r = i * 3, s = j * 3, v = 1 - u;
    this.hip.position.set(root[r] * v + root[s] * u, root[r + 1] * v + root[s + 1] * u, root[r + 2] * v + root[s + 2] * u);
    const ne = perf.expr.length;
    for (const m of this.meshes) if (m.morphTargetInfluences) for (let e = 0; e < ne; e++) m.morphTargetInfluences[e] = ((expr[i * ne + e] * v + expr[j * ne + e] * u) / 255);
    this.root.updateMatrixWorld(true);
  }
}
/** Marks everything that moves with the hands, so it can be drawn as a glove. */
function glove(m: THREE.SkinnedMesh) { const hand = m.skeleton.bones.map((b) => /Hand|Finger/.test(b.name)), g = m.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, a = new Float32Array(J.count); for (let i = 0; i < a.length; i++) { let h = 0, t = 1e-6; for (let c = 0; c < 4; c++) { const w = W.getComponent(i, c); t += w; if (hand[J.getComponent(i, c)]) h += w; } a[i] = h / t; } g.setAttribute('aGlove', new THREE.BufferAttribute(a, 1)); }
