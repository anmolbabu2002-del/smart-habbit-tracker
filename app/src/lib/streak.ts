// The streak: days in a row on which every habit was done. It's shown as "Blip", a little fire
// spirit that evolves into a new form at each milestone, and falls back to an ember if the
// streak breaks.
import { addDays, today, weekOf } from './dates';
import type { Habit, State } from './types';
import { habitStreakOf, isRestDay } from './schedule';

export type StageId = 'ember' | 'spark' | 'flame' | 'blaze' | 'wildfire' | 'azure' | 'phoenix' | 'solar' | 'nova' | 'eternal';

export const STAGES: { id: StageId; min: number; name: string; blurb: string }[] = [
  { id: 'ember', min: 0, name: 'Ember', blurb: 'A sleepy little coal. Finish everything due today to wake it up.' },
  { id: 'spark', min: 1, name: 'Spark', blurb: 'It woke up! Keep feeding it every day.' },
  { id: 'flame', min: 3, name: 'Flame', blurb: 'Three days strong. It’s starting to dance.' },
  { id: 'blaze', min: 7, name: 'Blaze', blurb: 'A full week! It grew two new flames.' },
  { id: 'wildfire', min: 14, name: 'Wildfire', blurb: 'Two weeks. Nothing can stop it now.' },
  { id: 'azure', min: 30, name: 'Azure', blurb: 'A whole month. It burns so hot it turned blue.' },
  { id: 'phoenix', min: 60, name: 'Phoenix', blurb: 'Sixty days. It grew wings.' },
  { id: 'solar', min: 100, name: 'Solar', blurb: '100 days. It shines like a small sun.' },
  { id: 'nova', min: 200, name: 'Supernova', blurb: '200 days of showing up. Blinding.' },
  { id: 'eternal', min: 365, name: 'Eternal', blurb: 'A full year. A galaxy of habits.' }
];

export function stageIndex(days: number) {
  let i = 0;
  STAGES.forEach((s, k) => { if (days >= s.min) i = k; });
  return i;
}
export const stageFor = (days: number) => STAGES[stageIndex(days)];
export const nextStage = (days: number) => STAGES[stageIndex(days) + 1];
/** How far through its form the streak is, 0 to 1 (the final form is always 1) */
export function stageProgress(days: number) {
  const i = stageIndex(days), nx = STAGES[i + 1];
  return nx ? (days - STAGES[i].min) / (nx.min - STAGES[i].min) : 1;
}

/**
 * Perfect days in a row ending today (if today is done) or yesterday. Rest days (nothing was
 * due, e.g. a Mon/Wed/Fri habit on a Tuesday) are passed over: they don't break it, and add to it
 * only if a habit was done anyway (so a times-a-week habit grows the streak on the days it's done).
 */
export function streakOf(s: State, now = today()) {
  const days = new Set(s.perfectDays), free = freeDays(s, now);
  let d = days.has(now) || isRestDay(s.habits, now) ? now : addDays(now, -1);
  let n = 0;
  for (let i = 0; i < 4000; i++, d = addDays(d, -1)) {
    if (days.has(d)) n++;
    else if (isRestDay(s.habits, d)) { if (didAny(s, d)) n++; } // nothing was due, but a habit was done anyway (e.g. a times-a-week one)
    else if (!free(d)) break;
  }
  return n;
}

/** Free passes a week (Mon–Sun) */
export const PASSES_PER_WEEK = 2;

/** Passes spent on a photo that week (older versions could skip a photo with one) */
export function photoPasses(s: State, week: string) {
  const p = s.passes[week];
  return !p ? [] : Array.isArray(p) ? p : [p];
}

/**
 * Up to 2 free days a week (Mon–Sun): the first days that week on which something due was missed
 * are forgiven, for the streak and for each habit's own streak (fewer if a pass went on a photo).
 */
export function freeDaysOf(s: State, week: string, now = today()): string[] {
  let left = PASSES_PER_WEEK - photoPasses(s, week).length;
  const done = new Set(s.perfectDays), out: string[] = [];
  for (let i = 0; i < 7 && left > 0; i++) {
    const d = addDays(week, i);
    if (d >= now) break; // today isn't missed yet
    if (!s.habits.some(h => h.createdAt <= d) || done.has(d) || isRestDay(s.habits, d)) continue;
    out.push(d); left--;
  }
  return out;
}

/** Passes still unused this week */
export const passesLeft = (s: State, now = today()) => {
  const w = weekOf(now);
  return Math.max(0, PASSES_PER_WEEK - photoPasses(s, w).length - freeDaysOf(s, w, now).length);
};

/** Is this day one of its week's free days? (cached per week) */
export function freeDays(s: State, now = today()) {
  const byWeek = new Map<string, string[]>();
  return (d: string) => {
    const w = weekOf(d);
    if (!byWeek.has(w)) byWeek.set(w, freeDaysOf(s, w, now));
    return byWeek.get(w)!.includes(d);
  };
}

// ── Perfect week: every day Monday to Sunday done, without a free pass ──

/** A day of a week counts toward a perfect week: everything due was done (or nothing was due, and habits existed) */
function okDay(s: State, d: string, done: Set<string>) {
  return done.has(d) || (s.habits.some(h => h.createdAt <= d) && isRestDay(s.habits, d));
}

/** Monday to Sunday of a week, for the streak sheet: done, a free pass, missed, or still to come */
export function weekDays(s: State, now = today()) {
  const week = weekOf(now), done = new Set(s.perfectDays), free = freeDaysOf(s, week, now);
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(week, i);
    const rest = !done.has(d) && d <= now && isRestDay(s.habits, d);
    return { day: d, done: done.has(d), rest, free: free.includes(d), isToday: d === now, future: d > now, missed: d < now && !okDay(s, d, done) };
  });
}

/** This week so far: still on track for a perfect week, and how many days are in */
export function perfectSoFar(s: State, now = today()) {
  const week = weekOf(now), done = new Set(s.perfectDays);
  let n = 0, ok = photoPasses(s, week).length === 0;
  for (let i = 0; i < 7 && ok; i++) {
    const d = addDays(week, i);
    if (d > now) break;
    if (okDay(s, d, done)) n++;
    else if (d < now) ok = false; // today can still be done
  }
  return { ok, days: ok ? n : 0 };
}

/** Was this whole week (Monday ymd) perfect? Needs its Sunday to be over, or done */
export function isPerfectWeek(s: State, week: string, now = today()) {
  const sun = addDays(week, 6), done = new Set(s.perfectDays);
  if (sun > now || (sun === now && !done.has(sun))) return false;
  if (photoPasses(s, week).length) return false;
  for (let i = 0; i < 7; i++) if (!okDay(s, addDays(week, i), done)) return false;
  return Array.from({ length: 7 }, (_, i) => addDays(week, i)).some(d => done.has(d));
}

/** A habit's own streak, with the weekly free day */
export const habitStreak = (s: State, h: Habit, now = today()) => habitStreakOf(h, now, freeDays(s, now));

const didAny = (s: State, d: string) => s.habits.some(h => h.history.includes(d));

/** Last 7 days, oldest first: done / missed / today-pending */
export function lastWeek(s: State, now = today()) {
  const days = new Set(s.perfectDays), free = freeDays(s, now);
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(now, i - 6);
    const rest = !days.has(d) && isRestDay(s.habits, d);
    return { day: d, done: days.has(d) || (rest && didAny(s, d)), rest: rest && !didAny(s, d), free: free(d), isToday: d === now };
  });
}
