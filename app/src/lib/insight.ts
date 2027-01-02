// What someone's own days say about them: pure counting, on the phone, over all their habits together. One finding at a
// time reaches the 1% page (lib/trial.ts), the one worth the most habits a week, and each comes with something Noto can
// do about it. A few odd days never become advice: every rule has a floor on how much there must be to go on, and says
// nothing unless the difference is clearly more than luck. Only days a habit was really due can count as missed.
import { clockOf } from './clock';
import { addDays, daysBetween, parseYmd, today, weekOf } from './dates';
import { slipped, type Change } from './improve';
import { usualOf } from './patterns';
import { classify } from './proofDictionary';
import { scheduleOn, weekNeed } from './schedule';
import { twoFits } from './two';
import type { Habit, State } from './types';

export const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const clock = (m: number) => `${Math.floor(m / 60) % 12 || 12}${m % 60 ? ':' + String(m % 60).padStart(2, '0') : ''} ${m % 1440 < 720 ? 'AM' : 'PM'}`;

/** Done and missed on a day (a day it wasn't due and wasn't done is neither) */
export type Mark = 1 | 0 | null;
export const markOf = (h: Habit, d: string): Mark => d < h.createdAt ? null : h.history.includes(d) && !(h.passDays || []).includes(d) ? 1 : slipped(h, d) ? 0 : null;
/** Everything due that day was done (null: nothing was) */
export const fullOn = (s: State, d: string): Mark => { const m = s.habits.map(h => markOf(h, d)); return m.includes(0) ? 0 : m.includes(1) ? 1 : null; };

// ── what each picture shows ──
export type Art =
  | { k: 'towers'; a: number; b: number; la: string; lb: string }        // out of 10, side by side: the good one first
  | { k: 'day'; at: number[]; cut?: number }                            // when it was done, over the day; where it stops happening
  | { k: 'week'; v: (number | null)[]; low: number };                   // Monday to Sunday, 0–1; the one that falls behind
/** What a change is measured by: this habit's times, full days, all habits done, or habits done on one weekday */
export type Metric = 'habit' | 'full' | 'all' | 'day';
export type Do = { change: Change; label: string; metric: Metric; at?: number; wd?: number };
export type Find = { id: string; key: string; h: Habit; title: string; line: string; art: Art; act: Do; gain: number };

// ── counting ──
type Tally = { done: number; due: number };
const rate = (t: Tally) => (t.due ? t.done / t.due : 0);
/** How many standard errors a is above b: 2.6 and more isn't luck */
const sure = (a: Tally, b: Tally) => { const p = (a.done + b.done) / (a.due + b.due), se = Math.sqrt(p * (1 - p) * (1 / a.due + 1 / b.due)); return se > 0 ? (rate(a) - rate(b)) / se : 0; };
/** "9 in 10": never 10 when something was missed, never 0 when something was done */
export const ofTen = (t: Tally) => { const n = Math.round(10 * rate(t)); return n === 10 && t.done < t.due ? 9 : n === 0 && t.done > 0 ? 1 : n; };
const LUCK = 2.6, SPAN = 56;
const few = (n: number) => (n ? `only ${n}` : 'never');

const NO_TIME = /\b(sleep|bed ?time|to bed|wake|fast(ing)?)\b/i;
/** Something you do at a moment of the day (not "No sugar", not "Sleep by 11") */
export const momentary = (h: Habit) => { const p = classify(h.name); return !NO_TIME.test(h.name) && !(p.known && !p.category && /^\W*(no|not|don'?t|do not|never|quit|stop|avoid|less|limit|cut|reduce|skip|without|zero)\b/i.test(h.name)); };
export const perWeek = (h: Habit, day = today()) => { const s = scheduleOn(h, day); return s.kind === 'weekly' ? s.times : s.kind === 'days' ? s.days.length : 7; };
const weekly = (h: Habit, day = today()) => scheduleOn(h, day).kind === 'weekly';
export const ageOf = (s: State, t = today()) => Math.max(0, ...s.habits.map(h => daysBetween(h.createdAt, t)));
const quarter = (m: number) => Math.max(0, Math.floor(m / 15) * 15);

/** Everything there is to say, the most useful first. skip: what's been tried, or put off */
export function insights(s: State, t = today(), skip: (f: Pick<Find, 'key' | 'h' | 'act'>) => boolean = () => false): Find[] {
  const H = s.habits, N = Math.min(SPAN, ageOf(s, t)); if (!H.length || N < 4) return [];
  const D = Array.from({ length: N }, (_, i) => addDays(t, i - N)), W = D.map(d => parseYmd(d).getDay()); // whole days only: today isn't over
  const M = new Map(H.map(h => [h.id, D.map(d => markOf(h, d))])), C = new Map(H.map(h => [h.id, clockOf(h)]));
  const span = (h: Habit, from: number, to = N) => { const x: Tally = { done: 0, due: 0 }; M.get(h.id)!.slice(Math.max(0, from), to).forEach(m => { if (m !== null) { x.due++; x.done += m; } }); return x; };
  const out: Find[] = [], name = (h: Habit) => h.name.trim(), weeks = N / 7;
  const say = (f: Omit<Find, 'key'> & { key?: string }) => { const g = { ...f, key: f.key || `${f.id}:${f.h.id}` }; if (!skip(g)) out.push(g); };
  const others = (h: Habit, i: number) => { const x: Tally = { done: 0, due: 0 }; for (const o of H) if (o !== h && !weekly(o, t)) { const m = M.get(o.id)![i]; if (m !== null) { x.due++; x.done += m; } } return x; };

  // ── the hour after which it doesn't happen any more ── (nearly everyone has one, so it counts for less than what's truly their own)
  for (const h of H) {
    if (weekly(h, t) || !momentary(h) || (h.at != null && h.alarm)) continue;
    const c = C.get(h.id)!, m = M.get(h.id)!, first = D.findIndex(d => c[d] !== undefined); if (first < 0) continue;
    const at: number[] = []; let miss = 0, from = Math.max(first, N - 42);
    for (let i = from; i < N; i++) if (m[i] === 1 && c[D[i]] !== undefined) at.push(c[D[i]]); else if (m[i] === 0) miss++;
    if (at.length < 8 || miss < 6 || at.length / (at.length + miss) < 0.35) continue;
    for (let T = 9 * 60; T <= 20 * 60; T += 60) {
      const late = at.filter(x => x >= T).length, left = late + miss, early = at.length - late;
      if (early < 6 || left < 8 || late / left > 0.2 || early / at.length < 0.8) continue;
      const to = h.at != null ? Math.min(h.at, T - 60) : T - 60; // its own reminder is there already: an alarm is the next step
      say({ id: 'by', h, gain: 0.3 * miss / ((N - from) / 7), title: `After ${clock(T)}, ${name(h)} doesn’t happen`, line: late ? `When it isn’t done by ${clock(T)}, it happens only ${late} ${late === 1 ? 'time' : 'times'} in ${left}.` : `${left} times it wasn’t done by ${clock(T)}. It never got done later.`,
        art: { k: 'day', at, cut: T }, act: h.at != null ? { change: 'alarm', label: `Ring an alarm at ${clock(to)}`, metric: 'habit', at: to } : { change: 'by', label: `Remind me at ${clock(to)}`, metric: 'habit', at: to } });
      break;
    }
  }

  // ── the habit the rest of the day follows ── (the clearest one: habits that go together all look a little like it)
  let lead: { z: number; f: Parameters<typeof say>[0] | null } = { z: 0, f: null };
  const daily = H.filter(h => !weekly(h, t)); // (a times-a-week habit has no days it's missed on)
  if (daily.length > 1 && N >= 14) for (const h of daily) {
    const full = { a: { done: 0, due: 0 }, b: { done: 0, due: 0 } }, each = { a: { done: 0, due: 0 }, b: { done: 0, due: 0 } };
    M.get(h.id)!.forEach((m, i) => { if (m === null) return; const x = others(h, i); if (!x.due) return; const k = m ? 'a' : 'b'; full[k].due++; if (x.done === x.due) full[k].done++; each[k].due += x.due; each[k].done += x.done; });
    if (full.a.due < 6 || full.b.due < 6) continue;
    const byDay = rate(full.a) - rate(full.b) >= 0.3 && sure(full.a, full.b) >= LUCK && rate(full.a) >= 0.5, byHabit = daily.length > 2 && rate(each.a) - rate(each.b) >= 0.25 && sure(full.a, full.b) >= 1.5 && sure(each.a, each.b) >= LUCK + Math.log2(daily.length - 1) * 0.6;
    if (!byDay && !byHabit) continue;
    const x = byDay ? full : each, a = ofTen(x.a), b = ofTen(x.b), z = sure(each.a, each.b); if (a - b < 3 || z <= lead.z) continue;
    // already the first thing done on most days: then it's about never leaving it out
    const c = C.get(h.id)!, seen = D.filter((d, i) => c[d] !== undefined && H.some(o => o !== h && M.get(o.id)![i] === 1 && C.get(o.id)![d] !== undefined)), ahead = seen.filter(d => H.every(o => o === h || (C.get(o.id)![d] ?? 1e4) >= c[d])).length;
    const leads = seen.length >= 6 && ahead / seen.length >= 0.75, u = usualOf(h);
    if (leads && (h.at != null || u < 0 || !momentary(h))) { lead = { z, f: null }; continue; } // (it has its time and comes first already: nothing left to do)
    lead = { z, f: { id: 'key', h, gain: 0.8 * (full.b.due / (full.a.due + full.b.due)) * 7 * (rate(each.a) - rate(each.b)) * (each.a.due + each.b.due) / (full.a.due + full.b.due), title: `${name(h)} decides your day`,
      line: byDay ? `With it, you finish the rest ${a} days in 10. Without it, ${few(b)}.` : `With it, you do ${a} in 10 of your other habits. Without it, ${few(b)}.`,
      art: { k: 'towers', a, b, la: 'Done', lb: 'Skipped' }, act: leads ? { change: 'time', label: `Remind me at ${clock(quarter(u))}`, metric: 'full', at: quarter(u) } : { change: 'first', label: 'Put it first', metric: 'full' } } };
  }
  if (lead.f) say(lead.f);

  // ── hardly any of it happens: one first ──
  if (daily.length > 2 && N >= 14) {
    const r = daily.map(h => ({ h, x: span(h, N - 14) })).filter(q => q.x.due >= 4), sum = r.reduce((a, q) => ({ done: a.done + q.x.done, due: a.due + q.x.due }), { done: 0, due: 0 }), best = [...r].sort((a, b) => rate(b.x) - rate(a.x) || b.h.history.length - a.h.history.length)[0];
    if (r.length > 2 && rate(sum) <= 0.35 && best.x.done >= 1) { const rest = { done: sum.done - best.x.done, due: sum.due - best.x.due };
      say({ id: 'one', key: 'one', h: best.h, gain: 5, title: `Start with just ${name(best.h)}`, line: `You did ${sum.done} of ${sum.due} in two weeks. This is the one you do most, so let it lead.`, art: { k: 'towers', a: ofTen(best.x), b: ofTen(rest), la: 'This one', lb: 'The rest' }, act: { change: 'first', label: 'Put it first', metric: 'habit' } }); }
  }

  // ── starting early ── (only days that began with the same habit: when the morning one is skipped, a day both starts late and can't be full)
  if (N >= 21 && daily.length > 1) {
    const start = D.map((d, i) => { const l = daily.filter(h => M.get(h.id)![i] === 1); if (!l.length || l.some(h => C.get(h.id)![d] === undefined)) return null; const h = l.reduce((a, b) => (C.get(b.id)![d] < C.get(a.id)![d] ? b : a)), x = others(h, i); return x.due ? { h, m: C.get(h.id)![d], full: +(x.done === x.due) } : null; }).filter(x => !!x);
    const c: Record<string, number> = {}; for (const x of start) c[x!.h.id] = (c[x!.h.id] || 0) + 1;
    const h = daily.filter(x => c[x.id]).sort((x, y) => c[y.id] - c[x.id])[0]; let best: { T: number; a: Tally; b: Tally; z: number } | undefined;
    if (h && momentary(h)) for (let T = 8 * 60; T <= 15 * 60; T += 60) {
      const a = { done: 0, due: 0 }, b = { done: 0, due: 0 }; for (const x of start) if (x!.h === h) { const k = x!.m < T ? a : b; k.due++; k.done += x!.full; }
      const z = a.due >= 7 && b.due >= 7 ? sure(a, b) : 0; if (rate(a) - rate(b) >= 0.35 && z >= LUCK + 0.3 && (!best || z > best.z)) best = { T, a, b, z };
    }
    if (best) {
      const a = ofTen(best.a), b = ofTen(best.b), at = best.T - 60;
      if ((h.at == null || h.at > at) && a - b >= 3) say({ id: 'start', h, gain: 0.5 * (best.b.due / (best.a.due + best.b.due)) * 7 * (rate(best.a) - rate(best.b)) * 1.5, title: `Your day is won before ${clock(best.T)}`, line: `Start ${name(h)} by then, and you finish the rest ${a} days in 10. Start later, ${few(b)}.`,
        art: { k: 'towers', a, b, la: `Before ${clock(best.T)}`, lb: 'Later' }, act: { change: 'by', label: `Remind me at ${clock(at)}`, metric: 'full', at } });
    }
  }

  // ── the weekday it falls apart (each habit against its own other days) ──
  if (N >= 34) {
    const L = H.filter(h => !weekly(h, t)), per = DAY.map((_, w) => {
      const x: Tally = { done: 0, due: 0 }; let want = 0, v = 0; const days = new Set<string>();
      for (const h of L) { const m = M.get(h.id)!, o: Tally = { done: 0, due: 0 }, mine: Tally = { done: 0, due: 0 }; m.forEach((q, i) => { if (q === null) return; const k = W[i] === w ? mine : o; k.due++; k.done += q; if (k === mine) days.add(D[i]); }); if (!mine.due || o.due < 6) continue; x.due += mine.due; x.done += mine.done; want += rate(o) * mine.due; v += rate(o) * (1 - rate(o)) * mine.due; }
      return { w, x, want, v, n: days.size };
    });
    // habits rise and fall together, so a day is one sample, however many habits it has
    const all = new Map(L.map(h => [h.id, rate(span(h, 0))])), off = D.map((_, i) => { let n = 0, x = 0; for (const h of L) { const m = M.get(h.id)![i]; if (m !== null) { n++; x += m - all.get(h.id)!; } } return n ? x / n : null; });
    const clear = (w: number) => { const a = off.filter((x, i) => x !== null && W[i] === w) as number[], b = off.filter((x, i) => x !== null && W[i] !== w) as number[], mean = (l: number[]) => l.reduce((p, q) => p + q, 0) / l.length, mb = mean(b), sd = Math.max(0.2, Math.sqrt(mean(b.map(x => (x - mb) ** 2)))); return (mb - mean(a)) / (sd / Math.sqrt(a.length)) >= LUCK + 0.8; };
    const low = per.filter(q => q.n >= 5 && q.x.due >= 5 && q.want / q.x.due - rate(q.x) >= 0.35 && (q.want - q.x.done) / Math.sqrt(Math.max(q.v, 0.35)) >= LUCK + 0.9 && clear(q.w)).sort((a, b) => (b.want - b.x.done) / b.n - (a.want - a.x.done) / a.n)[0];
    if (low) {
      const miss = L.map(h => ({ h, n: M.get(h.id)!.filter((m, i) => m === 0 && W[i] === low.w).length })).sort((a, b) => b.n - a.n), easy = miss.find(x => x.n > 0 && twoFits(x.h.name));
      const missed = ofTen({ done: low.x.due - low.x.done, due: low.x.due }), usually = ofTen({ done: low.x.due - low.want, due: low.x.due });
      if (easy) say({ id: 'day', key: `day:${low.w}`, h: easy.h, gain: 0.8 * (low.want - low.x.done) / low.n, title: `${DAY[low.w]}s break your week`, line: `You miss ${missed} in 10 habits on ${DAY[low.w]}s. On other days, ${usually ? `just ${usually}` : 'almost none'}.`,
        art: { k: 'week', v: [1, 2, 3, 4, 5, 6, 0].map(w => (per[w].x.due ? rate(per[w].x) : null)), low: (low.w + 6) % 7 }, act: { change: 'day', label: `Make ${DAY[low.w]}s easier`, metric: 'day', wd: low.w } });
    }
  }

  // ── a few times a week: left until it's too late ──
  for (const h of H) {
    if (!weekly(h, t)) continue;
    const a: Tally = { done: 0, due: 0 }, b: Tally = { done: 0, due: 0 }; let short = 0;
    for (let w = addDays(weekOf(t), -7), i = 0; i < 10 && w >= h.createdAt && weekly(h, w); i++, w = addDays(w, -7)) {
      const done = h.history.filter(d => d >= w && d <= addDays(w, 6)).length, need = weekNeed(h, w), k = h.history.some(d => d >= w && d <= addDays(w, 1)) ? a : b;
      k.due++; if (done >= need) k.done++; else short += need - done;
    }
    if (a.due < 3 || b.due < 3 || rate(a) - rate(b) < 0.5 || sure(a, b) < 1.9) continue;
    const u = usualOf(h), at = h.at ?? (u >= 0 ? quarter(u) : 17 * 60);
    say({ id: 'week', h, gain: 0.8 * short / (a.due + b.due), title: `${name(h)} needs an early start`, line: `Start by Tuesday, and you reach ${perWeek(h, t)} a week ${a.done} times in ${a.due}. Start later, ${b.done ? `only ${b.done} in ${b.due}` : 'never'}.`,
      art: { k: 'towers', a: ofTen(a), b: ofTen(b), la: 'By Tuesday', lb: 'Later' }, act: { change: 'week', label: 'Remind me on Mondays', metric: 'habit', at } });
  }

  // ── one miss turns into two (each habit against its own usual) ──
  if (N >= 14) {
    let back = 0, n = 0, want = 0, v = 0; const miss: Record<string, number> = {};
    for (const h of H) { if (weekly(h, t)) continue; const m = M.get(h.id)!.filter(x => x !== null), r = span(h, 0), p = rate(r); if (r.due < 10) continue; m.forEach((x, i) => { if (x === 0 && i + 1 < m.length) { n++; back += m[i + 1]!; want += p; v += p * (1 - p); miss[h.id] = (miss[h.id] || 0) + 1; } }); }
    if (n >= 8 && want / n - back / n >= 0.25 && (want - back) / Math.sqrt(Math.max(v, 0.5)) >= LUCK) {
      const h = H.filter(x => miss[x.id] && twoFits(x.name)).sort((x, y) => miss[y.id] - miss[x.id])[0], a = ofTen({ done: want, due: n }), b = ofTen({ done: back, due: n });
      if (h && a - b >= 2) say({ id: 'back', key: 'back', h, gain: 0.7 * (want - back) / weeks, title: 'One miss turns into two', line: `The day after a miss, you come back ${b ? `${b} times in 10` : 'almost never'}. Normally you do ${a} in 10.`,
        art: { k: 'towers', a, b, la: 'Any day', lb: 'After a miss' }, act: { change: 'back', label: 'Help me come back', metric: 'all' } });
    }
  }

  // ── the others dropped when a new one came in ──
  for (const h of H) {
    const k = D.indexOf(h.createdAt); if (k < 10 || k > N - 10 || !twoFits(h.name)) continue;
    const a: Tally = { done: 0, due: 0 }, b: Tally = { done: 0, due: 0 }; let n = 0;
    for (const o of H) if (o !== h && o.createdAt < h.createdAt) { n++; const x = span(o, k - 21, k), y = span(o, k, k + 21); a.due += x.due; a.done += x.done; b.due += y.due; b.done += y.done; }
    if (!n || a.due < 14 || b.due < 14 || rate(a) - rate(b) < 0.25 || sure(a, b) < LUCK + 0.3 || ofTen(a) - ofTen(b) < 2) continue;
    say({ id: 'load', h, gain: 0.6 * (rate(a) - rate(b)) * b.due / (Math.min(21, N - k) / 7), title: `Since ${name(h)}, the rest slips`, line: `Before it, you did ${ofTen(a)} in 10 of your other habits. Now ${ofTen(b)}.`,
      art: { k: 'towers', a: ofTen(a), b: ofTen(b), la: 'Before', lb: 'Since' }, act: { change: 'small', label: 'Keep it to 2 minutes', metric: 'all' } });
  }

  // ── a habit that used to hold, and is going ──
  for (const h of H) {
    if (weekly(h, t)) continue;
    const now = span(h, N - 14), was = span(h, N - 42, N - 14), need = perWeek(h, t); if (now.due < 6 || was.due < 10 || rate(was) < 0.65 || rate(was) - rate(now) < 0.35 || sure(was, now) < LUCK) continue;
    const a = Math.round(rate(was) * need), b = Math.round(rate(now) * need), u = usualOf(h); if (a - b < 2) continue;
    const act: Do | null = twoFits(h.name) ? { change: 'small', label: 'Restart with 2 minutes', metric: 'habit' } : h.at == null && u >= 0 && momentary(h) ? { change: 'time', label: `Remind me at ${clock(quarter(u))}`, metric: 'habit', at: quarter(u) } : null;
    if (act) say({ id: 'slip', h, gain: 0.6 * (a - b), title: `${name(h)} is fading`, line: `It was ${a} days a week. The last two weeks, ${b}.`, art: { k: 'towers', a: ofTen(was), b: ofTen(now), la: 'Before', lb: 'Now' }, act });
  }

  // ── the first weeks: a time of its own, found in the ticks ──
  if (!out.length && N < 21) for (const h of H) {
    const u = usualOf(h), r = span(h, N - 14); if (u < 0 || h.at != null || weekly(h, t) || !momentary(h) || r.due - r.done < 1) continue;
    const at = Object.values(C.get(h.id)!); if (at.length < 4) continue;
    say({ id: 'usual', h, gain: 0.01 * (r.due - r.done), title: `${name(h)} happens around ${clock(Math.round(u / 30) * 30)}`, line: 'That’s your own time. A nudge just before it makes it harder to miss.', art: { k: 'day', at }, act: { change: 'time', label: `Remind me at ${clock(quarter(u - 15))}`, metric: 'habit', at: quarter(u - 15) } });
  }
  return out.sort((a, b) => b.gain - a.gain);
}
