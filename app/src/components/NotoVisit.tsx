// Noto pays a habit a visit: it hops off the Today card, lands on the next thing to do, waves or points at
// its button and says one short line, then hops home after a few seconds. Tapping Noto or its line sends
// it home; only the habit's own button does the habit.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mascot, type Arms } from './Mascot';
import { planVisit, visitDue, visitEnded, type Visit, type Trip, type Outcome } from '../lib/visit';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import type { Habit } from '../lib/types';

type Pt = { x: number; y: number };
type Phase = 'out' | 'talk' | 'cheer' | 'back';
const SIZE = 50, TALK_MS = 6500;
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
    case 'peek': return { a: { x: [a.x, b.x - 10, b.x], y: [b.y, b.y - 12, b.y], rotate: [-25, 10, 0], scale: [1, 1, 1] }, t: { duration: 0.9, times: [0, 0.7, 1], ease: 'easeOut' as const } };
    case 'home': return { a: { x: [a.x, mx, b.x], y: [a.y, top, b.y], rotate: [0, 10, 0], scale: [1, 1.05, 1.16] }, t: { duration: 0.7, times: [0, 0.45, 1], ease: 'easeInOut' as const } };
    default: return { a: { x: [a.x, mx, b.x], y: [a.y, top, b.y], rotate: [0, -12, 0], scale: [1.16, 1, 1] }, t: { duration: 0.8, times: [0, 0.45, 1], ease: 'easeInOut' as const } };
  }
}

/** The first line that fits on one line in `room` px; failing that, the habit's name cut to fit */
function fit(lines: string[], room: number, host: HTMLElement) {
  const m = document.createElement('span');
  m.className = 'nv-bubble nv-measure';
  const b = document.createElement('b'); m.appendChild(b); host.appendChild(m);
  const pad = 30; // the bubble's padding and border
  const w = (t: string) => { b.textContent = t; return b.getBoundingClientRect().width + pad; };
  let out = lines.find(t => w(t) <= room);
  if (!out) {
    // whole words only: "Drink two full litres…", never "Drink two full litres of wate…"
    const words = lines[lines.length - 1].replace(/\?$/, '').split(/\s+/);
    while (words.length > 1 && w(`${words.join(' ')}…`) > room) words.pop();
    out = `${words.join(' ').replace(/[,.:;!-]+$/, '')}…`;
    if (w(out) > room) { let cut = out.slice(0, -1); while (cut.length > 4 && w(`${cut}…`) > room) cut = cut.slice(0, -1); out = `${cut.trimEnd()}…`; }
  }
  m.remove();
  return out;
}

export type VisitCtx = (h: Habit) => { left: number; streak: number; lit: boolean; plan?: { at?: number } };

export function NotoVisit({ targets, ctx, home, onAway, doneCount }: { targets: Habit[]; ctx: VisitCtx; home: RefObject<HTMLElement | null>; onAway: (away: boolean) => void; doneCount: number }) {
  const layer = useRef<HTMLDivElement>(null);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [phase, setPhase] = useState<Phase>('out');
  const [from, setFrom] = useState<Pt>({ x: 0, y: 0 });
  const [to, setTo] = useState<Pt>({ x: 0, y: 0 });
  const [title, setTitle] = useState('');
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
    setVisit(null); onAway(false);
  }, [onAway]);

  /** Hop back onto the card, noting how the visit went */
  const goHome = useCallback((how: Outcome) => {
    if (!busy.current) return;
    clear();
    visitEnded(how);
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
    const b = { x: (btn ? btn.left : R.right - 64) - L.left - SIZE + 2, y: R.top - L.top - SIZE * 0.78 };
    const v = planVisit(h, latest.current.ctx(h));
    row.current = el;
    setFrom(v.trip === 'peek' ? { x: L.width + 6, y: b.y } : a); setTo(b); perch.current = b;
    setTitle(fit(v.lines, b.x - 10, layer.current));
    setVisit(v);
    setPhase('out');
    onAway(true);
    play('whoosh');
    const trip = still() ? 0 : 1250;
    later(() => { setPhase('talk'); play('pop'); haptic.tap(); el.classList.add('nudged'); }, trip);
    later(() => goHome('ignored'), trip + TALK_MS);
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

  // you did it while Noto was standing there: a quick hooray, no words (the row says the rest), then home
  const seenDone = useRef(doneCount);
  useEffect(() => {
    if (doneCount > seenDone.current && visit && (phase === 'talk' || phase === 'out')) {
      clear(); row.current?.classList.remove('nudged');
      setPhase('cheer');
      later(() => goHome('done'), 1200);
    }
    seenDone.current = doneCount;
  }, [doneCount]); // eslint-disable-line react-hooks/exhaustive-deps

  const homeward = phase === 'back', trip = visit?.trip || 'hop';
  const f = useMemo(() => flight(homeward ? 'home' : trip, from, to), [homeward, trip, from, to]);
  const talking = phase === 'talk' || phase === 'cheer';
  // while it talks it always points at the habit's button: the only thing to press
  const arms: Arms = phase === 'talk' ? 'point' : 'up';
  const mood = phase === 'talk' ? visit?.mood || 'happy' : 'cheer';
  const quick = still();

  return (
    <div className="nv-layer" ref={layer}>
      {visit && (
        <motion.div key={phase === 'back' ? 'back' : 'out'} className="nv" style={{ width: SIZE, height: SIZE }}
          initial={quick ? false : { x: from.x, y: from.y, rotate: 0, scale: homeward ? 1 : 1.16 }} animate={quick ? { x: to.x, y: to.y, rotate: 0, scale: 1 } : f.a} transition={quick ? { duration: 0 } : f.t}>
          <button type="button" className={'nv-body' + (talking ? ' landed pose-' + (phase === 'cheer' ? 'cheer' : visit.pose) : '')} onClick={() => { play('tap'); goHome('shooed'); }} aria-label="Send Noto home">
            <Mascot size={SIZE} mood={mood} arms={arms} />
          </button>
          {phase === 'talk' && !quick && <span className="nv-fx">
            <i className="nv-puff p1" /><i className="nv-puff p2" /><i className="nv-puff p3" />
            <svg className="nv-spark s1" viewBox="0 0 24 24"><path d="M12 2c.7 5.3 2.7 7.3 8 8-5.3.7-7.3 2.7-8 8-.7-5.3-2.7-7.3-8-8 5.3-.7 7.3-2.7 8-8z" /></svg>
            <svg className="nv-spark s2" viewBox="0 0 24 24"><path d="M12 2c.7 5.3 2.7 7.3 8 8-5.3.7-7.3 2.7-8 8-.7-5.3-2.7-7.3-8-8 5.3-.7 7.3-2.7 8-8z" /></svg>
            <svg className="nv-spark s3" viewBox="0 0 24 24"><path d="M12 2c.7 5.3 2.7 7.3 8 8-5.3.7-7.3 2.7-8 8-.7-5.3-2.7-7.3-8-8 5.3-.7 7.3-2.7 8-8z" /></svg>
          </span>}
        </motion.div>
      )}
      {visit && phase === 'out' && !quick && visit.trip !== 'peek' && <span className="nv-dust" style={{ left: from.x + SIZE / 2, top: from.y + SIZE - 4 }}><i /><i /><i /></span>}
      <AnimatePresence>
        {visit && phase === 'talk' && (
          <motion.button key="say" type="button" className="nv-bubble"
            style={{ right: (layer.current?.clientWidth || 0) - to.x + 2, bottom: (layer.current?.clientHeight || 0) - to.y - SIZE * 0.8 + 6, maxWidth: Math.max(80, to.x - 10) }}
            initial={{ opacity: 0, scale: 0.4, x: 14 }} animate={{ opacity: 1, scale: 1, x: 0 }} exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.15 } }}
            transition={{ type: 'spring', stiffness: 520, damping: 24, delay: 0.12 }}
            onClick={() => { play('tap'); goHome('shooed'); }}>
            <b>{title}</b>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
