// Noto's visits: now and then, when you open the app with habits still to do, Noto hops off its card,
// lands on the next habit and says one short thing about it. Kept rare and varied so it never gets old:
// at most 3 a day, a couple of hours apart, a different trip, pose and line each time.
import { clockText } from './nudge';
import { nowDate, today } from './dates';
import { scheduleOn } from './schedule';
import type { Habit } from './types';

export type Trip = 'hop' | 'flip' | 'bounce' | 'glide';
export type Pose = 'bob' | 'lean' | 'knock' | 'wiggle';
export type Mood = 'happy' | 'cheer' | 'focus';
export type Visit = { habit: Habit; title: string; mood: Mood; trip: Trip; pose: Pose };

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
type Say = { id: string; title: string; mood?: Mood };

/** Plan one visit to `h`, the next habit to do, and remember it so the next one differs */
export function planVisit(h: Habit, c: Ctx): Visit {
  const m = load();
  const name = h.name.trim(), n = name.length > 22 ? name.slice(0, 21).trimEnd() + '…' : name;
  const now = nowDate(), mins = now.getHours() * 60 + now.getMinutes(), hour = now.getHours();
  const sch = scheduleOn(h);

  // one short, clear line: what's true right now comes first, plain ones fill in
  const ctx: Say[] = [];
  if (c.left === 1) ctx.push({ id: 'last', title: `Last one! ${n}`, mood: 'cheer' }, { id: 'last2', title: `Just ${n} left!`, mood: 'cheer' });
  if (c.plan?.at != null) ctx.push({ id: 'plan', title: `${n}, like you planned` });
  else if (h.at != null && mins >= h.at) ctx.push({ id: 'late', title: `${n} was due at ${clockText(h.at)}`, mood: 'focus' });
  if (hour >= 18 && !c.lit && c.streak > 0) ctx.push({ id: 'streak', title: `${n} saves your streak`, mood: 'focus' });
  if (hour < 11) ctx.push({ id: 'morning', title: `Morning! ${n} first?` });
  if (sch.kind === 'weekly') ctx.push({ id: 'week', title: `${n} today?` });
  if (c.left > 2) ctx.push({ id: 'many', title: `Start with ${n}!` });

  const plain: Say[] = [
    { id: 'psst', title: `Psst! ${n}?` }, { id: 'next', title: `${n} next?` }, { id: 'ready', title: `Ready for ${n}?` },
    { id: 'go', title: `Let’s do ${n}!`, mood: 'cheer' }, { id: 'hi', title: `Hi! ${n} time?` }, { id: 'now', title: `${n}, right now?`, mood: 'focus' },
    { id: 'me', title: `I’ll cheer! ${n}?`, mood: 'cheer' }, { id: 'tiny', title: `Tiny step: ${n}` }, { id: 'knock', title: `Knock knock. ${n}!` }
  ];
  const unseen = (xs: Say[]) => xs.filter(x => !m.seen.includes(x.id));
  const pool = ctx.length && Math.random() < 0.65 ? (unseen(ctx).length ? unseen(ctx) : ctx) : (unseen(plain).length ? unseen(plain) : plain);
  const say = pick(pool);

  const trip = fresh<Trip>(['hop', 'flip', 'bounce', 'glide'], m.trip);
  const pose = fresh<Pose>(['bob', 'lean', 'knock', 'wiggle'], m.pose);
  save({ ...m, n: m.n + 1, last: Date.now(), seen: [say.id, ...m.seen].slice(0, 7), trip, pose });
  return { habit: h, title: say.title, mood: say.mood || 'happy', trip, pose };
}

/** What Noto says when you do it while it's standing there */
export const cheerLine = () => pick(['Yay! That’s a vote!', 'You did it!', 'Knew you would!', 'Woohoo!', 'So proud of you!']);
