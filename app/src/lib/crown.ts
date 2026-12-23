// The ring round a habit's icon on Today, and the crown on it (components/StageRing.tsx).
// Seven ticks close the ring, whether it's the 3rd time or the 300th, so every tick is a step you can see.
// Closing it adds the next piece to the habit's crown, at these counts (votes: real ticks, see
// identity.ts). Nothing earned is ever taken away by a missed day.
export const ROUND = 7;

export const PIECES: { at: number; name: string }[] = [
  { at: 7, name: 'Your first crown' },
  { at: 14, name: 'A stronger ring' },
  { at: 21, name: 'Pearls for your crown' },
  { at: 28, name: 'Full colour' },
  { at: 42, name: 'A stone for your crown' },
  { at: 56, name: 'A second colour' },
  { at: 77, name: 'Five points' },
  { at: 105, name: 'Colour all through' },
  { at: 154, name: 'Polished' },
  { at: 210, name: 'A golden ring' },
  { at: 287, name: 'A golden crown' },
  { at: 364, name: 'All gold' }
];

/** How many pieces the crown has after so many votes */
export const pieces = (votes: number) => PIECES.filter(p => votes >= p.at).length;
/** The piece this very vote added, if any */
export const pieceAt = (votes: number) => PIECES.find(p => p.at === votes);

/** How full the ring is. The vote that closes it leaves it closed for the rest of that day. */
export function roundOf(votes: number, doneToday: boolean) {
  const n = votes % ROUND;
  return votes > 0 && n === 0 && doneToday ? 1 : n / ROUND;
}

/** What the badge looks like by now. All of it grows, turn by turn: the crown, the ring and the tile. */
export function crownKit(votes: number) {
  const g = (at: number) => votes >= at, five = g(77);
  return {
    crown: g(7),
    five,
    h: five ? 11.6 : g(21) ? 10 : 7.8, // the middle point's height, and the outer ones'
    side: five ? 8.6 : g(21) ? 7 : 5.8,
    pearls: five ? 5 : g(21) ? 3 : 0,
    band: g(42),
    stones: g(105) ? 3 : g(42) ? 1 : 0,
    goldRing: g(210), // gold comes in from the outside: the ring, the crown, then all of it
    goldCrown: g(287),
    gold: g(364),
    scale: five ? 0.86 : g(42) ? 0.9 : g(21) ? 0.88 : 0.84,
    tilt: g(364) ? 0 : five ? -2 : g(42) ? -4 : g(21) ? -7 : -10,
    depth: g(210) ? 3 : g(105) ? 2.7 : g(56) ? 2.4 : g(28) ? 2.1 : g(14) ? 1.7 : 1.2, // how far it stands up from the card
    ring: g(28) ? 4.4 : g(14) ? 4 : 3.2, // how thick
    blend: g(56), // the ring runs into a second colour
    tile: g(364) ? 5 : g(154) ? 4 : g(105) ? 3 : g(28) ? 2 : g(14) ? 1 : 0
  };
}
