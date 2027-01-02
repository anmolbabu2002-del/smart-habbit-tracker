// What the habits have come to since the first tick: 640 pages, 41 times. It only ever goes up. Each day counts what the
// habit was called when it was done (it can grow: 10 pages, later 11), so nothing is made up.
import { improveOf } from './improve';
import type { State, Habit } from './types';

const UNITS: [RegExp, string, string, number][] = [ // what's written after the number, one, many, times
  [/^pages?\b/, 'page', 'pages', 1], [/^(hours?|hrs?|h)\b/, 'hour', 'hours', 60], [/^(minutes?|mins?|m)\b/, 'minute', 'minutes', 1],
  [/^(km|kms|kilomet(er|re)s?)\b/, 'km', 'km', 1], [/^miles?\b/, 'mile', 'miles', 1], [/^steps?\b/, 'step', 'steps', 1], [/^words?\b/, 'word', 'words', 1],
  [/^push[- ]?ups?\b/, 'push-up', 'push-ups', 1], [/^pull[- ]?ups?\b/, 'pull-up', 'pull-ups', 1], [/^sit[- ]?ups?\b/, 'sit-up', 'sit-ups', 1], [/^squats?\b/, 'squat', 'squats', 1],
  [/^glass(es)?\b/, 'glass', 'glasses', 1], [/^(lit(er|re)s?|l)\b/, 'litre', 'litres', 1], [/^(problems?|questions?)\b/, 'problem', 'problems', 1], [/^chapters?\b/, 'chapter', 'chapters', 1], [/^lessons?\b/, 'lesson', 'lessons', 1]
];
/** The amount in a habit's name: "Read 20 pages" → 20 pages; "Walk 10k steps"; "20-30 min" counts as 20 */
export function amountIn(text: string): { n: number; one: string; many: string } | null {
  const x = text.toLowerCase().replace(/(\d),(\d{3})/g, '$1$2');
  for (const m of x.matchAll(/(\d+(?:\.\d+)?)(k?)(?:\s*(?:-|–|to)\s*\d+(?:\.\d+)?k?)?\s*/g)) {
    const rest = x.slice(m.index! + m[0].length), n = Number(m[1]) * (m[2] ? 1000 : 1), u = UNITS.find(q => q[0].test(rest));
    if (!n) continue;
    if (u) return u[3] === 60 ? { n: n * 60, one: 'minute', many: 'minutes' } : { n, one: u[1], many: u[2] };
    if (m[2] && /^($|\W)/.test(rest)) { if (/\brun|jog/.test(x)) return { n: n / 1000, one: 'km', many: 'km' }; if (/walk|step/.test(x)) return { n, one: 'step', many: 'steps' }; }
  }
  return null;
}
const say = (n: number, one: string, many: string) => {
  if (one === 'minute' && n >= 120) { n /= 60; one = 'hour'; many = 'hours'; }
  const r = n >= 100 ? Math.round(n) : Math.round(n * 10) / 10;
  return `${r.toLocaleString('en')} ${r === 1 ? one : many}`;
};
export type Sum = { h: Habit; total: string; sub: string };
/** Every habit done at least once, the ones with an amount first, then the most done */
export function sums(s: State): Sum[] {
  const steps = improveOf(s).steps;
  return s.habits.map(h => {
    const mine = steps.filter(x => x.habit === h.id), pass = new Set(h.passDays || []), days = h.history.filter(d => !pass.has(d)), now = amountIn(h.name); if (!days.length) return null;
    const on = (d: string) => { const later = mine.find(x => x.day >= d); return amountIn(later ? later.from : h.name); };
    const amts = days.map(on), same = now && amts.every(a => a && a.one === now.one), times = days.length;
    return same ? { h, total: say(amts.reduce((a, x) => a + x!.n, 0), now.one, now.many), sub: h.name.trim(), k: times + 1e5 } : { h, total: say(times, 'time', 'times'), sub: h.name.trim(), k: times };
  }).filter(x => !!x).sort((a, b) => b!.k - a!.k).map(x => { const { k: _k, ...r } = x!; return r; });
}
