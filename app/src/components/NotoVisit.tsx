// Noto pays a habit a visit: it hops off the Today card, lands beside the next thing to do, pulls out a big
// foam finger, pokes its button (which presses in under the finger) and says one short line, then waves
// and hops home. Tapping Noto or its line sends it home; only the habit's own button does the habit.
//
// The jump is one transform animation that the phone's compositor runs by itself, so it stays smooth even
// while the app is still busy loading. Nothing on Today redraws while it's in the air.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { NotoActor, stillMotion as still, type Act } from './NotoActor';
import { planVisit, visitDue, visitEnded, type Visit, type Trip, type Outcome } from '../lib/visit';
import { at, hop, pop } from '../lib/noto/act';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import type { Habit } from '../lib/types';

type Pt = { x: number; y: number };
type Phase = 'out' | 'talk' | 'cheer' | 'bye' | 'back';
const SIZE = 50, ART = 78, TALK_MS = 7000, BYE_MS = 750;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

// ── the jump ──
type Flight = { frames: Keyframe[]; ms: number };
const frame = (x: number, y: number, rot = 0, sx = 1, sy = 1): Keyframe => ({
  // turns around its middle, squashes from its feet
  transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(25px, 50px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) translateY(-22px) rotate(${rot.toFixed(1)}deg) translate(-25px, -28px)`
});
/** A real jump: a crouch, then the curve a thrown ball takes, stretching with speed */
function arc(a: Pt, b: Pt, o: { rise?: number; from?: number; to?: number; turn?: (v: number) => number; crouch?: boolean } = {}): Flight {
  const dx = b.x - a.x, dy = b.y - a.y, rise = o.rise ?? 44, D = Math.abs(dy), k = D + 2 * rise + 2 * Math.sqrt(rise * D + rise * rise);
  const air = Math.min(820, 520 + k * 0.55), crouch = o.crouch === false ? 0 : 150, ms = air + crouch, s0 = o.from ?? 1, s1 = o.to ?? 1, frames: Keyframe[] = [];
  const N = Math.round(ms / 28);
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * ms;
    if (t < crouch) { const q = Math.sin((t / crouch) * Math.PI * 0.62) * 0.2; frames.push(frame(a.x, a.y, 0, s0 * (1 + q * 0.7), s0 * (1 - q))); continue; }
    const v = (t - crouch) / air, speed = Math.abs(dy - k * (1 - 2 * v)) / (D + k), s = s0 + (s1 - s0) * v, st = speed * 0.13 * Math.min(1, v * 8);
    frames.push(frame(a.x + dx * v, a.y + dy * v - k * v * (1 - v), o.turn ? o.turn(v) : Math.sin(v * Math.PI) * (dx > 0 ? 9 : -9), s * (1 - st * 0.7), s * (1 + st)));
  }
  return { frames, ms };
}
function flight(trip: Trip | 'home', a: Pt, b: Pt): Flight {
  const ease = (v: number) => v * v * (3 - 2 * v);
  switch (trip) {
    case 'flip': return arc(a, b, { rise: 60, from: 1.16, turn: v => (b.x > a.x ? 360 : -360) * ease(Math.min(1, v * 1.12)) });
    case 'bounce': { // off the card, one bounce on the way, then there
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 14 }, one = arc(a, m, { rise: 30, from: 1.16 }), two = arc(m, b, { rise: 38 }), ms = one.ms + two.ms;
      return { ms, frames: [...one.frames.map((f, i) => ({ ...f, offset: (one.ms / ms) * (i / (one.frames.length - 1)) })), ...two.frames.slice(1).map((f, i) => ({ ...f, offset: one.ms / ms + (two.ms / ms) * ((i + 1) / (two.frames.length - 1)) }))] };
    }
    case 'glide': return arc(a, b, { rise: 20, from: 1.16, turn: v => Math.sin(v * Math.PI * 2) * 12 });
    case 'peek': return { ms: 520, frames: Array.from({ length: 19 }, (_, i) => { const u = i / 18, c = 1.5, e = 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; return frame(a.x + (b.x - a.x) * e, b.y - Math.sin(u * Math.PI) * 10, (1 - e) * -22); }) };
    case 'home': return arc(a, b, { rise: 34, to: 1.16 });
    default: return arc(a, b, { from: 1.16 });
  }
}

// ── the acting ──
const POKES = [1.15, 1.6, 3.45, 3.9, 5.75, 6.2]; // when the finger reaches the button (s after landing)
const HIT = (t: number) => POKES.reduce((m, p) => Math.max(m, at(t, [[p - 0.2, 0], [p, 1], [p + 0.24, 0]])), 0);
const finger = <g stroke="#c9531a" strokeWidth="2.6" strokeLinejoin="round">
  <rect x="6" y="-8.5" width="42" height="17" rx="8.5" fill="#ff8c42" />
  <rect x="-1" y="-22" width="13" height="20" rx="6.5" fill="#ff8c42" transform="rotate(-14 5 -8)" />
  <rect x="-13" y="-14" width="31" height="30" rx="10" fill="#ff8c42" />
  <path d="M5 -3H13M5 4.5H13" fill="none" strokeLinecap="round" />
  <rect x="-19" y="-12" width="9" height="26" rx="4.5" fill="#ffffff" />
</g>;
const airborne = (toRight: number): Act => ({ f: { eyeOpen: 1.15, browY: 0.8, mouthOpen: 0.4, mouthSmile: 0.9, tongue: 0.4, gazeX: toRight, gazeY: 0.7, armL: 96, armR: 96 } });
const SCENES: Record<Phase, (t: number) => Act> = {
  out: () => airborne(0.8),
  // lands, sees you, out comes the finger: poke poke... "well?"
  talk: t => {
    const p = HIT(t), you = POKES.some((q, i) => i % 2 && t > q + 0.35 && t < q + 1.35) || t < 0.6;
    return {
      f: { squash: at(t, [[0, 0.24], [0.13, -0.1], [0.27, 0.05], [0.4, 0]]) + p * 0.05, tilt: at(t, [[0.5, 0], [0.8, 5]]) + p * 9, armL: at(t, [[0, 80], [0.35, 20], [0.8, 34]]) + p * 22, armR: at(t, [[0, 80], [0.35, 30], [0.75, 62]]),
        gazeX: you ? -0.1 : 1, gazeY: you ? 0 : 1, eyeOpen: t % 3.1 > 2.95 ? 0 : 1.05, browY: at(t, [[0.5, 0.3], [0.8, 0.8]]) - p * 0.7, mouthSmile: 0.85, mouthOpen: 0.22 + p * 0.25, tongue: 0.3, mouthWide: 1.05 },
      held: <g transform={`rotate(${(62 + p * 6).toFixed(1)}) translate(${(p * 13 - 3).toFixed(1)} 0) scale(${pop(t, 0.42).toFixed(3)})`}>{finger}</g>
    };
  },
  // only when the habit really got done
  cheer: t => ({ f: { eyeOpen: 0, eyeHappy: 1, mouthOpen: 0.7, mouthSmile: 1, mouthWide: 1.15, tongue: 0.6, browY: 0.8, armL: 150 + Math.sin(t * 16) * 14, armR: 150 - Math.sin(t * 16) * 14, lift: hop(t, 0.06, 26, 0.46) + hop(t, 0.6, 18, 0.42), squash: at(t, [[0, 0.16], [0.08, -0.08], [0.5, 0.02], [0.56, 0.15], [0.66, -0.06], [1, 0.02], [1.06, 0.1], [1.2, 0]]) } }),
  // a small wave: "all yours"
  bye: t => ({ f: { mouthSmile: 0.8, eyeOpen: at(t, [[0.1, 1], [0.2, 0]]), eyeHappy: 1, tilt: at(t, [[0, 0], [0.2, -6]]), armL: at(t, [[0, 20], [0.18, 140]]) + Math.sin(t * 20) * 16 * at(t, [[0.15, 0], [0.25, 1]]), armR: 16 } }),
  back: () => ({ f: { mouthSmile: 0.7, gazeX: -0.7, gazeY: -0.8, armL: 70, armR: 70, browY: 0.3 } })
};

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

/** The page has stopped scrolling (two looks in the same place), so what's measured stays true */
async function settled(el: HTMLElement) {
  for (let i = 0, y = NaN; i < 14; i++) { await wait(70); const n = el.getBoundingClientRect().top; if (Math.abs(n - y) < 0.5) return; y = n; }
}

/** The habit's button goes down under Noto's finger, springs back, and a ring runs out of it */
function press(b: HTMLElement) {
  b.animate([{ transform: 'none' }, { transform: 'translateY(4px) scale(0.93)', offset: 0.22 }, { transform: 'translateY(-3px) scale(1.07)', offset: 0.55 }, { transform: 'none' }], { duration: 460, easing: 'ease-out' });
  b.animate([{ transform: 'scale(0.9)', opacity: 0.9 }, { transform: 'scale(1.55)', opacity: 0 }], { duration: 620, easing: 'ease-out', pseudoElement: '::before' });
}

export type VisitCtx = (h: Habit) => { left: number; streak: number; lit: boolean; plan?: { at?: number } };

export function NotoVisit({ targets, ctx, home, doneCount }: { targets: Habit[]; ctx: VisitCtx; home: RefObject<HTMLElement | null>; doneCount: number }) {
  const layer = useRef<HTMLDivElement>(null);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [phase, setPhase] = useState<Phase>('out');
  const body = useRef<HTMLDivElement>(null);
  const jump = useRef<Flight | null>(null);
  // on the card Noto's seat is empty while he's out. Set straight on the element: no redraw of Today
  const setAway = (on: boolean) => { const c = home.current?.closest<HTMLElement>('.hero'); if (c) { if (on) c.dataset.away = '1'; else delete c.dataset.away; } };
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
    setVisit(null); setAway(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Hop back onto the card, noting how the visit went */
  const goHome = useCallback((how: Outcome) => {
    if (!busy.current) return;
    clear();
    visitEnded(how);
    const L = layer.current?.getBoundingClientRect(), H = home.current?.getBoundingClientRect();
    row.current?.classList.remove('nudged');
    if (!L || !H) { end(); return; }
    const leave = () => {
      const l = layer.current?.getBoundingClientRect(), h = home.current?.getBoundingClientRect(); // measured now: the page may have moved
      if (!l || !h) { end(); return; }
      const b = { x: h.left - l.left + (h.width - SIZE) / 2, y: h.top - l.top + (h.height - SIZE) / 2 }, f = flight('home', perch.current, b);
      jump.current = f;
      setTo(b); setPhase('back');
      play('whoosh');
      later(end, still() ? 0 : f.ms);
    };
    if (how === 'ignored' && !still()) { setPhase('bye'); later(leave, BYE_MS); } else leave();
  }, [end, home]);

  const start = useCallback(async (force = false) => {
    if (busy.current || document.hidden || document.querySelector('.sheet-wrap, .party')) return;
    if (document.querySelector('.peek')) { later(() => void start(force), 1200); return; } // one thing at a time: first the climb
    if (!force && home.current?.closest<HTMLElement>('.hero')?.dataset.say) { later(() => void start(), 400); return; } // Noto is saying something on the card: that first (NotoSays)
    const h = latest.current.targets[0];
    if (!h || !visitDue(force)) return;
    const el = document.querySelector<HTMLElement>(`[data-habit="${h.id}"]`), homeEl = home.current;
    if (!el || !homeEl || !layer.current) return;
    busy.current = true;
    const r0 = el.getBoundingClientRect();
    if (r0.top < 60 || r0.bottom > innerHeight - 110) { el.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); await settled(el); }
    if (!busy.current || !layer.current) return;
    const L = layer.current.getBoundingClientRect(), H = homeEl.getBoundingClientRect(), R = el.getBoundingClientRect();
    const btn = el.querySelector('.habit-go, .check-done')?.getBoundingClientRect();
    const a = { x: H.left - L.left + (H.width - SIZE) / 2, y: H.top - L.top + (H.height - SIZE) / 2 };
    // sits on the row's top edge just left of its button, so it can point down at it
    const b = { x: (btn ? btn.left : R.right - 64) - L.left - SIZE + 2, y: R.top - L.top - SIZE * 0.78 };
    const v = planVisit(h, latest.current.ctx(h));
    row.current = el;
    const f = flight(v.trip, v.trip === 'peek' ? { x: L.width + 6, y: b.y } : a, b);
    jump.current = f; setTo(b); perch.current = b;
    setTitle(fit(v.lines, b.x - 10, layer.current));
    setVisit(v);
    setPhase('out');
    setAway(true);
    play('whoosh');
    const trip = still() ? 0 : f.ms;
    later(() => { setPhase('talk'); play('pop'); haptic.tap(); el.classList.add('nudged'); }, trip);
    const go = el.querySelector<HTMLElement>('.habit-go');
    if (go && !still()) POKES.forEach(p => later(() => press(go), trip + p * 1000 - 20));
    later(() => goHome('ignored'), trip + TALK_MS);
  }, [goHome, home]); // eslint-disable-line react-hooks/exhaustive-deps

  // on open, and each time you come back to the app
  useEffect(() => {
    // once the app has finished opening: when it goes quiet, or after 3 seconds at the latest
    const idle = typeof requestIdleCallback === 'function' ? (f: () => void) => { requestIdleCallback(f, { timeout: 1500 }); } : (f: () => void) => f();
    const t = window.setTimeout(() => idle(() => void start()), 1500);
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
      later(() => goHome('done'), 1250);
    }
    seenDone.current = doneCount;
  }, [doneCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // the jump, handed to the compositor in one piece
  useLayoutEffect(() => {
    const f = jump.current;
    if (!visit || !f || !body.current || still() || (phase !== 'out' && phase !== 'back')) return;
    jump.current = null;
    body.current.animate(f.frames, { duration: f.ms, easing: 'linear', fill: 'backwards' });
  }, [visit, phase, to]);

  const talking = phase === 'talk' || phase === 'cheer' || phase === 'bye';
  return (
    <div className="nv-layer" ref={layer}>
      {visit && (
        <div ref={body} className={'nv' + (phase === 'back' ? ' homeward' : '')} style={{ width: SIZE, height: SIZE, transform: `translate3d(${to.x}px, ${to.y}px, 0)` }}>
          <button type="button" className="nv-body" onClick={() => { play('tap'); goHome('shooed'); }} aria-label="Send Noto home">
            <NotoActor key={phase} size={ART} draw={SCENES[phase]} fps={talking ? 40 : 1} pose={phase === 'talk' ? 1.15 : 0} />
          </button>
          {phase === 'talk' && !still() && <span className="nv-fx"><i className="nv-puff p1" /><i className="nv-puff p2" /><i className="nv-puff p3" /></span>}
        </div>
      )}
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
