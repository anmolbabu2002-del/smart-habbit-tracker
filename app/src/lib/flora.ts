// More plant species, drawn as SVG from code in a richer 2.5D style: light from the upper left,
// soft gradients for volume, leaf-shaped edges instead of plain circles, bark texture and small
// highlights. Same drawing box as gardenArt: 200 x 260, the plant stands on the soil at (100, 236).

const X = 100, Y = 236;
const f = (n: number) => Math.round(n * 10) / 10;
function rng(seed: number) {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let ID = 0;
const uid = (p: string) => p + (ID++).toString(36);

/** dark, mid, light, highlight */
type Pal = [string, string, string, string];

// ── gradients ──
type Stop = [number, string, number?];
const stops = (s: Stop[]) => s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');
const radial = (id: string, s: Stop[], cx = 0.36, cy = 0.3, r = 0.78) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(s)}</radialGradient>`;
const linear = (id: string, s: Stop[], x2 = 1, y2 = 0) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(s)}</linearGradient>`;

// ── shapes ──
const stroke = (d: string, c: string, w: number, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const leafD = (l: number, w: number) => `M0 0C${f(-w)} ${f(-l * 0.3)} ${f(-w * 0.8)} ${f(-l * 0.85)} 0 ${f(-l)}C${f(w * 0.8)} ${f(-l * 0.85)} ${f(w)} ${f(-l * 0.3)} 0 0Z`;
const leaf = (x: number, y: number, rot: number, l: number, w: number, fill: string, extra = '') =>
  `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})" d="${leafD(l, w)}" fill="${fill}" ${extra}/>`;

/** a cloud-like outline: an ellipse whose edge is a ring of bumps (leaf clusters seen from afar) */
function bumpy(cx: number, cy: number, rx: number, ry: number, n: number, amp: number, seed: number) {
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
function clump(cx: number, cy: number, r: number, pal: Pal, seed: number, opts: { ry?: number; bumps?: number; amp?: number; mark?: (x: number, y: number, c: string, rr: () => number) => string; marks?: number; defs: string[] } = { defs: [] }) {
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
function trunk(defs: string[], x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, bend: number, bark: [string, string, string], grain = true, seed = 1) {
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
const branch = (x0: number, y0: number, x1: number, y1: number, w: number, c: string, bend = 0) =>
  stroke(`M${f(x0)} ${f(y0)}Q${f((x0 + x1) / 2 + bend)} ${f((y0 + y1) / 2 - Math.abs(bend) * 0.4)} ${f(x1)} ${f(y1)}`, c, w);

/** a soft contact shadow on the ground */
const ground = (rx: number, ry = rx * 0.2) => `<ellipse cx="${X}" cy="${Y + 2}" rx="${f(rx)}" ry="${f(ry)}" fill="#1d3a16" opacity=".22"/><ellipse cx="${X}" cy="${Y + 1}" rx="${f(rx * 0.55)}" ry="${f(ry * 0.6)}" fill="#1d3a16" opacity=".18"/>`;

const BARK: [string, string, string] = ['#4e3322', '#7a5236', '#a77a52'];

// ── the species ──

function maple(seed: number) {
  const defs: string[] = [], r = rng(seed), pal: Pal = ['#8f2419', '#d1452a', '#f47f3c', '#ffd08a'];
  let s = ground(58) + trunk(defs, X, Y, X + 2, Y - 74, 20, 10, -6, BARK, true, seed);
  s += branch(X, Y - 56, X - 40, Y - 98, 5, BARK[0], -6) + branch(X + 1, Y - 62, X + 42, Y - 102, 5, BARK[0], 8) + branch(X + 2, Y - 74, X - 4, Y - 130, 4, BARK[0], 4);
  const star = (x: number, y: number, c: string, rr: () => number) => {
    const k = 2.2 + rr() * 1.3, rot = (rr() - 0.5) * 70;
    return `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(k / 3)})" d="M0 3L-1 1L-3.4 1.6L-2.6 -.4L-4 -2L-1.6 -1.8L-1.4 -4.2L0 -2.6L1.4 -4.2L1.6 -1.8L4 -2L2.6 -.4L3.4 1.6L1 1Z" fill="${c}"/>`;
  };
  const cl: [number, number, number][] = [[-46, -108, 26], [46, -112, 26], [-24, -140, 30], [24, -142, 30], [0, -160, 28], [-30, -100, 28], [30, -98, 28], [0, -122, 34]];
  cl.forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 11, { defs, mark: star, marks: 16, bumps: 11, amp: 0.3 }); });
  // a few leaves on their way down
  for (let i = 0; i < 4; i++) { const x = X - 50 + r() * 100, y = Y - 60 + r() * 50; s += `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(r() * 360)})" d="M0 3L-1 1L-3.4 1.6L-2.6 -.4L-4 -2L-1.6 -1.8L-1.4 -4.2L0 -2.6L1.4 -4.2L1.6 -1.8L4 -2L2.6 -.4L3.4 1.6L1 1Z" fill="${i % 2 ? '#f47f3c' : '#d1452a'}"/>`; }
  return { defs, s };
}

function willow(seed: number) {
  const defs: string[] = [], r = rng(seed), pal: Pal = ['#3f6a26', '#6a9e36', '#9ccb55', '#e2f5a0'];
  let s = ground(62) + trunk(defs, X, Y, X - 3, Y - 92, 20, 10, 8, BARK, true, seed);
  s += branch(X - 2, Y - 80, X - 40, Y - 120, 5, BARK[0], -8) + branch(X - 2, Y - 86, X + 40, Y - 124, 5, BARK[0], 8);
  s += clump(X, Y - 128, 52, pal, seed, { defs, ry: 0.55, bumps: 13, amp: 0.18, marks: 22 });
  // curtains of hanging branches, back ones darker
  for (let layer = 0; layer < 2; layer++) {
    const n = layer ? 17 : 13;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x0 = X - 58 + t * 116 + (r() - 0.5) * 6, y0 = Y - 132 + Math.abs(t - 0.5) * 40 + r() * 6;
      const len = 70 + (1 - Math.abs(t - 0.5) * 1.4) * 40 + r() * 20, x1 = x0 + (t - 0.5) * 22 + (r() - 0.5) * 6, y1 = Math.min(Y - 10, y0 + len);
      const c = layer ? (t < 0.45 ? pal[2] : pal[1]) : pal[0];
      s += stroke(`M${f(x0)} ${f(y0)}Q${f(x0 + (x1 - x0) * 0.2)} ${f((y0 + y1) / 2)} ${f(x1)} ${f(y1)}`, c, 1.1, `opacity="${layer ? 0.95 : 0.8}"`);
      for (let k = 1; k < 9; k++) {
        const u = k / 9, lx = x0 + (x1 - x0) * u * u, ly = y0 + (y1 - y0) * u;
        s += leaf(lx, ly, 180 + (k % 2 ? 28 : -28), 4.6, 1.5, layer ? (t < 0.4 && k < 5 ? pal[3] : c) : pal[0], 'opacity=".9"');
      }
    }
  }
  return { defs, s };
}

function birch(seed: number) {
  const defs: string[] = [], r = rng(seed), pal: Pal = ['#5f8a2e', '#8dbb45', '#bfe06a', '#f2ffc2'];
  const bark: [string, string, string] = ['#a9a59a', '#e9e6dc', '#ffffff'];
  let s = ground(40);
  const stems: [number, number, number, number][] = [[-12, -150, 9, -4], [10, -132, 8, 6]];
  const cl: [number, number, number][] = [[-30, -150, 20], [-6, -176, 22], [22, -158, 20], [30, -128, 17], [-28, -120, 16], [4, -140, 22], [12, -112, 14]];
  cl.slice(0, 3).forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 7, { defs, ry: 0.8, marks: 14 }); });
  stems.forEach(([dx, h, w, bend], k) => {
    s += trunk(defs, X + dx, Y, X + dx + bend, Y + h, w, w * 0.45, bend, bark, false, seed + k);
    for (let i = 0; i < 9; i++) { // the black marks of birch bark
      const t = 0.1 + i * 0.09 + r() * 0.03, y = Y + h * t, x = X + dx + bend * t * 1.4, ww = w * (1 - t * 0.55);
      s += `<path d="M${f(x - ww * 0.48)} ${f(y)}q${f(ww * 0.3)} ${f(-1.2)} ${f(ww * (0.4 + r() * 0.4))} ${f(0.3)}" stroke="#2f2f2c" stroke-width="${f(1 + r() * 0.8)}" stroke-linecap="round" fill="none"/>`;
    }
    s += branch(X + dx + bend * 0.7, Y + h * 0.6, X + dx + (k ? 24 : -26), Y + h * 0.82, 2, '#5d5a52', k ? 5 : -5);
  });
  cl.slice(3).forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + 40 + i * 7, { defs, ry: 0.8, marks: 12 }); });
  return { defs, s };
}

function spruce(seed: number) {
  const defs: string[] = [], r = rng(seed), id = uid('sp');
  defs.push(linear(id, [[0, '#4f8a6c'], [0.5, '#2c6449'], [1, '#173f2e']]));
  let s = ground(40) + trunk(defs, X, Y, X, Y - 40, 10, 8, 0, BARK, false, seed);
  const tiers = 8, top = Y - 196;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = Y - 24 - (1 - t) * 0 - i * 21, w = 52 * (1 - i / tiers) + 6, yt = y - 34;
    if (yt < top) break;
    // a drooping skirt of needles with a ragged hem
    let hem = `M${f(X - w)} ${f(y)}`;
    const teeth = Math.max(5, Math.round(w / 5));
    for (let k = 1; k <= teeth; k++) { const u = k / teeth, x = X - w + u * w * 2; hem += `L${f(x - w / teeth)} ${f(y + 5 + r() * 3 - Math.abs(u - 0.5) * 6)}L${f(x)} ${f(y - Math.abs(u - 0.5) * 6)}`; }
    s += `<path d="${hem}Q${f(X + w * 0.3)} ${f(yt + 10)} ${X} ${f(yt)}Q${f(X - w * 0.3)} ${f(yt + 10)} ${f(X - w)} ${f(y)}Z" fill="url(#${id})"/>`;
    // needles: light strokes on the lit side, dark on the other
    for (let k = 0; k < 10; k++) { const u = r(), x = X - w * 0.9 + u * w * 1.8, yy = y - 4 - r() * 18 * (1 - Math.abs(u - 0.5)); s += stroke(`M${f(x)} ${f(yy)}l${f(u < 0.5 ? -3 : 3)} ${f(4)}`, u < 0.45 ? '#7fc29a' : '#123527', 1, 'opacity=".7"'); }
    if (i % 2 === 0) s += `<ellipse cx="${f(X + w * 0.55)}" cy="${f(y + 2)}" rx="2" ry="3.4" fill="#7a4a2a"/><ellipse cx="${f(X + w * 0.55 - 0.6)}" cy="${f(y + 1)}" rx=".8" ry="1.6" fill="#b07a4a"/>`;
  }
  s += `<path d="M${X} ${top - 2}l-3 12h6Z" fill="#2c6449"/>`;
  return { defs, s };
}

function palm(seed: number) {
  const defs: string[] = [], r = rng(seed), id = uid('pt');
  defs.push(linear(id, [[0, '#dcb781'], [0.45, '#b3874f'], [1, '#76512f']]));
  const tx = X + 18, ty = Y - 160, P = (t: number) => [X + (tx - X) * t * t, Y + (ty - Y) * t] as const, W = (t: number) => 12 - t * 5;
  let s = ground(34), left = '', right = '';
  for (let i = 0; i <= 20; i++) { const t = i / 20, [x, y] = P(t); left += `${i ? 'L' : 'M'}${f(x - W(t))} ${f(y)}`; right = `L${f(x + W(t))} ${f(y)}` + right; }
  s += `<path d="${left}${right}Z" fill="url(#${id})"/>`;
  for (let i = 1; i < 16; i++) { const t = i / 16, [x, y] = P(t), w = W(t); s += stroke(`M${f(x - w)} ${f(y - 1)}Q${f(x)} ${f(y + 3)} ${f(x + w)} ${f(y - 1)}`, '#6b4a2c', 1.3, 'opacity=".5"') + stroke(`M${f(x - w + 1)} ${f(y - 2.5)}Q${f(x - w * 0.3)} ${f(y - 0.5)} ${f(x)} ${f(y - 1)}`, '#f0d4a4', 0.9, 'opacity=".5"'); }
  // a frond: a rib arching out and down, leaflets hanging from both sides
  const frond = (dir: number, len: number, lift: number, depth: number) => {
    const ex = tx + dir * len, ey = ty + 46 - lift, cx = tx + dir * len * 0.45, cy = ty - 30 - lift * 0.6;
    const back = depth === 0, cA = back ? '#2a5e25' : '#4f9433', cB = back ? '#1f4a1c' : '#3a7a2a', cL = back ? '#2a5e25' : '#8ccf55';
    let o = '';
    for (let k = 2; k < 18; k++) {
      const u = k / 18, bx = (1 - u) ** 2 * tx + 2 * (1 - u) * u * cx + u * u * ex, by = (1 - u) ** 2 * ty + 2 * (1 - u) * u * cy + u * u * ey;
      const l = 20 * Math.sin(Math.min(1, u * 1.15) * Math.PI) + 5, tilt = dir > 0 ? 1 : -1;
      o += leaf(bx, by, 180 - tilt * 25, l, 2.4, u < 0.55 ? cL : cA) + leaf(bx, by, 180 + tilt * 40, l * 0.92, 2.3, cB);
    }
    return o + stroke(`M${tx} ${ty}Q${f(cx)} ${f(cy)} ${f(ex)} ${f(ey)}`, back ? '#2a5e25' : '#6aa83e', 1.8);
  };
  s += frond(-1, 70, 18, 0) + frond(1, 70, 18, 0) + frond(-0.55, 54, 44, 0) + frond(0.55, 54, 44, 0);
  [[-6, 9], [5, 10], [-1, 4]].forEach(([dx, dy]) => { s += `<circle cx="${tx + dx}" cy="${ty + dy}" r="6.5" fill="#4f3319"/><circle cx="${tx + dx - 2}" cy="${ty + dy - 2.2}" r="2.4" fill="#86603a"/>`; });
  s += frond(-1, 76, -2, 1) + frond(1, 76, -2, 1) + frond(-0.75, 66, 26, 1) + frond(0.75, 66, 26, 1) + frond(-0.25, 40, 52, 1) + frond(0.25, 40, 52, 1);
  r();
  return { defs, s };
}

function saguaro(seed: number) {
  const defs: string[] = [], r = rng(seed), id = uid('cs');
  defs.push(linear(id, [[0, '#8fcf7a'], [0.4, '#4f9a52'], [1, '#2a6a3a']]));
  let s = ground(30);
  // a column with rounded top, ribs and spines
  const column = (x: number, yb: number, h: number, w: number) => {
    let o = `<path d="M${f(x - w)} ${f(yb)}V${f(yb - h + w)}A${f(w)} ${f(w)} 0 0 1 ${f(x + w)} ${f(yb - h + w)}V${f(yb)}Z" fill="url(#${id})"/>`;
    for (let k = -2; k <= 2; k++) o += stroke(`M${f(x + k * w * 0.38)} ${f(yb - 1)}V${f(yb - h + w * (1 - Math.cos(k * 0.38 * 1.3)) + 2)}`, k < 0 ? '#b6e8a0' : '#1f5530', 0.9, 'opacity=".55"');
    for (let k = 0; k < h / 7; k++) for (let j = -2; j <= 2; j++) o += `<circle cx="${f(x + j * w * 0.38 + 0.4)}" cy="${f(yb - 4 - k * 7 - (j % 2) * 3)}" r=".6" fill="#f4f0d0" opacity=".85"/>`;
    return o;
  };
  // arms: an elbow out, then up
  const arm = (side: number, yb: number, out: number, up: number, w: number) => {
    const x0 = X + side * 10, x1 = X + side * (10 + out);
    let o = `<path d="M${f(x0)} ${f(yb)}Q${f(x1)} ${f(yb)} ${f(x1)} ${f(yb - 12)}" fill="none" stroke="url(#${id})" stroke-width="${w * 2}" stroke-linecap="round"/>`;
    o += column(x1, yb - 10, up, w);
    return o;
  };
  s += arm(-1, Y - 70, 26, 70, 8) + arm(1, Y - 96, 24, 56, 7.5);
  s += column(X, Y, 178, 13);
  // a flower on top
  s += `<g transform="translate(${X} ${Y - 176})">${[0, 72, 144, 216, 288].map(a => `<ellipse cy="-4" rx="2.6" ry="4.2" fill="#fffaf0" transform="rotate(${a})"/>`).join('')}<circle r="2.2" fill="#ffd84d"/></g>`;
  r();
  return { defs, s };
}

function wisteria(seed: number) {
  const defs: string[] = [], r = rng(seed), pal: Pal = ['#3e6e2c', '#5f9a3c', '#8cc25a', '#d6f2a0'];
  let s = ground(52) + trunk(defs, X, Y, X - 6, Y - 96, 14, 8, 14, ['#4a3a30', '#6e5646', '#97806c'], true, seed);
  s += branch(X - 4, Y - 84, X - 44, Y - 116, 4, '#4a3a30', -10) + branch(X - 5, Y - 92, X + 40, Y - 122, 4, '#4a3a30', 12);
  [[-36, -126, 26], [34, -130, 26], [0, -146, 30], [-12, -118, 26], [16, -116, 26]].forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 9, { defs, ry: 0.72, marks: 14 }); });
  // hanging clusters of purple flowers, lighter towards the tip
  for (let i = 0; i < 16; i++) {
    const x = X - 58 + r() * 116, y0 = Y - 118 + r() * 22 - Math.abs(x - X) * 0.1, len = 22 + r() * 20;
    s += stroke(`M${f(x)} ${f(y0)}q1 ${f(len * 0.5)} 0 ${f(len)}`, '#5d7a3a', 0.8);
    for (let k = 0; k < 11; k++) {
      const u = k / 10, w = 5.6 * (1 - u * 0.7), yy = y0 + u * len, c = ['#5b3a9e', '#7b55c8', '#a688e6', '#d9c8ff'][Math.min(3, Math.floor(u * 3.6))];
      s += `<circle cx="${f(x + (k % 2 ? w * 0.5 : -w * 0.5))}" cy="${f(yy)}" r="${f(2.4 - u)}" fill="${c}"/>`;
    }
  }
  return { defs, s };
}

function hydrangea(seed: number) {
  const defs: string[] = [], r = rng(seed), pal: Pal = ['#2f6a3a', '#4a8f4c', '#78b866', '#c4ecaa'];
  let s = ground(56, 10);
  const big = (x: number, y: number, rot: number, l: number) => leaf(x, y, rot, l, l * 0.45, pal[1]) + stroke(`M${f(x)} ${f(y)}l${f(Math.sin(rot * Math.PI / 180) * l * 0.8)} ${f(-Math.cos(rot * Math.PI / 180) * l * 0.8)}`, pal[0], 0.8, 'opacity=".5"');
  s += clump(X, Y - 34, 54, pal, seed, { defs, ry: 0.62, bumps: 12, marks: 6 });
  for (let i = 0; i < 12; i++) { const a = -Math.PI + (i / 11) * Math.PI; s += big(X + Math.cos(a) * 50, Y - 22 + Math.sin(a) * 26 + 8, a * 57 + 90, 16 + r() * 4); }
  // mophead flowers: balls of tiny four-petal florets, shaded like spheres
  const heads: [number, number, number, string[]][] = [
    [-30, -56, 19, ['#3a5fb8', '#5b86e0', '#93b4f5', '#d8e5ff']], [12, -66, 21, ['#6a4cb0', '#8c6ee0', '#b9a2f5', '#ece4ff']],
    [36, -46, 17, ['#3a5fb8', '#5b86e0', '#93b4f5', '#d8e5ff']], [-6, -40, 18, ['#c2508e', '#e27ab0', '#f6add0', '#ffe6f2']], [-40, -30, 14, ['#6a4cb0', '#8c6ee0', '#b9a2f5', '#ece4ff']]
  ];
  heads.forEach(([dx, dy, rad, c]) => {
    const cx = X + dx, cy = Y + dy, id = uid('h');
    defs.push(radial(id, [[0, c[2]], [0.6, c[1]], [1, c[0]]], 0.36, 0.3, 0.8));
    s += `<circle cx="${f(cx + 1.5)}" cy="${f(cy + 2)}" r="${rad}" fill="${c[0]}"/><circle cx="${cx}" cy="${cy}" r="${rad}" fill="url(#${id})"/>`;
    for (let k = 0; k < rad * 1.6; k++) {
      const a = r() * Math.PI * 2, q = Math.sqrt(r()) * 0.88, x = cx + Math.cos(a) * rad * q, y = cy + Math.sin(a) * rad * q;
      const lit = (x - cx) + (y - cy) < -rad * 0.2, col = lit ? c[3] : (x - cx) + (y - cy) > rad * 0.5 ? c[0] : c[2], p = 2 + r() * 0.8;
      s += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(r() * 90)})"><path d="M0 0L${-p} ${-p}L0 ${-p * 1.6}L${p} ${-p}ZM0 0L${-p} ${p}L0 ${p * 1.6}L${p} ${p}Z" fill="${col}" opacity=".9"/><path d="M0 0L${-p} ${-p}L${-p * 1.6} 0L${-p} ${p}ZM0 0L${p} ${-p}L${p * 1.6} 0L${p} ${p}Z" fill="${col}" opacity=".75"/><circle r=".6" fill="${c[0]}"/></g>`;
    }
  });
  return { defs, s };
}

function tulips(seed: number) {
  const defs: string[] = [], r = rng(seed);
  let s = ground(40, 8);
  const cols = [['#a3122a', '#e0283f', '#ff6a78'], ['#c45a00', '#f08a12', '#ffc04d'], ['#b8336a', '#ea5a95', '#ffa3c6']];
  const stems: [number, number, number][] = [[-26, 70, 0], [-8, 96, 1], [10, 82, 0], [26, 66, 2], [0, 60, 2]];
  // broad leaves first
  for (let i = 0; i < 7; i++) { const x = X - 30 + i * 10, rot = -40 + i * 13; s += leaf(x, Y, rot, 40 + r() * 16, 8, i % 2 ? '#4a9a52' : '#3a8444') + stroke(`M${x} ${Y}l${f(Math.sin(rot * Math.PI / 180) * 34)} ${f(-Math.cos(rot * Math.PI / 180) * 34)}`, '#8fd18a', 1, 'opacity=".5"'); }
  stems.forEach(([dx, h, ci]) => {
    const x = X + dx, top = Y - h, c = cols[ci], bend = (r() - 0.5) * 8, id = uid('t');
    defs.push(linear(id, [[0, c[2]], [0.5, c[1]], [1, c[0]]]));
    s += stroke(`M${x} ${Y}Q${f(x + bend)} ${f(Y - h / 2)} ${f(x + bend * 0.6)} ${f(top)}`, '#3f8a44', 2.2);
    const cx = x + bend * 0.6, cy = top;
    // the cup: back petal, two side petals, front petal
    s += `<path d="M${f(cx - 9)} ${f(cy - 4)}Q${f(cx - 9)} ${f(cy - 20)} ${f(cx - 3)} ${f(cy - 21)}Q${f(cx)} ${f(cy - 14)} ${f(cx + 3)} ${f(cy - 21)}Q${f(cx + 9)} ${f(cy - 20)} ${f(cx + 9)} ${f(cy - 4)}Q${f(cx)} ${f(cy + 6)} ${f(cx - 9)} ${f(cy - 4)}Z" fill="${c[0]}"/>`;
    s += `<path d="M${f(cx - 10)} ${f(cy - 6)}Q${f(cx - 11)} ${f(cy - 19)} ${f(cx - 5)} ${f(cy - 23)}Q${f(cx + 1)} ${f(cy - 15)} ${f(cx + 1)} ${f(cy - 3)}Q${f(cx - 6)} ${f(cy + 3)} ${f(cx - 10)} ${f(cy - 6)}Z" fill="url(#${id})"/>`;
    s += `<path d="M${f(cx + 10)} ${f(cy - 6)}Q${f(cx + 11)} ${f(cy - 19)} ${f(cx + 5)} ${f(cy - 23)}Q${f(cx - 1)} ${f(cy - 15)} ${f(cx - 1)} ${f(cy - 3)}Q${f(cx + 6)} ${f(cy + 3)} ${f(cx + 10)} ${f(cy - 6)}Z" fill="${c[1]}"/>`;
    s += `<path d="M${f(cx - 6)} ${f(cy - 2)}Q${f(cx - 7)} ${f(cy - 18)} ${f(cx)} ${f(cy - 22)}Q${f(cx + 7)} ${f(cy - 18)} ${f(cx + 6)} ${f(cy - 2)}Q${f(cx)} ${f(cy + 3)} ${f(cx - 6)} ${f(cy - 2)}Z" fill="url(#${id})"/>`;
    s += stroke(`M${f(cx - 3)} ${f(cy - 6)}Q${f(cx - 4)} ${f(cy - 14)} ${f(cx - 1)} ${f(cy - 18)}`, '#fff', 1.3, 'opacity=".5"');
  });
  return { defs, s };
}

function baobab(seed: number) {
  const defs: string[] = [], r = rng(seed), id = uid('bb'), pal: Pal = ['#47702a', '#6c9a3a', '#9cc65a', '#dcf09a'];
  defs.push(linear(id, [[0, '#c8a58a'], [0.4, '#a3826a'], [1, '#6e5444']]));
  let s = ground(46);
  // the bottle-shaped trunk
  s += `<path d="M${X - 36} ${Y + 1}Q${X - 44} ${Y - 40} ${X - 30} ${Y - 92}Q${X - 22} ${Y - 118} ${X - 18} ${Y - 132}L${X + 18} ${Y - 132}Q${X + 22} ${Y - 118} ${X + 30} ${Y - 92}Q${X + 44} ${Y - 40} ${X + 36} ${Y + 1}Q${X} ${Y + 7} ${X - 36} ${Y + 1}Z" fill="url(#${id})"/>`;
  for (let i = 0; i < 7; i++) { const t = (i + 0.5) / 7 - 0.5; s += stroke(`M${f(X + t * 66)} ${Y - 2}Q${f(X + t * 80)} ${Y - 60} ${f(X + t * 34)} ${Y - 128}`, t < -0.15 ? '#dcc2aa' : '#5c4536', 1, 'opacity=".45"'); }
  // stubby branches spreading flat at the top, each with a small flat tuft
  const tips: [number, number][] = [];
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7, ang = Math.PI + t * Math.PI, len = 34 + r() * 18, x0 = X + (t - 0.5) * 28, y0 = Y - 128;
    const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len * 0.55 - 6;
    s += stroke(`M${f(x0)} ${f(y0)}Q${f((x0 + x1) / 2)} ${f(y0 - 4)} ${f(x1)} ${f(y1)}`, '#8a6b56', 5 - Math.abs(t - 0.5) * 3);
    s += stroke(`M${f(x1)} ${f(y1)}l${f(Math.cos(ang - 0.6) * 9)} ${f(Math.sin(ang - 0.6) * 7)}M${f(x1)} ${f(y1)}l${f(Math.cos(ang + 0.6) * 9)} ${f(Math.sin(ang + 0.6) * 7)}`, '#8a6b56', 2);
    tips.push([x1, y1]);
  }
  tips.forEach(([x, y], i) => { s += clump(x, y - 6, 13 + r() * 4, pal, seed + i * 5, { defs, ry: 0.55, bumps: 8, marks: 6 }); });
  return { defs, s };
}

export const FLORA = {
  maple: { name: 'Maple', draw: maple },
  willow: { name: 'Weeping willow', draw: willow },
  birch: { name: 'Birch', draw: birch },
  spruce: { name: 'Spruce', draw: spruce },
  palm: { name: 'Coconut palm', draw: palm },
  saguaro: { name: 'Saguaro cactus', draw: saguaro },
  wisteria: { name: 'Wisteria', draw: wisteria },
  hydrangea: { name: 'Hydrangea', draw: hydrangea },
  tulips: { name: 'Tulips', draw: tulips },
  baobab: { name: 'Baobab', draw: baobab }
} as const;
export type FloraId = keyof typeof FLORA;

/** one species as SVG markup for the 200 x 260 box */
export function floraArt(id: FloraId, seed = 1) {
  const { defs, s } = FLORA[id].draw(seed);
  return `<defs>${defs.join('')}</defs>${s}`;
}
