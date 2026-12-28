import { useSyncExternalStore } from 'react';
import type { ClueId, SuspectId } from './case/case';
import type { Mode, Tier } from './engine/stage';

/** words on screen; at: when it was said, if it is being brought back */
export interface Caption { id: string; who: string; text: string; at?: number }
export interface State {
  phase: 'loading' | 'title' | 'play' | 'reveal' | 'closed' | 'failed'; progress: number; error: string;
  mode: Mode; id: string | null; t: number; s: number; playing: boolean;
  found: ClueId[]; seen: string[]; board: boolean; tab: 'evidence' | 'room'; suspect: SuspectId | null; pins: ClueId[]; verdict: null | { ok: boolean; id: SuspectId; strong: boolean };
  hover: { id: string; x: number; y: number } | null; markers: boolean; sound: boolean; subs: boolean; captions: Caption[]; flip: boolean; tier: Tier; auto: boolean; toast: { id: ClueId; n: number } | null; help: boolean; settings: boolean; soft: boolean; strong: boolean; did: { look: boolean; scroll: boolean; click: boolean };
}
const KEY = 'blackbox-case';
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } })();
let S: State = { phase: 'loading', progress: 0, error: '', mode: 'orbit', id: null, t: 48, s: 1, playing: false, found: saved.found ?? [], seen: saved.seen ?? [], board: false, tab: 'evidence', suspect: null, pins: [], verdict: null, hover: null, markers: true, sound: saved.sound ?? true, subs: saved.subs ?? true, captions: [], flip: saved.flip ?? false, tier: 3, auto: true, toast: null, help: false, settings: false, soft: false, strong: false, did: saved.did ?? { look: false, scroll: false, click: false } };
const L = new Set<() => void>();
export const get = () => S;
export const set = (p: Partial<State>) => { S = { ...S, ...p }; if (p.found || p.seen || p.sound !== undefined || p.subs !== undefined || p.flip !== undefined || p.did) try { localStorage.setItem(KEY, JSON.stringify({ found: S.found, seen: S.seen, sound: S.sound, subs: S.subs, flip: S.flip, did: S.did })); } catch { /* private window */ } L.forEach((f) => f()); };
const sub = (f: () => void) => { L.add(f); return () => { L.delete(f); }; };
export const use = <T,>(f: (s: State) => T): T => useSyncExternalStore(sub, () => f(S));
