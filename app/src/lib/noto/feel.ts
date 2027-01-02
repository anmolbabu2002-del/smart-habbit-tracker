// What Noto feels on Today's card, from what's going on (lib/bubble.ts picks it with the words). Each feeling is how he sits,
// what changes while he talks, and a few small things he does now and then. Calm: a pose, a short move, still again. Kind in
// every one of them: never cross, never crying at you.
import type { Face, Fx } from './face';
import { at, hop } from './act';

export type Feel = 'welcome' | 'fresh' | 'gentle' | 'curious' | 'noticed' | 'eager' | 'relaxed' | 'proud' | 'focused' | 'alert' | 'aside' | 'morning' | 'pleased' | 'sleepy' | 'cold' | 'keen' | 'cheer';
type F = Partial<Face> & { wink?: number };
export type Move = { ms: number; f: (t: number) => F; fx?: Fx[] }; // t in seconds
const m = (ms: number, f: (t: number) => F): Move => ({ ms, f });

const habits = m(1900, t => (t < 1 ? { gazeY: 1, gazeX: 0.1, tilt: 3, browY: 0.2 } : { gazeX: 0, gazeY: 0, browY: 0.7 })); // looks down at the habits, then at you
const words = m(1300, () => ({ gazeX: 1, tilt: 4 }));
const around = m(2200, t => ({ gazeX: t < 0.8 ? -1 : t < 1.6 ? 1 : 0, gazeY: -0.3, browY: 0.5 }));
const nod = m(900, t => ({ squash: 0.07 * Math.max(0, Math.sin(t * 14)) * (t < 0.9 ? 1 : 0), browY: 0.5, mouthSmile: 0.9 }));
const hopUp = m(1000, t => ({ lift: hop(t, 0.16, 9, 0.4), squash: at(t, [[0, 0], [0.14, 0.12], [0.3, -0.06], [0.58, 0.1], [0.78, 0]]), armL: 60, armR: 60, mouthSmile: 1 }));
const wave = m(1700, t => ({ armR: 138 + Math.sin(t * 13) * 20, tilt: -4, mouthSmile: 1, browY: 0.5 }));
const pump = m(1200, t => ({ armR: at(t, [[0, 20], [0.3, 158], [0.5, 118], [0.68, 158], [1, 150]]), squash: at(t, [[0, 0], [0.3, -0.05], [0.5, 0.05], [0.68, -0.05], [0.9, 0]]), browAngle: 0.4, mouthSmile: 0.9 }));
const stretch = m(2000, t => (t < 1.35 ? { armL: 165, armR: 165, eyeOpen: 0, eyeHappy: 1, squash: -0.09, browY: 0.5, mouthSmile: 0.8 } : { eyeOpen: 1.1, squash: 0.03, browY: 0.6 }));
const sigh = m(1900, t => (t < 0.9 ? { squash: -0.05, browY: 0.5 } : { squash: 0.05, eyeOpen: 0, mouthSmile: 0.8 }));
const hum = m(2800, t => ({ eyeOpen: 0, eyeHappy: 1, tilt: Math.sin(t * 4.5) * 6, mouthSmile: 0.9 }));
const yawn = m(2300, t => (t < 1.5 ? { eyeOpen: 0, eyeHappy: -0.6, mouthOpen: 0.95, mouthRound: 1, mouthWide: 1.1, squash: -0.07, armL: 70, tilt: -3 } : { lidTop: 0.3 }));
const winks = m(900, t => ({ wink: t < 0.5 ? 1 : 0, tilt: -6, mouthSmile: 1 }));
const shiver = m(1100, t => ({ tilt: Math.sin(t * 46) * 2.2, squash: 0.05, eyeOpen: 0, eyeHappy: 2 }));
const peek = m(1500, () => ({ eyeOpen: 1, browY: 0.5, gazeX: 0 }));
const lean = m(1500, () => ({ tilt: 8, eyeOpen: 1.2, browY: 0.7 }));

const look = m(900, t => ({ gazeX: t < 0.4 ? 1 : 0, eyeOpen: 1.15, browY: 0.7 }));
const turnRound = m(1500, t => ({ spin: t < 0.25 ? 1 : t < 1.1 ? -1 : 1, lift: hop(t, 0, 7, 0.34) + hop(t, 0.95, 7, 0.34) }));
const sing = { ...m(3200, t => ({ eyeOpen: 0, eyeHappy: 1, tilt: Math.sin(t * 5) * 8, lift: Math.abs(Math.sin(t * 5)) * 3, mouthRound: 0.8, mouthOpen: 0.35 + 0.15 * Math.sin(t * 10), armL: 40, armR: 40 })), fx: ['music'] as Fx[] };
const dozes = { ...m(3600, t => ({ eyeOpen: 0, eyeHappy: -1, tilt: at(t, [[0, 4], [2.4, 13], [2.6, 0]]), mouthOpen: 0.15, mouthRound: 0.7, browY: t > 2.5 ? 1 : 0, ...(t > 2.5 ? { eyeOpen: 1.2, mouthRound: 0 } : {}) })), fx: ['zzz'] as Fx[] };
const count = m(2400, t => ({ gazeX: at(t, [[0, -0.8], [0.5, -0.8], [0.7, 0], [1.1, 0], [1.3, 0.8], [1.8, 0.8]]), gazeY: 1, squash: 0.03 * Math.max(0, Math.sin(t * 10)), armR: 70 }));
/** Once in a while, something you haven't seen in days. Only in a good mood */
export const RARE: Partial<Record<Feel, Move[]>> = { keen: [turnRound, count, sing], morning: [turnRound, sing], proud: [turnRound, sing], relaxed: [sing, turnRound], pleased: [sing, turnRound], welcome: [turnRound, sing], fresh: [count, sing], eager: [count, turnRound], sleepy: [dozes], focused: [count], curious: [turnRound] };
/** How he begins to speak, when his mood has no way of its own or it was used last time */
export const STARTS: Partial<Record<Feel, Move[]>> = { keen: [look, wave, hopUp, nod], morning: [stretch, wave, hopUp], proud: [hopUp, pump, wave], welcome: [wave, hopUp], relaxed: [stretch, sigh, look], focused: [look, pump, nod], alert: [look, lean], aside: [around, look], pleased: [winks, wave, hopUp], sleepy: [yawn, look, sigh], cold: [shiver, look], noticed: [look, hopUp, lean], curious: [lean, look], eager: [pump, hopUp, look], gentle: [look, nod], fresh: [nod, wave, look] };

/** sit: how he rests. talk: on top of it while he speaks. now: one of these, now and then */
export const FEELS: Record<Feel, { sit: F; talk?: F; now: Move[] }> = {
  welcome: { sit: { mouthSmile: 0.9, browY: 0.4 }, now: [wave, habits, hopUp] },
  fresh: { sit: { mouthSmile: 0.65, browY: 0.2 }, now: [nod, habits, sigh] },
  gentle: { sit: { browAngle: -0.35, browY: 0.3, mouthSmile: 0.6, tilt: 4 }, talk: { armR: 62 }, now: [nod, habits, sigh] },
  curious: { sit: { browAsym: 0.7, eyeOpen: 1.1, tilt: 4, mouthSmile: 0.6 }, talk: { armR: 45 }, now: [words, lean, nod] },
  noticed: { sit: { browAsym: 0.8, gazeX: 0.5, mouthSmile: 0.75 }, talk: { armR: 155, gazeX: 0, browY: 0.5 }, now: [words, hopUp, lean] },
  eager: { sit: { mouthSmile: 0.85, browY: 0.3 }, talk: { armR: 50 }, now: [pump, words, nod] },
  relaxed: { sit: { lidBottom: 0.15, browY: 0.35, mouthSmile: 0.85, armL: -30, armR: -30 }, talk: { lidBottom: 0, armR: 30, armL: 14 }, now: [hum, sigh, stretch] },
  proud: { sit: { eyeOpen: 0, eyeHappy: 1, mouthSmile: 0.95, mouthWide: 1.1, browY: 0.4, armL: -30, armR: -30 }, talk: { eyeOpen: 1, armL: 50, armR: 50 }, now: [peek, hum, hopUp] },
  focused: { sit: { browAngle: 0.35, browY: 0.05, mouthSmile: 0.7, armL: -25, armR: -25 }, talk: { armR: 40, armL: 20, browY: 0.2 }, now: [habits, nod, pump] },
  alert: { sit: { eyeOpen: 1.14, browY: 0.5, browAngle: -0.35, mouthSmile: 0.35 }, talk: { armL: 45, armR: 45 }, now: [around, habits, lean] },
  aside: { sit: { browAsym: 0.8, mouthSmile: 0.35, mouthSide: 0.3, tilt: -3 }, talk: { armR: 55, mouthSide: 0 }, now: [around, habits, sigh] },
  morning: { sit: { mouthSmile: 0.8, browY: 0.3 }, now: [stretch, habits, hopUp] },
  pleased: { sit: { mouthSmile: 0.95, browY: 0.3 }, talk: { armR: 40 }, now: [winks, nod, hum] },
  sleepy: { sit: { lidTop: 0.2, lidAngle: -0.6, browAngle: -0.35, browY: 0.5, mouthSmile: 0.6, tilt: 4, armL: 6, armR: 6 }, talk: { lidTop: 0.14, armR: 30 }, now: [yawn, habits, sigh] },
  cold: { sit: { browAngle: -0.4, browY: 0.2, mouthSmile: 0.3, armL: -60, armR: -60 }, talk: { armR: 30 }, now: [shiver, habits, nod] },
  keen: { sit: { mouthSmile: 0.7, browY: 0.15 }, talk: { armR: 40 }, now: [habits, nod, words, hopUp] },
  cheer: { sit: { eyeOpen: 0, eyeHappy: 1, mouthOpen: 0.6, mouthSmile: 1, mouthWide: 1.15, tongue: 0.6, armL: 150, armR: 150 }, now: [] }
};
