// Each habit grows a plant with its votes (real ticks, not free passes). Votes never reset, so it
// only ever grows. Between stages every vote adds another leaf, flower or fruit (`fill`).
export const STAGES = [
  { min: 1, name: 'Seed', next: 'sprouts' },
  { min: 3, name: 'Sprout', next: 'grows into a sapling' },
  { min: 7, name: 'Sapling', next: 'becomes a young tree' },
  { min: 21, name: 'Young tree', next: 'blooms' },
  { min: 50, name: 'Blooming', next: 'bears fruit' },
  { min: 100, name: 'Fruiting', next: 'turns golden' },
  { min: 365, name: 'Golden tree', next: '' }
];

export function stageOf(votes: number) {
  let i = 0;
  STAGES.forEach((s, k) => { if (votes >= s.min) i = k; });
  const cur = STAGES[i], nxt = STAGES[i + 1];
  const fill = nxt ? Math.min(1, Math.max(0, (votes - cur.min + 1) / (nxt.min - cur.min))) : 1;
  return { index: i, name: votes ? cur.name : 'Empty pot', toNext: nxt ? nxt.min - votes : 0, next: cur.next, fill, progress: nxt ? (votes - cur.min) / (nxt.min - cur.min) : 1 };
}
