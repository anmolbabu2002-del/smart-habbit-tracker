// What the 1% page keeps (lib/trial.ts has its rules): the small changes tried for a week each, what got in the way,
// and the better versions a steady habit grew into. Everything stays on the phone; only Suggest sends one habit's name.
// (`plans` are from the older evening question: one day each. Any still standing are honoured.)
import { getState, update } from './store';
import { addDays, daysBetween, today, weekOf } from './dates';
import { isRequired, scheduleOn, weekNeed } from './schedule';
import { afterHabitsChanged } from './actions';
import type { Habit, State } from './types';

export type Plan = { habit: string; day: string; at?: number; place?: string; alarm?: boolean; small?: boolean }; // alarm: a real alarm then, else a reminder; small: just the 2-minute version
export type Why = 'tired' | 'time' | 'forgot' | 'phone' | 'mood' | 'life';
export type Reason = { habit: string; day: string; why: Why }; // what got in the way that day (lib/findings.ts)
export type StepKind = 'raise' | 'back';
export type Step = { habit: string; day: string; kind: StepKind; from: string; to: string };
export type Change = 'small' | 'early' | 'alarm' | 'time' | 'phone' | 'after' | 'raise';
/** One change to one habit, tried for 7 days from `from`. before, got: times done in a week, out of need. */
export type Trial = { id: number; habit: string; change: Change; why?: Why; from: string; before: number; need: number; got?: number; end?: 'kept' | 'dropped'; on?: string;
  place?: string; at?: number; wasAt?: number; wasAlarm?: boolean; // the time it gave the habit, and the one it had
  name?: string; was?: string };                                   // raise: its new name, and the one before
export type Improve = { plans: Plan[]; steps: Step[]; snooze: Record<string, string>; checked?: string; seen?: string; reasons?: Reason[]; trials?: Trial[] };

export const improveOf = (s: State = getState()): Improve => ({ plans: [], steps: [], snooze: {}, ...(s.improve || {}) });

const passed = (h: Habit, d: string) => (h.passDays || []).includes(d);
/** A real vote that day (an old free-pass day is neither a vote nor a slip) */
const voted = (h: Habit, d: string) => h.history.includes(d) && !passed(h, d);
/** Due that day and not done */
export const slipped = (h: Habit, d: string) => !h.history.includes(d) && !passed(h, d) && isRequired(h, d);

/** Plans still standing: one made after a slip is cancelled (time, place and alarm) if the habit
 *  was done after all that evening, since nothing was missed */
export const livePlans = (s: State) => improveOf(s).plans.filter(p => !s.habits.find(h => h.id === p.habit)?.history.includes(addDays(p.day, -1)));
/** What a habit is done by on that day: the change being tried or kept (just 2 minutes, after another habit, the phone away) */
export function planOf(s: State, id: string, day = today()): Plan | undefined {
  const old = livePlans(s).find(p => p.habit === id && p.day === day); if (old) return old;
  const t = (improveOf(s).trials || []).filter(x => x.habit === id && x.change !== 'raise' && x.end !== 'dropped' && x.from <= day).pop(), h = s.habits.find(x => x.id === id);
  return t && h && (t.change === 'small' || t.place) ? { habit: id, day, at: h.at, alarm: !!h.alarm, small: t.change === 'small' || undefined, place: t.place } : undefined;
}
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

const WEEK = 7, AUTOMATIC = 21, MAX_HABITS = 8;
export const NAME_MAX = 32;
/** Done on every due day of the last `span` days (today included, and enough of them), and that old.
 *  A times-a-week habit goes by the week: each full week in the span hit its target, none slipped since. */
export function steady(h: Habit, t = today(), span = WEEK) {
  if (daysBetween(h.createdAt, t) < span - 1) return false;
  if (scheduleOn(h, t).kind === 'weekly') {
    let w = addDays(weekOf(t), -7);
    for (let i = 0; i < Math.max(1, Math.round(span / 7)); i++, w = addDays(w, -7)) {
      const end = addDays(w, 6);
      if (w < weekOf(h.createdAt) || h.history.filter(d => d >= w && d <= end && !passed(h, d)).length < weekNeed(h, w)) return false;
    }
    for (let d = weekOf(t); d <= t; d = addDays(d, 1)) if (slipped(h, d)) return false;
    return true;
  }
  let done = 0, due = 0;
  for (let i = 0; i < span; i++) {
    const d = addDays(t, -i), req = isRequired(h, d);
    if (req) due++;
    if (voted(h, d)) done++;
    else if (req) return false;
  }
  return done >= Math.min(Math.ceil((span * 4) / 7), due) && due > 0; // a Mon/Wed/Fri habit: its 3 days are enough
}
export type Offer = { kind: 'raise'; h: Habit; past: string[] } | { kind: 'next'; names: string[] };

const stepsOf = (s: State, id: string) => improveOf(s).steps.filter(x => x.habit === id && (x.kind === 'raise' || x.kind === 'back'));
/** The habit's earlier names, oldest first */
export const pastNames = (s: State, h: Habit) => [...new Set(stepsOf(s, h.id).map(x => x.from))].filter(n => n !== h.name);

const spin = (id: string, k: number) => { let x = k * 2654435761; for (const c of id) x = Math.imul(x ^ c.charCodeAt(0), 2246822519); return x >>> 0; };
/** When nothing needs fixing: the next small step up. By whole days, so it's there from the morning on */
export function offerFor(s: State, t = today()): Offer | null {
  const imp = improveOf(s), k = daysBetween('2026-01-01', t), y = addDays(t, -1);
  // every habit runs itself: time for the next one
  if (s.habits.length && s.habits.length < MAX_HABITS && (imp.snooze.__next || '') <= t && s.habits.every(h => steady(h, y, AUTOMATIC)))
    return { kind: 'next', names: s.habits.map(h => h.name.trim()) };
  // otherwise raise one steady habit (a different one first each day), not one raised or put off lately
  const fresh = (h: Habit) => !imp.steps.some(x => x.habit === h.id && daysBetween(x.day, t) < WEEK) && (imp.snooze[h.id] || '') <= t;
  const h = s.habits.filter(x => steady(x, y) && fresh(x)).sort((a, b) => spin(a.id, k) - spin(b.id, k))[0];
  return h ? { kind: 'raise', h, past: pastNames(s, h) } : null;
}

// ── saving ──
export function save(f: (i: Improve) => void) {
  update(s => { const i = improveOf(s); const next = { ...i, plans: [...i.plans], steps: [...i.steps], snooze: { ...i.snooze }, reasons: [...(i.reasons || [])], trials: [...(i.trials || [])] }; f(next); s.improve = next; });
}
/** What got in the way of a habit today (asked once a day; the last answer counts) */
export function giveReason(id: string, why: Why, day = today()) {
  save(i => { i.reasons = [...i.reasons!.filter(r => !(r.habit === id && r.day === day) && daysBetween(r.day, day) < 120), { habit: id, day, why }]; });
}
export const reasonOf = (s: State, id: string, day = today()) => improveOf(s).reasons?.find(r => r.habit === id && r.day === day)?.why;
export function rename(id: string, from: string, to: string, kind: StepKind) {
  const t = today(), name = to.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX);
  if (!name || name === from) return;
  update(s => { const h = s.habits.find(x => x.id === id); if (h) h.name = name; });
  afterHabitsChanged();
  save(i => { i.steps.push({ habit: id, day: t, kind, from, to: name }); i.checked = t; });
}
export function notNow(id: string) { save(i => { i.snooze[id] = addDays(today(), WEEK); i.checked = today(); }); }
/** The next habit: asked about again in two weeks, whether one was added or not */
export function nextAsked() { save(i => { i.snooze.__next = addDays(today(), 14); i.checked = today(); }); }

// ── the record ──
export type Journey = { h: Habit; names: string[]; since: string };
/** Each raised habit's names so far, oldest first: Go running → Run 20 min before breakfast */
export function journeys(s: State): Journey[] {
  const out: Journey[] = [];
  for (const h of s.habits) {
    const mine = stepsOf(s, h.id);
    if (!mine.length) continue;
    const names = [mine[0].from, ...mine.map(x => x.to)].filter((n, i, a) => n !== a[i - 1]);
    if (names[names.length - 1] !== h.name) names.push(h.name); // renamed by hand since
    out.push({ h, names, since: mine[0].day });
  }
  return out.sort((a, b) => b.since.localeCompare(a.since));
}
