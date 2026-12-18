import { Trash, PencilSimple, Alarm, Bell } from '@phosphor-icons/react';
import { Camera3D, Tick3D } from './PressIcons';
import { Swipe } from './Swipe';
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { centerOf } from '../lib/celebrate';
import { completeHabit, requestDeleteHabit, doneToday, undoHabit, rowsOnScreen, VOTE_MS } from '../lib/actions';
import { inCryo } from '../lib/streak';
import { describe, doneThisWeek, scheduleOn, upcomingSchedule, weekTarget } from '../lib/schedule';
import { clockText } from '../lib/nudge';
import { WeekStrip } from './WeekStrip';
import { StageRing } from './StageRing';
import { proofOf } from '../lib/proof';
import { play } from '../lib/sound';
import { HabitIcon } from './HabitIcon';
import { identityOf, votesOf } from '../lib/identity';
import { useApp } from '../lib/store';
import { planOf } from '../lib/improve';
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
  const timed = !off && !done && !plan && h.at != null;
  const votesText = !off && !done && !strip && !week && !timed && !plan && votes > 0 ? `${votes} ${votes === 1 ? 'vote' : 'votes'}` : '';
  const offText = off ? describe(upcomingSchedule(h)) : '';
  // just ticked: the line says what the tick meant for a few seconds, then goes back to normal
  const [, rerender] = useState(0);
  const left = done && h.doneAt ? VOTE_MS - (Date.now() - h.doneAt) : 0;
  const voted = left > 0 && !inCryo(s);
  useEffect(() => { if (left > 0) { const t = setTimeout(() => rerender(n => n + 1), left); return () => clearTimeout(t); } }, [left > 0, h.doneAt]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (off) return; rowsOnScreen.add(h.id); return () => { rowsOnScreen.delete(h.id); }; }, [h.id, off]);
  const hasLine = voted || strip || week || timed || votesText || offText || planText;

  return (
    <Swipe holdOnly actions={[
      { label: 'Edit', icon: <PencilSimple size={20} weight="bold" />, tone: 'blue', run: onOpen },
      { label: 'Delete', icon: <Trash size={20} weight="bold" />, tone: 'red', run: () => requestDeleteHabit(h.id) }
    ]}>
    <motion.div layout data-habit={off ? undefined : h.id} className={'card habit' + (done ? ' done' : '') + (off ? ' off' : '')} style={{ ['--hc' as string]: `var(--${h.color})`, ['--hs' as string]: `var(--${h.color}-soft)`, ['--he' as string]: `var(--${h.color}-edge)` }}>
      <div className="habit-main" role="button" tabIndex={0} onClick={() => { if (onView) { play('tap'); onView(); } }}>
        <StageRing votes={votes}><span className="habit-tile" style={{ background: `var(--${h.color}-soft)` }}><HabitIcon icon={h.icon} color={h.color} size={30} /></span></StageRing>
        {/* just ticked: for a few seconds the vote takes the name's place, then the name comes back */}
        {voted ? <motion.span key="voted" className="habit-text row-voted" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: 'easeOut' }}>
          <b>+1 vote</b><small>for being {identityOf(h)}</small>
        </motion.span> : <span className="habit-text">
          <b>{h.name}</b>
          {hasLine && <small>
            {strip && <WeekStrip h={h} />}{week}{offText}{votesText}
            {(strip || week) && (timed || planText) && <span className="row-dot">·</span>}
            {planText && <span className="row-plan">{plan?.alarm ? <Alarm size={13} weight="bold" /> : <Bell size={13} weight="bold" />}{planText}</span>}
            {timed && <>{h.alarm ? <Alarm size={13} weight="bold" /> : <Bell size={13} weight="bold" />}{clockText(h.at as number)}</>}
          </small>}
        </span>}
      </div>
      {off ? null : done ? (
        <motion.button key="done" type="button" className="check-done" aria-label={`Undo ${h.name}`}
          initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 480, damping: 22 }}
          onClick={() => undoHabit(h.id)}>
          <Tick3D done />
        </motion.button>
      ) : photo ? (
        <button type="button" className="habit-go" aria-label={`Prove ${h.name}`} onClick={() => { play('tap'); onProve(); }}><Camera3D /></button>
      ) : (
        <button type="button" className="habit-go" aria-label={`Mark ${h.name} done`} onClick={e => completeHabit(h.id, centerOf(e.currentTarget))}><Tick3D /></button>
      )}
    </motion.div>
    </Swipe>
  );
}
