import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/nunito/300.css'; // the focus clock
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import '@fontsource/lora/500-italic.css'; // the quote on Today
import './styles/theme.css';
import './styles/app.css';
import './styles/climb.css';
import { App } from './App';
import { MET, Paused } from './components/Paused';
import { askNeeds, getNeeds, useNeeds } from './lib/needs';
import { restoreIfWiped, getState, update, useApp } from './lib/store';
import { migrateFromV1 } from './lib/migrate';
import { askNotifications, clearOldReminders, syncClock, syncLock } from './lib/lock';
import { backgroundDownload, needsPhoto, release, warmUp } from './lib/proof';
import { shownHabits } from './lib/lock';
import { today } from './lib/dates';
import { afterHabitsChanged } from './lib/actions';
import { startLog } from './lib/streak';
import { settleClimb } from './lib/climb';
import { giveBeds } from './lib/weekGarden';
import { dailyBackup } from './lib/backup';
import { initSystemBars } from './lib/systemBars';
import { isNative, native, tapHaptics } from './lib/native';

function serviceWorker() {
  if (!('serviceWorker' in navigator)) return;
  // The app's files are on the phone already; an old worker from the previous app isn't needed
  if (isNative) { navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {}); return; }
  if (import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

/** The app, or the one screen that's shown while a phone setting it needs is off (never over a running focus session) */
function Root() {
  const s = useApp(), off = useNeeds().length > 0, focusing = !!s.focus.active;
  const [paused, setPaused] = useState(off && !focusing);
  useEffect(() => { if (off && !focusing) setPaused(true); }, [off, focusing]);
  useEffect(() => { const v = () => { if (!document.hidden) askNeeds(); }; document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v); }, []);
  const met = !off && !paused && s.habits.length > 0;
  useEffect(() => { if (met) localStorage.setItem(MET, '1'); }, [met]);
  return paused ? <Paused onReady={() => setPaused(false)} /> : <App />;
}

async function boot() {
  initSystemBars();
  tapHaptics();
  serviceWorker();
  await restoreIfWiped(['ultradian.v2', 'journalEntries']);
  await syncClock(); // before anything reads 'today'
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncClock(); });
  migrateFromV1();
  // Habit Lock is on by default (switched on once for people who had it off)
  // remember that habits existed, so an empty list later reads as a clean slate
  { const g = getState(); if (!g.hadHabits && (g.habits.length || g.perfectDays.length || g.bestStreak > 0)) update(d => { d.hadHabits = true; }); }
  if (!getState().streakLog) update(d => { startLog(d); }); // the streak's record, before anything shows it
  if (getState().habits.some(h => !h.bed || h.side == null || h.path == null)) update(giveBeds); // each habit's colour and plants in the garden
  if (getState().climb?.v !== 2) update(d => settleClimb(d)); // every day done before there was a mountain counts too
  if (!getState().lockDefaulted) update(d => { d.lock.enabled = true; d.lockDefaulted = true; });
  document.documentElement.dataset.theme = getState().theme;
  await Promise.race([askNeeds(), new Promise(r => setTimeout(r, 1200))]); // before anything shows, so the app never flashes by
  createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>);
  // first screen drawn: Android's launch screen (the app icon) can go
  if (isNative) requestAnimationFrame(() => requestAnimationFrame(() => { native('UltradianHabitLock', 'appReady').catch(() => {}); }));
  afterHabitsChanged();
  syncLock();
  clearOldReminders();
  setTimeout(() => { if (!getNeeds().length) askNotifications(); }, 1500);
  setTimeout(dailyBackup, 8000);
  const idle = (window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback || ((f: () => void) => setTimeout(f, 4000));
  idle(() => backgroundDownload(getState().habits.map(h => h.name)));
  // a photo habit is waiting today: have the photo check ready before the camera opens
  const photoWaiting = () => shownHabits().some(h => !h.history.includes(today()) && needsPhoto(h.name));
  setTimeout(() => { if (photoWaiting()) warmUp(); }, 2500);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release(60_000); // in the background: free the memory after a minute
    else if (photoWaiting()) warmUp();
  });
}
boot();
