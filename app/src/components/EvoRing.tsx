// The evolution ring: a ring of beads around the streak flame, one lit for each day of the
// current form. When the ring closes, the flame evolves. With `prev`, the beads earned since then
// light up one after another (the celebration after finishing the day).
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { STAGES, stageIndex } from '../lib/streak';
import { STAGE_GLOW } from './StreakFlame';

const C = 50, R = 46;
const pt = (a: number) => [C + R * Math.cos((a * Math.PI) / 180), C + R * Math.sin((a * Math.PI) / 180)];
const arc = (a0: number, a1: number) => { const [x0, y0] = pt(a0), [x1, y1] = pt(a1); return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };

export function EvoRing({ days, prev, size = 190, delay = 0.6, children }: { days: number; prev?: number; size?: number; delay?: number; children: ReactNode }) {
  const i = stageIndex(prev ?? days), st = STAGES[i], nx = STAGES[i + 1];
  const span = nx ? nx.min - st.min : 1;
  const total = nx ? Math.min(span, 14) : 1;
  const litOf = (d: number) => (!nx || d >= nx.min ? total : Math.max(0, Math.floor(((d - st.min) / span) * total)));
  const lit = litOf(days), was = prev === undefined ? lit : litOf(prev);
  const step = 360 / total, gap = total > 1 ? 9 : 0;
  const color = STAGE_GLOW[i];
  return (
    <div className={'evo-ring' + (lit === total ? ' full' : '')} style={{ width: size, height: size, ['--ring' as string]: color }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {Array.from({ length: total }, (_, j) => {
          const a0 = -90 + j * step + gap / 2, a1 = a0 + step - gap;
          const d = total === 1 ? arc(-90, 269.9) : arc(a0, a1);
          const fresh = j >= was && j < lit;
          return (
            <g key={j}>
              <path d={d} className="evo-track" />
              {j < lit && (fresh
                ? <motion.path d={d} className="evo-bead fresh" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: delay + (j - was) * 0.18, duration: 0.45, ease: 'easeOut' }} />
                : <path d={d} className="evo-bead" />)}
            </g>
          );
        })}
      </svg>
      <div className="evo-ring-in">{children}</div>
    </div>
  );
}
