/* Progressive Blur after Skiper UI's free component skiper41 (https://skiper-ui.com), used under its free
   licence with attribution. Written again here in plain CSS: a gradient, a mask and a backdrop blur. */
import type { CSSProperties } from 'react';
export const ProgressiveBlur = ({ height = 56, color = 'var(--paper)' }: { height?: number; color?: string }) => (
  <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height, pointerEvents: 'none', background: `linear-gradient(to top, ${color}, transparent)`, maskImage: 'linear-gradient(to top, #000 45%, transparent)', WebkitMaskImage: 'linear-gradient(to top, #000 45%, transparent)', backdropFilter: 'blur(4px)' } as CSSProperties} />
);
