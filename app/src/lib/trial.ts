// The 1% page's one loop: find the habit that struggles most, ask what gets in the way (one tap), change one small
// thing for 7 days, then look at before and after: keep it, or try something else. When nothing struggles, a steady
// habit grows a little instead, tried the same way. Counted from what was done, nothing guessed.
import { addDays, daysBetween, nowDate, today } from './dates';
import { giveReason, improveOf, offerFor, rename, save, MAX_SAME_ALARM, alarmsOn, type Change, type Offer, type Trial, type Why } from './improve';
import { afterHabitsChanged } from './actions';
import { markOf } from './findings';
import { usualOf } from './patterns';
import { scheduleOn } from './schedule';
import { getState, update } from './store';
import { twoFits } from './two';
import type { Habit, State } from './types';

export const DAYS = 7;
const LOOK = 14, WEAK = 0.8, MAX_TRIES = 60;
const clock = (m: number) => `${Math.floor(m / 60) % 12 || 12}${m % 60 ? ':' + String(m % 60).padStart(2, '0') : ''} ${m % 1440 < 720 ? 'AM' : 'PM'}`;
const trials = (s: State) => (improveOf(s).trials || []).filter(x => s.habits.some(h => h.id === x.habit));

// ── counting ──
/** How often a week asks for it */
export const needOf = (h: Habit, day = today()) => { const s = scheduleOn(h, day); return s.kind === 'weekly' ? s.times : s.kind === 'days' ? s.days.length : DAYS; };
const doneIn = (h: Habit, from: string, to: string) => h.history.filter(d => d >= from && d <= to && !(h.passDays || []).includes(d)).length;
/** The two weeks before a day (fewer for a young habit): done, out of how many, and what that is in one week */
export function lately(h: Habit, day = today()) {
  const n = Math.min(LOOK, daysBetween(h.createdAt, day)), need = needOf(h, day), due = Math.round((need * n) / 7), done = n > 0 ? Math.min(due, doneIn(h, addDays(day, -n), addDays(day, -1))) : 0;
  return { n, due, done, week: n ? Math.min(need, Math.round((done * 7) / n)) : 0, rate: due ? done / due : 1 };
}
export const gotOf = (t: Trial, h: Habit) => Math.min(t.need, doneIn(h, t.from, addDays(t.from, DAYS - 1)));
/** Its seven days: done, missed (due and not done), open (today), ahead, or off (not due) */
export function daysOf(t: Trial, h: Habit, now = today()) {
  return Array.from({ length: DAYS }, (_, i) => { const d = addDays(t.from, i), m = markOf(h, d); return { d, k: m === 1 ? 'done' : d > now ? 'ahead' : d === now ? 'open' : m === 0 ? 'missed' : 'off' } as const; });
}

// ── what the page shows now ──
export type Now = { k: 'empty' } | { k: 'wait'; days: number } | { k: 'run'; t: Trial; h: Habit } | { k: 'result'; t: Trial; h: Habit } | { k: 'fix'; h: Habit } | { k: 'grow'; offer: Offer } | { k: 'calm'; more: boolean };
/** The habits that could use help, the one that struggles most first. One that was just sorted out, or put off, gets a rest. */
export function weakest(s: State, t = today()): Habit[] {
  const imp = improveOf(s), rest = new Set(trials(s).filter(x => x.end === 'kept' && daysBetween(x.on || x.from, t) < DAYS).map(x => x.habit));
  return s.habits.filter(h => !rest.has(h.id) && (imp.snooze[h.id] || '') <= t).map(h => ({ h, r: lately(h, t) })).filter(x => x.r.n >= DAYS && x.r.rate < WEAK && x.r.due - x.r.done >= 2)
    .sort((a, b) => a.r.rate - b.r.rate || b.r.due - a.r.due).map(x => x.h);
}
export const running = (s: State) => trials(s).filter(x => !x.end).pop();
export function nowOf(s: State, t = today(), go = false): Now {
  if (!s.habits.length) return { k: 'empty' };
  const r = running(s), h = r && s.habits.find(x => x.id === r.habit);
  if (r && h) { const end = addDays(r.from, DAYS - 1); return t > end || (t === end && h.history.includes(t)) ? { k: 'result', t: r, h } : { k: 'run', t: r, h }; }
  const age = Math.max(...s.habits.map(x => daysBetween(x.createdAt, t))); if (age < DAYS) return { k: 'wait', days: Math.max(0, age) };
  const weak = weakest(s, t)[0], offer = weak ? null : offerFor(s, t);
  if (improveOf(s).checked === t && !go) return { k: 'calm', more: !!weak || !!offer };
  return weak ? { k: 'fix', h: weak } : offer ? { k: 'grow', offer } : { k: 'calm', more: false };
}
/** For Noto's bubble on Today: is there something to look at? Asked at most every three days, a result every day */
export function stepReady(s: State, t = today()): 'result' | 'fix' | 'grow' | undefined {
  const n = nowOf(s, t), ago = daysBetween(improveOf(s).seen || '2020-01-01', t);
  return n.k === 'result' ? (ago >= 1 ? n.k : undefined) : (n.k === 'fix' || n.k === 'grow') && ago >= 3 ? n.k : undefined;
}
export const markSeen = () => { if (improveOf().seen !== today()) save(i => { i.seen = today(); }); };

// ── the changes ──
export type Option = { change: Change; title: string; line: string; at?: number; alarm?: boolean; place?: string };
const ORDER: Record<Why, Change[]> = { tired: ['early', 'small', 'after'], time: ['small', 'after', 'early'], forgot: ['alarm', 'after', 'time'], phone: ['phone', 'small', 'early'], mood: ['small', 'after', 'phone'], life: ['time', 'small', 'alarm'] };
/** When it's mostly done: as it was ticked, else its own time, else the evening */
const usually = (h: Habit) => { const l = [...(h.times || [])].sort((a, b) => a - b), u = usualOf(h); return Math.round((u >= 0 ? u : h.at ?? (l.length ? l[l.length >> 1] : 19 * 60)) / 15) * 15 % 1440; };
/** A daily habit that hardly ever fails, done at a steady time: something to hang this one on */
function anchor(s: State, h: Habit, t: string) {
  return s.habits.filter(x => x.id !== h.id && scheduleOn(x, t).kind === 'daily' && usualOf(x) >= 0).map(x => ({ x, r: lately(x, t) })).filter(q => q.r.n >= DAYS && q.r.rate >= 0.85).sort((a, b) => b.r.rate - a.r.rate || b.x.history.length - a.x.history.length)[0]?.x;
}
/** Three changes that answer what gets in the way, the best first. One that didn't help before isn't offered again for a while. */
export function optionsFor(s: State, h: Habit, why: Why, t = today()): Option[] {
  const u = usually(h), a = anchor(s, h, t), tmr = addDays(t, 1);
  const free = (m: number) => { while (alarmsOn(s, tmr, m, [h.id]) >= MAX_SAME_ALARM && m + 5 < 1440) m += 5; return m; };
  const make: Partial<Record<Change, () => Option | null>> = {
    small: () => twoFits(h.name) ? { change: 'small', title: 'Just 2 minutes', line: 'It still counts. Starting is the hard part.' } : null,
    early: () => { const at = u >= 18 * 60 ? 17 * 60 : u >= 13 * 60 ? 12 * 60 + 30 : 7 * 60; return u - at >= 45 ? { change: 'early', title: `Earlier, at ${clock(at)}`, line: 'Before the day uses up your energy.', at } : null; },
    alarm: () => { const at = free(u); return h.alarm && h.at === at ? null : { change: 'alarm', title: `An alarm at ${clock(at)}`, line: 'So you don’t have to remember.', at, alarm: true }; },
    time: () => h.at === u ? null : { change: 'time', title: `Always at ${clock(u)}`, line: 'A fixed time needs no deciding.', at: u },
    phone: () => ({ change: 'phone', title: 'Phone in another room', line: 'Put it away first, then start.', place: 'phone in another room' }),
    after: () => a ? { change: 'after', title: `Right after ${a.name.trim()}`, line: 'You already do that one. Let it lead.', place: `right after ${a.name.trim()}`, at: Math.round(usualOf(a) / 5) * 5 % 1440 } : null
  };
  const all = [...new Set<Change>([...ORDER[why], 'small', 'after', 'time', 'alarm', 'phone'])].map(c => make[c]!()).filter((x): x is Option => !!x);
  const failed = new Set(trials(s).filter(x => x.habit === h.id && x.end === 'dropped' && (x.got ?? 99) <= x.before && daysBetween(x.on || x.from, t) < MAX_TRIES).map(x => x.change)), fresh = all.filter(x => !failed.has(x.change));
  return (fresh.length ? fresh : all).slice(0, 3);
}
/** What it is now, in words (its time can be changed while it runs) */
export function titleOf(t: Trial, h: Habit) {
  const at = h.at != null ? clock(h.at) : '';
  return t.change === 'small' ? 'Just 2 minutes' : t.change === 'phone' ? 'Phone in another room' : t.change === 'after' ? (t.place || '').replace(/^r/, 'R') : t.change === 'raise' ? t.name || h.name.trim() : !at || t.at == null ? 'A time of its own' : t.change === 'alarm' ? `An alarm at ${at}` : t.change === 'early' ? `Earlier, at ${at}` : `Always at ${at}`;
}

// ── doing it ──
function add(h: Habit, t: Omit<Trial, 'id' | 'from' | 'before' | 'need' | 'habit'>) {
  const d = today(), n = nowDate(), now = n.getHours() * 60 + n.getMinutes(), later = h.history.includes(d) || now >= 20 * 60 || (t.at != null && t.at <= now), from = later ? addDays(d, 1) : d;
  save(i => { i.trials = [...i.trials!.slice(-80).map(x => x.habit === h.id && !x.end ? { ...x, end: 'dropped' as const, on: d } : x), { ...t, id: Date.now(), habit: h.id, from, before: lately(h, d).week, need: needOf(h, from) }]; });
}
export function start(h: Habit, o: Option, why: Why) {
  giveReason(h.id, why);
  add(h, { change: o.change, why, place: o.place, at: o.at, wasAt: h.at, wasAlarm: h.alarm });
  if (o.at != null) update(s => { const x = s.habits.find(q => q.id === h.id); if (x) { x.at = o.at; x.alarm = !!o.alarm; } });
  afterHabitsChanged();
}
/** A steady habit's better version, tried for a week */
export function grow(h: Habit, name: string) { const was = h.name.trim(); rename(h.id, h.name, name, 'raise'); add(h, { change: 'raise', name, was }); }
/** Over: kept, or undone (its time, or its name, as it was before) */
export function finish(t: Trial, keep: boolean) {
  const h = getState().habits.find(x => x.id === t.habit); if (!h) return;
  const got = gotOf(t, h), d = today();
  if (!keep && t.change === 'raise' && t.was && h.name.trim() === t.name) rename(h.id, h.name, t.was, 'back');
  if (!keep && t.at != null) update(s => { const x = s.habits.find(q => q.id === h.id); if (x && x.at === t.at) { if (t.wasAt == null) { delete x.at; delete x.alarm; } else { x.at = t.wasAt; x.alarm = t.wasAlarm; } } });
  save(i => { i.trials = i.trials!.map(x => x.id === t.id ? { ...x, got, end: keep ? 'kept' as const : 'dropped' as const, on: d } : x); i.checked = d; });
  afterHabitsChanged();
}
/** Did it help? A raised habit only has to hold up */
export const verdict = (t: Trial, h: Habit): 'up' | 'same' | 'down' => { const g = gotOf(t, h); return t.change === 'raise' ? (g >= Math.min(t.before, Math.ceil(t.need * 0.7)) ? 'up' : 'down') : g > t.before || g >= t.need ? 'up' : g === t.before ? 'same' : 'down'; };
/** What turned out to work, the latest first: one for each habit and change */
export const worked = (s: State) => trials(s).filter(t => t.end === 'kept' && t.change !== 'raise' && (t.got ?? 0) > t.before).reverse().filter((t, i, l) => l.findIndex(x => x.habit === t.habit) === i);

// ── getting better? ──
export type Week = { done: number; due: number; pct: number };
/** Seven whole days at a time, oldest first, at most `n`: up to today once everything due is done, else up to yesterday */
export function weeksOf(s: State, now = today(), n = 8): Week[] {
  const t = s.habits.some(h => markOf(h, now) === 0) ? addDays(now, -1) : now;
  const first = s.habits.map(h => h.createdAt).sort()[0], out: Week[] = []; if (!first) return out;
  for (let w = 0; w < n; w++) {
    if (addDays(t, -7 * w - 6) < first) break;
    let done = 0, due = 0;
    for (const h of s.habits) for (let k = 0; k < 7; k++) { const d = addDays(t, -7 * w - k), m = markOf(h, d); if (m === null) continue; due++; done += m; }
    if (due < 3) break;
    out.unshift({ done, due, pct: Math.round((100 * done) / due) });
  }
  return out;
}
/** A better version of a habit with a number in its name, about a tenth more: "Read 20 pages" → "Read 22 pages" */
export function little(name: string): string | null {
  const m = name.match(/\d+(?:\.\d+)?/); if (!m || /\d\s*(am|pm|:)|[:.]\d/i.test(name) || /\b(by|before|at|until|under|less|max|no|only)\b/i.test(name)) return null;
  const n = Number(m[0]), k = n >= 100 ? 10 : n >= 50 ? 5 : 1, up = Math.max(n + k, Math.round((n * 1.1) / k) * k);
  if (up > n * 1.25) return null; // (2 hours → 3 isn't a small step)
  return name.slice(0, m.index) + up + name.slice(m.index! + m[0].length);
}
