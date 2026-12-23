// A place reached: the biggest show in the app, in beats.
//   1. The place rises out of the clouds, Noto comes bounding up it.
//   2. He plants the flag: a thud, light, confetti, and the name lands word by word.
//   3. How far you've come, and what opens above: a new world slides in behind.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { burst, centerOf, rain, type Party } from '../lib/celebrate';
import { PEAKS, WORLDS, gearAt, worldAt } from '../lib/climb';
import { getState } from '../lib/store';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import { REST } from '../lib/noto/face';
import { NotoArt } from '../components/NotoArt';
import { LOOKS } from './look';
import { farArt } from './far';
import { landmark } from './landmarks';
import { mix } from './draw';
import { meters, thirtyDays } from './useClimb';
import { Height } from './CampNight';

const GEAR = ['', 'a woolly hat', 'a backpack', 'goggles', 'a gold hat'];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const FACE = { up: { armL: 150, armR: 150, eyeOpen: 0, eyeHappy: 1, mouthOpen: 0.4, mouthSmile: 1 }, yes: { armL: 60, armR: 155, eyeOpen: 0, eyeHappy: 1, mouthOpen: 0.75, mouthSmile: 1, mouthWide: 1.15, tongue: 0.6 } };

export function Summit({ p, onDone }: { p: Extract<Party, { kind: 'summit' }>; onDone: () => void }) {
  const peak = PEAKS.find(x => x.m === p.m)!, at = p.world !== undefined && p.world > 0 ? p.world - 1 : worldAt(p.m), look = LOOKS[WORLDS[at].id], art = useMemo(() => landmark(p.m), [p.m]);
  const [beat, setBeat] = useState(0), [page, setPage] = useState(0), hero = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null), flag = useRef<HTMLDivElement>(null), timers = useRef<number[]>([]);
  const [up] = useState(() => thirtyDays(getState())), kit = gearAt(p.m), newGear = gearAt(p.m - 1) < kit, [tx, ty] = art.top;
  const Q = 330 / 240; // the picture is 330 wide

  const plant = () => { // the moment itself
    if (timers.current[0] === -1) return; timers.current.forEach(clearTimeout); timers.current = [-1]; setBeat(b => Math.max(b, 2)); haptic.party(); const o = centerOf(flag.current);
    burst({ ...o, count: 90, power: 1.5, shapes: ['rect', 'star', 'circle'] }); rain(2200); timers.current.push(window.setTimeout(() => { burst({ x: innerWidth * 0.14, y: innerHeight * 0.42, count: 40, power: 1.1 }); haptic.medium(); }, 420), window.setTimeout(() => burst({ x: innerWidth * 0.86, y: innerHeight * 0.4, count: 40, power: 1.1 }), 640), window.setTimeout(() => setBeat(3), 1250), window.setTimeout(() => setBeat(4), 1900));
  };
  useEffect(() => {
    if (calm()) { setBeat(4); play('summit'); return; }
    const T = timers.current = [] as number[], later = (ms: number, f: () => void) => T.push(window.setTimeout(f, ms));
    later(60, () => setBeat(1)); later(500, () => play('float'));
    // three bounds up the side, then one high one onto the top
    const side = [[-128, 168], [-74, 116], [-104 * 0.42, 56], [0, 0]], el = hero.current!, pos = (q: number[]) => `translate(${q[0]}px,${q[1]}px)`;
    later(700, () => { let k = 0; const hop = () => { const a = side[k], b = side[k + 1], big = k === 2, ms = big ? 620 : 380, H = big ? 96 : 44, fr = Array.from({ length: 15 }, (_, i) => { const u = i / 14; return { transform: pos([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 4 * u * (1 - u) * H]) }; }); el.style.opacity = '1';
      el.animate(fr, { duration: ms, fill: 'forwards', easing: 'cubic-bezier(.4,.1,.6,.95)' }); body.current?.animate(big ? [{ transform: 'scale(.9,1.14)' }, { transform: 'rotate(180deg)', offset: 0.5 }, { transform: 'rotate(360deg)' }] : [{ transform: 'scale(.93,1.12)' }, { transform: 'none' }], { duration: ms, easing: 'ease-out' });
      if (big) later(ms - 1090 < 0 ? 0 : ms - 1090, () => {}); play(big ? 'spring' : 'step', k * 2);
      later(ms, () => { k++; body.current?.animate([{ transform: 'scale(1.2,.76)' }, { transform: 'scale(.94,1.08)', offset: 0.45 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }); if (k < 3) later(90, hop); else { play('ground'); } }); }; hop(); });
    later(1750, () => play('summit')); // its chord lands with the flag
    later(2540, plant);
    return () => T.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const next = p.world !== undefined ? WORLDS[p.world] : null, L2 = next && LOOKS[next.id], G = (c: string[]) => `linear-gradient(180deg,${c.join(',')})`, dark = page ? !!L2?.dark : !!look.dark;
  const words = peak.name.split(' ');
  return <div className={'smt b' + beat + (dark ? ' dark' : '') + (page ? ' next' : '')} onClick={() => { if (beat < 2) { hero.current?.getAnimations().forEach(a => a.cancel()); if (hero.current) { hero.current.style.opacity = '1'; hero.current.style.transform = 'none'; } plant(); } }}>
    <div className="smt-bg" style={{ background: G(look.sky) }}><div className="smt-far" dangerouslySetInnerHTML={{ __html: useMemo(() => farArt(WORLDS[at].id, look), [at, look]) }} /></div>
    <div className="smt-glow" />
    {L2 && next && <div className="smt-bg new" style={{ background: G(L2.sky) }}>{page > 0 && <div className="smt-far" dangerouslySetInnerHTML={{ __html: farArt(next.id, L2) }} />}{page > 0 && next.id === 'aurora' && <div className="cl-aurora"><i /><i /></div>}</div>}
    <div className="smt-stage">
      <div className="smt-place"><svg viewBox="0 0 240 240" width="330" height="330" dangerouslySetInnerHTML={{ __html: art.svg }} />
        <div className="smt-top" style={{ left: tx * Q, top: ty * Q }}>
          <div ref={flag} className="smt-flag"><svg viewBox="-6 -84 70 90" width="86" height="110"><path d="M0,0V-78" stroke="#5a4636" strokeWidth="5" strokeLinecap="round" /><path d="M-1,-2V-77" stroke="#a5826a" strokeWidth="1.6" strokeLinecap="round" /><circle cy="-80" r="4.4" fill="#ffd45e" /><g className="cloth"><path d="M2,-76Q18,-86 32,-76T60,-77L52,-61L60,-45Q46,-37 32,-46T2,-45Z" fill="#ff8a34" /><path d="M32,-76Q46,-68 60,-77L52,-61L60,-45Q46,-37 32,-46Z" fill="#e2631c" /><path d="M17,-62l6,7 13,-14" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g></svg></div>
          <div ref={hero} className="smt-hero"><div ref={body}><NotoArt f={{ ...REST, blush: 0, ...(beat >= 2 ? FACE.yes : FACE.up) }} size={96} kit={beat >= 2 ? kit : gearAt(p.m - 1)} /></div></div>
        </div>
      </div>
      <div className="smt-sea">{[[-30, 26, 1.5], [330, 30, 1.45], [90, 58, 1.7], [250, 66, 1.6]].map(([x, y, z], i) => <svg key={i} viewBox="-70 -45 140 70" style={{ left: x, top: y, width: 140 * z, marginLeft: -70 * z }}><path d="M-62,14Q-66,-8-44,-9Q-38,-30-14,-25Q2,-42 24,-25Q46,-28 48,-9Q68,-8 62,14Q0,28-62,14Z" fill={mix(look.cloud, '#ffffff', 0.5)} /><path d="M-62,14Q-50,2-34,6Q-22,-6-4,4Q14,-4 28,5Q50,-1 62,14Q0,28-62,14Z" fill={mix(look.cloud, look.far, 0.3)} /></svg>)}</div>
    </div>
    <div className="smt-text">
      <AnimatePresence mode="wait">{page === 0 ? <motion.div key="a" exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.2 }}>
        <h1 aria-label={peak.name}>{words.map((w, i) => <motion.span key={i} initial={false} animate={beat >= 2 ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 2, y: 18 }} transition={beat >= 2 ? { type: 'spring', stiffness: 420, damping: 17, delay: 0.1 + i * 0.11 } : { duration: 0 }}>{w}</motion.span>)}</h1>
        <motion.b className="smt-m" initial={false} animate={beat >= 2 ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.5 }} transition={{ type: 'spring', stiffness: 300, damping: 16, delay: beat >= 2 ? 0.35 : 0 }}><Height to={beat >= 2 ? p.m : Math.max(0, p.m - 50)} ms={900} /> m</motion.b>
        <motion.p initial={false} animate={beat >= 3 ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}>{newGear ? `Noto earned ${GEAR[kit]}.` : up && up > 0 ? `You’re ${meters(up)} higher than 30 days ago.` : peak.kind === 'place' ? 'You climbed that high, one day at a time.' : 'You climbed it, one day at a time.'}</motion.p>
      </motion.div> : <motion.div key="b" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, type: 'spring', stiffness: 240, damping: 22 }}>
        <small>A new world</small><h1><span>{next!.name}</span></h1><p>You climb here from tomorrow.</p>
      </motion.div>}</AnimatePresence>
      <motion.button type="button" className="btn big block cta" initial={false} animate={beat >= 4 ? { opacity: 1, y: 0 } : { opacity: 0, y: 26 }} style={{ pointerEvents: beat >= 4 ? 'auto' : 'none' }} onClick={e => { e.stopPropagation(); if (next && page === 0) { play('evolve'); haptic.medium(); setPage(1); window.setTimeout(() => { rain(900); haptic.success(); }, 1200); } else { play('tap'); onDone(); } }}>{next && page === 0 ? 'See what’s above' : 'Keep climbing'}</motion.button>
    </div>
  </div>;
}
