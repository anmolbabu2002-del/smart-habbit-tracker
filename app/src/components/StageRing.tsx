// The ring around a habit's icon on Today, and the crown it earns (rules: lib/crown.ts). The arc fills by
// a seventh with every tick; before the tick, a paler piece shows what today will add. Closing rings makes
// the whole badge grow: a crown, a stronger ring, a tile in full colour, a second colour, and gold after a
// year. Flat and quiet at rest, so the tick button is the one thing in the row that stands up. Only when a
// piece is earned does the crown show itself in full, lit and jewelled, for a few seconds.
import { useEffect, useRef, useState, useId, type ReactNode } from 'react';
import { ROUND, crownKit, pieces, roundOf } from '../lib/crown';
import type { Habit } from '../lib/types';

const BOX = 54, IN = 2, R = 16;
const X0 = IN, Y0 = IN, X1 = BOX - IN, Y1 = BOX - IN, CX = BOX / 2;
const PATH = `M${CX} ${Y0}H${X1 - R}A${R} ${R} 0 0 1 ${X1} ${Y0 + R}V${Y1 - R}A${R} ${R} 0 0 1 ${X1 - R} ${Y1}H${X0 + R}A${R} ${R} 0 0 1 ${X0} ${Y1 - R}V${Y0 + R}A${R} ${R} 0 0 1 ${X0 + R} ${Y0}Z`;

// the colour each habit colour runs into later on
export const SECOND: Record<string, string> = { red: '#ff9d3c', orange: '#ffc43a', yellow: '#ff9a57', mint: '#35bdf2', blue: '#8579ff', purple: '#ff74b8' };
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const dash = (from: number, len: number) => ({ pathLength: 100, strokeDasharray: `${len * 100} 200`, strokeDashoffset: -from * 100 });

export function StageRing({ votes, color, done = false, off = false, children }: { votes: number; color: Habit['color']; done?: boolean; off?: boolean; children: (solid: boolean) => ReactNode }) {
  const id = useId().replace(/:/g, '');
  const target = roundOf(votes, done);
  const [shown, setShown] = useState({ votes, p: target }); // the crown so far, and how full the arc is
  const [burst, setBurst] = useState(0); // the ring just closed
  const [fresh, setFresh] = useState(false); // ...and the crown got a new piece
  const now = useRef(shown); now.current = shown;
  const last = useRef(votes);
  const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);

  useEffect(() => {
    const before = last.current;
    last.current = votes;
    const go = ++run.current, up = votes > before, p1 = target;
    if (still() || before === votes) { setShown({ votes, p: p1 }); return; } // a new day, or no movement wanted
    const p0 = up && now.current.p >= 1 ? 0 : now.current.p, start = performance.now();
    if (!up) { setFresh(false); setBurst(0); }
    const step = (t: number) => {
      if (go !== run.current) return;
      const k = Math.max(0, Math.min(1, (t - start) / 750));
      if (k < 1) { setShown(s => ({ votes: up ? s.votes : votes, p: p0 + (p1 - p0) * ease(k) })); requestAnimationFrame(step); return; }
      setShown({ votes, p: p1 });
      if (up && p1 >= 1) { setBurst(b => b + 1); setFresh(pieces(votes) > pieces(before)); }
    };
    requestAnimationFrame(step);
  }, [votes, target]);

  const { p } = shown, kit = crownKit(shown.votes), solid = kit.tile >= 2;
  const next = !done && !off && p < 1, arc = p < 1 ? dash(0, p) : {};
  return (
    <span className={'sr' + (kit.crown ? ' crowned' : '') + ` tile-${kit.tile}` + (kit.blend ? ' blend' : '') + (kit.goldRing ? ' gold-ring' : '') + (solid ? ' solid' : '') + (burst ? ' up' : '')} style={{ ['--h2' as string]: SECOND[color] || 'var(--hc)', ['--rw' as string]: kit.ring }}>
      {children(solid && !kit.gold)}
      <svg className="sr-svg" viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden="true">
        <defs>
          <linearGradient id={`${id}a`} x1="0" y1="0" x2=".9" y2="1"><stop offset=".2" className="t-m" /><stop offset="1" className="t-e" /></linearGradient>
        </defs>
        <path className="sr-track" d={PATH} />
        {next && <path className="sr-next" d={PATH} {...dash(p, 1 / ROUND)} />}
        {p > 0.002 && <path className="sr-arc" d={PATH} stroke={kit.blend && !kit.goldRing ? `url(#${id}a)` : 'var(--rc)'} {...arc} />}
        {burst > 0 && <path key={burst} className="sr-burst" d={PATH} />}
        {kit.crown && <Crown key={fresh ? `n${burst}` : 'c'} kit={kit} id={id} fresh={fresh} onRest={() => setFresh(false)} />}
      </svg>
    </span>
  );
}

type Pt = [number, number];

/** Drawn round its own foot (0,0), then set down on the ring's top edge */
function Crown({ kit: K, id, fresh, onRest }: { kit: ReturnType<typeof crownKit>; id: string; fresh: boolean; onRest: () => void }) {
  useEffect(() => { if (!fresh) return; const t = setTimeout(onRest, 4400); return () => clearTimeout(t); }, [fresh]); // eslint-disable-line react-hooks/exhaustive-deps
  const { h, side } = K, w = K.five ? 9.6 : 8.3, W = K.five ? 11.6 : 10;
  const tips: Pt[] = K.five ? [[-W, -side], [-6.1, -h * 0.9], [0, -h], [6.1, -h * 0.9], [W, -side]] : [[-W, -side], [0, -h], [W, -side]];
  const dips: Pt[] = (K.five ? [[-7.9, 0.42], [-3, 0.5], [3, 0.5], [7.9, 0.42]] : [[-4.9, 0.42], [4.9, 0.42]]).map(([x, k]) => [x, -side * k]);
  let d = `M${-w} 0L${tips[0][0]} ${tips[0][1]}`;
  dips.forEach(([vx, vy], i) => {
    const [px, py] = tips[i], [x, y] = tips[i + 1];
    d += `Q${(px + vx) / 2 + (vx - px) * 0.12} ${vy + (py - vy) * 0.28} ${vx} ${vy}Q${(x + vx) / 2 - (x - vx) * 0.12} ${vy + (y - vy) * 0.28} ${x} ${y}`;
  });
  d += `L${w} 0Q0 2.5 ${-w} 0Z`;
  const pearls = K.pearls === 1 ? [tips[1]] : K.pearls === 3 ? (K.five ? [tips[0], tips[2], tips[4]] : tips) : K.pearls === 5 ? tips : [];
  const stones: [number, number, number][] = K.stones === 3 ? [[0, 1.65, 1.05], [-5.4, 1.1, 0.8], [5.4, 1.1, 0.8]] : K.stones ? [[0, 1.65, 1.05]] : [];
  const url = (n: string) => `url(#${id}${n})`;
  return (
    <g className={K.goldCrown ? 'sr-au' : 'sr-hc'} transform={`translate(${CX} ${-2.1 - (K.band && fresh ? 1.4 : 0)}) scale(${K.scale})`}>
      <g className={'sr-flat' + (fresh ? ' wait' : '')}>
        <path className="sr-gap" d={d} />
        <path d={d} />
        {K.tips && tips.map(([x, y]) => <circle key={x} cx={x} cy={y - 0.5} r={x ? 1.25 : 1.5} />)}
        {K.band && <path className="sr-band" d={`M${-w + 0.6} -2.1Q0 .3 ${w - 0.6} -2.1`} />}
      </g>
      {fresh && <><defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2=".25" y2="1"><stop offset="0" className="t-l" /><stop offset=".55" className="t-m" /><stop offset="1" className="t-d" /></linearGradient>
        <linearGradient id={`${id}b`}><stop offset="0" className="t-l" /><stop offset=".3" className="t-h" /><stop offset=".6" className="t-m" /><stop offset="1" className="t-d" /></linearGradient>
        <radialGradient id={`${id}p`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#fff" /><stop offset=".6" className="t-p" /><stop offset="1" className="t-h" /></radialGradient>
      </defs>
      <g className="sr-crown new">
        <path className="sr-side" d={d} transform="translate(.3 1.7)" />
        <path d={d} fill={url('f')} stroke={url('f')} strokeWidth=".9" />
        {tips.map(([x, y], i) => { // the shaded half of each point
          const [vx, vy] = dips[i] || [w, 0], foot = x * (w / W) * 0.86;
          return <path key={i} className="sr-shade" d={`M${x} ${y}L${vx} ${vy}L${i < dips.length ? vx : w} .6L${foot} .9Z`} />;
        })}
        <path className="sr-shine" d={`M-.5 ${-h + 1.9}Q-1.5 ${-h * 0.56} -3 ${-side * 0.36}`} />
        {K.band && <path d={`M${-w - 0.15} -.6Q0 2 ${w + 0.15} -.6L${w - 0.05} 1.5Q0 4.2 ${-w + 0.05} 1.5Z`} fill={url('b')} stroke={url('b')} strokeWidth=".7" />}
        {stones.map(([x, y, z]) => <path key={x} className={'sr-stone' + (K.goldCrown ? ' lit' : '')} d="M0-1.7L1.45 0L0 1.7L-1.45 0Z" transform={`translate(${x} ${y}) scale(${z})`} />)}
        {stones.map(([x, y, z]) => <path key={x} className="sr-cut" d="M0-1.7L1.45 0L0 1.7Z" transform={`translate(${x} ${y}) scale(${z})`} />)}
        {pearls.map(([x, y]) => <circle key={x} className="sr-pearl" cx={x} cy={y - 0.7} r={x ? 1.55 : 1.9} fill={url('p')} />)}
      </g></>}
    </g>
  );
}
