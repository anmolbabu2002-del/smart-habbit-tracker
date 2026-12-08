import { useEffect, useRef, useState } from 'react';
import { LockSimple, Plus, ArrowRight, CaretDown } from '@phosphor-icons/react';
import { Mascot } from '../components/Mascot';
import { HabitRow } from '../components/Rows';
import { StreakFlame } from '../components/StreakFlame';
import { CryoFlame } from '../components/Cryo';
import { EmptyHabits } from '../components/EmptyHabits';
import { WhyLine } from '../components/Why';
import { HabitCalendar } from '../components/HabitCalendar';
import { HabitEditor } from '../components/HabitEditor';
import { StreakSheet } from '../components/StreakSheet';
import { useApp } from '../lib/store';
import { doneToday } from '../lib/actions';
import { requiredHabits, pendingHabits, shownHabits, lockHours, lockedAppNames, lockStatus, openUsageAccess, openOverlay, type LockStatus } from '../lib/lock';
import { isNative } from '../lib/native';
import { inCryo, litToday, perfectOf, stageIndex, streakOf, stageProgress } from '../lib/streak';
import { nowDate, today } from '../lib/dates';
import { isRequired } from '../lib/schedule';
import { journal, openReflection, reflectedToday } from '../lib/reflect';
import { play } from '../lib/sound';
import { readUsage, type Usage } from '../lib/usage';
import { bubbleFor } from '../lib/bubble';
import type { Habit } from '../lib/types';

export function Today({ onProve }: { onProve: (h: Habit) => void }) {
  const s = useApp();
  const entries = journal.use();
  const [editHabit, setEditHabit] = useState<Habit | null | undefined>(undefined); // undefined = closed, null = new
  const [streakOpen, setStreakOpen] = useState(false);
  const [calHabit, setCalHabit] = useState<Habit | null>(null);

  const day = today();
  const required = requiredHabits(s);
  const done = required.filter(h => doneToday(h)).length;
  // the character jumps and cheers each time one more habit gets done
  const [joy, setJoy] = useState(0);
  const lastDone = useRef(done);
  useEffect(() => {
    if (done > lastDone.current) { setJoy(j => j + 1); const t = setTimeout(() => setJoy(0), 1600); lastDone.current = done; return () => clearTimeout(t); }
    lastDone.current = done;
  }, [done]);
  const left = required.length - done;
  const allDone = required.length > 0 && (left === 0 || s.perfectDays.includes(day));
  const streak = streakOf(s);
  // the flame is grey until today counts, then it lights up
  const lit = litToday(s);
  // frozen after a missed day: every habit finished cracks the ice, the last one breaks it
  const cryo = inCryo(s), cracks = required.length ? done / required.length : 0;
  const gold = perfectOf(s).gold;
  const wasLit = useRef(lit);
  const [ignite, setIgnite] = useState(false);
  useEffect(() => { if (lit && !wasLit.current) { setIgnite(true); const t = setTimeout(() => setIgnite(false), 900); wasLit.current = lit; return () => clearTimeout(t); } wasLit.current = lit; }, [lit]);
  const shown = shownHabits(s);
  // what counts today (the progress above and the 4 PM lock) vs times-a-week habits that can be done any day
  // habits with a time come first, in the order of the day; the rest keep their own order
  const byTime = (list: Habit[]) => [...list.filter(h => h.at != null).sort((a, b) => (a.at as number) - (b.at as number)), ...list.filter(h => h.at == null)];
  const dueList = byTime(shown.filter(h => isRequired(h)));
  const weekList = byTime(shown.filter(h => !isRequired(h)));
  const offToday = s.habits.filter(h => !shown.includes(h));
  const [showOff, setShowOff] = useState(false);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [now, setNow] = useState(() => nowDate());
  // screen time: on open, when coming back to the app, and every 2 minutes
  useEffect(() => {
    let alive = true;
    const load = () => { setNow(nowDate()); readUsage().then(u => { if (alive) setUsage(u); }); };
    load();
    let n = 0;
    const t = setInterval(() => { if (++n % 2) setNow(nowDate()); else load(); }, 60000); // clock every minute, screen time every 2
    const v = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', v);
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, [done]);
  const lockOn = s.lock.enabled;


  const bubble = bubbleFor({
    habits: s.habits.length, dueToday: required.length, optional: shown.filter(h => !required.includes(h) && !doneToday(h)).map(h => h.name.trim()), hadHabits: !!s.hadHabits, bestStreak: s.bestStreak, left: pendingHabits(s).map(h => h.name.trim()), allDone, lockOn, lockFrom: lockHours(s).start, lockUntil: lockHours(s).end,
    lockApps: lockedAppNames(s).length, now, streak, focusMinutes: s.focus.lastPlanned || 50, usage, reflected: reflectedToday(entries), name: s.name
  });

  return (
    <main className="screen">
      <header className="today-head">
        {s.whyOff ? <div><h1 className="today-title">Today</h1></div> : (
          <div className="today-why">
            <h1 className="sr-only">Today</h1>
            <WhyLine />
          </div>
        )}
        <button type="button" className={'streak-pill' + (streak ? '' : ' cold') + (cryo ? ' ice' : lit ? '' : ' wait') + (gold ? ' gold' : '') + (ignite ? ' ignite' : '')} onClick={() => { play('tap'); setStreakOpen(true); }} aria-label={`${streak} day streak${cryo ? ', in cryo' : lit ? '' : ', not extended yet today'}`}>
          {cryo ? <span key={done} className="cryo-hit"><CryoFlame stage={stageIndex(streak)} size={30} cracks={cracks} /></span>
            : <StreakFlame stage={stageIndex(streak)} size={28} progress={stageProgress(streak)} still={!lit} gold={gold} />}
          <b>{streak}</b>
        </button>
      </header>

      {s.lock.enabled && <PermCard />}

      {cryo && (
        <button type="button" className="card cryo-card" onClick={() => { play('tap'); setStreakOpen(true); }}>
          <span key={done} className="cryo-hit"><CryoFlame stage={stageIndex(streak)} size={72} cracks={cracks} /></span>
          <span>
            <b>{done > 0 && left > 0 ? 'It’s cracking' : 'Your flame is in cryo'}</b>
            <small>{left > 0 ? `Finish ${left} ${done ? 'more ' : ''}${left === 1 ? 'habit' : 'habits'} to break it out. Your ${streak}-day streak is safe inside.` : `Your ${streak}-day streak is safe inside. Finish the next day that has habits due to break it out.`}</small>
          </span>
        </button>
      )}

      <section className={'card hero' + (allDone ? ' won' : '')}>
        <div className="hero-top">
          <Mascot size={58} mood={joy ? 'cheer' : bubble?.mood || 'happy'} className={joy ? 'jump' : ''} key={joy} />
          {bubble?.reflect
            ? <button type="button" className="bubble tap" onClick={() => { play('tap'); openReflection(); }}><b>{bubble.title}</b><span>{bubble.line}</span></button>
            : <div className="bubble"><b>{bubble?.title}</b><span>{bubble?.line}</span></div>}
        </div>
        {required.length > 0 && (
          <div className="hero-progress">
            <div className="progress"><i style={{ width: `${(done / required.length) * 100}%` }} /></div>
            <b>{done}/{required.length}</b>
          </div>
        )}
      </section>

      <h2 className="section-title">Habits
        <button type="button" className="add-mini" onClick={() => { play('tap'); setEditHabit(null); }} aria-label="Add habit"><Plus size={18} weight="bold" /></button>
      </h2>
      {s.habits.length ? (
        <>
          <div className="stack">
            {dueList.map(h => <HabitRow key={h.id} h={h} onOpen={() => setEditHabit(h)} onProve={() => onProve(h)} onView={() => setCalHabit(h)} />)}
          </div>
          {!dueList.length && weekList.length > 0 && <p className="due-none">Nothing due today. Get ahead on this week’s habits below.</p>}
          {weekList.length > 0 && <>
            <h3 className="week-title">This week <small>any day</small></h3>
            <div className="stack">
              {weekList.map(h => <HabitRow key={h.id} h={h} onOpen={() => setEditHabit(h)} onProve={() => onProve(h)} onView={() => setCalHabit(h)} />)}
            </div>
          </>}
          {offToday.length > 0 && (
            <div className="not-today">
              <button type="button" className="not-today-head" onClick={() => { play('tap'); setShowOff(v => !v); }} aria-expanded={showOff}>
                <span>Not today <small>{offToday.length}</small></span>
                <CaretDown size={16} weight="bold" className={showOff ? 'up' : ''} />
              </button>
              {showOff && <div className="stack">
                {offToday.map(h => <HabitRow key={h.id} h={h} off onOpen={() => setEditHabit(h)} onProve={() => onProve(h)} onView={() => setCalHabit(h)} />)}
              </div>}
            </div>
          )}
        </>
      ) : (
        <EmptyHabits onCustom={() => setEditHabit(null)} />
      )}

      <HabitEditor open={editHabit !== undefined} habit={editHabit} onClose={() => setEditHabit(undefined)} />
      <StreakSheet open={streakOpen} onClose={() => setStreakOpen(false)} />
      <HabitCalendar habit={calHabit} onClose={() => setCalHabit(null)} />
    </main>
  );
}

/** Habit Lock (and Focus) need two Android permissions; nag gently until both are allowed */
function PermCard() {
  const [st, setSt] = useState<LockStatus | null>(null);
  useEffect(() => {
    if (!isNative) return;
    const check = () => lockStatus().then(setSt);
    check();
    const v = () => { if (!document.hidden) check(); };
    document.addEventListener('visibilitychange', v);
    return () => document.removeEventListener('visibilitychange', v);
  }, []);
  const [tipDone, setTipDone] = useState(() => localStorage.getItem('recentsTipDone') === '1');
  if (!st) return null;
  // Xiaomi, Redmi and POCO stop apps on "Clear all" unless they're locked in recent apps: one long-press fixes it
  if (st.usageAccess && st.overlay) {
    if (tipDone || !/xiaomi|redmi|poco/.test(st.maker || '')) return null;
    return (
      <div className="card perm-card tip">
        <span className="set-ico orange"><LockSimple size={20} weight="fill" /></span>
        <span><b>Keep Habit Lock on after “Clear all”</b><small>Open recent apps, long-press Ultradian and tap the lock icon.</small></span>
        <button type="button" className="btn small" onClick={() => { play('tap'); localStorage.setItem('recentsTipDone', '1'); setTipDone(true); }}>Done</button>
      </div>
    );
  }
  const missing = !st.usageAccess ? 'Usage access' : 'Display over other apps';
  return (
    <button type="button" className="card perm-card" onClick={() => { play('tap'); (!st.usageAccess ? openUsageAccess() : openOverlay()).catch(() => {}); }}>
      <span className="set-ico orange"><LockSimple size={20} weight="fill" /></span>
      <span><b>Habit Lock can’t lock apps yet</b><small>Tap to allow “{missing}” for Ultradian</small></span>
      <ArrowRight size={18} weight="bold" />
    </button>
  );
}
