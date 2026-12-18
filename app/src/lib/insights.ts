// What your own record says, worked out on the phone from the days you ticked. Nothing here is sent anywhere.
//  · The 1% number (Atomic Habits): each day moves it by up to 1%, with partial credit. All done: +1%.
//    Half done: no change. Nothing done: −1%. Rest days and days not over yet don't move it.
//  · The forecast: your pace over the last two weeks, carried 30 days ahead.
//  · Dips: the worst days on the graph, with what was missed.
//  · This week against the same days of last week (Mon–Tue vs Mon–Tue), so it's fair any day.
//  · Rocks (top over 4 weeks, 80% or more), needs care (under 80% with 3+ misses, or slipping
//    against the 4 weeks before), best and weak weekdays (over 8 weeks), and one line that says
//    the most useful thing right now.
// Every kind of schedule counts fairly: a habit counts on its due days; a times-a-week habit also
// on any day it was done, and its own score is by the week (times done of its target). Days a Cryo
// saved are neutral everywhere (neither done nor missed), like rest days. Nothing is judged on thin
// data: a habit needs 10 due days (or 2 full weeks), a weekday 3 dates.
import type { Habit, State } from './types';
import { addDays, daysBetween, parseYmd, today, weekOf } from './dates';
import { isRequired, scheduleOn, weekNeed } from './schedule';
import { frozenDays, markOf } from './streak';

const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pctOf = (r: number) => Math.round(r * 100); // ties are judged in whole percents, as shown

const weekly = (h: Habit, d: string) => scheduleOn(h, d).kind === 'weekly';
/** Counts that day: due, or (times a week) done that day, since any day is one of its days */
const counts = (h: Habit, d: string) => d >= h.createdAt && (isRequired(h, d) || (weekly(h, d) && h.history.includes(d)));

/** Habit-days due and done between two days (inclusive); today counts only once it's done.
 *  `cryo`: days a Cryo saved, left out (a missed habit that day is neither done nor missed) */
function tally(hs: Habit[], from: string, to: string, t: string, cryo: (d: string) => boolean) {
  let due = 0, done = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) for (const h of hs) {
    if (!counts(h, d)) continue;
    const got = h.history.includes(d);
    if (!got && (d === t || cryo(d))) continue;
    due++; if (got) done++;
  }
  return { due, done, rate: due ? done / due : 0 };
}

/** A times-a-week habit by the week: times done (a Cryo-covered time counts) of its target, over the
 *  full weeks between two days. `due` = times asked; weeks = how many weeks were judged. */
function weeksOf(h: Habit, from: string, to: string, cryo: (d: string) => boolean) {
  let due = 0, done = 0, weeks = 0;
  for (let w = weekOf(from); addDays(w, 6) <= to; w = addDays(w, 7)) {
    const end = addDays(w, 6);
    if (w < weekOf(h.createdAt) || !weekly(h, end)) continue;
    const need = weekNeed(h, w);
    if (!need) continue;
    let got = h.history.filter(d => d >= w && d <= end).length;
    for (let d = w; d <= end; d = addDays(d, 1)) if (cryo(d) && !h.history.includes(d) && isRequired(h, d)) got++;
    due += need; done += Math.min(got, need); weeks++;
  }
  return { due, done, weeks, rate: due ? done / due : 0 };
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
  const mark = markOf(s, t), span = Math.min(daysBetween(start, t), 365), cryo = frozenDays(s);

  // ── the number, day by day, with partial credit ──
  let f = 1, best = 1;
  const all: Point[] = [];
  for (let i = span; i >= 0; i--) {
    const d = addDays(t, -i), m = mark(d);
    const due = s.habits.filter(h => counts(h, d));
    const missed = due.filter(h => !h.history.includes(d));
    let share: number | null = due.length ? (due.length - missed.length) / due.length : null;
    if (m === 'rest' || m === 'skip' || (m === 'frozen' && share !== 1)) share = null; // a Cryo day doesn't move it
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
  const week = tally(s.habits, wk, t, t, cryo), last = tally(s.habits, addDays(wk, -7), addDays(t, -7), t, cryo);

  // ── each habit: the last four weeks, and the four before ──
  const from = addDays(t, -27);
  // enough to judge: 10 due days, or 2 full weeks for a times-a-week habit; a miss count to match
  const rates = s.habits.map(h => {
    if (weekly(h, t)) {
      const now = weeksOf(h, addDays(t, -34), addDays(t, -1), cryo), was = weeksOf(h, addDays(t, -62), addDays(t, -35), cryo);
      return { h, rate: now.rate, misses: now.due - now.done, ok: now.weeks >= 2, many: 2, was: was.weeks >= 2 ? was.rate : undefined };
    }
    const now = tally([h], from, t, t, cryo), was = tally([h], addDays(t, -55), addDays(t, -28), t, cryo);
    return { h, rate: now.rate, misses: now.due - now.done, ok: now.due >= 10, many: 3, was: was.due >= 10 ? was.rate : undefined };
  }).filter(x => x.ok).sort((a, b) => b.rate - a.rate);
  const top = rates.length ? pctOf(rates[0].rate) : 0;
  const strong = top >= 80 ? rates.filter(x => pctOf(x.rate) === top).map(x => ({ h: x.h, rate: x.rate })) : [];
  const care: Care[] = rates.filter(x => !strong.some(r => r.h.id === x.h.id) && x.misses >= x.many) // a miss or two isn't a pattern
    .map(x => ({ h: x.h, rate: x.rate, was: x.was, slipping: x.was !== undefined && x.was - x.rate >= 0.15 }))
    .filter(x => x.rate < 0.8 || x.slipping)
    .sort((a, b) => a.rate - b.rate);

  // ── weekdays over eight weeks: best and weak (each needs enough days to mean something) ──
  // times-a-week habits are left out: they fall due late in the week by design, which isn't a weak day
  const byDay = Array.from({ length: 7 }, () => ({ due: 0, done: 0, dates: 0 }));
  const dayHabits = s.habits.filter(h => !weekly(h, t));
  for (let d = addDays(t, -55); d <= t; d = addDays(d, 1)) {
    const r = tally(dayHabits.filter(h => !weekly(h, d)), d, d, t, cryo), w = parseYmd(d).getDay();
    byDay[w].due += r.due; byDay[w].done += r.done; if (r.due) byDay[w].dates++;
  }
  const ranked = byDay.map((x, w) => ({ w, rate: x.due >= 5 && x.dates >= 3 ? pctOf(x.done / x.due) : -1, misses: x.due - x.done })).filter(x => x.rate >= 0);
  const hi = Math.max(...ranked.map(x => x.rate)), lo = Math.min(...ranked.map(x => x.rate));
  const mid = [...ranked.map(x => x.rate)].sort((a, b) => a - b)[Math.floor(ranked.length / 2)] ?? 0; // a typical day
  const weekOrder = (a: { w: number }, b: { w: number }) => ((a.w + 6) % 7) - ((b.w + 6) % 7); // Monday first
  const enough = ranked.length >= 4;
  // a best day stands out from a typical one (and isn't most of the week); a weak day has real misses, not one
  const tops = ranked.filter(x => x.rate === hi);
  const midMiss = [...ranked.map(x => x.misses)].sort((a, b) => a - b)[Math.floor(ranked.length / 2)] ?? 0;
  const bestDays = enough && hi - mid >= 10 && midMiss >= 2 && tops.length <= 3 ? tops.sort(weekOrder).map(x => WEEKDAYS[x.w]) : [];
  const weakDays = enough && mid - lo >= 15 ? ranked.filter(x => x.rate === lo && x.misses >= 2).sort(weekOrder).map(x => WEEKDAYS[x.w]) : [];

  // ── the one line ──
  const todayName = WEEKDAYS[parseYmd(t).getDay()], doneToday = all[all.length - 1]?.share === 1;
  const toBest = best > f ? Math.ceil(Math.log(best / f) / Math.log(1.01)) : 0;
  let run = 0;
  for (let n = all.length - 1; n > 0; n--) { // days that moved it up; rest and Cryo days are passed over, a flat or down day ends it
    if (all[n].share === null) continue;
    if (all[n].f > all[n - 1].f) run++; else break;
  }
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

/** One habit's own record, for its plant: the last 30 days (by the week for times-a-week habits)
 *  against the 30 before, the current and best runs, when it's usually done, and the last 4 weeks
 *  day by day. `health` is only judged once there's enough to go on (10 due days or 2 weeks). */
export type HabitStats = {
  rate: number; was?: number; enough: boolean;
  health: 'new' | 'thriving' | 'steady' | 'thirsty';
  run: number; best: number; unit: 'day' | 'week';
  usual?: number; // minutes after midnight
  days: { day: string; kind: 'done' | 'miss' | 'off' | 'cryo' | 'today' | 'before' }[];
};
export function habitStats(s: State, h: Habit, t = today()): HabitStats {
  const cryo = frozenDays(s), wk = scheduleOn(h, t).kind === 'weekly';
  const from = addDays(t, -29), prevFrom = addDays(t, -59), prevTo = addDays(t, -30);
  const judge = (r: { due: number; rate: number; weeks?: number }) => ({ rate: r.rate, ok: r.weeks != null ? r.weeks >= 2 : r.due >= 10 });
  const cur = judge(wk ? weeksOf(h, addDays(t, -34), addDays(t, -1), cryo) : tally([h], from, t, t, cryo));
  const old = judge(wk ? weeksOf(h, addDays(t, -69), addDays(t, -35), cryo) : tally([h], prevFrom, prevTo, t, cryo));
  const now = { rate: cur.rate }, enough = cur.ok, prevEnough = old.ok, prev = { rate: old.rate };
  const health = !enough ? 'new' : now.rate >= 0.8 ? 'thriving' : now.rate >= 0.5 ? 'steady' : 'thirsty';
  // runs: due days done in a row (rest days and Cryo days don't break it; today only once done)
  let run = 0, best = 0;
  if (wk) {
    for (let w = weekOf(h.createdAt); w <= weekOf(t); w = addDays(w, 7)) {
      const end = addDays(w, 6), need = weekNeed(h, w);
      if (!need) continue;
      let got = h.history.filter(d => d >= w && d <= end).length;
      for (let d = w; d <= end; d = addDays(d, 1)) if (cryo(d) && !h.history.includes(d) && isRequired(h, d)) got++;
      if (got >= need) { run++; best = Math.max(best, run); } else if (end < t) run = 0;
    }
  } else {
    for (let d = h.createdAt; d <= t; d = addDays(d, 1)) {
      if (!counts(h, d)) continue;
      if (h.history.includes(d)) { run++; best = Math.max(best, run); } else if (d !== t && !cryo(d)) run = 0;
    }
  }
  const times = (h.times || []).slice(-30);
  const usual = times.length >= 5 ? [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)] : undefined;
  const days = Array.from({ length: 28 }, (_, i) => {
    const d = addDays(t, i - 27);
    const kind = d < h.createdAt ? 'before' : h.history.includes(d) ? 'done' : d === t ? 'today' : cryo(d) && isRequired(h, d) ? 'cryo' : counts(h, d) ? 'miss' : 'off';
    return { day: d, kind } as HabitStats['days'][number];
  });
  return { rate: now.rate, was: prevEnough ? prev.rate : undefined, enough, health, run, best, unit: wk ? 'week' : 'day', usual, days };
}
