// Noto the gardener, only in the Garden. What he does is decided in lib/gardenNoto.ts, from your own
// garden; here is how it looks. He stands there breathing, blinking and looking around, and when an
// act comes he plays it once, beside the real plant (or bud) it is about.
//
// Each act is a pure function of its own time (s): Noto's face numbers (lib/noto/face.ts), his
// hat, and the things around him. Poses blend into each other, so nothing ever jumps. Frames are
// drawn only while he's on the screen, and slower while he idles or on a phone that can't keep up;
// with reduced motion he just stands there.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { NotoArt } from './NotoArt';
import { REST, type Face } from '../lib/noto/face';
import { at, hop, pop } from '../lib/noto/act';
import { decide, type Act, type Facts, type Story } from '../lib/gardenNoto';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';

type Frame = { f: Partial<Face>; hat?: { y?: number; r?: number; x?: number; old?: boolean }; behind?: ReactNode; held?: ReactNode; front?: ReactNode };
type With = { pic?: string; level: number };
type Scene = { len: number; draw: (t: number, w: With) => Frame };

// ── things ──
const GROUND = 138, INKG = '#4fae4b', LEAF = '#6cc557', OR = '#ff8c42', ORE = '#e26b1f';
const g = (x: number, y: number, s: number, r: number, kids: ReactNode, key?: string) => <g key={key} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(1)}) scale(${Math.max(0, s).toFixed(3)})`}>{kids}</g>;
const leaves = <path d="M0 -9C-9 -8 -14 -13 -14 -20C-5 -21 0 -17 0 -9ZM0 -11C0 -20 6 -25 14 -24C14 -15 9 -10 0 -11Z" fill={LEAF} stroke={INKG} strokeWidth="1.6" strokeLinejoin="round" />;
const stem = (h: number) => <path d={`M0 0V${-h}`} stroke={INKG} strokeWidth="3.4" strokeLinecap="round" />;
const bloom = (c: string, e: string, r = 6) => <>{[0, 72, 144, 216, 288].map(a => <circle key={a} cy={-r} r={r * 0.78} transform={`rotate(${a})`} fill={c} stroke={e} strokeWidth="1.4" />)}<circle r={r * 0.62} fill="#ffc800" stroke="#e0a000" strokeWidth="1.3" /></>;
const toned = (level: number) => (level >= 3 ? ['#ffc93c', '#c98a12', '#ffeaa6'] : [OR, ORE, '#ffc49b']); // gold tools from 100 days on
const can = ([a, b, c]: string[]) => <><path d="M6 -13C-4 -13 -6 11 8 13" fill="none" stroke={b} strokeWidth="5" strokeLinecap="round" /><path d="M34 5L52 -13" stroke={b} strokeWidth="6.5" strokeLinecap="round" /><path d="M46 -19L58 -8" stroke={a} strokeWidth="7" strokeLinecap="round" /><path d="M7 -15H37L40 15Q40 20 35 20H9Q4 20 4 15Z" fill={a} stroke={b} strokeWidth="2.6" strokeLinejoin="round" /><path d="M11 -8L10 7" stroke={c} strokeWidth="4" strokeLinecap="round" /></>;
const wings = (flap: number, c = '#ff9a62') => <><g transform={`scale(${flap.toFixed(2)} 1)`}><path d="M0 0C-3 -10 -14 -10 -11 -1C-10 2 -4 2 0 0C-6 1 -9 9 -3 8C-1 7 0 3 0 0ZM0 0C3 -10 14 -10 11 -1C10 2 4 2 0 0C6 1 9 9 3 8C1 7 0 3 0 0Z" fill={c} stroke="#e2703a" strokeWidth="1" /></g><path d="M0 -4V6M0 -4L-2.5 -8M0 -4L2.5 -8" stroke="#5a3a4a" strokeWidth="1.5" strokeLinecap="round" /></>;
const shovel = ([, b]: string[]) => <><path d="M0 -26V14" stroke="#c98a4b" strokeWidth="5" strokeLinecap="round" /><path d="M-7 -28H7" stroke={b} strokeWidth="5.5" strokeLinecap="round" /><path d="M-8 12H8V22C8 29 3 33 0 35C-3 33 -8 29 -8 22Z" fill="#c3cad8" stroke="#8b95a9" strokeWidth="2.4" strokeLinejoin="round" /></>;
const mound = (s: number) => g(180, GROUND + 1, s, 0, <path d="M-21 0C-17 -13 15 -14 21 0Z" fill="#b97a4a" stroke="#96583f" strokeWidth="2.4" strokeLinejoin="round" />);
const basket = <><path d="M-17 6C-17 -21 17 -21 17 6" fill="none" stroke="#a8713f" strokeWidth="4" />{([[-10, 0, '#ff8fb5', '#e0608c'], [9, -1, '#a98bff', '#7f5fe0'], [-1, -5, '#ffffff', '#cfd6e4']] as const).map(([x, y, c, e]) => <g key={c} transform={`translate(${x} ${y})`}>{bloom(c, e, 5)}</g>)}<path d="M-20 5H20L15 27Q14 30 10 30H-10Q-14 30 -15 27Z" fill="#e2bb82" stroke="#a8713f" strokeWidth="2.6" strokeLinejoin="round" /><path d="M-17 14H17M-15 22H15" stroke="#c4935a" strokeWidth="2.2" /></>;
const puff = (t: number, a: number, x: number, y: number, c: string[], up = 1) => t < a || t > a + 1.1 ? null : <g opacity={1 - (t - a) / 1.1}>{c.map((k, i) => { const u = (t - a) / 1.1, n = -0.9 + i * (1.9 / (c.length - 1)), out = 1 - (1 - u) ** 3; return <ellipse key={i} cx={x + n * 26 * out} cy={y - up * (18 - Math.abs(n) * 9) * out + 26 * u * u} rx="3.2" ry="2.1" transform={`rotate(${i * 50 + u * 180} ${x + n * 26 * out} ${y})`} fill={k} />; })}</g>;

/** A real plant (or bud) of the garden, standing on the grass */
const real = (href: string, x: number, size: number, r = 0, w = 52, style?: CSSProperties) => g(x, GROUND + 3, size, r, <image href={href} x={-w / 2} y={-w * 1.25} width={w} height={w * 1.3} style={style} />);
const star4 = (r: number, c = '#ffd257') => <path d={`M0 ${-r}Q0 0 ${r} 0Q0 0 0 ${r}Q0 0 ${-r} 0Q0 0 0 ${-r}Z`} fill={c} />;
/** A few glints of light around something good */
const glints = (t: number, a: number, x: number, y: number) => t < a || t > a + 1.8 ? null : <>{[[-24, -14, 6, 0], [22, -26, 7.5, 0.22], [27, 8, 5, 0.42]].map(([dx, dy, r, d], i) => { const u = (t - a - d) / 1.2; return u <= 0 || u >= 1 ? null : g(x + dx, y + dy, Math.sin(u * Math.PI), u * 40, star4(r), String(i)); })}</>;
/** The cloth over a plant that isn't out yet; lift: its near corner, 0 to 1 */
const cloth = (lift: number) => <g transform={`translate(25 0) rotate(${(lift * 40).toFixed(1)}) translate(-25 0)`}>
  <path d="M-26 1C-22 -10 -24 -28 -17 -40C-13 -48 -7 -49 0 -49S13 -48 17 -40C24 -28 22 -10 26 1C21 5 17 -1 13 2S5 4 0 1S-9 5 -13 2S-22 4 -26 1Z" fill="#c9b5ff" stroke="#8a6be0" strokeWidth="2.4" strokeLinejoin="round" />
  <path d="M13 2C10 -12 12 -26 8 -38C14 -30 18 -14 19 0ZM-13 2C-12 -10 -14 -22 -9 -36C-6 -24 -8 -10 -6 3Z" fill="#b198fb" />
  <path d="M-11 -43C-15 -38 -17 -31 -18 -24" fill="none" stroke="#e8dfff" strokeWidth="3" strokeLinecap="round" />
  <path d="M0 -49C-5 -61 -17 -59 -14 -52C-12 -47 -5 -47 0 -49ZM0 -49C5 -61 17 -59 14 -52C12 -47 5 -47 0 -49Z" fill={OR} stroke={ORE} strokeWidth="2" strokeLinejoin="round" /><path d="M-1 -48L-6 -39M1 -48L6 -39" stroke={ORE} strokeWidth="3" strokeLinecap="round" /><circle cy="-49.5" r="3.2" fill="#ffb27d" stroke={ORE} strokeWidth="1.8" />
</g>;
const mug = <><path d="M9 -6C18 -7 18 7 8 6" fill="none" stroke={ORE} strokeWidth="3.6" /><path d="M-10 -10H10L8.5 9Q8 12 5 12H-5Q-8 12 -8.5 9Z" fill={OR} stroke={ORE} strokeWidth="2.2" strokeLinejoin="round" /><ellipse cy="-10" rx="10" ry="2.8" fill="#8a5a3c" stroke={ORE} strokeWidth="2" /><path d="M-5 -3L-4.3 5" stroke="#ffc49b" strokeWidth="2.6" strokeLinecap="round" /></>;
const steam = (t: number, x: number, y: number) => <g fill="none" stroke="#b9c2d3" strokeWidth="2.4" strokeLinecap="round">{[0, 0.5].map(o => { const u = (t * 0.45 + o) % 1; return <path key={o} d="M0 0q3 -4 0 -8t0 -8" transform={`translate(${x - 3 + o * 10} ${(y - u * 13).toFixed(1)})`} opacity={(Math.sin(u * Math.PI) * 0.75).toFixed(2)} />; })}</g>;
const snail = (hide: number, stretch: number) => <>
  <g transform={`translate(${(hide * 9).toFixed(1)} 0) scale(${(1 - hide * 0.8).toFixed(2)} ${(1 - hide * 0.3).toFixed(2)})`}><path d={`M15 0H${(-15 - stretch * 3).toFixed(1)}Q-21 -1 -20 -7Q-18 -13 -12 -10Q-9 -5 -3 -5H12Z`} fill="#f3c79a" stroke="#c98a5a" strokeWidth="2" strokeLinejoin="round" /><path d="M-16 -11L-19 -19M-12 -11L-11.5 -20" stroke="#c98a5a" strokeWidth="2" strokeLinecap="round" /><circle cx="-19.3" cy="-20" r="2.2" fill="#3b4256" /><circle cx="-11.5" cy="-21" r="2.2" fill="#3b4256" /></g>
  <circle cx="4" cy="-12" r="11.5" fill="#b79aff" stroke="#7f5fe0" strokeWidth="2.2" /><path d="M4 -12C6 -15 1 -17 -1 -12C-2 -6 8 -4 10 -11C11 -19 0 -22 -4 -15" fill="none" stroke="#7f5fe0" strokeWidth="2.2" strokeLinecap="round" />
</>;
const bird = (flap: number, sing: number) => <>
  <path d="M10 -4L21 -9L20 -1Z" fill="#1899d6" /><path d="M-11 -9C-11 -19 5 -19 9 -8C12 0 4 3 -1 3C-8 3 -11 -2 -11 -9Z" fill="#4cc4fa" stroke="#1899d6" strokeWidth="2" strokeLinejoin="round" /><path d="M-9 -3C-6 -7 1 -5 2 2C-4 4 -8 1 -9 -3Z" fill="#fff" />
  <path d={`M-10 ${-10 - sing * 1.5}L-17 ${-9 - sing * 2.5}L-10 -7Z`} fill="#ffc800" />{sing > 0.2 && <path d="M-10 -7L-16 -5L-9 -5Z" fill="#e0a000" />}<circle cx="-5" cy="-11" r="1.9" fill="#263043" />
  <path d="M0 -8C6 -13 13 -9 13 -4C8 -1 2 -2 0 -8Z" fill="#1cb0f6" stroke="#1899d6" strokeWidth="1.6" transform={`rotate(${(flap * -70).toFixed(0)} 1 -8)`} /><path d="M-2 3V7M3 3V7" stroke="#e0a000" strokeWidth="1.8" strokeLinecap="round" />
</>;
const note = <path d="M0 0V-13L8 -15V-3" fill="none" stroke="#a560e8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />;

// ── the stories ──
const HAPPY = (t: number, a: number, b: number) => at(t, [[a, 0], [a + 0.15, 1], [b, 1], [b + 0.25, 0]]); // eyes smiling shut
const SCENES: Record<Story, Scene> = {
  // waters the sprout: nothing, nothing... it blooms, and he's thrilled
  water: { len: 7.4, draw: (t, w) => {
    const pour = at(t, [[0.9, 0], [1.25, 1], [3.1, 1], [3.45, 0]]), joy = HAPPY(t, 4.25, 5.7);
    return {
      f: { armR: at(t, [[0, 14], [0.4, 74], [0.9, 74], [1.2, 88], [3.1, 88], [3.5, 70], [6.7, 70], [7.2, 14]]), gazeX: at(t, [[0, 0], [0.4, 1], [5.7, 1], [6.1, 0]]), gazeY: at(t, [[0, 0], [0.4, 0.9], [5.7, 0.8], [6.1, 0]]), tilt: at(t, [[0.8, 0], [1.3, 5], [3.1, 6], [3.5, 0], [3.8, -3], [4.3, 2], [5.8, 0]]),
        eyeOpen: at(t, [[3.6, 1], [3.75, 1.3], [4.2, 1.3], [4.3, 1]]) * (1 - joy), browY: at(t, [[3.6, 0], [3.75, 1.4], [5.6, 0.7], [6, 0]]), mouthRound: at(t, [[3.65, 0], [3.75, 1], [4.15, 1], [4.25, 0]]), mouthOpen: at(t, [[3.65, 0], [3.75, 0.4], [4.2, 0.4], [4.35, 0.75], [5.6, 0.6], [5.9, 0]]), mouthSmile: at(t, [[0, 0.55], [1.2, 0.35], [3.6, 0.35], [4.3, 1], [5.8, 1], [6.4, 0.55]]),
        tongue: joy, squash: at(t, [[4.1, 0], [4.25, 0.09], [4.38, -0.05], [4.75, 0.08], [4.95, 0]]), lift: hop(t, 4.3, 12) + hop(t, 4.85, 6, 0.3), armL: at(t, [[4.1, 14], [4.4, 130], [5.4, 120], [5.8, 14]]) },
      held: <g transform={`scale(${pop(t, 0.15, 7.1).toFixed(3)}) rotate(${(at(t, [[0, 0], [6, 0]]) + pour * 26).toFixed(1)})`}>{can(toned(w.level))}</g>,
      behind: w.pic ? <>{real(w.pic, 213, pop(t, 0.05, 7.2) * (1 + 0.1 * at(t, [[3.5, 0], [3.75, 1], [4.1, 0.55], [6.9, 0.55]])), Math.sin(t * 9) * at(t, [[1.3, 0], [1.6, 2.2], [3.1, 2.2], [3.5, 0]]))}{glints(t, 3.7, 213, 104)}</>
        : <>{g(208, GROUND, 1, 0, <>{stem(at(t, [[3.4, 12], [3.8, 24]]))}<g transform={`scale(${(1 + 0.12 * at(t, [[1.6, 0], [3, 1]])).toFixed(2)})`}>{leaves}</g>{t > 3.5 && g(0, -26, pop(t, 3.55), 0, bloom('#ff8fb5', '#e0608c', 7))}</>)}{puff(t, 3.7, 208, 108, ['#ffb3d0', '#ffe27a', '#ffb3d0', '#ffffff', '#ffe27a'])}</>,
      front: pour > 0.8 && t < 3.2 ? <g fill="#1cb0f6">{[0, 1, 2, 3, 4].map(i => { const u = (t * 1.7 + i * 0.2) % 1; return <ellipse key={i} cx={203 + (i % 3) * 4 + u * 3} cy={104 + u * 26} rx="1.9" ry="3.1" opacity={u > 0.85 ? (1 - u) * 6 : 1} />; })}</g> : null
    };
  } },
  // smells a flower: bliss... a tickle... the sneeze lifts his hat
  sniff: { len: 7, draw: (t, w) => {
    const blow = 3.35;
    return {
      f: { tilt: at(t, [[0.4, 0], [1.1, 13], [2.2, 12], [2.5, 8], [3.2, -8], [blow, -9], [blow + 0.1, 15], [blow + 0.6, 4], [5, 0]]), gazeX: at(t, [[0, 0], [0.4, 1], [4.6, 1], [5, 0]]), gazeY: at(t, [[0, 0], [0.4, 0.4], [blow + 0.4, 0], [blow + 0.7, -0.8], [4.8, 0]]),
        eyeOpen: at(t, [[0.8, 1], [1.05, 0], [2.4, 0], [2.6, 0.5], [3, 0.35], [3.25, 0], [blow + 0.3, 0], [blow + 0.42, 1.3], [4.6, 1.2], [4.9, 1]]), eyeHappy: t > 3.1 && t < blow + 0.35 ? 2 : 1, browY: at(t, [[2.4, 0], [3.1, 1.6], [blow, 0], [blow + 0.45, 1.5], [5, 0]]),
        mouthSmile: at(t, [[0.5, 0.55], [1.2, 0.9], [2.4, 0.9], [2.8, -0.2], [blow + 0.5, 0], [5, 0.2], [5.4, 0.9], [6.6, 0.55]]), mouthRound: at(t, [[2.5, 0], [2.9, 1], [4.2, 0.9], [4.7, 0]]), mouthOpen: at(t, [[2.5, 0], [3.2, 0.7], [blow + 0.08, 1], [blow + 0.35, 0.15], [4.6, 0.1], [4.8, 0]]), mouthWide: at(t, [[2.5, 1], [3, 0.8], [4.7, 0.6], [5.2, 1]]), mouthSide: at(t, [[4.9, 0], [5.2, 0.8], [6.2, 0.8], [6.6, 0]]),
        squash: at(t, [[1, 0], [1.9, -0.05], [2.4, 0], [3.2, -0.09], [blow + 0.08, 0.13], [blow + 0.5, 0]]), armL: at(t, [[0.4, 14], [1, 30], [blow, 40], [blow + 0.1, 75], [blow + 0.7, 14]]), armR: at(t, [[0.4, 14], [1, 34], [blow, 40], [blow + 0.1, 70], [blow + 0.7, 14]]) },
      hat: { y: -hop(t, blow + 0.04, 26, 0.62), r: at(t, [[blow, 0], [blow + 0.3, 14], [blow + 0.68, 0], [4.6, 0], [4.8, 5], [5.1, 0]]) },
      behind: <>{w.pic ? real(w.pic, 190, pop(t, 0.05, 6.8), at(t, [[blow, 0], [blow + 0.12, 16], [blow + 0.4, -6], [blow + 0.7, 4], [blow + 1, 0]]) + Math.sin(t * 2) * 1.2) : g(186, GROUND, pop(t, 0.05, 6.8), at(t, [[blow, 0], [blow + 0.12, 20], [blow + 0.4, -8], [blow + 0.7, 5], [blow + 1, 0]]) + Math.sin(t * 2) * 1.5, <>{stem(44)}<g transform="scale(1.15)">{leaves}</g><g transform="translate(0 -46)">{bloom('#a98bff', '#7f5fe0', t < blow + 0.05 ? 9 : at(t, [[blow, 9], [blow + 0.2, 8]]))}</g></>)}{puff(t, blow + 0.05, 190, 92, ['#c9b5ff', '#a98bff', '#ffe27a', '#c9b5ff', '#a98bff', '#ffe27a'], 1.5)}</>
    };
  } },
  // a butterfly settles on his hat: don't move... don't breathe... bye!
  butterfly: { len: 8.2, draw: t => {
    const x = at(t, [[0, 232], [0.8, 178], [1.5, 196], [2.5, 84], [5.4, 84], [6.2, 150], [7.3, 240]]), y = at(t, [[0, 40], [0.8, 58], [1.5, 26], [2.2, 4], [2.5, 12], [5.4, 12], [6, -8], [7.3, 22]]), sit = t > 2.5 && t < 5.4;
    const look = Math.max(-1, Math.min(1, (x - 82) / 70)), up = Math.max(-1, Math.min(0.4, (y - 62) / 45));
    return {
      f: { gazeX: t < 0.2 ? 0 : t > 7.2 ? at(t, [[7.2, 1], [7.8, 0]]) : look, gazeY: t < 0.2 ? 0 : t > 7.2 ? at(t, [[7.2, -0.8], [7.8, 0]]) : up, eyeSize: at(t, [[2.3, 1], [2.6, 1.14], [5.3, 1.14], [5.7, 1]]), browY: at(t, [[0.4, 0.4], [2.6, 1.5], [5.4, 1.5], [6.4, 0.6], [7.8, 0]]), browAngle: at(t, [[2.4, 0], [2.7, -0.5], [5.4, 0]]),
        mouthRound: at(t, [[2.4, 0], [2.6, 0.9], [3.7, 0.9], [4, 0]]), mouthOpen: at(t, [[2.4, 0], [2.6, 0.12], [3.7, 0.12], [4, 0], [5.6, 0], [5.9, 0.5], [7, 0.4], [7.4, 0]]), mouthWide: at(t, [[2.4, 1], [2.6, 0.6], [4, 0.75], [5.4, 0.75], [5.8, 1]]), mouthSmile: at(t, [[2.3, 0.6], [2.6, 0.1], [4.2, 0.7], [5.6, 0.7], [6, 1], [7.8, 0.55]]), tongue: at(t, [[5.7, 0], [6, 0.8], [7.2, 0]]),
        eyeOpen: at(t, [[2.3, 1], [2.6, 1.15], [5.6, 1.15], [6, 1]]), squash: at(t, [[2.45, 0], [2.58, 0.03], [2.8, 0.015], [5.3, 0.015], [5.6, -0.03], [6, 0]]), tilt: at(t, [[2.4, 0], [3, -2], [5.4, -2], [6, 4], [7.8, 0]]), armR: at(t, [[2.4, 14], [2.8, 40], [5.4, 40], [5.9, 140], [7.2, 130], [7.7, 14]]) + (t > 5.9 && t < 7.2 ? Math.sin((t - 5.9) * 9) * 13 : 0), armL: at(t, [[2.4, 14], [2.8, 40], [5.4, 40], [5.9, 14]]) },
      hat: { y: at(t, [[2.45, 0], [2.58, 2.4], [2.9, 1], [5.35, 1], [5.5, 0]]), r: at(t, [[2.45, 0], [2.6, 2], [2.9, 0]]) },
      front: g(x, y, t < 0.1 ? 0 : 1.25, sit ? 0 : 12 * look, wings(sit ? 0.62 + 0.38 * Math.sin(t * 3.2) : 0.35 + 0.65 * Math.abs(Math.sin(t * 13))))
    };
  } },
  // digs, drops a seed in, pats it down, and a sprout says hello
  plant: { len: 7.8, draw: (t, w) => {
    const dig = (a: number) => at(t, [[a, 0], [a + 0.3, -1], [a + 0.5, 1], [a + 0.95, 0]]), d = dig(0.5) + dig(1.5), seedY = at(t, [[3, 92], [3.45, 130]]);
    return {
      f: { gazeX: at(t, [[0, 0], [0.3, 1], [6.6, 1], [7, 0]]), gazeY: at(t, [[0, 0], [0.3, 1], [2.7, 1], [2.9, 0.3], [3.4, 1], [6.6, 0.8], [7, 0]]), armR: at(t, [[0, 14], [0.3, 64], [2.5, 64], [2.8, 98], [3.2, 98], [3.7, 14]]) - d * 13, tilt: d * 4 + at(t, [[2.6, 0], [2.9, 5], [3.4, 5], [3.8, 0], [5.4, 0], [5.8, 7], [6.6, 7], [7, 0]]), squash: Math.max(0, d) * 0.05 + at(t, [[3.9, 0], [4, -0.03], [4.15, 0.1], [4.35, 0], [4.45, -0.03], [4.6, 0.1], [4.85, 0]]), lift: hop(t, 3.85, 7, 0.3) + hop(t, 4.32, 7, 0.28),
        browAngle: at(t, [[0.3, 0], [0.5, 0.45], [2.4, 0.45], [2.7, 0]]), mouthSmile: at(t, [[0.3, 0.55], [0.5, 0.1], [2.4, 0.2], [2.8, 0.7], [5.4, 0.6], [5.7, 1], [7.2, 0.55]]), mouthSide: at(t, [[0.4, 0], [0.6, 0.6], [2.3, 0.6], [2.6, 0]]), browY: at(t, [[5.3, 0], [5.5, 1.3], [6.6, 0.8], [7, 0]]), eyeOpen: (t > 3.9 && t < 4.75 ? 0 : 1) * at(t, [[5.3, 1], [5.45, 1.25], [6, 1.1], [6.8, 1]]) },
      held: t < 2.7 ? <g transform={`translate(2 ${(d * 5).toFixed(1)}) scale(${pop(t, 0.05, 2.65).toFixed(3)}) rotate(${(-20 - d * 9).toFixed(1)})`}>{shovel(toned(w.level))}</g> : null,
      behind: <>{mound(at(t, [[0.95, 0], [1.2, 0.6], [1.95, 0.6], [2.2, 1]]) * (1 - at(t, [[4, 0], [4.15, 0.12], [4.45, 0.12], [4.6, 0.2]])) * pop(t, -1, 7.7))}{puff(t, 0.98, 172, 122, ['#96583f', '#b97a4a', '#96583f', '#b97a4a'], 0.9)}{puff(t, 1.98, 172, 118, ['#96583f', '#b97a4a', '#96583f', '#b97a4a'], 0.9)}{t > 2.75 && t < 3.45 && <ellipse cx="180" cy={seedY} rx="3" ry="4" fill="#6b4226" />}{t > 5.2 && g(180, GROUND - 9, pop(t, 5.25, 7.7) * 0.85, Math.sin(t * 5) * 4 * at(t, [[5.4, 1], [6.8, 0]]), <>{stem(12)}{leaves}</>)}</>
    };
  } },
  // shows you what the week gave: a basket full of flowers
  basket: { len: 6.6, draw: t => {
    const sway = Math.sin(t * 4) * at(t, [[0.5, 6], [2, 2], [2.8, 8], [4.6, 1]]), joy = HAPPY(t, 2.75, 4.3);
    return {
      f: { armR: at(t, [[0, 14], [0.4, 84], [2.4, 82], [2.75, 104], [4.4, 100], [4.9, 84], [6, 84], [6.4, 14]]), gazeX: at(t, [[0, 0], [0.5, 1], [1.9, 1], [2.2, 0], [4.8, 0], [5.1, 0.9], [6, 0.9], [6.4, 0]]), gazeY: at(t, [[0, 0], [0.5, 0.8], [1.9, 0.8], [2.2, 0], [4.8, 0], [5.1, 0.9], [6, 0.9], [6.4, 0]]), eyeOpen: 1 - joy, mouthSmile: at(t, [[0, 0.55], [0.8, 0.9], [2.7, 1], [4.4, 1], [6.2, 0.55]]), mouthOpen: at(t, [[2.6, 0], [2.8, 0.7], [4.2, 0.6], [4.5, 0]]), tongue: joy, teeth: joy * 0.4,
        lift: hop(t, 2.75, 10) + hop(t, 3.25, 5, 0.3), squash: at(t, [[2.5, 0], [2.7, 0.09], [2.85, -0.05], [3.17, 0.08], [3.4, 0]]), tilt: at(t, [[0.5, 0], [0.9, 4], [1.9, 4], [2.4, -4], [4.4, -3], [5, 3], [6.2, 0]]), armL: at(t, [[2.6, 14], [2.9, 120], [4.2, 120], [4.6, 14]]) },
      held: <g transform={`translate(5 3) scale(${(pop(t, 0.1, 6.4) * 0.8).toFixed(3)}) rotate(${sway.toFixed(1)}) translate(0 12)`}>{basket}</g>,
      behind: puff(t, 3, 160, 92, ['#ffb3d0', '#c9b5ff', '#ffe27a', '#ffb3d0', '#c9b5ff'], 1.3)
    };
  } },
  // evening: his eyes get heavy, he jolts awake, nothing to see... and he's gone
  nap: { len: 12, draw: t => {
    const z = (o: number) => { const u = ((t - 6.6 - o) % 2.4) / 2.4; return t < 6.6 + o || t > 11 ? null : <text x={132 + u * 18} y={40 - u * 30} fontSize={10 + u * 9} fontWeight="900" fontFamily="Nunito, sans-serif" fill="#8a92a3" opacity={u < 0.15 ? u / 0.15 : 1 - u}>z</text>; };
    return {
      f: { eyeOpen: at(t, [[0, 1], [0.8, 0.55], [1.2, 0.7], [2.2, 0], [2.95, 0], [3.05, 1.35], [4.4, 1.1], [5, 0.5], [5.4, 0.6], [6.1, 0], [11.2, 0], [11.4, 1.1], [12, 1]]), eyeHappy: -0.8, tilt: at(t, [[0.8, 0], [2.6, 10], [2.95, 13], [3.05, -3], [3.4, 0], [5, 0], [6.6, 8]]) * at(t, [[11.1, 1], [11.5, 0]]), lift: hop(t, 3, 6, 0.28), browY: at(t, [[0, 0], [1, 0.8], [2.4, -0.4], [2.95, -0.4], [3.05, 1.8], [4.4, 1], [5.6, 0]]), gazeX: at(t, [[3.2, 0], [3.5, -1], [3.9, -1], [4.2, 1], [4.6, 1], [5, 0]]), gazeY: at(t, [[0.4, 0], [1.2, 0.5], [3, 0]]),
        mouthSmile: at(t, [[0, 0.5], [1.2, 0.15], [3, 0], [4.8, 0.3], [6.4, 0.6]]), mouthWide: at(t, [[2.9, 0.9], [3.05, 0.6], [4.6, 0.7], [6.2, 0.6]]), mouthRound: t > 3 && t < 4.4 ? 0.8 : 0, mouthOpen: t > 3 && t < 4.4 ? 0.1 : 0, squash: t > 6.2 ? 0.025 + 0.025 * Math.sin((t - 6.2) * 2.4) * at(t, [[6.2, 0], [7, 1], [11, 1], [11.4, 0]]) : 0, armL: 6, armR: 6 },
      hat: { y: at(t, [[0.8, 0], [2.6, 5], [3.04, 5], [3.12, -5], [3.3, 0], [5.4, 0], [6.6, 8], [11.1, 8], [11.4, 0]]), r: at(t, [[0.8, 0], [2.6, 5], [3.1, -6], [3.4, 0], [5.4, 0], [6.6, 6], [11.1, 6], [11.5, 0]]) },
      front: <>{z(0)}{z(0.8)}{z(1.6)}</>
    };
  } },
  // the plant a habit grew today: a good look at it, then at you. You did that
  admire: { len: 6.8, draw: (t, w) => {
    const joy = HAPPY(t, 2.75, 4.5), nod = hop(t, 4.9, 6, 0.4);
    return {
      f: { gazeX: at(t, [[0.2, 0], [0.5, 1], [2.2, 1], [2.45, 0], [5.4, 0], [5.7, 0.9], [6.3, 0.9], [6.7, 0]]), gazeY: at(t, [[0.4, 0], [0.7, 0.5], [1.4, -0.1], [2.2, 0.1], [2.45, 0]]), tilt: at(t, [[0.4, 0], [1, 11], [2, 9], [2.6, -3], [4.6, -3], [5.3, 0]]) + nod,
        eyeOpen: at(t, [[0.9, 1], [1.15, 1.28], [2.2, 1.2], [2.5, 1]]) * (1 - joy), browY: at(t, [[0.9, 0], [1.2, 1], [2.4, 0.8], [4.6, 0.6], [5.2, 0]]), mouthRound: at(t, [[1, 0], [1.2, 0.9], [2.1, 0.9], [2.4, 0]]), mouthOpen: at(t, [[1, 0], [1.2, 0.22], [2.1, 0.22], [2.6, 0.62], [4.4, 0.55], [4.8, 0]]), mouthWide: at(t, [[1, 1], [1.2, 0.7], [2.1, 0.7], [2.5, 1.12], [4.6, 1.1], [5, 1]]),
        mouthSmile: at(t, [[0.8, 0.55], [2.5, 1], [6, 0.85], [6.7, 0.65]]), tongue: joy * 0.8, armR: at(t, [[0.4, 14], [0.9, 40], [2.2, 40], [2.65, 82], [4.6, 80], [5.2, 14]]), armL: at(t, [[2.4, 14], [2.8, 36], [4.6, 32], [5.2, 14]]), squash: at(t, [[2.35, 0], [2.5, 0.06], [2.68, -0.05], [2.9, 0]]), lift: hop(t, 2.55, 7, 0.34) },
      behind: <>{w.pic && real(w.pic, 194, pop(t, 0.05, 6.6), Math.sin(t * 1.7) * 1.2, 58)}{glints(t, 1.1, 194, 100)}{glints(t, 2.9, 194, 98)}</>
    };
  } },
  // how tall is it now? a ruler, one eye shut, and he's impressed
  measure: { len: 7, draw: (t, w) => {
    const up = at(t, [[0.5, 0], [1.1, 1], [5.6, 1], [6.1, 0]]), joy = HAPPY(t, 4.1, 5.3);
    return {
      f: { gazeX: at(t, [[0.1, 0], [0.4, 1], [3.7, 1], [3.95, 0], [5.4, 0]]), gazeY: at(t, [[0.4, 0.8], [1.2, 0.6], [2.2, -0.5], [3.2, -0.5], [3.7, 0]]), tilt: at(t, [[0.3, 0], [1.1, 8], [2.2, 4], [3.6, 6], [4.1, -3], [5.6, 0]]), lidTop: at(t, [[1.3, 0], [1.6, 0.34], [2.8, 0.34], [3, 0]]), lidBottom: at(t, [[1.3, 0], [1.6, 0.5], [2.8, 0.5], [3, 0]]),
        eyeOpen: at(t, [[2.8, 1], [3.05, 1.3], [3.8, 1.25], [4, 1]]) * (1 - joy), browAngle: at(t, [[1.3, 0], [1.6, 0.4], [2.8, 0.4], [3, 0]]), browY: at(t, [[2.8, 0], [3.05, 1.2], [5.2, 0.6], [5.8, 0]]), mouthSide: at(t, [[1.3, 0], [1.6, 0.6], [2.8, 0.6], [3, 0]]), mouthRound: at(t, [[2.85, 0], [3.05, 0.9], [3.8, 0.9], [4.05, 0]]), mouthOpen: at(t, [[2.85, 0], [3.05, 0.3], [3.8, 0.3], [4.2, 0.6], [5.2, 0.5], [5.6, 0]]), mouthSmile: at(t, [[1.3, 0.55], [1.7, 0.2], [2.9, 0.2], [4.1, 1], [6, 0.8], [6.9, 0.65]]), tongue: joy * 0.7,
        armR: at(t, [[0.2, 14], [0.7, 78], [5.5, 76], [6.1, 14]]), armL: at(t, [[2.9, 14], [3.2, 62], [3.9, 40], [4.2, 118], [5.2, 112], [5.7, 14]]), lift: hop(t, 4.1, 8, 0.38), squash: at(t, [[3.9, 0], [4.05, 0.07], [4.25, -0.04], [4.6, 0]]) },
      behind: <>{w.pic && real(w.pic, 202, pop(t, 0.05, 6.8), 0, 54)}{glints(t, 3.2, 202, 92)}</>,
      front: g(172, GROUND + 3, up, 0, <><rect x="-7" y="-72" width="14" height="72" rx="3.5" fill="#ffd257" stroke="#d79a12" strokeWidth="2.2" />{[1, 2, 3, 4, 5, 6, 7, 8].map(i => <path key={i} d={`M7 ${-i * 8}h${i % 2 ? -5 : -8}`} stroke="#a8730a" strokeWidth="1.8" />)}<g transform={`translate(0 ${at(t, [[1.3, -6], [2.7, -60]]).toFixed(1)})`} opacity={up}><path d="M-7 0H15" stroke={ORE} strokeWidth="3" strokeLinecap="round" /></g></>)
    };
  } },
  // a bud that's still closed: he listens to it, gives it a soft tap, and looks at you. Whenever you're ready
  wait: { len: 9.2, draw: (t, w) => {
    const tap = hop(t, 2.5, 1, 0.3) + hop(t, 3, 1, 0.3);
    return {
      f: { gazeX: at(t, [[0.1, 0], [0.4, 1], [4, 1], [4.3, 0], [6.1, 0], [6.4, 1], [8.4, 1], [8.9, 0]]), gazeY: at(t, [[0.1, 0], [0.4, 0.7], [4, 0.7], [4.3, 0], [6.1, 0], [6.4, 0.7], [8.4, 0.7], [8.9, 0]]), tilt: at(t, [[0.4, 0], [1, 15], [2, 15], [2.4, 7], [3.9, 7], [4.4, 0], [5.2, 4], [6.2, 3], [6.8, 8], [8.4, 8], [9, 0]]), squash: at(t, [[0.4, 0], [1, 0.05], [2, 0.05], [2.4, 0.03], [8.4, 0.03], [9, 0]]) + Math.sin(t * 2) * 0.006,
        eyeOpen: at(t, [[0.95, 1], [1.1, 0], [2, 0], [2.15, 1.1], [4.3, 1.1], [8.8, 1]]) * (t > 5.1 && t < 5.24 ? 0 : 1), eyeHappy: 0.4, browY: at(t, [[2.1, 0], [2.3, 0.6], [3.3, 0.6], [3.5, 1], [6, 0.9], [6.4, 0.2], [9, 0]]), browAngle: at(t, [[4, 0], [4.4, -0.55], [5.9, -0.55], [6.3, 0]]), mouthSmile: at(t, [[0.9, 0.55], [1.2, 0.4], [3.2, 0.5], [4.4, 0.75], [9, 0.6]]), mouthWide: at(t, [[0.9, 1], [1.2, 0.8], [3.8, 0.8], [4.4, 1]]),
        armR: at(t, [[0.4, 14], [0.9, 28], [2, 28], [2.4, 66], [3.4, 66], [3.9, 16]]) + tap * 13, armL: at(t, [[4.2, 14], [4.6, 34], [5.9, 32], [6.4, 14]]) },
      behind: w.pic && real(w.pic, 180, pop(t, 0.05, 9), Math.sin(t * 1.6) * 1.4 + Math.sin(t * 17) * at(t, [[2.6, 0], [2.7, 5], [3.1, 4], [3.8, 0]]), 50)
    };
  } },
  // one tick from a new plant: he checks nobody's looking, lifts the cloth... oh! he saw nothing
  peek: { len: 9, draw: (t, w) => {
    const up = at(t, [[2.5, 0], [3, 1], [4.7, 1], [4.86, 0]]), inn = at(t, [[5.3, 0], [5.5, 1], [7.7, 1], [8.1, 0]]);
    return {
      f: { gazeX: at(t, [[0.3, 0], [0.5, 1], [1, 1], [1.2, -1], [1.7, -1], [1.9, 1], [4.8, 1], [5.05, 0], [5.3, 0], [5.6, -0.9], [7.6, -0.9], [8.2, 0]]), gazeY: at(t, [[1.9, 0], [2.4, 0.5], [4.8, 0.4], [5, 0], [5.6, -0.9], [7.6, -0.9], [8.2, 0]]), tilt: at(t, [[2, 0], [2.7, 12], [4.7, 13], [4.95, -4], [5.4, -2], [8, 0]]),
        lidTop: at(t, [[1, 0], [1.2, 0.3], [2.3, 0.3], [2.7, 0]]), eyeOpen: at(t, [[2.9, 1], [3.15, 1.3], [5.1, 1.3], [5.5, 1]]), browY: at(t, [[2.9, 0], [3.15, 1.3], [5, 1.2], [5.5, 0.9], [7.6, 0.8], [8.2, 0]]), mouthRound: at(t, [[2.95, 0], [3.15, 1], [4.8, 1], [5, 0.2], [5.5, 1], [7.6, 1], [7.9, 0]]), mouthOpen: at(t, [[2.95, 0], [3.15, 0.45], [4.7, 0.35], [5, 0], [5.6, 0.08], [7.6, 0.08], [7.8, 0]]), mouthWide: at(t, [[2.9, 1], [3.15, 0.75], [5, 0.75], [5.5, 0.6], [7.6, 0.6], [8, 1]]), mouthSmile: at(t, [[1, 0.55], [1.3, 0.3], [3, 0], [5, 0.2], [7.6, 0.2], [8.1, 0.95], [8.9, 0.65]]),
        armR: at(t, [[1.9, 14], [2.4, 62], [3, 82], [4.7, 80], [4.9, 30], [5.4, 6]]), armL: at(t, [[4.8, 14], [5.4, 4], [8, 14]]), squash: at(t, [[4.75, 0], [4.9, -0.07], [5.2, 0]]) + inn * Math.sin(t * 5) * 0.012 },
      behind: g(188, GROUND + 3, pop(t, 0.05, 8.8), at(t, [[4.8, 0], [4.92, 3], [5.1, -2], [5.3, 0]]), <>{w.pic && t > 2.5 && t < 4.9 && <image href={w.pic} x="-20" y="-50" width="40" height="52" style={{ filter: 'brightness(0.2) sepia(1)' }} />}{cloth(up * 0.95)}</>),
      front: inn > 0.3 ? <>{[0, 1].map(i => { const u = (t * 0.55 + i * 0.5) % 1; return g(38 - u * 14, 62 - u * 26, 0.75 * Math.sin(u * Math.PI), -10, note, String(i)); })}</> : glints(t, 3.1, 176, 112)
    };
  } },
  // and the day it's out: the cloth comes off
  unveil: { len: 7.4, draw: (t, w) => {
    const fly = at(t, [[1.7, 0], [2.5, 1]]), joy = HAPPY(t, 2.3, 3.6) + HAPPY(t, 4.7, 6);
    return {
      f: { gazeX: at(t, [[0.3, 0], [0.5, 0.8], [0.9, 0.8], [1.1, 0], [1.5, 0], [1.7, 1], [2.3, 1], [3.7, 1], [4.4, 0]]), gazeY: at(t, [[1.7, 0], [2, -0.4], [3.7, 0.1], [4.4, 0]]), tilt: at(t, [[0.4, 0], [0.9, 7], [1.5, 9], [1.85, -9], [2.4, -4], [3.7, 7], [4.6, -3], [6.4, 0]]), browY: at(t, [[0.9, 0], [1.1, 1], [6, 0.7], [6.8, 0]]), eyeOpen: (1 - Math.min(1, joy)) * at(t, [[3.6, 1], [3.9, 1.25], [4.6, 1]]),
        mouthSmile: at(t, [[0.8, 0.55], [1.2, 0.9], [2, 1], [6.4, 0.9], [7.2, 0.65]]), mouthOpen: at(t, [[1.7, 0], [2.1, 0.75], [3.5, 0.6], [3.9, 0.25], [4.6, 0.6], [5.9, 0.5], [6.4, 0]]), mouthWide: at(t, [[1.7, 1], [2.1, 1.18], [6, 1.12], [6.6, 1]]), tongue: Math.min(1, joy) * 0.8,
        armR: at(t, [[0.5, 14], [0.9, 64], [1.55, 62], [1.8, 150], [2.6, 145], [3.4, 84], [5.9, 82], [6.5, 14]]), armL: at(t, [[1.7, 14], [2.1, 150], [3.2, 140], [3.7, 14]]), squash: at(t, [[1.45, 0], [1.62, 0.09], [1.85, -0.08], [2.25, 0.07], [2.5, 0]]), lift: hop(t, 1.75, 15, 0.46) + hop(t, 2.45, 7, 0.32) },
      hat: { y: -hop(t, 1.85, 10, 0.42) },
      behind: <>{w.pic && t > 1.62 && real(w.pic, 192, (0.9 + 0.1 * pop(t, 1.65)) * pop(t, -1, 7.2), Math.sin(t * 9) * at(t, [[1.7, 3], [2.8, 0]]), 58)}{puff(t, 1.85, 192, 104, ['#ff9a62', '#ffd257', '#5fe0bd', '#c9b5ff', '#ffb3d0', '#7fd4ff', '#ffd257'], 2)}{glints(t, 2.6, 192, 98)}{glints(t, 4.4, 192, 96)}</>,
      front: fly < 1 ? <g opacity={1 - Math.max(0, fly - 0.6) * 2.5}>{g(192 + fly * 44, GROUND + 3 - fly * 92, pop(t, 0.05) * (1 - fly * 0.25), fly * 74 + Math.sin(t * 22) * at(t, [[0.8, 0], [1, 1.5], [1.6, 0]]), cloth(0))}</g> : null
    };
  } },
  // yesterday left a bare patch: he rakes it smooth, wipes his brow, and it's ready. No fuss
  rake: { len: 7.6, draw: t => {
    const k = t > 0.7 && t < 3.7 ? (t - 0.7) % 1 : 0, pull = at(k, [[0, 0], [0.35, 1], [0.8, 0], [1, 0]]), n = Math.min(3, Math.max(0, Math.floor(t - 0.2))), joy = HAPPY(t, 5.3, 6.5);
    return {
      f: { gazeX: at(t, [[0.1, 0], [0.4, 1], [3.8, 1], [4.2, 0], [4.8, 0.9], [5.1, 0]]), gazeY: at(t, [[0.1, 0], [0.4, 0.9], [3.8, 0.9], [4.2, 0], [4.8, 0.8], [5.1, 0]]), tilt: at(t, [[0.4, 0], [0.8, 7], [3.7, 7], [4.1, 0], [5.3, -3], [7, 0]]) - pull * 9, browAngle: at(t, [[0.5, 0], [0.8, 0.4], [3.6, 0.4], [3.9, 0]]), mouthSmile: at(t, [[0.5, 0.55], [0.8, 0.25], [3.7, 0.25], [5.2, 1], [6.8, 0.8], [7.5, 0.65]]), mouthSide: at(t, [[0.6, 0], [0.9, 0.5], [3.5, 0.5], [3.8, 0]]),
        eyeOpen: at(t, [[3.9, 1], [4.05, 0], [4.6, 0], [4.75, 1]]) * (1 - joy), eyeHappy: 0.6, mouthRound: at(t, [[3.9, 0], [4.1, 0.8], [4.5, 0.8], [4.7, 0]]), mouthOpen: at(t, [[3.9, 0], [4.1, 0.16], [4.5, 0.16], [4.7, 0], [5.2, 0], [5.4, 0.5], [6.4, 0.45], [6.7, 0]]), armR: at(t, [[0.2, 14], [0.6, 70], [3.7, 70], [5, 62], [6.8, 62], [7.3, 14]]) - pull * 26, armL: at(t, [[0.5, 14], [0.8, 34], [3.7, 34], [4, 142], [4.6, 138], [5, 14], [5.4, 112], [6.4, 108], [6.9, 14]]) + Math.sin(t * 12) * at(t, [[3.95, 0], [4.05, 6], [4.6, 0]]), squash: pull * 0.03 },
      behind: g(190, GROUND + 1, pop(t, 0, 7.4), 0, <><ellipse rx="30" ry="8.5" fill="#c08a5e" stroke="#9c6845" strokeWidth="2.2" />{[0, 1, 2].slice(0, n).map(i => <path key={i} d={`M-22 ${-3.5 + i * 3.5}Q0 ${-1.5 + i * 3.5} 22 ${-3.5 + i * 3.5}`} fill="none" stroke="#9c6845" strokeWidth="1.8" strokeLinecap="round" />)}</>),
      held: <g transform={`scale(${pop(t, 0.05, 7.2).toFixed(3)}) rotate(${(-58 + pull * 14).toFixed(1)})`}><path d="M0 -20V40" stroke="#c98a4b" strokeWidth="4.6" strokeLinecap="round" /><path d="M-11 40H11M-10 40L-7 47M-3.5 40L-0.5 47M3.5 40L6.5 47M10 40L13 47" stroke="#8b95a9" strokeWidth="3" strokeLinecap="round" /></g>,
      front: glints(t, 5.2, 190, 122)
    };
  } },
  // a mug of something warm; he keeps you company
  tea: { len: 9, draw: (t, w) => {
    const sip = at(t, [[1.6, 0], [2.2, 1], [3.3, 1], [3.8, 0]]), joy = HAPPY(t, 3.7, 5.3);
    return {
      f: { gazeX: at(t, [[0.3, 0], [0.6, 0.6], [1.5, 0.6], [2, 0], [5.6, 0], [6, 0.9], [7.6, 0.9], [8.1, 0]]), gazeY: at(t, [[0.3, 0], [0.6, 0.7], [1.5, 0.7], [2, 0], [6, 0.2], [8.1, 0]]), armR: at(t, [[0.1, 14], [0.6, 52], [1.6, 52], [2.2, -56], [3.3, -56], [3.8, 52], [8.2, 52], [8.7, 14]]), tilt: at(t, [[1.7, 0], [2.3, -5], [3.3, -7], [3.9, 0], [6, 3], [8, 0]]),
        eyeOpen: at(t, [[2, 1], [2.2, 0], [3.4, 0], [3.7, 0], [3.72, 1]]) * (1 - joy), mouthSmile: at(t, [[1.5, 0.55], [3.6, 0.6], [3.9, 0.95], [8.8, 0.65]]), mouthRound: at(t, [[0.8, 0], [1, 1], [1.4, 1], [1.6, 0]]), mouthOpen: at(t, [[0.8, 0], [1, 0.1], [1.4, 0.1], [1.6, 0], [3.8, 0], [4, 0.4], [4.8, 0.3], [5.1, 0]]), mouthWide: at(t, [[0.8, 1], [1, 0.6], [1.4, 0.6], [1.7, 1]]), squash: at(t, [[3.6, 0], [4, -0.03], [4.8, 0.02], [5.4, 0]]), browY: at(t, [[3.6, 0], [3.9, 0.5], [5.4, 0]]) },
      behind: w.pic && real(w.pic, 196, pop(t, 0.05, 8.8), Math.sin(t * 1.6) * 1.2, 48),
      held: <g transform={`translate(${(4 - sip * 22).toFixed(1)} ${(3 - sip * 9).toFixed(1)}) scale(${pop(t, 0.1, 8.7).toFixed(3)}) rotate(${(-sip * 24).toFixed(1)})`}>{sip < 0.1 && t > 0.5 && t < 8.3 && steam(t, 0, -14)}{mug}</g>
    };
  } },
  // a snail is passing. That takes a while. Hello! ...oh, sorry. ...there you are
  snail: { len: 11, draw: (t, w) => {
    const x = at(t, [[0, 236], [4, 182], [7, 182], [11, 150]]), hide = at(t, [[4.5, 0], [4.7, 1], [6, 1], [6.5, 0]]), joy = HAPPY(t, 7, 8.4);
    return {
      f: { gazeX: at(t, [[0.4, 0], [0.8, 1], [5, 0.9], [5.2, 0], [5.6, 0], [5.9, 0.9], [10, 0.8], [10.7, 0]]), gazeY: at(t, [[0.4, 0], [0.8, 0.7], [5, 0.9], [5.2, 0], [5.6, 0], [5.9, 0.95], [10, 0.9], [10.7, 0]]), tilt: at(t, [[1.2, 0], [2.2, 6], [3.8, 10], [4.4, 8], [4.8, -3], [6, 2], [6.6, 9], [9.6, 7], [10.6, 0]]), lidTop: at(t, [[1.6, 0], [2.4, 0.3], [3.3, 0.36], [3.6, 0]]),
        eyeOpen: at(t, [[4.5, 1], [4.7, 1.3], [5.6, 1.1], [6.6, 1]]) * (1 - joy), browY: at(t, [[3.5, 0], [3.9, 0.7], [4.7, 1], [5.6, 0.5], [6.4, 0.6], [9, 0]]), browAngle: at(t, [[4.6, 0], [4.9, -0.9], [6.2, -0.7], [6.7, 0]]), mouthSmile: at(t, [[3.4, 0.5], [3.9, 0.9], [4.6, 0.7], [4.9, -0.1], [6.1, 0], [6.8, 0.95], [10, 0.7]]), mouthOpen: at(t, [[3.8, 0], [4, 0.45], [4.5, 0.4], [4.8, 0.08], [5.4, 0], [6.8, 0], [7.1, 0.4], [8.2, 0.35], [8.6, 0]]), mouthWide: at(t, [[4.6, 1], [4.9, 0.8], [6.2, 0.8], [6.8, 1.05]]),
        armR: at(t, [[3.5, 14], [3.8, 108], [4.5, 100], [4.8, 8], [6.8, 10], [7.2, 52], [8.4, 48], [9, 14]]) + Math.sin(t * 15) * at(t, [[3.7, 0], [3.85, 15], [4.4, 12], [4.6, 0], [7, 0], [7.2, 6], [8.3, 0]]), squash: at(t, [[4.55, 0], [4.7, -0.05], [5, 0]]) },
      behind: w.pic && real(w.pic, 204, pop(t, 0.05, 10.8), Math.sin(t * 1.6) * 1.2, 46),
      front: <g opacity={at(t, [[0, 0], [0.6, 1], [10, 1], [10.9, 0]]).toFixed(2)}>{g(x, GROUND + 4, 1.05, 0, snail(hide, Math.sin(t * 5)))}</g>
    };
  } },
  // ── rare ones ──
  // a bird takes his hat for a branch
  bird: { len: 10.5, draw: t => {
    const x = at(t, [[0.2, 236], [2, 84], [8, 84], [9.8, -14]]), y = at(t, [[0.2, 6], [1.3, -14], [2, 11], [8, 11], [8.6, -10], [9.8, -34]]), on = t > 2 && t < 8, sing = on && t > 3.9 && t < 6.6 ? Math.max(0, Math.sin((t - 3.9) * 9)) : 0, joy = HAPPY(t, 4.4, 6.5);
    return {
      f: { gazeX: t < 2 ? at(t, [[0.2, 0], [0.6, 1], [1.8, 0.4], [2, 0]]) : at(t, [[8, 0], [8.4, -0.4], [9.6, -1], [10.3, 0]]), gazeY: at(t, [[0.2, 0], [0.6, -0.7], [3.8, -1], [6.7, -1], [9.6, -0.8], [10.3, 0]]), eyeOpen: at(t, [[1.8, 1], [2.05, 1.3], [3.8, 1.2], [4.3, 1]]) * (1 - joy), browY: at(t, [[1.8, 0], [2.05, 1.3], [4, 1], [8.8, 0.7], [10.3, 0]]), mouthRound: at(t, [[1.9, 0], [2.1, 0.9], [3.4, 0.7], [3.8, 0]]), mouthOpen: at(t, [[1.9, 0], [2.1, 0.12], [3.4, 0.08], [4.4, 0.2], [6.4, 0.2], [8, 0.1], [8.4, 0.5], [9.4, 0.4], [9.9, 0]]), mouthSmile: at(t, [[2, 0.5], [2.2, 0.2], [3.6, 0.4], [4.3, 0.95], [9.8, 0.9], [10.4, 0.65]]), mouthWide: at(t, [[1.9, 1], [2.1, 0.7], [3.6, 0.8], [4.3, 1]]),
        squash: at(t, [[1.98, 0], [2.1, 0.06], [2.35, 0.012], [7.9, 0.012], [8.05, -0.04], [8.4, 0]]), tilt: at(t, [[4, 0], [4.3, -1]]) + joy * Math.sin(t * 4.5) * 3.5, armL: at(t, [[1.9, 14], [2.1, 40], [3.6, 24], [8.3, 14], [8.6, 128], [9.7, 120], [10.2, 14]]) + Math.sin(t * 13) * at(t, [[8.5, 0], [8.7, 12], [9.7, 0]]), armR: at(t, [[1.9, 14], [2.1, 40], [3.6, 24], [8.3, 14]]) },
      hat: { y: at(t, [[1.98, 0], [2.1, 3], [2.4, 1], [7.9, 1], [8.05, -2], [8.3, 0]]) },
      front: <>{g(x, y - (on ? 6 + sing * 2 : 6), t > 0.2 && t < 9.8 ? 1.2 : 0, on ? joy * Math.sin(t * 4.5) * 5 : -6, bird(on ? 0 : Math.abs(Math.sin(t * 17)), sing))}{t > 3.9 && t < 7.2 && [0, 1, 2].map(i => { const u = (t - 3.9 - i * 0.7) / 1.5; return u <= 0 || u >= 1 ? null : g(62 - u * 18 - i * 3, 4 - u * 16, Math.sin(u * Math.PI) * 0.9, -12 + i * 9, note, String(i)); })}</>
    };
  } },
  // one small cloud, all for him. He has a leaf for that
  rain: { len: 11, draw: t => {
    const cx = at(t, [[0.1, 210], [1.5, 84], [7.4, 84], [9.4, -30]]), wet = t > 1.5 && t < 7.2, leaf = pop(t, 3.4, 9.2), joy = HAPPY(t, 4.4, 6.2);
    const shelter = t > 3.6;
    return {
      f: { gazeX: at(t, [[0.1, 0], [0.4, 0.9], [1.4, 0.2], [3, 0], [7.5, 0], [8.8, -0.8], [9.6, 0]]), gazeY: at(t, [[0.1, 0], [0.4, -0.8], [2.9, -1], [3.2, 0], [7.4, -0.6], [8.8, -0.7], [9.6, 0]]), lidTop: at(t, [[1.7, 0], [2, 0.42], [3.1, 0.42], [3.4, 0]]), browY: at(t, [[1.7, 0], [2, -0.4], [3.1, -0.4], [3.6, 0.8], [6, 0.4], [9, 0]]), mouthSmile: at(t, [[1.5, 0.5], [1.9, -0.35], [3.2, -0.35], [3.8, 0.8], [10.8, 0.65]]), mouthSide: at(t, [[1.8, 0], [2.1, 0.5], [3.1, 0.5], [3.4, 0]]), mouthOpen: at(t, [[4.2, 0], [4.5, 0.45], [6, 0.35], [6.4, 0]]), eyeOpen: (1 - joy) * (t > 2.4 && t < 2.52 ? 0 : 1),
        armR: at(t, [[3, 14], [3.4, 118], [9, 114], [9.6, 14]]), tilt: joy * Math.sin(t * 3) * 2.5, squash: at(t, [[1.6, 0], [2, 0.05], [3.2, 0.04], [3.6, -0.03], [4, 0]]) },
      held: leaf > 0.01 ? <g transform={`scale(${leaf.toFixed(3)})`}><path d="M0 8C4 -22 -14 -62 -52 -84" fill="none" stroke={INKG} strokeWidth="4.4" strokeLinecap="round" /><path d="M-124 -58C-114 -106 -20 -116 6 -58C-8 -67 -24 -70 -34 -64C-46 -73 -62 -73 -72 -65C-86 -72 -108 -68 -124 -58Z" fill={LEAF} stroke={INKG} strokeWidth="2.6" strokeLinejoin="round" /><path d="M-104 -73C-88 -96 -36 -100 -12 -73M-58 -91C-66 -84 -70 -76 -72 -67M-54 -91C-44 -84 -38 -76 -34 -66" fill="none" stroke="#a7e58d" strokeWidth="2.4" strokeLinecap="round" /></g> : null,
      front: <>
        {wet && <g stroke="#1cb0f6" strokeWidth="2.6" strokeLinecap="round">{Array.from({ length: 11 }, (_, i) => { const u = (t * 1.6 + i * 0.37) % 1, dx = -60 + i * 12, top = -14, end = Math.abs(dx) > (shelter ? 58 : 48) ? 128 : shelter ? Math.abs(dx) * 0.35 - 6 : Math.abs(dx) < 26 ? 12 : 34; return <path key={i} d={`M${(cx + dx).toFixed(1)} ${(top + u * (end - top)).toFixed(1)}v6`} opacity={(0.85 * (1 - u * u)).toFixed(2)} />; })}</g>}
        <g opacity={at(t, [[0.1, 0], [0.7, 1], [8.5, 1], [9.3, 0]]).toFixed(2)}>{g(cx, -24, 1.5 + Math.sin(t * 2) * 0.02, 0, <path d="M-34 8C-46 8 -46 -8 -33 -9C-32 -22 -12 -26 -5 -16C4 -25 24 -20 24 -8C38 -9 40 8 28 8Z" fill="#fff" stroke="#b7c4da" strokeWidth="2.6" strokeLinejoin="round" />)}</g>
        <g opacity={at(t, [[7.4, 0], [8.3, 0.85], [10, 0.85], [10.9, 0]]).toFixed(2)} fill="none" strokeWidth="4.4" strokeLinecap="round">{['#ff7a7a', '#ffc93c', '#5fd6a8', '#5cc4f7'].map((c, i) => <path key={c} d={`M${150 + i * 4.4} 136A${36 - i * 4.4} ${36 - i * 4.4} 0 0 1 ${222 - i * 4.4} 136`} stroke={c} />)}</g>
      </>
    };
  } },
  // night: fireflies come, and one sits in his hand
  fireflies: { len: 11, draw: t => {
    const seat = { x: 145, y: 92 }, near = at(t, [[2.2, 0], [3.4, 1], [7.6, 1], [9, 0]]), joy = HAPPY(t, 5.2, 6.8), glow = 0.75 + 0.25 * Math.sin(t * 3.4);
    const fly = (i: number) => { const a = t * (0.7 + i * 0.13) + i * 2.1; return { x: [178, 60, 206, 30][i] + Math.sin(a) * 20, y: [56, 20, 100, 84][i] + Math.cos(a * 1.4) * 13 }; };
    return {
      f: { gazeX: at(t, [[0.3, 0], [0.7, 0.9], [1.4, -0.6], [2, 0.9], [5, 1], [5.2, 0], [6.8, 0], [7.4, 0.9], [9.6, 0.6], [10.6, 0]]), gazeY: at(t, [[0.3, 0], [0.7, -0.6], [1.4, -0.9], [2, -0.4], [3.4, 0.25], [5, 0.25], [7.4, 0], [9.4, -1], [10.6, 0]]), eyeOpen: at(t, [[0.4, 1], [0.8, 1.2], [5, 1.2], [9.6, 1.1], [10.6, 1]]) * (1 - joy), eyeSize: at(t, [[3.2, 1], [3.6, 1.1], [7.6, 1.1], [8.2, 1]]), browY: at(t, [[0.4, 0], [0.9, 0.8], [9.6, 0.8], [10.6, 0]]), mouthRound: at(t, [[3, 0], [3.4, 0.7], [4.4, 0.7], [4.8, 0]]), mouthOpen: at(t, [[3, 0], [3.4, 0.14], [4.4, 0.1], [4.8, 0], [5.2, 0.35], [6.6, 0.3], [7, 0]]), mouthWide: at(t, [[3, 1], [3.4, 0.75], [4.8, 0.95]]), mouthSmile: at(t, [[0.8, 0.6], [4.6, 0.8], [5.4, 1], [10.8, 0.65]]),
        armR: at(t, [[1.6, 14], [2.4, 86], [8, 86], [8.4, 98], [9, 90], [9.6, 14]]), tilt: at(t, [[2.4, 0], [3.4, 5], [7.4, 5], [8.4, -2], [10, 0]]), squash: Math.sin(t * 1.9) * 0.01 },
      front: <g opacity={at(t, [[0, 0], [0.8, 1], [10, 1], [10.9, 0]]).toFixed(2)}>{[0, 1, 2, 3].map(i => { const p = fly(i), k = i ? 0 : near, x = p.x + (seat.x - p.x) * k, y = p.y + (seat.y - p.y) * k, b = i ? 0.55 + 0.45 * Math.sin(t * 2.6 + i * 1.7) : glow; return <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}><circle r={i ? 11 : 17} fill="#ffe27a" opacity={(b * 0.3).toFixed(2)} /><circle r={i ? 6 : 8.5} fill="#ffe27a" opacity={(b * 0.5).toFixed(2)} /><circle r={i ? 2.8 : 3.6} fill="#fff3b8" stroke="#e8b52a" strokeWidth="1.2" /></g>; })}</g>
    };
  } },
  // night: a shooting star. Quick, a wish
  star: { len: 8.5, draw: t => {
    const u = at(t, [[1, 0], [1.05, 0.01], [2.1, 1]]), x = 214 - u * 190, y = -12 + u * 34, wish = at(t, [[2.7, 0], [3.1, 1], [5.4, 1], [5.8, 0]]), joy = HAPPY(t, 5.8, 7.2);
    return {
      f: { gazeX: at(t, [[0.3, 0], [0.8, 0.8], [1.1, 1], [2.1, -0.9], [2.6, -0.6], [2.9, 0]]), gazeY: at(t, [[0.3, 0], [0.8, -1], [2.6, -0.9], [2.9, 0]]), eyeOpen: at(t, [[1, 1], [1.25, 1.3], [2.5, 1.3], [2.8, 0], [5.6, 0], [5.8, 1]]) * (1 - joy), browY: at(t, [[1, 0], [1.25, 1.2], [2.6, 1], [3, 0.5], [5.6, 0.5], [6, 0.8], [8, 0]]), mouthRound: at(t, [[1.1, 0], [1.3, 1], [2.4, 1], [2.7, 0]]), mouthOpen: at(t, [[1.1, 0], [1.3, 0.4], [2.4, 0.3], [2.7, 0], [5.7, 0], [6, 0.55], [7, 0.45], [7.4, 0]]), mouthWide: at(t, [[1.1, 1], [1.3, 0.75], [2.5, 0.75], [2.9, 0.85], [5.7, 1]]), mouthSmile: at(t, [[1, 0.55], [2.8, 0.6], [5.8, 1], [8.3, 0.65]]),
        armR: at(t, [[2.6, 14], [3.1, -58], [5.4, -58], [5.9, 60], [7, 50], [7.7, 14]]), armL: at(t, [[1.2, 14], [1.5, 46], [2.5, 40], [3.1, -58], [5.4, -58], [5.9, 60], [7, 50], [7.7, 14]]), tilt: at(t, [[1.1, 4], [2.1, -5], [2.9, 0]]) + wish * Math.sin(t * 2.2) * 1.5, squash: at(t, [[2.7, 0], [3.1, 0.035], [5.4, 0.035], [5.7, -0.04], [6.1, 0]]), lift: hop(t, 5.8, 8, 0.38) },
      front: <>{u > 0 && u < 1 && <g opacity={(Math.sin(u * Math.PI) ** 0.5).toFixed(2)}><path d={`M${x.toFixed(1)} ${y.toFixed(1)}l46 -8.2`} stroke="#ffd257" strokeWidth="4" strokeLinecap="round" opacity=".55" /><path d={`M${x.toFixed(1)} ${y.toFixed(1)}l26 -4.6`} stroke="#ffe9a3" strokeWidth="5" strokeLinecap="round" />{g(x, y, 1, t * 200, star4(10))}</g>}{glints(t, 5.9, 84, 26)}</>
    };
  } },
  // 7, 30, 100, 365 days won: a finer hat
  hat: { len: 7, draw: t => {
    const off = t < 1.75, joy = HAPPY(t, 3.2, 4.4);
    return {
      f: { gazeY: at(t, [[0.4, 0], [0.7, -1], [3, -1], [3.3, 0]]), gazeX: at(t, [[1.2, 0], [1.5, 0.3], [2.6, 0]]), eyeOpen: at(t, [[0.9, 1], [1.2, 1.3], [3, 1.25], [3.2, 1]]) * (1 - joy), browY: at(t, [[0.8, 0], [1.2, 1.3], [5.5, 0.8], [6.6, 0]]), mouthRound: at(t, [[1, 0], [1.3, 0.9], [2.7, 0.9], [3, 0]]), mouthOpen: at(t, [[1, 0], [1.3, 0.25], [2.7, 0.25], [3.2, 0.65], [4.3, 0.5], [4.8, 0]]), mouthWide: at(t, [[1, 1], [1.3, 0.75], [2.7, 0.75], [3.2, 1.15], [5, 1]]), mouthSmile: at(t, [[0.8, 0.55], [3.2, 1], [6, 0.9], [6.9, 0.65]]), tongue: joy * 0.7,
        armR: at(t, [[0.4, 14], [0.8, 150], [1.3, 158], [1.8, 40], [2.6, 60], [3.1, 14], [3.3, 130], [4.3, 120], [4.9, 14], [5.2, 132], [6.1, 132], [6.6, 14]]), armL: at(t, [[0.4, 14], [0.8, 150], [1.3, 158], [1.8, 40], [2.6, 60], [3.1, 14], [3.3, 130], [4.3, 120], [4.9, 14]]), squash: at(t, [[1.1, 0], [1.25, 0.07], [1.45, -0.05], [2.75, 0], [2.88, 0.1], [3.1, 0]]), lift: hop(t, 3.2, 12), tilt: at(t, [[4.7, 0], [5.2, -6], [6.1, -6], [6.7, 0]]) },
      hat: { old: off, y: off ? -at(t, [[1.3, 0], [1.75, 74]]) : at(t, [[1.75, -74], [2.1, -54], [2.85, 0]]) - hop(t, 3.25, 9, 0.44), r: at(t, [[1.3, 0], [1.75, 160], [1.76, -180], [2.85, 0]]) },
      front: <>{puff(t, 1.6, 80, -6, ['#ffd257', '#ff9a62', '#5fe0bd', '#ffd257', '#c9b5ff', '#7fd4ff'], 1.2)}{glints(t, 3, 82, 34)}{glints(t, 4.7, 82, 30)}</>
    };
  } },
  // the buds up there are opening
  cheer: { len: 3, draw: t => { const joy = HAPPY(t, 0.9, 2.2); return {
    f: { gazeX: at(t, [[0, 0.4], [0.2, 0.7], [2.4, 0.5], [2.9, 0]]), gazeY: at(t, [[0, 0], [0.2, -1], [2.4, -0.8], [2.9, 0]]), eyeOpen: at(t, [[0.1, 1], [0.3, 1.3], [0.9, 1.3], [1, 1]]) * (1 - joy), browY: at(t, [[0.1, 0], [0.3, 1.5], [2.4, 0.6], [2.9, 0]]), mouthSmile: 1, mouthOpen: at(t, [[0.2, 0.1], [0.4, 0.5], [2.2, 0.8], [2.7, 0]]), tongue: joy, armL: at(t, [[0.5, 14], [0.9, 145], [2.2, 145], [2.6, 14]]), armR: at(t, [[0.5, 14], [0.9, 145], [2.2, 145], [2.6, 14]]), lift: hop(t, 0.95, 16, 0.46) + hop(t, 1.55, 9, 0.36), squash: at(t, [[0.7, 0], [0.88, 0.11], [1, -0.06], [1.42, 0.09], [1.6, 0]]) },
    hat: { y: -hop(t, 1.05, 9, 0.5) }
  }; } }
};

/** Between the acts he just stands there, alive: breathing, blinking, and every few seconds one small
 *  thing, in no fixed order (a look around, his hat straightened, up on his toes, a breeze) */
const BEATS: ((t: number) => Partial<Face>)[] = [
  t => ({ gazeX: at(t, [[0, 0], [0.3, 0.8], [1.8, 0.8], [2.1, 0]]), gazeY: at(t, [[0, 0], [0.3, -0.4], [1.8, -0.4], [2.1, 0]]) }),
  t => ({ gazeX: at(t, [[0, 0], [0.3, -0.9], [1.5, -0.9], [1.8, 0]]), gazeY: at(t, [[0, 0], [0.3, -0.35], [1.5, -0.35], [1.8, 0]]) }),
  t => ({ armL: at(t, [[0, 12], [0.5, 146], [1.5, 146], [2, 12]]), tilt: at(t, [[0, 0], [0.5, 3], [1.5, 3], [2, 0]]), gazeY: at(t, [[0.1, 0], [0.4, -0.9], [1.5, -0.9], [1.9, 0]]) }),
  t => ({ squash: at(t, [[0, 0], [0.4, -0.04], [0.9, -0.04], [1.3, 0.02], [1.6, 0]]), lift: at(t, [[0, 0], [0.4, 3], [0.9, 3], [1.3, 0]]), browY: at(t, [[0, 0], [0.4, 0.5], [1.3, 0]]) }),
  t => ({ eyeOpen: at(t, [[0, 1], [0.25, 0], [1.9, 0], [2.1, 1]]), tilt: at(t, [[0, 0], [0.8, -4], [1.7, -3], [2.3, 0]]), mouthSmile: at(t, [[0, 0.65], [0.6, 0.95], [1.8, 0.9], [2.3, 0.65]]) }),
  t => ({ gazeX: at(t, [[0, 0], [0.25, 0.9], [1.3, 0.9], [1.6, 0]]), gazeY: at(t, [[0, 0], [0.25, 0.7], [1.3, 0.7], [1.6, 0]]), tilt: at(t, [[0, 0], [0.4, 4], [1.3, 4], [1.7, 0]]) })
];
const BEAT = 2.4;
function idle(t: number, beat = -1, bt = 0): Frame {
  const b = (t + 1.3) % 4.3, f: Partial<Face> = { eyeOpen: b < 0.13 ? 0 : 1, eyeHappy: 0, squash: Math.sin(t * 1.9) * 0.012, tilt: Math.sin(t * 0.8) * 1.2, mouthSmile: 0.65, armL: 12 + Math.sin(t * 1.9) * 2, armR: 12 - Math.sin(t * 1.9) * 2 };
  if (beat < 0) return { f };
  const x = BEATS[beat](bt);
  return { f: { ...f, ...x, squash: f.squash! + (x.squash || 0), tilt: f.tilt! + (x.tilt || 0), eyeOpen: Math.min(f.eyeOpen!, x.eyeOpen ?? 1) } };
}

/** His straw hat, finer with the days won: a daisy at 7, a green band and leaf at 30, a gold one at 100, laurel and gold at 365 */
function Hat({ level }: { level: number }) {
  const gold = level >= 3, band = gold ? '#ffc93c' : level === 2 ? '#12c79b' : OR, edge = gold ? '#c98a12' : level === 2 ? '#0c9e7a' : ORE;
  return <>
    <path d="M54 46C54 22 64 14 80 14S106 22 106 46Z" fill="#f6cf7a" stroke="#d9a441" strokeWidth="2.6" />
    <path d="M55 31C70 36 90 36 105 31L106 46H54Z" fill={band} />
    {level >= 2 && <path d="M55 31.6C70 36.6 90 36.6 105 31.6" fill="none" stroke={edge} strokeWidth="1.8" />}
    <path d="M30 47C44 38 116 38 130 47C122 57 38 57 30 47Z" fill="#fbdc93" stroke={level >= 4 ? '#e0a51e' : '#d9a441'} strokeWidth={level >= 4 ? 3.4 : 2.6} strokeLinejoin="round" />
    <path d="M64 24q4 -4 9 -5M46 48q10 -3 20 -3M88 49q12 0 22 -2" stroke="#e0b055" strokeWidth="2" strokeLinecap="round" fill="none" />
    {level === 1 && g(98, 38, 1, 12, bloom('#ffffff', '#cfd6e4', 5))}
    {level === 2 && <>{g(97, 40, 0.8, 24, leaves)}{g(98, 39, 1, 0, bloom('#ffffff', '#cfd6e4', 5))}</>}
    {level === 3 && <>{g(97, 40, 0.85, 24, leaves)}{g(98, 39, 1, 0, <path d="M0 -8L2.4 -2.800L8 -2.300L3.7 1.500L5 7L0 4L-5 7L-3.7 1.500L-8 -2.300L-2.4 -2.800Z" fill="#fff4c4" stroke={edge} strokeWidth="1.8" strokeLinejoin="round" />)}</>}
    {level >= 4 && <><g fill={LEAF} stroke={INKG} strokeWidth="1.4">{[-1, 1].map(d => [0, 1, 2].map(i => <ellipse key={d + '' + i} cx={80 + d * (10 + i * 7)} cy={39.5 - i * 1.8} rx="5" ry="2.7" transform={`rotate(${d * (-28 - i * 8)} ${80 + d * (10 + i * 7)} ${39.5 - i * 1.8})`} />))}</g>{g(80, 39, 1.1, 0, <path d="M0 -8L2.4 -2.800L8 -2.300L3.7 1.500L5 7L0 4L-5 7L-3.7 1.500L-8 -2.300L-2.4 -2.800Z" fill="#ffd257" stroke="#c98a12" strokeWidth="1.8" strokeLinejoin="round" />)}</>}
  </>;
}

function Drawing({ fr, level = 0 }: { fr: Frame; level?: number }) {
  const f: Face = { ...REST, ...fr.f, blush: 0 }, d = f.armR > 90 ? 90 + (f.armR - 90) * 0.6 : f.armR, r = (d * Math.PI) / 180, hx = 122 + 21 * Math.sin(r), hy = 98 + 21 * Math.cos(r);
  // the same place Noto's own body is put (NotoArt), so the hat and what he holds move with him
  const body = `translate(0 ${(6 - f.lift).toFixed(2)}) rotate(${f.tilt.toFixed(2)} 79 128) translate(79 128) scale(${(1 + f.squash * 0.6).toFixed(4)} ${(1 - f.squash).toFixed(4)}) translate(-79 -128)`;
  return <>
    {fr.behind}
    <svg x="0" y="6" width="160" height="170" viewBox="0 0 160 170" overflow="visible"><NotoArt f={f} size={160} /></svg>
    <g transform={body}>
      <g transform={`translate(0 ${((fr.hat?.y || 0) - 6).toFixed(2)}) rotate(${(-5 + (fr.hat?.r || 0)).toFixed(2)} 80 46)`}><Hat level={fr.hat?.old ? Math.max(0, level - 1) : level} /></g>
      {fr.held && <g transform={`translate(${hx.toFixed(1)} ${hy.toFixed(1)}) rotate(${(-f.tilt).toFixed(1)})`}>{fr.held}</g>}
    </g>
    {fr.front}
  </>;
}
/** One frame of an act (or of idling), to look at on its own */
export const gardenFrame = (story: Story | null, t: number, level = 0, pic?: string, size = 200) => <svg className="gn" width={size} height={size * 0.82} viewBox="24 -14 200 164" aria-hidden="true"><Drawing fr={story ? SCENES[story].draw(t, { pic, level }) : idle(t)} level={level} /></svg>;
export const storyLength = (s: Story) => SCENES[s].len;

const BLEND = 0.28; // seconds from one pose into the next
const mix = (a: Partial<Face>, b: Partial<Face>, u: number) => { const e = u * u * (3 - 2 * u), o: Partial<Face> = {}; for (const k in REST) { const n = k as keyof Face, x = a[n] ?? REST[n], y = b[n] ?? REST[n]; o[n] = k === 'eyeHappy' ? y : x + (y - x) * e; } return o; };

export function GardenNoto({ facts, look, cheer, onAct, width = 94 }: { facts: Facts; onAct?: (cell?: string) => void; look?: unknown; cheer?: boolean; width?: number }) {
  const [fr, setFr] = useState<Frame>(() => idle(0));
  const box = useRef<SVGSVGElement>(null);
  const me = useRef({ act: null as Act | null, t: 0, life: 0, beat: -1, last: -1, next: 3, glance: 0, poke: 9, facts, from: null as Partial<Face> | null, blend: 1, pose: {} as Partial<Face>, open: 2.4, tell: onAct }); // (the garden comes first: he starts once it's up)
  me.current.facts = facts; me.current.tell = onAct;
  const begin = (a: Act | null) => {
    if (!a) return;
    const m = me.current;
    m.act = a; m.t = 0; m.beat = -1; m.from = m.pose; m.blend = 0;
    m.tell?.(a.cell);
  };
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (still()) return;
    let raf = 0, was = 0, seen = true, drawn = 0, slow = 0;
    const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; }); if (box.current) io.observe(box.current);
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const gap = (now - was) / 1000 || 0, dt = Math.min(0.1, gap), m = me.current; was = now;
      if (!seen || document.hidden) return;
      m.t += dt; m.life += dt; m.poke += dt; m.glance = Math.max(0, m.glance - dt); m.blend = Math.min(1, m.blend + dt / BLEND);
      if (m.open > 0 && (m.open -= dt) <= 0 && !m.act) begin(decide(m.facts, true)); // the garden's just been opened
      if (m.act && m.t >= SCENES[m.act.story].len) { m.act = null; m.t = 0; m.next = 3 + Math.random() * 4; m.from = m.pose; m.blend = 0; }
      if (!m.act) {
        if (m.beat >= 0 && m.t >= BEAT) { m.beat = -1; m.t = 0; m.next = 3 + Math.random() * 6; }
        else if (m.beat < 0 && m.t >= m.next) { do m.beat = Math.floor(Math.random() * BEATS.length); while (m.beat === m.last); m.last = m.beat; m.t = 0; }
      }
      const busy = m.act || m.glance || m.beat >= 0 || m.poke < 0.5 || m.blend < 1;
      if (busy && gap < 0.2) slow += ((gap > 0.024 ? 1 : 0) - slow) * 0.05; // a phone that can't keep up gets half the frames, evenly
      if (now - drawn < (!busy ? 80 : slow > 0.5 ? 30 : 14)) return;
      drawn = now;
      const x: Frame = m.act ? SCENES[m.act.story].draw(m.t, { pic: m.act.pic, level: m.facts.level }) : idle(m.life, m.beat, m.t);
      let f = x.f;
      if (!m.act && m.glance) f = { ...f, gazeX: 0.8, gazeY: -1, browY: 0.8, eyeOpen: 1.12 };
      if (m.from && m.blend < 1) f = mix(m.from, f, m.blend);
      m.pose = f;
      if (m.poke < 0.5) f = { ...f, squash: (f.squash || 0) + at(m.poke, [[0, 0], [0.09, 0.08], [0.24, -0.04], [0.45, 0]]) }; // a little give under your finger
      setFr({ ...x, f });
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, []);
  useEffect(() => { if (look) me.current.glance = 1.6; }, [look]);
  // buds opening: he cheers first, then does what he had in mind
  useEffect(() => { if (cheer && !still()) { begin({ story: 'cheer', key: 'cheer' }); me.current.open = 4.2; } }, [cheer]);
  const tap = () => {
    play('tap'); haptic.tap();
    const m = me.current;
    m.poke = 0;
    if (!m.act && !still()) { m.open = 0; begin(decide(m.facts, false)); } // busy: he only feels it, an act is never cut off
  };
  return (
    <button type="button" className="gn-tap" aria-label="Noto, the gardener" onClick={tap}>
      <svg ref={box} className="gn" width={width} height={width * (164 / 200)} viewBox="24 -14 200 164" aria-hidden="true"><Drawing fr={fr} level={facts.level} /></svg>
    </button>
  );
}
