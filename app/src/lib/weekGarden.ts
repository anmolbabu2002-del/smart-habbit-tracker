// The garden: a new island every week. One tick = one plant. Each habit has its own row and its own
// colour, each day is a line across the island (Monday to Sunday).
//   plant   done that day
//   bud     due today and still to do: it opens into its plant when the habit is ticked
//   missed  a bare patch: it was due and not done
//   frost   a frosted bud: missed on a day a Cryo saved
//   grass   nothing was due
// What can grow follows how many times that habit has been done in its life, never the streak, so a
// missed day takes nothing away. The day a habit reaches a new plant, that is the plant that opens;
// other days it's one of its newest few, so better plants take the place of the first flowers. It is all worked out from each habit's own history.
import { addDays, daysBetween, today, weekOf } from './dates';
import { frozenDays, markOf } from './streak';
import { isRequired, isShown } from './schedule';
import type { Color, GardenPast, Habit, State } from './types';

export type PlantId = 'tulips' | 'daisies' | 'poppies' | 'lavender' | 'hydrangea' | 'oak' | 'roses' | 'dahlia' | 'pine' | 'lilies' | 'birch' | 'foxglove' | 'poplar' | 'fruit' | 'peonies' | 'cherry'
  | 'orchid' | 'palm' | 'lotus' | 'maple' | 'magnolia' | 'bonsai' | 'silk' | 'arch' | 'paradise' | 'weeping' | 'dragon' | 'lanterns' | 'crystal' | 'starlight' | 'golden' | 'galaxy';
/** size: how big it stands next to a full tree; low: kept for the low plants between the trees */
export type Plant = { id: PlantId; name: string; at: number; size: number; low?: boolean };

/** Every plant, and how many times a habit must be done to grow it */
export const PLANTS: Plant[] = [
  { id: 'tulips', name: 'Tulips', at: 0, size: 0.84, low: true },
  { id: 'daisies', name: 'Daisies', at: 0, size: 0.84, low: true },
  { id: 'poppies', name: 'Poppies', at: 0, size: 0.84, low: true },
  { id: 'lavender', name: 'Lavender', at: 3, size: 0.86, low: true },
  { id: 'hydrangea', name: 'Hydrangea', at: 7, size: 0.95, low: true },
  { id: 'oak', name: 'Oak', at: 12, size: 0.98 },
  { id: 'pine', name: 'Pine', at: 16, size: 1 },
  { id: 'roses', name: 'Rose bush', at: 21, size: 0.98, low: true },
  { id: 'birch', name: 'Birches', at: 28, size: 1 },
  { id: 'dahlia', name: 'Dahlias', at: 35, size: 0.88, low: true },
  { id: 'lilies', name: 'Lilies', at: 42, size: 0.9, low: true },
  { id: 'poplar', name: 'Poplar', at: 50, size: 1.01 },
  { id: 'foxglove', name: 'Foxglove', at: 60, size: 0.88, low: true },
  { id: 'fruit', name: 'Fruit tree', at: 70, size: 1 },
  { id: 'peonies', name: 'Peonies', at: 85, size: 1, low: true },
  { id: 'cherry', name: 'Blossom tree', at: 100, size: 1.04 },
  { id: 'orchid', name: 'Orchid', at: 115, size: 0.94, low: true },
  { id: 'palm', name: 'Palm', at: 130, size: 1.02 },
  { id: 'lotus', name: 'Lotus pond', at: 145, size: 1, low: true },
  { id: 'maple', name: 'Maple', at: 160, size: 1.03 },
  { id: 'magnolia', name: 'Magnolia', at: 180, size: 1.03 },
  { id: 'bonsai', name: 'Bonsai', at: 200, size: 0.98, low: true },
  { id: 'silk', name: 'Silk tree', at: 220, size: 1.04 },
  { id: 'arch', name: 'Rose arch', at: 240, size: 1 },
  { id: 'paradise', name: 'Bird of paradise', at: 260, size: 0.96, low: true },
  { id: 'weeping', name: 'Weeping cherry', at: 280, size: 1.05 },
  { id: 'dragon', name: 'Dragon tree', at: 300, size: 1.04 },
  { id: 'lanterns', name: 'Lantern tree', at: 320, size: 1.06 },
  { id: 'crystal', name: 'Crystal tree', at: 340, size: 1.06 },
  { id: 'starlight', name: 'Starlight tree', at: 365, size: 1.08 },
  { id: 'golden', name: 'Golden tree', at: 500, size: 1.09 },
  { id: 'galaxy', name: 'Galaxy tree', at: 730, size: 1.1 }
];
export const PLANT = Object.fromEntries(PLANTS.map(p => [p.id, p])) as Record<PlantId, Plant>;

// ── colours: each habit keeps one, its own if no other habit has it yet ──
export const BEDS = ['orange', 'green', 'blue', 'purple', 'yellow', 'red', 'pink'] as const;
export type Bed = typeof BEDS[number];
const bedFor = (c: Color): Bed => c === 'mint' ? 'green' : c;
export const bedOf = (h: { bed?: string; color: Color }): Bed => (BEDS as readonly string[]).includes(h.bed || '') ? h.bed as Bed : bedFor(h.color);
/** Give every habit without one its colour in the garden (changes the draft) */
export function giveBeds(s: State) {
  s.habits.forEach((h, i) => { h.side ??= (i % 2) * 2; });
  for (const h of s.habits) {
    if (h.bed) continue;
    const used = (b: Bed) => s.habits.filter(x => x !== h && x.bed === b).length, own = bedFor(h.color);
    h.bed = [own, ...BEDS].reduce((best, b) => used(b) < used(best) ? b : best, own);
  }
}

/** A plant's picture (public/flora, drawn by scripts/flora) */
export const plantPic = (id: PlantId | 'bud', bed: Bed) => `flora/${id}-${bed}.webp`;
export const FROST_PIC = 'flora/frost.webp';

// ── which plant each tick grew ──
function hash(s: string) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; }

type Kept = Pick<Habit, 'id' | 'side' | 'history' | 'passDays'>;
/** The days a habit was really done, oldest first */
export const ticksOf = (h: Kept) => { const pass = new Set(h.passDays || []); return [...new Set(h.history)].filter(d => !pass.has(d)).sort(); };

/** A habit grows only its newest plants: 3 trees and 4 low ones. So a young row is
 *  flowers, and an old one is only the grand ones: what it grows shows how long it's been kept. */
const NEWEST = { tree: 3, low: 4 };
/** The plants a habit grows on these days (its ticks, oldest first). The same days always give the
 *  same plants, so undoing and ticking again never rolls for another. Every fourth day is a tree,
 *  and every other row is two days ahead, so trees never stand side by side or right behind each other. */
export function plantsOf(h: Pick<Habit, 'id' | 'side'>, days: string[]): PlantId[] {
  const out: PlantId[] = [];
  days.forEach((day, i) => {
    const k = i + 1, news = k > 1 && PLANTS.find(p => p.at === k);
    if (news) { out.push(news.id); return; }
    const open = PLANTS.filter(p => p.at <= k), low = (daysBetween('2024-01-01', day) + (h.side || 0)) % 4 !== 0;
    const kind = (l: boolean) => open.filter(p => !!p.low === l).slice(l ? -NEWEST.low : -NEWEST.tree), not = (l: Plant[], n: number) => l.filter(p => !out.slice(-n).includes(p.id));
    const pool = [not(kind(low), 3), not(kind(low), 1), not(kind(!low), 1), open].find(l => l.length)!; // never the same one twice in a row
    out.push(pool[Math.floor(hash(`${h.id}.${k}`) * pool.length)].id);
  });
  return out;
}
/** Plants stand taller the longer a habit has been kept: full size at 100 times */
export const growth = (n: number) => 0.78 + 0.22 * Math.min(1, n / 100);

/** The next plant a habit that was done n times unlocks */
export const nextPlant = (n: number) => PLANTS.find(p => p.at > n);
export const openPlants = (n: number) => PLANTS.filter(p => p.at <= n);

/** Today's plant of a habit that's done: which one, and whether it's its first ever */
export function plantToday(h: Kept, day = today()): { id: PlantId; n: number; isNew: boolean } | null {
  const t = ticksOf(h), i = t.indexOf(day);
  if (i < 0) return null;
  const n = i + 1, id = plantsOf(h, t.slice(0, n))[i];
  return { id, n, isNew: n > 1 && PLANT[id].at === n };
}

/** What today's bud opens into, ticked already or not */
export const bloomOf = (h: Kept, day = today()): PlantId => plantToday(h, day)?.id ?? plantsOf(h, [...ticksOf(h).filter(d => d < day), day]).at(-1)!;

// ── a week of it ──
export type CellKind = 'plant' | 'bud' | 'missed' | 'frost' | 'grass' | 'future';
export type Cell = { day: string; kind: CellKind; id?: PlantId; n?: number; isNew?: boolean };
export type Row = { h: Habit | GardenPast; bed: Bed; cells: Cell[] };

/** The Monday the garden begins on */
export function firstWeek(s: State, now = today()) {
  const d = [...s.habits, ...(s.gardenPast || [])].flatMap(h => [h.createdAt, ...h.history]).sort()[0];
  return weekOf(d && d < now ? d : now);
}

/** One row per habit, the oldest first (they stand at the back). Deleted habits stay in the weeks
 *  that were over before they were deleted. */
export function weekRows(s: State, week: string, now = today()): Row[] {
  const end = addDays(week, 6), frozen = frozenDays(s);
  const began = (h: Habit | GardenPast) => [h.createdAt, ...h.history].sort()[0];
  const past = (s.gardenPast || []).filter(h => h.until > end);
  return [...past, ...s.habits].filter(h => began(h) <= end).sort((a, b) => (began(a) < began(b) ? -1 : began(a) > began(b) ? 1 : 0)).map(h => {
    const ticks = ticksOf(h), plants = plantsOf(h, ticks.filter(d => d <= end)), at = new Map(ticks.map((d, i) => [d, i]));
    const x = h as Habit; // a deleted habit keeps what its schedule needs
    const cells = Array.from({ length: 7 }, (_, i): Cell => {
      const day = addDays(week, i), k = at.get(day);
      if (k !== undefined && day <= now) return { day, kind: 'plant', id: plants[k], n: k + 1, isNew: k > 0 && PLANT[plants[k]].at === k + 1 };
      if (day > now) return { day, kind: 'future' };
      if (day === now) return { day, kind: isShown(x, day) ? 'bud' : 'grass' };
      if (day <= h.createdAt || h.history.includes(day) || !isRequired(x, day, frozen)) return { day, kind: 'grass' }; // the day it was made is a free start
      if (frozen(day)) return { day, kind: 'frost' };
      return { day, kind: s.streakLog?.days[day] === 'skip' ? 'grass' : 'missed' };
    });
    return { h, bed: bedOf(h), cells };
  });
}

/** Up to six habits stand on one island, so it never gets crowded; more spread over two or three */
export function islands<T>(rows: T[]): T[][] {
  const n = Math.max(1, Math.ceil(rows.length / 6)), out: T[][] = [];
  for (let i = 0, at = 0; i < n; i++) { const k = Math.ceil((rows.length - at) / (n - i)); out.push(rows.slice(at, at + k)); at += k; }
  return out;
}

/** All seven days: nothing missed, no Cryo used, and at least five of them real days done */
export function weekPerfect(s: State, week: string, now = today()) {
  const mark = markOf(s, now), m = Array.from({ length: 7 }, (_, i) => mark(addDays(week, i)));
  return m.every(x => x === 'done' || x === 'rest') && m.filter(x => x === 'done').length >= 5;
}

/** Everything ever done up to the end of a week makes the island itself richer (0 to 4): it only ever grows */
export const RICH = [0, 20, 75, 200, 500];
export function richness(s: State, week: string) {
  const end = addDays(week, 6), n = [...s.habits, ...(s.gardenPast || [])].reduce((a, h) => a + ticksOf(h).filter(d => d <= end).length, 0);
  return RICH.filter(x => n >= x).length - 1;
}

/** The habit closest to a new plant */
export function closest(s: State) {
  return s.habits.map(h => { const n = ticksOf(h).length, next = nextPlant(n); return next ? { h, n, next, left: next.at - n } : null; })
    .filter(x => !!x).sort((a, b) => a.left - b.left || b.n - a.n)[0];
}
export const cellCount = (rows: Row[], kind: CellKind) => rows.reduce((n, r) => n + r.cells.filter(c => c.kind === kind).length, 0);
