// Noto's visits: now and then, when you open the app with habits still to do, Noto hops off its card,
// lands on the next habit, points at its button and says one short line.
//
// Kept from getting old:
// - rare: at most a few a day, hours apart, and only sometimes even then
// - it listens: visits that get ignored or shooed away come less often (and pause for a day if you keep
//   shooing Noto off); visits that end with the habit done keep coming
// - varied: a different trip, pose and line each time, lines not repeated for a while, and now and then a
//   rare surprise (Noto peeks in from the edge of the screen)
// - and it can be turned off in Noto's settings
import { clockText } from './nudge';
import { addDays, nowDate, today } from './dates';
import { scheduleOn } from './schedule';
import type { Habit } from './types';

export type Trip = 'hop' | 'flip' | 'bounce' | 'glide' | 'peek';
export type Pose = 'bob' | 'lean' | 'knock' | 'wiggle';
export type Mood = 'happy' | 'cheer' | 'focus';
/** `lines`: the line it'd like to say first, then shorter ones; the screen picks the first that fits */
export type Visit = { habit: Habit; lines: string[]; mood: Mood; trip: Trip; pose: Pose };
export type Outcome = 'done' | 'shooed' | 'ignored';

const KEY = 'notoVisit', OFF = 'notoVisitsOff';
type Memo = {
  day: string; n: number; last: number; seen: string[]; trip?: Trip; pose?: Pose;
  total?: number; ignored?: number; shooed?: number; restUntil?: string;
};
function load(): Memo {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) || 'null') as Memo | null;
    if (m) return m.day === today() ? m : { ...m, day: today(), n: 0 };
  } catch { /* fresh */ }
  return { day: today(), n: 0, last: 0, seen: [] };
}
const save = (m: Memo) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* ignore */ } };

export const visitsOn = () => localStorage.getItem(OFF) !== '1';
export const setVisitsOn = (on: boolean) => { try { on ? localStorage.removeItem(OFF) : localStorage.setItem(OFF, '1'); } catch { /* ignore */ } };

const HOUR = 60 * 60 * 1000;
/** Is it a good moment for a visit? Daytime only, rare, and less often when they don't help */
export function visitDue(force = false) {
  if (force) return true;
  if (!visitsOn()) return false;
  const m = load(), h = nowDate().getHours();
  if (h < 6 || h >= 23 || (m.restUntil && today() < m.restUntil)) return false;
  const cold = (m.ignored || 0) >= 3; // the last few were ignored: once a day at most, and less likely
  const perDay = cold ? 1 : 2;
  if (m.n >= perDay || Date.now() - m.last < (cold ? 6 : 3) * HOUR) return false;
  return Math.random() < (cold ? 0.35 : m.n === 0 ? 0.75 : 0.45);
}

/** How the last visit went, so the next ones adapt */
export function visitEnded(how: Outcome) {
  const m = load();
  if (how === 'done') { m.ignored = 0; m.shooed = 0; }
  else if (how === 'ignored') m.ignored = (m.ignored || 0) + 1;
  else {
    m.shooed = (m.shooed || 0) + 1;
    if (m.shooed >= 2) { m.restUntil = addDays(today(), 2); m.shooed = 0; } // shooed off twice in a row: a day off
  }
  save(m);
}

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const fresh = <T,>(xs: T[], not?: T) => pick(xs.length > 1 ? xs.filter(x => x !== not) : xs);

type Ctx = { left: number; streak: number; lit: boolean; plan?: { at?: number } };
type Say = { id: string; say: (n: string) => string; mood?: Mood };

/** Plan one visit to `h`, the next habit to do, and remember it so the next one differs */
export function planVisit(h: Habit, c: Ctx): Visit {
  const m = load();
  const name = h.name.trim();
  const now = nowDate(), mins = now.getHours() * 60 + now.getMinutes(), hour = now.getHours();
  const sch = scheduleOn(h);

  // one short, clear line: what's true right now comes first, plain ones fill in
  const ctx: Say[] = [];
  if (c.left === 1) ctx.push({ id: 'last', say: n => `Last one! ${n}`, mood: 'cheer' }, { id: 'last2', say: n => `Just ${n} left!`, mood: 'cheer' });
  if (c.plan?.at != null) ctx.push({ id: 'plan', say: n => `${n}, like you planned` });
  else if (h.at != null && mins >= h.at) ctx.push({ id: 'late', say: n => `${n} was due at ${clockText(h.at as number)}`, mood: 'focus' });
  if (hour >= 18 && !c.lit && c.streak > 0) ctx.push({ id: 'streak', say: n => `${n} saves your streak`, mood: 'focus' });
  if (hour < 11) ctx.push({ id: 'morning', say: n => `Morning! ${n} first?` });
  if (sch.kind === 'weekly') ctx.push({ id: 'week', say: n => `${n} today?` });
  if (c.left > 2) ctx.push({ id: 'many', say: n => `Start with ${n}!` });

  const plain: Say[] = [
    { id: 'psst', say: n => `Psst! ${n}?` }, { id: 'next', say: n => `${n} next?` }, { id: 'ready', say: n => `Ready for ${n}?` },
    { id: 'go', say: n => `Let’s do ${n}!`, mood: 'cheer' }, { id: 'hi', say: n => `Hi! ${n} time?` }, { id: 'now', say: n => `${n}, right now?`, mood: 'focus' },
    { id: 'me', say: n => `I’ll cheer! ${n}?`, mood: 'cheer' }, { id: 'tiny', say: n => `Tiny step: ${n}` }, { id: 'knock', say: n => `Knock knock. ${n}!` }
  ];
  const unseen = (xs: Say[]) => xs.filter(x => !m.seen.includes(x.id));
  const pool = ctx.length && Math.random() < 0.65 ? (unseen(ctx).length ? unseen(ctx) : ctx) : (unseen(plain).length ? unseen(plain) : plain);
  const say = pick(pool);

  const total = (m.total || 0) + 1;
  // about one visit in eight is the rare one: Noto peeks in from the edge of the screen instead
  const trip = total > 3 && Math.random() < 0.13 && m.trip !== 'peek' ? 'peek' : fresh<Trip>(['hop', 'flip', 'bounce', 'glide'], m.trip);
  const pose = fresh<Pose>(['bob', 'lean', 'knock', 'wiggle'], m.pose);
  save({ ...m, n: m.n + 1, last: Date.now(), total, seen: [say.id, ...m.seen].slice(0, 7), trip, pose });
  return { habit: h, lines: [say.say(name), `${name}?`], mood: say.mood || 'happy', trip, pose };
}
