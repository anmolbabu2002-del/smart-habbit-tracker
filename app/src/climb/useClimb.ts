import { useMemo } from 'react';
import { climbToday, heightOf, nextPeak, pastDays, PEAKS, reached, worldAt, DAY_M, type Today } from '../lib/climb';
import { addDays, today } from '../lib/dates';
import { getState, update } from '../lib/store';
import type { State } from '../lib/types';

/** The picture's data: today, and a few days before it */
export function useClimb(s: State) { const now = today(); return useMemo(() => ({ t: climbToday(s, now), past: pastDays(s, 4, now) }), [s, now]); }
/** How much of today's climb was already shown */
export const seenToday = (s: State, day = today()) => { const v = s.climb?.seen; return v?.[0] === day ? v[1] : 0; };
export const sawToday = (done: number, day = today()) => { const v = getState().climb?.seen; if (v?.[0] === day && v[1] === done) return; update(d => { if (d.climb) d.climb.seen = [day, done]; }); };
/** Where Noto starts from: what was already shown, but never more than three ledges back (a long catch-up gets boring) */
export const startAt = (saw: number, parts: number) => Math.max(Math.min(saw, parts), parts - 3);
export const fullDay = (t: Today) => t.of > 0 && t.done >= t.of;
export const meters = (n: number) => Math.round(n).toLocaleString('en') + ' m';

/** Higher than you were 30 days ago (nothing to compare with until there was a climb then) */
export function thirtyDays(s: State): number | null {
  const now = today(), first = Object.keys(s.climb?.log || {}).sort()[0], back = addDays(now, -30);
  return first && first <= back ? heightOf(s, now) - heightOf(s, back) : null;
}
/** The next place, said the way that makes you want tomorrow */
export function ahead(m: number): string {
  const p = nextPeak(m); if (!p) return 'Nobody has climbed higher.';
  const d = Math.ceil((p.m - m) / DAY_M);
  return d <= 1 ? `${p.name} is one good day away.` : d <= 7 ? `${p.name} is ${d} good days away.` : `Next: ${p.name}, ${meters(p.m)}.`;
}
/** Everything reached and not celebrated: written down, and the highest one to celebrate */
export function takeReached(): { m: number; world?: number } | null {
  const got = reached(getState()); if (!got.length) return null;
  update(d => { d.climb?.hit.push(...got.map(p => p.m)); });
  const m = got.at(-1)!.m, before = PEAKS.filter(p => p.m < got[0].m).at(-1)?.m ?? 0, w = worldAt(m);
  return { m, world: w > worldAt(before) ? w : undefined };
}
