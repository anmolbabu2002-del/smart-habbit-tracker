import { Camera, Check, Trash, PencilSimple, Alarm, Bell } from '@phosphor-icons/react';
import { Swipe } from './Swipe';
import { motion } from 'motion/react';
import { centerOf } from '../lib/celebrate';
import { completeHabit, requestDeleteHabit, doneToday, undoHabit } from '../lib/actions';
import { describe, doneThisWeek, scheduleOn, upcomingSchedule, weekTarget } from '../lib/schedule';
import { clockText } from '../lib/nudge';
import { WeekStrip } from './WeekStrip';
import { proofOf } from '../lib/proof';
import { play } from '../lib/sound';
import { HabitIcon } from './HabitIcon';
import { votesOf } from '../lib/identity';
import { useApp } from '../lib/store';
import { planOf, stackOf } from '../lib/improve';
import type { Habit } from '../lib/types';

export function HabitRow({ h, onOpen, onProve, onView, off }: { h: Habit; onOpen: () => void; onProve: () => void; onView?: () => void; off?: boolean }) {
  const s = useApp();
  const done = doneToday(h);
  const mode = proofOf(h.name).mode;
  const photo = mode === 'photo';
  const votes = votesOf(h);
  const sch = scheduleOn(h);
  const target = sch.kind === 'weekly' ? weekTarget(h) : 0;
  // One quiet line at most. The schedule's own view comes first (the week's days for certain-days
  // habits, this week's count for times-a-week ones, kept after the tick so you see it fill in),
  // with the reminder time beside it while it's still to do; otherwise the votes.
  // a schedule change starts tomorrow, but show it now so the edit doesn't look unsaved
  const next = upcomingSchedule(h);
  const strip = !off && (sch.kind === 'days' || next.kind === 'days');
  const week = off ? '' : sch.kind === 'weekly' ? `${doneThisWeek(h)} of ${target} this week`
    : next.kind === 'weekly' ? `${describe(next)} from tomorrow` : '';
  // last night's plan for today (after a slip) comes first, in its place of the reminder time
  const plan = !off && !done ? planOf(s, h.id) : undefined;
  const planText = plan ? [plan.at != null ? clockText(plan.at) : '', plan.place || ''].filter(Boolean).join(' · ') : '';
  const after = !off && !done && !plan ? stackOf(s, h) : null;
  const timed = !off && !done && !plan && h.at != null;
  const afterText = after && !strip && !week ? `After ${after.name.trim()}` : '';
  const votesText = !off && !done && !strip && !week && !timed && !plan && !afterText && votes > 0 ? `${votes} ${votes === 1 ? 'vote' : 'votes'}` : '';
  const offText = off ? describe(upcomingSchedule(h)) : '';
  const hasLine = strip || week || timed || votesText || offText || planText || afterText;

  return (
    <Swipe holdOnly actions={[
      { label: 'Edit', icon: <PencilSimple size={20} weight="bold" />, tone: 'blue', run: onOpen },
      { label: 'Delete', icon: <Trash size={20} weight="bold" />, tone: 'red', run: () => requestDeleteHabit(h.id) }
    ]}>
    <motion.div layout className={'card habit' + (done ? ' done' : '') + (off ? ' off' : '')} style={{ ['--hc' as string]: `var(--${h.color})`, ['--hs' as string]: `var(--${h.color}-soft)`, ['--he' as string]: `var(--${h.color}-edge)` }}>
      <div className="habit-main" role="button" tabIndex={0} onClick={() => { if (onView) { play('tap'); onView(); } }}>
        <span className="habit-tile" style={{ background: `var(--${h.color}-soft)` }}><HabitIcon icon={h.icon} color={h.color} size={30} /></span>
        <span className="habit-text">
          <b>{h.name}</b>
          {hasLine && <small>
            {strip && <WeekStrip h={h} />}{week}{offText}{votesText}{!strip && !week && afterText}
            {(strip || week) && (timed || planText) && <span className="row-dot">·</span>}
            {planText && <span className="row-plan">{plan?.alarm ? <Alarm size={13} weight="bold" /> : <Bell size={13} weight="bold" />}{planText}</span>}
            {timed && <>{h.alarm ? <Alarm size={13} weight="bold" /> : <Bell size={13} weight="bold" />}{clockText(h.at as number)}</>}
          </small>}
        </span>
      </div>
      {off ? null : done ? (
        <motion.button key="done" type="button" className="check-done" aria-label={`Undo ${h.name}`}
          initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 480, damping: 22 }}
          onClick={() => undoHabit(h.id)}>
          <Check size={22} weight="bold" />
        </motion.button>
      ) : photo ? (
        <button type="button" className="habit-go" aria-label={`Prove ${h.name}`} onClick={() => { play('tap'); onProve(); }}><Camera size={21} weight="bold" /></button>
      ) : (
        <button type="button" className="habit-go" aria-label={`Mark ${h.name} done`} onClick={e => completeHabit(h.id, centerOf(e.currentTarget))}><Check size={21} weight="bold" /></button>
      )}
    </motion.div>
    </Swipe>
  );
}
