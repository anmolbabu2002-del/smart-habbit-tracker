// The growth ring around a habit's icon on Today. The arc fills toward the plant's next garden
// stage (Seed 1, Sprout 3, Sapling 7, Young 21, Grown 50, Flourishing 100, Golden 365 votes), and
// the stage itself shows as a laurel wreath growing up both sides of the ring: none for a Seed,
// one leaf a side for a Sprout, then two, three, four, and the full five with buds at the tips
// for Flourishing. Early stages stay flat; power builds from Young: veined two-tone leaves, a
// glossy tile and a cute little crown, tilted; then a glow behind, a gem clasping the wreath and a
// bigger crown with pearls (Grown); a breathing glow, sparkles and a five-point jewelled crown
// (Flourishing); and for Golden a royal gold crown, upright, slow light rays, gold sparkles and a
// sheen round the gold ring. The crown straightens a little at each stage and drops on anew. A vote glides the arc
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

const SPARKS: [number, number, number][] = [[2, -5, 0], [61, 10, 0.75], [58, 52, 1.5], [-7, 30, 2.25]]; // x, y, delay
const STAR = 'M0-3.4C.45-.45.45-.45 3.4 0C.45.45.45.45 0 3.4C-.45.45-.45.45-3.4 0C-.45-.45-.45-.45 0-3.4Z';

// crowns, base on the ring's top edge: [shape, scale, tilt, tips, band half-width, gems]
const C3 = 'M-4 0L-4.7-4.3L-2.1-2.1L0-5.4L2.1-2.1L4.7-4.3L4 0Z';
const C5 = 'M-5.8 0L-6.3-4.4L-4.4-2.4L-3-5.4L-1.5-2.6L0-6.6L1.5-2.6L3-5.4L4.4-2.4L6.3-4.4L5.8 0Z';
const T3: [number, number][] = [[-4.7, -4.3], [0, -5.4], [4.7, -4.3]];
const T5: [number, number][] = [[-6.3, -4.4], [-3, -5.4], [0, -6.6], [3, -5.4], [6.3, -4.4]];
const CROWNS = [
  { d: C3, k: 1.35, r: -14, tips: T3, band: 0, gems: [] as number[] },
  { d: C3, k: 1.6, r: -9, tips: T3, band: 4.1, gems: [0] },
  { d: C5, k: 1.45, r: -4, tips: T5, band: 5.9, gems: [0] },
  { d: C5, k: 1.7, r: 0, tips: T5, band: 5.9, gems: [-3.3, 0, 3.3] }
];
const GEM = 'M0-1.5L1.15 0L0 1.5L-1.15 0Z';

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
      {i >= 4 && <span className="sr-aura" aria-hidden="true" />}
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
          <linearGradient id={`${id}lf`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" className="sr-l0" /><stop offset="1" className="sr-l1" />
          </linearGradient>
          <linearGradient id={`${id}cr`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="sr-c0" /><stop offset="1" className="sr-g1" />
          </linearGradient>
          <linearGradient id={`${id}gm`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" className="sr-m0" /><stop offset="0.55" className="sr-g1" /><stop offset="1" className="sr-m1" />
          </linearGradient>
        </defs>
        <path className="sr-track" d={PATH} />
        {leaves.map((l, n) => (
          <g key={n} transform={`translate(${l.x.toFixed(2)} ${l.y.toFixed(2)}) rotate(${l.a.toFixed(1)}) scale(${l.s})`}>
            <path className={'sr-leaf' + (burst && n >= grewFrom.current ? ' new' : '')} d={LEAF}
              style={{ ...(gold ? { fill: `url(#${id}au)` } : i >= 3 ? { fill: `url(#${id}lf)` } : {}), ...(burst && n >= grewFrom.current ? { animationDelay: `${0.25 + (l.k - grewFrom.current / 2) * 0.09}s` } : {}) }} />
            {i >= 3 && <path className={'sr-rib' + (burst && n >= grewFrom.current ? ' new' : '')} d="M1.2 0H7.2" />}
          </g>
        ))}
        {i === 5 && [-1, 1].map(side => { const [x, y] = tipOf(side); return <circle key={side} className="sr-bud" cx={x} cy={y} r={1.7} style={gold ? { fill: '#fff6d6' } : undefined} />; })}
        {gold ? <>
          <path className="sr-gold" d={PATH} stroke={`url(#${id}au)`} />
          <path className="sr-sheen" d={PATH} stroke={`url(#${id}sh)`} />
        </> : i >= 0 && <>
          {p > 0.002 && <path className="sr-arc" d={PATH} pathLength={100} strokeDasharray={`${p * 100} 100`} stroke={i >= 2 ? `url(#${id}g)` : undefined} />}
          <circle className="sr-bead" cx={bx} cy={by} r={i >= 2 ? 2.9 : 2.3} />
        </>}
        {i >= 4 && !gold && (
          <g className="sr-gem" transform={`translate(${CX} ${BOX - IN}) scale(${i >= 5 ? 1.25 : 1})`}>
            <path d="M0-3.8L3.3 0L0 3.8L-3.3 0Z" style={{ fill: `url(#${id}gm)` }} /><path className="sr-facet" d="M0-3.8L3.3 0H0L-1.5-1.8Z" />
          </g>
        )}
        {i >= 3 && (() => {
          const c = CROWNS[Math.min(3, i - 3)], fresh = burst > 0;
          return (
            <g transform={`translate(${CX} ${IN - 0.9}) rotate(${c.r}) scale(${c.k})`}>
              <g className={`sr-crown c${i - 2}` + (fresh ? ' new' : '')}>
                <path d={c.d} style={{ fill: gold ? `url(#${id}au)` : `url(#${id}cr)` }} />
                {c.band > 0 && <path className="sr-band" d={`M${-c.band} 0H${c.band}V-1.6H${-c.band}Z`} />}
                {c.gems.map((x, n) => <path key={n} className={'sr-jewel' + (gold && x === 0 ? ' mid' : '')} d={GEM} transform={`translate(${x} -0.8) scale(.75)`} style={gold && x === 0 ? { fill: `url(#${id}gm)` } : undefined} />)}
                {c.tips.map(([x, y], n) => <circle key={n} className="sr-pearl" cx={x} cy={y} r={gold && x === 0 ? 1.05 : 0.8} />)}
              </g>
            </g>
          );
        })()}
        {i >= 5 && SPARKS.map(([x, y, d], n) => <path key={n} className="sr-spark" d={STAR} transform={`translate(${x} ${y}) scale(${gold ? 1.3 : 1.1})`} style={{ animationDelay: `${d}s` }} />)}
        {burst > 0 && <path className="sr-burst" d={PATH} />}
      </svg>
    </span>
  );
}
