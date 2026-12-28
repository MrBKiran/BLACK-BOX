import * as THREE from 'three';
import type { World } from './world';
import { LOW, PEOPLE, T_38, T_9MM, T_CUP } from './world';

/** Where every entity is, how close to look at it, and what it can see. */
export interface View { p: THREE.Vector3; q: THREE.Quaternion; fov: number; near?: number }
export interface Spot { id: string; person?: boolean; r: number; dist: number; fov?: number; lift: number; yaw: number; at(t: number, o: THREE.Vector3): THREE.Vector3; view(t: number, o: View): void; look?: [number, number]; /** how much light a close-up brings with it */ fill?: number }
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); const D = Math.PI / 180;
const m4 = new THREE.Matrix4(), UP = V(0, 1, 0), a = V(), b = V(), qq = new THREE.Quaternion();
const FLIP = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI);           // things face +z, cameras face -z
export const aim = (o: View, from: THREE.Vector3, to: THREE.Vector3, up = UP) => { o.p.copy(from); m4.lookAt(from, to, up); o.q.setFromRotationMatrix(m4); };

export function buildSpots(w: World): Record<string, Spot> {
  const S: Record<string, Spot> = {}, P = w.prop; const add = (s: Spot) => (S[s.id] = s);
  /** Someone lying down or hidden needs a camera that knows where there is room. */
  const CAM: Record<string, Partial<Spot>> = { walter: { dist: 1.7, lift: 0.5, yaw: 215 }, grace: { dist: 1.8, lift: 0.38, yaw: 150 }, arjun: { dist: 1.7, lift: 0.34, yaw: -8 }, helen: { dist: 1.3, lift: 0.17, yaw: -20 }, kit: { dist: 1.8, lift: 0.18, yaw: -40, fill: 0.6 }, samuel: { dist: 1.9, lift: 0.1, yaw: 78, fill: 0.5 }, nina: { dist: 1.75, lift: 0.05, yaw: -60 } };
  for (const id of PEOPLE) {
    const A = w.actors[id]; const low = LOW.has(id);
    add({ id, person: true, r: 0.5, dist: low ? 1.9 : 2.0, lift: 0.12, yaw: NaN, look: [55, 30],
      at: (_t, o) => { A.chest.getWorldPosition(o); A.head.getWorldPosition(a); return o.lerp(a, 0.55); },
      view: (_t, o) => { A.eyeL.getWorldPosition(o.p); A.eyeR.getWorldPosition(a); o.p.lerp(a, 0.5); A.look(o.q); o.p.add(a.set(0, 0, 0.012).applyQuaternion(o.q)); o.q.multiply(FLIP); o.fov = 68; o.near = 0.045; }, ...CAM[id] });
  }
  const st = (id: string, p: THREE.Vector3, dist: number, yaw: number, lift: number, r: number, from: THREE.Vector3, to: THREE.Vector3 | ((t: number) => THREE.Vector3), fov = 70, x: Partial<Spot> = {}) => add({ id, r, dist, yaw, lift, at: (_t, o) => o.copy(p), view: (t, o) => { aim(o, from, typeof to === 'function' ? to(t) : to); o.fov = fov; }, ...x });
  const pr = (key: string, off: THREE.Vector3, o: THREE.Vector3) => o.copy(off).applyQuaternion(P[key].quaternion).add(P[key].position);
  // the phone lives in a jacket until it is taken out
  add({ id: 'phone', r: 0.09, dist: 0.40, yaw: 22, lift: 0.95, at: (t, o) => (t < 13.75 ? w.actors.voss.chest.getWorldPosition(o) : pr('phone', V(0, 0, 0), o)), look: [70, 45],
    view: (t, o) => { if (t < 13.75) { w.actors.voss.chest.getWorldPosition(a); w.actors.voss.look(qq); aim(o, a.clone().add(V(0, 0.08, 0.16).applyQuaternion(qq)), a.clone().add(V(0, 0, 3).applyQuaternion(qq))); o.fov = 74; return; } pr('phone', V(0, 0.045, 0.012), a); aim(o, a.clone(), pr('phone', V(0, 0.16, 1), b), V(0, 1, 0).applyQuaternion(P.phone.quaternion)); o.fov = 78; o.near = 0.02; } });
  st('planter', V(-4.55, 0.72, -1.95), 1.9, 25, 0.42, 0.34, V(-4.47, 1.12, -1.72), (t) => (t > 11 && t < 21 ? V(-4.1, 1.42, -1.3) : V(-1.5, 1.2, 1.6)), 82);
  add({ id: 'duffel', r: 0.27, dist: 1.5, yaw: NaN, lift: 0.4, at: (_t, o) => o.copy(P.duffel.position), look: [60, 40],
    view: (t, o) => { const u = Math.min(1, Math.max(0, (t - 32.6) / 1.1)); pr('duffel', V(0.05, 0.31 - 0.11 * u, 0.10 - 0.32 * u), a); b.set(0.55, 0.16, 1).normalize().lerp(V(0, 0.12, -1), u).normalize(); if (u > 0) b.applyQuaternion(P.duffel.quaternion); aim(o, a.clone(), a.clone().add(b)); o.fov = 82; } });
  st('tray', V(1.72, 1.09, -2.74), 0.72, 12, 0.42, 0.17, V(1.60, 1.20, -2.86), (t) => (t > 25 && t < 32 ? V(1.34, 1.42, -2.0) : V(0.6, 1.5, 0.4)), 78);
  add({ id: 'case', fill: 0.85, r: 0.2, dist: 0.95, yaw: NaN, lift: 0.1, at: (_t, o) => pr('case', V(0, -0.15, 0), o), look: [70, 35],
    view: (t, o) => { pr('case', V(0, -0.12, 0), a); if (t < 30.45) aim(o, a.clone().add(V(0.05, 0.1, 0.12)), V(6.45, 1.5, -9)); else { const who = t < 36.12 ? 'ines' : 'voss'; w.actors[who].look(qq); w.actors[who].flat(qq); b.set(t < 36.12 ? -0.1 : 0.14, 0, 0.24).applyQuaternion(qq); aim(o, a.clone().add(b), a.clone().add(b).add(V(0, 0.06, 1).applyQuaternion(qq))); } o.fov = 74; } });
  const bullet = (id: string, k: 'shot9' | 'shot38', gun: string, t0: number, yaw: number) => add({ id, r: 0.05, dist: 0.30, yaw, lift: 0.10, look: [35, 25], fov: 34, at: (t, o) => (t >= t0 ? o.copy(w[k].pos) : P[gun].visible ? pr(gun, V(0, 0.053, 0.10), o) : w.actors.ines.chest.getWorldPosition(o)),
    view: (t, o) => { const s = w[k]; if (t >= t0) { a.copy(s.pos).addScaledVector(s.dir, -0.17).add(V(0, 0.035, 0)); aim(o, a.clone(), a.clone().addScaledVector(s.dir, 2).add(V(0, -0.02, 0))); } else if (P[gun].visible) { aim(o, pr(gun, V(0, 0.088, -0.02), a).clone(), pr(gun, V(0, 0.075, 3), b)); } else { w.actors.ines.look(qq); w.actors.ines.chest.getWorldPosition(a); a.add(b.set(0, 0, 0.2).applyQuaternion(qq)); aim(o, a.clone(), a.clone().add(b.set(0, 0, 1).applyQuaternion(qq))); } o.fov = 56; o.near = 0.02; } });
  bullet('bullet9', 'shot9', 'pistol', T_9MM, 60); bullet('bullet38', 'shot38', 'revolver', T_38, 20);
  add({ id: 'casing', r: 0.05, dist: 0.42, yaw: -150, lift: 0.12, fov: 34, look: [60, 40], at: (t, o) => (P.casing.visible ? o.copy(P.casing.position) : P.pistol.visible ? pr('pistol', V(0, 0.05, 0), o) : w.actors.ines.chest.getWorldPosition(o)),
    view: (_t, o) => { S.casing.at(_t, a); w.actors.ines.head.getWorldPosition(b); w.actors.ines.look(qq); const p = a.clone().add(V(-0.10, 0.02, 0.34).applyQuaternion(qq)); aim(o, p, b.clone().add(V(0, 0.02, 0))); o.fov = 62; o.near = 0.03; } });
  add({ id: 'pistol', r: 0.10, dist: 0.75, yaw: 65, lift: 0.10, fov: 38, look: [40, 30], at: (t, o) => (P.pistol.visible ? pr('pistol', V(0, 0.03, 0.04), o) : w.actors.ines.chest.getWorldPosition(o)), view: (t, o) => S.bullet9.view(Math.min(t, T_9MM - 0.001), o) });
  add({ id: 'shotgun', r: 0.13, dist: 1.25, yaw: NaN, lift: 0.12, at: (_t, o) => pr('shotgun', V(0, 0.03, 0.25), o), look: [45, 30], view: (_t, o) => { aim(o, pr('shotgun', V(0, 0.135, -0.02), a).clone(), pr('shotgun', V(0, 0.06, 2), b)); o.fov = 64; o.near = 0.03; } });
  st('camera', V(9.2, 4.6, 4.35), 1.35, -70, -0.35, 0.22, V(9.12, 4.58, 4.3), V(-1.6, 0.9, -1.15), 58, { look: [14, 9] });
  st('clock', V(0, 4.92, -7.1), 2.7, 0, -0.25, 0.62, V(0, 4.85, -6.9), V(0, 0.9, 1.6), 74, { look: [45, 25] });
  st('plan', V(1.18, 1.09, -2.80), 0.78, 8, 1.35, 0.17, V(1.16, 1.17, -2.86), V(0.9, 1.72, -1.2), 80);
  st('alarm', V(-2.43, 0.90, -3.34), 0.8, 200, 0.06, 0.07, V(-2.43, 0.88, -3.40), V(-2.25, 1.35, -4.1), 86);
  st('lane', V(9.6, 2.25, 2.4), 3.3, -78, 0.05, 0.95, V(9.72, 2.05, 2.42), V(4.0, 1.35, 1.7), 70, { look: [50, 25] });
  st('box117', V(6.5, 1.43, -10.66), 1.25, 12, 0.14, 0.22, V(), V(), 82, { look: [28, 14], view: (t, o) => { const z = t < 29.4 ? -10.60 : -10.72; aim(o, V(6.42, 1.50, z), V(6.46, 1.52, z + 1.6)); o.fov = 80; o.near = 0.03; } });
  st('keypad', V(4.46, 1.38, -7.16), 0.62, 14, 0.12, 0.11, V(4.46, 1.42, -7.12), (t) => (t < 5 ? V(4.33, 1.5, -6.3) : V(2.6, 1.45, -3)), 78);
  st('vault', V(6.2, 1.3, -7.2), 3.6, -24, 0.14, 1.0, V(6.15, 1.55, -7.35), V(3.4, 1.35, -2.4), 72, { look: [45, 25] });
  add({ id: 'note', r: 0.09, dist: 0.62, yaw: NaN, lift: 0.1, fov: 38, look: [80, 60], at: (t, o) => { w.money.at(w.money.hero, t, o, qq); return o; }, view: (t, o) => { w.money.at(w.money.hero, t, a, qq); b.set(0, 0, 1).applyQuaternion(qq); const c = V(0.3, 1.35, 1.0); if (b.dot(c.clone().sub(a)) < 0) b.negate(); b.lerp(c.sub(a).normalize(), 0.75).normalize(); aim(o, a.clone().addScaledVector(b, 0.05), a.clone().addScaledVector(b, 2)); o.fov = 74; } });
  add({ id: 'shard', r: 0.13, dist: 0.8, yaw: 24, lift: 0.1, fov: 38, look: [60, 40], at: (t, o) => { w.shatter.at(w.shatter.hero, t, o, qq); return o; }, view: (t, o) => { w.shatter.at(w.shatter.hero, t, a, qq); w.actors.dom.chest.getWorldPosition(b); aim(o, a.clone().add(V(0, 0, 0.05)), b.clone()); o.fov = 70; } });
  add({ id: 'wphone', r: 0.09, dist: 0.6, yaw: NaN, lift: 0.3, look: [60, 40], at: (_t, o) => o.copy(P.wphone.position), view: (_t, o) => { w.actors.wren.head.getWorldPosition(b); pr('wphone', V(0, 0.02, 0.012), a); const n = V(0, 0, 1).applyQuaternion(P.wphone.quaternion); aim(o, a.clone(), a.clone().add(n.lerp(b.clone().sub(a).normalize(), 0.5))); o.fov = 78; o.near = 0.075; } });
  add({ id: 'revolver', r: 0.10, dist: 0.6, yaw: 75, lift: 0.14, fov: 38, look: [40, 30], at: (_t, o) => pr('revolver', V(0, 0.03, 0.03), o), view: (t, o) => { if (t < 46.9) aim(o, V(-4.40, 0.09, 1.30), V(-4.95, 1.05, 0.95)); else aim(o, pr('revolver', V(0, 0.092, -0.06), a).clone(), pr('revolver', V(0, 0.07, 3), b)); o.fov = t < 46.9 ? 80 : 60; o.near = 0.03; } });
  add({ id: 'cup', r: 0.09, dist: 0.95, yaw: -28, lift: 0.2, look: [60, 40], at: (t, o) => { w.cup(t, o, qq); o.y += 0.03; return o; }, view: (t, o) => { w.cup(t, a, qq); a.y += 0.10; aim(o, a.clone().add(V(-0.05, 0.02, -0.06)), t < T_CUP ? V(-4.3, 1.2, -1.6) : V(-2.9, 0.75, 3.7)); o.fov = 74; } });
  void D; return S;
}
