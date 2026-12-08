// Habit Lock (Android app only): during the lock hours (4–9 PM unless changed; at least 5 hours) until every
// habit of the day is done, the 5 social apps below (always) and any apps the user added are covered by a lock screen. During a focus session with "Lock social apps" on, they are
// locked until the timer ends. The blocking itself is native (.github/android/HabitLock*.java).
import { whyAhead, whyText } from './why';
import { nudgeFor } from './nudge';
import { streakEnds, streakOf } from './streak';
import { syncHabitArt } from './habitArt';
import { needsPhoto } from './proof';
import { doneThisWeek, isRequired, isShown, scheduleOn, upcomingSchedule, weekTarget } from './schedule';
/** "1/3" for times-a-week habits (shown on the widget), else empty */
const weekLabel = (h: import('./types').Habit) => { const s = scheduleOn(h); return s.kind === 'weekly' ? `${doneThisWeek(h)}/${weekTarget(h)}` : ''; };
import { native, isNative, listenNative } from './native';
import { getState, update } from './store';
import { addDays, nowDate, setClockShift, today } from './dates';
import type { State } from './types';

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

// ── Lock hours: can be moved, never shrunk below 5 hours; changes start tomorrow ──
export const MIN_LOCK_MINUTES = 5 * 60;
export const EARLIEST_START = 6 * 60, LATEST_START = 19 * 60, LATEST_END = 24 * 60;
export function lockHours(s: State = getState(), day = today()) {
  let h = { start: LOCK_FROM, end: LOCK_UNTIL };
  for (const e of s.lock.hours || []) if (e.from <= day) h = { start: e.start, end: e.end };
  return h;
}
/** Valid hours: at least 5 hours, starting 6 AM–7 PM, ending by midnight */
export function fitHours(start: number, end: number) {
  start = Math.min(LATEST_START, Math.max(EARLIEST_START, start));
  end = Math.min(LATEST_END, Math.max(start + MIN_LOCK_MINUTES, end));
  if (end - start < MIN_LOCK_MINUTES) start = end - MIN_LOCK_MINUTES;
  return { start, end };
}
/** Save new lock hours from tomorrow. False if refused (apps are locked right now). */
export function setLockHours(start: number, end: number) {
  const s = getState();
  if (habitLocked(s)) return false;
  const h = fitHours(start, end), from = addDays(today(), 1);
  const next = lockHours(s, from);
  if (next.start === h.start && next.end === h.end) return true;
  update(d => { d.lock.hours = [...(d.lock.hours || []).filter(e => e.from < from), { from, ...h }]; });
  syncLock();
  return true;
}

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
  const h = lockHours(s), m = minutesNow();
  return isNative && s.lock.enabled && requiredHabits(s).length > 0 && m >= h.start && m < h.end && !dayWon(s);
}

/** The end of a focus session that locks apps (epoch ms), or 0 */
export function focusLockUntil(s: State = getState()) {
  const a = s.focus.active;
  if (!a) return 0; // every focus session locks the phone
  const end = a.start + a.pausedMs + a.planned * 60000;
  // Pausing doesn't unlock apps: keep pushing the end back while paused (re-sent every 30 s)
  return a.pausedAt ? end + (Date.now() - a.pausedAt) + 15 * 60000 : end;
}

let timer = 0;
export function syncLock() {
  if (!isNative) return;
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    const s = getState(), left = pendingHabits(s), a = s.focus.active;
    native(PLUGIN, 'update', {
      enabled: s.lock.enabled,
      lockFrom: lockHours(s).start,
      lockUntil: lockHours(s).end,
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
      streak: streakOf(s),
      streakIfDone: streakOf({ ...s, perfectDays: s.perfectDays.includes(today()) ? s.perfectDays : [...s.perfectDays, today()] }), // for the widget, when its tick finishes the day
      streakEnds: streakEnds(s), // so reminders know whether missing today really ends it
      lockApps: lockedAppNames(s),
      focusCalls: !!s.focus.silence && !!s.focus.blockCalls,
      focusAlarms: !!s.focus.silence && !!s.focus.blockCalls && !!s.focus.blockAlarms,
      why: whyText(),
      whyDays: JSON.stringify(whyAhead()),
      whyOff: !!s.whyOff,
      // every habit: 'show' = on today's list; 'next' = its days from tomorrow (null = any day), so the
      // widget can show the right list after midnight even before the app is opened
      widget: s.habits.map(h => { const n = upcomingSchedule(h); return { id: h.id, name: label(h), color: h.color, photo: needsPhoto(h.name), done: h.history.includes(today()), req: isRequired(h), show: isShown(h), week: weekLabel(h), next: n.kind === 'days' ? n.days : null, times: n.kind === 'weekly' ? n.times : 0, at: h.at ?? -1, alarm: h.at != null && !!h.alarm, added: h.createdAt === today(), nudge: h.at != null ? nudgeFor(h) : '' }; })
    }).catch(e => console.warn('Habit Lock: update failed', e));
    syncHabitArt(s.habits).catch(() => {});
  }, 250);
}

/** Follow the lock's trusted time (on start and whenever the app comes back) */
export async function syncClock() {
  if (!isNative) return;
  const r = await native<{ now: number; offset: number }>(PLUGIN, 'clock').catch(() => null);
  if (!r || typeof r.now !== 'number') return;
  const deviceOffset = -new Date().getTimezoneOffset();
  setClockShift((r.now - Date.now()) + ((r.offset ?? deviceOffset) - deviceOffset) * 60000);
}

export type LockStatus = { usageAccess: boolean; overlay: boolean; dnd?: boolean; maker?: string };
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
