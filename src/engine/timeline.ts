import * as THREE from 'three';
import { bytes } from './assets';

/** The baked performance: one shared list of sample times, every person and every moving prop on it. */
interface Head {
  n: number; times: [number, number]; expr: string[];
  actors: Record<string, { bones: string[]; q: [number, number]; fixed: Record<string, number[]>; root: [number, number]; expr: [number, number] }>;
  props: Record<string, { k: [number, number]; p: [number, number]; q: [number, number] }>;
}
export interface ActorTrack { bones: string[]; q: Int16Array; fixed: Record<string, number[]>; root: Float32Array; expr: Uint8Array }
export interface PropTrack { first: number; last: number; p: Float32Array; q: Float32Array; at: Int32Array }

export class Performance {
  times!: Float32Array; n = 0; expr: string[] = [];
  actors: Record<string, ActorTrack> = {};
  props: Record<string, PropTrack> = {};
  i = 0; j = 0; u = 0;
  static async load() {
    const p = new Performance(), buf = await bytes('anim.bin');
    const hl = new DataView(buf).getUint32(0, true);
    const h: Head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
    const base = 4 + hl;
    p.n = h.n; p.expr = h.expr; p.times = new Float32Array(buf, base + h.times[0], h.times[1]);
    for (const [k, a] of Object.entries(h.actors)) p.actors[k] = {
      bones: a.bones, fixed: a.fixed, q: new Int16Array(buf, base + a.q[0], a.q[1]), root: new Float32Array(buf, base + a.root[0], a.root[1]), expr: new Uint8Array(buf, base + a.expr[0], a.expr[1]) };
    for (const [k, a] of Object.entries(h.props)) {
      const ks = new Uint16Array(buf, base + a.k[0], a.k[1]), at = new Int32Array(p.n).fill(-1);
      ks.forEach((s, i) => (at[s] = i));
      p.props[k] = { first: ks[0], last: ks[ks.length - 1], at, p: new Float32Array(buf, base + a.p[0], a.p[1]), q: new Float32Array(buf, base + a.q[0], a.q[1]) };
    }
    return p;
  }
  seek(t: number) {
    const T = this.times; let lo = 0, hi = this.n - 1;
    if (t >= T[hi]) { this.i = this.j = hi; this.u = 0; return; }
    if (t <= T[0]) { this.i = this.j = 0; this.u = 0; return; }
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
    this.i = lo; this.j = hi; this.u = (t - T[lo]) / (T[hi] - T[lo]);
  }
  /** false when the prop is out of sight (in a pocket, inside a bag) at this moment */
  prop(name: string, pos: THREE.Vector3, quat: THREE.Quaternion): boolean {
    const r = this.props[name]; if (!r) return false;
    const a = r.at[this.i], b = r.at[this.j]; if (a < 0) return false;
    pos.fromArray(r.p, a * 3); quat.fromArray(r.q, a * 4);
    if (b >= 0 && b !== a) { pos.lerp(_v.fromArray(r.p, b * 3), this.u); quat.slerp(_q.fromArray(r.q, b * 4), this.u); }
    return true;
  }
}
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
