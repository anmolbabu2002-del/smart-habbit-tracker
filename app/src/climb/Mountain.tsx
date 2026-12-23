// The whole mountain: every world and place from the valley to the edge of space, you on it, and you
// 30 days ago. What's reached is in full colour; what's ahead waits in the haze.
import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { Check, X } from '@phosphor-icons/react';
import { PEAKS, WORLDS, gearAt, heightOf } from '../lib/climb';
import { addDays, today } from '../lib/dates';
import { play } from '../lib/sound';
import { onBack } from '../lib/back';
import { REST } from '../lib/noto/face';
import { NotoArt } from '../components/NotoArt';
import type { State } from '../lib/types';
import { LOOKS } from './look';
import { landmark } from './landmarks';
import { mix } from './draw';
import { meters, thirtyDays } from './useClimb';

const STEP = 172, FOOT = 210, HEAD = 230;
export function Mountain({ s, m, onClose }: { s: State; m: number; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), H = FOOT + PEAKS.length * STEP + HEAD, ghost = thirtyDays(s) != null ? heightOf(s, addDays(today(), -30)) : null;
  const stops = [{ m: 0 }, ...PEAKS], PX = (i: number) => i === 0 ? 195 : i % 2 ? 128 : 262, Y = (i: number) => H - FOOT - i * STEP;
  /** Where a height is on the path */
  const spot = (v: number): [number, number] => { let i = stops.findIndex(p => p.m > v); if (i < 0) i = stops.length - 1; const a = i - 1, t = Math.min(1, (v - stops[a].m) / (stops[i].m - stops[a].m)), e = t * t * (3 - 2 * t); return [PX(a) + (PX(i) - PX(a)) * e, Y(a) + (Y(i) - Y(a)) * t]; };
  const path = (to: number) => { let d = ''; for (let k = 0; k <= stops.length * 24; k++) { const i = Math.min(stops.length - 2, Math.floor(k / 24)), v = Math.min(stops[i].m + (stops[i + 1].m - stops[i].m) * Math.min(1, k / 24 - i), to), p = spot(v); d += (k ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); if (v >= to) break; } return d; };
  const [nx, ny] = spot(m), g = ghost != null && m - ghost > 0 ? spot(ghost) : null, near = g && Math.abs(g[1] - ny) < 74;
  // the sky runs through every world; the mountain is lit from the left and gets its colours from them
  const bands = useMemo(() => { const at = (v: number) => { const p = spot(v); return p[1] / H * 100; }, sky: string[] = [], a: string[] = [], b: string[] = []; for (const w of [...WORLDS].reverse()) { const L = LOOKS[w.id], y = at(w.from), up = WORLDS[WORLDS.indexOf(w) + 1], y1 = up ? at(up.from) : 0; sky.push(`${L.sky[0]} ${y1 + 2}%`, `${L.sky[1]} ${y - 2}%`); a.push(`<stop offset="${(y + y1) / 2}%" stop-color="${mix(L.rock, L.sky[1], 0.25)}"/>`); b.push(`<stop offset="${(y + y1) / 2}%" stop-color="${mix(L.shade, L.rock, 0.3)}"/>`); } return { sky: `linear-gradient(180deg,${sky.join(',')})`, a: a.join(''), b: b.join('') }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const rock = useMemo(() => { const h = (k: number, z: number) => { const v = Math.sin(k * 127.1 + z * 311.7) * 43758.5453; return v - Math.floor(v); }, top = 120, W = (y: number) => 34 + (y - top) / (H - top) * 190, n = Math.ceil((H - top) / 132), L: number[][] = [[195, top]], C: number[][] = [[195, top]], R: number[][] = [[195, top]]; for (let i = 1; i <= n; i++) { const y = top + i * 132, w = W(y) * (i < 3 ? i / 3 : 1); L.push([195 - w + (h(i, 1) - 0.5) * 40, y]); C.push([195 + (h(i, 2) - 0.35) * w * 0.5, y + (h(i, 4) - 0.5) * 60]); R.push([195 + w + (h(i, 3) - 0.5) * 40, y]); } const p = (q: number[][]) => 'M' + q.map(v => v.map(z => z.toFixed(0)).join(',')).join('L') + 'Z'; let f = ''; for (let i = 0; i < n; i++) { f += `<path d="${p([L[i], C[i], L[i + 1]])}" fill="#fff" opacity="${(0.04 + h(i, 5) * 0.1).toFixed(2)}"/><path d="${p([C[i], R[i], R[i + 1]])}" fill="#1b1b55" opacity="${(0.02 + h(i, 6) * 0.05).toFixed(2)}"/><path d="${p([C[i], C[i + 1], L[i + 1]])}" fill="#1b1b55" opacity="${(h(i, 7) * 0.03).toFixed(2)}"/>`; } return { l: p([...L, ...[...C].reverse()]), r: p([...C, ...[...R].reverse()]), f }; }, [H]);
  useEffect(() => { const b = box.current!; b.scrollTop = ny * (b.clientWidth / 390) - b.clientHeight * 0.56; return onBack(() => { onClose(); return true; }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return createPortal(<motion.div className="mtn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} role="dialog" aria-label="The whole mountain">
    <div className="mtn-scroll" ref={box}>
      <div className="mtn-in" style={{ aspectRatio: `390 / ${H}`, background: bands.sky }}>
        <svg viewBox={`0 0 390 ${H}`} className="mtn-svg">
          <defs><linearGradient id="mt-a" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox" dangerouslySetInnerHTML={{ __html: bands.a }} /><linearGradient id="mt-b" x1="0" x2="0" y1="0" y2="1" dangerouslySetInnerHTML={{ __html: bands.b }} /></defs>
          {Array.from({ length: 46 }, (_, i) => <circle key={i} cx={(i * 97) % 390} cy={(i * 131) % (Y(12))} r={i % 5 ? 1.2 : 2} fill="#fff" opacity={0.35 + (i % 4) * 0.15} />)}
          <path d={rock.l} fill="url(#mt-a)" /><path d={rock.r} fill="url(#mt-b)" /><g dangerouslySetInnerHTML={{ __html: rock.f }} />
          <path d={path(PEAKS.at(-1)!.m)} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray=".1 13" opacity=".75" />
          <path d={path(m)} fill="none" stroke="rgba(40,30,90,.3)" strokeWidth="10" strokeLinecap="round" transform="translate(2 4)" />
          <motion.path d={path(m)} fill="none" stroke="#ff8a34" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0.7 }} animate={{ pathLength: 1 }} transition={{ duration: 1, ease: 'easeOut' }} />
          <path d={path(m)} fill="none" stroke="#ffd45e" strokeWidth="3" strokeLinecap="round" opacity=".9" />
        </svg>
        {PEAKS.map((p, k) => { const i = k + 1, on = p.m <= m, left = PX(i) < 195, L = LOOKS[[...WORLDS].reverse().find(w => p.m >= w.from)!.id], x = PX(i);
          return <div key={p.m} className={'mtn-peak' + (on ? ' on' : '') + (left ? ' l' : ' r') + (L.dark ? ' dark' : '')} style={{ left: `${x / 3.9}%`, top: `${Y(i) / H * 100}%` }}>
            <svg viewBox="0 0 240 240" style={on ? undefined : { filter: 'grayscale(.85) brightness(1.12)', opacity: 0.5 }} dangerouslySetInnerHTML={{ __html: landmark(p.m).svg }} />
            <span><b>{p.name}</b><small>{on && <i><Check size={10} weight="bold" /></i>}{meters(p.m)}</small></span></div>; })}
        {g && !near && <div className="mtn-you ghost" style={{ left: `${g[0] / 3.9}%`, top: `${g[1] / H * 100}%` }}><NotoArt f={{ ...REST, blush: 0 }} size={50} kit={gearAt(ghost!)} /><span>You, 30 days ago</span></div>}
        <div className="mtn-you" style={{ left: `${nx / 3.9}%`, top: `${ny / H * 100}%` }}><NotoArt f={{ ...REST, blush: 0, gazeY: -0.6 }} size={66} kit={gearAt(m)} /><span>You, {meters(m)}</span></div>
        <div className="mtn-foot" style={{ background: `linear-gradient(180deg, transparent, ${mix(LOOKS.valley.top, '#2f8f5a', 0.3)} 45%)` }} />
      </div>
    </div>
    <button type="button" className="mtn-close" aria-label="Close" onClick={() => { play('tap'); onClose(); }}><X size={22} weight="bold" /></button>
  </motion.div>, document.body);
}
