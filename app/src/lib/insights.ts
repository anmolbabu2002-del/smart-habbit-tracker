// What your own record says, worked out on the phone from the days you ticked: how much better you
// are than when you started (Atomic Habits' 1% a day), this week against last, which habit is
// strongest, which needs care, and your best day of the week. Nothing here is sent anywhere.
import type { Habit, State } from './types';
import { addDays, daysBetween, parseYmd, today, weekOf } from './dates';
import { isRequired } from './schedule';
import { markOf } from './streak';

const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

/** Habit-days due and done between two days (inclusive); today counts only once it's done */
function tally(hs: Habit[], from: string, to: string, t: string) {
  let due = 0, done = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) for (const h of hs) {
    if (d < h.createdAt || !isRequired(h, d)) continue;
    const got = h.history.includes(d);
    if (d === t && !got) continue;
    due++; if (got) done++;
  }
  return { due, done, rate: due ? done / due : 0 };
}

export type Insights = {
  /** 1.01 for every day kept, 0.99 for every day missed */
  factor: number; kept: number; missed: number; days: number;
  /** the factor day by day, for the curve */
  curve: number[];
  week: { rate: number; due: number }; last: { rate: number; due: number };
  /** every habit tied at the top (all of them, when all are equally steady) */
  strong: { h: Habit; rate: number }[];
  /** every habit under 80%, worst first */
  care: { h: Habit; rate: number }[];
  /** every weekday tied for best (none when all days are the same) */
  bestDays: string[]; votes: number; habits: number;
};

export function insightsOf(s: State, t = today()): Insights | null {
  if (!s.habits.length) return null;
  const start = s.habits.map(h => h.createdAt).sort()[0];
  const mark = markOf(s, t), span = Math.min(daysBetween(start, t), 365);
  let f = 1, kept = 0, missed = 0;
  const curve = [1];
  for (let i = span; i >= 0; i--) {
    const m = mark(addDays(t, -i));
    if (m === 'done') { f *= 1.01; kept++; } else if (m === 'missed') { f *= 0.99; missed++; }
    curve.push(f);
  }
  const wk = weekOf(t);
  const week = tally(s.habits, wk, t, t), last = tally(s.habits, addDays(wk, -7), addDays(wk, -1), t);
  // each habit over the last four weeks
  const from = addDays(t, -27);
  const rates = s.habits.map(h => ({ h, ...tally([h], from, t, t) })).filter(x => x.due >= 5).sort((a, b) => b.rate - a.rate);
  const pctOf = (r: number) => Math.round(r * 100); // ties are judged in whole percents, as shown
  const top = rates.length ? pctOf(rates[0].rate) : 0;
  const strong = rates.filter(x => pctOf(x.rate) === top && top > 0).map(x => ({ h: x.h, rate: x.rate }));
  const care = rates.filter(x => x.rate < 0.8 && !strong.some(t => t.h.id === x.h.id)).reverse().map(x => ({ h: x.h, rate: x.rate }));
  // the weekday you show up best, over eight weeks
  const byDay = Array.from({ length: 7 }, () => ({ due: 0, done: 0 }));
  for (let d = addDays(t, -55); d <= t; d = addDays(d, 1)) {
    const r = tally(s.habits, d, d, t), w = parseYmd(d).getDay();
    byDay[w].due += r.due; byDay[w].done += r.done;
  }
  const ranked = byDay.map((x, w) => ({ w, rate: x.due >= 3 ? pctOf(x.done / x.due) : -1 })).filter(x => x.rate >= 0);
  const best = Math.max(...ranked.map(x => x.rate)), worst = Math.min(...ranked.map(x => x.rate));
  // Monday first, the way a week reads
  const bestDays = ranked.length >= 3 && best > worst ? ranked.filter(x => x.rate === best).sort((a, b) => ((a.w + 6) % 7) - ((b.w + 6) % 7)).map(x => WEEKDAYS[x.w]) : [];
  return {
    factor: f, kept, missed, days: span + 1, curve,
    week: { rate: week.rate, due: week.due }, last: { rate: last.rate, due: last.due },
    strong, care, bestDays, habits: rates.length,
    votes: s.habits.reduce((n, h) => n + h.history.length, 0)
  };
}
