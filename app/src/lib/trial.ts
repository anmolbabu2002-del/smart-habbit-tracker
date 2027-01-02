// The 1% page's one loop: the one thing your days say about you that's worth the most (lib/insight.ts) → one tap, and
// Noto changes it → a week later, before and after: keep it, or undo it. In the first days it helps pick a time
// instead; when nothing needs changing a steady habit grows a little; and with nothing to say it shows what you've built.
import { addDays, daysBetween, nowDate, parseYmd, today } from './dates';
import { improveOf, offerFor, rename, save, MAX_SAME_ALARM, alarmsOn, type Offer, type Trial } from './improve';
import { afterHabitsChanged } from './actions';
import { ageOf, clock, DAY, fullOn, insights, markOf, momentary, perWeek, type Find, type Metric } from './insight';
import { usualOf } from './patterns';
import { scheduleOn } from './schedule';
import { getState, update } from './store';
import type { Habit, State } from './types';

export const DAYS = 7, FIRST = 14; // FIRST: days before there's something to compare
const LOOK = 28, TRIED = 60, LATER = 21, MONTH = 35;
const trials = (s: State) => (improveOf(s).trials || []).filter(x => s.habits.some(h => h.id === x.habit));
const lenOf = (t: Trial) => t.len || DAYS, endOf = (t: Trial) => addDays(t.from, lenOf(t) - 1);

// ── measuring ──
/** What came of `days`: done, out of what was due. A times-a-week habit: out of its times */
function measure(s: State, h: Habit, metric: Metric, days: string[], wd?: number) {
  let done = 0, due = 0;
  if (metric === 'habit') { done = days.filter(d => markOf(h, d) === 1).length; due = scheduleOn(h, days[0]).kind === 'weekly' ? Math.round(perWeek(h, days[0]) * days.length / 7) : days.filter(d => markOf(h, d) !== null).length; return { done: Math.min(done, due), due }; }
  for (const d of days) {
    if (metric === 'full') { const f = fullOn(s, d); if (f !== null) { due++; done += f; } continue; }
    if (metric === 'day' && parseYmd(d).getDay() !== wd) continue;
    for (const x of s.habits) { const m = markOf(x, d); if (m !== null) { due++; done += m; } }
  }
  return { done, due };
}
const range = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));
/** Before it began, sized to the same number of days */
function baseline(s: State, h: Habit, metric: Metric, from: string, len: number, wd?: number) {
  const n = Math.min(metric === 'day' ? 56 : LOOK, daysBetween(metric === 'habit' ? h.createdAt : addDays(today(), -ageOf(s)), today())), b = n > 0 ? measure(s, h, metric, range(addDays(today(), -n), n), wd) : { done: 0, due: 0 };
  const need = metric === 'habit' ? Math.round(perWeek(h, from) * len / 7) : Math.max(1, Math.round(b.due * len / Math.max(1, n)));
  return { need, before: b.due ? Math.min(need, Math.round(need * b.done / b.due)) : 0 };
}
export const gotOf = (t: Trial, h: Habit, s: State = getState()) => { const m = measure(s, h, t.metric || 'habit', range(t.from, lenOf(t)), t.wd); return Math.min(t.need, t.metric && t.metric !== 'habit' && m.due ? Math.round(t.need * m.done / m.due) : m.done); };
/** Its days: done, missed (due and not done), open (today), ahead, or off (not due). One weekday: only those */
export function daysOf(t: Trial, h: Habit, now = today(), s: State = getState()) {
  return range(t.from, lenOf(t)).filter(d => t.wd == null || parseYmd(d).getDay() === t.wd).map(d => { const m = !t.metric || t.metric === 'habit' ? markOf(h, d) : fullOn(s, d); return { d, k: d > now ? 'ahead' : m === 1 ? 'done' : d === now ? 'open' : m === 0 ? 'missed' : 'off' } as const; });
}

// ── what the page shows now ──
export type Now = { k: 'empty' } | { k: 'run'; t: Trial; h: Habit } | { k: 'result'; t: Trial; h: Habit } | { k: 'when'; h: Habit } | { k: 'find'; f: Find } | { k: 'grow'; offer: Offer } | { k: 'built'; day?: number };
export const running = (s: State) => trials(s).filter(x => !x.end).pop();
/** A reminder time was offered in the last month: not the same for one habit after the other */
const timely = (s: State, t: string) => Object.entries(improveOf(s).snooze).some(([k, d]) => /^f:(by|usual):/.test(k) && addDays(d, MONTH - LATER) > t) || trials(s).some(x => /^(by|usual):/.test(x.key || '') && daysBetween(x.from, t) < MONTH);
/** Tried and didn't help (rested), still in force, or put off for now */
const skipIn = (s: State, t: string) => (f: Pick<Find, 'key' | 'h' | 'act'>) => (improveOf(s).snooze['f:' + f.key] || '') > t || /^(by|usual):/.test(f.key) && timely(s, t)
  || trials(s).some(x => (x.key === f.key || x.change === f.act.change && x.change !== 'small' && f.act.metric !== 'day' && x.habit === f.h.id) && (x.end === 'kept' ? x.change !== 'small' : daysBetween(x.on || x.from, t) < TRIED) || x.change === 'first' && f.act.change === 'first' && x.end === 'kept');
/** In the first two weeks: a habit that could use a time of its own. Asked about one habit, then not again for days */
function timeless(s: State, t: string) {
  if (ageOf(s, t) >= FIRST || (improveOf(s).snooze.__when || '') > t) return;
  return s.habits.find(h => h.at == null && momentary(h) && usualOf(h) < 0);
}
let memo: { s: State; t: string; r: Now } | null = null;
export function nowOf(s: State, t = today()): Now { if (memo?.s === s && memo.t === t) return memo.r; const r = find(s, t); memo = { s, t, r }; return r; }
function find(s: State, t: string): Now {
  if (!s.habits.length) return { k: 'empty' };
  const r = running(s), h = r && s.habits.find(x => x.id === r.habit), age = ageOf(s, t), built: Now = { k: 'built', day: age < FIRST ? age + 1 : undefined };
  if (r && h) return t > endOf(r) || (t === endOf(r) && fullOn(s, t) === 1) ? { k: 'result', t: r, h } : { k: 'run', t: r, h };
  if (improveOf(s).checked === t) return built;
  const w = timeless(s, t); if (w) return { k: 'when', h: w };
  const f = insights(s, t, skipIn(s, t))[0]; if (f) return { k: 'find', f };
  const offer = offerFor(s, t); return offer ? { k: 'grow', offer } : built;
}
/** For Noto's bubble on Today: is there something to look at? Asked at most every three days, a result every day */
export function stepReady(s: State, t = today()): 'result' | 'find' | 'grow' | undefined {
  const ago = daysBetween(improveOf(s).seen || '2020-01-01', t); if (ago < 1) return;
  const n = nowOf(s, t); return n.k === 'result' ? n.k : (n.k === 'find' || n.k === 'grow') && ago >= 3 ? n.k : undefined;
}
export const markSeen = () => { if (improveOf().seen !== today()) save(i => { i.seen = today(); }); };
export const findLater = (f: Find) => save(i => { i.snooze['f:' + f.key] = addDays(today(), LATER); i.checked = today(); });
/** The time was picked (or not now). Asked once, about one habit: the others show their own time as they're done */
export const whenAsked = () => save(i => { i.snooze.__when = addDays(today(), FIRST + 1); i.checked = today(); });

// ── in words ──
/** What it is now (its time can be changed while it runs) */
export function titleOf(t: Trial, h: Habit) {
  const at = h.at != null ? clock(h.at) : '', n = h.name.trim();
  switch (t.change) {
    case 'small': return '2 minutes is enough'; case 'first': return `${n} first`; case 'day': return `Easy ${DAY[t.wd ?? 0]}s`; case 'week': return 'Start the week early'; case 'back': return 'Back after a miss';
    case 'phone': return 'Phone in another room'; case 'after': return (t.place || '').replace(/^r/, 'R'); case 'raise': return t.name || n;
    default: return !at || t.at == null ? 'A time of its own' : t.change === 'alarm' ? `An alarm at ${at}` : `A reminder at ${at}`;
  }
}
const unit = (t: Trial, n: number) => t.metric === 'full' ? `full ${n === 1 ? 'day' : 'days'} a week` : t.metric === 'all' ? `${n === 1 ? 'habit' : 'habits'} a week` : t.metric === 'day' ? `${n === 1 ? 'habit' : 'habits'} on ${Math.round(lenOf(t) / 7)} ${DAY[t.wd ?? 0]}s` : t.need === 7 ? `${n === 1 ? 'day' : 'days'} a week` : `${n === 1 ? 'time' : 'times'} a week`;
/** "2 more full days a week" */
export const gainOf = (t: Trial, got: number) => { const n = got - t.before; return `${n} more ${unit(t, n)}`; };
export const unitOf = (t: Trial) => unit(t, 2);

// ── doing it ──
function add(h: Habit, t: Omit<Trial, 'id' | 'from' | 'before' | 'need' | 'habit'>) {
  const s = getState(), d = today(), n = nowDate(), now = n.getHours() * 60 + n.getMinutes(), metric = t.metric || 'habit', len = t.len || DAYS;
  // from today while it can still change today, else from tomorrow; an early start to the week, from Monday
  const later = metric !== 'day' && (fullOn(s, d) === 1 || h.history.includes(d) || now >= 20 * 60 || (t.at != null && t.at <= now)); let from = later ? addDays(d, 1) : d;
  if (t.change === 'week') while (parseYmd(from).getDay() !== 1) from = addDays(from, 1);
  const b = baseline(s, h, metric, from, len, t.wd);
  save(i => { i.trials = [...i.trials!.slice(-80).map(x => !x.end ? { ...x, end: 'dropped' as const, on: d } : x), { ...t, id: Date.now(), habit: h.id, from, before: b.before, need: b.need }]; });
}
/** The minute, or the next one free when two habits already ring then */
const free = (s: State, h: Habit, m: number) => { const tmr = addDays(today(), 1); while (alarmsOn(s, tmr, m, [h.id]) >= MAX_SAME_ALARM && m + 5 < 1440) m += 5; return m; };
export function start({ h, act, key }: Find) {
  const ring = act.change === 'alarm', at = act.at == null ? undefined : ring ? free(getState(), h, act.at) : act.at;
  add(h, { change: act.change, metric: act.metric, key, wd: act.wd, len: act.metric === 'day' ? 21 : undefined, at, wasAt: h.at, wasAlarm: h.alarm, place: act.change === 'first' ? 'first today' : undefined });
  if (at != null && act.change !== 'week') update(s => { const x = s.habits.find(q => q.id === h.id); if (x) { x.at = at; x.alarm = ring; } });
  afterHabitsChanged();
}
/** A steady habit's better version, tried for a week */
export function grow(h: Habit, name: string) { const was = h.name.trim(); rename(h.id, h.name, name, 'raise'); add(h, { change: 'raise', name, was }); }
/** Over: kept, or undone (its time, or its name, as it was before) */
export function finish(t: Trial, keep: boolean) {
  const h = getState().habits.find(x => x.id === t.habit); if (!h) return;
  const got = gotOf(t, h), d = today();
  if (!keep && t.change === 'raise' && t.was && h.name.trim() === t.name) rename(h.id, h.name, t.was, 'back');
  if (!keep && t.at != null && t.change !== 'week') update(s => { const x = s.habits.find(q => q.id === h.id); if (x && x.at === t.at) { if (t.wasAt == null) { delete x.at; delete x.alarm; } else { x.at = t.wasAt; x.alarm = t.wasAlarm; } } });
  save(i => { i.trials = i.trials!.map(x => x.id === t.id ? { ...x, got, end: keep ? 'kept' as const : 'dropped' as const, on: d } : x); i.checked = d; });
  afterHabitsChanged();
}
/** Did it help? A raised habit only has to hold up */
export const verdict = (t: Trial, h: Habit): 'up' | 'same' | 'down' => { const g = gotOf(t, h); return t.change === 'raise' ? (g >= Math.min(t.before, Math.ceil(t.need * 0.7)) ? 'up' : 'down') : g > t.before || g >= t.need ? 'up' : g === t.before ? 'same' : 'down'; };
/** What turned out to work, the latest first: one for each habit and change */
export const worked = (s: State) => trials(s).filter(t => t.end === 'kept' && t.change !== 'raise' && (t.got ?? 0) > t.before).reverse().filter((t, i, l) => l.findIndex(x => x.habit === t.habit && x.change === t.change) === i);

/** A better version of a habit with a number in its name, about a tenth more: "Read 20 pages" → "Read 22 pages" */
export function little(name: string): string | null {
  const m = name.match(/\d+(?:\.\d+)?/); if (!m || /\d\s*(am|pm|:)|[:.]\d/i.test(name) || /\b(by|before|at|until|under|less|max|no|only)\b/i.test(name)) return null;
  const n = Number(m[0]), k = n >= 100 ? 10 : n >= 50 ? 5 : 1, up = Math.max(n + k, Math.round((n * 1.1) / k) * k);
  if (up > n * 1.25) return null; // (2 hours → 3 isn't a small step)
  return name.slice(0, m.index) + up + name.slice(m.index! + m[0].length);
}
