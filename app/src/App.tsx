import { GuardPrompt } from './components/GuardPrompt';
import { WidgetPrompt } from './components/WidgetPrompt';
import { takeWidgetTicks, listenWidget } from './lib/widget';
import { DeleteHabitConfirm } from './components/DeleteHabitConfirm';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { TabBar, type Tab } from './components/TabBar';
import { FxLayer } from './components/FxLayer';
import { CelebrationHost } from './components/Celebration';
import { Toasts } from './components/Toasts';
import { ProofCamera } from './components/ProofCamera';
import { Today } from './screens/Today';
import { FocusSetup, FocusRun } from './screens/Focus';
import { More, type MorePage } from './screens/More';
import { Climb } from './climb/Climb';
import { ClimbHost } from './climb/ClimbHost';
import { settleClimb } from './lib/climb';
const Reflection = lazy(() => import('./screens/more/Reflection').then(m => ({ default: m.Reflection })));
const NotoTalk = lazy(() => import('./screens/more/NotoTalk').then(m => ({ default: m.NotoTalk })));
const Meditate = lazy(() => import('./screens/more/Meditate').then(m => ({ default: m.Meditate })));
const Settings = lazy(() => import('./screens/more/Settings').then(m => ({ default: m.Settings })));
import { useApp, getState, update } from './lib/store';
import { setSoundEnabled, play } from './lib/sound';
import { setHapticsEnabled } from './lib/native';
import { onBack } from './lib/back';
import { onOpenHabits, syncLock } from './lib/lock';
import { afterHabitsChanged, settleStreak, streakNews, takeCryoUnlock } from './lib/actions';
import { creditLateFocus } from './lib/focus';
import { today } from './lib/dates';
import type { Habit } from './lib/types';

export function App() {
  const s = useApp();
  const q = new URLSearchParams(location.search);
  const [tab, setTab] = useState<Tab>((['today', 'focus', 'climb', 'more'].includes(q.get('tab') || '') ? q.get('tab') as Tab : '') || (q.get('page') ? 'more' : 'today'));
  const [proving, setProving] = useState<Habit | null>(null);
  const [page, setPage] = useState<MorePage | null>((q.get('page') as MorePage) || null);
  const closePage = useCallback(() => setPage(null), []);
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const [, setDay] = useState(today());

  useEffect(() => { document.documentElement.dataset.theme = s.theme; }, [s.theme]);
  useEffect(() => { setSoundEnabled(s.sound); }, [s.sound]);
  useEffect(() => { setHapticsEnabled(s.haptics !== false); }, [s.haptics]);

  useEffect(() => {
    // Back: other tabs go to Today first
    const off = onBack(() => { if (tabRef.current !== 'today') { setTab('today'); return true; } return false; });
    // The lock screen's "Do it now" opens Today
    onOpenHabits(() => setTab('today'));
    // Something asked for a habit's photo proof (e.g. after a focus session)
    const prove = (e: Event) => { const h = getState().habits.find(x => x.id === (e as CustomEvent).detail); if (h) setProving(h); };
    window.addEventListener('ultradian:prove', prove);
    // Something asked for a page under More (e.g. Noto's "Tonight's question is ready")
    const openPage = (e: Event) => { setTab('more'); setPage((e as CustomEvent).detail as MorePage); };
    window.addEventListener('ultradian:page', openPage);
    // The small climb on Today opens Climb, an empty Climb opens Today
    const openTab = (e: Event) => { setTab((e as CustomEvent).detail as Tab); window.scrollTo({ top: 0 }); };
    window.addEventListener('ultradian:tab', openTab);
    // A new day: refresh everything and tell Habit Lock
    let last = today();
    // in order: the widget's ticks, Cryos spent on the lock screen (with the days before them), a focus session that ended meanwhile, then the other days that are over
    const settle = () => takeWidgetTicks().catch(() => {}).then(takeCryoUnlock).catch(() => {}).then(creditLateFocus).then(() => settleStreak()).then(() => { update(d => settleClimb(d)); streakNews(); });
    const tick = () => { const d = today(); if (d !== last) { last = d; setDay(d); settle().then(() => afterHabitsChanged()); } else { syncLock(); streakNews(); } };
    const iv = setInterval(tick, 30000);
    const vis = () => { if (!document.hidden) { settle().then(tick); } };
    settle();
    listenWidget();
    document.addEventListener('visibilitychange', vis);
    return () => { off(); clearInterval(iv); document.removeEventListener('visibilitychange', vis); window.removeEventListener('ultradian:prove', prove); window.removeEventListener('ultradian:page', openPage); window.removeEventListener('ultradian:tab', openTab); };
  }, []);

  const go = (t: Tab) => { if (t !== tab) { play('tap'); setTab(t); window.scrollTo({ top: 0 }); } };


  return (
    <div className="app">
      {/* the new tab shows at once and fades in (waiting for the old one to fade out felt slow) */}
      <div key={tab} className="tab-in">
        {tab === 'today' && <Today onProve={setProving} />}
        {tab === 'focus' && <FocusSetup />}
        {tab === 'climb' && <Climb />}
        {tab === 'more' && <More open={setPage} />}
      </div>
      <TabBar active={tab} onChange={go} />
      <Suspense fallback={null}><AnimatePresence>
        {page === 'journal' && <Reflection key="journal" onBack={closePage} />}
        {page === 'noto' && <NotoTalk key="noto" onBack={closePage} />}
        {page === 'meditate' && <Meditate key="meditate" onBack={closePage} />}
        {page === 'settings' && <Settings key="settings" onBack={closePage} />}
      </AnimatePresence></Suspense>
      <AnimatePresence>{proving && <ProofCamera key={proving.id} habit={proving} onClose={() => setProving(null)} />}</AnimatePresence>
      <AnimatePresence>{s.focus.active && <FocusRun key="run" a={s.focus.active} />}</AnimatePresence>
      <DeleteHabitConfirm />
      <WidgetPrompt />
      <GuardPrompt quiet={tab === 'today' && !proving && !page && !s.focus.active} />
      <Toasts />
      <ClimbHost tab={tab} busy={!!proving || !!page || !!s.focus.active} />
      <CelebrationHost />
      <FxLayer />
    </div>
  );
}
