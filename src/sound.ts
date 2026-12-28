/** Things that make a noise when time passes over them. Going backwards plays them backwards. */
const EVENTS: [number, 'burst' | 'shotgun' | 'glass' | 'shot'][] = [[47.15, 'burst'], [47.45, 'shotgun'], [47.47, 'glass'], [47.99, 'shot'], [47.9915, 'shot']];
/** A quiet room tone made in the browser: air, a low hum, and a faint ring that rises as time moves. */
class Room {
  private c?: AudioContext; private g?: GainNode; private f?: BiquadFilterNode; private r?: GainNode; private o?: OscillatorNode;
  private bufs = new Map<string, AudioBuffer>(); private was = 48;
  private make(kind: string, back: boolean) {
    const key = kind + back, hit = this.bufs.get(key); if (hit) return hit; const c = this.c!, sr = c.sampleRate, len = kind === 'glass' ? 1.1 : kind === 'burst' ? 0.8 : 1.5, n = Math.floor(sr * len), b = c.createBuffer(1, n, sr), d = b.getChannelData(0); let lp = 0, lp2 = 0;
    const [cut, decay, thump, hz] = { shotgun: [0.32, 6, 1.1, 46], shot: [0.42, 8, 0.8, 70], burst: [0.10, 7, 0.7, 58], glass: [0.9, 9, 0, 0] }[kind] ?? [0.3, 6, 1, 50]; const tones = Array.from({ length: 14 }, () => [2200 + Math.random() * 6200, Math.random() * 0.45, 9 + Math.random() * 16]);
    for (let i = 0; i < n; i++) { const t = i / sr, w = Math.random() * 2 - 1; lp += (w - lp) * cut; lp2 += (lp - lp2) * 0.045; let v = lp * Math.exp(-t * decay) + lp2 * 2.2 * Math.exp(-t * 2.4) + thump * Math.sin(6.283 * hz * t * (1 - t * 0.25)) * Math.exp(-t * 9); if (kind === 'glass') { v *= 0.35; for (const [f, at, k] of tones) if (t > at) v += Math.sin(6.283 * f * (t - at)) * Math.exp(-(t - at) * k) * 0.09; } d[i] = v * Math.min(1, t * 900) * Math.min(1, (len - t) * 12); }
    if (back) d.reverse(); this.bufs.set(key, b); return b;
  }
  private hit(kind: string, back: boolean) { const c = this.c!, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.make(kind, back); g.gain.value = kind === 'glass' ? 0.16 : kind === 'burst' ? 0.30 : 0.36; s.connect(g).connect(this.g!); s.start(); }
  start() {
    if (this.c) { void this.c.resume(); this.g!.gain.setTargetAtTime(1, this.c.currentTime, 0.8); return; }
    try {
      const c = (this.c = new AudioContext()), g = (this.g = c.createGain()); g.gain.value = 0; g.connect(c.destination); g.gain.setTargetAtTime(1, c.currentTime, 1.6);
      const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.015; d[i] = b * 6; } for (let i = 0; i < 4000; i++) { const u = i / 4000; d[i] = d[i] * u + d[d.length - 4000 + i] * (1 - u); }
      const s = c.createBufferSource(); s.buffer = n; s.loop = true; s.loopEnd = 4 - 4000 / c.sampleRate; const f = (this.f = c.createBiquadFilter()); f.type = 'lowpass'; f.frequency.value = 260; const sg = c.createGain(); sg.gain.value = 0.055; s.connect(f).connect(sg).connect(g); s.start();
      for (const [hz, v] of [[54, 0.020], [81.2, 0.009], [108.4, 0.005]] as const) { const o = c.createOscillator(); o.frequency.value = hz; const q = c.createGain(); q.gain.value = v; o.connect(q).connect(g); o.start(); }
      const o = (this.o = c.createOscillator()); o.type = 'sine'; o.frequency.value = 420; const r = (this.r = c.createGain()); r.gain.value = 0; o.connect(r).connect(g); o.start();
    } catch { /* no audio device */ }
  }
  stop() { if (this.c) this.g!.gain.setTargetAtTime(0, this.c.currentTime, 0.25); }
  /** v: how fast time is moving, 0 to 1 */
  move(v: number, t: number) { const a = this.was; this.was = t; if (!this.c || !this.f) return; if (a !== t && Math.abs(a - t) < 1.5) { let k = 0; for (const [e, kind] of EVENTS) if ((a < e && t >= e) || (a >= e && t < e)) if (k++ < 3) this.hit(kind, t < a); } const n = this.c.currentTime; this.f.frequency.setTargetAtTime(260 + v * 1500, n, 0.08); this.r!.gain.setTargetAtTime(v * 0.010, n, 0.06); this.o!.frequency.setTargetAtTime(300 + t * 5, n, 0.05); }
}
export const room = new Room();
