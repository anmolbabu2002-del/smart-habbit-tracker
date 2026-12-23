import { isShown } from '../lib/schedule';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LockSimple, CaretDown, Check, PencilSimple, Phone, GearSix, Minus, Plus } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { Mascot } from '../components/Mascot';
import { HabitIcon } from '../components/HabitIcon';
import { Sheet } from '../components/Sheet';
import { FocusSettings } from '../components/FocusSettings';
import { useApp } from '../lib/store';
import { doneToday } from '../lib/actions';
import { fmtMinutes, today } from '../lib/dates';
import { syncClock } from '../lib/lock';
import { endFocus, remainingMs, startFocus, weekMinutes, elapsedMs, bestWeekMinutes } from '../lib/focus';
import { needsPhoto } from '../lib/proof';
import { isNative, haptic } from '../lib/native';
import { onBack } from '../lib/back';
import { play } from '../lib/sound';
import type { ActiveFocus, Color, FocusRef } from '../lib/types';

type Pick = { key: string; label: string; icon: string; color: Color; kind: string; ref?: FocusRef };
const DURATIONS = [{ min: 25, name: 'Sprint' }, { min: 50, name: 'Deep' }, { min: 90, name: 'Long' }];
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const QUIT_PRESSES = 10;
// a custom length: 15 minutes (shorter barely gets going, and would tick a habit too cheaply) to 3 hours (two 90-minute cycles)
const MIN_FOCUS = 15, MAX_FOCUS = 180, STEP = 5;
const clampMins = (m: number) => Math.min(MAX_FOCUS, Math.max(MIN_FOCUS, Math.round(m / STEP) * STEP));

export function FocusSetup() {
  const s = useApp();
  const picks: Pick[] = useMemo(() => [
    ...s.habits.filter(h => isShown(h) && !doneToday(h))
      .map((h): Pick => ({ key: 'h' + h.id, label: h.name, icon: h.icon, color: h.color, kind: needsPhoto(h.name) ? 'Habit · prove with a photo after' : 'Habit · ticked off when you finish', ref: { kind: 'habit', id: h.id } }))
  ], [s.habits]);
  const [sel, setSel] = useState<string>(picks[0]?.key || 'other');
  const [other, setOther] = useState('');
  const [mins, setMins] = useState(clampMins(s.focus.lastPlanned || 50));
  const [picker, setPicker] = useState(false);
  const [settings, setSettings] = useState(false);
  const whole = s.focus.wholePhone !== false, silent = !!s.focus.silence && !!s.focus.blockCalls; // calls silenced too
  const chosen = picks.find(p => p.key === sel);
  const week = weekMinutes(s);
  const weekTotal = week.reduce((n, d) => n + d.minutes, 0), best = bestWeekMinutes(s);
  const max = Math.max(60, ...week.map(d => d.minutes));
  const todayIdx = week.findIndex(d => d.day === today());
  const [pickDay, setPickDay] = useState<number | undefined>(undefined);
  const gaveUp = new Set((s.focus.giveUps || []).map(g => g.day));
  // "Best" only means something once there's an earlier week to beat
  const topWeek = weekTotal > 0 && weekTotal >= best && s.focus.sessions.some(x => x.day < week[0].day);

  const start = () => {
    if (chosen) startFocus({ planned: mins, label: chosen.label, icon: chosen.icon, ref: chosen.ref, lock: true });
    else startFocus({ planned: mins, label: other.trim() || 'Deep work', icon: 'bulb', lock: true });
  };

  return (
    <main className="screen">
      <header className="page-head focus-head"><h1>Focus</h1>
        <button type="button" className="rd-ic" aria-label="Focus settings" onClick={() => { play('tap'); setSettings(true); }}><GearSix size={24} weight="bold" /></button>
      </header>

      <section className="card focus-hero">
        <div className="fh-time">
          <button type="button" className="fh-step" aria-label="5 minutes less" disabled={mins <= MIN_FOCUS} onClick={() => setMins(m => clampMins(m - STEP))}><Minus size={20} weight="bold" /></button>
          <div className="fh-num"><b>{mins}</b><span>min</span></div>
          <button type="button" className="fh-step" aria-label="5 minutes more" disabled={mins >= MAX_FOCUS} onClick={() => setMins(m => clampMins(m + STEP))}><Plus size={20} weight="bold" /></button>
        </div>
        <div className="seg">
          {DURATIONS.map(d => (
            <button key={d.min} type="button" className={mins === d.min ? 'on' : ''} onClick={() => { play('toggle'); setMins(d.min); }}>{d.min}<small>{d.name}</small></button>
          ))}
        </div>
        <button type="button" className="fh-pick" onClick={() => { play('tap'); setPicker(true); }}>
          <span className="fh-pick-ico" style={{ background: `var(--${chosen?.color || 'yellow'}-soft)` }}><HabitIcon icon={chosen?.icon || 'bulb'} color={chosen?.color || 'yellow'} size={24} /></span>
          <span><small>Focus on</small><b>{chosen ? chosen.label : other || 'Something else…'}</b></span>
          <CaretDown size={18} weight="bold" />
        </button>
        <button type="button" className="btn big block" onClick={start}>Start focus</button>
        <p className="fh-note"><LockSimple size={14} weight="fill" /> {!isNative ? 'In the Android app, your whole phone locks until the timer ends.' : `${whole ? 'Your whole phone locks' : 'Social apps lock'} until the timer ends.${whole && s.focus.fullLock ? ' To leave early, press Back 10 times.' : silent ? '' : ' Calls still work.'}`}</p>
      </section>

      {/* the week at a glance: one number and the bars, nothing to read. Tap a day for its minutes. */}
      <section className="card week fweek">
        <div className="week-head"><b>This week</b>{weekTotal > 0 && <span>{topWeek && <em className="fweek-best">Best</em>}{fmtMinutes(weekTotal)}</span>}</div>
        <div className="fbars">
          {week.map((d, i) => {
            const quit = gaveUp.has(d.day), on = (pickDay ?? (week[todayIdx]?.minutes ? todayIdx : -1)) === i;
            return (
              <button key={d.day} type="button" className={'fbar' + (i === todayIdx ? ' today' : '') + (i > todayIdx ? ' later' : '') + (on ? ' on' : '')}
                aria-label={`${DAYS[i]}: ${d.minutes} minutes`} onClick={() => { if (d.minutes || quit) { play('tap'); setPickDay(on ? -1 : i); } }}>
                <span className="fbar-track">
                  {on && <em className="fbar-tip">{d.minutes ? fmtMinutes(d.minutes) : 'Gave up'}</em>}
                  {d.minutes > 0 && <i style={{ height: `${Math.max(12, (d.minutes / max) * 100)}%` }} />}
                  {quit && <b className="fbar-quit" />}
                </span>
                <small>{DAYS[i]}</small>
              </button>
            );
          })}
        </div>
      </section>

      <FocusSettings open={settings} onClose={() => setSettings(false)} />
      <Sheet open={picker} onClose={() => setPicker(false)} title="Focus on">
        <div className="pick-list">
          {picks.map(p => (
            <button key={p.key} type="button" className={'card pick' + (sel === p.key ? ' on' : '')} onClick={() => { play('toggle'); setSel(p.key); setPicker(false); }}>
              <span style={{ background: `var(--${p.color}-soft)` }}><HabitIcon icon={p.icon} color={p.color} size={26} /></span>
              <b>{p.label}</b><small>{p.kind}</small>
              {sel === p.key && <Check className="pick-check" size={20} weight="bold" />}
            </button>
          ))}
          <div className={'card pick other' + (sel === 'other' ? ' on' : '')} onClick={() => { if (sel !== 'other') { play('toggle'); setSel('other'); } }}>
            <span style={{ background: 'var(--yellow-soft)' }}><HabitIcon icon="bulb" color="yellow" size={26} /></span>
            {sel === 'other'
              ? <input className="pick-input" autoFocus placeholder="What will you work on?" value={other} maxLength={60} onChange={e => setOther(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') setPicker(false); }} />
              : <b>Something else…</b>}
            {sel !== 'other' && <small><PencilSimple size={12} weight="bold" /> Type your own</small>}
          </div>
        </div>
      </Sheet>
    </main>
  );
}

// Desk mode: the session starts on the bright orange screen, then after a few seconds settles
// into a dark, quiet one you can leave on the desk and ignore: a thin ring, the time, nothing
// that moves or talks. Untouched for 15 seconds it dims further; a tap lifts it back to the
// same dark screen (never back to orange). No pause, and no buzz or sound halfway.
const SETTLE_MS = 3500, DIM_MS = 15000;

export function FocusRun({ a }: { a: ActiveFocus }) {
  const fs = useApp().focus;
  const [, setTick] = useState(0);
  const [presses, setPresses] = useState(0);
  const ended = useRef(false);
  const [desk, setDesk] = useState(false);
  const [dim, setDim] = useState(false);
  const dimTimer = useRef(0);
  const wake = () => { setDim(false); clearTimeout(dimTimer.current); dimTimer.current = window.setTimeout(() => setDim(true), DIM_MS); };
  const resetTimer = useRef(0);
  const left = remainingMs(a);
  const total = a.planned * 60000;
  const progress = 1 - left / total;
  const r = 120, c = 2 * Math.PI * r;
  const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);

  useEffect(() => {
    const iv = setInterval(() => setTick(t => t + 1), 250);
    return () => clearInterval(iv);
  }, []);
  useEffect(() => {
    if (left > 0 || ended.current) return;
    ended.current = true; // the phone's clock may just have been moved forward: ask the trusted one first
    void syncClock().then(() => { if (remainingMs(a) <= 0) endFocus(true); else ended.current = false; });
  });
  useEffect(() => {
    const t = window.setTimeout(() => { setDesk(true); wake(); }, SETTLE_MS);
    return () => { clearTimeout(t); clearTimeout(dimTimer.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The only way out: press Back ten times in a row
  useEffect(() => {
    const press = () => {
      clearTimeout(resetTimer.current);
      resetTimer.current = window.setTimeout(() => setPresses(0), 4000);
      setPresses(n => {
        const next = n + 1;
        if (next >= QUIT_PRESSES && !ended.current) { ended.current = true; endFocus(false); }
        else haptic.medium(); // each press only buzzes; the count on screen says how many are left
        wake();
        return next;
      });
      return true;
    };
    const off = onBack(press);
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') press(); };
    addEventListener('keydown', esc);
    // keep the screen on
    let lock: { release: () => Promise<void> } | null = null;
    const req = () => (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen').then(l => { lock = l; }).catch(() => {});
    req();
    const vis = () => { if (!document.hidden) req(); };
    document.addEventListener('visibilitychange', vis);
    return () => { off(); removeEventListener('keydown', esc); lock?.release().catch(() => {}); document.removeEventListener('visibilitychange', vis); clearTimeout(resetTimer.current); };
  }, []);

  const quitLeft = QUIT_PRESSES - presses;
  return (
    <motion.main className={'focus-run' + (desk ? ' desk' : '') + (desk && dim ? ' dim' : '')} onPointerDown={() => { if (desk) wake(); }}
      initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
      <div className="run-warm" aria-hidden="true" />
      <div className="run-top">
        <span className="run-task"><HabitIcon icon={a.icon} color="orange" size={24} />{a.label}</span>
      </div>
      <div className="ring-wrap">
        <svg width="280" height="280" viewBox="0 0 290 290" className="ring">
          <circle cx="145" cy="145" r={r} className="ring-bg" />
          <circle cx="145" cy="145" r={r} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - progress)} />
        </svg>
        <div className="ring-center">
          <span className="run-noto"><Mascot size={70} mood="focus" /></span>
          <b>{String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}</b>
          <small>of {a.planned} min</small>
        </div>
      </div>
      <p className="run-msg">Settling in. Breathe and begin.</p>
      <div className="run-lock"><LockSimple size={16} weight="fill" /> {!isNative ? 'Phone lock works in the Android app' : fs.wholePhone !== false ? 'Phone locked until the timer ends' : 'Social apps locked until the timer ends'}</div>
      {!(fs.silence && fs.blockCalls) && <div className="run-calls"><Phone size={14} weight="fill" /> Calls still work</div>}
      <AnimatePresence>
        {presses > 0 && quitLeft > 0 && (
          <motion.div className="run-quit" key="quit" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            Press back {quitLeft} more {quitLeft === 1 ? 'time' : 'times'} to give up · {fmtMinutes(Math.floor(elapsedMs(a) / 60000))} focused so far
          </motion.div>
        )}
      </AnimatePresence>
    </motion.main>
  );
}
