// More plant species, drawn as SVG from code in a richer 2.5D style: light from the upper left,
// soft gradients for volume, leaf-shaped edges instead of plain circles, bark texture and small
// highlights. Same drawing box as gardenArt: 200 x 260, the plant stands on the soil at (100, 236).

export const X = 100, Y = 236;
export const f = (n: number) => Math.round(n * 10) / 10;
export function rng(seed: number) {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let ID = 0;
export const uid = (p: string) => p + (ID++).toString(36);

/** dark, mid, light, highlight */
export type Pal = [string, string, string, string];

// ── gradients ──
export type Stop = [number, string, number?];
export const stops = (s: Stop[]) => s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');
export const radial = (id: string, s: Stop[], cx = 0.36, cy = 0.3, r = 0.78) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(s)}</radialGradient>`;
export const linear = (id: string, s: Stop[], x2 = 1, y2 = 0) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(s)}</linearGradient>`;

// ── shapes ──
export const stroke = (d: string, c: string, w: number, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
export const leafD = (l: number, w: number) => `M0 0C${f(-w)} ${f(-l * 0.3)} ${f(-w * 0.8)} ${f(-l * 0.85)} 0 ${f(-l)}C${f(w * 0.8)} ${f(-l * 0.85)} ${f(w)} ${f(-l * 0.3)} 0 0Z`;
export const leaf = (x: number, y: number, rot: number, l: number, w: number, fill: string, extra = '') =>
  `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})" d="${leafD(l, w)}" fill="${fill}" ${extra}/>`;

/** a cloud-like outline: an ellipse whose edge is a ring of bumps (leaf clusters seen from afar) */
export function bumpy(cx: number, cy: number, rx: number, ry: number, n: number, amp: number, seed: number) {
  const r = rng(seed), pts: [number, number][] = [], k0 = r() * 6;
  for (let i = 0; i < n; i++) { const a = k0 + (i / n) * Math.PI * 2, j = 1 + (r() - 0.5) * 0.12; pts.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j]); }
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const q = pts[(i + 1) % n], a = k0 + ((i + 0.5) / n) * Math.PI * 2, b = 1 + amp * (0.8 + r() * 0.4);
    d += `Q${f(cx + Math.cos(a) * rx * b)} ${f(cy + Math.sin(a) * ry * b)} ${f(q[0])} ${f(q[1])}`;
  }
  return d + 'Z';
}

/**
 * One clump of foliage in 2.5D: a shadowed underside, a rounded body lit from the upper left,
 * a brighter crown, then small leaves for texture (light on top, dark beneath) and a few glints.
 * `mark` draws one texture leaf at (x, y) in a colour.
 */
export function clump(cx: number, cy: number, r: number, pal: Pal, seed: number, opts: { ry?: number; bumps?: number; amp?: number; mark?: (x: number, y: number, c: string, rr: () => number) => string; marks?: number; defs: string[] } = { defs: [] }) {
  const ry = r * (opts.ry ?? 0.86), id = uid('c'), rr = rng(seed + 7);
  opts.defs.push(radial(id, [[0, pal[2]], [0.55, pal[1]], [1, pal[0]]], 0.34, 0.28, 0.85));
  const n = opts.bumps ?? 9, amp = opts.amp ?? 0.28;
  let s = `<path d="${bumpy(cx + r * 0.07, cy + r * 0.12, r, ry, n, amp, seed)}" fill="${pal[0]}"/>`;
  s += `<path d="${bumpy(cx, cy, r, ry, n, amp, seed)}" fill="url(#${id})"/>`;
  s += `<path d="${bumpy(cx - r * 0.2, cy - ry * 0.26, r * 0.55, ry * 0.5, 7, 0.3, seed + 3)}" fill="${pal[2]}" opacity=".55"/>`;
  const m = opts.marks ?? Math.round(r / 2.2);
  for (let i = 0; i < m; i++) {
    const a = rr() * Math.PI * 2, q = Math.sqrt(rr()) * 0.85, x = cx + Math.cos(a) * r * q, y = cy + Math.sin(a) * ry * q;
    const lit = (x - cx) / r + (y - cy) / ry < -0.15, dark = (x - cx) / r + (y - cy) / ry > 0.55;
    const c = lit ? pal[3] : dark ? pal[0] : pal[2];
    s += opts.mark ? opts.mark(x, y, c, rr) : leaf(x, y, (rr() - 0.5) * 120, 3 + rr() * 2.5, 1.6 + rr() * 0.8, c, lit ? 'opacity=".9"' : 'opacity=".7"');
  }
  for (let i = 0; i < 3; i++) s += `<ellipse cx="${f(cx - r * (0.25 + rr() * 0.3))}" cy="${f(cy - ry * (0.35 + rr() * 0.25))}" rx="${f(1 + rr())}" ry="${f(0.8 + rr() * 0.6)}" fill="#fff" opacity=".5"/>`;
  return s;
}

/** a tapered trunk with bark shading (lit left, shaded right) and grain */
export function trunk(defs: string[], x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, bend: number, bark: [string, string, string], grain = true, seed = 1) {
  const id = uid('b'), r = rng(seed);
  defs.push(linear(id, [[0, bark[2]], [0.45, bark[1]], [1, bark[0]]]));
  const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2, wm = (w0 + w1) / 2;
  let s = `<path d="M${f(x0 - w0 / 2 - 3)} ${y0 + 1}Q${f(x0 - w0 / 2)} ${y0 - 3} ${f(x0 - w0 / 2)} ${y0 - 8}Q${f(mx - wm / 2)} ${f(my)} ${f(x1 - w1 / 2)} ${f(y1)}L${f(x1 + w1 / 2)} ${f(y1)}Q${f(mx + wm / 2)} ${f(my)} ${f(x0 + w0 / 2)} ${y0 - 8}Q${f(x0 + w0 / 2)} ${y0 - 3} ${f(x0 + w0 / 2 + 3)} ${y0 + 1}Z" fill="url(#${id})"/>`;
  if (grain) for (let i = 0; i < Math.max(2, Math.round(w0 / 4)); i++) {
    const t = (i + 0.5) / Math.max(2, Math.round(w0 / 4)) - 0.5, ya = y0 - 4 - r() * 6, yb = y1 + (y0 - y1) * (0.2 + r() * 0.35);
    s += stroke(`M${f(x0 + t * w0 * 0.8)} ${f(ya)}Q${f(mx + t * wm * 0.8)} ${f(my)} ${f(x0 + (x1 - x0) * ((y0 - yb) / (y0 - y1)) + t * w1)} ${f(yb)}`, bark[0], 0.8, 'opacity=".35"');
  }
  return s;
}
export const branch = (x0: number, y0: number, x1: number, y1: number, w: number, c: string, bend = 0) =>
  stroke(`M${f(x0)} ${f(y0)}Q${f((x0 + x1) / 2 + bend)} ${f((y0 + y1) / 2 - Math.abs(bend) * 0.4)} ${f(x1)} ${f(y1)}`, c, w);

/** a soft contact shadow on the ground */
export const ground = (rx: number, ry = rx * 0.2) => `<ellipse cx="${X}" cy="${Y + 2}" rx="${f(rx)}" ry="${f(ry)}" fill="#1d3a16" opacity=".22"/><ellipse cx="${X}" cy="${Y + 1}" rx="${f(rx * 0.55)}" ry="${f(ry * 0.6)}" fill="#1d3a16" opacity=".18"/>`;

export const BARK: [string, string, string] = ['#4e3322', '#7a5236', '#a77a52'];


export type Art = { defs: string[]; s: string };
