import { Camera, Check, Trash, PencilSimple, Alarm, Bell } from '@phosphor-icons/react';
import { Swipe } from './Swipe';
import { motion } from 'motion/react';
import { centerOf } from '../lib/celebrate';
import { completeHabit, requestDeleteHabit, doneToday, undoHabit } from '../lib/actions';
import { describe, doneThisWeek, scheduleOn, upcomingSchedule, weekTarget } from '../lib/schedule';
import { clockText } from '../lib/nudge';
import { proofOf } from '../lib/proof';
import { play } from '../lib/sound';
import { HabitIcon } from './HabitIcon';
import { votesOf } from '../lib/identity';
import type { Habit } from '../lib/types';

export function HabitRow({ h, onOpen, onProve, onView, off }: { h: Habit; onOpen: () => void; onProve: () => void; onView?: () => void; off?: boolean }) {
  const done = doneToday(h);
  const mode = proofOf(h.name).mode;
  const photo = mode === 'photo';
  const votes = votesOf(h);
  const sch = scheduleOn(h);
  const target = sch.kind === 'weekly' ? weekTarget(h) : 0;
  // One quiet line at most, the most useful thing right now: its time, this week's progress, or its votes.
  // Done habits drop it, so the list calms down as the day goes.
  const line = off ? describe(upcomingSchedule(h))
    : done ? ''
    : h.at != null ? clockText(h.at)
    : sch.kind === 'weekly' ? `${doneThisWeek(h)} of ${target} this week`
    : votes > 0 ? `${votes} ${votes === 1 ? 'vote' : 'votes'}` : '';
  const timed = !off && !done && h.at != null;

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
          {line && <small>{timed && (h.alarm ? <Alarm size={13} weight="bold" /> : <Bell size={13} weight="bold" />)}{line}</small>}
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
