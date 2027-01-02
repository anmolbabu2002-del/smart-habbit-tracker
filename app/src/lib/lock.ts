// Habit Lock (Android app only): from 4 to 9 PM (the same for everyone, not changeable) until every
// habit of the day is done, the 5 social apps below (always) and any apps the user added are covered by a lock screen. During a focus session with "Lock social apps" on, they are
// locked until the timer ends. The blocking itself is native (.github/android/HabitLock*.java).
import { conquered, DAY_M, goalOf, heightOf } from './climb';
import { LOCK_SMALL, LOCK_WORDS } from './lockWords';
import { heardTwo, twoFits } from './two';
import { slipped } from './improve';
import { identityOf, votesOf } from './identity';
import { nudgeFor, stepsFor } from './nudge';
import { bestRun, usualOf, weakDays } from './patterns';
import { cryoUnlocked, dayMark, freezesOf, streakBefore, streakOf, weekDays } from './streak';
import { syncHabitArt } from './habitArt';
import { needsPhoto } from './proof';
import { livePlans, planOf, withFirst } from './improve';
import { doneThisWeek, isRequired, isShown, scheduleOn, setCoverage, upcomingSchedule, weekTarget } from './schedule';
/** "1/3" for times-a-week habits (shown on the widget), else empty */
/** A habit's time for the phone: today's (a plan made last night replaces its own time), its own
 *  time for later days ('own'), and any plans for later days ('plans', by day) */
function timesOf(s: State, h: import('./types').Habit) {
  const p = planOf(s, h.id), at = p?.at ?? h.at, t = today();
  const plans = Object.fromEntries(livePlans(s).filter(x => x.habit === h.id && x.day > t && x.at != null).map(x => [x.day, { at: x.at, alarm: !!x.alarm }]));
  for (let i = 1, d = addDays(t, 1); i <= 7; i++, d = addDays(d, 1)) { const q = planOf(s, h.id, d); if (q?.at != null && q.at !== h.at && !plans[d]) plans[d] = { at: q.at, alarm: !!q.alarm }; } // (an early start to its week, even if the app isn't opened)
  return { at: at ?? -1, alarm: at != null && (p?.at != null ? !!p.alarm : !!h.alarm), own: { at: h.at ?? -1, alarm: h.at != null && !!h.alarm }, plans };
}
const weekLabel = (h: import('./types').Habit) => { const s = scheduleOn(h); return s.kind === 'weekly' ? `${doneThisWeek(h)}/${weekTarget(h)}` : ''; };
import { native, isNative, listenNative } from './native';
import { heardNeeds, type Need } from './needs';
import { getState, update } from './store';
import { addDays, nowDate, realNow, setClockShift, today, weekOf } from './dates';
import type { State } from './types';

// Days a Cryo saved count for the schedules (a times-a-week habit's missed time): see lib/schedule.ts
setCoverage(d => getState().streakLog?.days[d] === 'frozen');

export const LOCK_FROM = 16 * 60; // 4:00 PM
export const LOCK_UNTIL = 21 * 60; // 9:00 PM
export const LOCK_APPS = [
  { name: 'Instagram', pkgs: ['com.instagram.android', 'com.instagram.lite'] },
  { name: 'YouTube', pkgs: ['com.google.android.youtube'] },
  { name: 'Facebook', pkgs: ['com.facebook.katana', 'com.facebook.lite'] },
  { name: 'Snapchat', pkgs: ['com.snapchat.android'] },
  { name: 'TikTok', pkgs: ['com.zhiliaoapp.musically', 'com.ss.android.ugc.trill', 'com.zhiliaoapp.musically.go'] }
];
const PLUGIN = 'UltradianHabitLock';

// ── Lock hours: 4–9 PM for everyone, never changeable (moving them on a bad day would undo the lock) ──
export const lockHours = () => ({ start: LOCK_FROM, end: LOCK_UNTIL });

// ── Locked apps: the 5 always, plus any the user adds ──
export const lockedAppNames = (s: State = getState()) => [...LOCK_APPS.map(a => a.name), ...(s.lock.extra || []).map(a => a.name)];
export const lockedPkgs = (s: State = getState()) => [...LOCK_APPS.flatMap(a => a.pkgs), ...(s.lock.extra || []).map(a => a.pkg)];
export type PhoneApp = { pkg: string; name: string; icon?: string };
let appsCache: Promise<PhoneApp[]> | null = null;
export const listApps = () => (appsCache ??= native<{ apps: PhoneApp[] }>(PLUGIN, 'listApps').then(r => (r.apps || []).sort((a, b) => a.name.localeCompare(b.name))).catch(() => { appsCache = null; return []; }));
/** Add an app to the lock (any time), or take one off (not while apps are locked) */
export function setExtraApp(app: { pkg: string; name: string }, on: boolean) {
  const s = getState();
  if (!on && habitLocked(s)) return false;
  update(d => { const list = (d.lock.extra || []).filter(a => a.pkg !== app.pkg); d.lock.extra = on ? [...list, { pkg: app.pkg, name: app.name }] : list; });
  syncLock();
  return true;
}

const minutesNow = () => { const d = nowDate(); return d.getHours() * 60 + d.getMinutes(); };
/** Every habit counts today, including ones added today */
export function requiredHabits(s: State = getState(), day = today()) {
  return s.habits.filter(h => isRequired(h, day));
}
/** On Today's list (a weekly habit shows until its target is met, even when not yet required) */
export const shownHabits = (s: State = getState(), day = today()) => s.habits.filter(h => isShown(h, day));
/** Today is won: every habit done, or it was already won before a new habit was added */
export const dayWon = (s: State = getState()) => s.perfectDays.includes(today()) || (requiredHabits(s).length > 0 && pendingHabits(s).length === 0);
export const pendingHabits = (s: State = getState()) => requiredHabits(s).filter(h => !h.history.includes(today()));
const label = (h: { name: string }) => h.name.trim();

/** Habits are holding the apps locked right now */
export function habitLocked(s: State = getState()) {
  const h = lockHours(), m = minutesNow();
  return isNative && s.lock.enabled && requiredHabits(s).length > 0 && m >= h.start && m < h.end && !dayWon(s) && !cryoUnlocked(s); // a Cryo opened it today
}

/** The end of a focus session that locks apps (epoch ms), or 0 */
export function focusLockUntil(s: State = getState()) {
  const a = s.focus.active;
  if (!a) return 0; // every focus session locks the phone
  const end = a.start + a.pausedMs + a.planned * 60000;
  // Pausing doesn't unlock apps: keep pushing the end back while paused (re-sent every 30 s)
  return a.pausedAt ? end + (realNow() - a.pausedAt) + 15 * 60000 : end;
}

/** The last day anything was done (nothing yet: the day before the first habit was made). Noto's ink fades from there. */
const lastTick = (s: State) => s.habits.reduce((m, h) => h.history.reduce((a, d) => d > a && d <= today() ? d : a, m), '') || (s.habits.length ? addDays(s.habits.map(h => h.createdAt).sort()[0], -1) : '');
/** When the first habit of the day is mostly ticked (minutes after midnight), -1 while that isn't known */
const usualAt = (s: State) => { const l = s.habits.map(usualOf).filter(m => m >= 0); return l.length ? Math.min(...l) : -1; };
/** Habits done this week before today, and by the same day last week (only habits that were there for both), for how Noto's reminders speak */
const pace = (s: State) => {
  const mon = weekOf(today()), was = addDays(mon, -7), until = addDays(today(), -7), hs = s.habits.filter(h => h.createdAt <= was);
  const count = (from: string, to: string) => hs.reduce((n, h) => n + h.history.filter(d => d >= from && d < to).length, 0);
  return hs.length && today() > mon ? { paceNow: count(mon, today()), paceWas: count(was, until) } : { paceNow: -1, paceWas: -1 };
};
/** An every-day habit: on how many of the last seven days it was done (-1: too new, or not every day) */
const last7 = (h: import('./types').Habit) => { const n = upcomingSchedule(h), from = addDays(today(), -7); return (n.kind === 'daily' || n.kind === 'days' && n.days.length === 7) && h.createdAt <= from ? h.history.filter(d => d >= from && d < today()).length : -1; };
/** The mountain being climbed, and how many finished days it is to its top (today's the first of them) */
const peak = (s: State) => { const m = heightOf(s, addDays(today(), -1)), p = goalOf(s, m).peak; return { peak: p.name, peakDays: Math.max(0, Math.ceil((p.m - m) / DAY_M)) }; };
/** Last night and the start: what Noto's notifications speak about when it's true (NotoDay.java) */
export const story = (s: State) => {
  const t = today(), y = addDays(t, -1), last = dayMark(s, y), ticks = [...new Set(s.habits.flatMap(h => h.history))].filter(d => d <= t).sort(), [b, a] = [ticks.at(-2), ticks.at(-1)];
  let clean = 0;
  while (clean < 400 && dayMark(s, addDays(y, -clean)) === 'done') clean++;
  return {
    lastNight: last,
    lost: last === 'missed' ? streakBefore(s, y) : 0,
    gap: a && b && a >= y ? Math.round((Date.parse(a) - Date.parse(b)) / 86400000) - 1 : 0,
    clean,
    never: !ticks.length && !s.perfectDays.length,
    born: [...s.habits, ...(s.gardenPast || [])].map(h => h.createdAt).filter(Boolean).sort()[0] || '',
    topDay: conquered(s).at(-1)?.day || ''
  };
};

let timer = 0;
export function syncLock() {
  if (!isNative) return;
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    const s = getState(), left = pendingHabits(s), a = s.focus.active;
    native<{ needs?: Need[]; two?: string }>(PLUGIN, 'update', {
      enabled: s.lock.enabled,
      lockFrom: lockHours().start,
      lockUntil: lockHours().end,
      today: today(),
      habitCount: requiredHabits(s).length,
      done: dayWon(s),
      pending: left.map(label),
      allHabits: requiredHabits(s).map(label),
      blocked: lockedPkgs(s),
      focusUntil: focusLockUntil(s),
      focusLabel: a ? a.label : '',
      focusMinutes: a ? a.planned : 0, // the lock screen's ring: how much of the session is done
      focusStrict: !!a && s.focus.wholePhone !== false,
      focusPin: !!a && s.focus.wholePhone !== false && !!s.focus.fullLock,
      focusDnd: !!s.focus.silence,
      reminders: s.remind !== false,
      weekMarks: weekDays(s).map(d => d.done ? 'd' : d.frozen ? 'c' : d.missed ? 'x' : d.isToday ? 't' : d.future ? '.' : '-').join(''), // Monday to Sunday, for the widget
      lastTick: lastTick(s), // these choose what Noto's reminders say, and the app icon
      usualAt: usualAt(s),
      best: bestRun(s), // the longest streak so far
      ...peak(s),
      ...pace(s),
      ...story(s),
      streak: streakOf(s),
      streakIfDone: streakOf({ ...s, perfectDays: s.perfectDays.includes(today()) ? s.perfectDays : [...s.perfectDays, today()] }), // for the widget, when its tick finishes the day
      cryos: freezesOf(s), // left this week; the phone judges the days after this by itself (HabitLock.days)
      cryoWeek: weekOf(today()), // the phone gives 2 new ones on Monday by itself (HabitLock.cryosLeft)
      cryoDay: cryoUnlocked(s) ? today() : '',
      lockWords: LOCK_WORDS,
      lockSmall: LOCK_SMALL,
      lockApps: lockedAppNames(s),
      focusCalls: !!s.focus.silence && !!s.focus.blockCalls,
      focusAlarms: !!s.focus.silence && !!s.focus.blockCalls && !!s.focus.blockAlarms,
      // every habit: 'show' = on today's list; 'next' = its days from tomorrow (null = any day), 'wk' = its week as tomorrow's schedule counts it, so the
      // widget can show the right list after midnight even before the app is opened
      widget: withFirst(s, s.habits).map(h => { const n = upcomingSchedule(h); return { id: h.id, name: label(h), color: h.color, photo: needsPhoto(h.name), done: h.history.includes(today()), req: isRequired(h), show: isShown(h), week: weekLabel(h), wk: n.kind === 'weekly' ? `${doneThisWeek(h)}/${weekTarget(h, addDays(today(), 1))}` : '', who: identityOf(h), votes: votesOf(h), last7: last7(h), next: n.kind === 'days' ? n.days : null, times: n.kind === 'weekly' ? n.times : 0, ...timesOf(s, h), usual: usualOf(h), tiny: twoFits(h.name), slip: slipped(h, addDays(today(), -1)), weak: weakDays(h), steps: stepsFor(h), added: h.createdAt === today(), nudge: (planOf(s, h.id)?.at ?? h.at) != null ? nudgeFor(h, planOf(s, h.id)) : '' }; })
    }).then(r => { heardNeeds(r?.needs); heardTwo(r?.two); }).catch(e => console.warn('Habit Lock: update failed', e));
    syncHabitArt(s.habits).catch(() => {});
  }, 250);
}

/** Follow the lock's trusted time (on start and whenever the app comes back) */
export async function syncClock() {
  if (!isNative) return;
  const r = await native<{ now: number; offset: number }>(PLUGIN, 'clock').catch(() => null);
  if (!r || typeof r.now !== 'number') return;
  const deviceOffset = -new Date().getTimezoneOffset();
  setClockShift(r.now - Date.now(), ((r.offset ?? deviceOffset) - deviceOffset) * 60000);
}

export type LockStatus = { usageAccess: boolean; overlay: boolean; dnd?: boolean; maker?: string; two?: string };
/** Ask again whether it's a "just 2 minutes" moment (the hour matters, not only what's ticked) */
export const askTwo = () => { if (isNative) lockStatus().then(r => heardTwo(r.two)); };
export const lockStatus = () => native<LockStatus>(PLUGIN, 'getStatus').catch((): LockStatus => ({ usageAccess: false, overlay: false, dnd: false }));
export const openUsageAccess = () => native(PLUGIN, 'openUsageAccessSettings');
export const openOverlay = () => native(PLUGIN, 'openOverlaySettings');
export const openDndAccess = () => native(PLUGIN, 'openDndSettings');

/** The lock screen's "Do it now" button opens the app on Today */
export function onOpenHabits(cb: (app?: string) => void) {
  listenNative<{ app?: string }>(PLUGIN, 'openHabits', d => cb(d?.app));
}

// Notifications from the removed reminders feature: cancel any still scheduled, once.
/** Android 13+ asks once before an app may notify (for the habit reminders) */
export function askNotifications() {
  if (!isNative || getState().remind === false || localStorage.getItem('notifAsked') === '1') return;
  localStorage.setItem('notifAsked', '1');
  native('LocalNotifications', 'requestPermissions').catch(() => {});
}

export function clearOldReminders() {
  if (!isNative || localStorage.getItem('habitRemindersCleared') === '1') return;
  const ids = Array.from({ length: 441 }, (_, i) => ({ id: 7099 + i }));
  native('LocalNotifications', 'cancel', { notifications: ids })
    .then(() => native('LocalNotifications', 'removeDeliveredNotifications', { notifications: ids }))
    .then(() => localStorage.setItem('habitRemindersCleared', '1'))
    .catch(() => {});
}
