// The garden, in 2.5D: a winding path leads into the distance with every habit's plant along it,
// smaller further back. Light, shadows and life follow the time of day (butterflies by day,
// lanterns and fireflies at night). Each visit the plants catch up on the votes since last time,
// growing in front of you; a plant that reaches a new stage gets a moment of its own.
// It's all flat drawings placed in perspective, so it costs no more than any other screen.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useApp, update } from '../lib/store';
import { SMALL_FLOWERS, bedArt, plantArt, plantHeight, seasonOf, type Season, type Today } from '../lib/gardenArt';
import { HabitEditor } from '../components/HabitEditor';
import { giftWords, plantOf, settlePlants, stageOf, stageWords, votesNow, markSeen, SPECIES_NAME } from '../lib/garden';
import { giftsAt, toNextGift } from '../lib/gifts';
import type { Species } from '../lib/garden';
import { identityOf } from '../lib/identity';
import { addDays, daysBetween, parseYmd, today } from '../lib/dates';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import { Sheet } from '../components/Sheet';
import { HabitIcon } from '../components/HabitIcon';
import { Mascot } from '../components/Mascot';
import { completeHabit, doneToday } from '../lib/actions';
import { centerOf } from '../lib/celebrate';
import { proofOf } from '../lib/proof';
import { isRequired, isShown } from '../lib/schedule';
import { Check } from '@phosphor-icons/react';
import type { Habit } from '../lib/types';
import { chooseNote } from '../lib/gardenTalk';
import { MarkArt, VisitorArt, VISITOR_SIZE, marksFor, visitorFor, MARKS, type Mark } from '../components/GardenExtras';

type Period = 'dawn' | 'day' | 'golden' | 'dusk' | 'night';
const periodOf = (h: number): Period => h < 5 || h >= 21 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : h < 19 ? 'golden' : 'dusk';
// for checking the scene at other times of day while developing: ?hour=18
const seasonNow = (): Season => { const q = import.meta.env.DEV ? new URLSearchParams(location.search).get('season') : null; return (q as Season) || seasonOf(); };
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

/** Young plants show bigger in the garden (a seed would be a speck), easing to true size as they grow */
const youth = (v: number) => v <= 0 ? 1 : v < 7 ? 1.5 : v < 21 ? 1.32 - 0.18 * (v - 7) / 14 : v < 50 ? 1.14 - 0.14 * (v - 21) / 29 : 1;

/** In bloom once today's done, in bud while it's due, resting when it isn't */
const dayOf = (h: Habit): Today => doneToday(h) ? 'bloom' : isRequired(h) ? 'bud' : 'rest';

function Plant({ habit, votes, fit = votes, size = 'plot', light, season = 'summer', day, fresh = 0 }: { day: Today; fresh?: number; habit: Habit; votes: number; fit?: number; size?: 'plot' | 'big'; light?: Light; season?: Season }) {
  const { top, base } = boxOf(habit, fit);
  const art = useMemo(() => plantArt(plantOf(habit), votes, habit.id, habit.color, season, day, fresh), [habit.id, habit.color, habit.plant, votes, season, day, fresh]);
  const sway = useMemo(() => { let h = 0; for (const c of habit.id) h = (h * 31 + c.charCodeAt(0)) | 0; return { ['--sw' as string]: `${4.6 + (Math.abs(h) % 30) / 10}s`, ['--sd' as string]: `-${Math.abs(h) % 50 / 10}s` }; }, [habit.id]);
  const vb = `0 ${top} 200 ${260 - top}`;
  // Two layers: the soil and the shadow are drawn once and kept still; only the plant itself
  // (its own layer) is redrawn as it sways, so the blurred shadow never has to be redone.
  return (
    <span className={'g-pw ' + size} style={{ aspectRatio: `200 / ${260 - top}`, transformOrigin: `50% ${(base * 100).toFixed(1)}%`, scale: size === 'plot' ? String(youth(votes)) : undefined }} aria-hidden="true">
      <svg className="g-under" viewBox={vb}>
        <g dangerouslySetInnerHTML={{ __html: art.defs + art.ground }} />
        {light && votes > 0 && <>
          <defs><filter id={habit.id + '-sh' + size} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={size === 'big' ? 2.2 : 1.6} /></filter></defs>
          {/* the plant's own shape, laid flat on the ground and stretched away from the light */}
          <g className="g-shadow" opacity={light.op} style={{ ['--shc' as string]: light.c }} filter={`url(#${habit.id}-sh${size})`}
            transform={`matrix(1 0 ${(-light.sx).toFixed(3)} ${(-light.k).toFixed(3)} ${(light.sx * 236).toFixed(2)} ${(236 * (1 + light.k)).toFixed(2)})`}
            dangerouslySetInnerHTML={{ __html: art.plant }} />
          {/* and a soft dark contact patch right where it meets the soil */}
          <ellipse cx={100 + light.sx * 6} cy="237" rx="24" ry="4.5" fill={light.c} opacity={light.op * 1.1} filter={`url(#${habit.id}-sh${size})`} />
        </>}
      </svg>
      {/* the whole picture sways, not the drawing inside it: the graphics chip just tilts it, with nothing redrawn */}
      <svg className={'g-plant' + (votes > 0 ? ' g-sway' : '')} viewBox={vb} style={{ ...sway, transformOrigin: `50% ${(base * 100).toFixed(1)}%` }}>
        <g dangerouslySetInnerHTML={{ __html: art.plant }} />
        <g dangerouslySetInnerHTML={{ __html: art.flowers }} />
        {/* not planted yet: a little light over the soil, waiting. What grows here stays a surprise */}
        {votes === 0 && <>
          <ellipse cx="100" cy="231" rx="42" ry="12" fill={`url(#${art.glowId})`} />
          <circle cx="100" cy="212" r="26" fill={`url(#${art.glowId})`} />
          <path d="M100 198Q101.6 210.4 114 212Q101.6 213.6 100 226Q98.4 213.6 86 212Q98.4 210.4 100 198Z" fill="#fffdf0" stroke="#f2b92e" strokeWidth="1.1" strokeLinejoin="round" />
          <path d="M119 200l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2ZM82 198l.9 2.9 2.9.9-2.9.9-.9 2.9-.9-2.9-2.9-.9 2.9-.9Z" fill="#ffd65c" />
        </>}
      </svg>
    </span>
  );
}

// ── the world: a path you walk along. Things sit at a depth z along it; you stand at cam, so a
// thing is t = z - cam ahead of you (t = 0 at your feet, 1 at the horizon, below 0 behind you).
type World = { W: number; H: number; ox: number; sw: number; hz: number; by: number };
const yAt = (w: World, t: number) => w.hz + (w.by - w.hz) * (1 - t) / (1 + 1.3 * t);
const sAt = (t: number) => 1 / (1 + 1.3 * t);
const wind = (z: number) => 0.15 * Math.sin(1.1 + z * 4.4); // how far the path bends sideways at depth z
const pathX = (w: World, cam: number, t: number) => w.ox + w.sw / 2 + w.sw * (wind(cam + t) - wind(cam) * 0.6) * (1 - t * 0.6);
const pathHalf = (w: World, t: number) => w.sw * 0.15 * (1 - t) + w.sw * 0.012;
function rng(seed: number) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const NEAR = -0.32, FAR = 1.02; // what's drawn: from just behind you to the horizon

/** Where each plant stands: a few plants spread out over the view; many get an even gap and the
 *  path gets longer. end = how far you can walk: right up to the last plant, so every plant and
 *  its marker can be seen up close. */
function placesFor(n: number) {
  const gap = n > 1 ? Math.max(0.16, Math.min(0.8 / (n - 1), 0.17)) : 0;
  return { gap, z: (i: number) => 0.05 + i * gap, end: Math.max(0, 0.05 + (n - 1) * gap - 0.18) };
}
/** A plant's spot on screen when you stand at cam */
function spotAt(w: World, cam: number, i: number, z: number) {
  const t = z - cam, s = sAt(t), side = i % 2 ? 1 : -1, pw = w.sw * 0.56 * s;
  let x = pathX(w, cam, t) + side * (pathHalf(w, t) + pw * 0.4 + w.sw * 0.02 * s);
  x = Math.max(w.ox + pw * 0.42, Math.min(w.ox + w.sw - pw * 0.42, x));
  return { t, s, x, y: yAt(w, t), side };
}
/** each landmark picture's height over its width */
const MARK_RATIO: Record<string, number> = { bench: 62 / 100, birdhouse: 112 / 40, pond: 40 / 120, arch: 96 / 100, windmill: 60 / 40 };
const LANTERN_GAP = 0.36, lanternZ = (k: number) => 0.2 + k * LANTERN_GAP;
const lanternAt = (w: World, cam: number, k: number) => {
  const t = lanternZ(k) - cam, sc = sAt(t), side = k % 2 ? -1 : 1;
  return { t, sc, x: pathX(w, cam, t) + side * (pathHalf(w, t) + 8 * sc), y: yAt(w, t) };
};
const lanternsIn = (cam: number) => { const out: number[] = []; for (let k = Math.max(0, Math.ceil((cam + NEAR - 0.2) / LANTERN_GAP)); lanternZ(k) - cam <= FAR; k++) out.push(k); return out; };

function sizeCanvas(c: HTMLCanvasElement, w: World) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (c.width !== Math.round(w.W * dpr) || c.height !== Math.round(w.H * dpr)) { c.width = Math.round(w.W * dpr); c.height = Math.round(w.H * dpr); }
  const g = c.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w.W, w.H);
  return g;
}
function ellipse(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, alpha = 1) {
  g.globalAlpha = alpha; g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
}
function lampBox(g: CanvasRenderingContext2D, x: number, y: number, sc: number, lit: boolean) {
  const h = 46 * sc, bw = 9 * sc;
  g.fillStyle = lit ? '#ffe28a' : '#f3ead8'; g.strokeStyle = '#4a3a30'; g.lineWidth = 1.6 * sc;
  g.fillRect(x - bw / 2, y - h - bw * 1.3, bw, bw * 1.3); g.strokeRect(x - bw / 2, y - h - bw * 1.3, bw, bw * 1.3);
  g.fillStyle = '#4a3a30'; g.beginPath(); g.moveTo(x - bw * 0.7, y - h - bw * 1.3); g.lineTo(x, y - h - bw * 2); g.lineTo(x + bw * 0.7, y - h - bw * 1.3); g.closePath(); g.fill();
}
/** Flowers out in the meadow and along the path: off, the garden stays minimal and clean */
const FIELD_FLOWERS = false;
const TUFTS: Record<Season, [string, string]> = { spring: ['#4fae5c', '#74cb76'], summer: ['#3f9a52', '#5cb868'], autumn: ['#94973f', '#c2a64c'], winter: ['#8fa597', '#b4c4b9'] };
const LEAVES = ['#e0762c', '#c94535', '#f3b13c'];

/** A few small flowers growing as they like (one to three, uneven heights and spacing, never in a
 *  row), drawn once per colour and kind and then reused (walking redraws hundreds) */
const clumps = new Map<string, HTMLCanvasElement>();
function clumpArt(c: string, stem: string, kind: number) {
  const key = c + stem + kind, had = clumps.get(key);
  if (had) return had;
  const el = document.createElement('canvas'), K = 4, r = rng(kind * 131 + 5);
  el.width = 26 * K; el.height = 20 * K;
  const g = el.getContext('2d')!; g.scale(K, K); g.lineCap = 'round';
  const n = 1 + (kind % 3), spots = [13 + (r() - 0.5) * 6];
  while (spots.length < n) { const x = 13 + (r() - 0.5) * 18; if (spots.every(o => Math.abs(o - x) > 4.5)) spots.push(x); }
  for (let k = 0; k < n; k++) {
    const a = r(), base = 18 - r() * 2.5, x = spots[k], y = base - (4 + r() * 9), lean = (r() - 0.5) * 3, q = 1.9 + r() * 0.6;
    g.strokeStyle = stem; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x, (base + y) / 2, x + lean, y); g.stroke();
    const fx = x + lean;
    for (let p = 0; p < 5; p++) ellipse(g, fx + Math.cos(p * 1.2566 + a) * q * 0.9, y + Math.sin(p * 1.2566 + a) * q * 0.9, q * 0.7, q * 0.7, c);
    ellipse(g, fx, y, q * 0.55, q * 0.55, '#ffd24a');
  }
  clumps.set(key, el);
  return el;
}

/** The ground as you stand at cam: meadow, the winding path and its stones, grass, lanterns */
function drawMeadow(c: HTMLCanvasElement, w: World, cam: number, far: string, near: string, lit: boolean, season: Season) {
  const g = sizeCanvas(c, w), { W, H, hz } = w;
  const m = g.createLinearGradient(0, hz, 0, H); m.addColorStop(0, far); m.addColorStop(1, near);
  g.fillStyle = m; g.fillRect(0, hz, W, H - hz);
  // soft lighter patches in the grass
  for (let cell = Math.floor((cam + FAR) / 0.06); cell >= Math.floor((cam + NEAR) / 0.06); cell--) {
    const r = rng(cell * 7919 + 13);
    for (let k = 0; k < 2; k++) {
      const z = (cell + r()) * 0.06, x = r() * W, a = 0.04 + r() * 0.04, t = z - cam;
      if (t < NEAR || t > FAR) continue;
      const sc = sAt(t); ellipse(g, x, yAt(w, t), 60 * sc + 10, 12 * sc + 2, season === 'winter' ? '#a9b8ea' : '#fff', season === 'winter' ? a * 1.7 : a);
    }
  }
  // the path
  const pts: [number, number, number][] = [];
  for (let k = 0; k <= 48; k++) { const t = NEAR + ((FAR - NEAR) * k) / 48; pts.push([pathX(w, cam, t), pathHalf(w, t), yAt(w, t)]); }
  g.beginPath(); pts.forEach(([x, hw, y], i) => i ? g.lineTo(x - hw, y) : g.moveTo(x - hw, y)); for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0] + pts[i][1], pts[i][2]); g.closePath();
  const pg = g.createLinearGradient(0, hz, 0, H); pg.addColorStop(0, '#e2c9a4'); pg.addColorStop(1, '#c79a6a');
  g.fillStyle = pg; g.fill(); g.strokeStyle = 'rgba(169, 128, 90, 0.35)'; g.lineWidth = 2; g.stroke();
  if (season === 'winter') { g.fillStyle = 'rgba(250, 252, 255, 0.55)'; g.fill(); } // a dusting of snow on the path
  // stepping stones
  for (let k = Math.floor((cam + FAR) / 0.075); k >= Math.ceil((cam + NEAR) / 0.075); k--) {
    const t = k * 0.075 - cam, hw = pathHalf(w, t), y = yAt(w, t), cx = pathX(w, cam, t) + ((k % 2 + 2) % 2 ? 1 : -1) * hw * 0.25;
    ellipse(g, cx, y + 1.5 * sAt(t), hw * 0.42, hw * 0.15, '#a07850', 0.35); ellipse(g, cx, y, hw * 0.4, hw * 0.13, '#efe0c8');
  }
  // grass tufts and little flowers, back to front
  g.lineCap = 'round';
  for (let cell = Math.floor((cam + FAR) / 0.02); cell >= Math.floor((cam + NEAR) / 0.02); cell--) {
    const r = rng(cell * 40503 + 7);
    for (let k = 0; k < 2; k++) {
      const z = (cell + r()) * 0.02, L = (r() * 2 - 1) * 1.7, pick = r(), roll = r(), hue = r(), t = z - cam;
      const col = (TUFTS[season] || TUFTS.summer)[pick < 0.5 ? 0 : 1];
      if (t < NEAR || t > FAR) continue;
      if (season === 'autumn' && roll < 0.35) { // fallen leaves, on the grass and the path
        const sc = sAt(t), lx = pathX(w, cam, t) + L * w.sw * (1 - t * 0.55) * 0.8;
        if (lx > -10 && lx < W + 10) ellipse(g, lx, yAt(w, t), 3 * sc + 0.8, 1.6 * sc + 0.5, LEAVES[(hue * 3) | 0]);
      }
      if (season === 'winter' && roll < 0.6) continue; // the grass mostly under the snow
      const px = pathX(w, cam, t), x = px + L * w.sw * (1 - t * 0.55);
      if (x < -10 || x > W + 10 || Math.abs(x - px) < pathHalf(w, t) + 6) continue;
      const sc = sAt(t), y = yAt(w, t), h = 9 * sc + 2;
      g.strokeStyle = col; g.lineWidth = 1.6 * sc + 0.4; g.beginPath();
      g.moveTo(x - 3 * sc, y); g.lineTo(x - 5 * sc, y - h); g.moveTo(x, y); g.lineTo(x, y - h * 1.25); g.moveTo(x + 3 * sc, y); g.lineTo(x + 5 * sc, y - h); g.stroke();
    }
  }
  // flowers: one clump of three, standing at x (used along the path and out in the field)
  const cs = SMALL_FLOWERS[season], stem = (TUFTS[season] || TUFTS.summer)[0];
  const clump = (x: number, t: number, c: string, kind: number) => { const k = sAt(t), top = yAt(w, t) - 18 * k; if (top > hz) g.drawImage(clumpArt(c, stem, kind), x - 13 * k, top, 26 * k, 20 * k); };
  // here and there out in the field, a few flowers of one colour
  for (let cell = Math.floor((cam + FAR) / 0.12); FIELD_FLOWERS && cell >= Math.floor((cam + NEAR) / 0.12); cell--) {
    const r = rng(cell * 9173 + 41);
    for (const side of [-1, 1]) {
      const z0 = (cell + r()) * 0.12, L0 = 0.42 + r() * 0.6, c = cs[(r() * 4) | 0], none = r() < 0.6, many = 1 + ((r() * 3) | 0);
      if (none) continue; // most of the meadow is just grass
      const bunch = Array.from({ length: many }, () => ({ z: z0 + (r() - 0.5) * 0.08, L: L0 + (r() - 0.5) * 0.45, kind: (r() * 9) | 0 }));
      for (const b of bunch.sort((p, q) => q.z - p.z)) {
        const t = b.z - cam;
        if (t < NEAR || t > FAR) continue;
        const x = pathX(w, cam, t) + side * b.L * w.sw * (1 - t * 0.55);
        if (x > -20 && x < W + 20) clump(x, t, c, b.kind);
      }
    }
  }
  // a few small clumps near the path, at uneven distances (not a border), in drifts of one colour
  for (let cell = Math.floor((cam + FAR) / 0.028); FIELD_FLOWERS && cell >= Math.floor((cam + NEAR) / 0.028); cell--) {
    const r = rng(cell * 6101 + 29);
    for (const side of [-1, 1]) {
      const z = (cell + r()) * 0.028, skip = r() < 0.75, out = r(), t = z - cam;
      const c = cs[(Math.floor(cell / 5) + (side > 0 ? 2 : 0)) & 3];
      const kind = (r() * 9) | 0;
      if (skip || t < NEAR || t > FAR) continue;
      clump(pathX(w, cam, t) + side * (pathHalf(w, t) + (6 + out * out * 40) * sAt(t)), t, c, kind);
    }
  }
  // lantern posts
  for (const k of lanternsIn(cam)) {
    const l = lanternAt(w, cam, k), h = 46 * l.sc;
    g.fillStyle = '#4a3a30'; g.fillRect(l.x - 1.4 * l.sc, l.y - h, 2.8 * l.sc, h);
    lampBox(g, l.x, l.y, l.sc, lit);
  }
}

/** Lit lanterns and the warm light they throw on the ground, drawn above the night tint */
function drawLamps(c: HTMLCanvasElement, w: World, cam: number) {
  const g = sizeCanvas(c, w);
  for (const k of lanternsIn(cam)) {
    const l = lanternAt(w, cam, k), h = 46 * l.sc, bw = 9 * l.sc;
    g.save(); g.translate(l.x, l.y + 2 * l.sc); g.scale(1, 20 / 70);
    const pool = g.createRadialGradient(0, 0, 0, 0, 0, 70 * l.sc);
    pool.addColorStop(0, 'rgba(255, 207, 115, 0.55)'); pool.addColorStop(0.5, 'rgba(255, 184, 77, 0.18)'); pool.addColorStop(1, 'rgba(255, 184, 77, 0)');
    g.fillStyle = pool; g.beginPath(); g.arc(0, 0, 70 * l.sc, 0, Math.PI * 2); g.fill(); g.restore();
    const gy = l.y - h - bw * 0.6, glow = g.createRadialGradient(l.x, gy, 0, l.x, gy, 52 * l.sc);
    glow.addColorStop(0, 'rgba(255, 241, 184, 0.95)'); glow.addColorStop(0.3, 'rgba(255, 216, 107, 0.4)'); glow.addColorStop(1, 'rgba(255, 204, 77, 0)');
    g.fillStyle = glow; g.beginPath(); g.arc(l.x, gy, 52 * l.sc, 0, Math.PI * 2); g.fill();
    lampBox(g, l.x, l.y, l.sc, true);
  }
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

function mountains(w: World, r: () => number, sunSide: number, season: Season) {
  const { W, hz } = w;
  let s = `<defs><linearGradient id="gmist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--haze)" stop-opacity="0"/><stop offset="1" stop-color="var(--haze)"/></linearGradient></defs>`;
  s += range(W, hz - 10, r, { n: 3, lo: 58, hi: 84, valley: [34, 46], fill: 'var(--mt1)', snow: season === 'winter' ? 36 : season === 'summer' ? 84 : 76, sunSide, rough: 2.5 });
  s += `<rect x="0" y="${hz - 55}" width="${W}" height="45" fill="url(#gmist)"/>`;
  s += range(W, hz - 6, r, { n: 4, lo: 30, hi: 44, valley: [18, 26], fill: 'var(--mt2)', snow: season === 'winter' ? 26 : 999, sunSide, rough: 1.5 });
  s += `<rect x="0" y="${hz - 32}" width="${W}" height="28" fill="url(#gmist)" opacity=".7"/>`;
  // rolling foothills
  s += `<path d="M0 ${hz - 26}C${W * 0.22} ${hz - 46} ${W * 0.42} ${hz - 30} ${W * 0.62} ${hz - 24}C${W * 0.8} ${hz - 18} ${W * 0.9} ${hz - 38} ${W} ${hz - 32}V${hz + 2}H0Z" fill="var(--g-hill1)"/>`;
  s += `<path d="M0 ${hz - 12}C${W * 0.3} ${hz - 24} ${W * 0.55} ${hz - 14} ${W * 0.75} ${hz - 12}C${W * 0.88} ${hz - 10} ${W * 0.95} ${hz - 20} ${W} ${hz - 16}V${hz + 2}H0Z" fill="var(--g-hill2)"/>`;
  return s;
}

/** The far scenery, which doesn't move as you walk: mountains, mist and hills on the horizon */
function Far({ w, sunSide, season }: { w: World; sunSide: number; season: Season }) {
  const html = useMemo(() => mountains(w, rng(7), sunSide, season), [w, sunSide, season]);
  return <svg className="g-ground" width={w.W} height={w.H} viewBox={`0 0 ${w.W} ${w.H}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
}

// How each plant answers a touch: its movement (CSS m-*) and what flies off it
type Motion = 'tree' | 'sakura' | 'lemon' | 'bamboo' | 'sunflower' | 'lavender' | 'rose' | 'bonsai' | 'fern' | 'sprout';
const motionOf = (h: Habit, v: number): Motion => {
  const sp = plantOf(h);
  if (v < 7) return 'sprout';
  return sp === 'oak' ? 'tree' : sp;
};
const MOVE: Record<Motion, string> = { tree: 'tree', sakura: 'tree', lemon: 'tree', bamboo: 'bamboo', sunflower: 'sunflower', lavender: 'lavender', rose: 'rose', bonsai: 'bonsai', fern: 'fern', sprout: 'sprout' };
const TOUCH_SOUND: Record<Motion, Parameters<typeof play>[0]> = { tree: 'rustle', sakura: 'rustle', lemon: 'rustle', bamboo: 'knock', sunflower: 'rustle', lavender: 'rustle', rose: 'rustle', bonsai: 'rustle', fern: 'rustle', sprout: 'pop' };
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
  const season = useMemo(seasonNow, []);
  const sunSide = period === 'dawn' ? -1 : 1; // morning sun on the left, afternoon on the right
  const target = useMemo(() => votesNow(habits), [habits]);
  const start = useRef<Record<string, number> | null>(null);
  const seenDay = useRef<string | null>(s.gardenSeen?.day ?? null);
  if (!start.current) start.current = Object.fromEntries(habits.map(h => [h.id, Math.min(target[h.id], s.gardenSeen ? (s.gardenSeen.votes[h.id] ?? 0) : 0)]));
  const [shown, setShown] = useState<Record<string, number>>(() => calm() ? target : start.current!);
  const [ups, setUps] = useState<string[]>([]);
  // shadows cost as much to draw as the plants: the garden opens first, then they come in one by one, nearest first
  const [shaded, setShaded] = useState(0);
  useEffect(() => { if (shaded >= habits.length) return; const t = setTimeout(() => setShaded(n => n + 1), shaded ? 45 : 220); return () => clearTimeout(t); }, [shaded, habits.length]);
  // flowers open once the plants have caught up with their new votes
  const [caughtUp, setCaughtUp] = useState(() => calm() || habits.every(h => target[h.id] === start.current![h.id]));
  const [fresh, setFresh] = useState<Record<string, number>>({}); // things grown since the last visit (one every 7 votes)
  const day = (h: Habit): Today => { const d = dayOf(h); return d === 'bloom' && !caughtUp && target[h.id] !== start.current![h.id] ? 'bud' : d; };
  const [open, setOpen] = useState<Habit | null>(null);
  const [rustle, setRustle] = useState<string | null>(null);
  const [burst, setBurst] = useState<{ id: string; n: number } | null>(null);
  const timers = useRef<number[]>([]);
  // Noto's line for this visit goes away for good once you start walking the path
  const [walked, setWalked] = useState(false);
  const [kiteAt, setKiteAt] = useState<{ x: number; y: number } | null>(null);
  // hints show until you've done the thing once, then never again
  const tips = s.gardenTips || {};
  const learn = (k: 'walked' | 'tapped') => { if (!tips[k]) update(st => { st.gardenTips = { ...st.gardenTips, [k]: true }; }); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const box = useRef<HTMLDivElement>(null);
  const meadow = useRef<HTMLCanvasElement>(null);
  const lampsC = useRef<HTMLCanvasElement>(null);
  const spotEls = useRef(new Map<string, HTMLButtonElement>());
  const cam = useRef(0), frame = useRef(0);
  // the ground's colours (read from the theme once per time of day) and what the meadow was last
  // drawn for: redrawing it, or reading styles, on every render made the garden stutter
  const ground = useRef<{ key: string; far: string; near: string } | null>(null);
  const drawn = useRef('');
  const buddy = useRef<HTMLButtonElement>(null);
  const [buddyJoy, setBuddyJoy] = useState(0);
  const [adding, setAdding] = useState(false); // the empty garden's "Plant your first habit"
  useEffect(() => { if (!buddyJoy) return; const t = setTimeout(() => setBuddyJoy(0), 1100); return () => clearTimeout(t); }, [buddyJoy]);
  const [size, setSize] = useState<{ W: number; H: number } | null>(null);
  // landmarks earned by the garden's votes, and today's visitor (if any): quiet, no sound
  const marks = useMemo(() => marksFor(habits.reduce((a, h) => a + target[h.id], 0)), [habits, target]);
  const has = (id: Mark['id']) => marks.some(m => m.id === id);
  const visitor = useMemo(() => habits.length ? visitorFor(today(), period, season) : null, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [visitorGone, setVisitorGone] = useState<'' | 'leaving' | 'gone'>('');
  const markEls = useRef(new Map<string, HTMLDivElement>());
  const visitorEl = useRef<HTMLButtonElement>(null);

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
    return { W, H, ox: (W - sw) / 2, sw, hz, by: H - 132 };
  }, [size]);
  const places = useMemo(() => placesFor(habits.length), [habits.length]);
  const PX = world ? world.H * 1.4 : 1; // how many pixels of scrolling walk one unit of path
  const lit = period === 'night' || period === 'dusk';

  // draw everything for where you stand: the ground on a canvas, each plant moved into place
  const paint = () => {
    if (!world || !box.current) return;
    const z = cam.current, look = period + season;
    if (ground.current?.key !== look) {
      const css = getComputedStyle(box.current);
      ground.current = { key: look, far: css.getPropertyValue('--g-far').trim() || '#8fca7a', near: css.getPropertyValue('--g-near').trim() || '#4c9e4f' };
    }
    const at = [world.W, world.H, z, look].join();
    if (at !== drawn.current) {
      drawn.current = at;
      if (meadow.current) drawMeadow(meadow.current, world, z, ground.current.far, ground.current.near, lit, season);
      if (lampsC.current) drawLamps(lampsC.current, world, z);
    }
    // the buddy stands on the path just ahead of you, wherever you walk
    if (buddy.current) {
      const bt = 0.03, bs = sAt(bt);
      buddy.current.style.transform = `translate3d(${(pathX(world, z, bt) + pathHalf(world, bt) * 0.15).toFixed(1)}px, ${yAt(world, bt).toFixed(1)}px, 0) scale(${bs.toFixed(3)}) translate(-50%, -92%)`;
      buddy.current.style.zIndex = String(Math.round((1.5 - bt) * 1000));
    }
    // landmarks: beside the path (the arch over it), sized and placed like the plants
    const placeMark = (m: Mark) => {
      // the arch stays small in the distance, where the path fades out, so it never crowds a plant
      const t = m.id === 'arch' ? 0.9 : m.z - z, sc = sAt(t), ar = MARK_RATIO[m.id], w0 = world.sw * m.w;
      let k = sc, x = pathX(world, z, t) + m.side * (pathHalf(world, t) + world.sw * m.off * sc + (w0 * sc) / 2);
      if (m.id === 'arch') { x = pathX(world, z, t); k = (pathHalf(world, t) * 2 * 1.04) / 0.74 / w0; } // just wide enough for the path
      return { t, k, x, y: yAt(world, t), top: yAt(world, t) - w0 * k * ar * m.base, wpx: w0 * k, hpx: w0 * k * ar };
    };
    const show = (el: HTMLElement, t: number, x: number, y: number, k: number, base: number, lift = 0) => {
      if (t < NEAR || t > FAR) { el.style.visibility = 'hidden'; return; }
      el.style.visibility = 'visible';
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${k.toFixed(4)}) translate(-50%, -${(base * 100).toFixed(1)}%)`;
      el.style.zIndex = String(Math.round((1.5 - t) * 1000) + lift);
      el.style.opacity = String(Math.max(0, Math.min(1, (FAR - t) / 0.12)));
    };
    for (const m of marks) {
      const el = markEls.current.get(m.id);
      if (!el || m.id === 'windmill') continue;
      const p = placeMark(m);
      show(el, p.t, p.x, p.y, p.k, m.base, m.id === 'arch' ? -600 : 0); // anything nearby stands in front of the arch
    }
    if (visitorEl.current && visitor) {
      const vs = VISITOR_SIZE[visitor], el = visitorEl.current;
      const perch = (id: 'birdhouse' | 'bench', fx: number, fy: number) => { const m = MARKS.find(q => q.id === id)!, p = placeMark(m); return { t: p.t, x: p.x + (fx - 0.5) * p.wpx, y: p.top + fy * p.hpx, k: p.k * (id === 'bench' ? 1 : 1.5) }; };
      const lamp = () => { const l = lanternAt(world, z, 0); return { t: lanternZ(0) - z, x: l.x, y: l.y - 46 * l.sc - 9 * l.sc * 2 + 1, k: l.sc }; };
      const ground = (zz: number, side: number, off: number) => { const t = zz - z, sc = sAt(t); return { t, x: pathX(world, z, t) + side * (pathHalf(world, t) + world.sw * off * sc), y: yAt(world, t), k: sc }; };
      const at = visitor === 'robin' ? (has('birdhouse') ? perch('birdhouse', 0.62, 0.17) : has('bench') ? perch('bench', 0.72, 0.13) : lamp())
        : visitor === 'owl' ? lamp()
        : visitor === 'rabbit' ? ground(0.35, 1, 0.05)
        : visitor === 'snail' ? { ...ground(0.2, -1, 0), x: pathX(world, z, 0.2 - z) - pathHalf(world, 0.2 - z) * 0.3 }
        : { t: 0.86, x: pathX(world, z, 0.86) - world.sw * 0.36, y: yAt(world, 0.86), k: sAt(0.86) }; // the deer, far out in the field
      el.style.width = `${world.sw * vs.w}px`;
      show(el, at.t, at.x, at.y, at.k, vs.base, 3);
    }
    habits.forEach((h, i) => {
      const el = spotEls.current.get(h.id);
      if (!el) return;
      const p = spotAt(world, z, i, places.z(i));
      if (p.t < NEAR || p.t > FAR) { el.style.visibility = 'hidden'; return; }
      const { base } = boxOf(h, target[h.id]);
      el.style.visibility = 'visible';
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) scale(${p.s.toFixed(4)}) translate(-50%, -${(base * 100).toFixed(1)}%)`;
      el.style.zIndex = String(Math.round((1.5 - p.t) * 1000));
      el.style.opacity = String(Math.max(0, Math.min(1, (FAR - p.t) / 0.12)));
      const mk = el.querySelector<HTMLElement>('.g-mark');
      if (mk) mk.style.opacity = String(Math.max(0, Math.min(1, (p.s - 0.5) / 0.12)));
    });
  };
  useLayoutEffect(paint);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (e.currentTarget.scrollTop > 24) learn('walked');
    if (e.currentTarget.scrollTop > 6 && !walked) setWalked(true);
    cam.current = Math.max(0, Math.min(places.end, e.currentTarget.scrollTop / PX));
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(paint);
  };

  // a landmark that's new since last time gets one quiet line (never on the very first visit)
  const newMark = useMemo(() => { const had = s.gardenMarks ?? 0; return seenDay.current && marks.length > had ? marks[marks.length - 1] : null; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if ((s.gardenMarks ?? -1) !== marks.length) update(st => { st.gardenMarks = marks.length; }); }, [marks.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const story = useMemo(() => {
    const told = storyOf();
    if (!newMark) return told;
    return told.title ? (told.line ? told : { ...told, line: newMark.line }) : { title: newMark.line, big: '', line: '', leveled: told.leveled };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  function storyOf() {
    const from = start.current!, total = habits.reduce((a, h) => a + target[h.id], 0);
    const grown = habits.reduce((a, h) => a + Math.max(0, target[h.id] - from[h.id]), 0);
    const leveled = habits.filter(h => stageOf(target[h.id]).index > stageOf(from[h.id]).index && target[h.id] > 0);
    if (!seenDay.current) return { title: total === 1 ? 'Your first seed is planted' : total ? `${total} votes grew this garden` : '', big: total > 1 ? String(total) : '', line: '', leveled: total < 21 ? leveled : [] };
    if (!grown) return { title: '', big: '', line: '', leveled };
    const h = leveled[0], g = habits.find(x => giftsAt(target[x.id]) > giftsAt(from[x.id]));
    const line = !h && g ? `${g.name}: your ${SPECIES_NAME[plantOf(g)].toLowerCase()} grew ${giftWords(plantOf(g), giftsAt(target[g.id]))}` : h ? `${h.name}: ${stageOf(target[h.id]).index ? `your ${SPECIES_NAME[plantOf(h)].toLowerCase()} is now ${stageWords(stageOf(target[h.id]).index)}` : 'its seed is planted'}${leveled.length > 1 ? ` (and ${leveled.length - 1} more)` : ''}` : '';
    return { title: `+${grown} ${grown === 1 ? 'vote' : 'votes'} · ${sinceWords(seenDay.current).toLowerCase()}`, big: `+${grown}`, line, leveled };
  }

  // the catch-up: each plant grows from where it was to where it is, front to back
  useEffect(() => {
    const from = start.current!;
    const moving = habits.filter(h => target[h.id] !== from[h.id]);
    const done = () => {
      markSeen(target, today());
      setCaughtUp(true);
      if (seenDay.current) setFresh(Object.fromEntries(habits.map(h => [h.id, Math.min(3, Math.max(0, giftsAt(target[h.id]) - giftsAt(from[h.id])))])));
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

  // ticked (or undone) while you're here: the plant follows at once
  const votesKey = JSON.stringify(target), lastKey = useRef(votesKey);
  useEffect(() => {
    if (!caughtUp || votesKey === lastKey.current) return;
    const old: Record<string, number> = JSON.parse(lastKey.current);
    lastKey.current = votesKey;
    setShown(target); markSeen(target, today());
    const up = habits.filter(h => h.id in old && stageOf(target[h.id]).index > stageOf(old[h.id]).index).map(h => h.id);
    if (up.length) { setUps(up); play('evolve'); haptic.success(); setTimeout(() => setUps([]), 3200); }
    setFresh(Object.fromEntries(habits.map(h => [h.id, Math.max(0, giftsAt(target[h.id]) - giftsAt(old[h.id] ?? target[h.id]))])));
  }, [votesKey, caughtUp]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = habits.reduce((a, h) => a + target[h.id], 0);
  const due = habits.filter(h => dayOf(h) !== 'rest'), bloomed = due.filter(h => doneToday(h)).length;
  // the first weeks: how close the next change is
  const soonest = habits.filter(h => target[h.id] > 0).sort((a, b) => stageOf(target[a.id]).toNext - stageOf(target[b.id]).toNext)[0];
  const soon = soonest && stageOf(target[soonest.id]);
  const starter = soon && habits.every(h => target[h.id] < 21) ? `${soon.next} ${soon.toNext === 1 ? 'with your next vote' : `in ${soon.toNext} more votes`}` : '';
  // what Noto says this visit (chosen once), and how: a sign, a chalkboard or a kite
  const note = useMemo(() => {
    if (!habits.length) return null;
    const from = start.current!, seen = seenDay.current, sp = (h: Habit) => SPECIES_NAME[plantOf(h)].toLowerCase();
    const lv = seen ? habits.find(h => stageOf(target[h.id]).index > stageOf(from[h.id]).index && target[h.id] > 0) : undefined;
    const gift = seen ? habits.find(h => giftsAt(target[h.id]) > giftsAt(from[h.id])) : undefined;
    const ranked = [...habits].sort((a, b) => target[b.id] - target[a.id]);
    const oldest = [...habits].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
    return chooseNote({
      first: !seen, total, grown: seen ? habits.reduce((a, h) => a + Math.max(0, target[h.id] - from[h.id]), 0) : 0,
      since: seen ? sinceWords(seen).toLowerCase() : '',
      level: lv ? (stageOf(target[lv.id]).index ? `Your ${sp(lv)} is ${stageWords(stageOf(target[lv.id]).index)} now!` : `${lv.name}: a seed is planted!`) : undefined,
      gift: gift ? `Your ${sp(gift)} grew ${giftWords(plantOf(gift), giftsAt(target[gift.id]))}!` : undefined,
      mark: newMark ? newMark.line + '!' : undefined,
      tipWalk: places.end > 0 && !tips.walked, tipTap: !tips.tapped,
      due: due.length, bloomed, starter: starter && soonest ? `${soonest.name} ${starter}` : undefined,
      visitor, season, period, marks: marks.map(m => m.id),
      tallest: habits.length > 2 && target[ranked[0].id] > target[ranked[1].id] ? ranked[0].name : undefined,
      oldest: oldest ? { name: oldest.name, days: daysBetween(oldest.createdAt, today()) } : undefined
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const talking = !!note && !walked;
  // the chalkboard stands on whichever side of Noto has room, and never runs off the screen
  const [chalkFit, setChalkFit] = useState<{ side: 'l' | 'r'; max: number } | null>(null);
  useLayoutEffect(() => {
    if (note?.style !== 'chalk' || !buddy.current || !box.current) return;
    const id = requestAnimationFrame(() => {
      const b = buddy.current!.getBoundingClientRect(), o = box.current!.getBoundingClientRect(), k = b.width / (world?.sw ? world.sw * 0.17 : b.width);
      const right = o.right - b.right - 10, left = b.left - o.left - 10, side = right >= Math.min(150, left) ? 'r' : 'l';
      setChalkFit({ side, max: Math.max(96, Math.min(150, (side === 'r' ? right : left) / k - 8)) });
    });
    return () => cancelAnimationFrame(id);
  }, [world]); // eslint-disable-line react-hooks/exhaustive-deps
  // the kite's string ends in Noto's raised hand
  useLayoutEffect(() => {
    if (note?.style !== 'kite' || !buddy.current || !box.current) return;
    const id = requestAnimationFrame(() => {
      const b = buddy.current!.getBoundingClientRect(), o = box.current!.getBoundingClientRect();
      setKiteAt({ x: b.left - o.left + b.width * 0.97, y: b.top - o.top + b.height * 0.36 });
    });
    return () => cancelAnimationFrame(id);
  }, [world]); // eslint-disable-line react-hooks/exhaustive-deps
  // a touch: the plant moves in its own way and something flies off it, then its card opens
  const tap = (h: Habit) => {
    learn('tapped');
    const m = motionOf(h, target[h.id]);
    play(TOUCH_SOUND[m]); haptic.tap();
    timers.current.forEach(clearTimeout);
    setRustle(null); setOpen(null);
    requestAnimationFrame(() => { setRustle(h.id); setBurst(b => ({ id: h.id, n: (b?.n ?? 0) + 1 })); });
    timers.current = [window.setTimeout(() => setRustle(null), 1500), window.setTimeout(() => setBurst(null), 3000), window.setTimeout(() => setOpen(h), 700)];
  };
  const label = (h: Habit) => `${h.name}: ${SPECIES_NAME[plantOf(h)]}, ${target[h.id] ? stageOf(target[h.id]).name : 'ready to plant'}, ${target[h.id]} ${target[h.id] === 1 ? 'vote' : 'votes'}${{ bloom: ', in bloom today', bud: ', not done yet today', rest: '' }[dayOf(h)]}`;

  return (
    <main className={'garden ' + period + ' s-' + season} ref={box}>
      <div className="g-scroll" onScroll={onScroll}>
        <div className="g-stage">
          <div className="g-sky" style={world ? { height: world.hz + 4 } : undefined} aria-hidden="true">
            {period === 'night' ? <Stars /> : <span className={'g-sun ' + period} />}
            {period === 'night' && <><span className="g-milky" /><span className="g-moon" /></>}
            {period !== 'night' && <><span className="g-cloud c1" /><span className="g-cloud c2" /></>}
          </div>
          {world && <>
            <Far w={world} sunSide={sunSide} season={season} />
            <canvas ref={meadow} className="g-ground" style={{ width: world.W, height: world.H }} aria-hidden="true" />
            <div className="g-world">
              {habits.map((h, i) => {
                const { base } = boxOf(h, target[h.id]), v = shown[h.id] ?? target[h.id];
                return (
                  <button key={h.id} type="button" aria-label={label(h)} onClick={() => tap(h)}
                    ref={el => { if (el) spotEls.current.set(h.id, el); else spotEls.current.delete(h.id); }}
                    className={'g-spot m-' + MOVE[motionOf(h, target[h.id])] + (ups.includes(h.id) ? ' levelup' : '') + (rustle === h.id ? ' rustle' : '')}
                    style={{ width: world.sw * 0.56, fontSize: world.sw * 0.56 / 12, visibility: 'hidden' }}>
                    {ups.includes(h.id) && <span className="g-rays" />}
                    <Plant habit={h} votes={v} fit={target[h.id]} light={i < shaded ? LIGHT[period] : undefined} season={season} day={day(h)} fresh={fresh[h.id] || 0} />
                    {/* a little wooden marker in the soil: the habit and its votes */}
                    {/* standing in the grass just in front of the plant, so it never hides any of it */}
                    <span className={'g-mark ' + (i % 2 ? 'l' : 'r')} style={{ top: `${(base * 100).toFixed(1)}%` }} aria-hidden="true">
                      <span className={'g-board' + (h.name.length > 24 ? ' xlong' : h.name.length > 14 ? ' long' : '')}>
                        <span className="g-bico" style={{ background: `var(--${h.color}-soft)` }}><HabitIcon icon={h.icon} color={h.color} size={18} />{day(h) === 'bloom' && <i className="g-ok"><Check weight="bold" /></i>}</span>
                        <span className="g-btxt"><b>{h.name}</b><small>{v === 0 ? 'Ready to plant' : `${v} ${v === 1 ? 'vote' : 'votes'}`}</small></span>
                      </span>
                    </span>
                    {burst?.id === h.id && <Burst key={burst.n} sp={motionOf(h, target[h.id])} color={h.color} gold={target[h.id] >= 365} />}
                  </button>
                );
              })}
              {marks.filter(m => m.id !== 'windmill').map(m => (
                <div key={m.id} className={'gx-mark gx-' + m.id} aria-hidden="true" style={{ width: world.sw * m.w, visibility: 'hidden' }}
                  ref={el => { if (el) markEls.current.set(m.id, el); else markEls.current.delete(m.id); }}>
                  <MarkArt id={m.id} season={season} />
                </div>
              ))}
              {visitor && visitorGone !== 'gone' && (
                <button ref={visitorEl} type="button" className={'gx-visitor gx-v-' + visitor + (visitorGone ? ' leaving' : '')} aria-label={`A ${visitor} is visiting`} style={{ visibility: 'hidden' }}
                  onClick={() => { if (visitorGone) return; haptic.tap(); setVisitorGone('leaving'); window.setTimeout(() => setVisitorGone('gone'), 2200); }}>
                  <VisitorArt who={visitor} season={season} />
                </button>
              )}
            </div>
            {has('windmill') && <div className="gx-windmill" style={{ left: world.ox + world.sw * 0.8, top: world.hz - 30 }} aria-hidden="true"><MarkArt id="windmill" season={season} /></div>}
            {habits.length === 0 && <EmptyBeds w={world} season={season} onPlant={() => { play('tap'); setAdding(true); }} />}
            <button ref={buddy} type="button" className={'g-buddy' + (note ? ' talk-' + note.style : '')} aria-label={talking ? `Noto: ${note!.text}` : 'Your buddy'}
              style={{ width: world.sw * 0.17, ['--bw' as string]: `${world.sw * 0.17}px` }}
              onClick={() => { haptic.tap(); play('pop'); setBuddyJoy(j => j + 1); }}>
              <span className="g-buddy-shadow" />
              <Mascot size={120} mood={buddyJoy || ups.length ? 'cheer' : 'happy'} className={buddyJoy || ups.length ? 'jump' : 'bob'} key={buddyJoy + (ups.length ? 1000 : 0)}
                arms={note ? (talking ? (note.style === 'chalk' ? 'point' : 'up') : 'rest') : undefined} />
              {note?.style === 'sign' && <span className={'gn gn-sign' + (talking ? '' : ' gone')} aria-hidden="true">
                <span className="gn-board">{note.text}</span><span className="gn-posts"><i /><i /></span>
              </span>}
              {note?.style === 'chalk' && chalkFit && <span className={'gn gn-chalk ' + chalkFit.side + (talking ? '' : ' gone')} aria-hidden="true">
                <span className="gn-slate" style={{ maxWidth: chalkFit.max }}><span className="gn-words">{note.text}</span></span><span className="gn-legs"><i /><i /></span>
              </span>}
            </button>
            {note?.style === 'kite' && kiteAt && <Kite text={note.text} at={kiteAt} W={world.W} top={Math.max(96, world.hz * 0.3)} gone={!talking} />}
            <div className={'g-light ' + period} style={{ top: lit ? world.hz : world.hz - 30 }} aria-hidden="true" />
            {period === 'night' && <div className="g-moonlight" style={{ top: world.hz - 30 }} aria-hidden="true" />}
            {lit && <canvas ref={lampsC} className="g-ground" style={{ width: world.W, height: world.H }} aria-hidden="true" />}
            {lit && <div className="g-flies" style={{ top: world.hz }} aria-hidden="true">{Array.from({ length: 4 }, (_, i) => <i key={i} style={{ left: `${14 + i * 22}%`, top: `${25 + ((i * 29) % 50)}%`, animationDelay: `${-i * 3.1}s`, animationDuration: `${13 + i * 2}s` }} />)}</div>}
          </>}
          <header className={'g-head' + (walked ? ' quiet' : '')}>
            <h1>Garden</h1>
          </header>
          {habits.length === 0 && (
            <div className="g-welcome">
              <div className="g-welcome-row" aria-hidden="true">{(['oak', 'sakura', 'sunflower', 'rose'] as const).map(sp => <MiniPlant key={sp} sp={sp} />)}</div>
              <b>Your garden is waiting</b>
              <p>Every habit you add grows its own plant here.</p>
              <button type="button" className="btn block" onClick={() => { play('tap'); setAdding(true); }}>Plant your first habit</button>
            </div>
          )}
        </div>
        {places.end > 0 && <div style={{ height: Math.round(places.end * PX) }} aria-hidden="true" />}
      </div>
      <HabitEditor open={adding} habit={null} onClose={() => setAdding(false)} />
      <Sheet open={!!open} onClose={() => setOpen(null)} className="g-sheet">
        {open && <PlantDetails habit={habits.find(h => h.id === open.id) || open} period={period} season={season} />}
      </Sheet>
    </main>
  );
}

/** The empty garden: three freshly dug beds along the path, waiting for their plants */
const BED_Z = [0.1, 0.32, 0.56], BED_TOP = 192, BED_BASE = (236 - BED_TOP) / (260 - BED_TOP);
function EmptyBeds({ w, onPlant, season }: { w: World; onPlant: () => void; season: Season }) {
  const art = useMemo(() => BED_Z.map((_, i) => bedArt('bed' + i, season)), [season]);
  return <>{BED_Z.map((z, i) => {
    const p = spotAt(w, 0, i, z);
    return (
      <button key={i} type="button" className="g-bed" aria-label="Plant a habit here" onClick={onPlant}
        style={{ width: w.sw * 0.56, fontSize: w.sw * 0.56 / 12, zIndex: Math.round((1.5 - p.t) * 1000),
          transform: `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) scale(${p.s.toFixed(4)}) translate(-50%, -${(BED_BASE * 100).toFixed(1)}%)` }}>
        <svg viewBox={`0 ${BED_TOP} 200 ${260 - BED_TOP}`} dangerouslySetInnerHTML={{ __html: art[i] }} />
        {i === 0 && <span className={'g-mark ' + (i % 2 ? 'l' : 'r')} style={{ top: `${(BED_BASE * 100).toFixed(1)}%` }}><span className="g-board"><span className="g-btxt"><b>Your first plant</b><small>Tap to plant</small></span></span></span>}
      </button>
    );
  })}</>;
}

/** A fully grown plant, small: a taste of what the garden becomes */
function MiniPlant({ sp }: { sp: Species }) {
  const html = useMemo(() => { const a = plantArt(sp, 80, 'mini-' + sp, 'red', 'spring'); return a.defs + a.ground + a.plant; }, [sp]);
  const top = Math.round(Math.max(0, 236 - plantHeight(sp, 80) - 16));
  return <svg className="g-mini" viewBox={`0 ${top} 200 ${260 - top}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

function Stars() {
  const stars = useMemo(() => Array.from({ length: 90 }, (_, i) => ({ x: (i * 73.7) % 100, y: (i * 37.3 + (i % 3) * 11) % 88, r: i % 13 === 0 ? 1.5 : 0.35 + ((i * 7) % 5) / 8, d: (i % 9) * 0.7, o: 0.35 + ((i * 11) % 7) / 10 })), []);
  // three groups twinkling in turn: three animations instead of ninety
  return <>{[0, 1, 2].map(g => (
    <span key={g} className={'g-stars t' + g}>
      {stars.filter((_, i) => i % 3 === g).map((s, i) => <i key={i} className={'g-star' + (s.r > 1.2 ? ' big' : '')} style={{ left: s.x + '%', top: s.y + '%', width: s.r * 2.4, height: s.r * 2.4, opacity: s.o }} />)}
    </span>
  ))}</>;
}

function PlantDetails({ habit, period, season }: { habit: Habit; period: Period; season: Season }) {
  const v = votesNow([habit])[habit.id], st = stageOf(v);
  const done = doneToday(habit), gift = toNextGift(v);
  const canTick = !done && proofOf(habit.name).mode !== 'photo' && isShown(habit); // the same rule as Today's list
  return (
    <div className="g-detail">
      <div className={'g-detail-art ' + period}><Plant habit={habit} votes={v} size="big" light={LIGHT.day} season={season} day={dayOf(habit)} /></div>
      <h2>{habit.name}</h2>
      <p className="g-kind">{SPECIES_NAME[plantOf(habit)]} · {v ? st.name : 'Ready to plant'}</p>
      <p className="g-votes"><b>{v} {v === 1 ? 'vote' : 'votes'}</b> for being {identityOf(habit)}</p>
      {st.toNext > 0 ? <>
        <div className="progress g-bar" style={{ ['--hc' as string]: `var(--${habit.color})` }}><i style={{ width: `${Math.max(4, st.progress * 100)}%` }} /></div>
        <small className="g-next">{v === 0 ? 'Your first tick plants the seed.' : `${st.toNext} more ${st.toNext === 1 ? 'vote' : 'votes'} until it ${st.next}`}</small>
      </> : <small className="g-next">Golden. It can’t grow any further, but it keeps every vote.</small>}
      {gift > 0 && gift < st.toNext && <small className="g-next g-gift">{gift} more {gift === 1 ? 'vote' : 'votes'} until {giftWords(plantOf(habit), giftsAt(v) + 1)}</small>}
      {canTick && <button type="button" className="btn block big g-tick" onClick={e => completeHabit(habit.id, centerOf(e.currentTarget))}><Check size={22} weight="bold" />{v ? 'Done today, let it bloom' : 'Done today, plant it'}</button>}
      {done && <p className="g-done"><Check size={18} weight="bold" />In bloom today</p>}
    </div>
  );
}

/** Noto's kite: its ribbon tail carries the words across the sky; the string runs down to Noto */
function Kite({ text, at, W, top, gone }: { text: string; at: { x: number; y: number }; W: number; top: number; gone: boolean }) {
  const kx = Math.round(W * 0.6), ky = Math.round(top), L = Math.min(kx - 14, Math.max(150, text.length * 7.9 + 48));
  const ribbon = `M ${kx - L} ${ky + 60} C ${kx - L * 0.62} ${ky + 28}, ${kx - L * 0.3} ${ky + 80}, ${kx} ${ky + 30}`;
  const string = `M ${kx} ${ky + 4} Q ${(kx + at.x) / 2 + 34} ${(ky + at.y) / 2 + 26}, ${at.x} ${at.y}`;
  return (
    <svg className={'gn gn-kite' + (gone ? ' gone' : '')} width={W} height={at.y + 6} viewBox={`0 0 ${W} ${at.y + 6}`} aria-hidden="true">
      <path d={string} className="gn-string" />
      <g className="gn-fly" style={{ transformOrigin: `${kx}px ${ky}px` }}>
        <path id="gn-ribbon" d={ribbon} fill="none" />
        <path d={ribbon} className="gn-ribbon-edge" pathLength={1} />
        <path d={ribbon} className="gn-ribbon" pathLength={1} />
        <text className="gn-kite-text" dy="5"><textPath href="#gn-ribbon" startOffset="50%" textAnchor="middle">{text}</textPath></text>
        <path d={`M ${kx} ${ky - 30} L ${kx + 23} ${ky - 4} L ${kx} ${ky + 30} L ${kx - 23} ${ky - 4} Z`} fill="#ffd36e" stroke="#c9683f" strokeWidth="1.2" strokeLinejoin="round" />
        <path d={`M ${kx} ${ky - 30} L ${kx + 23} ${ky - 4} L ${kx} ${ky - 4} Z M ${kx} ${ky - 4} L ${kx - 23} ${ky - 4} L ${kx} ${ky + 30} Z`} fill="#ff8f6b" />
        <path d={`M ${kx} ${ky - 30} L ${kx} ${ky + 30} M ${kx - 23} ${ky - 4} L ${kx + 23} ${ky - 4}`} stroke="#8a6447" strokeWidth="1" />
      </g>
    </svg>
  );
}
