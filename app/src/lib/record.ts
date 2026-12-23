// How well you show up, in numbers (the garden's big number and what's behind it): what was due, what got done, the best it
// has ever been. Pure counting, on the phone. Why it slips and what to do about it is Reflection's job.
import { addDays, daysBetween, today, weekOf } from './dates';
import { isRequired } from './schedule';
import { frozenDays, markOf } from './streak';
import { ticksOf } from './weekGarden';
import type { GardenPast, Habit, State } from './types';

/** Done (1), missed (0) or not due (-1) on each day, today first. A Cryo day wasn't done; today counts once it is. */
function daily(s: State, h: Habit | GardenPast, now: string, span: number): number[] {
  const frozen = frozenDays(s), ticks = new Set(ticksOf(h)), until = (h as GardenPast).until as string | undefined;
  return Array.from({ length: span }, (_, k) => {
    const day = addDays(now, -k);
    if (until && day >= until) return -1;
    if (ticks.has(day)) return 1;
    return k === 0 || day <= h.createdAt || h.history.includes(day) || (s.streakLog?.days[day] === 'skip' && !frozen(day)) || !isRequired(h as Habit, day, frozen) ? -1 : 0;
  });
}
type Tally = { done: number; due: number };
const pctOf = (t: Tally) => Math.floor((100 * t.done) / t.due); // (100 only when nothing was missed)

export type Week = { week: string; pct: number | null; perfect: boolean };
export type Record30 = {
  pct: number; days: number; before?: number; // the last 30 days, how many of them there were, and the 30 before
  best?: number;       // the best 30 days in a row of the last year
  weeks: Week[];       // the last twelve, this one last
  perfect: number;     // perfect weeks in the last year
  steady: number;      // days since a habit was last missed twice in a row
  age: number;         // days since the first habit
};
const YEAR = 365, WEEKS = 12;

export function recordOf(s: State, now = today()): Record30 | null {
  const all = [...(s.gardenPast || []), ...s.habits]; if (!all.length) return null;
  const start = all.flatMap(h => [h.createdAt, ...h.history.slice(0, 1)]).sort()[0], age = Math.max(0, daysBetween(start, now)), span = Math.min(YEAR, age + 1);
  const rows = all.map(h => daily(s, h, now, span)), per = Array.from({ length: span }, (_, k): Tally => rows.reduce((t, r) => (r[k] < 0 ? t : { done: t.done + r[k], due: t.due + 1 }), { done: 0, due: 0 }));
  const sum = (l: Tally[]) => l.reduce((a, t) => ({ done: a.done + t.done, due: a.due + t.due }), { done: 0, due: 0 });
  const cur = sum(per.slice(0, 30)), was = sum(per.slice(30, 60)); if (!cur.due) return null;
  let best: number | undefined;
  for (let k = 0, t = cur; k + 30 <= span; k++) { // (a window that slides back a day at a time)
    if (k) t = { done: t.done - per[k - 1].done + per[k + 29].done, due: t.due - per[k - 1].due + per[k + 29].due };
    if (t.due >= 10) best = Math.max(best ?? 0, pctOf(t));
  }
  const mark = markOf(s, now), monday = weekOf(now), full = (w: string) => { const m = Array.from({ length: 7 }, (_, i) => mark(addDays(w, i))); return m.every(x => x === 'done' || x === 'rest') && m.filter(x => x === 'done').length >= 5; };
  const back = Math.min(52, Math.floor(daysBetween(weekOf(start), monday) / 7)), perfects = Array.from({ length: back + 1 }, (_, i) => addDays(monday, -7 * i)).filter(full);
  const weeks = Array.from({ length: WEEKS }, (_, i): Week => {
    const week = addDays(monday, -7 * (WEEKS - 1 - i)), a = Math.max(0, daysBetween(addDays(week, 6), now)), t = sum(per.slice(a, Math.max(0, daysBetween(week, now) + 1)));
    return { week, pct: t.due ? pctOf(t) : null, perfect: perfects.includes(week) };
  });
  let steady = age;
  for (const r of rows) { let last = -1; for (let k = 0; k < span; k++) { if (r[k] < 0) continue; if (r[k] === 0 && last === 0) { steady = Math.min(steady, k - 1); break; } last = r[k]; } }
  return { pct: pctOf(cur), days: Math.min(30, per.slice(0, 30).reduce((n, t, k) => (t.due ? k + 1 : n), 0)), before: was.due >= 10 ? pctOf(was) : undefined, best, weeks, perfect: perfects.length, steady, age };
}

/** What the big number is worth saying about */
export function verdict(r: Record30): { text: string; good: boolean } | null {
  if (r.before === undefined) return null;
  if (r.pct === 100) return { text: 'Nothing missed', good: true };
  if (r.pct > r.before) return { text: r.age >= 60 && r.best !== undefined && r.pct >= r.best ? 'Your best yet' : `Up from ${r.before}%`, good: true };
  return r.pct < r.before ? { text: `It was ${r.before}% before`, good: false } : { text: 'Holding steady', good: true };
}
