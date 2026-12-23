// One island of the garden: a slab of earth and grass drawn once (no live filters, so it scrolls
// like a picture), with the week's plants standing on it as small ready-made pictures.
import { memo, useEffect, useId, useMemo, useState, type CSSProperties } from 'react';
import { HabitIcon } from './HabitIcon';
import { FROST_PIC, PLANT, growth, plantPic, type Cell, type Row } from '../lib/weekGarden';

const N = 7, W = 384, EDGE = 38, TOP = 92;
const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const n1 = (v: number) => v.toFixed(1);
type Pt = [number, number];

/** The island's measures for a number of habits (a small garden still gets three rows of land) */
function geo(count: number) {
  const M = Math.max(3, count), off = (M - count) / 2, TW = (W - 22) / ((N + M) / 2), TH = TW * 0.62, CX = W / 2 + ((M - N) * TW) / 4;
  const P = (i: number, j: number): Pt => [CX + ((i - j) * TW) / 2, TOP + ((i + j) * TH) / 2];
  return { M, off, TW, TH, P, H: TOP + ((N + M) * TH) / 2 + 54 };
}

const flower = (x: number, y: number, r: number, c: string, eye: string, stem = 0) => `<g transform="translate(${n1(x)} ${n1(y)})">${stem ? `<path d="M0,${stem}V0" stroke="#4fae4b" stroke-width="1.2" stroke-linecap="round"/>` : ''}${[0, 72, 144, 216, 288].map(a => `<ellipse cy="${n1(-r * 0.62)}" rx="${n1(r * 0.46)}" ry="${n1(r * 0.6)}" transform="rotate(${a})" fill="${c}"/>`).join('')}<circle r="${n1(r * 0.34)}" fill="${eye}"/></g>`;
const PETALS = ['#ffb3d0', '#ffe27a', '#cdb4ff', '#ffb27a', '#ffffff', '#a9d5ff'];

/** The land itself, as SVG markup */
function land(id: string, count: number, kinds: string[], today: number, gold: boolean, lv: number, shadows: [number, number, number][]) {
  const { M, off, P } = geo(count), R = rng(M * 7 + 3);
  const s = (p: number[], dy = 0) => `${n1(p[0])},${n1(p[1] + dy)}`;
  const slab = (k = 0, dy = 0, rad = 0.62) => { const c = [[k, k], [N - k, k], [N - k, M - k], [k, M - k]]; return c.map((q, i) => { const to = (b: number[]) => { const l = Math.hypot(b[0] - q[0], b[1] - q[1]); return P(q[0] + ((b[0] - q[0]) * rad) / l, q[1] + ((b[1] - q[1]) * rad) / l); }; return `${i ? 'L' : 'M'}${s(to(c[(i + 3) % 4]), dy)}Q${s(P(q[0], q[1]), dy)} ${s(to(c[(i + 1) % 4]), dy)}`; }).join('') + 'Z'; };
  const [fx] = P(N, M), L = P(0, M)[0], Rr = P(N, 0)[0], turn = (fx - L) / (Rr - L), band = (i: number) => [P(i, -1), P(i + 1, -1), P(i + 1, M + 1), P(i, M + 1)].map(q => s(q)).join(' ');
  // grass spilling over the two front edges, following the rounded corners
  const ed: number[][] = [], bend = (A: Pt, B: Pt, C: Pt, t0: number, t1: number) => { for (let k = 0; k <= 5; k++) { const t = t0 + ((t1 - t0) * k) / 5, u = 1 - t; ed.push([A[0] * u * u + 2 * B[0] * u * t + C[0] * t * t, A[1] * u * u + 2 * B[1] * u * t + C[1] * t * t]); } };
  bend(P(0, M - 0.62), P(0, M), P(0.62, M), 0.42, 1); for (let i = 1.1; i < N - 0.7; i += 0.42) ed.push(P(i, M)); bend(P(N - 0.62, M), P(N, M), P(N, M - 0.62), 0, 1); for (let i = M - 1.1; i > 0.7; i -= 0.42) ed.push(P(N, i)); bend(P(N, 0.62), P(N, 0), P(N - 0.62, 0), 0, 0.58);
  const pts = [ed[0]]; let acc = 0; for (let i = 1; i < ed.length; i++) { acc += Math.hypot(ed[i][0] - ed[i - 1][0], ed[i][1] - ed[i - 1][1]); if (acc > 13) { pts.push(ed[i]); acc = 0; } } pts.push(ed[ed.length - 1]);
  const m = pts.length - 1, w = (i: number) => Math.min(1, Math.min(i, m - i) / 2); let lip = `M${s(pts[0], -2)}`;
  for (let i = 1; i <= m; i++) { const p = pts[i], q = pts[i - 1], k = (w(i) + w(i - 1)) / 2; lip += `Q${n1((p[0] + q[0]) / 2)},${n1((p[1] + q[1]) / 2 + (13 + R() * 9) * k)} ${s(p, 6.5 * w(i))}`; }
  lip += [...ed].reverse().map(p => `L${s(p, -3)}`).join('') + 'Z';
  const patch = (i: number, j: number, a: number) => { const c = [[i + a, j + a], [i + 1 - a, j + a], [i + 1 - a, j + 1 - a], [i + a, j + 1 - a]]; return c.map((q, k) => { const near = (b: number[]) => P((q[0] * 2 + b[0]) / 3, (q[1] * 2 + b[1]) / 3); return `${k ? 'L' : 'M'}${s(near(c[(k + 3) % 4]))}Q${s(P(q[0], q[1]))} ${s(near(c[(k + 1) % 4]))}`; }).join('') + 'Z'; };
  const lr = (n: string, a: string, b: string, c: string, d: string) => `<linearGradient id="${id}${n}" gradientUnits="userSpaceOnUse" x1="${n1(L)}" x2="${n1(Rr)}" y1="0" y2="0"><stop offset="0" stop-color="${a}"/><stop offset="${(turn - 0.04).toFixed(3)}" stop-color="${b}"/><stop offset="${(turn + 0.04).toFixed(3)}" stop-color="${c}"/><stop offset="1" stop-color="${d}"/></linearGradient>`;
  const soft = (n: string, c: string, o: number) => `<radialGradient id="${id}${n}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset=".5" stop-color="${c}" stop-opacity="${o * 0.6}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  let o = `<defs><linearGradient id="${id}t" x1="0" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#d8f790"/><stop offset=".5" stop-color="#a3e169"/><stop offset="1" stop-color="#6cc557"/></linearGradient>${lr('e', '#cf9160', '#c78857', '#a2673f', '#9a6039')}${lr('b', '#a86c40', '#a06539', '#7d4a2c', '#774527')}${lr('l', '#8ad75c', '#62bf4f', '#3f9f4c', '#2f8a4a')}<linearGradient id="${id}d" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#a86f45"/><stop offset="1" stop-color="#d9a974"/></linearGradient>${soft('s', '#175c3a', 0.5)}<clipPath id="${id}c"><path d="${slab()}"/></clipPath><clipPath id="${id}k">${Array.from({ length: 10 }, (_, k) => `<path d="${slab(0.025, EDGE - k * 4, 0.66)}"/>`).join('')}</clipPath></defs>`;
  // its soft flat shadow, then the soil: two front faces over a darker bottom edge, chunky like the app's cards
  o += `<path d="${slab(0.02, EDGE + 13, 0.64)}" fill="#7a5a48" opacity=".13"/>`;
  for (let k = 3; k >= 0; k--) o += `<path d="${slab(0.02, EDGE + k * 2, 0.64)}" fill="url(#${id}b)"/>`;
  for (let k = 0; k < 20; k++) o += `<path d="${slab(0.02, EDGE - k * 2, 0.64)}" fill="url(#${id}e)"/>`;
  o += `<g clip-path="url(#${id}k)" fill="none" stroke="#5a2f2c"><path d="${slab(0, 10)}" stroke-width="13" opacity=".16"/></g>`;
  o += `<path d="${lip}" fill="url(#${id}l)"/><path d="${slab(0, 3)}" fill="url(#${id}l)"/><path d="${slab()}" fill="url(#${id}t)"/><g clip-path="url(#${id}c)">`;
  for (let i = 0; i < N; i += 2) o += `<polygon points="${band(i)}" fill="#f4ffc4" opacity=".2"/>`;
  if (today >= 0) o += `<polygon points="${band(today)}" fill="#fffbd6" opacity=".55"/>`;
  kinds.forEach((k, q) => { if (k !== 'missed') return; const i = q % N, j = off + Math.floor(q / N); o += `<path d="${patch(i, j, 0.13)}" fill="#5e9c3f" transform="translate(0 1.6)" opacity=".5"/><path d="${patch(i, j, 0.14)}" fill="url(#${id}d)" stroke="#7f4c33" stroke-opacity=".35" stroke-width="1.6"/>`; });
  for (const [x, y, z] of shadows) o += `<ellipse cx="${n1(x + z * 0.2)}" cy="${n1(y + z * 0.05)}" rx="${n1(z * 0.46)}" ry="${n1(z * 0.17)}" transform="rotate(10 ${n1(x)} ${n1(y)})" fill="url(#${id}s)"/>`;
  o += `</g><path d="${slab(0.035)}" fill="none" stroke="${gold ? '#ffd454' : '#f3ffc9'}" stroke-width="${gold ? 3 : 1.8}" opacity="${gold ? 1 : 0.8}"/>`;
  // tufts and wild flowers where nothing stands: more of them the more has ever been done
  const taken = (i: number, j: number) => { const r = j - off, q = Math.floor(r) * N + i; return r >= 0 && r < count && ['plant', 'bud', 'missed', 'frost'].includes(kinds[q]); };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const a = R(), b = R(), q = R(), z = R(); if (taken(i, j) || taken(i, j + 0.5)) continue;
    const [x, y] = P(i + 0.25 + a * 0.5, j + 0.25 + b * 0.5), more = 0.18 + lv * 0.08;
    if (q < more) { o += flower(x, y - 4, 3.2, PETALS[Math.floor(z * PETALS.length)], '#ffc93c', 5); if (lv > 1) o += flower(x + 6, y - 1, 2.6, PETALS[Math.floor(q * 40) % PETALS.length], '#ffc93c', 4); }
    else if (q < more + 0.32) o += `<path d="M${n1(x - 3)},${n1(y + 1)}q-.4,-4 -2,-6M${n1(x)},${n1(y + 1)}q0,-5 .5,-8M${n1(x + 3)},${n1(y + 1)}q.4,-4 2,-5.5" stroke="#4fae4b" stroke-width="1.5" stroke-linecap="round" fill="none"/>`;
  }
  // the days, as round chips like the app's week: mint once everything due that day was done, white for today
  [...'MTWTFSS'].forEach((d, i) => {
    const [px, py] = P(i + 0.6, M), x = px + 1, y = py + 26, col = kinds.filter((_, q) => q % N === i), full = col.includes('plant') && !col.some(k => k === 'missed' || k === 'bud' || k === 'frost'), c = full ? 'full' : i === today ? 'now' : '';
    o += `<g class="isl-day ${c}"><circle cx="${n1(x)}" cy="${n1(y + 1.6)}" r="9" class="e"/><circle cx="${n1(x)}" cy="${n1(y)}" r="9"/><text x="${n1(x)}" y="${n1(y + 3.7)}" text-anchor="middle">${d}</text></g>`;
  });
  return o;
}

type Spot = { row: Row; c: Cell; q: number; x: number; y: number; w: number };
/** Where each plant stands and how wide its picture is, back to front */
function layout(rows: Row[]): Spot[] {
  const { off, TW, P } = geo(rows.length), room = [1.22, 1.22, 1.22, 1.16, 1.08][rows.length] ?? 1; // few habits: there's space for bigger plants
  return rows.flatMap((row, j) => row.cells.map((c, i): Spot => {
    const r = rng(i * 91 + j * 17 + 5), [x, y] = P(i + 0.5 + (r() - 0.5) * 0.08, j + off + 0.5 + (r() - 0.5) * 0.08);
    const big = c.kind === 'plant' ? PLANT[c.id!].size * growth(c.n!) * (PLANT[c.id!].low ? 0.62 : 0.95) : c.kind === 'bud' || c.kind === 'frost' ? 0.95 : 0;
    return { row, c, q: j * N + i, x, y, w: TW * big * room };
  })).sort((a, b) => a.y - b.y);
}

export const cellKey = (row: Row, c: Cell) => row.h.id + c.day;

export const Island = memo(function Island({ rows, today, gold, lv, picked, lit, onPick, opening }: {
  rows: Row[]; today: number; gold: boolean; lv: number; picked?: string; lit?: string; onPick?: (row: Row, c: Cell, at: { x: number; y: number }) => void; opening?: string[];
}) {
  const id = 'i' + useId().replace(/\W/g, ''), g = geo(rows.length), spots = useMemo(() => layout(rows), [rows]);
  const ground = useMemo(() => land(id, rows.length, rows.flatMap(r => r.cells.map(c => c.kind)), today, gold, lv, spots.filter(p => p.w).map(p => [p.x, p.y, p.w * 0.8])), [id, rows, today, gold, lv, spots]);
  const [rise, setRise] = useState(true); // the week's plants come up day by day when it's opened
  useEffect(() => { const t = setTimeout(() => setRise(false), 1300); return () => clearTimeout(t); }, []);
  const pc = (v: number, of: number) => `${((v / of) * 100).toFixed(2)}%`;
  const box = (p: Spot): CSSProperties => ({ left: pc(p.x - p.w / 2, W), top: pc(p.y - p.w * 1.18, g.H), width: pc(p.w, W), ['--n' as string]: `${(p.q % N) * 0.07 + Math.floor(p.q / N) * 0.03}s` }); // (the foot is at 236 of 260)
  /** The plant under the finger, front ones first; else the spot of ground there */
  const hit = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onPick) return;
    const b = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * W, y = ((e.clientY - b.top) / b.height) * g.H;
    const up = [...spots].reverse().find(p => p.w && Math.abs(x - p.x) < p.w * 0.3 && y < p.y + 4 && y > p.y - p.w * (p.c.kind === 'plant' && !PLANT[p.c.id!].low ? 1.05 : 0.7));
    const [cx, cy] = g.P(0, 0), a = (x - cx) / (g.TW / 2), c = (y - cy) / (g.TH / 2), i = Math.floor((a + c) / 2), j = Math.floor((c - a) / 2 - g.off);
    const p = up || (i >= 0 && i < N && j >= 0 && j < rows.length ? spots.find(z => z.q === j * N + i) : undefined);
    if (p && p.c.kind !== 'future') onPick(p.row, p.c, { x: p.x / W, y: (p.y - p.w * (p.c.kind === 'plant' ? PLANT[p.c.id!].low ? 0.75 : 1.05 : 0.85)) / g.H });
  };
  return (
    <div className={'isl' + (rise ? ' rise' : '')} style={{ aspectRatio: `${W} / ${g.H.toFixed(1)}` }} onClick={hit}>
      <svg viewBox={`0 0 ${W} ${g.H.toFixed(1)}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: ground }} />
      {spots.map(p => {
        const key = cellKey(p.row, p.c), nth = opening ? opening.indexOf(key) : -1, on = picked === key ? ' on' : lit === key ? ' lit' : '';
        if (p.c.kind === 'plant') return nth < 0
          ? <img key={key} className={'isl-p' + on} style={box(p)} src={plantPic(p.c.id!, p.row.bed)} alt="" draggable={false} />
          : <span key={key} className="isl-p isl-open" style={{ ...box(p), ['--d' as string]: `${0.35 + nth * 0.45}s` }}>
            <img className="b" src={plantPic('bud', p.row.bed)} alt="" /><img className="f" src={plantPic(p.c.id!, p.row.bed)} alt="" /><Burst bed={p.row.bed} />
          </span>;
        if (p.c.kind === 'bud') return <img key={key} className={'isl-p isl-bud' + on} style={{ ...box(p), animationDelay: `${-(p.q % 5) * 0.7}s` }} src={plantPic('bud', p.row.bed)} alt="" draggable={false} />;
        if (p.c.kind === 'frost') return <img key={key} className={'isl-p' + on} style={box(p)} src={FROST_PIC} alt="" draggable={false} />;
        return null;
      })}
      {rows.map((r, j) => { const [x, y] = g.P(N, j + g.off + 0.5); return <span key={r.h.id} className={'isl-icon' + (rows.length > 5 ? ' sm' : '')} style={{ left: pc(x + 1, W), top: pc(y + 26, g.H) }}><HabitIcon icon={r.h.icon} color={r.h.color} size={rows.length > 5 ? 16 : 19} /></span>; })}
      {lv > 2 && <><Butterfly x="13%" y="17%" c="#ff9a62" /><Butterfly x="84%" y="23%" c="#a98bff" late /></>}
    </div>
  );
});

/** The little burst of petals when a bud opens */
export function Burst({ bed }: { bed: string }) {
  return <i className="burst" data-bed={bed}>{Array.from({ length: 8 }, (_, k) => <i key={k} style={{ ['--a' as string]: `${k * 45 + 12}deg` }} />)}</i>;
}

function Butterfly({ x, y, c, late }: { x: string; y: string; c: string; late?: boolean }) {
  return <svg className={'isl-fly' + (late ? ' late' : '')} style={{ left: x, top: y }} width="26" height="22" viewBox="-13 -11 26 22" aria-hidden="true">
    <path d="M0,0C-3,-9 -13,-9 -10,-1C-9,2 -4,2 0,0C-6,1 -8,8 -3,7C-1,6 0,3 0,0Z" fill={c} /><path d="M0,0C3,-9 13,-9 10,-1C9,2 4,2 0,0C6,1 8,8 3,7C1,6 0,3 0,0Z" fill={c} opacity=".8" /><path d="M0,-3V5" stroke="#5a3a4a" strokeWidth="1.4" strokeLinecap="round" />
  </svg>;
}
