import { useState } from 'react';
import { CaretDown, Check, Snowflake } from '@phosphor-icons/react';
import { play } from '../lib/sound';
import { Sheet } from './Sheet';
import { StreakFlame } from './StreakFlame';
import { CryoFlame } from './Cryo';
import { EvoRing } from './EvoRing';
import { PerfectWeekBadge } from './PerfectWeekBadge';
import { WeekTrack } from './WeekTrack';
import { DAYS_PER_FREEZE, MAX_FREEZES, PERFECT_START, PERFECT_WEEK, STAGES, dayMark, freezesOf, inCryo, nextStage, perfectOf, stageIndex, stageProgress, streakOf, weekDays, perfectLine } from '../lib/streak';
import { pendingHabits, requiredHabits } from '../lib/lock';
import { useApp } from '../lib/store';
import { parseYmd, today } from '../lib/dates';

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function StreakSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useApp();
  const streak = streakOf(s);
  const idx = stageIndex(streak);
  const st = STAGES[idx];
  const nxt = nextStage(streak);
  const mark = dayMark(s, today()), lit = mark === 'done' || mark === 'rest', todo = pendingHabits(s).length;
  const cryo = inCryo(s), due = requiredHabits(s).length;
  // short enough to read in a glance
  const status = mark === 'done' ? 'Today is done'
    : mark === 'rest' ? 'Rest day · streak safe'
    : mark === 'skip' ? 'Today doesn’t count either way'
    : !todo ? 'Finish a habit to start'
    : cryo ? `${todo} left to break out of cryo`
    : `${todo} left today`;
  const freezes = freezesOf(s), need = DAYS_PER_FREEZE - (s.streakLog?.toward || 0), week = weekDays(s);
  const saved = week.filter(d => d.frozen).map(d => WD[parseYmd(d.day).getDay()]);
  const freezeNote = (saved.length ? `Cryo saved your streak on ${saved.join(' and ')}. ` : freezes ? 'Miss a day and your flame goes into cryo, with your streak safe inside. ' : 'No cryos left: a missed day ends the streak. ')
    + (freezes < MAX_FREEZES ? `Do ${need} more ${need === 1 ? 'day' : 'days'} to earn one.` : '');
  const pw = perfectOf(s), weeks = (s.perfectWeeks || []).length;
  const [more, setMore] = useState(false);
  const toNext = nxt ? nxt.min - streak : 0;
  return (
    <Sheet open={open} onClose={onClose} className="streak-sheet calm">
      {/* one glance: the flame, the number, and what today needs */}
      <div className="sk-hero">
        <EvoRing days={streak} size={150} gold={pw.gold}>{cryo ? <CryoFlame stage={idx} size={116} cracks={due ? 1 - todo / due : 0} /> : <span className={lit ? '' : 'flame-wait'}><StreakFlame stage={idx} size={94} progress={stageProgress(streak)} still={!lit} gold={pw.gold} /></span>}</EvoRing>
        <b className={'sk-num' + (cryo ? ' ice' : lit ? '' : ' wait')}>{streak}</b>
        <span className="sk-label">{streak === 1 ? 'day' : 'days'} · {st.name}</span>
        <span className={'sk-status' + (cryo ? ' ice' : lit ? ' done' : '')}>{lit && <Check size={14} weight="bold" />}{cryo && <Snowflake size={14} weight="bold" />}{status}</span>
      </div>

      <div className="sk-week">
        <div className="sk-week-h"><b>{pw.gold ? 'Perfect streak' : pw.started ? perfectLine(pw.n) : 'This week'}</b>{pw.started && <span>{pw.gold ? `${pw.n} days` : `${pw.inWeek} of ${PERFECT_WEEK}`}</span>}</div>
        <WeekTrack days={pw.started ? pw.days : week} gold={pw.started} />
      </div>

      <div className="sk-stats">
        <div><b>{Math.max(s.bestStreak, streak)}</b><small>Best</small></div>
        <div><b className="ice">{freezes}<i>/{MAX_FREEZES}</i></b><small>Cryos</small></div>
        <div><b>{nxt ? toNext : '—'}</b><small>{nxt ? `${toNext === 1 ? 'Day' : 'Days'} to ${nxt.name}` : 'Final form'}</small></div>
      </div>

      <button type="button" className={'sk-more' + (more ? ' on' : '')} onClick={() => { play('tap'); setMore(v => !v); }}>
        {more ? 'Less' : 'Forms, cryo and how it works'} <CaretDown size={14} weight="bold" />
      </button>
      {more && <div className="sk-details">
        {cryo && <p className="pass-note">{todo > 0 ? `Finish ${todo} ${todo === 1 ? 'habit' : 'habits'} today to break your flame out of cryo. Your ${streak}-day streak is safe inside.` : `Your ${streak}-day streak is safe inside. Finish the next day that has habits due to break it out.`}</p>}
        <p className="pass-note">{freezeNote}</p>
        <div className="sk-row"><PerfectWeekBadge size={26} earned={weeks > 0} /><span><b>{weeks} perfect {weeks === 1 ? 'week' : 'weeks'}</b><small>{PERFECT_WEEK} days in a row with no cryo turn your flame gold</small></span></div>
        <div className="evo-path">
          {STAGES.map((x, i) => (
            <div key={x.id} className={'evo' + (i <= idx ? ' got' : '') + (i === idx ? ' now' : '')}>
              <StreakFlame stage={i} size={52} still locked={i > idx} />
              <b>{i <= idx ? x.name : '???'}</b>
              <small>{x.min} {x.min === 1 ? 'day' : 'days'}</small>
            </div>
          ))}
        </div>
        <p className="fine">A day counts when everything due is done. A habit made today can start a streak, but only adds to one from tomorrow. Miss a day and cryo saves your streak: you can hold {MAX_FREEZES}, and every {DAYS_PER_FREEZE} days done earns one back. {PERFECT_START} days in a row without cryo put you on the way to a perfect week, and {PERFECT_WEEK} turn your flame gold.</p>
      </div>}
    </Sheet>
  );
}
