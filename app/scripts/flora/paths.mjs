// Works out the eight orders habits grow plants in (src/lib/plantPaths.ts): node scripts/flora/paths.mjs
// Every order goes from simple to grand. At any number of ticks a habit grows its newest two low
// plants and its newest tree (two trees from 100 on), and the eight share as few of those as can be.
import { writeFileSync } from 'fs';
const w = s => s.split(' ');
const LOW = [[w('tulips daisies poppies lavender bluebells sunflower iris allium lilies hydrangea dahlia foxglove hibiscus hearts'), [0, 0, 2, 4, 7, 10, 14, 21, 28, 35, 42, 55, 70, 85]],
  [w('roses peonies toadstools cactus succulent orchid lotus paradise bonsai protea'), [100, 120, 145, 170, 200, 240, 280, 330, 400, 470]]];
const TREE = [[w('oak pine birch poplar fruit palm bamboo topiary clematis umbrella'), [12, 17, 24, 32, 45, 60, 77, 92, 110, 130]],
  [w('cherry maple magnolia silk arch weeping dragon baobab'), [155, 180, 210, 225, 255, 270, 300, 320]],
  // the ones out of a story are rare: only after most of a year
  [w('treehouse lanterns crystal moon phoenix'), [345, 420, 450, 610, 670]]];
const LAST = [['starlight', 365], ['golden', 500], ['galaxy', 730]], LANES = 8;
let q = 20261223; const R = () => { q = (q + 0x6d2b79f5) | 0; let t = Math.imul(q ^ (q >>> 15), 1 | q); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mixed = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function solve(groups, wide, first) {
  const at = groups.flatMap(g => g[1]), n = at.length, part = groups.flatMap((g, k) => g[0].map(() => k)), from = groups.map((_, k) => part.indexOf(k));
  const near = (A, B, i) => { let c = 0; const k = wide(at[i]); for (let x = Math.max(0, i - k + 1); x <= i; x++) for (let y = Math.max(0, i - k); y <= Math.min(n - 1, i + 1); y++) if (A[x] === B[y]) c += y > i - k && y <= i ? 8 : 1; return c; };
  const pair = (A, B) => { let c = 0; for (let i = first; i < n; i++) c += near(A, B, i) + near(B, A, i); return c; };
  let best = null;
  for (let go = 0; go < 6; go++) {
    const P = Array.from({ length: LANES }, () => groups.flatMap(g => mixed(g[0]))); const of = (a, L) => P.reduce((s, B, b) => s + (b === a ? 0 : pair(L, B)), 0);
    for (let T = 30, i = 0; i < 60000; i++, T *= 0.9999) { const a = Math.floor(R() * LANES), g = part[Math.floor(R() * n)], lo = from[g], hi = from[g + 1] ?? n, x = lo + Math.floor(R() * (hi - lo)), y = lo + Math.floor(R() * (hi - lo)); if (x === y) continue; const L = [...P[a]]; [L[x], L[y]] = [L[y], L[x]]; const d = of(a, L) - of(a, P[a]); if (d <= 0 || R() < Math.exp(-d / T)) P[a] = L; }
    const c = P.reduce((s, A, a) => s + of(a, A), 0); if (!best || c < best[0]) best = [c, P];
  }
  console.log('overlap left:', best[0]); return best[1].map(L => L.map((id, i) => [id, at[i]]));
}
const low = solve(LOW, () => 2, 1), tree = solve(TREE, n => n < 100 ? 1 : 2, 0);
const all = low.map((L, i) => [...L, ...tree[i], ...LAST].sort((a, b) => a[1] - b[1]));
writeFileSync(new URL('../../src/lib/plantPaths.ts', import.meta.url), `// Made by scripts/flora/paths.mjs. Eight orders to grow the plants in: a habit follows one, so habits\n// side by side grow different plants. "id:n" = the plant opens once the habit was done n times.\nexport const PATHS = [\n${all.map(L => `  '${L.map(p => p.join(':')).join(' ')}'`).join(',\n')}\n];\n`);
