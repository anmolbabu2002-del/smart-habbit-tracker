// What your own record says, worked out on the phone from the days you ticked. Nothing here is sent anywhere.
//  · The 1% number (Atomic Habits): each day moves it by up to 1%, with partial credit. All done: +1%.
//    Half done: no change. Nothing done: −1%. Rest days and days not over yet don't move it.
//  · The forecast: your pace over the last two weeks, carried 30 days ahead.
//  · Dips: the worst days on the graph, with what was missed.
//  · This week against the same days of last week (Mon–Tue vs Mon–Tue), so it's fair any day.
//  · Rocks (top over 4 weeks), needs care (under 80%, or slipping against the 4 weeks before),
//    best and weak weekdays (over 8 weeks), and one line that says the most useful thing right now.
import type { Habit, State } from './types';
import { addDays, daysBetween, parseYmd, today, weekOf } from './dates';
import { isRequired } from './schedule';
import { markOf } from './streak';

const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pctOf = (r: number) => Math.round(r * 100); // ties are judged in whole percents, as shown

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

export type Point = { day: string; f: number; share: number | null; missed: string[] };
export type Care = { h: Habit; rate: number; was?: number; slipping: boolean };
export type Insights = {
  factor: number; best: number;
  /** every day since the start (the last 90 at most, for the graph) */
  points: Point[];
  /** where the recent pace leads in 30 days (only when it's rising) */
  forecast?: { f: number; day: string; label: string };
  /** the worst days on the graph (indexes into points) */
  dips: number[];
  week: { rate: number; due: number }; last: { rate: number; due: number };
  strong: { h: Habit; rate: number }[];
  care: Care[];
  bestDays: string[]; weakDays: string[];
  habits: number;
  /** the one thing worth saying right now */
  line: string;
};

export function insightsOf(s: State, t = today()): Insights | null {
  if (!s.habits.length) return null;
  const start = s.habits.map(h => h.createdAt).sort()[0];
  const mark = markOf(s, t), span = Math.min(daysBetween(start, t), 365);

  // ── the number, day by day, with partial credit ──
  let f = 1, best = 1;
  const all: Point[] = [];
  for (let i = span; i >= 0; i--) {
    const d = addDays(t, -i), m = mark(d);
    const due = s.habits.filter(h => d >= h.createdAt && isRequired(h, d));
    const missed = due.filter(h => !h.history.includes(d));
    let share: number | null = due.length ? (due.length - missed.length) / due.length : null;
    if (m === 'rest' || m === 'skip') share = null;
    if (d === t && share !== 1) share = null; // today counts once it's finished
    if (share !== null) f *= 1 + 0.01 * (2 * share - 1);
    best = Math.max(best, f);
    all.push({ day: d, f, share, missed: share !== null && share < 1 ? missed.map(h => h.name.trim()) : [] });
  }
  const points = all.slice(-90);

  // ── forecast: the average daily change over the last 14 days, 30 days on ──
  const back = all.slice(-15), pace = back.length > 7 ? Math.pow(back[back.length - 1].f / back[0].f, 1 / (back.length - 1)) : 1;
  const ahead = addDays(t, 30), ad = parseYmd(ahead);
  const forecast = pace > 1.0005 ? { f: f * Math.pow(pace, 30), day: ahead, label: `${ad.getDate()} ${MONTHS[ad.getMonth()]}` } : undefined;

  // ── dips: up to three of the worst days on the graph, under 60% done ──
  const dips = points.map((p, n) => ({ n, s: p.share })).filter(x => x.s !== null && x.s < 0.6)
    .sort((a, b) => (a.s! - b.s!) || (b.n - a.n)).slice(0, 3).map(x => x.n).sort((a, b) => a - b);

  // ── this week against the same days of last week ──
  const wk = weekOf(t);
  const week = tally(s.habits, wk, t, t), last = tally(s.habits, addDays(wk, -7), addDays(t, -7), t);

  // ── each habit: the last four weeks, and the four before ──
  const from = addDays(t, -27);
  const rates = s.habits.map(h => {
    const now = tally([h], from, t, t), was = tally([h], addDays(t, -55), addDays(t, -28), t);
    return { h, ...now, was: was.due >= 5 ? was.rate : undefined };
  }).filter(x => x.due >= 5).sort((a, b) => b.rate - a.rate);
  const top = rates.length ? pctOf(rates[0].rate) : 0;
  const strong = rates.filter(x => pctOf(x.rate) === top && top > 0).map(x => ({ h: x.h, rate: x.rate }));
  const care: Care[] = rates.filter(x => !strong.some(r => r.h.id === x.h.id))
    .map(x => ({ h: x.h, rate: x.rate, was: x.was, slipping: x.was !== undefined && x.was - x.rate >= 0.15 }))
    .filter(x => x.rate < 0.8 || x.slipping)
    .sort((a, b) => a.rate - b.rate);

  // ── weekdays over eight weeks: best and weak (each needs enough days to mean something) ──
  const byDay = Array.from({ length: 7 }, () => ({ due: 0, done: 0 }));
  for (let d = addDays(t, -55); d <= t; d = addDays(d, 1)) {
    const r = tally(s.habits, d, d, t), w = parseYmd(d).getDay();
    byDay[w].due += r.due; byDay[w].done += r.done;
  }
  const ranked = byDay.map((x, w) => ({ w, rate: x.due >= 5 ? pctOf(x.done / x.due) : -1 })).filter(x => x.rate >= 0);
  const hi = Math.max(...ranked.map(x => x.rate)), lo = Math.min(...ranked.map(x => x.rate));
  const weekOrder = (a: { w: number }, b: { w: number }) => ((a.w + 6) % 7) - ((b.w + 6) % 7); // Monday first
  const spread = ranked.length >= 4 && hi - lo >= 10;
  const bestDays = spread ? ranked.filter(x => x.rate === hi).sort(weekOrder).map(x => WEEKDAYS[x.w]) : [];
  const weakDays = spread && hi - lo >= 15 ? ranked.filter(x => x.rate === lo).sort(weekOrder).map(x => WEEKDAYS[x.w]) : [];

  // ── the one line ──
  const todayName = WEEKDAYS[parseYmd(t).getDay()], doneToday = all[all.length - 1]?.share === 1;
  const toBest = best > f ? Math.ceil(Math.log(best / f) / Math.log(1.01)) : 0;
  let run = 0;
  for (let n = all.length - 1; n > 0 && all[n].f >= all[n - 1].f; n--) if (all[n].share !== null) run++;
  const slip = care.find(c => c.slipping);
  const line = doneToday && f >= best && span > 3 ? 'New high. The best you’ve ever been.'
    : !doneToday && weakDays.includes(todayName) ? `${todayName.slice(0, -1)} is your weak day. Get one done early.`
    : toBest > 0 && toBest <= 5 ? `${toBest} full ${toBest === 1 ? 'day' : 'days'} from your best (${best.toFixed(2)}×)`
    : slip ? `${slip.h.name.trim()} is slipping: ${pctOf(slip.rate)}%, from ${pctOf(slip.was!)}%`
    : run >= 3 ? `Up ${run} days in a row`
    : forecast ? `At this pace: ${forecast.f.toFixed(2)}× by ${forecast.label}`
    : f < 1 ? 'A full day turns this around'
    : 'Every full day adds 1%';

  return { factor: f, best, points, forecast, dips, week: { rate: week.rate, due: week.due }, last: { rate: last.rate, due: last.due },
    strong, care, bestDays, weakDays, habits: rates.length, line };
}
