import { motion } from 'motion/react';
import { Vault } from 'loading-dev';
import { begin } from '../actions';
import { get, use } from '../state';
import VerticalCutReveal from '../vendor/fancy/vertical-cut-reveal';

export function Title() {
  const ready = use((s) => s.phase === 'title'), p = use((s) => s.progress), found = use((s) => s.found.length);
  return (
    <motion.section className="title" data-ready={ready || undefined} exit={{ opacity: 0, transition: { duration: 0.7 } }} aria-label="Start">
      <div className="title-cover" aria-hidden="true" />
      <div className="title-text">
        <h1 aria-label="BLACKBOX"><VerticalCutReveal splitBy="characters" staggerDuration={0.045} staggerFrom="first" transition={{ type: 'spring', stiffness: 150, damping: 24, delay: 0.1 }}>BLACKBOX</VerticalCutReveal></h1>
        <p>A bank robbery, stopped at 10:47:12. One of the crew sold out the others. Look around, turn time back, and find out who. Best with the sound on.</p>
        {ready ? <motion.button className="btn btn-lg" onClick={begin} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>{found ? 'Go back inside' : 'Step inside'}</motion.button>
          : <div className="title-load" role="status"><Vault size={30} color="#f3c98a" /><span>Setting the scene, {Math.round(Math.min(0.99, p) * 100)}%</span></div>}
      </div>
    </motion.section>
  );
}

const WHY: Record<string, { h: string; p: string; steps?: string[] }> = {
  webgl: { h: 'This browser has 3D graphics switched off', p: 'BLACKBOX is a 3D scene, so it needs them on. In Chrome or Edge:', steps: ['Open Settings, then System.', 'Turn on \u201cUse graphics acceleration when available\u201d.', 'Restart the browser and open this page again.'] },
  lost: { h: 'The graphics card dropped the scene', p: 'This can happen when a laptop sleeps or runs out of graphics memory. Your evidence is saved. Reload to carry on.' },
  load: { h: 'Some of the scene did not arrive', p: 'Check your connection and reload. If you opened this from a folder, make sure you unzipped it first and opened BLACKBOX.html.' },
};
export function Failed() {
  const w = WHY[get().error] ?? WHY.load;
  return <section className="failed" role="alert"><div className="paper failed-slip"><h1>{w.h}</h1><p>{w.p}</p>{w.steps && <ol>{w.steps.map((s) => <li key={s}>{s}</li>)}</ol>}<button className="btn btn-ink" onClick={() => location.reload()}>Reload</button></div></section>;
}
