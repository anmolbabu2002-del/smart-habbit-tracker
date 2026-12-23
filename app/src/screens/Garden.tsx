// The garden: every week is an island, every tick a plant on it (the rules are in lib/weekGarden.ts,
// the drawing in components/Island.tsx). Calm by design: no points, no coins, just how you showed up.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CaretLeft, CaretRight, Info } from '@phosphor-icons/react';
import { useApp, update } from '../lib/store';
import { addDays, daysBetween, parseYmd, prettyDay, today, weekOf } from '../lib/dates';
import { FROST_PIC, PLANT, bedOf, cellCount, firstWeek, islands, nextPlant, pathOf, plantPic, plantsHad, richness, ticksOf, weekPerfect, weekRows, type Bed, type Cell, type PlantId, type Row } from '../lib/weekGarden';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import { HabitIcon } from '../components/HabitIcon';
import { Island, cellKey } from '../components/Island';
import { Scoreboard } from '../components/Scoreboard';
import { recordOf, verdict } from '../lib/record';
import { GardenNoto, gardenFrame } from '../components/GardenNoto';
import { factsOf } from '../lib/gardenNoto';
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
  const [trend, setTrend] = useState(false);
  const [shelf, setShelf] = useState<string | null>(null); // whose plants are open
  const [adding, setAdding] = useState(false);
  const [opening, setOpening] = useState<string[]>([]);
  const cur = week === weekOf(now);
  const rows = useMemo(() => weekRows(s, week, now), [s, week, now]);
  const isles = useMemo(() => islands(rows), [rows]);
  const first = useMemo(() => firstWeek(s, now), [s, now]);
  const perfect = useMemo(() => weekPerfect(s, week, now), [s, week, now]);
  const lv = useMemo(() => richness(s, week), [s, week]);
  const grew = cellCount(rows, 'plant'), lost = cellCount(rows, 'missed') + cellCount(rows, 'frost'), buds = cellCount(rows, 'bud'), all = grew + lost + buds;
  const next = useMemo(() => s.habits.map(h => { const n = ticksOf(h).length; return { h, n, to: nextPlant(h) }; }).sort((a, b) => (a.to ? a.to.at - a.n : 1e4) - (b.to ? b.to.at - b.n : 1e4)), [s.habits]);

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
  const rec = useMemo(() => recordOf(s, now), [s, now]); // this week shows the last 30 days; an earlier one, itself
  const pct = cur ? rec?.pct : all ? Math.floor((grew / all) * 100) : undefined; // the number opens the last twelve weeks once there are two to compare
  const deep = !!rec && rec.age >= 13, said = cur && rec ? verdict(rec) : null;

  const soon = next[0]; // the habit closest to a new plant
  const [lit, setLit] = useState<string>(); // the plant on the island Noto is busy with: it moves too
  const facts = useMemo(() => factsOf(s, rows, cur, perfect, now), [s, rows, cur, perfect, now]); // what Noto has to go on

  return (
    <main className="screen gd today-screen">
      <div className="today-wash" aria-hidden="true" />
      <header className="gd-head">
        <h1>Garden</h1>
        <button type="button" className="gd-info" aria-label="How the garden grows" onClick={() => { play('tap'); setRules(true); }}><Info size={24} weight="bold" /></button>
      </header>

      <section className="card gd-hero">
        <div className="gd-nav">
          <button type="button" className="fh-step" aria-label="Earlier week" disabled={week <= first} onClick={() => go(-1)}><CaretLeft size={20} weight="bold" /></button>
          <span className="gd-week"><b>{weekLabel(week, now)}</b>{perfect && <em>Perfect week</em>}</span>
          <button type="button" className="fh-step" aria-label="Later week" disabled={cur} onClick={() => go(1)}><CaretRight size={20} weight="bold" /></button>
        </div>
        {pct !== undefined && <button type="button" className="gd-up" disabled={!deep} onClick={() => { play('tap'); setTrend(true); }}>
          <b>{pct}<i>%</i></b>
          <span><strong>You showed up</strong>{cur ? rec!.days === 1 ? 'Today' : `Last ${rec!.days} days` : `${grew} of ${all} that week`}
            {said && <em className={said.good ? 'good' : ''}>{said.text}</em>}</span>
          {deep && <CaretRight size={17} weight="bold" aria-hidden="true" />}
        </button>}
        <div className="gd-plot">
          {isles.map((set, i) => (
            <div className="gd-isle" key={week + i}>
              <Island rows={set} today={cur ? td : -1} gold={perfect} lv={lv} picked={picked?.isle === i ? picked.key : undefined} lit={lit} onPick={pick(i)} opening={opening} />
              {picked?.isle === i && (
                <div className="gd-bubble" style={{ left: `clamp(117px, ${(picked.x * 100).toFixed(1)}%, calc(100% - 117px))`, top: `${(picked.y * 100).toFixed(1)}%` }} onClick={() => setPicked(null)}>
                  <b>{picked.name}</b><span>{picked.text}</span>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="gd-foot">
          <GardenNoto facts={facts} look={picked?.key} cheer={opening.length > 0} onAct={setLit} />
          <button type="button" className="gd-next" onClick={() => { play('tap'); if (soon) setShelf(soon.h.id); else setAdding(true); }}>
            {!soon ? <span className="gd-next-t"><b>Plant your first habit</b></span>
              : <><span className="gd-next-t"><b>{soon.to ? PLANT[soon.to.id].name : 'Every plant grown'}</b><small><HabitIcon icon={soon.h.icon} color={soon.h.color} size={15} /><i>{soon.h.name}</i>{soon.to && <u>{soon.to.at - soon.n} to go</u>}</small></span>
                <Pic id={soon.to?.id || 'galaxy'} bed={bedOf(soon.h)} size={46} /></>}
          </button>
        </div>
      </section>

      <Sheet open={trend && deep} onClose={() => setTrend(false)} title="Last 12 weeks" className="gd-sheet">
        {rec && <Scoreboard r={rec} week={week} onWeek={w => { play('tap'); haptic.tap(); if (w !== week) { setPicked(null); setOpening([]); setWeek(w); } setTrend(false); }} />}
      </Sheet>
      <Sheet open={rules} onClose={() => setRules(false)} title="How the garden grows" className="gd-sheet">
        <ul className="gd-rules">
          <li><Pic id="bud" bed="orange" size={44} /><span><b>Each habit gets a bud a day</b>Tick the habit and it opens. Each habit grows its own plants.</span></li>
          <li><span className="gd-dry" /><span><b>Miss it and the spot stays bare</b>A new island starts every Monday.</span></li>
          <li><span className="gd-dry grass" /><span><b>Days off are just grass</b>A habit only gets a bud on the days it’s due.</span></li>
          <li><img className="gd-pic" src={FROST_PIC} width={44} height={57} alt="" /><span><b>A Cryo day freezes the bud</b>Your streak is safe, but nothing grows.</span></li>
          <li><Pic id="cherry" bed="pink" size={44} /><span><b>Keep going, grow better plants</b>The more times you do a habit, the grander its plants get. A missed day never takes one away.</span></li>
          <li><span className="gd-hats">{gardenFrame(null, 1, 3, undefined, 66)}</span><span><b>Noto’s hat grows too</b>A finer one at 7, 30, 100 and 365 days won.</span></li>
        </ul>
      </Sheet>
      <Sheet open={!!shelf} onClose={() => setShelf(null)} title="Plants" className="gd-sheet">
        {shelf && <Collection habits={s.habits} start={shelf} />}
      </Sheet>
      <HabitEditor open={adding} habit={null} onClose={() => setAdding(false)} />
    </main>
  );
}

/** Every plant, for one habit at a time, in the order it grows them */
function Collection({ habits, start }: { habits: Habit[]; start: string }) {
  const [id, setId] = useState(start);
  const h = habits.find(x => x.id === id) || habits[0], n = ticksOf(h).length, bed = bedOf(h), path = pathOf(h), had = plantsHad(h), next = nextPlant(h);
  return <>
    {habits.length > 1 && <div className="gd-tabs">{habits.map(x => (
      <button key={x.id} type="button" aria-label={x.name} aria-pressed={x.id === h.id} className={x.id === h.id ? 'on' : ''} onClick={() => { play('tap'); setId(x.id); }}><HabitIcon icon={x.icon} color={x.color} size={26} /></button>
    ))}</div>}
    <div className="gd-who"><b>{h.name}</b><small>{had.size} of {path.length} plants · done {times(n)}</small></div>
    <div className="gd-grid">{path.map(p => {
      const got = had.has(p.id);
      return <figure key={p.id} className={p.id === next?.id ? 'next' : undefined}><Pic id={p.id} bed={bed} size={70} locked={!got} /><figcaption>{got ? p.name : `At ${p.at}`}</figcaption></figure>;
    })}</div>
  </>;
}
