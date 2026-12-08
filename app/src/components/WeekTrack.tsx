// Seven days in a row (Monday to Sunday, or a perfect week): a tick for done, a dash for a rest day, a
// snowflake for one cryo saved. Days that keep the streak going are joined by a band. Gold for a
// perfect week. `pop`: days light up one by one (the perfect week celebration).
import { Check, Minus, Snowflake } from '@phosphor-icons/react';
import { parseYmd } from '../lib/dates';

type Day = { day: string; done: boolean; rest: boolean; frozen: boolean; isToday: boolean; future: boolean; missed: boolean };
const L = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function WeekTrack({ days, gold, pop = false }: { days: Day[]; gold: boolean; pop?: boolean }) {
  const safe = (d: Day) => d.done || d.frozen || (d.rest && !d.isToday);
  return (
    <div className={'wk' + (gold ? ' gold' : '') + (pop ? ' pop' : '')}>
      {days.map((d, i) => {
        const on = d.done, joinL = safe(d) && i > 0 && safe(days[i - 1]), joinR = safe(d) && i < 6 && safe(days[i + 1]);
        return (
          <div key={d.day} className={'wk-day' + (on ? ' on' : '') + (d.frozen ? ' frozen' : '') + (d.rest ? ' rest' : '') + (d.missed ? ' miss' : '') + (d.isToday ? ' today' : '') + (d.future ? ' future' : '')}
            style={pop ? { animationDelay: `${0.35 + i * 0.13}s` } : undefined}>
            <span className="wk-band">{joinL && <i className="l" />}{joinR && <i className="r" />}</span>
            <span className="wk-dot">{d.frozen ? <Snowflake size={17} weight="bold" /> : on ? <Check size={15} weight="bold" /> : d.rest ? <Minus size={13} weight="bold" /> : null}</span>
            <small>{L[parseYmd(d.day).getDay()]}</small>
          </div>
        );
      })}
    </div>
  );
}
