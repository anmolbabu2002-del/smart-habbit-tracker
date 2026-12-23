// The day is finished: two short scenes, acted by Noto, then (on a milestone) the flame evolves.
//   1. "All habits done": Noto drops in and dances, today's habits are stamped one by one, up the scale.
//   2. The streak: a dark room and a cold flame. Noto lights it (each day another way), the light
//      floods the room, the number turns over and today is stamped on the week.
// An ordinary day takes about three seconds a scene; a tap anywhere hurries it along. The rare things
// (an evolution, a new best, the ice breaking) are kept for the days that earn them.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Snowflake } from '@phosphor-icons/react';
import { burst, centerOf, rain, type Party } from '../lib/celebrate';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import { PERFECT_START, PERFECT_WEEK, STAGES, lastWeek, nextStage, perfectLine, perfectOf, stageIndex, stageProgress } from '../lib/streak';
import { requiredHabits } from '../lib/lock';
import { doneToday } from '../lib/actions';
import { shownHabits } from '../lib/lock';
import { getState } from '../lib/store';
import { at, hop, pop } from '../lib/noto/act';
import { NotoActor, type Act } from './NotoActor';
import { HabitIcon } from './HabitIcon';
import { StreakFlame } from './StreakFlame';
import { CryoFlame } from './Cryo';

type Day = Extract<Party, { kind: 'allDone' }>;

/** Moments of a scene, in ms. `n`: how many have passed; `hurry`: jump to the end of it */
function useBeats(times: number[], onBeat: (i: number) => void) {
  const [n, setN] = useState(0);
  const cb = useRef(onBeat); cb.current = onBeat;
  const ts = useRef<number[]>([]);
  useEffect(() => {
    ts.current = times.map((ms, i) => window.setTimeout(() => { setN(x => Math.max(x, i + 1)); cb.current(i); }, ms));
    return () => ts.current.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { n, hurry: () => { ts.current.forEach(clearTimeout); setN(times.length); } };
}
const pick = <T,>(xs: T[], seed: number) => xs[((seed % xs.length) + xs.length) % xs.length];
const up = (show: boolean, delay = 0) => ({ initial: false as const, animate: show ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 22, scale: 0.96 }, transition: show ? { type: 'spring' as const, stiffness: 340, damping: 20, delay } : { duration: 0 } });

// ── 1. all habits done ──
const JOY = { eyeOpen: 0, eyeHappy: 1, mouthOpen: 0.7, mouthSmile: 1, mouthWide: 1.15, tongue: 0.6, browY: 0.7 };
/** Drops in from above, lands, then dances: three dances, a different one each day */
function dance(kind: number) {
  return (t: number): Act => {
    const fall = at(t, [[0, 230], [0.02, 226], [0.34, 0]]), land = at(t, [[0.33, 0], [0.4, 0.3], [0.54, -0.12], [0.7, 0.05], [0.82, 0]]);
    if (t < 0.85) return { f: { ...JOY, eyeOpen: t < 0.36 ? 1.25 : 0, mouthRound: t < 0.36 ? 0.8 : 0, lift: fall, squash: t < 0.34 ? -0.1 : land, armL: at(t, [[0, 155], [0.36, 150], [0.46, 40], [0.8, 130]]), armR: at(t, [[0, 155], [0.36, 150], [0.46, 40], [0.8, 130]]) } };
    const b = (t - 0.85) * 2.1, i = Math.floor(b), u = b - i, side = i % 2 ? 1 : -1, bounce = 4 * u * (1 - u), hit = at(u, [[0, 0.13], [0.14, 0], [0.86, 0], [1, 0.13]]);
    if (kind === 1 && i % 6 === 3) return { f: { ...JOY, spin: Math.cos(u * Math.PI * 2), lift: bounce * 24, squash: hit, armL: 120, armR: 120 } }; // a twirl
    if (kind === 2) return { f: { ...JOY, eyeOpen: i % 4 < 2 ? 0 : 1.1, lift: bounce * 9, squash: hit, tilt: side * 7 * Math.sin(u * Math.PI), armR: side > 0 ? 96 + 64 * bounce : 40, armL: side < 0 ? 96 + 64 * bounce : 40 } }; // left fist, right fist
    return { f: { ...JOY, lift: bounce * 15, squash: hit, tilt: side * 9 * Math.sin(u * Math.PI), armL: 128 + side * 26, armR: 128 - side * 26 } };
  };
}

function Done({ p, seed, onNext }: { p: Day; seed: number; onNext: () => void }) {
  const s = getState(), required = requiredHabits(s);
  const list = (required.length ? required : shownHabits(s)).filter(h => doneToday(h)), show = list.length > 6 ? list.slice(0, 5) : list, more = list.length - show.length;
  const act = useMemo(() => dance(((seed % 3) + 3) % 3), [seed]);
  const cells = show.length + (more ? 1 : 0), T0 = 1150, GAP = 170;
  const { n, hurry } = useBeats([340, 420, ...Array.from({ length: cells }, (_, i) => T0 + i * GAP), T0 + cells * GAP + 260], i => {
    if (i === 0) { play('allDone'); haptic.heavy(); }
    else if (i === 1) rain(500);
    else if (i - 2 < cells) play('pip', i - 2);
  });
  const title = p.thaw ? 'Day saved!' : p.due === false ? 'You showed up!' : required.length === 1 ? 'Habit done!' : pick(['All habits done!', 'That’s everything!', 'Day complete!'], seed);
  return (
    <motion.div className="dd dd-done" onClick={hurry} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.18 } }}>
      <div className="dd-body">
        <div className="dd-noto"><NotoActor draw={act} size={214} pose={1.1} wear={p.best && p.streak >= PERFECT_START ? 'crown' : p.streak > 0 && p.streak % 7 === 0 ? 'party' : null} /></div>
        <motion.h1 {...up(n >= 1)}>{title}</motion.h1>
        <div className="dd-tiles">
          {show.map((h, i) => <span key={h.id} className={'dd-tile' + (n > i + 2 ? ' on' : '')}><HabitIcon icon={h.icon} color={h.color} size={34} /><i><Check size={13} weight="bold" /></i></span>)}
          {more > 0 && <span className={'dd-tile more' + (n > show.length + 2 ? ' on' : '')}>+{more}</span>}
        </div>
        <motion.button type="button" className="btn big block cta" {...up(n >= cells + 3)} onClick={e => { e.stopPropagation(); play('tap'); onNext(); }}>{p.thaw ? 'Break the ice' : 'Light my flame'}</motion.button>
      </div>
    </motion.div>
  );
}

// ── 2. the flame ──
const LIT = 1.45; // s: the flame catches
const wind = (t: number) => t < 1.12 || t > 1.75 ? null : <g fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round">{[0, 1, 2].map(i => { const u = ((t - 1.12) * 3.4 + i * 0.33) % 1; return <path key={i} d={`M${104 + u * 46} ${84 + i * 13}q9 -6 18 0t18 0`} opacity={0.85 * Math.sin(u * Math.PI)} />; })}</g>;
const ember = (s: number) => <g transform={`scale(${s.toFixed(2)})`}><circle r="13" fill="#ffb347" opacity=".45" /><circle r="8" fill="#ffc800" /><circle r="4" fill="#fff6cc" /></g>;
type Way = 'blow' | 'stomp' | 'throw' | 'butt';
/** Noto hops in, lights it his way, is startled by how big it gets, then dances beside it */
function lighter(way: Way) {
  return (t: number): Act => {
    const inn = hop(t, 0.05, 16, 0.26) + hop(t, 0.31, 12, 0.24);
    if (t > LIT + 0.12) { // whoa! ... yes!!
      const k = t - LIT - 0.12;
      if (k < 0.75) return { f: { eyeOpen: 1.35, eyeSize: 1.1, browY: 1.5, gazeX: 0.9, gazeY: -0.4, mouthRound: 1, mouthOpen: 0.5, mouthSmile: 0, tilt: at(k, [[0, 0], [0.12, -15], [0.6, -9]]), lift: hop(k, 0, 22, 0.4), squash: at(k, [[0.38, 0], [0.45, 0.12], [0.6, 0]]), armL: 118, armR: 118 } };
      const b = (k - 0.75) * 1.9, i = Math.floor(b), u = b - i, side = i % 2 ? 1 : -1, look = i % 5 === 3;
      return { f: { ...JOY, eyeOpen: look ? 1.15 : 0, gazeX: look ? 1 : 0, gazeY: look ? -0.5 : 0, lift: 4 * u * (1 - u) * 13, squash: at(u, [[0, 0.11], [0.15, 0], [0.86, 0], [1, 0.11]]), tilt: side * 7 * Math.sin(u * Math.PI), armL: 126 + side * 24, armR: 126 - side * 24 } };
    }
    if (t < 0.55) return { f: { lift: inn, mouthSmile: 0.8, mouthOpen: 0.2, gazeX: 0.9, gazeY: 0.3, armL: 60, armR: 60 } };
    const eye = t > 0.6 && t < 0.72 ? 0 : 1.05;
    if (way === 'blow') { // a deep breath, and...
      const inh = at(t, [[0.68, 0], [1.05, 1], [1.12, 1], [1.2, 0]]), out = at(t, [[1.1, 0], [1.2, 1], [1.5, 1]]);
      return { f: { gazeX: 1, gazeY: 0.2, eyeOpen: t > 0.98 ? 0 : eye, eyeHappy: 2, browY: 1.1 * inh, tilt: -11 * inh + 13 * out, squash: -0.13 * inh + 0.06 * out, mouthRound: t > 0.7 ? 1 : 0, mouthOpen: 0.1 + 0.18 * inh + 0.12 * out, mouthWide: 0.85, mouthSide: 0.6, mouthSmile: 0, armL: 30 + 50 * inh, armR: 30 + 40 * inh }, front: wind(t) };
    }
    if (way === 'stomp') { // up, up... boom
      return { f: { gazeX: 0.6, gazeY: at(t, [[0.7, 0.2], [1, -0.5], [1.3, 0.8]]), eyeOpen: eye, browAngle: 0.5, mouthSmile: 0.7, mouthOpen: at(t, [[0.85, 0], [1, 0.5]]), squash: at(t, [[0.6, 0], [0.86, 0.24], [0.95, -0.14], [1.38, -0.12], [LIT, 0.28]]), lift: t < 0.9 ? 0 : hop(t, 0.9, 92, LIT - 0.92), armL: at(t, [[0.6, 40], [0.86, 14], [1, 150], [LIT, 60]]), armR: at(t, [[0.6, 40], [0.86, 14], [1, 150], [LIT, 60]]) } };
    }
    if (way === 'throw') { // a little ember of his own, wound up and thrown in
      const u = Math.min(1, Math.max(0, (t - 1.14) / (LIT - 1.14)));
      return { f: { gazeX: 1, gazeY: at(t, [[0.6, -0.4], [1, 0]]), eyeOpen: eye, browAngle: 0.4, mouthSmile: 0.8, mouthOpen: at(t, [[1.05, 0], [1.2, 0.5]]), tilt: at(t, [[0.6, 0], [1, -14], [1.18, 15], [LIT, 10]]), armR: at(t, [[0.55, 60], [0.75, 150], [1.04, 165], [1.17, 72]]), armL: at(t, [[0.6, 30], [1, 80], [1.2, 20]]) },
        held: t < 1.14 ? ember(pop(t, 0.6)) : null, front: u > 0 && u < 1 ? <g transform={`translate(${144 + u * 78} ${84 - 4 * u * (1 - u) * 34 + u * 14})`}>{ember(1 - u * 0.2)}</g> : null };
    }
    // the ice: a run-up and a headbutt
    return { f: { gazeX: 1, eyeOpen: t > 1.3 ? 0 : eye, eyeHappy: 2, browAngle: 0.7, mouthSmile: 0.5, teeth: t > 0.7 ? 0.8 : 0, mouthOpen: t > 0.7 ? 0.2 : 0, tilt: at(t, [[0.6, 0], [1.05, -16], [LIT - 0.02, 26]]), squash: at(t, [[0.8, 0], [1.05, 0.1], [LIT, -0.08]]), armL: at(t, [[0.6, 40], [1.05, 90], [LIT, 20]]), armR: at(t, [[0.6, 40], [1.05, 90], [LIT, 20]]) } };
  };
}

const PROMISE = ['I’ll be back tomorrow', 'See you tomorrow', 'Same time tomorrow', 'Tomorrow, again', 'I’m not stopping'];

function Flame({ p, seed, onNext }: { p: Day; seed: number; onNext: () => void }) {
  const s = getState(), week = lastWeek(s), pw = perfectOf(s), gold = pw.n > PERFECT_WEEK, nxt = nextStage(p.streak), evolves = p.evolvedTo !== undefined;
  const stage = evolves ? stageIndex(p.prev) : stageIndex(p.streak); // the old form, until it evolves
  const act = useMemo(() => lighter(p.thaw ? 'butt' : pick<Way>(['blow', 'stomp', 'throw'], seed)), [p.thaw, seed]);
  const flame = useRef<HTMLDivElement>(null), dot = useRef<HTMLElement>(null);
  const grew = p.prev !== p.streak;
  const L = LIT * 1000;
  const { n, hurry } = useBeats([L, L + 620, L + 1150, L + 1450, L + 1900], i => {
    if (i === 0) { play('streak'); haptic.heavy(); burst({ ...centerOf(flame.current), count: 34, power: 0.95, colors: p.thaw ? ['#ffffff', '#d9f4ff', '#8fd6ff', '#ffc800'] : ['#ffffff', '#ffe27a', '#ffc800', '#ff8c42'], shapes: ['circle', 'circle', 'star'] }); }
    else if (i === 1 && grew) play('count');
    else if (i === 3) { play('fill'); burst({ ...centerOf(dot.current), count: 14, power: 0.45, colors: ['#ffffff', '#ffe27a'], shapes: ['circle', 'star'] }); }
  });
  const lit = n >= 1, num = n >= 2 ? p.streak : p.prev;
  const left = nxt ? nxt.min - p.streak : 0;
  const line = evolves ? 'Wait… something is happening to your flame!'
    : pw.started && pw.n < PERFECT_WEEK && left > 1 ? perfectLine(pw.n) + '.'
      : nxt ? `${left} more ${left === 1 ? 'day' : 'days'} until ${nxt.name}.` : 'Your flame is in its final form.';
  return (
    <motion.div className={'dd dd-flame' + (lit ? ' lit' : '') + (p.thaw ? ' ice' : '')} onClick={hurry} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.18 } }}>
      <span className="dd-flood" aria-hidden="true" />
      <div className="dd-body">
        <div className="dd-stage">
          <div className="dd-light" ref={flame}>
            {p.thaw ? <CryoFlame stage={stage} size={196} cracks={1} broken={lit} /> : <>
              <span className="dd-cold"><StreakFlame stage={stage} size={184} still progress={0} /></span>
              <span className="dd-hot"><StreakFlame stage={stage} size={184} progress={evolves ? 1 : stageProgress(p.streak)} gold={gold} /></span>
            </>}
          </div>
          <div className="dd-lighter"><NotoActor draw={act} size={150} pose={LIT + 1.2} /></div>
        </div>
        <div className={'dd-count' + (n >= 2 && grew ? ' hit' : '')}>
          <span className="roll">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.b key={num} initial={{ y: '80%', opacity: 0, scale: 0.5 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: '-80%', opacity: 0, scale: 0.7 }} transition={{ type: 'spring', stiffness: 430, damping: 15 }}>{num}</motion.b>
            </AnimatePresence>
          </span>
          <span>day streak</span>
        </div>
        <motion.div className={'dd-week' + (gold ? ' gold' : '')} {...up(n >= 3)}>
          {week.map(d => {
            const on = d.isToday ? n >= 4 : d.done;
            return <span key={d.day} className={(on ? 'on' : '') + (d.isToday ? ' today' : '') + (d.frozen ? ' frozen' : '') + (d.rest ? ' rest' : '')}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'][new Date(d.day + 'T12:00').getDay()]}
              <i ref={d.isToday ? dot : undefined}>{on ? <Check size={16} weight="bold" /> : d.frozen ? <Snowflake size={15} weight="bold" /> : null}</i>
            </span>;
          })}
        </motion.div>
        <motion.div className="dd-end" {...up(n >= 5)}>
          <p>{p.best && !evolves ? <b>New best streak!</b> : line}</p>
          <button type="button" className="btn big block cta" onClick={e => { e.stopPropagation(); play('tap'); onNext(); }}>{evolves ? 'See what happens' : pick(PROMISE, seed)}</button>
        </motion.div>
      </div>
    </motion.div>
  );
}

export function DayDone({ p, evolve, onDone }: { p: Day; evolve: (from: number, to: number) => React.ReactNode; onDone: () => void }) {
  const [scene, setScene] = useState<'done' | 'flame' | 'evolve'>('done');
  const seed = p.streak; // another dance and another way to light it every day
  if (scene === 'evolve' && p.evolvedTo !== undefined) return <>{evolve(stageIndex(p.prev), p.evolvedTo)}</>;
  return (
    <AnimatePresence mode="wait">
      {scene === 'done' ? <Done key="a" p={p} seed={seed} onNext={() => setScene('flame')} />
        : <Flame key="b" p={p} seed={seed} onNext={() => { if (p.evolvedTo !== undefined && STAGES[p.evolvedTo]) setScene('evolve'); else onDone(); }} />}
    </AnimatePresence>
  );
}
