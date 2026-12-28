import * as THREE from 'three';
import { G } from './shaders';
import { glb, texture } from './assets';
import type { ActorTrack, Performance } from './timeline';

const K = 1 / 32767;
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();

/** One person: a Rocketbox body driven straight from the baked performance. */
export class Actor {
  root!: THREE.Object3D; meshes: THREE.SkinnedMesh[] = []; heads: THREE.Object3D[] = [];
  private bones: THREE.Object3D[] = []; private track!: ActorTrack; private hip!: THREE.Object3D;
  head!: THREE.Object3D; eyeL!: THREE.Object3D; eyeR!: THREE.Object3D; chest!: THREE.Object3D;
  private faceQ = new THREE.Quaternion(); private tq = new THREE.Quaternion(); private e = new THREE.Euler();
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
      const part = (m.material as THREE.Material).name;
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
          if (part === 'body' || part === 'equip') mat.onBeforeCompile = (s) => { s.uniforms.uOwn = G.own; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uOwn;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(length(vViewPosition)<uOwn*(.88+.12*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))))) discard;'); };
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
