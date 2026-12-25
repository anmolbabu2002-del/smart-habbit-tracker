// A mountain with your path on it: one line that gets longer with every finished day. The mountain is a
// ready-made picture (scripts/peaks draws them), so only the line ever moves, and only when you climbed.
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Peak as Goal } from '../lib/climb';

type Info = { sky: string; mist: string; dark: boolean; way: [number, number][] };
const pics = import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' });
const infos = import.meta.glob<Info>('./art/*.json', { eager: true, import: 'default' });
export const artOf = (p: Goal) => ({ src: pics[`./art/${p.art}.webp`], ...infos[`./art/${p.art}.json`] });
/** The picture's own size, and the line everything important stays above */
export const PW = 390, PH = 844, FOOT = 668;
export const GROW_MS = 1500;

/** The first part of the way, as far as u (0 to 1), and where it ends */
function partOf(way: Info['way'], u: number): { d: string; at: [number, number] } {
  const n = way.length - 1, k = Math.min(1, Math.max(0, u)) * n, i = Math.min(n - 1, Math.floor(k)), f = k - i, a = way[i], b = way[i + 1], at: [number, number] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  return { d: 'M' + [...way.slice(0, i + 1), at].map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L'), at };
}
/** How far up this mountain a height is: it begins where the last one ended */
export const farUp = (m: number, base: number, top: number) => Math.min(1, Math.max(0, (m - base) / (top - base)));

/** You: a small mountaineer seen from the side, feet at 0,0, leaning into the slope. The legs only move while the line grows. */
const BODY = <>
  <path className="me-pole" d="M8.3,-19.6L10,-.4" />
  <g className="me-leg b"><path d="M0,-14L-1,-7.4L-4.8,-1.2" /><path className="me-boot" d="M-5,-.9L-3.2,-.3" /></g>
  <path className="me-pack" d="M-1.9,-14.6C-4.6,-14.2,-6.3,-15,-6,-17.4L-5,-22.8C-4.6,-25,-2.4,-25.6,.8,-24.6Z" />
  <g className="me-leg a"><path d="M.6,-14L4.2,-8.8L4,-2" /><path className="me-boot" d="M3.9,-1.6L6,-1.2" /></g>
  <path className="me-coat" d="M-2,-12.9L.2,-23C.6,-24.8,4.4,-25.2,5,-23L3.6,-12.8C2.4,-11.8,-1,-11.8,-2,-12.9Z" />
  <path className="me-arm" d="M2.6,-22.2L4.9,-18.4L8.2,-18.9" />
  <circle className="me-face" cx="4.6" cy="-27.3" r="2.2" /><path className="me-hat" d="M2.1,-26.4C1.6,-30.6,6,-31.4,6.9,-28.2C5.4,-28.4,4.4,-27.9,4,-25.6C3.2,-25.4,2.4,-25.6,2.1,-26.4Z" />
</>;
const ME = <g strokeLinecap="round" strokeLinejoin="round"><g className="me-rim">{BODY}</g><g className="me-body">{BODY}</g></g>;

/** m: how high the line goes; it grows there from where it was. ago: how high 30 days ago. z: thinner lines when shown larger */
export function PeakArt({ peak, base, m, ago = null, z = 1, flag = true, ms = GROW_MS, style }: { peak: Goal; base: number; m: number; ago?: number | null; z?: number; flag?: boolean /* and you: the peak's own show has a bigger flag */; ms?: number; style?: CSSProperties }) {
  const art = artOf(peak), top = art.way.at(-1)!, [ready, setReady] = useState(false);
  const line = useRef<SVGPathElement>(null), edge = useRef<SVGPathElement>(null), you = useRef<SVGGElement>(null), me = useRef<SVGGElement>(null), cur = useRef(farUp(m, base, peak.m)), was = useRef(peak.m), to = farUp(m, base, peak.m);
  const draw = (u: number) => { cur.current = u; const { d, at } = partOf(art.way, u); line.current?.setAttribute('d', d); edge.current?.setAttribute('d', d); you.current?.setAttribute('transform', `translate(${at[0].toFixed(1)} ${at[1].toFixed(1)}) scale(${z})`); const ahead = partOf(art.way, u + 0.045).at[0] - partOf(art.way, u - 0.02).at[0]; if (Math.abs(ahead) > 2) me.current?.setAttribute('transform', `scale(${ahead < 0 ? -1.15 : 1.15} 1.15)`); };
  const walk = (on: boolean) => { me.current?.classList.toggle('walk', on); };
  useLayoutEffect(() => {
    const from = was.current === peak.m ? cur.current : to; was.current = peak.m;
    if (Math.abs(from - to) < 0.0005 || matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(to); walk(false); return; }
    draw(from); walk(true); let r = 0; const t0 = performance.now();
    const go = (t: number) => { const v = Math.min(1, Math.max(0, (t - t0) / ms)); draw(from + (to - from) * (1 - (1 - v) ** 3)); if (v > 0.93) walk(false); if (v < 1) r = requestAnimationFrame(go); };
    r = requestAnimationFrame(go); return () => { cancelAnimationFrame(r); walk(false); };
  }, [to, peak.m, z]); // eslint-disable-line react-hooks/exhaustive-deps

  const old = useMemo(() => { // you, 30 days ago: left out when it would sit right under you
    if (ago == null || ago >= m) return null; const u = farUp(ago, base, peak.m), at = partOf(art.way, u).at, now = partOf(art.way, to).at;
    if (Math.hypot(at[0] - now[0], at[1] - now[1]) < 34) return null;
    const near = art.way.filter(p => Math.abs(p[1] - at[1]) < 15), right = near.filter(p => p[0] > at[0] + 7).length, left = near.filter(p => p[0] < at[0] - 7).length, side = at[0] > 268 ? -1 : at[0] < 122 ? 1 : right > left ? -1 : left > right ? 1 : at[0] > 195 ? -1 : 1;
    return { at, side, below: ago < base };
  }, [ago, m, base, peak.m, to, art.way]);
  return <div className={'pk' + (ready ? ' ready' : '')} style={{ background: `linear-gradient(${art.sky}, ${art.mist} 70%)`, ...style }} aria-hidden>
    <img src={art.src} alt="" decoding="async" draggable={false} onLoad={() => setReady(true)} ref={i => { if (i?.complete && i.naturalWidth && !ready) setReady(true); }} />
    <svg viewBox={`0 0 ${PW} ${PH}`} className={art.dark ? 'dark' : ''}>
      <path d={'M' + art.way.map(p => p.join(',')).join('L')} className="pk-dots" strokeWidth={2.6 * z} strokeDasharray={`0 ${7.5 * z}`} />
      <path ref={edge} className="pk-edge" strokeWidth={7.5 * z} /><path ref={line} className="pk-line" strokeWidth={4.4 * z} />
      <circle cx={art.way[0][0]} cy={art.way[0][1]} r={3.6 * z} fill="#fff" />
      {flag && <g transform={`translate(${top[0]} ${top[1]}) scale(${z})`}><path d="M0,1V-19" className="pk-pole" /><path d="M1,-19L14,-14.5L1,-10Z" fill="#ff7a1f" /></g>}
      {old && <g transform={`translate(${old.at[0]} ${old.at[1]})`}><circle r="6" fill="#fff" stroke="#8a93ad" strokeWidth="2.5" /><text x={old.side * 14} y="4.8" textAnchor={old.side > 0 ? 'start' : 'end'}>30 days ago{old.below ? ' ↓' : ''}</text></g>}
      <g ref={you} display={flag ? undefined : 'none'}><ellipse rx="9" ry="2" cx="1" cy=".4" fill="#1d2647" opacity=".3" /><g ref={me} transform="scale(1.15)">{ME}</g></g>
    </svg>
  </div>;
}
