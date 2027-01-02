// What time of day a habit was ticked, by day. Every way of ticking goes through stamp(): the app, the widget, a focus
// session. Everything that says something about times (lib/insight.ts, lib/patterns.ts) reads it here.
import type { Habit } from './types';

const KEEP = 90;
export function stamp(h: Habit, day: string, min: number) {
  h.times = [...(h.times || []), min].slice(-30);
  h.clock = { ...Object.fromEntries(Object.entries(h.clock || {}).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-KEEP)), [day]: min };
}
export function unstamp(h: Habit, day: string) {
  h.times = (h.times || []).slice(0, -1);
  if (h.clock) { const { [day]: _, ...rest } = h.clock; h.clock = rest; }
}
/** day → minutes after midnight. Ticks from before the days were kept too are only used when every one of the last ones had a time */
export function clockOf(h: Habit): Record<string, number> {
  const c = h.clock || {}, t = h.times || [], days = h.history.slice(-t.length), all = h.history.length;
  if (!t.length || Object.keys(c).length >= t.length || (t.length < 30 && all !== t.length)) return c;
  const old = Object.fromEntries(days.map((d, i) => [d, t[i]]));
  return Object.entries(c).every(([d, m]) => old[d] === undefined || old[d] === m) ? { ...old, ...c } : c;
}
