/** Banknote engraving: many fine sine lines woven together, drawn once and used as a CSS image. */
const line = (w: number, h: number, f: (x: number) => number) => { let d = ''; for (let x = 0; x <= w; x += 2) d += `${x ? 'L' : 'M'}${x} ${(h / 2 + f(x / w) * h * 0.46).toFixed(2)}`; return d; };
const P = Math.PI * 2;
export function band(color: string, w = 360, h = 30) {
  const a: string[] = []; for (let i = 0; i < 9; i++) { const o = i / 9; a.push(line(w, h, (u) => Math.sin(P * (u * 3 + o)) * (0.62 + 0.38 * Math.cos(P * (u * 6 + o * 2))))); a.push(line(w, h, (u) => Math.sin(P * (-u * 3 + o) + 1.1) * (0.62 + 0.38 * Math.cos(P * (u * 6 - o * 2))))); }
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'><g fill='none' stroke='${color}' stroke-width='.55'>${a.map((d) => `<path d='${d}'/>`).join('')}</g></svg>`)}")`;
}
export function rosette(color: string, n = 760) {
  const c = n / 2, a: string[] = []; for (const [k, r0, r1, m] of [[17, 0.94, 0.13, 3], [23, 0.70, 0.15, 4], [13, 0.45, 0.16, 3], [9, 0.24, 0.10, 2]] as const) for (let j = 0; j < 6; j++) { let d = ''; const N = 900; for (let i = 0; i <= N; i++) { const t = (i / N) * P, r = c * (r0 - r1 + r1 * Math.sin(k * t + (j / 6) * P) * (0.75 + 0.25 * Math.sin(m * t))); d += `${i ? 'L' : 'M'}${(c + Math.cos(t) * r).toFixed(1)} ${(c + Math.sin(t) * r).toFixed(1)}`; } a.push(d); }
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${n}' height='${n}' viewBox='0 0 ${n} ${n}'><g fill='none' stroke='${color}' stroke-width='.7'>${a.map((d) => `<path d='${d}'/>`).join('')}</g></svg>`)}")`;
}
export function paint() { const s = document.documentElement.style; s.setProperty('--band', band('#16352c')); s.setProperty('--band-red', band('#b3202f')); s.setProperty('--rosette', rosette('#8fae9f')); }
