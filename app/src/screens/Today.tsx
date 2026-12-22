import { useEffect, useMemo, useRef, useState } from 'react';
import { LockSimple, Plus, ArrowRight, CaretDown } from '@phosphor-icons/react';
import { Mascot } from '../components/Mascot';
import { NotoVisit, type VisitCtx } from '../components/NotoVisit';
import { HabitRow } from '../components/Rows';
import { StreakFlame } from '../components/StreakFlame';
import { CryoFlame } from '../components/Cryo';
import { EmptyHabits } from '../components/EmptyHabits';
import { EarnedLine, WhyLine } from '../components/Why';
import { HabitCalendar } from '../components/HabitCalendar';
import { HabitEditor } from '../components/HabitEditor';
import { StreakSheet } from '../components/StreakSheet';
import { useApp } from '../lib/store';
import { useParty } from '../lib/celebrate';
import { doneToday } from '../lib/actions';
import { barOnScreen, SPARK_MS } from '../lib/tickfx';
import { requiredHabits, pendingHabits, shownHabits, lockHours, lockedAppNames, lockStatus, openUsageAccess, openOverlay, type LockStatus } from '../lib/lock';
import { isNative } from '../lib/native';
import { inCryo, litToday, perfectOf, stageIndex, streakOf, stageProgress , cryoUnlocked } from '../lib/streak';
import { nowDate, today } from '../lib/dates';
import { isRequired } from '../lib/schedule';
import { openReflection } from '../lib/reflect';
import { improveOf, offerFor, planOf } from '../lib/improve';
import { play } from '../lib/sound';
import { readUsage, type Usage } from '../lib/usage';
import { bubbleFor } from '../lib/bubble';
import { DOODLES } from '../lib/doodles';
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
  const [bar, setBar] = useState(done), [fed, setFed] = useState(0), before = useRef<{ did: number; done: number; party?: boolean }>({ did, done });
  useEffect(() => {
    const was = before.current; before.current = { did, done, party: false };
    if (did <= was.did) { setBar(done); setFed(0); return; }
    const t: number[] = [], here = barOnScreen() && !document.querySelector('.party');
    t.push(window.setTimeout(() => { setBar(done); if (here) { setFed(n => n + 1); if (done > was.done) play('land', done); } }, here && done > was.done ? SPARK_MS : 0));
    t.push(window.setTimeout(() => setFed(0), 2600));
    return () => { t.forEach(clearTimeout); setBar(done); };
  }, [did, done]);
  const cheer = fed > 0 ? (required.length > 1 && done > 0 ? left === 0 ? 'That’s all of them!' : left === 1 ? 'Just one left!' : done === 1 ? 'First one done!' : done * 2 === required.length ? 'Halfway there!' : `${done} down, ${left} to go!` : 'Nice one!') : '';
  // the day's line: there once everything is done, after the celebration has had its moment
  const onStage = !!useParty();
  const [earned, setEarned] = useState(allDone);
  useEffect(() => {
    if (!allDone) { setEarned(false); return; }
    if (onStage || earned) return;
    const t = setTimeout(() => setEarned(true), before.current.party ? 250 : 2400);
    return () => clearTimeout(t);
  }, [allDone, onStage]); // eslint-disable-line react-hooks/exhaustive-deps
  if (onStage) before.current.party = true;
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
    habits: s.habits.length, dueToday: required.length, optional: shown.filter(h => !required.includes(h) && !doneToday(h)).map(h => h.name.trim()), hadHabits: !!s.hadHabits, bestStreak: s.bestStreak, left: pendingHabits(s).map(h => h.name.trim()), allDone, lockOn, lockFrom: lockHours().start, lockUntil: lockHours().end,
    lockApps: lockedAppNames(s).length, now, streak, focusMinutes: s.focus.lastPlanned || 50, usage, reflected: nowDate().getHours() >= 18 && improveOf(s).checked !== today() && (pendingHabits(s).length > 0 || !!offerFor(s)) ? false : undefined, name: s.name
  });

  // Noto's visits: the next habit to do (in the order they're shown)
  const notoHome = useRef<HTMLSpanElement>(null);
  const todo = [...dueList.filter(h => !doneToday(h)), ...(dueList.some(h => !doneToday(h)) ? [] : weekList.filter(h => !doneToday(h)))];
  const visitCtx: VisitCtx = h => ({ left: Math.max(left, 1), streak, lit, plan: planOf(s, h.id) });

  return (
    <main className="screen today-screen">
      <div className="today-wash" aria-hidden="true" />
      <TodayDoodles />
      <header className="today-head">
        {s.whyOff || (!s.why?.trim() && !earned) ? <div><small className="today-date">{nowDate().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}</small><h1 className="today-title">Today</h1></div> : (
          <div className="today-why">
            <h1 className="sr-only">Today</h1>
            {earned ? <EarnedLine /> : <WhyLine />}
          </div>
        )}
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
            <Mascot key={fed ? 'cheer' : 'rest'} size={58} mood={fed ? 'cheer' : bubble?.mood || 'happy'} arms={fed ? 'up' : undefined} className={fed ? 'jump' : undefined} />
          </span>
          {bubble?.reflect
            ? <button type="button" className="bubble tap" onClick={() => { play('tap'); openReflection(true); }}><b>{bubble.title}</b><span>{bubble.line}</span>{fed > 0 && <b key={cheer} className="cheer">{cheer}</b>}</button>
            : <div className="bubble"><b>{bubble?.title}</b><span>{bubble?.line}</span>{fed > 0 && <b key={cheer} className="cheer">{cheer}</b>}</div>}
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

      <NotoVisit targets={todo} ctx={visitCtx} home={notoHome} doneCount={shown.filter(h => doneToday(h)).length} />
      <HabitEditor open={editHabit !== undefined} habit={editHabit} onClose={() => setEditHabit(undefined)} />
      <StreakSheet open={streakOpen} onClose={() => setStreakOpen(false)} />
      <HabitCalendar habit={calHabit} onClose={() => setCalHabit(null)} />
    </main>
  );
}

/** Pen doodles in the empty space under the list (lib/doodles.ts): ideas, plans, work, wins. Texture,
 *  not a picture. Other ones every day, so the page never goes stale. */
const SPOTS: [number, number, number][] = [[44, 40, -9], [142, 28, 7], [246, 44, -5], [346, 30, 10], [88, 118, 8], [194, 124, -7], [298, 116, 6], [42, 190, 6], [148, 204, -8], [250, 200, 9], [350, 190, -7]];
function TodayDoodles() {
  const day = today();
  const picks = useMemo(() => {
    let x = Number(day.replace(/-/g, '')) || 1;
    const rnd = () => (x = (Math.imul(x, 48271) >>> 0) % 2147483647) / 2147483647, all = Object.values(DOODLES);
    for (let i = 0; i < 8; i++) rnd();
    for (let i = all.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [all[i], all[k]] = [all[k], all[i]]; }
    return SPOTS.map(([cx, cy, r], i) => ({ d: all[i], t: `translate(${cx + rnd() * 16 - 8} ${cy + rnd() * 14 - 7}) rotate(${r + rnd() * 10 - 5}) scale(1.6) translate(-12 -12)` }));
  }, [day]);
  return <svg className="today-doodles" viewBox="0 0 390 236" aria-hidden="true">{picks.map((p, i) => <path key={i} d={p.d} transform={p.t} />)}</svg>;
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
