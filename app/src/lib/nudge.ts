// The words on a habit's own reminder and alarm: one small, concrete first step (starting is the
// hard part), then the vote it adds to who you're becoming. Varies by day so it doesn't go stale.
import { classify } from './proofDictionary';
import { identityOf, votesOf } from './identity';
import { today } from './dates';
import type { Habit } from './types';

const START: Record<string, string[]> = {
  reading: ['Open the book. One page in and you’ll keep going.', 'Just the first page. That’s all it asks.', 'Book in hand, phone face down. Go.'],
  study: ['Books open, phone face down. Just start.', 'Ten focused minutes. Set it and begin.', 'Open the notes. The first line is the hardest.'],
  writing: ['Write one bad sentence. The good ones come after.', 'Pen down, words out. Don’t edit yet.'],
  coding: ['Open the editor. Ten minutes in, you’ll be flowing.', 'Pick the smallest thing and ship it.'],
  speaking: ['Say it out loud once. That’s the start.'],
  meditate: ['Sit down and close your eyes. Just begin.', 'Find a quiet corner. Just breathe.'],
  gym: ['Shoes on, bag packed. Getting there is the hard part.', 'Just get to the gym. Your body knows the rest.'],
  workout: ['Shoes on, bag packed. Getting there is the hard part.', 'Warm up for two minutes. Momentum does the rest.'],
  running: ['Shoes on and out the door. The rest is easy.', 'Just the first five minutes. Go.'],
  walking: ['Shoes on and out the door. The rest is easy.', 'A short walk still counts. Step out now.'],
  walkdog: ['Leash on, out the door. You’ll both feel better.'],
  cycling: ['Helmet on. The first pedal is the hardest.'],
  swimming: ['Bag packed, head to the pool. Just get in.'],
  sports: ['Get your kit on. You never regret playing.'],
  pushups: ['Get on the floor. Start with just one.', 'Drop and do the first rep. Now.'],
  squats: ['Stand up and do the first one. Now.'],
  plank: ['Elbows down. Hold it, you’ve got this.'],
  yoga: ['Roll out the mat. Just the first pose.', 'Mat out. Five minutes, that’s all.'],
  stretch: ['Stand up and reach. Two minutes.'],
  skipping: ['Grab the rope. Start with fifty.'],
  water: ['Fill a glass and drink it now. Done in ten seconds.', 'One glass, right now.'],
  healthyfood: ['Pick the good option this time. Just this meal.'],
  cooking: ['Get one pan out. The rest follows.'],
  dishes: ['Put on a song. Done before it ends.'],
  makebed: ['Sixty seconds. Pull the sheets straight.'],
  cleaning: ['Put on a song. Done before it ends.', 'Set a five-minute timer and start.'],
  music: ['Pick it up for five minutes. That’s all it asks.', 'Play one song. You’ll want to keep going.'],
  art: ['Make one mark. Then another.', 'Five minutes of sketching. Go.'],
  teeth: ['Two minutes in front of the mirror. Go.'],
  skincare: ['Two minutes in front of the mirror. Go.'],
  plants: ['Grab the watering can. They’re waiting.']
};
const ANY = ['Start with two minutes. Starting is the whole trick.', 'Do it now and it’s done for the day.', 'Just begin. You’ll be glad in ten minutes.'];

/** The first small steps for this habit, short enough for a notification: it picks another one each day */
export const stepsFor = (h: Habit) => ((c => (c && START[c]) || ANY)(classify(h.name).category)).filter(x => x.length <= 58);

export function nudgeFor(h: Habit, plan?: { small?: boolean; place?: string }) {
  if (plan?.small) return 'Just 2 minutes. It still counts.'; // the change being tried (lib/trial.ts)
  if (plan?.place) return `${plan.place[0].toUpperCase()}${plan.place.slice(1)}. That’s the plan.`;
  const cat = classify(h.name).category;
  const lines = (cat && START[cat]) || ANY;
  const d = Math.floor(Date.parse(today()) / 86400000);
  return `${lines[d % lines.length]} This is vote ${votesOf(h) + 1} for being ${identityOf(h)}.`;
}

/** 7:00 AM */
export function clockText(min: number) {
  const h = Math.floor(min / 60) % 24, m = min % 60, h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
