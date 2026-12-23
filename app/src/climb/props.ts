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
const bulbs = (x0: number, y0: number, x1: number, y1: number) => { let o = `<path d="M${f(x0)},${f(y0)}Q${f((x0 + x1) / 2)},${f((y0 + y1) / 2 + 20)} ${f(x1)},${f(y1)}" fill="none" stroke="#4a4166" stroke-width="1.700"/>`; for (let i = 1; i < 6; i++) { const t = i / 6, x = (1 - t) ** 2 * x0 + 2 * t * (1 - t) * (x0 + x1) / 2 + t * t * x1, y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * ((y0 + y1) / 2 + 20) + t * t * y1; o += `<circle class="bulb" cx="${f(x)}" cy="${f(y + 3.500)}" r="3.700" style="--b:${['#ffd45e', '#ff9d6b', '#8fe3c4', '#ffd45e', '#ff9db8'][i - 1]}"/>`; } return o; };
function home(level: number, x: number, y: number, k: Look): string {
  const cap = k.snow ? ['#ffffff', '#dbe5ff'] : [k.top, k.lip];
  if (!level) return '';
  if (level === 1) return `<ellipse cx="${x + 4}" cy="${y + 7}" rx="34" ry="7" fill="#1e2258" opacity=".18"/><path d="M${x - 30},${y + 1}l12,-9h44l-10,11q-4,4-9,4h-30q-9,0-7,-6Z" fill="#d9603a"/><path d="M${x - 30},${y + 1}l12,-9h44l-10,11Z" fill="#ff9a5c"/><rect x="${x - 34}" y="${y - 11}" width="17" height="13" rx="6.500" fill="#fff1da"/><path d="M${x - 8},${y - 8}l-7,10M${x + 6},${y - 8}l-7,11" stroke="#ffd9a8" stroke-width="3"/>`;
  if (level <= 3) return `<path d="M${x - 30},${y + 5}L${x + 62},${y + 6}L${x + 40},${y - 2}Z" fill="#1e2258" opacity=".2"/><path d="M${x - 38},${y}L${x},${y - 52}L${x + 44},${y - 4}L${x + 15},${y + 6}Z" fill="#d95c14"/><path d="M${x - 38},${y}L${x},${y - 52}L${x + 15},${y + 6}Z" fill="#ff9a48"/><path d="M${x - 38},${y}L${x},${y - 52}L${x + 2},${y - 44}L${x - 31},${y + 0.8}Z" fill="#ffc184"/><path class="win" d="M${x - 15},${y + 2.500}L${x + 1},${y - 34}L${x + 6},${y + 4.700}Z"/><path d="M${x},${y - 52}l-4,-6M${x},${y - 52}l5,-6" stroke="#5a4636" stroke-width="2.800" stroke-linecap="round"/>`;
  const big = level >= 5, w = big ? 40 : 34, h = big ? 36 : 30, log = (yy: number) => `<path d="M${x - w},${f(yy)}H${x + 6}" stroke="#7a4a2a" stroke-width="1.600" opacity=".6"/>`;
  return `<path d="M${x - w},${y + 5}h${w * 2 + 18}l-20,-8h-60Z" fill="#1e2258" opacity=".2"/>
<path d="M${x - w},${y + 3}V${y - h}H${x + 6}V${y + 6}Z" fill="#c98a54"/><path d="M${x + 6},${y + 6}V${y - h}L${x + w},${y - h - 3}V${y}Z" fill="#94592f"/>${Array.from({ length: big ? 5 : 4 }, (_, i) => log(y + 3 - (i + 0.8) * 7)).join('')}
<path d="M${x + 6},${y + 6}V${y - h}L${x + 23},${y - h - 24}L${x + w},${y - h - 3}V${y}Z" fill="#94592f"/><path d="M${x - w - 6},${y - h + 5}L${x - 19},${y - h - 26}H${x + 23}L${x + 3},${y - h + 6}Z" fill="${cap[0]}"/><path d="M${x - w - 6},${y - h + 5}L${x + 3},${y - h + 6}l0,5L${x - w - 6},${y - h + 10}Z" fill="${mix(cap[1], '#5a6ab0', 0.2)}"/><path d="M${x + 23},${y - h - 26}L${x + w + 5},${y - h + 1}l-1,5L${x + 22},${y - h - 18}L${x + 5},${y - h + 11}l-2,-5Z" fill="${cap[1]}"/>
<path d="M${x - 24},${y - h - 10}v-17h10v11" fill="#8f8aa8"/><path d="M${x - 26},${y - h - 28}h14v5h-14Z" fill="#b9b4cf"/>
<rect class="win" x="${x - w + 8}" y="${y - h + 14}" width="14" height="12" rx="2.500"/><path d="M${x - w + 15},${y - h + 14}v12M${x - w + 8},${y - h + 20}h14" stroke="#6b3f22" stroke-width="1.700"/><path d="M${x - 11},${y + 4.500}v-18q0,-6 6,-6t6,6v18.800Z" fill="#5c3319"/><circle cx="${x - 1.500}" cy="${y - 5}" r="1.500" fill="#ffd45e"/><circle class="win" cx="${x + 23}" cy="${y - h - 4}" r="5"/>
`;
}
const owl = (x: number, y: number) => `<g transform="translate(${x} ${y})" class="pal"><path d="M-12,0Q-15,-25 0,-26T12,0Q7,5 0,5T-12,0Z" fill="#fff"/><path d="M4,-25.500Q15,-21 12,0Q7,5 0,5Q9,-6 4,-25.500Z" fill="#ccd6f5"/><path d="M-9,-24l-1,-6 6,4M9,-24l1,-6-6,4" fill="#fff"/><g class="open"><circle cx="-4.500" cy="-16.500" r="4.700" fill="#ffc93c"/><circle cx="4.500" cy="-16.500" r="4.700" fill="#ffc93c"/><circle cx="-4" cy="-16.500" r="2.700" fill="#2f3542"/><circle cx="5" cy="-16.500" r="2.700" fill="#2f3542"/><circle cx="-3.200" cy="-17.500" r="1" fill="#fff"/><circle cx="5.800" cy="-17.500" r="1" fill="#fff"/></g><path class="shut" d="M-7.500,-16.500q3,2.800 6,0M1.500,-16.500q3,2.800 6,0" stroke="#4b5170" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M-1.800,-12.500h3.600l-1.800,3.400Z" fill="#ff9a3d"/><path d="M-6,-5q2.500,2.500 5,0M1,-5q2.500,2.500 5,0M-2.500,-0.500q2.500,2.500 5,0" stroke="#aab7e3" stroke-width="1.600" fill="none" stroke-linecap="round"/></g>`;
const fox = (x: number, y: number, s: number) => `<g transform="translate(${x} ${y}) scale(${s} 1)" class="pal"><ellipse cx="2" cy="3" rx="22" ry="4.500" fill="#1e2258" opacity=".18"/><path d="M8,2Q30,4 27,-8Q24,-17 14,-12Q20,-6 8,-4Z" fill="#e8702a"/><path d="M27,-8Q24,-17 15,-12.500Q20,-9 20,-6Q25,-3 27,-8Z" fill="#fff4e3"/><path d="M-14,2Q-16,-13 1,-14T17,2Z" fill="#f58a3c"/><path d="M4,-13.500Q17,-11 17,2H4Q10,-6 4,-13.500Z" fill="#d9641f"/><path d="M-22,-9L-23,-22L-14,-17H-7L0,-22L0,-9Q-3,-1-11,0Q-19,-1-22,-9Z" fill="#ff9a4d"/><path d="M-22,-8Q-15,-10-11,-3Q-7,-10 0,-8Q-3,-1-11,0Q-19,-1-22,-8Z" fill="#fff4e3"/><circle cx="-11" cy="-2.500" r="1.900" fill="#3a2a2a"/><g class="open"><circle cx="-16" cy="-9.500" r="2" fill="#3a2a2a"/><circle cx="-6" cy="-9.500" r="2" fill="#3a2a2a"/></g><path class="shut" d="M-18.500,-9.500q2.500,2.300 5,0M-8.500,-9.500q2.500,2.300 5,0" stroke="#7a3d18" stroke-width="1.700" fill="none" stroke-linecap="round"/></g>`;

export const sideOf = (n: Node) => n.x < 195 ? -1 : 1;
/** The camp on a day's last ledge. level 0–5, pals 0–3. `lit`: its evening came */
export function campArt(k: Look, n: Node, level: number, pals: number, lit: boolean): string {
  const s = sideOf(n), lx = n.x - s * 68, hx = n.x + s * 50, hy = n.y - 5;
  return svg(n.x - 130, n.y - 130, 260, 160, `<g class="house">${home(level, hx, hy, k)}</g>
<path d="M${lx},${n.y + 3}V${n.y - 47}q0,-8 ${s * 10},-8" fill="none" stroke="#4a4166" stroke-width="3.800" stroke-linecap="round"/><path d="M${lx - 1},${n.y + 2}V${n.y - 46}" stroke="#7f7599" stroke-width="1.400"/><path d="M${lx + s * 10},${n.y - 55}v4" stroke="#4a4166" stroke-width="2"/><rect x="${lx + s * 10 - 8}" y="${n.y - 51}" width="16" height="19" rx="5" fill="#5d5480"/><rect class="lamp" x="${lx + s * 10 - 5}" y="${n.y - 47.500}" width="10" height="12" rx="3.200"/><path d="M${lx + s * 10 - 9},${n.y - 50}q9,-7 18,0Z" fill="#453c62"/>
${level >= 3 ? bulbs(lx, n.y - 52, hx - (level >= 4 ? s * 4 : 0), hy - (level >= 5 ? 66 : level >= 4 ? 56 : 54)) : ''}
${level ? `<g transform="translate(${n.x - s * 43} ${n.y + 13})"><ellipse cx="1" cy="3" rx="17" ry="4.500" fill="#1e2258" opacity=".2"/><path d="M-13,1L12,-5M-12,-5L13,1" stroke="#6f422a" stroke-width="5.600" stroke-linecap="round"/><path d="M-12,-0.500L11,-6" stroke="#a5704c" stroke-width="1.800" stroke-linecap="round"/><g class="fire"><path d="M-11,-3Q-15,-16-4,-22Q-4,-30 3,-36Q3,-27 9,-22Q15,-14 10,-3Q0,3-11,-3Z" fill="#ff8a34"/><path d="M-7,-3Q-9,-12 0,-20Q8,-12 6,-3Q0,1-7,-3Z" fill="#ffd45e"/><path d="M-3,-3Q-4,-8 0,-12Q4,-8 3,-3Z" fill="#fffbe0"/></g></g>` : ''}
${pals >= 1 ? owl(lx - s * 2, n.y - 58) : ''}${pals >= 2 ? fox(n.x + s * 58, n.y + 17, s) : ''}`, `class="camp${lit ? ' on' : ''}"`);
}
