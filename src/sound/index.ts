import * as THREE from 'three';
import { bytes } from '../engine/assets';
import type { Stage } from '../engine/stage';
import { PEOPLE } from '../engine/world';
import { get, set, type Caption } from '../state';
import { Engine, type Bank, type Ear, type Ev } from './engine';
import { LINES, type Line } from './lines';
import { score } from './score';

/** Cuts the one sound file into its clips. A short beep at the start shows where the browser's decoder put the beginning. */
export async function loadBank(read: (name: string) => Promise<ArrayBuffer>): Promise<Bank> {
  const [idx, a, b] = await Promise.all([read('sound.json'), read('sound.mp3'), read('bed.mp3')]), at = JSON.parse(new TextDecoder().decode(idx)) as Record<string, [number, number]>;
  const c = new OfflineAudioContext(1, 1, 44100), [A, B] = await Promise.all([c.decodeAudioData(a), c.decodeAudioData(b)]);
  const start = (x: AudioBuffer) => { const d = x.getChannelData(0), n = Math.min(d.length, x.sampleRate * 0.4); for (let i = 0; i < n; i++) if (Math.abs(d[i]) > 0.25) return i / x.sampleRate; return 0.1; };
  const sa = start(A), sb = start(B), cut = (x: AudioBuffer, s: number, [o, len]: [number, number]) => { const sr = x.sampleRate, i = Math.round((s + o) * sr), n = Math.round(len * sr), out = c.createBuffer(x.numberOfChannels, n, sr); for (let k = 0; k < x.numberOfChannels; k++) out.copyToChannel(x.getChannelData(k).subarray(i, i + n) as Float32Array<ArrayBuffer>, k); return out; };
  const { hold, freeze, ...clips } = at; return { clip: Object.fromEntries(Object.entries(clips).map(([k, v]) => [k, cut(A, sa, v)])), hold: cut(B, sb, hold), freeze: cut(B, sb, freeze) };
}

const CLOSE = 2.2, PERSON = new Set<string>(PEOPLE), v = new THREE.Vector3(), q = new THREE.Vector3();
class Room {
  private c?: AudioContext; private e?: Engine; private score: Ev[] = []; private stage?: Stage; private pre?: Promise<Bank | null>; private on = false; private wantOpen = 0; private hold = 0;
  private was = NaN; private sp = 0; private still = 0; private rep: { line: Line; until: number } | null = null; private wait = 0; private shown = '';
  bind(s: Stage) { this.stage = s; }
  /** fetched once the picture is up, so the sound never delays it */
  preload() { return (this.pre ??= loadBank((n) => bytes(n, true)).catch((e) => { console.warn('The sound could not be loaded', e); return null; })); }
  private ear(): Ear {
    const s = this.stage!, c = s.cam, f = v.set(0, 0, -1).applyQuaternion(c.quaternion).toArray() as [number, number, number], u = v.set(0, 1, 0).applyQuaternion(c.quaternion).toArray() as [number, number, number], g = get();
    return { p: c.position.toArray() as [number, number, number], f, u, mode: s.mode, id: s.id, hush: g.board || g.phase !== 'play', at: (id) => { if (PERSON.has(id)) s.world.actors[id].head.getWorldPosition(q); else if (s.spots[id]) s.spots[id].at(s.t, q); return q.toArray() as [number, number, number]; } };
  }
  /** opening: the visitor walks in on the last echo of two shots */
  start(opening = false) {
    this.on = true; clearTimeout(this.hold); if (opening) this.wantOpen = performance.now();
    if (this.c) { void this.c.resume(); this.e?.fade(true); return; }
    try { this.c = new AudioContext({ latencyHint: 'interactive' }); } catch { return; /* no sound device */ } const c = this.c; void c.resume();
    void this.preload().then((bank) => { if (!bank) return; this.score = score((k) => bank.clip[k]?.duration ?? 0); this.e = new Engine(c, bank, this.score); if (this.on) this.e.fade(true, 0.12); });
    const wake = () => { if (this.on && c.state === 'suspended') void c.resume(); }; addEventListener('pointerdown', wake); addEventListener('keydown', wake);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.e?.fade(false, 0.1); else if (this.on) this.e?.fade(true); });
  }
  stop() { this.on = false; const c = this.c; if (!c) return; this.e?.fade(false, 0.08); clearTimeout(this.hold); this.hold = window.setTimeout(() => { if (!this.on) void c.suspend(); }, 700); }
  /** Clicking a person while time stands still brings back the last thing they said out loud. */
  person(id: string) { if (!PERSON.has(id) || this.still < 0.25) return; const t = this.stage!.t, said = [...LINES].reverse().filter((x) => x.who === id && x.t <= t + 0.01), l = said.find((x) => !x.near || t - x.t < 5) ?? said[0]; this.rep = l ? { line: l, until: 0 } : null; this.wait = l ? 0.85 : 0; }
  hush() { this.rep = null; }
  tick(dt: number) {
    const s = this.stage; if (!s) return; const t = s.t, g = get(), now = performance.now() / 1000;
    const raw = Number.isNaN(this.was) || dt <= 0 ? 0 : Math.abs(t - this.was) / dt; this.was = t; this.sp += (raw - this.sp) * 0.4; if (raw < 1e-4) this.still += dt; else { this.still = 0; this.rep = null; }
    const ear = this.ear();
    if (this.e && this.c && this.c.state === 'running') { if (this.wantOpen) { if (performance.now() - this.wantOpen < 2500 && s.t > 47.99) this.e.open(ear); this.wantOpen = 0; } this.e.tick(this.c.currentTime, dt, t, ear); }
    // someone's last words, brought back
    const r = this.rep; if (r && !r.until && (this.wait -= dt) <= 0) { if (g.phase !== 'play' || s.mode !== 'focus' || s.id !== r.line.who) this.rep = null; else { r.until = now + r.line.len + 1.2; const e = this.score.find((x) => x.c === r.line.id); if (e && this.on) this.e?.say(e, ear); } } else if (r && r.until && (now > r.until || s.id !== r.line.who)) this.rep = null;
    // the words on screen
    let L: Caption[] = []; if (this.rep?.until) { const l = this.rep.line; L = [{ id: l.id, who: l.who, text: l.text, at: l.t }]; }
    else if (g.phase === 'play' && this.sp < 3.2 && this.sp > 0.02 || this.still > 0 && this.still < 2.2 && this.shown && g.phase === 'play') L = LINES.filter((l) => t >= l.t - 0.02 && t < l.t + l.len + 0.55 && (!l.near || this.near(l, ear))).filter((l, i, a) => !a.slice(i + 1).some((m) => m.who === l.who || t > l.t + l.len)).slice(-2).map((l) => ({ id: l.id, who: l.who, text: l.text }));
    const key = L.map((l) => l.id + (l.at ?? '')).join(); if (key !== this.shown) { this.shown = key; set({ captions: L }); }
  }
  private near(l: Line, ear: Ear) { if (ear.id === l.who && ear.mode !== 'orbit') return true; const p = ear.at(l.who); return Math.hypot(p[0] - ear.p[0], p[1] - ear.p[1], p[2] - ear.p[2]) < CLOSE; }
}
export const room = new Room();
