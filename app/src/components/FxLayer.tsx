// Confetti on a full-screen canvas plus floating praise words ("Boom!"), drawn above everything.
import { useEffect, useRef, useState } from 'react';
import { registerFx, type BurstOpts } from '../lib/celebrate';

type P = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; size: number; color: string; shape: 'rect' | 'circle' | 'star'; life: number; tilt: number; vt: number };
const COLORS = ['#ff8c42', '#ffc800', '#12c79b', '#1cb0f6', '#a560e8', '#ff4b4b', '#ff7eb6'];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function star(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

export function FxLayer() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const parts = useRef<P[]>([]);
  const raf = useRef(0);
  const over = useRef<HTMLDivElement>(null);
  const [words, setWords] = useState<{ id: number; x: number; y: number; text: string; color?: string }[]>([]);

  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext('2d')!;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const size = () => { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
    size();
    addEventListener('resize', size);

    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(2.5, (now - last) / 16.67);
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      const ps = parts.current;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.vy += 0.32 * dt;
        p.vx *= Math.pow(0.985, dt);
        p.vy *= Math.pow(0.985, dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.tilt += p.vt * dt;
        p.life -= 0.006 * dt;
        if (p.y > innerHeight + 40 || p.life <= 0) { ps.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life * 3);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.tilt)); // paper flipping in the air
        ctx.fillStyle = p.color;
        if (p.shape === 'rect') ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        else if (p.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, p.size / 2.4, 0, Math.PI * 2); ctx.fill(); }
        else star(ctx, p.size / 1.6);
        ctx.restore();
      }
      raf.current = ps.length ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (!raf.current) { last = performance.now(); raf.current = requestAnimationFrame(loop); } };

    const make = (x: number, y: number, vx: number, vy: number, colors: string[], shapes: P['shape'][]): P => ({
      x, y, vx, vy, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, size: 7 + Math.random() * 7,
      color: colors[Math.floor(Math.random() * colors.length)], shape: shapes[Math.floor(Math.random() * shapes.length)],
      life: 1, tilt: Math.random() * 6, vt: 0.1 + Math.random() * 0.2
    });

    registerFx({
      burst(o: BurstOpts) {
        if (reduced()) return;
        const n = o.count ?? 30, power = o.power ?? 1, colors = o.colors || COLORS, shapes = o.shapes || ['rect', 'rect', 'circle', 'star'];
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3;
          const sp = (5 + Math.random() * 9) * power;
          parts.current.push(make(o.x, o.y, Math.cos(a) * sp, Math.sin(a) * sp, colors, shapes));
        }
        kick();
      },
      rain(ms = 1800) {
        if (reduced()) return;
        const until = performance.now() + ms;
        const drop = () => {
          for (let i = 0; i < 7; i++) parts.current.push(make(Math.random() * innerWidth, -20, (Math.random() - 0.5) * 3, 2 + Math.random() * 4, COLORS, ['rect', 'rect', 'circle', 'star']));
          kick();
          if (performance.now() < until) setTimeout(drop, 45);
        };
        // two side cannons, then a shower
        [0.08, 0.92].forEach(fx => {
          for (let i = 0; i < 45; i++) {
            const a = -Math.PI / 2 + (fx < 0.5 ? 0.35 : -0.35) + (Math.random() - 0.5) * 0.7;
            const sp = 12 + Math.random() * 12;
            parts.current.push(make(innerWidth * fx, innerHeight * 0.85, Math.cos(a) * sp, Math.sin(a) * sp, COLORS, ['rect', 'circle', 'star']));
          }
        });
        drop();
      },
      ring(x, y, color) {
        if (reduced() || !over.current) return;
        const e = document.createElement('i'); e.className = 'fx-ring'; e.style.cssText = `left:${x}px;top:${y}px;border-color:${color}`;
        over.current.appendChild(e);
        e.animate([{ transform: 'scale(0.8)', opacity: 0.9 }, { transform: 'scale(1.9)', opacity: 0 }], { duration: 520, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)' }).onfinish = () => e.remove();
      },
      spark(a, b, color, ms) {
        if (reduced() || !over.current) return;
        // a bright head and two smaller ones behind it, along a curve that swings out to the side
        const cx = (a.x + b.x) / 2 + (a.x > innerWidth / 2 ? 46 : -46), cy = (a.y + b.y) / 2;
        [1, 0.68, 0.42].forEach((s, k) => {
          const e = document.createElement('i'); e.className = 'fx-spark'; e.style.setProperty('--c', color);
          over.current!.appendChild(e);
          const N = 16, kf = Array.from({ length: N + 1 }, (_, i) => { const u = i / N, v = u * u * (1.6 - 0.6 * u), w = 1 - v; return { transform: `translate3d(${w * w * a.x + 2 * w * v * cx + v * v * b.x}px, ${w * w * a.y + 2 * w * v * cy + v * v * b.y}px, 0) scale(${s * (1.15 - 0.45 * v)})`, opacity: i === 0 ? 0 : 1 }; });
          e.animate(kf, { duration: ms, delay: k * 34, fill: 'backwards' }).onfinish = () => e.remove();
        });
      },
      praise(x, y, text, color) {
        const id = Date.now() + Math.random();
        setWords(w => [...w, { id, x: Math.max(70, Math.min(innerWidth - 70, x)), y, text, color }]);
        setTimeout(() => setWords(w => w.filter(v => v.id !== id)), 1100);
      }
    });
    return () => { registerFx(null); removeEventListener('resize', size); cancelAnimationFrame(raf.current); };
  }, []);

  return (
    <>
      <canvas ref={canvas} className="fx-canvas" aria-hidden="true" />
      <div ref={over} className="fx-over" aria-hidden="true" />
      {words.map(w => (
        <span key={w.id} className="praise" style={{ left: w.x, top: w.y, color: w.color }} aria-hidden="true">{w.text}</span>
      ))}
    </>
  );
}
