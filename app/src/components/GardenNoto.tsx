// Noto the gardener, only in the Garden. He isn't an animation on repeat: he stands there breathing,
// blinking and looking around, and every so often a small story happens to him (he waters a sprout
// and it blooms, smells a flower and sneezes his hat off his head, holds still for a butterfly,
// nods off in the evening). Which stories depends on how the garden is doing, never the same one
// twice in a row. A tap starts another, a plant tapped on the island makes him look up at it, and
// buds opening make him cheer.
//
// Each story is a pure function of its own time (s): Noto's face numbers (lib/noto/face.ts), his
// hat, and the things around him. Frames are drawn at 30 a second while he acts, 12 while he
// idles, none when he's off the screen; with reduced motion he just stands there.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NotoArt } from './NotoArt';
import { REST, type Face } from '../lib/noto/face';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';

type Keys = [number, number][];
/** A value over time: through its key points, easing in and out of each */
const at = (t: number, k: Keys) => {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const [a, x] = k[i - 1], [b, y] = k[i], u = (t - a) / (b - a); return x + (y - x) * u * u * (3 - 2 * u); }
  return k[k.length - 1][1];
};
/** Grows in with a small overshoot from `a`, or shrinks away again by `b` */
const pop = (t: number, a: number, b = 1e9) => { const u = Math.min(1, Math.max(0, (t - a) / 0.42)), v = Math.min(1, Math.max(0, (b - t) / 0.25)), c = 1.9; return Math.max(0, (1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2)) * v; };
const hop = (t: number, a: number, h: number, d = 0.42) => t < a || t > a + d ? 0 : h * 4 * ((t - a) / d) * (1 - (t - a) / d);

export type Story = 'water' | 'sniff' | 'butterfly' | 'plant' | 'basket' | 'nap' | 'cheer';
type Frame = { f: Partial<Face>; hat?: { y?: number; r?: number }; behind?: ReactNode; held?: ReactNode; front?: ReactNode };
type Scene = { len: number; draw: (t: number) => Frame };

// ── things ──
const GROUND = 138, INKG = '#4fae4b', LEAF = '#6cc557', OR = '#ff8c42', ORE = '#e26b1f';
const g = (x: number, y: number, s: number, r: number, kids: ReactNode, key?: string) => <g key={key} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(1)}) scale(${Math.max(0, s).toFixed(3)})`}>{kids}</g>;
const leaves = <path d="M0 -9C-9 -8 -14 -13 -14 -20C-5 -21 0 -17 0 -9ZM0 -11C0 -20 6 -25 14 -24C14 -15 9 -10 0 -11Z" fill={LEAF} stroke={INKG} strokeWidth="1.6" strokeLinejoin="round" />;
const stem = (h: number) => <path d={`M0 0V${-h}`} stroke={INKG} strokeWidth="3.4" strokeLinecap="round" />;
const bloom = (c: string, e: string, r = 6) => <>{[0, 72, 144, 216, 288].map(a => <circle key={a} cy={-r} r={r * 0.78} transform={`rotate(${a})`} fill={c} stroke={e} strokeWidth="1.4" />)}<circle r={r * 0.62} fill="#ffc800" stroke="#e0a000" strokeWidth="1.3" /></>;
const can = <><path d="M6 -13C-4 -13 -6 11 8 13" fill="none" stroke={ORE} strokeWidth="5" strokeLinecap="round" /><path d="M34 5L52 -13" stroke={ORE} strokeWidth="6.5" strokeLinecap="round" /><path d="M46 -19L58 -8" stroke={OR} strokeWidth="7" strokeLinecap="round" /><path d="M7 -15H37L40 15Q40 20 35 20H9Q4 20 4 15Z" fill={OR} stroke={ORE} strokeWidth="2.6" strokeLinejoin="round" /><path d="M11 -8L10 7" stroke="#ffc49b" strokeWidth="4" strokeLinecap="round" /></>;
const wings = (flap: number, c = '#ff9a62') => <><g transform={`scale(${flap.toFixed(2)} 1)`}><path d="M0 0C-3 -10 -14 -10 -11 -1C-10 2 -4 2 0 0C-6 1 -9 9 -3 8C-1 7 0 3 0 0ZM0 0C3 -10 14 -10 11 -1C10 2 4 2 0 0C6 1 9 9 3 8C1 7 0 3 0 0Z" fill={c} stroke="#e2703a" strokeWidth="1" /></g><path d="M0 -4V6M0 -4L-2.5 -8M0 -4L2.5 -8" stroke="#5a3a4a" strokeWidth="1.5" strokeLinecap="round" /></>;
const shovel = <><path d="M0 -26V14" stroke="#c98a4b" strokeWidth="5" strokeLinecap="round" /><path d="M-7 -28H7" stroke={ORE} strokeWidth="5.5" strokeLinecap="round" /><path d="M-8 12H8V22C8 29 3 33 0 35C-3 33 -8 29 -8 22Z" fill="#c3cad8" stroke="#8b95a9" strokeWidth="2.4" strokeLinejoin="round" /></>;
const mound = (s: number) => g(180, GROUND + 1, s, 0, <path d="M-21 0C-17 -13 15 -14 21 0Z" fill="#b97a4a" stroke="#96583f" strokeWidth="2.4" strokeLinejoin="round" />);
const basket = <><path d="M-17 6C-17 -21 17 -21 17 6" fill="none" stroke="#a8713f" strokeWidth="4" />{([[-10, 0, '#ff8fb5', '#e0608c'], [9, -1, '#a98bff', '#7f5fe0'], [-1, -5, '#ffffff', '#cfd6e4']] as const).map(([x, y, c, e]) => <g key={c} transform={`translate(${x} ${y})`}>{bloom(c, e, 5)}</g>)}<path d="M-20 5H20L15 27Q14 30 10 30H-10Q-14 30 -15 27Z" fill="#e2bb82" stroke="#a8713f" strokeWidth="2.6" strokeLinejoin="round" /><path d="M-17 14H17M-15 22H15" stroke="#c4935a" strokeWidth="2.2" /></>;
const puff = (t: number, a: number, x: number, y: number, c: string[], up = 1) => t < a || t > a + 1.1 ? null : <g opacity={1 - (t - a) / 1.1}>{c.map((k, i) => { const u = (t - a) / 1.1, n = -0.9 + i * (1.9 / (c.length - 1)), out = 1 - (1 - u) ** 3; return <ellipse key={i} cx={x + n * 26 * out} cy={y - up * (18 - Math.abs(n) * 9) * out + 26 * u * u} rx="3.2" ry="2.1" transform={`rotate(${i * 50 + u * 180} ${x + n * 26 * out} ${y})`} fill={k} />; })}</g>;

// ── the stories ──
const HAPPY = (t: number, a: number, b: number) => at(t, [[a, 0], [a + 0.15, 1], [b, 1], [b + 0.25, 0]]); // eyes smiling shut
const SCENES: Record<Story, Scene> = {
  // waters the sprout: nothing, nothing... it blooms, and he's thrilled
  water: { len: 7.4, draw: t => {
    const pour = at(t, [[0.9, 0], [1.25, 1], [3.1, 1], [3.45, 0]]), joy = HAPPY(t, 4.25, 5.7);
    return {
      f: { armR: at(t, [[0, 14], [0.4, 74], [0.9, 74], [1.2, 88], [3.1, 88], [3.5, 70], [6.7, 70], [7.2, 14]]), gazeX: at(t, [[0, 0], [0.4, 1], [5.7, 1], [6.1, 0]]), gazeY: at(t, [[0, 0], [0.4, 0.9], [5.7, 0.8], [6.1, 0]]), tilt: at(t, [[0.8, 0], [1.3, 5], [3.1, 6], [3.5, 0], [3.8, -3], [4.3, 2], [5.8, 0]]),
        eyeOpen: at(t, [[3.6, 1], [3.75, 1.3], [4.2, 1.3], [4.3, 1]]) * (1 - joy), browY: at(t, [[3.6, 0], [3.75, 1.4], [5.6, 0.7], [6, 0]]), mouthRound: at(t, [[3.65, 0], [3.75, 1], [4.15, 1], [4.25, 0]]), mouthOpen: at(t, [[3.65, 0], [3.75, 0.4], [4.2, 0.4], [4.35, 0.75], [5.6, 0.6], [5.9, 0]]), mouthSmile: at(t, [[0, 0.55], [1.2, 0.35], [3.6, 0.35], [4.3, 1], [5.8, 1], [6.4, 0.55]]),
        tongue: joy, squash: at(t, [[4.1, 0], [4.25, 0.09], [4.38, -0.05], [4.75, 0.08], [4.95, 0]]), lift: hop(t, 4.3, 12) + hop(t, 4.85, 6, 0.3), armL: at(t, [[4.1, 14], [4.4, 130], [5.4, 120], [5.8, 14]]) },
      held: <g transform={`scale(${pop(t, 0.15, 7.1).toFixed(3)}) rotate(${(at(t, [[0, 0], [6, 0]]) + pour * 26).toFixed(1)})`}>{can}</g>,
      behind: <>{g(208, GROUND, 1, 0, <>{stem(at(t, [[3.4, 12], [3.8, 24]]))}<g transform={`scale(${(1 + 0.12 * at(t, [[1.6, 0], [3, 1]])).toFixed(2)})`}>{leaves}</g>{t > 3.5 && g(0, -26, pop(t, 3.55), 0, bloom('#ff8fb5', '#e0608c', 7))}</>)}{puff(t, 3.7, 208, 108, ['#ffb3d0', '#ffe27a', '#ffb3d0', '#ffffff', '#ffe27a'])}</>,
      front: pour > 0.8 && t < 3.2 ? <g fill="#1cb0f6">{[0, 1, 2, 3, 4].map(i => { const u = (t * 1.7 + i * 0.2) % 1; return <ellipse key={i} cx={203 + (i % 3) * 4 + u * 3} cy={104 + u * 26} rx="1.9" ry="3.1" opacity={u > 0.85 ? (1 - u) * 6 : 1} />; })}</g> : null
    };
  } },
  // smells a flower: bliss... a tickle... the sneeze lifts his hat
  sniff: { len: 7, draw: t => {
    const blow = 3.35;
    return {
      f: { tilt: at(t, [[0.4, 0], [1.1, 13], [2.2, 12], [2.5, 8], [3.2, -8], [blow, -9], [blow + 0.1, 15], [blow + 0.6, 4], [5, 0]]), gazeX: at(t, [[0, 0], [0.4, 1], [4.6, 1], [5, 0]]), gazeY: at(t, [[0, 0], [0.4, 0.4], [blow + 0.4, 0], [blow + 0.7, -0.8], [4.8, 0]]),
        eyeOpen: at(t, [[0.8, 1], [1.05, 0], [2.4, 0], [2.6, 0.5], [3, 0.35], [3.25, 0], [blow + 0.3, 0], [blow + 0.42, 1.3], [4.6, 1.2], [4.9, 1]]), eyeHappy: t > 3.1 && t < blow + 0.35 ? 2 : 1, browY: at(t, [[2.4, 0], [3.1, 1.6], [blow, 0], [blow + 0.45, 1.5], [5, 0]]),
        mouthSmile: at(t, [[0.5, 0.55], [1.2, 0.9], [2.4, 0.9], [2.8, -0.2], [blow + 0.5, 0], [5, 0.2], [5.4, 0.9], [6.6, 0.55]]), mouthRound: at(t, [[2.5, 0], [2.9, 1], [4.2, 0.9], [4.7, 0]]), mouthOpen: at(t, [[2.5, 0], [3.2, 0.7], [blow + 0.08, 1], [blow + 0.35, 0.15], [4.6, 0.1], [4.8, 0]]), mouthWide: at(t, [[2.5, 1], [3, 0.8], [4.7, 0.6], [5.2, 1]]), mouthSide: at(t, [[4.9, 0], [5.2, 0.8], [6.2, 0.8], [6.6, 0]]),
        squash: at(t, [[1, 0], [1.9, -0.05], [2.4, 0], [3.2, -0.09], [blow + 0.08, 0.13], [blow + 0.5, 0]]), armL: at(t, [[0.4, 14], [1, 30], [blow, 40], [blow + 0.1, 75], [blow + 0.7, 14]]), armR: at(t, [[0.4, 14], [1, 34], [blow, 40], [blow + 0.1, 70], [blow + 0.7, 14]]) },
      hat: { y: -hop(t, blow + 0.04, 26, 0.62), r: at(t, [[blow, 0], [blow + 0.3, 14], [blow + 0.68, 0], [4.6, 0], [4.8, 5], [5.1, 0]]) },
      behind: <>{g(186, GROUND, pop(t, 0.05, 6.8), at(t, [[blow, 0], [blow + 0.12, 20], [blow + 0.4, -8], [blow + 0.7, 5], [blow + 1, 0]]) + Math.sin(t * 2) * 1.5, <>{stem(44)}<g transform="scale(1.15)">{leaves}</g><g transform="translate(0 -46)">{bloom('#a98bff', '#7f5fe0', t < blow + 0.05 ? 9 : at(t, [[blow, 9], [blow + 0.2, 8]]))}</g></>)}{puff(t, blow + 0.05, 190, 92, ['#c9b5ff', '#a98bff', '#ffe27a', '#c9b5ff', '#a98bff', '#ffe27a'], 1.5)}</>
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
  plant: { len: 7.8, draw: t => {
    const dig = (a: number) => at(t, [[a, 0], [a + 0.3, -1], [a + 0.5, 1], [a + 0.95, 0]]), d = dig(0.5) + dig(1.5), seedY = at(t, [[3, 92], [3.45, 130]]);
    return {
      f: { gazeX: at(t, [[0, 0], [0.3, 1], [6.6, 1], [7, 0]]), gazeY: at(t, [[0, 0], [0.3, 1], [2.7, 1], [2.9, 0.3], [3.4, 1], [6.6, 0.8], [7, 0]]), armR: at(t, [[0, 14], [0.3, 64], [2.5, 64], [2.8, 98], [3.2, 98], [3.7, 14]]) - d * 13, tilt: d * 4 + at(t, [[2.6, 0], [2.9, 5], [3.4, 5], [3.8, 0], [5.4, 0], [5.8, 7], [6.6, 7], [7, 0]]), squash: Math.max(0, d) * 0.05 + at(t, [[3.9, 0], [4, -0.03], [4.15, 0.1], [4.35, 0], [4.45, -0.03], [4.6, 0.1], [4.85, 0]]), lift: hop(t, 3.85, 7, 0.3) + hop(t, 4.32, 7, 0.28),
        browAngle: at(t, [[0.3, 0], [0.5, 0.45], [2.4, 0.45], [2.7, 0]]), mouthSmile: at(t, [[0.3, 0.55], [0.5, 0.1], [2.4, 0.2], [2.8, 0.7], [5.4, 0.6], [5.7, 1], [7.2, 0.55]]), mouthSide: at(t, [[0.4, 0], [0.6, 0.6], [2.3, 0.6], [2.6, 0]]), browY: at(t, [[5.3, 0], [5.5, 1.3], [6.6, 0.8], [7, 0]]), eyeOpen: (t > 3.9 && t < 4.75 ? 0 : 1) * at(t, [[5.3, 1], [5.45, 1.25], [6, 1.1], [6.8, 1]]) },
      held: t < 2.7 ? <g transform={`translate(2 ${(d * 5).toFixed(1)}) scale(${pop(t, 0.05, 2.65).toFixed(3)}) rotate(${(-20 - d * 9).toFixed(1)})`}>{shovel}</g> : null,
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
  // the buds up there are opening
  cheer: { len: 3, draw: t => { const joy = HAPPY(t, 0.9, 2.2); return {
    f: { gazeX: at(t, [[0, 0.4], [0.2, 0.7], [2.4, 0.5], [2.9, 0]]), gazeY: at(t, [[0, 0], [0.2, -1], [2.4, -0.8], [2.9, 0]]), eyeOpen: at(t, [[0.1, 1], [0.3, 1.3], [0.9, 1.3], [1, 1]]) * (1 - joy), browY: at(t, [[0.1, 0], [0.3, 1.5], [2.4, 0.6], [2.9, 0]]), mouthSmile: 1, mouthOpen: at(t, [[0.2, 0.1], [0.4, 0.5], [2.2, 0.8], [2.7, 0]]), tongue: joy, armL: at(t, [[0.5, 14], [0.9, 145], [2.2, 145], [2.6, 14]]), armR: at(t, [[0.5, 14], [0.9, 145], [2.2, 145], [2.6, 14]]), lift: hop(t, 0.95, 16, 0.46) + hop(t, 1.55, 9, 0.36), squash: at(t, [[0.7, 0], [0.88, 0.11], [1, -0.06], [1.42, 0.09], [1.6, 0]]) },
    hat: { y: -hop(t, 1.05, 9, 0.5) }
  }; } }
};

/** Between the stories: breathing, blinking, a look around now and then, some feeling the breeze */
function idle(t: number): Frame {
  const b = (t + 1.3) % 4.3, look = at(t % 11, [[2.6, 0], [2.9, 0.8], [4.6, 0.8], [4.9, 0], [7.4, 0], [7.7, -0.9], [8.9, -0.9], [9.2, 0]]);
  return { f: { eyeOpen: b < 0.13 ? 0 : 1, eyeHappy: 0, gazeX: look, gazeY: look ? -0.45 * Math.abs(look) : 0, squash: Math.sin(t * 1.9) * 0.012, tilt: Math.sin(t * 0.8) * 1.2, mouthSmile: 0.65, armL: 12 + Math.sin(t * 1.9) * 2, armR: 12 - Math.sin(t * 1.9) * 2 } };
}

function Drawing({ fr }: { fr: Frame }) {
  const f: Face = { ...REST, blush: 0, ...fr.f }, d = f.armR > 90 ? 90 + (f.armR - 90) * 0.6 : f.armR, r = (d * Math.PI) / 180, hx = 122 + 21 * Math.sin(r), hy = 98 + 21 * Math.cos(r);
  // the same place Noto's own body is put (NotoArt), so the hat and what he holds move with him
  const body = `translate(0 ${(6 - f.lift).toFixed(2)}) rotate(${f.tilt.toFixed(2)} 79 128) translate(79 128) scale(${(1 + f.squash * 0.6).toFixed(4)} ${(1 - f.squash).toFixed(4)}) translate(-79 -128)`;
  return <>
    {fr.behind}
    <svg x="0" y="6" width="160" height="170" viewBox="0 0 160 170" overflow="visible"><NotoArt f={f} size={160} /></svg>
    <g transform={body}>
      <g transform={`translate(0 ${((fr.hat?.y || 0) - 6).toFixed(2)}) rotate(${(-5 + (fr.hat?.r || 0)).toFixed(2)} 80 46)`}>
        <path d="M54 46C54 22 64 14 80 14S106 22 106 46Z" fill="#f6cf7a" stroke="#d9a441" strokeWidth="2.6" />
        <path d="M54.5 36C70 41 90 41 105.5 36V46H54.5Z" fill={OR} />
        <path d="M30 47C44 38 116 38 130 47C122 57 38 57 30 47Z" fill="#fbdc93" stroke="#d9a441" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M64 24q4 -4 9 -5M46 48q10 -3 20 -3M88 49q12 0 22 -2" stroke="#e0b055" strokeWidth="2" strokeLinecap="round" fill="none" />
      </g>
      {fr.held && <g transform={`translate(${hx.toFixed(1)} ${hy.toFixed(1)}) rotate(${(-f.tilt).toFixed(1)})`}>{fr.held}</g>}
    </g>
    {fr.front}
  </>;
}
/** One frame of a story (or of idling), to look at on its own */
export const gardenFrame = (story: Story | null, t: number) => <svg className="gn" width="200" height="164" viewBox="24 -14 200 164"><Drawing fr={story ? SCENES[story].draw(t) : idle(t)} /></svg>;
export const storyLength = (s: Story) => SCENES[s].len;

export function GardenNoto({ stories, look, cheer, width = 122 }: { stories: Story[]; look?: unknown; cheer?: boolean; width?: number }) {
  const [fr, setFr] = useState<Frame>(() => idle(0));
  const box = useRef<SVGSVGElement>(null);
  const me = useRef({ story: null as Story | null, t: 0, last: '' as string, wait: 1.6, glance: 0, pool: stories });
  me.current.pool = stories;
  const begin = (s?: Story) => {
    const m = me.current, left = m.pool.filter(x => x !== m.last), next = s || left[Math.floor(Math.random() * left.length)] || m.pool[0];
    m.story = next; m.last = next; m.t = 0;
  };
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, was = 0, seen = true, drawn = 0;
    const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; }); if (box.current) io.observe(box.current);
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const dt = Math.min(0.1, (now - was) / 1000 || 0), m = me.current; was = now;
      if (!seen) return;
      m.t += dt; m.glance = Math.max(0, m.glance - dt);
      if (m.story && m.t >= SCENES[m.story].len) { m.story = null; m.t = 0; m.wait = 6 + Math.random() * 6; }
      else if (!m.story && m.t >= m.wait) begin();
      if (now - drawn < (m.story || m.glance ? 30 : 80)) return;
      drawn = now;
      const x = m.story ? SCENES[m.story].draw(m.t) : idle(m.t);
      if (!m.story && m.glance) x.f = { ...x.f, gazeX: 0.8, gazeY: -1, browY: 0.8, eyeOpen: 1.12 };
      setFr(x);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, []);
  useEffect(() => { if (look) me.current.glance = 1.6; }, [look]);
  useEffect(() => { if (cheer) begin('cheer'); }, [cheer]);
  return (
    <button type="button" className="gn-tap" aria-label="Noto, the gardener" onClick={() => { play('tap'); haptic.tap(); begin(); }}>
      <svg ref={box} className="gn" width={width} height={width * (164 / 200)} viewBox="24 -14 200 164" aria-hidden="true"><Drawing fr={fr} /></svg>
    </button>
  );
}
