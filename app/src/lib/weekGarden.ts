// The garden: a new island every week. One tick = one plant. Each habit has its own row and its own
// colour, each day is a line across the island (Monday to Sunday).
//   plant   done that day
//   bud     due today and still to do: it opens into its plant when the habit is ticked
//   missed  a bare patch: it was due and not done
//   frost   a frosted bud: missed on a day a Cryo saved
//   grass   nothing was due
// Every habit follows its own path through the 50 plants (lib/plantPaths.ts), so habits side by side
// grow different things, not one thing in different colours. How far along it is follows how many
// times the habit has been done in its life, never the streak, so a missed day takes nothing away.
// The day it reaches a new plant, that is the plant that opens; other days it's one of its newest,
// so better plants take the place of the first flowers. It's all worked out from the habit's history.
import { PATHS } from './plantPaths';
import { addDays, daysBetween, today, weekOf } from './dates';
import { frozenDays, markOf } from './streak';
import { isRequired, isShown } from './schedule';
import type { Color, GardenPast, Habit, State } from './types';

export type PlantId = 'tulips' | 'daisies' | 'poppies' | 'lavender' | 'hydrangea' | 'oak' | 'pine' | 'roses' | 'birch' | 'dahlia' | 'lilies' | 'poplar' | 'foxglove' | 'fruit' | 'peonies' | 'cherry' | 'orchid' | 'palm' | 'lotus' | 'maple' | 'magnolia' | 'bonsai' | 'silk' | 'arch' | 'paradise' | 'weeping' | 'dragon' | 'lanterns' | 'crystal' | 'starlight' | 'golden' | 'galaxy' | 'sunflower' | 'bluebells' | 'allium' | 'iris' | 'hibiscus' | 'hearts' | 'toadstools' | 'cactus' | 'succulent' | 'protea' | 'bamboo' | 'topiary' | 'clematis' | 'umbrella' | 'baobab' | 'treehouse' | 'moon' | 'phoenix';
/** size: how big it stands next to a full tree; low: kept for the low plants between the trees */
export type Plant = { id: PlantId; name: string; size: number; low?: boolean };
/** A plant on a habit's path: at = how many times the habit must be done to grow it */
export type Step = Plant & { at: number };

/** Every plant (drawn by scripts/flora) */
export const PLANTS: Plant[] = [
  { id: 'tulips', name: 'Tulips', size: 0.84, low: true },
  { id: 'daisies', name: 'Daisies', size: 0.84, low: true },
  { id: 'poppies', name: 'Poppies', size: 0.84, low: true },
  { id: 'lavender', name: 'Lavender', size: 0.86, low: true },
  { id: 'hydrangea', name: 'Hydrangea', size: 0.95, low: true },
  { id: 'oak', name: 'Oak', size: 0.98 },
  { id: 'pine', name: 'Pine', size: 1 },
  { id: 'roses', name: 'Rose bush', size: 0.98, low: true },
  { id: 'birch', name: 'Birches', size: 1 },
  { id: 'dahlia', name: 'Dahlias', size: 0.88, low: true },
  { id: 'lilies', name: 'Lilies', size: 0.9, low: true },
  { id: 'poplar', name: 'Poplar', size: 1.01 },
  { id: 'foxglove', name: 'Foxglove', size: 0.88, low: true },
  { id: 'fruit', name: 'Fruit tree', size: 1 },
  { id: 'peonies', name: 'Peonies', size: 1, low: true },
  { id: 'cherry', name: 'Blossom tree', size: 1.04 },
  { id: 'orchid', name: 'Orchid', size: 0.94, low: true },
  { id: 'palm', name: 'Palm', size: 1.02 },
  { id: 'lotus', name: 'Lotus pond', size: 1, low: true },
  { id: 'maple', name: 'Maple', size: 1.03 },
  { id: 'magnolia', name: 'Magnolia', size: 1.03 },
  { id: 'bonsai', name: 'Bonsai', size: 0.98, low: true },
  { id: 'silk', name: 'Silk tree', size: 1.04 },
  { id: 'arch', name: 'Rose arch', size: 1 },
  { id: 'paradise', name: 'Bird of paradise', size: 0.96, low: true },
  { id: 'weeping', name: 'Weeping cherry', size: 1.05 },
  { id: 'dragon', name: 'Dragon tree', size: 1.04 },
  { id: 'lanterns', name: 'Lantern tree', size: 1.06 },
  { id: 'crystal', name: 'Crystal tree', size: 1.06 },
  { id: 'starlight', name: 'Starlight tree', size: 1.08 },
  { id: 'golden', name: 'Golden tree', size: 1.09 },
  { id: 'galaxy', name: 'Galaxy tree', size: 1.1 },
  { id: 'sunflower', name: 'Sunflowers', size: 0.98, low: true },
  { id: 'bluebells', name: 'Bluebells', size: 0.92, low: true },
  { id: 'allium', name: 'Alliums', size: 0.96, low: true },
  { id: 'iris', name: 'Irises', size: 0.94, low: true },
  { id: 'hibiscus', name: 'Hibiscus', size: 1, low: true },
  { id: 'hearts', name: 'Bleeding hearts', size: 0.96, low: true },
  { id: 'toadstools', name: 'Toadstools', size: 0.94, low: true },
  { id: 'cactus', name: 'Flowering cactus', size: 0.98, low: true },
  { id: 'succulent', name: 'Succulents', size: 1, low: true },
  { id: 'protea', name: 'King protea', size: 1, low: true },
  { id: 'bamboo', name: 'Bamboo', size: 1.04 },
  { id: 'topiary', name: 'Topiary', size: 0.98 },
  { id: 'clematis', name: 'Clematis tower', size: 1 },
  { id: 'umbrella', name: 'Umbrella tree', size: 1.04 },
  { id: 'baobab', name: 'Baobab', size: 1.05 },
  { id: 'treehouse', name: 'Treehouse', size: 1.08 },
  { id: 'moon', name: 'Moon tree', size: 1.09 },
  { id: 'phoenix', name: 'Phoenix tree', size: 1.1 }
];
export const PLANT = Object.fromEntries(PLANTS.map(p => [p.id, p])) as Record<PlantId, Plant>;
const steps = (path: string): Step[] => path.split(' ').map(x => { const [id, at] = x.split(':'); return { ...PLANT[id as PlantId], at: +at }; });
const WAYS = PATHS.map(steps);
/** Until December 2026 every habit grew the same 32 plants in this order. What grew then stays as it was. */
const SHARED = steps('tulips:0 daisies:0 poppies:0 lavender:3 hydrangea:7 oak:12 pine:16 roses:21 birch:28 dahlia:35 lilies:42 poplar:50 foxglove:60 fruit:70 peonies:85 cherry:100 orchid:115 palm:130 lotus:145 maple:160 magnolia:180 bonsai:200 silk:220 arch:240 paradise:260 weeping:280 dragon:300 lanterns:320 crystal:340 starlight:365 golden:500 galaxy:730');
/** A habit's own path, simple plants first */
export const pathOf = (h: { path?: number }): Step[] => WAYS[(h.path ?? 0) % WAYS.length];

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
  givePaths(s);
}
/** Give every habit without one its own path: the one least like what the others grow now and next */
function givePaths(s: State, now = today()) {
  const will = (path: number, n: number) => new Set([1, 12, 30].flatMap(d => Object.values(grows(WAYS[path], n + d)).flat().map(p => p.id)));
  for (const h of s.habits) {
    if (h.path != null) continue;
    const n = ticksOf(h).length, others = s.habits.filter(x => x !== h && x.path != null);
    const alike = WAYS.map((_, w) => { const mine = will(w, n); return others.reduce((sum, x) => sum + (x.path === w ? 3 : 0) + [...will(x.path!, ticksOf(x).length)].filter(id => mine.has(id)).length, 0); });
    h.path = alike.indexOf(Math.min(...alike));
    if (n) h.pathFrom = h.history.includes(now) ? addDays(now, 1) : now; // what it grew before stays as it is
  }
}

/** A plant's picture (public/flora, drawn by scripts/flora) */
export const plantPic = (id: PlantId | 'bud', bed: Bed) => `flora/${id}-${bed}.webp`;
export const FROST_PIC = 'flora/frost.webp';

// ── which plant each tick grew ──
function hash(s: string) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; }

type Kept = Pick<Habit, 'id' | 'side' | 'path' | 'pathFrom' | 'history' | 'passDays'>;
/** The days a habit was really done, oldest first */
export const ticksOf = (h: Kept) => { const pass = new Set(h.passDays || []); return [...new Set(h.history)].filter(d => !pass.has(d)).sort(); };

const FLOWERS = 100; // the low plants up to here are flowers; later ones are special (a pond, a bonsai)
/** What a habit done k times grows: two flowers for its beds (another two every 30 times once it has
 *  them all), its newest special plants, and its newest tree (two from 100 times on) */
function grows(path: Step[], k: number) {
  const open = path.filter(p => p.at <= k), low = open.filter(p => p.low), beds = low.filter(p => p.at < FLOWERS), t = Math.floor((k - FLOWERS) / 30) * 2;
  return { beds: k < FLOWERS ? beds.slice(-2) : [beds[t % beds.length], beds[(t + 1) % beds.length]], special: low.filter(p => p.at >= FLOWERS).slice(-2), trees: open.filter(p => !p.low).slice(k < 100 ? -1 : -2) };
}
/** What a habit was growing from on a day: its own path, or before it had one the shared order */
const wayOn = (h: Pick<Habit, 'path' | 'pathFrom'>, day: string) => h.path == null || (h.pathFrom && day < h.pathFrom) ? SHARED : pathOf(h);
/** The plants a habit grows on these days (its ticks, oldest first). The same days always give the
 *  same plants, so undoing and ticking again never rolls for another. The garden
 *  stays calm: a row is a bed of flowers with about one tree and one special plant a week in it. */
export function plantsOf(h: Omit<Kept, 'history' | 'passDays'>, days: string[]): PlantId[] {
  const out: PlantId[] = [];
  days.forEach((day, i) => {
    const k = i + 1, path = wayOn(h, day), shared = path === SHARED;
    const news = k > 1 && path.find(p => p.at === k && (shared || !out.includes(p.id)));
    if (news) { out.push(news.id); return; }
    const gone = daysBetween('2024-01-01', day), not = (l: Plant[], n: number) => l.filter(p => !out.slice(-n).includes(p.id));
    let pools: Plant[][];
    if (shared) { // (as it was until December 2026)
      const open = path.filter(p => p.at <= k), low = (gone + (h.side || 0)) % 4 !== 0, kind = (l: boolean) => open.filter(p => !!p.low === l).slice(l ? -4 : -3);
      pools = [not(kind(low), 3), not(kind(low), 1), not(kind(!low), 1), open];
    } else {
      const { beds, special, trees } = grows(path, k), turn = (gone + h.path!) % 6; // (another day in each row)
      pools = [turn === 0 ? not(trees, 1) : turn === 3 ? not(special, 1) : [], not(beds, 1), beds];
    }
    const pool = pools.find(l => l.length)!; // never the same one twice in a row
    out.push(pool[Math.floor(hash(`${h.id}.${k}`) * pool.length)].id);
  });
  return out;
}
/** Is the plant of the k-th tick (from 1) a new one, unlocked that day? */
const isNew = (h: Kept, days: string[], plants: PlantId[], k: number) => k > 1 && plants.indexOf(plants[k - 1]) === k - 1 && wayOn(h, days[k - 1]).some(p => p.at === k && p.id === plants[k - 1]);
/** Plants stand taller the longer a habit has been kept: full size at 100 times */
export const growth = (n: number) => 0.86 + 0.14 * Math.min(1, n / 100);

/** The plants a habit has: those on its path so far, and any it grew before it had its own path */
export const plantsHad = (h: Kept): Set<PlantId> => { const t = ticksOf(h); return new Set([...pathOf(h).filter(p => p.at <= t.length).map(p => p.id), ...plantsOf(h, t)]); };
/** The next plant it unlocks */
export function nextPlant(h: Kept): Step | undefined { const had = plantsHad(h); return pathOf(h).find(p => !had.has(p.id)); }

/** Today's plant of a habit that's done: which one, and whether it's its first ever */
export function plantToday(h: Kept, day = today()): { id: PlantId; n: number; isNew: boolean } | null {
  const t = ticksOf(h), i = t.indexOf(day);
  if (i < 0) return null;
  const n = i + 1, grown = plantsOf(h, t.slice(0, n));
  return { id: grown[i], n, isNew: isNew(h, t, grown, n) };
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
      if (k !== undefined && day <= now) return { day, kind: 'plant', id: plants[k], n: k + 1, isNew: isNew(h, ticks, plants, k + 1) };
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

export const cellCount = (rows: Row[], kind: CellKind) => rows.reduce((n, r) => n + r.cells.filter(c => c.kind === kind).length, 0);
