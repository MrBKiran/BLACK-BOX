/**
 * Plays the robbery's sound the way a tape plays: every sound belongs to a moment, and its speed and direction
 * follow the visitor's hand on time. When time stops the tape winds down and only the held note is left.
 */
export interface Ev { t: number; c: string; g: number; /** the person or thing it comes from */ at: string | [number, number, number]; near?: boolean; self?: boolean; big?: boolean; line?: boolean; wet?: number; len: number }
export interface Bank { clip: Record<string, AudioBuffer>; hold: AudioBuffer; freeze: AudioBuffer }
export interface Ear { p: [number, number, number]; f: [number, number, number]; u: [number, number, number]; mode: 'orbit' | 'focus' | 'view'; id: string | null; at: (id: string) => [number, number, number]; hush?: boolean }
interface Voice { e: Ev; src: AudioBufferSourceNode; g: GainNode; pan: PannerNode; dir: 1 | -1; a: number; rate: number; free: boolean; own: boolean }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), smooth = (a: number, b: number, x: number) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const FAST = 3, MAX = 22;

/** The hall's echo: stone walls and a high ceiling. A few hard reflections, then a long tail that loses its brightness first. */
export function hall(c: BaseAudioContext) {
  const sr = c.sampleRate, n = Math.floor(sr * 2.7), b = c.createBuffer(2, n, sr); let seed = 9; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let k = 0; k < 2; k++) {
    const d = b.getChannelData(k); let l1 = 0, l2 = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, open = 0.62 * Math.exp(-t * 1.5) + 0.05, w = rnd(); l1 += (w - l1) * open; l2 += (l1 - l2) * Math.min(1, open * 1.6); const env = Math.exp(-6.9 * t / 2.3) * Math.min(1, Math.max(0, t - 0.012) * 26); d[i] = l2 * env / Math.sqrt(open); }
    for (const [ms, g] of [[13, 0.62], [19, 0.5], [27, 0.46], [34, 0.40], [43, 0.34], [51, 0.30], [66, 0.24], [83, 0.2]]) { const i = Math.floor((ms + (k ? 1.7 : 0) * (1 + ms / 40)) * sr / 1000), s = rnd() > 0 ? 1 : -1; d[i] += g * s * 1.6; d[i + 1] += g * s * 0.9; d[i + 2] += g * s * 0.35; }
  }
  return b;
}

export class Engine {
  private dry: GainNode; private wet: GainNode; private lo: BiquadFilterNode; private hi: BiquadFilterNode; out: GainNode; private holdG: GainNode; private freezeG: GainNode; private airG: GainNode; private airF: BiquadFilterNode;
  private back = new Map<AudioBuffer, AudioBuffer>(); private live: Voice[] = []; private gone = new Set<Ev>(); private was = NaN; private v = 0; private still = 0; private stopped = true; started = 0;
  constructor(private c: BaseAudioContext, private bank: Bank, private score: Ev[]) {
    score.sort((a, b) => a.t - b.t);
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.16; const make = c.createGain(); make.gain.value = 0.80;
    this.out = c.createGain(); this.out.gain.value = 0; this.lo = c.createBiquadFilter(); this.lo.type = 'lowpass'; this.lo.frequency.value = 20000; this.lo.Q.value = 0.4; this.hi = c.createBiquadFilter(); this.hi.type = 'highpass'; this.hi.frequency.value = 20; this.hi.Q.value = 0.4;
    this.hi.connect(this.lo).connect(this.out).connect(lim).connect(make).connect(c.destination);
    this.dry = c.createGain(); this.dry.connect(this.hi); const rv = c.createConvolver(); rv.buffer = hall(c); this.wet = c.createGain(); const wg = c.createGain(); wg.gain.value = 1.15; this.wet.connect(rv).connect(wg).connect(this.hi);
    const loop = (b: AudioBuffer) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.25; s.loopEnd = 0.25 + 10; g.gain.value = 0; s.connect(g).connect(this.out); s.start(0, 0.25); return g; }; this.holdG = loop(bank.hold); this.freezeG = loop(bank.freeze);
    const n = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; for (let i = 0; i < 4000; i++) { const u = i / 4000; d[i] = d[i] * u + d[d.length - 4000 + i] * (1 - u); }
    const s = c.createBufferSource(); s.buffer = n; s.loop = true; s.loopEnd = 3 - 4000 / c.sampleRate; this.airF = c.createBiquadFilter(); this.airF.type = 'bandpass'; this.airF.frequency.value = 420; this.airF.Q.value = 0.5; this.airG = c.createGain(); this.airG.gain.value = 0; s.connect(this.airF).connect(this.airG).connect(this.hi); s.start();
  }
  fade(on: boolean, tau = 0.25) { this.out.gain.setTargetAtTime(on ? 1 : 0, this.c.currentTime, tau); }
  private reversed(b: AudioBuffer) { let r = this.back.get(b); if (!r) { r = this.c.createBuffer(1, b.length, b.sampleRate); const d = r.getChannelData(0); d.set(b.getChannelData(0)); d.reverse(); this.back.set(b, r); } return r; }
  private pos(e: Ev, ear: Ear): [number, number, number] { return typeof e.at === 'string' ? ear.at(e.at) : e.at; }
  private place(p: PannerNode, x: [number, number, number], ear: Ear, now: number, first: boolean, own: boolean) { const q = own ? [ear.p[0] + ear.f[0] * 0.25, ear.p[1] - 0.12, ear.p[2] + ear.f[2] * 0.25] : x; for (const [k, a] of [p.positionX, p.positionY, p.positionZ].entries()) first ? (a.value = q[k]) : a.setTargetAtTime(q[k], now, 0.04); }
  private start(e: Ev, dir: 1 | -1, a: number, rate: number, free: boolean, ear: Ear, now: number, level = 1) {
    const b = this.bank.clip[e.c]; if (!b) return; if (this.live.length >= MAX) { let w = 0; this.live.forEach((x, i) => { if (x.e.g < this.live[w].e.g) w = i; }); if (this.live[w].e.g > e.g) return; this.cut(this.live[w], now, 0.02); }
    const c = this.c, src = c.createBufferSource(), g = c.createGain(), pan = c.createPanner(), send = c.createGain(), own = ear.mode === 'view' && ear.id === e.at; src.buffer = dir > 0 ? b : this.reversed(b); src.playbackRate.value = rate;
    pan.panningModel = e.big || e.line ? 'HRTF' : 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = 2.6; pan.rolloffFactor = e.big ? 0.32 : e.line ? 0.5 : 0.55; this.place(pan, this.pos(e, ear), ear, now, true, own);
    const d = Math.hypot(...this.pos(e, ear).map((x, k) => x - ear.p[k])), off = dir > 0 ? a : b.duration - a, soft = a > 0.03 && dir > 0; g.gain.value = soft ? 0 : e.g * level; if (soft) g.gain.setTargetAtTime(e.g * level, now, 0.012);
    send.gain.value = (e.wet ?? 0.42) * (own ? 0.35 : clamp(0.35 + d / 14, 0.35, 1)); src.connect(g); g.connect(pan).connect(this.dry); g.connect(send).connect(this.wet); src.start(now, clamp(off, 0, b.duration - 0.005)); this.started++;
    const v: Voice = { e, src, g, pan, dir, a, rate, free, own }; src.onended = () => { this.drop(v); }; this.live.push(v); return v;
  }
  private drop(v: Voice) { const i = this.live.indexOf(v); if (i >= 0) this.live.splice(i, 1); }
  private cut(v: Voice, now: number, tau: number) { v.g.gain.cancelScheduledValues(now); v.g.gain.setTargetAtTime(0, now, tau); try { v.src.stop(now + tau * 7); } catch { /* already over */ } this.drop(v); }
  /** time stops: everything that is sounding winds down like a tape, but a blow is allowed to land first */
  private wind(now: number) { for (const v of [...this.live]) { if (v.free && v.e.line && v.rate === 1) continue; const w = v.e.big && v.dir > 0 ? Math.max(0, 0.34 - v.a) : 0; v.src.playbackRate.cancelScheduledValues(now); v.src.playbackRate.setValueAtTime(clamp(v.rate, 0.5, 1.6), now); v.src.playbackRate.setTargetAtTime(0.10, now + w, 0.42); v.g.gain.setTargetAtTime(0, now + w + 0.1, 0.34); try { v.src.stop(now + w + 2.6); } catch { /* over */ } this.drop(v); this.gone.add(v.e); } }
  private audible(e: Ev, ear: Ear) { const own = ear.mode === 'view' && ear.id === e.at; if (e.self) return own; if (!e.near) return true; if (own || (ear.mode === 'focus' && ear.id === e.at)) return true; const p = this.pos(e, ear); return Math.hypot(p[0] - ear.p[0], p[1] - ear.p[1], p[2] - ear.p[2]) < 2.2; }
  /** One person's words on their own, outside time: what they said last. */
  say(e: Ev, ear: Ear) { for (const v of [...this.live]) if (v.free && v.e.line) this.cut(v, this.c.currentTime, 0.05); this.start({ ...e, wet: 0.4 }, 1, 0, 1, true, ear, this.c.currentTime, 1); }
  /** The first thing a visitor hears: two shots, already dying away, and then nothing moves. */
  open(ear: Ear) { const now = this.c.currentTime; for (const e of this.score) if (e.c === 'pistol' || e.c === 'revolver') this.start(e, 1, 0, 1, true, ear, now, 0.7); else if (e.c === 'glass') this.start(e, 1, 0.5, 1, true, ear, now, 0.7); this.wind(now); this.gone.clear(); }
  tick(now: number, dt: number, t: number, ear: Ear) {
    const c = this.c, l = c.listener; dt = clamp(dt, 1 / 240, 0.25);
    const set = (p: AudioParam | undefined, x: number) => p?.setTargetAtTime(x, now, 0.05); if (l.positionX) { set(l.positionX, ear.p[0]); set(l.positionY, ear.p[1]); set(l.positionZ, ear.p[2]); set(l.forwardX, ear.f[0]); set(l.forwardY, ear.f[1]); set(l.forwardZ, ear.f[2]); set(l.upX, ear.u[0]); set(l.upY, ear.u[1]); set(l.upZ, ear.u[2]); } else { (l as any).setPosition(...ear.p); (l as any).setOrientation(...ear.f, ...ear.u); }
    // what the ears are inside of
    const v = ear.mode === 'view' ? ear.id : null, [hp, lp] = v === 'camera' ? [340, 3100] : v === 'duffel' || v === 'case' ? [20, 620] : v === 'bullet9' || v === 'bullet38' ? [20, 2400] : v === 'phone' || v === 'planter' ? [60, 7000] : [20, 20000]; this.hi.frequency.setTargetAtTime(hp, now, 0.12); this.lo.frequency.setTargetAtTime(lp, now, 0.12);
    const a = this.was; this.was = t; if (Number.isNaN(a)) { this.level(now, 0, t, ear); return; }
    const jump = Math.abs(t - a) > 4 || (Math.abs(t - a) > 1.2 && dt < 0.03); if (jump) { for (const x of [...this.live]) this.cut(x, now, 0.03); this.gone.clear(); this.v = 0; this.level(now, 0, t, ear); return; }
    const raw = (t - a) / dt; this.v += (raw - this.v) * (Math.abs(raw) < 1e-4 ? 0.6 : 0.55); const sp = Math.abs(this.v), dir: 1 | -1 = this.v >= 0 ? 1 : -1;
    if (Math.abs(raw) < 1e-4) this.still += dt; else this.still = 0; const moving = sp > 0.06 && this.still < 0.05;
    if (!moving) { if (!this.stopped) { this.stopped = true; this.wind(now); this.gone.clear(); } this.level(now, 0, t, ear); return; } this.stopped = false;
    for (const x of [...this.live]) { if (x.free && x.e.line && x.rate === 1) { this.cut(x, now, 0.08); continue; }
      this.place(x.pan, this.pos(x.e, ear), ear, now, false, x.own); x.a += x.rate * dt * x.dir; const want = t - x.e.t;
      if (x.dir !== dir) { this.cut(x, now, 0.02); this.gone.delete(x.e); continue; } if (x.free) continue;
      if (want < -0.02 || want > x.e.len + 0.3) { this.cut(x, now, 0.03); continue; }
      const drift = (want - x.a) * dir, r = clamp(sp + drift * 2.5, 0.25, FAST + 0.4); if (Math.abs(r - x.rate) > 0.01) { x.rate = r; x.src.playbackRate.setTargetAtTime(r, now, 0.03); } }
    let fresh = 0; const lo = Math.min(a, t) - 5.2, hi = Math.max(a, t);
    for (const e of this.score) { if (e.t < lo) continue; if (e.t > hi) break; const in_ = t - e.t, inside = in_ >= 0 && in_ < e.len; if (!inside && !(sp > FAST && a < e.t !== t < e.t)) { this.gone.delete(e); continue; }
      if (this.gone.has(e) || this.live.some((x) => x.e === e) || !this.audible(e, ear)) continue;
      if (sp <= FAST) { if (e.len - in_ < 0.05 && dir > 0) continue; this.start(e, dir, in_, clamp(sp, 0.3, FAST), false, ear, now, 0.5 + 0.5 * Math.min(1, sp)); this.gone.add(e); }
      else if (e.big || (fresh < 2 && e.g > 0.28)) { // flying through time: only the start of things, as they go by
        if (dir > 0) { if (!(a < e.t && t >= e.t)) continue; this.start(e, 1, 0, FAST, true, ear, now, 0.7); } else { if (in_ > sp * 0.2 && t >= e.t) continue; this.start(e, -1, clamp((Math.max(0, in_) / sp) * FAST, 0.12, e.len), FAST, true, ear, now, 0.7); } this.gone.add(e); fresh++; } }
    this.level(now, sp, t, ear);
  }
  /** The bed: air while time moves, wind when it flies, a held note when it stands still. */
  private level(now: number, sp: number, t: number, ear: Ear) { const h = 1 - clamp(sp / 0.5, 0, 1), end = smooth(46.9, 47.55, t), q = ear.hush ? 0.4 : 1, tau = h > 0.5 ? 0.45 : 0.10;
    this.holdG.gain.setTargetAtTime(h * 0.16 * (1 - end * 0.45) * q, now, tau); this.freezeG.gain.setTargetAtTime(h * end * 0.23 * q, now, tau); this.airG.gain.setTargetAtTime(sp > 0.06 ? 0.022 + clamp((sp - 1.4) / 9, 0, 1) * 0.11 : 0.006, now, 0.09); this.airF.frequency.setTargetAtTime(420 + clamp(sp - 1, 0, 14) * 110, now, 0.09); }
}
