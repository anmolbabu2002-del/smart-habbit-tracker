// The garden, in 2.5D: a winding path leads into the distance with every habit's plant along it,
// smaller further back. Light, shadows and life follow the time of day (butterflies by day,
// lanterns and fireflies at night). Each visit the plants catch up on the votes since last time,
// growing in front of you; a plant that reaches a new stage gets a moment of its own.
// It's all flat drawings placed in perspective, so it costs no more than any other screen.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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

/** Where the plant's box starts (it fits the grown plant) and where its soil sits in the box */
function boxOf(habit: Habit, fit: number) {
  const top = Math.round(Math.max(0, Math.min(176, 236 - plantHeight(plantOf(habit), fit) - 16)));
  return { top, base: (236 - top) / (260 - top) };
}

function Plant({ habit, votes, fit = votes, size = 'plot' }: { habit: Habit; votes: number; fit?: number; size?: 'plot' | 'big' }) {
  const { top, base } = boxOf(habit, fit);
  const art = useMemo(() => plantArt(plantOf(habit), votes, habit.id, habit.color), [habit.id, habit.color, habit.plant, votes]);
  const sway = useMemo(() => { let h = 0; for (const c of habit.id) h = (h * 31 + c.charCodeAt(0)) | 0; return { ['--sw' as string]: `${4.6 + (Math.abs(h) % 30) / 10}s`, ['--sd' as string]: `-${Math.abs(h) % 50 / 10}s` }; }, [habit.id]);
  return (
    <svg className={'g-plant ' + size} viewBox={`0 ${top} 200 ${260 - top}`} style={{ aspectRatio: `200 / ${260 - top}`, transformOrigin: `50% ${(base * 100).toFixed(1)}%` }} aria-hidden="true">
      <g dangerouslySetInnerHTML={{ __html: art.defs + art.ground }} />
      <g className="g-sway" style={sway} dangerouslySetInnerHTML={{ __html: art.plant }} />
      {votes === 0 && <g className="g-empty"><ellipse cx="100" cy="226" rx="16" ry="5" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="2" strokeDasharray="4 4" /></g>}
    </svg>
  );
}

// ── the world's geometry: depth t runs from 0 (at your feet) to 1 (the horizon) ──
type World = { W: number; H: number; ox: number; sw: number; hz: number; by: number };
const yAt = (w: World, t: number) => w.hz + (w.by - w.hz) * (1 - t) / (1 + 1.3 * t);
const sAt = (t: number) => 1 / (1 + 1.3 * t);
const pathX = (w: World, t: number) => w.ox + w.sw / 2 + w.sw * 0.15 * Math.sin(1.1 + t * 4.4) * (1 - t * 0.6);
const pathHalf = (w: World, t: number) => w.sw * 0.15 * (1 - t) + w.sw * 0.012;
function rng(seed: number) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

type Spot = { h: Habit; t: number; x: number; y: number; w: number; s: number; side: number };
function layout(w: World, habits: Habit[]): Spot[] {
  const n = habits.length, step = n > 1 ? Math.min(0.8 / (n - 1), 0.17) : 0;
  return habits.map((h, i) => {
    const t = 0.05 + i * step, s = sAt(t), side = i % 2 ? 1 : -1, pw = w.sw * 0.56 * s;
    let x = pathX(w, t) + side * (pathHalf(w, t) + pw * 0.4 + w.sw * 0.02 * s);
    x = Math.max(w.ox + pw * 0.42, Math.min(w.ox + w.sw - pw * 0.42, x));
    return { h, t, x, y: yAt(w, t), w: pw, s, side };
  });
}

const lanternsAt = (w: World) => [0.2, 0.52].map((t, k) => { const sc = sAt(t); return { sc, x: pathX(w, t) + (k ? -1 : 1) * (pathHalf(w, t) + 8 * sc), y: yAt(w, t), h: 46 * sc, bw: 9 * sc }; });
const lampBox = (l: { sc: number; x: number; y: number; h: number; bw: number }, lit: boolean) =>
  `<rect x="${(l.x - l.bw / 2).toFixed(1)}" y="${(l.y - l.h - l.bw * 1.3).toFixed(1)}" width="${l.bw.toFixed(1)}" height="${(l.bw * 1.3).toFixed(1)}" rx="${(2 * l.sc).toFixed(1)}" fill="${lit ? '#ffe28a' : '#f3ead8'}" stroke="#4a3a30" stroke-width="${(1.6 * l.sc).toFixed(1)}"/><path d="M${(l.x - l.bw * 0.7).toFixed(1)} ${(l.y - l.h - l.bw * 1.3).toFixed(1)}L${l.x.toFixed(1)} ${(l.y - l.h - l.bw * 2).toFixed(1)}L${(l.x + l.bw * 0.7).toFixed(1)} ${(l.y - l.h - l.bw * 1.3).toFixed(1)}Z" fill="#4a3a30"/>`;

/** Lit lanterns, drawn above the night tint so they glow */
function Lamps({ w }: { w: World }) {
  const html = `<defs><radialGradient id="gl"><stop offset="0" stop-color="#fff1b8" stop-opacity=".95"/><stop offset=".3" stop-color="#ffd86b" stop-opacity=".4"/><stop offset="1" stop-color="#ffcc4d" stop-opacity="0"/></radialGradient></defs>`
    + lanternsAt(w).map(l => `<circle class="g-lamp" cx="${l.x.toFixed(1)}" cy="${(l.y - l.h - l.bw * 0.6).toFixed(1)}" r="${(52 * l.sc).toFixed(1)}" fill="url(#gl)"/>${lampBox(l, true)}`).join('');
  return <svg className="g-lamps" width={w.W} height={w.H} viewBox={`0 0 ${w.W} ${w.H}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
}

/** The ground: hills and a tree line on the horizon, meadow, the winding path, grass, shadows, lanterns */
function Ground({ w, spots, period, sunSide }: { w: World; spots: Spot[]; period: Period; sunSide: number }) {
  const lit = period === 'night' || period === 'dusk';
  const svg = useMemo(() => {
    const r = rng(7), { W, H, hz } = w;
    let s = `<defs><linearGradient id="gm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--g-far)"/><stop offset="1" stop-color="var(--g-near)"/></linearGradient>
      <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2c9a4"/><stop offset="1" stop-color="#c79a6a"/></linearGradient>
</defs>`;
    // far hills and a soft tree line on the horizon
    s += `<path d="M0 ${hz - 46}C${W * 0.2} ${hz - 82} ${W * 0.38} ${hz - 70} ${W * 0.55} ${hz - 52}C${W * 0.72} ${hz - 36} ${W * 0.85} ${hz - 78} ${W} ${hz - 60}V${hz + 2}H0Z" fill="var(--g-hill1)"/>`;
    s += `<path d="M0 ${hz - 22}C${W * 0.25} ${hz - 44} ${W * 0.5} ${hz - 30} ${W * 0.7} ${hz - 24}C${W * 0.85} ${hz - 20} ${W * 0.92} ${hz - 36} ${W} ${hz - 30}V${hz + 2}H0Z" fill="var(--g-hill2)"/>`;
    for (let x = -10; x < W + 20; x += 9 + r() * 10) { const rr = 7 + r() * 9; s += `<circle cx="${x.toFixed(1)}" cy="${(hz - rr * 0.55).toFixed(1)}" r="${rr.toFixed(1)}" fill="var(--g-trees)"/>`; }
    s += `<rect x="0" y="${hz}" width="${W}" height="${H - hz}" fill="url(#gm)"/>`;
    // meadow patches for texture
    for (let i = 0; i < 22; i++) { const t = r(), y = yAt(w, t), sc = sAt(t); s += `<ellipse cx="${(r() * W).toFixed(1)}" cy="${y.toFixed(1)}" rx="${(60 * sc + 10).toFixed(1)}" ry="${(12 * sc + 2).toFixed(1)}" fill="#fff" opacity="${(0.04 + r() * 0.04).toFixed(3)}"/>`; }
    // the path, wide at your feet and narrowing into the distance
    const L: string[] = [], R: string[] = [];
    for (let k = 0; k <= 40; k++) { const t = -0.12 + (1.12 * k) / 40, y = yAt(w, t), cx = pathX(w, t), hw = pathHalf(w, t); L.push(`${(cx - hw).toFixed(1)} ${y.toFixed(1)}`); R.unshift(`${(cx + hw).toFixed(1)} ${y.toFixed(1)}`); }
    s += `<path d="M${L.join('L')}L${R.join('L')}Z" fill="url(#gp)" stroke="#a9805a" stroke-opacity=".35" stroke-width="2"/>`;
    for (let k = 0; k < 13; k++) { const t = 0.02 + k * 0.075, y = yAt(w, t), hw = pathHalf(w, t), cx = pathX(w, t) + (k % 2 ? 1 : -1) * hw * 0.25; s += `<ellipse cx="${cx.toFixed(1)}" cy="${(y + 1.5 * sAt(t)).toFixed(1)}" rx="${(hw * 0.42).toFixed(1)}" ry="${(hw * 0.15).toFixed(1)}" fill="#a07850" opacity=".35"/><ellipse cx="${cx.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(hw * 0.4).toFixed(1)}" ry="${(hw * 0.13).toFixed(1)}" fill="#efe0c8"/>`; }
    // grass tufts and little flowers, bigger the closer they are
    for (let i = 0; i < 90; i++) {
      const t = Math.pow(r(), 1.4), y = yAt(w, t), sc = sAt(t), x = r() * W;
      if (Math.abs(x - pathX(w, t)) < pathHalf(w, t) + 6) continue;
      const hgt = 9 * sc + 2, c = r() < 0.5 ? '#3f9a52' : '#5cb868';
      s += `<path d="M${(x - 3 * sc).toFixed(1)} ${y.toFixed(1)}l${(-2 * sc).toFixed(1)} ${(-hgt).toFixed(1)}M${x.toFixed(1)} ${y.toFixed(1)}l0 ${(-hgt * 1.25).toFixed(1)}M${(x + 3 * sc).toFixed(1)} ${y.toFixed(1)}l${(2 * sc).toFixed(1)} ${(-hgt).toFixed(1)}" stroke="${c}" stroke-width="${(1.6 * sc + 0.4).toFixed(2)}" stroke-linecap="round" fill="none"/>`;
      if (i % 6 === 0) s += `<circle cx="${x.toFixed(1)}" cy="${(y - hgt * 1.3).toFixed(1)}" r="${(2.2 * sc + 0.6).toFixed(1)}" fill="${['#fff', '#ffe27a', '#ffb3c7', '#c7b5ff'][i % 4]}"/>`;
    }
    return s;
  }, [w]);
  // plant shadows fall away from the sun
  const shadows = spots.map(p => `<ellipse cx="${(p.x - sunSide * p.w * 0.14).toFixed(1)}" cy="${(p.y + 3 * p.s).toFixed(1)}" rx="${(p.w * 0.36).toFixed(1)}" ry="${(p.w * 0.075).toFixed(1)}" fill="#0b2a12" opacity="${period === 'night' ? 0.12 : 0.2}"/>`).join('');
  // two lanterns along the path (their lit lamps are drawn again above the night tint)
  const lanterns = lanternsAt(w).map(l => `<rect x="${(l.x - 1.4 * l.sc).toFixed(1)}" y="${(l.y - l.h).toFixed(1)}" width="${(2.8 * l.sc).toFixed(1)}" height="${l.h.toFixed(1)}" fill="#4a3a30"/>${lampBox(l, lit)}`).join('');
  return <svg className="g-ground" width={w.W} height={w.H} viewBox={`0 0 ${w.W} ${w.H}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg + shadows + lanterns }} />;
}

function Butterfly({ i }: { i: number }) {
  const c = ['#ffb84d', '#9ad0ff', '#ff9ec0'][i % 3];
  return (
    <svg className={'g-bfly b' + i} viewBox="-12 -10 24 20" aria-hidden="true">
      <g className="wl"><path d="M0 0C-4 -9 -12 -9 -11 -2C-10 3 -4 3 0 0Z" fill={c} /><path d="M0 0C-3 4 -8 8 -6 9C-3 9 -1 4 0 0Z" fill={c} opacity=".85" /></g>
      <g className="wr"><path d="M0 0C4 -9 12 -9 11 -2C10 3 4 3 0 0Z" fill={c} /><path d="M0 0C3 4 8 8 6 9C3 9 1 4 0 0Z" fill={c} opacity=".85" /></g>
      <rect x="-0.8" y="-4" width="1.6" height="9" rx=".8" fill="#3a2a20" />
    </svg>
  );
}

export function Garden() {
  const s = useApp();
  const habits = s.habits;
  const period = useMemo(() => periodOf(hourNow()), []);
  const sunSide = period === 'dawn' ? -1 : 1; // morning sun on the left, afternoon on the right
  const target = useMemo(() => votesNow(habits), [habits]);
  const start = useRef<Record<string, number> | null>(null);
  const seenDay = useRef<string | null>(s.gardenSeen?.day ?? null);
  if (!start.current) start.current = Object.fromEntries(habits.map(h => [h.id, Math.min(target[h.id], s.gardenSeen ? (s.gardenSeen.votes[h.id] ?? 0) : 0)]));
  const [shown, setShown] = useState<Record<string, number>>(() => calm() ? target : start.current!);
  const [ups, setUps] = useState<string[]>([]);
  const [open, setOpen] = useState<Habit | null>(null);
  const [rustle, setRustle] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ W: number; H: number } | null>(null);

  useEffect(() => { settlePlants(habits); }, [habits]);
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setSize({ W: el.clientWidth, H: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const world: World | null = useMemo(() => {
    if (!size) return null;
    const { W, H } = size, sw = Math.min(W, 560);
    const hz = Math.round(Math.max(250, H * 0.4));
    return { W, H, ox: (W - sw) / 2, sw, hz, by: H - 92 };
  }, [size]);
  const spots = useMemo(() => world ? layout(world, habits) : [], [world, habits]);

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

  // the catch-up: each plant grows from where it was to where it is, front to back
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
    const t0 = performance.now() + 500;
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
  const label = (h: Habit) => `${h.name}: ${SPECIES_NAME[plantOf(h)]}, ${stageOf(target[h.id]).name}, ${target[h.id]} votes`;

  return (
    <main className={'garden ' + period} ref={box}>
      <div className="g-sky" style={world ? { height: world.hz + 4 } : undefined} aria-hidden="true">
        {period === 'night' ? <Stars /> : <span className={'g-sun ' + period} />}
        {period === 'night' && <span className="g-moon" />}
        {period !== 'night' && <><span className="g-cloud c1" /><span className="g-cloud c2" /></>}
      </div>
      {world && <>
        <Ground w={world} spots={spots} period={period} sunSide={sunSide} />
        <div className="g-world">
          {[...spots].sort((a, b) => b.t - a.t).map(p => {
            const { base } = boxOf(p.h, target[p.h.id]);
            return (
              <button key={p.h.id} type="button" aria-label={label(p.h)} onClick={() => tap(p.h)}
                className={'g-spot' + (ups.includes(p.h.id) ? ' levelup' : '') + (rustle === p.h.id ? ' rustle' : '')}
                style={{ left: p.x, top: p.y, width: p.w, transform: `translate(-50%, -${(base * 100).toFixed(1)}%)` }}>
                {ups.includes(p.h.id) && <span className="g-rays" />}
                <Plant habit={p.h} votes={shown[p.h.id] ?? target[p.h.id]} fit={target[p.h.id]} />
              </button>
            );
          })}
        </div>
        <div className={'g-light ' + period} style={{ top: world.hz - 90 }} aria-hidden="true" />
        {(period === 'night' || period === 'dusk') && <Lamps w={world} />}
        {(period === 'night' || period === 'dusk') && <div className="g-flies" style={{ top: world.hz }} aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ left: `${6 + i * 9.5}%`, top: `${10 + ((i * 29) % 70)}%`, animationDelay: `${-i * 1.3}s`, animationDuration: `${6 + (i % 4)}s` }} />)}</div>}
        {(period === 'day' || period === 'dawn' || period === 'golden') && habits.length > 0 && <div className="g-flutter" style={{ top: world.hz }} aria-hidden="true"><Butterfly i={0} /><Butterfly i={1} /></div>}
      </>}
      <header className="g-head">
        <h1>Garden</h1>
        <p>{habits.length ? `${habits.length} ${habits.length === 1 ? 'plant' : 'plants'} · ${total} ${total === 1 ? 'vote' : 'votes'}` : 'Nothing planted yet'}</p>
        {story.title && <div className="g-story"><b>{story.title}</b>{story.line && <span>{story.line}</span>}</div>}
        {!story.title && habits.length > 0 && <p className="g-hint">Tap a plant to see its habit</p>}
        {habits.length === 0 && <div className="g-empty-note">Add a habit on Today and its plant appears here, along the path. Every tick helps it grow.</div>}
      </header>
      <Sheet open={!!open} onClose={() => setOpen(null)} className="g-sheet">
        {open && <PlantDetails habit={habits.find(h => h.id === open.id) || open} period={period} />}
      </Sheet>
    </main>
  );
}

function Stars() {
  const stars = useMemo(() => Array.from({ length: 40 }, (_, i) => ({ x: (i * 73.7) % 100, y: (i * 37.3) % 80, r: 0.5 + ((i * 7) % 5) / 5, d: (i % 7) * 0.6 })), []);
  return <>{stars.map((s, i) => <i key={i} className="g-star" style={{ left: s.x + '%', top: s.y + '%', width: s.r * 2.4, height: s.r * 2.4, animationDelay: s.d + 's' }} />)}</>;
}

function PlantDetails({ habit, period }: { habit: Habit; period: Period }) {
  const v = votesNow([habit])[habit.id], st = stageOf(v);
  return (
    <div className="g-detail">
      <div className={'g-detail-art ' + period}><Plant habit={habit} votes={v} size="big" /></div>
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
