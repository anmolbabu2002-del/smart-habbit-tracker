// "Just 2 minutes, it still counts": a way in on a hard day. When it's said is one rule, on the phone
// (.github/android/NotoDay.java, small()), so Habit Lock, the widget, the notifications and Noto's bubble on
// Today always agree. Here: which habits it makes sense for, and what the phone answered.
import { useSyncExternalStore } from 'react';
import { classify } from './proofDictionary';

// over in a moment anyway, or nothing you can do a little of from where you are
const NOT = new Set(['water', 'healthyfood', 'makebed', 'teeth', 'skincare', 'swimming', 'sports']);
const SMALL = /gratitude|grateful|pray|namaz|puja|plan|reflect|think|listen|deep breath|budget/i;

/** Can you do two minutes of it, and have it mean something? Not "No sugar", "Sleep early" or "Take vitamins" */
export function twoFits(name: string) {
  if (/\b(1|2|one|two|a)[\s-]?(min|minute|minutes|mins)\b/i.test(name)) return false; // small already
  const p = classify(name);
  if (p.category) return !NOT.has(p.category);
  if (/\b(sleep|bed|wake|early|on time|fasting|off|by \d|before \d|after \d)\b/i.test(name)) return false;
  return p.known ? SMALL.test(name) && !/^\W*(no|not|don'?t|do not|never|quit|stop|avoid|less|limit|cut|reduce|skip|without|zero)\b/i.test(name) : true;
}

let two = '';
const subs = new Set<() => void>();
/** The habit the phone asks just two minutes of right now ('' = not now) */
export function heardTwo(name?: string) {
  if (typeof name !== 'string' || name === two) return;
  two = name;
  subs.forEach(f => f());
}
export const useTwo = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => two);
