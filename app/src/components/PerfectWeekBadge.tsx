// The perfect week badge: a gold shield with thickness, a white flame, and seven days under it.
// Grey and flat when not earned yet.
import { useId } from 'react';

const SHIELD = 'M60 6 L104 22 V58 C104 86 84 104 60 114 C36 104 16 86 16 58 V22 Z';
// a three-tongued flame (bottom centre at 60,110) and a plain one for its hot core
const FLAME = 'M60 6 C64 22 72 30 78 38 C80 30 82 24 82 16 C94 32 98 52 96 72 C94 96 80 110 60 110 C40 110 26 96 24 72 C22 52 26 32 38 16 C38 24 40 30 42 38 C48 30 56 22 60 6 Z';
const CORE = 'M60 10 C66 30 92 44 92 74 C92 96 78 110 60 110 C42 110 28 96 28 74 C28 50 54 34 60 10 Z';
const at = (s: number) => `translate(60 78) scale(${s}) translate(-60 -110)`;

export function PerfectWeekBadge({ size = 56, earned = true }: { size?: number; earned?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const c = (gold: string, grey: string) => (earned ? gold : grey);
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className="pw-badge">
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c('#ffe27a', '#e3e3e3')} /><stop offset="1" stopColor={c('#ffb000', '#c9c9c9')} /></linearGradient>
        <clipPath id={`${id}c`}><path d={SHIELD} /></clipPath>
      </defs>
      <ellipse cx="60" cy="116" rx="34" ry="4" fill="#000" opacity=".12" />
      <path d={SHIELD} transform="translate(0 5)" fill={c('#c77800', '#b3b3b3')} />
      <path d={SHIELD} fill={`url(#${id}f)`} />
      <g clipPath={`url(#${id}c)`}><path d="M60 0 V120 H120 V0 Z" fill={c('#e08a00', '#9e9e9e')} opacity=".22" /></g>
      <path d="M60 14 L96 27 V58 C96 81 80 96 60 105 C40 96 24 81 24 58 V27 Z" fill="none" stroke={c('#fff4c2', '#f2f2f2')} strokeWidth="2.5" opacity=".85" />
      <path d={FLAME} transform={at(0.44)} fill="#fff" opacity={earned ? 1 : 0.8} />
      <path d={CORE} transform={at(0.22)} fill={c('#ffb000', '#c9c9c9')} />
      {Array.from({ length: 7 }, (_, i) => <circle key={i} cx={39 + i * 7} cy="91" r="2.6" fill="#fff" opacity={earned ? 1 : 0.8} />)}
    </svg>
  );
}
