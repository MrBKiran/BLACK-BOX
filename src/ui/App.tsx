import { useEffect, useRef } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { Stage } from '../engine/stage';
import { onProgress } from '../engine/assets';
import { back, begin, bind, didLook, enter, find, goto, hear, open, run, scrub, stage, stop, witness, layout } from '../actions';
import { TICKS } from '../case/case';
import { get, set, use } from '../state';
import { room } from '../sound';
import { Title, Failed } from './Title';
import { Hud } from './Hud';
import { Slip } from './Slip';
import { Board } from './Board';
import { Reveal, Closed } from './Reveal';
import { Markers, track } from './Markers';
import { paint } from './guilloche';

/** Can this browser draw 3D at all, and is a graphics card doing the work? */
function probe(): { ok: boolean; soft: boolean } {
  try {
    const c = document.createElement('canvas'), g = c.getContext('webgl2') as WebGL2RenderingContext | null; if (!g) return { ok: false, soft: false };
    const x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext();
    return { ok: true, soft: /swiftshader|llvmpipe|software|basic render/i.test(n) };
  } catch { return { ok: false, soft: false }; }
}

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null), phase = use((s) => s.phase), mode = use((s) => s.mode), hover = use((s) => !!s.hover);
  useEffect(() => {
    paint(); const p = probe(); if (!p.ok) { set({ phase: 'failed', error: 'webgl' }); return; }
    let s: Stage; try { s = new Stage(canvas.current!); } catch { set({ phase: 'failed', error: 'webgl' }); return; }
    bind(s); room.bind(s); s.flip = get().flip; (window as any).blackbox = s; set({ soft: p.soft }); s.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; if (p.soft) { s.setTier(1); s.top = 1; } const hold = (window as any).__hold; if (hold !== undefined) { s.paused = true; s.auto = false; s.setTier(hold); }
    onProgress((d, n) => set({ progress: n ? d / n : 0 }));
    let lt = -1; s.onTime = (t) => { if (Math.abs(t - lt) > 0.0004) { lt = t; set({ t, s: s.s }); } }; s.onEnd = () => set({ playing: false }); s.onTier = (tier) => set({ tier }); s.onFrame = (dt) => { witness(dt); track(); room.tick(dt); };
    canvas.current!.addEventListener('webglcontextlost', (e) => { e.preventDefault(); set({ phase: 'failed', error: 'lost' }); });
    const rs = () => { s.resize(); layout(); }; addEventListener('resize', rs);
    Promise.all([s.load(), ...['700 40px Cinzel', '600 30px "Archivo Variable"', '60px "Reenie Beanie"', '18px "Newsreader Variable"'].map((f) => document.fonts.load(f).catch(() => null))]).then(() => { s.lower = 1; for (let i = 0; i < 30; i++) s.step(0.1); s.start(); set({ phase: 'title', progress: 1, tier: s.tier }); (window as any).ready = true; void room.preload(); }).catch((e) => { console.error(e); set({ phase: 'failed', error: 'load' }); });
    return () => removeEventListener('resize', rs);
  }, []);

  // looking around, turning time, picking things
  useEffect(() => {
    const el = canvas.current!; let g: null | { x: number; y: number; x0: number; y0: number; far: number; touch: boolean; id: number } = null, lastPick = 0;
    const play = () => get().phase === 'play' && !get().board, live = () => stage && (play() || get().phase === 'title');
    const at = (e: PointerEvent): [number, number] => [Math.max(-1, Math.min(1, (e.clientX / innerWidth) * 2 - 1)), Math.max(-1, Math.min(1, (e.clientY / innerHeight) * 2 - 1))];
    const move = (e: PointerEvent) => {
      if (!live()) return; const s = get(); // over a panel or a button the view holds still; while dragging, only the drag turns it
      const free = !!g || e.target === el || s.phase === 'title', [x, y] = at(e); if (e.pointerType !== 'touch' && free) { if (g && g.far > 6) stage.aim(stage.held, y); else stage.aim(x, y); if (play()) didLook(); }
      if (g && e.pointerId === g.id) { const dx = e.clientX - g.x, dy = e.clientY - g.y; g.x = e.clientX; g.y = e.clientY; g.far += Math.hypot(dx, dy); if (g.far > 6 && play()) { stage.dragX -= dx * (g.touch ? 0.34 : 0.24); stage.touch(); if (g.touch && Math.abs(e.clientY - g.y0) > 18) scrub(-dy / 1500); if (s.hover) set({ hover: null }); } return; }
      if (e.pointerType === 'touch' || !play() || e.target !== el) return; const n = performance.now(); if (n - lastPick < 45) return; lastPick = n; const id = under(e.clientX, e.clientY); stage.calm = !!id && id !== s.id; if (id !== (s.hover?.id ?? null) || id) set({ hover: id && id !== s.id ? { id, x: e.clientX, y: e.clientY } : null });
    };
    const down = (e: PointerEvent) => { if (!live() || e.button > 0) return; stage.held = at(e)[0]; g = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: 0, touch: e.pointerType === 'touch', id: e.pointerId }; try { el.setPointerCapture(e.pointerId); } catch { /* a scripted pointer */ } };
    const up = (e: PointerEvent) => { const k = g; g = null; if (k && !k.touch && k.far > 6 && stage) stage.aimAfterDrag(...at(e)); if (!k || !play() || k.far > (k.touch ? 12 : 6)) return; const id = under(e.clientX, e.clientY); if (id) open(id); else if (get().mode === 'focus') back(); };
    const wheel = (e: WheelEvent) => { if ((e.target as HTMLElement).closest?.('.slip, .board, .pop, select')) return; e.preventDefault(); if (!play() || e.ctrlKey) return; const u = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1; scrub(Math.max(-0.05, Math.min(0.05, (e.deltaY * u) / 3400))); };
    const leaveEl = () => { if (stage) stage.calm = false; if (get().hover) set({ hover: null }); };
    const key = (e: KeyboardEvent) => {
      const s = get(), t = e.target as HTMLElement; if (s.phase === 'title' && e.key === 'Enter' && t.tagName !== 'BUTTON') { begin(); return; } if (s.phase !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape') { back(); return; } if (s.board || /INPUT|TEXTAREA/.test(t.tagName)) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const d = e.key === 'ArrowRight' ? 1 : -1; e.preventDefault(); if (e.shiftKey) jump(d); else scrub(d * 0.012); }
      else if (e.key === ' ' && t.tagName !== 'BUTTON') { e.preventDefault(); s.playing ? stop() : run(); } else if ((e.key === 'v' || e.key === 'V') && s.id) s.mode === 'view' ? open(s.id) : enter(s.id); else if (e.key === 'b' || e.key === 'B') set({ board: true }); else if (e.key === 'm' || e.key === 'M') hear(!s.sound);
    };
    addEventListener('pointermove', move); el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { g = null; }); el.addEventListener('pointerleave', leaveEl); addEventListener('wheel', wheel, { passive: false }); addEventListener('keydown', key);
    return () => { removeEventListener('pointermove', move); el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up); el.removeEventListener('pointerleave', leaveEl); removeEventListener('wheel', wheel); removeEventListener('keydown', key); };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="stage" data-mode={mode} data-hover={hover || undefined}><canvas ref={canvas} aria-label="The bank hall in 3D. Use the list of people and objects to explore it without a mouse." role="img" /></div>
      {phase === 'play' && <Markers />}
      {phase === 'play' && <Hud />}
      <AnimatePresence>{phase === 'play' && mode !== 'orbit' && <Slip key="slip" />}</AnimatePresence>
      <AnimatePresence>{phase === 'play' && <Board key="board" />}</AnimatePresence>
      {phase === 'reveal' && <Reveal />}
      <AnimatePresence>{phase === 'closed' && <Closed key="closed" />}</AnimatePresence>
      <AnimatePresence>{(phase === 'loading' || phase === 'title') && <Title key="title" />}</AnimatePresence>
      {phase === 'failed' && <Failed />}
    </MotionConfig>
  );
}
/** What was clicked. Something still hidden answers as the thing that hides it. */
function under(x: number, y: number) { const id = stage.pick(x, y); if (id !== 'phone' || get().seen.includes('planter')) return id; return stage.t > 19.3 ? 'planter' : 'voss'; }
/** Jump to the next or previous thing that happened. */
export function jump(d: number) { const T = [0, ...TICKS.map((k) => k.t), 48], t = stage.t; const n = d > 0 ? T.find((x) => x > t + 0.02) : [...T].reverse().find((x) => x < t - 0.02); if (n !== undefined) goto(n); }
export { find };
