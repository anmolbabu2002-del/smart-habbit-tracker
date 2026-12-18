// Quiet things that make a long-kept garden feel lived in, without asking for attention:
// - landmarks that appear one by one as the garden's votes add up (a bench, a birdhouse, a pond,
//   a rose arch over the path, a windmill on the far hills), dressed for the season
// - now and then a visitor (a robin, a rabbit, a snail, a deer at dusk, an owl at night): about
//   half the days, the same one all day, no sound, no note. Touch it and it slips away.
import type { Season } from '../lib/gardenArt';

export type MarkId = 'bench' | 'birdhouse' | 'pond' | 'arch' | 'windmill';
/** where a landmark stands: z along the path, which side, how far out from the path's edge and its
 *  size (both in path widths), and how far down its picture the ground is */
export type Mark = { id: MarkId; min: number; z: number; side: 1 | -1; off: number; w: number; base: number; line: string };

export const MARKS: Mark[] = [
  { id: 'bench', min: 40, z: 0.44, side: 1, off: 0.2, w: 0.17, base: 0.93, line: 'A bench appeared by the path' },
  { id: 'birdhouse', min: 120, z: 0.64, side: 1, off: 0.56, w: 0.075, base: 0.98, line: 'Someone put up a birdhouse' },
  { id: 'pond', min: 250, z: -0.02, side: 1, off: 0.03, w: 0.25, base: 0.6, line: 'A little pond filled up' },
  { id: 'arch', min: 450, z: 0.66, side: 1, off: 0, w: 0.4, base: 0.985, line: 'Roses climbed an arch over the path' },
  { id: 'windmill', min: 800, z: 0, side: 1, off: 0, w: 0, base: 1, line: 'A windmill turns on the far hills' }
];

const devParam = (k: string) => import.meta.env.DEV ? new URLSearchParams(location.search).get(k) : null;
/** the landmarks a garden with this many votes has (?marks=5 shows them all, for checking) */
export function marksFor(total: number) {
  const q = devParam('marks');
  return q != null ? MARKS.slice(0, +q) : MARKS.filter(m => total >= m.min);
}

export type Visitor = 'robin' | 'rabbit' | 'snail' | 'deer' | 'owl';
type Period = 'dawn' | 'day' | 'golden' | 'dusk' | 'night';
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
/** today's visitor, if any: about half the days, picked from who's out at this time of day */
export function visitorFor(day: string, period: Period, season: Season): Visitor | null {
  const q = devParam('visitor');
  if (q) return q === 'none' ? null : q as Visitor;
  if (hash(day + 'v') > 0.5) return null;
  const who: Visitor[] = period === 'night' ? ['owl']
    : period === 'dusk' ? ['deer', 'rabbit']
    : period === 'dawn' || period === 'golden' ? ['deer', 'robin', 'rabbit']
    : season === 'winter' ? ['robin', 'rabbit'] : ['robin', 'rabbit', 'snail'];
  return who[Math.floor(hash(day + period + 'w') * who.length)];
}

const WOOD = '#6b4a33', SNOW = '#f7fafd';

export function MarkArt({ id, season }: { id: MarkId; season: Season }) {
  const winter = season === 'winter';
  if (id === 'bench') return (
    <svg viewBox="0 0 100 62" className="gx-art">
      <ellipse cx="50" cy="58" rx="44" ry="4" fill="rgba(20, 40, 25, 0.16)" />
      <path d="M15 40 L13 57 M85 40 L87 57 M24 42 L24 55 M76 42 L76 55 M19 40 L17 7 M81 40 L83 7" stroke={WOOD} strokeWidth="4.5" strokeLinecap="round" fill="none" />
      <path d="M9 8.5 Q50 6.5 91 8.5 L90.5 17 Q50 15.5 9.5 17 Z" fill="#bd8554" stroke={WOOD} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9.5 21 Q50 19.5 90.5 21 L90 29.5 Q50 28 10 29.5 Z" fill="#c78f5b" stroke={WOOD} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M5 35.5 Q50 32.5 95 35.5 L93 44 Q50 41.5 7 44 Z" fill="#d6a06a" stroke={WOOD} strokeWidth="1.6" strokeLinejoin="round" />
      {winter && <path d="M7 35.5 Q30 30 50 32 Q72 30 93 35 Q72 34.5 50 35 Q28 34.5 7 35.5 Z M10 8.5 Q50 3 90 8.5 Q50 7 10 8.5 Z" fill={SNOW} />}
    </svg>
  );
  if (id === 'birdhouse') return (
    <svg viewBox="0 0 40 112" className="gx-art">
      <ellipse cx="20" cy="109" rx="9" ry="2.5" fill="rgba(20, 40, 25, 0.16)" />
      <path d="M18 50 L18.5 109 L21.5 109 L22 50 Z" fill="#8a6447" stroke={WOOD} strokeWidth="1.2" />
      <path d="M8 26 Q20 24 32 26 L31.5 52 Q20 53.5 8.5 52 Z" fill="#efdcb8" stroke={WOOD} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="20" cy="36" r="4.2" fill="#4a3427" />
      <path d="M15 45 L25 45" stroke={WOOD} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M3.5 28.5 Q12 16 20 7 Q28 16 36.5 28.5 Q20 26 3.5 28.5 Z" fill={winter ? '#b2604a' : '#7f9c6e'} stroke={WOOD} strokeWidth="1.5" strokeLinejoin="round" />
      {winter && <path d="M5 27 Q12 15 20 7.5 Q28 15 35 27 Q30 22 27 23 Q24 17 20 13 Q16 18 13 22 Q9 21 5 27 Z" fill={SNOW} />}
    </svg>
  );
  if (id === 'pond') return (
    <svg viewBox="0 0 120 40" className="gx-art">
      <defs>
        <radialGradient id="gx-water" cx="50%" cy="40%" r="60%"><stop offset="0" stopColor={winter ? '#eef4fa' : '#9fd6e6'} /><stop offset="1" stopColor={winter ? '#c9dbea' : '#5fb2cc'} /></radialGradient>
      </defs>
      <path d="M6 22 Q8 8 40 6 Q80 3 108 10 Q120 18 110 29 Q86 38 48 36 Q10 35 6 22 Z" fill="#a9a196" opacity="0.55" />
      <path d="M10 22 Q12 11 42 9 Q80 7 104 13 Q113 19 106 27 Q84 34 50 33 Q14 32 10 22 Z" fill="url(#gx-water)" />
      {winter ? <path d="M30 20 L46 17 L52 24 M70 14 L78 21 L92 19" stroke="#ffffff" strokeWidth="1.1" fill="none" strokeLinecap="round" opacity="0.9" />
        : <>
          <path className="gx-shimmer" d="M34 15 Q46 13 58 15 M66 24 Q76 22 86 24" stroke="#ffffff" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <path d="M24 23 a6 3 0 1 0 12 0 a6 3 0 1 0 -12 0 Z M30 23 L35 21" fill="#5d9c5a" stroke="#4b8649" strokeWidth="0.8" />
          <path d="M80 16 a5 2.4 0 1 0 10 0 a5 2.4 0 1 0 -10 0 Z" fill="#6aa966" stroke="#4b8649" strokeWidth="0.8" />
          <path d="M90 26 a4 2 0 1 0 8 0 a4 2 0 1 0 -8 0 Z" fill="#5d9c5a" stroke="#4b8649" strokeWidth="0.8" />
          {season !== 'autumn' && <g transform="translate(31 21.5)"><ellipse rx="2.6" ry="1.6" fill="#f4a6bd" /><ellipse rx="1.2" ry="0.8" fill="#ffe08a" /></g>}
        </>}
      {[[8, 21], [12, 29], [22, 34], [96, 33], [110, 22], [104, 12], [60, 6]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx={3.4} ry={2} fill={winter ? '#e7edf3' : '#b9b2a8'} stroke="#8f877c" strokeWidth="0.6" />)}
    </svg>
  );
  if (id === 'arch') {
    const flower = season === 'spring' ? '#f4a6bd' : season === 'summer' ? '#e8657a' : season === 'autumn' ? '#e59a3f' : null;
    const leaf = season === 'autumn' ? '#c9933f' : season === 'winter' ? '#7d8f7f' : '#5aa05f';
    const along = Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (i / 14); return [50 - Math.cos(a) * 40, 34 - Math.sin(a) * 27] as const; });
    return (
      <svg viewBox="0 0 100 122" className="gx-art">
        <ellipse cx="10" cy="119" rx="6" ry="2" fill="rgba(20, 40, 25, 0.18)" /><ellipse cx="90" cy="119" rx="6" ry="2" fill="rgba(20, 40, 25, 0.18)" />
        <path d="M7 119 L7 34 Q7 4 50 4 Q93 4 93 34 L93 119 M13 119 L13 35 Q13 11 50 11 Q87 11 87 35 L87 119" stroke={WOOD} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M7 119 L7 34 Q7 4 50 4 Q93 4 93 34 L93 119" stroke="#c99a6a" strokeWidth="1" fill="none" />
        {[50, 70, 90, 110].map(y => <path key={y} d={`M7 ${y} L13 ${y - 8} M87 ${y} L93 ${y - 8}`} stroke={WOOD} strokeWidth="1.4" />)}
        <path d="M10 118 Q14 100 9 86 Q5 70 11 56 Q15 42 12 30 M90 118 Q86 100 91 86 Q95 70 89 56 Q85 42 88 30" stroke={season === 'winter' ? '#7b6a5a' : '#4f8a4c'} strokeWidth="1.3" fill="none" />
        {along.map(([x, y], i) => <ellipse key={i} cx={x + (i % 2 ? 2 : -2)} cy={y + (i % 3) - 1} rx="3.2" ry="2" transform={`rotate(${i * 23} ${x} ${y})`} fill={leaf} opacity={season === 'winter' ? 0.5 : 1} />)}
        {[96, 78, 62, 46].map((y, i) => <g key={y}><ellipse cx={i % 2 ? 7 : 12} cy={y} rx="3" ry="1.8" fill={leaf} /><ellipse cx={i % 2 ? 92 : 88} cy={y + 6} rx="3" ry="1.8" fill={leaf} /></g>)}
        {flower && along.filter((_, i) => i % 3 === 1).map(([x, y], i) => <g key={i}><circle cx={x} cy={y + 1} r="2.6" fill={flower} /><circle cx={x} cy={y + 1} r="1" fill="#fff3c4" opacity="0.8" /></g>)}
        {flower && [[11, 70], [89, 84], [9, 98]].map(([x, y], i) => <circle key={'f' + i} cx={x} cy={y} r="2.4" fill={flower} />)}
        {season === 'winter' && <path d="M8 33 Q8 3 50 3 Q92 3 92 33 Q90 9 50 8 Q10 9 8 33 Z" fill={SNOW} />}
      </svg>
    );
  }
  // the windmill, small on the far hills; its sails turn very slowly
  return (
    <svg viewBox="0 0 40 60" className="gx-art">
      <path d="M14 58 L16.5 22 L23.5 22 L26 58 Z" fill={winter ? '#e9eef5' : '#efe5d2'} stroke="#8a7a68" strokeWidth="0.9" strokeLinejoin="round" />
      <path d="M14.5 23 Q20 14 25.5 23 Z" fill="#a9584a" />
      <rect x="18.4" y="48" width="3.2" height="10" rx="1.4" fill="#8a6a50" />
      <g className="gx-sails">
        {[0, 90, 180, 270].map(a => <g key={a} transform={`rotate(${a} 20 20)`}><path d="M19.2 20 L19.2 2 L20.8 2 L20.8 20 Z" fill="#7a6656" /><path d="M20.8 3.5 L25.5 3.5 L25.5 15 L20.8 15 Z" fill="#f6efe2" stroke="#7a6656" strokeWidth="0.6" /></g>)}
        <circle cx="20" cy="20" r="1.6" fill="#5c4a3e" />
      </g>
    </svg>
  );
}

/** how big each visitor is (in path widths) and how far down its picture its feet are */
export const VISITOR_SIZE: Record<Visitor, { w: number; base: number }> = {
  robin: { w: 0.06, base: 0.95 }, rabbit: { w: 0.085, base: 0.96 }, snail: { w: 0.055, base: 0.92 }, deer: { w: 0.15, base: 0.97 }, owl: { w: 0.06, base: 0.97 }
};

export function VisitorArt({ who, season }: { who: Visitor; season: Season }) {
  if (who === 'robin') return (
    <svg viewBox="0 0 30 26" className="gx-art">
      <g className="gx-robin-body">
        <path d="M3 13 L-1 9 L1 15 Z" fill="#6d5546" />
        <ellipse cx="13" cy="15" rx="9" ry="7" fill="#8a6c58" />
        <path d="M12 10 Q20 10 20.5 16 Q19 21 13 21 Q16 16 12 10 Z" fill="#e07a4f" />
        <g className="gx-robin-head"><circle cx="20" cy="9" r="5" fill="#8a6c58" /><path d="M19 9 Q22 13 18 14 Q16.5 11 19 9 Z" fill="#e07a4f" /><circle cx="21.4" cy="7.8" r="1" fill="#1d1712" /><path d="M24.5 8.6 L28 9.4 L24.5 10.4 Z" fill="#e3a64a" /></g>
        <path d="M8 14 Q11 11 15 14" stroke="#6d5546" strokeWidth="1" fill="none" />
      </g>
      <path d="M12 21.5 L11 25 M15 21.5 L15 25" stroke="#7a5a3a" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
  if (who === 'rabbit') {
    const fur = season === 'winter' ? '#f2efe9' : '#b99d82', edge = season === 'winter' ? '#cfc7bb' : '#8e745c';
    return (
      <svg viewBox="0 0 40 40" className="gx-art">
        <ellipse cx="19" cy="38" rx="13" ry="2" fill="rgba(20, 40, 25, 0.16)" />
        <ellipse cx="17" cy="28" rx="11" ry="9.5" fill={fur} stroke={edge} strokeWidth="0.9" />
        <circle cx="6.5" cy="29" r="3.6" fill="#fbf8f3" />
        <g className="gx-ears"><path d="M24 13 Q21 2 24.5 1 Q27.5 2 26.5 13 Z" fill={fur} stroke={edge} strokeWidth="0.9" /><path d="M27 13 Q28 3 31.5 3.5 Q33.5 5 29.5 14 Z" fill={fur} stroke={edge} strokeWidth="0.9" /><path d="M24.6 11 Q23.4 4 24.8 3 Q26 4.5 25.6 11 Z" fill="#efc3c0" /></g>
        <ellipse cx="27" cy="19" rx="7.2" ry="6.4" fill={fur} stroke={edge} strokeWidth="0.9" />
        <circle cx="29.5" cy="18" r="1.15" fill="#1d1712" /><circle cx="33.6" cy="20.6" r="0.9" fill="#d98c8c" />
        <ellipse cx="22" cy="36" rx="4.5" ry="1.8" fill={fur} stroke={edge} strokeWidth="0.8" />
      </svg>
    );
  }
  if (who === 'snail') return (
    <svg viewBox="0 0 30 18" className="gx-art">
      <g className="gx-snail-body"><path d="M4 16 Q12 13.5 25 15 Q28 15.5 27 12 L25 7 M25.6 8.5 L28 4.5" stroke="#bda98c" strokeWidth="2.4" fill="none" strokeLinecap="round" /><path d="M2 16.5 Q14 15 26.5 16" stroke="#cdbb9f" strokeWidth="2" strokeLinecap="round" /><circle cx="25" cy="6.5" r="0.9" fill="#4a3a2e" /><circle cx="28" cy="4" r="0.9" fill="#4a3a2e" /></g>
      <circle cx="13" cy="9.5" r="6.8" fill="#d79a5e" stroke="#9c6538" strokeWidth="0.9" />
      <path d="M13 9.5 m-1 0 a1 1 0 1 1 2 0 a2.4 2.4 0 1 1 -4.2 -1 a4 4 0 1 1 6.5 4" stroke="#9c6538" strokeWidth="0.9" fill="none" strokeLinecap="round" />
    </svg>
  );
  if (who === 'deer') return (
    <svg viewBox="0 0 50 46" className="gx-art">
      <ellipse cx="24" cy="44.5" rx="17" ry="1.6" fill="rgba(20, 40, 25, 0.14)" />
      <path d="M11 30 L10 44 M15 31 L15.5 44 M31 31 L31.5 44 M35 30 L36 44" stroke="#8d6342" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 22 Q9 16 18 16 L32 16 Q39 16 39 23 Q38 31 30 31.5 L16 31.5 Q8 31 8 22 Z" fill="#b07d52" />
      <path d="M8.5 20 Q5 18 6 22 Z" fill="#f1e6d6" />
      {[[16, 21], [21, 19.5], [26, 21.5], [20, 24.5]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="0.9" fill="#f1e6d6" opacity="0.9" />)}
      <g className="gx-deer-head">
        <path d="M33 18 Q36 10 39 7 L43 9 Q40 14 37 21 Z" fill="#b07d52" />
        <path d="M38 5 Q42 3 47 6 Q46 10 43 10.5 L39.5 9 Q37 7.5 38 5 Z" fill="#b07d52" />
        <path d="M39.5 5.5 L37 2 M38.4 3.6 L36 3.4" stroke="#7a5638" strokeWidth="0.9" strokeLinecap="round" />
        <circle cx="42.2" cy="6.4" r="0.8" fill="#1d1712" /><circle cx="46.6" cy="6.9" r="0.8" fill="#1d1712" />
      </g>
    </svg>
  );
  return ( // owl
    <svg viewBox="0 0 26 30" className="gx-art">
      <path d="M4 10 Q3 2 7 4 L9 7 L17 7 L19 4 Q23 2 22 10 Q24 24 13 28.5 Q2 24 4 10 Z" fill="#8a6c55" stroke="#5f4a3a" strokeWidth="0.8" />
      <path d="M7 19 Q13 27 19 19 Q17 25 13 26 Q9 25 7 19 Z" fill="#c9ad8e" />
      <g className="gx-owl-eyes"><circle cx="9.3" cy="12.4" r="3.6" fill="#f3e6c8" /><circle cx="16.7" cy="12.4" r="3.6" fill="#f3e6c8" /><circle cx="9.3" cy="12.4" r="1.9" fill="#f2b43c" /><circle cx="16.7" cy="12.4" r="1.9" fill="#f2b43c" /><circle cx="9.3" cy="12.4" r="0.9" fill="#1d1712" /><circle cx="16.7" cy="12.4" r="0.9" fill="#1d1712" /></g>
      <path d="M12 14.5 L13 17 L14 14.5 Z" fill="#d9993a" />
    </svg>
  );
}
