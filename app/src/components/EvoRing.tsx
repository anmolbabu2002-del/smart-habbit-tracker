// The evolution ring: a ring of beads around the streak flame that fills a little every day of the
// current form (a long form's beads fill over several days). When it closes, the flame evolves.
// With `prev`, what was earned since then fills in as you watch (the celebration after the day).
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { STAGES, stageIndex } from '../lib/streak';
import { STAGE_GLOW } from './StreakFlame';

const C = 50, R = 46;
const pt = (a: number) => [C + R * Math.cos((a * Math.PI) / 180), C + R * Math.sin((a * Math.PI) / 180)];
const arc = (a0: number, a1: number) => { const [x0, y0] = pt(a0), [x1, y1] = pt(a1); return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };
const unit = (x: number) => Math.max(0, Math.min(1, x));

export function EvoRing({ days, prev, size = 190, delay = 0.6, gold = false, children }: { days: number; prev?: number; size?: number; delay?: number; gold?: boolean; children: ReactNode }) {
  const i = stageIndex(prev ?? days), st = STAGES[i], nx = STAGES[i + 1];
  const span = nx ? nx.min - st.min : 1;
  const total = nx ? Math.min(span, 14) : 1;
  const beads = (d: number) => (!nx ? total : unit((d - st.min) / span) * total); // how many are filled, parts included
  const now = beads(days), was = prev === undefined ? now : beads(prev);
  const step = 360 / total, gap = total > 1 ? 9 : 0, len = total === 1 ? 359.9 : step - gap;
  return (
    <div className={'evo-ring' + (now >= total ? ' full' : '')} style={{ width: size, height: size, ['--ring' as string]: gold ? '#ffc800' : STAGE_GLOW[i] }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {Array.from({ length: total }, (_, j) => {
          const a0 = -90 + j * step + gap / 2;
          const f0 = unit(was - j), f1 = unit(now - j); // this bead: filled before, filled now
          return (
            <g key={j}>
              <path d={arc(a0, a0 + len)} className="evo-track" />
              {f0 > 0 && <path d={arc(a0, a0 + len * f0)} className="evo-bead" />}
              {f1 > f0 && <motion.path d={arc(a0 + len * f0, a0 + len * f1)} className="evo-bead" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }}
                transition={{ delay: delay + Math.max(0, j - Math.floor(was)) * 0.18, duration: 0.45, ease: 'easeOut' }} />}
            </g>
          );
        })}
      </svg>
      <div className="evo-ring-in">{children}</div>
    </div>
  );
}
