// The garden: one small plot of land a week, one spot a day. Each spot shows what the streak made
// of that day, so the garden follows exactly the same rules (a habit made today can't grow a
// streak, deleting instead of doing leaves the day empty, a Cryo saves a day but grows nothing).
//   done    a plant: flowers for 1 habit, a bush for 2, a tree for 3 or more
//   frozen  a frozen sapling (a Cryo saved it)
//   rest    grass (nothing was due); skip: grass too (a habit was deleted instead of done)
//   missed  a dry patch
//   today   a sprout that fills out as the habits get done, and grows into its plant when they're all done
// What can grow comes from the streak: new species at its milestones, and a perfect week (7 days
// in a row with no Cryo) grows a crystal tree on its seventh day.
import { addDays, today, weekOf } from './dates';
import { markOf, type Mark } from './streak';
import { isRequired } from './schedule';
import type { FloraId } from './flora';
import type { State } from './types';

export type Tier = 'flower' | 'bush' | 'tree' | 'rare';
/** Every species, the tier it grows as, and the streak (days) it needs */
export const UNLOCKS: { id: FloraId; tier: Tier; at: number }[] = [
  { id: 'oak', tier: 'tree', at: 0 }, { id: 'maple', tier: 'tree', at: 0 }, { id: 'birch', tier: 'tree', at: 0 },
  { id: 'hydrangea', tier: 'bush', at: 0 }, { id: 'fern', tier: 'bush', at: 0 },
  { id: 'tulips', tier: 'flower', at: 0 }, { id: 'daisy', tier: 'flower', at: 0 },
  { id: 'cherry', tier: 'tree', at: 3 }, { id: 'apple', tier: 'tree', at: 3 }, { id: 'rose', tier: 'bush', at: 3 }, { id: 'poppy', tier: 'flower', at: 3 },
  { id: 'ginkgo', tier: 'tree', at: 7 }, { id: 'spruce', tier: 'tree', at: 7 }, { id: 'olive', tier: 'tree', at: 7 },
  { id: 'peony', tier: 'bush', at: 7 }, { id: 'blueberry', tier: 'bush', at: 7 }, { id: 'lavender', tier: 'flower', at: 7 },
  { id: 'magnolia', tier: 'tree', at: 14 }, { id: 'jacaranda', tier: 'tree', at: 14 }, { id: 'willow', tier: 'tree', at: 14 },
  { id: 'hibiscus', tier: 'bush', at: 14 }, { id: 'topiary', tier: 'bush', at: 14 }, { id: 'iris', tier: 'flower', at: 14 }, { id: 'sunflower', tier: 'flower', at: 14 },
  { id: 'wisteria', tier: 'tree', at: 30 }, { id: 'flame', tier: 'tree', at: 30 }, { id: 'cypress', tier: 'tree', at: 30 }, { id: 'cedar', tier: 'tree', at: 30 },
  { id: 'monstera', tier: 'bush', at: 30 }, { id: 'aloe', tier: 'bush', at: 30 }, { id: 'lily', tier: 'flower', at: 30 }, { id: 'foxglove', tier: 'flower', at: 30 },
  { id: 'eucalyptus', tier: 'tree', at: 60 }, { id: 'palm', tier: 'tree', at: 60 }, { id: 'banana', tier: 'tree', at: 60 }, { id: 'bamboo', tier: 'tree', at: 60 },
  { id: 'paradise', tier: 'bush', at: 60 }, { id: 'agave', tier: 'bush', at: 60 }, { id: 'echeveria', tier: 'bush', at: 60 }, { id: 'pricklypear', tier: 'bush', at: 60 }, { id: 'orchid', tier: 'flower', at: 60 },
  { id: 'baobab', tier: 'tree', at: 100 }, { id: 'dragon', tier: 'tree', at: 100 }, { id: 'saguaro', tier: 'tree', at: 100 }, { id: 'bonsai', tier: 'tree', at: 100 },
  { id: 'holly', tier: 'bush', at: 100 }, { id: 'barrel', tier: 'bush', at: 100 }, { id: 'lotus', tier: 'flower', at: 100 },
  // only on the seventh day of a perfect week (and a starlight tree from 100 days on)
  { id: 'crystal', tier: 'rare', at: 0 }, { id: 'starlight', tier: 'rare', at: 100 }
];
export const STARLIGHT_AT = 100;

export const tierFor = (n: number): Exclude<Tier, 'rare'> => n >= 3 ? 'tree' : n === 2 ? 'bush' : 'flower';

export type SpotKind = 'plant' | 'frost' | 'rest' | 'missed' | 'today' | 'future' | 'before';
export type Spot = {
  day: string; kind: SpotKind;
  sp?: FloraId; tier?: Tier; n?: number;   // a plant: its species, tier and the habits done that day
  streak?: number; isNew?: boolean;         // the streak on that day; the species was first unlocked that day
  done?: number; due?: number;              // today: done so far, and due
  skip?: boolean;                           // grass because a habit was deleted instead of done
};

function hash(s: string) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

/** How many habits were done on a day: kept when the day happens (lib/actions), so deleting a
 *  habit later never shrinks a past day's plant. Older days fall back to the habits still here. */
export function doneCount(s: State, d: string) {
  return s.gardenDone?.[d] ?? s.habits.filter(h => h.history.includes(d)).length;
}

/** The first day there's anything to show */
export function gardenStart(s: State, now = today()) {
  return [...s.habits.map(h => h.createdAt), ...s.perfectDays, ...Object.keys(s.gardenDone || {})].sort()[0] || now;
}

/** The streak and the perfect run (no Cryo) on day d, counting d */
function runsAt(mark: (d: string) => Mark, d: string) {
  let streak = 0, perfect = 0, clean = true;
  for (let x = d, i = 0; i < 4000; i++, x = addDays(x, -1)) {
    const m = mark(x);
    if (m === 'done') { streak++; if (clean) perfect++; }
    else if (m === 'frozen') clean = false;
    else if (m === 'missed' || m === 'open') break;
  }
  return { streak, perfect };
}

/** The species a done day grows */
export function speciesOn(day: string, n: number, streak: number, perfect: number): { sp: FloraId; tier: Tier; isNew: boolean } {
  const tier = tierFor(n);
  // the seventh day of a perfect week, with a full day behind it: a rare tree
  if (tier === 'tree' && perfect >= 7 && perfect % 7 === 0) return { sp: streak >= STARLIGHT_AT && (perfect / 7) % 2 === 0 ? 'starlight' : 'crystal', tier: 'rare', isNew: false };
  const pool = UNLOCKS.filter(u => u.tier === tier && u.at <= streak);
  // a species unlocked today grows today, so it's seen straight away
  const fresh = pool.filter(u => u.at === streak && u.at > 0);
  const pick = fresh.length ? fresh[hash(day) % fresh.length] : pool[hash(day) % pool.length];
  return { sp: pick.id, tier, isNew: fresh.length > 0 };
}

/** The seven spots of the week starting on Monday `week` */
export function gardenWeek(s: State, week: string, now = today()): Spot[] {
  const mark = markOf(s, now), began = gardenStart(s, now);
  return Array.from({ length: 7 }, (_, i): Spot => {
    const day = addDays(week, i), m = mark(day);
    if (day > now) return { day, kind: 'future' };
    if (m === 'done') {
      const n = Math.max(1, doneCount(s, day)), { streak, perfect } = runsAt(mark, day);
      return { day, kind: 'plant', n, streak, ...speciesOn(day, n, streak, perfect) };
    }
    if (day === now && m === 'open') {
      const due = s.habits.filter(h => isRequired(h, day)).length, done = s.habits.filter(h => isRequired(h, day) && h.history.includes(day)).length;
      return { day, kind: 'today', done, due };
    }
    if (day < began) return { day, kind: 'before' };
    if (m === 'frozen') return { day, kind: 'frost' };
    if (m === 'missed') return { day, kind: 'missed' };
    return { day, kind: 'rest', skip: m === 'skip' };
  });
}

/** A perfect week: over (or every day of it done already), at least 5 days grown, none missed or
 *  saved by a Cryo */
export function weekPerfect(spots: Spot[]) {
  if (spots.some(p => p.kind === 'future' || p.kind === 'today' || p.kind === 'frost' || p.kind === 'missed' || p.kind === 'before')) return false;
  return spots.filter(p => p.kind === 'plant').length >= 5;
}

/** The next milestone with new species, for the streak now */
export function nextUnlock(streak: number) {
  const at = UNLOCKS.filter(u => u.tier !== 'rare' && u.at > streak).map(u => u.at).sort((a, b) => a - b)[0];
  return at === undefined ? null : { at, species: UNLOCKS.filter(u => u.at === at && u.tier !== 'rare').map(u => u.id) };
}

export const firstWeek = (s: State, now = today()) => weekOf(gardenStart(s, now));
