// The climb: every day of habits takes Noto up the mountain.
//   - A full day is always 50 m, shared by the habits due that day. So one habit or eight, a finished
//     day climbs the same, and nobody gets higher by adding habits they don't need.
//   - A missed day climbs nothing. You never fall: a day that's over is written down and stays, even
//     if a habit is deleted later.
//   - The higher you are, the better it gets: new worlds, new ways up, a bigger camp, better gear.
import type { GardenPast, Habit, State } from './types';
import { addDays, today } from './dates';
import { isRequired, isShown } from './schedule';
import { frozenDays } from './streak';

export const DAY_M = 50;
export type Climb = {
  log: Record<string, [done: number, of: number]>; // days with something done, up to `upTo`
  upTo: string;            // days up to this one are written down
  hit: number[];           // heights already celebrated
  seen?: [day: string, done: number]; // how much of today has been shown climbing
  camp?: string;           // the last day whose camp was shown
  met?: boolean;           // the first look at the climb was shown
};

// ── places on the way ──
export type Peak = { m: number; name: string; kind: 'place' | 'peak' | 'sky' };
export const PEAKS: Peak[] = [
  { m: 50, name: 'First camp', kind: 'place' },
  { m: 330, name: 'Eiffel Tower', kind: 'place' },
  { m: 828, name: 'Burj Khalifa', kind: 'place' },
  { m: 1345, name: 'Ben Nevis', kind: 'peak' },
  { m: 2228, name: 'Mount Kosciuszko', kind: 'peak' },
  { m: 2918, name: 'Mount Olympus', kind: 'peak' },
  { m: 3776, name: 'Mount Fuji', kind: 'peak' },
  { m: 4806, name: 'Mont Blanc', kind: 'peak' },
  { m: 5895, name: 'Kilimanjaro', kind: 'peak' },
  { m: 6961, name: 'Aconcagua', kind: 'peak' },
  { m: 8611, name: 'K2', kind: 'peak' },
  { m: 8849, name: 'Mount Everest', kind: 'peak' },
  { m: 11000, name: 'Where planes fly', kind: 'sky' },
  { m: 14000, name: 'Above every storm', kind: 'sky' },
  { m: 18250, name: 'A year of full days', kind: 'sky' },
  { m: 21900, name: 'Olympus Mons, Mars', kind: 'peak' },
  { m: 30000, name: 'The ozone layer', kind: 'sky' },
  { m: 38969, name: 'The first jump from space', kind: 'sky' },
  { m: 50000, name: 'The top of the stratosphere', kind: 'sky' },
  { m: 100000, name: 'The edge of space', kind: 'sky' }
];
export const nextPeak = (m: number) => PEAKS.find(p => p.m > m);
export const lastPeak = (m: number) => PEAKS.filter(p => p.m <= m).at(-1);

export type WorldId = 'valley' | 'blossom' | 'autumn' | 'pines' | 'snow' | 'clouds' | 'aurora' | 'stars';
export const WORLDS: { id: WorldId; from: number; name: string }[] = [
  { id: 'valley', from: 0, name: 'Green valley' },
  { id: 'blossom', from: 330, name: 'Blossom hills' },
  { id: 'autumn', from: 828, name: 'Golden ridge' },
  { id: 'pines', from: 1345, name: 'Pine ridge' },
  { id: 'snow', from: 2228, name: 'Snow line' },
  { id: 'clouds', from: 3776, name: 'Above the clouds' },
  { id: 'aurora', from: 5895, name: 'Northern lights' },
  { id: 'stars', from: 8849, name: 'Among the stars' }
];
export const worldAt = (m: number) => WORLDS.reduce((a, w, i) => m >= w.from ? i : a, 0);

// ── days ──
type Kept = Habit | GardenPast;
const began = (h: Kept) => [h.createdAt, ...h.history].sort()[0];
/** What a day was worth: how many of the habits that counted were done */
export function dayOf(s: State, day: string, habits: Kept[] = [...s.habits, ...(s.gardenPast || []).filter(h => h.until >= day && h.history.includes(day))]): [number, number] { // (done and then deleted: it was still done)
  const frozen = frozenDays(s);
  let done = 0, of = 0;
  for (const h of habits) {
    const did = h.history.includes(day) && !h.passDays?.includes(day);
    if (did) { done++; of++; } // (one that wasn't due but was done anyway counts too)
    else if (began(h) <= day && (day >= today() || day > h.createdAt) && isRequired(h as Habit, day, frozen)) of++;
  }
  if (done && s.perfectDays.includes(day)) of = done; // an earned day stays earned, also when a habit is added after it
  return [done, of];
}
export const metres = ([done, of]: [number, number]) => of ? Math.round(DAY_M * done / of) : 0;

/** Write down the days that are over (changes the draft). The first time: every day there is. */
export function settleClimb(s: State, now = today()) {
  const last = addDays(now, -1), first = !s.climb;
  if (s.climb && s.climb.upTo >= last) return;
  const all: Kept[] = [...(s.gardenPast || []), ...s.habits];
  const start = first ? all.map(began).sort()[0] ?? now : addDays(s.climb!.upTo, 1);
  const c: Climb = s.climb ??= { log: {}, upTo: last, hit: [] };
  for (let d = start; d <= last; d = addDays(d, 1)) { const r = dayOf(s, d, all.filter(h => !('until' in h) || h.until > d || h.history.includes(d))); if (r[0]) c.log[d] = r; }
  c.upTo = last;
  if (first) { const m = heightOf(s, last); c.hit = PEAKS.filter(p => p.m <= m).map(p => p.m); } // climbed before there was a climb: no shower of parties
}

/** How high at the end of a day (today: so far) */
export function heightOf(s: State, day = today()): number {
  const c = s.climb;
  let m = 0;
  if (c) for (const d in c.log) if (d <= day) m += metres(c.log[d]);
  if (day >= today() && !c?.log[today()]) m += metres(dayOf(s, today()));
  return m;
}
/** Days that ended in a lit camp, before today */
export const campsOf = (s: State, now = today()) => Object.entries(s.climb?.log || {}).filter(([d, [a, b]]) => d < now && a === b).length;
/** Days with something climbed (today too, once something is done) */
export const daysOf = (s: State, now = today()) => Object.keys(s.climb?.log || {}).filter(d => d < now).length + (dayOf(s, now)[0] ? 1 : 0);

// ── the way a day is drawn ──
/** The parts of a day's climb. Few habits: each tick climbs more parts, so one habit is still a whole journey. */
export function partsOf(of: number) { return of <= 1 ? 3 : of === 2 ? 4 : Math.min(of, 7); }
/** How many of those parts so many ticks have climbed */
export const partAt = (done: number, of: number) => of ? Math.min(partsOf(of), Math.floor(done * partsOf(of) / of)) : 0;

export type Today = { day: string; done: number; of: number; start: number; now: number; world: number; camps: number; habits: Habit[] };
/** Everything the picture needs */
export function climbToday(s: State, now = today()): Today {
  const [done, of] = dayOf(s, now), start = heightOf(s, addDays(now, -1));
  const habits = s.habits.filter(h => h.history.includes(now) || isRequired(h, now) || (!of && isShown(h, now)));
  return { day: now, done, of, start, now: start + metres([done, of]), world: worldAt(start), camps: campsOf(s, now), habits };
}
/** The last few days that climbed something, the latest first */
export const pastDays = (s: State, n: number, now = today()) => Object.entries(s.climb?.log || {}).filter(([d]) => d < now).sort((a, b) => a[0] < b[0] ? 1 : -1).slice(0, n).map(([day, [done, of]]) => ({ day, done, of }));

/** Places reached today and not celebrated yet */
export const reached = (s: State) => { const m = heightOf(s); return PEAKS.filter(p => p.m <= m && !s.climb?.hit.includes(p.m)); };
/** What Noto wears, better the higher you are: 1 a hat, 2 a backpack, 3 goggles, 4 a gold hat */
export const gearAt = (m: number) => [50, 330, 2228, 8849].filter(x => m >= x).length;
/** The camp grows with every full day: a blanket, a tent, lights, a cabin, a lodge with a star-gazing dome */
export const CAMP_AT = [1, 3, 10, 30, 90];
export const campLevel = (camps: number) => CAMP_AT.filter(x => camps >= x).length;
export const FRIENDS = [{ id: 'owl', at: 7 }, { id: 'fox', at: 20 }] as const;
