// The garden: a small plot of land for each week, one spot a day, grown by the streak's own verdict
// on that day (lib/weekGarden.ts). Calm by design: no points, no coins, just how you showed up.
import { useEffect, useMemo, useState } from 'react';
import { CaretLeft, CaretRight, Info } from '@phosphor-icons/react';
import { useApp, update } from '../lib/store';
import { addDays, parseYmd, prettyDay, today, weekOf } from '../lib/dates';
import { streakOf } from '../lib/streak';
import { FLORA, floraArt, type FloraId } from '../lib/flora';
import { frost, sprout } from '../lib/flora/special';
import { UNLOCKS, STARLIGHT_AT, firstWeek, gardenWeek, nextUnlock, weekPerfect, type Spot } from '../lib/weekGarden';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import { Sheet } from '../components/Sheet';
import { HabitEditor } from '../components/HabitEditor';

const W = 340, N = 3, TW = (W - 24) / N, TH = TW / 2, D = 22, CX = W / 2, TOP = 124;
const H = TOP + N * TH + D + 18;
const P = (i: number, j: number) => [CX + (i - j) * TW / 2, TOP + (i + j) * TH / 2] as const;
const pt = (p: readonly number[]) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
/** Monday to Sunday on the 3 x 3 plot, back to front; the two side corners stay grass */
const SLOTS: [number, number][] = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2]];
const SCALE = TW / 175;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function seedOf(day: string) { let h = 7; for (const c of day) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 9973; }

function spotArt(p: Spot) {
  const a = p.kind === 'plant' ? FLORA[p.sp!].draw(seedOf(p.day))
    : p.kind === 'frost' ? frost(seedOf(p.day))
    : p.kind === 'today' ? sprout(p.due ? (p.done ?? 0) / p.due : 0) : null;
  return a ? `<defs>${a.defs.join('')}</defs>${a.s}` : '';
}

function SpotPlant({ p, x, y, grow }: { p: Spot; x: number; y: number; grow: boolean }) {
  const html = useMemo(() => spotArt(p), [p.kind, p.sp, p.day, p.done, p.due]);
  if (!html) return null;
  return (
    <g transform={`translate(${(x - 100 * SCALE).toFixed(1)} ${(y - 236 * SCALE).toFixed(1)}) scale(${SCALE.toFixed(4)})`}>
      <g className={grow ? 'gd-grow' : undefined} dangerouslySetInnerHTML={{ __html: html }} />
    </g>
  );
}

function Plot({ spots, perfect, grow, picked, onPick }: { spots: Spot[]; perfect: boolean; grow: string; picked: number; onPick: (i: number) => void }) {
  const [L, B, R, T] = [P(0, N), P(N, N), P(N, 0), P(0, 0)];
  const tile = (i: number, j: number, a = 0.06) => [P(i + a, j + a), P(i + 1 - a, j + a), P(i + 1 - a, j + 1 - a), P(i + a, j + 1 - a)].map(pt).join(' ');
  const order = SLOTS.map((s, k) => ({ s, k })).sort((a, b) => a.s[0] + a.s[1] - (b.s[0] + b.s[1]));
  return (
    <svg className="gd-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="This week's garden">
      <defs>
        <linearGradient id="gd-l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a8784c" /><stop offset="1" stopColor="#7f5434" /></linearGradient>
        <linearGradient id="gd-r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8c603b" /><stop offset="1" stopColor="#64402a" /></linearGradient>
        <linearGradient id="gd-top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#b6ea8a" /><stop offset="1" stopColor="#86cb5e" /></linearGradient>
        <radialGradient id="gd-gold" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#ffe28a" stopOpacity=".55" /><stop offset="1" stopColor="#ffe28a" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx={CX} cy={B[1] + D + 9} rx={W * 0.4} ry={9} className="gd-shadow" />
      {perfect && <ellipse cx={CX} cy={TOP + N * TH / 2} rx={W * 0.62} ry={N * TH * 0.75} fill="url(#gd-gold)" />}
      <polygon points={[L, B, [B[0], B[1] + D], [L[0], L[1] + D]].map(pt).join(' ')} fill="url(#gd-l)" />
      <polygon points={[B, R, [R[0], R[1] + D], [B[0], B[1] + D]].map(pt).join(' ')} fill="url(#gd-r)" />
      <path d={`M${pt([L[0], L[1] + D * 0.6])}L${pt([B[0], B[1] + D * 0.6])}L${pt([R[0], R[1] + D * 0.6])}`} stroke="#c8965f" strokeWidth={1.2} opacity=".45" fill="none" />
      <polygon points={[L, B, R, [R[0], R[1] + 6], [B[0], B[1] + 6], [L[0], L[1] + 6]].map(pt).join(' ')} fill="#5ea844" />
      <polygon points={[L, B, R, T].map(pt).join(' ')} fill="url(#gd-top)" />
      {Array.from({ length: N * N }, (_, k) => { const i = k % N, j = Math.floor(k / N); return (i + j) % 2 ? null : <polygon key={k} points={tile(i, j, 0)} fill="#fff" opacity=".1" />; })}
      <polyline points={[L, T, R].map(pt).join(' ')} fill="none" stroke={perfect ? '#ffd95a' : '#e8ffd2'} strokeWidth={perfect ? 2.4 : 1.4} opacity={perfect ? 0.95 : 0.6} />
      {perfect && <polyline points={[L, B, R].map(pt).join(' ')} fill="none" stroke="#f2b92e" strokeWidth={2} opacity=".8" />}
      {/* the two corners that aren't days: a few stones in the grass */}
      {[[2, 0], [0, 2]].map(([i, j], k) => { const [x, y] = P(i + 0.5, j + 0.5); return <g key={k} opacity=".9">
        <ellipse cx={x - 6} cy={y + 2} rx={5} ry={2.8} fill="#9aa39a" /><ellipse cx={x - 7} cy={y + 1} rx={3.6} ry={1.8} fill="#c7cec6" />
        <ellipse cx={x + 5} cy={y + 4} rx={3.4} ry={2} fill="#8f988f" />
        <path d={`M${x + 10} ${y + 2}q-1 -4 -2 -6M${x + 12} ${y + 2}q0 -5 1 -7M${x + 14} ${y + 2}q1 -3 3 -5`} stroke="#5fae45" strokeWidth={1.3} strokeLinecap="round" fill="none" />
      </g>; })}
      {/* ground marks under the plants: dry patches, today's outline, the days still to come */}
      {spots.map((p, k) => {
        const [i, j] = SLOTS[k];
        if (p.kind === 'missed') {
          const q = (a: number, b: number) => P(i + a, j + b);
          return <g key={'m' + k}><polygon points={tile(i, j, 0.1)} fill="#d9b98a" /><polygon points={tile(i, j, 0.2)} fill="#cfae7e" opacity=".6" />
            <path d={`M${pt(q(0.28, 0.42))}L${pt(q(0.5, 0.5))}L${pt(q(0.56, 0.76))}M${pt(q(0.5, 0.5))}L${pt(q(0.76, 0.38))}M${pt(q(0.62, 0.62))}L${pt(q(0.74, 0.7))}`} stroke="#a9825a" strokeWidth={1.2} fill="none" strokeLinecap="round" /></g>;
        }
        if (p.kind === 'today') return <polygon key={'t' + k} points={tile(i, j, 0.1)} fill="#fff" fillOpacity=".22" stroke="#fff" strokeOpacity=".9" strokeWidth={1.6} strokeDasharray="5 5" className="gd-today" />;
        if (p.kind === 'future') return <polygon key={'f' + k} points={tile(i, j, 0.12)} fill="#fff" opacity=".12" />;
        return null;
      })}
      {picked >= 0 && <polygon points={tile(SLOTS[picked][0], SLOTS[picked][1], 0.08)} fill="#fff" opacity=".3" />}
      {order.map(({ s: [i, j], k }) => {
        const [x, y] = P(i + 0.5, j + 0.5), p = spots[k];
        return <SpotPlant key={p.day + p.kind + (p.sp || '')} p={p} x={x} y={y + TH * 0.1} grow={grow === p.day} />;
      })}
      {/* tap targets, one per day */}
      {spots.map((p, k) => { const [i, j] = SLOTS[k]; return p.kind === 'future' ? null : (
        <polygon key={'h' + k} points={tile(i, j, 0)} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => onPick(k)} />
      ); })}
    </svg>
  );
}

const weekLabel = (wk: string, now: string) => {
  const cur = weekOf(now);
  if (wk === cur) return 'This week';
  if (wk === addDays(cur, -7)) return 'Last week';
  const a = parseYmd(wk), b = parseYmd(addDays(wk, 6)), m = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short' });
  return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${m(b)}` : `${a.getDate()} ${m(a)} – ${b.getDate()} ${m(b)}`;
};

function spotWords(p: Spot): [string, string] {
  const day = p.kind === 'today' ? 'Today' : prettyDay(p.day);
  switch (p.kind) {
    case 'plant': return [day, `${p.n} ${p.n === 1 ? 'habit' : 'habits'} · ${FLORA[p.sp!].name}${p.tier === 'rare' ? ', for a perfect week' : p.isNew ? ', new' : ''}`];
    case 'frost': return [day, 'Saved by a Cryo'];
    case 'missed': return [day, 'Missed'];
    case 'today': return [day, p.due ? `${p.done} of ${p.due} done` : 'Nothing due'];
    case 'before': return [day, 'Before your garden began'];
    default: return [day, p.skip ? 'A habit was deleted, the day didn’t count' : 'Rest day'];
  }
}

/** A small picture of one species (or a stand-in), for the cards and the collection */
function Mini({ id, locked, size = 56 }: { id: FloraId; locked?: boolean; size?: number }) {
  const html = useMemo(() => floraArt(id, 1), [id]);
  return <svg className={'gd-mini' + (locked ? ' locked' : '')} width={size} height={size * 1.15} viewBox="0 20 200 230" dangerouslySetInnerHTML={{ __html: html }} />;
}
function MiniKind({ kind, size = 44 }: { kind: 'frost' | 'sprout'; size?: number }) {
  const html = useMemo(() => { const a = kind === 'frost' ? frost(3) : sprout(0.6); return `<defs>${a.defs.join('')}</defs>${a.s}`; }, [kind]);
  return <svg className="gd-mini" width={size} height={size} viewBox="40 120 120 125" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Garden() {
  const s = useApp(), now = today();
  const [week, setWeek] = useState(() => weekOf(now));
  const [picked, setPicked] = useState(-1);
  const [rules, setRules] = useState(false);
  const [shelf, setShelf] = useState(false);
  const [adding, setAdding] = useState(false);
  const spots = useMemo(() => gardenWeek(s, week, now), [s, week, now]);
  const first = useMemo(() => firstWeek(s, now), [s, now]);
  const perfect = weekPerfect(spots);
  const streak = streakOf(s, now), next = nextUnlock(streak);
  const counts = { grew: spots.filter(p => p.kind === 'plant').length, cryo: spots.filter(p => p.kind === 'frost').length, missed: spots.filter(p => p.kind === 'missed').length };

  // today's plant grows in front of you, once, the first time you see it
  const todays = spots.find(p => p.day === now);
  const grow = todays?.kind === 'plant' && s.gardenGrew !== now && !calm() ? now : '';
  useEffect(() => {
    if (todays?.kind !== 'plant' || s.gardenGrew === now) return;
    const t = window.setTimeout(() => { play('habit'); haptic.success(); }, 250);
    update(d => { d.gardenGrew = now; });
    return () => clearTimeout(t);
  }, [todays?.kind, now]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (dir: -1 | 1) => {
    const to = addDays(week, dir * 7);
    if (to > weekOf(now) || to < first) return;
    play('tap'); setPicked(-1); setWeek(to);
  };
  const pick = (k: number) => { play('tap'); haptic.tap(); setPicked(p => p === k ? -1 : k); };
  const bubble = picked >= 0 ? spotWords(spots[picked]) : null;
  const [bx, by] = picked >= 0 ? P(SLOTS[picked][0] + 0.5, SLOTS[picked][1] + 0.5) : [0, 0];
  const noHabits = !s.habits.length;

  return (
    <main className="screen gd">
      <header className="gd-head">
        <h1>Garden</h1>
        <button type="button" className="gd-info" aria-label="How the garden grows" onClick={() => { play('tap'); setRules(true); }}><Info size={20} weight="bold" /></button>
      </header>
      <div className="gd-nav">
        <button type="button" aria-label="Earlier week" disabled={week <= first} onClick={() => go(-1)}><CaretLeft size={20} weight="bold" /></button>
        <b>{weekLabel(week, now)}</b>
        <button type="button" aria-label="Later week" disabled={week >= weekOf(now)} onClick={() => go(1)}><CaretRight size={20} weight="bold" /></button>
      </div>
      <div className="gd-plot" onClick={e => { if (e.target === e.currentTarget) setPicked(-1); }}>
        {perfect && <span className="gd-perfect">Perfect week</span>}
        <Plot spots={spots} perfect={perfect} grow={grow} picked={picked} onPick={pick} />
        {bubble && (
          <div className="gd-bubble" style={{ left: `${(bx / W) * 100}%`, top: `${((by - TH * 0.1) / H) * 100}%` }} onClick={() => setPicked(-1)}>
            <b>{bubble[0]}</b><span>{bubble[1]}</span>
          </div>
        )}
      </div>

      {noHabits ? (
        <div className="gd-card gd-empty">
          <b>Every day grows a spot here</b>
          <p>Finish your habits and the day becomes a plant.</p>
          <button type="button" className="btn block" onClick={() => { play('tap'); setAdding(true); }}>Add a habit</button>
        </div>
      ) : <>
        <div className="gd-card gd-counts">
          <span><i className="dot mint" /><b>{counts.grew}</b><small>Grew</small></span>
          <span><i className="dot blue" /><b>{counts.cryo}</b><small>Cryo</small></span>
          <span><i className="dot red" /><b>{counts.missed}</b><small>Missed</small></span>
        </div>
        <button type="button" className="gd-card gd-next" onClick={() => { play('tap'); setShelf(true); }}>
          {next ? <>
            <Mini id={next.species.find(x => UNLOCKS.find(u => u.id === x)?.tier === 'tree') || next.species[0]} size={50} />
            <span className="gd-next-txt">
              <b>{FLORA[next.species[0]].name}{next.species.length > 1 ? ` and ${next.species.length - 1} more` : ''}</b>
              <small>Grow from a {next.at}-day streak</small>
              <span className="gd-bar"><i style={{ width: `${Math.max(4, Math.min(100, (streak / next.at) * 100))}%` }} /></span>
            </span>
          </> : <>
            <Mini id="starlight" size={50} />
            <span className="gd-next-txt"><b>Every species grows for you</b><small>Keep the streak to keep them</small></span>
          </>}
          <CaretRight size={18} weight="bold" className="gd-chev" />
        </button>
      </>}

      <Sheet open={rules} onClose={() => setRules(false)} title="How the garden grows" className="gd-sheet">
        <ul className="gd-rules">
          <li><Mini id="oak" size={44} /><span><b>Finish everything due today</b>The day grows a plant: flowers for 1 habit, a bush for 2, a tree for 3 or more.</span></li>
          <li><MiniKind kind="frost" /><span><b>A Cryo day</b>Your streak is safe, but nothing grows.</span></li>
          <li><span className="gd-dry" /><span><b>A missed day</b>Leaves a dry patch for the rest of the week.</span></li>
          <li><Mini id="crystal" size={44} /><span><b>A perfect week</b>Seven days without a Cryo grow a crystal tree.</span></li>
        </ul>
        <p className="gd-fine">It follows your streak exactly: a habit made today can’t grow a day, and deleting a habit instead of doing it leaves the day empty.</p>
      </Sheet>

      <Sheet open={shelf} onClose={() => setShelf(false)} title="Species" className="gd-sheet">
        <Collection streak={streak} perfectWeeks={(s.perfectWeeks || []).length} />
      </Sheet>
      <HabitEditor open={adding} habit={null} onClose={() => setAdding(false)} />
    </main>
  );
}

function Collection({ streak, perfectWeeks }: { streak: number; perfectWeeks: number }) {
  const levels = [...new Set(UNLOCKS.filter(u => u.tier !== 'rare').map(u => u.at))].sort((a, b) => a - b);
  const growing = UNLOCKS.filter(u => u.tier === 'rare' ? (u.id === 'crystal' ? perfectWeeks > 0 : perfectWeeks > 0 && streak >= STARLIGHT_AT) : u.at <= streak).length;
  const group = (title: string, items: { id: FloraId; open: boolean }[]) => (
    <section key={title} className="gd-shelf">
      <h3>{title}</h3>
      <div className="gd-grid">{items.map(({ id, open }) => <figure key={id}><Mini id={id} locked={!open} size={62} /><figcaption>{FLORA[id].name}</figcaption></figure>)}</div>
    </section>
  );
  return <>
    <p className="gd-fine">{growing} of {UNLOCKS.length} can grow on your streak of {streak} {streak === 1 ? 'day' : 'days'}.</p>
    {levels.map(at => group(at ? `From a ${at}-day streak` : 'From day one', UNLOCKS.filter(u => u.at === at && u.tier !== 'rare').map(u => ({ id: u.id, open: u.at <= streak }))))}
    {group('A perfect week', [{ id: 'crystal', open: perfectWeeks > 0 }, { id: 'starlight', open: perfectWeeks > 0 && streak >= STARLIGHT_AT }])}
  </>;
}
