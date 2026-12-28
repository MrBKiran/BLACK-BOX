/* Based on Time scrubber from Bencho (https://bencho.dev), MIT licence, © Lorenzo Cabra.
   Kept: the ruler that slides under a fixed mark, one spring for the throw and the snap, ticks that fall
   away like the face of a dial, and the rolling digits. Changed: it runs along the robbery's own uneven
   time scale, is driven from outside, and carries marks for things that have been found. */
import { useEffect, useRef } from 'react';
import './TimeRuler.css';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const SPAN = 3000;

export function Digit({ d }: { d: string }) {
  const prev = useRef(d), flip = useRef<boolean | null>(null);
  if (prev.current !== d) { prev.current = d; flip.current = !flip.current; }
  return (
    <span className="tms-col"><span className="tms-strip" data-flip={flip.current === null ? undefined : flip.current ? 'a' : 'b'} style={{ transform: `translateY(${-Number(d) * 1.5}em)` }}>
      {'0123456789'.split('').map((n) => <span key={n}>{n}</span>)}
    </span></span>
  );
}
export const Digits = ({ text }: { text: string }) => <span className="tms-time" aria-hidden="true">{text.split('').map((c, i) => (/\d/.test(c) ? <Digit key={i} d={c} /> : <span key={i} className="tms-colon">{c}</span>))}</span>;

export interface Tick { s: number; kind: 'hour' | 'quarter' | 'five'; label?: string }
export interface Mark { s: number; text: string; on: boolean }
export function TimeRuler({ s, ticks, marks, onChange, onStep, onMark, value, still }: { s: number; ticks: Tick[]; marks: Mark[]; onChange: (s: number) => void; onStep: (dir: number, big: boolean) => void; onMark: (m: Mark) => void; value: string; still: boolean }) {
  const box = useRef<HTMLDivElement>(null), raf = useRef(0), drag = useRef<null | { x: number; t: number; v: number; far: number }>(null), pos = useRef(s); pos.current = s;
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const half = (box.current?.offsetWidth ?? 620) / 2;
  const fling = (v: number) => { let u = pos.current; const land = clamp(u + v * 14, 0, 1); if (still || Math.abs(v) < 0.0004) return; const f = () => { u += (land - u) * 0.12; onChange(u); if (Math.abs(land - u) > 0.0004) raf.current = requestAnimationFrame(f); }; raf.current = requestAnimationFrame(f); };
  return (
    <div ref={box} className="tms-ruler" role="slider" tabIndex={0} aria-label="Time" aria-valuetext={value} aria-valuenow={Math.round(s * 1000)} aria-valuemin={0} aria-valuemax={1000}
      onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* a scripted pointer */ } cancelAnimationFrame(raf.current); drag.current = { x: e.clientX, t: performance.now(), v: 0, far: 0 }; }}
      onPointerMove={(e) => { const g = drag.current; if (!g) return; const now = performance.now(), d = -(e.clientX - g.x) / SPAN, dt = Math.max(1, now - g.t) / 16.67; g.v = g.v * 0.5 + (d / dt) * 0.5; g.x = e.clientX; g.t = now; g.far += Math.abs(d) * SPAN; if (d) onChange(clamp(pos.current + d, 0, 1)); }}
      onPointerUp={(e) => { const g = drag.current; drag.current = null; try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* never captured */ } if (!g) return; if (g.far < 4) { const r = e.currentTarget.getBoundingClientRect(); onChange(clamp(pos.current + (e.clientX - r.left - r.width / 2) / SPAN, 0, 1)); } else fling(performance.now() - g.t > 80 ? 0 : g.v); }}
      onPointerCancel={() => { drag.current = null; }}
      onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); e.stopPropagation(); onStep(d, e.shiftKey); }}>
      <div className="tms-track">
        {ticks.map((t) => { const x = (t.s - s) * SPAN; if (Math.abs(x) > half + 40) return null; const f = clamp(1 - Math.pow(Math.abs(x) / half, 2), 0, 1); return <span key={t.s}><span className="tms-tick" data-kind={t.kind} style={{ transform: `translateX(${x.toFixed(1)}px) scaleY(${(0.55 + 0.45 * f).toFixed(3)})`, opacity: 0.35 + 0.65 * f }} />{t.label && <span className="tms-hour" style={{ transform: `translateX(${x.toFixed(1)}px) translateX(-50%)`, opacity: 0.15 + 0.85 * f }}>{t.label}</span>}</span>; })}
        {marks.map((m) => { const x = (m.s - s) * SPAN; if (!m.on || Math.abs(x) > half) return null; return <button key={m.text} type="button" className="tms-event" style={{ transform: `translateX(${x.toFixed(1)}px)` }} aria-label={m.text} title={m.text} onPointerDown={(e) => e.stopPropagation()} onClick={() => onMark(m)} />; })}
      </div>
      <span className="tms-mark" aria-hidden="true" />
    </div>
  );
}
