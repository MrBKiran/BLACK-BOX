import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CLUES, ENTITIES } from '../case/case';
import { clockText } from '../case/clock';
import { again, finish, REVEAL, stage } from '../actions';
import { get, set, use } from '../state';
import VerticalCutReveal from '../vendor/fancy/vertical-cut-reveal';
import { Digits } from '../vendor/bencho/TimeRuler';

/** Plays the robbery back in the order that explains it. */
export function Reveal() {
  const [i, setI] = useState(0), t = use((s) => s.t), shot = REVEAL[i]; const timer = useRef(0);
  useEffect(() => {
    const c = REVEAL[i]; if (!c) { finish(); return; } let done = false; stage.rate = 0; stage.mx = stage.my = 0; stage.seek(c.from, true); if (c.as) stage.view(c.as); else stage.focus(c.look!);
    let last = performance.now(), n = 0; const lead = 1100, run = c.sec * 1000, f = () => { if (done) return; const now = performance.now(); n += Math.min(100, now - last); last = now; stage.seek(c.from + (c.to - c.from) * Math.min(1, Math.max(0, (n - lead) / run))); if (n > lead + run + 1500) { setI(i + 1); return; } timer.current = requestAnimationFrame(f); }; timer.current = requestAnimationFrame(f);
    return () => { done = true; cancelAnimationFrame(timer.current); };
  }, [i]);
  if (!shot) return null;
  return <section className="reveal" aria-label="What happened"><i className="bar bar-top" /><i className="bar bar-low" />
    <div className="reveal-clock"><Digits text={clockText(t)} /></div>
    <div className="reveal-text" aria-live="polite"><AnimatePresence mode="wait"><motion.p key={i} exit={{ opacity: 0 }}><VerticalCutReveal splitBy="words" staggerDuration={0.05} transition={{ type: 'spring', stiffness: 170, damping: 26 }}>{shot.text}</VerticalCutReveal></motion.p></AnimatePresence></div>
    <div className="reveal-foot"><button className="btn btn-quiet" onClick={() => setI(i + 1)}>{i < REVEAL.length - 1 ? 'Next' : 'Finish'}</button><button className="btn btn-quiet" onClick={finish}>Skip to the end</button></div></section>;
}
export function Closed() {
  const found = use((s) => s.found.length), seen = use((s) => s.seen.length), n = Object.keys(CLUES).length, [strong] = useState(() => get().strong);
  return <motion.section className="closed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><div className="paper closed-slip"><h1>Case closed</h1>
    <p>He planned for a bullet. He did not plan for who would fire it.</p>
    <dl><div><dt>Evidence found</dt><dd>{found} of {n}</dd></div><div><dt>People and objects examined</dt><dd>{seen} of {ENTITIES.length}</dd></div><div><dt>Your proof</dt><dd>{strong ? 'It holds' : 'It was a good guess'}</dd></div></dl>
    <div className="row"><button className="btn btn-ink" onClick={() => set({ phase: 'play' })}>Keep looking around</button><button className="btn btn-line" onClick={again}>Start over</button></div></div></motion.section>;
}
