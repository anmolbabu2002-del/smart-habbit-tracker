// The illustrated worlds in Noto's pad, all drawn here. Motion is CSS only (styles/noto.css) and
// stops under "reduce motion".
import { useId, type ReactNode } from 'react';
import { HabitIcon, colorFor } from '../../components/HabitIcon';
import type { Cell } from '../../lib/noto/study';
import type { Story } from '../../lib/noto/ideas';

/** Always the same "random" numbers, so a scene never jumps when it's drawn again */
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const uid = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, '');
const Full = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <svg className={'np-scene ' + className} viewBox="0 0 360 780" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{children}</svg>
);
const stops = (list: [number, string, number?][]) => list.map(([o, c, a]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a ?? 1} />);
const Stars = ({ n, h, seed = 0 }: { n: number; h: number; seed?: number }) => <g fill="#fff">{Array.from({ length: n }, (_, i) => <circle key={i} cx={rnd(i + seed) * 360} cy={rnd(i + seed + 50) * h} r={0.6 + rnd(i + seed + 99) * 1.3} className={i % 3 ? '' : 'np-twinkle'} style={{ animationDelay: `${rnd(i) * 4}s` }} opacity={0.35 + rnd(i + 7) * 0.6} />)}</g>;

// ── Lock me in: a glowing keyhole door; your apps drift away outside ──
const APPS: [number, number, number, string, string][] = [[52, 232, -14, '#ff5c8a', 'M-9 -3 A6 6 0 0 1 0 -5 A6 6 0 0 1 9 -3 Q9 4 0 10 Q-9 4 -9 -3 Z'], [306, 214, 12, '#ff4b4b', 'M-6 -8 L9 0 L-6 8 Z'], [40, 408, 10, '#1cb0f6', 'M-10 -7 H10 V5 H0 L-6 10 V5 H-10 Z'], [320, 392, -10, '#12c79b', 'M-9 0 A9 9 0 1 1 9 0 A9 9 0 1 1 -9 0 M-4 0 H4 M0 -4 V4'], [292, 506, 16, '#a560e8', 'M-4 8 A4 4 0 1 1 -4 7 V-9 L7 -6']];
export function LockScene({ fly = false }: { fly?: boolean }) {
  const id = uid(useId());
  return (
    <Full className={fly ? 'fly' : ''}>
      <defs>
        <radialGradient id={id + 'b'} cx=".5" cy=".44" r=".75">{stops([[0, '#5a3bd6'], [0.35, '#2d1f8c'], [0.75, '#140f45'], [1, '#080620']])}</radialGradient>
        <radialGradient id={id + 'g'}>{stops([[0, '#ffd08a', 0.95], [0.4, '#ff8c42', 0.5], [1, '#ff8c42', 0]])}</radialGradient>
        <linearGradient id={id + 'd'} x1="0" y1="0" x2="0" y2="1">{stops([[0, '#fff6dc'], [0.5, '#ffc36b'], [1, '#ff8c42']])}</linearGradient>
        <linearGradient id={id + 'r'} x1="0" y1="0" x2="0" y2="1">{stops([[0, '#ffd99a', 0.85], [1, '#ff8c42', 0]])}</linearGradient>
      </defs>
      <rect width="360" height="780" fill={`url(#${id}b)`} />
      <Stars n={50} h={640} />
      <g fill="none" stroke="#8f7cff">{Array.from({ length: 7 }, (_, i) => <circle key={i} cx="180" cy="330" r={96 + i * 44} strokeWidth={1.6} strokeDasharray={i % 2 ? '2 10' : '40 16'} opacity={0.5 - i * 0.06} className={i % 2 ? 'np-spin' : 'np-spin back'} style={{ transformOrigin: '180px 330px', animationDuration: `${40 + i * 14}s` }} />)}</g>
      {/* the door, its light, and the path it throws down to you */}
      <path d="M152 408 L208 408 L338 780 L22 780 Z" fill={`url(#${id}r)`} className="np-glow" />
      <circle cx="180" cy="330" r="176" fill={`url(#${id}g)`} className="np-glow" />
      <g className="np-door">
        <path d="M180 246 a52 52 0 0 1 30 94 l20 84 h-100 l20 -84 a52 52 0 0 1 30 -94 Z" fill={`url(#${id}d)`} stroke="#fff3d0" strokeWidth="4" strokeLinejoin="round" />
        <path d="M180 262 a36 36 0 0 1 21 65 l16 82 h-74 l16 -82 a36 36 0 0 1 21 -65 Z" fill="#fff" opacity=".55" />
      </g>
      {APPS.map(([x, y, r, c, d], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}><g className="np-float" style={{ animationDelay: `${-i * 1.3}s` }}>
          <rect x="-24" y="-24" width="48" height="48" rx="14" fill={c} opacity=".28" />
          <rect x="-24" y="-24" width="48" height="48" rx="14" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" />
          <path d={d} fill={i === 3 || i === 4 ? 'none' : '#fff'} stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity=".75" />
          <path d="M-30 30 L30 -30" stroke="#ff8c42" strokeWidth="3" strokeLinecap="round" opacity=".8" />
        </g></g>
      ))}
      <ellipse cx="180" cy="690" rx="120" ry="20" fill="#000" opacity=".28" />
    </Full>
  );
}

// ── Rate me: your calendar as a city. Every block is a day; the more you did, the taller it is ──
type Block = { h: number; dim?: boolean; lot?: 'empty' | 'future' | 'none'; gold?: boolean };
function tower(x: number, y: number, w: number, b: Block, key: number, delay: number) {
  const q = w / 2;
  if (b.lot) return <path key={key} opacity={b.dim ? 0.25 : 1} d={`M${x} ${y - q} L${x + w} ${y} L${x} ${y + q} L${x - w} ${y} Z`} fill={b.lot === 'empty' ? '#ffffff' : 'none'} fillOpacity={0.2} stroke="#fff" strokeWidth="0.8" strokeOpacity={b.lot === 'empty' ? 0.75 : 0.35} strokeDasharray={b.lot === 'future' ? '2 2' : undefined} />;
  const c = b.gold ? ['#fff0a8', '#ffc21f', '#e58e00'] : ['#f4fbff', '#8fd0ff', '#3d8fe8'], h = b.h, lit = b.gold ? '#fff7cf' : '#fff3b8';
  const win = [];
  for (let k = 0; k * 9 + 10 < h; k++) win.push(
    <path key={'l' + k} d={`M${x - w * 0.72} ${y - h + 6.5 + k * 9 + q * 0.28} l${w * 0.42} ${q * 0.42} v3.6 l${-w * 0.42} ${-q * 0.42} Z`} fill={lit} opacity={rnd(key * 3 + k) > 0.3 ? 0.95 : 0.25} />,
    <path key={'r' + k} d={`M${x + w * 0.3} ${y - h + 6.5 + k * 9 + q * 0.7} l${w * 0.42} ${-q * 0.42} v3.6 l${-w * 0.42} ${q * 0.42} Z`} fill={lit} opacity={rnd(key * 7 + k) > 0.45 ? 0.8 : 0.18} />);
  return (
    <g key={key} className="np-tower" style={{ animationDelay: `${delay}s`, transformOrigin: `${x}px ${y + q}px`, opacity: b.dim ? 0.22 : 1, transition: 'opacity .5s' }}>
      <path d={`M${x - w} ${y - h} L${x} ${y - h + q} V${y + q} L${x - w} ${y} Z`} fill={c[1]} />
      <path d={`M${x + w} ${y - h} L${x} ${y - h + q} V${y + q} L${x + w} ${y} Z`} fill={c[2]} />
      <path d={`M${x} ${y - h - q} L${x + w} ${y - h} L${x} ${y - h + q} L${x - w} ${y - h} Z`} fill={c[0]} />
      {win}
      {b.gold && <path d={`M${x} ${y - h - q * 0.2} V${y - h - 16}`} stroke="#ffc21f" strokeWidth="1.6" />}
      {b.gold && <circle cx={x} cy={y - h - 17} r="2.2" fill="#fff" className="np-twinkle" />}
    </g>
  );
}
/** rows × cols of blocks, back to front */
function cityOf(rows: number, cols: number, w: number, cx: number, cy: number, at: (r: number, c: number) => Block) {
  const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ r, c });
  out.sort((a, b) => a.r + a.c - b.r - b.c);
  const g = w * 1.16;
  return out.map(({ r, c }) => tower(cx + (c - r) * g, cy + (c + r) * (g / 2), w, at(r, c), r * cols + c, (r + c) * 0.045));
}
/** The last weeks as a city: a column of blocks per week, Monday to Sunday */
/** Where Noto stands: in the middle of what's lit (percent of the drawing) */
export function cityAt(cells: Cell[], lit: Set<string> | null) {
  const g = 19 * 1.16, p = cells.map((x, i) => ({ x, c: Math.floor(i / 7), r: i % 7 })).filter(o => !lit || lit.has(o.x.day)), n = p.length || 1;
  return { x: ((169 + (p.reduce((a, o) => a + o.c - o.r, 0) / n) * g) / 360) * 100, y: ((78 + (p.reduce((a, o) => a + o.c + o.r, 0) / n) * (g / 2) - 24) / 262) * 100 };
}
export function City({ cells, lit = null }: { cells: Cell[]; lit?: Set<string> | null }) {
  const weeks = cells.length / 7;
  return (
    <svg className="np-city" viewBox="0 24 360 262" aria-hidden="true">
      <ellipse cx="180" cy="166" rx="186" ry="104" fill="#fff" opacity=".09" />
      {cityOf(7, weeks, 19, 169, 78, (r, c) => {
        const x = cells[c * 7 + r], b: Block = block(x);
        return lit && !lit.has(x.day) ? { ...b, dim: true } : b;
      })}
    </svg>
  );
}
function block(x: Cell): Block {
        if (x.future) return { h: 0, lot: 'future' };
        if (!x.due) return { h: 0, lot: 'none' };
        if (!x.done) return { h: 0, lot: 'empty' };
        return { h: 10 + 26 * (x.done / x.due), gold: x.done >= x.due };
}
export function RateScene() {
  const id = uid(useId());
  return (
    <Full>
      <defs>
        <linearGradient id={id + 's'} x1="0" y1="0" x2="0" y2="1">{stops([[0, '#0a2fb8'], [0.4, '#1668f2'], [0.72, '#41b8ff'], [1, '#8ce6ff']])}</linearGradient>
        <radialGradient id={id + 'l'} cx=".35" cy=".3">{stops([[0, '#fff', 0.6], [0.5, '#bfe9ff', 0.16], [1, '#fff', 0.05]])}</radialGradient>
      </defs>
      <rect width="360" height="780" fill={`url(#${id}s)`} />
      <Stars n={22} h={220} seed={20} />
      {[[60, 236, 1], [300, 190, 0.8], [280, 560, 1.2], [50, 600, 1]].map(([x, y, k], i) => <g key={i} transform={`translate(${x} ${y}) scale(${k})`}><g className="np-drift" style={{ animationDelay: `${-i * 5}s` }} fill="#fff" opacity=".26"><circle cx="-18" cy="4" r="14" /><circle r="20" /><circle cx="22" cy="5" r="15" /><rect x="-32" y="4" width="69" height="15" rx="7.5" /></g></g>)}
      <ellipse cx="180" cy="452" rx="178" ry="92" fill="#0a3fae" opacity=".22" />
      {cityOf(7, 7, 17, 180, 320, (r, c) => { const k = rnd(r * 7 + c + 3); return k < 0.14 ? { h: 0, lot: 'empty' } : { h: 14 + k * 62, gold: k > 0.72 }; })}
      <g className="np-lens">
        <path d="M262 366 L304 418" stroke="#083082" strokeWidth="17" strokeLinecap="round" /><path d="M262 366 L304 418" stroke="#ff8c42" strokeWidth="11" strokeLinecap="round" />
        <circle cx="222" cy="322" r="56" fill={`url(#${id}l)`} stroke="#083082" strokeWidth="13" /><circle cx="222" cy="322" r="56" fill="none" stroke="#fff" strokeWidth="7" />
        <path d="M186 308 A38 38 0 0 1 208 286" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" opacity=".9" />
      </g>
      <ellipse cx="180" cy="690" rx="110" ry="18" fill="#05307f" opacity=".25" />
    </Full>
  );
}

// ── Level me up: islands rising into the sunrise, a habit on each ──
function island(x: number, y: number, s: number, icon: string, i: number) {
  return (
    <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><g className="np-float" style={{ animationDelay: `${-i * 1.1}s` }}>
      <path d="M-58 0 Q-50 40 -22 52 Q-6 78 4 84 Q14 72 24 54 Q50 42 58 0 Z" fill="#8a5a3c" /><path d="M6 20 Q20 48 4 84 Q14 72 24 54 Q50 42 58 0 L10 0 Z" fill="#6b4229" />
      <path d="M-34 24 l10 6 M-8 46 l8 -4 M26 22 l8 5" stroke="#5a351f" strokeWidth="4" strokeLinecap="round" opacity=".6" />
      <ellipse rx="60" ry="19" fill="#0c9e7a" cy="4" /><ellipse rx="60" ry="18" fill="#2fd99a" /><ellipse rx="44" ry="11" cx="-5" cy="-3" fill="#7bf0b8" opacity=".7" />
      {[-46, -38, 40, 48].map((gx, k) => <path key={k} d={`M${gx} 2 q-2 -9 -5 -11 M${gx} 2 q1 -8 4 -10`} stroke="#0c9e7a" strokeWidth="2.4" strokeLinecap="round" fill="none" />)}
      <ellipse cy="0" rx="24" ry="6" fill="#06624b" opacity=".35" />
      <g transform="translate(-30 -58)"><HabitIcon icon={icon} color={(['orange', 'blue', 'purple', 'yellow'] as const)[i % 4]} size={60} /></g>
    </g></g>
  );
}
export function LevelScene() {
  const id = uid(useId());
  return (
    <Full>
      <defs>
        <linearGradient id={id + 's'} x1="0" y1="0" x2="0" y2="1">{stops([[0, '#04544f'], [0.28, '#0aa284'], [0.6, '#7be3a1'], [1, '#fff2b8']])}</linearGradient>
        <radialGradient id={id + 'u'}>{stops([[0, '#fff8d6', 1], [0.35, '#ffe27a', 0.7], [1, '#ffe27a', 0]])}</radialGradient>
      </defs>
      <rect width="360" height="780" fill={`url(#${id}s)`} />
      <circle cx="268" cy="178" r="150" fill={`url(#${id}u)`} className="np-glow" />
      <g opacity=".5" fill="#fff">{[[70, 220, 1], [300, 320, 0.8], [40, 420, 1.1], [320, 520, 1]].map(([x, y, k], i) => <g key={i} transform={`translate(${x} ${y}) scale(${k})`}><g className="np-drift" style={{ animationDelay: `${-i * 4}s` }}><ellipse rx="44" ry="9" /><ellipse cx="18" cy="-8" rx="24" ry="9" /></g></g>)}</g>
      <path d="M180 620 C176 540 190 470 262 452 C330 430 180 396 108 372 C40 344 190 300 262 250" fill="none" stroke="#fff" strokeWidth="4" strokeDasharray="1 13" strokeLinecap="round" opacity=".9" className="np-march" />
      {island(266, 262, 0.82, 'trophy', 3)}{island(96, 360, 0.92, 'dumbbell', 2)}{island(262, 452, 1, 'book', 1)}
      <path d="M0 704 Q90 664 180 678 T360 668 V780 H0 Z" fill="#12b886" /><path d="M0 728 Q100 700 190 708 T360 700 V780 H0 Z" fill="#0c9e7a" />
    </Full>
  );
}

// ── Move me: two futures, and the sand running between them ──
export function MoveScene() {
  const id = uid(useId());
  const sky = (x0: number, dir: number, seed: number, fill: string, lit: string, n = 9) => Array.from({ length: n }, (_, i) => {
    const w = 17 + rnd(i + seed) * 12, h = 40 + rnd(i + seed + 9) * 130, x = x0 + dir * i * 21;
    return <g key={i}><rect x={x} y={590 - h} width={w} height={h + 200} rx="3" fill={fill} />{Array.from({ length: Math.floor(h / 15) }, (_, k) => <rect key={k} x={x + 4 + (k % 2) * 7} y={598 - h + k * 14} width="4" height="6" rx="1" fill={lit} opacity={rnd(i * 5 + k + seed)} />)}</g>;
  });
  return (
    <Full>
      <defs>
        <linearGradient id={id + 'a'} x1="0" y1="0" x2="0" y2="1">{stops([[0, '#ff5f6d'], [0.45, '#ff9a4d'], [1, '#ffe08a']])}</linearGradient>
        <linearGradient id={id + 'b'} x1="0" y1="0" x2="0" y2="1">{stops([[0, '#171b2e'], [0.5, '#2b3350'], [1, '#4a5578']])}</linearGradient>
        <linearGradient id={id + 'g'} x1="0" y1="0" x2="1" y2="1">{stops([[0, '#fff', 0.75], [0.5, '#fff', 0.16], [1, '#fff', 0.4]])}</linearGradient>
        <clipPath id={id + 'l'}><path d="M0 0 H232 L128 780 H0 Z" /></clipPath><clipPath id={id + 'rr'}><path d="M232 0 H360 V780 H128 Z" /></clipPath>
      </defs>
      <g clipPath={`url(#${id}l)`}>
        <rect width="360" height="780" fill={`url(#${id}a)`} />
        <g className="np-spin" style={{ transformOrigin: '84px 400px', animationDuration: '90s' }}>{Array.from({ length: 14 }, (_, i) => <path key={i} d="M84 400 L60 0 L108 0 Z" fill="#fff" opacity=".1" transform={`rotate(${i * 25.7} 84 400)`} />)}</g>
        <circle cx="84" cy="400" r="62" fill="#fff3c4" /><circle cx="84" cy="400" r="84" fill="#fff3c4" opacity=".25" className="np-glow" />
        {sky(-8, 1, 3, '#c43b5c', '#ffe27a')}
        <g className="np-rocket"><path d="M66 250 q12 -30 24 0 v26 h-24 Z" fill="#fff" /><path d="M66 268 l-9 14 h9 Z M90 268 l9 14 h-9 Z" fill="#ff4b4b" /><circle cx="78" cy="256" r="5" fill="#1cb0f6" /><path d="M71 277 q7 26 14 0 Z" fill="#ffc800" /></g>
      </g>
      <g clipPath={`url(#${id}rr)`}>
        <rect width="360" height="780" fill={`url(#${id}b)`} />
        <g fill="#5d688c" opacity=".6"><ellipse cx="300" cy="250" rx="70" ry="22" /><ellipse cx="268" cy="236" rx="40" ry="20" /></g>
        <g stroke="#9fb0dd" strokeWidth="1.6" strokeLinecap="round" opacity=".5" className="np-rain">{Array.from({ length: 30 }, (_, i) => <path key={i} d={`M${190 + rnd(i) * 180} ${180 + rnd(i + 40) * 400} l-5 18`} />)}</g>
        {sky(352, -1, 30, '#20273f', '#7f8db8')}
      </g>
      <path d="M232 0 L128 780" stroke="#fff" strokeWidth="5" /><path d="M232 0 L128 780" stroke="#ffc800" strokeWidth="1.6" />
      {/* the hourglass */}
      <g transform="translate(180 368)">
        <ellipse cy="112" rx="74" ry="13" fill="#000" opacity=".25" />
        <path d="M-52 -88 H52 C52 -38 14 -24 9 0 C14 24 52 38 52 88 H-52 C-52 38 -14 24 -9 0 C-14 -24 -52 -38 -52 -88 Z" fill="#0d1022" opacity=".35" />
        <path d="M-38 -44 H38 C28 -20 12 -14 8 -2 H-8 C-12 -14 -28 -20 -38 -44 Z" fill="#ffc21f" /><path d="M-38 -44 q19 9 38 2 t38 -2 v6 h-76 Z" fill="#ffe27a" />
        <rect x="-1.6" y="-2" width="3.2" height="74" fill="#ffd84d" className="np-sand" />
        <path d="M-46 86 C-44 66 -18 56 0 40 C18 56 44 66 46 86 Z" fill="#ffc21f" /><path d="M-20 60 Q-6 52 0 40 Q6 52 20 60 Q0 68 -20 60 Z" fill="#ffe27a" />
        <path d="M-52 -88 H52 C52 -38 14 -24 9 0 C14 24 52 38 52 88 H-52 C-52 38 -14 24 -9 0 C-14 -24 -52 -38 -52 -88 Z" fill={`url(#${id}g)`} stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
        <path d="M-40 -76 C-40 -50 -26 -38 -18 -28" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".8" />
        {[-98, 88].map(y => <g key={y}><rect x="-66" y={y} width="132" height="18" rx="9" fill="#8a4b1f" /><rect x="-66" y={y} width="132" height="11" rx="5.5" fill="#d98a3d" /></g>)}
      </g>
      <path d="M0 690 Q180 660 360 690 V780 H0 Z" fill="#0d1022" opacity=".35" />
    </Full>
  );
}

// ── Calm me: a moonlit lake. `glow` (0 to 1) is the breath; lanterns drift up ──
export function CalmScene({ glow = 0.5, lanterns = 4, sec = 3 }: { glow?: number; lanterns?: number; sec?: number }) {
  const id = uid(useId()), ease = { transition: `transform ${sec}s ease-in-out, opacity ${sec}s ease-in-out`, transformOrigin: '180px 262px' };
  return (
    <Full>
      <defs>
        <linearGradient id={id + 's'} x1="0" y1="0" x2="0" y2="1">{stops([[0, '#050a24'], [0.35, '#14235f'], [0.58, '#4a4a9c'], [0.62, '#8f6bb0']])}</linearGradient>
        <linearGradient id={id + 'w'} x1="0" y1="0" x2="0" y2="1">{stops([[0, '#5a4f9e'], [0.3, '#1e2d6b'], [1, '#070d2b']])}</linearGradient>
        <radialGradient id={id + 'm'}>{stops([[0, '#fdf6ff', 0.9], [0.3, '#cfc4ff', 0.45], [1, '#b7a8ff', 0]])}</radialGradient>
        <radialGradient id={id + 'f'} cx=".38" cy=".34">{stops([[0, '#ffffff'], [0.7, '#e9e2ff'], [1, '#c3b7f2']])}</radialGradient>
        <radialGradient id={id + 'n'}>{stops([[0, '#ffd89a', 0.9], [1, '#ff9d4d', 0]])}</radialGradient>
      </defs>
      <rect width="360" height="780" fill={`url(#${id}s)`} />
      <Stars n={70} h={430} seed={70} />
      <circle cx="180" cy="262" r="170" fill={`url(#${id}m)`} style={{ ...ease, transform: `scale(${0.7 + glow * 0.75})`, opacity: 0.55 + glow * 0.45 }} />
      <g style={{ ...ease, transform: `scale(${0.72 + glow * 0.6})` }}>
        <circle cx="180" cy="262" r="62" fill={`url(#${id}f)`} />
        <g fill="#b8abe8" opacity=".5"><circle cx="160" cy="246" r="11" /><circle cx="198" cy="286" r="14" /><circle cx="204" cy="242" r="6" /><circle cx="158" cy="290" r="5" /></g>
      </g>
      <path d="M0 440 L52 380 L96 424 L150 358 L214 432 L262 384 L320 436 L360 400 V500 H0 Z" fill="#3a3f8c" opacity=".7" />
      <path d="M0 466 L70 414 L130 462 L196 420 L250 468 L310 428 L360 462 V510 H0 Z" fill="#232b6b" />
      <rect y="478" width="360" height="302" fill={`url(#${id}w)`} />
      <g fill="#efe8ff" style={{ opacity: 0.25 + glow * 0.5, transition: `opacity ${sec}s ease-in-out` }}>{Array.from({ length: 16 }, (_, i) => <rect key={i} x={180 - (18 + i * 2.6 + rnd(i) * 22)} y={488 + i * 15} width={(18 + i * 2.6 + rnd(i) * 22) * 2} height={2.4 + i * 0.12} rx="1.5" opacity={0.75 - i * 0.035} className="np-shimmer" style={{ animationDelay: `${-i * 0.4}s` }} />)}</g>
      {Array.from({ length: lanterns }, (_, i) => (
        <g key={i} transform={`translate(${40 + rnd(i + 2) * 280} ${i < 4 ? 300 + rnd(i + 31) * 160 : 90 + rnd(i + 31) * 230}) scale(${0.5 + rnd(i + 5) * 0.5})`}><g className="np-lantern" style={{ animationDelay: `${-i * 3}s` }}><Lantern glow={id + 'n'} /></g></g>
      ))}
    </Full>
  );
}
function Lantern({ glow }: { glow: string }) {
  return <><circle r="46" fill={`url(#${glow})`} opacity=".75" /><path d="M-17 -20 Q0 -30 17 -20 L21 18 Q0 28 -21 18 Z" fill="#ffb45e" /><path d="M-9 -23 Q-13 0 -11 22 M9 -23 Q13 0 11 22 M0 -25 V24" stroke="#e8812a" strokeWidth="1.6" fill="none" opacity=".7" /><ellipse cy="14" rx="10" ry="8" fill="#fff3c4" className="np-glow" /><ellipse cy="20" rx="20" ry="5" fill="#c9631a" /></>;
}
/** The lantern your thought goes into */
export function BigLantern({ size = 150 }: { size?: number }) {
  const id = uid(useId());
  return <svg width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true" style={{ overflow: 'visible' }}><defs><radialGradient id={id}>{stops([[0, '#ffd89a', 0.9], [1, '#ff9d4d', 0]])}</radialGradient></defs><Lantern glow={id} /></svg>;
}

// ── Two futures: the same room, `t` from 0 (today) to 1 (ten years on) ──
export function Room({ good, t, items = [] }: { good: boolean; t: number; items?: string[] }) {
  const id = uid(useId()), n = (a: number, b: number) => a + (b - a) * t;
  const mix = (a: number[], b: number[]) => `rgb(${a.map((v, i) => Math.round(n(v, b[i]))).join(',')})`;
  const start = { wall: [112, 116, 156], floor: [92, 78, 92], top: [120, 140, 200], low: [224, 190, 190] };
  const wall = good ? mix(start.wall, [255, 206, 140]) : mix(start.wall, [64, 70, 102]);
  const floor = good ? mix(start.floor, [176, 104, 62]) : mix(start.floor, [47, 47, 70]);
  const top = good ? mix(start.top, [74, 164, 255]) : mix(start.top, [38, 44, 70]), low = good ? mix(start.low, [255, 232, 170]) : mix(start.low, [74, 82, 116]);
  const books = good ? Math.round(3 + t * 19) : Math.round(3 - t * 2), grown = good ? t : -t;
  const colors = ['#ff8c42', '#1cb0f6', '#12c79b', '#a560e8', '#ffc800', '#ff4b4b'];
  return (
    <svg className="np-room" viewBox="0 0 360 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} /><stop offset="1" stopColor={low} /></linearGradient><clipPath id={id + 'w'}><rect x="112" y="52" width="136" height="146" rx="10" /></clipPath></defs>
      <rect width="360" height="420" fill={wall} /><rect y="318" width="360" height="102" fill={floor} /><rect y="312" width="360" height="8" fill="#000" opacity=".14" />
      {/* the window, and the world outside it */}
      <rect x="112" y="52" width="136" height="146" rx="10" fill={`url(#${id})`} />
      <g clipPath={`url(#${id}w)`}>
        {good ? <circle cx="212" cy={n(176, 92)} r="20" fill="#fff2b0" /> : <g fill="#8a94b8" opacity={0.35 + t * 0.5}><ellipse cx="160" cy="84" rx="40" ry="13" /><ellipse cx="214" cy="98" rx="36" ry="11" /></g>}
        {Array.from({ length: 7 }, (_, i) => { const h = (good ? 24 + t * (50 + rnd(i) * 60) : 24 + rnd(i) * 16); return <g key={i}><rect x={114 + i * 20} y={200 - h} width="16" height={h} rx="2" fill={good ? ['#ff9a6b', '#f0788a', '#c86bd0'][i % 3] : '#2b3152'} opacity=".92" />{Array.from({ length: Math.floor(h / 14) }, (_, k) => <rect key={k} x={118 + i * 20 + (k % 2) * 5} y={206 - h + k * 13} width="3.4" height="5" fill="#fff3b8" opacity={good ? 0.9 : 0.12} />)}</g>; })}
        {!good && <g stroke="#aebbe6" strokeWidth="1.5" opacity={t * 0.7} className="np-rain">{Array.from({ length: 18 }, (_, i) => <path key={i} d={`M${116 + rnd(i) * 130} ${56 + rnd(i + 9) * 130} l-4 13`} />)}</g>}
      </g>
      <rect x="112" y="52" width="136" height="146" rx="10" fill="none" stroke={good ? '#fff4df' : '#7983ab'} strokeWidth="9" /><path d="M180 54 V196 M114 124 H246" stroke={good ? '#fff4df' : '#7983ab'} strokeWidth="5" />
      {/* shelves: they fill up, or gather dust */}
      {[104, 168].map((y, r) => <g key={y}><rect x="266" y={y} width="84" height="7" rx="3" fill={good ? '#b3682f' : '#5d567c'} />{Array.from({ length: 11 }, (_, i) => r * 11 + i < books && <rect key={i} x={270 + i * 7} y={y - 28 - rnd(i + r * 9) * 9} width="6" height={28 + rnd(i + r * 9) * 9} rx="1.2" fill={good ? colors[(i + r) % 6] : '#6b7190'} transform={!good && i === 1 ? `rotate(18 ${270 + i * 7} ${y})` : undefined} />)}</g>)}
      {!good && <path d="M350 60 Q330 64 322 82 M350 60 Q340 76 342 92 M346 64 L326 80 M349 72 L336 86" stroke="#c9cfe6" strokeWidth="1" fill="none" opacity={t * 0.7} />}
      {/* on the wall: what you made, or the same old sticky note */}
      {good ? [[24, 66, 0.2], [66, 60, 0.45], [30, 122, 0.7], [70, 118, 0.9]].map(([x, y, from], i) => <g key={i} opacity={t >= from ? 1 : 0} style={{ transition: 'opacity .4s' }}><rect x={x} y={y} width="34" height="42" rx="4" fill="#8a4b1f" /><rect x={x + 4} y={y + 4} width="26" height="34" rx="2" fill="#fff7e6" />{items[i] ? <g transform={`translate(${x + 4} ${y + 8})`}><HabitIcon icon={items[i]} color={colorFor(items[i])} size={26} /></g> : i % 2 ? <path d={`M${x + 17} ${y + 11} l3 7 7 .6 -5.4 4.6 1.8 7 -6.4 -4 -6.4 4 1.8 -7 -5.4 -4.6 7 -.6 Z`} fill="#ffc21f" /> : <path d={`M${x + 8} ${y + 31} l6 -10 5 5 7 -13`} stroke="#12c79b" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />}</g>)
        : <g transform={`rotate(${n(0, 11)} 50 80)`}><rect x="30" y="72" width="44" height="44" fill="#e8d98a" opacity={n(1, 0.6)} /><path d="M37 86 h30 M37 95 h24 M37 104 h16" stroke="#5c5636" strokeWidth="2.6" /></g>}
      {/* the plant */}
      <g transform="translate(44 318)"><path d="M-17 -30 H17 L12 0 H-12 Z" fill={good ? '#e26b1f' : '#5a4a55'} /><rect x="-20" y="-36" width="40" height="9" rx="3" fill={good ? '#ff8c42' : '#6b5863'} />
        {grown >= 0 ? Array.from({ length: 5 }, (_, i) => { const a = -60 + i * 30, k = 24 + grown * 62; return <g key={i} transform={`translate(0 -34) rotate(${a * (0.7 + grown * 0.3)})`}><path d={`M0 0 Q${k * 0.28} ${-k * 0.55} 0 ${-k} Q${-k * 0.28} ${-k * 0.55} 0 0 Z`} fill={i % 2 ? '#2fd99a' : '#12b886'} /><path d={`M0 0 V${-k * 0.85}`} stroke="#0c9e7a" strokeWidth="1.5" /></g>; })
          : [-1, 1, 0].map(i => <path key={i} d={`M0 -34 q${i * 8} -26 ${i * 22 + 6} ${-18 + -grown * 22}`} stroke={mix([60, 150, 110], [120, 100, 80])} strokeWidth="5" strokeLinecap="round" fill="none" />)}</g>
      {/* the desk, and you */}
      <rect x="86" y="286" width="196" height="13" rx="5" fill={good ? '#d98a3d' : '#6f6890'} /><path d="M100 299 V372 M268 299 V372" stroke={good ? '#a8602a' : '#575075'} strokeWidth="9" strokeLinecap="round" />
      {good ? <><rect x="192" y="248" width="62" height="38" rx="5" fill="#2f3542" /><rect x="196" y="252" width="54" height="30" rx="3" fill="#bfe9ff" /><path d={`M201 276 L214 ${n(274, 268)} L228 ${n(272, 264)} L245 ${n(271, 256)}`} stroke="#12c79b" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M184 286 H262" stroke="#8a93a6" strokeWidth="4" strokeLinecap="round" /></>
        : <>{Array.from({ length: Math.round(t * 4) }, (_, i) => <g key={i} transform={`translate(${206 + i * 18} 286)`}><path d="M-7 -17 H7 L5 0 H-5 Z" fill="#7a819c" /><path d="M7 -13 q7 2 0 9" stroke="#7a819c" strokeWidth="2.4" fill="none" /></g>)}</>}
      <Person good={good} t={t} />
    </svg>
  );
}
function Person({ good, t }: { good: boolean; t: number }) {
  const lean = good ? 0 : 5 + t * 15, shirt = good ? '#ff8c42' : '#7f88b0', skin = good ? '#f2b48a' : '#c9aca2', id = uid(useId());
  return (
    <g transform={`translate(146 372) rotate(${lean} 0 0)`}>
      <rect x="-32" y="-62" width="66" height="13" rx="6" fill={good ? '#8547c6' : '#575075'} transform={`rotate(${-lean} 0 -50)`} />
      <path d="M-25 -60 Q-27 -112 0 -115 Q27 -112 25 -60 Z" fill={shirt} /><path d="M8 -114 Q27 -108 25 -60 H10 Z" fill="#000" opacity=".1" />
      <circle cy="-135" r="20" fill={skin} /><path d="M-20 -137 Q-22 -160 1 -159 Q22 -158 20 -136 Q14 -149 -2 -148 Q-15 -148 -20 -137 Z" fill={good ? '#4a2f20' : '#39323a'} />
      {good ? <><path d="M20 -104 Q44 -92 58 -86" stroke={shirt} strokeWidth="13" strokeLinecap="round" fill="none" /><circle cx="60" cy="-86" r="7.5" fill={skin} /><path d="M7 -130 q5 5 10 1" stroke="#7a3d22" strokeWidth="2.6" fill="none" strokeLinecap="round" /><circle cx="9" cy="-139" r="2.1" fill="#3a2418" /><circle cx="17" cy="-138" r="2.1" fill="#3a2418" /></>
        : <><path d="M18 -104 Q36 -84 33 -108" stroke={shirt} strokeWidth="13" strokeLinecap="round" fill="none" /><rect x="27" y="-134" width="15" height="25" rx="3" fill="#15182a" transform="rotate(-14 34 -122)" /><radialGradient id={id}>{stops([[0, '#bfe6ff', 0.6], [1, '#8fd6ff', 0]])}</radialGradient><circle cx="32" cy="-124" r="44" fill={`url(#${id})`} opacity={0.5 + t * 0.5} /><path d="M9 -129 q4 -3 8 0" stroke="#4a302a" strokeWidth="2.4" fill="none" strokeLinecap="round" /><path d="M7 -139 h5 M15 -138 h4" stroke="#2c1d1a" strokeWidth="2.4" strokeLinecap="round" /></>}
    </g>
  );
}

function Vacuum({ works }: { works: boolean }) {
  const [body, dark, glass] = works ? ['#ffc21f', '#e58e00', '#fff6d0'] : ['#8b95b5', '#626c8f', '#c9d0e6'];
  return <>
    <path d="M-2 -44 L18 -118 Q24 -138 44 -134" stroke={dark} strokeWidth="12" strokeLinecap="round" fill="none" />
    <path d="M-60 112 Q-60 90 -38 90 H38 Q60 90 60 112 Z" fill={dark} /><circle cy="72" r="32" fill={body} /><circle cy="72" r="14" fill={dark} />
    <rect x="-34" y="-58" width="68" height="104" rx="18" fill={glass} opacity=".9" /><path d="M-22 -34 H22 L6 30 H-6 Z" fill={works ? '#ff8c42' : dark} /><path d="M-20 -22 H20 M-15 -6 H15 M-10 10 H10" stroke={glass} strokeWidth="6" />
    <rect x="-38" y="-64" width="76" height="22" rx="11" fill={body} /><rect x="-38" y="36" width="76" height="16" rx="8" fill={body} />
  </>;
}

// ── True stories, each one drawing that builds as the story goes ──
export function StoryArt({ id: story, frame }: { id: Story['id']; frame: number }) {
  const id = uid(useId()), f = frame;
  if (story === 'dyson') {
    const shown = [0, 34, 99, 99, 99][f];
    return (
      <svg className="np-story-art" viewBox="0 0 360 400" aria-hidden="true">
        <defs><radialGradient id={id}>{stops([[0, '#ffe27a', 0.95], [1, '#ffb800', 0]])}</radialGradient></defs>
        {Array.from({ length: shown }, (_, i) => <g key={i} transform={`translate(${30 + (i % 11) * 30} ${46 + Math.floor(i / 11) * 34})`} opacity={f > 2 ? 0.22 : 0.9}><g className="np-pop" style={{ animationDelay: `${(i % 34) * 0.03}s` }}><g transform="scale(.125)"><Vacuum works={false} /></g></g></g>)}
        {f === 0 && <g transform="translate(180 220) scale(1.15)"><g className="np-pop"><Vacuum works={false} />{[0, 1, 2].map(k => <circle key={k} cx={-40 - k * 22} cy={40 - k * 30} r={13 + k * 5} fill="#aab3cf" opacity={0.45 - k * 0.1} className="np-float" />)}</g></g>}
        {f > 2 && <g transform="translate(180 210) scale(1.3)"><circle r="130" fill={`url(#${id})`} className="np-glow" /><g className="np-pop"><Vacuum works /></g></g>}
        {f === 2 && <text x="180" y="394" textAnchor="middle" className="np-big-num">5,126</text>}
      </svg>
    );
  }
  if (story === 'cereal') return (
    <svg className="np-story-art" viewBox="0 0 360 400" aria-hidden="true">
      <rect x="28" y="318" width="304" height="16" rx="8" fill="#b3682f" /><path d="M54 334 V396 M306 334 V396" stroke="#8a4b1f" strokeWidth="13" strokeLinecap="round" />
      {f === 0 && <g className="np-pop"><rect x="106" y="196" width="148" height="100" rx="12" fill="#2f3542" /><rect x="114" y="204" width="132" height="84" rx="6" fill="#dbe7ff" /><path d="M128 272 L160 270 L196 272 L232 271" stroke="#ff4b4b" strokeWidth="5" fill="none" strokeLinecap="round" /><rect x="88" y="296" width="184" height="15" rx="7" fill="#8a93a6" />{[0, 1, 2].map(i => <rect key={i} x={270 + i * 6} y={286 + i * 8} width="52" height="32" rx="5" fill={['#1cb0f6', '#a560e8', '#ff8c42'][i]} transform={`rotate(${-8 + i * 9} 296 300)`} />)}</g>}
      {f > 0 && Array.from({ length: [0, 2, 7, 7, 7][f] }, (_, i) => { const x = 46 + (i % 4) * 70, y = 206 - Math.floor(i / 4) * 116; return <g key={i} className="np-pop" style={{ animationDelay: `${i * 0.12}s` }} transform={i > 3 ? 'translate(35 0)' : ''}><path d={`M${x} ${y} h54 l9 -8 v104 l-9 16 h-54 Z`} fill={['#d97a1a', '#1577b8'][i % 2]} /><rect x={x} y={y} width="54" height="112" rx="2" fill={['#ff9d4d', '#3cb8ff'][i % 2]} /><circle cx={x + 27} cy={y + 40} r="18" fill="#fff" /><circle cx={x + 27} cy={y + 40} r="9" fill={['#ff9d4d', '#3cb8ff'][i % 2]} /><path d={`M${x + 10} ${y + 74} h34 M${x + 14} ${y + 86} h26`} stroke="#fff" strokeWidth="5" strokeLinecap="round" /></g>; })}
      {f === 2 && <g className="np-pop" style={{ animationDelay: '.9s' }}><rect x="228" y="64" width="96" height="46" rx="23" fill="#12c79b" /><text x="276" y="96" textAnchor="middle" fill="#fff" fontSize="26" fontWeight="900">$40</text></g>}
      {f > 2 && <g className="np-pop"><path d="M180 4 l12 25 28 4 -20 19 5 28 -25 -13 -25 13 5 -28 -20 -19 28 -4 Z" fill="#ffc21f" /></g>}
    </svg>
  );
  const crumpled = f === 1;
  return (
    <svg className="np-story-art" viewBox="0 0 360 400" aria-hidden="true">
      <defs><radialGradient id={id}>{stops([[0, '#ffe9b0', 0.85], [1, '#ffb800', 0]])}</radialGradient></defs>
      {f < 2 && <><circle cx="96" cy="110" r="110" fill={`url(#${id})`} opacity=".6" /><rect x="22" y="300" width="166" height="14" rx="7" fill="#c97a4a" /><path d="M44 314 V374 M166 314 V374" stroke="#9c5a33" strokeWidth="11" strokeLinecap="round" /><rect x="66" y="291" width="60" height="10" rx="5" fill="#8a93a6" /><path d="M96 296 V150 L130 112" stroke="#8a93a6" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none" /><path d="M106 120 L150 90 L162 132 Z" fill="#ff8c42" /></>}
      <g transform="translate(250 290)" opacity={f > 2 ? 0.25 : 1}><path d="M-48 -84 H48 L36 84 H-36 Z" fill="#6b7393" /><path d="M14 -84 H48 L36 84 H12 Z" fill="#565d7c" /><path d="M-40 -50 H40 M-36 -8 H36 M-32 34 H32" stroke="#4a5070" strokeWidth="5" /><rect x="-56" y="-98" width="112" height="18" rx="9" fill="#8089ab" /></g>
      {[0, 1, 2].map(i => (
        <g key={i} className="np-page" style={{ transform: crumpled ? `translate(${236 + i * 14}px, ${176 + i * 9}px) rotate(${40 + i * 50}deg) scale(.5)` : f === 2 ? `translate(${150 + i * 46}px, ${120 - i * 16}px) rotate(${-14 + i * 14}deg)` : f > 2 ? `translate(180px, ${200 - i * 5}px) rotate(${-4 + i * 4}deg) scale(1.5)` : `translate(${128 + i * 11}px, ${242 - i * 6}px) rotate(${-8 + i * 7}deg)`, transitionDelay: `${i * 0.12}s` }}>
          <rect x="-42" y="-54" width="84" height="108" rx="5" fill={f > 2 && i === 2 ? '#b3161f' : '#fffaf0'} stroke="#000" strokeOpacity=".08" />
          {f > 2 && i === 2 ? <><path d="M-26 -26 H26 M-18 -12 H18" stroke="#ffd9a0" strokeWidth="6" strokeLinecap="round" /><path d="M0 4 q16 18 0 34 q-16 -16 0 -34 Z" fill="#ffc21f" /></> : <path d="M-30 -36 h58 M-30 -22 h50 M-30 -8 h60 M-30 6 h44 M-30 20 h56 M-30 34 h30" stroke="#a9b0c6" strokeWidth="4" strokeLinecap="round" />}
        </g>
      ))}
      {f > 2 && <circle cx="180" cy="200" r="170" fill={`url(#${id})`} opacity=".35" className="np-glow" />}
    </svg>
  );
}
