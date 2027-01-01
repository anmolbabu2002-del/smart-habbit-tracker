// What Reflection has to say (pure rules, on the phone): from what was done and missed, which one
// thing is holding the user back or carrying them, the numbers that show it, and what to do about
// it. Everything has a floor on how much there must be to go on, so a few odd days never become
// "advice", and a finding says only what the days show.
import { addDays, daysBetween, parseYmd, today } from './dates';
import { improveOf, slipped, type Reason, type Why } from './improve';
import { votesOf } from './identity';
import type { Habit, State } from './types';

export type Bar = { label: string; v: number; text?: string; tone?: 'good' | 'bad' };
/** What its button does: plan a habit for a day, or open the habit to change it */
export type Act = { label: string; do: 'plan' | 'edit'; habit: string; day?: string; why?: Why };
export type Finding = { id: string; habit?: Habit; good?: boolean; title: string; line: string; bars?: Bar[]; days?: Bar[]; act?: Act };

export const NEEDED = 14; // days of history before anything is said
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pct = (v: number) => `${Math.round(v * 100)}%`;
const name = (h: Habit) => h.name.trim();
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);

/** Done and missed on a day (a day it wasn't due and wasn't done is neither) */
type Mark = 1 | 0 | null;
export const markOf = (h: Habit, d: string): Mark => d < h.createdAt ? null : h.history.includes(d) && !(h.passDays || []).includes(d) ? 1 : slipped(h, d) ? 0 : null;
type Tally = { done: number; due: number };
const add = (t: Tally, m: Mark) => { if (m !== null) { t.due++; t.done += m; } };
const rate = (t: Tally) => (t.due ? t.done / t.due : 0);
/** Is a clearly better than b, or could it just be luck? (how many standard errors apart they are) */
const sure = (a: Tally, b: Tally) => { const p = (a.done + b.done) / (a.due + b.due), se = Math.sqrt(p * (1 - p) * (1 / a.due + 1 / b.due)); return se > 0 && (rate(a) - rate(b)) / se >= 2.6; };

/** fix: advice in a finding; plan: the title of the plan it makes ("tomorrow" becomes the day) */
export const WHYS: { id: Why; label: string; fix: string; stops: string; plan: string }[] = [
  { id: 'tired', label: 'Too tired', plan: 'Do it earlier tomorrow', stops: 'being tired', fix: 'Do it earlier tomorrow, before your energy runs out.' },
  { id: 'time', label: 'No time', plan: 'Just 2 minutes tomorrow', stops: 'having no time', fix: 'Do a 2-minute version tomorrow. Small still counts.' },
  { id: 'forgot', label: 'Forgot', plan: 'I’ll remind you tomorrow', stops: 'forgetting', fix: 'Pick a time and an alarm will remember it for you.' },
  { id: 'phone', label: 'My phone', plan: 'Phone away tomorrow', stops: 'your phone', fix: 'Leave your phone in another room, then start.' },
  { id: 'mood', label: 'No mood', plan: 'Just 2 minutes tomorrow', stops: 'not being in the mood', fix: 'Promise only 2 minutes. The mood comes after you start.' },
  { id: 'life', label: 'Life happened', plan: 'Try again tomorrow', stops: 'things coming up', fix: 'It happens. What matters is not missing twice.' }
];
export const whyOf = (id: Why) => WHYS.find(w => w.id === id)!;

/** The reasons given for misses in the last 60 days, the most common first. One counts only if the
 *  habit really stayed undone that day. */
export function reasons(s: State, t = today()): { id: Why; n: number; habit: string }[] {
  const m = new Map<Why, Reason[]>();
  for (const r of improveOf(s).reasons || []) {
    if (daysBetween(r.day, t) > 60 || s.habits.find(h => h.id === r.habit)?.history.includes(r.day)) continue;
    m.set(r.why, [...(m.get(r.why) || []), r]);
  }
  return [...m].map(([id, l]) => {
    const c: Record<string, number> = {}; l.forEach(r => { c[r.habit] = (c[r.habit] || 0) + 1; });
    return { id, n: l.length, habit: Object.keys(c).filter(k => s.habits.some(h => h.id === k)).sort((a, b) => c[b] - c[a])[0] || '' };
  }).sort((a, b) => b.n - a.n);
}

/** Days of history so far (of the oldest habit) */
export const daysIn = (s: State, t = today()) => Math.max(0, ...s.habits.map(h => daysBetween(h.createdAt, t)));

/** Everything worth saying, the most useful first */
export function findings(s: State, t = today()): Finding[] {
  if (daysIn(s, t) < NEEDED) return [];
  const H = s.habits, end = addDays(t, -1), N = Math.min(56, daysIn(s, t)); // whole days only: today isn't over
  const D = Array.from({ length: N }, (_, i) => addDays(end, i - N + 1));
  const M = new Map(H.map(h => [h.id, D.map(d => markOf(h, d))]));
  const span = (h: Habit, a: number, b: number) => { const x: Tally = { done: 0, due: 0 }; M.get(h.id)!.slice(Math.max(0, N - a), N - b).forEach(m => add(x, m)); return x; };
  const out: (Finding & { w: number })[] = [], bad = (v: number, o: number): Bar['tone'] => (v < o ? 'bad' : 'good');

  // what stops you, in your own answers
  const R = reasons(s, t), all = R.reduce((a, r) => a + r.n, 0);
  if (all >= 4 && R[0].n >= 3 && R[0].n > (R[1]?.n || 0)) {
    const w = whyOf(R[0].id);
    out.push({ w: 100, id: 'why', title: `${cap(w.stops)} stops you most`, line: w.fix, bars: R.slice(0, 4).map((r, i) => ({ label: whyOf(r.id).label, v: r.n / R[0].n, text: `${r.n}×`, tone: i ? undefined : 'bad' })),
      act: R[0].habit ? { label: 'Plan tomorrow', do: 'plan', habit: R[0].habit, day: addDays(t, 1), why: R[0].id } : undefined });
  }
  // a habit slipping: the last two weeks against the four before
  const slip = H.map(h => ({ h, now: span(h, 14, 0), was: span(h, 42, 14) })).filter(x => x.now.due >= 4 && x.was.due >= 6 && rate(x.was) >= 0.65 && rate(x.was) - rate(x.now) >= 0.3 && sure(x.was, x.now))
    .sort((a, b) => (rate(b.was) - rate(b.now)) - (rate(a.was) - rate(a.now)))[0];
  if (slip) out.push({ w: 90, id: 'slip', habit: slip.h, title: `${name(slip.h)} is slipping`, line: 'Make it smaller for two weeks. An easy habit you do beats a big one you skip.',
    bars: [{ label: 'Before', v: rate(slip.was), text: pct(rate(slip.was)), tone: 'good' }, { label: 'Last 2 weeks', v: rate(slip.now), text: pct(rate(slip.now)), tone: 'bad' }], act: { label: 'Make it easier', do: 'edit', habit: slip.h.id } });
  // the others dropped when a new habit came in
  const fresh = H.map(h => {
    const k = D.indexOf(h.createdAt), a: Tally = { done: 0, due: 0 }, b: Tally = { done: 0, due: 0 };
    if (k < 10 || k > N - 7) return null;
    for (const o of H) if (o !== h && o.createdAt < h.createdAt) { const m = M.get(o.id)!; m.slice(Math.max(0, k - 14), k).forEach(x => add(a, x)); m.slice(k, k + 14).forEach(x => add(b, x)); }
    return { h, a, b };
  }).filter(x => x && x.a.due >= 10 && x.b.due >= 7 && rate(x.a) - rate(x.b) >= 0.2 && sure(x.a, x.b)).sort((x, y) => (rate(y!.a) - rate(y!.b)) - (rate(x!.a) - rate(x!.b)))[0];
  if (fresh) out.push({ w: 85, id: 'load', habit: fresh.h, title: `Your other habits dropped after ${name(fresh.h)}`, line: 'It may be one too many right now. Do it on fewer days until the rest are steady.',
    bars: [{ label: 'Before it', v: rate(fresh.a), text: pct(rate(fresh.a)), tone: 'good' }, { label: 'After it', v: rate(fresh.b), text: pct(rate(fresh.b)), tone: 'bad' }], act: { label: 'Change its days', do: 'edit', habit: fresh.h.id } });
  // the day of the week it falls apart
  const wk = DAY.map((_, w) => { const x: Tally = { done: 0, due: 0 }, days = D.map((d, i) => [d, i] as const).filter(([d]) => parseYmd(d).getDay() === w); H.forEach(h => days.forEach(([, i]) => add(x, M.get(h.id)![i]))); return x; });
  const weak = wk.map((x, w) => { const o: Tally = { done: 0, due: 0 }; wk.forEach((y, v) => { if (v !== w) { o.done += y.done; o.due += y.due; } }); return { w, x, o }; })
    .filter(q => q.x.due >= 5 && q.o.due >= 12 && rate(q.x) <= 0.75 && rate(q.o) - rate(q.x) >= 0.25 && sure(q.o, q.x)).sort((a, b) => (rate(b.o) - rate(b.x)) - (rate(a.o) - rate(a.x)))[0];
  if (weak) {
    const nx = Array.from({ length: 7 }, (_, i) => addDays(t, i + 1)).find(d => parseYmd(d).getDay() === weak.w)!;
    const miss = H.map(h => ({ h, n: D.filter((d, i) => parseYmd(d).getDay() === weak.w && M.get(h.id)![i] === 0).length })).sort((a, b) => b.n - a.n)[0];
    out.push({ w: 80, id: 'day', title: `${DAY[weak.w]} is your hardest day`, line: `You finish ${pct(rate(weak.x))} of your habits on ${DAY[weak.w]}s, and ${pct(rate(weak.o))} on other days. Decide now when it happens.`,
      days: [1, 2, 3, 4, 5, 6, 0].map(w => ({ label: DAY[w][0], v: wk[w].due ? rate(wk[w]) : -1, tone: w === weak.w ? 'bad' : 'good' })), act: { label: `Plan ${DAY[weak.w]}`, do: 'plan', habit: miss.h.id, day: nx } });
  }
  // the habit the others go well with
  const key = H.length < 2 ? undefined : H.map(h => {
    const m = M.get(h.id)!, a: Tally = { done: 0, due: 0 }, b: Tally = { done: 0, due: 0 }; let da = 0, db = 0;
    D.forEach((_, i) => { if (m[i] === null) return; const x: Tally = { done: 0, due: 0 }; H.forEach(o => { if (o !== h) add(x, M.get(o.id)![i]); }); if (!x.due) return; if (m[i]) { da++; a.done += x.done; a.due += x.due; } else { db++; b.done += x.done; b.due += x.due; } });
    return { h, a, b, da, db };
  }).filter(x => x.da >= 6 && x.db >= 5 && rate(x.a) - rate(x.b) >= 0.25 && sure(x.a, x.b)).sort((x, y) => (rate(y.a) - rate(y.b)) - (rate(x.a) - rate(x.b)))[0];
  if (key) out.push({ w: 75, id: 'key', habit: key.h, title: `${name(key.h)} goes with your best days`, line: 'When it gets done, so does the rest. Do it first and see what follows.',
    bars: [{ label: 'With it', v: rate(key.a), text: `${pct(rate(key.a))} of the rest`, tone: 'good' }, { label: 'Without it', v: rate(key.b), text: pct(rate(key.b)), tone: 'bad' }], act: { label: 'Give it a time', do: 'edit', habit: key.h.id } });
  // after a miss: back the next time, or gone again?
  let back = 0, miss = 0;
  H.forEach(h => { const m = M.get(h.id)!.filter(x => x !== null); m.forEach((x, i) => { if (x === 0 && i + 1 < m.length) { miss++; back += m[i + 1]!; } }); });
  if (miss >= 5 && back / miss <= 0.45) out.push({ w: 70, id: 'twice', title: 'One miss turns into two', line: 'The day after a miss is the one that decides. Plan it the same evening, right here.',
    bars: [{ label: 'Back the next time', v: back / miss, text: `${back} of ${miss}`, tone: 'bad' }] });
  else if (miss >= 5 && back / miss >= 0.75) out.push({ w: 30, id: 'back', good: true, title: 'You bounce back fast', line: 'One miss doesn’t stop you. That matters more than a perfect record.', bars: [{ label: 'Back the next time', v: back / miss, text: `${back} of ${miss}`, tone: 'good' }] });
  // left too late in the day
  const late = H.map(h => { const x = [...(h.times || [])].sort((a, b) => a - b); return { h, at: x.length >= 8 ? x[x.length >> 1] : 0, r: span(h, 28, 0) }; }).filter(x => x.at >= 21 * 60 && x.r.due >= 10 && rate(x.r) < 0.75).sort((a, b) => rate(a.r) - rate(b.r))[0];
  if (late) out.push({ w: 65, id: 'late', habit: late.h, title: `${name(late.h)} is left too late`, line: `You usually do it after ${Math.floor(late.at / 60) - 12} PM, and a late habit is easy to skip. Try it two hours earlier.`,
    bars: [{ label: 'Done lately', v: rate(late.r), text: pct(rate(late.r)), tone: bad(rate(late.r), 0.75) }], act: { label: 'Give it a time', do: 'edit', habit: late.h.id } });
  // on its way to running by itself: about 66 days on average (Lally et al., 2010)
  const auto = H.map(h => ({ h, n: votesOf(h), r: span(h, 28, 0) })).filter(x => x.n >= 40 && x.r.due >= 10 && rate(x.r) >= 0.85).sort((a, b) => (a.n >= 66 ? 1 : 0) - (b.n >= 66 ? 1 : 0) || b.n - a.n)[0];
  if (auto) out.push(auto.n < 66
    ? { w: 40, id: 'auto', good: true, habit: auto.h, title: `${name(auto.h)} is almost automatic`, line: 'After about 66 times, most habits start to feel natural. Keep going.', bars: [{ label: 'Times done', v: auto.n / 66, text: `${auto.n} of 66`, tone: 'good' }] }
    : { w: 20, id: 'auto', good: true, habit: auto.h, title: `${name(auto.h)} is part of you now`, line: 'Most habits feel natural after about 66 times. You’re past it, and still going.', bars: [{ label: 'Last 4 weeks', v: rate(auto.r), text: pct(rate(auto.r)), tone: 'good' }] });
  return out.sort((a, b) => b.w - a.w);
}

// ── what it adds up to ──
const UNITS: [RegExp, string, string, number][] = [ // what's written after the number, one, many, times
  [/^pages?\b/, 'page', 'pages', 1], [/^(hours?|hrs?|h)\b/, 'hour', 'hours', 60], [/^(minutes?|mins?|m)\b/, 'minute', 'minutes', 1],
  [/^(km|kms|kilomet(er|re)s?)\b/, 'km', 'km', 1], [/^miles?\b/, 'mile', 'miles', 1], [/^steps?\b/, 'step', 'steps', 1], [/^words?\b/, 'word', 'words', 1],
  [/^push[- ]?ups?\b/, 'push-up', 'push-ups', 1], [/^pull[- ]?ups?\b/, 'pull-up', 'pull-ups', 1], [/^sit[- ]?ups?\b/, 'sit-up', 'sit-ups', 1], [/^squats?\b/, 'squat', 'squats', 1],
  [/^glass(es)?\b/, 'glass', 'glasses', 1], [/^(lit(er|re)s?|l)\b/, 'litre', 'litres', 1], [/^(problems?|questions?)\b/, 'problem', 'problems', 1], [/^chapters?\b/, 'chapter', 'chapters', 1], [/^lessons?\b/, 'lesson', 'lessons', 1]
];
/** The amount in a habit's name: "Read 20 pages" → 20 pages; "Walk 10k steps"; "20-30 min" counts as 20 */
export function amountIn(text: string): { n: number; one: string; many: string } | null {
  const x = text.toLowerCase().replace(/(\d),(\d{3})/g, '$1$2');
  for (const m of x.matchAll(/(\d+(?:\.\d+)?)(k?)(?:\s*(?:-|–|to)\s*\d+(?:\.\d+)?k?)?\s*/g)) {
    const rest = x.slice(m.index! + m[0].length), n = Number(m[1]) * (m[2] ? 1000 : 1), u = UNITS.find(q => q[0].test(rest));
    if (!n) continue;
    if (u) return u[3] === 60 ? { n: n * 60, one: 'minute', many: 'minutes' } : { n, one: u[1], many: u[2] };
    if (m[2] && /^($|\W)/.test(rest)) { if (/\brun|jog/.test(x)) return { n: n / 1000, one: 'km', many: 'km' }; if (/walk|step/.test(x)) return { n, one: 'step', many: 'steps' }; }
  }
  return null;
}
const say = (n: number, one: string, many: string) => {
  if (one === 'minute' && n >= 120) { n /= 60; one = 'hour'; many = 'hours'; }
  const r = n >= 100 ? Math.round(n) : Math.round(n * 10) / 10;
  return `${r.toLocaleString('en')} ${r === 1 ? one : many}`;
};
export type Sum = { h: Habit; total: string; sub: string; year?: string };
/** Everything a habit has come to so far, and what a year at the last four weeks' pace makes. Each
 *  day counts what the habit was called when it was done (it can be raised in the evening: 10 pages, later 20). */
export function sums(s: State, t = today()): Sum[] {
  const steps = improveOf(s).steps;
  return s.habits.map(h => {
    const mine = steps.filter(x => x.habit === h.id), pass = new Set(h.passDays || []), days = h.history.filter(d => !pass.has(d)), now = amountIn(h.name);
    if (days.length < 7) return null;
    const on = (d: string) => { const later = mine.find(x => x.day >= d); return amountIn(later ? later.from : h.name); };
    const amts = days.map(on), same = now && amts.every(a => !a || a.one === now.one), times = days.length;
    const end = days.includes(t) ? t : addDays(t, -1), span = Math.min(28, daysBetween(h.createdAt, end) + 1), lately = days.filter(d => d <= end && daysBetween(d, end) < span).length, yearly = Math.round((lately / span) * 365);
    if (!now || !same) return { h, total: `${times} times`, sub: name(h), year: span >= 14 && yearly > 0 ? `${yearly} in a year` : undefined, k: times };
    const sum = amts.reduce((a, x) => a + (x?.n || 0), 0), y = now.n * yearly, nice = y >= 1000 ? Math.round(y / 100) * 100 : y >= 100 ? Math.round(y / 10) * 10 : y;
    return { h, total: say(sum, now.one, now.many), sub: name(h), year: span >= 14 && yearly > 0 ? `${say(nice, now.one, now.many)} in a year` : undefined, k: times + 1e5 };
  }).filter(x => !!x).sort((a, b) => b!.k - a!.k).map(x => { const { k: _k, ...r } = x!; return r; });
}
