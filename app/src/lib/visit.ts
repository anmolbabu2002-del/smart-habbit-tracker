// Noto's visits: now and then, when you open the app with habits still to do, Noto hops off its card,
// lands on the next habit and says one short thing about it. Kept rare and varied so it never gets old:
// at most 3 a day, a couple of hours apart, a different trip, pose and line each time.
import { classify } from './proofDictionary';
import { proofOf } from './proof';
import { clockText, START, ANY } from './nudge';
import { nowDate, today } from './dates';
import { doneThisWeek, scheduleOn, weekTarget } from './schedule';
import type { Habit } from './types';

export type Trip = 'hop' | 'flip' | 'bounce' | 'glide';
export type Pose = 'bob' | 'lean' | 'knock' | 'wiggle';
export type Mood = 'happy' | 'cheer' | 'focus';
export type Visit = { habit: Habit; title: string; line: string; mood: Mood; trip: Trip; pose: Pose };

const KEY = 'notoVisit';
type Memo = { day: string; n: number; last: number; seen: string[]; trip?: Trip; pose?: Pose };
function load(): Memo {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) || 'null') as Memo | null;
    if (m) return m.day === today() ? m : { ...m, day: today(), n: 0 };
  } catch { /* fresh */ }
  return { day: today(), n: 0, last: 0, seen: [] };
}
const save = (m: Memo) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* ignore */ } };

const GAP = 2 * 60 * 60 * 1000, PER_DAY = 3;
/** Is it a good moment for a visit? Daytime only, rate-limited, and only sometimes */
export function visitDue(force = false) {
  if (force) return true;
  const m = load(), h = nowDate().getHours();
  if (h < 6 || h >= 23 || m.n >= PER_DAY || Date.now() - m.last < GAP) return false;
  return Math.random() < (m.n === 0 ? 0.8 : 0.55); // the first open of the day usually, later ones sometimes
}

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const fresh = <T,>(xs: T[], not?: T) => pick(xs.length > 1 ? xs.filter(x => x !== not) : xs);

type Ctx = { left: number; streak: number; lit: boolean; plan?: { at?: number } };
type Say = { id: string; title: string; line?: string; mood?: Mood };

/** Plan one visit to `h`, the next habit to do, and remember it so the next one differs */
export function planVisit(h: Habit, c: Ctx): Visit {
  const m = load();
  const name = h.name.trim(), n = name.length > 22 ? name.slice(0, 21).trimEnd() + '…' : name;
  const now = nowDate(), mins = now.getHours() * 60 + now.getMinutes(), hour = now.getHours();
  const cat = classify(name).category;
  const how = pick((cat && START[cat]) || ANY);
  const photo = proofOf(name).mode === 'photo';
  const sch = scheduleOn(h);

  // what's true right now comes first; plain ones fill in
  const ctx: Say[] = [];
  if (c.left === 1) ctx.push({ id: 'last', title: `Last one: ${n}`, line: 'Finish it and today is done.', mood: 'cheer' }, { id: 'last2', title: `Just ${n} left`, line: 'One more and you’re free.', mood: 'cheer' });
  if (c.plan?.at != null) ctx.push({ id: 'plan', title: `${n} at ${clockText(c.plan.at)}`, line: mins >= c.plan.at ? 'Your plan from last night. Now’s good.' : 'Your plan from last night.' });
  else if (h.at != null && mins >= h.at) ctx.push({ id: 'late', title: `${n} was at ${clockText(h.at)}`, line: 'Still time. Do it now.', mood: 'focus' });
  if (hour >= 18 && !c.lit && c.streak > 0) ctx.push({ id: 'streak', title: `${n} keeps it going`, line: `Your ${c.streak}-day streak is counting on it.`, mood: 'focus' });
  if (hour < 11) ctx.push({ id: 'morning', title: `Morning! ${n} first?`, line: 'Early wins make the day.' });
  if (sch.kind === 'weekly') ctx.push({ id: 'week', title: `${n} today?`, line: `${doneThisWeek(h)} of ${weekTarget(h)} this week so far.` });
  if (c.left > 2) ctx.push({ id: 'many', title: `${c.left} to go. Start here?`, line: `${n} first, the rest gets easier.` });

  const plain: Say[] = [
    { id: 'psst', title: `Psst! ${n}?` }, { id: 'next', title: `${n} next?` }, { id: 'ready', title: `Ready for ${n}?` },
    { id: 'go', title: `Let’s do ${n}!`, mood: 'cheer' }, { id: 'wait', title: `${n} misses you` }, { id: 'hi', title: `Hi! ${n} time?` },
    { id: 'pls', title: `Pretty please? ${n}`, mood: 'cheer' }, { id: 'me', title: `I’ll cheer! ${n}?`, mood: 'cheer' },
    { id: 'tiny', title: `Tiny step: ${n}` }, { id: 'knock', title: `Knock knock. ${n}!` }
  ];
  const unseen = (xs: Say[]) => xs.filter(x => !m.seen.includes(x.id));
  const pool = ctx.length && Math.random() < 0.65 ? (unseen(ctx).length ? unseen(ctx) : ctx) : (unseen(plain).length ? unseen(plain) : plain);
  const say = pick(pool);
  const line = say.line || (photo && Math.random() < 0.5 ? 'Do it, then snap a photo.' : how);

  const trip = fresh<Trip>(['hop', 'flip', 'bounce', 'glide'], m.trip);
  const pose = fresh<Pose>(['bob', 'lean', 'knock', 'wiggle'], m.pose);
  save({ ...m, n: m.n + 1, last: Date.now(), seen: [say.id, ...m.seen].slice(0, 7), trip, pose });
  return { habit: h, title: say.title, line, mood: say.mood || 'happy', trip, pose };
}

/** What Noto says when you do it while it's standing there */
export const cheerLine = () => pick(['Yay! That’s a vote!', 'You did it!', 'Knew you would!', 'Woohoo!', 'So proud of you!']);
