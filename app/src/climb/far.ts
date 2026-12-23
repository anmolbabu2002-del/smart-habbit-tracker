// What you see behind the mountain: two or three quiet layers of hills or peaks fading into the light,
// one sun or moon, a few clouds. 390 wide, 900 tall; it slides slower than the rock.
import type { WorldId } from '../lib/climb';
import type { Look } from './look';
import { mix } from './draw';

const hill = (y: number, a: number, p: number, c: string) => { let d = `M-80,${y}`; for (let x = -80; x <= 470; x += 10) d += `L${x},${(y - Math.sin(x * 0.0125 + p) * a - Math.sin(x * 0.027 + p * 2) * a * 0.25).toFixed(1)}`; return `<path d="${d}V960H-80Z" fill="${c}"/>`; };
/** A line of tiny trees along a hill, in the hill's own tone */
const wood = (y: number, a: number, p: number, c: string, pine: boolean, x0 = -20, x1 = 410) => { let o = ''; for (let x = x0, i = 0; x < x1; i++, x += 6 + ((i * 37) % 11)) { const h = 11 + ((i * 53) % 10), t = y - Math.sin(x * 0.0125 + p) * a - Math.sin(x * 0.027 + p * 2) * a * 0.25 + 2; o += pine ? `M${x - h * 0.3},${t.toFixed(1)}L${x},${(t - h * 1.5).toFixed(1)}L${x + h * 0.3},${t.toFixed(1)}Z` : `M${x - h * 0.42},${(t - h * 0.3).toFixed(1)}a${h * 0.42},${h * 0.5} 0 1 1 ${h * 0.84},0a${h * 0.42},${h * 0.5} 0 1 1 ${-h * 0.84},0Z`; } return `<path d="${o}" fill="${c}"/>`; };
const birds = (x: number, y: number, c: string) => `<path d="M${x},${y}q5,-5 9,0q4,-5 9,0M${x + 24},${y + 11}q4,-4 7,0q3,-4 7,0M${x - 12},${y + 15}q3,-3 6,0q3,-3 6,0" fill="none" stroke="${c}" stroke-width="1.700" stroke-linecap="round"/>`;
const lake = (y: number, k: Look) => `<path d="M-80,${y}Q60,${y - 9} 200,${y - 5}T470,${y}V${y + 60}H-80Z" fill="${mix(k.sky[0], '#ffffff', 0.35)}"/><path d="M16,${y + 9}h52M34,${y + 17}h26M306,${y + 10}h60M322,${y + 19}h28M150,${y + 14}h40" stroke="#fff" stroke-width="2.200" stroke-linecap="round" opacity=".8"/>`;
const peak = (x: number, y: number, w: number, h: number, c: string, d: string, cap?: string) => `<path d="M${x - w},960V${y + h}L${x - 7},${y + 6}Q${x},${y - 3} ${x + 7},${y + 6}L${x + w},${y + h}V960Z" fill="${c}"/><path d="M${x},${y + 1}Q${x + 4},${y + 1} ${x + 7},${y + 6}L${x + w},${y + h}V960H${x}L${x + w * 0.16},${y + h * 0.62}L${x - w * 0.05},${y + h * 0.36}Z" fill="${d}"/>${cap ? `<path d="M${x - w * 0.27},${y + h * 0.27}L${x - 7},${y + 6}Q${x},${y - 3} ${x + 7},${y + 6}L${x + w * 0.27},${y + h * 0.27}Q${x + w * 0.16},${y + h * 0.36} ${x + w * 0.09},${y + h * 0.28}T${x - w * 0.09},${y + h * 0.3}T${x - w * 0.27},${y + h * 0.27}Z" fill="${cap}"/>` : ''}`;
const cloud = (x: number, y: number, s: number, c: string, o: number, d = c) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="${o}"><path d="M-46,14a14,14 0 0 1 0,-28a24,24 0 0 1 44,-8a18,18 0 0 1 32,6a15,15 0 0 1 16,30Z" fill="${c}"/><path d="M-46,14a14,14 0 0 1-13,-10q12,7 24,1q14,9 28,1q14,8 26,0q18,7 41,-3a15,15 0 0 1-14,11Z" fill="${d}"/></g>`;
const sea = (y: number, c: string) => `<path d="M-80,${y}a40,34 0 0 1 74,-8a48,42 0 0 1 88,-4a44,38 0 0 1 82,2a50,44 0 0 1 90,0a44,38 0 0 1 80,-4a48,42 0 0 1 86,8V960H-80Z" fill="${c}"/>`;
const STARS = [[40, 60], [112, 30], [350, 74], [326, 236], [30, 250], [66, 372], [360, 360], [142, 96], [254, 48], [20, 150], [372, 480], [44, 500]];

export function farArt(id: WorldId, k: Look): string {
  const [x, y, r, c] = k.sun, haze = mix(k.far, k.sky[1], 0.5), sun = `<circle cx="${x}" cy="${y}" r="${r * 2.1}" fill="${c}" opacity="${k.dark ? 0.12 : 0.4}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`, sh = (a: string) => mix(a, '#6a78b0', 0.12);
  const stars = k.dark ? STARS.map(([a, b], i) => `<circle cx="${a}" cy="${b}" r="${i % 3 ? 1.5 : 2.3}" fill="#fff" opacity="${i % 2 ? 0.55 : 0.85}"/>`).join('') : '';
  const body = id === 'snow' || id === 'aurora' ? peak(76, 470, 190, 300, haze, sh(haze), k.dark ? '#a9c3de' : '#ffffff') + peak(330, 540, 180, 280, k.far, sh(k.far), k.dark ? '#c5d9ec' : '#ffffff') + wood(800, 20, 2, sh(sh(k.near)), true) + hill(800, 20, 2, k.near)
    : id === 'clouds' ? peak(70, 560, 150, 220, haze, sh(haze), '#ffffff') + sea(690, mix(k.cloud, k.far, 0.35)) + sea(780, k.cloud)
    : id === 'stars' ? sea(720, k.near) + sea(800, k.far)
    : peak(300, 500, 170, 240, mix(haze, k.sky[1], 0.35), haze, '#ffffff') + peak(60, 450, 190, 290, haze, sh(haze), '#ffffff') + wood(640, 26, 1, sh(k.far), id === 'pines' || id === 'valley') + hill(640, 26, 1, k.far) + lake(706, k) + wood(766, 22, 3.4, sh(sh(k.near)), id === 'pines') + hill(766, 22, 3.4, k.near) + birds(id === 'valley' ? 26 : 330, 372, mix(k.far, '#5a6488', 0.5));
  return `<svg viewBox="0 0 390 900" style="overflow:visible">${stars}${sun}${body}</svg>`;
}
/** A few clouds at their own depth (they repeat every 900) */
export function cloudArt(id: WorldId, k: Look): string {
  const o = k.dark ? 0.16 : 0.85, C = [[34, 130, 0.8], [352, 330, 1], [22, 560, 1.05], [360, 770, 0.8]].map(([x, y, s]) => [0, 900].map(q => cloud(x, y + q, s, k.cloud, o, mix(k.cloud, k.sky[0], 0.4))).join('')).join('');
  return `<svg viewBox="0 0 390 1800" style="overflow:visible" data-w="${id}">${C}</svg>`;
}
