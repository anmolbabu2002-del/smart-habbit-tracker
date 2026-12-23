// Everything on the mountain that moves or lights up, as small SVGs in the mountain's own coordinates:
// the ways up, the rides, the camp (it grows with every full day) and the animals that move in.
import type { Look } from './look';
import { bridgeOf, ladderOf, ropeOf, stonesOf, trailOf, type Node } from './route';
import { mix } from './draw';

const f = (n: number) => Math.round(n * 10) / 10;
const ROPE = '#dcb386', DARK = '#b08a66', POST = '#9c7857';
const svg = (x: number, y: number, w: number, h: number, body: string, attr = '') => `<svg ${attr} style="left:${f(x)}px;top:${f(y)}px;width:${f(w)}px;height:${f(h)}px" viewBox="${f(x)} ${f(y)} ${f(w)} ${f(h)}">${body}</svg>`;
const cord = (x: number, y0: number, y1: number, knots = 30, c = ROPE, d = DARK) => { let o = `<path d="M${x},${y0}V${y1}" stroke="${d}" stroke-width="6.4" stroke-linecap="round"/><path d="M${x - 0.9},${y0}V${y1}" stroke="${c}" stroke-width="4.2" stroke-linecap="round" stroke-dasharray="5 2.4"/>`; for (let y = y0 + knots * 0.9; y < y1 - 4; y += knots) o += `<circle cx="${x}" cy="${f(y)}" r="5.4" fill="${d}"/><circle cx="${x - 1}" cy="${f(y - 1)}" r="4.2" fill="${c}"/>`; return o; };

/** The way up to `b`, waiting (or, on the way behind you, used) */
export function wayUp(k: Look, a: Node, b: Node, used: boolean): string {
  const x0 = Math.min(a.x, b.x) - 100, w = Math.abs(a.x - b.x) + 200, y0 = b.y - 170, h = a.y - b.y + 230, box = (s: string) => svg(x0, y0, w, h, s, `data-way="${b.way}"`);
  switch (b.way) {
    case 'stones': return box(stonesOf(a, b).map(([x, y]) => `<g class="stn"><path d="M${f(x - 17)},${f(y)}C${f(x - 15)},${f(y + 13)} ${f(x - 7)},${f(y + 17)} ${f(x)},${f(y + 17)}S${f(x + 15)},${f(y + 13)} ${f(x + 17)},${f(y)}Z" fill="${mix(k.shade, '#5a5c90', 0.1)}"/><ellipse cx="${f(x)}" cy="${f(y + 3)}" rx="17" ry="5.6" fill="${k.lip}"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="17" ry="5.6" fill="${k.top}"/></g>`).join(''));
    case 'rope': { const r = ropeOf(a, b); return box(`<g class="swing" style="transform-origin:${r.x}px ${r.y0}px">${cord(r.x, r.y0, r.y1)}</g><circle cx="${r.x}" cy="${r.y0 - 3}" r="5" fill="${POST}"/><circle cx="${r.x - 1.2}" cy="${r.y0 - 4.4}" r="2.2" fill="#a97a58"/>`); }
    case 'ladder': { const r = ladderOf(a, b); let o = `<path d="M${r.x - 7},${r.y0 - 10}V${r.y1 + 3}M${r.x + 15},${r.y0 - 10}V${r.y1 + 3}" stroke="#1e2258" stroke-width="4" opacity=".16"/><path d="M${r.x - 11},${r.y0 - 15}V${r.y1}M${r.x + 11},${r.y0 - 15}V${r.y1}" stroke="${DARK}" stroke-width="5.4" stroke-linecap="round"/><path d="M${r.x - 12},${r.y0 - 14}V${r.y1}M${r.x + 10},${r.y0 - 14}V${r.y1}" stroke="${ROPE}" stroke-width="2.2" stroke-linecap="round"/>`; for (let y = r.y0; y < r.y1 - 4; y += 16) o += `<path d="M${r.x - 11},${f(y + 1.4)}h22" stroke="${DARK}" stroke-width="5" stroke-linecap="round"/><path d="M${r.x - 11},${f(y)}h22" stroke="#d9a468" stroke-width="3.6" stroke-linecap="round"/>`; return box(o); }
    case 'bridge': {
      const B = bridgeOf(a, b), n = 10; let o = `<path d="${B.d(-9)}" fill="none" stroke="#1e2258" stroke-width="7" opacity=".12"/><path d="${B.d(21)}" fill="none" stroke="${DARK}" stroke-width="2.8"/><path d="${B.d(0)}" fill="none" stroke="${DARK}" stroke-width="2.8"/>`;
      for (let q = 0; q < n; q++) { const [x, y] = B.at((q + 0.5) / n), end = q < 1 || q > n - 2; o += `<g class="pl" style="opacity:${used || end ? 1 : 0}"><path d="M${f(x)},${f(y)}v-21" stroke="${DARK}" stroke-width="1.7"/><path d="M${f(x - 8)},${f(y - 3)}l4,-3h12l-3,4v4h-12Z" fill="${DARK}"/><path d="M${f(x - 8)},${f(y - 3)}l4,-3.4h12l-3,3.8Z" fill="#e3b27a"/><path d="M${f(x - 8)},${f(y - 3)}h12.600v2.600h-12.600Z" fill="#c08a54"/></g>`; }
      for (const [x, y] of [B.A, B.B]) o += `<path d="M${x},${y + 5}V${y - 27}" stroke="${POST}" stroke-width="6.500" stroke-linecap="round"/><path d="M${x - 1.500},${y + 3}V${y - 26}" stroke="#9a6c4e" stroke-width="2" stroke-linecap="round"/><ellipse cx="${x}" cy="${y - 29}" rx="5" ry="3.400" fill="${k.top}"/>`;
      return box(o);
    }
    case 'trail': { const d = trailOf(a, b); return svg(20, y0, 350, h, `<path class="run" d="${d}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${used ? 0 : 1}" fill="none" stroke="${k.top}" stroke-width="13" stroke-linecap="round"/>${used ? '' : `<path d="${d}" fill="none" stroke="#fff" stroke-width="3.200" stroke-linecap="round" stroke-dasharray=".1 12" opacity=".85"/>`}`, 'data-way="trail"'); }
    default: return '';
  }
}


// ── the camp ──
const tent = (x: number, y: number) => `<path d="M${x - 30},${y + 5}L${x + 62},${y + 6}L${x + 40},${y - 2}Z" fill="#1e2258" opacity=".2"/><path d="M${x - 38},${y}L${x},${y - 52}L${x + 44},${y - 4}L${x + 15},${y + 6}Z" fill="#d95c14"/><path d="M${x - 38},${y}L${x},${y - 52}L${x + 15},${y + 6}Z" fill="#ff9a48"/><path d="M${x - 38},${y}L${x},${y - 52}L${x + 2},${y - 44}L${x - 31},${y + 0.8}Z" fill="#ffc184"/><path class="win" d="M${x - 15},${y + 2.500}L${x + 1},${y - 34}L${x + 6},${y + 4.700}Z"/><path d="M${x},${y - 52}l-4,-6M${x},${y - 52}l5,-6" stroke="#5a4636" stroke-width="2.800" stroke-linecap="round"/>`;

export const sideOf = (n: Node) => n.x < 195 ? -1 : 1;
/** The camp on a finished day's last ledge: a tent, a fire and a lantern (only the lantern, unlit, until you get there) */
export function campArt(n: Node, set: boolean): string {
  const s = sideOf(n), lx = n.x - s * 68, hx = n.x + s * 50, hy = n.y - 5;
  return svg(n.x - 130, n.y - 130, 260, 160, `<g class="house">${set ? tent(hx, hy) : ''}</g>
<path d="M${lx},${n.y + 3}V${n.y - 47}q0,-8 ${s * 10},-8" fill="none" stroke="#4a4166" stroke-width="3.800" stroke-linecap="round"/><path d="M${lx - 1},${n.y + 2}V${n.y - 46}" stroke="#7f7599" stroke-width="1.400"/><path d="M${lx + s * 10},${n.y - 55}v4" stroke="#4a4166" stroke-width="2"/><rect x="${lx + s * 10 - 8}" y="${n.y - 51}" width="16" height="19" rx="5" fill="#5d5480"/><rect class="lamp" x="${lx + s * 10 - 5}" y="${n.y - 47.500}" width="10" height="12" rx="3.200"/><path d="M${lx + s * 10 - 9},${n.y - 50}q9,-7 18,0Z" fill="#453c62"/>
${set ? `<g transform="translate(${n.x - s * 43} ${n.y + 13})"><ellipse cx="1" cy="3" rx="17" ry="4.500" fill="#1e2258" opacity=".2"/><path d="M-13,1L12,-5M-12,-5L13,1" stroke="#6f422a" stroke-width="5.600" stroke-linecap="round"/><path d="M-12,-0.500L11,-6" stroke="#a5704c" stroke-width="1.800" stroke-linecap="round"/><g class="fire"><path d="M-11,-3Q-15,-16-4,-22Q-4,-30 3,-36Q3,-27 9,-22Q15,-14 10,-3Q0,3-11,-3Z" fill="#ff8a34"/><path d="M-7,-3Q-9,-12 0,-20Q8,-12 6,-3Q0,1-7,-3Z" fill="#ffd45e"/><path d="M-3,-3Q-4,-8 0,-12Q4,-8 3,-3Z" fill="#fffbe0"/></g></g>` : ''}
`, `class="camp${set ? ' on' : ''}"`);
}
