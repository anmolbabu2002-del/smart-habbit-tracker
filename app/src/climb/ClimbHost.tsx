// Makes the climb happen by itself, wherever you ticked: a small window on Today shows Noto climbing
// that part (and, after the last one, the tent and its light). A place reached gets its party. Nothing to press.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../lib/store';
import { partAt, reached } from '../lib/climb';
import { party, useParty } from '../lib/celebrate';
import type { Tab } from '../components/TabBar';
import { ClimbScene, type SceneRef } from './ClimbScene';
import { Height } from './Height';
import { fullDay, sawToday, seenToday, startAt, takeReached, useClimb } from './useClimb';

export function ClimbHost({ tab, busy }: { tab: Tab; busy: boolean }) {
  const s = useApp(), { t } = useClimb(s), shown = useParty(), [peek, setPeek] = useState(false), was = useRef(false), [, wake] = useState(0);
  useEffect(() => { const v = () => wake(n => n + 1); document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v); }, []);
  const seen = seenToday(s), parts = partAt(t.done, t.of), saw = partAt(Math.min(seen, t.of), t.of), full = fullDay(t), got = s.climb ? reached(s).length : 0;
  useEffect(() => {
    const after = was.current; was.current = !!shown;
    if (shown || busy || document.hidden || !s.climb || peek) return;
    if (t.done < seen) { sawToday(t.done); return; } // undone
    let x = 0;
    if (tab === 'today' && parts > saw) x = window.setTimeout(() => setPeek(true), after ? 250 : full ? 2600 : 1500); // once the bar has jumped and Noto cheered; a finished day's own show comes first (at 1.35 s)
    else if (got && parts === saw) x = window.setTimeout(() => { const r = takeReached(); if (r) party({ kind: 'summit', ...r }); }, after ? 120 : 700);
    return () => clearTimeout(x);
  }, [shown, busy, tab, parts, saw, seen, t.done, got, peek, full, s.climb]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tab !== 'today') setPeek(false); }, [tab]);
  return <AnimatePresence>{peek && !shown && !busy && <Peek key={t.day + t.of} from={startAt(saw, parts)} onDone={() => setPeek(false)} />}</AnimatePresence>;
}

function Peek({ from, onDone }: { from: number; onDone: () => void }) {
  const s = useApp(), { t, past } = useClimb(s), parts = partAt(t.done, t.of), scene = useRef<SceneRef>(null), here = useRef(from), run = useRef(false), out = useRef(0), start = useRef(from);
  const [at, setAt] = useState(from), [ready, setReady] = useState(false), m = t.start + Math.round((t.now - t.start) * (parts ? at / parts : 1));
  useEffect(() => { // ticked again while it's open: Noto just keeps going
    if (!ready || run.current) return; clearTimeout(out.current);
    if (parts <= here.current) { sawToday(t.done); out.current = window.setTimeout(onDone, 1500); return; }
    run.current = true; const n = parts - here.current;
    void scene.current?.climb(n, left => { here.current = parts - left; setAt(parts - left); }).then(async () => { if (fullDay(t)) await scene.current?.evening(); run.current = false; sawToday(t.done); setReady(r => r); out.current = window.setTimeout(onDone, 1500); });
  }, [ready, parts, at]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const x = window.setTimeout(onDone, 18000); return () => { clearTimeout(x); clearTimeout(out.current); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <motion.button type="button" className="peek" aria-label="See the climb" initial={{ y: -270, opacity: 0.6 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -280, transition: { duration: 0.28, ease: 'easeIn' } }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}
    onClick={() => { sawToday(at >= parts ? t.done : 0); onDone(); window.dispatchEvent(new CustomEvent('ultradian:tab', { detail: 'climb' })); }}>
    <ClimbScene ref={scene} t={t} past={past.slice(0, 2)} from={start.current} aim={0.8} last={[...t.habits].sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0)).at(-1)?.id} onReady={() => setTimeout(() => setReady(true), 240)} />
    <b className="peek-m"><Height to={m} /> m</b>
  </motion.button>;
}
