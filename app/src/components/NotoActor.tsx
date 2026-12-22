// Noto acting: one short scene, drawn from numbers (lib/noto/face.ts) as a function of its time.
// With reduced motion he holds one pose.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NotoArt, type Wear } from './NotoArt';
import { REST, type Face, type Fx } from '../lib/noto/face';

/** held: something in his right hand, drawn around (0, 0); front: anything over him, in his own 160 x 170 space */
export type Act = { f: Partial<Face>; fx?: Fx[]; held?: ReactNode; front?: ReactNode };
export const stillMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function NotoActor({ draw, size, fps = 40, pose = 0, wear = null, className }: { draw: (t: number) => Act; size: number; fps?: number; pose?: number; wear?: Wear; className?: string }) {
  const [t, setT] = useState(() => (stillMotion() ? pose : 0));
  const scene = useRef(draw);
  const start = useRef(0);
  if (scene.current !== draw) { scene.current = draw; start.current = 0; } // a new scene starts from its beginning
  useEffect(() => {
    if (stillMotion()) return;
    let raf = 0, last = 0, prev = 0, slow = 0; // slow: 0 easy .. 1 this phone is struggling, so draw him less often
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      if (!start.current) start.current = now;
      if (prev) slow += ((now - prev > 26 ? 1 : 0) - slow) * 0.12;
      prev = now;
      if (now - last < 1000 / (slow > 0.35 ? Math.min(fps, 20) : fps) - 4) return;
      last = now;
      setT((now - start.current) / 1000);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [fps, draw]);
  const a = draw(start.current || stillMotion() ? t : 0), f: Face = { ...REST, blush: 0, ...a.f };
  // where NotoArt puts his right hand, so what he holds moves with him
  const d = f.armR > 90 ? 90 + (f.armR - 90) * 0.6 : f.armR, r = (d * Math.PI) / 180;
  const body = `translate(0 ${(-f.lift).toFixed(2)}) rotate(${f.tilt.toFixed(2)} 79 128) translate(79 128) scale(${(1 + f.squash * 0.6).toFixed(4)} ${(1 - f.squash).toFixed(4)}) translate(-79 -128)`;
  return (
    <svg className={'noto-actor' + (className ? ' ' + className : '')} width={size} height={size * (170 / 160)} viewBox="0 0 160 170" overflow="visible" aria-hidden="true">
      <NotoArt f={f} fx={a.fx} t={t} size={160} wear={wear} />
      {a.held && <g transform={body}><g transform={`translate(${(122 + 21 * Math.sin(r)).toFixed(1)} ${(98 + 21 * Math.cos(r)).toFixed(1)})`}>{a.held}</g></g>}
      {a.front}
    </svg>
  );
}
