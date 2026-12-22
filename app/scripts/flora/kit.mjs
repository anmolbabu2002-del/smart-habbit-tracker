// Drawing kit for the garden's plants (scripts/flora/bake.cjs turns them into pictures).
// 2.5D: flat drawings with one light from the upper left, cool shadows on the lower right, and
// leaves laid over each other like roof tiles. Box 200 x 260, the plant's foot at (100, 236).
export const rng = s => { s |= 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const f = n => (Math.round(n * 10) / 10).toString();
const TAU = Math.PI * 2;
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join(''); };
export const pal = (hi, light, mid, dark, deep) => ({ hi, light, mid, dark, deep });
/** A colour by how much light falls on it: 0 = deep shade, 1 = full light */
export const lit = (P, l) => { const r = [P.deep, P.dark, P.mid, P.light, P.hi], x = Math.max(0, Math.min(0.9999, l)) * 4, i = Math.floor(x); return mix(r[i], r[i + 1], x - i); };

let defs = [], uid = 0;
export const begin = () => { defs = []; uid = 0; };
export const end = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260"><defs>${defs.join('')}</defs>${body}</svg>`;
const stops = st => st.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a == null ? '' : ` stop-opacity="${a}"`}/>`).join('');
export const lin = (st, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => { const id = 'd' + uid++; defs.push(`<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(st)}</linearGradient>`); return `url(#${id})`; };
export const rad = (st, cx = 0.34, cy = 0.24, r = 0.9) => { const id = 'd' + uid++; defs.push(`<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(st)}</radialGradient>`); return `url(#${id})`; };
export const blur = d => { const id = 'd' + uid++; defs.push(`<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${d}"/></filter>`); return `url(#${id})`; };
export const clip = inner => { const id = 'd' + uid++; defs.push(`<clipPath id="${id}">${inner}</clipPath>`); return `url(#${id})`; };
export const at = (x, y, r, s, inner) => `<g transform="translate(${f(x)} ${f(y)})${r ? ` rotate(${f(r)})` : ''}${s !== 1 ? ` scale(${Array.isArray(s) ? s.map(v => +v.toFixed(3)).join(' ') : +s.toFixed(3)})` : ''}">${inner}</g>`;
export const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
export const line = (d, c, w, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
export const glow = (x, y, r, c, o = 0.6) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${rad([[0, c, o], [0.45, c, o * 0.45], [1, c, 0]], 0.5, 0.5, 0.5)}"/>`;

// ── colours: one family per habit ──
export const GREEN = pal('#d9f58a', '#93d755', '#4bab48', '#227a40', '#0e5445');
export const SAGE = pal('#c9f2c4', '#7dd09a', '#3aa27c', '#1c7566', '#0c4b50');
export const FERN = pal('#bff07a', '#6fc954', '#2f9a4c', '#176a45', '#0a4642');
const WHITE = pal('#ffffff', '#fffdf4', '#f1f3e4', '#c9d8cb', '#8fb0a8');
const B = { brown: ['#d09a6c', '#9c6845', '#643f31', '#40262a'], rose: ['#bd918a', '#8a5f5e', '#573b47', '#36242f'], sand: ['#e3c199', '#b38c66', '#7a5a48', '#4c3636'], ash: ['#c9b0a8', '#8f7672', '#5b4852', '#382c38'] };
// a and b: two tones of the colour, so neighbours in a row differ; fl: flower colours
export const FAM = {
  green: { a: GREEN, b: SAGE, fa: WHITE, fb: pal('#fbffe0', '#efffb4', '#cdee7a', '#93c552', '#4f8a42'), eye: '#ffc93c', bark: B.brown },
  pink: { a: pal('#fff4f8', '#ffd3e3', '#fda6c6', '#e577a6', '#9e4488'), b: pal('#ffd3e1', '#ff9bbd', '#f3639a', '#c93f80', '#7b2466'), eye: '#ffd45a', bark: B.rose },
  red: { a: pal('#ffc2a8', '#ff7f69', '#ea4549', '#b72a45', '#691a43'), b: pal('#ffd0c4', '#ff9d90', '#f2656a', '#c53d58', '#7a2350'), eye: '#ffd45a', bark: B.brown },
  orange: { a: pal('#ffe39a', '#ffb556', '#fb7f36', '#d44e34', '#872c43'), b: pal('#fff0c0', '#ffd083', '#ffa24d', '#e2703a', '#97403f'), eye: '#7a3a1c', bark: B.brown },
  yellow: { a: pal('#fffac0', '#ffe65c', '#fdc227', '#e4920f', '#9c521c'), b: pal('#fffde6', '#fff3ab', '#ffdb62', '#efa93a', '#a8632c'), eye: '#9a5320', bark: B.sand },
  blue: { a: pal('#e2f4ff', '#9dd4ff', '#57a7f5', '#3576d4', '#20408f'), b: pal('#e4eaff', '#b0bfff', '#7a8df2', '#5060d2', '#2b3189'), eye: '#ffd45a', bark: B.ash },
  purple: { a: pal('#f7efff', '#d9c2ff', '#ae8cf6', '#7f5adb', '#432b94'), b: pal('#fbe8ff', '#ecb6fb', '#cb7bea', '#9a4cc4', '#5a2788'), eye: '#ffd45a', bark: B.ash }
};
for (const k in FAM) { FAM[k].id = k; FAM[k].fa ||= FAM[k].a; FAM[k].fb ||= FAM[k].b; }

// ── leaves ──
export const leafD = (l, w) => `M0,0C${f(-w)},${f(-l * 0.28)} ${f(-w * 0.8)},${f(-l * 0.72)} 0,${f(-l)}C${f(w * 0.8)},${f(-l * 0.72)} ${f(w)},${f(-l * 0.28)} 0,0Z`;
/** A leaf with a lit and a shaded half and a midrib */
export function leaf(x, y, a, l, w, P, k = 0.6) {
  const L = `M0,0C${f(-w)},${f(-l * 0.28)} ${f(-w * 0.8)},${f(-l * 0.72)} 0,${f(-l)}Z`;
  return at(x, y, a, 1, path(leafD(l, w), lit(P, k - 0.12)) + path(L, lit(P, k + 0.14)) + line(`M0,${f(-l * 0.06)}L0,${f(-l * 0.86)}`, lit(P, k + 0.32), Math.max(0.5, w * 0.13), 'opacity=".7"'));
}
/** A long curved blade from the ground */
export function blade(x, y, bend, l, w, P, k = 0.5) {
  const tx = x + bend, ty = y - l, mx = x + bend * 0.25, my = y - l * 0.62;
  const d = `M${f(x - w)},${f(y)}Q${f(mx - w * 1.15)},${f(my)} ${f(tx)},${f(ty)}Q${f(mx + w * 1.15)},${f(my + l * 0.06)} ${f(x + w)},${f(y)}Z`;
  return path(d, lin([[0, lit(P, k + 0.3)], [0.55, lit(P, k)], [1, lit(P, k - 0.28)]])) + line(`M${f(x)},${f(y - l * 0.08)}Q${f(mx)},${f(my)} ${f(tx - bend * 0.03)},${f(ty + l * 0.08)}`, lit(P, k + 0.35), w * 0.22, 'opacity=".55"');
}
export const stem = (x0, y0, x1, y1, P, w = 3, sway = 0) => { const d = `M${f(x0)},${f(y0)}Q${f(x0 + (x1 - x0) * 0.15 + sway)},${f((y0 + y1) / 2)} ${f(x1)},${f(y1)}`; return line(d, lit(P, 0.22), w) + line(d, lit(P, 0.62), w * 0.42, `transform="translate(${f(-w * 0.2)} 0)"`); };

// ── the little ground under every plant: a tuft, pebbles, tiny flowers (drawn in front of its foot) ──
export function ground(R, F, w = 26, o = {}) {
  let s = '';
  const G = o.P || GREEN, n = o.n ?? 11;
  for (let i = 0; i < (o.stones ?? 3); i++) { const x = 100 + (R() * 2 - 1) * w * 1.15, y = 238 + R() * 5, r = 2 + R() * 2.4; s += `<ellipse cx="${f(x + 0.8)}" cy="${f(y + 0.9)}" rx="${f(r * 1.3)}" ry="${f(r * 0.8)}" fill="#1f5a3c" opacity=".3"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.25)}" ry="${f(r * 0.85)}" fill="${rad([[0, '#fbf6ec'], [0.6, '#cfc8bd'], [1, '#938d92']])}"/>`; }
  for (let i = 0; i < n; i++) { const x = 100 + ((i + 0.5) / n * 2 - 1) * w + (R() - 0.5) * 5; s += blade(x, 240 + R() * 3, (x - 100) * 0.16 + (R() - 0.5) * 7, 8 + R() * 9, 1.3, G, 0.4 + R() * 0.3); }
  for (let i = 0; i < (o.flowers ?? 3); i++) { const x = 100 + (R() * 2 - 1) * w * 1.1, y = 235 + R() * 6; s += line(`M${f(x)},${f(y + 5)}V${f(y)}`, '#2f8a48', 1) + tiny(x, y, 2.5 + R(), F.fa, F.eye); }
  return s;
}
/** A tiny five-petal flower */
export function tiny(x, y, r, P, eye = '#ffc93c', a = 0, k = 0.8) {
  let s = ''; for (let i = 0; i < 5; i++) s += `<ellipse cy="${f(-r * 0.62)}" rx="${f(r * 0.46)}" ry="${f(r * 0.6)}" transform="rotate(${f(a + i * 72)})" fill="${lit(P, k - (i === 1 || i === 2 ? 0.2 : 0))}"/>`;
  return at(x, y, 0, 1, s + `<circle r="${f(r * 0.3)}" fill="${eye}"/>`);
}

// ── crowns ──
/** A cloud-like outline: rounded bumps round an ellipse */
export function puff(cx, cy, r, n, R, sq = 0.9) {
  const a0 = R() * TAU, p = Array.from({ length: n }, (_, i) => { const a = a0 + (i + (R() - 0.5) * 0.35) * TAU / n, k = r * (0.9 + R() * 0.08); return [cx + Math.cos(a) * k, cy + Math.sin(a) * k * sq]; });
  return `M${f(p[0][0])},${f(p[0][1])}` + p.map((q, i) => { const w = p[(i + 1) % n], c = Math.hypot(w[0] - q[0], w[1] - q[1]) * 0.6; return `A${f(c)},${f(c)} 0 0 1 ${f(w[0])},${f(w[1])}`; }).join('') + 'Z';
}
export const jig = (b, R, k = 3) => b.map(([x, y, r]) => [x + (R() - 0.5) * 2 * k, y + (R() - 0.5) * 2 * k, r * (0.96 + R() * 0.08)]);
/**
 * Foliage: a heap of balls, back to front. Each is a soft shaded puff covered in leaves (or
 * blossoms) that take the light where it falls; a shadow falls on the balls behind.
 * o.tile(x, y, light, angle, R): what covers it (default leaves); o.density, o.sq, o.edge
 */
export function crown(balls, P, R, o = {}) {
  const sq = o.sq ?? 0.9, dens = o.density ?? 1, len = o.len ?? 8.5, wid = o.wid ?? 2.7;
  const base = rad([[0, P.hi], [0.28, P.light], [0.6, P.mid], [0.86, P.dark], [1, P.deep]], 0.3, 0.17, 0.98);
  const shade = lin([[0.3, P.deep, 0], [1, P.deep, 0.62]], 0.28, 0, 0.62, 1), sheen = rad([[0, '#ffffff', 0.5], [1, '#ffffff', 0]], 0.5, 0.5, 0.5), soft = blur(4.5);
  const [x0, y0, x1, y1] = [Math.min(...balls.map(b => b[0] - b[2])), Math.min(...balls.map(b => b[1] - b[2])), Math.max(...balls.map(b => b[0] + b[2])), Math.max(...balls.map(b => b[1] + b[2]))];
  const tile = o.tile || ((x, y, l, a) => { const w = wid * (0.85 + R() * 0.4), n = len * (0.8 + R() * 0.45); return at(x, y, a, 1, path(leafD(n, w), lit(P, l)) + (l > 0.42 ? path(`M0,0C${f(-w)},${f(-n * 0.28)} ${f(-w * 0.8)},${f(-n * 0.72)} 0,${f(-n)}Z`, lit(P, l + 0.13)) : '')); });
  let s = '', prev = '';
  balls.forEach(([x, y, r]) => {
    const d = puff(x, y, r, o.bumps ?? 9, R, sq), me = clip(`<path d="${d}"/>`);
    if (prev) s += `<g clip-path="${clip(prev)}"><path d="${d}" transform="translate(3 6)" fill="${P.deep}" opacity=".62" filter="${soft}"/></g>`;
    prev += `<path d="${d}"/>`;
    s += path(d, base);
    // how light it is here: the ball's own roundness, and where it sits in the whole crown
    const light = (px, py) => { const nx = (px - x) / r, ny = (py - y) / (r * sq), g = ((px - x0) / (x1 - x0)) * 0.35 + ((py - y0) / (y1 - y0)) * 0.65; return 0.74 - (nx * 0.42 + ny * 0.62) * 0.42 - (g - 0.42) * 0.34; };
    // leaves at the edge break the outline
    const ne = Math.round((o.edge ?? 1) * r * 0.62);
    for (let i = 0; i < ne; i++) { const a = R() * TAU, px = x + Math.cos(a) * r * 0.93, py = y + Math.sin(a) * r * 0.93 * sq; s += tile(px, py, Math.max(0.1, light(px, py) + (R() - 0.5) * 0.2), a * 57.3 + 90 + (R() - 0.5) * 60, R); }
    // then rows of leaves from the bottom up, so each row lies over the one below
    const step = (o.step ?? 5.4) / Math.sqrt(dens), rows = []; for (let py = y + r * sq * 0.96; py > y - r * sq; py -= step) rows.push(py);
    let inner = '';
    rows.forEach((py, k) => { const h = Math.sqrt(Math.max(0, 1 - ((py - y) / (r * sq)) ** 2)) * r; for (let px = x - h + (k % 2) * step * 0.6; px < x + h; px += step * 1.25) { const qx = px + (R() - 0.5) * step, qy = py + (R() - 0.5) * step * 0.8; inner += tile(qx, qy, light(qx, qy) + (R() - 0.5) * 0.22, 180 + (qx - x) / r * -52 + (R() - 0.5) * 46, R); } });
    s += `<g clip-path="${me}">${inner}<path d="${d}" fill="${shade}"/><ellipse cx="${f(x - r * 0.34)}" cy="${f(y - r * 0.46 * sq)}" rx="${f(r * 0.6)}" ry="${f(r * 0.42)}" fill="${sheen}" opacity="${o.sheen ?? 0.75}"/></g>`;
    if (o.over) s += o.over(x, y, r, light, R);
  });
  return s;
}
/** Blossoms instead of leaves (for crown's tile) */
export const blossomTile = (P, eye, r = 4.6) => (x, y, l, a, R) => { const k = Math.max(0.16, l + 0.1), q = r * (0.75 + R() * 0.45); let s = ''; for (let i = 0; i < 5; i++) { const p = lit(P, k + (i % 2 ? 0.06 : -0.06)); s += `<g transform="rotate(${f(a + i * 72)})"><path d="M0,0C${f(-q * 0.62)},${f(-q * 0.35)} ${f(-q * 0.52)},${f(-q)} ${f(-q * 0.12)},${f(-q)}L0,${f(-q * 0.86)}L${f(q * 0.12)},${f(-q)}C${f(q * 0.52)},${f(-q)} ${f(q * 0.62)},${f(-q * 0.35)} 0,0Z" fill="${p}"/></g>`; } return `<ellipse cx="${f(x + 0.9)}" cy="${f(y + 1.5)}" rx="${f(q * 0.9)}" ry="${f(q * 0.8)}" fill="${lit(P, k - 0.42)}" opacity=".5"/>` + at(x, y, 0, [1, 0.92], s + `<circle r="${f(q * 0.2)}" fill="${eye}" opacity="${k > 0.4 ? 1 : 0.5}"/>`); };

// ── wood ──
/** A tapered limb along a curve, lit from the left, with bark lines */
export function limb(pts, w0, w1, C, R, o = {}) {
  // pts: quadratic [x0,y0, cx,cy, x1,y1]
  const [ax, ay, bx, by, cx, cy] = pts, n = 14, L = [], Rr = [], mid = [];
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, x = ax * u * u + 2 * bx * u * t + cx * t * t, y = ay * u * u + 2 * by * u * t + cy * t * t; let dx = 2 * (bx - ax) * u + 2 * (cx - bx) * t, dy = 2 * (by - ay) * u + 2 * (cy - by) * t; const q = Math.hypot(dx, dy) || 1; dx /= q; dy /= q; const w = w0 + (w1 - w0) * t; L.push([x + dy * w, y - dx * w]); Rr.push([x - dy * w, y + dx * w]); mid.push([x, y, dy, -dx, w]); }
  const d = 'M' + [...L, ...Rr.reverse()].map(p => p.map(f).join(',')).join('L') + 'Z', left = L[0][0] < Rr[Rr.length - 1][0];
  const steep = Math.abs(cy - ay) > Math.abs(cx - ax);
  let s = path(d, steep ? lin([[0, C[0]], [0.42, C[1]], [0.8, C[2]], [1, C[3]]], 0, 0, 1, 0) : lin([[0, C[0]], [0.5, C[1]], [1, C[3]]]), 'stroke-linejoin="round"');
  if (w0 > 3) for (let k = 0; k < (o.bark ?? 5); k++) { const q = (k + 0.5 + (R() - 0.5) * 0.6) / (o.bark ?? 5) * 2 - 1, i0 = Math.floor(R() * 5), i1 = Math.min(n, i0 + 4 + Math.floor(R() * 6)); s += line('M' + mid.slice(i0, i1 + 1).map(m => `${f(m[0] + m[2] * m[4] * q * 0.8)},${f(m[1] + m[3] * m[4] * q * 0.8)}`).join('L'), (left ? q > 0 : q < 0) ? C[0] : C[3], Math.max(0.6, w0 * 0.09), 'opacity=".5"'); }
  return s;
}
/** A limb through many points (smooth), tapering from w0 to w1 */
export function limbThrough(P, w0, w1, C, R, bark = 9) {
  const q = [], n = 9; for (let i = 0; i < P.length - 1; i++) { const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2; for (let j = 0; j < n; j++) { const t = j / n, c = d => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t * t * t); q.push([c(0), c(1)]); } } q.push(P[P.length - 1]);
  const m = q.map((p, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = w0 + (w1 - w0) * i / (q.length - 1); return [p[0], p[1], -(b[1] - a[1]) / h, (b[0] - a[0]) / h, w]; });
  let s = ''; const at = (i, k) => `${f(m[i][0] + m[i][2] * m[i][4] * k)},${f(m[i][1] + m[i][3] * m[i][4] * k)}`; const band = (a, b, c) => path('M' + m.map((_, i) => at(i, a)).join('L') + 'L' + m.map((_, i) => at(m.length - 1 - i, b)).join('L') + 'Z', c);
  s += band(-1, 1, C[3]) + band(-1, 0.5, C[2]) + band(-1, 0, C[1]) + band(-1, -0.55, C[0]); // (its left side faces the light when it grows upward)
  for (let j = 0; j < bark; j++) { const u = R() * 1.7 - 0.85, i0 = Math.floor(R() * (m.length - 8)), i1 = i0 + 5 + Math.floor(R() * 8); s += line('M' + m.slice(i0, i1).map((_, i) => at(i0 + i, u)).join('L'), u < 0 ? C[2] : C[1], 0.9, 'opacity=".6"'); }
  return s;
}
/** A trunk with roots at the foot, bark, a knot, and the crown's shadow at the top */
export function trunk(R, C, o = {}) {
  const top = o.top ?? 150, w0 = o.w0 ?? 10, w1 = o.w1 ?? 7, lean = o.lean ?? 0, bend = o.bend ?? 0, y0 = 237, x1 = 100 + lean;
  const cl = 100 + bend, h = y0 - top, m = y0 - h * 0.45;
  const d = `M${f(100 - w0 * 2)},${y0 + 1}C${f(100 - w0 * 1.15)},${y0 - 4} ${f(cl - w0 * 0.95)},${f(y0 - h * 0.2)} ${f(cl - (w0 + w1) * 0.45)},${f(m)}S${f(x1 - w1)},${f(top + h * 0.2)} ${f(x1 - w1)},${top}Q${f(x1)},${f(top - w1)} ${f(x1 + w1)},${top}C${f(x1 + w1)},${f(top + h * 0.2)} ${f(cl + (w0 + w1) * 0.47)},${f(m + 4)} ${f(cl + w0 * 0.98)},${f(y0 - h * 0.2)}S${f(100 + w0 * 1.25)},${y0 - 3} ${f(100 + w0 * 2.05)},${y0 + 2}Q${f(100 + w0 * 1.2)},${y0 + 5} ${f(100 + w0 * 0.55)},${y0 + 2}Q${f(100 + w0 * 0.1)},${y0 + 6} ${f(100 - w0 * 0.5)},${y0 + 3}Q${f(100 - w0 * 1.2)},${y0 + 5} ${f(100 - w0 * 2)},${y0 + 1}Z`;
  const me = clip(`<path d="${d}"/>`); let b = '';
  for (let k = 0; k < 13; k++) { const q = -0.95 + k * 0.16 + (R() - 0.5) * 0.1, yA = top + R() * h * 0.5, yB = yA + h * (0.25 + R() * 0.45), X = t => { const y = t, u = (y - top) / h; return (x1 * (1 - u) + 100 * u) + (cl - (100 + lean * 0.5)) * 4 * u * (1 - u) * 0.6 + q * (w1 + (w0 - w1) * u + (u > 0.85 ? w0 * (u - 0.85) * 5 : 0)); }; b += line(`M${f(X(yA))},${f(yA)}Q${f(X((yA + yB) / 2) + (R() - 0.5) * 3)},${f((yA + yB) / 2)} ${f(X(yB))},${f(yB)}`, q < -0.1 ? (k % 2 ? C[0] : C[2]) : C[3], 0.8 + R() * 0.9, `opacity="${q < -0.1 ? 0.55 : 0.5}"`); }
  if (w0 > 8) { const ky = top + h * 0.55, kx = cl - 1; b += `<ellipse cx="${f(kx)}" cy="${f(ky)}" rx="${f(w0 * 0.3)}" ry="${f(w0 * 0.42)}" fill="${C[3]}" opacity=".6"/><ellipse cx="${f(kx - 0.5)}" cy="${f(ky - 0.4)}" rx="${f(w0 * 0.16)}" ry="${f(w0 * 0.26)}" fill="${C[1]}" opacity=".7"/>`; }
  b += `<ellipse cx="${f(100 - w0)}" cy="${y0}" rx="${f(w0 * 0.9)}" ry="5" fill="#7cc653" opacity="${o.moss ?? 0.55}"/>`;
  return path(d, lin([[0.12, C[0]], [0.42, C[1]], [0.72, C[2]], [0.95, C[3]]], 0, 0, 1, 0)) + `<g clip-path="${me}">${b}<path d="${d}" fill="${lin([[0, C[3], 0.9], [0.42, C[3], 0]])}"/></g>`;
}
/** Branches that fork from a point; returns [drawing, tips] */
export function fork(x, y, a, len, w, depth, C, R, tips = []) {
  const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len, side = (R() - 0.5) * len * 0.3;
  let s = limb([x, y, (x + x1) / 2 - Math.sin(a) * side, (y + y1) / 2 + Math.cos(a) * side, x1, y1], w, w * 0.66, C, R, { bark: 2 });
  if (!depth) tips.push([x1, y1, a]);
  else { const n = depth > 1 ? 2 : 2 + (R() < 0.35 ? 1 : 0); for (let i = 0; i < n; i++) s = fork(x1, y1, a + (i - (n - 1) / 2) * (0.85 + R() * 0.25) + (R() - 0.5) * 0.22 + (-Math.PI / 2 - a) * 0.12, len * (0.68 + R() * 0.16), w * 0.66, depth - 1, C, R, tips)[0] + s; }
  return [s, tips];
}
export const sparkle = (x, y, r, c = '#ffffff', o = 1) => path(`M${f(x)},${f(y - r)}Q${f(x + r * 0.12)},${f(y - r * 0.12)} ${f(x + r)},${f(y)}Q${f(x + r * 0.12)},${f(y + r * 0.12)} ${f(x)},${f(y + r)}Q${f(x - r * 0.12)},${f(y + r * 0.12)} ${f(x - r)},${f(y)}Q${f(x - r * 0.12)},${f(y - r * 0.12)} ${f(x)},${f(y - r)}Z`, c, `opacity="${o}"`);
