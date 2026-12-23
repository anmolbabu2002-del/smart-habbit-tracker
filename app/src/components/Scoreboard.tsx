// Behind the garden's big number: twelve weeks at a glance (tap one to see its garden) and your records.
// It opens on a tap, so the garden itself stays one calm screen.
import type { CSSProperties } from 'react';
import { addDays, parseYmd } from '../lib/dates';
import type { Record30 } from '../lib/record';

const month = (d: string) => parseYmd(d).toLocaleDateString('en-GB', { month: 'short' });
const short = (d: string) => parseYmd(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function Scoreboard({ r, week, onWeek }: { r: Record30; week: string; onWeek: (w: string) => void }) {
  const best = r.age >= 30 ? r.best : Math.max(...r.weeks.map(w => w.pct ?? 0));
  return (
    <div className="sb">
      <div className="sb-weeks">{r.weeks.map((w, i) => {
        const on = w.week === week, first = i === 0 || month(w.week) !== month(r.weeks[i - 1].week);
        return <button key={w.week} type="button" disabled={w.pct === null} aria-pressed={on} className={(on ? 'on' : '') + (w.perfect ? ' gold' : '')} onClick={() => onWeek(w.week)}
          aria-label={w.pct === null ? undefined : `${short(w.week)} to ${short(addDays(w.week, 6))}: ${w.pct}%${w.perfect ? ', perfect week' : ''}`}>
          <span style={{ ['--h' as string]: `${w.pct ?? 0}%` } as CSSProperties}>{on && w.pct !== null && <b>{w.pct}%</b>}<i /></span><small>{first && month(w.week)}</small>
        </button>;
      })}</div>
      <dl className="sb-best">
        <div><dd>{best}%</dd><dt>{r.age >= 30 ? 'Best 30 days' : 'Best week'}</dt></div>
        <div><dd>{r.perfect}</dd><dt><i />Perfect {r.perfect === 1 ? 'week' : 'weeks'}</dt></div>
        <div><dd>{r.steady}</dd><dt>{r.steady === 1 ? 'Day' : 'Days'} without missing twice</dt></div>
      </dl>
    </div>
  );
}
