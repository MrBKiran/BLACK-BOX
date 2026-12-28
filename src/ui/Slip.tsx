import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BY_ID, CLUES, short, type ClueId, type Entity, type Moment } from '../case/case';
import { clockText, T_END } from '../case/clock';
import { back, enter, find, goto, leave, open, ping, stage } from '../actions';
import { get, use } from '../state';
import { AnnotatedText } from '../vendor/componentry/annotated-text';
import ScrambleIn from '../vendor/fancy/scramble-in';
import { ProgressiveBlur } from '../vendor/skiper/ProgressiveBlur';
import { Face } from './Hud';
import { Close, Eye, Loupe } from './icons';

const whose = (e: Entity) => (e.person ? `${short(e)}\u2019s view` : 'its view');
/** A clue in full, with the phrase that matters marked by hand. */
export function ClueText({ id, fresh = false }: { id: ClueId; fresh?: boolean }) {
  const c = CLUES[id], i = c.text.indexOf(c.mark); const m = i < 0 ? c.text : <>{c.text.slice(0, i)}<AnnotatedText variant={c.mark.length < 16 ? 'circle' : 'underline'} color="text-[var(--dye)]" animate={fresh} delay={fresh ? 0.9 : 0}>{c.mark}</AnnotatedText>{c.text.slice(i + c.mark.length)}</>;
  return <p>{m}</p>;
}
function Found({ id, fresh }: { id: ClueId; fresh: boolean }) { const c = CLUES[id]; return <div className="found"><h3>{fresh ? <ScrambleIn text={c.title} scrambleSpeed={24} scrambledLetterCount={4} characters="abcdefghijklmnoprstuvwxyz" /> : c.title}</h3><ClueText id={id} fresh={fresh} /></div>; }
const Moments = ({ list, t }: { list: Moment[]; t: number }) => <ul className="moments">{list.map((m) => <li key={m.t}><button onClick={() => goto(m.t)} aria-pressed={Math.abs(t - m.t) < (m.t > 47 ? 0.004 : 0.35)}><time>{clockText(m.t).slice(3)}</time><span>{m.text}</span></button></li>)}</ul>;

function Focus({ e }: { e: Entity }) {
  const found = use((s) => s.found), t = use((s) => s.t), seen = use((s) => s.seen); const [fresh, setFresh] = useState<ClueId | null>(null); const box = useRef<HTMLDivElement>(null); useEffect(() => { setFresh(null); box.current?.scrollTo(0, 0); }, [e.id]);
  const has = e.clue && found.includes(e.clue), w = e.witness, wHas = w && found.includes(w.clue), gone = stage && !stage.present(e.id);
  const look = () => { if (!e.clue) return; setFresh(e.clue); find(e.clue, true); ping('crinkle', 0.6); };
  return <>
    <div className="slip-scroll" ref={box} tabIndex={-1}>
      <div className="slip-head"><Face id={e.id} /><div><h2>{e.name}</h2><p className="role">{e.role}</p></div></div>
      <p className="about">{e.about}</p>
      {has ? <Found id={e.clue!} fresh={fresh === e.clue} /> : <div className="look"><p>{e.hint}</p>{e.clue && <button className="btn btn-line" onClick={look}><Loupe />Look closer</button>}</div>}
      {w && (wHas ? <Found id={w.clue} fresh={false} /> : <p className="nudge"><Eye />{w.nudge}</p>)}
      <h3 className="sub">Go to a moment</h3><Moments list={e.moments} t={t} />
      {gone && t < T_END && <p className="gone">It is not here yet at {clockText(t)}. Move time forward to see it.</p>}
      {!!e.leads?.length && <><h3 className="sub">Connected to</h3><div className="leads">{e.leads.filter((l) => !BY_ID[l].hiddenBy || seen.includes(BY_ID[l].hiddenBy!) || seen.includes(l)).map((l) => <button key={l} onClick={() => open(l)}><Face id={l} /><span>{BY_ID[l].name}</span></button>)}</div></>}
    </div>
    <div className="slip-foot"><ProgressiveBlur height={34} /><button className="btn btn-ink" onClick={() => enter(e.id)}><Eye />Switch to {whose(e)}</button></div>
  </>;
}
function ViewCard({ e }: { e: Entity }) {
  const t = use((s) => s.t), found = use((s) => s.found); const w = e.witness, wHas = w && found.includes(w.clue);
  return <div className="view-in">
    <h2>{e.person ? `Through ${short(e)}\u2019s eyes` : `From ${e.name.replace(/^The /, 'the ').replace(/^A /, 'a ')}`}</h2>
    <dl><div><dt>Sees</dt><dd>{e.sees}</dd></div><div><dt>Misses</dt><dd>{e.misses}</dd></div></dl>
    {w && (wHas ? <Found id={w.clue} fresh /> : <p className="nudge"><Eye />{w.nudge}</p>)}
    <Moments list={e.moments} t={t} />
    <div className="view-foot"><button className="btn btn-line" onClick={() => open(e.id)}>Step back out</button></div>
  </div>;
}
export function Slip() {
  const mode = use((s) => s.mode), id = use((s) => s.id); const last = useRef(id); if (id) last.current = id; const e = BY_ID[last.current!]; if (!e) return null;
  return (
    <motion.aside className="slip paper" data-view={mode === 'view' || undefined} aria-label={e.name} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} transition={{ type: 'spring', stiffness: 260, damping: 32 }}>
      <button className="x" aria-label={mode === 'view' ? 'Leave this view' : 'Close'} onClick={() => (get().mode === 'view' ? back() : leave())}><Close /></button>
      <AnimatePresence mode="wait" initial={false}><motion.div key={e.id + mode} className="slip-body" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>{mode === 'view' ? <ViewCard e={e} /> : <Focus e={e} />}</motion.div></AnimatePresence>
    </motion.aside>
  );
}
