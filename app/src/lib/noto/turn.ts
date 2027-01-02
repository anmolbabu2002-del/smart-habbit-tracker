// Which time it is that Noto greets you: it goes up each time the app is opened. The way the bubble comes in (NotoSays) and
// what Noto does (NotoSeat) go round with it, and what he says is always the line you haven't heard for the longest
// (lib/bubble.ts). Kept on the phone.
import { today } from '../dates';
type T = { n: number; day: string; k: number; seen: string[] };
const KEY = 'notoTurn', KEEP = 80;
const read = (): T => { try { const t = JSON.parse(localStorage.getItem(KEY) || ''); if (typeof t.n === 'number' && Array.isArray(t.seen)) return t; } catch { /* first time */ } return { n: 0, day: '', k: 0, seen: [] }; };
const write = (t: T) => { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* full */ } };
let now: T | undefined;
/** A line without its numbers: "3 habits to go" and "2 habits to go" are the same thing said */
export const gistOf = (title = '', line = '') => `${title}|${line}`.replace(/\d+ habits?/g, '# habit').replace(/\d+/g, '#');
/** The app was opened (again) */
export function nextTurn() {
  const t = read(), day = today(); now = { n: t.n + 1, day, k: t.day === day ? t.k + 1 : 1, seen: t.seen }; write(now);
  return now;
}
/** n: openings so far; k: openings today (1: the first); seen: what was said before this opening, the latest last */
export const turn = () => now || nextTurn();
/** It was said. Counts from the next opening on, so the bubble doesn't change while you look at it */
export function heard(gist: string) { const t = read(); write({ ...t, seen: [...t.seen.filter(x => x !== gist), gist].slice(-KEEP) }); }
/** Goes round a list without falling in step with the day (six openings a day would meet the same one at the same hour) */
export const round = (len: number, n = turn().n) => (n + Math.floor(n / len)) % len;
