// The climb: every day of habits takes you up a mountain, by the same rules as the streak.
//   - A day the streak counts is always 50 m, whatever is on the list: one habit or eight,
//     every day, some days or a few times a week. A day off climbs nothing, and costs nothing.
//   - A day that wasn't finished keeps the part that was done, but never all 50 m.
//   - What can't grow a streak can't climb either: a habit made up today while a streak is going, anything
//     done after a Cryo opened the apps, a due habit deleted instead of done.
//   - You never fall: a day that's over is written down and stays, even if a habit is deleted later.
import type { GardenPast, Habit, State } from './types';
import { addDays, today } from './dates';
import { isRequired } from './schedule';
import { cryoUnlocked, dayMark, frozenDays, streakBefore } from './streak';

export const DAY_M = 50;
export type Climb = {
  log: Record<string, [done: number, of: number]>; // days with something done, up to `upTo`
  upTo: string;            // days up to this one are written down
  hit: number[];           // peaks already celebrated
  v?: 2;                   // knows the peaks of the mountain pictures
  seen?: [day: string, done: number, metres?: number]; // the last climb that was shown: of which day, and how much of it
  held?: [day: string, done: number]; // a Cryo opened the apps that day: this much was done before it
};

// ── the mountains, one after the other (art: src/climb/art) ──
export type Peak = { m: number; name: string; art: string; note?: string };
const nth = (n: number) => n + (n === 3 ? 'rd' : 'th');
export const PEAKS: Peak[] = [
  { m: 396, name: 'Sugarloaf Mountain', art: 'sugarloaf' },
  { m: 1085, name: 'Table Mountain', art: 'table' },
  { m: 1345, name: 'Ben Nevis', art: 'nevis' },
  { m: 2228, name: 'Mount Kosciuszko', art: 'kosciuszko' },
  { m: 2918, name: 'Mount Olympus', art: 'olympus' },
  { m: 3776, name: 'Mount Fuji', art: 'fuji' },
  { m: 4806, name: 'Mont Blanc', art: 'blanc' },
  { m: 5895, name: 'Kilimanjaro', art: 'kilimanjaro' },
  { m: 6961, name: 'Aconcagua', art: 'aconcagua' },
  { m: 8091, name: 'Annapurna', art: 'annapurna' },
  { m: 8611, name: 'K2', art: 'k2' },
  { m: 8849, name: 'Mount Everest', art: 'everest' },
  { m: 10205, name: 'Mauna Kea', art: 'maunakea', note: 'from the sea floor' },
  { m: 14058, name: 'Pavonis Mons', art: 'pavonis', note: 'on Mars' },
  { m: 18225, name: 'Ascraeus Mons', art: 'ascraeus', note: 'on Mars' },
  { m: 21900, name: 'Olympus Mons', art: 'mons', note: 'on Mars' },
  // nothing higher is known: from here it's Everest again and again
  ...Array.from({ length: 10 }, (_, i) => ({ m: 8849 * (i + 3), name: 'Mount Everest', art: 'everest', note: `for the ${nth(i + 3)} time` }))
];
const OLD = [1345, 2228, 2918, 3776, 4806, 5895, 6961, 8611, 8849, 21900]; // there before the pictures, so already celebrated or due

// ── days ──
type Kept = Habit | GardenPast;
const began = (h: Kept) => [h.createdAt, ...h.history].sort()[0];
/** What a day was worth: how much of it was done. All of it only if the streak counts the day. */
export function dayOf(s: State, day: string, habits: Kept[] = [...s.habits, ...(s.gardenPast || []).filter(h => h.until >= day && h.history.includes(day))]): [number, number] { // (done and then deleted: it was still done)
  const frozen = frozenDays(s), earned = s.perfectDays.includes(day);
  let done = 0, of = 0, fresh = 0, going: boolean | undefined; // fresh: made today, due and not done yet
  const streak = () => going ??= streakBefore(s, day) > 0;
  for (const h of habits) {
    const isNew = h.createdAt === day && !earned;
    if (h.history.includes(day) && !h.passDays?.includes(day)) { if (!isNew || !streak()) { done++; of++; } } // (one that wasn't due but was done anyway counts too)
    else if (began(h) <= day && isRequired(h as Habit, day, frozen)) { if (isNew) fresh++; else of++; }
  }
  if (earned && done) return [done, done]; // stays earned, also when a habit is added after it
  if (fresh && !streak()) of += fresh; // starting out: new ones are part of the day from the first minute
  const held = s.climb?.held; if (held?.[0] === day) done = Math.min(done, held[1]);
  if (done && done >= of) of = done + 1; // looks done, but the streak doesn't count it (yet): close, not all of it
  return [done, of];
}
export const metres = ([done, of]: [number, number]) => of ? Math.round(DAY_M * done / of) : 0;

/** Every habit there was on a day that's over, the deleted ones too */
const on = (s: State, d: string): Kept[] => [...(s.gardenPast || []).filter(h => h.until > d || h.history.includes(d)), ...s.habits];

/** Write down the days that are over (changes the draft). The first time: every day there is. */
export function settleClimb(s: State, now = today()) {
  const last = addDays(now, -1), first = !s.climb;
  if (s.climb && s.climb.v !== 2) { const m = heightOf(s, last), c = s.climb; c.hit.push(...PEAKS.filter(p => p.m <= m && !OLD.includes(p.m) && !c.hit.includes(p.m)).map(p => p.m)); c.v = 2; } // new mountains far below: no late party
  if (!s.climb || s.climb.upTo < last) writeDown(s, now, last, first);
  const c = s.climb!; if (!c.seen) { const r = c.log[last] ?? [0, 1]; c.seen = [last, r[0], metres(r)]; } // from here on it's known what was watched
}
function writeDown(s: State, now: string, last: string, first: boolean) {
  const all: Kept[] = [...(s.gardenPast || []), ...s.habits];
  const start = first ? all.map(began).sort()[0] ?? now : addDays(s.climb!.upTo, 1);
  const c: Climb = s.climb ??= { log: {}, upTo: last, hit: [], v: 2 };
  for (let d = start; d <= last; d = addDays(d, 1)) { const r = dayOf(s, d, on(s, d)); if (r[0]) c.log[d] = r; }
  c.upTo = last;
  if (first) { const m = heightOf(s, last); c.hit = PEAKS.filter(p => p.m <= m).map(p => p.m); } // climbed before there was a climb: no shower of parties
}

/** How high at the end of a day (today: so far) */
export function heightOf(s: State, day = today()): number {
  const c = s.climb;
  let m = 0;
  if (c) for (const d in c.log) if (d <= day) m += metres(c.log[d]);
  if (c) for (let d = addDays(c.upTo, 1), now = today(); d <= day && d < now; d = addDays(d, 1)) if (!c.log[d]) m += metres(dayOf(s, d, on(s, d))); // over, but not written down yet (just after midnight)
  if (day >= today() && !c?.log[today()]) m += metres(dayOf(s, today()));
  return m;
}

// ── what the picture needs ──
/** mark: a day that can't climb on ('cryo': the apps were opened with one; 'wait': from tomorrow) */
export type Today = { day: string; done: number; of: number; start: number; now: number; mark: '' | 'cryo' | 'wait' };
export function climbToday(s: State, now = today()): Today {
  const [done, of] = dayOf(s, now), start = heightOf(s, addDays(now, -1));
  return { day: now, done, of, start, now: start + metres([done, of]), mark: cryoUnlocked(s, now) ? 'cryo' : dayMark(s, now, now) === 'skip' ? 'wait' : '' };
}
/** The mountain you're on, and the height it begins at (the last one's top). A peak just reached stays until it's celebrated. */
export function goalOf(s: State, m = heightOf(s)): { peak: Peak; base: number } {
  let i = PEAKS.findIndex(p => p.m > m || !s.climb?.hit.includes(p.m)); if (i < 0) i = PEAKS.length - 1;
  return { peak: PEAKS[i], base: PEAKS[i - 1]?.m ?? 0 };
}
/** The day you were first this high (0 m: the day it all began), or null */
export function dayAt(s: State, m: number): string | null {
  let h = 0;
  for (const d of Object.keys(s.climb?.log || {}).sort()) { h += metres(s.climb!.log[d]); if (h >= m && h) return d; }
  return heightOf(s) >= m ? today() : null;
}
/** The mountains you stood on, the newest first (one just reached comes in once it's celebrated) */
export type Conquered = { peak: Peak; day: string };
export function conquered(s: State): Conquered[] {
  const m = heightOf(s);
  return PEAKS.filter(p => p.m <= m && s.climb?.hit.includes(p.m)).map(peak => ({ peak, day: dayAt(s, peak.m)! })).reverse();
}
/** You finished a day and left before you saw yourself climb: the height you last saw, to climb on from (null: nothing missed) */
export function missedFrom(s: State, t: Today): number | null {
  const c = s.climb, v = c?.seen; if (!c || !v || v[0] >= t.day) return null;
  const whole = v[2] == null; // from an older app: all of that day was seen
  for (const d in c.log) if (d >= v[0] && d < t.day && c.log[d][0] >= c.log[d][1] && (d > v[0] || (!whole && metres(c.log[d]) > v[2]!))) return whole ? heightOf(s, v[0]) : heightOf(s, addDays(v[0], -1)) + v[2]!;
  return null;
}
/** Peaks reached and not celebrated yet */
export const reached = (s: State) => { const m = heightOf(s); return PEAKS.filter(p => p.m <= m && !s.climb?.hit.includes(p.m)); };
