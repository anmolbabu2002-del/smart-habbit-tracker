// The day is finished: Noto climbs the last part, it gets dark, and the camp lights up.
// It plays by itself; a tap hurries it along.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { CAMP_AT, FRIENDS, nextPeak, partAt, type Today } from '../lib/climb';
import { getState, update } from '../lib/store';
import { play } from '../lib/sound';
import type { Party } from '../lib/celebrate';
import { ClimbScene, type SceneRef } from './ClimbScene';
import { ahead, meters, sawToday, thirtyDays, useClimb } from './useClimb';

const HOME = ['', 'Your first camp', 'Your camp got a tent', 'Your camp got lights', 'Your camp became a cabin', 'Your cabin became a lodge'];
const PAL = { owl: 'An owl moved in', fox: 'A fox moved in' };
const LINES = ['Rest up', 'Good climb', 'See you tomorrow', 'That’s today done'];

/** What tonight brings: something new at the camp, else how far you've come */
export function tonight(t: Today): [string, string] {
  const s = getState(), c = t.camps + 1, m = t.now, next = ahead(m), up = thirtyDays(s), k = CAMP_AT.indexOf(c), pal = FRIENDS.find(f => f.at === c), near = nextPeak(m);
  if (k >= 0) return [HOME[k + 1], next];
  if (pal) return [PAL[pal.id], next];
  if (near && near.m - m <= 350) return ['Camp is set', next];
  if (up && up > 0) return [`${meters(up)} higher than 30 days ago`, next];
  return ['Camp is set', next];
}
/** A height that climbs while Noto does (its own small piece, so nothing else redraws while it counts) */
export function Height({ to, ms }: { to: number; ms?: number }) { return <>{useHeight(to, ms).toLocaleString('en')}</>; }
function useHeight(to: number, ms = 700) {
  const [n, set] = useState(to), from = useRef(to);
  useEffect(() => { const a = from.current, t0 = performance.now(); if (a === to) return; let r = 0; const go = (t: number) => { const u = Math.min(1, (t - t0) / ms), v = a + (to - a) * (1 - (1 - u) ** 3); from.current = v; set(v); if (u < 1) r = requestAnimationFrame(go); }; r = requestAnimationFrame(go); return () => cancelAnimationFrame(r); }, [to, ms]);
  return Math.round(n);
}

export function CampNight({ p, onDone }: { p: Extract<Party, { kind: 'camp' }>; onDone: () => void }) {
  const [s] = useState(getState), { t, past } = useClimb(s), parts = partAt(t.of, t.of), scene = useRef<SceneRef>(null), ran = useRef(false);
  const [end, setEnd] = useState(false), [left, setLeft] = useState(parts - p.from), h = t.start + Math.round((t.now - t.start) * (parts - left) / parts);
  const [line] = useState(() => LINES[new Date(p.day + 'T12:00').getDate() % LINES.length]), [words] = useState(() => tonight(t));
  useEffect(() => { update(d => { if (d.climb) d.climb.camp = p.day; }); sawToday(t.done, p.day); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const go = async () => {
    if (ran.current) return; ran.current = true;
    await new Promise(r => setTimeout(r, 420));
    await scene.current?.climb(parts - p.from, setLeft); await scene.current?.evening(); setEnd(true);
  };
  // nothing may ever leave you stuck here: the button comes anyway
  useEffect(() => { const x = setTimeout(() => setEnd(true), 26000); return () => clearTimeout(x); }, []);
  return <div className="camp-night" onClick={() => scene.current?.hurry()}>
    <ClimbScene ref={scene} t={t} past={past} from={p.from} aim={0.6} last={[...t.habits].sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0)).at(-1)?.id} onReady={go} />
    <div className="cn-top" role="status"><b><Height to={h} /><small> m</small></b></div>
    {end && <motion.div className="cn-end" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
      <h1>{words[0]}</h1><p>{words[1]}</p>
      <button type="button" className="btn big block cta" onClick={e => { e.stopPropagation(); play('tap'); onDone(); }}>{line}</button>
    </motion.div>}
  </div>;
}
