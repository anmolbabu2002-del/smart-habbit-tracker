// A peak reached: the biggest show in the app, in beats. The only time Noto is on the mountain.
//   1. The mountain comes closer while your line grows the last part, to the very top.
//   2. The flag lands, Noto is there, light and confetti, and the name comes word by word.
//   3. One line: how far you've come.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { burst, centerOf, rain, type Party } from '../lib/celebrate';
import { PEAKS } from '../lib/climb';
import { getState } from '../lib/store';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import { REST } from '../lib/noto/face';
import { NotoArt } from '../components/NotoArt';
import { PH, PW, PeakArt, artOf, lightOf } from './Peak';
import { Height } from './Height';
import { meters, monthAgo } from './useClimb';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const JOY = { ...REST, blush: 0, armL: 60, armR: 155, eyeOpen: 0, eyeHappy: 1, mouthOpen: 0.75, mouthSmile: 1, mouthWide: 1.15, tongue: 0.6 };

export function Summit({ p, onDone }: { p: Extract<Party, { kind: 'summit' }>; onDone: () => void }) {
  const i = Math.max(0, PEAKS.findIndex(x => x.m === p.m)), peak = PEAKS[i], base = PEAKS[i - 1]?.m ?? 0, art = artOf(peak), mist = lightOf(peak, 1).mist, top = art.way.at(-1)!;
  const [beat, setBeat] = useState(0), flag = useRef<HTMLDivElement>(null), timers = useRef<number[]>([]);
  const [up] = useState(() => { const a = monthAgo(getState()); return a == null ? 0 : peak.m - a; });
  const [at] = useState(() => { const w = innerWidth, h = innerHeight, k = Math.max(w / PW, h / PH) * 1.5, x = w / 2, y = Math.max(150, h * 0.36), keep = (v: number, min: number) => Math.min(0, Math.max(min, v)); return { k, x: keep(x - top[0] * k, w - PW * k), y: Math.min(0, y - top[1] * k) }; }); // the peak in the middle
  const px = at.x + top[0] * at.k, py = at.y + top[1] * at.k;

  const plant = () => { // the moment itself
    if (timers.current[0] === -1) return; timers.current.forEach(clearTimeout); timers.current = [-1]; setBeat(b => Math.max(b, 2)); haptic.party(); const o = centerOf(flag.current);
    burst({ ...o, count: 90, power: 1.5, shapes: ['rect', 'star', 'circle'] }); rain(2200); timers.current.push(window.setTimeout(() => { burst({ x: innerWidth * 0.14, y: innerHeight * 0.42, count: 40, power: 1.1 }); haptic.medium(); }, 420), window.setTimeout(() => burst({ x: innerWidth * 0.86, y: innerHeight * 0.4, count: 40, power: 1.1 }), 640), window.setTimeout(() => setBeat(3), 1250), window.setTimeout(() => setBeat(4), 1900));
  };
  useEffect(() => {
    if (calm()) { setBeat(4); play('summit'); return; }
    const T = timers.current = [] as number[], later = (ms: number, f: () => void) => T.push(window.setTimeout(f, ms));
    later(60, () => setBeat(1)); later(300, () => play('float'));
    later(1550, () => play('summit')); // its chord lands with the flag
    later(2340, plant);
    return () => T.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const show = beat >= 2;
  return <div className={'smt b' + beat + (art.dark ? ' dark' : '')} style={{ background: mist, ['--mist' as string]: mist }} onClick={() => { if (beat < 2) { play('summit'); plant(); } }}>
    <div className="smt-near" style={{ transformOrigin: `${px}px ${py}px` }}><PeakArt peak={peak} base={base} m={beat >= 1 ? peak.m : base + (peak.m - base) * 0.45} z={0.8} you={false} ms={show ? 200 : 2250} style={{ left: at.x, top: at.y, width: PW * at.k, height: PH * at.k }} /></div>
    <div className="smt-glow" style={{ left: px, top: py - 130 }} />
    <div className="smt-top" style={{ left: px, top: py }}>
      <div ref={flag} className="smt-flag"><svg viewBox="-6 -100 80 106" width="80" height="106"><path d="M0,4V-88" stroke="#33415f" strokeWidth="4.5" strokeLinecap="round" /><path className="cloth" d="M2,-88Q22,-98 40,-88T66,-86L58,-70L66,-55Q48,-64 32,-56T2,-56Z" fill="#ff7a1f" /></svg></div>
      <div className="smt-noto"><div><NotoArt f={JOY} size={96} /></div></div>
    </div>
    <div className="smt-fog" />
    <div className="smt-text">
      <h1 aria-label={peak.name}>{peak.name.split(' ').map((w, k) => <motion.span key={k} initial={false} animate={show ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 1.6, y: 14 }} transition={show ? { type: 'spring', stiffness: 380, damping: 22, delay: 0.1 + k * 0.11 } : { duration: 0 }}>{w}</motion.span>)}</h1>
      <motion.b className="smt-m" initial={false} animate={show ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.7 }} transition={{ type: 'spring', stiffness: 300, damping: 20, delay: show ? 0.35 : 0 }}><Height to={show ? peak.m : Math.max(0, peak.m - 50)} ms={900} /> m{peak.note ? ` ${peak.note}` : ''}</motion.b>
      <motion.p initial={false} animate={beat >= 3 ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}>{up > 0 ? `${meters(up)} higher than 30 days ago.` : 'You climbed it, one day at a time.'}</motion.p>
      <motion.button type="button" className="btn big block" initial={false} animate={beat >= 4 ? { opacity: 1, y: 0 } : { opacity: 0, y: 26 }} style={{ pointerEvents: beat >= 4 ? 'auto' : 'none' }} onClick={e => { e.stopPropagation(); play('tap'); onDone(); }}>Keep climbing</motion.button>
    </div>
  </div>;
}
