// Getting 1% better every day (Atomic Habits). Each evening Reflection shows one card:
//  - a habit slipped (due and not done, even if a cryo saved the streak: the cryo protects the
//    streak, not the habit): never miss twice, so it gets a time and place for tomorrow (an
//    implementation intention), shown on it in Today;
//  - a clean day: one small step for one habit that has been steady for a week: a slightly bigger
//    number, a fixed time, or stacking it after a habit you already do;
//  - a habit that slipped twice since its last step up is offered a step back down.
// At most one step a night; "Not now" leaves that habit alone for a week. Everything stays on the phone.
import { getState, update } from './store';
import { addDays, daysBetween, today } from './dates';
import { isRequired } from './schedule';
import { afterHabitsChanged, setHabitTime } from './actions';
import type { Habit, State } from './types';

export type Plan = { habit: string; day: string; at?: number; place?: string; alarm?: boolean }; // alarm: a real alarm then, else a reminder
export type StepKind = 'up' | 'down' | 'time' | 'stack';
export type Step = { habit: string; day: string; kind: StepKind; from?: string; to: string };
export type Improve = { plans: Plan[]; steps: Step[]; snooze: Record<string, string>; checked?: string };

export const improveOf = (s: State = getState()): Improve => ({ plans: [], steps: [], snooze: {}, ...(s.improve || {}) });

const passed = (h: Habit, d: string) => (h.passDays || []).includes(d);
/** A real vote that day (an old free-pass day is neither a vote nor a slip) */
const voted = (h: Habit, d: string) => h.history.includes(d) && !passed(h, d);
/** Due that day and not done */
export const slipped = (h: Habit, d: string) => !h.history.includes(d) && !passed(h, d) && isRequired(h, d);

/** The plan made for this habit on that day (made the evening before) */
/** Plans still standing: one made after a slip is cancelled (time, place and alarm) if the habit
 *  was done after all that evening, since nothing was missed */
export const livePlans = (s: State) => improveOf(s).plans.filter(p => !s.habits.find(h => h.id === p.habit)?.history.includes(addDays(p.day, -1)));
export const planOf = (s: State, id: string, day = today()) => livePlans(s).find(p => p.habit === id && p.day === day);
// ── alarms: at most two habits ring at the same minute (a third would just be noise) ──
export const MAX_SAME_ALARM = 2;
/** Habits whose alarm rings at this minute every day (their own time), not counting `except` */
export const dailyAlarms = (s: State, at: number, except?: string) => s.habits.filter(h => h.id !== except && h.alarm && h.at === at).length;
/** Habits whose alarm rings at this minute on that day: a plan for the day replaces the habit's own time */
export function alarmsOn(s: State, day: string, at: number, except: string[] = []) {
  return s.habits.filter(h => {
    if (except.includes(h.id)) return false;
    const p = planOf(s, h.id, day);
    return p ? !!p.alarm && p.at === at : !!h.alarm && h.at === at;
  }).length;
}

/** The habit it's stacked after, if any (and still there) */
export function stackOf(s: State, h: Habit) {
  const st = [...improveOf(s).steps].reverse().find(x => x.habit === h.id && x.kind === 'stack');
  return (st && s.habits.find(x => x.id === st.to)) || null;
}

// ── numbers in a habit's name: "Read 10 pages" → 11. Not times ("at 7", "7 AM", "10:30").
// For limits ("Max 3 coffees", "Under 2 hours") better means smaller.
export function numberIn(name: string) {
  const m = /(^|[^\d:.,])(\d{1,5})(?![\d:.,]|\s*(?:am|pm|a\.m|p\.m|o'?clock)\b)/i.exec(name);
  if (!m) return null;
  const at = m.index + m[1].length, before = name.slice(0, at).toLowerCase();
  if (/\b(at|by|before|after|until|till|from)\s*$/.test(before)) return null;
  const n = Number(m[2]);
  if (!n) return null;
  return { n, at, len: m[2].length, less: /\b(max|maximum|under|below|less than|fewer than|no more than|at most|limit|only|cap)\b/.test(name.toLowerCase()) };
}
const withNumber = (name: string, n: number) => { const x = numberIn(name)!; return name.slice(0, x.at) + n + name.slice(x.at + x.len); };
/** The next 1% step for a number: about a tenth, at least 1 */
function nextName(name: string): string | null {
  const x = numberIn(name);
  if (!x) return null;
  const step = Math.max(1, Math.round(x.n * 0.1));
  if (x.less) return x.n > 3 ? withNumber(name, x.n - step) : null; // 2 → 1 isn't a small step
  return withNumber(name, x.n + step);
}

const WEEK = 7;
/** Done on every due day of the last week (at least 4 of them, today included), and a week old */
export function steady(h: Habit, t = today()) {
  if (daysBetween(h.createdAt, t) < WEEK - 1) return false;
  let due = 0;
  for (let i = 0; i < WEEK; i++) {
    const d = addDays(t, -i);
    if (voted(h, d)) due++;
    else if (isRequired(h, d)) return false;
  }
  return due >= 4;
}
/** Days until a habit could be steady again (after its last slip, or while it's new) */
export function daysToSteady(h: Habit, t = today()) {
  let k = WEEK;
  for (let i = 0; i < WEEK; i++) if (slipped(h, addDays(t, -i))) { k = WEEK - i; break; }
  return Math.max(k === WEEK ? 0 : k, WEEK - 1 - daysBetween(h.createdAt, t), 0);
}

export type Offer =
  | { kind: 'up' | 'down'; h: Habit; from: string; to: string }
  | { kind: 'time'; h: Habit }
  | { kind: 'stack'; h: Habit; after: Habit };

/** Back down a step: it slipped twice since it last stepped up (within two weeks) */
export function stepBackOf(s: State, h: Habit, t = today()): Offer | null {
  const last = [...improveOf(s).steps].reverse().find(x => x.habit === h.id && (x.kind === 'up' || x.kind === 'down'));
  if (!last || last.kind !== 'up' || !last.from || h.name !== last.to || daysBetween(last.day, t) > 14) return null;
  let n = 0;
  for (let d = addDays(last.day, 1); d <= t; d = addDays(d, 1)) if (slipped(h, d)) n++;
  return n >= 2 ? { kind: 'down', h, from: h.name, to: last.from } : null;
}

const spin = (id: string, k: number) => { let x = k * 2654435761; for (const c of id) x = Math.imul(x ^ c.charCodeAt(0), 2246822519); return x >>> 0; };
/** Tonight's one step, for a clean day: a different steady habit first each day */
export function offerFor(s: State, t = today()): Offer | null {
  const imp = improveOf(s), k = daysBetween('2026-01-01', t);
  const fresh = (h: Habit) => !imp.steps.some(x => x.habit === h.id && daysBetween(x.day, t) < WEEK) && (imp.snooze[h.id] || '') <= t;
  const ready = s.habits.filter(h => steady(h, t)).sort((a, b) => spin(a.id, k) - spin(b.id, k));
  for (const h of ready.filter(fresh)) {
    const ups = imp.steps.filter(x => x.habit === h.id && x.kind === 'up').length, to = nextName(h.name);
    if (to && (h.at != null || ups < 2)) return { kind: 'up', h, from: h.name, to };
    if (h.at == null) return { kind: 'time', h };
    if (!stackOf(s, h)) {
      // after a habit you already do every day, earlier in the day, that isn't stacked after this one
      const after = ready.filter(a => a.id !== h.id && a.at != null && a.at < (h.at as number) && stackOf(s, a)?.id !== h.id).sort((a, b) => (b.at as number) - (a.at as number))[0];
      if (after) return { kind: 'stack', h, after };
    }
  }
  return null;
}

// ── saving ──
function save(f: (i: Improve) => void) {
  update(s => { const i = improveOf(s); const next = { ...i, plans: [...i.plans], steps: [...i.steps], snooze: { ...i.snooze } }; f(next); s.improve = next; });
}
/** Tonight's plan for tomorrow: when (minutes after midnight) and where */
export function planTomorrow(id: string, at: number | undefined, place: string, alarm = false) {
  const day = addDays(today(), 1), t = today();
  save(i => {
    // keep the last three months of plans
    i.plans = [...i.plans.filter(p => !(p.habit === id && p.day === day) && daysBetween(p.day, t) < 92), { habit: id, day, at, place: place.trim().replace(/\s+/g, ' ').slice(0, 40) || undefined, alarm: at != null && alarm }];
    i.checked = t;
  });
}
export function takeStep(o: Offer, at?: number) {
  const t = today();
  if (o.kind === 'up' || o.kind === 'down') { update(s => { const h = s.habits.find(x => x.id === o.h.id); if (h) h.name = o.to; }); afterHabitsChanged(); }
  if (o.kind === 'time' && at != null) setHabitTime(o.h.id, at, false);
  const to = o.kind === 'up' || o.kind === 'down' ? o.to : o.kind === 'stack' ? o.after.id : String(at ?? '');
  save(i => { i.steps.push({ habit: o.h.id, day: t, kind: o.kind, from: o.kind === 'up' || o.kind === 'down' ? o.from : undefined, to }); i.checked = t; });
}
export function notNow(id: string) { save(i => { i.snooze[id] = addDays(today(), WEEK); i.checked = today(); }); }
export function markChecked() { if (improveOf().checked !== today()) save(i => { i.checked = today(); }); }

// ── the record ──
export type Journey = { h: Habit; chain: string; time?: number; after?: Habit; since: string };
/** Each habit's steps so far: "Read 10 → 11 → 12 pages", its fixed time, what it's stacked after */
export function journeys(s: State): Journey[] {
  const imp = improveOf(s), out: Journey[] = [];
  for (const h of s.habits) {
    const mine = imp.steps.filter(x => x.habit === h.id);
    if (!mine.length) continue;
    const nums = mine.filter(x => x.kind === 'up' || x.kind === 'down');
    let chain = h.name;
    const x = numberIn(h.name);
    if (nums.length && x && nums[0].from) {
      const first = numberIn(nums[0].from), seq = [first?.n, ...nums.map(n => numberIn(n.to)?.n)].filter((v, i, a) => v != null && v !== a[i - 1]);
      if (seq.length > 1 && seq[seq.length - 1] === x.n) chain = h.name.slice(0, x.at) + seq.join(' → ') + h.name.slice(x.at + x.len);
    }
    out.push({ h, chain, time: mine.some(m => m.kind === 'time') ? h.at : undefined, after: stackOf(s, h) || undefined, since: mine[0].day });
  }
  return out.sort((a, b) => b.since.localeCompare(a.since));
}
/** Plans made after a slip that are over: how many were kept */
export function plansKept(s: State, t = today()) {
  const past = livePlans(s).filter(p => p.day < t || (p.day === t && s.habits.find(h => h.id === p.habit)?.history.includes(t)));
  const kept = past.filter(p => s.habits.find(h => h.id === p.habit)?.history.includes(p.day)).length;
  return { kept, of: past.length };
}
