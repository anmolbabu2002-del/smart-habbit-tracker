// Uninstall protection: Android won't uninstall Noto until it's turned off (native: .github/android/NotoGuard.java).
// Only for people who say yes, asked once they have a streak worth protecting.
import { isNative, native } from './native';
import { getState, update } from './store';
import { streakOf } from './streak';
import { shouldAskWidget } from './widget';

const PLUGIN = 'UltradianHabitLock', DAY_MS = 86400000;
export const GUARD_FROM = 3; // days of streak before it's offered
/** On, off, or null when this version of the app (or the phone) can't say */
export const guardOn = (): Promise<boolean | null> =>
  isNative ? native<{ guard?: boolean }>(PLUGIN, 'getStatus').then(r => (typeof r?.guard === 'boolean' ? r.guard : null)).catch(() => null) : Promise.resolve(null);
/** Opens Android's own question. False = the phone doesn't have it. */
export const askGuard = () => native<{ asked: boolean }>(PLUGIN, 'guardAsk').then(r => !!r?.asked).catch(() => false);
export const dropGuard = () => native(PLUGIN, 'guardOff').catch(() => {});

/** Time to offer it? At most every 10 days, never after 2 "Not now"s, and never on top of the widget's own question */
export async function shouldAskGuard() {
  const s = getState(), a = s.guardAsk || { no: 0, last: 0 };
  if (!isNative || a.no >= 2 || Date.now() - a.last < 10 * DAY_MS) return false;
  if (streakOf(s) < GUARD_FROM || Date.now() - (s.widgetAsk?.last || 0) < DAY_MS) return false;
  return (await guardOn()) === false && !(await shouldAskWidget());
}
export const markGuardAsked = (declined: boolean) =>
  update(s => { s.guardAsk = { no: (s.guardAsk?.no || 0) + (declined ? 1 : 0), last: Date.now() }; });
