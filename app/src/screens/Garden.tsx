// The garden: every week is an island, every tick a plant on it (the rules are in lib/weekGarden.ts,
// the drawing in components/Island.tsx). Calm by design: no points, no coins, just how you showed up.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CaretLeft, CaretRight, Info } from '@phosphor-icons/react';
import { useApp, update } from '../lib/store';
import { addDays, daysBetween, parseYmd, prettyDay, today, weekOf } from '../lib/dates';
import { FROST_PIC, PLANT, PLANTS, bedOf, cellCount, closest, firstWeek, islands, nextPlant, openPlants, plantPic, richness, ticksOf, weekPerfect, weekRows, type Bed, type Cell, type PlantId, type Row } from '../lib/weekGarden';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import { HabitIcon } from '../components/HabitIcon';
import { Island, cellKey } from '../components/Island';
import { Sheet } from '../components/Sheet';
import { HabitEditor } from '../components/HabitEditor';
import type { Habit } from '../lib/types';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const times = (n: number) => `${n} ${n === 1 ? 'time' : 'times'}`;
const nth = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

const weekLabel = (wk: string, now: string) => {
  const cur = weekOf(now);
  if (wk === cur) return 'This week';
  if (wk === addDays(cur, -7)) return 'Last week';
  const a = parseYmd(wk), b = parseYmd(addDays(wk, 6)), m = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short' });
  return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${m(b)}` : `${a.getDate()} ${m(a)} – ${b.getDate()} ${m(b)}`;
};

function cellWords(c: Cell, now: string): string {
  const day = c.day === now ? 'Today' : prettyDay(c.day);
  switch (c.kind) {
    case 'plant': return `${day} · ${PLANT[c.id!].name}, ${c.n === 1 ? 'your first' : c.isNew ? `new at ${times(c.n!)}` : `${nth(c.n!)} time`}`;
    case 'bud': return 'Still closed. Tick it today to open it';
    case 'missed': return `${day} · Missed`;
    case 'frost': return `${day} · Saved by a Cryo`;
    default: return `${day} · Nothing due`;
  }
}

function Pic({ id, bed, size, locked }: { id: PlantId | 'bud'; bed: Bed; size: number; locked?: boolean }) {
  return <img className={'gd-pic' + (locked ? ' locked' : '')} src={plantPic(id, bed)} width={size} height={size * 1.3} alt="" loading="lazy" draggable={false} />;
}

type Pick = { key: string; name: string; text: string; x: number; y: number; isle: number };

export function Garden() {
  const s = useApp(), now = today();
  const [week, setWeek] = useState(() => weekOf(now));
  const [picked, setPicked] = useState<Pick | null>(null);
  const [rules, setRules] = useState(false);
  const [shelf, setShelf] = useState(false);
  const [adding, setAdding] = useState(false);
  const [opening, setOpening] = useState<string[]>([]);
  const cur = week === weekOf(now);
  const rows = useMemo(() => weekRows(s, week, now), [s, week, now]);
  const isles = useMemo(() => islands(rows), [rows]);
  const first = useMemo(() => firstWeek(s, now), [s, now]);
  const perfect = useMemo(() => weekPerfect(s, week, now), [s, week, now]);
  const lv = useMemo(() => richness(s, week), [s, week]);
  const grew = cellCount(rows, 'plant'), lost = cellCount(rows, 'missed') + cellCount(rows, 'frost'), buds = cellCount(rows, 'bud'), all = grew + lost + buds;
  const near = useMemo(() => closest(s), [s]);

  // what was done today opens in front of you, once, one bud after another
  const seen = s.gardenSeen?.day === now ? s.gardenSeen.ids : [];
  const fresh = cur ? rows.flatMap(r => r.cells.filter(c => c.day === now && c.kind === 'plant' && !seen.includes(r.h.id)).map(c => ({ id: r.h.id, key: cellKey(r, c) }))) : [];
  const timers = useRef<number[]>([]);
  useLayoutEffect(() => {
    if (!fresh.length) return;
    update(d => { d.gardenSeen = { day: now, ids: [...seen, ...fresh.map(x => x.id)] }; });
    if (still()) return;
    setOpening(fresh.map(x => x.key));
    timers.current = fresh.map((_, i) => window.setTimeout(() => { play('habit'); haptic.success(); }, 700 + i * 450));
  }, [fresh.map(x => x.key).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const go = (dir: -1 | 1) => {
    const to = addDays(week, dir * 7);
    if (to > weekOf(now) || to < first) return;
    play('tap'); setPicked(null); setOpening([]); setWeek(to);
  };
  const pick = (isle: number) => (row: Row, c: Cell, at: { x: number; y: number }) => {
    play('tap'); haptic.tap();
    const key = cellKey(row, c);
    setPicked(p => p?.key === key ? null : { key, name: row.h.name, text: cellWords(c, now), isle, ...at });
  };
  const td = daysBetween(week, now);

  return (
    <main className="screen gd">
      <header className="gd-head">
        <h1>Garden</h1>
        <button type="button" className="gd-info" aria-label="How the garden grows" onClick={() => { play('tap'); setRules(true); }}><Info size={20} weight="bold" /></button>
      </header>
      <div className="gd-nav">
        <button type="button" aria-label="Earlier week" disabled={week <= first} onClick={() => go(-1)}><CaretLeft size={20} weight="bold" /></button>
        <span className="gd-week">
          <span className="gd-week-t"><b>{weekLabel(week, now)}</b>{perfect ? <em>Perfect week</em> : all > 0 && <small>{grew}/{all}</small>}</span>
          {all > 0 && <span className="gd-bar"><i style={{ width: `${(grew / all) * 100}%` }} /></span>}
        </span>
        <button type="button" aria-label="Later week" disabled={cur} onClick={() => go(1)}><CaretRight size={20} weight="bold" /></button>
      </div>
      <div className="gd-plot">
        {isles.map((set, i) => (
          <div className={`gd-isle lv${lv}`} key={week + i}>
            <Island rows={set} today={cur ? td : -1} gold={perfect} lv={lv} picked={picked?.isle === i ? picked.key : undefined} onPick={pick(i)} opening={opening} />
            {picked?.isle === i && (
              <div className="gd-bubble" style={{ left: `clamp(117px, ${(picked.x * 100).toFixed(1)}%, calc(100% - 117px))`, top: `${(picked.y * 100).toFixed(1)}%` }} onClick={() => setPicked(null)}>
                <b>{picked.name}</b><span>{picked.text}</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {!s.habits.length ? (
        <div className="gd-card gd-empty">
          <b>Every tick grows a plant here</b>
          <p>Add a habit and it gets its own row.</p>
          <button type="button" className="btn block" onClick={() => { play('tap'); setAdding(true); }}>Add a habit</button>
        </div>
      ) : <>
        {cur && buds > 0 && (
          <button type="button" className="gd-card gd-next" onClick={() => { play('tap'); window.dispatchEvent(new CustomEvent('ultradian:tab', { detail: 'today' })); }}>
            <Pic id="bud" bed={rows.find(r => r.cells.some(c => c.kind === 'bud'))!.bed} size={46} />
            <span className="gd-next-txt"><b>{buds} {buds === 1 ? 'bud' : 'buds'} still closed</b><small>{buds === 1 ? 'It opens' : 'They open'} when you tick {buds === 1 ? 'the habit' : 'the habits'}</small></span>
            <CaretRight size={18} weight="bold" className="gd-chev" />
          </button>
        )}
        <button type="button" className="gd-card gd-next" onClick={() => { play('tap'); setShelf(true); }}>
          {near ? <>
            <Pic id={near.next.id} bed={bedOf(near.h)} size={46} locked />
            <span className="gd-next-txt">
              <b>{near.left} more {near.left === 1 ? 'time' : 'times'} for a new plant</b>
              <small className="gd-from"><HabitIcon icon={near.h.icon} color={near.h.color} size={16} />{near.h.name}</small>
              <Bar n={near.n} />
            </span>
          </> : <>
            <Pic id="galaxy" bed={bedOf(s.habits[0])} size={46} />
            <span className="gd-next-txt"><b>Every plant is yours</b><small>See them all</small></span>
          </>}
          <CaretRight size={18} weight="bold" className="gd-chev" />
        </button>
      </>}

      <Sheet open={rules} onClose={() => setRules(false)} title="How the garden grows" className="gd-sheet">
        <ul className="gd-rules">
          <li><Pic id="bud" bed="orange" size={44} /><span><b>Each habit gets a bud a day</b>Tick the habit and it opens. Which plant is a surprise.</span></li>
          <li><span className="gd-dry" /><span><b>Miss it and the spot stays bare</b>A new island starts every Monday.</span></li>
          <li><span className="gd-dry grass" /><span><b>Days off are just grass</b>A habit only gets a bud on the days it’s due.</span></li>
          <li><img className="gd-pic" src={FROST_PIC} width={44} height={57} alt="" /><span><b>A Cryo day freezes the bud</b>Your streak is safe, but nothing grows.</span></li>
          <li><Pic id="cherry" bed="pink" size={44} /><span><b>Keep going, grow better plants</b>The more times you do a habit, the grander its plants get. A missed day never takes one away.</span></li>
        </ul>
      </Sheet>
      <Sheet open={shelf} onClose={() => setShelf(false)} title="Plants" className="gd-sheet">
        {s.habits.length > 0 && <Collection habits={s.habits} start={near?.h.id || s.habits[0].id} />}
      </Sheet>
      <HabitEditor open={adding} habit={null} onClose={() => setAdding(false)} />
    </main>
  );
}

/** From the last plant unlocked to the next */
function Bar({ n }: { n: number }) {
  const next = nextPlant(n), from = openPlants(n).at(-1)?.at ?? 0;
  if (!next) return null;
  return <span className="gd-bar"><i style={{ width: `${Math.max(5, ((n - from) / (next.at - from)) * 100)}%` }} /></span>;
}

/** Every plant, for one habit at a time, in that habit's colour */
function Collection({ habits, start }: { habits: Habit[]; start: string }) {
  const [id, setId] = useState(start);
  const h = habits.find(x => x.id === id) || habits[0], n = ticksOf(h).length, bed = bedOf(h), next = nextPlant(n), open = openPlants(n).length;
  return <>
    {habits.length > 1 && <div className="gd-tabs">{habits.map(x => (
      <button key={x.id} type="button" aria-label={x.name} aria-pressed={x.id === h.id} className={x.id === h.id ? 'on' : ''} onClick={() => { play('tap'); setId(x.id); }}><HabitIcon icon={x.icon} color={x.color} size={26} /></button>
    ))}</div>}
    <div className="gd-who"><b>{h.name}</b><small>{open} of {PLANTS.length} plants · done {times(n)}</small></div>
    <div className="gd-grid">{PLANTS.map(p => {
      const got = p.at <= n;
      return <figure key={p.id} className={p === next ? 'next' : undefined}><Pic id={p.id} bed={bed} size={70} locked={!got} /><figcaption>{got ? p.name : `At ${p.at}`}</figcaption></figure>;
    })}</div>
  </>;
}
