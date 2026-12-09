// What a calendar says about you, worked out on the phone: the numbers behind "Rate me".
// The AI is only asked afterwards, and only about the habits that were ticked.
import { addDays, parseYmd, today, weekOf } from '../dates';
import { describe, isRequired, scheduleOn } from '../schedule';
import { votesOf } from '../identity';
import type { Habit } from '../types';
import type { HabitFile, Show } from './ask';

export type Cell = { day: string; due: number; done: number; future: boolean };
export type Finding = { title: string; text: string; good: boolean; weight: number; show: Show };
export type Study = { grade: string; pct: number; cells: Cell[]; findings: Finding[]; move: string; why: string; headline: string; enough: boolean };

const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const wd = (d: string) => parseYmd(d).getDay();
const pct = (x: number) => Math.round(x * 100);

/** Was it due that day, and was it done? (today only counts once it's done) */
function on(h: Habit, d: string, now: string): { due: boolean; done: boolean } {
  const done = h.history.includes(d);
  return { done, due: done || (d >= h.createdAt && d < now && isRequired(h, d)) };
}

/** The last 8 weeks, Monday to Sunday: what the city is built from */
export function cellsOf(habits: Habit[], weeks = 8, now = today()): Cell[] {
  const start = addDays(weekOf(now), -7 * (weeks - 1));
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const day = addDays(start, i), all = habits.map(h => on(h, day, now));
    return { day, due: all.filter(x => x.due).length, done: all.filter(x => x.done).length, future: day > now };
  });
}

export function study(habits: Habit[], now = today()): Study {
  const span = Array.from({ length: 84 }, (_, i) => addDays(now, i - 83));
  const rows = span.map(day => {
    const all = habits.map(h => on(h, day, now));
    return { day, all, due: all.filter(x => x.due).length, done: all.filter(x => x.done).length };
  }).filter(r => r.due);
  type Row = typeof rows[number];
  const rate = (l: Row[]) => { const due = l.reduce((n, r) => n + r.due, 0); return due ? l.reduce((n, r) => n + r.done, 0) / due : 0; };
  const r28 = rate(rows.filter(r => r.day > addDays(now, -28))), enough = rows.length >= 7;
  const grade = !enough ? '?' : r28 >= 0.95 ? 'S' : r28 >= 0.85 ? 'A' : r28 >= 0.7 ? 'B' : r28 >= 0.5 ? 'C' : 'D';
  const found: Finding[] = [];
  let weak = -1;

  // weekdays
  const by = NAMES.map((name, i) => { const l = rows.filter(r => wd(r.day) === i); return { name, i, n: l.length, rate: rate(l), full: l.filter(r => r.done >= r.due).length }; }).filter(x => x.n >= 3);
  if (by.length >= 4) {
    const avg = rate(rows), sorted = [...by].sort((a, b) => a.rate - b.rate), lo = sorted[0], hi = sorted[sorted.length - 1];
    if (avg - lo.rate >= 0.15) {
      weak = lo.i;
      found.push({ title: `${lo.name}s are the leak`, text: `You finished ${pct(lo.rate)}% on ${lo.name}s, against ${pct(avg)}% overall.`, good: false, weight: avg - lo.rate + 0.2, show: { weekdays: [lo.i] } });
    }
    if (hi.rate - avg >= 0.1) found.push({ title: `You own ${hi.name}s`, text: `${hi.full} of your last ${hi.n} ${hi.name}s were finished completely. Put the hardest thing there.`, good: true, weight: hi.rate - avg, show: { weekdays: [hi.i] } });
  }
  // which way it's going
  const a = rows.filter(r => r.day > addDays(now, -14)), b = rows.filter(r => r.day <= addDays(now, -14) && r.day > addDays(now, -28));
  if (a.length >= 5 && b.length >= 5 && Math.abs(rate(a) - rate(b)) >= 0.1) {
    const up = rate(a) > rate(b);
    found.push({ title: up ? 'You’re climbing' : 'It’s slipping lately', text: `${pct(rate(a))}% in the last two weeks, ${pct(rate(b))}% in the two before.`, good: up, weight: Math.abs(rate(a) - rate(b)) + 0.15, show: { from: addDays(now, -13) } });
  }
  // one habit that pulls the rest along
  if (habits.length >= 2) {
    const others = (l: Row[], k: number) => { const x = l.flatMap(r => r.all.filter((y, j) => j !== k && y.due)); return x.length ? x.filter(y => y.done).length / x.length : 0; };
    const pull = habits.map((h, k) => {
      const yes = rows.filter(r => r.all[k].done && r.due > 1), no = rows.filter(r => r.all[k].due && !r.all[k].done && r.due > 1);
      return { h, n: Math.min(yes.length, no.length), yes: others(yes, k), no: others(no, k) };
    }).filter(x => x.n >= 4 && x.yes - x.no >= 0.25).sort((x, y) => (y.yes - y.no) - (x.yes - x.no))[0];
    if (pull) found.push({ title: `${pull.h.name} is your domino`, text: `On days you do it, you finish ${pct(pull.yes)}% of the rest. Without it, ${pct(pull.no)}%. Do it first.`, good: true, weight: pull.yes - pull.no + 0.2, show: { habits: [pull.h.name] } });
  }
  // what happens after a miss
  const gaps: number[] = [];
  for (let i = 0, g = 0; i < rows.length; i++) {
    if (rows[i].done < rows[i].due) g++;
    else { if (g) gaps.push(g); g = 0; }
  }
  if (gaps.length >= 3) {
    const one = gaps.filter(g => g === 1).length;
    if (one / gaps.length >= 0.6) found.push({ title: 'You bounce back fast', text: `${one} of your last ${gaps.length} slips lasted a single day. That matters more than never slipping.`, good: true, weight: 0.3, show: {} });
    else found.push({ title: 'One miss becomes a few', text: `Your slips last ${(gaps.reduce((x, y) => x + y, 0) / gaps.length).toFixed(1)} days on average. The second day is the one to win.`, good: false, weight: 0.32, show: {} });
  }
  // the longest run
  let run = 0, best = 0;
  for (const r of rows) { run = r.done >= r.due ? run + 1 : 0; best = Math.max(best, run); }
  if (best >= 5) found.push({ title: `${best} in a row`, text: 'That’s your best run in 12 weeks. So you already know you can.', good: true, weight: 0.12, show: {} });

  found.sort((x, y) => y.weight - x.weight);
  const left = Math.max(1, 7 - rows.length);
  return {
    grade, pct: pct(r28), cells: cellsOf(habits, 8, now), findings: found.slice(0, 4), enough,
    headline: !enough ? `Too early to judge. ${left} more ${left === 1 ? 'day' : 'days'} and I’ll know you.` : r28 >= 0.95 ? 'Frighteningly consistent.' : r28 >= 0.85 ? 'This is what serious looks like.' : r28 >= 0.7 ? 'Strong. One fix from great.' : r28 >= 0.5 ? 'Half in. Let’s go all in.' : 'The comeback starts this week.',
    move: !enough ? 'Do the two-minute version every day this week. Just don’t leave a blank.' : weak >= 0 ? `Before the next ${NAMES[weak]}, pick the exact hour and set a reminder for it.` : r28 >= 0.85 ? 'Make one of them a little harder. You’ve earned the upgrade.' : 'Pick the one that matters most and do it before you open anything else.',
    why: !enough ? 'A pattern needs days to show up.' : weak >= 0 ? `Fixing ${NAMES[weak]}s alone lifts your whole week.` : r28 >= 0.85 ? 'What’s easy now isn’t growing you any more.' : 'The first hour decides the rest of the day.'
  };
}

/** The days something points at, and what was really done on them (12 weeks) */
export function evidence(habits: Habit[], show: Show, now = today()): { days: string[]; done: number; due: number } {
  const l = show.habits?.length ? habits.filter(h => show.habits!.includes(h.name)) : habits, out = { days: [] as string[], done: 0, due: 0 };
  for (let i = 83; i >= 0; i--) {
    const day = addDays(now, -i);
    if ((show.weekdays?.length && !show.weekdays.includes(wd(day))) || (show.from && day < show.from) || (show.to && day > show.to)) continue;
    const all = l.map(h => on(h, day, now)), due = all.filter(x => x.due).length;
    if (!due) continue;
    out.days.push(day); out.due += due; out.done += all.filter(x => x.done).length;
  }
  return out;
}

/** What "Rate me" may send for these habits (ask.ts drops any that weren't ticked) */
export function filesOf(habits: Habit[], now = today()): HabitFile[] {
  const span = Array.from({ length: 84 }, (_, i) => addDays(now, i - 83));
  return habits.map(h => {
    const d = span.map(day => ({ day, ...on(h, day, now) })), done = d.filter(x => x.done), due = d.filter(x => x.due);
    const part = (from: number, to: number) => { const l = due.filter(x => x.day > addDays(now, -from) && x.day <= addDays(now, -to)); return `${l.filter(x => x.done).length} of ${l.length}`; };
    const week = NAMES.map((n, i) => { const l = due.filter(x => wd(x.day) === i); return l.length ? `${n.slice(0, 3)} ${l.filter(x => x.done).length}/${l.length}` : ''; }).filter(Boolean).join(', ');
    return {
      id: h.id, name: h.name, plan: describe(scheduleOn(h, now)), since: h.createdAt, votes: votesOf(h),
      done: done.map(x => x.day), missed: due.filter(x => !x.done).map(x => x.day),
      facts: `${done.length} of ${due.length} in 12 weeks; last 14 days ${part(14, 0)}; the 14 before ${part(28, 14)}; by weekday: ${week || 'none yet'}`
    };
  });
}
