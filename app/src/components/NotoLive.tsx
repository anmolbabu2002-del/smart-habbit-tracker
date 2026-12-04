// Noto, alive: runs the brain every frame and draws it, follows your finger with its eyes, and
// reacts to being poked, held, dragged and the phone being shaken.
import { useEffect, useMemo, useReducer, useRef } from 'react';
import { NotoBrain } from '../lib/noto/brain';
import { NotoArt, type Wear } from './NotoArt';
import { haptic } from '../lib/native';
import { play } from '../lib/sound';

export function useNotoBrain() { return useMemo(() => new NotoBrain(), []); }

type Touch = { x: number; y: number; t: number; id: number; moved: boolean; held: boolean; lastX: number; lastY: number; lastT: number; speed: number };

export function NotoLive({ brain, size = 200, className, onReact, wear = null }: { brain: NotoBrain; size?: number; className?: string; onReact?: (what: string) => void; wear?: Wear }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const box = useRef<HTMLDivElement>(null);
  const touch = useRef<Touch | null>(null);
  const holdTimer = useRef<number>(0);

  // the heartbeat: one brain step per frame (paused while the page is hidden)
  useEffect(() => {
    let raf = 0, last = performance.now();
    const frame = (now: number) => { brain.step((now - last) / 1000); last = now; raf = requestAnimationFrame(frame); };
    raf = requestAnimationFrame(frame);
    const unsub = brain.subscribe(redraw);
    return () => { cancelAnimationFrame(raf); unsub(); };
  }, [brain]);

  // eyes follow a finger anywhere on the screen
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const r = box.current?.getBoundingClientRect();
      if (!r) return;
      const cx = r.left + r.width / 2, cy = r.top + r.height * 0.5;
      brain.lookAt((e.clientX - cx) / (window.innerWidth * 0.45), (e.clientY - cy) / (window.innerHeight * 0.45), 900);
    };
    window.addEventListener('pointerdown', move);
    window.addEventListener('pointermove', move);
    return () => { window.removeEventListener('pointerdown', move); window.removeEventListener('pointermove', move); };
  }, [brain]);

  // a good shake of the phone makes Noto dizzy
  useEffect(() => {
    let lastShake = 0;
    const m = (e: DeviceMotionEvent) => {
      const a = e.acceleration;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      const g = Math.hypot(a.x, a.y, a.z), now = performance.now();
      if (g > 22 && now - lastShake > 2500) { lastShake = now; brain.shaken(); haptic.medium(); onReact?.('shaken'); }
    };
    window.addEventListener('devicemotion', m);
    return () => window.removeEventListener('devicemotion', m);
  }, [brain, onReact]);

  const down = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const now = performance.now();
    touch.current = { x: e.clientX, y: e.clientY, t: now, id: e.pointerId, moved: false, held: false, lastX: e.clientX, lastY: e.clientY, lastT: now, speed: 0 };
    clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      const tc = touch.current;
      if (!tc || tc.moved) return;
      tc.held = true; brain.hug(); haptic.success(); play('pop'); onReact?.('hug');
    }, 550);
  };
  const move = (e: React.PointerEvent) => {
    const tc = touch.current;
    if (!tc || tc.id !== e.pointerId) return;
    const dx = e.clientX - tc.x, dy = e.clientY - tc.y, now = performance.now();
    if (!tc.moved && Math.hypot(dx, dy) > 12) { tc.moved = true; clearTimeout(holdTimer.current); haptic.tap(); }
    if (tc.moved) {
      const dt = Math.max(1, now - tc.lastT);
      tc.speed = tc.speed * 0.6 + (Math.hypot(e.clientX - tc.lastX, e.clientY - tc.lastY) / dt) * 0.4;
      tc.lastX = e.clientX; tc.lastY = e.clientY; tc.lastT = now;
      brain.dragTo(dx, dy);
    }
  };
  const up = (e: React.PointerEvent) => {
    const tc = touch.current;
    touch.current = null;
    clearTimeout(holdTimer.current);
    if (!tc || tc.id !== e.pointerId) return;
    if (tc.moved) { brain.release(tc.speed); play('whoosh'); haptic.medium(); onReact?.(tc.speed > 2.2 ? 'flung' : 'dropped'); return; }
    if (tc.held) return;
    const r = brain.poke();
    if (r === 'cross') { haptic.warning(); play('knock'); } else { haptic.tap(); play('pop'); }
    onReact?.(r);
  };

  return (
    <div ref={box} className={'noto-live' + (className ? ' ' + className : '')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      role="img" aria-label="Noto">
      <NotoArt f={brain.f} fx={brain.fx} t={brain.t} wink={brain.wink} size={size} wear={wear} />
    </div>
  );
}

/** Noto's speech bubble: the current line, typing out as it's said */
export function NotoCaption({ brain }: { brain: NotoBrain }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => brain.subscribe(redraw), [brain]);
  const text = brain.caption.slice(0, brain.captionShown);
  return <div className={'noto-say' + (brain.caption ? ' on' : '')} aria-live="polite">{text}<span className="noto-say-rest">{brain.caption.slice(text.length)}</span></div>;
}

