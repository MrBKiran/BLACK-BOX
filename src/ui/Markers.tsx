import { isTouch } from '../touch';
import { useEffect, useMemo, useRef } from 'react';
import { BY_ID, ENTITIES } from '../case/case';
import { stage } from '../actions';
import { get, use } from '../state';
import PulsePing from '../vendor/reactvibe/PulsePing';

let nodes: Record<string, HTMLElement | null> = {}, first = 0, frame = 0, dye: HTMLElement | null = null;
const P = { x: 0, y: 0, on: false, d: 0 }, M = { x: -1e4, y: -1e4 }, seenOn: Record<string, boolean> = {};
addEventListener('pointermove', (e) => { M.x = e.clientX; M.y = e.clientY; });
/** Runs after each drawn frame: keep every marker on its object. Markers come up near the pointer, so the scene stays clean. */
export function track() {
  const s = get(); if (s.phase !== 'play') { first = 0; return; } if (!first) first = performance.now(); const intro = performance.now() - first < 9000 && !s.did.click, touch = isTouch(); frame++;
  const show = s.markers && s.mode === 'orbit' && !s.board && stage.settled; let i = 0;
  for (const e of ENTITIES) { const n = nodes[e.id]; i++; if (!n) continue; if (!show || (e.hiddenBy && !s.seen.includes(e.hiddenBy)) || e.person) { if (n.style.opacity !== '0') n.style.opacity = '0'; continue; } if ((frame + i) % 3 === 0 || !(e.id in seenOn)) { stage.project(e.id, P); seenOn[e.id] = P.on; } else { const v = seenOn[e.id]; stage.project(e.id, P); P.on = v; }
    const near = Math.max(0, 1 - Math.hypot(P.x - M.x, P.y - M.y) / 260); n.style.transform = `translate(${P.x.toFixed(1)}px,${P.y.toFixed(1)}px)`; n.style.opacity = P.on ? String(Math.min(1, touch ? 0.75 : intro ? 0.9 : near * 1.8)) : '0'; }
  // say what the cloud is, so nobody takes it for blood
  if (dye) { stage.dyeSpot(P); const near = Math.max(0, 1 - Math.hypot(P.x - M.x, P.y + 70 - M.y) / 240), on = show && P.on && !(s.hover && s.hover.id !== 'duffel'); dye.style.transform = `translate(${P.x.toFixed(1)}px,${P.y.toFixed(1)}px) translate(-50%,-100%)`; dye.style.opacity = on ? String(Math.min(1, touch || (performance.now() - first < 20000 && !s.did.click) ? 1 : near * 2.2)) : '0'; }
}
export function Markers() {
  const seen = use((s) => s.seen), hover = use((s) => s.hover); const tip = useRef<HTMLDivElement>(null);
  const L = useMemo(() => ENTITIES.filter((e) => !e.person), []); useEffect(() => () => { nodes = {}; }, []);
  return <div className="marks" aria-hidden="true">{L.map((e, i) => <span key={e.id} className="mark" ref={(n) => { nodes[e.id] = n; }}><PulsePing size={9} found={seen.includes(e.id)} delay={(i * 0.37) % 3.8} /></span>)}
    <span className="dye-note" ref={(n) => { dye = n; }}>Purple dye from the money bag, not blood</span>
    {hover && <div ref={tip} className="tip" style={{ transform: `translate(${Math.min(hover.x + 16, innerWidth - 220)}px,${hover.y + 18}px)` }}><b>{BY_ID[hover.id].name}</b><span>{hover.id === 'duffel' && stage.t > 47.15 ? 'A dye pack inside it has burst' : BY_ID[hover.id].role}</span></div>}</div>;
}
