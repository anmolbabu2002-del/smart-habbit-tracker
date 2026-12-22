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

/** Cryos (streak freezes): 2 every week, new ones on Monday. Unused ones don't carry over, and
 *  none are earned: the week's two are for real life, the other days are the habit. */
export const WEEK_CRYOS = 2;
/** With nothing finished for this long, a Cryo no longer saves a day: a habit due once or twice a
 *  week could otherwise keep its streak for ever without being done. */
const STALE_DAYS = 14;

/** done; rest = nothing was due; frozen = missed, saved by a freeze; skip = its last habit was
 *  deleted instead of done (doesn't add to the streak or break it); open = not over yet */
export type Mark = 'done' | 'rest' | 'frozen' | 'skip' | 'missed' | 'open';

function marks(s: State, now: string) {
  const done = new Set(s.perfectDays), log = s.streakLog;
  return (d: string): Mark => {
    if (done.has(d)) return 'done';
    if (d > now) return 'open';
    const m = log?.days[d];
    if (d === now) return m === 'skip' || m === 'frozen' ? m : idle(s, d) || 'open'; // frozen today: a Cryo opened Habit Lock
    if (m) return m;
    if (!log || d <= log.upTo) return 'missed';
    return isRestDay(s.habits, d, frozenDays(s)) ? 'rest' : 'frozen'; // over but not judged yet (the first moment after opening)
  };
}
export const dayMark = (s: State, d: string, now = today()) => marks(s, now)(d);
/** The same, for many days at once */
export const markOf = (s: State, now = today()) => marks(s, now);

// ── A new habit can start a streak, but never grow one ──
// Otherwise a habit made up and ticked in five seconds would add a day: on a day off, or in place
// of the real one. So with a streak going, a day needs something done that's older than that day.

/** The streak up to the day before */
export function streakBefore(s: State, day: string) {
  const mark = marks(s, day);
  let n = 0, d = addDays(day, -1);
  for (let i = 0; i < 4000; i++, d = addDays(d, -1)) {
    const m = mark(d);
    if (m === 'done') n++;
    else if (m === 'missed') break;
  }
  return n;
}

/** A day that asks nothing of the streak: nothing was due ('rest'), or every habit was only made
 *  that day ('skip': starting over with a streak in hand, which waits a day) */
function idle(s: State, d: string): 'rest' | 'skip' | '' {
  const had = streakBefore(s, d) > 0, list = had ? s.habits.filter(h => h.createdAt < d) : s.habits;
  if (isRestDay(list, d, frozenDays(s))) return 'rest';
  return had && !list.length && s.habits.some(h => h.createdAt === d) ? 'skip' : '';
}

/** The day adds to the streak: everything due is done, and not only with habits made that day.
 *  Never a day a Cryo opened Habit Lock: doing the habits after the apps doesn't count. */
export const dayEarned = (s: State, d: string) =>
  !cryoUnlocked(s, d) && dayDone(s, d) && (s.habits.some(h => h.createdAt < d && h.history.includes(d)) || !streakBefore(s, d));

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

/** Cryos left this week */
export const freezesOf = (s: State, now = today()) => s.streakLog?.week === weekOf(now) ? s.streakLog.freezes : WEEK_CRYOS;

/** A new week by this day: two new Cryos (never back to an earlier week) */
function refill(log: StreakLog, day: string) {
  const w = weekOf(day);
  if (!log.week || w > log.week) { log.week = w; log.freezes = WEEK_CRYOS; }
}
/** Nothing finished in the two weeks before this day */
function stale(s: State, day: string) {
  const from = addDays(day, -STALE_DAYS);
  return !s.perfectDays.some(d => d >= from && d < day);
}

/** The flame is frozen: a cryo saved the last day that counted, and nothing's been finished since */
export function inCryo(s: State, now = today()) {
  if (cryoUnlocked(s, now) && s.streakLog?.days[now] === 'frozen') return true;
  if (dayMark(s, now, now) === 'done') return false;
  for (let d = addDays(now, -1), i = 0; i < 60; i++, d = addDays(d, -1)) {
    const m = s.streakLog?.days[d];
    if (m === 'frozen') return true;
    if (m !== 'rest' && m !== 'skip') return false;
  }
  return false;
}

// ── Cryo unlock: on the Habit Lock screen, hold to spend a Cryo and open the apps for the rest of
// the lock. The day becomes a Cryo day at once, exactly like a missed one saved by a freeze: the
// streak is kept but doesn't grow, and finishing the habits later doesn't earn it back (or that
// would just be "apps first, habits whenever"). Ticks still count as votes for each habit.
export const cryoUnlocked = (s: State, d = today()) => !!s.streakLog?.unlocked?.includes(d);

/** Spend a Cryo on this day (changes the draft). False if there was none to spend. The days before
 *  it must be judged first (lib/actions.ts settleStreak), since a missed one takes its Cryo first. */
export function spendCryoUnlock(s: State, day: string) {
  const log = startLog(s, day);
  if (log.unlocked?.includes(day)) return true; // already done (the lock screen and the app both report it)
  refill(log, day);
  // the lock screen already opened the apps, so habits done after them don't win the day. With no
  // Cryo left it's simply missed.
  s.perfectDays = s.perfectDays.filter(d => d !== day);
  const saved = log.days[day] === 'frozen', had = saved || log.week !== weekOf(day) || log.freezes > 0;
  if (had) { if (!saved && log.week === weekOf(day)) log.freezes--; log.days[day] = 'frozen'; }
  log.unlocked = [...(log.unlocked || []).filter(d => d >= addDays(day, -60)), day];
  return had;
}

/** Everything due that day was done (with nothing due, anything done counts) */
export function dayDone(s: State, d: string) {
  const req = s.habits.filter(h => isRequired(h, d, frozenDays(s)));
  return req.length ? req.every(h => h.history.includes(d)) : s.habits.some(h => h.history.includes(d));
}

/** Judge every day that's over: done, a rest day, saved by a freeze, or missed. Changes the draft. */
export function settleDays(s: State, now = today()) {
  const log = startLog(s, now);
  for (let d = addDays(log.upTo, 1); d < now; d = addDays(d, 1)) {
    log.upTo = d;
    refill(log, d);
    if (s.perfectDays.includes(d) || log.days[d]) continue;
    if (dayEarned(s, d)) { s.perfectDays.push(d); s.perfectDays.sort(); continue; }
    const none = idle(s, d);
    if (none) { log.days[d] = none; continue; }
    const had = streakBefore(s, d);
    if (!had) continue; // nothing to save: no freeze is used
    const news = log.news || { frozen: [] };
    if (log.freezes > 0 && !stale(s, d)) { log.freezes--; log.days[d] = 'frozen'; log.news = { ...news, frozen: [...news.frozen, d] }; }
    else log.news = { ...news, lost: had, lostOn: d };
  }
  refill(log, now);
}

/** A tick from the widget arrived late and finished a day already judged: it counts after all */
export function rescueDay(s: State, d: string) {
  if (s.perfectDays.includes(d) || s.streakLog?.days[d] === 'skip' || !dayEarned(s, d)) return;
  s.perfectDays.push(d); s.perfectDays.sort();
  const log = s.streakLog;
  if (!log || d > log.upTo) return;
  if (log.days[d] === 'frozen') { if (log.week === weekOf(d)) log.freezes = Math.min(WEEK_CRYOS, log.freezes + 1); }
  delete log.days[d];
}

/** The first time: past days keep what the old rules gave them (2 free days a week), so nobody's
 *  streak changes. */
export function startLog(s: State, now = today()): StreakLog {
  if (s.streakLog) return s.streakLog;
  const log: StreakLog = { upTo: addDays(now, -1), days: {}, freezes: WEEK_CRYOS, week: weekOf(now) };
  const done = new Set(s.perfectDays);
  const first = [...s.habits.map(h => h.createdAt), ...s.perfectDays].sort()[0];
  let week = '', left = 0;
  if (first) for (let d = first, i = 0; d < now && i < 4000; d = addDays(d, 1), i++) {
    const w = weekOf(d);
    if (w !== week) { const p = s.passes?.[w]; week = w; left = 2 - (!p ? 0 : Array.isArray(p) ? p.length : 1); }
    if (done.has(d)) continue;
    if (isRestDay(s.habits, d, x => log.days[x] === 'frozen')) { if (s.habits.some(h => h.history.includes(d))) s.perfectDays.push(d); else log.days[d] = 'rest'; }
    else if (left > 0 && s.habits.some(h => h.createdAt <= d)) { log.days[d] = 'frozen'; left--; }
  }
  s.perfectDays.sort();
  return (s.streakLog = log);
}

/** If nothing more gets done: the days a Cryo would save, in order, and the day whose midnight
 *  ends the streak after them ('' = no streak). For the phone, which runs while the app is closed:
 *  the lock screen mustn't offer a Cryo that a missed day has already taken. */
export function cryoAhead(s: State, now = today()) {
  const saves: string[] = [];
  if (!streakOf(s, now)) return { saves, ends: '' };
  const was = frozenDays(s), covered = (d: string) => was(d) || saves.includes(d); // a Cryo covers a weekly habit's time too
  let f = freezesOf(s, now), d = now;
  for (let i = 0; i < 400; i++, d = addDays(d, 1)) {
    if (d > now && d === weekOf(d)) f = WEEK_CRYOS; // Monday: two new ones
    if (d === now ? dayMark(s, now, now) !== 'open' : isRestDay(s.habits, d, covered)) continue;
    if (f-- <= 0 || stale(s, d)) return { saves, ends: d };
    saves.push(d);
  }
  return { saves, ends: d };
}
export const streakEnds = (s: State, now = today()) => cryoAhead(s, now).ends;

/** Was this day saved by a freeze? (a habit's own streak is saved with it) */
export const frozenDays = (s: State) => (d: string) => s.streakLog?.days[d] === 'frozen';

/** Monday to Sunday of a week, for the streak sheet */
export function weekDays(s: State, now = today()) {
  const week = weekOf(now), mark = marks(s, now);
  const began = [...s.habits.map(h => h.createdAt), ...s.perfectDays].sort()[0] || now;
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(week, i), m = mark(d);
    return { day: d, done: m === 'done', rest: m === 'rest' || m === 'skip', frozen: m === 'frozen', isToday: d === now, future: d > now, missed: m === 'missed' && d >= began };
  });
}

// ── Perfect streak: days done in a row with no cryo. After 3 a perfect week starts (at 3 of 7);
// at 7 the flame turns gold, until a day is missed. Days off neither count nor break it. ──
export const PERFECT_START = 3, PERFECT_WEEK = 7;

/** The perfect days in a row up to now, oldest first */
export function perfectRun(s: State, now = today()) {
  const mark = marks(s, now), out: string[] = [];
  for (let d = now, i = 0; i < 4000; i++, d = addDays(d, -1)) {
    const m = mark(d);
    if (m === 'done') out.push(d);
    else if (m === 'frozen' || m === 'missed') break;
  }
  return out.reverse();
}

/** What the perfect week is called while it runs: it has to be earned, so until all seven are done it's on the way */
export const perfectLine = (n: number) => n > PERFECT_WEEK ? `Perfect streak: ${n} days`
  : n === PERFECT_WEEK - 1 ? 'One day to a perfect week' : 'On the way to a perfect week';

/** n: perfect days so far. The seven days of the perfect week they're in: those done, then those to come. */
export function perfectOf(s: State, now = today()) {
  const run = perfectRun(s, now), n = run.length, inWeek = n ? ((n - 1) % PERFECT_WEEK) + 1 : 0;
  const days = run.slice(n - inWeek).map(day => ({ day, done: true, rest: false, frozen: false, isToday: day === now, future: false, missed: false }));
  let d = dayMark(s, now, now) === 'open' ? now : addDays(now, 1);
  for (let i = 0; days.length < PERFECT_WEEK && i < 60; i++, d = addDays(d, 1)) {
    if (d > now && isRestDay(s.habits, d, frozenDays(s))) continue;
    days.push({ day: d, done: false, rest: false, frozen: false, isToday: d === now, future: d > now, missed: false });
  }
  return { n, started: n >= PERFECT_START, gold: n >= PERFECT_WEEK, inWeek, days };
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
