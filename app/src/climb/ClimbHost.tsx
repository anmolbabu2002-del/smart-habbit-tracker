// The climb on Today. One moment at a time: a tick only gives its vote. When the day is finished, the streak
// has its show first, and then at most one more thing: a peak reached, or (most days) a small window where
// the line grows. If the day already had a second big moment (the flame evolved, a perfect week), it waits
// for the next time the app is opened. Nothing to press.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../lib/store';
import { goalOf, reached } from '../lib/climb';
import { party, useParty, type Party } from '../lib/celebrate';
import { play } from '../lib/sound';
import type { Tab } from '../components/TabBar';
import { PH, PW, PeakArt, artOf, farUp, growMs, lightOf, spotOf } from './Peak';
import { Height } from './Height';
import { fullDay, meters, sawToday, seenHeight, seenToday, takeReached, useClimb } from './useClimb';

export function ClimbHost({ tab, busy }: { tab: Tab; busy: boolean }) {
  const s = useApp(), t = useClimb(s), shown = useParty(), [peek, setPeek] = useState(false), was = useRef<Party | undefined>(undefined), big = useRef(0), [opened, open] = useState(0);
  useEffect(() => { const v = () => { if (document.hidden) big.current = 0; else open(n => n + 1); }; document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v); }, []);
  useEffect(() => { big.current = 0; }, [t.done]); // counts the big moments since the last tick
  const seen = seenToday(s), full = fullDay(t), got = s.climb ? reached(s) : [];
  const places = got.length, ripe = full || got.some(p => p.m <= t.start); // reached in the middle of a day: celebrated when the day is finished (or the next day)
  useEffect(() => {
    const after = !!was.current; if (shown && shown !== was.current) big.current += shown.kind === 'allDone' && shown.evolvedTo !== undefined ? 2 : 1; was.current = shown;
    if (shown || busy || document.hidden || !s.climb || peek) return;
    if (t.done < seen) { sawToday(t.done); return; } // undone
    if (big.current >= 2) return;
    const later = (ms: number, f: () => void) => { const x = window.setTimeout(f, ms); return () => clearTimeout(x); }, soon = after ? 250 : full ? 2600 : 900; // a finished day's own show opens at 1.35 s
    const summit = () => { sawToday(t.done); const m = takeReached(); if (m) party({ kind: 'summit', m }); };
    if (tab === 'today' && places && ripe) return later(soon, summit);
    if (tab === 'today' && full && t.done > seen) return later(soon, () => setPeek(true));
    if (tab === 'climb' && places && t.done === seen) { const { peak, base } = goalOf(s, t.now); return later(growMs(peak, base, t.start, t.now) + 1100, summit); }; // the line gets to the top first
  }, [shown, busy, tab, seen, t.done, places, ripe, peek, full, s.climb, opened]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tab !== 'today' || !full) setPeek(false); }, [tab, full]); // left Today, or took the last tick back
  return <AnimatePresence>{peek && !shown && !busy && <Peek key={t.day} onDone={() => setPeek(false)} />}</AnimatePresence>;
}

const ZOOM = 1.75;
function Peek({ onDone }: { onDone: () => void }) {
  const s = useApp(), t = useClimb(s), { peak, base } = goalOf(s, t.now), art = artOf(peak), light = lightOf(peak, farUp(t.now, base, peak.m)), [m, setM] = useState(() => seenHeight(s, t)), ms = useRef(1700), done = useRef(onDone); done.current = onDone;
  const box = useRef<HTMLButtonElement>(null), [at, setAt] = useState<{ k: number; x: number; y: number } | null>(null), here = art.way[Math.round(spotOf(peak, base, t.now) * (art.way.length - 1))], left = here[0] < 190; // on the left of the mountain, the words go to the right
  useLayoutEffect(() => { // close to where you are, and never past the picture's edge
    const w = box.current!.clientWidth, h = box.current!.clientHeight, k = w / PW * ZOOM, p = here, keep = (v: number, min: number) => Math.min(0, Math.max(min, v));
    setAt({ k, x: keep(w * (left ? 0.3 : 0.7) - p[0] * k, w - PW * k), y: keep(h * 0.6 - p[1] * k, h - PH * k) });
  }, [peak.m]); // eslint-disable-line react-hooks/exhaustive-deps
  if (t.now > m) ms.current = growMs(peak, base, m, t.now);
  useEffect(() => { const a = window.setTimeout(() => { play('camp'); setM(t.now); }, 480), b = window.setTimeout(() => { sawToday(t.done); done.current(); }, 480 + ms.current + 1700); return () => { clearTimeout(a); clearTimeout(b); }; }, [t.now, t.done]);
  return <motion.button ref={box} type="button" className={'peek' + (art.dark ? ' dark' : '') + (left ? ' flip' : '')} aria-label={`${meters(t.now)} up. See the climb`} initial={{ y: -270, opacity: 0.6 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -280, transition: { duration: 0.28, ease: 'easeIn' } }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}
    onClick={() => { sawToday(t.done); onDone(); window.dispatchEvent(new CustomEvent('ultradian:tab', { detail: 'climb' })); }}>
    {at && <PeakArt peak={peak} base={base} m={m} z={0.98} style={{ left: at.x, top: at.y, width: PW * at.k, height: PH * at.k }} />}
    <i className="peek-veil" style={{ background: `linear-gradient(${left ? 260 : 100}deg, ${art.dark ? light.sky : light.mist} 18%, transparent 58%)` }} />
    <span className="peek-say"><b><Height to={m} ms={ms.current} /> m</b><i>+{meters(t.now - t.start)} today</i></span>
  </motion.button>;
}
