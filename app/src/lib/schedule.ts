// When a habit is due. Three kinds, kept simple:
//   daily  – every day (the default)
//   days   – chosen weekdays, at least 3
//   weekly – a number of times a week, at least 3, on any days (weeks start on Monday)
//
// "Shown" = it appears on Today. "Required" = it counts for the streak and Habit Lock that day.
// A weekly habit is shown every day until its target is met, but only becomes required on the
// days you can no longer skip it (e.g. 3 to go with 3 days left). A day with nothing required is
// a rest day: it never breaks the streak (and doesn't add to it).
//
// Changes take effect the next day (no dodging today), so a habit keeps a list of schedules
// with the day each one starts.
//
// Cryos: a day a Cryo saved (a missed day, or one a Cryo opened Habit Lock on) counts as one time
// done for a times-a-week habit that was due and not done that day. So one Cryo covers one missed
// time, for every kind of schedule. Once a week's target can't be reached any more (a due day was
// missed with no Cryo), the habit stays due on every day that's left, as it was before the miss:
// that's where a new streak starts. (It used to stop being due, and Habit Lock, the reminders and
// the icon all went quiet just when they were needed most.)
import { addDays, daysBetween, parseYmd, today, weekOf } from './dates';
import type { Habit, Schedule } from './types';

export const MIN_PER_WEEK = 3;
export const DAILY: Schedule = { kind: 'daily' };
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** The schedule in force on a day */
export function scheduleOn(h: Habit, day = today()): Schedule {
  let s: Schedule = DAILY;
  for (const e of h.schedules || []) if (e.from <= day) s = e.s;
  return s;
}

/** The schedule that will apply from tomorrow (what the editor shows and edits) */
export const upcomingSchedule = (h: Habit) => scheduleOn(h, addDays(today(), 1));

export const sameSchedule = (a: Schedule, b: Schedule) =>
  a.kind === b.kind && (a.kind !== 'days' || [...a.days].sort().join() === [...(b as typeof a).days].sort().join())
  && (a.kind !== 'weekly' || a.times === (b as typeof a).times);

/** Every day, or a valid days/weekly schedule (7 days = every day, minimums enforced) */
export function normalise(s: Schedule): Schedule {
  if (s.kind === 'days') {
    const days = [...new Set(s.days)].filter(d => d >= 0 && d <= 6).sort();
    if (days.length >= 7) return DAILY;
    return days.length >= MIN_PER_WEEK ? { kind: 'days', days } : DAILY;
  }
  if (s.kind === 'weekly') {
    const times = Math.round(s.times);
    if (times >= 7) return DAILY;
    return { kind: 'weekly', times: Math.max(MIN_PER_WEEK, times) };
  }
  return DAILY;
}

/** Days a Cryo saved. The app's own (see setCoverage); streak code passes the draft it's judging. */
export type Covered = (day: string) => boolean;
let coverage: Covered = () => false;
export const setCoverage = (fn: Covered) => { coverage = fn; };

const weekday = (day: string) => parseYmd(day).getDay();
const exists = (h: Habit, day: string) => h.createdAt <= day;

/** Times done this week before the given day */
export function doneBefore(h: Habit, day: string) {
  const start = weekOf(day);
  return h.history.filter(d => d >= start && d < day).length;
}
/** Times a Cryo covered this week before the given day: due, not done, and saved by a Cryo */
export function coveredBefore(h: Habit, day: string, covered: Covered = coverage) {
  if (scheduleOn(h, day).kind !== 'weekly') return 0;
  let n = 0;
  for (let d = weekOf(day); d < day; d = addDays(d, 1))
    if (covered(d) && !h.history.includes(d) && isRequired(h, d, covered)) n++;
  return n;
}
/** Times done this week up to and including the given day */
export const doneThisWeek = (h: Habit, day = today()) => doneBefore(h, day) + (h.history.includes(day) ? 1 : 0);
/** Days left in the week, counting the given day (Monday = 7, Sunday = 1) */
const daysLeftInWeek = (day: string) => 7 - ((weekday(day) + 6) % 7);

/**
 * This week's real target for a times-a-week habit. Normally the full number; fewer when the
 * habit (or its times-a-week schedule) started mid-week, since only the days left can count:
 * e.g. 5 a week, started on Thursday = 4 this week. Days done earlier that week still count.
 */
export function weekTarget(h: Habit, day = today()): number {
  const s = scheduleOn(h, day);
  if (s.kind !== 'weekly') return 0;
  const w = weekOf(day), end = addDays(w, 6);
  let from = h.createdAt;
  for (const e of h.schedules || []) if (e.from <= day && e.from > from) from = e.from;
  const start = from > w ? from : w;
  if (start === w) return s.times;
  const doneEarlier = h.history.filter(d => d >= w && d < start).length;
  return Math.min(s.times, doneEarlier + daysBetween(start, end) + 1);
}

/** What a whole week (Monday ymd) asks of a habit: its times-a-week target, or every day it existed */
export function weekNeed(h: Habit, weekStart: string): number {
  const end = addDays(weekStart, 6);
  if (scheduleOn(h, end).kind === 'weekly') return weekTarget(h, end);
  const from = weekStart < h.createdAt ? h.createdAt : weekStart;
  return Math.max(0, daysBetween(from, end) + 1);
}

/** Appears on Today */
export function isShown(h: Habit, day = today(), covered: Covered = coverage) {
  if (!exists(h, day)) return false;
  const s = scheduleOn(h, day);
  if (s.kind === 'days') return s.days.includes(weekday(day));
  if (s.kind === 'weekly') return doneBefore(h, day) + coveredBefore(h, day, covered) < weekTarget(h, day) || h.history.includes(day);
  return true;
}

/** Counts for the streak and Habit Lock on that day */
export function isRequired(h: Habit, day = today(), covered: Covered = coverage) {
  if (!exists(h, day)) return false;
  const s = scheduleOn(h, day);
  if (s.kind === 'days') return s.days.includes(weekday(day));
  if (s.kind === 'weekly') {
    const remaining = weekTarget(h, day) - doneBefore(h, day) - coveredBefore(h, day, covered), left = daysLeftInWeek(day);
    return remaining > 0 && remaining >= left; // due once it can't wait, and from then on until the week is over
  }
  return true;
}

/** Habits existed but none was required: the streak passes over this day */
export function isRestDay(habits: Habit[], day: string, covered: Covered = coverage) {
  return habits.some(h => exists(h, day)) && !habits.some(h => isRequired(h, day, covered));
}

/** "Every day", "Mon, Wed, Fri", "Weekdays", "3 times a week" */
export function describe(s: Schedule) {
  if (s.kind === 'days') {
    const d = [...s.days].sort();
    if (d.join() === '1,2,3,4,5') return 'Weekdays';
    return [...d.filter(x => x !== 0), ...d.filter(x => x === 0)].map(x => DAY_SHORT[x]).join(', ');
  }
  if (s.kind === 'weekly') return `${s.times} times a week`;
  return 'Every day';
}

/**
 * Per-habit streak. Daily and chosen-days habits count due days in a row (days off are skipped);
 * weekly habits count weeks in a row that hit the target (this week counts once it's hit).
 * `free`: days a Cryo saved: forgiven like a day off (a times-a-week habit counts them as done).
 */
export function habitStreakOf(h: Habit, day = today(), free?: (d: string) => boolean): { n: number; unit: 'day' | 'week' } {
  const done = new Set(h.history);
  const s = scheduleOn(h, day);
  if (s.kind === 'weekly') {
    let n = 0, w = weekOf(day);
    const firstWeek = weekOf(h.createdAt);
    // a time a Cryo covered counts as done
    const cov = (from: string, to: string) => {
      if (!free) return 0;
      let c = 0;
      for (let d = from; d <= to; d = addDays(d, 1)) if (free(d) && !done.has(d) && isRequired(h, d, free)) c++;
      return c;
    };
    // this week counts only once the target is met
    if (doneThisWeek(h, day) + cov(w, addDays(day, -1)) >= weekTarget(h, day)) n++;
    w = addDays(w, -7);
    for (let i = 0; i < 520 && w >= firstWeek; i++, w = addDays(w, -7)) {
      const end = addDays(w, 6);
      const count = h.history.filter(d => d >= w && d <= end).length + cov(w, end);
      if (count >= weekNeed(h, w)) n++; else break; // a short first week needs only the days that were left
    }
    return { n, unit: 'week' };
  }
  let d = done.has(day) ? day : addDays(day, -1), n = 0;
  for (let i = 0; i < 3660 && d >= h.createdAt; i++, d = addDays(d, -1)) {
    if (done.has(d)) n++;
    else if (isRequired(h, d) && !free?.(d)) break; // a day saved by a streak freeze doesn't break it
  }
  return { n, unit: 'day' };
}
