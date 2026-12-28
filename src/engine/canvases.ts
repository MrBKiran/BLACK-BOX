import * as THREE from 'three';


type Ctx = CanvasRenderingContext2D;
const make = (w: number, h: number, draw: (c: Ctx, w: number, h: number) => void) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!, w, h); return cv;
};
export const toTexture = (cv: HTMLCanvasElement, aniso = 8) => {
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = aniso; return t;
};
const rosette = (c: Ctx, x: number, y: number, R: number, r: number, n: number, k: number, turns = 1) => {
  c.beginPath();
  for (let i = 0; i <= 720 * turns; i++) { const a = (i / 720) * Math.PI * 2, q = R + r * Math.cos(a * n) * Math.cos(a * k); const px = x + q * Math.cos(a), py = y + q * Math.sin(a); if (i) c.lineTo(px, py); else c.moveTo(px, py); }
  c.stroke();
};
const waves = (c: Ctx, x0: number, x1: number, y: number, amp: number, len: number, n: number, gap: number) => {
  for (let k = 0; k < n; k++) { c.beginPath(); for (let x = x0; x <= x1; x += 3) { const yy = y + k * gap + amp * Math.sin((x / len) * Math.PI * 2 + k * 0.55) * Math.cos((x / (len * 4.3)) * Math.PI * 2); if (x === x0) c.moveTo(x, yy); else c.lineTo(x, yy); } c.stroke(); }
};

/** A note from a bank that does not exist: front on the top half, back on the bottom half. */
export function banknote() {
  return make(1024, 880, (c, W) => {
    const H = 440;
    const paper = (y: number, a: string, b: string) => { const g = c.createLinearGradient(0, y, W, y + H); g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, a); c.fillStyle = g; c.fillRect(0, y, W, H); };
    paper(0, '#dfe3cf', '#e8e4d2'); paper(H, '#dde2d0', '#d6e0d4');
    // front
    c.save(); c.lineWidth = 1; c.strokeStyle = 'rgba(38,92,74,.38)'; waves(c, 34, W - 34, 60, 16, 120, 22, 15); c.restore();
    c.strokeStyle = '#1f5a48'; c.lineWidth = 10; c.strokeRect(24, 24, W - 48, H - 48); c.lineWidth = 2; c.strokeRect(38, 38, W - 76, H - 76);
    c.strokeStyle = 'rgba(31,90,72,.75)'; c.lineWidth = 1.1; for (let i = 0; i < 9; i++) rosette(c, 786, 226, 66 + i * 9, 24, 9 + i, 4); c.fillStyle = 'rgba(232,230,212,.75)'; c.beginPath(); c.arc(786, 226, 58, 0, 7); c.fill();
    c.fillStyle = '#17463a'; c.font = '700 74px Cinzel'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('100', 786, 230);
    // engraved bank front
    c.strokeStyle = '#1c5141'; c.fillStyle = 'rgba(28,81,65,.12)'; c.lineWidth = 2.5; const bx = 252, by = 128, bw = 300, bh = 178;
    c.beginPath(); c.moveTo(bx - 22, by); c.lineTo(bx + bw / 2, by - 58); c.lineTo(bx + bw + 22, by); c.closePath(); c.fill(); c.stroke(); c.strokeRect(bx - 14, by, bw + 28, 18);
    for (let i = 0; i < 7; i++) { const x = bx + 6 + i * 46.5; c.fillRect(x, by + 22, 20, bh - 50); c.strokeRect(x, by + 22, 20, bh - 50); c.lineWidth = 0.8; for (let k = 1; k < 5; k++) { c.beginPath(); c.moveTo(x + k * 4, by + 24); c.lineTo(x + k * 4, by + bh - 30); c.stroke(); } c.lineWidth = 2.5; }
    for (let i = 0; i < 4; i++) c.strokeRect(bx - 16 - i * 9, by + bh - 26 + i * 9, bw + 32 + i * 18, 9);
    c.fillStyle = '#17463a'; c.font = '700 40px Cinzel'; c.fillText('Meridian Trust', bx + bw / 2, 352); c.font = '400 19px Cinzel'; c.fillText('will pay the bearer one hundred crowns', bx + bw / 2, 388);
    c.font = '700 48px Cinzel'; c.fillText('100', 108, 84); c.fillText('100', W - 104, 364);
    c.fillStyle = '#9c2336'; c.font = '600 25px "Archivo Variable"'; c.fillText('MT 4471 0962 B', 806, 76); c.fillText('MT 4471 0962 B', 150, 372);
    // back
    c.save(); c.translate(0, H); c.strokeStyle = 'rgba(38,92,74,.42)'; c.lineWidth = 1; waves(c, 34, W - 34, 46, 22, 150, 24, 14);
    c.strokeStyle = '#2a6b57'; c.lineWidth = 12; c.strokeRect(24, 24, W - 48, H - 48); c.lineWidth = 1.2;
    for (const [x, r] of [[250, 60], [512, 92], [774, 60]] as const) for (let i = 0; i < 9; i++) rosette(c, x, 220, r + i * 8, 22, 8 + i, 5);
    c.fillStyle = 'rgba(226,230,212,.82)'; c.beginPath(); c.arc(512, 220, 84, 0, 7); c.fill(); c.fillStyle = '#1b5342'; c.font = '700 96px Cinzel'; c.fillText('100', 512, 226); c.font = '700 34px Cinzel'; c.fillText('One hundred crowns', 512, 66); c.restore();
  });
}
export const clockDial = () => make(1024, 1024, (c, W) => {
  const m = W / 2; const g = c.createRadialGradient(m, m, 60, m, m, m); g.addColorStop(0, '#f1ecdc'); g.addColorStop(0.86, '#e6dfcb'); g.addColorStop(1, '#b9ad92'); c.fillStyle = g; c.fillRect(0, 0, W, W);
  c.translate(m, m); c.strokeStyle = '#1d1a16'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 470, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 440, 0, 7); c.stroke();
  for (let i = 0; i < 60; i++) { c.save(); c.rotate((i * Math.PI) / 30); c.fillStyle = '#1d1a16'; if (i % 5) c.fillRect(-2.5, -468, 5, 26); else c.fillRect(-7, -468, 14, 28); c.restore(); }
  c.fillStyle = '#1d1a16'; c.font = '700 104px Cinzel'; c.textAlign = 'center'; c.textBaseline = 'middle';
  ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { c.save(); c.rotate((i * Math.PI) / 6); c.translate(0, -362); if (i > 2 && i < 9) c.rotate(Math.PI); c.fillText(n, 0, 0); c.restore(); });
  c.font = '400 40px Cinzel'; c.fillText('Meridian Trust', 0, 150);
});
/** The crew's shared floor plan, with the change made in someone's hand that morning. */
export const floorPlan = () => make(1200, 840, (c, W, H) => {
  c.fillStyle = '#e4e2d3'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(60,70,80,.10)'; c.lineWidth = 1; for (let x = 0; x < W; x += 30) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y < H; y += 30) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  c.strokeStyle = 'rgba(90,86,70,.35)'; c.lineWidth = 2; for (const x of [W / 3, (2 * W) / 3]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
  const X = (x: number) => 150 + (x + 9.6) * 46, Z = (z: number) => 190 + (z + 10.7) * 26.5; c.strokeStyle = '#23303a'; c.lineWidth = 7; c.strokeRect(X(-9.6), Z(-7.2), 19.2 * 46, 16.8 * 26.5); c.strokeRect(X(4.6), Z(-10.7), 3.2 * 46, 3.0 * 26.5);
  c.lineWidth = 3; c.strokeRect(X(-7.2), Z(-3.3), 9.8 * 46, 0.8 * 26.5); for (const x of [-7.4, -3, 3, 7.4]) { c.beginPath(); c.arc(X(x), Z(-1), 10, 0, 7); c.stroke(); }
  c.fillStyle = '#e4e2d3'; c.fillRect(X(-1.4), Z(9.6) - 6, 2.8 * 46, 12); c.fillRect(X(9.6) - 6, Z(-2.2), 12, 1.4 * 26.5); c.fillRect(X(5.4), Z(-7.2) - 6, 1.6 * 46, 12);
  c.fillStyle = '#23303a'; c.font = '600 27px "Archivo Variable"'; c.textAlign = 'center'; c.fillText('vault', X(6.2), Z(-9)); c.fillText('counter', X(-4.8), Z(-3.8)); c.fillText('lane door', X(8.1), Z(-1.0)); c.fillText('front doors', X(0), Z(8.6)); c.font = '700 34px "Archivo Variable"'; c.textAlign = 'left'; c.fillText('Meridian Trust, ground floor', 60, 70); c.font = '500 25px "Archivo Variable"'; c.fillText('In 10:45:30   Vault 10:46:30   Out 10:47:45', 60, 110);
  // pencil original
  c.strokeStyle = 'rgba(60,62,66,.65)'; c.setLineDash([14, 10]); c.lineWidth = 5; c.beginPath(); c.moveTo(X(1.5), Z(-1.5)); c.lineTo(X(0.2), Z(8.6)); c.stroke(); c.setLineDash([]);
  // red pen amendment
  c.strokeStyle = '#b3202f'; c.fillStyle = '#b3202f'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(-0.1), Z(2.2)); c.lineTo(X(2.5), Z(0.1)); c.moveTo(X(0.1), Z(-0.1)); c.lineTo(X(2.4), Z(2.4)); c.stroke();
  c.beginPath(); c.moveTo(X(1.8), Z(-1.9)); c.bezierCurveTo(X(4), Z(-0.2), X(6), Z(-0.4), X(9.1), Z(-1.5)); c.stroke(); c.beginPath(); c.moveTo(X(8.4), Z(-2.5)); c.lineTo(X(9.2), Z(-1.5)); c.lineTo(X(8.3), Z(-0.6)); c.stroke(); c.beginPath(); c.ellipse(X(9.4), Z(-1.5), 34, 40, 0, 0, 7); c.stroke();
  c.font = '76px "Reenie Beanie"'; c.save(); c.translate(X(-9.0), Z(3.35)); c.rotate(-0.04); c.fillText('NOT the front.', 0, 0); c.fillText('Everyone out by the lane.', 0, 66); c.font = '60px "Reenie Beanie"'; c.fillText('changed this morning, A.V.', 30, 124); c.restore();
});
const phoneBase = (c: Ctx, W: number, H: number, bg: string) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); };
/** Screen of the phone in the planter at four moments. */
export function burnerScreen(state: 'typing' | 'sent' | 'reply') {
  return make(520, 1110, (c, W, H) => {
    phoneBase(c, W, H, '#10151a'); c.fillStyle = '#e8edf0'; c.font = '600 30px "Archivo Variable"'; c.textAlign = 'left'; c.fillText(state === 'reply' ? '10:47' : '10:46', 40, 52); c.fillStyle = '#1b242c'; c.fillRect(0, 78, W, 104); c.fillStyle = '#e8edf0'; c.font = '600 38px "Archivo Variable"'; c.fillText('C', 40, 143); c.fillStyle = '#8fa1ad'; c.font = '400 25px "Archivo Variable"'; c.fillText('No saved name', 86, 141);
    const bubble = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, 26); c.fill(); };
    const body = ['Five of them inside.', 'They leave by the lane', 'door, not the front.', 'One minute.'];
    if (state === 'typing') { c.fillStyle = '#1b242c'; c.fillRect(0, H - 520, W, 520); c.fillStyle = '#e8edf0'; c.font = '400 34px "Archivo Variable"'; body.slice(0, 3).forEach((l, i) => c.fillText(l, 34, H - 455 + i * 44)); c.fillStyle = '#2c3842'; for (let r = 0; r < 4; r++) for (let k = 0; k < 10 - r; k++) { c.beginPath(); c.roundRect(14 + r * 24 + k * 49.5, H - 300 + r * 72, 43, 60, 8); c.fill(); } }
    else { bubble(92, 230, 398, 224, '#1f6f5c'); c.fillStyle = '#f2f7f5'; c.font = '400 34px "Archivo Variable"'; body.forEach((l, i) => c.fillText(l, 118, 284 + i * 46)); c.fillStyle = '#8fa1ad'; c.font = '400 24px "Archivo Variable"'; c.textAlign = 'right'; c.fillText('Sent 10:46:41', 488, 488); c.textAlign = 'left'; }
    if (state === 'reply') { bubble(30, 530, 330, 92, '#2a353e'); c.fillStyle = '#f2f7f5'; c.font = '400 34px "Archivo Variable"'; c.fillText('In position. Go.', 58, 587); c.fillStyle = '#8fa1ad'; c.font = '400 24px "Archivo Variable"'; c.fillText('10:47:05', 34, 656); }
  });
}
export function timerScreen(sec: number) {
  return make(520, 1110, (c, W, H) => {
    phoneBase(c, W, H, '#0e1215'); c.fillStyle = '#f0ece2'; c.textAlign = 'center'; c.font = '500 30px "Archivo Variable"'; c.fillText('Stopwatch', W / 2, 120); c.lineWidth = 16; c.strokeStyle = '#263038'; c.beginPath(); c.arc(W / 2, 470, 200, 0, 7); c.stroke(); c.strokeStyle = '#e0a53c'; c.beginPath(); c.arc(W / 2, 470, 200, -Math.PI / 2, -Math.PI / 2 + ((sec % 60) / 60) * Math.PI * 2); c.stroke();
    c.font = '600 92px "Archivo Variable"'; const m = Math.floor(sec / 60), s = Math.floor(sec % 60); c.fillText(`${m}:${String(s).padStart(2, '0')}`, W / 2, 500); c.fillStyle = '#263038'; c.beginPath(); c.arc(130, 860, 70, 0, 7); c.arc(390, 860, 70, 0, 7); c.fill(); c.fillStyle = '#f0ece2'; c.font = '500 30px "Archivo Variable"'; c.fillText('Lap', 130, 870); c.fillText('Stop', 390, 870); c.font = '400 26px "Archivo Variable"'; c.fillStyle = '#8b959c'; c.fillText('Out by 2:15', W / 2, 740);
  });
}
export const tellerScreen = () => make(900, 560, (c, W, H) => {
  c.fillStyle = '#c9d6d0'; c.fillRect(0, 0, W, H); c.fillStyle = '#21493e'; c.fillRect(0, 0, W, 66); c.fillStyle = '#eef3ee'; c.font = '700 30px "Archivo Variable"'; c.fillText('Meridian Trust  Counter 3', 28, 44); c.fillStyle = '#f2f5ef'; c.fillRect(28, 92, 560, 430); c.fillRect(610, 92, 262, 200); c.fillRect(610, 312, 262, 210);
  c.fillStyle = '#30423c'; c.font = '500 24px "Archivo Variable"'; ['Cash drawer', 'Withdrawals today', 'Deposits today', 'Balance check'].forEach((t, i) => { c.fillText(t, 52, 140 + i * 84); c.fillStyle = i % 2 ? '#dfe8e0' : '#e8eee6'; c.fillRect(52, 156 + i * 84, 500, 40); c.fillStyle = '#30423c'; }); c.fillStyle = '#9c2336'; c.font = '700 28px "Archivo Variable"'; c.fillText('Session locked', 634, 360);
});
export const keypadScreen = (open: boolean) => make(320, 140, (c, W, H) => { c.fillStyle = open ? '#123a22' : '#20262a'; c.fillRect(0, 0, W, H); c.fillStyle = open ? '#7dffb0' : '#c8d8d0'; c.font = '700 54px "Archivo Variable"'; c.textAlign = 'center'; c.fillText(open ? 'OPEN' : 'LOCKED', W / 2, 88); });
export const docket = () => make(520, 400, (c, W, H) => { c.fillStyle = '#e9e4d0'; c.fillRect(0, 0, W, H); c.strokeStyle = '#6b2430'; c.lineWidth = 6; c.strokeRect(18, 18, W - 36, H - 36); c.fillStyle = '#2b2620'; c.textAlign = 'center'; c.font = '700 40px Cinzel'; c.fillText('Safe deposit', W / 2, 92); c.font = '700 128px Cinzel'; c.fillText('117', W / 2, 225); c.font = '500 30px "Archivo Variable"'; c.fillText('Bearer bonds, sealed', W / 2, 296); c.fillText('Held for the Carrow estate', W / 2, 340); });

