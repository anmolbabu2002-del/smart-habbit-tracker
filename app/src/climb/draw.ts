// The mountain, painted once onto canvases that then only slide. Few, large, soft shapes: a lit side, a
// shaded side, and thick rounded ledges that stand out from it. Depth comes from light, not from detail.
import { trailOf, rng, seedOf, type Node } from './route';
import type { Look } from './look';

const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => { const u = Math.max(0, Math.min(1, t)), A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * u).toString(16).padStart(2, '0')).join(''); };
type C = CanvasRenderingContext2D;

const dot = (c: C, x: number, y: number, r: number, col: string, ry = r, a = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r, ry, a, 0, 7); c.fill(); };
export function tree(c: C, k: Look, x: number, y: number, s: number, flip = false) {
  if (!k.tree) return; const [kind, a, b] = k.tree, deep = mix(b, '#4a5a80', 0.16), lit = mix(a, '#ffffff', 0.3);
  c.save(); c.translate(x, y); dot(c, 5, 1, 20, 'rgba(40,50,90,.11)', 4.4); c.scale(flip ? -s : s, s);
  if (kind === 'round') {
    c.strokeStyle = '#9c7a62'; c.lineCap = 'round'; c.lineWidth = 5.4; c.stroke(new Path2D('M0,0Q1,-12 0,-26')); c.lineWidth = 3; c.stroke(new Path2D('M0,-17Q6,-22 9,-28M0,-14Q-6,-19-9,-25')); c.strokeStyle = '#b8967c'; c.lineWidth = 1.7; c.stroke(new Path2D('M-1.4,-1Q-.4,-12-1.4,-24'));
    const B = [[-15, -33, 12], [14, -33, 13], [0, -31, 13], [-10, -47, 14], [11, -47, 13], [0, -58, 12]], p = new Path2D(); for (const [px, py, r] of B) { p.moveTo(px + r, py); p.arc(px, py, r, 0, 7); }
    c.fillStyle = deep; c.fill(p); c.save(); c.clip(p);
    for (const [px, py, r] of B) { dot(c, px - 1.5, py - 2, r * 0.97, b); dot(c, px - 3.6, py - 4, r * 0.8, a); dot(c, px - 5.4, py - 6.4, r * 0.42, lit, r * 0.34, -0.5); }
    const R = rng(Math.round(x * 7 + y)); for (let i = 0; i < 20; i++) { const u = R() * 50 - 25, v = -62 + R() * 40; dot(c, u, v, 1.5, u + v * 0.4 < -18 ? mix(a, '#ffffff', 0.45) : mix(b, deep, 0.5), 1); }
    c.restore();
  } else {
    c.fillStyle = '#9c7a62'; c.beginPath(); c.roundRect(-2.6, -12, 5.2, 13, 2.4); c.fill();
    for (const [w, yy, h] of [[20, -8, 22], [16.500, -21, 21], [12.500, -34, 20], [8, -46, 16]]) { const p = new Path2D(`M${-w},${yy}Q${-w * 0.75},${yy + 3.500} ${-w * 0.5},${yy + 0.500}T0,${yy + 1}T${w * 0.5},${yy + 0.500}T${w},${yy}Q${w * 0.35},${yy - h * 0.5} 0,${yy - h}Q${-w * 0.35},${yy - h * 0.5} ${-w},${yy}Z`); c.fillStyle = b; c.fill(p); c.save(); c.clip(p); c.fillStyle = a; c.fill(new Path2D(`M-30,8V-80H2Q-3,${yy - h * 0.4} 1,${yy + 4}Z`)); c.fillStyle = 'rgba(40,60,90,.1)'; c.fillRect(-30, yy - 2.500, 60, 6); if (k.snow) { c.fillStyle = '#fff'; c.fill(new Path2D(`M0,${yy - h - 2}Q${-w * 0.4},${yy - h * 0.45} ${-w * 0.78},${yy - h * 0.12}Q${-w * 0.45},${yy - h * 0.06} ${-w * 0.3},${yy - h * 0.26}T${w * 0.1},${yy - h * 0.3}T${w * 0.42},${yy - h * 0.42}Z`)); } c.restore(); }
  }
  c.restore();
}
function bush(c: C, k: Look, x: number, y: number, s: number) { // a low shrub (a soft heap of snow higher up)
  const [a, b] = k.snow ? ['#ffffff', mix(k.lip, k.shade, 0.16)] : [mix(k.top, k.lip, 0.35), mix(k.lip, '#4a6a70', 0.16)];
  c.save(); c.translate(x, y); c.scale(s, s); dot(c, 3, 0.500, 15, 'rgba(40,50,90,.09)', 3.200); for (const [px, r] of [[-8, 7], [8, 6.500], [0, 9.500]]) { c.save(); c.beginPath(); c.arc(px, -r * 0.55, r, 0, 7); c.fillStyle = b; c.fill(); c.clip(); dot(c, px - r * 0.3, -r * 0.8, r * 0.88, a); c.restore(); } c.restore();
}
/** Grass, stones and tiny flowers on the ground (snow: soft drifts) */
function ground(c: C, k: Look, x: number, y: number, rx: number, ry: number, n: number, R: () => number) {
  for (let i = 0; i < n; i++) { const a = R() * 6.283, q = 0.5 + R() * 0.4, gx = x + Math.cos(a) * rx * q, gy = y + Math.sin(a) * ry * q, z = R();
    if (k.snow) { if (z < 0.5) dot(c, gx, gy, 5 + z * 9, 'rgba(120,145,215,.1)', 1.600); continue; }
    if (k.petals && z < 0.42) { const col = k.petals[z < 0.24 ? 0 : 1]; c.strokeStyle = mix(k.lip, k.top, 0.2); c.lineWidth = 1.200; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + 0.500, gy - 4.500); c.stroke(); for (let p = 0; p < 5; p++) dot(c, gx + 0.500 + Math.cos(p * 1.257) * 1.700, gy - 5.500 + Math.sin(p * 1.257) * 1.500, 1.250, col); dot(c, gx + 0.500, gy - 5.500, 0.950, col === '#ffe08a' ? '#f0a84a' : '#f6c95c'); }
    else if (z < 0.9) { c.strokeStyle = mix(k.lip, k.top, 0.15); c.lineWidth = 1.350; c.lineCap = 'round'; c.stroke(new Path2D(`M${gx},${gy}q-2,-3.500-3.200,-5M${gx},${gy}q0,-4 .4,-6.500M${gx},${gy}q2,-3 3.800,-4`)); }
    else { dot(c, gx + 0.500, gy + 0.800, 3.600, mix(k.shade, '#5a5c90', 0.15), 2.300); dot(c, gx, gy, 3.400, k.rock, 2); }
  }
}

// the rock: broad facets, close in tone, turning from the light on the left to the shade on the right
const H = 128, COLS = 4;
const h2 = (a: number, b: number) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 77, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const vert = (r: number, i: number): [number, number] => { const y = r * H, l = 90 + Math.sin(r * 1.3) * 22 + (h2(r, 90) - 0.5) * 34, x = 304 + Math.sin(r * 1.1 + 2) * 20 + (h2(r, 91) - 0.5) * 34; return [l + (x - l) * [0, 0.27, 0.54, 0.8, 1][i] + (i && i < COLS ? (h2(r, i) - 0.5) * 34 : 0), y + (h2(r, i + 40) - 0.5) * 58]; };
function wall(c: C, k: Look, y0: number, y1: number) {
  for (let r = Math.floor(y0 / H) - 2; r < y1 / H + 2; r++) for (let i = 0; i < COLS; i++) {
    const a = vert(r, i), b = vert(r, i + 1), d = vert(r + 1, i + 1), e = vert(r + 1, i);
    for (const t of h2(r, i + 60) < 0.5 ? [[a, b, d], [a, d, e]] : [[a, b, e], [b, d, e]]) {
      const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3, u = (cx - 110) / 175 + (h2(Math.round(cx), Math.round(cy)) - 0.5) * 0.36, col = u < 0.12 ? mix(k.rock, '#ffffff', 0.5 - u * 2) : mix(k.rock, k.shade, (u - 0.12) * 1.15);
      c.beginPath(); t.forEach(([x, y], q) => q ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fillStyle = c.strokeStyle = col; c.lineWidth = 0.9; c.fill(); c.stroke();
      if (h2(Math.round(cy), Math.round(cx)) > 0.5) { // the grain of the rock: a few fine lines along a plane
        c.save(); c.clip(); c.strokeStyle = u < 0.5 ? 'rgba(90,84,130,.085)' : 'rgba(255,255,255,.15)'; c.lineWidth = 1.300; c.lineCap = 'round'; for (let q = 0; q < 4; q++) { const lx = cx - 16 + q * 10, ly = cy - 20 + ((q * 17) % 26); c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx - 5, ly + 15); c.lineTo(lx - 3, ly + 25); c.stroke(); } c.restore();
      }
    }
  }
  for (let r = Math.floor(y0 / 96) - 1; r < y1 / 96 + 1; r++) { // small steps in the rock, where moss or snow lies
    const q = h2(r, 7), x = 128 + h2(r, 8) * 136, y = r * 96 + h2(r, 9) * 50, w = 11 + q * 13; if (q < 0.34) continue;
    c.fillStyle = mix(k.shade, '#5a5c90', 0.13); c.fill(new Path2D(`M${x - w},${y + 1}Q${x - w * 0.3},${y + 11} ${x + w * 0.2},${y + 9}T${x + w},${y + 1}Z`)); c.fillStyle = mix(k.lip, k.rock, 0.16); c.beginPath(); c.ellipse(x, y + 1.800, w, 3.200, 0, 0, 7); c.fill(); c.fillStyle = mix(k.top, k.rock, 0.12); c.beginPath(); c.ellipse(x, y, w, 3.100, 0, 0, 7); c.fill();
    if (!k.snow && q > 0.55) ground(c, k, x, y, w * 0.8, 1.500, 3, rng(r * 31 + 5)); else if (q > 0.7) bush(c, k, x + 2, y, 0.42);
  }
}

/** A ledge: a thick rounded slab with a soft underside */
export function ledge(c: C, k: Look, n: Node) {
  const { x, y, w, camp } = n, rx = w / 2, ry = w * (camp ? 0.135 : 0.16), d = camp ? 40 : 31, rnd = rng(seedOf(n.day) + n.k * 97), s = x < 195 ? -1 : 1;
  { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(52,56,110,.2)'); g.addColorStop(0.55, 'rgba(52,56,110,.13)'); g.addColorStop(1, 'rgba(52,56,110,0)'); c.save(); c.translate(x + 9, y + d * 0.95); c.scale(rx * 1.05, d * 0.86); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore(); }
  const P: [number, number][] = [[-1, 0], [-0.7, 0.78], [-0.16, 1.32], [0.34, 1.16], [0.8, 0.62], [1, 0]].map(([p, q]) => [x + p * rx, y + q * d + (q ? (rnd() - 0.5) * 6 : 0)]), mid: [number, number] = [x + rx * (0.02 + rnd() * 0.16), y + ry * 0.8], dark = mix(k.shade, '#5a5c90', 0.2);
  P.slice(1).forEach((p, i) => { c.beginPath(); c.moveTo(...mid); c.lineTo(...P[i]); c.lineTo(...p); c.closePath(); c.fillStyle = c.strokeStyle = mix(mix(k.rock, '#ffffff', 0.15), dark, [0.12, 0.34, 0.66, 0.86, 1][i]); c.lineWidth = 1; c.lineJoin = 'round'; c.fill(); c.stroke(); });
  // the ground on top, as thick as a cushion
  const t = camp ? 8 : 6, m = camp ? 13 : 9; let hem = `M${x + rx},${y}`; for (let i = 0; i < m; i++) { const am = (i + 0.5) / m * Math.PI, an = (i + 1) / m * Math.PI, z = t + 3 + rnd() * (k.snow ? 5 : 7); hem += `Q${(x + Math.cos(am) * rx * 1.02).toFixed(1)},${(y + Math.sin(am) * ry + z * 1.5).toFixed(1)} ${(x + Math.cos(an) * rx).toFixed(1)},${(y + Math.sin(an) * ry + (i < m - 1 ? t : 0)).toFixed(1)}`; }
  const edge = new Path2D(hem + 'Z'); c.save(); c.translate(0, 3); c.fillStyle = 'rgba(52,56,110,.12)'; c.fill(edge); c.restore(); const g = c.createLinearGradient(x - rx, 0, x + rx, 0); g.addColorStop(0, mix(k.lip, k.top, 0.35)); g.addColorStop(1, mix(k.lip, '#5a6a90', 0.1)); c.fillStyle = g; c.fill(edge); c.beginPath(); c.ellipse(x, y, rx, ry, 0, Math.PI, 0); c.fill();
  c.fillStyle = k.top; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); c.save(); c.clip(); dot(c, x - rx * 0.2, y - ry * 0.3, rx * 0.74, k.snow ? 'rgba(130,150,215,.075)' : 'rgba(255,255,255,.17)', ry * 0.62); c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y + 1.2, rx - 0.6, ry - 0.4, 0, Math.PI * 1.02, Math.PI * 1.7); c.stroke(); c.restore();
  ground(c, k, x, y, rx, ry, camp ? 13 : 8, rnd); if (camp || !n.way) return;
  const q = rnd(); if (k.tree && q < 0.62) { tree(c, k, x + s * w * 0.31, y - 2, 0.86 + rnd() * 0.22, s > 0); if (rnd() < 0.6) bush(c, k, x + s * w * 0.13, y - ry * 0.55, 0.62); } else bush(c, k, x + s * w * 0.34, y - 1, 0.9);
}
function track(c: C, k: Look, a: Node, b: Node) { const d = new Path2D(trailOf(a, b)); c.lineCap = 'round'; c.strokeStyle = mix(k.shade, '#5a5c90', 0.1); c.save(); c.translate(0, 4); c.lineWidth = 17; c.stroke(d); c.restore(); c.strokeStyle = mix(k.rock, '#ffffff', 0.45); c.lineWidth = 15; c.stroke(d); }

/** One slice of the mountain */
export function slice(c: C, k: Look, nodes: Node[], y0: number, y1: number) {
  wall(c, k, y0, y1);
  const near = nodes.map((n, i) => [n, nodes[i - 1]] as const).filter(([n, a]) => (n.y > y0 - 200 && n.y < y1 + 200) || (a && a.y > y0 - 200 && a.y < y1 + 200));
  for (const [n, a] of near) if (n.way === 'trail' && a) track(c, k, a, n);
  for (const [n] of [...near].reverse()) ledge(c, k, n);
}
