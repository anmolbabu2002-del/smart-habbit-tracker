// The climb on Today. One moment at a time: a tick only gives its vote. When the day is finished, the streak
// has its show first, and then at most one more thing: a peak reached, or (most days) a small window where
// the line grows. If the day already had a second big moment (the flame evolved, a perfect week), it waits
// for the next time the app is opened. Nothing to press. Left without watching? It plays once when you're back, also days
// later: one climb, as short as any other.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../lib/store';
import { goalOf, missedFrom, reached } from '../lib/climb';
import { party, useParty, type Party } from '../lib/celebrate';
import { play } from '../lib/sound';
import type { Tab } from '../components/TabBar';
import { PeakArt, closeCam, growMs, onLeft, placeArt, spotOf, type Cam } from './Peak';
import { Height } from './Height';
import { fullDay, gained, meters, sawToday, seenHeight, seenToday, takeReached, useClimb } from './useClimb';

export function ClimbHost({ tab, busy }: { tab: Tab; busy: boolean }) {
  const s = useApp(), t = useClimb(s), shown = useParty(), [peek, setPeek] = useState(false), was = useRef<Party | undefined>(undefined), big = useRef(0), [opened, open] = useState(0);
  useEffect(() => { const v = () => { if (document.hidden) big.current = 0; else open(n => n + 1); }; document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v); }, []);
  useEffect(() => { big.current = 0; }, [t.done]); // counts the big moments since the last tick
  const seen = seenToday(s), full = fullDay(t), got = s.climb ? reached(s) : [], missed = missedFrom(s, t) != null, from = useRef(t.start), at = seenHeight(s, t); if (at < t.now) from.current = at;
  const places = got.length, ripe = full || got.some(p => p.m <= t.start); // reached in the middle of a day: celebrated when the day is finished (or the next day)
  useEffect(() => {
    const after = !!was.current; if (shown && shown !== was.current) big.current += shown.kind === 'allDone' && shown.evolvedTo !== undefined ? 2 : 1; was.current = shown;
    if (shown || busy || document.hidden || !s.climb || peek) return;
    if (t.done < seen) { sawToday(t); return; } // undone
    if (t.done > seen && t.now <= seenHeight(s, t)) { sawToday(t); return; } // nothing new to climb
    if (big.current >= 2) return;
    const later = (ms: number, f: () => void) => { const x = window.setTimeout(f, ms); return () => clearTimeout(x); }, soon = after ? 250 : full ? 2600 : 900; // a finished day's own show opens at 1.35 s
    const summit = () => { sawToday(t); const m = takeReached(); if (m) party({ kind: 'summit', m }); };
    if (tab === 'today' && places && ripe) return later(soon, summit);
    if (tab === 'today' && (missed || (full && t.done > seen))) return later(soon, () => setPeek(true));
    if (tab === 'climb' && places && !missed && t.done === seen) { const { peak, base } = goalOf(s, t.now); return later(growMs(peak, base, from.current, t.now) + 1100, summit); }; // the line gets to the top first
  }, [shown, busy, tab, seen, t.done, places, ripe, peek, full, missed, s.climb, opened]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tab !== 'today' || !(full || missed)) setPeek(false); }, [tab, full]); // eslint-disable-line react-hooks/exhaustive-deps -- left Today, or took the last tick back (once it's watched, missed is over, but the window stays a moment)
  return <AnimatePresence>{peek && !shown && !busy && <Peek key={t.day} onDone={() => setPeek(false)} />}</AnimatePresence>;
}

function Peek({ onDone }: { onDone: () => void }) {
  const s = useApp(), t = useClimb(s), { peak, base } = goalOf(s, t.now), [from] = useState(() => seenHeight(s, t)), [m, setM] = useState(from), ms = useRef(1700), done = useRef(onDone); done.current = onDone;
  const box = useRef<HTMLButtonElement>(null), [cam, setCam] = useState<Cam | null>(null), spot = spotOf(peak, base, m), aim = spotOf(peak, base, t.now), art = placeArt(peak, spot.n), left = onLeft(placeArt(peak, aim.n), aim.u); // on the left of the mountain, the words go to the right
  useLayoutEffect(() => { const c = closeCam(box.current!.clientWidth, box.current!.clientHeight); setCam(() => c); }, []);
  if (t.now > m) ms.current = growMs(peak, base, m, t.now);
  useEffect(() => { const a = window.setTimeout(() => { play('camp'); setM(t.now); }, 480), b = window.setTimeout(() => sawToday(t), 480 + ms.current), c = window.setTimeout(() => done.current(), 480 + ms.current + 1700); return () => { clearTimeout(a); clearTimeout(b); clearTimeout(c); }; }, [t.now, t.done]);
  return <motion.button ref={box} type="button" className={'peek' + (art.dark ? ' dark' : '') + (left ? ' flip' : '')} aria-label={`${meters(t.now)} up. See the climb`} initial={{ y: -270, opacity: 0.6 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -280, transition: { duration: 0.28, ease: 'easeIn' } }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}
    onClick={() => { sawToday(t); onDone(); window.dispatchEvent(new CustomEvent('ultradian:tab', { detail: 'climb' })); }}>
    {cam && <PeakArt peak={peak} base={base} m={m} next={t.now} z={1.06} cam={cam} />}
    <i className="peek-veil" style={{ background: `linear-gradient(${left ? 260 : 100}deg, ${art.dark ? art.sky : art.mist} 18%, transparent 58%)` }} />
    <span className="peek-say"><b><Height to={m} ms={ms.current} /> m</b><i>{gained(s, t, from)}</i></span>
  </motion.button>;
}
