// The phone settings Noto can't work without (which ones, and when they count: .github/android/NotoNeeds.java). While
// one is off, the app shows only the screen that turns it back on (components/Paused.tsx).
import { heardTwo } from './two';
import { useSyncExternalStore } from 'react';
import { isNative, native } from './native';

export type Need = 'usage' | 'overlay' | 'popups';
const PLUGIN = 'UltradianHabitLock', NONE: Need[] = [];
let needs: Need[] = NONE;
const subs = new Set<() => void>();
export const getNeeds = () => needs;
export const useNeeds = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, getNeeds);

let soon = 0;
function set(next: Need[]) {
  clearTimeout(soon);
  if (next.join() === needs.join()) return;
  needs = next.length ? next : NONE;
  subs.forEach(f => f());
}
/** Ask the phone now. An answer that doesn't come changes nothing: nobody is kept out by a hiccup */
export async function askNeeds() {
  if (!isNative) return;
  const r = await native<{ needs?: Need[]; two?: string }>(PLUGIN, 'getStatus').catch(() => null);
  heardTwo(r?.two);
  if (Array.isArray(r?.needs)) set(r.needs);
}
/** What the phone said while the app was in use: the first habit was just added, so let that moment finish first */
export function heardNeeds(list?: Need[]) {
  if (!Array.isArray(list)) return;
  if (!needs.length && list.length) { clearTimeout(soon); soon = window.setTimeout(askNeeds, 1600); } else set(list);
}

/** The phone's page for it. Notifications: Android's own question first, its page when that can't be asked any more */
export async function openNeed(id: Need | 'app') {
  if (id === 'popups') {
    const t = performance.now(), r = await native<{ display?: string }>('LocalNotifications', 'requestPermissions').catch(() => null);
    await askNeeds();
    if (!needs.includes('popups') || (r?.display !== 'granted' && performance.now() - t > 700)) return; // on now, or just asked
  }
  await native(PLUGIN, 'openNeed', { id }).catch(() => {});
}
