// The garden: every habit's plant in one living scene. The sky follows the time of day. On each
// visit the plants catch up on the votes since last time, growing in front of you; a plant that
// reaches a new stage gets a moment of its own. Tap a plant for its details.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../lib/store';
import { plantArt, plantHeight } from '../lib/gardenArt';
import { plantOf, settlePlants, stageOf, stageWords, votesNow, markSeen, SPECIES_NAME } from '../lib/garden';
import { identityOf } from '../lib/identity';
import { addDays, parseYmd, today } from '../lib/dates';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import { Sheet } from '../components/Sheet';
import type { Habit } from '../lib/types';

type Period = 'dawn' | 'day' | 'golden' | 'dusk' | 'night';
const periodOf = (h: number): Period => h < 5 || h >= 21 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : h < 19 ? 'golden' : 'dusk';
// for checking the scene at other times of day while developing: ?hour=18
const hourNow = () => { const q = import.meta.env.DEV ? new URLSearchParams(location.search).get('hour') : null; return q ? +q : new Date().getHours(); };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function sinceWords(day: string) {
  const t = today();
  if (day === t) return 'Earlier today';
  if (day === addDays(t, -1)) return 'Since yesterday';
  const d = parseYmd(day), days = Math.round((parseYmd(t).getTime() - d.getTime()) / 864e5);
  return days < 7 ? 'Since ' + d.toLocaleDateString(undefined, { weekday: 'long' }) : 'Since your last visit';
}

function Plant({ habit, votes, fit = votes, size = 'plot' }: { habit: Habit; votes: number; fit?: number; size?: 'plot' | 'big' }) {
  // the box fits the grown plant (fit = its votes once the catch-up is done), so small plants leave no gap
  const top = Math.round(Math.max(0, Math.min(176, 236 - plantHeight(plantOf(habit), fit) - 16)));
  const art = useMemo(() => plantArt(plantOf(habit), votes, habit.id, habit.color), [habit.id, habit.color, habit.plant, votes]);
  const sway = useMemo(() => { let h = 0; for (const c of habit.id) h = (h * 31 + c.charCodeAt(0)) | 0; return { ['--sw' as string]: `${4.6 + (Math.abs(h) % 30) / 10}s`, ['--sd' as string]: `-${Math.abs(h) % 50 / 10}s` }; }, [habit.id]);
  return (
    <svg className={'g-plant ' + size} viewBox={`0 ${top} 200 ${260 - top}`} style={{ aspectRatio: `200 / ${260 - top}`, transformOrigin: `50% ${((236 - top) / (260 - top) * 100).toFixed(1)}%` }} aria-hidden="true">
      <g dangerouslySetInnerHTML={{ __html: art.defs + art.ground }} />
      <g className="g-sway" style={sway} dangerouslySetInnerHTML={{ __html: art.plant }} />
      {votes === 0 && <g className="g-empty"><ellipse cx="100" cy="226" rx="16" ry="5" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="2" strokeDasharray="4 4" /></g>}
    </svg>
  );
}

function Scenery({ period }: { period: Period }) {
  const stars = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ x: (i * 73.7) % 100, y: (i * 37.3) % 62, r: 0.5 + ((i * 7) % 5) / 5, d: (i % 7) * 0.6 })), []);
  return (
    <div className="g-scenery" aria-hidden="true">
      {period === 'night' ? <>
        {stars.map((s, i) => <i key={i} className="g-star" style={{ left: s.x + '%', top: s.y + '%', width: s.r * 2.4, height: s.r * 2.4, animationDelay: s.d + 's' }} />)}
        <span className="g-moon" />
      </> : <span className={'g-sun ' + period} />}
      {period !== 'night' && <><span className="g-cloud c1" /><span className="g-cloud c2" /></>}
      <svg className="g-hills" viewBox="0 0 400 120" preserveAspectRatio="none">
        <path className="h1" d="M0 70 C60 30 120 40 170 58 C230 80 290 26 400 44 V120 H0Z" />
        <path className="h2" d="M0 88 C70 60 140 70 210 84 C280 98 330 64 400 74 V120 H0Z" />
        <path className="h3" d="M0 104 C90 90 170 96 250 104 C320 110 360 98 400 100 V120 H0Z" />
      </svg>
    </div>
  );
}

export function Garden() {
  const s = useApp();
  const habits = s.habits;
  const period = useMemo(() => periodOf(hourNow()), []);
  const target = useMemo(() => votesNow(habits), [habits]);
  // where each plant starts this visit: what it looked like last time (first visit: from seed)
  const start = useRef<Record<string, number> | null>(null);
  const seenDay = useRef<string | null>(s.gardenSeen?.day ?? null);
  if (!start.current) start.current = Object.fromEntries(habits.map(h => [h.id, Math.min(target[h.id], s.gardenSeen ? (s.gardenSeen.votes[h.id] ?? 0) : 0)]));
  const [shown, setShown] = useState<Record<string, number>>(() => calm() ? target : start.current!);
  const [ups, setUps] = useState<string[]>([]);
  const [open, setOpen] = useState<Habit | null>(null);
  const [rustle, setRustle] = useState<string | null>(null);

  useEffect(() => { settlePlants(habits); }, [habits]);

  // what grew since the last visit
  const story = useMemo(() => {
    const from = start.current!, total = habits.reduce((a, h) => a + target[h.id], 0);
    const grown = habits.reduce((a, h) => a + Math.max(0, target[h.id] - from[h.id]), 0);
    const leveled = habits.filter(h => stageOf(target[h.id]).index > stageOf(from[h.id]).index && target[h.id] > 0);
    if (!seenDay.current) return { title: total ? `Your garden, grown from ${total} ${total === 1 ? 'vote' : 'votes'}` : '', line: '', leveled: [] as Habit[] };
    if (!grown) return { title: '', line: '', leveled };
    const h = leveled[0];
    const line = h ? `${h.name}: your ${SPECIES_NAME[plantOf(h)].toLowerCase()} is now ${stageWords(stageOf(target[h.id]).index)}${leveled.length > 1 ? ` (and ${leveled.length - 1} more)` : ''}` : '';
    return { title: `${sinceWords(seenDay.current)}: ${grown} new ${grown === 1 ? 'vote' : 'votes'}`, line, leveled };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the catch-up: each plant grows from where it was to where it is, one after another
  useEffect(() => {
    const from = start.current!;
    const moving = habits.filter(h => target[h.id] !== from[h.id]);
    const done = () => {
      markSeen(target, today());
      if (story.leveled.length) {
        setUps(story.leveled.map(h => h.id));
        play('evolve'); haptic.success();
        setTimeout(() => setUps([]), 3200);
      }
    };
    if (calm() || !moving.length) { setShown(target); markSeen(target, today()); return; }
    let raf = 0;
    const t0 = performance.now() + 450;
    const plan = moving.map((h, i) => ({ id: h.id, a: from[h.id], b: target[h.id], at: i * 260, dur: Math.min(2200, 700 + Math.abs(target[h.id] - from[h.id]) * 45) }));
    const end = Math.max(...plan.map(p => p.at + p.dur));
    let last = '';
    const step = (now: number) => {
      const t = now - t0, next: Record<string, number> = { ...target };
      plan.forEach(p => { const k = Math.max(0, Math.min(1, (t - p.at) / p.dur)), e = 1 - Math.pow(1 - k, 3); next[p.id] = Math.round(p.a + (p.b - p.a) * e); });
      const key = plan.map(p => next[p.id]).join(',');
      if (key !== last) { last = key; setShown(next); }
      if (t < end) raf = requestAnimationFrame(step); else done();
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const total = habits.reduce((a, h) => a + target[h.id], 0);
  const tap = (h: Habit) => { play('tap'); haptic.tap(); setRustle(h.id); setTimeout(() => setRustle(null), 700); setTimeout(() => setOpen(h), 180); };

  return (
    <main className={'garden ' + period}>
      <Scenery period={period} />
      <div className="g-in">
        <header className="g-head">
          <h1>Garden</h1>
          <p>{habits.length ? `${habits.length} ${habits.length === 1 ? 'plant' : 'plants'} · ${total} ${total === 1 ? 'vote' : 'votes'}` : 'Nothing planted yet'}</p>
        </header>
        {story.title && <div className="g-story"><b>{story.title}</b>{story.line && <span>{story.line}</span>}</div>}
        {habits.length === 0 ? (
          <div className="g-empty-note">Add a habit on Today and its plant appears here. Every tick helps it grow.</div>
        ) : (
          <div className="g-plots">
            {habits.map((h, i) => {
              const v = shown[h.id] ?? target[h.id], st = stageOf(target[h.id]);
              return (
                <button key={h.id} type="button" className={'g-plot' + (i % 2 ? ' low' : '') + (ups.includes(h.id) ? ' levelup' : '') + (rustle === h.id ? ' rustle' : '')}
                  onClick={() => tap(h)} aria-label={`${h.name}: ${SPECIES_NAME[plantOf(h)]}, ${st.name}, ${target[h.id]} votes`}>
                  {ups.includes(h.id) && <span className="g-rays" />}
                  <Plant habit={h} votes={v} fit={target[h.id]} />
                  <span className="g-tag"><b>{h.name}</b><small>{st.name}</small></span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      {period === 'night' && <div className="g-flies" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ left: `${8 + i * 10.5}%`, top: `${38 + ((i * 29) % 50)}%`, animationDelay: `${-i * 1.3}s`, animationDuration: `${6 + (i % 4)}s` }} />)}</div>}
      <Sheet open={!!open} onClose={() => setOpen(null)} className="g-sheet">
        {open && <PlantDetails habit={habits.find(h => h.id === open.id) || open} />}
      </Sheet>
    </main>
  );
}

function PlantDetails({ habit }: { habit: Habit }) {
  const v = votesNow([habit])[habit.id], st = stageOf(v);
  return (
    <div className="g-detail">
      <div className={'g-detail-art ' + periodOf(hourNow())}><Plant habit={habit} votes={v} size="big" /></div>
      <h2>{habit.name}</h2>
      <p className="g-kind">{SPECIES_NAME[plantOf(habit)]} · {st.name}</p>
      <p className="g-votes"><b>{v} {v === 1 ? 'vote' : 'votes'}</b> for being {identityOf(habit)}</p>
      {st.toNext > 0 ? <>
        <div className="g-bar" style={{ ['--hc' as string]: `var(--${habit.color})` }}><i style={{ width: `${Math.max(4, st.progress * 100)}%` }} /></div>
        <small className="g-next">{v === 0 ? 'Your first tick plants the seed.' : `${st.toNext} more ${st.toNext === 1 ? 'vote' : 'votes'} until it ${st.next}`}</small>
      </> : <small className="g-next">Golden. It can’t grow any further, but it keeps every vote.</small>}
    </div>
  );
}
