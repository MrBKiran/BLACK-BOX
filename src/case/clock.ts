/** The robbery runs from 10:46:24 to the freeze at 10:47:12. */
export const T_END = 48, CLOCK0 = 10 * 3600 + 46 * 60 + 24;
export const clockText = (t: number, tenths = false) => {
  const s = CLOCK0 + Math.max(0, Math.min(T_END, t)) + 1e-6, h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, q = Math.floor(s) % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(q).padStart(2, '0')}${tenths ? '.' + Math.floor((s % 1) * 10) : ''}`;
};
