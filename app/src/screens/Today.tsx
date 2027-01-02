import { useEffect, useRef, useState } from 'react';
import { LockSimple, Plus, ArrowRight, CaretDown } from '@phosphor-icons/react';
import { NotoVisit, type VisitCtx } from '../components/NotoVisit';
import { HabitRow } from '../components/Rows';
import { StreakFlame } from '../components/StreakFlame';
import { CryoFlame } from '../components/Cryo';
import { EmptyHabits } from '../components/EmptyHabits';
import { HabitCalendar } from '../components/HabitCalendar';
import { HabitEditor } from '../components/HabitEditor';
import { StreakSheet } from '../components/StreakSheet';
import { useApp } from '../lib/store';
import { doneToday } from '../lib/actions';
import { barOnScreen, SPARK_MS } from '../lib/tickfx';
import { askTwo, requiredHabits, pendingHabits, shownHabits, lockHours, lockedAppNames, lockStatus, openUsageAccess, openOverlay, type LockStatus } from '../lib/lock';
import { isNative } from '../lib/native';
import { inCryo, litToday, perfectOf, stageIndex, streakOf, stageProgress , cryoUnlocked } from '../lib/streak';
import { nowDate, today } from '../lib/dates';
import { isRequired } from '../lib/schedule';
import { showRow } from '../lib/showrow';
import { openReflection } from '../lib/reflect';
import { planOf, withFirst } from '../lib/improve';
import { stepReady } from '../lib/trial';
import { play } from '../lib/sound';
import { readUsage, type Usage } from '../lib/usage';
import { bubbleFor } from '../lib/bubble';
import { turn } from '../lib/noto/turn';
import { momentary } from '../lib/insight';
import { NotoSays } from '../components/NotoSays';
import { NotoSeat, type Voice } from '../components/NotoSeat';
import { useTwo } from '../lib/two';
import { GapArt } from '../components/GapArt';
import type { Habit } from '../lib/types';

export function Today({ onProve }: { onProve: (h: Habit) => void }) {
  const s = useApp();
  const [editHabit, setEditHabit] = useState<Habit | null | undefined>(undefined); // undefined = closed, null = new
  const [streakOpen, setStreakOpen] = useState(false);
  const [calHabit, setCalHabit] = useState<Habit | null>(null);

  const day = today();
  const required = requiredHabits(s);
  const done = required.filter(h => doneToday(h)).length;
  const left = required.length - done;
  const allDone = required.length > 0 && (left === 0 || s.perfectDays.includes(day));
  // every tick is a small win, seen: the spark from its button lands here, the bar jumps and Noto cheers
  // with where you are now (the big show is for finishing the day)
  const did = shownHabits(s).filter(h => doneToday(h)).length;
  const [bar, setBar] = useState(done), [fed, setFed] = useState(0), before = useRef({ did, done });
  useEffect(() => {
    const was = before.current; before.current = { did, done };
    if (did <= was.did) { setBar(done); setFed(0); return; }
    const t: number[] = [], here = barOnScreen() && !document.querySelector('.party');
    t.push(window.setTimeout(() => { setBar(done); if (here) { setFed(n => n + 1); if (done > was.done) play('land', done); } }, here && done > was.done ? SPARK_MS : 0));
    t.push(window.setTimeout(() => setFed(0), 2600));
    return () => { t.forEach(clearTimeout); setBar(done); };
  }, [did, done]);
  const cheer = fed > 0 ? (required.length > 1 && done > 0 ? left === 0 ? 'That’s all of them!' : left === 1 ? 'Just one left!' : done === 1 ? 'First one done!' : done * 2 === required.length ? 'Halfway there!' : `${done} down, ${left} to go!` : 'Nice one!') : '';
  const streak = streakOf(s);
  // the flame is grey until today counts, then it lights up
  const lit = litToday(s);
  // frozen after a missed day: every habit finished cracks the ice, the last one breaks it
  const cryo = inCryo(s), cracks = required.length && !cryoUnlocked(s) ? done / required.length : 0; // a Cryo-unlock day doesn't thaw
  const gold = perfectOf(s).gold;
  const wasLit = useRef(lit);
  const [ignite, setIgnite] = useState(false);
  useEffect(() => { if (lit && !wasLit.current) { setIgnite(true); const t = setTimeout(() => setIgnite(false), 900); wasLit.current = lit; return () => clearTimeout(t); } wasLit.current = lit; }, [lit]);
  const shown = shownHabits(s);
  // what counts today (the progress above and the 4 PM lock) vs times-a-week habits that can be done any day
  // habits with a time come first, in the order of the day; the rest keep their own order
  const byTime = (list: Habit[]) => [...list.filter(h => h.at != null).sort((a, b) => (a.at as number) - (b.at as number)), ...list.filter(h => h.at == null)];
  const dueList = withFirst(s, byTime(shown.filter(h => isRequired(h))));
  const weekList = withFirst(s, byTime(shown.filter(h => !isRequired(h))));
  const offToday = s.habits.filter(h => !shown.includes(h));
  const [showOff, setShowOff] = useState(false);
  const [usage, setUsage] = useState<Usage | null>(null), [ready, setReady] = useState(false); // ready: screen time is known (or took too long), so what Noto says won't change halfway
  useEffect(() => { const t = setTimeout(() => setReady(true), 900); return () => clearTimeout(t); }, []);
  const [now, setNow] = useState(() => nowDate());
  // screen time: on open, when coming back to the app, and every 2 minutes
  useEffect(() => {
    let alive = true;
    const load = () => { setNow(nowDate()); askTwo(); readUsage().then(u => { if (alive) { setUsage(u); setReady(true); } }); };
    load();
    let n = 0;
    const t = setInterval(() => { if (++n % 2) setNow(nowDate()); else load(); }, 60000); // clock every minute, screen time every 2
    const v = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', v);
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, [done]);
  const lockOn = s.lock.enabled;


  const two = useTwo();
  const bubble = bubbleFor({
    two,
    habits: s.habits.length, dueToday: required.length, optional: shown.filter(h => !required.includes(h) && !doneToday(h)).map(h => h.name.trim()), hadHabits: !!s.hadHabits, bestStreak: s.bestStreak, left: pendingHabits(s).map(h => h.name.trim()), allDone, lockOn, lockFrom: lockHours().start, lockUntil: lockHours().end,
    lockApps: lockedAppNames(s).length, now, streak, focusMinutes: s.focus.lastPlanned || 50, usage, step: stepReady(s), turn: turn().n, seen: turn().seen, doable: pendingHabits(s).find(momentary)?.name.trim(), cryo, name: s.name
  });

  // Noto's visits: the next habit to do (in the order they're shown)
  const notoHome = useRef<HTMLSpanElement>(null), voice = useRef<Voice | null>(null);
  const todo = [...dueList.filter(h => !doneToday(h)), ...(dueList.some(h => !doneToday(h)) ? [] : weekList.filter(h => !doneToday(h)))];
  // a tap on what Noto says takes you to it: the 1% page, the first habit to add, or the row of the habit it's about
  const about = bubble?.about && [...dueList, ...weekList].find(h => !doneToday(h) && h.name.trim() === bubble.about);
  const onSaid = bubble?.reflect ? () => { play('tap'); openReflection(); }
    : !s.habits.length ? () => { play('tap'); setEditHabit(null); }
    : about ? () => { play('tap'); void showRow(about.id); } : undefined;
  const visitCtx: VisitCtx = h => ({ left: Math.max(left, 1), streak, lit, plan: planOf(s, h.id) });

  return (
    <main className="screen today-screen">
      <div className="today-wash" aria-hidden="true" />
      <header className="today-head">
        <div><small className="today-date">{nowDate().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}</small><h1 className="today-title">Today</h1></div>
        <button type="button" className={'streak-pill' + (streak ? '' : ' cold') + (cryo ? ' ice' : lit ? '' : ' wait') + (gold ? ' gold' : '') + (ignite ? ' ignite' : '')} onClick={() => { play('tap'); setStreakOpen(true); }} aria-label={`${streak} day streak${cryo ? ', in cryo' : lit ? '' : ', not extended yet today'}`}>
          {cryo ? <span key={done} className="cryo-hit"><CryoFlame stage={stageIndex(streak)} size={30} cracks={cracks} /></span>
            : <StreakFlame stage={stageIndex(streak)} size={28} progress={stageProgress(streak)} still={!lit} gold={gold} />}
          <b>{streak}</b>
        </button>
      </header>

      {s.lock.enabled && <PermCard />}


      <section className={'card hero' + (allDone ? ' won' : '') + (fed ? ' fed' : '')}>
        <div className="hero-top">
          <span className="noto-home" ref={notoHome}>
            <NotoSeat feel={fed ? 'cheer' : bubble?.feel || 'keen'} voice={voice} />
          </span>
          <NotoSays bubble={bubble} ready={ready} fed={fed} cheer={cheer} voice={voice} onTap={onSaid} />
        </div>
        {required.length > 0 && (
          <div className="hero-progress">
            <div className="progress"><i style={{ width: `${(bar / required.length) * 100}%` }} /></div>
            <b key={bar}>{bar}/{required.length}</b>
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

      {s.habits.length > 0 && <GapArt />}

      <NotoVisit targets={todo} ctx={visitCtx} home={notoHome} doneCount={shown.filter(h => doneToday(h)).length} />
      <HabitEditor open={editHabit !== undefined} habit={editHabit} onClose={() => setEditHabit(undefined)} />
      <StreakSheet open={streakOpen} onClose={() => setStreakOpen(false)} />
      <HabitCalendar habit={calHabit} onClose={() => setCalHabit(null)} />
    </main>
  );
}

/** Habit Lock (and Focus) need two Android permissions; nag gently until both are allowed */
function PermCard() {
  const locks = useApp().lock.enabled;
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
        <span><b>Keep Habit Lock on after “Clear all”</b><small>Open recent apps, long-press Noto and tap the lock icon.</small></span>
        <button type="button" className="btn small" onClick={() => { play('tap'); localStorage.setItem('recentsTipDone', '1'); setTipDone(true); }}>Done</button>
      </div>
    );
  }
  // Habit Lock on: the screen for that is Paused.tsx, from the first habit on. Without it, Focus still needs them
  if (locks) return null;
  const missing = !st.usageAccess ? 'Usage access' : 'Display over other apps';
  return (
    <button type="button" className="card perm-card" onClick={() => { play('tap'); (!st.usageAccess ? openUsageAccess() : openOverlay()).catch(() => {}); }}>
      <span className="set-ico orange"><LockSimple size={20} weight="fill" /></span>
      <span><b>Focus can’t lock apps yet</b><small>Tap to allow “{missing}” for Noto</small></span>
      <ArrowRight size={18} weight="bold" />
    </button>
  );
}
