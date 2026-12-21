// A habit's growth stages by its votes (real ticks, see identity.ts): the ring around its icon on
// Today fills toward the next one (components/StageRing.tsx).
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

