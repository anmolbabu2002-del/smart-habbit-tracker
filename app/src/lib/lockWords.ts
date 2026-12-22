// What the Habit Lock screen says (Android, .github/android/HabitLockScreen.java): a short headline
// and one honest reason why the app waits, a different one each time. Warm and on the user's side:
// no guilt trips, no made-up numbers. The phone fills in {app}, {who} (who the first open habit makes
// you), {votes} (times it was done, from 5 on) and {streak} (from 3 days on), and passes over a line
// when it doesn't have what the line needs.
import type { State } from './types';

const WORDS: [string, string][] = [
  ['A promise to yourself', 'You said this matters. Every time you keep your word, trusting yourself gets easier.'],
  ['Evenings disappear fast', 'That’s why {app} is closed. Do this first, and the rest of the night is really yours.'],
  ['Who are you becoming?', 'Every time you do this, you prove you’re {who}. Today is still waiting for its proof.'],
  ['You’ve done this {votes} times', 'So you know you can. Starting is the only hard part, and {app} makes it harder.'],
  ['Think about tonight', 'In bed, you’ll be glad you did this. You won’t remember what you scrolled past.'],
  ['{streak} days in a row', 'You built that one evening at a time. It’s worth more than ten minutes of {app}.'],
  ['Just start for two minutes', 'You don’t have to feel ready. {app} is closed so that starting is the easy choice.'],
  ['Tired? Do a small one', 'A small one still counts. Habits don’t break on hard days, they break on skipped ones.'],
  ['{app} can wait', 'It will still be there later. Today won’t. Finish this first, then open it without the guilt.'],
  ['One year from now', 'You’ll be made of evenings like this one. Give this one to something you care about.']
];

/** The lines, with the user's own note to self (if they wrote one) coming back every few times */
export function lockWords(s: State): [string, string][] {
  const own = s.whyOff ? '' : (s.why || '').trim();
  if (!own) return WORDS;
  const mine: [string, string] = ['You wrote this to yourself', `“${own}”`];
  return WORDS.flatMap((w, i) => (i % 3 === 0 ? [mine, w] : [w]));
}
