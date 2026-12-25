import { useEffect, useRef, useState } from 'react';

function useHeight(to: number, ms = 700) {
  const [n, set] = useState(to), from = useRef(to);
  useEffect(() => { const a = from.current, t0 = performance.now(); if (a === to) return; let r = 0; const go = (t: number) => { const u = Math.min(1, Math.max(0, (t - t0) / ms)), v = a + (to - a) * (ms > 1500 ? (1 - Math.cos(Math.PI * u)) / 2 : 1 - (1 - u) ** 3); from.current = v; set(v); if (u < 1) r = requestAnimationFrame(go); }; r = requestAnimationFrame(go); return () => cancelAnimationFrame(r); }, [to, ms]);
  return Math.round(n);
}
/** A height that counts up while the line grows (its own small piece, so nothing else redraws while it counts) */
export function Height({ to, ms }: { to: number; ms?: number }) { return <>{useHeight(to, ms).toLocaleString('en')}</>; }
