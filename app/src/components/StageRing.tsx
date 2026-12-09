// The growth ring around a habit's icon on Today. The arc fills toward the plant's next garden
// stage (Seed 1, Sprout 3, Sapling 7, Young 21, Grown 50, Flourishing 100, Golden 365 votes), and
// the stage itself shows as a laurel wreath growing up both sides of the ring: none for a Seed,
// one leaf a side for a Sprout, then two, three, four, and the full five with buds at the tips
// for Flourishing; Golden turns the wreath and ring gold with a slow sheen. A vote glides the arc
// forward; reaching a stage closes the ring, sends a pulse out, grows the new leaves in and starts
// the next arc from the top.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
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

/** The wreath: leaves up both sides from the lower corners, leaning out; bud at each tip */
const LEAVES_PER_SIDE = [0, 1, 2, 3, 4, 5, 5];
const UP = [0.15, 0.205, 0.26, 0.315, 0.37];
const LEAF = 'M0 0C2.5-2.6 6.1-2.7 8.8 0C6.1 2.7 2.5 2.6 0 0Z';
type Leaf = { x: number; y: number; a: number; s: number; side: number; k: number };
function wreath(perSide: number): Leaf[] {
  const out: Leaf[] = [];
  for (let k = 0; k < perSide; k++) for (const side of [-1, 1]) {
    const t = 0.5 + side * UP[k], [px, py] = pointAt(t), [qx, qy] = pointAt(t + side * 0.01);
    let tx = qx - px, ty = qy - py; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    let nx = px - CX, ny = py - CX; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    const dx = tx * 0.8 + nx * 0.6, dy = ty * 0.8 + ny * 0.6;
    out.push({ x: px + nx * 1.6, y: py + ny * 1.6, a: (Math.atan2(dy, dx) * 180) / Math.PI, s: 1 - k * 0.06, side, k });
  }
  return out;
}
const tipOf = (side: number) => { const [px, py] = pointAt(0.5 + side * 0.425); let nx = px - CX, ny = py - CX; const nl = Math.hypot(nx, ny); return [px + (nx / nl) * 2.6, py + (ny / nl) * 2.6]; };

const ease = (x: number) => 1 - Math.pow(1 - x, 3);
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function StageRing({ votes, children }: { votes: number; children: ReactNode }) {
  const id = useId().replace(/:/g, '');
  const target = stageOf(votes);
  const [shown, setShown] = useState({ i: target.index, p: target.progress });
  const [burst, setBurst] = useState(0);
  const grewFrom = useRef(99); // leaves from this one on grow in, after a new stage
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
      tween(cur.i, cur.p, 1, 420, () => { grewFrom.current = 2 * (LEAVES_PER_SIDE[cur.i] ?? 0); setBurst(b => b + 1); setShown({ i: t.index, p: 0 }); setTimeout(() => tween(t.index, 0, t.progress, 520), 260); });
    } else if (t.index < cur.i) {
      tween(t.index, 1, t.progress, 420); // an undo back over a stage
    } else tween(t.index, cur.p, t.progress, 650);
  }, [votes]);

  const { i, p } = shown, gold = i >= 6;
  const [bx, by] = pointAt(gold ? 0 : p);
  const leaves = i >= 0 ? wreath(LEAVES_PER_SIDE[i]) : [];
  return (
    <span className={`sr s${i + 1}${burst ? ' up' : ''}`} key={burst ? `b${burst}` : undefined}>
      {children}
      <svg className="sr-svg" viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden="true">
        <defs>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" className="sr-g0" /><stop offset="1" className="sr-g1" />
          </linearGradient>
          <linearGradient id={`${id}au`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f9dc7a" /><stop offset="0.35" stopColor="#e5a90f" /><stop offset="0.6" stopColor="#ffe9a3" /><stop offset="1" stopColor="#c98b05" />
          </linearGradient>
          <linearGradient id={`${id}sh`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0.38" stopColor="#fff" stopOpacity="0" /><stop offset="0.5" stopColor="#fff" stopOpacity="0.95" /><stop offset="0.62" stopColor="#fff" stopOpacity="0" />
            <animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="6s" repeatCount="indefinite" />
          </linearGradient>
        </defs>
        <path className="sr-track" d={PATH} />
        {leaves.map((l, n) => (
          <g key={n} transform={`translate(${l.x.toFixed(2)} ${l.y.toFixed(2)}) rotate(${l.a.toFixed(1)}) scale(${l.s})`}>
            <path className={'sr-leaf' + (burst && n >= grewFrom.current ? ' new' : '')} d={LEAF}
              style={{ ...(gold ? { fill: `url(#${id}au)` } : {}), ...(burst && n >= grewFrom.current ? { animationDelay: `${0.25 + (l.k - grewFrom.current / 2) * 0.09}s` } : {}) }} />
          </g>
        ))}
        {i >= 5 && [-1, 1].map(side => { const [x, y] = tipOf(side); return <circle key={side} className="sr-bud" cx={x} cy={y} r={1.7} style={gold ? { fill: '#fff6d6' } : undefined} />; })}
        {gold ? <>
          <path className="sr-gold" d={PATH} stroke={`url(#${id}au)`} />
          <path className="sr-sheen" d={PATH} stroke={`url(#${id}sh)`} />
        </> : i >= 0 && <>
          {p > 0.002 && <path className="sr-arc" d={PATH} pathLength={100} strokeDasharray={`${p * 100} 100`} stroke={i >= 2 ? `url(#${id}g)` : undefined} />}
          <circle className="sr-bead" cx={bx} cy={by} r={i >= 2 ? 2.9 : 2.3} />
        </>}
        {burst > 0 && <path className="sr-burst" d={PATH} />}
      </svg>
    </span>
  );
}
