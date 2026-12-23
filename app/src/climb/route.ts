// The way up: where the ledges are and how each part is climbed. The same day always gives the same
// way, so opening it again shows the same mountain. The mountain decides how a part is climbed, never
// the habit: habits can be anything, ticked in any order.
import { partAt, partsOf, type Today } from '../lib/climb';
import type { Way } from './look';

export type P = [number, number];
export type Node = { x: number; y: number; camp: boolean; lit?: boolean; way: Way | null; day: string; k: number; w: number };
export const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const seedOf = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };

const RISE: Record<Way, number> = { stones: 126, ladder: 142, bridge: 74, rope: 150, trail: 150 };
const LO = 92, HI = 298;
/** One day of ledges above `from`: `n` of its `of` parts, ending in a camp if they're all there */
function dayOf(day: string, of: number, n: number, from: Node, ways: Way[]): Node[] {
  const R = rng(seedOf(day)), out: Node[] = [];
  let a = from, last: Way | null = null, pool: Way[] = [];
  for (let k = 1; k <= n; k++) {
    if (!pool.length) pool = [...ways].map(w => [R(), w] as const).sort((p, q) => p[0] - q[0]).map(p => p[1]);
    let i = pool.findIndex(w => w !== last); if (i < 0) i = 0;
    const way: Way = pool.splice(i, 1)[0], camp = k === of && n === of, side = a.x < 195 ? 1 : -1;
    let x = way === 'bridge' ? a.x + side * (152 + R() * 24) : way === 'rope' || way === 'ladder' ? a.x + (R() < 0.5 ? 1 : -1) * (20 + R() * 22) : way === 'trail' ? 195 + side * (30 + R() * 50) : a.x + side * (88 + R() * 34);
    x = Math.max(camp ? 112 : LO, Math.min(camp ? 278 : HI, x));
    if ((way === 'rope' || way === 'ladder') && Math.abs(x - a.x) < 14) x = a.x + (a.x > 195 ? -30 : 30);
    const b: Node = { x, y: a.y - RISE[way] - (camp ? 14 : 0), camp, way, day, k, w: camp ? 178 : 104 };
    out.push(b); a = b; last = way;
  }
  return out;
}

export type Route = { nodes: Node[]; base: number; at: number; of: number };
/** The last days, today and the start of tomorrow. y = 0 is where today begins; nodes[base] is that ledge. */
export function routeOf(t: Today, past: { day: string; done: number; of: number }[], ways: Way[]): Route {
  const days = [...past].reverse(), first: Node = { x: 195, y: 0, camp: true, lit: true, way: null, day: 'start', k: 0, w: 178 };
  let nodes = [first];
  for (const d of days) { const parts = partsOf(d.of), add = dayOf(d.day, parts, partAt(d.done, d.of), nodes.at(-1)!, ways); if (add.length) { add.at(-1)!.lit = d.done === d.of; nodes.push(...add); } }
  const base = nodes.length - 1, dy = nodes[base].y, parts = partsOf(t.of || 5);
  const now = dayOf(t.day, parts, parts, nodes[base], ways), next = dayOf(t.day + '+', 5, 4, now.at(-1)!, ways);
  nodes = [...nodes, ...now, ...next].map(n => ({ ...n, y: n.y - dy }));
  return { nodes, base, at: partAt(t.done, t.of), of: parts };
}

// ── the shape of each way, shared by its picture and the move ──
export const stonesOf = (a: Node, b: Node): P[] => [0.27, 0.5, 0.73].map((t, k) => [a.x + (b.x - a.x) * t + (k % 2 ? 8 : -6), a.y + (b.y - a.y) * t + 4]);
export function bridgeOf(a: Node, b: Node) {
  const s = b.x > a.x ? 1 : -1, A: P = [a.x + s * (a.w / 2 - 8), a.y + 1], B: P = [b.x - s * (b.w / 2 - 5), b.y + 3], C: P = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + 26];
  return { A, B, s, at: (t: number): P => [(1 - t) ** 2 * A[0] + 2 * t * (1 - t) * C[0] + t * t * B[0], (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * C[1] + t * t * B[1]], d: (o: number) => `M${A[0]},${A[1] - o}Q${C[0]},${C[1] - o} ${B[0]},${B[1] - o}` };
}
export const ropeOf = (a: Node, b: Node) => ({ x: b.x + (a.x < b.x ? -1 : 1) * (b.w / 2 - 20), y0: b.y + 4, y1: a.y - 16 });
export const ladderOf = (a: Node, b: Node) => ({ x: Math.max(a.x - a.w / 2 + 16, Math.min(a.x + a.w / 2 - 16, b.x + (a.x < b.x ? -1 : 1) * (b.w / 2 - 14))), y0: b.y + 2, y1: a.y - 2 });
export function trailOf(a: Node, b: Node) { const s = a.x > 195 ? -1 : 1, far = 195 + s * 118; return `M${a.x},${a.y}C${a.x - s * 26},${a.y - 60} ${far - s * 20},${a.y - 34} ${far},${a.y - 84}S${b.x + s * 66},${b.y - 4} ${b.x},${b.y}`; }
