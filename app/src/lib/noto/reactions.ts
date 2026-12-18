// What Noto says when it's poked, hugged, dragged or shaken. Worked out on the phone from your day
// (what's left, the streak, the hour) and where it was touched; never sent anywhere.
import type { Say } from './brain';
import type { ExpressionId, Gesture } from './face';
import { getState } from '../store';
import type { State } from '../types';
import { pendingHabits, requiredHabits } from '../lock';
import { inCryo, streakOf } from '../streak';

export type TouchKind = 'giggle' | 'flustered' | 'cross' | 'woke' | 'hug' | 'longhug' | 'dropped' | 'flung' | 'shaken' | 'double';
/** Where the finger landed on Noto: its spiral rings on top, its face, or its pages below */
export type Zone = 'head' | 'face' | 'body';

let lastLine = '';
const any = (list: string[]) => {
  const opts = list.filter(l => l !== lastLine);
  const l = (opts.length ? opts : list)[Math.floor(Math.random() * (opts.length || list.length))];
  lastLine = l;
  return l;
};
const chance = (p: number) => Math.random() < p;

/** One line for one touch, or null to just make a face. Context first, then a plain reaction. */
export function touchLine(kind: TouchKind, zone: Zone = 'body', s: State = getState(), now = new Date()): Say | null {
  const req = requiredHabits(s), left = pendingHabits(s), next = left[0]?.name.trim();
  const allDone = req.length > 0 && !left.length, streak = streakOf(s), cryo = inCryo(s);
  const h = now.getHours(), night = h >= 22 || h < 5;
  const me = (text: string, feel?: ExpressionId, gesture?: Gesture): Say => ({ text, feel, gesture });

  switch (kind) {
    case 'woke':
      return night ? me(any(['Mm? It’s so late…', 'Five more minutes…']), 'sleepy')
        : next ? me(any([`I’m up! I was dreaming about ${next}.`, 'Huh? I wasn’t sleeping! Okay, I was.']), 'surprised')
        : me(any(['Huh? I wasn’t sleeping!', 'I’m awake. Totally awake.']), 'surprised');
    case 'giggle': {
      if (night && chance(0.5)) return me(any(['Shh… it’s late.', 'Sleepy poke…']), 'sleepy');
      if (next && chance(0.3)) return me(any([`Psst. ${next} is still waiting.`, `Poke ${next} instead!`, `Tap ${next} like that and it’s done.`]), 'determined');
      if (allDone && chance(0.35)) return me(any(['Everything’s done. We can just play!', 'Day done. Poke away.']), 'joy');
      if (cryo && chance(0.35)) return me(any(['Brr! I’m still a bit frozen.', 'Careful, I’m icy today.']), 'nervous');
      if (zone === 'head') return me(any(['Hey, my spiral!', 'Not the rings!', 'My rings! Hehe.']), 'surprised');
      if (zone === 'face') return me(any(['Boop!', 'That’s my face!', 'Hey, I can see you!']), 'wink');
      return me(any(['Hehe, that tickles!', 'Hey!', 'Ticklish pages!']), 'laugh');
    }
    case 'double':
      return allDone ? me(any(['High five! Today is done!', 'Double tap for a done day!']), 'excited', 'clap')
        : me(any(['High five!', 'Double boop!']), 'joy', 'clap');
    case 'flustered':
      return next && chance(0.5) ? me(`All this tapping… ${next} would love it.`, 'embarrassed') : me(any(['Okay, okay!', 'Stop it, I’m blushing!']), 'embarrassed');
    case 'cross':
      return allDone ? me('You finished everything. Now rest that finger.', 'annoyed')
        : next ? me(any([`Poke ${next} instead. It needs it more.`, `Enough! Go do ${next}.`]), 'annoyed')
        : me(any(['Enough poking!', 'I’m a notebook, not a button!']), 'angry');
    case 'hug':
      if (cryo) return me('Warm hands. My flame needs that.', 'love');
      if (allDone) return me(any(['Proud of you. Hug!', 'A done-day hug. The best kind.']), 'love');
      if (streak >= 3 && chance(0.5)) return me(`${streak} days together. Hug!`, 'love');
      if (next) return me(any([`Hug, then ${next}. Deal?`, 'Aww. You’ve got this today.']), 'love');
      return me(any(['Aww. Hug!', 'I like you too.']), 'love');
    case 'longhug':
      return me(any(['Still hugging? Okay, I’m staying.', 'This is nice.', 'Best friend hug.']), 'love');
    case 'dropped':
      return night ? me('Not so high, I’m sleepy!', 'sleepy') : me(any(['Whee!', 'Again!', 'Put me back gently!']), 'excited');
    case 'flung':
      return next && chance(0.5) ? me(`Dizzy… but ${next} still counts.`, 'dizzy') : me(any(['Whoa. The room is spinning.', 'Which way is up?']), 'dizzy');
    case 'shaken':
      return allDone ? me('Shake all you want, today’s done!', 'dizzy') : me(any(['Earthquake!', 'My pages! My pages!']), 'dizzy');
  }
}
