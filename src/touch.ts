/* Some Windows laptops with a touch screen say they have no mouse. Believe a real mouse as soon as it moves. */
let mouse = false;
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !mouse) { mouse = true; document.documentElement.dataset.mouse = ''; } }, { passive: true });
export const isTouch = () => !mouse && matchMedia('(hover: none)').matches;
