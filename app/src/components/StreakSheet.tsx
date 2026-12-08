import { Snowflake, Trophy } from '@phosphor-icons/react';
import { Sheet } from './Sheet';
import { StreakFlame } from './StreakFlame';
import { EvoRing } from './EvoRing';
import { PerfectWeekBadge } from './PerfectWeekBadge';
import { WeekTrack } from './WeekTrack';
import { DAYS_PER_FREEZE, MAX_FREEZES, STAGES, dayMark, freezesOf, nextStage, perfectSoFar, stageIndex, stageProgress, streakOf, weekDays } from '../lib/streak';
import { pendingHabits } from '../lib/lock';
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
  const status = mark === 'done' ? 'Today is done. See you tomorrow.'
    : mark === 'rest' ? (streak ? 'Nothing is due today. Your streak is safe.' : 'Nothing is due today.')
    : mark === 'skip' ? 'Today won’t add to your streak, or break it.'
    : !todo ? 'Finish a habit to start your streak.'
    : `${todo} ${todo === 1 ? 'habit' : 'habits'} left today to ${streak ? `reach ${streak + 1} days` : 'start a streak'}.`;
  const freezes = freezesOf(s), need = DAYS_PER_FREEZE - (s.streakLog?.toward || 0), week = weekDays(s);
  const saved = week.filter(d => d.frozen).map(d => WD[parseYmd(d.day).getDay()]);
  const freezeNote = (saved.length ? `A freeze saved your streak on ${saved.join(' and ')}. ` : freezes ? 'Miss a day and a freeze saves your streak. ' : 'No freezes left: a missed day ends the streak. ')
    + (freezes < MAX_FREEZES ? `Do ${need} more ${need === 1 ? 'day' : 'days'} to earn one.` : '');
  const pw = perfectSoFar(s), weeks = (s.perfectWeeks || []).length;
  return (
    <Sheet open={open} onClose={onClose} className="streak-sheet">
      <div className="streak-hero">
        <EvoRing days={streak} size={196}><span className={lit ? '' : 'flame-wait'}><StreakFlame stage={idx} size={124} progress={stageProgress(streak)} still={!lit} /></span></EvoRing>
        <b className={'streak-num' + (lit ? '' : ' wait')}>{streak}</b>
        <span className="streak-label">day streak · {st.name}</span>
        <p>{status}</p>
      </div>
      {nxt && (
        <div className="evo-next">
          <StreakFlame stage={idx + 1} size={40} still locked />
          <span><span><b>{nxt.min - streak} {nxt.min - streak === 1 ? 'day' : 'days'}</b> until it evolves</span><small>Every day fills the ring a little more. When it closes, your flame changes form.</small></span>
        </div>
      )}
      <div className={'pw-card card' + (pw.ok ? ' on' : '')}>
        <div className="pw-head">
          <b>{pw.ok ? 'Perfect week' : 'This week'}</b>
          <span>{pw.ok ? `${pw.days} of 7` : 'Next perfect week starts Monday'}</span>
        </div>
        <WeekTrack days={week} gold={pw.ok} />
      </div>
      <div className="streak-facts three">
        <div className="card"><Trophy size={26} weight="fill" color="var(--yellow)" /><b>{Math.max(s.bestStreak, streak)}</b><small>Best streak</small></div>
        <div className="card"><Snowflake size={26} weight="bold" color="var(--blue)" /><b>{freezes} of {MAX_FREEZES}</b><small>Streak freezes</small></div>
        <div className="card"><PerfectWeekBadge size={28} earned={weeks > 0} /><b>{weeks}</b><small>Perfect weeks</small></div>
      </div>
      <p className="pass-note">{freezeNote}</p>
      <h3 className="field-label">Evolutions</h3>
      <div className="evo-path">
        {STAGES.map((x, i) => (
          <div key={x.id} className={'evo' + (i <= idx ? ' got' : '') + (i === idx ? ' now' : '')}>
            <StreakFlame stage={i} size={52} still locked={i > idx} />
            <b>{i <= idx ? x.name : '???'}</b>
            <small>{x.min} {x.min === 1 ? 'day' : 'days'}</small>
          </div>
        ))}
      </div>
      <p className="fine">A day counts when everything due is done. Miss one and a streak freeze saves your streak by itself. You can hold {MAX_FREEZES}, and every {DAYS_PER_FREEZE} days done earns one back. A perfect week is Monday to Sunday without a freeze.</p>
    </Sheet>
  );
}
