import { Snowflake, Trophy } from '@phosphor-icons/react';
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
  const status = mark === 'done' ? 'Today is done. See you tomorrow.'
    : mark === 'rest' ? (streak ? 'Nothing is due today. Your streak is safe.' : 'Nothing is due today.')
    : mark === 'skip' ? 'Today won’t add to your streak, or break it.'
    : !todo ? 'Finish a habit to start your streak.'
    : cryo ? `${todo} ${todo === 1 ? 'habit' : 'habits'} left today to break it out.`
    : `${todo} ${todo === 1 ? 'habit' : 'habits'} left today to ${streak ? `reach ${streak + 1} days` : 'start a streak'}.`;
  const freezes = freezesOf(s), need = DAYS_PER_FREEZE - (s.streakLog?.toward || 0), week = weekDays(s);
  const saved = week.filter(d => d.frozen).map(d => WD[parseYmd(d.day).getDay()]);
  const freezeNote = (saved.length ? `Cryo saved your streak on ${saved.join(' and ')}. ` : freezes ? 'Miss a day and your flame goes into cryo, with your streak safe inside. ' : 'No cryos left: a missed day ends the streak. ')
    + (freezes < MAX_FREEZES ? `Do ${need} more ${need === 1 ? 'day' : 'days'} to earn one.` : '');
  const pw = perfectOf(s), weeks = (s.perfectWeeks || []).length;
  return (
    <Sheet open={open} onClose={onClose} className="streak-sheet">
      <div className="streak-hero">
        <EvoRing days={streak} size={196} gold={pw.gold}>{cryo ? <CryoFlame stage={idx} size={150} cracks={due ? 1 - todo / due : 0} /> : <span className={lit ? '' : 'flame-wait'}><StreakFlame stage={idx} size={124} progress={stageProgress(streak)} still={!lit} gold={pw.gold} /></span>}</EvoRing>
        <b className={'streak-num' + (cryo ? ' ice' : lit ? '' : ' wait')}>{streak}</b>
        <span className="streak-label">day streak · {st.name}</span>
        <p>{status}</p>
      </div>
      {cryo ? (
        <div className="evo-next cryo-card">
          <span className="cryo-hit"><CryoFlame stage={idx} size={52} cracks={due ? 1 - todo / due : 0} /></span>
          <span><span><b>{todo > 0 && todo < due ? 'It’s cracking' : 'Your flame is in cryo'}</b></span><small>{todo > 0 ? `Finish ${todo} ${todo < due ? 'more ' : ''}${todo === 1 ? 'habit' : 'habits'} today to break it out. Your ${streak}-day streak is safe inside.` : `Your ${streak}-day streak is safe inside. Finish the next day that has habits due to break it out.`}</small></span>
        </div>
      ) : nxt && (
        <div className="evo-next">
          <StreakFlame stage={idx + 1} size={40} still locked />
          <span><span><b>{nxt.min - streak} {nxt.min - streak === 1 ? 'day' : 'days'}</b> until it evolves</span><small>Every day fills the ring a little more. When it closes, your flame changes form.</small></span>
        </div>
      )}
      <div className={'pw-card card' + (pw.started ? ' on' : '')}>
        <div className="pw-head">
          <b>{pw.gold ? 'Perfect streak' : pw.started ? perfectLine(pw.n) : 'This week'}</b>
          {pw.started && <span>{pw.gold ? `${pw.n} days, no misses` : `${pw.inWeek} of ${PERFECT_WEEK}`}</span>}
        </div>
        <WeekTrack days={pw.started ? pw.days : week} gold={pw.started} />
      </div>
      <div className="streak-facts three">
        <div className="card"><Trophy size={26} weight="fill" color="var(--yellow)" /><b>{Math.max(s.bestStreak, streak)}</b><small>Best streak</small></div>
        <div className="card"><Snowflake size={26} weight="bold" color="var(--blue)" /><b>{freezes} of {MAX_FREEZES}</b><small>Cryos</small></div>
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
      <p className="fine">A day counts when everything due is done. A habit made today can start a streak, but only adds to one from tomorrow. Miss a day and cryo saves your streak: you can hold {MAX_FREEZES}, and every {DAYS_PER_FREEZE} days done earns one back. {PERFECT_START} days in a row without cryo start a perfect week, and {PERFECT_WEEK} turn your flame gold.</p>
    </Sheet>
  );
}
