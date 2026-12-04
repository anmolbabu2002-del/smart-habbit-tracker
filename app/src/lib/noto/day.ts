// What Noto notices about your day, worked out on the phone: what it wears and how it greets
// you. This is spoken and drawn only; it is never added to the conversation, so it never goes
// to Noto's AI (lib/noto/ask.ts can't see it, and the build checks that).
import { getState } from '../store';
import type { State } from '../types';
import { requiredHabits } from '../lock';
import { streakOf } from '../streak';
import { doneToday } from '../actions';
import type { Wear } from '../../components/NotoArt';
import type { Say } from './brain';

export function notoDay(s: State = getState(), now = new Date()): { wear: Wear; hello: Say } {
  const n = (s.name || '').trim().split(/\s+/)[0];
  const req = requiredHabits(s), done = req.filter(h => doneToday(h)).length, left = req.length - done;
  const streak = streakOf(s), h = now.getHours();
  const night = h >= 22 || h < 5, allDone = req.length > 0 && left === 0;
  const wear: Wear = night ? 'nightcap' : allDone ? 'party' : streak >= 30 ? 'crown' : null;
  const name = (pre: string) => (n ? `${pre}, ${n}` : pre);
  const habits = (k: number) => `${k} habit${k === 1 ? '' : 's'}`;
  let hello: Say;
  if (night) hello = allDone ? { text: `${name('Still up')}? Everything's done. Time to rest.`, feel: 'sleepy' } : { text: `${name('It\'s late')}. Want a quick debrief before bed?`, feel: 'sleepy' };
  else if (allDone) hello = { text: `${name('You did it')}! Every habit done today. I'm so proud.`, feel: 'proud', gesture: 'clap' };
  else if (h < 12) hello = { text: `${name('Morning')}! Want to plan your day?`, feel: 'joy', gesture: 'wave' };
  else if (h < 18) hello = left ? { text: `${name('Hey')}! ${habits(left)} still to go. Stuck on something?`, feel: 'determined', gesture: 'wave' } : { text: `${name('Hey')}! What shall we do?`, feel: 'joy', gesture: 'wave' };
  else hello = left ? { text: `${name('Evening')}! ${habits(left)} left today. Plan a quick finish?`, feel: 'thinking', gesture: 'wave' } : { text: `${name('Evening')}! How did today go?`, feel: 'joy', gesture: 'wave' };
  if (streak >= 30 && !night && !allDone && Math.random() < 0.3) hello = { text: `${streak} days in a row${n ? ', ' + n : ''}. That crown is yours.`, feel: 'smug', gesture: 'flex' };
  return { wear, hello };
}
