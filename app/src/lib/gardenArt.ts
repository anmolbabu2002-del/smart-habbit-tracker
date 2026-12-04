// Garden plants, drawn as SVG from code (no image files). Each habit's plant has its own shape
// (seeded from the habit id) and grows with every vote: a leaf, a bamboo segment, a flower.
// Everything that already exists keeps its place as more is added, so growth reads as growth.
// Drawing box: 200 x 260, the plant stands on the soil at (100, 236).
import type { Species } from './garden';
import type { Color } from './types';

const X = 100, Y = 236;
const f = (n: number) => Math.round(n * 10) / 10;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** growth from 21 votes (young) to 365 (golden), 0..1 */
const grow = (v: number) => clamp(Math.log(Math.max(v, 21) / 21) / Math.log(365 / 21));

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed: number) {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
type Pal = { d: string; m: string; l: string; h: string };
const GREEN: Pal = { d: '#2f7d4a', m: '#43a35e', l: '#6fcd7f', h: '#b4f0ae' };
const DEEP: Pal = { d: '#1f6339', m: '#2e8a4f', l: '#4fb46a', h: '#93e3a3' };
const GOLD: Pal = { d: '#b9820f', m: '#dca52a', l: '#f4cb52', h: '#fff1a8' };
const PINK: Pal = { d: '#d9799a', m: '#f2a2bd', l: '#ffc9d9', h: '#fff1f5' };
// the seasons (by the real calendar): fresh green, deep green, orange and red, then snow
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export const seasonOf = (d = new Date()): Season => (['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'] as const)[d.getMonth()];
const SPRING: Pal = { d: '#3b8f4f', m: '#56b866', l: '#86dc86', h: '#c9f7b8' };
const AUTUMN: Pal = { d: '#b5481f', m: '#e0762c', l: '#f3a63c', h: '#ffd27a' };
const AUTUMN_RED: Pal = { d: '#93302a', m: '#c94535', l: '#e8774a', h: '#ffb27a' };
const WINTER: Pal = { d: '#4d6b5e', m: '#6b8a7c', l: '#8fab9e', h: '#c8d8d0' };
let SEASON: Season = 'summer';
/** A tree's leaves this season (lemon stays evergreen) */
function leavesFor(sp: 'oak' | 'sakura' | 'lemon', seed: number): Pal {
  if (sp === 'lemon') return DEEP;
  if (SEASON === 'winter') return WINTER;
  if (SEASON === 'autumn') return seed % 3 === 0 ? AUTUMN_RED : AUTUMN;
  if (sp === 'sakura') return SEASON === 'spring' ? PINK : GREEN;
  return SEASON === 'spring' ? SPRING : GREEN;
}
const BARK = ['#5e3f2a', '#7d5539', '#a0734c'];
const DARKBARK = ['#3e2b29', '#57403b', '#77594f'];
const BLOOM: Record<Color, string[]> = { // rose colours from the habit's colour
  red: ['#b8213a', '#e03a55', '#ff7a8c'], orange: ['#c9561e', '#f07a3e', '#ffab7a'], yellow: ['#c99406', '#f2bd1d', '#ffe07a'],
  purple: ['#7a3aa8', '#a463d6', '#cfa2f2'], blue: ['#3a5fc4', '#5f86ec', '#a9c1ff'], mint: ['#d9a7b4', '#fbe3e8', '#ffffff']
};
const POT: Record<Color, string[]> = {
  purple: ['#8f4fe0', '#b57cf0'], orange: ['#e26b1f', '#ff9a52'], blue: ['#1a8fd0', '#4cc3fb'],
  mint: ['#0f9e7a', '#3ad9b0'], red: ['#d93a3a', '#ff7070'], yellow: ['#e0a800', '#ffd23f']
};

const leafD = (l: number, w: number) => `M0 0C${f(-w)} ${f(-l * 0.3)} ${f(-w * 0.8)} ${f(-l * 0.85)} 0 ${f(-l)}C${f(w * 0.8)} ${f(-l * 0.85)} ${f(w)} ${f(-l * 0.3)} 0 0Z`;
const leaf = (x: number, y: number, rot: number, l: number, w: number, fill: string, vein = '') =>
  `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="${leafD(l, w)}" fill="${fill}"/>${vein ? `<path d="M0 -1V${f(-l * 0.82)}" stroke="${vein}" stroke-width="${f(Math.max(0.5, w * 0.13))}" stroke-linecap="round" opacity=".55"/>` : ''}</g>`;
const stroke = (d: string, c: string, w: number, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${f(w)}" stroke-linecap="round" ${extra}/>`;

/** a tapered, gently curved trunk */
function trunk(x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, bend: number, bark: string[], id: string) {
  const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2, wm = (w0 + w1) / 2;
  return `<path d="M${f(x0 - w0 / 2)} ${y0}Q${f(mx - wm / 2)} ${f(my)} ${f(x1 - w1 / 2)} ${f(y1)}L${f(x1 + w1 / 2)} ${f(y1)}Q${f(mx + wm / 2)} ${f(my)} ${f(x0 + w0 / 2)} ${y0}Z" fill="url(#${id}bk)"/>`
    + `<path d="M${f(x0 - w0 / 2 - 4)} ${y0 + 1}Q${f(x0 - w0 / 2)} ${y0 - 4} ${f(x0 - w0 / 2 + 1)} ${y0 - 10}L${f(x0 + w0 / 2 - 1)} ${y0 - 10}Q${f(x0 + w0 / 2)} ${y0 - 4} ${f(x0 + w0 / 2 + 4)} ${y0 + 1}Z" fill="${bark[1]}"/>`;
}

type Blob = { x: number; y: number; r: number };
/** A soft, rounded crown of overlapping blobs: shade below, light above. `n` blobs of a fixed list. */
function crown(seed: number, cx: number, cy: number, rx: number, ry: number, n: number, pal: Pal, size = 0.34) {
  const r = rng(seed), all: Blob[] = [];
  for (let i = 0; i < 44; i++) {
    const a = r() * Math.PI * 2, rf = Math.sqrt((i + r()) / 44), sf = r();
    all.push({ x: cx + Math.cos(a) * rx * rf * 0.82, y: cy + Math.sin(a) * ry * rf * 0.82, r: rx * size * (0.72 + 0.5 * sf) });
  }
  const bl = all.slice(0, n);
  let s = '';
  bl.forEach(b => { s += `<circle cx="${f(b.x + b.r * 0.12)}" cy="${f(b.y + b.r * 0.18)}" r="${f(b.r)}" fill="${pal.d}"/>`; });
  bl.forEach(b => { s += `<circle cx="${f(b.x - b.r * 0.06)}" cy="${f(b.y - b.r * 0.06)}" r="${f(b.r * 0.86)}" fill="${pal.m}"/>`; });
  bl.forEach(b => { if (b.y < cy + ry * 0.25) s += `<circle cx="${f(b.x - b.r * 0.28)}" cy="${f(b.y - b.r * 0.32)}" r="${f(b.r * 0.52)}" fill="${pal.l}"/>`; });
  bl.forEach((b, i) => { if (i % 3 === 0 && b.y < cy) s += `<circle cx="${f(b.x - b.r * 0.42)}" cy="${f(b.y - b.r * 0.48)}" r="${f(b.r * 0.17)}" fill="${pal.h}" opacity=".85"/>`; });
  return { s, blobs: bl };
}

function soil(r: () => number, young = false) {
  let s = `<ellipse cx="${X}" cy="${Y + 6}" rx="52" ry="9" fill="#000" opacity=".12"/>`
    + `<path d="M${X - 46} ${Y + 4}Q${X} ${Y - 12} ${X + 46} ${Y + 4}Q${X} ${Y + 12} ${X - 46} ${Y + 4}Z" fill="#7a5236"/>`
    + `<path d="M${X - 38} ${Y}Q${X} ${Y - 11} ${X + 38} ${Y}Q${X} ${Y - 3} ${X - 38} ${Y}Z" fill="#9a6a45"/>`;
  for (let i = 0; i < 4; i++) s += `<ellipse cx="${f(X - 30 + r() * 60)}" cy="${f(Y - 1 + r() * 6)}" rx="${f(1.6 + r() * 1.8)}" ry="${f(1 + r())}" fill="#b98a62" opacity=".8"/>`;
  // grass tufts around the soil
  for (let i = 0; i < 5; i++) {
    const gx = X + (i % 2 ? 1 : -1) * (40 + r() * 22), gy = Y + 4 + r() * 8, c = r() < 0.5 ? '#3f9a52' : '#57b765';
    for (let k = -1; k <= 1; k++) s += leaf(gx + k * 2.5, gy, k * 18 + (r() - 0.5) * 10, 9 + r() * 7, 1.8, c);
  }
  if (young) { // a freshly dug bed: a ring of little stones
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (i / (n - 1)), sx = X - Math.cos(a) * 44, sy = Y + 5 + Math.sin(a) * 6, rx = 3.6 + r() * 1.8;
      s += `<ellipse cx="${f(sx)}" cy="${f(sy + 1)}" rx="${f(rx)}" ry="${f(rx * 0.62)}" fill="#7d8592"/><ellipse cx="${f(sx - 0.4)}" cy="${f(sy)}" rx="${f(rx * 0.9)}" ry="${f(rx * 0.55)}" fill="${i % 3 ? '#b9c0cb' : '#d4d9e3'}"/>`;
    }
  }
  if (r() < 0.6) { const fx = X + (r() < 0.5 ? -58 : 58), fy = Y + 6; s += stroke(`M${fx} ${fy}V${fy - 12}`, '#3f9a52', 1.2) + flower5(fx, fy - 13, 3, r() < 0.5 ? '#fff' : '#ffe27a'); }
  return s;
}

const flower5 = (x: number, y: number, r: number, petal: string, center = '#ffc531') =>
  `<g transform="translate(${f(x)} ${f(y)})">${[0, 72, 144, 216, 288].map(a => `<ellipse cy="${f(-r * 0.6)}" rx="${f(r * 0.46)}" ry="${f(r * 0.6)}" fill="${petal}" transform="rotate(${a})"/>`).join('')}<circle r="${f(r * 0.34)}" fill="${center}"/></g>`;

// ── the first stages, shared: every vote shows ──
const BUD: Partial<Record<Species, string>> = { rose: '#e8475f', sunflower: '#ffc800', lavender: '#9b6fd6', sakura: '#ffb7c9', lemon: '#fffaf0' };
function seedling(v: number, seed: number, hue: Pal, sp: Species) {
  const r = rng(seed + 7);
  if (v <= 2) { // vote 1: a seed in a little mound; vote 2: the first shoot breaks through
    let s = `<path d="M${X - 24} ${Y + 1}Q${X} ${Y - 17} ${X + 24} ${Y + 1}Z" fill="#7a5236"/><path d="M${X - 16} ${Y - 2}Q${X} ${Y - 14} ${X + 16} ${Y - 2}Z" fill="#9a6a45"/>`;
    if (v === 1) s += `<g transform="translate(${X} ${Y - 12}) rotate(-24) scale(1.45)"><ellipse rx="6" ry="4.2" fill="#a8723f"/><ellipse rx="6" ry="4.2" fill="#d9a86c" transform="translate(-0.6 -0.6) scale(.86)"/><path d="M-4 0Q0 -1.4 4 0" stroke="#a8723f" stroke-width="1" fill="none"/></g>`;
    else s += stroke(`M${X} ${Y - 7}Q${X - 2} ${Y - 16} ${X + 2} ${Y - 22}`, '#4f9a5a', 2.6)
      + leaf(X + 2, Y - 22, -48, 9, 4, hue.m, hue.h) + leaf(X + 2, Y - 22, 46, 9, 4, hue.l, hue.h);
    return s;
  }
  // votes 3–6: taller each time, one more pair of leaves, and a bud that shows what it will be
  const h = 24 + (v - 3) * 10, tx = X + (r() - 0.5) * 6;
  let s = stroke(`M${X} ${Y - 2}Q${X - 3} ${f(Y - h * 0.55)} ${f(tx)} ${f(Y - h)}`, '#4f9a5a', 2.8 + (v - 3) * 0.25);
  for (let i = 0; i < (v - 2) * 2 - 1; i++) {
    const t = 0.28 + i * (0.6 / Math.max(1, (v - 2) * 2 - 1)), side = i % 2 ? 1 : -1;
    s += leaf(X + (tx - X) * t - 1, Y - h * t, side * (52 + r() * 12), 11 + (v - 3) * 1.2, 4.8, i % 3 ? hue.m : hue.l, hue.h);
  }
  const bud = BUD[sp];
  if (bud && v >= 5) {
    s += leaf(tx, Y - h + 2, -40, 10, 4.4, hue.m, hue.h) + leaf(tx, Y - h + 2, 40, 10, 4.4, hue.l, hue.h)
      + `<ellipse cx="${f(tx)}" cy="${f(Y - h - 5)}" rx="${v === 5 ? 3.6 : 4.6}" ry="${v === 5 ? 5 : 6.4}" fill="${bud}" stroke="#4f9a5a" stroke-width=".8"/>`
      + leaf(tx, Y - h, -22, 6, 2.6, '#4f9a5a') + leaf(tx, Y - h, 22, 6, 2.6, '#4f9a5a');
  } else if (sp === 'fern' && v >= 5) {
    s += `<path d="M${f(tx)} ${f(Y - h)}q-1 -9 5 -10q5 0 4 5q-1 3 -4 2" fill="none" stroke="${hue.m}" stroke-width="2.6" stroke-linecap="round"/>`
      + leaf(tx, Y - h + 4, -55, 12, 5, hue.m, hue.h) + leaf(tx, Y - h + 4, 55, 12, 5, hue.l, hue.h);
  } else {
    const l = 14 + (v - 3) * 1.4;
    s += leaf(tx, Y - h, -48, l, 6, hue.m, hue.h) + leaf(tx, Y - h, 48, l, 6, hue.l, hue.h) + leaf(tx, Y - h, 0, l * 0.8, 4.6, hue.l, hue.h);
  }
  return s;
}

/** sapling of a tree: a thin trunk and a leaf for every vote */
function sapling(v: number, seed: number, hue: Pal, bark: string[]) {
  const r = rng(seed + 11), h = 38 + (v - 7) * 3.2, tx = X + (r() - 0.5) * 10;
  let s = stroke(`M${X} ${Y - 2}Q${X + (r() - 0.5) * 12} ${f(Y - h * 0.5)} ${f(tx)} ${f(Y - h)}`, bark[1], 3.4 + (v - 7) * 0.15);
  for (let i = 0; i < v - 4; i++) {
    const t = 0.3 + 0.7 * (i / Math.max(1, v - 4)), side = i % 2 ? 1 : -1, x = X + (tx - X) * t, y = Y - h * t;
    s += stroke(`M${f(x)} ${f(y)}l${side * 5} -3`, bark[1], 1.2) + leaf(x + side * 5, y - 3, side * (50 + r() * 20), 10 + r() * 3, 4.6, i % 3 ? hue.m : hue.l, hue.h);
  }
  s += leaf(tx, Y - h, -25, 13, 6, hue.m, hue.h) + leaf(tx, Y - h, 20, 14, 6, hue.l, hue.h);
  return s;
}

// ── trees: oak, cherry blossom, lemon ──
function tree(sp: 'oak' | 'sakura' | 'lemon', v: number, seed: number, id: string, gold: boolean) {
  const g = grow(v), r = rng(seed + 3);
  const shape = {
    oak: { h: 56 + 66 * g, w0: 11 + 10 * g, w1: 5 + 4 * g, rx: 32 + 40 * g, ry: 0.78, bend: (r() - 0.5) * 12, pal: GREEN, bark: BARK },
    sakura: { h: 58 + 60 * g, w0: 9 + 8 * g, w1: 4 + 3 * g, rx: 34 + 40 * g, ry: 0.7, bend: (r() < 0.5 ? -1 : 1) * (10 + r() * 8), pal: PINK, bark: DARKBARK },
    lemon: { h: 40 + 40 * g, w0: 8 + 6 * g, w1: 4 + 3 * g, rx: 30 + 30 * g, ry: 0.92, bend: (r() - 0.5) * 8, pal: DEEP, bark: BARK }
  }[sp];
  const pal = gold ? GOLD : leavesFor(sp, seed);
  const lean = (r() - 0.5) * 10, tx = X + lean, ty = Y - shape.h, cx = tx, cy = ty - shape.rx * shape.ry * 0.3;
  const n = Math.min(44, 8 + Math.floor((v - 21) / 3));
  let s = trunk(X, Y, tx, ty, shape.w0, shape.w1, shape.bend, shape.bark, id);
  // branches reaching into the crown
  for (let k = 0; k < 4; k++) {
    const t = 0.55 + k * 0.1, bx = X + (tx - X) * t + shape.bend * (1 - t) * 0.6, by = Y - shape.h * t, side = k % 2 ? 1 : -1;
    s += stroke(`M${f(bx)} ${f(by)}Q${f(bx + side * shape.rx * 0.3)} ${f(by - 8)} ${f(cx + side * shape.rx * (0.35 + r() * 0.3))} ${f(cy + (r() - 0.3) * shape.rx * 0.3)}`, shape.bark[0], Math.max(2, shape.w1 * 0.6));
  }
  const c = crown(seed, cx, cy, shape.rx, shape.rx * shape.ry, n, pal);
  s += c.s;
  if (SEASON === 'winter' && !gold) c.blobs.forEach(b => { if (b.y < cy + b.r * 0.2) s += `<ellipse cx="${f(b.x)}" cy="${f(b.y - b.r * 0.55)}" rx="${f(b.r * 0.78)}" ry="${f(b.r * 0.34)}" fill="var(--snowcap, #fbfdff)"/>`; });
  const rr = rng(seed + 19);
  if (sp === 'oak' && v >= 100) { // acorns
    const k = Math.min(12, 2 + Math.floor((v - 100) / 22));
    c.blobs.slice(-k).forEach(b => {
      const x = b.x + (rr() - 0.5) * b.r, y = b.y + b.r * 0.55;
      s += `<ellipse cx="${f(x)}" cy="${f(y + 3)}" rx="3.2" ry="4" fill="#b98143"/><path d="M${f(x - 3.8)} ${f(y + 1)}Q${f(x)} ${f(y - 4.5)} ${f(x + 3.8)} ${f(y + 1)}Z" fill="#6b4626"/>`;
    });
  }
  if (sp === 'sakura' && (SEASON === 'spring' || SEASON === 'summer' || gold)) { // blossoms, more with every vote (a few left in summer)
    const k = Math.round(Math.min(34, 4 + Math.floor((v - 21) / 3)) * (SEASON === 'summer' && !gold ? 0.3 : 1));
    c.blobs.slice(0, k).forEach(b => { s += flower5(b.x + (rr() - 0.5) * b.r, b.y + (rr() - 0.6) * b.r, 3.2 + rr() * 1.4, gold ? '#fff6cf' : '#fff', gold ? '#e0a020' : '#f06d95'); });
    if (v >= 50) for (let i = 0; i < 6; i++) {
      const px = cx + (rr() - 0.5) * shape.rx * 1.6, py = cy + rr() * shape.rx * 0.4;
      s += `<ellipse class="g-petal" style="--d:${f(5 + rr() * 5)}s;--dl:${f(-rr() * 9)}s;--dx:${f((rr() - 0.5) * 50)}px;--dy:${f(Y - py)}px" cx="${f(px)}" cy="${f(py)}" rx="2.4" ry="1.6" fill="${gold ? '#ffe9a8' : '#ffc2d4'}"/>`;
    }
  }
  if (sp === 'lemon') {
    if (v >= 50) { const k = Math.min(14, 3 + Math.floor((v - 50) / 5)); c.blobs.slice(0, k).forEach(b => { s += flower5(b.x + (rr() - 0.5) * b.r, b.y + (rr() - 0.5) * b.r, 2.6, '#fff', '#ffd84d'); }); }
    if (v >= 100) {
      const k = Math.min(16, 3 + Math.floor((v - 100) / 16));
      c.blobs.slice(-k).forEach((b, i) => {
        const ripe = v >= 100 + i * 14, x = b.x + (rr() - 0.5) * b.r * 0.8, y = b.y + b.r * 0.5;
        s += `<g transform="rotate(${f((rr() - 0.5) * 40)} ${f(x)} ${f(y)})"><ellipse cx="${f(x)}" cy="${f(y)}" rx="4.4" ry="5.6" fill="${ripe ? '#ffd21f' : '#9ccc4a'}"/><ellipse cx="${f(x)}" cy="${f(y + 5.6)}" rx="1.2" ry="1" fill="${ripe ? '#f0b400' : '#7fae36'}"/><ellipse cx="${f(x - 1.5)}" cy="${f(y - 2)}" rx="1.2" ry="2" fill="#fff" opacity=".55"/></g>`;
      });
    }
  }
  return s;
}

// ── bonsai: a twisted little tree in a dish, pads of foliage added as it grows ──
function bonsai(v: number, seed: number, id: string, color: Color, gold: boolean) {
  const g = grow(v), r = rng(seed + 5), pal = gold ? GOLD : DEEP;
  const h = 40 + 34 * g, w0 = 16 + 8 * g, dir = r() < 0.5 ? -1 : 1;
  const [pd, pl] = POT[color] || POT.orange;
  let s = `<defs><linearGradient id="${id}pt" x1="0" x2="1"><stop offset="0" stop-color="${pl}"/><stop offset="1" stop-color="${pd}"/></linearGradient></defs>`;
  const by = Y - 8;
  s += `<path d="M${f(X - 24 * dir)} ${by}C${f(X - 30 * dir)} ${f(by - h * 0.35)} ${f(X + 30 * dir)} ${f(by - h * 0.55)} ${f(X + 6 * dir)} ${f(by - h)}" fill="none" stroke="url(#${id}bk)" stroke-width="${f(w0 * 0.7)}" stroke-linecap="round"/>`;
  s += stroke(`M${f(X - 24 * dir)} ${by}C${f(X - 30 * dir)} ${f(by - h * 0.35)} ${f(X + 30 * dir)} ${f(by - h * 0.55)} ${f(X + 6 * dir)} ${f(by - h)}`, '#ffffff', 1.4, 'opacity=".18"');
  const pads = Math.min(7, 2 + Math.floor((v - 21) / 22));
  const spots = [[6, -1.05], [-26, -0.78], [34, -0.66], [-40, -0.52], [44, -0.92], [-14, -1.22], [24, -1.18]];
  let ps = '';
  for (let i = 0; i < pads; i++) {
    const [dx, ky] = spots[i], px = X + dx * dir * (0.8 + g * 0.4), py = by + h * ky;
    s += stroke(`M${f(X + 6 * dir * (i % 3))} ${f(by - h * (0.55 + i * 0.06))}Q${f((X + px) / 2)} ${f(py + 10)} ${f(px)} ${f(py + 4)}`, BARK[0], 3.2);
    const pr = 16 + 9 * g - i * 0.6;
    ps += crown(seed + i * 31, px, py, pr * 1.1, pr * 0.5, 16, pal, 0.4).s;
  }
  s += ps;
  // the dish
  s += `<ellipse cx="${X}" cy="${Y + 8}" rx="56" ry="7" fill="#000" opacity=".14"/><path d="M${X - 52} ${Y - 10}H${X + 52}L${X + 44} ${Y + 6}Q${X + 43} ${Y + 8} ${X + 40} ${Y + 8}H${X - 40}Q${X - 43} ${Y + 8} ${X - 44} ${Y + 6}Z" fill="url(#${id}pt)"/><rect x="${X - 55}" y="${Y - 14}" width="110" height="6" rx="3" fill="${pl}"/><ellipse cx="${X}" cy="${Y - 12}" rx="48" ry="2.4" fill="#6a4a30"/><rect x="${X - 46}" y="${Y - 6}" width="18" height="2.6" rx="1.3" fill="#fff" opacity=".35"/>`;
  if (v >= 50) for (let i = 0; i < 5; i++) s += `<ellipse cx="${f(X - 36 + r() * 72)}" cy="${f(Y - 12.5)}" rx="${f(3 + r() * 4)}" ry="1.6" fill="#5aa65e"/>`;
  return s;
}

// ── bamboo: a new segment with every vote, new stalks as it grows ──
function bamboo(v: number, seed: number, gold: boolean) {
  const r = rng(seed + 2), culms: string[] = [];
  const pal = gold ? { body: '#e8b92c', dark: '#b88a12', ring: '#9c7410', stripe: '#6fae4a' } : { body: '#6cbf5a', dark: '#3f9446', ring: '#2f7a3a', stripe: '' };
  const count = Math.min(5, 1 + Math.floor((v - 3) / 26));
  const leafPal = gold ? GOLD : GREEN;
  for (let j = 0; j < count; j++) {
    const born = 3 + j * 26, seg = 15 - j * 0.6, segs = Math.min(13 - j, 1 + Math.floor((v - born) * 0.55)), w = 7.5 - j * 0.6;
    const x0 = X + [0, -16, 15, -29, 28][j] + (r() - 0.5) * 4, lean = (r() - 0.5) * 0.12;
    let s = '', y = Y - 2;
    for (let k = 0; k < segs; k++) {
      const x = x0 + lean * (Y - y), x2 = x0 + lean * (Y - y + seg);
      s += `<path d="M${f(x - w / 2)} ${f(y)}L${f(x2 - w / 2)} ${f(y - seg + 1)}H${f(x2 + w / 2)}L${f(x + w / 2)} ${f(y)}Z" fill="${pal.body}"/>`;
      s += `<path d="M${f(x + w * 0.12)} ${f(y - 1)}L${f(x2 + w * 0.12)} ${f(y - seg + 2)}" stroke="${pal.dark}" stroke-width="${f(w * 0.3)}" opacity=".5"/>`;
      s += `<path d="M${f(x - w * 0.3)} ${f(y - 2)}L${f(x2 - w * 0.3)} ${f(y - seg + 3)}" stroke="#fff" stroke-width="1.2" opacity=".35"/>`;
      if (pal.stripe) s += `<path d="M${f(x + w * 0.2)} ${f(y - 3)}L${f(x2 + w * 0.2)} ${f(y - seg + 4)}" stroke="${pal.stripe}" stroke-width="1.1" opacity=".8"/>`;
      s += `<rect x="${f(x2 - w / 2 - 0.8)}" y="${f(y - seg)}" width="${f(w + 1.6)}" height="2.2" rx="1.1" fill="${pal.ring}"/>`;
      if (k >= 2 && k % 2 === 0) { // a spray of leaves at every other node
        const side = (k / 2) % 2 ? 1 : -1, lx = x2 + side * 2, ly = y - seg;
        s += stroke(`M${f(lx)} ${f(ly)}l${side * 9} -6`, pal.ring, 1.1);
        [0, 1, 2].forEach(q => { s += leaf(lx + side * 9, ly - 6, side * (70 + q * 22) + (r() - 0.5) * 10, 15 + r() * 6, 2.6, q === 1 ? leafPal.l : leafPal.m); });
      }
      y -= seg;
    }
    // the growing tip
    const tx = x0 + lean * (Y - y);
    s += leaf(tx, y + 1, -8, 10, 3, leafPal.l) + leaf(tx, y + 1, 18, 8, 2.6, leafPal.m);
    culms.push(s);
  }
  // back stalks first
  return [3, 1, 0, 2, 4].filter(j => j < culms.length).map(j => culms[j]).join('');
}

// ── lavender: a stem for every vote, purple spikes once it's young ──
function lavender(v: number, seed: number, gold: boolean) {
  const r = rng(seed + 9), g = grow(v);
  let s = '';
  const stems = Math.min(40, v - 4), spikes: string[] = [];
  const purple = gold ? ['#c49a2a', '#e8c25a', '#fff0a8'] : ['#6f4fb8', '#9271d6', '#c0a8f0'];
  for (let i = 0; i < stems; i++) {
    const a = (r() - 0.5) * 1.5 * (0.5 + Math.min(1, stems / 20) * 0.5), len = 40 + 70 * g * (0.75 + r() * 0.35) + Math.min(20, v);
    const ex = X + Math.sin(a) * len, ey = Y - 6 - Math.cos(a) * len;
    s += stroke(`M${f(X + (r() - 0.5) * 8)} ${Y - 6}Q${f(X + Math.sin(a) * len * 0.4)} ${f(Y - 6 - Math.cos(a) * len * 0.55)} ${f(ex)} ${f(ey)}`, v >= 21 ? '#6f9a5c' : '#5f9a4e', 1.9);
    if (v >= 21) {
      let sp = '';
      const n = 6 + Math.floor(r() * 4);
      for (let k = 0; k < n; k++) {
        const t = k / n, x = ex + Math.sin(a) * t * 16, y = ey - Math.cos(a) * t * 16;
        sp += `<ellipse cx="${f(x - 1.6)}" cy="${f(y)}" rx="2.3" ry="3" fill="${purple[k % 2]}"/><ellipse cx="${f(x + 1.6)}" cy="${f(y - 1)}" rx="2.1" ry="2.8" fill="${purple[(k + 1) % 2]}"/>`;
      }
      sp += `<ellipse cx="${f(ex + Math.sin(a) * 17)}" cy="${f(ey - Math.cos(a) * 17)}" rx="1.4" ry="2" fill="${purple[2]}"/>`;
      spikes.push(sp);
    } else spikes.push(`<ellipse cx="${f(ex)}" cy="${f(ey - 4)}" rx="2.2" ry="5" fill="#79ad62" transform="rotate(${f(a * 57)} ${f(ex)} ${f(ey)})"/>`);
  }
  // the low silvery leaves
  for (let i = 0; i < 26; i++) s += leaf(X + (r() - 0.5) * 34, Y - 3, (r() - 0.5) * 140, 16 + r() * 12 + g * 14, 2.8, v >= 21 ? (i % 3 === 0 ? '#7d9e70' : i % 3 === 1 ? '#97b78a' : '#b2cca5') : (i % 3 === 0 ? '#5f9a52' : i % 3 === 1 ? '#78b066' : '#94c47f'));
  return s + spikes.join('');
}

// ── sunflowers: a new flower every 40 votes ──
function sunflower(v: number, seed: number, gold: boolean) {
  const r = rng(seed + 4), g = grow(v), count = Math.min(5, 1 + Math.floor((v - 7) / 40));
  const order = [0, 1, 2, 3, 4].slice(0, count).sort((a, b) => [2, 0, 1, 3, 4][a] - [2, 0, 1, 3, 4][b]);
  let back = '', front = '';
  order.forEach(j => {
    const age = v - 7 - j * 40, h = Math.min(170, 46 + age * 3.2) * [1, 0.8, 0.9, 0.66, 0.74][j] + 20 * g, x0 = X + [0, -22, 22, -38, 38][j], tx = x0 + (r() - 0.5) * 6 + [0, -22, 22, -30, 30][j];
    const ty = Y - h;
    let s = stroke(`M${f(x0)} ${Y - 2}Q${f(x0 + (r() - 0.5) * 10)} ${f(Y - h * 0.5)} ${f(tx)} ${f(ty)}`, '#4b8f3e', 4 - j * 0.3);
    const leaves = Math.min(5, 1 + Math.floor(age / 6));
    for (let k = 0; k < leaves; k++) { const t = 0.22 + k * 0.15, side = k % 2 ? 1 : -1, lx = x0 + (tx - x0) * t, ly = Y - h * t; s += leaf(lx, ly, side * 62, 22 - k * 2, 11 - k, k % 2 ? GREEN.m : GREEN.l, GREEN.h); }
    if (age + 7 < 21) s += `<ellipse cx="${f(tx)}" cy="${f(ty - 4)}" rx="6" ry="8" fill="#5aa04a"/>${[0, 1, 2, 3, 4].map(q => leaf(tx, ty, -60 + q * 30, 9, 3, '#6ab655')).join('')}`;
    else {
      const R = 12 + Math.min(1, age / 80) * 7 + g * 2, tilt = (tx - X) * 0.6;
      let head = '';
      for (let p = 0; p < 22; p++) head += `<ellipse cy="${f(-R * 0.98)}" rx="${f(R * 0.2)}" ry="${f(R * 0.5)}" fill="${p % 2 ? (gold ? '#ffd84d' : '#ffc21a') : (gold ? '#ffe98a' : '#ffd23f')}" transform="rotate(${f(p * 16.4)})"/>`;
      head += `<circle r="${f(R * 0.62)}" fill="#6b3d1c"/><circle r="${f(R * 0.48)}" fill="#7d4a22"/>`;
      for (let q = 0; q < 34; q++) { const rr = Math.sqrt(q / 34) * R * 0.55, an = q * 2.39996; head += `<circle cx="${f(Math.cos(an) * rr)}" cy="${f(Math.sin(an) * rr)}" r=".9" fill="#a8743c"/>`; }
      s += `<g transform="translate(${f(tx)} ${f(ty)}) rotate(${f(tilt)}) scale(1 .92)">${head}</g>`;
    }
    if (j >= 3 || j === 1) back += s; else front += s;
  });
  return back + front;
}

// ── rose bush: a leafy bush, buds that open into roses in the habit's colour ──
function rose(v: number, seed: number, color: Color, gold: boolean) {
  const r = rng(seed + 8), g = grow(v), [dk, md, lt] = gold ? ['#b9820f', '#f0bf3a', '#fff0a0'] : (BLOOM[color] || BLOOM.red);
  const w = 22 + 36 * g + Math.min(14, v * 0.6), h = 30 + 56 * g + Math.min(18, v);
  let s = '';
  for (let i = 0; i < 9; i++) { const a = -1.1 + i * 0.27; s += stroke(`M${X} ${Y - 3}Q${f(X + Math.sin(a) * w * 0.4)} ${f(Y - h * 0.5)} ${f(X + Math.sin(a) * w)} ${f(Y - h * (0.6 + 0.4 * Math.cos(a)))}`, '#3f7a3c', 1.8); }
  const leaves = Math.min(70, 10 + v * 2);
  for (let i = 0; i < leaves; i++) {
    const t = r(), a = (r() - 0.5) * 2.4, x = X + Math.sin(a) * w * (0.3 + 0.7 * t), y = Y - 6 - h * (0.25 + 0.75 * t) * Math.cos(a * 0.6);
    s += leaf(x, y, a * 57 + (r() - 0.5) * 60, 9 + r() * 3, 5, i % 3 === 0 ? DEEP.l : i % 3 === 1 ? DEEP.m : DEEP.d, DEEP.h);
  }
  const opened = v >= 21 ? Math.min(14, 2 + Math.floor((v - 21) / 8)) : 0, buds = v >= 7 ? Math.min(5, 1 + Math.floor((v - 7) / 4)) : 0;
  const spots: [number, number][] = [];
  const rs = rng(seed + 81);
  for (let i = 0; i < opened + buds; i++) { const a = (rs() - 0.5) * 2.2, t = 0.55 + rs() * 0.45; spots.push([X + Math.sin(a) * w * t, Y - 8 - h * t * Math.cos(a * 0.5)]); }
  spots.forEach(([x, y], i) => {
    if (i < opened) {
      const R = 6.4 + rs() * 2;
      s += `<g transform="translate(${f(x)} ${f(y)})">${[0, 72, 144, 216, 288].map(a => `<ellipse cy="${f(-R * 0.55)}" rx="${f(R * 0.6)}" ry="${f(R * 0.62)}" fill="${md}" transform="rotate(${a + 36})"/>`).join('')}`
        + `<circle r="${f(R * 0.62)}" fill="${dk}"/><path d="M${f(-R * 0.4)} 0A${f(R * 0.4)} ${f(R * 0.4)} 0 1 1 ${f(R * 0.2)} ${f(R * 0.3)}" fill="none" stroke="${lt}" stroke-width="1.3"/><path d="M${f(-R * 0.15)} ${f(-R * 0.05)}A${f(R * 0.18)} ${f(R * 0.18)} 0 1 1 ${f(R * 0.1)} ${f(R * 0.12)}" fill="none" stroke="${lt}" stroke-width="1"/>`
        + `<ellipse cx="${f(-R * 0.35)}" cy="${f(-R * 0.55)}" rx="${f(R * 0.3)}" ry="${f(R * 0.16)}" fill="#fff" opacity=".35"/></g>`;
    } else s += `<g transform="translate(${f(x)} ${f(y)})"><ellipse cy="-3" rx="3" ry="4.4" fill="${md}"/><path d="M-3.4 -1Q0 3 3.4 -1L2 2Q0 3.5 -2 2Z" fill="${DEEP.m}"/></g>`;
  });
  return s;
}

// ── fern: a new frond every few votes, the newest still uncurling ──
function fern(v: number, seed: number, gold: boolean) {
  const r = rng(seed + 6), g = grow(v), pal = gold ? GOLD : GREEN;
  const n = Math.min(16, 2 + Math.floor(v / 5));
  const fronds: { a: number; len: number; k: number }[] = [];
  for (let i = 0; i < 16; i++) fronds.push({ a: (r() - 0.5) * 2.5, len: 0.75 + r() * 0.35, k: i });
  let s = '';
  fronds.slice(0, n).sort((p, q) => Math.abs(q.a) - Math.abs(p.a)).forEach(fr => {
    const L = (40 + 90 * g + Math.min(30, v)) * fr.len, a = fr.a, young = fr.k === n - 1 && v % 5 < 3;
    const ex = X + Math.sin(a) * L, ey = Y - 6 - Math.cos(a) * L * 0.95 + Math.abs(Math.sin(a)) * L * 0.3;
    const cx = X + Math.sin(a) * L * 0.35, cy = Y - 6 - L * 0.75;
    if (young) { // a fiddlehead, still curled
      const yx = X + Math.sin(a) * L * 0.45, yy = Y - 6 - L * 0.5;
      s += stroke(`M${X} ${Y - 6}Q${f(X + Math.sin(a) * L * 0.2)} ${f(Y - L * 0.4)} ${f(yx)} ${f(yy)}`, pal.d, 2.2) + `<circle cx="${f(yx + 3)}" cy="${f(yy)}" r="4.2" fill="none" stroke="${pal.m}" stroke-width="2.6"/>`;
      return;
    }
    s += stroke(`M${X} ${Y - 6}Q${f(cx)} ${f(cy)} ${f(ex)} ${f(ey)}`, pal.d, 1.8);
    const pairs = 13;
    for (let p = 1; p <= pairs; p++) {
      const t = p / (pairs + 1), it = 1 - t;
      const px = it * it * X + 2 * it * t * cx + t * t * ex, py = it * it * (Y - 6) + 2 * it * t * cy + t * t * ey;
      const dx = 2 * it * (cx - X) + 2 * t * (ex - cx), dy = 2 * it * (cy - Y + 6) + 2 * t * (ey - cy), ang = Math.atan2(dy, dx) * 57.3;
      const len = (1 - t * 0.7) * (12 + 9 * g);
      s += leaf(px, py, ang + 90 - 40, len, len * 0.36, p % 2 ? pal.m : pal.l) + leaf(px, py, ang + 90 + 40 + 180, len, len * 0.36, p % 2 ? pal.l : pal.m);
    }
  });
  return s;
}

let uid = 0;
/** One plant at `votes` votes, as SVG markup (soil and plant are separate so only the plant sways) */
export function plantArt(sp: Species, votes: number, seedKey: string, color: Color, season: Season = 'summer') {
  SEASON = season;
  const seed = hash(seedKey), id = 'gp' + (uid++).toString(36), gold = votes >= 365;
  const bark = sp === 'sakura' ? DARKBARK : BARK;
  const defs = `<defs><linearGradient id="${id}bk" x1="0" x2="1"><stop offset="0" stop-color="${bark[2]}"/><stop offset=".55" stop-color="${bark[1]}"/><stop offset="1" stop-color="${bark[0]}"/></linearGradient>`
    + `<radialGradient id="${id}gl"><stop offset="0" stop-color="#fff3b0" stop-opacity=".95"/><stop offset=".5" stop-color="#ffe066" stop-opacity=".4"/><stop offset="1" stop-color="#ffd84d" stop-opacity="0"/></radialGradient></defs>`;
  const ground = sp === 'bonsai' && votes >= 21 ? '' : soil(rng(seed + 1), votes > 0 && votes < 7) + (season === 'winter' ? SNOW_MOUND : '');
  const hue = sp === 'sakura' && votes < 21 ? GREEN : sp === 'lemon' || sp === 'bonsai' ? DEEP : GREEN;
  let plant = '';
  if (votes <= 0) plant = '';
  else if (votes < 7 && sp !== 'bamboo') plant = seedling(votes, seed, hue, sp);
  else switch (sp) {
    case 'oak': case 'sakura': case 'lemon': plant = votes < 21 ? sapling(votes, seed, hue, bark) : tree(sp, votes, seed, id, gold); break;
    case 'bonsai': plant = votes < 21 ? sapling(votes, seed, hue, bark) : bonsai(votes, seed, id, color, gold); break;
    case 'bamboo': plant = votes < 3 ? seedling(votes, seed, GREEN, sp) : bamboo(votes, seed, gold); break;
    case 'lavender': plant = lavender(votes, seed, gold); break;
    case 'sunflower': plant = sunflower(votes, seed, gold); break;
    case 'rose': plant = rose(votes, seed, color, gold); break;
    case 'fern': plant = fern(votes, seed, gold); break;
  }
  const glow = gold ? `<ellipse class="g-glow" cx="${X}" cy="${Y - 90}" rx="92" ry="98" fill="url(#${id}gl)"/>` : '';
  return { defs: defs + glow, ground, plant };
}

/** An empty, freshly dug bed waiting for its plant (the empty garden) */
export const bedArt = (key: string, season: Season = 'summer') => soil(rng(hash(key) + 1), true) + (season === 'winter' ? SNOW_MOUND : '');
const SNOW_MOUND = `<path d="M${X - 40} ${Y + 1}Q${X} ${Y - 12} ${X + 40} ${Y + 1}Q${X} ${Y - 4} ${X - 40} ${Y + 1}Z" fill="var(--snowcap, #fbfdff)" opacity=".92"/>`;

/** About how tall a plant stands above the soil (for fitting its box; drawing may spill a little) */
export function plantHeight(sp: Species, v: number) {
  const g = grow(v);
  if (v <= 0) return 24;
  if (v < 3) return 34;
  if (v < 7 && sp !== 'bamboo') return 24 + (v - 3) * 10 + (v >= 5 ? 16 : 20);
  switch (sp) {
    case 'oak': case 'sakura': case 'lemon': case 'bonsai':
      if (v < 21) return 38 + (v - 7) * 3.2 + 22;
      if (sp === 'oak') return 56 + 66 * g + 1.05 * (32 + 40 * g);
      if (sp === 'sakura') return 58 + 60 * g + 0.97 * (34 + 40 * g);
      if (sp === 'lemon') return 40 + 40 * g + 1.44 * (30 + 30 * g);
      return 8 + 1.22 * (40 + 34 * g) + 18;
    case 'bamboo': return Math.min(13, 1 + Math.floor((v - 3) * 0.55)) * 15 + 16;
    case 'lavender': return 6 + 40 + 77 * g + Math.min(20, v) + (v >= 21 ? 18 : 6);
    case 'sunflower': return Math.min(170, 46 + (v - 7) * 3.2) + 20 * g + (v >= 21 ? 22 : 10);
    case 'rose': return 30 + 56 * g + Math.min(18, v) + 10;
    case 'fern': return 6 + (40 + 90 * g + Math.min(30, v)) * 1.05;
  }
}
