// A habit's own time: a reminder then if it isn't done, or a real alarm. Used in the habit editor
// and from the little time button on a habit's calendar.
import { useEffect, useState } from 'react';
import { Alarm, BellRinging } from '@phosphor-icons/react';
import { Sheet } from './Sheet';
import { setHabitTime } from '../lib/actions';
import { native, isNative } from '../lib/native';
import { clockText } from '../lib/nudge';
import { play } from '../lib/sound';
import { useApp } from '../lib/store';
import { MAX_SAME_ALARM, dailyAlarms } from '../lib/improve';
import type { Habit } from '../lib/types';

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const askToNotify = () => { if (isNative) native('LocalNotifications', 'requestPermissions').catch(() => {}); };

/** The time, and Notification or Alarm. At most two habits ring at the same minute: `full` says a minute already has two. */
export function ReminderFields({ at, alarm, onChange, full = () => false }: { at: number; alarm: boolean; onChange: (at: number, alarm: boolean) => void; full?: (at: number) => boolean }) {
  const busy = full(at);
  return (
    <div className="rm-fields">
      <input type="time" className="hs-time" value={hhmm(at)} aria-label="Time" required
        onChange={e => { const [h, m] = e.target.value.split(':').map(Number); if (!isNaN(h) && !isNaN(m)) onChange(h * 60 + m, alarm && !full(h * 60 + m)); }} />
      <div className="seg two" role="radiogroup" aria-label="How">
        <button type="button" role="radio" aria-checked={!alarm} className={!alarm ? 'on' : ''} onClick={() => { play('toggle'); onChange(at, false); }}><BellRinging size={18} weight="fill" /> Notification</button>
        <button type="button" role="radio" aria-checked={alarm} className={alarm ? 'on' : ''} disabled={busy && !alarm} onClick={() => { play('toggle'); onChange(at, true); }}><Alarm size={18} weight="fill" /> Alarm</button>
      </div>
      <p className="rp-note">{busy && !alarm ? `Two habits already ring at ${clockText(at)}. Pick another time for an alarm.` : alarm ? `An alarm rings at ${clockText(at)}, only if it isn’t done yet.` : `A reminder at ${clockText(at)}, only if it isn’t done yet.`}</p>
    </div>
  );
}

/** The tiny time on a habit's calendar: its time, or a small button to set one */
export function ReminderChip({ habit, onOpen }: { habit: Habit; onOpen: () => void }) {
  const has = habit.at != null;
  return (
    <button type="button" className={'rm-chip' + (has ? '' : ' none')} onClick={() => { play('tap'); onOpen(); }} aria-label={has ? 'Change reminder' : 'Set a reminder'}>
      {habit.alarm ? <Alarm size={14} weight="fill" /> : <BellRinging size={14} weight="fill" />}
      {has ? clockText(habit.at!) : 'Remind'}
    </button>
  );
}

/** Set, change or remove a habit's time */
export function ReminderSheet({ habit, open, onClose }: { habit: Habit; open: boolean; onClose: () => void }) {
  const s = useApp();
  const [at, setAt] = useState(habit.at ?? 8 * 60);
  const [alarm, setAlarm] = useState(!!habit.alarm);
  useEffect(() => { if (open) { setAt(habit.at ?? 8 * 60); setAlarm(!!habit.alarm); } }, [open, habit]);
  return (
    <Sheet open={open} onClose={onClose} title="Remind me">
      <p className="rm-for">{habit.name}</p>
      <ReminderFields at={at} alarm={alarm} onChange={(a, al) => { setAt(a); setAlarm(al); }} full={m => dailyAlarms(s, m, habit.id) >= MAX_SAME_ALARM} />
      <div className="hs-actions">
        <button type="button" className="btn block" onClick={() => { if (habit.at == null) askToNotify(); setHabitTime(habit.id, at, alarm); onClose(); }}>Save</button>
      </div>
      {habit.at != null && <button type="button" className="link rm-off" onClick={() => { setHabitTime(habit.id, null, false); onClose(); }}>Remove reminder</button>}
    </Sheet>
  );
}
