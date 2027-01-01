// A mountain with your path on it: one line that gets longer with every finished day. It's climbed in three places: at
// its foot among the trees, on its shoulder, and under the top, above the clouds. Each is a ready-made pair of pictures
// (scripts/peaks draws them): what is far away, which stays, and the mountain, which sinks a little as you climb. So the
// view rises with you. Only the line, you and that slow sinking ever move, and only when you climbed.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Peak as Goal } from '../lib/climb';
import { play } from '../lib/sound';
import { FEELS, pulls, type Feel } from './feel';
import { Climber } from './rock';

const GROUND = ['rock', 'hill', 'ash', 'snow', 'ice', 'mars'];

/** way: x, y, how lit the rock is there (0 to 1), how near it is. sun: which side the light comes from */
export type Point = [number, number, number, number];
interface Info { sky: string; mist: string; dark: boolean; sun: 1 | -1; way: Point[] }
/** One of the three places. peak: where the mountain's top is in its picture */
interface Place extends Info { peak: [number, number] }
const pics = import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' });
const infos = import.meta.glob<Info>('./art/*.json', { eager: true, import: 'default' });
/** The whole mountain in one picture, for the moment you stand on it */
export const artOf = (p: Goal) => ({ src: pics[`./art/${p.art}.webp`], ...infos[`./art/${p.art}.json`] });
export const placeArt = (p: Goal, n: number) => ({ src: pics[`./art/${p.art}-${n + 1}.webp`], far: pics[`./art/${p.art}-${n + 1}far.webp`], ...(infos[`./art/${p.art}-${n + 1}.json`] as Place) });

/** Points of the way in one piece of the lying rope */
const PIECE = 4;
/** The far picture's own size, the line everything important stays above, and how much taller the mountain's picture is */
export const PW = 390, PH = 844, FOOT = 668;
const UP = 100, TALL = PH + UP;
/** How long the change to the next place takes, before you climb on */
const ARRIVE = 900;

const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), blend = (a: string, b: string, t: number) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The first part of the way, as far as u (0 to 1), and where it ends */
function partOf(way: Point[], u: number): { d: string; at: Point; i: number } {
  const n = way.length - 1, k = Math.min(1, Math.max(0, u)) * n, i = Math.min(n - 1, Math.floor(k)), a = way[i], b = way[i + 1], at = a.map((v, j) => lerp(v, b[j], k - i)) as Point;
  return { d: 'M' + [...way.slice(0, i + 1), at].map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L'), at, i };
}
/** The way as far as u, where that is, and what's still to climb */
export function pathTo(way: Point[], u: number) { const { d, at, i } = partOf(way, u); return { d, at, rest: line([at, ...way.slice(i + 1)]) }; }
/** How far up this mountain a height is: it begins where the last one ended */
export const farUp = (m: number, base: number, top: number) => Math.min(1, Math.max(0, (m - base) / (top - base)));
const longOf = (way: Point[]) => way.slice(1).reduce((a, b, i) => a + Math.hypot(b[0] - way[i][0], b[1] - way[i][1]), 0);

/** Which of the three places a height is in (n), and how far along the way there (u). At the very top it's your hands that
 *  reach the peak, so your waist stays an arm's length below */
export function spotOf(p: Goal, base: number, m: number): { n: number; u: number } {
  const f = farUp(m, base, p.m) * 3, n = Math.min(2, Math.floor(f + 1e-6)), u = Math.min(1, Math.max(0, f - n)); if (n < 2) return { n, u };
  const w = placeArt(p, 2).way; return { n, u: u * (1 - 21 * w.at(-1)![3] / longOf(w)) };
}
/** On a small mountain a day is a long stretch: then only its last part is climbed in front of you, at a calm pace */
const reach = (f: Feel) => Math.floor((f.most || 3900) / f.pace) * (f.gait === 'leap' ? 30 : 10);
/** Where you start from, to climb to b */
function startOf(p: Goal, a: { n: number; u: number }, b: { n: number; u: number }) { return Math.max(a.n === b.n ? Math.min(a.u, b.u) : 0, b.u - reach(FEELS[p.art]) / longOf(placeArt(p, b.n).way)); }
/** How long the climb between two heights takes (the number counts along with it) */
export function growMs(p: Goal, base: number, from: number, to: number) {
  const a = spotOf(p, base, from), b = spotOf(p, base, to); return pulls((b.u - startOf(p, a, b)) * longOf(placeArt(p, b.n).way), FEELS[p.art]).ms + (a.n !== b.n && !still() ? ARRIVE : 0);
}

const line = (way: Point[]) => 'M' + way.map(p => `${p[0]},${p[1]}`).join('L');
/** The rope takes the light of the rock under it, and comes out of the mist (which begins at fog) */
function useRope(art: Info, z: number, fog: number) {
  const parts = useMemo(() => art.way.slice(1).map((_, i) => { const a = art.way[i], f = Math.min(1, Math.max(0, (a[1] - fog) / 80)) * 0.75; return { w: 3.5 * a[3] * z, c: blend(blend('#c04a08', '#ff8429', a[2]), art.mist, f) }; }), [art.way, art.mist, z, fog]);
  const pieces = useMemo(() => Array.from({ length: Math.floor((art.way.length - 1) / PIECE) }, (_, k) => ({ ...parts[k * PIECE + 1], d: line(art.way.slice(k * PIECE, (k + 1) * PIECE + 1)) })), [parts, art.way]);
  const rope = useRef<SVGGElement>(null), shade = useRef<SVGPathElement>(null), end = useRef<SVGPathElement>(null);
  const lay = (u: number, more = 0) => { // the part of the rope that lies still
    const { d, at, i } = partOf(art.way, u), segs = rope.current!.children, whole = Math.floor(i / PIECE); for (let k = 0; k < segs.length; k++) (segs[k] as SVGElement).style.display = k < whole ? '' : 'none';
    end.current!.setAttribute('d', 'M' + [...art.way.slice(whole * PIECE, i + 1), at].map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L')); end.current!.setAttribute('stroke', parts[i].c); shade.current!.setAttribute('d', more ? partOf(art.way, u + more).d : d);
  };
  const svg = <><path ref={shade} className="pk-shade" strokeWidth={4.2 * z} transform={`translate(${-art.sun * 1.5 * z} ${1.7 * z})`} /><g ref={rope}>{pieces.map((p, i) => <path key={i} d={p.d} stroke={p.c} strokeWidth={p.w} />)}</g><path ref={end} strokeWidth={3.5 * z} /></>;
  return { parts, lay, svg };
}

/** Where the pictures go on the screen: k is their scale, near where the mountain lies when you are at u */
export type Cam = (art: Place, to: number) => { k: number; far: [number, number]; near: (u: number) => [number, number] };
/** The Climb tab: the mountain stands just above the card, whatever the size of the phone */
export const fullCam = (w: number, foot: number): Cam => () => { const k = Math.max(w / PW, foot / FOOT), x = (w - PW * k) / 2, y = foot - FOOT * k; return { k, far: [x, y], near: u => [x, y + (u - 1) * UP * k] }; };
/** The small window on Today: close to you, and it follows you up. The words are on the side where you're not */
export const onLeft = (art: Place, to: number) => partOf(art.way, to).at[0] < 190;
export const closeCam = (w: number, h: number): Cam => (art, to) => {
  const k = w / PW * 1.22, side = w * (onLeft(art, to) ? 0.3 : 0.7), keep = (v: number, min: number) => Math.min(0, Math.max(min, v)), at = (u: number): [number, number] => { const p = partOf(art.way, u).at; return [keep(side - p[0] * k, w - PW * k), keep(h * 0.6 - p[1] * k, h - TALL * k)]; }, [x, y] = at(to);
  return { k, far: [x, keep(y + UP / 2 * k, h - PH * k)], near: at };
};

/** m: how high you are; when it gets higher you climb there. next: how high you're about to be. ago: how high 30 days ago.
 *  z: thinner lines when shown larger */
export function PeakArt({ peak, base, m, next = m, ago = null, z = 1.12, cam }: { peak: Goal; base: number; m: number; next?: number; ago?: number | null; z?: number; cam: Cam }) {
  const at = spotOf(peak, base, m), aim = spotOf(peak, base, Math.max(m, next)), u = at.n === aim.n ? Math.max(at.u, startOf(peak, at, aim)) : at.u;
  const [show, setShow] = useState({ n: at.n, start: u, was: -1, wasU: 0 }), last = useRef(u);
  if (show.n !== at.n) setShow({ n: at.n, start: still() ? at.u : startOf(peak, { n: -1, u: 0 }, at), was: show.n, wasU: last.current }); else last.current = u; // a new place: you arrive, then climb on
  useEffect(() => { if (show.was < 0) return; const x = setTimeout(() => setShow(s => ({ ...s, was: -1 })), 1500); return () => clearTimeout(x); }, [show.was, show.n]);
  const old = ago == null || ago >= m ? null : ago < base ? { n: -1, u: 0 } : spotOf(peak, base, ago);
  return <div className="pk" aria-hidden>
    {show.was >= 0 && <PlaceArt key={show.was} peak={peak} n={show.was} start={show.wasU} u={show.wasU} old={null} z={z} cam={cam} left />}
    <PlaceArt key={show.n} peak={peak} n={show.n} start={show.start} u={show.n === at.n ? u : show.start} old={old} z={z} cam={cam} arrives={show.was >= 0} />
  </div>;
}

function PlaceArt({ peak, n, start, u, old, z, cam, arrives = false, left = false }: { peak: Goal; n: number; start: number; u: number; old: { n: number; u: number } | null; z: number; cam: Cam; arrives?: boolean; left?: boolean }) {
  const art = useMemo(() => placeArt(peak, n), [peak, n]), [got, setGot] = useState(0), ready = got === 3, { parts, lay, svg } = useRope(art, z, 760), near = useRef<HTMLDivElement>(null), dots = useRef<SVGPathElement>(null), cv = useRef<HTMLCanvasElement>(null), cur = useRef(start);
  const view = cam(art, u), { k } = view, put = (v: number) => { const [x, y] = view.near(v); return `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; }, [ax, ay] = view.near(u);
  useLayoutEffect(() => {
    if (!ready) return; const f = FEELS[peak.art], c = new Climber(cv.current!, art.way, art.sun, z, parts.map(p => p.c), f, k, () => play('hold', GROUND.indexOf(f.ground)), TALL), L = c.length, from = cur.current, up = u > from + 0.0005 && !still(), el = near.current!;
    const rest = (v: number) => { lay(Climber.tail(v * L) / L, 3 / L); dots.current!.setAttribute('d', line(art.way.slice(partOf(art.way, v).i))); c.rest(v * L); };
    el.style.transition = 'none'; el.style.transform = put(up ? from : u); rest(up ? from : u); if (!up) { cur.current = u; return () => c.stop(); }
    const x = setTimeout(() => { cur.current = u; const ms = pulls((u - from) * L, f).ms; el.style.transition = `transform ${ms + 300}ms cubic-bezier(.35, .05, .3, 1)`; el.style.transform = put(u); c.climb(from * L, u * L); }, arrives && from === start ? ARRIVE : 0);
    return () => { clearTimeout(x); c.stop(); };
  }, [ready, u, z, k, ax, ay]); // eslint-disable-line react-hooks/exhaustive-deps

  const mark = useMemo(() => { // you, 30 days ago: left out right under you
    if (!old) return null; const at = partOf(art.way, old.n < n ? 0 : old.u).at, now = partOf(art.way, u).at; if (Math.hypot(at[0] - now[0], at[1] - now[1]) < 38 || at[1] - UP * (1 - u) > FOOT - 16) return null; // or behind the card
    const by = art.way.filter(p => Math.abs(p[1] - at[1]) < 15), right = by.filter(p => p[0] > at[0] + 7).length, l = by.filter(p => p[0] < at[0] - 7).length, side = at[0] > 268 ? -1 : at[0] < 122 ? 1 : right > l ? -1 : l > right ? 1 : at[0] > 195 ? -1 : 1;
    return { at, side, below: old.n < n };
  }, [old?.n, old?.u, n, u, art.way]); // eslint-disable-line react-hooks/exhaustive-deps
  // shown when it's fully ready, so you never hang in an empty sky
  const have = (bit: number) => setGot(g => g | bit), pic = (src: string, bit: number, style?: CSSProperties) => <img src={src} alt="" decoding="async" draggable={false} style={style} onLoad={e => { e.currentTarget.decode().then(() => have(bit), () => have(bit)); }} onError={() => have(bit)} />;
  return <div className={'pl' + (ready || left ? ' ready' : '') + (arrives ? ' in' : '') + (left ? ' out' : '')} style={{ background: `linear-gradient(${art.sky}, ${art.mist} 70%)`, ['--by' as string]: `${46 * k}px` }}>
    {pic(art.far, 1, { width: PW * k, height: PH * k, transform: `translate3d(${view.far[0].toFixed(1)}px, ${view.far[1].toFixed(1)}px, 0)` })}
    <div className="pl-sink"><div ref={near} className="pl-near" style={{ width: PW * k, height: TALL * k }}>
      {pic(art.src, 2)}
      <svg viewBox={`0 0 ${PW} ${TALL}`} className={art.dark ? 'dark' : ''}>
        <path ref={dots} d={line(art.way)} className="pk-dots" strokeWidth={2 * z} strokeDasharray={`0 ${7 * z}`} />
        {svg}
        <g transform={`translate(${art.peak[0]} ${art.peak[1] + 1}) scale(${n === 2 ? z : 0.62 + n * 0.12})`}><path d="M0,1V-19" className="pk-pole" /><path d="M1,-19L14,-14.5L1,-10Z" fill="#ff7a1f" /></g>
        {mark && <g transform={`translate(${mark.at[0]} ${mark.at[1]})`}><circle r="4.6" fill="#fff" /><text x={mark.side * 11} y="4.8" textAnchor={mark.side > 0 ? 'start' : 'end'}>30 days ago{mark.below ? ' ↓' : ''}</text></g>}
      </svg>
      <canvas ref={cv} />
    </div></div>
  </div>;
}

/** The whole mountain, from the first day to the last: the rope runs to the top in ms */
export function WholeArt({ peak, base, m, z = 1, ms = 0, style, children }: { peak: Goal; base: number; m: number; z?: number; ms?: number; style?: CSSProperties; children?: ReactNode }) {
  const art = useMemo(() => artOf(peak), [peak]), { lay, svg } = useRope(art, z, 585), to = farUp(m, base, peak.m), cur = useRef(to), [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const from = cur.current; cur.current = to; if (still() || !ms || to <= from) { lay(to); return; } let r = 0; const t0 = performance.now(), go = (now: number) => { const v = Math.min(1, Math.max(0, (now - t0) / ms)); lay(from + (to - from) * (1 - Math.cos(Math.PI * v)) / 2); if (v < 1) r = requestAnimationFrame(go); }; lay(from); r = requestAnimationFrame(go); return () => cancelAnimationFrame(r);
  }, [to, z]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className={'pw' + (ready ? ' ready' : '')} style={{ background: `linear-gradient(${art.sky}, ${art.mist} 70%)`, ...style }} aria-hidden>
    <img src={art.src} alt="" decoding="async" draggable={false} onLoad={e => { e.currentTarget.decode().then(() => setReady(true), () => setReady(true)); }} />
    <svg viewBox={`0 0 ${PW} ${PH}`} className={art.dark ? 'dark' : ''}>{svg}{children}</svg>
  </div>;
}
