// The garden's day-state drawings that aren't species: today's sprout and a Cryo day's frozen sapling.
import { X, Y, f, rng, uid, radial, linear, clump, ground, stroke, leaf, type Art, type Pal } from './kit';

/** Today, not finished yet: a sprout that fills out as the day's habits get done (k = 0 to 1) */
export function sprout(k: number): Art {
  const defs: string[] = [], h = 22 + k * 26, g = uid('sp');
  defs.push(linear(g, [[0, '#8fdc63'], [1, '#3f9a3a']], 1, 0));
  let s = ground(18, 4);
  s += `<ellipse cx="${X}" cy="${Y - 1}" rx="17" ry="5.5" fill="#7a4d2f"/><ellipse cx="${X - 2}" cy="${Y - 2.5}" rx="11" ry="3" fill="#a06a42"/>`;
  s += stroke(`M${X} ${Y - 2}Q${X - 2} ${f(Y - h * 0.5)} ${X + 1} ${f(Y - h)}`, '#4f9c3a', 4.5);
  // two first leaves, then more as the day goes
  const leaves: [number, number, number, number][] = [[-1, h, -58, 1], [1, h * 0.94, 56, 1], [-1, h * 0.6, -70, 0.4], [1, h * 0.5, 74, 0.7]];
  leaves.forEach(([side, y, rot, need]) => {
    if (need < 1 && k < need) return;
    const l = 15 + k * 7;
    s += leaf(X + side * 0.5, Y - y + 3, rot, l, l * 0.42, `url(#${g})`);
    s += leaf(X + side * 0.5, Y - y + 3, rot, l * 0.62, l * 0.16, '#c6f3a2', 'opacity=".55"');
  });
  return { defs, s };
}

/** A day a Cryo saved: the streak held, but nothing grew. A small sapling, frozen, with a little frost */
export function frost(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const pal: Pal = ['#6f9cc4', '#a9d2ef', '#e2f4ff', '#ffffff'];
  let s = ground(30, 6);
  const tr = uid('ft');
  defs.push(linear(tr, [[0, '#c9dff0'], [0.5, '#8fb0cc'], [1, '#6a86a3']]));
  s += `<path d="M${X - 5} ${Y}Q${X - 3} ${Y - 30} ${X - 2} ${Y - 58}L${X + 2} ${Y - 58}Q${X + 3} ${Y - 30} ${X + 5} ${Y}Z" fill="url(#${tr})"/>`;
  s += stroke(`M${X - 1} ${Y - 34}Q${X - 12} ${Y - 44} ${X - 18} ${Y - 56}`, '#8fb0cc', 2.6);
  s += stroke(`M${X + 1} ${Y - 42}Q${X + 12} ${Y - 50} ${X + 17} ${Y - 62}`, '#8fb0cc', 2.4);
  [[-18, -62, 15], [17, -68, 14], [0, -78, 18]].forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 9, { defs, bumps: 9, amp: 0.26, marks: 8 }); });
  // a cap of snow on each clump and a few sparkles in the cold air
  [[-18, -74, 11], [17, -79, 10], [0, -92, 13]].forEach(([dx, dy, w]) => { s += `<path d="M${X + dx - w} ${Y + dy + 3}Q${X + dx} ${Y + dy - 5} ${X + dx + w} ${Y + dy + 3}Q${X + dx} ${Y + dy} ${X + dx - w} ${Y + dy + 3}Z" fill="#fff"/>`; });
  const glow = uid('fg'); defs.push(radial(glow, [[0, '#d8f0ff', 0.7], [1, '#d8f0ff', 0]], 0.5, 0.5, 0.5));
  s = `<ellipse cx="${X}" cy="${Y - 60}" rx="56" ry="50" fill="url(#${glow})"/>` + s;
  for (let i = 0; i < 4; i++) {
    const x = X - 34 + r() * 68, y = Y - 40 - r() * 70, k = 2.6 + r() * 2;
    s += `<path d="M${f(x)} ${f(y - k)}L${f(x + k * 0.3)} ${f(y - k * 0.3)}L${f(x + k)} ${f(y)}L${f(x + k * 0.3)} ${f(y + k * 0.3)}L${f(x)} ${f(y + k)}L${f(x - k * 0.3)} ${f(y + k * 0.3)}L${f(x - k)} ${f(y)}L${f(x - k * 0.3)} ${f(y - k * 0.3)}Z" fill="#fff" opacity=".85"/>`;
  }
  // frost along the soil
  s += `<ellipse cx="${X}" cy="${Y}" rx="20" ry="4" fill="#eef8ff" opacity=".9"/>`;
  return { defs, s };
}
