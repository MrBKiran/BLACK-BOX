import { BY_ID, CLUES, CULPRIT, ENTITIES, REVEAL,  type ClueId, type Moment, type SuspectId } from './case/case';
import { Stage, toScroll } from './engine/stage';
import { get, set } from './state';
import { play as chime, type SoundName } from './vendor/bencho/sounds';
import { room } from './sound';

export let stage: Stage; export const bind = (s: Stage) => { stage = s; };
export const ping = (n: SoundName, volume = 0.8, pitch = 1) => { if (get().sound && get().phase !== 'loading') chime(n, { volume, pitch }); };
const wide = () => innerWidth > 820;
export const layout = () => { if (stage) stage.shift = get().mode === 'focus' && get().phase !== 'reveal' ? (wide() ? [0.27, 0] : [0, -0.42]) : [0, 0]; };

const done = (k: 'look' | 'scroll' | 'click') => { const d = get().did; if (!d[k]) set({ did: { ...d, [k]: true } }); };
export const didLook = () => done('look');
export function open(id: string) { const s = get(); done('click'); set({ mode: 'focus', id, board: false, settings: false, hover: null, seen: s.seen.includes(id) ? s.seen : [...s.seen, id] }); layout(); stage.focus(id); ping('whisk', 0.7); room.person(id); }
export function enter(id: string) { const s = get(); done('click'); set({ mode: 'view', id, board: false, hover: null, seen: s.seen.includes(id) ? s.seen : [...s.seen, id] }); layout(); stage.view(id); ping('float', 0.8); }
export function leave() { set({ mode: 'orbit', id: null, hover: null }); layout(); stage.orbit(); ping('toss', 0.8); }
export function back() { const s = get(); if (s.settings || s.help) set({ settings: false, help: false }); else if (s.board) set({ board: false }); else if (s.mode === 'view' && s.id) open(s.id); else if (s.mode === 'focus') leave(); }
export function scrub(ds: number) { stop(); stage.scrub(ds); if (Math.abs(ds) > 0.004) done('scroll'); }
export function toS(v: number) { stop(); stage.sTo = Math.min(1, Math.max(0, v)); stage.touch(); done('scroll'); }
export function goto(t: number) { stop(); stage.seek(t); done('scroll'); ping('tick', 0.8); }
export function show(m: Moment) { set({ board: false, verdict: null }); goto(m.t); if (m.as) enter(m.as); else if (m.look) open(m.look); }
export function run() { if (stage.t >= 47.99) { stage.seek(0, true); } stage.rate = 1; set({ playing: true }); ping('latch', 0.7); }
export function stop() { if (stage) stage.rate = 0; if (get().playing) set({ playing: false }); }

let n = 0, timer = 0;
export function find(id: ClueId, quiet = false) { const s = get(); if (s.found.includes(id)) return; set({ found: [...s.found, id], toast: quiet ? s.toast : { id, n: ++n } }); ping('till', 0.9); if (!quiet) { clearTimeout(timer); timer = window.setTimeout(() => set({ toast: null }), 5200); } }
/** Some things are only learned by watching the right seconds through the right eyes. */
let held = 0;
export function witness(dt: number) { const s = get(); if (s.phase !== 'play' || s.mode !== 'view' || !s.id) { held = 0; return; } const w = BY_ID[s.id]?.witness; if (!w || s.found.includes(w.clue)) return; if (s.t >= w.from && s.t <= w.to && stage.settled) { held += dt; if (held > 0.8) { held = 0; find(w.clue); } } else held = 0; }

export function pin(id: ClueId) { const p = get().pins; ping(p.includes(id) ? 'plop' : 'clack', 0.5); set({ pins: p.includes(id) ? p.filter((x) => x !== id) : p.length < 3 ? [...p, id] : [...p.slice(1), id] }); }
export function accuse() { const s = get(); if (!s.suspect || s.pins.length < 3) return; const c = s.pins.map((p) => CLUES[p]), hits = c.filter((x) => x.points === CULPRIT || x.id === 'tray'), groups = new Set(hits.map((x) => x.group)); const ok = s.suspect === CULPRIT; set({ verdict: { ok, id: s.suspect as SuspectId, strong: ok && hits.length === 3 && groups.size >= 2 } }); ping(ok ? 'landed' : 'buzz', 0.9); }
export function reveal() { stop(); set({ strong: !!get().verdict?.strong, phase: 'reveal', board: false, verdict: null, mode: 'orbit', id: null }); layout(); }
export function finish() { stop(); set({ phase: 'closed', mode: 'orbit', id: null }); layout(); stage.orbit(); stage.seek(48); }
export function again() { set({ found: [], seen: [], pins: [], suspect: null, verdict: null, phase: 'play', mode: 'orbit', id: null, board: false }); layout(); stage.seek(48); stage.orbit(); }
export function begin() { stage.lower = 0; set({ phase: 'play' }); if (get().sound) room.start(true); }
/** The one switch for everything you can hear. */
export function hear(on: boolean) { set({ sound: on }); if (on) { room.start(); ping('tick'); } else room.stop(); }
export const visibleNow = () => ENTITIES.filter((e) => !e.hiddenBy || get().seen.includes(e.hiddenBy) || get().seen.includes(e.id));
export { REVEAL, toScroll };
