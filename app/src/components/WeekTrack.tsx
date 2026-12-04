// Monday to Sunday as a row of days; days done in a row are joined by a band. Gold while the
// week is still perfect. `pop`: days light up one by one (the perfect week celebration).
import { Check, Ticket } from '@phosphor-icons/react';
import { parseYmd } from '../lib/dates';

type Day = { day: string; done: boolean; rest: boolean; free: boolean; isToday: boolean; future: boolean; missed: boolean };
const L = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function WeekTrack({ days, gold, pop = false }: { days: Day[]; gold: boolean; pop?: boolean }) {
  const lit = (d: Day) => d.done || (d.rest && !d.future);
  return (
    <div className={'wk' + (gold ? ' gold' : '') + (pop ? ' pop' : '')}>
      {days.map((d, i) => {
        const on = lit(d), joinL = on && i > 0 && lit(days[i - 1]), joinR = on && i < 6 && lit(days[i + 1]);
        return (
          <div key={d.day} className={'wk-day' + (on ? ' on' : '') + (d.free ? ' free' : '') + (d.missed ? ' miss' : '') + (d.isToday ? ' today' : '') + (d.future ? ' future' : '')}
            style={pop ? { animationDelay: `${0.35 + i * 0.13}s` } : undefined}>
            <span className="wk-band">{joinL && <i className="l" />}{joinR && <i className="r" />}</span>
            <span className="wk-dot">{d.free ? <Ticket size={15} weight="fill" /> : on ? <Check size={15} weight="bold" /> : null}</span>
            <small>{L[parseYmd(d.day).getDay()]}</small>
          </div>
        );
      })}
    </div>
  );
}
