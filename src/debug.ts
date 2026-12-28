import './fonts.css';
import { Stage } from './engine/stage'; import { rayHall } from './engine/occluders'; (window as any).__rayHall = rayHall;
(async () => { await Promise.all(['700 40px Cinzel', '400 40px Cinzel', '600 30px "Archivo Variable"', '60px "Reenie Beanie"'].map((f) => document.fonts.load(f)));
  const s = new Stage(document.getElementById('c') as HTMLCanvasElement); (window as any).bb = s; await s.load(); s.auto = false; const q = +(new URLSearchParams(location.search).get('q') ?? 2); s.setTier(q as any, true); s.resize(); (window as any).ready = true; })().catch((e) => { console.error(e.stack || e); (window as any).ready = 'err'; });
