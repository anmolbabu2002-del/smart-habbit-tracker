// A mountain with your path on it: one line that gets longer with every finished day. The mountain is a
// ready-made picture (scripts/peaks draws them), so only the line ever moves, and only when you climbed.
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Peak as Goal } from '../lib/climb';
import { play } from '../lib/sound';
import { FEELS, pulls } from './feel';
import { Climber } from './rock';

const GROUND = ['rock', 'hill', 'ash', 'snow', 'ice', 'mars'];

/** way: x, y, how lit the rock is there (0 to 1), how near it is. sun: which side the light comes from */
export type Point = [number, number, number, number];
type Light = { sky: string; mist: string; cover?: number[] /* how much cloud lies over each point of the way */ };
type Info = Light & { dark: boolean; sun: 1 | -1; way: Point[]; low?: Light; top?: Light };
const pics = import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' });
const infos = import.meta.glob<Info>('./art/*.json', { eager: true, import: 'default' });
export const artOf = (p: Goal) => ({ src: pics[`./art/${p.art}.webp`], ...infos[`./art/${p.art}.json`] });
/** The view gets better the higher you are: misty where you start, clearer halfway, and near the top the mountain's own best
 *  hour, over the clouds. Up to three pictures of the same mountain, one fading into the next as you climb. u: 0 to 1 */
export function lightOf(p: Goal, u: number) {
  const a = artOf(p), low = a.low ? Math.max(0, 1 - u / 0.46) : 0, k = Math.min(1, Math.max(0, (u - 0.46) / 0.46)), top = a.top ? k * k * (3 - 2 * k) : 0, mix = (f: 'sky' | 'mist') => { const c = low ? blend(a[f], a.low![f], low) : top ? blend(a[f], a.top![f], top) : a[f]; return c[0] === '#' ? c : hex(c); };
  return { low, top, sky: mix('sky'), mist: mix('mist'), lowSrc: a.low && pics[`./art/${p.art}-low.webp`], topSrc: a.top && pics[`./art/${p.art}-top.webp`], cover: (i: number) => (a.cover?.[i] ?? 0) * (1 - low) * (1 - top) + (a.low?.cover?.[i] ?? 0) * low + (a.top?.cover?.[i] ?? 0) * top };
}
/** Points of the way in one piece of the lying rope */
const PIECE = 4;
/** The picture's own size, and the line everything important stays above */
export const PW = 390, PH = 844, FOOT = 668;

const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), blend = (a: string, b: string, t: number) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(' ')})`; }, hex = (c: string) => '#' + c.match(/\d+/g)!.map(v => (+v).toString(16).padStart(2, '0')).join('');
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** The first part of the way, as far as u (0 to 1), and where it ends */
function partOf(way: Point[], u: number, from = 0): { d: string; at: Point; i: number } {
  const n = way.length - 1, k = Math.min(1, Math.max(0, u)) * n, i = Math.min(n - 1, Math.floor(k)), a = way[i], b = way[i + 1], at = a.map((v, j) => lerp(v, b[j], k - i)) as Point;
  return { d: 'M' + [...way.slice(Math.min(from, i), i + 1), at].map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L'), at, i };
}
/** How far up this mountain a height is: it begins where the last one ended */
export const farUp = (m: number, base: number, top: number) => Math.min(1, Math.max(0, (m - base) / (top - base)));

const longOf = (way: Point[]) => way.slice(1).reduce((a, b, i) => a + Math.hypot(b[0] - way[i][0], b[1] - way[i][1]), 0);
/** Where you hang on the way (0 to 1) at a height. It's your hands that reach the peak, so your waist stays an arm's length below */
export function spotOf(p: Goal, base: number, m: number) { const w = artOf(p).way; return farUp(m, base, p.m) * (1 - 21 * w.at(-1)![3] / longOf(w)); }
/** How long the climb between two heights takes (the number counts along with it) */
export function growMs(p: Goal, base: number, from: number, to: number) { return pulls(Math.abs(spotOf(p, base, to) - spotOf(p, base, from)) * longOf(artOf(p).way), FEELS[p.art]).ms; }

/** m: how high you are; when it gets higher you climb there. ago: how high 30 days ago. z: thinner lines when shown larger.
 *  you: false for the peak's own show, where only the rope runs to the top (in ms) */
export function PeakArt({ peak, base, m, ago = null, z = 1, you = true, ms = 0, style }: { peak: Goal; base: number; m: number; ago?: number | null; z?: number; you?: boolean; ms?: number; style?: CSSProperties }) {
  const art = artOf(peak), top = art.way.at(-1)!, [ready, setReady] = useState(false), wide = style?.width;
  const rope = useRef<SVGGElement>(null), shade = useRef<SVGPathElement>(null), end = useRef<SVGPathElement>(null), dots = useRef<SVGPathElement>(null), cv = useRef<HTMLCanvasElement>(null), to = you ? spotOf(peak, base, m) : farUp(m, base, peak.m), cur = useRef(to);
  // the view: the picture for halfway, and over it the one for the start or for the top, as much as your height says
  const light = useMemo(() => lightOf(peak, farUp(m, base, peak.m)), [peak, base, m]), first = useRef(m), seen = useRef({ low: false, top: false }), got = useRef(new Set<string>()); if (light.low > 0) seen.current.low = true; if (!you || farUp(m, base, peak.m) > 0.3) seen.current.top = true; // there before it is needed, so it can fade in
  const need = useRef([art.src, light.low > 0 && light.lowSrc, light.top > 0 && light.topSrc].filter(Boolean) as string[]), have = (src: string) => { got.current.add(src); if (!ready && need.current.every(x => got.current.has(x))) setReady(true); };
  const pic = (src: string, w: number) => <img key={src} src={src} alt="" decoding="async" draggable={false} style={{ opacity: ready ? w : 0, transitionDuration: m === first.current ? '.3s' : '2.6s' }} onLoad={() => have(src)} onError={() => have(src)} ref={i => { if (i?.complete && i.naturalWidth) have(src); }} />;
  // the rope takes the light of the rock under it, and comes out of the mist
  const parts = useMemo(() => art.way.slice(1).map((b, i) => { const a = art.way[i], fog = Math.min(1, Math.max(0, (a[1] - 585) / 80)) * 0.75; return { d: `M${a[0]},${a[1]}L${b[0]},${b[1]}`, w: 3.5 * a[3] * z, c: blend(hex(blend('#c04a08', '#ff8429', a[2])), light.mist, fog) }; }), [art.way, light.mist, z]);
  const pieces = useMemo(() => Array.from({ length: Math.floor((art.way.length - 1) / PIECE) }, (_, k) => ({ ...parts[k * PIECE + 1], o: 1 - light.cover(k * PIECE + 2), d: 'M' + art.way.slice(k * PIECE, (k + 1) * PIECE + 1).map(p => `${p[0]},${p[1]}`).join('L') })), [parts, art.way, light]), clear = useMemo(() => { let i = art.way.length - 1; while (i > 0 && light.cover(i - 1) < 0.5) i--; return i; }, [art.way, light]); // below that, the clouds
  const lay = (u: number, more = 0) => { // the part of the rope that lies still
    const { at, i } = partOf(art.way, u), segs = rope.current!.children, whole = Math.floor(i / PIECE); for (let k = 0; k < segs.length; k++) (segs[k] as SVGElement).style.display = k < whole ? '' : 'none';
    end.current!.setAttribute('d', 'M' + [...art.way.slice(whole * PIECE, i + 1), at].map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L')); end.current!.setAttribute('stroke', parts[i].c); shade.current!.setAttribute('d', partOf(art.way, more ? u + more : u, clear).d);
  };
  useLayoutEffect(() => {
    const from = cur.current, still = matchMedia('(prefers-reduced-motion: reduce)').matches; cur.current = to;
    if (!you) { if (still || !ms || to <= from) { lay(to); return; } let r = 0; const t0 = performance.now(), go = (now: number) => { const v = Math.min(1, Math.max(0, (now - t0) / ms)); lay(from + (to - from) * (1 - Math.cos(Math.PI * v)) / 2); if (v < 1) r = requestAnimationFrame(go); }; lay(from); r = requestAnimationFrame(go); return () => cancelAnimationFrame(r); }
    const f = FEELS[peak.art], c = new Climber(cv.current!, art.way, art.sun, z, parts.map(p => p.c), f, (typeof wide === 'number' ? wide : PW) / PW, () => play('hold', GROUND.indexOf(f.ground))), L = c.length, up = to > from + 0.0005 && !still, a = up ? from : to;
    lay(Climber.tail(a * L) / L, 3 / L); dots.current!.setAttribute('d', 'M' + art.way.slice(partOf(art.way, a).i).map(p => `${p[0]},${p[1]}`).join('L'));
    if (up) c.climb(from * L, to * L); else c.rest(to * L);
    return () => c.stop();
  }, [to, z, wide]); // eslint-disable-line react-hooks/exhaustive-deps

  const old = useMemo(() => { // you, 30 days ago: left out when it would sit right under you
    if (ago == null || ago >= m) return null; const u = spotOf(peak, base, ago), at = partOf(art.way, u).at, now = partOf(art.way, to).at;
    if (Math.hypot(at[0] - now[0], at[1] - now[1]) < 34) return null;
    const near = art.way.filter(p => Math.abs(p[1] - at[1]) < 15), right = near.filter(p => p[0] > at[0] + 7).length, left = near.filter(p => p[0] < at[0] - 7).length, side = at[0] > 268 ? -1 : at[0] < 122 ? 1 : right > left ? -1 : left > right ? 1 : at[0] > 195 ? -1 : 1;
    return { at, side, below: ago < base };
  }, [ago, m, base, peak.m, to, art.way]);
  return <div className={'pk' + (ready ? ' ready' : '')} style={{ background: `linear-gradient(${light.sky}, ${light.mist} 70%)`, ...style }} aria-hidden>
    {pic(art.src, 1)}{seen.current.low && light.lowSrc && pic(light.lowSrc, light.low)}{seen.current.top && light.topSrc && pic(light.topSrc, light.top)}
    <svg viewBox={`0 0 ${PW} ${PH}`} className={art.dark ? 'dark' : ''}>
      <path ref={dots} d={'M' + art.way.map(p => `${p[0]},${p[1]}`).join('L')} className="pk-dots" strokeWidth={2 * z} strokeDasharray={`0 ${7 * z}`} />
      <path ref={shade} className="pk-shade" strokeWidth={4.2 * z} transform={`translate(${-art.sun * 1.5 * z} ${1.7 * z})`} />
      <g ref={rope}>{pieces.map((p, i) => <path key={i} d={p.d} stroke={p.c} strokeWidth={p.w} opacity={p.o} />)}</g><path ref={end} strokeWidth={3.5 * z} />
      {you && <g transform={`translate(${top[0]} ${top[1]}) scale(${z})`}><path d="M0,1V-19" className="pk-pole" /><path d="M1,-19L14,-14.5L1,-10Z" fill="#ff7a1f" /></g>}
      {old && <g transform={`translate(${old.at[0]} ${old.at[1]})`}><circle r="4.6" fill="#fff" /><text x={old.side * 11} y="4.8" textAnchor={old.side > 0 ? 'start' : 'end'}>30 days ago{old.below ? ' ↓' : ''}</text></g>}
    </svg>
    {you && <canvas ref={cv} />}
  </div>;
}
