// How Noto says a line on Today: when each word comes, and the mouth shapes that go with it. Long words take longer, and a
// comma or a full stop is a breath, so it sounds (looks) like talking. Pure: the same line is always said the same way.
import { visemesFor, type Viseme } from './face';

export type Track = { at: number; v: Viseme }[];
export type Pace = { a: number[]; b: number[]; end: number; track: Track; beats: number[]; ask: number; cry: number }; // ms; beats: the title's words; ask/cry: where a "?" or "!" is said (-1: none)

const DIGIT = ['o', 'wa', 'u', 'i', 'o', 'ai', 'i', 'e', 'e', 'ai'];
const sounds = (w: string) => w.toLowerCase().replace(/\d/g, d => DIGIT[+d]).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^\x00-\x7f]/g, c => (/\p{L}/u.test(c) ? 'aeo'[c.charCodeAt(0) % 3] : '')); // other scripts: lips that move, letter by letter

/** The word's mouth shapes: the vowels and the closed lips matter, the rest only if there's time */
function shapes(word: string, ms: number): Viseme[] {
  const all = visemesFor(sounds(word)).map(x => x.v).filter((v, i, l) => v !== 'rest' && v !== l[i - 1]), room = Math.max(1, Math.round(ms / 75));
  let out = all.length > room ? all.filter(v => v !== 'mid') : all;
  if (out.length > room) out = Array.from({ length: room }, (_, i) => out[Math.floor((i * out.length) / room)]);
  return out.length ? out : all.slice(0, 1);
}

export function paceOf(title: string[], line: string[], from: number, speed = 1): Pace {
  const track: Track = [], beats: number[] = []; let t = from, ask = -1, cry = -1;
  const say = (list: string[], base: number, per: number, most: number) => {
    const ms = list.map(w => base + per * Math.min(12, w.length)), rest = list.map((w, i) => (i === list.length - 1 ? 0 : /[.!?]$/.test(w) ? 230 : /[,;:]$/.test(w) ? 130 : 0));
    const sum = [...ms, ...rest].reduce((a, b) => a + b, 0), k = speed * Math.min(1, most / Math.max(1, sum));
    return list.map((w, i) => {
      const at = t, d = ms[i] * k, v = shapes(w, d);
      v.forEach((x, j) => track.push({ at: at + (j * d * 0.92) / v.length, v: x }));
      if (/\?$/.test(w)) ask = at; if (/!$/.test(w)) cry = at;
      t += d; if (rest[i] || i === list.length - 1) track.push({ at: t, v: 'rest' }); t += rest[i] * k;
      return at;
    });
  };
  const a = say(title, 120, 24, 1700); beats.push(...a);
  if (line.length) t += 380 * speed;
  const b = say(line, 85, 19, 2900);
  return { a, b, end: t, track, beats, ask, cry };
}
