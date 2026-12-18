// A freely drawn shape behind a block, like an illustration in a book: a wobbly outline with a
// darker copy a little below it for depth. It stretches to the block, so content stays readable.
import type { ReactNode } from 'react';

// drawn on a 100 × 100 grid; each one wobbles differently
const SHAPES = [
  'M9 11 C25 1 52 5 79 3 C93 2 99 15 97 38 C95 58 100 78 92 90 C80 99 50 96 22 97 C6 97 1 84 3 60 C4 38 -1 18 9 11 Z',
  'M6 14 C18 2 45 6 70 2 C92 -1 99 16 97 34 C95 52 99 74 94 88 C88 99 62 95 38 98 C14 100 2 92 3 70 C4 50 0 26 6 14 Z',
  'M12 5 C34 0 60 6 86 4 C97 4 98 24 96 44 C94 64 99 84 88 94 C70 100 44 94 18 97 C4 98 2 80 4 58 C6 36 1 9 12 5 Z',
  'M4 20 C8 4 30 3 56 5 C80 7 96 1 98 22 C100 42 94 62 97 80 C99 96 80 98 56 96 C32 94 10 100 4 86 C-1 70 2 40 4 20 Z'
];

/** `stack`: another sheet peeks out from behind, like a little pile of stickers (there's more than one) */
export function Blob({ shape = 0, fill, edge, depth = 6, stack = false, className = '', children }: { shape?: number; fill: string; edge?: string; depth?: number; stack?: boolean; className?: string; children: ReactNode }) {
  const d = SHAPES[shape % SHAPES.length];
  return (
    <div className={'blob ' + className} style={{ paddingBottom: depth }}>
      {stack && <svg className="blob-bg blob-stack" style={{ top: 0, height: `calc(100% - ${depth}px)` }} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={SHAPES[(shape + 2) % SHAPES.length]} style={{ fill: edge || fill }} /></svg>}
      {edge && <svg className="blob-bg" style={{ top: depth, height: `calc(100% - ${depth}px)` }} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={d} style={{ fill: edge }} /></svg>}
      <svg className="blob-bg" style={{ top: 0, height: `calc(100% - ${depth}px)` }} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={d} style={{ fill }} /></svg>
      <div className="blob-in">{children}</div>
    </div>
  );
}

/** A little hand-drawn star, for the end of a line */
export const Sparkle = ({ size = 22, color = '#ffe27a' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 1.5 C13 8 16 11 22.5 12 C16 13.2 13.2 16 12 22.5 C10.8 16 8 13.2 1.5 12 C8 10.8 11 8 12 1.5 Z" fill={color} stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);
