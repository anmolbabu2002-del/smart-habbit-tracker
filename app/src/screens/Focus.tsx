import { isShown } from '../lib/schedule';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LockSimple, CaretDown, CaretRight, Check, PencilSimple, GearSix } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { HabitIcon } from '../components/HabitIcon';
import { Sheet } from '../components/Sheet';
import { FocusSettings } from '../components/FocusSettings';
import { useApp } from '../lib/store';
import { doneToday } from '../lib/actions';
import { fmtMinutes, today } from '../lib/dates';
import { syncClock } from '../lib/lock';
import { endFocus, remainingMs, startFocus, weekMinutes, elapsedMs, bestWeekMinutes } from '../lib/focus';
import { needsPhoto } from '../lib/proof';
import { feel, haptic, isNative } from '../lib/native';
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
  const [settings, setSettings] = useState(false), [weekOpen, setWeekOpen] = useState(false);
  const whole = s.focus.wholePhone !== false;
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
    <main className="screen fo" style={{ ['--hc' as string]: `var(--${chosen?.color || 'yellow'})` }}>
      <div className="one-wash" />
      <header className="page-head focus-head"><h1>Focus</h1>
        <button type="button" className="rd-ic" aria-label="Focus settings" onClick={() => { play('tap'); setSettings(true); }}><GearSix size={24} weight="bold" /></button>
      </header>

      <div className="fo-mid">
        <button type="button" className="fo-pick" onClick={() => { play('tap'); setPicker(true); }}>
          <HabitIcon icon={chosen?.icon || 'bulb'} color={chosen?.color || 'yellow'} size={26} /><b>{chosen ? chosen.label : other || 'Something else'}</b><CaretDown size={16} weight="bold" />
        </button>
        <Dial mins={mins} onChange={setMins} />
        <div className="pills">
          {DURATIONS.map(d => <button key={d.min} type="button" className={mins === d.min ? 'on' : ''} aria-label={`${d.name}: ${d.min} minutes`} onClick={() => { play('toggle'); setMins(d.min); }}>{d.min}</button>)}<small>min</small>
        </div>
      </div>

      <div className="fo-end">
        <button type="button" className="btn big block" onClick={start}>Start focus</button>
        <p><LockSimple size={14} weight="fill" /> {!isNative ? 'In the Android app, your phone locks until it’s done' : `${whole ? 'Your phone locks' : 'Social apps lock'} until it’s done${whole && s.focus.fullLock ? '. Back 10 times to leave' : ''}`}</p>
        <button type="button" className="one-more" onClick={() => { play('tap'); setWeekOpen(true); }}>{weekTotal > 0 ? `${fmtMinutes(weekTotal)} this week` : 'Your week'}<CaretRight size={14} weight="bold" /></button>
      </div>

      {/* the week at a glance: one number and the bars, nothing to read. Tap a day for its minutes. */}
      <Sheet open={weekOpen} onClose={() => setWeekOpen(false)} title="This week">
        <div className="fweek">
          <b className="fweek-sum">{fmtMinutes(weekTotal)}{topWeek && <em className="fweek-best">Best</em>}</b>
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
        </div>
      </Sheet>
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

/** The time as a dial: all the way round is 3 hours, 5 minutes a step. It feels like a real one: the knob is drawn
 *  to each step and clicks over to the next, with a knock and a wooden tock every time and a deeper one every half
 *  hour; the marks lean out towards the finger. Only the shapes that move are redrawn, so it never lags. */
const C = 150, R = 118, TICKS = MAX_FOCUS / STEP, HALF = STEP / 2;
const on = (deg: number, r: number) => [C + r * Math.sin((deg * Math.PI) / 180), C - r * Math.cos((deg * Math.PI) / 180)];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function Dial({ mins, onChange }: { mins: number; onChange: (m: number) => void }) {
  const svg = useRef<SVGSVGElement>(null), num = useRef<HTMLElement>(null);
  // finger: where it is, in minutes, counted on past both ends. shown: where the knob is drawn. lift: 0 resting, 1 held
  const d = useRef({ held: false, finger: mins, value: mins, target: mins, shown: mins, lift: 0, raf: 0, at: 0 }).current;

  const draw = () => {
    const el = svg.current; if (!el) return;
    const deg = Math.min((d.shown / MAX_FOCUS) * 360, 359.9), [x, y] = on(deg, R);
    el.querySelector('.dial-arc')!.setAttribute('d', `M${C},${C - R}A${R},${R} 0 ${deg > 180 ? 1 : 0} 1 ${x},${y}`);
    el.querySelector('.dial-grip')!.setAttribute('transform', `translate(${x} ${y}) scale(${1 + d.lift * 0.2})`);
    el.querySelectorAll('.dial-t').forEach((t, i) => {
      const gap = Math.abs(i - d.shown / STEP), near = Math.min(gap, TICKS - gap), out = near < 4 ? d.lift * 9 * Math.exp(-near * near / 2.2) : 0;
      const [a, b] = on(i * 10, 139 + out * 0.5), [e, f] = on(i * 10, (i % 6 ? 144 : 148) + out);
      t.setAttribute('d', `M${a},${b}L${e},${f}`);
    });
  };
  const run = () => {
    if (d.raf) return;
    d.at = performance.now();
    const step = (now: number) => {
      const dt = Math.min(50, now - d.at), still = calm(); d.at = now;
      d.shown += (d.target - d.shown) * (still ? 1 : 1 - Math.exp(-dt / (d.held ? 22 : 70)));
      d.lift += ((d.held ? 1 : 0) - d.lift) * (still ? 1 : 1 - Math.exp(-dt / 60));
      const rest = Math.abs(d.target - d.shown) < 0.02 && Math.abs((d.held ? 1 : 0) - d.lift) < 0.01;
      if (rest) { d.shown = d.target; d.lift = d.held ? 1 : 0; }
      draw();
      d.raf = rest ? 0 : requestAnimationFrame(step);
    };
    d.raf = requestAnimationFrame(step);
  };
  useLayoutEffect(() => { draw(); return () => { cancelAnimationFrame(d.raf); d.raf = 0; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (mins !== d.value) { d.value = mins; d.target = mins; run(); } }, [mins]); // eslint-disable-line react-hooks/exhaustive-deps

  const to = (v: number) => {
    if (v === d.value) return;
    const big = v % 30 === 0 || v === MIN_FOCUS;
    d.value = v; feel(big ? 'notchBig' : 'notch'); play('notch', v / STEP); onChange(v);
    if (!calm()) num.current?.animate([{ transform: `scale(${big ? 1.1 : 1.05})` }, { transform: 'scale(1)' }], { duration: big ? 220 : 130, easing: 'ease-out' });
  };
  const turn = (e: React.PointerEvent, first = false) => {
    const b = svg.current!.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2;
    if (first && Math.hypot(x, y) < b.width * 0.3) return false; // the middle only shows the time
    const m = (((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360) / 360 * MAX_FOCUS;
    const from = first ? d.value : d.finger, by = ((m - from + MAX_FOCUS * 1.5) % MAX_FOCUS + MAX_FOCUS) % MAX_FOCUS - MAX_FOCUS / 2; // the short way round
    d.finger = first && Math.abs(by) > 12 ? m : from + by; // a touch further off goes straight there
    const at = Math.max(MIN_FOCUS, Math.min(MAX_FOCUS, d.finger)), v = clampMins(at), off = at - v; // it stops at both ends
    d.target = v + Math.sign(off) * HALF * Math.pow(Math.abs(off) / HALF, 2.2); // held near the step, then over
    to(v); run();
    return true;
  };
  const drop = () => { if (d.held) { d.held = false; d.target = d.value; run(); } };
  return (
    <div className="dial" role="slider" tabIndex={0} aria-label="Minutes" aria-valuemin={MIN_FOCUS} aria-valuemax={MAX_FOCUS} aria-valuenow={mins}
      onKeyDown={e => { const n = ['ArrowRight', 'ArrowUp'].includes(e.key) ? STEP : ['ArrowLeft', 'ArrowDown'].includes(e.key) ? -STEP : 0; if (n) { e.preventDefault(); to(clampMins(mins + n)); d.target = d.value; run(); } }}>
      <svg ref={svg} viewBox="0 0 300 300" onPointerDown={e => { if (turn(e, true)) { d.held = true; e.currentTarget.setPointerCapture(e.pointerId); } }} onPointerMove={e => { if (d.held) turn(e); }} onPointerUp={drop} onPointerCancel={drop}>
        <defs><linearGradient id="dialg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb070" /><stop offset="1" stopColor="var(--orange)" /></linearGradient></defs>
        {Array.from({ length: TICKS }, (_, i) => <path key={i} className={'dial-t' + (i * STEP <= mins ? ' in' : '')} />)}
        <circle cx={C} cy={C} r={R} className="dial-track" />
        <path className="dial-arc" />
        <circle cx={C} cy={C + 5} r="94" className="dial-lip" /><circle cx={C} cy={C} r="94" className="dial-face" />
        <g className="dial-grip"><circle cy="3" r="17" className="dial-klip" /><circle r="17" className="dial-knob" /><circle r="5" className="dial-dot" /></g>
      </svg>
      <div className="dial-num"><b ref={num}>{mins}</b><span>min</span></div>
    </div>
  );
}

// The session: black, the time, a thin line and what it's for. Nothing else, so there is nothing to look at. Left
// alone for 8 seconds it dims and even the seconds go; a touch brings them back. No pause, no buzz or sound halfway.
const DIM_MS = 8000;

export function FocusRun({ a }: { a: ActiveFocus }) {
  const fs = useApp().focus;
  const [, setTick] = useState(0);
  const [presses, setPresses] = useState(0);
  const ended = useRef(false);
  const [dim, setDim] = useState(false);
  const dimTimer = useRef(0);
  const wake = () => { setDim(false); clearTimeout(dimTimer.current); dimTimer.current = window.setTimeout(() => setDim(true), DIM_MS); };
  const resetTimer = useRef(0);
  const left = remainingMs(a);
  const total = a.planned * 60000;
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
    wake();
    return () => clearTimeout(dimTimer.current);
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
    <motion.main className={'focus-run' + (dim ? ' dim' : '')} onPointerDown={wake} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
      <div className="run-mid">
        {dim && left > 60000 ? <b key="m" className="run-time">{Math.ceil(left / 60000)}<small>min</small></b> : <b key="s" className="run-time">{mm}:{String(ss).padStart(2, '0')}</b>}
        <i className="run-line" aria-hidden="true"><i style={{ transform: `scaleX(${1 - left / total})` }} /></i>
        <span className="run-task">{a.label}</span>
      </div>
      <p className="run-note">{!isNative ? 'Phone lock works in the Android app' : fs.wholePhone !== false ? 'Your phone is locked until it’s done' : 'Social apps are locked until it’s done'}{!(fs.silence && fs.blockCalls) && '. Calls still work'}</p>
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
