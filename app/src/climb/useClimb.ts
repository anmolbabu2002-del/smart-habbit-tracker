import { useMemo } from 'react';
import { climbToday, heightOf, metres, missedFrom, reached, type Today } from '../lib/climb';
import { addDays, today } from '../lib/dates';
import { getState, update } from '../lib/store';
import type { State } from '../lib/types';

export function useClimb(s: State): Today { const now = today(); return useMemo(() => climbToday(s, now), [s, now]); }
/** How much of today's climb was already shown */
export const seenToday = (s: State, day = today()) => { const v = s.climb?.seen; return v?.[0] === day ? v[1] : 0; };
export const sawToday = (t: Today, day = today()) => { const m = metres([t.done, t.of]), v = getState().climb?.seen; if (v?.[0] === day && v[1] === t.done && v[2] === m) return; update(d => { if (d.climb) d.climb.seen = [day, t.done, m]; }); };
/** The height that was already shown: the line grows from here. Days you never watched come along in the same one climb.
 *  (a habit added to a finished day climbs nothing again) */
export const seenHeight = (s: State, t: Today) => {
  const from = missedFrom(s, t); if (from != null) return Math.min(from, t.now);
  const v = s.climb?.seen, now = metres([t.done, t.of]); return t.start + Math.min(now, v?.[0] === t.day && v[2] != null && t.done >= v[1] ? v[2] : metres([Math.min(seenToday(s, t.day), t.done), t.of]));
};
/** What a climb from that height is for: today, yesterday, or all the days since you last looked */
export function gained(s: State, t: Today, from: number): string {
  if (from >= t.start) return `+${meters(t.now - t.start)} today`;
  const before = heightOf(s, addDays(t.day, -2)); return t.now === t.start && from >= before ? `+${meters(t.start - before)} yesterday` : `+${meters(t.now - from)} since you last looked`;
}
export const fullDay = (t: Today) => t.of > 0 && t.done >= t.of;
export const meters = (n: number) => Math.round(n).toLocaleString('en') + ' m';

/** How high you were 30 days ago (nothing to compare with until there was a climb then) */
export function monthAgo(s: State): number | null {
  const first = Object.keys(s.climb?.log || {}).sort()[0], back = addDays(today(), -30);
  return first && first <= back ? heightOf(s, back) : null;
}
/** Every peak reached and not celebrated: written down, and the highest one to celebrate */
export function takeReached(): number | null {
  const got = reached(getState()); if (!got.length) return null;
  update(d => { d.climb?.hit.push(...got.map(p => p.m)); });
  return got.at(-1)!.m;
}
