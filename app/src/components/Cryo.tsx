// The flame in cryo: frozen inside a block of ice after a missed day. Each habit finished cracks it
// a little more (cracks: 0 to 1); when the day is done it shatters (broken) and the flame is back.
import { useId } from 'react';
import { StreakFlame } from './StreakFlame';

const CRACKS = [
  'M72 36 L66 54 L74 64 L68 78', 'M128 92 L110 88 L102 96 L88 90', 'M18 98 L36 94 L44 104 L58 98',
  'M68 78 L80 92 L74 108 M68 78 L54 88', 'M66 54 L48 60 L40 52 M74 64 L92 62 L100 70', 'M74 108 L66 124 L72 148 M88 90 L92 112 L106 120'
];
// pieces of the block, and where each flies to
const SHARDS: [string, number, number, number][] = [
  ['M18 36 H62 L40 70 L18 60 Z', -70, -60, -80], ['M62 36 H104 L84 66 L40 70 Z', -6, -92, 40], ['M104 36 H142 L128 78 L84 66 Z', 74, -56, 90],
  ['M18 60 L40 70 L52 104 L18 100 Z', -92, 6, -60], ['M84 66 L128 78 V112 L92 104 Z', 90, 10, 70], ['M18 100 L52 104 L60 148 H18 Z', -66, 64, -110],
  ['M52 104 L92 104 L84 148 H60 Z', 4, 88, 30], ['M92 104 L128 112 V148 H84 Z', 70, 66, 120]
];

export function CryoFlame({ stage, size, cracks = 0, broken = false }: { stage: number; size: number; cracks?: number; broken?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const shown = broken ? CRACKS.length : Math.min(CRACKS.length, Math.round(cracks * CRACKS.length));
  return (
    <span className={'cryo' + (broken ? ' broken' : '')} style={{ width: size, height: size }}>
      <StreakFlame stage={stage} size={size * 0.66} still={!broken} />
      <svg viewBox="0 0 160 160" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity=".72" /><stop offset=".45" stopColor="#bfeaff" stopOpacity=".46" /><stop offset="1" stopColor="#4fb8f2" stopOpacity=".62" /></linearGradient>
        </defs>
        <g className="cryo-block">
          <ellipse cx="80" cy="150" rx="58" ry="7" fill="#003a66" opacity=".22" />
          {/* top, front and side of the block */}
          <path d="M20 38 L38 20 Q42 16 48 16 H128 Q138 16 142 22 L126 38 Z" fill="#f2fbff" opacity=".85" />
          <path d="M126 38 L142 22 Q146 26 146 34 V118 Q146 124 142 128 L126 146 Z" fill="#2f9be0" opacity=".6" />
          <rect x="18" y="36" width="110" height="112" rx="12" fill={`url(#${id})`} stroke="#fff" strokeOpacity=".85" strokeWidth="2.5" />
          <rect x="18" y="36" width="110" height="112" rx="12" fill="none" stroke="#1c8fd6" strokeOpacity=".5" strokeWidth="5" />
          <path d="M30 62 V50 Q30 48 32 48 H48" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".9" />
          <path d="M34 124 L50 104" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".55" />
          {CRACKS.slice(0, shown).map(d => <g key={d} fill="none" strokeLinecap="round" strokeLinejoin="round" className="cryo-crack"><path d={d} stroke="#0f6bb8" strokeOpacity=".55" strokeWidth="5" /><path d={d} stroke="#fff" strokeWidth="2.6" /></g>)}
        </g>
        {broken && SHARDS.map(([d, x, y, r], i) => <path key={i} d={d} className="cryo-shard" fill={i % 2 ? '#d9f4ff' : '#8fd6ff'} stroke="#fff" strokeWidth="2" style={{ ['--x' as string]: `${x}px`, ['--y' as string]: `${y}px`, ['--r' as string]: `${r}deg` }} />)}
      </svg>
    </span>
  );
}
