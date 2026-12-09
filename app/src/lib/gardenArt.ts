// Garden plants, drawn as SVG from code (no image files). Each habit's plant has its own shape
// (seeded from the habit id) and grows with every vote: a leaf, a bamboo segment, a flower.
// Everything that already exists keeps its place as more is added, so growth reads as growth.
// Drawing box: 200 x 260, the plant stands on the soil at (100, 236).
import type { Species } from './garden';
import type { Color } from './types';
import { SLOTS, giftsAt } from './gifts';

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

// ── today: a plant blooms once its habit is done, waits in bud until then, and rests when nothing's due ──
export type Today = 'bloom' | 'bud' | 'rest';
type Spot = { x: number; y: number; r?: number; from?: number }; // from: grows on its own little stem, up from this height
let OPEN = true;         // sunflowers, roses and lavender open and close their own flowers
let SPOTS: Spot[] = [];  // where the other plants carry today's flowers (set as each one is drawn)
/** up to n of these spots, not crowded together */
function apart(list: Spot[], n: number, gap: number) {
  const out: Spot[] = [];
  for (const p of list) if (out.length < n && out.every(q => Math.hypot(q.x - p.x, q.y - p.y) >= gap)) out.push(p);
  return out;
}
/** a ring of n oval petals as one path (far fewer shapes to draw) */
function petalsD(dist: number, rx: number, ry: number, n: number, from = 0, step = 1) {
  let d = '';
  for (let i = from; i < n; i += step) {
    const a = i * 360 / n, t = a * Math.PI / 180, at = (k: number) => `${f(Math.sin(t) * k)} ${f(-Math.cos(t) * k)}`;
    d += `M${at(dist - ry)}A${f(rx)} ${f(ry)} ${f(a)} 1 1 ${at(dist + ry)}A${f(rx)} ${f(ry)} ${f(a)} 1 1 ${at(dist - ry)}Z`;
  }
  return d;
}
function todaysFlowers(color: Color, open: boolean) {
  const [dk, md, lt] = BLOOM[color] || BLOOM.red, rim = color === 'mint' ? dk : '#fff';
  return SPOTS.map(({ x, y, r = 7, from }, i) => {
    const stem = from === undefined ? '' : stroke(`M${f(x - 2)} ${f(from)}Q${f(x - 4)} ${f((from + y) / 2)} ${f(x)} ${f(y)}`, '#4f9a5a', 1.5);
    const body = open
      ? `<path d="${petalsD(r * 0.58, r * 0.47, r * 0.56, 5)}" fill="${md}" stroke="${rim}" stroke-width=".7"/><path d="${petalsD(r * 0.5, r * 0.17, r * 0.36, 5)}" fill="${lt}" opacity=".85"/>`
        + `<circle r="${f(r * 0.34)}" fill="#ffe27a"/><circle r="${f(r * 0.17)}" fill="#f0a818"/>`
      : `<g transform="rotate(${i % 2 ? 14 : -14}) scale(${f(r / 7)})"><ellipse cy="-3" rx="2.7" ry="4.2" fill="${md}" stroke="${rim}" stroke-width=".5"/><path d="M-3.3 -1.6Q0 1.6 3.3 -1.6L2 2.2Q0 3.6 -2 2.2Z" fill="#4f9a5a"/></g>`;
    return `${stem}<g transform="translate(${f(x)} ${f(y)})"><g${open ? ` class="g-fl" style="--i:${i}"` : ''}>${body}</g></g>`;
  }).join('');
}

// ── every 7 votes: something new you can see (see gifts.ts) ──
let FRESH = 0;   // how many are new since the last visit (those arrive with a little glow)
let GLOW = '';
type Gift = { i: number; gold: boolean; fresh: boolean; born: number };
function gifts(v: number): Gift[] {
  const n = giftsAt(v), gold = Math.max(0, n - SLOTS);
  return Array.from({ length: Math.min(SLOTS, n) }, (_, i) => ({ i, gold: i < gold, fresh: (i < gold ? SLOTS + i : i) >= n - FRESH, born: 21 + i * 7 }));
}
function gift(g: { fresh: boolean; gold: boolean }, x: number, y: number, k: number, rot: number, body: string, shine: [number, number] | null = [4, -6]) {
  const halo = g.fresh ? `<circle class="g-halo" cx="${f(shine ? shine[0] - 4 : 0)}" cy="${f(shine ? shine[1] + 6 : 0)}" r="20" fill="url(#${GLOW})"/>` : '';
  const star = g.gold && shine ? `<path transform="translate(${f(shine[0])} ${f(shine[1])})" d="M0 -4l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" fill="#fffbe0"/>` : '';
  return `<g transform="translate(${f(x)} ${f(y)})"><g${g.fresh ? ' class="g-new"' : ''}>${halo}<g transform="rotate(${f(rot)}) scale(${f(k)})">${body}</g>${star}</g></g>`;
}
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

// ── Every plant is its own from the first vote: its own seed, first leaves, sapling and bed ──

type Kind = 'oval' | 'oak' | 'pointed' | 'round' | 'heart';
// right half of each leaf outline as quadratic curves [control k, t, end k, t] (k: of the width, t: of the length)
const OUTLINE: Record<Exclude<Kind, 'oval'>, number[][]> = {
  oak: [[0.95, 0.08, 0.85, 0.24], [0.4, 0.33, 0.95, 0.46], [0.48, 0.56, 0.8, 0.67], [0.42, 0.77, 0.55, 0.85], [0.35, 0.97, 0, 1]],
  pointed: [[0.95, 0.15, 0.8, 0.5], [0.55, 0.85, 0, 1]],
  round: [[1.15, 0.12, 1, 0.5], [0.85, 0.95, 0, 1]],
  heart: [[1.25, -0.08, 1.05, 0.35], [0.8, 0.85, 0, 1]]
};
function leafPath(kind: Kind, l: number, w: number) {
  if (kind === 'oval') return leafD(l, w);
  const segs = OUTLINE[kind], P = (k: number, t: number, m = 1) => `${f(m * w * k)} ${f(-l * t)}`;
  let d = 'M0 0';
  segs.forEach(([ck, ct, ak, at]) => { d += `Q${P(ck, ct)} ${P(ak, at)}`; });
  for (let i = segs.length - 1; i >= 0; i--) { const prev = i ? segs[i - 1] : [0, 0, 0, 0]; d += `Q${P(segs[i][0], segs[i][1], -1)} ${P(prev[2], prev[3], -1)}`; }
  return d + 'Z';
}
const leafK = (kind: Kind, x: number, y: number, rot: number, l: number, w: number, fill: string, vein = '') =>
  `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="${leafPath(kind, l, w)}" fill="${fill}"/>${vein ? `<path d="M0 -1V${f(-l * 0.82)}" stroke="${vein}" stroke-width="${f(Math.max(0.5, w * 0.13))}" stroke-linecap="round" opacity=".55"/>` : ''}</g>`;
const at = (x: number, y: number, k: number, rot: number, body: string) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot}) scale(${k})">${body}</g>`;
const SILVER = ['#7d9e70', '#97b78a', '#b2cca5'];

// the seeds, each recognisable at a glance
const ACORN_CAP = `<path d="M-4.9 -.4Q0 -6.6 4.9 -.4Q0 1 -4.9 -.4Z" fill="#6b4626"/><path d="M-3 -2.4H3M-2.2 -3.8H2.2" stroke="#8a5d36" stroke-width=".7"/>`;
const ACORN = `<ellipse cy="2.2" rx="4" ry="5" fill="#b98143"/><ellipse cx="-1.3" cy="1.6" rx="1.1" ry="2.6" fill="#dcae74" opacity=".8"/>${ACORN_CAP}<rect x="-.6" y="-7" width="1.2" height="2.8" rx=".6" fill="#6b4626"/>`;
const CHERRIES = `<path d="M-3.2 0Q-2.6 -6 1 -10M3.2 -.4Q2.4 -6 1 -10" stroke="#5f7d2e" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M1 -10q4 -2 7 1q-4 2 -7 -1Z" fill="#5aa04a"/><circle cx="-3.2" cy="1.6" r="3.4" fill="#b81d3a"/><circle cx="3.4" cy="1" r="3.2" fill="#e03a55"/><circle cx="-4.3" cy=".5" r="1" fill="#fff" opacity=".65"/><circle cx="2.4" cy="0" r=".9" fill="#fff" opacity=".65"/>`;
const PIT = `<ellipse rx="3.4" ry="2.6" fill="#e6d2a8"/><path d="M-3 0Q0 -1 3 0" stroke="#bfa27a" stroke-width=".7" fill="none"/>`;
const LEMON = `<path d="M-7 0Q-6 -5 0 -5Q6 -5 7 0Q6 5 0 5Q-6 5 -7 0Z" fill="#ffd21f"/><ellipse cx="-7.4" rx="1.3" ry="1" fill="#f0b400"/><ellipse cx="7.4" rx="1.3" ry="1" fill="#f0b400"/><ellipse cx="-2" cy="-2.2" rx="2.6" ry="1.1" fill="#fff" opacity=".55"/><path d="M4 -4q3 -4 7 -3q-3 3 -7 3Z" fill="#2e8a4f"/>`;
const BERRIES = `<path d="M0 -5L-3 0M0 -5L3 0M0 -5V2" stroke="#5f4128" stroke-width=".9"/><circle cx="-3.2" cy="1" r="3" fill="#b81d3a"/><circle cx="3.2" cy="1" r="3" fill="#e03a55"/><circle cy="4" r="3" fill="#d02a45"/>`;
const MUSHROOM = `<rect x="-1.5" y="-6" width="3" height="7" rx="1.2" fill="#f2ead8"/><path d="M-6 -4.5Q0 -13 6 -4.5Q0 -2.6 -6 -4.5Z" fill="#c8483a"/><circle cx="-2" cy="-7" r="1" fill="#fff"/><circle cx="1.9" cy="-6.2" r=".8" fill="#fff"/>`;
/** the same thing in gold */
const gilt = (s: string) => s.replace(/#b98143|#b81d3a|#c8483a/g, '#dca52a').replace(/#e03a55|#d02a45|#dcae74/g, '#ffd84d').replace(/#ffd21f/g, '#ff9f1a').replace(/#f0b400/g, '#e07f00').replace(/#6b4626/g, '#9c7410');
const CONE = `<path d="M0 -8Q5 -6 5 0Q4 6 0 7Q-4 6 -5 0Q-5 -6 0 -8Z" fill="#8a5a32"/><path d="M-4 -3L0 -1L4 -3M-4.6 1L0 3L4.6 1M-3 5L0 6.6L3 5" stroke="#5e3a1e" stroke-width=".9" fill="none"/>`;
const SUNSEED = `<path d="M0 -7Q4 -4 3.4 2Q2.6 6 0 7Q-2.6 6 -3.4 2Q-4 -4 0 -7Z" fill="#2c2a28"/><path d="M-1.5 -5L-1.7 5.6M1.5 -5L1.7 5.6M0 -6.4V6.6" stroke="#ebe6d8" stroke-width=".75"/>`;
const HIP = `<path d="M0 -6Q5 -5 5 1Q4.5 6 0 6.4Q-4.5 6 -5 1Q-5 -5 0 -6Z" fill="#d9481f"/><ellipse cx="-1.8" cy="-1.5" rx="1.2" ry="2.2" fill="#ffb08a" opacity=".6"/><path d="M0 -6l-3 -3M0 -6l3 -3.4M0 -6l-.4 -4M0 -6l-4.4 -1.2M0 -6l4.6 -1" stroke="#5e6b2e" stroke-width="1" stroke-linecap="round"/>`;
const fiddle = (x: number, y: number, k: number, flip = 1) => `<g transform="translate(${f(x)} ${f(y)}) scale(${f(k * flip)} ${f(k)})"><path d="M0 0Q-3 -9 1 -15Q6 -19 9 -15Q11 -11 7 -10Q4 -10 5 -13" fill="none" stroke="#3f9a52" stroke-width="2.8" stroke-linecap="round"/><circle cx="6.6" cy="-13" r="1.1" fill="#6fcd7f"/></g>`;
const shootCone = (x: number, y: number, h: number) =>
  `<path d="M${f(x - 6)} ${f(y)}Q${f(x - 5)} ${f(y - h * 0.55)} ${f(x)} ${f(y - h)}Q${f(x + 5)} ${f(y - h * 0.55)} ${f(x + 6)} ${f(y)}Z" fill="#b8b45e"/>`
  + `<path d="M${f(x - 6)} ${f(y)}Q${f(x - 5)} ${f(y - h * 0.55)} ${f(x)} ${f(y - h)}Q${f(x - 1)} ${f(y - h * 0.5)} ${f(x - 1)} ${f(y)}Z" fill="#8f8c40" opacity=".55"/>`
  + `<path d="M${f(x - 5)} ${f(y - h * 0.22)}Q${f(x)} ${f(y - h * 0.38)} ${f(x + 5)} ${f(y - h * 0.18)}M${f(x - 4)} ${f(y - h * 0.55)}Q${f(x)} ${f(y - h * 0.68)} ${f(x + 3.6)} ${f(y - h * 0.5)}" stroke="#7d7a34" stroke-width="1" fill="none"/>`
  + leaf(x, y - h + 1, 10, 7, 2, '#6cbf5a');
function sprig(x: number, y: number) {
  let s = stroke(`M${f(x - 10)} ${f(y + 1)}Q${f(x - 2)} ${f(y - 2)} ${f(x + 11)} ${f(y - 6)}`, '#7d9e70', 1.3);
  for (let k = 0; k < 7; k++) { const t = 0.4 + k * 0.09, cx = x - 10 + 21 * t, cy = y + 1 - 7 * t - 1; s += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="1.9" ry="1.3" fill="${k % 2 ? '#a07ee0' : '#7a56c4'}" transform="rotate(-18 ${f(cx)} ${f(cy)})"/>`; }
  return s;
}
function seedArt(sp: Species, x: number, y: number) {
  switch (sp) {
    case 'oak': return at(x, y - 3, 1.5, -18, ACORN);
    case 'sakura': return at(x, y - 3, 1.4, 0, CHERRIES);
    case 'lemon': return at(x, y - 3, 1.4, -10, LEMON);
    case 'bonsai': return at(x, y - 2, 1.3, 10, CONE);
    case 'bamboo': return shootCone(x, y + 4, 12);
    case 'lavender': return at(x, y - 2, 1.5, 0, sprig(0, 0));
    case 'sunflower': return at(x, y - 3, 1.5, -30, SUNSEED);
    case 'rose': return at(x, y - 3, 1.4, 12, HIP);
    case 'fern': return fiddle(x - 3, y + 3, 0.85);
  }
}

/** Votes 1 and 2: the seed on its little mound, then the first leaves breaking through */
function firstVotes(sp: Species, v: number) {
  const [dk, lt] = BEDS[sp].soil;
  let s = `<path d="M${X - 24} ${Y + 1}Q${X} ${Y - 17} ${X + 24} ${Y + 1}Z" fill="${dk}"/><path d="M${X - 16} ${Y - 2}Q${X} ${Y - 14} ${X + 16} ${Y - 2}Z" fill="${lt}"/>`;
  SPOTS = [{ x: X + 21, y: Y - 19, r: 6.5, from: Y - 2 }];
  if (v === 1) return s + seedArt(sp, X, Y - 9);
  const T = Y - 22;
  const stem = (c: string, w = 2.6, top = T) => stroke(`M${X} ${Y - 7}Q${X - 2} ${f((Y - 7 + top) / 2)} ${X + 1} ${top}`, c, w);
  switch (sp) {
    case 'oak': s += at(X + 12, Y - 6, 1, 20, ACORN_CAP) + stem('#6f7a3a') + leafK('oak', X + 1, T, -46, 12, 5.4, GREEN.m, GREEN.h) + leafK('oak', X + 1, T, 44, 12, 5.4, GREEN.l, GREEN.h); break;
    case 'sakura': s += at(X - 11, Y - 6, 0.9, 0, PIT) + stem('#7a3f3a') + leafK('pointed', X + 1, T, -48, 11, 4.2, GREEN.m, GREEN.h) + leafK('pointed', X + 1, T, 46, 11, 4.2, GREEN.l, GREEN.h); break;
    case 'lemon': s += stem('#3f7a3c') + leafK('round', X + 1, T, -50, 9.5, 4.6, DEEP.m, DEEP.h) + leafK('round', X + 1, T, 50, 9.5, 4.6, DEEP.l, DEEP.h); break;
    case 'sunflower': s += stem('#6aa84f', 3.2, Y - 19) + leafK('round', X + 1, Y - 19, -72, 12, 5.4, GREEN.l, GREEN.h) + leafK('round', X + 1, Y - 19, 70, 12, 5.4, GREEN.m, GREEN.h) + at(X - 10, Y - 25, 0.6, -60, SUNSEED); break;
    case 'rose': s += stem('#7a3a30') + `<path d="M${X - 1} ${Y - 12}l-3.4 -.6l3 -1.8Z" fill="#7a3a30"/><path d="M${X} ${Y - 17}l3.4 -.8l-2.8 -1.8Z" fill="#7a3a30"/>`
      + leaf(X + 1, T, -55, 8, 3.6, '#a04a3a', DEEP.h) + leaf(X + 1, T, 55, 8, 3.6, DEEP.l, DEEP.h) + leaf(X + 1, T, 0, 9.5, 4, DEEP.m, DEEP.h); break;
    case 'lavender': for (let i = 0; i < 5; i++) s += leaf(X + (i - 2) * 1.2, Y - 8, -60 + i * 30, 11, 2.2, SILVER[i % 3]); break;
    case 'fern': s += fiddle(X + 3, Y - 6, 1.25) + fiddle(X - 3, Y - 6, 0.8, -1); break;
    case 'bamboo': s += shootCone(X, Y - 5, 16); break;
    default: break;
  }
  return s;
}

/** Votes 3–6 for the trees and sunflowers: taller each time, one more pair of the plant's own leaves */
const STYLE: Record<'oak' | 'sakura' | 'lemon' | 'sunflower', { kind: Kind; stem: string; pal: Pal; l: number; w: number }> = {
  oak: { kind: 'oak', stem: '#6f7a3a', pal: GREEN, l: 1.15, w: 1.15 },
  sakura: { kind: 'pointed', stem: '#7a3f3a', pal: GREEN, l: 1.05, w: 0.85 },
  lemon: { kind: 'round', stem: '#3f7a3c', pal: DEEP, l: 0.85, w: 1.05 },
  sunflower: { kind: 'heart', stem: '#5c9a46', pal: GREEN, l: 1.1, w: 1.15 }
};
const BUD: Partial<Record<Species, string>> = { sakura: '#ffb7c9', lemon: '#fffaf0' };
function sprout(sp: 'oak' | 'sakura' | 'lemon' | 'sunflower', v: number, seed: number) {
  const st = STYLE[sp], hue = st.pal, r = rng(seed + 7);
  const h = 24 + (v - 3) * 10, tx = X + (r() - 0.5) * 6;
  const L = (x: number, y: number, rot: number, l: number, w: number, c: string) => leafK(st.kind, x, y, rot, l * st.l, w * st.w, c, hue.h);
  let s = '';
  if (sp === 'oak' && v <= 4) s += at(X + 13, Y - 4, 1, 15, ACORN_CAP); // the acorn's cap, still on the soil
  s += stroke(`M${X} ${Y - 2}Q${X - 3} ${f(Y - h * 0.55)} ${f(tx)} ${f(Y - h)}`, st.stem, 2.8 + (v - 3) * 0.25 + (sp === 'sunflower' ? 0.9 : 0));
  if (sp === 'sunflower') s += leafK('round', X, Y - 9, -78, 11, 5, GREEN.l, GREEN.h) + leafK('round', X, Y - 9, 76, 11, 5, GREEN.m, GREEN.h); // its first round leaves stay low
  const n = (v - 2) * 2 - 1;
  for (let i = 0; i < n; i++) {
    const t = 0.28 + i * (0.6 / Math.max(1, n)), side = i % 2 ? 1 : -1;
    s += L(X + (tx - X) * t - 1, Y - h * t, side * (52 + r() * 12), 11 + (v - 3) * 1.2, 4.8, i % 3 ? hue.m : hue.l);
  }
  SPOTS = [{ x: tx, y: Y - h - 6, r: 7.5 }];
  const bud = BUD[sp];
  if (bud && v >= 5) {
    s += L(tx, Y - h + 2, -40, 10, 4.4, hue.m) + L(tx, Y - h + 2, 40, 10, 4.4, hue.l)
      + `<ellipse cx="${f(tx)}" cy="${f(Y - h - 5)}" rx="${v === 5 ? 3.6 : 4.6}" ry="${v === 5 ? 5 : 6.4}" fill="${bud}" stroke="#4f9a5a" stroke-width=".8"/>`
      + leaf(tx, Y - h, -22, 6, 2.6, '#4f9a5a') + leaf(tx, Y - h, 22, 6, 2.6, '#4f9a5a');
  } else if (sp === 'sunflower' && v >= 5) { // a green flower bud, a star of sepals
    s += L(tx, Y - h + 3, -50, 10, 4.4, hue.m) + L(tx, Y - h + 3, 50, 10, 4.4, hue.l);
    for (let k = 0; k < 7; k++) s += leaf(tx, Y - h - 4, k * 51, 5.4, 2.2, '#4f9a3f');
    s += `<circle cx="${f(tx)}" cy="${f(Y - h - 4)}" r="${v === 5 ? 3.4 : 4.2}" fill="#5aa04a"/>`;
  } else {
    const l = 14 + (v - 3) * 1.4;
    s += L(tx, Y - h, -48, l, 6, hue.m) + L(tx, Y - h, 48, l, 6, hue.l) + L(tx, Y - h, 0, l * 0.8, 4.6, hue.l);
  }
  return s;
}

/** Votes 7–20 for the trees: a thin trunk and a leaf of its own kind for every vote */
function sapling(sp: 'oak' | 'sakura' | 'lemon', v: number, seed: number) {
  const st = STYLE[sp], pal = leavesFor(sp, seed), bark = sp === 'sakura' ? DARKBARK : BARK;
  const r = rng(seed + 11), h = (38 + (v - 7) * 3.2) * (sp === 'lemon' ? 0.85 : 1);
  const tx = X + (r() - 0.5) * 10 + (sp === 'sakura' ? (seed % 2 ? 9 : -9) : 0);
  let s = stroke(`M${X} ${Y - 2}Q${f(X + (r() - 0.5) * 12 + (sp === 'sakura' ? (tx - X) * -0.8 : 0))} ${f(Y - h * 0.5)} ${f(tx)} ${f(Y - h)}`, bark[1], (3.4 + (v - 7) * 0.15) * (sp === 'oak' ? 1.25 : 1));
  const spots: [number, number][] = [];
  const count = Math.round((v - 4) * (sp === 'lemon' ? 1.4 : 1));
  for (let i = 0; i < count; i++) {
    const t = 0.3 + 0.7 * (i / Math.max(1, count)), side = i % 2 ? 1 : -1, x = X + (tx - X) * t, y = Y - h * t;
    s += stroke(`M${f(x)} ${f(y)}l${side * 5} -3`, bark[1], 1.2) + leafK(st.kind, x + side * 5, y - 3, side * (50 + r() * 20), (10 + r() * 3) * st.l, 4.6 * st.w, i % 3 ? pal.m : pal.l, pal.h);
    spots.push([x + side * 9, y - 8]);
  }
  s += leafK(st.kind, tx, Y - h, -25, 13 * st.l, 6 * st.w, pal.m, pal.h) + leafK(st.kind, tx, Y - h, 20, 14 * st.l, 6 * st.w, pal.l, pal.h);
  SPOTS = apart([{ x: tx, y: Y - h - 6 }, ...spots.map(([x, y]) => ({ x, y })).reverse()], 5, 11);
  // the first flowers show what it will be
  if (sp === 'sakura' && v >= 14 && (SEASON === 'spring' || SEASON === 'summer')) spots.slice(-Math.min(6, v - 13)).forEach(([x, y]) => { s += flower5(x, y, 3.2, '#ffd0de', '#f06d95'); });
  if (sp === 'lemon' && v >= 14) spots.slice(-Math.min(4, v - 13)).forEach(([x, y]) => { s += flower5(x, y, 2.8, '#fff', '#ffd84d'); });
  return s;
}

// ── each plant's own bed: its soil, its edging and what lies around it ──
type Bed = { soil: [string, string, string]; grass: [string, string] | null; tufts: number; tall: number; flower: boolean };
const BEDS: Record<Species, Bed> = {
  oak: { soil: ['#7a5236', '#9a6a45', '#b98a62'], grass: ['#3f9a52', '#57b765'], tufts: 4, tall: 1, flower: true },
  sakura: { soil: ['#7a5236', '#9a6a45', '#b98a62'], grass: ['#4fa860', '#6cc078'], tufts: 4, tall: 0.8, flower: false },
  lemon: { soil: ['#9a663a', '#c08a55', '#e2b47e'], grass: ['#5c9e4a', '#7cb85a'], tufts: 3, tall: 0.8, flower: true },
  bonsai: { soil: ['#6a4a30', '#7d5a3c', '#9a7452'], grass: null, tufts: 0, tall: 0, flower: false },
  bamboo: { soil: ['#5a4030', '#745239', '#927052'], grass: ['#3d8f4c', '#59ad5e'], tufts: 6, tall: 1.7, flower: false },
  lavender: { soil: ['#a3845c', '#c6a97f', '#f1e9da'], grass: ['#93a85e', '#b3c27a'], tufts: 4, tall: 0.9, flower: false },
  sunflower: { soil: ['#5c3a22', '#7a4e2e', '#9a6a45'], grass: ['#3f9a52', '#57b765'], tufts: 4, tall: 1, flower: true },
  rose: { soil: ['#6a4230', '#87583a', '#b07a50'], grass: null, tufts: 0, tall: 0, flower: false },
  fern: { soil: ['#4a3a2a', '#5e4934', '#6fae5a'], grass: null, tufts: 0, tall: 0, flower: false }
};
/** The little flowers of each season, in soft colours: around every bed and along the path, from day one */
export const SMALL_FLOWERS: Record<Season, string[]> = {
  spring: ['#ffc4d6', '#ffffff', '#ffe58a', '#cdb8ff'], summer: ['#ffffff', '#ffb0c6', '#c3b2ff', '#ffd76e'],
  autumn: ['#e58bc9', '#f4744f', '#fff6e0', '#b184e0'], winter: ['#b79cf0', '#f3a3c4', '#8fb3f5', '#ffffff']
};
/** Now and then a loose clump of a few small flowers beside the bed: most beds have none */
function border(r: () => number) {
  if (r() > 0.35) return '';
  const cs = SMALL_FLOWERS[SEASON], pick = (r() * cs.length) | 0, green = SEASON === 'winter' ? ['#6f9a80', '#8bb397'] : SEASON === 'autumn' ? ['#7f9a4c', '#a3b25c'] : ['#4f9f58', '#6dbb6c'];
  let leaves = ['', ''], petals = ['', ''], hearts = '';
  const side = r() < 0.5 ? -1 : 1, n = 2 + ((r() * 2) | 0), cx0 = X + side * (46 + r() * 10);
  for (let k = 0; k < n; k++) {
    // scattered, not in a row: each one at its own distance, height and depth
    const cx = cx0 + (r() - 0.5) * 16, cy = Y + 6 + (r() - 0.3) * 9;
    const x = cx, h = 6 + r() * 10, y = cy - h, q = 2.7 + r() * 0.9, o = k % 2;
    leaves[o] += `M${f(x)} ${f(cy)}L${f(x)} ${f(y)}M${f(x)} ${f(cy)}l${k % 2 ? 4 : -4} ${f(-h * 0.5)}`;
    for (let p = 0; p < 5; p++) { const a = p * 1.2566, px = x + Math.sin(a) * q * 0.75, py = y - Math.cos(a) * q * 0.75; petals[o] += `M${f(px - q * 0.6)} ${f(py)}a${f(q * 0.6)} ${f(q * 0.6)} 0 1 0 ${f(q * 1.2)} 0a${f(q * 0.6)} ${f(q * 0.6)} 0 1 0 ${f(-q * 1.2)} 0Z`; }
    hearts += `M${f(x - 1)} ${f(y)}a1 1 0 1 0 2 0a1 1 0 1 0 -2 0Z`;
  }
  return leaves.map((d, i) => `<path d="${d}" stroke="${green[i]}" stroke-width="1.5" stroke-linecap="round" fill="none"/>`).join('')
    + petals.map((d, i) => `<path d="${d}" fill="${cs[(pick + i) % cs.length]}" stroke="#7a6fa8" stroke-opacity=".22" stroke-width=".5"/>`).join('') + `<path d="${hearts}" fill="#ffd24a"/>`;
}
/** n things along the front edge of the bed */
const edge = (n: number, put: (x: number, y: number, a: number, i: number) => string) => {
  let s = '';
  for (let i = 0; i < n; i++) { const a = Math.PI * (i / (n - 1)); s += put(X - Math.cos(a) * 44, Y + 5 + Math.sin(a) * 6, a, i); }
  return s;
};
function bed(sp: Species, r: () => number) {
  const b = BEDS[sp], [dk, lt, speck] = b.soil;
  let s = `<ellipse cx="${X}" cy="${Y + 6}" rx="52" ry="9" fill="#000" opacity=".12"/>`
    + `<path d="M${X - 46} ${Y + 4}Q${X} ${Y - 12} ${X + 46} ${Y + 4}Q${X} ${Y + 12} ${X - 46} ${Y + 4}Z" fill="${dk}"/>`
    + `<path d="M${X - 38} ${Y}Q${X} ${Y - 11} ${X + 38} ${Y}Q${X} ${Y - 3} ${X - 38} ${Y}Z" fill="${lt}"/>`;
  const specks = (n: number, size: number, c: string) => { for (let i = 0; i < n; i++) s += `<ellipse cx="${f(X - 30 + r() * 60)}" cy="${f(Y - 1 + r() * 6)}" rx="${f(size * (0.7 + r() * 0.6))}" ry="${f(size * 0.6)}" fill="${c}" opacity=".85"/>`; };
  if (b.grass) for (let i = 0; i < b.tufts; i++) {
    const gx = X + (i % 2 ? 1 : -1) * (40 + r() * 22), gy = Y + 4 + r() * 8, c = b.grass[r() < 0.5 ? 0 : 1];
    for (let k = -1; k <= 1; k++) s += leaf(gx + k * 2.5, gy, k * 18 + (r() - 0.5) * 10, (9 + r() * 7) * b.tall, 1.8, c);
  }
  switch (sp) {
    case 'oak': { // woodland: log-slice edging, a twig, a fallen leaf
      specks(4, 2, speck);
      s += stroke(`M${X - 34} ${Y + 1}l15 -3.4m-6 1.4l4 -4`, '#6b4626', 1.6)
        + leafK('oak', X + 22, Y + 1, 105, 10, 4.6, SEASON === 'autumn' ? '#d9822e' : '#a0703a');
      s += edge(8, (x, y, _a, i) => `<ellipse cx="${f(x)}" cy="${f(y + 1)}" rx="4.6" ry="3.4" fill="#7a5236"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="4" ry="2.8" fill="${i % 2 ? '#d9b07a' : '#e4c08c'}"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="1.8" ry="1.2" fill="none" stroke="#b98a5a" stroke-width=".6"/>`);
      break;
    }
    case 'sakura': { // flat stepping stones and fallen petals
      specks(3, 2, speck);
      for (const [x, y] of [[X - 28, Y + 10], [X + 2, Y + 12], [X + 31, Y + 10]]) s += `<ellipse cx="${x}" cy="${y + 1.4}" rx="10" ry="4" fill="#8f949e"/><ellipse cx="${x}" cy="${y}" rx="9.4" ry="3.5" fill="#cfd3da"/><ellipse cx="${x - 2.5}" cy="${y - 1}" rx="4" ry="1.2" fill="#e8ebf0"/>`;
      if (SEASON !== 'winter') for (let i = 0; i < 6; i++) { const px = X - 40 + r() * 80, py = Y - 1 + r() * 12; s += `<ellipse cx="${f(px)}" cy="${f(py)}" rx="2.2" ry="1.4" fill="${SEASON === 'autumn' ? '#e9a27a' : '#ffc2d4'}" transform="rotate(${f(r() * 180)} ${f(px)} ${f(py)})"/>`; }
      break;
    }
    case 'lemon': { // sandy soil and terracotta tiles
      specks(5, 1.6, speck);
      s += edge(9, (x, y) => `<rect x="${f(x - 4.6)}" y="${f(y - 3)}" width="9.2" height="6.4" rx="2.4" fill="#a8502a"/><rect x="${f(x - 4.4)}" y="${f(y - 3.4)}" width="8.8" height="4.6" rx="2.2" fill="#d9773f"/><rect x="${f(x - 3)}" y="${f(y - 2.8)}" width="4" height="1.2" rx=".6" fill="#f2a06a"/>`);
      break;
    }
    case 'bamboo': { // dark soil and round river pebbles
      specks(3, 2, speck);
      s += edge(9, (x, y, _a, i) => { const k = 3.2 + ((i * 7) % 5) * 0.45; return `<ellipse cx="${f(x)}" cy="${f(y + 1)}" rx="${f(k)}" ry="${f(k * 0.72)}" fill="#3e444d"/><ellipse cx="${f(x - 0.4)}" cy="${f(y)}" rx="${f(k * 0.92)}" ry="${f(k * 0.64)}" fill="${i % 3 ? '#6b7380' : '#8a929e'}"/><ellipse cx="${f(x - k * 0.3)}" cy="${f(y - k * 0.25)}" rx="${f(k * 0.3)}" ry="${f(k * 0.16)}" fill="#fff" opacity=".35"/>`; });
      break;
    }
    case 'lavender': { // pale soil, white gravel and limestone
      for (let i = 0; i < 30; i++) { const a = Math.PI * r(), rr = 0.85 + r() * 0.3; s += `<circle cx="${f(X - Math.cos(a) * 44 * rr)}" cy="${f(Y + 5 + Math.sin(a) * 6 * rr)}" r="${f(1 + r() * 0.9)}" fill="${r() < 0.5 ? '#f6f1e7' : '#ddd5c4'}"/>`; }
      for (const [x, y, k] of [[X - 40, Y + 6, 1], [X + 38, Y + 8, 0.8]]) s += `<path d="M${f(x - 8 * k)} ${f(y + 2)}Q${f(x - 7 * k)} ${f(y - 6 * k)} ${f(x)} ${f(y - 6.5 * k)}Q${f(x + 7 * k)} ${f(y - 5 * k)} ${f(x + 8 * k)} ${f(y + 2)}Z" fill="#bfb5a0"/><path d="M${f(x - 7 * k)} ${f(y + 1)}Q${f(x - 6 * k)} ${f(y - 5.4 * k)} ${f(x)} ${f(y - 5.8 * k)}Q${f(x + 4 * k)} ${f(y - 5 * k)} ${f(x + 3 * k)} ${f(y + 1)}Z" fill="#ebe5d6"/>`;
      break;
    }
    case 'sunflower': { // dark tilled rows and a wooden stake
      for (let k = 0; k < 3; k++) s += stroke(`M${X - 30 + k * 4} ${f(Y + 1 + k * 2.4)}Q${X} ${f(Y - 4 + k * 2.4)} ${X + 30 - k * 4} ${f(Y + 1 + k * 2.4)}`, '#4a2c18', 1.4, 'opacity=".6"');
      s += `<rect x="${X + 33}" y="${Y - 22}" width="3.6" height="28" rx="1" fill="#b08050"/><rect x="${X + 33}" y="${Y - 22}" width="1.4" height="28" fill="#c99a68"/><path d="M${X + 32} ${Y - 12}h5.6" stroke="#e3d3a0" stroke-width="1.3"/>`;
      s += at(X - 26, Y + 8, 0.45, 70, SUNSEED) + at(X + 20, Y + 9, 0.42, -50, SUNSEED);
      break;
    }
    case 'rose': { // bark mulch and brick edging
      for (let i = 0; i < 12; i++) { const mx = X - 32 + r() * 64, my = Y - 3 + r() * 7; s += `<rect x="${f(mx)}" y="${f(my)}" width="${f(3 + r() * 2.5)}" height="1.6" rx=".6" fill="${r() < 0.5 ? '#a86b40' : '#5e3622'}" transform="rotate(${f((r() - 0.5) * 60)} ${f(mx)} ${f(my)})"/>`; }
      s += edge(10, (x, y, a) => { const ang = f(Math.atan2(Math.cos(a) * 6, Math.sin(a) * 44) * 57.3); return `<g transform="translate(${f(x)} ${f(y)}) rotate(${ang})"><rect x="-4.6" y="-2" width="9.2" height="5.4" rx=".8" fill="#8a2e22"/><rect x="-4.4" y="-2.8" width="8.8" height="4" rx=".8" fill="#c4503a"/><rect x="-3.4" y="-2.4" width="4" height=".9" fill="#e0785e"/></g>`; });
      break;
    }
    case 'fern': { // moss, mossy rocks and a little mushroom
      s += `<path d="M${X - 36} ${Y + 1}Q${X} ${Y - 10} ${X + 36} ${Y + 1}Q${X} ${Y - 1} ${X - 36} ${Y + 1}Z" fill="#4f8a3e"/>`;
      specks(8, 1.6, speck);
      for (const [x, y, k] of [[X - 38, Y + 7, 1], [X + 40, Y + 6, 0.85]]) s += `<path d="M${f(x - 9 * k)} ${f(y + 2)}Q${f(x - 8 * k)} ${f(y - 8 * k)} ${f(x)} ${f(y - 8.5 * k)}Q${f(x + 8 * k)} ${f(y - 7 * k)} ${f(x + 9 * k)} ${f(y + 2)}Z" fill="#6f7680"/><path d="M${f(x - 8 * k)} ${f(y - 2 * k)}Q${f(x - 6 * k)} ${f(y - 8.5 * k)} ${f(x)} ${f(y - 8.6 * k)}Q${f(x + 6 * k)} ${f(y - 8 * k)} ${f(x + 8 * k)} ${f(y - 3 * k)}Q${f(x)} ${f(y - 5 * k)} ${f(x - 8 * k)} ${f(y - 2 * k)}Z" fill="#5f9a4a"/>`;
      s += `<rect x="${X + 21}" y="${Y + 1}" width="2.6" height="6" rx="1" fill="#f2ead8"/><path d="M${X + 17} ${Y + 2}Q${f(X + 22.3)} ${Y - 6} ${f(X + 27.6)} ${Y + 2}Z" fill="#c8483a"/><circle cx="${f(X + 20.6)}" cy="${Y - 1}" r=".9" fill="#fff"/><circle cx="${X + 24}" cy="${Y}" r=".7" fill="#fff"/>`;
      break;
    }
    default: break;
  }
  if (b.flower && r() < 0.6) { const fx = X + (r() < 0.5 ? -58 : 58), fy = Y + 6; s += stroke(`M${fx} ${fy}V${fy - 12}`, '#3f9a52', 1.2) + flower5(fx, fy - 13, 3, r() < 0.5 ? '#fff' : '#ffe27a'); }
  return s;
}

// ── trees: oak, cherry blossom, lemon ──
/** 35 places in a round crown, each as far as it can be from the ones before: however many are used, they're spread out */
const SPREAD = (() => {
  const all = Array.from({ length: 35 }, (_, p) => { const q = Math.sqrt((p + 0.5) / 35), a = p * 2.39996; return [Math.cos(a) * q, Math.sin(a) * q]; });
  const far = (n: number) => { // the next n, furthest first
    const out: number[][] = [];
    while (out.length < n && all.length) {
      const gap = (c: number[]) => out.length ? Math.min(...out.map(o => Math.hypot(o[0] - c[0], o[1] - c[1]))) : -Math.hypot(c[0], c[1]);
      out.push(all.splice(all.indexOf(all.reduce((a, b) => (gap(b) > gap(a) ? b : a))), 1)[0]);
    }
    return out;
  };
  return [...far(11), ...far(24)];
})();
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
  // places all over the crown, evenly spread: the first for today's flowers, the rest for what it bears
  const ext = Math.min(0.86, Math.sqrt(n / 44) * 0.8 + 0.1), around = seed % 6;
  const spread = SPREAD.map(([ux, uy]) => { const c = Math.cos(around), n = Math.sin(around); return { x: cx + (ux * c - uy * n) * shape.rx * ext, y: cy + (ux * n + uy * c) * shape.rx * shape.ry * ext }; });
  SPOTS = apart(spread.slice(0, 11), 5 + Math.round(3 * g), 12).map(p => ({ ...p, r: 6.6 + 2.2 * g }));
  const bears = spread.slice(11), fruit = { oak: ACORN, sakura: CHERRIES, lemon: LEMON }[sp];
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
  }
  // an acorn, a pair of cherries or a lemon for every 7 votes
  gifts(v).forEach(q => { const p = bears[q.i]; s += gift(q, p.x, p.y, (sp === 'oak' ? 0.95 : 0.8) + 0.25 * g, sp === 'lemon' ? 60 + (q.i % 3) * 25 : (q.i % 3 - 1) * 14, q.gold ? gilt(fruit) : fruit); });
  return s;
}

// ── bonsai: a twisted little tree in a dish, pads of foliage added as it grows ──
function bonsai(v: number, seed: number, id: string, color: Color, gold: boolean) {
  const g = grow(v), r = rng(seed + 5), pal = gold ? GOLD : DEEP, young = v < 21;
  // young: a little twisted trunk in the same dish, growing into the full shape by vote 21
  const h = young ? 18 + v * 1.1 : 40 + 34 * g, w0 = young ? (2 + v * 0.46) / 0.7 : 16 + 8 * g, dir = r() < 0.5 ? -1 : 1, scale = young ? h / 40 : 1;
  const [pd, pl] = POT[color] || POT.orange;
  let s = `<defs><linearGradient id="${id}pt" x1="0" x2="1"><stop offset="0" stop-color="${pl}"/><stop offset="1" stop-color="${pd}"/></linearGradient></defs>`;
  const by = Y - 8;
  let fruits = '';
  SPOTS = [{ x: X + 28, y: by - 22, r: 6.5, from: by - 2 }];
  if (v === 1) s += at(X, by - 7, 1.3, 10, CONE);
  else if (v === 2) s += stroke(`M${X} ${by}Q${X - 3 * dir} ${by - 9} ${X + 2 * dir} ${by - 17}`, BARK[1], 2.2) + crown(seed, X + 2 * dir, by - 19, 7, 3.4, 6, pal, 0.45).s;
  else {
  const tw = `M${f(X - 24 * dir * scale)} ${by}C${f(X - 30 * dir * scale)} ${f(by - h * 0.35)} ${f(X + 30 * dir * scale)} ${f(by - h * 0.55)} ${f(X + 6 * dir * scale)} ${f(by - h)}`;
  s += `<path d="${tw}" fill="none" stroke="url(#${id}bk)" stroke-width="${f(w0 * 0.7)}" stroke-linecap="round"/>`;
  s += stroke(tw, '#ffffff', 1.4, 'opacity=".18"');
  const pads = young ? (v < 10 ? 1 : 2) : Math.min(7, 2 + Math.floor((v - 21) / 22));
  const spots = [[6, -1.05], [-26, -0.78], [34, -0.66], [-40, -0.52], [44, -0.92], [-14, -1.22], [24, -1.18]];
  let ps = '';
  const padAt: [number, number, number][] = [];
  for (let i = 0; i < pads; i++) {
    const [dx, ky] = spots[i], px = X + dx * dir * (0.8 + g * 0.4) * scale, py = by + h * ky;
    s += stroke(`M${f(X + 6 * dir * (i % 3) * scale)} ${f(by - h * (0.55 + i * 0.06))}Q${f((X + px) / 2)} ${f(py + 10 * scale)} ${f(px)} ${f(py + 4 * scale)}`, BARK[0], young ? Math.min(3.2, 1 + v * 0.11) : 3.2);
    const pr = young ? 8 + v * 0.4 : 16 + 9 * g - i * 0.6;
    ps += crown(seed + i * 31, px, py, pr * 1.1, pr * 0.5, 16, pal, 0.4).s;
    padAt.push([px, py, pr]);
  }
  s += ps;
  SPOTS = apart([-0.45, 0.5].flatMap(k => padAt.map(([x, y, q]) => ({ x: x + q * k, y: y - q * 0.32, r: young ? 5 : 6.2 }))), 8, young ? 8 : 12);
  // a cluster of berries for every 7 votes, on the pads it had by then
  gifts(v).forEach(q => {
    const had = Math.min(7, 2 + Math.floor((q.born - 21) / 22)), [x, y, pr] = padAt[q.i % had], a = q.i * 2.39996;
    fruits += gift(q, x + Math.cos(a) * pr * 0.85, y + Math.sin(a) * pr * 0.34 + 2, 0.85, 0, q.gold ? gilt(BERRIES) : BERRIES);
  });
  }
  // the dish
  s += `<ellipse cx="${X}" cy="${Y + 8}" rx="56" ry="7" fill="#000" opacity=".14"/><path d="M${X - 52} ${Y - 10}H${X + 52}L${X + 44} ${Y + 6}Q${X + 43} ${Y + 8} ${X + 40} ${Y + 8}H${X - 40}Q${X - 43} ${Y + 8} ${X - 44} ${Y + 6}Z" fill="url(#${id}pt)"/><rect x="${X - 55}" y="${Y - 14}" width="110" height="6" rx="3" fill="${pl}"/><ellipse cx="${X}" cy="${Y - 12}" rx="48" ry="2.4" fill="#6a4a30"/><rect x="${X - 46}" y="${Y - 6}" width="18" height="2.6" rx="1.3" fill="#fff" opacity=".35"/>`;
  s += fruits;
  if (v >= 50) for (let i = 0; i < 5; i++) s += `<ellipse cx="${f(X - 36 + r() * 72)}" cy="${f(Y - 12.5)}" rx="${f(3 + r() * 4)}" ry="1.6" fill="#5aa65e"/>`;
  return s;
}

// ── bamboo: a new segment with every vote, new stalks as it grows ──
function bamboo(v: number, seed: number, gold: boolean) {
  const r = rng(seed + 2), culms: string[] = [];
  const pal = gold ? { body: '#e8b92c', dark: '#b88a12', ring: '#9c7410', stripe: '#6fae4a' } : { body: '#6cbf5a', dark: '#3f9446', ring: '#2f7a3a', stripe: '' };
  const count = Math.min(5, 1 + Math.floor((v - 3) / 26));
  const leafPal = gold ? GOLD : GREEN;
  const sprays: Spot[] = [], foot: { x0: number; lean: number }[] = [];
  for (let j = 0; j < count; j++) {
    const born = 3 + j * 26, seg = 15 - j * 0.6, segs = Math.min(13 - j, 1 + Math.floor((v - born) * 0.55)), w = 7.5 - j * 0.6;
    const x0 = X + [0, -16, 15, -29, 28][j] + (r() - 0.5) * 4, lean = (r() - 0.5) * 0.12;
    foot.push({ x0, lean });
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
        sprays.push({ x: lx + side * 10, y: ly - 7, r: 6.6 });
        s += stroke(`M${f(lx)} ${f(ly)}l${side * 9} -6`, pal.ring, 1.1);
        [0, 1, 2].forEach(q => { s += leaf(lx + side * 9, ly - 6, side * (70 + q * 22) + (r() - 0.5) * 10, 15 + r() * 6, 2.6, q === 1 ? leafPal.l : leafPal.m); });
      }
      y -= seg;
    }
    // the growing tip
    const tx = x0 + lean * (Y - y);
    s += leaf(tx, y + 1, -8, 10, 3, leafPal.l) + leaf(tx, y + 1, 18, 8, 2.6, leafPal.m);
    sprays.push({ x: tx, y: y - 5, r: 6.6 });
    culms.push(s);
  }
  SPOTS = apart(sprays, 8, 16);
  // every 7 votes, by turns: a slim new shoot behind, or a leafy branch on the main stalks
  const XS = [-21, 8, -9, 22, -35, 34, 2, -28, 28, -43, 42, 15];
  let behind = '', branches = '';
  gifts(v).forEach(q => {
    const c = q.gold || gold ? { body: '#f0c63a', ring: '#b88a12', l: GOLD.l, m: GOLD.m } : { body: '#8fd46f', ring: '#4f9a4a', l: GREEN.l, m: GREEN.m }, k = q.i >> 1;
    if (q.i % 2 === 0) {
      const n = Math.min(10, 3 + Math.floor((v - q.born) / 14));
      let b = '';
      b += `<rect x="-2" y="${-12 * n}" width="4" height="${12 * n}" rx="1" fill="${c.body}"/><path d="${Array.from({ length: n }, (_, i) => `M-2.2 ${-12 * (i + 1)}H2.2`).join('')}" stroke="${c.ring}" stroke-width="1.8" stroke-linecap="round"/>`;
      b += [-50, -16, 20, 54].map((a, i) => leaf(0, -12 * n, a, 13, 2.6, i % 2 ? c.l : c.m)).join('');
      behind += gift(q, X + XS[k], Y - 1, 1, XS[k] * 0.12, b, null);
    } else {
      const j = k % 2 && q.born >= 80 ? 1 : 0, ft = foot[j], up = 34 + (k * 47) % 100, side = (k >> 1) % 2 ? 1 : -1;
      const b = stroke(`M0 0Q${side * 8} -3 ${side * 15} -9`, c.ring, 1.5) + [38, 62, 86, 110, 134].map((a, i) => leaf(side * (9 + i), -7, side * a, 20, 3.2, i % 2 ? c.l : c.m)).join('');
      branches += gift(q, ft.x0 + ft.lean * up, Y - up, 1, 0, b, null);
    }
  });
  // back stalks first
  return behind + [3, 1, 0, 2, 4].filter(j => j < culms.length).map(j => culms[j]).join('') + branches;
}

// ── lavender: a stem for every vote, purple spikes once it's young ──
function lavender(v: number, seed: number, gold: boolean) {
  const r = rng(seed + 9), g = grow(v);
  let s = '';
  const stems = Math.max(0, Math.min(40, v - 4)), spikes: string[] = [];
  // in bud its spikes are a pale lilac; in bloom they're full purple
  const purple = gold ? (OPEN ? ['#c49a2a', '#e8c25a', '#fff0a8'] : ['#a8935a', '#c2b07c', '#dccfa4']) : OPEN ? ['#6f3fd0', '#9a6cf0', '#d0b6ff'] : ['#a394cf', '#b9addf', '#d6cdf0'];
  SPOTS = [];
  for (let i = 0; i < stems; i++) {
    const a = (r() - 0.5) * 1.5 * (0.5 + Math.min(1, stems / 20) * 0.5), len = 40 + 70 * g * (0.75 + r() * 0.35) + Math.min(20, v);
    const ex = X + Math.sin(a) * len, ey = Y - 6 - Math.cos(a) * len;
    if (v < 21) SPOTS.push({ x: ex, y: ey - 6, r: 6 });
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
  const tuft = v < 7 ? 8 + (v - 3) * 5 : 26, small = v < 7 ? 0.72 + (v - 3) * 0.07 : 1;
  for (let i = 0; i < tuft; i++) s += leaf(X + (r() - 0.5) * 34 * small, Y - 3, (r() - 0.5) * 140, (16 + r() * 12 + g * 14) * small, 2.8, v >= 21 ? (i % 3 === 0 ? '#7d9e70' : i % 3 === 1 ? '#97b78a' : '#b2cca5') : (i % 3 === 0 ? '#5f9a52' : i % 3 === 1 ? '#78b066' : '#94c47f'));
  if (v < 21) SPOTS = SPOTS.length ? apart(SPOTS, 5, 10) : [{ x: X, y: Y - 26, r: 6.5, from: Y - 8 }];
  // a tall, full spike for every 7 votes
  const tall = gifts(v).map(q => {
    const a = ((q.i * 0.618 + 0.3) % 1 - 0.5) * 1.15, len = (58 + 62 * g) * (0.86 + ((q.i * 5) % 7) * 0.035), c = q.gold && !gold ? (OPEN ? ['#e0a820', '#ffd84d'] : ['#b8a468', '#d2c08a']) : [purple[0], purple[2]];
    let b = stroke(`M0 0V${f(-len)}`, '#6f9a5c', 1.9);
    for (let k = 0; k < 6; k++) b += `<ellipse cx="${k % 2 ? 2.2 : -2.2}" cy="${f(-len - k * 3.6)}" rx="3.4" ry="3.8" fill="${c[k % 2]}"/>`;
    return gift(q, X, Y - 6, 1, a * 57.3, b + `<ellipse cy="${f(-len - 23)}" rx="2.2" ry="3.4" fill="${c[1]}"/>`, null);
  });
  return s + spikes.join('') + tall.join('');
}

// ── sunflowers: a new flower every 40 votes ──
function sunflower(v: number, seed: number, gold: boolean) {
  const r = rng(seed + 4), g = grow(v), count = Math.min(5, 1 + Math.floor((v - 7) / 40));
  const order = [0, 1, 2, 3, 4].slice(0, count).sort((a, b) => [2, 0, 1, 3, 4][a] - [2, 0, 1, 3, 4][b]);
  let back = '', front = '';
  const petals = (R: number, n: number, gild: boolean) => [0, 1].map(o => `<path d="${petalsD(R * 0.98, R * 4.4 / n, R * 0.5, n, o, 2)}" fill="${o ? (gild ? '#ffd84d' : '#ffc21a') : (gild ? '#fff0a0' : '#ffd23f')}"/>`).join('');
  const closed = `${[-60, -30, 0, 30, 60].map(a => leaf(0, -4, a, 9, 2.8, '#ffc21a')).join('')}<ellipse cy="-2" rx="6" ry="7.4" fill="#5aa04a"/>${[-70, -35, 0, 35, 70].map(a => leaf(0, 3, a, 9.5, 3.2, '#6ab655')).join('')}`;
  SPOTS = [];
  order.forEach(j => {
    const age = v - 7 - j * 40, h = Math.min(170, 46 + age * 3.2) * [1, 0.8, 0.9, 0.66, 0.74][j] + 20 * g, x0 = X + [0, -22, 22, -38, 38][j], tx = x0 + (r() - 0.5) * 6 + [0, -22, 22, -30, 30][j];
    const ty = Y - h;
    let s = stroke(`M${f(x0)} ${Y - 2}Q${f(x0 + (r() - 0.5) * 10)} ${f(Y - h * 0.5)} ${f(tx)} ${f(ty)}`, '#4b8f3e', 4 - j * 0.3);
    const leaves = Math.min(5, 1 + Math.floor(age / 6));
    for (let k = 0; k < leaves; k++) { const t = 0.22 + k * 0.15, side = k % 2 ? 1 : -1, lx = x0 + (tx - x0) * t, ly = Y - h * t; s += leaf(lx, ly, side * 62, 22 - k * 2, 11 - k, k % 2 ? GREEN.m : GREEN.l, GREEN.h); }
    if (age + 7 < 21 && !OPEN) s += (age + 7 >= 14 ? [0, 1, 2, 3, 4, 5].map(q => leaf(tx, ty - 6, -75 + q * 30, 9, 2.6, '#ffc21a')).join('') : '')
      + `<ellipse cx="${f(tx)}" cy="${f(ty - 4)}" rx="6" ry="8" fill="#5aa04a"/>${[0, 1, 2, 3, 4].map(q => leaf(tx, ty, -60 + q * 30, 9, 3, '#6ab655')).join('')}`;
    else {
      const R = 12 + Math.min(1, age / 80) * 7 + g * 2, tilt = (tx - X) * 0.6;
      let head = '';
      head += petals(R, 22, gold);
      head += `<circle r="${f(R * 0.62)}" fill="#6b3d1c"/><circle r="${f(R * 0.48)}" fill="#7d4a22"/>`;
      for (let q = 0; q < 34; q++) { const rr = Math.sqrt(q / 34) * R * 0.55, an = q * 2.39996; head += `<circle cx="${f(Math.cos(an) * rr)}" cy="${f(Math.sin(an) * rr)}" r=".9" fill="#a8743c"/>`; }
      s += `<g transform="translate(${f(tx)} ${f(ty)}) rotate(${f(tilt)}) scale(1 .92)">${OPEN ? `<g class="g-open">${head}</g>` : `<g transform="scale(${f(R / 9)})">${closed}</g>`}</g>`;
    }
    if (j >= 3 || j === 1) back += s; else front += s;
  });
  // a little sunflower of its own for every 7 votes
  gifts(v).forEach(q => {
    const x = X + ((q.i * 0.618 + 0.2) % 1 - 0.5) * 96, h = 20 + ((q.i * 29) % 50), gild = q.gold || gold;
    const head = OPEN ? `<g class="g-open">${petals(6.4, 12, gild)}<circle r="4" fill="${gild ? '#b9820f' : '#6b3d1c'}"/></g>` : `<g transform="scale(.62)">${closed}</g>`;
    front += gift(q, x, Y + 2, 1, (x - X) * 0.16, stroke(`M0 0V${-h}`, '#4b8f3e', 2) + leaf(0, -h * 0.45, q.i % 2 ? 60 : -60, 10, 4.5, GREEN.l) + `<g transform="translate(0 ${-h})">${head}</g>`, [0, -h]);
  });
  return back + front;
}

// ── rose bush: a leafy bush, buds that open into roses in the habit's colour ──
function rose(v: number, seed: number, color: Color, gold: boolean) {
  const r = rng(seed + 8), g = grow(v), hue = gold ? ['#b9820f', '#f0bf3a', '#fff0a0'] : (BLOOM[color] || BLOOM.red), md = hue[1];
  const w = 22 + 36 * g + Math.min(14, v * 0.6), h = 30 + 56 * g + Math.min(18, v);
  let s = '';
  const canes = Math.min(9, v);
  for (let i = 0; i < canes; i++) { const a = -1.1 + (i + (9 - canes) / 2) * 0.27; s += stroke(`M${X} ${Y - 3}Q${f(X + Math.sin(a) * w * 0.4)} ${f(Y - h * 0.5)} ${f(X + Math.sin(a) * w)} ${f(Y - h * (0.6 + 0.4 * Math.cos(a)))}`, '#3f7a3c', 1.8); }
  const leaves = Math.min(70, 10 + v * 2);
  for (let i = 0; i < leaves; i++) {
    const t = r(), a = (r() - 0.5) * 2.4, x = X + Math.sin(a) * w * (0.3 + 0.7 * t), y = Y - 6 - h * (0.25 + 0.75 * t) * Math.cos(a * 0.6);
    s += leaf(x, y, a * 57 + (r() - 0.5) * 60, 9 + r() * 3, 5, i % 5 === 4 ? '#9c4a3c' : i % 3 === 0 ? DEEP.l : i % 3 === 1 ? DEEP.m : DEEP.d, DEEP.h); // roses' new leaves come in red
  }
  // two to start with, then another rose for every 7 votes
  const won = gifts(v), opened = v >= 21 ? 2 + won.length : 0, buds = v >= 5 ? Math.min(5, 1 + Math.floor((v - 5) / 4)) : 0;
  const spots: [number, number][] = [];
  const rs = rng(seed + 81);
  for (let i = 0; i < opened + buds; i++) { const a = (rs() - 0.5) * 2.2, t = 0.55 + rs() * 0.45; spots.push([X + Math.sin(a) * w * t, Y - 8 - h * t * Math.cos(a * 0.5)]); }
  SPOTS = opened ? [] : spots.length ? apart(spots.map(([x, y]) => ({ x, y: y - 2, r: 6.4 })), 5, 10) : [{ x: X, y: Y - h - 2, r: 6.4 }];
  spots.forEach(([x, y], i) => {
    if (i < opened) {
      const R = 6.4 + rs() * 2, q = won[i - 2], [dk, md, lt] = q?.gold ? ['#b9820f', '#f0bf3a', '#fff0a0'] : hue;
      const open = `<g class="g-open">${[0, 72, 144, 216, 288].map(a => `<ellipse cy="${f(-R * 0.55)}" rx="${f(R * 0.6)}" ry="${f(R * 0.62)}" fill="${md}" transform="rotate(${a + 36})"/>`).join('')}`
        + `<circle r="${f(R * 0.62)}" fill="${dk}"/><path d="M${f(-R * 0.4)} 0A${f(R * 0.4)} ${f(R * 0.4)} 0 1 1 ${f(R * 0.2)} ${f(R * 0.3)}" fill="none" stroke="${lt}" stroke-width="1.3"/><path d="M${f(-R * 0.15)} ${f(-R * 0.05)}A${f(R * 0.18)} ${f(R * 0.18)} 0 1 1 ${f(R * 0.1)} ${f(R * 0.12)}" fill="none" stroke="${lt}" stroke-width="1"/>`
        + `<ellipse cx="${f(-R * 0.35)}" cy="${f(-R * 0.55)}" rx="${f(R * 0.3)}" ry="${f(R * 0.16)}" fill="#fff" opacity=".35"/></g>`;
      const shut = `<g transform="rotate(${i % 2 ? 16 : -16}) scale(1.35)"><ellipse cy="-3" rx="3" ry="4.6" fill="${md}"/><path d="M-.6 -7Q1.6 -4 -.4 0" stroke="${dk}" stroke-width=".8" fill="none"/><path d="M-3.4 -1Q0 3 3.4 -1L2 2Q0 3.5 -2 2Z" fill="${DEEP.m}"/></g>`;
      s += gift(q || { fresh: false, gold: false }, x, y, 1, 0, OPEN ? open : shut);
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
    const L = (40 + 90 * g + Math.min(30, v)) * fr.len * (v < 7 ? 0.62 + (v - 3) * 0.09 : 1), a = fr.a, young = fr.k === n - 1 && v % 5 < 3;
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
  // woodland flowers among the fronds, and a mushroom in the moss for every 7 votes
  const big = Math.min(1, 0.55 + v / 60) + g * 0.35;
  SPOTS = ([[-27, 30], [25, 36], [-6, 46], [-43, 16], [42, 18], [12, 20]] as const).slice(0, v < 7 ? 2 : v < 21 ? 4 : 6).map(([x, y]) => ({ x: X + x * Math.min(1, big), y: Y - y * big, r: 6.6, from: Y - 2 }));
  return s + gifts(v).map(q => ({ q, x: X + ((q.i * 0.618 + 0.15) % 1 - 0.5) * 100, y: Y + 1 + ((q.i * 0.377) % 1) * 11 })).sort((a, b) => a.y - b.y)
    .map(({ q, x, y }) => gift(q, x, y, 1 + (q.i % 4) * 0.16, 0, q.gold ? gilt(MUSHROOM) : MUSHROOM)).join('');
}

let uid = 0;
/** One plant at `votes` votes, as SVG markup (soil and plant are separate so only the plant sways) */
export function plantArt(sp: Species, votes: number, seedKey: string, color: Color, season: Season = 'summer', day: Today = 'bloom', fresh = 0) {
  SEASON = season; OPEN = day === 'bloom'; SPOTS = []; FRESH = fresh;
  const seed = hash(seedKey), id = 'gp' + (uid++).toString(36), gold = votes >= 365;
  GLOW = id + 'gl';
  const bark = sp === 'sakura' ? DARKBARK : BARK;
  const defs = `<defs><linearGradient id="${id}bk" x1="0" x2="1"><stop offset="0" stop-color="${bark[2]}"/><stop offset=".55" stop-color="${bark[1]}"/><stop offset="1" stop-color="${bark[0]}"/></linearGradient>`
    + `<radialGradient id="${id}gl"><stop offset="0" stop-color="#fff3b0" stop-opacity=".95"/><stop offset=".5" stop-color="#ffe066" stop-opacity=".4"/><stop offset="1" stop-color="#ffd84d" stop-opacity="0"/></radialGradient></defs>`;
  // its own bed from the very start (the bonsai's is its dish), with the season's flowers around it
  const ground = (sp === 'bonsai' && votes > 0 ? '' : (sp === 'bonsai' ? soil(rng(seed + 1), true) : bed(sp, rng(seed + 1))) + (season === 'winter' ? SNOW_MOUND : '')) + border(rng(seed + 2));
  let plant = '';
  if (votes <= 0) plant = '';
  else if (sp === 'bonsai') plant = bonsai(votes, seed, id, color, gold);
  else if (votes <= 2) plant = firstVotes(sp, votes);
  else switch (sp) {
    case 'oak': case 'sakura': case 'lemon': plant = votes < 7 ? sprout(sp, votes, seed) : votes < 21 ? sapling(sp, votes, seed) : tree(sp, votes, seed, id, gold); break;
    case 'bamboo': plant = bamboo(votes, seed, gold); break;
    case 'lavender': plant = lavender(votes, seed, gold); break;
    case 'sunflower': plant = votes < 7 ? sprout(sp, votes, seed) : sunflower(votes, seed, gold); break;
    case 'rose': plant = rose(votes, seed, color, gold); break;
    case 'fern': plant = fern(votes, seed, gold); break;
  }
  const glow = gold ? `<ellipse class="g-glow" cx="${X}" cy="${Y - 90}" rx="92" ry="98" fill="url(#${id}gl)"/>` : '';
  // today's flowers are their own layer, so opening them never redraws the plant's shadow
  return { glowId: GLOW, defs: defs + glow, ground, plant, flowers: votes > 0 && day !== 'rest' ? todaysFlowers(color, OPEN) : '' };
}

/** An empty, freshly dug bed waiting for its plant (the empty garden) */
export const bedArt = (key: string, season: Season = 'summer') => { SEASON = season; return soil(rng(hash(key) + 1), true) + (season === 'winter' ? SNOW_MOUND : '') + border(rng(hash(key) + 2)); };
const SNOW_MOUND = `<path d="M${X - 40} ${Y + 1}Q${X} ${Y - 12} ${X + 40} ${Y + 1}Q${X} ${Y - 4} ${X - 40} ${Y + 1}Z" fill="var(--snowcap, #fbfdff)" opacity=".92"/>`;

/** About how tall a plant stands above the soil (for fitting its box; drawing may spill a little) */
export function plantHeight(sp: Species, v: number) {
  const g = grow(v);
  if (v <= 0) return 24;
  if (sp === 'bonsai') return v < 3 ? 30 : 8 + 1.22 * (v < 21 ? 18 + v * 1.1 : 40 + 34 * g) + 18;
  if (v < 3) return 34;
  if (v < 7 && (sp === 'oak' || sp === 'sakura' || sp === 'lemon' || sp === 'sunflower')) return 24 + (v - 3) * 10 + (v >= 5 ? 16 : 20);
  switch (sp) {
    case 'oak': case 'sakura': case 'lemon':
      if (v < 21) return (38 + (v - 7) * 3.2) * (sp === 'lemon' ? 0.85 : 1) + 22;
      if (sp === 'oak') return 56 + 66 * g + 1.05 * (32 + 40 * g);
      if (sp === 'sakura') return 58 + 60 * g + 0.97 * (34 + 40 * g);
      if (sp === 'lemon') return 40 + 40 * g + 1.44 * (30 + 30 * g);
      return 8 + 1.22 * (40 + 34 * g) + 18;
    case 'bamboo': return Math.min(13, 1 + Math.floor((v - 3) * 0.55)) * 15 + 16;
    case 'lavender': return 6 + 40 + 77 * g + Math.min(20, v) + (v >= 21 ? 18 : 6);
    case 'sunflower': return Math.min(170, 46 + (v - 7) * 3.2) + 20 * g + (v >= 21 ? 22 : 10);
    case 'rose': return 30 + 56 * g + Math.min(18, v) + 10;
    case 'fern': return 6 + (40 + 90 * g + Math.min(30, v)) * 1.05 * (v < 7 ? 0.62 + (v - 3) * 0.09 : 1);
  }
}
