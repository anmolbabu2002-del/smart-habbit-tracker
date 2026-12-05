import { Ticket, Trophy } from '@phosphor-icons/react';
import { Sheet } from './Sheet';
import { StreakFlame } from './StreakFlame';
import { EvoRing } from './EvoRing';
import { PerfectWeekBadge } from './PerfectWeekBadge';
import { WeekTrack } from './WeekTrack';
import { PASSES_PER_WEEK, STAGES, freeDaysOf, nextStage, passesLeft, perfectSoFar, stageIndex, stageProgress, streakOf, weekDays } from '../lib/streak';
import { useApp } from '../lib/store';
import { parseYmd, weekOf } from '../lib/dates';

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function StreakSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useApp();
  const streak = streakOf(s);
  const idx = stageIndex(streak);
  const st = STAGES[idx];
  const nxt = nextStage(streak);
  const left = passesLeft(s), used = freeDaysOf(s, weekOf());
  const passNote = used.length ? `Saved your streak on ${used.map(d => WD[parseYmd(d).getDay()]).join(' and ')}.${left ? '' : ' New ones come Monday.'}` : 'Miss a day and one saves your streak';
  const pw = perfectSoFar(s), weeks = (s.perfectWeeks || []).length;
  return (
    <Sheet open={open} onClose={onClose} className="streak-sheet">
      <div className="streak-hero">
        <EvoRing days={streak} size={196}><StreakFlame stage={idx} size={124} progress={stageProgress(streak)} /></EvoRing>
        <b className="streak-num">{streak}</b>
        <span className="streak-label">day streak · {st.name}</span>
        <p>{st.blurb}</p>
      </div>
      {nxt && (
        <div className="evo-next">
          <StreakFlame stage={idx + 1} size={40} still locked />
          <span><b>{nxt.min - streak} {nxt.min - streak === 1 ? 'day' : 'days'}</b> until it evolves<small>Each day lights one more bead. When the ring closes, it changes form.</small></span>
        </div>
      )}
      <div className={'pw-card card' + (pw.ok ? ' on' : '')}>
        <div className="pw-head">
          <b>{pw.ok ? 'Perfect week' : 'This week'}</b>
          <span>{pw.ok ? `${pw.days} of 7` : 'Next perfect week starts Monday'}</span>
        </div>
        <WeekTrack days={weekDays(s)} gold={pw.ok} />
      </div>
      <div className="streak-facts three">
        <div className="card"><Trophy size={26} weight="fill" color="var(--yellow)" /><b>{Math.max(s.bestStreak, streak)}</b><small>Best streak</small></div>
        <div className="card"><Ticket size={26} weight="fill" color="var(--purple)" /><b>{left} of {PASSES_PER_WEEK}</b><small>Free passes</small></div>
        <div className="card"><PerfectWeekBadge size={28} earned={weeks > 0} /><b>{weeks}</b><small>Perfect weeks</small></div>
      </div>
      <p className="pass-note">{passNote}</p>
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
      <p className="fine">A day counts when everything due is done. You get {PASSES_PER_WEEK} free passes every week (Mon–Sun): miss a day and one saves your streak automatically. Do every day from Monday to Sunday without one for a perfect week.</p>
    </Sheet>
  );
}
