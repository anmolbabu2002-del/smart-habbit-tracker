// Noto pays a habit a visit: it hops off the Today card, lands on the next thing to do, waves or points at
// it and says one short line, then hops home. Tap the line to do the habit, tap Noto to send it home.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mascot, type Arms } from './Mascot';
import { planVisit, visitDue, cheerLine, type Visit, type Trip } from '../lib/visit';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import type { Habit } from '../lib/types';

type Pt = { x: number; y: number };
type Phase = 'out' | 'talk' | 'cheer' | 'back';
const SIZE = 50, TALK_MS = 5600;
const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/** The path through the air for each kind of trip */
function flight(trip: Trip | 'home', a: Pt, b: Pt) {
  const top = Math.min(a.y, b.y) - 70, mx = (a.x + b.x) / 2;
  switch (trip) {
    case 'flip': return { a: { x: [a.x, mx, b.x], y: [a.y, top, b.y], rotate: [0, -200, -360], scale: [1.16, 0.95, 1] }, t: { duration: 0.95, times: [0, 0.45, 1], ease: 'easeInOut' as const } };
    case 'bounce': {
      const my = (a.y + b.y) / 2;
      return { a: { x: [a.x, a.x + (b.x - a.x) * 0.25, mx, a.x + (b.x - a.x) * 0.75, b.x], y: [a.y, Math.min(a.y, my) - 46, my, Math.min(my, b.y) - 46, b.y], rotate: [0, -8, 0, 8, 0], scale: [1.16, 1.05, 1.02, 1, 1] }, t: { duration: 1.15, times: [0, 0.25, 0.5, 0.75, 1], ease: 'easeInOut' as const } };
    }
    case 'glide': return { a: { x: [a.x, a.x + (b.x - a.x) * 0.35, b.x], y: [a.y, a.y - 46, b.y], rotate: [0, 16, 0], scale: [1.16, 0.92, 1] }, t: { duration: 1.2, times: [0, 0.4, 1], ease: 'easeInOut' as const } };
    case 'home': return { a: { x: [a.x, mx, b.x], y: [a.y, top, b.y], rotate: [0, 10, 0], scale: [1, 1.05, 1.16] }, t: { duration: 0.7, times: [0, 0.45, 1], ease: 'easeInOut' as const } };
    default: return { a: { x: [a.x, mx, b.x], y: [a.y, top, b.y], rotate: [0, -12, 0], scale: [1.16, 1, 1] }, t: { duration: 0.8, times: [0, 0.45, 1], ease: 'easeInOut' as const } };
  }
}

export type VisitCtx = (h: Habit) => { left: number; streak: number; lit: boolean; plan?: { at?: number } };

export function NotoVisit({ targets, ctx, home, onAway, doneCount }: { targets: Habit[]; ctx: VisitCtx; home: RefObject<HTMLElement | null>; onAway: (away: boolean) => void; doneCount: number }) {
  const layer = useRef<HTMLDivElement>(null);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [phase, setPhase] = useState<Phase>('out');
  const [from, setFrom] = useState<Pt>({ x: 0, y: 0 });
  const [to, setTo] = useState<Pt>({ x: 0, y: 0 });
  const [cheer, setCheer] = useState('');
  const row = useRef<HTMLElement | null>(null);
  const timers = useRef<number[]>([]);
  const busy = useRef(false);
  const perch = useRef<Pt>({ x: 0, y: 0 });
  const latest = useRef({ targets, ctx });
  latest.current = { targets, ctx };

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  const end = useCallback(() => {
    clear();
    row.current?.classList.remove('nudged');
    row.current = null; busy.current = false;
    setVisit(null); setCheer(''); onAway(false);
  }, [onAway]);

  /** Hop back onto the card */
  const goHome = useCallback(() => {
    if (!busy.current) return;
    clear();
    const L = layer.current?.getBoundingClientRect(), H = home.current?.getBoundingClientRect();
    row.current?.classList.remove('nudged');
    if (!L || !H) { end(); return; }
    setFrom(perch.current); // from where it's standing
    setTo({ x: H.left - L.left + (H.width - SIZE) / 2, y: H.top - L.top + (H.height - SIZE) / 2 });
    setPhase('back');
    play('whoosh');
    later(end, still() ? 0 : 720);
  }, [end, home]);

  const start = useCallback(async (force = false) => {
    if (busy.current || document.hidden || document.querySelector('.sheet-wrap, .party')) return;
    const h = latest.current.targets[0];
    if (!h || !visitDue(force)) return;
    const el = document.querySelector<HTMLElement>(`[data-habit="${h.id}"]`), homeEl = home.current;
    if (!el || !homeEl || !layer.current) return;
    busy.current = true;
    const r0 = el.getBoundingClientRect();
    if (r0.top < 60 || r0.bottom > innerHeight - 110) { el.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); await wait(500); }
    if (!busy.current || !layer.current) return;
    const L = layer.current.getBoundingClientRect(), H = homeEl.getBoundingClientRect(), R = el.getBoundingClientRect();
    const btn = el.querySelector('.habit-go, .check-done')?.getBoundingClientRect();
    const a = { x: H.left - L.left + (H.width - SIZE) / 2, y: H.top - L.top + (H.height - SIZE) / 2 };
    // sits on the row's top edge just left of its button, so it can point down at it
    const b = { x: (btn ? btn.left : R.right - 64) - L.left - SIZE - 2, y: R.top - L.top - SIZE * 0.8 };
    row.current = el;
    setFrom(a); setTo(b); perch.current = b; setCheer('');
    setVisit(planVisit(h, latest.current.ctx(h)));
    setPhase('out');
    onAway(true);
    play('whoosh');
    const trip = still() ? 0 : 1250;
    later(() => { setPhase('talk'); play('pop'); haptic.tap(); el.classList.add('nudged'); }, trip);
    later(() => goHome(), trip + TALK_MS);
  }, [goHome, home, onAway]);

  // on open, and each time you come back to the app
  useEffect(() => {
    const t = window.setTimeout(() => void start(), 1500);
    const v = () => { if (document.visibilityState === 'visible') window.setTimeout(() => void start(), 1100); };
    const f = () => void start(true); // for testing: window.dispatchEvent(new Event('noto-visit'))
    document.addEventListener('visibilitychange', v);
    window.addEventListener('noto-visit', f);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', v); window.removeEventListener('noto-visit', f); clear(); };
  }, [start]);

  // you did it while Noto was standing there: a little party, then home
  const seenDone = useRef(doneCount);
  useEffect(() => {
    if (doneCount > seenDone.current && visit && (phase === 'talk' || phase === 'out')) {
      clear(); row.current?.classList.remove('nudged');
      setCheer(cheerLine()); setPhase('cheer');
      later(() => goHome(), 1700);
    }
    seenDone.current = doneCount;
  }, [doneCount]); // eslint-disable-line react-hooks/exhaustive-deps

  const doIt = () => {
    const go = row.current?.querySelector<HTMLElement>('.habit-go');
    if (!go) { goHome(); return; }
    go.click();
    later(() => { if (phase === 'talk') goHome(); }, 400); // a photo habit opens the camera: head home meanwhile
  };

  const homeward = phase === 'back', trip = visit?.trip || 'hop';
  const f = useMemo(() => flight(homeward ? 'home' : trip, from, to), [homeward, trip, from, to]);
  const talking = phase === 'talk' || phase === 'cheer';
  const arms: Arms = phase === 'cheer' || phase === 'out' || phase === 'back' ? 'up'
    : visit?.pose === 'lean' || visit?.pose === 'knock' ? 'point' : 'wave';
  const mood = phase === 'talk' ? visit?.mood || 'happy' : 'cheer';
  const quick = still();

  return (
    <div className="nv-layer" ref={layer}>
      {visit && (
        <motion.div key={phase === 'back' ? 'back' : 'out'} className="nv" style={{ width: SIZE, height: SIZE }}
          initial={quick ? false : { x: from.x, y: from.y, rotate: 0, scale: homeward ? 1 : 1.16 }} animate={quick ? { x: to.x, y: to.y, rotate: 0, scale: 1 } : f.a} transition={quick ? { duration: 0 } : f.t}>
          <button type="button" className={'nv-body' + (talking ? ' landed pose-' + (phase === 'cheer' ? 'cheer' : visit.pose) : '')} onClick={() => { play('tap'); goHome(); }} aria-label="Send Noto home">
            <Mascot size={SIZE} mood={mood} arms={arms} />
          </button>
          {talking && !quick && <span className="nv-fx" key={phase}>
            <i className="nv-puff p1" /><i className="nv-puff p2" /><i className="nv-puff p3" />
            <svg className="nv-spark s1" viewBox="0 0 24 24"><path d="M12 2c.7 5.3 2.7 7.3 8 8-5.3.7-7.3 2.7-8 8-.7-5.3-2.7-7.3-8-8 5.3-.7 7.3-2.7 8-8z" /></svg>
            <svg className="nv-spark s2" viewBox="0 0 24 24"><path d="M12 2c.7 5.3 2.7 7.3 8 8-5.3.7-7.3 2.7-8 8-.7-5.3-2.7-7.3-8-8 5.3-.7 7.3-2.7 8-8z" /></svg>
            <svg className="nv-spark s3" viewBox="0 0 24 24"><path d="M12 2c.7 5.3 2.7 7.3 8 8-5.3.7-7.3 2.7-8 8-.7-5.3-2.7-7.3-8-8 5.3-.7 7.3-2.7 8-8z" /></svg>
          </span>}
        </motion.div>
      )}
      {visit && phase === 'out' && !quick && <span className="nv-dust" style={{ left: from.x + SIZE / 2, top: from.y + SIZE - 4 }}><i /><i /><i /></span>}
      <AnimatePresence>
        {visit && talking && (
          <motion.button key={phase} type="button" className={'nv-bubble' + (phase === 'cheer' ? ' cheer' : '')}
            style={{ right: (layer.current?.clientWidth || 0) - to.x + 2, bottom: (layer.current?.clientHeight || 0) - to.y - SIZE * 0.8 + 6 }}
            initial={{ opacity: 0, scale: 0.4, x: 14 }} animate={{ opacity: 1, scale: 1, x: 0 }} exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.15 } }}
            transition={{ type: 'spring', stiffness: 520, damping: 24, delay: phase === 'talk' ? 0.12 : 0 }}
            onClick={() => { if (phase === 'talk') doIt(); }}>
            {phase === 'cheer' ? <b>{cheer}</b> : <><b>{visit.title}</b><span>{visit.line}</span></>}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
