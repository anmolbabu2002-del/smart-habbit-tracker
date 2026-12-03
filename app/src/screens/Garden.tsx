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

/** Where the light comes from at each time of day, as a shadow on the ground: sideways lean (sx,
 *  per unit of height; negative falls left), length toward you (k), darkness (op). The sun is
 *  high at midday (short shadows) and low at dawn and evening (long ones); at night the moon. */
type Light = { sx: number; k: number; op: number; c: string };
const LIGHT: Record<Period, Light> = {
  day: { sx: -0.32, k: 0.2, op: 0.26, c: '#0e2c1b' },
  dawn: { sx: 1.05, k: 0.3, op: 0.2, c: '#2a1f3f' },
  golden: { sx: -1.2, k: 0.34, op: 0.26, c: '#3a2210' },
  dusk: { sx: -1.35, k: 0.28, op: 0.15, c: '#1d1636' },
  night: { sx: -0.5, k: 0.22, op: 0.2, c: '#02061a' }
};

/** Where the plant's box starts (it fits the grown plant) and where its soil sits in the box */
function boxOf(habit: Habit, fit: number) {
  const top = Math.round(Math.max(0, Math.min(176, 236 - plantHeight(plantOf(habit), fit) - 16)));
  return { top, base: (236 - top) / (260 - top) };
}

function Plant({ habit, votes, fit = votes, size = 'plot', light }: { habit: Habit; votes: number; fit?: number; size?: 'plot' | 'big'; light?: Light }) {
  const { top, base } = boxOf(habit, fit);
  const art = useMemo(() => plantArt(plantOf(habit), votes, habit.id, habit.color), [habit.id, habit.color, habit.plant, votes]);
  const sway = useMemo(() => { let h = 0; for (const c of habit.id) h = (h * 31 + c.charCodeAt(0)) | 0; return { ['--sw' as string]: `${4.6 + (Math.abs(h) % 30) / 10}s`, ['--sd' as string]: `-${Math.abs(h) % 50 / 10}s` }; }, [habit.id]);
  return (
    <svg className={'g-plant ' + size} viewBox={`0 ${top} 200 ${260 - top}`} style={{ aspectRatio: `200 / ${260 - top}`, transformOrigin: `50% ${(base * 100).toFixed(1)}%` }} aria-hidden="true">
      <g dangerouslySetInnerHTML={{ __html: art.defs + art.ground }} />
      {light && votes > 0 && <>
        <defs><filter id={habit.id + '-sh'} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={size === 'big' ? 2.2 : 1.6} /></filter></defs>
        {/* the plant's own shape, laid flat on the ground and stretched away from the light */}
        <g className="g-shadow" opacity={light.op} style={{ ['--shc' as string]: light.c }} filter={`url(#${habit.id}-sh)`}
          transform={`matrix(1 0 ${(-light.sx).toFixed(3)} ${(-light.k).toFixed(3)} ${(light.sx * 236).toFixed(2)} ${(236 * (1 + light.k)).toFixed(2)})`}
          dangerouslySetInnerHTML={{ __html: art.plant }} />
        {/* and a soft dark contact patch right where it meets the soil */}
        <ellipse cx={100 + light.sx * 6} cy="237" rx="24" ry="4.5" fill={light.c} opacity={light.op * 1.1} filter={`url(#${habit.id}-sh)`} />
      </>}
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
    + `<radialGradient id="glp"><stop offset="0" stop-color="#ffcf73" stop-opacity=".55"/><stop offset=".5" stop-color="#ffb84d" stop-opacity=".18"/><stop offset="1" stop-color="#ffb84d" stop-opacity="0"/></radialGradient>`
    + lanternsAt(w).map(l => `<ellipse class="g-lamp" cx="${l.x.toFixed(1)}" cy="${(l.y + 2 * l.sc).toFixed(1)}" rx="${(70 * l.sc).toFixed(1)}" ry="${(20 * l.sc).toFixed(1)}" fill="url(#glp)"/>`).join('')
    + lanternsAt(w).map(l => `<circle class="g-lamp" cx="${l.x.toFixed(1)}" cy="${(l.y - l.h - l.bw * 0.6).toFixed(1)}" r="${(52 * l.sc).toFixed(1)}" fill="url(#gl)"/>${lampBox(l, true)}`).join('');
  return <svg className="g-lamps" width={w.W} height={w.H} viewBox={`0 0 ${w.W} ${w.H}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
}

/** A mountain range: a ridge of peaks with a little roughness, the face away from the light in
 *  shadow, snow on the tall peaks, a thin moonlit rim at night */
function range(W: number, base: number, r: () => number, o: { n: number; lo: number; hi: number; valley: [number, number]; fill: string; snow: number; sunSide: number; rough: number }) {
  const key: { x: number; y: number; peak: boolean }[] = [];
  const step = (W + 80) / (o.n * 2);
  for (let i = 0, x = -40; x < W + 60; i++, x += step * (0.75 + r() * 0.5)) {
    const peak = i % 2 === 1;
    key.push({ x, y: base - (peak ? o.lo + r() * (o.hi - o.lo) : o.valley[0] + r() * (o.valley[1] - o.valley[0])), peak });
  }
  const ph = [r() * 6, r() * 6, r() * 6];
  const ridge: [number, number][] = [];
  for (let k = 0; k < key.length - 1; k++) {
    const A = key[k], B = key[k + 1];
    for (let x = A.x; x < B.x; x += 4) {
      const u = (x - A.x) / (B.x - A.x), e = (1 - Math.cos(Math.PI * u)) / 2;
      const n = (Math.sin(x * 0.11 + ph[0]) * 0.6 + Math.sin(x * 0.29 + ph[1]) * 0.3 + Math.sin(x * 0.71 + ph[2]) * 0.15) * o.rough * Math.sin(Math.PI * u);
      ridge.push([x, A.y + (B.y - A.y) * e + n]);
    }
  }
  ridge.push([key[key.length - 1].x, key[key.length - 1].y]);
  const pts = ridge.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
  let s = `<path d="M-40 ${base}L${pts}L${W + 60} ${base}Z" fill="${o.fill}"/>`;
  key.forEach((pk, k) => {
    if (!pk.peak || k === 0 || k === key.length - 1) return;
    // the face away from the light, from the summit down to a point at the foot
    const side = -o.sunSide, V = key[k + side], foot = pk.x + side * (base - pk.y) * 0.18;
    const seg = ridge.filter(([x]) => side < 0 ? x >= V.x && x <= pk.x : x >= pk.x && x <= V.x);
    s += `<path d="M${pk.x.toFixed(1)} ${pk.y.toFixed(1)}L${seg.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}L${V.x.toFixed(1)} ${base}L${foot.toFixed(1)} ${base}Z" fill="#0a1030" opacity=".1"/>`;
    // snow on the tall ones
    const h = base - pk.y;
    if (h > o.snow) {
      const line = pk.y + h * 0.24, i0 = ridge.findIndex(([x]) => x >= pk.x);
      let L = i0, R = i0;
      while (L > 0 && ridge[L - 1][1] < line) L--;
      while (R < ridge.length - 1 && ridge[R + 1][1] < line) R++;
      const top = ridge.slice(L, R + 1), x0 = top[0][0], x1 = top[top.length - 1][0], teeth = 4;
      let zig = '';
      for (let t = teeth; t >= 0; t--) { const x = x0 + (x1 - x0) * (t / teeth); zig += `L${x.toFixed(1)} ${(line + (t % 2 ? 5 + r() * 5 : -1)).toFixed(1)}`; }
      s += `<path d="M${top.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}${zig}Z" fill="var(--snow)"/>`;
      // the snow's own shaded side
      const sideSnow = top.filter(([x]) => side < 0 ? x <= pk.x : x >= pk.x);
      if (sideSnow.length > 1) s += `<path d="M${pk.x.toFixed(1)} ${pk.y.toFixed(1)}L${sideSnow.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}L${(pk.x + side * (x1 - x0) * 0.12).toFixed(1)} ${(line + 6).toFixed(1)}Z" fill="#6070a8" opacity=".22"/>`;
    }
  });
  s += `<path class="g-rim" d="M${pts}" fill="none" stroke="var(--rim)" stroke-width="1.2" stroke-linejoin="round"/>`;
  return s;
}

function mountains(w: World, r: () => number, sunSide: number) {
  const { W, hz } = w;
  let s = `<defs><linearGradient id="gmist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--haze)" stop-opacity="0"/><stop offset="1" stop-color="var(--haze)"/></linearGradient></defs>`;
  s += range(W, hz - 10, r, { n: 3, lo: 58, hi: 84, valley: [34, 46], fill: 'var(--mt1)', snow: 78, sunSide, rough: 2.5 });
  s += `<rect x="0" y="${hz - 55}" width="${W}" height="45" fill="url(#gmist)"/>`;
  s += range(W, hz - 6, r, { n: 4, lo: 30, hi: 44, valley: [18, 26], fill: 'var(--mt2)', snow: 999, sunSide, rough: 1.5 });
  s += `<rect x="0" y="${hz - 32}" width="${W}" height="28" fill="url(#gmist)" opacity=".7"/>`;
  // rolling foothills
  s += `<path d="M0 ${hz - 26}C${W * 0.22} ${hz - 46} ${W * 0.42} ${hz - 30} ${W * 0.62} ${hz - 24}C${W * 0.8} ${hz - 18} ${W * 0.9} ${hz - 38} ${W} ${hz - 32}V${hz + 2}H0Z" fill="var(--g-hill1)"/>`;
  s += `<path d="M0 ${hz - 12}C${W * 0.3} ${hz - 24} ${W * 0.55} ${hz - 14} ${W * 0.75} ${hz - 12}C${W * 0.88} ${hz - 10} ${W * 0.95} ${hz - 20} ${W} ${hz - 16}V${hz + 2}H0Z" fill="var(--g-hill2)"/>`;
  return s;
}

/** The ground: mountains and hills on the horizon, meadow, the winding path, grass, shadows, lanterns */
function Ground({ w, period, sunSide }: { w: World; period: Period; sunSide: number }) {
  const lit = period === 'night' || period === 'dusk';
  const svg = useMemo(() => {
    const r = rng(7), { W, H, hz } = w;
    let s = `<defs><linearGradient id="gm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--g-far)"/><stop offset="1" stop-color="var(--g-near)"/></linearGradient>
      <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2c9a4"/><stop offset="1" stop-color="#c79a6a"/></linearGradient>
</defs>`;
    s += mountains(w, r, sunSide);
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
  }, [w, sunSide]);
  // two lanterns along the path (their lit lamps are drawn again above the night tint)
  const lanterns = lanternsAt(w).map(l => `<rect x="${(l.x - 1.4 * l.sc).toFixed(1)}" y="${(l.y - l.h).toFixed(1)}" width="${(2.8 * l.sc).toFixed(1)}" height="${l.h.toFixed(1)}" fill="#4a3a30"/>${lampBox(l, lit)}`).join('');
  return <svg className="g-ground" width={w.W} height={w.H} viewBox={`0 0 ${w.W} ${w.H}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg + lanterns }} />;
}

// How each plant answers a touch: its movement (CSS m-*) and what flies off it
type Motion = 'tree' | 'sakura' | 'lemon' | 'bamboo' | 'sunflower' | 'lavender' | 'rose' | 'bonsai' | 'fern' | 'sprout';
const motionOf = (h: Habit, v: number): Motion => {
  const sp = plantOf(h);
  if (v < 7) return 'sprout';
  return sp === 'oak' ? 'tree' : sp;
};
const MOVE: Record<Motion, string> = { tree: 'tree', sakura: 'tree', lemon: 'tree', bamboo: 'bamboo', sunflower: 'sunflower', lavender: 'lavender', rose: 'rose', bonsai: 'bonsai', fern: 'fern', sprout: 'sprout' };
const TOUCH_SOUND: Record<Motion, Parameters<typeof play>[0]> = { tree: 'rustle', sakura: 'rustle', lemon: 'rustle', bamboo: 'knock', sunflower: 'rustle', lavender: 'rustle', rose: 'rustle', bonsai: 'tap', fern: 'rustle', sprout: 'pop' };
type Part = { k: 'leaf' | 'petal' | 'dot' | 'blade'; c: string; x: number; y: number; dx: number; dy: number; r: number; d: number; dl: number; up?: boolean };
function partsFor(m: Motion, color: string, gold: boolean): Part[] {
  const R = Math.random, P: Part[] = [];
  const add = (n: number, k: Part['k'], cs: string[], o: { x?: [number, number]; y?: [number, number]; fall?: [number, number]; drift?: number; up?: boolean; dur?: [number, number] } = {}) => {
    for (let i = 0; i < n; i++) {
      const [x0, x1] = o.x || [25, 75], [y0, y1] = o.y || [10, 40], [f0, f1] = o.fall || [70, 130], [d0, d1] = o.dur || [1.4, 2.2];
      P.push({ k, c: cs[i % cs.length], x: x0 + R() * (x1 - x0), y: y0 + R() * (y1 - y0), dx: (R() - 0.5) * (o.drift ?? 60), dy: (f0 + R() * (f1 - f0)) * (o.up ? -1 : 1), r: (R() - 0.5) * 540, d: d0 + R() * (d1 - d0), dl: R() * 0.25, up: o.up });
    }
  };
  const g = gold ? ['#ffe08a', '#ffd25c'] : null;
  switch (m) {
    case 'tree': add(6, 'leaf', g || ['#5aa84f', '#7cc05a', '#3f8f45'], { y: [8, 38] }); break;
    case 'lemon': add(5, 'leaf', g || ['#4f9a48', '#6cb35a']); add(1, 'petal', ['#fffbe8'], { y: [15, 35] }); break;
    case 'sakura': add(12, 'petal', g || ['#ffc2d4', '#ffd9e4', '#ffb0c8'], { drift: 120, fall: [60, 120], dur: [1.8, 2.8] }); break;
    case 'bamboo': add(4, 'blade', g || ['#79b65a', '#5e9e48'], { y: [0, 40], drift: 90, dur: [1.8, 2.6] }); break;
    case 'sunflower': add(4, 'petal', ['#ffc531', '#ffb21a'], { y: [2, 22], fall: [60, 110] }); break;
    case 'lavender': add(9, 'dot', g || ['#b896e8', '#9d7ad8', '#d6c2f5'], { y: [5, 35], up: true, fall: [30, 70], drift: 50, dur: [1.4, 2] }); break;
    case 'rose': add(4, 'petal', [`var(--${color})`], { y: [12, 40], fall: [50, 100] }); break;
    case 'bonsai': add(2, 'leaf', g || ['#4f8f4a'], { y: [20, 45], fall: [30, 50] }); break;
    case 'fern': add(7, 'dot', ['#c9b77a', '#a8c470'], { y: [20, 55], up: true, fall: [25, 60], drift: 70, dur: [1.3, 1.9] }); break;
    case 'sprout': add(3, 'dot', ['#9ed27a', '#c8e6a8'], { x: [40, 60], y: [55, 75], up: true, fall: [15, 35], drift: 40, dur: [0.8, 1.2] }); break;
  }
  if (gold) add(4, 'dot', ['#fff3b0'], { up: true, fall: [30, 70], dur: [1.2, 1.8] });
  return P;
}
function Burst({ sp, color, gold }: { sp: Motion; color: string; gold: boolean }) {
  const parts = useMemo(() => partsFor(sp, color, gold), [sp, color, gold]);
  return (
    <span className="g-burst" aria-hidden="true">
      {parts.map((q, i) => <i key={i} className={q.k + (q.up ? ' up' : '')} style={{ left: q.x + '%', top: q.y + '%', background: q.c, color: q.c, ['--dx' as string]: q.dx + '%', ['--dy' as string]: q.dy + '%', ['--r' as string]: q.r + 'deg', animationDuration: q.d + 's', animationDelay: q.dl + 's' }} />)}
    </span>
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
  const [burst, setBurst] = useState<{ id: string; n: number } | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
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
  // a touch: the plant moves in its own way and something flies off it, then its card opens
  const tap = (h: Habit) => {
    const m = motionOf(h, target[h.id]);
    play(TOUCH_SOUND[m]); haptic.tap();
    timers.current.forEach(clearTimeout);
    setRustle(null); setOpen(null);
    requestAnimationFrame(() => { setRustle(h.id); setBurst(b => ({ id: h.id, n: (b?.n ?? 0) + 1 })); });
    timers.current = [window.setTimeout(() => setRustle(null), 1500), window.setTimeout(() => setBurst(null), 3000), window.setTimeout(() => setOpen(h), 700)];
  };
  const label = (h: Habit) => `${h.name}: ${SPECIES_NAME[plantOf(h)]}, ${stageOf(target[h.id]).name}, ${target[h.id]} votes`;

  return (
    <main className={'garden ' + period} ref={box}>
      <div className="g-sky" style={world ? { height: world.hz + 4 } : undefined} aria-hidden="true">
        {period === 'night' ? <Stars /> : <span className={'g-sun ' + period} />}
        {period === 'night' && <><span className="g-milky" /><span className="g-moon" /></>}
        {period !== 'night' && <><span className="g-cloud c1" /><span className="g-cloud c2" /></>}
      </div>
      {world && <>
        <Ground w={world} period={period} sunSide={sunSide} />
        <div className="g-world">
          {[...spots].sort((a, b) => b.t - a.t).map(p => {
            const { base } = boxOf(p.h, target[p.h.id]);
            return (
              <button key={p.h.id} type="button" aria-label={label(p.h)} onClick={() => tap(p.h)}
                className={'g-spot m-' + MOVE[motionOf(p.h, target[p.h.id])] + (ups.includes(p.h.id) ? ' levelup' : '') + (rustle === p.h.id ? ' rustle' : '')}
                style={{ left: p.x, top: p.y, width: p.w, fontSize: p.w / 12, transform: `translate(-50%, -${(base * 100).toFixed(1)}%)` }}>
                {ups.includes(p.h.id) && <span className="g-rays" />}
                <Plant habit={p.h} votes={shown[p.h.id] ?? target[p.h.id]} fit={target[p.h.id]} light={LIGHT[period]} />
                {burst?.id === p.h.id && <Burst key={burst.n} sp={motionOf(p.h, target[p.h.id])} color={p.h.color} gold={target[p.h.id] >= 365} />}
              </button>
            );
          })}
        </div>
        <div className={'g-light ' + period} style={{ top: world.hz - 30 }} aria-hidden="true" />
        {period === 'night' && <div className="g-moonlight" style={{ top: world.hz - 30 }} aria-hidden="true" />}
        {(period === 'night' || period === 'dusk') && <Lamps w={world} />}
        {(period === 'night' || period === 'dusk') && <div className="g-flies" style={{ top: world.hz }} aria-hidden="true">{Array.from({ length: 4 }, (_, i) => <i key={i} style={{ left: `${14 + i * 22}%`, top: `${25 + ((i * 29) % 50)}%`, animationDelay: `${-i * 3.1}s`, animationDuration: `${13 + i * 2}s` }} />)}</div>}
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
  const stars = useMemo(() => Array.from({ length: 90 }, (_, i) => ({ x: (i * 73.7) % 100, y: (i * 37.3 + (i % 3) * 11) % 88, r: i % 13 === 0 ? 1.5 : 0.35 + ((i * 7) % 5) / 8, d: (i % 9) * 0.7, o: 0.35 + ((i * 11) % 7) / 10 })), []);
  return <>{stars.map((s, i) => <i key={i} className={'g-star' + (s.r > 1.2 ? ' big' : '')} style={{ left: s.x + '%', top: s.y + '%', width: s.r * 2.4, height: s.r * 2.4, opacity: s.o, animationDelay: s.d + 's' }} />)}</>;
}

function PlantDetails({ habit, period }: { habit: Habit; period: Period }) {
  const v = votesNow([habit])[habit.id], st = stageOf(v);
  return (
    <div className="g-detail">
      <div className={'g-detail-art ' + period}><Plant habit={habit} votes={v} size="big" light={LIGHT.day} /></div>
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
