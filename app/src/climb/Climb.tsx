// Climb, the tab: Noto on the mountain, where today's habits have taken them. Whatever wasn't seen yet
// (a tick from the widget, the days you didn't look) climbs in front of you when you open it.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, Check, MapTrifold, Plus } from '@phosphor-icons/react';
import { useApp } from '../lib/store';
import { WORLDS, nextPeak, partAt } from '../lib/climb';
import { today } from '../lib/dates';
import { useParty } from '../lib/celebrate';
import { play } from '../lib/sound';
import { HabitIcon } from '../components/HabitIcon';
import { LOOKS } from './look';
import { ClimbScene, type SceneRef } from './ClimbScene';
import { Mountain } from './Mountain';
import { Height } from './Height';
import { fullDay, meters, sawToday, seenToday, startAt, thirtyDays, useClimb } from './useClimb';

const toToday = () => window.dispatchEvent(new CustomEvent('ultradian:tab', { detail: 'today' }));

export function Climb() {
  const s = useApp(), { t, past } = useClimb(s), party = useParty(), scene = useRef<SceneRef>(null);
  const parts = partAt(t.done, t.of), all = partAt(t.of, t.of) || 1, saw = startAt(partAt(seenToday(s), t.of), parts);
  const [at, setAt] = useState(saw), [ready, setReady] = useState(false), [map, setMap] = useState(false), [away, setAway] = useState(false), run = useRef(false), here = useRef(saw);
  const m = t.start + Math.round((t.now - t.start) * (parts ? Math.min(1, at / parts) : 1));
  const key = `${t.day}|${t.of}`;
  useEffect(() => { here.current = saw; setAt(saw); setReady(false); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!ready || party || run.current || map) return;
    if (parts < here.current) { here.current = parts; setAt(parts); return; } // taken back
    const x = setTimeout(async () => {
      if (parts > here.current) {
        run.current = true; const n = parts - here.current; await scene.current?.climb(n, left => { here.current = parts - left; setAt(parts - left); });
        if (fullDay(t)) await scene.current?.evening(); run.current = false;
      }
      sawToday(t.done);
    }, 520);
    return () => clearTimeout(x);
  }, [ready, party, parts, t.done, map]); // eslint-disable-line react-hooks/exhaustive-deps

  const look = LOOKS[WORLDS[t.world].id], next = nextPeak(m), up = thirtyDays(s), full = fullDay(t), left = t.left, night = full && at >= all;
  // a finger looks around: up at what's coming, down at the days behind you
  const y = useRef<number | null>(null), moved = useRef(0);
  const drag = { onPointerDown: (e: React.PointerEvent) => { y.current = e.clientY; moved.current = 0; e.currentTarget.setPointerCapture(e.pointerId); }, onPointerMove: (e: React.PointerEvent) => { if (y.current == null) return; const d = e.clientY - y.current; y.current = e.clientY; moved.current += Math.abs(d); scene.current?.drag(d); }, onPointerUp: () => { if (y.current == null) return; y.current = null; if (moved.current < 6) scene.current?.busy() && scene.current.hurry(); else { scene.current?.fling(); setTimeout(() => setAway(!!scene.current?.away()), 350); } }, onPointerCancel: () => { y.current = null; } };
  const from = useMemo(() => saw, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const onReady = useCallback(() => setReady(true), []);
  const empty = !s.habits.length;

  return <main className={'screen climb' + (look.dark || night ? ' dark' : '')}>
    <h1 className="sr-only">Climb</h1>
    <div className="climb-view" {...drag}><ClimbScene ref={scene} t={t} past={past} from={from} aim={innerHeight < 640 ? 0.5 : 0.6} onReady={onReady} /></div>
    <header className="climb-head">
      <div role="status" aria-label={`${m} metres up`}><b className="climb-m"><Height to={m} /><small> m</small></b>
        {up != null && up > 0 ? <span className="climb-up">+{meters(up)} in 30 days</span> : <span className="climb-up">{WORLDS[t.world].name}</span>}</div>
      <button type="button" className="climb-map" aria-label="The whole mountain" onClick={() => { play('tap'); setMap(true); }}><MapTrifold size={24} weight="fill" /></button>
    </header>
    {away && <button type="button" className="climb-home" onClick={() => { scene.current?.home(); setAway(false); }} aria-label="Back to Noto"><ArrowDown size={20} weight="bold" /></button>}
    <section className="climb-card">
      {empty ? <button type="button" className="btn big block cta" onClick={() => { play('tap'); toToday(); }}><Plus size={18} weight="bold" /> Add a habit to start</button> : <>
        <div className="climb-line"><b>{full ? 'Camp reached' : t.mark === 'cryo' ? 'A Cryo day' : t.mark === 'wait' ? 'The climb goes on tomorrow' : t.mark === 'rest' ? (t.habits.some(h => h.createdAt < t.day && !h.history.includes(t.day)) ? 'Any one gets you to camp' : 'A day off') : left === 1 ? 'One more to camp' : `${left} more to camp`}</b>{next && <span>{next.name} in {meters(next.m - m)}</span>}</div>
        {t.habits.length > 0 && <div className="climb-row">{t.habits.map(h => { const done = h.history.includes(today()); return <button key={h.id} type="button" className={done ? 'on' : ''} disabled={done} onClick={() => { play('tap'); toToday(); }} aria-label={done ? `${h.name}, done` : `${h.name}, do it on Today`}><HabitIcon icon={h.icon} color={h.color} size={26} />{done && <i><Check size={11} weight="bold" /></i>}</button>; })}</div>}
      </>}
    </section>
    {map && <Mountain s={s} m={t.now} onClose={() => setMap(false)} />}
  </main>;
}
