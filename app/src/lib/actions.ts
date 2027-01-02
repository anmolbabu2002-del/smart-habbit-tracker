// Everything that changes data goes through here, so the sounds, haptics, celebrations,
// streak and Habit Lock always stay in step.
import { getState, update, uid } from './store';
import { today, addDays, minuteOf, nowDate } from './dates';
import { stamp, unstamp } from './clock';
import { proofOf } from './proof';
import { play } from './sound';
import { haptic, isNative, native } from './native';
import { party, toast } from './celebrate';
import { tickFx } from './tickfx';
import { dayOf, settleClimb } from './climb';
import { PERFECT_START, PERFECT_WEEK, cryoUnlocked, dayDone, dayEarned, dayMark, freezesOf, habitStreak as habitStreakIn, inCryo, perfectRun, settleDays, spendCryoUnlock, stageIndex, startLog, streakOf } from './streak';
import { syncLock, habitLocked, requiredHabits } from './lock';
import { identityOf } from './identity';
import { DAILY, isRequired, isShown, normalise, sameSchedule, upcomingSchedule } from './schedule';
import { giveBeds } from './weekGarden';
import type { Color, Habit, Schedule, State } from './types';

const BRAND = ['#ff8c42', '#ffc800', '#12c79b', '#1cb0f6', '#a560e8', '#ff4b4b'];

// ── Habits ──
export const doneToday = (h: Habit, day = today()) => h.history.includes(day);
/** Habits whose Today row is on screen: the row itself says '+1 vote', so no toast for those */
export const rowsOnScreen = new Set<string>();
/** How long the row's '+1 vote' line stays after a tick */
export const VOTE_MS = 4200;
/** Days in a row this one habit was done (ending today, or yesterday if not done yet) */
export const habitStreak = (h: Habit, day = today()) => habitStreakIn(getState(), h, day).n;

/** `quiet`: the sound already played (the camera's own "looks like it!"), so just the buzz here. at: ticked then (the widget), not now */
export function completeHabit(id: string, quiet = false, at?: number) {
  const day = today();
  const h = getState().habits.find(x => x.id === id);
  if (!h || doneToday(h) || !isShown(h, day)) return; // not on today's list (e.g. a Mon/Wed/Fri habit on Tuesday)
  settleStreak(); // just after midnight: yesterday first
  update(s => {
    const x = s.habits.find(y => y.id === id)!;
    x.history.push(day);
    x.doneAt = Date.now();
    const n = nowDate(); stamp(x, day, at ? minuteOf(at, true) : n.getHours() * 60 + n.getMinutes());
  });
  // the day is one tune: each habit's sound starts a step higher, and the last one lands on top
  const need = requiredHabits(getState(), day), did = need.filter(x => doneToday(x)).length, counts = need.some(x => x.id === id);
  if (!quiet) play('habit', counts && need.length > 1 ? Math.round(((did - 1) / (need.length - 1)) * 4) : 2);
  haptic.success();
  setTimeout(() => tickFx(id, h.color, counts), quiet ? 260 : 0); // after a photo, once the camera is out of the way
  // every tick is a vote for who you're becoming: said in the habit's own row when it's on screen
  if (!inCryo(getState()) && (document.hidden || !rowsOnScreen.has(id))) toast(`+1 vote for being ${identityOf(h)}`, 'good');
  afterHabitsChanged();
}

/** A tick can be undone only right after it (a mistaken tap), never later in the day */
export const UNDO_MS = 15000;
export function undoHabit(id: string) {
  const day = today();
  const h0 = getState().habits.find(h => h.id === id);
  if (!h0?.doneAt || Date.now() - h0.doneAt > UNDO_MS) {
    play('locked');
    haptic.warning();
    toast('Done is done. Habits can only be undone right after ticking them.', 'lock');
    return;
  }
  update(s => {
    const x = s.habits.find(y => y.id === id);
    if (!x || !x.history.includes(day)) return;
    x.history = x.history.filter(d => d !== day);
    unstamp(x, day); // that tick's time goes with it
  });
  play('pop');
  haptic.tap();
  afterHabitsChanged(true);
}

/** Judge the days before this one (Cryos used, the streak lost). Call once the widget's ticks are in. */
export function settleStreak(day = today()) {
  const log = getState().streakLog;
  if (log && log.upTo >= addDays(day, -1)) return;
  update(s => settleDays(s, day));
  if (log) for (let d = addDays(log.upTo, 1); d < day; d = addDays(d, 1)) perfectWeek(d);
  syncLock();
}

/** Cryos spent on the Habit Lock screen while the app was closed: count them here too (once), in order */
export async function takeCryoUnlock() {
  if (!isNative) return;
  const r = await native<{ days?: string[] }>('UltradianHabitLock', 'takeCryo').catch(() => null);
  if (!r?.days?.length) return;
  for (const day of [...r.days].sort()) {
    settleStreak(day); // days missed before it take their Cryo first
    update(s => { if (s.climb) { settleClimb(s, day); s.climb.held = [day, dayOf(s, day)[0]]; } spendCryoUnlock(s, day); }); // Noto waits where the Cryo was spent
  }
  syncLock();
}

/** Tell the user what happened to the streak while they were away: a freeze saved it, or it ended.
 *  Never in the middle of a focus session (it waits). */
export function streakNews() {
  const s = getState(), news = s.streakLog?.news;
  if (!news || s.focus.active || document.hidden) return;
  update(d => { if (d.streakLog) delete d.streakLog.news; });
  setTimeout(() => party(news.lost
    ? { kind: 'streakLost', was: news.lost, on: news.lostOn!, frozen: news.frozen, best: getState().bestStreak }
    : { kind: 'freezeUsed', days: news.frozen, streak: streakOf(getState()), left: freezesOf(getState()) }), 600);
}

/** The last tick gets its moment too (the spark, the full bar, Noto) before the big show opens */
const DAY_DONE_MS = 1350;

// The day's party, from the last tick until it opens: undone in that moment, it never does.
let coming: { timers: number[]; celebrated: string; shown: boolean; best?: { was: number; now: number }; day: string } | null = null;
const soon = (ms: number, f: () => void) => { const t = window.setTimeout(f, ms); coming?.timers.push(t); };
function takeBack(day: string) {
  const c = coming;
  coming = null;
  if (!c || c.day !== day) return;
  c.timers.forEach(clearTimeout);
  update(d => {
    if (c.best && d.bestStreak === c.best.now) d.bestStreak = c.best.was; // a record only an undone day made
    if (!c.shown) d.celebratedDay = c.celebrated; // not celebrated yet: finishing for real still is
  });
}

/** Recompute today's "all done" state and throw the party once a day.
 *  undo: a habit was un-ticked, so an earned day can be lost. Otherwise (e.g. a habit was
 *  added after everything was done) an earned day stays earned. */
export function afterHabitsChanged(undo = false) {
  const day = today(), s = getState();
  const due = requiredHabits(s, day).length > 0; // nothing due: anything done anyway (a times-a-week habit) counts
  const perfect = s.streakLog?.days[day] !== 'skip' && dayEarned(s, day);
  // the first day ever, or everything deleted and started again: every habit was made today
  const fresh = s.habits.length > 0 && s.habits.every(h => h.createdAt === day);
  const start = (counted: boolean) => {
    const now = getState();
    const p = { kind: 'fresh' as const, who: [...new Set(now.habits.map(identityOf))], days: now.perfectDays.filter(d => d < day).length, streak: streakOf(now), counted };
    soon(DAY_DONE_MS, () => { if (coming) coming.shown = true; party(p); });
  };
  const had = s.perfectDays.includes(day);
  let evolved = false;
  if (perfect && !had) {
    const prev = streakOf(s), thaw = inCryo(s);
    update(d => { startLog(d, day); d.perfectDays.push(day); });
    const streak = streakOf(getState());
    const best = streak > s.bestStreak;
    const first = getState().celebratedDay !== day;
    coming = { timers: [], celebrated: s.celebratedDay, shown: !first, day, best: { was: s.bestStreak, now: Math.max(s.bestStreak, streak) } };
    update(d => { d.bestStreak = Math.max(d.bestStreak, streak); d.celebratedDay = day; });
    if (first && fresh) start(true);
    else if (first) {
      // the first spark is quiet: an evolution is for days kept up
      const st = stageIndex(streak), evolvedTo = st > 1 && st > stageIndex(prev) ? st : undefined;
      evolved = evolvedTo !== undefined;
      soon(DAY_DONE_MS, () => {
        if (coming) coming.shown = true;
        party({ kind: 'allDone', streak, prev, best: best && streak >= PERFECT_START, evolvedTo, due, thaw });
        const h = nowDate().getHours();
        // one thing after the streak at most: on a day with something bigger, this waits for another morning
        if (due && streak >= PERFECT_START && h >= 4 && h < 12 && !evolvedTo && !getState().perfectWeeks?.includes(day)) feat('early-bird', 'sun', 'Early bird', 'Every habit done before noon.'); // queued after the party
      });
    }
  } else if (!had && !undo && cryoUnlocked(s, day) && dayDone(s, day) && s.celebratedDay !== day) {
    // a Cryo opened the apps today: finishing still counts for each habit, the day stays a Cryo day
    update(d => { d.celebratedDay = day; });
    toast(s.streakLog?.days[day] === 'frozen' ? 'All done. Today stays a Cryo day, your streak is safe.' : 'All done. Every habit got its vote.', 'good');
  } else if (!perfect && !had && !undo && dayDone(s, day) && s.habits.some(h => h.createdAt === day && doneToday(h) && Date.now() - (h.doneAt || 0) < 2000)) {
    // done, but only with habits made today, and there's a streak: it waits for tomorrow
    if (!fresh) toast('New habits count toward your streak from tomorrow.');
    else if (s.celebratedDay !== day) { coming = { timers: [], celebrated: s.celebratedDay, shown: false, day }; update(d => { d.celebratedDay = day; }); start(false); }
  } else if (undo && !perfect && !had && !dayDone(s, day)) {
    takeBack(day);
  } else if (!perfect && had && undo) {
    takeBack(day);
    update(d => {
      d.perfectDays = d.perfectDays.filter(x => x !== day);
      d.perfectWeeks = (d.perfectWeeks || []).filter(x => x !== day);
    });
  }
  perfectWeek(day, s.celebratedDay === day || evolved); // the flame evolving on day 7 already says "a full week"
  syncLock();
}

/** Seven perfect days up to this one (or 14, 21…): kept, and celebrated once (quiet: undone and done again) */
function perfectWeek(day: string, quiet = false) {
  const s = getState(), got = s.perfectWeeks || [];
  if (got.includes(day) || dayMark(s, day) !== 'done' || perfectRun(s, day).length % PERFECT_WEEK) return;
  update(d => { d.perfectWeeks = [...got, day]; });
  if (!quiet) soon(DAY_DONE_MS + 50, () => party({ kind: 'perfectWeek', weeks: got.length + 1 })); // queued after the day's party
}

/** Another habit already has this name */
export const nameTaken = (name: string, id?: string) => { const n = name.trim().toLowerCase(); return getState().habits.some(h => h.id !== id && h.name.trim().toLowerCase() === n); };
export function takenToast(name: string) { play('locked'); haptic.warning(); toast(`You already have “${name.trim()}”`); }

/** Saves a new or edited habit. False = refused (a toast says why), so the editor stays open. */
export function saveHabit(input: { id?: string; name: string; icon: string; color: Color; schedule?: Schedule; at?: number | null; alarm?: boolean }): boolean {
  const name = input.name.trim();
  if (!name) return false;
  const was = getState().habits.find(h => h.id === input.id)?.name;
  if (was !== name && nameTaken(name, input.id)) { takenToast(name); return false; }
  if (input.id) {
    const old = getState().habits.find(h => h.id === input.id);
    if (old && old.name !== name) {
      if (habitLocked()) { lockedToast('Renaming habits'); return false; }
      // No renaming a finished habit into another one, or a photo habit into an easy tick
      if (doneToday(old)) { play('locked'); haptic.warning(); toast('It’s done for today. You can rename it tomorrow.', 'lock'); return false; }
      if (proofOf(old.name).mode === 'photo' && proofOf(name).mode !== 'photo') {
        play('locked'); haptic.warning(); toast('This is a photo habit, so that name would skip the photo. Keep a name that matches it.', 'lock'); return false;
      }
    }
    // a new schedule starts tomorrow, so it can't be used to dodge today
    // (a habit added today changes from today, so that one could dodge the lock; others can't)
    const next = input.schedule ? normalise(input.schedule) : null;
    if (old && next && !sameSchedule(next, upcomingSchedule(old)) && old.createdAt === today() && habitLocked()) { lockedToast('Changing the days of a habit added today'); return false; }
    update(s => {
      const h = s.habits.find(x => x.id === input.id);
      if (!h) return;
      if (h.color !== input.color) delete h.bed; // the garden follows its new colour
      Object.assign(h, { name, icon: input.icon, color: input.color });
      giveBeds(s);
      if (input.at !== undefined) setTime(s, h, input.at, !!input.alarm);
      if (next && !sameSchedule(next, upcomingSchedule(h))) {
        const from = h.createdAt === today() ? today() : addDays(today(), 1); // added today: nothing to dodge yet
        h.schedules = [...(h.schedules || []).filter(e => e.from < from), { from, s: next }];
      }
    });
    play('pop');
  } else {
    const sch = input.schedule ? normalise(input.schedule) : DAILY;
    update(s => { s.habits.push({ id: uid(), name, icon: input.icon, color: input.color, createdAt: today(), history: [], ...(input.at != null ? { at: input.at, alarm: !!input.alarm } : {}), ...(sch.kind === 'daily' ? {} : { schedules: [{ from: today(), s: sch }] }) }); giveBeds(s); s.hadHabits = true; });
    play('add');
    haptic.medium();
  }
  afterHabitsChanged();
  return true;
}

/** The time just chosen is the one that counts: a plan made earlier (Reflection) for today or tomorrow takes it over,
 *  else the phone would still go by the plan's old time */
function setTime(s: State, h: Habit, at: number | null, alarm: boolean) {
  if ((h.at ?? null) === at && (at == null || !!h.alarm === alarm)) return;
  if (at == null) { delete h.at; delete h.alarm; } else { h.at = at; h.alarm = alarm; }
  if (s.improve) s.improve = { ...s.improve, trials: s.improve.trials?.map(x => x.habit === h.id && !x.end && x.at != null ? { ...x, at: at ?? undefined } : x), plans: s.improve.plans.map(p => p.habit === h.id && p.day >= today() ? { ...p, at: at ?? undefined, alarm: at != null && alarm } : p) };
}

/** A habit's own time (null = none): a reminder then, or an alarm */
export function setHabitTime(id: string, at: number | null, alarm: boolean) {
  update(s => { const h = s.habits.find(x => x.id === id); if (h) setTime(s, h, at, alarm); });
  play('pop');
  afterHabitsChanged();
}

/** The habit's identity in the user's own words ('' = back to the one from its icon) */
export function setIdentity(id: string, text: string) {
  update(s => { const h = s.habits.find(x => x.id === id); if (h) h.identity = text.trim().replace(/\s+/g, ' ').slice(0, 60) || undefined; });
}

export function deleteHabit(id: string) {
  if (habitLocked()) { lockedToast('Deleting habits'); return false; }
  const day = today(), was = getState(), h = was.habits.find(x => x.id === id);
  // Today's list is set when the day starts, like a schedule change (which waits for tomorrow).
  // Deleting a habit that was due today and isn't done, in any order (first or last), means today
  // can't add to the streak: it doesn't break it either. From tomorrow the habits left are the list.
  // Not for a habit only added today (a mistake), and only with a streak to protect.
  const dodge = !!h && h.createdAt < day && isRequired(h, day) && !doneToday(h, day) && !was.perfectDays.includes(day) && streakOf(was) > 0;
  update(s => {
    // its plants stay in the garden's past weeks
    if (h && h.history.length) s.gardenPast = [...(s.gardenPast || []), { id: h.id, name: h.name, icon: h.icon, color: h.color, bed: h.bed, side: h.side, path: h.path, pathFrom: h.pathFrom, createdAt: h.createdAt, history: [...h.history], ...(h.passDays ? { passDays: [...h.passDays] } : {}), ...(h.schedules ? { schedules: h.schedules } : {}), until: day }];
    s.habits = s.habits.filter(x => x.id !== id);
    if (dodge) startLog(s, day).days[day] = 'skip';
  });
  if (dodge) toast('Deleted. Today won’t add to your streak, or break it.');
  play('whoosh');
  afterHabitsChanged();
  return true;
}

/**
 * Delete from the long-press menu or the editor. A habit with done days asks first (in
 * DeleteHabitConfirm), so a long streak is never lost by a slip of the finger.
 * Returns false only when deleting is blocked.
 */
export function requestDeleteHabit(id: string) {
  if (habitLocked()) { lockedToast('Deleting habits'); return false; }
  const h = getState().habits.find(x => x.id === id);
  if (h && h.history.length) window.dispatchEvent(new CustomEvent('ask-delete-habit', { detail: id }));
  else deleteHabit(id);
  return true;
}

export function lockedToast(what: string) {
  play('locked');
  haptic.warning();
  toast(`${what} is off until today’s habits are done`, 'lock');
}


// ── Milestones ("feats"): each celebrated once ──
export function feat(id: string, icon: string, title: string, text: string) {
  if (getState().feats.includes(id)) return;
  update(s => { s.feats.push(id); });
  setTimeout(() => party({ kind: 'feat', icon, title, text }), 400);
}

export const confettiColors = BRAND;
