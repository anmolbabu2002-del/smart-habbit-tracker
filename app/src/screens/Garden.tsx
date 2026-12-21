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

const W = 360, N = 5, TW = (W - 24) / N, TH = TW / 2, D = 30, CX = W / 2, TOP = 92;
const H = TOP + N * TH + D + 26;
const P = (i: number, j: number) => [CX + (i - j) * TW / 2, TOP + (i + j) * TH / 2] as const;
const pt = (p: readonly number[], dy = 0) => `${p[0].toFixed(1)},${(p[1] + dy).toFixed(1)}`;
/** Monday to Sunday on the 5 x 5 plot: a back row of three, the two side corners, two in front.
 *  Worked out so no plant hides another, around an open lawn with a small pond in the middle. */
const SLOTS: [number, number][] = [[0, 2], [1, 1], [2, 0], [0, 4], [4, 0], [3, 4], [4, 3]];
const POND: [number, number] = [2, 2];
const SCALE = TW / 142;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function seedOf(day: string) { let h = 7; for (const c of day) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 9973; }

/** The top of the plot: a diamond with softly rounded corners, dy lower */
function island(dy = 0) {
  const c: [number, number][] = [[0, 0], [N, 0], [N, N], [0, N]], a = 0.5;
  let d = '';
  c.forEach((q, k) => {
    const pv = c[(k + 3) % 4], nx = c[(k + 1) % 4], u = (b: [number, number]) => P(q[0] + (b[0] - q[0]) * a / N, q[1] + (b[1] - q[1]) * a / N);
    d += `${k ? 'L' : 'M'}${pt(u(pv), dy)}Q${pt(P(q[0], q[1]), dy)} ${pt(u(nx), dy)}`;
  });
  return d + 'Z';
}
/** Points along the two front edges (left corner, front corner, right corner), for drips and stones */
function frontEdge(n: number) {
  return Array.from({ length: n }, (_, k) => {
    const t = (k + 0.5) / n * 2, [i, j] = t < 1 ? [t * N, N] : [N, N - (t - 1) * N];
    return P(Math.min(N - 0.35, Math.max(0.35, i)), Math.min(N, Math.max(0.35, j)));
  });
}
function rnd(seed: number) { let a = seed; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; }

// the plot itself never changes: drawn once
const GROUND = (() => {
  const r = rnd(11), layers: string[] = [];
  // soil, built up in thin layers from the bottom, darker below
  for (let k = D; k >= 7; k -= 1.5) {
    const t = (k - 7) / (D - 7);
    layers.push(`<path d="${island(k)}" fill="${t > 0.66 ? '#6b4429' : t > 0.33 ? '#8a5a35' : '#a8723f'}"/>`);
  }
  // seams in the soil and a few stones in it
  layers.push(`<path d="${island(D * 0.5)}" fill="none" stroke="#c48a52" stroke-width="1.4" opacity=".5"/>`);
  layers.push(`<path d="${island(D * 0.8)}" fill="none" stroke="#5a381f" stroke-width="1.2" opacity=".35"/>`);
  frontEdge(16).forEach(([x, y], k) => {
    if (k % 2) return;
    const yy = y + 12 + r() * (D - 18), rx = 2.4 + r() * 2.2;
    layers.push(`<ellipse cx="${(x + (r() - 0.5) * 10).toFixed(1)}" cy="${yy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${(rx * 0.62).toFixed(1)}" fill="#c9a27a" opacity=".85"/>`);
  });
  // grass hanging over the edge, in soft drips
  frontEdge(26).forEach(([x, y]) => { layers.push(`<ellipse cx="${x.toFixed(1)}" cy="${(y + 7.5 + r() * 2).toFixed(1)}" rx="${(4 + r() * 3).toFixed(1)}" ry="${(3 + r() * 2.5).toFixed(1)}" fill="#4d9a3a"/>`); });
  layers.push(`<path d="${island(7)}" fill="#4d9a3a"/><path d="${island(3.5)}" fill="#62b247"/>`);
  return layers.join('');
})();

// small grass tufts and a few tiny flowers on the open tiles (never where a day or the pond is)
const TUFTS = (() => {
  const r = rnd(5), out: string[] = [], busy = new Set([...SLOTS, POND].map(([i, j]) => i + ',' + j));
  for (let k = 0; k < 40; k++) {
    const i = r() * N, j = r() * N;
    if (busy.has(Math.floor(i) + ',' + Math.floor(j)) || i < 0.4 || j < 0.4 || i > N - 0.4 || j > N - 0.4) continue;
    const [x, y] = P(i, j);
    out.push(k % 5 === 0
      ? `<circle cx="${x.toFixed(1)}" cy="${(y - 2).toFixed(1)}" r="1.6" fill="${k % 2 ? '#fff' : '#ffd54a'}"/><circle cx="${(x + 3).toFixed(1)}" cy="${(y - 1).toFixed(1)}" r="1.3" fill="#fff"/>`
      : `<path d="M${(x - 2.5).toFixed(1)} ${y.toFixed(1)}q-.6 -3 -2 -4.6M${x.toFixed(1)} ${y.toFixed(1)}q0 -4 .6 -6M${(x + 2.5).toFixed(1)} ${y.toFixed(1)}q.8 -3 2.4 -4.4" stroke="${k % 2 ? '#5aa843' : '#6dbd52'}" stroke-width="1.3" stroke-linecap="round" fill="none"/>`);
  }
  return out.join('');
})();

function Pond() {
  const [x, y] = P(POND[0] + 0.5, POND[1] + 0.5), rx = TW * 0.5, ry = TH * 0.5;
  return <g>
    <ellipse cx={x} cy={y + 1.5} rx={rx + 3} ry={ry + 2.5} fill="#5aa843" />
    <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="url(#gd-water)" />
    <ellipse cx={x} cy={y - ry * 0.25} rx={rx * 0.92} ry={ry * 0.62} fill="none" stroke="#2f86b8" strokeWidth={1} opacity=".25" />
    <path d={`M${x - rx * 0.5} ${y - ry * 0.2}q${rx * 0.2} -${ry * 0.18} ${rx * 0.42} 0`} stroke="#fff" strokeWidth={1.6} strokeLinecap="round" fill="none" opacity=".75" />
    <path d={`M${x + rx * 0.12} ${y + ry * 0.25}q${rx * 0.14} -${ry * 0.12} ${rx * 0.3} 0`} stroke="#fff" strokeWidth={1.2} strokeLinecap="round" fill="none" opacity=".55" />
    <path d={`M${x + rx * 0.45} ${y - ry * 0.05}a${rx * 0.2} ${ry * 0.22} 0 1 0 0.1 0z`} fill="#5cb848" />
    <path d={`M${x + rx * 0.45} ${y - ry * 0.05}l${rx * 0.2} ${-ry * 0.12}`} stroke="#4ea03c" strokeWidth={1.2} />
    <circle cx={x + rx * 0.38} cy={y - ry * 0.12} r={1.8} fill="#ffb6d0" />
  </g>;
}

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
  const tile = (i: number, j: number, a = 0.06) => [P(i + a, j + a), P(i + 1 - a, j + a), P(i + 1 - a, j + 1 - a), P(i + a, j + 1 - a)].map(q => pt(q)).join(' ');
  const order = SLOTS.map((s, k) => ({ s, k })).sort((a, b) => a.s[0] + a.s[1] - (b.s[0] + b.s[1]));
  const front = P(N, N)[1], top = island();
  return (
    <svg className="gd-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="This week's garden">
      <defs>
        <radialGradient id="gd-top" cx="0.34" cy="0.22" r="0.85"><stop offset="0" stopColor="#c8f29a" /><stop offset=".55" stopColor="#9bd96d" /><stop offset="1" stopColor="#77c052" /></radialGradient>
        <radialGradient id="gd-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" className="gd-glow-in" /><stop offset="1" className="gd-glow-out" /></radialGradient>
        <radialGradient id="gd-gold" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#ffe28a" stopOpacity=".6" /><stop offset="1" stopColor="#ffe28a" stopOpacity="0" /></radialGradient>
        <linearGradient id="gd-water" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#bdeeff" /><stop offset=".5" stopColor="#6fcaf0" /><stop offset="1" stopColor="#3da2d6" /></linearGradient>
        <filter id="gd-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4" /></filter>
        <clipPath id="gd-clip"><path d={top} /></clipPath>
      </defs>
      <ellipse cx={CX} cy={TOP + N * TH * 0.55} rx={W * 0.56} ry={N * TH * 0.9} fill={perfect ? 'url(#gd-gold)' : 'url(#gd-glow)'} />
      <ellipse cx={CX} cy={front + D + 12} rx={W * 0.36} ry={8} className="gd-shadow" filter="url(#gd-soft)" />
      <g dangerouslySetInnerHTML={{ __html: GROUND }} />
      <path d={top} fill="url(#gd-top)" />
      <g clipPath="url(#gd-clip)">
        {Array.from({ length: N * N }, (_, k) => { const i = k % N, j = Math.floor(k / N); return (i + j) % 2 ? null : <polygon key={k} points={tile(i, j, 0)} fill="#fff" opacity=".07" />; })}
      </g>
      <path d={top} fill="none" stroke={perfect ? '#ffd24a' : '#eaffd6'} strokeWidth={perfect ? 2.6 : 1.6} opacity={perfect ? 1 : 0.55} />
      <g dangerouslySetInnerHTML={{ __html: TUFTS }} />
      <Pond />
      {/* ground marks under the plants: dry patches, today's outline, the days still to come, soft shadows */}
      {spots.map((p, k) => {
        const [i, j] = SLOTS[k], [x, y] = P(i + 0.5, j + 0.5);
        if (p.kind === 'missed') {
          const q = (a: number, b: number) => P(i + a, j + b);
          return <g key={'m' + k}><polygon points={tile(i, j, 0.1)} fill="#dcbc8c" /><polygon points={tile(i, j, 0.22)} fill="#cdaa78" opacity=".6" />
            <path d={`M${pt(q(0.28, 0.42))}L${pt(q(0.5, 0.5))}L${pt(q(0.56, 0.76))}M${pt(q(0.5, 0.5))}L${pt(q(0.76, 0.38))}M${pt(q(0.62, 0.62))}L${pt(q(0.74, 0.7))}`} stroke="#a9825a" strokeWidth={1.1} fill="none" strokeLinecap="round" /></g>;
        }
        if (p.kind === 'today') return <polygon key={'t' + k} points={tile(i, j, 0.08)} fill="#fff" fillOpacity=".25" stroke="#fff" strokeOpacity=".95" strokeWidth={1.5} strokeDasharray="4 4" className="gd-today" />;
        if (p.kind === 'future') return <polygon key={'f' + k} points={tile(i, j, 0.14)} fill="#fff" opacity=".13" />;
        if (p.kind === 'plant' || p.kind === 'frost') return <ellipse key={'s' + k} cx={x + TW * 0.16} cy={y + TH * 0.16} rx={TW * 0.4} ry={TH * 0.3} fill="#2d5a1c" opacity=".2" filter="url(#gd-soft)" />;
        return null;
      })}
      {picked >= 0 && <polygon points={tile(SLOTS[picked][0], SLOTS[picked][1], 0.06)} fill="#fff" opacity=".35" />}
      {order.map(({ s: [i, j], k }) => {
        const [x, y] = P(i + 0.5, j + 0.5), p = spots[k];
        return <SpotPlant key={p.day + p.kind + (p.sp || '')} p={p} x={x} y={y + TH * 0.12} grow={grow === p.day} />;
      })}
      {/* tap targets, one per day: the tile and the plant above it */}
      {spots.map((p, k) => { if (p.kind === 'future') return null; const [x, y] = P(SLOTS[k][0] + 0.5, SLOTS[k][1] + 0.5);
        return <rect key={'h' + k} x={x - TW * 0.45} y={y - TW * 1.3} width={TW * 0.9} height={TW * 1.3 + TH * 0.5} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => onPick(k)} />; })}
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
          <div className="gd-bubble" style={{ left: `${(bx / W) * 100}%`, top: `${((by - TW * 1.15) / H) * 100}%` }} onClick={() => setPicked(-1)}>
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
