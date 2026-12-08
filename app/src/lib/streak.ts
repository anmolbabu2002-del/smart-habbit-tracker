// The streak: days in a row on which every habit was done. It's shown as "Blip", a little fire
// spirit that evolves into a new form at each milestone, and falls back to an ember if the
// streak breaks.
import { addDays, today, weekOf } from './dates';
import type { Habit, State, StreakLog } from './types';
import { habitStreakOf, isRequired, isRestDay } from './schedule';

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

// ── The days so far ──
// Each day is judged once, when it's over (settleDays), and the verdict is kept in s.streakLog.
// The past is never worked out again from today's habits: deleting or changing a habit used to
// rewrite old days, and the streak with them.

/** Streak freezes you can hold, and the days done that earn one back */
export const MAX_FREEZES = 2, DAYS_PER_FREEZE = 7;

/** done; rest = nothing was due; frozen = missed, saved by a freeze; skip = its last habit was
 *  deleted instead of done (doesn't add to the streak or break it); open = not over yet */
export type Mark = 'done' | 'rest' | 'frozen' | 'skip' | 'missed' | 'open';

function marks(s: State, now: string) {
  const done = new Set(s.perfectDays), log = s.streakLog;
  return (d: string): Mark => {
    if (done.has(d)) return 'done';
    if (d > now) return 'open';
    const m = log?.days[d];
    if (d === now) return m === 'skip' ? 'skip' : isRestDay(s.habits, d) ? 'rest' : 'open';
    if (m) return m;
    if (!log || d <= log.upTo) return 'missed';
    return isRestDay(s.habits, d) ? 'rest' : 'frozen'; // over but not judged yet (the first moment after opening)
  };
}
export const dayMark = (s: State, d: string, now = today()) => marks(s, now)(d);

/** Days done in a row, ending today (or yesterday while today is still open). Rest days and
 *  frozen days don't break it, and don't add to it. */
export function streakOf(s: State, now = today()) {
  const mark = marks(s, now);
  let n = 0, d = mark(now) === 'open' ? addDays(now, -1) : now;
  for (let i = 0; i < 4000; i++, d = addDays(d, -1)) {
    const m = mark(d);
    if (m === 'done') n++;
    else if (m === 'missed' || m === 'open') break;
  }
  return n;
}

/** Today is done, or nothing was due: the flame is lit. Until then it's grey. */
export const litToday = (s: State, now = today()) => ['done', 'rest'].includes(dayMark(s, now, now));

export const freezesOf = (s: State) => s.streakLog?.freezes ?? MAX_FREEZES;

/** One more day done: 7 of them earn a freeze back. True when this one did. */
export function earnFreeze(log: StreakLog) {
  if (log.freezes >= MAX_FREEZES) { log.toward = 0; return false; }
  if (++log.toward < DAYS_PER_FREEZE) return false;
  log.freezes++; log.toward = 0;
  return true;
}

/** Everything due that day was done (with nothing due, anything done counts) */
export function dayDone(s: State, d: string) {
  const req = s.habits.filter(h => isRequired(h, d));
  return req.length ? req.every(h => h.history.includes(d)) : s.habits.some(h => h.history.includes(d));
}

/** Judge every day that's over: done, a rest day, saved by a freeze, or missed. Changes the draft. */
export function settleDays(s: State, now = today()) {
  const log = startLog(s, now);
  for (let d = addDays(log.upTo, 1); d < now; d = addDays(d, 1)) {
    log.upTo = d;
    if (s.perfectDays.includes(d) || log.days[d]) continue;
    if (dayDone(s, d)) { s.perfectDays.push(d); s.perfectDays.sort(); earnFreeze(log); continue; }
    if (isRestDay(s.habits, d)) { log.days[d] = 'rest'; continue; }
    const had = streakOf(s, d); // the streak up to the day before
    if (!had) continue; // nothing to save: no freeze is used
    const news = log.news || { frozen: [] };
    if (log.freezes > 0) { log.freezes--; log.days[d] = 'frozen'; log.news = { ...news, frozen: [...news.frozen, d] }; }
    else log.news = { ...news, lost: had, lostOn: d };
  }
}

/** A tick from the widget arrived late and finished a day already judged: it counts after all */
export function rescueDay(s: State, d: string) {
  if (s.perfectDays.includes(d) || !dayDone(s, d)) return;
  s.perfectDays.push(d); s.perfectDays.sort();
  const log = s.streakLog;
  if (!log || d > log.upTo) return;
  if (log.days[d] === 'frozen') log.freezes = Math.min(MAX_FREEZES, log.freezes + 1);
  delete log.days[d];
}

/** The first time: past days keep what the old rules gave them (2 free days a week), so nobody's
 *  streak changes. Everyone starts with 2 freezes. */
export function startLog(s: State, now = today()): StreakLog {
  if (s.streakLog) return s.streakLog;
  const log: StreakLog = { upTo: addDays(now, -1), days: {}, freezes: MAX_FREEZES, toward: 0 };
  const done = new Set(s.perfectDays);
  const first = [...s.habits.map(h => h.createdAt), ...s.perfectDays].sort()[0];
  let week = '', left = 0;
  if (first) for (let d = first, i = 0; d < now && i < 4000; d = addDays(d, 1), i++) {
    const w = weekOf(d);
    if (w !== week) { const p = s.passes?.[w]; week = w; left = 2 - (!p ? 0 : Array.isArray(p) ? p.length : 1); }
    if (done.has(d)) continue;
    if (isRestDay(s.habits, d)) { if (s.habits.some(h => h.history.includes(d))) s.perfectDays.push(d); else log.days[d] = 'rest'; }
    else if (left > 0 && s.habits.some(h => h.createdAt <= d)) { log.days[d] = 'frozen'; left--; }
  }
  s.perfectDays.sort();
  return (s.streakLog = log);
}

/** If nothing more gets done: the day whose midnight ends the streak, after rest days and freezes
 *  ('' = no streak). For the phone's reminders, which run while the app is closed. */
export function streakEnds(s: State, now = today()) {
  if (!streakOf(s, now)) return '';
  let f = freezesOf(s), d = now;
  for (let i = 0; i < 400; i++, d = addDays(d, 1)) {
    if (d === now ? dayMark(s, now, now) !== 'open' : isRestDay(s.habits, d)) continue;
    if (f-- <= 0) return d;
  }
  return d;
}

/** Was this day saved by a freeze? (a habit's own streak is saved with it) */
export const frozenDays = (s: State) => (d: string) => s.streakLog?.days[d] === 'frozen';

// ── Perfect week: every day Monday to Sunday done, without a freeze ──

/** Monday to Sunday of a week, for the streak sheet */
export function weekDays(s: State, now = today()) {
  const week = weekOf(now), mark = marks(s, now);
  const began = [...s.habits.map(h => h.createdAt), ...s.perfectDays].sort()[0] || now;
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(week, i), m = mark(d);
    return { day: d, done: m === 'done', rest: m === 'rest' || m === 'skip', frozen: m === 'frozen', isToday: d === now, future: d > now, missed: m === 'missed' && d >= began };
  });
}

/** This week so far: still on track for a perfect week, and how many days are in */
export function perfectSoFar(s: State, now = today()) {
  const week = weekOf(now), mark = marks(s, now);
  let n = 0;
  for (let i = 0; i < 7; i++) {
    const m = mark(addDays(week, i));
    if (m === 'done' || m === 'rest') n++;
    else if (m !== 'open') return { ok: false, days: 0 };
  }
  return { ok: true, days: n };
}

/** Was this whole week (Monday ymd) perfect? Needs its Sunday to be over, or done */
export function isPerfectWeek(s: State, week: string, now = today()) {
  const mark = marks(s, now), days = Array.from({ length: 7 }, (_, i) => mark(addDays(week, i)));
  if (addDays(week, 6) >= now && days[6] !== 'done') return false;
  return days.every(m => m === 'done' || m === 'rest') && days.includes('done');
}

/** A habit's own streak (a day saved by a freeze doesn't break it) */
export const habitStreak = (s: State, h: Habit, now = today()) => habitStreakOf(h, now, frozenDays(s));

/** Last 7 days, oldest first */
export function lastWeek(s: State, now = today()) {
  const mark = marks(s, now);
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(now, i - 6), m = mark(d);
    return { day: d, done: m === 'done', rest: m === 'rest' || m === 'skip', frozen: m === 'frozen', isToday: d === now };
  });
}
