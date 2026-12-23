// Makes the climb happen by itself, wherever you ticked: a small window on Today shows Noto climbing
// that part, a finished day ends at the camp, and a place reached gets its party. Nothing to press.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp, getState } from '../lib/store';
import { partAt, reached } from '../lib/climb';
import { party, useParty } from '../lib/celebrate';
import { climbToday } from '../lib/climb';
import type { Tab } from '../components/TabBar';
import { ClimbScene, type SceneRef } from './ClimbScene';
import { Height } from './CampNight';
import { fullDay, sawToday, seenToday, takeReached, useClimb } from './useClimb';

export function ClimbHost({ tab, busy }: { tab: Tab; busy: boolean }) {
  const s = useApp(), { t } = useClimb(s), shown = useParty(), [peek, setPeek] = useState(false), was = useRef(false), [, wake] = useState(0);
  useEffect(() => { const v = () => wake(n => n + 1); document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v); }, []);
  const parts = partAt(t.done, t.of), saw = partAt(Math.min(seenToday(s), t.of), t.of), full = fullDay(t), camp = full && s.climb?.camp !== t.day, got = s.climb ? reached(s).length : 0;
  useEffect(() => {
    const after = was.current; was.current = !!shown;
    if (shown || busy || document.hidden || !s.climb || peek) return;
    if (parts < saw || t.done < seenToday(s)) { sawToday(t.done); return; } // undone
    let x = 0;
    if (tab !== 'climb' && camp) x = window.setTimeout(() => { const n = climbToday(getState()); if (fullDay(n)) party({ kind: 'camp', day: n.day, from: partAt(Math.min(seenToday(getState()), n.of), n.of) }); }, after ? 120 : 2600); // (the day's own party comes first, at 1.35 s)
    else if (got && parts === saw && !camp) x = window.setTimeout(() => { const r = takeReached(); if (r) party({ kind: 'summit', ...r }); }, after ? 120 : 700);
    else if (tab === 'today' && parts > saw && !full) x = window.setTimeout(() => setPeek(true), 1500); // once the bar has jumped and Noto cheered
    return () => clearTimeout(x);
  }, [shown, busy, tab, parts, saw, t.done, camp, got, peek, full, s.climb]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tab !== 'today' || full) setPeek(false); }, [tab, full]);
  return <AnimatePresence>{peek && !shown && !busy && <Peek key={t.day + t.of} from={saw} onDone={() => setPeek(false)} />}</AnimatePresence>;
}

function Peek({ from, onDone }: { from: number; onDone: () => void }) {
  const s = useApp(), { t, past } = useClimb(s), parts = partAt(t.done, t.of), scene = useRef<SceneRef>(null), here = useRef(from), run = useRef(false), out = useRef(0), start = useRef(from);
  const [at, setAt] = useState(from), [ready, setReady] = useState(false), m = t.start + Math.round((t.now - t.start) * (parts ? at / parts : 1));
  useEffect(() => { // ticked again while it's open: Noto just keeps going
    if (!ready || run.current) return; clearTimeout(out.current);
    if (parts <= here.current) { sawToday(t.done); out.current = window.setTimeout(onDone, 1500); return; }
    run.current = true; const n = parts - here.current;
    void scene.current?.climb(n, left => { here.current = parts - left; setAt(parts - left); }).then(() => { run.current = false; sawToday(t.done); setReady(r => r); out.current = window.setTimeout(onDone, 1500); });
  }, [ready, parts, at]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const x = window.setTimeout(onDone, 14000); return () => { clearTimeout(x); clearTimeout(out.current); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <motion.button type="button" className="peek" aria-label="See the climb" initial={{ y: -270, opacity: 0.6 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -280, transition: { duration: 0.28, ease: 'easeIn' } }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}
    onClick={() => { sawToday(at >= parts ? t.done : 0); onDone(); window.dispatchEvent(new CustomEvent('ultradian:tab', { detail: 'climb' })); }}>
    <ClimbScene ref={scene} t={t} past={past.slice(0, 2)} from={start.current} aim={0.8} last={[...t.habits].sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0)).at(-1)?.id} onReady={() => setTimeout(() => setReady(true), 240)} />
    <b className="peek-m"><Height to={m} /> m</b>
  </motion.button>;
}
