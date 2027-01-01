// What the days say, for the 1% page (lib/trial.ts): done or missed, and the answers to what got in the way.
import { slipped, type Why } from './improve';
import type { Habit } from './types';

/** Done and missed on a day (a day it wasn't due and wasn't done is neither) */
type Mark = 1 | 0 | null;
export const markOf = (h: Habit, d: string): Mark => d < h.createdAt ? null : h.history.includes(d) && !(h.passDays || []).includes(d) ? 1 : slipped(h, d) ? 0 : null;

/** What can get in the way of a habit */
export const WHYS: { id: Why; label: string }[] = [
  { id: 'tired', label: 'Too tired' },
  { id: 'time', label: 'No time' },
  { id: 'forgot', label: 'Forgot' },
  { id: 'phone', label: 'My phone' },
  { id: 'mood', label: 'No mood' },
  { id: 'life', label: 'Life happened' }
];
