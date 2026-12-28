import type { Ev } from './engine';
import { LINES } from './lines';
import { STEPS } from './steps';

/** Everything that makes a noise between 10:46:24 and 10:47:12. The alarm is silent, and so are the phones: the case depends on it. */
export function score(len: (clip: string) => number): Ev[] {
  const L: Ev[] = []; const add = (t: number, c: string, g: number, at: Ev['at'], o: Partial<Ev> = {}) => { const n = len(c); if (n > 0) L.push({ t, c, g, at, len: n, ...o }); };
  let seed = 5; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

  // the hall clock
  for (let s = 0; s <= 47; s++) add(s, s % 2 ? 'tock' : 'tick', 0.42, 'clock', { wet: 0.5 });
  // shoes on marble
  const shoe: Record<string, string> = { voss: 'hard', theo: 'hard', dom: 'boot', ines: 'heel', wren: 'heel' };
  for (const [who, S] of Object.entries(STEPS)) S.forEach(([t, x, z, k], i) => { const soft = k < 0.17; add(t, soft ? `scuff${i % 3}` : `${shoe[who]}${(i * 3 + who.length) % 5}`, (soft ? 0.32 : 0.46 + 0.7 * k) * (who === 'dom' ? 1.1 : 1), [x, 0.05, z], { wet: 0.5 }); });

  // the vault, the bag, the tray, box 117
  for (let i = 0; i < 4; i++) add(2.52 + i * 0.222, 'beep', 0.30, 'keypad'); add(3.42, 'vault', 0.62, 'vault', { wet: 0.7 });
  add(9.12, 'rack', 0.95, 'dom', { wet: 0.6 });
  for (let t = 9.4; t < 25; t += 1.75) add(t + 0.80, 'strap', 0.75, 'duffel'); for (const t of [11.5, 14.2, 17.0]) add(t + 0.2, 'pack', 0.48, 'tray');
  for (let t = 11.3, i = 0; t < 28.4; t += 0.9 + rnd() * 1.3, i++) add(t, `pick${i % 3}`, 0.50, 'box117', { wet: 0.6 }); add(28.92, 'latch', 0.72, 'box117', { wet: 0.6 });
  add(26.45, 'cloth1', 0.6, 'pell'); add(26.62, 'click', 0.5, 'pell'); add(32.72, 'bag', 0.95, 'dom'); add(36.02, 'cloth3', 0.42, 'ines'); add(45.78, 'leather', 0.75, 'ines'); add(46.86, 'grab', 0.9, 'revolver', { wet: 0.55 });

  // frightened people
  add(0.62, 'gasp1', 0.62, 'maya'); add(1.05, 'gasp3', 0.55, 'leo'); add(0.45, 'cloth2', 0.4, 'maya'); add(9.66, 'gasp3', 0.6, 'leo'); add(34.92, 'gasp2', 0.62, 'wren'); add(47.24, 'gasp1', 0.5, 'maya'); add(47.27, 'gasp3', 0.46, 'leo'); add(47.52, 'scream', 0.70, 'maya', { wet: 0.75 });
  // the rest of the room, only just loud enough to notice
  add(3.3, 'gasp3', 0.34, 'arjun'); add(9.72, 'gasp1', 0.36, 'grace'); add(35.1, 'gasp3', 0.30, 'kit'); add(47.28, 'gasp2', 0.42, 'nina'); add(47.5, 'gasp1', 0.42, 'grace'); add(47.62, 'cloth3', 0.5, 'marcus'); add(47.66, 'cloth2', 0.45, 'arjun');
  const breath: Record<string, [number, number]> = { maya: [1.55, 0.2], leo: [1.32, 0.7], pell: [2.1, 0.4], theo: [1.9, 0.9], voss: [1.9, 0.1], ines: [1.9, 0.6], dom: [1.9, 1.2], wren: [1.9, 1.5], walter: [2.4, 0.3], grace: [1.7, 0.8], marcus: [1.8, 0.5], arjun: [1.4, 0.2], nina: [1.25, 0.9], helen: [2.0, 1.1], kit: [1.6, 0.6], samuel: [2.2, 1.0] };
  for (const [who, [p, o]] of Object.entries(breath)) { let i = 0; for (let t = o; t < 47.4; t += p * (0.92 + rnd() * 0.16)) { if (!LINES.some((l) => l.who === who && t + 0.5 > l.t && t < l.t + l.len)) add(t, `breath${(i++ % 3) + 1}`, 0.26, who, { near: true, wet: 0.12 }); } }
  for (const who of Object.keys(breath)) for (let t = 0.1; t < 47.6; t += 0.62) add(t, 'heart', 0.40, who, { self: true, wet: 0 });

  // words
  for (const l of LINES) add(l.t, l.id, l.near ? 0.42 : 0.48, l.who, { line: true, near: l.near, wet: l.near ? 0.10 : 0.22 });

  // the last second
  add(47.15, 'burst', 0.95, 'duffel', { big: true, wet: 0.6 }); add(47.20, 'notes', 0.40, 'duffel'); add(47.45, 'shotgun', 1.25, 'shotgun', { big: true, wet: 0.95 }); add(47.47, 'glass', 0.85, 'shard', { big: true, wet: 0.6 }); add(47.52, 'cup', 0.40, 'cup');
  add(47.985, 'pistol', 1.10, 'pistol', { big: true, wet: 0.95 }); add(47.9865, 'revolver', 1.0, 'revolver', { big: true, wet: 0.95 });
  return L;
}
