// The growth ring around a habit's icon on Today. It fills toward the plant's next garden stage
// (Seed 1, Sprout 3, Sapling 7, Young 21, Grown 50, Flourishing 100, Golden 365 votes) and gets
// richer at each one: a bead at its head from the first vote, a gradient from Sapling, the earned
// ring underneath from Young, an inner growth ring from Grown, a soft glow from Flourishing, and
// solid gold with a slow sheen at Golden. A vote glides the arc forward; reaching a stage closes
// the ring, sends a pulse out and starts the next one from the top.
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
  const [bx, by] = pointAt(gold ? 0 : p);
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
