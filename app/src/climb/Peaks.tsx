// What you've climbed. Peaks: every mountain you stood on, as a picture with the day you got there (from the card on
// the Climb tab). LookDown: this mountain in one picture, from its foot to where you are (the small button above the card).
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { Sheet } from '../components/Sheet';
import { daysBetween, parseYmd, today } from '../lib/dates';
import type { Conquered, Peak } from '../lib/climb';
import { PH, PW, WholeArt, artOf, farUp, pathTo } from './Peak';
import { meters } from './useClimb';

/** "4 Mar", with the year once it's long ago */
export const onDay = (d: string) => parseYmd(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(daysBetween(d, today()) < 300 ? {} : { year: 'numeric' }) });

export function PeaksSheet({ peaks, open, onClose }: { peaks: Conquered[]; open: boolean; onClose: () => void }) {
  return createPortal(<Sheet open={open} onClose={onClose} title="Your peaks" className="peaks-sheet">
    <ul className="peaks">{peaks.map(({ peak, day }) => <li key={peak.m}>
      <Small peak={peak} />
      <b>{peak.name}</b><span>{meters(peak.m)} · {onDay(day)}</span>
    </li>)}</ul>
  </Sheet>, document.body); // (over the tab bar: the tab itself lies under it)
}

/** The mountain with your whole way up it, small */
function Small({ peak }: { peak: Peak }) {
  const art = artOf(peak), d = useMemo(() => pathTo(art.way, 1).d, [art.way]), [x, y] = art.way.at(-1)!;
  const xs = art.way.map(p => p[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2, from = Math.min(PW - 320, Math.max(0, mid - 160)); // all of the line in the picture
  return <svg viewBox={`${from} 262 320 380`} preserveAspectRatio="xMidYMid slice" style={{ background: `linear-gradient(${art.sky}, ${art.mist})` }} aria-hidden>
    <image href={art.src} width={PW} height={PH} />
    <path d={d} className="peaks-shade" transform={`translate(${-art.sun * 2} 2)`} /><path d={d} className="peaks-line" />
    <Flag x={x} y={y} k={1.7} dark={art.dark} />
  </svg>;
}

const Flag = ({ x, y, k, dark }: { x: number; y: number; k: number; dark: boolean }) => <g transform={`translate(${x} ${y + 1}) scale(${k})`}><path d="M0,1V-19" stroke={dark ? '#fff' : '#33415f'} strokeWidth="2" strokeLinecap="round" /><path d="M1,-19L14,-14.5L1,-10Z" style={{ fill: '#ff7a1f' }} /></g>;

/** Looking down: the whole mountain, and your line on it from the foot up to you */
export function LookDown({ peak, base, m, w, foot }: { peak: Peak; base: number; m: number; w: number; foot: number }) {
  const art = artOf(peak), u = farUp(m, base, peak.m), [to, setTo] = useState(base), ms = 500 + 1100 * u, there = to === m;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => { const x = setTimeout(() => setTo(m), calm ? 0 : 520); return () => clearTimeout(x); }, [m, calm]);
  const k = Math.max(w / PW, foot / 668), [x, y] = pathTo(art.way, u).at, left = x > 215, rest = useMemo(() => pathTo(art.way, u).rest, [art.way, u]);
  return <motion.div className="climb-low" initial={{ opacity: 0, y: calm ? 0 : 90 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: calm ? 0 : 90 }} transition={{ duration: calm ? 0 : 0.5, ease: [0.25, 0.7, 0.3, 1] }} style={{ background: art.mist }}>
    <WholeArt peak={peak} base={base} m={to} ms={ms} z={1.15} style={{ left: (w - PW * k) / 2, top: foot - 668 * k, width: PW * k, height: PH * k } as CSSProperties}>
      <path d={rest} className="pk-dots" strokeWidth="2.3" strokeDasharray="0 8" />
      <Flag x={art.way.at(-1)![0]} y={art.way.at(-1)![1]} k={1.1} dark={art.dark} />
      <g className="low-you" style={{ opacity: there ? 1 : 0, transitionDelay: `${there ? ms : 0}ms` }} transform={`translate(${x} ${y})`}><circle r="6.5" fill="#fff" /><circle r="3.8" fill="#ff7a1f" /><text x={left ? -13 : 13} y="5" textAnchor={left ? 'end' : 'start'}>You</text></g>
    </WholeArt>
  </motion.div>;
}
