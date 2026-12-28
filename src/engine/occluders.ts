import * as THREE from 'three';
/** Simple solid shapes of the hall, used for picking and for keeping the camera's view clear. */
type Box = [number, number, number, number, number, number];
export const BOXES: Box[] = [
  [-7.25, 2.65, 0, 1.08, -3.36, -2.5], [-7.65, 1.65, 0, 0.9, -7.2, -6.54], [-3.35, -1.45, 0.84, 1.0, 2.29, 3.01], [-3.25, -3.15, 0, 0.86, 2.38, 2.92], [-1.65, -1.55, 0, 0.86, 2.38, 2.92], [5.75, 7.45, 0.72, 0.78, 4.48, 5.32], [5.8, 6.2, 0, 0.74, 4.54, 5.28], [7.0, 7.4, 0, 0.74, 4.54, 5.28], [5.8, 7.4, 0.16, 0.74, 4.55, 4.58], [6.3, 6.9, 0.44, 1.22, 5.62, 6.2], [0.1, 0.8, 0.2, 0.8, -4.75, -4.25],
  [-9.9, 4.98, 0, 6.4, -7.5, -7.2], [7.42, 9.9, 0, 6.4, -7.5, -7.2], [4.9, 7.5, 2.5, 6.4, -7.5, -7.2], [4.5, 7.9, 0, 3, -10.75, -10.7]];
export const COLS: [number, number, number][] = [-7.4, -3, 3, 7.4].map((x) => [x, -1, 0.44]);
/** Distance along the ray to the first solid thing, or Infinity. */
export function rayHall(o: THREE.Vector3, d: THREE.Vector3): number {
  let best = Infinity;
  for (const b of BOXES) { let t0 = 0, t1 = Infinity; for (let a = 0; a < 3; a++) { const p = o.getComponent(a), v = d.getComponent(a), lo = b[a * 2], hi = b[a * 2 + 1]; if (Math.abs(v) < 1e-7) { if (p < lo || p > hi) { t1 = -1; break; } } else { let x = (lo - p) / v, y = (hi - p) / v; if (x > y) [x, y] = [y, x]; if (x > t0) t0 = x; if (y < t1) t1 = y; } } if (t0 <= t1 && t0 > 1e-3 && t0 < best) best = t0; }
  for (const [cx, cz, r] of COLS) { const ox = o.x - cx, oz = o.z - cz, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r, q = b * b - a * c; if (q <= 0 || a < 1e-9) continue; const t = (-b - Math.sqrt(q)) / a; if (t > 1e-3 && t < best) best = t; }
  return best;
}
export const inHall = (p: THREE.Vector3, m = 0.25) => (p.x > -9.6 + m && p.x < 9.6 - m && p.z > -7.2 + m && p.z < 9.6 - m && p.y > 0.12 && p.y < 5.8) || (p.x > 4.6 + m && p.x < 7.8 - m && p.z > -10.7 + m * 0.6 && p.z < -7 && p.y > 0.3 && p.y < 2.65 && (p.z < -7.8 || Math.hypot(p.x - 6.2, p.y - 1.3) < 0.95));
export const insideSolid = (p: THREE.Vector3, m = 0.12) => BOXES.some((b) => p.x > b[0] - m && p.x < b[1] + m && p.y > b[2] - m && p.y < b[3] + m && p.z > b[4] - m && p.z < b[5] + m) || COLS.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r + m);
