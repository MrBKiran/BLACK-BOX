import * as THREE from 'three';
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';
import { bytes } from './assets';

/** The baked performance: one shared list of sample times, every person and every moving prop on it. See pipeline/pack.py. */
type Run = [offset: number, samples: number, channels: number];
interface Head {
  n: number; times: Run; few: Run; expr: string[];
  actors: Record<string, { few: number; bones: string[]; q: Run; fixed: Record<string, number[]>; root: Run; expr: Run }>;
  props: Record<string, { k: Run; p: Run; q: Run }>;
}
export interface ActorTrack { bones: string[]; q: Float32Array; fixed: Record<string, number[]>; root: Float32Array; expr: Float32Array }
export interface PropTrack { first: number; last: number; p: Float32Array; q: Float32Array; at: Int32Array }

export class Performance {
  times!: Float32Array; n = 0; expr: string[] = [];
  actors: Record<string, ActorTrack> = {};
  props: Record<string, PropTrack> = {};
  i = 0; j = 0; u = 0;
  static async load() {
    const p = new Performance(), raw = unzlibSync(new Uint8Array(await bytes('anim.bin')));
    const hl = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), base = 4 + hl;
    const h: Head = JSON.parse(new TextDecoder().decode(raw.subarray(4, base)));
    /** Undo the packing: channels were stored one after another, as steps, with their low bytes first. */
    const open = ([o, n, c]: Run, size: 1 | 2 | 4, k: number) => {
      const out = new Float32Array(n * c), N = n * c, b = base + o;
      for (let ch = 0, i = 0; ch < c; ch++) for (let s = 0, v = 0; s < n; s++, i++) {
        v += size === 1 ? (raw[b + i] << 24) >> 24 : size === 2 ? ((raw[b + i] | (raw[b + N + i] << 8)) << 16) >> 16 : raw[b + i] | (raw[b + N + i] << 8) | (raw[b + 2 * N + i] << 16) | (raw[b + 3 * N + i] << 24);
        if (size === 2) v = (v << 16) >> 16;   // a step may wrap round, the value never does
        out[s * c + ch] = v * k;
      }
      return out;
    };
    p.n = h.n; p.expr = h.expr; p.times = open(h.times, 4, 1e-4); const few = open(h.few, 2, 1), T = p.times;
    /** People who barely move are stored with fewer samples; fill in the ones between. */
    const fill = (a: Float32Array, c: number) => {
      const out = new Float32Array(p.n * c);
      for (let m = 0, s = 0; m < p.n; m++) { while (s < few.length - 2 && few[s + 1] <= m) s++; const x = few[s], y = few[s + 1], u = Math.min(1, (T[m] - T[x]) / (T[y] - T[x])); for (let k = 0; k < c; k++) out[m * c + k] = a[s * c + k] * (1 - u) + a[(s + 1) * c + k] * u; }
      return out;
    };
    for (const [k, a] of Object.entries(h.actors)) { const f = (r: Run, size: 1 | 2 | 4, s: number) => { const d = open(r, size, s); return a.few ? fill(d, r[2]) : d; }; p.actors[k] = { bones: a.bones, fixed: a.fixed, q: f(a.q, 2, 1 / 8191), root: f(a.root, 4, 1e-4), expr: f(a.expr, 1, 1 / 127) }; }
    for (const [k, a] of Object.entries(h.props)) {
      const ks = open(a.k, 2, 1), at = new Int32Array(p.n).fill(-1);
      ks.forEach((s, i) => (at[s] = i));
      p.props[k] = { first: ks[0], last: ks[ks.length - 1], at, p: open(a.p, 4, 5e-5), q: open(a.q, 2, 1 / 32767) };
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
