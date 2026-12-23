// What the Habit Lock screen says (Android, .github/android/HabitLockScreen.java): a short, punchy
// headline and one honest line, a different one each time. On the user's side: no guilt trips, no
// made-up numbers, and never the user's own note to self (that's private, and this is a hard moment).
// The phone fills in {app}, {who} (who the first open habit makes you), {votes} (times it was done,
// from 5 on) and {streak} (from 3 days on), and passes over a line when it doesn't have what it needs.
export const LOCK_WORDS: [string, string][] = [
  ['{app} can wait', 'Today can’t. Get your win first.'],
  ['You said you would', 'Keep the promise. It feels better than scrolling.'],
  ['Be {who}', 'That’s who you become every time you do this.'],
  ['Just two minutes', 'Start. The rest gets easier.'],
  ['{streak} days strong', 'Don’t trade that for ten minutes of {app}.'],
  ['Win the evening', 'Do this first. Then relax with nothing hanging over you.'],
  ['Tired? Go small', 'A small one still counts. Skipping doesn’t.'],
  ['Done it {votes} times', 'You know how this goes. One more.'],
  ['Hard now, proud later', 'Nobody regrets doing it.'],
  ['Future you is watching', 'Make them proud.']
];
