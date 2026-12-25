// What a habit's own past says about today: when it's mostly done, which weekday it tends to slip, the longest streak.
// Noto's reminders use it (.github/android/NotoNudge.java). Pure counting, on the phone.
import { addDays, parseYmd, today } from './dates';
import { slipped } from './improve';
import { dayMark, streakOf } from './streak';
import type { Habit, State } from './types';

/** The time of day it's mostly ticked (minutes after midnight), -1 while that isn't known: fewer than 4 times, or all over the day */
export function usualOf(h: Habit): number {
  const t = [...(h.times ?? [])].sort((a, b) => a - b), n = t.length;
  if (n < 4) return -1;
  return t[(n * 3) >> 2] - t[n >> 2] <= 180 ? t[n >> 1] : -1; // (the middle half within three hours: a real habit of time)
}

/** Weekdays (0 = Sunday) it's missed at least half the time, and clearly more than on the others, in the last eight weeks */
export function weakDays(h: Habit, now = today()): number[] {
  const due = Array(7).fill(0), miss = Array(7).fill(0);
  for (let i = 1; i <= 56; i++) {
    const d = addDays(now, -i), w = parseYmd(d).getDay();
    if (d < h.createdAt) break;
    if (h.history.includes(d)) due[w]++; else if (slipped(h, d)) { due[w]++; miss[w]++; }
  }
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0), D = sum(due), M = sum(miss);
  return [0, 1, 2, 3, 4, 5, 6].filter(w => due[w] >= 4 && miss[w] * 2 >= due[w] && miss[w] / due[w] >= 2 * (M - miss[w]) / Math.max(1, D - due[w]));
}

/** The longest streak there has been (a day off neither adds nor breaks) */
export function bestRun(s: State, now = today()): number {
  const from = s.habits.map(h => h.createdAt).sort()[0]; if (!from) return 0;
  let best = streakOf(s, now), run = 0;
  for (let d = from, k = 0; d < now && k < 1500; d = addDays(d, 1), k++) {
    const m = dayMark(s, d, now);
    if (m === 'done') best = Math.max(best, ++run); else if (m === 'missed' || m === 'open') run = 0;
  }
  return best;
}
