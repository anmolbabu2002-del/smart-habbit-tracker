import { Trash, PencilSimple, Alarm, Bell } from '@phosphor-icons/react';
import { Camera3D, Tick3D } from './PressIcons';
import { Swipe } from './Swipe';
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { completeHabit, requestDeleteHabit, doneToday, undoHabit, rowsOnScreen, VOTE_MS } from '../lib/actions';
import { inCryo } from '../lib/streak';
import { describe, doneThisWeek, isRequired, scheduleOn, upcomingSchedule, weekTarget } from '../lib/schedule';
import { addDays, daysBetween, today, weekOf } from '../lib/dates';
import { clockText } from '../lib/nudge';
import { WeekStrip } from './WeekStrip';
import { StageRing } from './StageRing';
import { pieceAt } from '../lib/crown';
import { proofOf } from '../lib/proof';
import { play } from '../lib/sound';
import { HabitIcon } from './HabitIcon';
import { identityOf, votesOf } from '../lib/identity';
import { useApp } from '../lib/store';
import { planOf } from '../lib/improve';
import { PLANT, bedOf, bloomOf, plantPic, plantToday } from '../lib/weekGarden';
import { Burst } from './Island';
import type { Habit } from '../lib/types';

export function HabitRow({ h, onOpen, onProve, onView, off }: { h: Habit; onOpen: () => void; onProve: () => void; onView?: () => void; off?: boolean }) {
  const s = useApp();
  const done = doneToday(h);
  const mode = proofOf(h.name).mode;
  const photo = mode === 'photo';
  const votes = votesOf(h);
  const sch = scheduleOn(h);
  const target = sch.kind === 'weekly' ? weekTarget(h) : 0;
  // One quiet line, the most useful thing for this habit right now:
  // - certain days: the week's days while the habit is new, once ticked (to see it fill in) or when a
  //   day was missed this week; otherwise its votes
  // - times a week: how many are left when the week is getting tight (or while it's new, or once
  //   ticked: "2 of 3 this week"); otherwise its votes
  // - every day: its votes
  // The reminder time (or last night's plan) sits beside it while it's still to do.
  // a schedule change starts tomorrow, but show it now so the edit doesn't look unsaved
  const next = upcomingSchedule(h);
  const td = today(), mon = weekOf(td), daysLeft = 7 - daysBetween(mon, td); // today included
  const young = daysBetween(h.createdAt, td) < 14;
  const missed = sch.kind === 'days' && Array.from({ length: 7 - daysLeft }, (_, i) => addDays(mon, i)).some(d => isRequired(h, d) && !h.history.includes(d));
  const strip = !off && (next.kind === 'days' && sch.kind !== 'days' || sch.kind === 'days' && (young || done || missed));
  const doneWk = sch.kind === 'weekly' ? doneThisWeek(h) : 0, need = Math.max(0, target - doneWk);
  const tight = !done && need > 0 && need >= daysLeft - 1;
  const week = off ? '' : sch.kind === 'weekly'
      ? done || young ? `${doneWk} of ${target} this week` : tight ? (daysLeft === 1 ? 'Last day this week' : `${need} more by Sunday`) : ''
    : next.kind === 'weekly' ? `${describe(next)} from tomorrow` : '';
  // last night's plan for today (after a slip) comes first, in its place of the reminder time
  const plan = !off && !done ? planOf(s, h.id) : undefined;
  const planText = plan ? [plan.at != null ? clockText(plan.at) : '', plan.small ? '2 minutes is enough' : '', plan.place || ''].filter(Boolean).join(' · ') : '';
  const timed = !off && !done && !plan && h.at != null;
  const votesText = !off && !strip && !week && !timed && !plan && votes > 0 ? `${votes} ${votes === 1 ? 'vote' : 'votes'}` : '';
  const offText = off ? describe(upcomingSchedule(h)) : '';
  // just ticked: the line says what the tick meant for a few seconds, then goes back to normal
  const [, rerender] = useState(0);
  const left = done && h.doneAt ? VOTE_MS - (Date.now() - h.doneAt) : 0;
  const voted = left > 0 && !inCryo(s);
  useEffect(() => { if (left > 0) { const t = setTimeout(() => rerender(n => n + 1), left); return () => clearTimeout(t); } }, [left > 0, h.doneAt]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (off) return; rowsOnScreen.add(h.id); return () => { rowsOnScreen.delete(h.id); }; }, [h.id, off]);
  // and today's bud opens over its icon: the plant now standing in the garden
  const grew = left > 0 ? plantToday(h) : null, bed = bedOf(h);
  useEffect(() => { if (off || done) return; for (const id of ['bud' as const, bloomOf(h)]) new Image().src = plantPic(id, bed); }, [off, done, h.id, bed]); // eslint-disable-line react-hooks/exhaustive-deps
  // the tick that gave the icon's badge its next look: the plant stays in the garden, so nothing covers it
  const piece = left > 0 ? pieceAt(votes) : undefined, bloom = piece ? null : grew;
  const hasLine = voted || strip || week || timed || votesText || offText || planText;

  return (
    <Swipe holdOnly actions={[
      { label: 'Edit', icon: <PencilSimple size={20} weight="bold" />, tone: 'blue', run: onOpen },
      { label: 'Delete', icon: <Trash size={20} weight="bold" />, tone: 'red', run: () => requestDeleteHabit(h.id) }
    ]}>
    <motion.div layout data-habit={off ? undefined : h.id} className={'card habit' + (done ? ' done' : '') + (off ? ' off' : '')} style={{ ['--hc' as string]: `var(--${h.color})`, ['--hs' as string]: `var(--${h.color}-soft)`, ['--he' as string]: `var(--${h.color}-edge)` }}>
      <div className="habit-main" role="button" tabIndex={0} onClick={() => { if (onView) { play('tap'); onView(); } }}>
        <span className={'habit-spot' + (bloom ? ' grew' : '')}><StageRing votes={votes} color={h.color} done={done} off={off}>{solid => <span className="habit-tile"><HabitIcon icon={h.icon} color={h.color} size={solid ? 27 : 30} light={solid} /></span>}</StageRing>
          {bloom && <span key={h.doneAt} className="row-bloom isl-open" style={{ ['--d' as string]: '0.12s' }} aria-hidden="true"><img className="b" src={plantPic('bud', bed)} alt="" /><img className="f" src={plantPic(bloom.id, bed)} alt="" /><Burst bed={bed} /></span>}</span>
        {/* just ticked: for a few seconds the vote takes the name's place, then the name comes back */}
        {voted ? <motion.span key="voted" className="habit-text row-voted" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: 'easeOut' }}>
          {piece ? <><b>{piece.name}</b><small>{grew?.isNew ? `and a new plant: ${PLANT[grew.id].name}` : `earned by doing it ${piece.at} times`}</small></> : grew?.isNew ? <><b>New plant: {PLANT[grew.id].name}</b><small>unlocked by doing it {grew.n} times</small></> : <><b>+1 vote</b><small>for being {identityOf(h)}</small></>}
        </motion.span> : <span className="habit-text">
          <b>{h.name}</b>
          {hasLine && <small>
            {strip && <WeekStrip h={h} />}{week && <span className={tight ? 'row-tight' : undefined}>{week}</span>}{offText}{votesText}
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
        <button type="button" className="habit-go" aria-label={`Mark ${h.name} done`} onClick={() => completeHabit(h.id)}><Tick3D /></button>
      )}
    </motion.div>
    </Swipe>
  );
}
