import { useMemo } from 'react';
import { climbToday, heightOf, metres, reached, type Today } from '../lib/climb';
import { addDays, today } from '../lib/dates';
import { getState, update } from '../lib/store';
import type { State } from '../lib/types';

export function useClimb(s: State): Today { const now = today(); return useMemo(() => climbToday(s, now), [s, now]); }
/** How much of today's climb was already shown */
export const seenToday = (s: State, day = today()) => { const v = s.climb?.seen; return v?.[0] === day ? v[1] : 0; };
export const sawToday = (done: number, day = today()) => { const v = getState().climb?.seen; if (v?.[0] === day && v[1] === done) return; update(d => { if (d.climb) d.climb.seen = [day, done]; }); };
/** The height that was already shown: the line grows from here */
export const seenHeight = (s: State, t: Today) => t.start + metres([Math.min(seenToday(s), t.done), t.of]);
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
