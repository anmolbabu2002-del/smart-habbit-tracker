// The growth ring around a habit's icon on Today: minimal, for people who want signal, not
// decoration. A thin arc in the habit's colour fills toward the plant's next garden stage (Seed 1,
// Sprout 3, Sapling 7, Young 21, Grown 50, Flourishing 100, Golden 365 votes), over the ring
// already earned. From Young the habit wears a small flat crown that matures with it: three
// points and tilted (Young), with pearls and a band (Grown), five points and a stone (Flourishing),
// then upright in gold on a gold ring (Golden). Nothing moves at rest; a vote glides the arc, and
// a new stage closes the ring with one quiet pulse while the new crown settles on.
import { useEffect, useRef, useState, useId, type ReactNode } from 'react';
import { stageOf } from '../lib/garden';

const BOX = 54, IN = 2, R = 16;
const X0 = IN, Y0 = IN, X1 = BOX - IN, Y1 = BOX - IN, CX = BOX / 2;
const PATH = `M${CX} ${Y0}H${X1 - R}A${R} ${R} 0 0 1 ${X1} ${Y0 + R}V${Y1 - R}A${R} ${R} 0 0 1 ${X1 - R} ${Y1}H${X0 + R}A${R} ${R} 0 0 1 ${X0} ${Y1 - R}V${Y0 + R}A${R} ${R} 0 0 1 ${X0 + R} ${Y0}Z`;

/** The point a fraction t of the way round the ring, clockwise from the top middle */
function pointAt(t: number): [number, number] {
  const side = BOX - 2 * IN - 2 * R, arc = (Math.PI * R) / 2;
  const segs: [number, (u: number) => [number, number]][] = [
    [side / 2, u => [CX + u, Y0]],
    [arc, u => { const a = -Math.PI / 2 + u / R; return [X1 - R + R * Math.cos(a), Y0 + R + R * Math.sin(a)]; }],
    [side, u => [X1, Y0 + R + u]],
    [arc, u => { const a = u / R; return [X1 - R + R * Math.cos(a), Y1 - R + R * Math.sin(a)]; }],
    [side, u => [X1 - R - u, Y1]],
    [arc, u => { const a = Math.PI / 2 + u / R; return [X0 + R + R * Math.cos(a), Y1 - R + R * Math.sin(a)]; }],
    [side, u => [X0, Y1 - R - u]],
    [arc, u => { const a = Math.PI + u / R; return [X0 + R + R * Math.cos(a), Y0 + R + R * Math.sin(a)]; }],
    [side / 2, u => [X0 + R + u, Y0]]
  ];
  let left = Math.max(0, Math.min(1, t)) * segs.reduce((n, s) => n + s[0], 0);
  for (const [len, at] of segs) { if (left <= len) return at(left); left -= len; }
  return [CX, Y0];
}

// crowns, base on the ring's top edge: [shape, scale, tilt, tips, band half-width, gems]
const C3 = 'M-4 0L-4.7-4.3L-2.1-2.1L0-5.4L2.1-2.1L4.7-4.3L4 0Z';
const C5 = 'M-5.8 0L-6.3-4.4L-4.4-2.4L-3-5.4L-1.5-2.6L0-6.6L1.5-2.6L3-5.4L4.4-2.4L6.3-4.4L5.8 0Z';
const T3: [number, number][] = [[-4.7, -4.3], [0, -5.4], [4.7, -4.3]];
const T5: [number, number][] = [[-6.3, -4.4], [-3, -5.4], [0, -6.6], [3, -5.4], [6.3, -4.4]];
const CROWNS = [
  { d: C3, k: 1.25, r: -12, tips: [] as [number, number][], band: 0, gems: [] as number[] },
  { d: C3, k: 1.4, r: -7, tips: T3, band: 4.1, gems: [] as number[] },
  { d: C5, k: 1.3, r: -3, tips: T5, band: 5.9, gems: [0] },
  { d: C5, k: 1.5, r: 0, tips: T5, band: 5.9, gems: [-3.3, 0, 3.3] }
];
const GEM = 'M0-1.5L1.15 0L0 1.5L-1.15 0Z';

const ease = (x: number) => 1 - Math.pow(1 - x, 3);
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function StageRing({ votes, children }: { votes: number; children: ReactNode }) {
  const id = useId().replace(/:/g, '');
  const target = stageOf(votes);
  const [shown, setShown] = useState({ i: target.index, p: target.progress });
  const [burst, setBurst] = useState(0);
  const now = useRef(shown); now.current = shown;
  const last = useRef(votes);
  const run = useRef(0);

  useEffect(() => {
    if (last.current === votes) return;
    last.current = votes;
    const go = ++run.current, t = stageOf(votes);
    const tween = (i: number, from: number, to: number, ms: number, then?: () => void) => {
      const start = performance.now();
      const step = (n: number) => {
        if (go !== run.current) return;
        const k = Math.min(1, (n - start) / ms);
        setShown({ i, p: from + (to - from) * ease(k) });
        if (k < 1) requestAnimationFrame(step); else then?.();
      };
      requestAnimationFrame(step);
    };
    const cur = now.current;
    if (still()) { setShown({ i: t.index, p: t.progress }); return; }
    if (t.index > cur.i) {
      // a new stage: close this ring, pulse, then start the next from the top
      tween(cur.i, cur.p, 1, 420, () => { setBurst(b => b + 1); setShown({ i: t.index, p: 0 }); setTimeout(() => tween(t.index, 0, t.progress, 520), 260); });
    } else if (t.index < cur.i) {
      tween(t.index, 1, t.progress, 420); // an undo back over a stage
    } else tween(t.index, cur.p, t.progress, 650);
  }, [votes]);

  const { i, p } = shown, gold = i >= 6;
  const [bx, by] = pointAt(p);
  const c = i >= 3 ? CROWNS[Math.min(3, i - 3)] : null;
  return (
    <span className={`sr s${i + 1}${burst ? ' up' : ''}`} key={burst ? `b${burst}` : undefined}>
      {children}
      <svg className="sr-svg" viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden="true">
        {gold && <defs>
          <linearGradient id={`${id}au`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f3d57a" /><stop offset="0.45" stopColor="#d9a21c" /><stop offset="0.7" stopColor="#f0cf6e" /><stop offset="1" stopColor="#b8860b" />
          </linearGradient>
        </defs>}
        <path className="sr-track" d={PATH} />
        {gold ? <path className="sr-gold" d={PATH} stroke={`url(#${id}au)`} /> : i >= 0 && <>
          {p > 0.002 && <path className="sr-arc" d={PATH} pathLength={100} strokeDasharray={`${p * 100} 100`} />}
          <circle className="sr-bead" cx={bx} cy={by} r={2.2} />
        </>}
        {c && (
          <g transform={`translate(${CX} ${IN - 0.9}) rotate(${c.r}) scale(${c.k})`}>
            <g className={'sr-crown' + (burst ? ' new' : '')}>
              <path d={c.d} style={gold ? { fill: `url(#${id}au)` } : undefined} />
              {c.band > 0 && <path className="sr-band" d={`M${-c.band} 0H${c.band}V-1.5H${-c.band}Z`} />}
              {c.gems.map((x, n) => <path key={n} className="sr-stone" d={GEM} transform={`translate(${x} -0.75) scale(.7)`} />)}
              {c.tips.map(([x, y], n) => <circle key={n} className="sr-pearl" cx={x} cy={y} r={0.75} />)}
            </g>
          </g>
        )}
        {burst > 0 && <path className="sr-burst" d={PATH} />}
      </svg>
    </span>
  );
}
