// Getting a little better every day (Atomic Habits). Each evening Reflection shows one card:
//  - a habit slipped (due and not done, even if a cryo saved the streak: the cryo protects the
//    streak, not the habit): never miss twice, so it gets a time and place for tomorrow (an
//    implementation intention), shown on it in Today, shaped by what got in the way (lib/findings.ts);
//  - a clean day and a habit steady for a week: raise the bar. Noto suggests three slightly better
//    versions of it (only that habit's name is sent, and only on a tap) and the one picked becomes
//    its name, so the new standard shows wherever the habit does. Names stay short (32 at most);
//  - every habit automatic (steady for three weeks): the next habit, also from Noto on a tap;
//  - a habit that slipped twice since it was raised is offered its earlier name back.
// At most one step a night; "Not now" waits a week (two for the next habit). Everything else stays on the phone.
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
export type Improve = { plans: Plan[]; steps: Step[]; snooze: Record<string, string>; checked?: string; reasons?: Reason[] };

export const improveOf = (s: State = getState()): Improve => ({ plans: [], steps: [], snooze: {}, ...(s.improve || {}) });

const passed = (h: Habit, d: string) => (h.passDays || []).includes(d);
/** A real vote that day (an old free-pass day is neither a vote nor a slip) */
const voted = (h: Habit, d: string) => h.history.includes(d) && !passed(h, d);
/** Due that day and not done */
export const slipped = (h: Habit, d: string) => !h.history.includes(d) && !passed(h, d) && isRequired(h, d);

/** Plans still standing: one made after a slip is cancelled (time, place and alarm) if the habit
 *  was done after all that evening, since nothing was missed */
export const livePlans = (s: State) => improveOf(s).plans.filter(p => !s.habits.find(h => h.id === p.habit)?.history.includes(addDays(p.day, -1)));
/** The plan made for this habit on that day (made the evening before) */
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
/** Days until a habit could be steady again (after its last slip, or while it's new) */
export function daysToSteady(h: Habit, t = today()) {
  let k = WEEK;
  for (let i = 0; i < WEEK; i++) if (slipped(h, addDays(t, -i))) { k = WEEK - i; break; }
  return Math.max(k === WEEK ? 0 : k, WEEK - 1 - daysBetween(h.createdAt, t), 0);
}

export type Offer = { kind: 'raise'; h: Habit; past: string[] } | { kind: 'next'; names: string[] };
export type Back = { h: Habit; from: string; to: string };

const stepsOf = (s: State, id: string) => improveOf(s).steps.filter(x => x.habit === id && (x.kind === 'raise' || x.kind === 'back'));
/** The habit's earlier names, oldest first */
export const pastNames = (s: State, h: Habit) => [...new Set(stepsOf(s, h.id).map(x => x.from))].filter(n => n !== h.name);

/** Its earlier name back: it slipped twice since it was raised (within two weeks) */
export function stepBackOf(s: State, h: Habit, t = today()): Back | null {
  const last = stepsOf(s, h.id).pop();
  if (!last || last.kind !== 'raise' || h.name !== last.to || daysBetween(last.day, t) > 14) return null;
  let n = 0;
  for (let d = addDays(last.day, 1); d <= t; d = addDays(d, 1)) if (slipped(h, d)) n++;
  return n >= 2 ? { h, from: h.name, to: last.from } : null;
}

const spin = (id: string, k: number) => { let x = k * 2654435761; for (const c of id) x = Math.imul(x ^ c.charCodeAt(0), 2246822519); return x >>> 0; };
/** Tonight's one step, for a clean day */
export function offerFor(s: State, t = today()): Offer | null {
  const imp = improveOf(s), k = daysBetween('2026-01-01', t);
  // every habit runs itself: time for the next one
  if (s.habits.length && s.habits.length < MAX_HABITS && (imp.snooze.__next || '') <= t && s.habits.every(h => steady(h, t, AUTOMATIC)))
    return { kind: 'next', names: s.habits.map(h => h.name.trim()) };
  // otherwise raise one steady habit (a different one first each day), not one raised or put off lately
  const fresh = (h: Habit) => !imp.steps.some(x => x.habit === h.id && daysBetween(x.day, t) < WEEK) && (imp.snooze[h.id] || '') <= t;
  const h = s.habits.filter(x => steady(x, t) && fresh(x)).sort((a, b) => spin(a.id, k) - spin(b.id, k))[0];
  return h ? { kind: 'raise', h, past: pastNames(s, h) } : null;
}

// ── saving ──
function save(f: (i: Improve) => void) {
  update(s => { const i = improveOf(s); const next = { ...i, plans: [...i.plans], steps: [...i.steps], snooze: { ...i.snooze }, reasons: [...(i.reasons || [])] }; f(next); s.improve = next; });
}
/** What got in the way of a habit today (asked once a day; the last answer counts) */
export function giveReason(id: string, why: Why, day = today()) {
  save(i => { i.reasons = [...i.reasons!.filter(r => !(r.habit === id && r.day === day) && daysBetween(r.day, day) < 120), { habit: id, day, why }]; });
}
export const reasonOf = (s: State, id: string, day = today()) => improveOf(s).reasons?.find(r => r.habit === id && r.day === day)?.why;
/** A plan for tomorrow (or another day): when (minutes after midnight) and where */
export function planFor(id: string, day: string, at: number | undefined, place: string, alarm = false, small = false) {
  const t = today();
  save(i => {
    // keep the last three months of plans
    i.plans = [...i.plans.filter(p => !(p.habit === id && p.day === day) && daysBetween(p.day, t) < 92), { habit: id, day, at, place: place.trim().replace(/\s+/g, ' ').slice(0, 40) || undefined, alarm: at != null && alarm, small: small || undefined }];
    if (day === addDays(t, 1)) i.checked = t;
  });
}
function rename(id: string, from: string, to: string, kind: StepKind) {
  const t = today(), name = to.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX);
  if (!name || name === from) return;
  update(s => { const h = s.habits.find(x => x.id === id); if (h) h.name = name; });
  afterHabitsChanged();
  save(i => { i.steps.push({ habit: id, day: t, kind, from, to: name }); i.checked = t; });
}
/** Raise the bar: the habit takes its better name (votes, history, plant and streak stay) */
export const raiseHabit = (h: Habit, to: string) => rename(h.id, h.name, to, 'raise');
export const stepBack = (b: Back) => rename(b.h.id, b.from, b.to, 'back');
export function notNow(id: string) { save(i => { i.snooze[id] = addDays(today(), WEEK); i.checked = today(); }); }
/** The next habit: asked about again in two weeks, whether one was added or not */
export function nextAsked() { save(i => { i.snooze.__next = addDays(today(), 14); i.checked = today(); }); }
export function markChecked() { if (improveOf().checked !== today()) save(i => { i.checked = today(); }); }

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
/** Plans made after a slip that are over: how many were kept */
export function plansKept(s: State, t = today()) {
  const past = livePlans(s).filter(p => p.day < t || (p.day === t && s.habits.find(h => h.id === p.habit)?.history.includes(t)));
  const kept = past.filter(p => s.habits.find(h => h.id === p.habit)?.history.includes(p.day)).length;
  return { kept, of: past.length };
}
