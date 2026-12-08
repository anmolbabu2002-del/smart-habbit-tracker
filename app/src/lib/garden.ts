// The garden: every habit grows its own plant from its votes (real ticks, see identity.ts).
// The kind of plant comes from what the habit is, and is fixed for life the first time it's
// chosen (stored on the habit), so a rename never swaps a grown oak for a new seedling.
import type { Habit } from './types';
import { classify } from './proofDictionary';
import { update } from './store';
import { votesOf } from './identity';
import { giftSlot, isGoldGift } from './gifts';

export type Species = 'oak' | 'bamboo' | 'sakura' | 'lemon' | 'lavender' | 'sunflower' | 'rose' | 'bonsai' | 'fern';

export const SPECIES_NAME: Record<Species, string> = {
  oak: 'Oak', bamboo: 'Bamboo', sakura: 'Cherry blossom', lemon: 'Lemon tree', lavender: 'Lavender',
  sunflower: 'Sunflowers', rose: 'Rose bush', bonsai: 'Bonsai', fern: 'Fern'
};

const BY_ICON: Record<string, Species> = {};
const put = (s: Species, icons: string) => icons.split(' ').forEach(i => { BY_ICON[i] = s; });
put('oak', 'book cap globe flask brain chess puzzle calculator pencil notebook note code laptop speech mic');
put('bamboo', 'dumbbell kettlebell shoe footsteps bike ring ball bat racket mountain');
put('sakura', 'lotus candle tea moon');
put('lemon', 'apple salad pan glass bottle pill heart');
put('lavender', 'broom home bed checklist');
put('sunflower', 'palette camera bulb guitar piano headphones sun sunrise alarm');
put('rose', 'tooth shower sparkle smile');
put('bonsai', 'nosugar nophone nocaffeine nocig noalcohol nojunk coin piggy');

const BY_CATEGORY: Record<string, Species> = {
  coding: 'oak', reading: 'oak', study: 'oak', writing: 'oak', speaking: 'oak',
  pushups: 'bamboo', squats: 'bamboo', plank: 'bamboo', yoga: 'bamboo', stretch: 'bamboo', skipping: 'bamboo', gym: 'bamboo',
  workout: 'bamboo', walkdog: 'bamboo', running: 'bamboo', walking: 'bamboo', cycling: 'bamboo', swimming: 'bamboo', sports: 'bamboo',
  meditate: 'sakura', water: 'lemon', healthyfood: 'lemon', cooking: 'lemon',
  dishes: 'lavender', makebed: 'lavender', cleaning: 'lavender',
  music: 'sunflower', art: 'sunflower', teeth: 'rose', skincare: 'rose', plants: 'fern'
};

/** The plant that suits a habit (for a new habit; existing ones keep the one they have) */
export function speciesFor(h: { name: string; icon: string }): Species {
  if (BY_ICON[h.icon]) return BY_ICON[h.icon];
  const cat = classify(h.name).category;
  if (cat && BY_CATEGORY[cat]) return BY_CATEGORY[cat];
  if (/^\s*(no|quit|stop|avoid|don'?t|less|limit|never)\b/i.test(h.name)) return 'bonsai';
  return 'fern';
}

export const plantOf = (h: Habit): Species => (h.plant as Species) || speciesFor(h);

/** Give every habit that doesn't have one yet its plant, for good */
export function settlePlants(habits: Habit[]) {
  if (habits.every(h => h.plant)) return;
  update(s => { s.habits.forEach(h => { if (!h.plant) h.plant = speciesFor(h); }); });
}

export const STAGES = [
  { min: 1, name: 'Seed', next: 'sprouts' },
  { min: 3, name: 'Sprout', next: 'becomes a sapling' },
  { min: 7, name: 'Sapling', next: 'grows up' },
  { min: 21, name: 'Young', next: 'is fully grown' },
  { min: 50, name: 'Grown', next: 'flourishes' },
  { min: 100, name: 'Flourishing', next: 'turns golden' },
  { min: 365, name: 'Golden', next: '' }
];

export function stageOf(votes: number) {
  let i = -1;
  STAGES.forEach((s, k) => { if (votes >= s.min) i = k; });
  const cur = STAGES[i], nxt = STAGES[i + 1];
  return {
    index: i,
    name: cur ? cur.name : 'Empty plot',
    next: cur ? cur.next : 'is planted',
    toNext: nxt ? nxt.min - votes : 0,
    progress: nxt ? (votes - (cur?.min ?? 0)) / (nxt.min - (cur?.min ?? 0)) : 1
  };
}

const GIFT: Record<Species, string[]> = {
  oak: ['acorn'], sakura: ['pair of cherries'], lemon: ['lemon'], bonsai: ['cluster of berries'], bamboo: ['shoot', 'branch'],
  lavender: ['flower spike'], sunflower: ['sunflower'], rose: ['rose'], fern: ['mushroom']
};
/** What a plant's nth gift is ("a new acorn", "a golden acorn"): it gets one every 7 votes */
export const giftWords = (sp: Species, n: number) => `a ${isGoldGift(n) ? 'golden' : 'new'} ${GIFT[sp][giftSlot(n) % GIFT[sp].length]}`;

/** "Your oak is now young" style words for a stage */
export const stageWords = (i: number) => ['a seed', 'a sprout', 'a sapling', 'young', 'fully grown', 'flourishing', 'golden'][i] || 'planted';

export const votesNow = (habits: Habit[]) => Object.fromEntries(habits.map(h => [h.id, votesOf(h)]));

/** Remember what the garden looked like, so the next visit can show what grew since */
export function markSeen(votes: Record<string, number>, day: string) {
  update(s => { s.gardenSeen = { day, votes }; });
}
