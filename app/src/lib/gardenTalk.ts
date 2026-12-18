// What Noto says in the garden, and how. One short line per visit, always up in the sky (see
// components/GardenSky.tsx), never the same way twice in a row, with a rare surprise now and then. News since last time comes first; otherwise a line about
// what's here right now (the season, the light, today's visitor, the landmarks, a plant), with the
// last dozen lines kept so they don't come round again soon.
import type { Season } from './gardenArt';
import type { MarkId, Visitor } from '../components/GardenExtras';

export type TalkStyle = 'kite' | 'plane' | 'birds' | 'balloon' | 'cloud' | 'lantern' | 'stars' | 'rainbow' | 'meteor' | 'hotair';
const SURPRISES: TalkStyle[] = ['rainbow', 'meteor', 'hotair'];
/** the ways that suit the time of day, and the rare surprises */
function waysFor(p: Period): { usual: TalkStyle[]; rare: TalkStyle[] } {
  if (p === 'night') return { usual: ['lantern', 'stars'], rare: ['meteor'] };
  if (p === 'dusk') return { usual: ['lantern', 'plane', 'balloon'], rare: ['meteor'] };
  return { usual: ['kite', 'plane', 'birds', 'balloon', 'cloud'], rare: p === 'golden' ? ['hotair'] : ['rainbow', 'hotair'] };
}
/** one-line ways can't hold a long line */
const ONE_LINE: Partial<Record<TalkStyle, number>> = { kite: 26, birds: 28, plane: 34, meteor: 34 };
export type Period = 'dawn' | 'day' | 'golden' | 'dusk' | 'night';
export type Note = { id: string; text: string; style: TalkStyle };

export type TalkCtx = {
  first: boolean;           // the very first visit
  total: number;            // all votes in the garden
  grown: number;            // votes since the last visit
  since: string;            // "since yesterday", ...
  level?: string;           // "Your oak is young now!"
  gift?: string;            // "Your lemon tree grew a new lemon!"
  mark?: string;            // a landmark that's new since last time
  tipWalk: boolean;         // still to learn: the path can be walked
  tipTap: boolean;          // still to learn: plants can be tapped
  due: number; bloomed: number;
  starter?: string;         // "Read 10 pages sprouts in 2 more votes"
  visitor: Visitor | null;
  season: Season; period: Period;
  marks: MarkId[];
  tallest?: string;         // the name of the plant with the most votes
  oldest?: { name: string; days: number };
};

const KEY = 'gardenTalk';
type Memo = { style?: TalkStyle; seen: string[] };
const load = (): Memo => { try { return { seen: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { seen: [] }; } };
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

const VISITOR: Record<Visitor, string[]> = {
  robin: ['Shh. A robin came to visit.', 'A robin! Don’t move.', 'Our robin is back today.'],
  rabbit: ['Look, a rabbit! Stay still.', 'A rabbit is nibbling the grass.', 'Shh. Someone’s hopping about.'],
  snail: ['A snail. Slow, but always going.', 'Even the snail gets there.', 'A snail stopped by. No rush.'],
  deer: ['Far out there. A deer!', 'A deer came to the meadow.', 'Shh. Look past the path.'],
  owl: ['The owl keeps watch tonight.', 'Hoo’s there? Our owl.', 'An owl on the lantern. Shh.']
};
const SEASON: Record<Season, string[]> = {
  spring: ['Spring! Everything’s waking up.', 'Blossom weather.', 'New leaves everywhere.'],
  summer: ['Long, warm days to grow.', 'Sun’s out. Roots deep.', 'Summer in the garden.'],
  autumn: ['Leaves fall. Roots stay.', 'Crunchy leaves today.', 'Autumn colours look good on us.'],
  winter: ['Snow makes everything quiet.', 'Cold out. Still growing.', 'Roots grow under the snow.']
};
const PERIOD: Record<Period, string[]> = {
  dawn: ['Early light is the best light.', 'Good morning, garden.', 'The dew is still on the leaves.'],
  day: ['A good day to grow.', 'Bright out here today.'],
  golden: ['Golden hour in the garden.', 'Everything glows right now.'],
  dusk: ['The lanterns are coming on.', 'The garden is winding down.'],
  night: ['The garden sleeps. It still grows.', 'Lanterns on. All is calm.', 'Quiet night in the garden.']
};
const MARK: Record<MarkId, string[]> = {
  bench: ['Sit with me a while?', 'Best seat in the garden.'],
  birdhouse: ['The birdhouse has a guest list.', 'Someone lives in the birdhouse.'],
  pond: ['The pond is so still today.', 'Look how the pond shines.'],
  arch: ['See the roses far down the path?', 'The arch looks lovely from here.'],
  windmill: ['The windmill never hurries.', 'Hear the windmill turning?']
};
const CALM = ['Small steps, tall trees.', 'Nothing here grew in a day.', 'Every vote is a little sunlight.', 'Slow is still growing.', 'This is all your doing.', 'Good things take root.'];

export function chooseNote(c: TalkCtx): Note {
  const memo = load();
  // the way it's said: anything but last time's; about one visit in eight a surprise (never two in a row)
  const { usual, rare } = waysFor(c.period);
  const forced = import.meta.env.DEV ? new URLSearchParams(location.search).get('talk') as TalkStyle | null : null; // for checking: ?talk=kite
  const lastRare = !!memo.style && SURPRISES.includes(memo.style);
  let style = forced || (!lastRare && Math.random() < 0.125 ? pick(rare) : pick(usual.filter(w => w !== memo.style)));

  // news first, said every time it's new
  // (only what's truly new jumps the queue: the votes since last time are just one of the usual lines)
  const news = c.level || c.mark || c.gift
    || (c.first ? (c.total ? `${c.total} ${c.total === 1 ? 'vote' : 'votes'} grew all this!` : 'Finish a habit to plant a seed.') : '');
  let line = news ? { id: 'news', text: news } : null;
  if (!line && c.tipWalk) line = { id: 'tip-walk', text: 'Scroll down to walk the path.' };
  if (!line && c.tipTap) line = { id: 'tip-tap', text: 'Tap a plant to see it grow.' };

  if (!line) {
    const pool: { id: string; text: string; w: number }[] = [];
    const add = (id: string, texts: string[], w = 1) => texts.forEach((text, i) => pool.push({ id: `${id}${i}`, text, w }));
    if (c.visitor) add('v-' + c.visitor, VISITOR[c.visitor], 4);
    if (c.due) {
      if (c.bloomed === c.due) add('all', ['All in bloom today. Rest easy.', 'Everything bloomed today!'], 2);
      else if (c.bloomed) pool.push({ id: `some-${c.bloomed}-${c.due}`, text: `${c.bloomed} of ${c.due} in bloom today.`, w: 1.5 });
      else if (c.period === 'dawn' || c.period === 'day') add('fresh', ['A fresh day to bloom.'], 1);
    }
    if (c.grown > 0) pool.push({ id: 'grown', text: `+${c.grown} ${c.grown === 1 ? 'vote' : 'votes'} ${c.since}!`, w: 1.5 });
    if (c.starter) pool.push({ id: 'starter:' + c.starter, text: c.starter, w: 2 });
    add('s-' + c.season, SEASON[c.season]);
    add('p-' + c.period, PERIOD[c.period]);
    c.marks.forEach(m => add('m-' + m, MARK[m], 0.8));
    add('calm', CALM, 0.6);
    if (c.total >= 10) pool.push({ id: `total-${Math.floor(c.total / 50)}`, text: `${c.total} votes planted so far.`, w: 0.8 });
    if (c.tallest) pool.push({ id: 'tall:' + c.tallest, text: `${c.tallest} is the tallest here.`, w: 0.6 });
    if (c.oldest && c.oldest.days >= 14) pool.push({ id: `old:${c.oldest.name}:${Math.floor(c.oldest.days / 30)}`, text: `${c.oldest.name}: ${c.oldest.days} days of growing.`, w: 0.6 });
    const fresh = pool.filter(p => !memo.seen.includes(p.id));
    const from = fresh.length ? fresh : pool;
    let r = Math.random() * from.reduce((a, p) => a + p.w, 0);
    line = from.find(p => (r -= p.w) <= 0) || from[0];
  }
  // a long line doesn't fit along a ribbon: hold it up on a sign instead
  const fits = (w: TalkStyle) => line!.text.length <= (ONE_LINE[w] ?? 99);
  if (!forced && !fits(style)) style = pick([...usual, ...rare].filter(w => w !== memo.style && fits(w)).filter(w => !SURPRISES.includes(w) || SURPRISES.includes(style))) || 'cloud';
  try { localStorage.setItem(KEY, JSON.stringify({ style, seen: [line.id, ...memo.seen.filter(s => s !== line!.id)].slice(0, 12) })); } catch { /* private mode */ }
  return { ...line, style };
}
