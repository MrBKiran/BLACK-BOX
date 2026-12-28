import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ALIBI, BY_ID, CLUES, ENTITIES, SUSPECTS, short, type ClueId, type SuspectId } from '../case/case';
import { accuse, open, pin, ping, reveal, show, visibleNow } from '../actions';
import { get, set, use } from '../state';
import { SlideConfirm } from '../vendor/bencho/SlideConfirm';
import { clockText } from '../case/clock';
import { ClueText } from './Slip';
import { Face } from './Hud';
import { Close, Pin } from './icons';

const ALL = Object.keys(CLUES) as ClueId[], N = ALL.length;
/** Where a missing clue can be found, without saying what it is. */
function where(): { id: string; text: string } | null {
  const s = get(); const miss = ALL.filter((c) => !s.found.includes(c)); if (!miss.length) return null; const vis = visibleNow().map((e) => e.id);
  const a = ENTITIES.find((e) => e.clue && miss.includes(e.clue) && vis.includes(e.id) && !s.seen.includes(e.id)) ?? ENTITIES.find((e) => e.clue && miss.includes(e.clue) && vis.includes(e.id)); if (a) return { id: a.id, text: `Take a closer look at ${lower(a.name)}.` };
  const w = ENTITIES.find((e) => e.witness && miss.includes(e.witness.clue) && vis.includes(e.id)); if (w) return { id: w.id, text: w.witness!.nudge }; const p = ENTITIES.find((e) => e.hiddenBy && !vis.includes(e.id)); return p ? { id: p.hiddenBy!, text: `Look between the leaves of ${lower(BY_ID[p.hiddenBy!].name)}.` } : null;
}
const lower = (n: string) => n.replace(/^The /, 'the ').replace(/^A /, 'a ');

function Evidence() {
  const found = use((s) => s.found), pins = use((s) => s.pins); const [tip, setTip] = useState<ReturnType<typeof where>>(null); const left = N - found.length;
  return <div className="ev">
    {!found.length && <p className="empty">Nothing yet. Click a person or an object in the hall, then look closer. What you find is kept here.</p>}
    <ul className="cards">{found.map((id) => { const c = CLUES[id], on = pins.includes(id); return <li key={id} className="card" data-on={on || undefined}><h3>{c.title}</h3><ClueText id={id} /><div className="card-row"><button className="btn btn-line btn-sm" onClick={() => show(c.show)}>Show me<time>{clockText(c.show.t).slice(3)}</time></button><button className="btn btn-pin btn-sm" aria-pressed={on} onClick={() => pin(id)}><Pin />{on ? 'Pinned' : 'Pin as proof'}</button></div></li>; })}</ul>
    {left > 0 && <div className="left"><p>{left} still to find.</p>{tip ? <button className="btn btn-line btn-sm" onClick={() => { const i = tip.id; setTip(null); open(i); }}>{tip.text}</button> : <button className="btn btn-line btn-sm" onClick={() => setTip(where())}>Give me a hint</button>}</div>}
  </div>;
}
function Everyone() {
  const seen = use((s) => s.seen); const list = visibleNow();
  const G = ({ t, p }: { t: string; p: boolean }) => <section><h3 className="sub">{t}</h3><div className="grid">{list.filter((e) => !!e.person === p).map((e) => <button key={e.id} data-seen={seen.includes(e.id) || undefined} onClick={() => open(e.id)}><Face id={e.id} /><span>{e.name}</span></button>)}</div></section>;
  return <div><G t="People" p /><G t="Objects" p={false} /></div>;
}
function Accuse() {
  const sus = use((s) => s.suspect), pins = use((s) => s.pins); const need = 3 - pins.length; const [n, setN] = useState(0);
  return <aside className="accuse"><h2>Who betrayed the crew?</h2>
    <div className="sus" role="radiogroup" aria-label="Who betrayed the crew?">{SUSPECTS.map((id) => <button key={id} role="radio" aria-checked={sus === id} onClick={() => { set({ suspect: id }); ping('tick', 0.7); }}><Face id={id} /><span><b>{BY_ID[id].name}</b><i>{BY_ID[id].role}</i></span></button>)}</div>
    <div className="slots" aria-label="Your proof">{[0, 1, 2].map((i) => <span key={i} data-on={pins[i] ? true : undefined}>{pins[i] ? CLUES[pins[i]].title : 'Pin a clue'}</span>)}</div>
    {sus && need <= 0 ? <SlideConfirm key={sus + n} width={300} label={`Slide to accuse ${short(BY_ID[sus])}`} doneLabel="Accused" onConfirm={() => { accuse(); setN(n + 1); }} /> : <p className="need">{!sus && need > 0 ? 'Choose one of the five and pin three clues.' : !sus ? 'Choose one of the five.' : `Pin ${need} more clue${need > 1 ? 's' : ''} to back it up.`}</p>}
  </aside>;
}
const PART = { message: 'how the police knew', trap: 'how the trap was set', escape: 'how he meant to walk away' } as const;
const proves = () => { const g = [...new Set(get().pins.map((p) => CLUES[p].group))].filter(Boolean).map((k) => PART[k!]); return g.length > 1 ? `${g.slice(0, -1).join(', ')} and ${g[g.length - 1]}` : g[0]; };
function Verdict() {
  const v = use((s) => s.verdict); if (!v) return null; const n = BY_ID[v.id].name; const a = v.ok ? null : ALIBI[v.id as Exclude<SuspectId, 'voss'>];
  return <motion.div className="verdict" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><motion.div className="paper verdict-slip" data-ok={v.ok || undefined} role="alertdialog" aria-label="Verdict" initial={{ scale: 0.94, y: 14 }} animate={{ scale: 1, y: 0 }}>
    <Face id={v.id} />
    {v.ok ? <><h2>It was {n}.</h2><p>{v.strong ? `Your three clues prove ${proves()}. Nobody can argue with that.` : 'You are right, though the three clues you pinned do not prove it on their own. Watch what happened and see which ones do.'}</p><div className="row"><button className="btn btn-ink" autoFocus onClick={reveal}>Watch what happened</button></div></>
      : <><h2>It was not {n}.</h2><p>{a!.text}</p><div className="row"><button className="btn btn-ink" autoFocus onClick={() => show(a!.show)}>Show me</button><button className="btn btn-line" onClick={() => set({ verdict: null })}>Keep looking</button></div></>}
  </motion.div></motion.div>;
}
export function Board() {
  const on = use((s) => s.board), tab = use((s) => s.tab), found = use((s) => s.found.length);
  return <AnimatePresence>{on && <motion.div className="board" role="dialog" aria-modal="true" aria-label="Case file" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    <motion.div className="board-sheet paper" initial={{ y: 30 }} animate={{ y: 0 }} exit={{ y: 30 }} transition={{ type: 'spring', stiffness: 260, damping: 30 }}>
      <header className="board-top"><h1>Case file</h1><div className="tabs" role="tablist"><button role="tab" aria-selected={tab === 'evidence'} onClick={() => set({ tab: 'evidence' })}>Evidence, {found} of {N}</button><button role="tab" aria-selected={tab === 'room'} onClick={() => set({ tab: 'room' })}>Everyone and everything</button></div><button className="x" aria-label="Close the case file" onClick={() => set({ board: false })}><Close /></button></header>
      <div className="board-main"><div className="board-scroll">{tab === 'evidence' ? <Evidence /> : <Everyone />}</div><Accuse /></div>
    </motion.div>
    <AnimatePresence><Verdict /></AnimatePresence>
  </motion.div>}</AnimatePresence>;
}
