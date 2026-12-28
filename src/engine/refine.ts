import * as THREE from 'three';

/**
 * The free character models are built for games: fingers have six sides and sleeves have corners.
 * Close up, this rounds them. Every edge that turns gets a new point, pushed out onto the curve that its two
 * ends describe (Phong tessellation), so nothing is downloaded and the shape keeps its volume.
 */
interface Mesh { n: number; pos: Float32Array; nor: Float32Array; uv: Float32Array; ji: Uint16Array; jw: Float32Array; ex: Float32Array[]; exn: string[]; mp: Float32Array[]; mn: Float32Array[]; idx: Uint32Array }
const Q = 20000, key = (P: Float32Array, i: number) => `${Math.round(P[i * 3] * Q)},${Math.round(P[i * 3 + 1] * Q)},${Math.round(P[i * 3 + 2] * Q)}`;

function read(g: THREE.BufferGeometry): Mesh {
  const A = g.attributes, n = A.position.count, get = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined, k: number, C: any = Float32Array) => { const o = new C(n * k); if (a) for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) o[i * k + c] = a.getComponent(i, c); return o; };
  const exn = Object.keys(A).filter((k) => k.startsWith('a') && A[k].itemSize === 1);
  return { n, pos: get(A.position as never, 3), nor: get(A.normal as never, 3), uv: get(A.uv as never, 2), ji: get(A.skinIndex as never, 4, Uint16Array), jw: get(A.skinWeight as never, 4), exn, ex: exn.map((k) => get(A[k] as never, 1)), mp: (g.morphAttributes.position ?? []).map((a) => get(a as never, 3)), mn: (g.morphAttributes.normal ?? []).map((a) => get(a as never, 3)), idx: g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i) };
}
function write(m: Mesh, like: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry(), at = (a: Float32Array | Uint16Array, k: number) => new THREE.BufferAttribute(a, k); g.setAttribute('position', at(m.pos, 3)); g.setAttribute('normal', at(m.nor, 3)); g.setAttribute('uv', at(m.uv, 2)); g.setAttribute('skinIndex', at(m.ji, 4)); g.setAttribute('skinWeight', at(m.jw, 4)); m.exn.forEach((k, i) => g.setAttribute(k, at(m.ex[i], 1)));
  if (m.mp.length) g.morphAttributes.position = m.mp.map((a) => at(a, 3)); if (m.mn.length) g.morphAttributes.normal = m.mn.map((a) => at(a, 3)); g.morphTargetsRelative = like.morphTargetsRelative; g.setIndex(new THREE.BufferAttribute(m.idx, 1)); g.boundingSphere = like.boundingSphere; return g;
}

/** one round: `turn` is how far an edge has to bend (cosine) and `min` how long it has to be before it is split */
function round(L: Mesh[], turn: number, min: number, pull: number): Mesh[] {
  const ids = new Map<string, number>(), N: number[] = [], W: Int32Array[] = L.map((m) => { const w = new Int32Array(m.n); for (let i = 0; i < m.n; i++) { const k = key(m.pos, i); let j = ids.get(k); if (j === undefined) { j = ids.size; ids.set(k, j); N.push(0, 0, 0); } w[i] = j; } return w; });
  L.forEach((m, q) => { const done = new Set<string>(); for (let i = 0; i < m.n; i++) { const w = W[q][i], a = m.nor[i * 3], b = m.nor[i * 3 + 1], c = m.nor[i * 3 + 2], k = `${w}|${a.toFixed(2)}${b.toFixed(2)}${c.toFixed(2)}`; if (done.has(k)) continue; done.add(k); N[w * 3] += a; N[w * 3 + 1] += b; N[w * 3 + 2] += c; } });
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return L.map((m, q) => {
    const w = W[q], P = m.pos, mid = new Map<number, number>(), from: number[] = []; // new points, as pairs of old ones
    const cut = (i: number, j: number) => { const a = w[i] * 3, b = w[j] * 3; if (a === b) return false; const d = N[a] * N[b] + N[a + 1] * N[b + 1] + N[a + 2] * N[b + 2]; if (d > turn) return false; const x = P[i * 3] - P[j * 3], y = P[i * 3 + 1] - P[j * 3 + 1], z = P[i * 3 + 2] - P[j * 3 + 2]; return x * x + y * y + z * z > min * min; };
    const point = (i: number, j: number) => { const k = i < j ? i * 1e6 + j : j * 1e6 + i; let v = mid.get(k); if (v === undefined) { v = m.n + from.length / 2; mid.set(k, v); from.push(i, j); } return v; };
    const T: number[] = [], I = m.idx; for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2], x = cut(a, b) ? point(a, b) : -1, y = cut(b, c) ? point(b, c) : -1, z = cut(c, a) ? point(c, a) : -1, n = +(x >= 0) + +(y >= 0) + +(z >= 0);
      if (!n) T.push(a, b, c); else if (n === 3) T.push(a, x, z, x, b, y, z, y, c, x, y, z); else if (n === 1) { if (x >= 0) T.push(a, x, c, x, b, c); else if (y >= 0) T.push(b, y, a, y, c, a); else T.push(c, z, b, z, a, b); } else if (x < 0) T.push(c, z, y, z, a, b, z, b, y); else if (y < 0) T.push(a, x, z, x, b, c, x, c, z); else T.push(b, y, x, y, c, a, y, a, x); }
    const nn = m.n + from.length / 2, grow = (a: Float32Array, k: number) => { const o = new Float32Array(nn * k); o.set(a); for (let v = 0; v < from.length / 2; v++) { const i = from[v * 2] * k, j = from[v * 2 + 1] * k, d = (m.n + v) * k; for (let c = 0; c < k; c++) o[d + c] = (a[i + c] + a[j + c]) / 2; } return o; };
    const o: Mesh = { n: nn, pos: grow(P, 3), nor: grow(m.nor, 3), uv: grow(m.uv, 2), ji: new Uint16Array(nn * 4), jw: new Float32Array(nn * 4), exn: m.exn, ex: m.ex.map((a) => grow(a, 1)), mp: m.mp.map((a) => grow(a, 3)), mn: m.mn.map((a) => grow(a, 3)), idx: Uint32Array.from(T) }; o.ji.set(m.ji); o.jw.set(m.jw);
    for (let v = 0; v < from.length / 2; v++) {
      const i = from[v * 2], j = from[v * 2 + 1], d = m.n + v, a = w[i] * 3, b = w[j] * 3, x = o.pos[d * 3], y = o.pos[d * 3 + 1], z = o.pos[d * 3 + 2];
      const da = (x - P[i * 3]) * N[a] + (y - P[i * 3 + 1]) * N[a + 1] + (z - P[i * 3 + 2]) * N[a + 2], db = (x - P[j * 3]) * N[b] + (y - P[j * 3 + 1]) * N[b + 1] + (z - P[j * 3 + 2]) * N[b + 2]; for (let c = 0; c < 3; c++) o.pos[d * 3 + c] -= pull * 0.5 * (da * N[a + c] + db * N[b + c]);
      const l = Math.hypot(o.nor[d * 3], o.nor[d * 3 + 1], o.nor[d * 3 + 2]) || 1; for (let c = 0; c < 3; c++) o.nor[d * 3 + c] /= l;
      const S = new Map<number, number>(); for (const s of [i, j]) for (let c = 0; c < 4; c++) { const k = m.ji[s * 4 + c], g = m.jw[s * 4 + c]; if (g > 0) S.set(k, (S.get(k) ?? 0) + g); } const top = [...S].sort((p, r) => r[1] - p[1]).slice(0, 4), sum = top.reduce((p, r) => p + r[1], 0) || 1; top.forEach(([k, g], c) => { o.ji[d * 4 + c] = k; o.jw[d * 4 + c] = g / sum; });
    }
    return o;
  });
}
/** All the pieces of one person together, so that the seams between head and body stay shut. */
export function refine(G: THREE.BufferGeometry[]): THREE.BufferGeometry[] { let L = G.map(read); L = round(L, Math.cos(0.20), 0.004, 0.72); L = round(L, Math.cos(0.32), 0.003, 0.72); return L.map((m, i) => write(m, G[i])); }
