import { isTouch } from '../touch';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ENTITIES, TICKS } from '../case/case';
import { clockText, T_END } from '../case/clock';
import { goto, hear, open, run, stage, stop, toS, toScroll } from '../actions';
import { get, set, use } from '../state';
import type { Tier } from '../engine/stage';
import { MagneticDock } from '../vendor/componentry/magnetic-dock';
import { Digits, TimeRuler, type Mark, type Tick } from '../vendor/bencho/TimeRuler';
import { Switch } from '../vendor/uiverse/Switch';
import { CLUES } from '../case/case';
import { thumb } from './thumbs';
import { Gear, Help, Pause, Play, SoundOff, SoundOn } from './icons';
import { jump } from './App';

const N = Object.keys(CLUES).length;
export const Face = ({ id, className = '' }: { id: string; className?: string }) => <img className={`face ${className}`} src={thumb(id)} alt="" draggable={false} />;

/** Seconds along the ruler. The last second is stretched, so it gets its own finer marks. */
const RULER: Tick[] = (() => { const o: Tick[] = []; for (let t = 0; t <= 45; t++) o.push({ s: toScroll(t), kind: t % 6 === 0 ? 'hour' : t % 3 === 0 ? 'quarter' : 'five', label: t % 6 === 0 ? clockText(t).slice(3) : undefined }); for (let k = 1; k <= 24; k++) { const t = 45 + k * 0.1; o.push({ s: toScroll(t), kind: k % 10 === 0 ? 'hour' : k % 5 === 0 ? 'quarter' : 'five', label: k % 10 === 0 ? clockText(t).slice(3) : undefined }); } for (let k = 1; k <= 6; k++) o.push({ s: toScroll(47.4 + k * 0.0975), kind: k % 3 === 0 ? 'quarter' : 'five' }); for (let k = 1; k <= 10; k++) o.push({ s: 0.92 + k * 0.008, kind: k === 10 ? 'hour' : 'five', label: k === 10 ? '47:12' : undefined }); return o; })();
const ago = (t: number) => { const d = T_END - t; if (d < 0.0002) return 'Time is stopped'; if (d < 0.02) return `${(d * 1000).toFixed(0)} thousandths of a second before the stop`; if (d < 1) return `${d.toFixed(2)} seconds before the stop`; return `${Math.round(d)} second${Math.round(d) === 1 ? '' : 's'} before the stop`; };

function TimeBar() {
  const t = use((s) => s.t), s = use((s) => s.s), playing = use((s) => s.playing), found = use((s) => s.found); const at = clockText(t);
  const marks = useMemo<Mark[]>(() => TICKS.map((k) => ({ s: toScroll(k.t), text: `${clockText(k.t)} ${k.text}`, on: !k.clue || found.includes(k.clue) })), [found]);
  return (
    <div className="time" data-stopped={t >= T_END - 0.0002 || undefined}>
      <div className="time-read"><span className="sr-only">{at}</span><Digits text={at} /><span className="time-ago">{ago(t)}</span></div>
      <div className="time-row">
        <button className="round" onClick={() => (playing ? stop() : run())} aria-label={playing ? 'Stop time' : t >= T_END - 0.01 ? 'Play it from the start' : 'Let time run'}>{playing ? <Pause /> : <Play />}</button>
        <TimeRuler s={s} ticks={RULER} marks={marks} value={at} still={stage?.reduced ?? false} onChange={toS} onStep={(d, big) => (big ? jump(d) : toS(get().s + d * 0.01))} onMark={(m) => goto(TICKS.find((k) => Math.abs(toScroll(k.t) - m.s) < 1e-6)!.t)} />
        <button className="btn btn-quiet time-back" disabled={t >= T_END - 0.0002} onClick={() => goto(T_END)}>Back to the stop</button>
      </div>
    </div>
  );
}

function Hint() {
  const d = use((s) => s.did), off = use((s) => s.found.length > 1), t = use((s) => s.t); const [shut, setShut] = useState(false); if (shut || off) return null;
  const touch = isTouch(); const h = !d.look && !touch ? 'Move the mouse to look around.' : !d.scroll ? (touch ? 'Drag down to turn time back.' : 'Scroll up to turn time back.') : !d.click ? (t < 47 ? 'Click any person or object to look closer.' : 'Click any person or object, even a bullet.') : null;
  return <AnimatePresence mode="wait">{h && <motion.div key={h} className="hint" role="status" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.5 } }} exit={{ opacity: 0, y: -6 }}><span>{h}</span><button onClick={() => setShut(true)}>Skip tips</button></motion.div>}</AnimatePresence>;
}

function Toast() {
  const t = use((s) => s.toast);
  return <AnimatePresence>{t && <motion.button key={t.n} className="toast paper" onClick={() => set({ board: true, tab: 'evidence', toast: null })} initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}><b>{CLUES[t.id].title}</b><span>Added to your case file</span></motion.button>}</AnimatePresence>;
}

/** What people say, while they say it. */
function Words() {
  const L = use((s) => s.captions), on = use((s) => s.subs); if (!on || !L.length) return null;
  return <div className="words" aria-live="polite">{L.map((l) => <p key={l.id}><b>{l.who[0].toUpperCase() + l.who.slice(1)}{l.at !== undefined && <span> at {clockText(l.at)}</span>}</b>{l.text}</p>)}</div>;
}

const TIERS: [Tier | 'auto', string][] = [['auto', 'Automatic'], [0, 'Low'], [1, 'Medium'], [2, 'High'], [3, 'Highest']];
function Settings() {
  const sound = use((s) => s.sound), subs = use((s) => s.subs), flip = use((s) => s.flip), marks = use((s) => s.markers), tier = use((s) => s.tier), auto = use((s) => s.auto);
  return (
    <motion.div className="pop paper" role="dialog" aria-label="Settings" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
      <Switch label="Sound" on={sound} onChange={hear} />
      <Switch label="Captions for what people say" on={subs} onChange={(v) => set({ subs: v })} />
      <Switch label="Light up objects near the pointer" on={marks} onChange={(v) => set({ markers: v })} />
      <Switch label="Flip up and down when looking" on={flip} onChange={(v) => { set({ flip: v }); stage.flip = v; stage.touch(); }} />
      <label className="field"><span>Picture quality</span><select value={auto ? 'auto' : String(tier)} onChange={(e) => { const v = e.target.value; if (v === 'auto') { stage.auto = true; set({ auto: true }); } else { stage.setTier(+v as Tier, true); set({ auto: false, tier: +v as Tier }); } }}>{TIERS.map(([k, n]) => <option key={k} value={String(k)}>{n}{k === 'auto' && auto ? ` (${TIERS[tier + 1][1].toLowerCase()} now)` : ''}</option>)}</select></label>
      <p className="pop-note">If it feels slow, choose a lower quality.</p>
    </motion.div>
  );
}
const KEYS: [string, string][] = [['Move the mouse', 'Look around: up shows what is above, down what is below'], ['Drag sideways', 'Turn further round'], ['Scroll up or down', 'Turn time back or forward'], ['Click', 'Look closer at someone or something'], ['V', 'Switch to their view and back'], ['Left and right arrows', 'Step through time'], ['Shift and an arrow', 'Jump between events'], ['Space', 'Let time run, or stop it'], ['B', 'Open the case file'], ['M', 'Turn the sound off and on'], ['Esc', 'Go back']];
const HelpPop = () => <motion.div className="pop pop-wide paper" role="dialog" aria-label="Controls" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}><dl>{KEYS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></motion.div>;

const Btn = ({ label, on, onClick, children }: { label: string; on: boolean; onClick: () => void; children: ReactNode }) => <button className="round" aria-label={label} title={label} aria-expanded={on} onClick={onClick}>{children}</button>;

/** Sixteen faces have to fit between the header and the timeline: in one row on a tall window, in two on a laptop. */
function useDock(n: number) {
  const fit = () => { const h = innerHeight - 214, one = Math.floor(h / n - 4); return one >= 44 ? { rows: 1, size: Math.min(54, one) } : { rows: 2, size: Math.max(30, Math.min(50, Math.floor(h / Math.ceil(n / 2) - 4))) }; };
  const [d, set] = useState(fit); useEffect(() => { const f = () => set(fit()); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []); return d;
}

export function Hud() {
  const id = use((s) => s.id), found = use((s) => s.found.length), settings = use((s) => s.settings), help = use((s) => s.help), sound = use((s) => s.sound), soft = use((s) => s.soft), board = use((s) => s.board);
  const { rows, size } = useDock(ENTITIES.filter((e) => e.person).length);
  const people = ENTITIES.filter((e) => e.person).map((e) => ({ id: e.id, label: e.name, fullBleed: true, isActive: id === e.id, icon: <Face id={e.id} />, onClick: () => open(e.id) }));
  return (
    <div className="hud" inert={board} data-pop={settings || help || undefined}>
      <header className="top"><span className="mark-name">BLACKBOX</span>
        <div className="top-right"><button className="round" aria-label={sound ? 'Turn sound off' : 'Turn sound on'} title={sound ? 'Turn sound off' : 'Turn sound on'} onClick={() => hear(!sound)}>{sound ? <SoundOn /> : <SoundOff />}</button><Btn label="Controls" on={help} onClick={() => set({ help: !help, settings: false })}><Help /></Btn><Btn label="Settings" on={settings} onClick={() => set({ settings: !settings, help: false })}><Gear /></Btn>
          <button className="btn case-btn" onClick={() => set({ board: true, settings: false, help: false })}>Case file<span className="count">{found} of {N}</span></button></div>
        <AnimatePresence>{settings && <Settings key="s" />}{help && <HelpPop key="h" />}</AnimatePresence>
      </header>
      <nav className="dock" aria-label="People in the hall">{(rows === 1 ? [people] : [people.slice(0, 8), people.slice(8)]).map((list, i) => <MagneticDock key={`${rows}-${i}-${size}`} items={list} position="left" iconSize={size} maxScale={rows === 1 ? 1.4 : 1.16} magneticDistance={size * 2} />)}</nav>
      <nav className="faces" aria-label="People in the hall">{people.map((p) => <button key={p.id} aria-label={p.label} aria-pressed={p.isActive} onClick={(e) => { e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); p.onClick(); }}>{p.icon}</button>)}</nav>
      <Toast /><Hint />
      {soft && <div className="soft"><span>Your browser is drawing this without the graphics card, so it will be slow. In Settings, System, turn on graphics acceleration.</span><button onClick={() => set({ soft: false })}>Close</button></div>}
      <Words /><TimeBar />
    </div>
  );
}
