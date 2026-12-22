import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CaretDown, Check, Snowflake, ArrowsClockwise, LockSimpleOpen, Moon, Info } from '@phosphor-icons/react';
import { play } from '../lib/sound';
import { Sheet } from './Sheet';
import { StreakFlame } from './StreakFlame';
import { CryoFlame } from './Cryo';
import { EvoRing } from './EvoRing';
import { PerfectWeekBadge } from './PerfectWeekBadge';
import { WeekTrack } from './WeekTrack';
import { WEEK_CRYOS, PERFECT_WEEK, STAGES, cryoUnlocked, dayMark, freezesOf, inCryo, nextStage, perfectOf, stageIndex, stageProgress, streakOf, weekDays, perfectLine } from '../lib/streak';
import { pendingHabits, requiredHabits } from '../lib/lock';
import { useApp } from '../lib/store';
import { today } from '../lib/dates';

export function StreakSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useApp();
  const streak = streakOf(s);
  const idx = stageIndex(streak);
  const st = STAGES[idx];
  const nxt = nextStage(streak);
  const mark = dayMark(s, today()), lit = mark === 'done' || mark === 'rest', todo = pendingHabits(s).length;
  const cryo = inCryo(s), due = requiredHabits(s).length, opened = cryo && cryoUnlocked(s); // a Cryo opened Habit Lock: today can't thaw it
  // short enough to read in a glance
  const status = mark === 'done' ? 'Today is done'
    : mark === 'rest' ? 'Rest day · streak safe'
    : mark === 'skip' ? 'Today doesn’t count either way'
    : !todo ? 'Finish a habit to start'
    : opened ? 'Cryo day · streak safe'
    : cryo ? `${todo} left to break out of cryo`
    : `${todo} left today`;
  const freezes = freezesOf(s), week = weekDays(s);
  const pw = perfectOf(s), weeks = (s.perfectWeeks || []).length;
  const [more, setMore] = useState(false), [rules, setRules] = useState(false);
  const toNext = nxt ? nxt.min - streak : 0;
  return (
    <Sheet open={open} onClose={onClose} className="streak-sheet calm">
      {/* one glance: the flame, the number, and what today needs */}
      <button type="button" className="sk-info" aria-label="How the streak works" onClick={() => { play('tap'); setRules(true); }}><Info size={20} weight="bold" /></button>
      <AnimatePresence>{rules && <Rules onClose={() => { play('tap'); setRules(false); }} />}</AnimatePresence>
      <div className="sk-hero">
        <EvoRing days={streak} size={150} gold={pw.gold}>{cryo ? <CryoFlame stage={idx} size={116} cracks={due && !opened ? 1 - todo / due : 0} /> : <span className={lit ? '' : 'flame-wait'}><StreakFlame stage={idx} size={94} progress={stageProgress(streak)} still={!lit} gold={pw.gold} /></span>}</EvoRing>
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
        <div><b className="ice">{freezes}<i>/{WEEK_CRYOS}</i></b><small>Cryos this week</small></div>
        <div><b>{nxt ? toNext : '—'}</b><small>{nxt ? `${toNext === 1 ? 'Day' : 'Days'} to ${nxt.name}` : 'Final form'}</small></div>
      </div>

      <button type="button" className={'sk-more' + (more ? ' on' : '')} onClick={() => { play('tap'); setMore(v => !v); }}>
        {more ? 'Less' : 'All forms'} <CaretDown size={14} weight="bold" />
      </button>
      {more && <div className="sk-details">
        <div className="sk-row"><PerfectWeekBadge size={26} earned={weeks > 0} /><span><b>{weeks} perfect {weeks === 1 ? 'week' : 'weeks'}</b></span></div>
        <div className="evo-path">
          {STAGES.map((x, i) => (
            <div key={x.id} className={'evo' + (i <= idx ? ' got' : '') + (i === idx ? ' now' : '')}>
              <StreakFlame stage={i} size={52} still locked={i > idx} />
              <b>{i <= idx ? x.name : '???'}</b>
              <small>{x.min} {x.min === 1 ? 'day' : 'days'}</small>
            </div>
          ))}
        </div>
      </div>}
    </Sheet>
  );
}

/** The rules, one short line each, popped out of the little "i" */
function Rules({ onClose }: { onClose: () => void }) {
  const rows: [React.ReactNode, string, string][] = [
    [<Check size={18} weight="bold" />, 'mint', 'Everything due done: +1 day'],
    [<Moon size={18} weight="fill" />, 'purple', 'Nothing due: a rest day, streak safe'],
    [<Snowflake size={18} weight="bold" />, 'blue', 'Miss a day: a Cryo saves your streak'],
    [<ArrowsClockwise size={18} weight="bold" />, 'orange', `${WEEK_CRYOS} Cryos a week, new ones on Monday`],
    [<LockSimpleOpen size={18} weight="bold" />, 'blue', 'Cryo on Habit Lock: apps open, day frozen'],
    [<PerfectWeekBadge size={20} earned />, 'yellow', `${PERFECT_WEEK} in a row, no Cryo: gold flame`],
  ];
  return (
    <motion.div className="sk-rules-bg" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="sk-rules" onClick={e => e.stopPropagation()} style={{ transformOrigin: '92% 0%' }}
        initial={{ scale: 0.3, opacity: 0, rotate: 4 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.5, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 26 }}>
        {rows.map(([icon, tone, text], i) => (
          <motion.div key={i} className="sk-rule" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.06 + i * 0.04 }}>
            <i style={{ background: `var(--${tone}-soft)`, color: `var(--${tone}-edge)` }}>{icon}</i><span>{text}</span>
          </motion.div>
        ))}
      </motion.div>
    </motion.div>
  );
}
