// The streak flame: ten forms, one per milestone (see lib/streak.ts). Each is a small 2.5D
// scene: a flame with thickness (a darker back face), a lit and a shaded side, a glowing core,
// sitting on its own base that grows with it: a lone coal (no flame yet), a spark off a coal, a
// teepee of sticks, logs in a ring of stones, glowing cracked ground, crystals, wings, a sun,
// orbits, a galaxy. Every form changes the shape, the colour or the base, so each one reads as new. No face: it's a badge, not a second mascot.
import type { ReactNode } from 'react';
import { useId } from 'react';
import { STAGES } from '../lib/streak';

// flame outlines: bottom centre at (60, 110), about 64 wide and 100 tall
const F1 = 'M60 10 C66 30 92 44 92 74 C92 96 78 110 60 110 C42 110 28 96 28 74 C28 50 54 34 60 10 Z';
const F2 = 'M46 2 C54 22 64 32 64 46 C69 36 74 26 82 14 C94 34 96 56 93 74 C91 96 78 110 60 110 C42 110 27 96 27 74 C27 48 42 30 46 2 Z';
const F3 = 'M60 6 C64 22 72 30 78 38 C80 30 82 24 82 16 C94 32 98 52 96 72 C94 96 80 110 60 110 C40 110 26 96 24 72 C22 52 26 32 38 16 C38 24 40 30 42 38 C48 30 56 22 60 6 Z';
const FW = 'M66 2 C58 18 70 28 76 38 C81 30 81 21 78 13 C93 30 99 50 97 72 C95 96 80 110 60 110 C40 110 25 96 23 72 C22 58 27 45 35 35 C35 43 38 49 43 54 C40 36 48 16 66 2 Z';
const F5 = 'M60 2 C64 16 70 24 74 32 C77 24 79 17 79 10 C88 20 92 30 93 40 C97 36 100 31 102 25 C108 42 107 58 103 72 C99 95 82 110 60 110 C38 110 21 95 17 72 C13 58 12 42 18 25 C20 31 23 36 27 40 C28 30 32 20 41 10 C41 17 43 24 46 32 C50 24 56 16 60 2 Z';
// the shaded right side of a flame (clipped to its outline)
const SHADE = 'M60 -4 C74 24 50 60 64 112 L130 112 L130 -4 Z';

type Pal = { hi: string; lo: string; deep: string; mid: string; core: string; glow: string };
const PAL: Pal[] = [
  { hi: '#ffb36b', lo: '#ff7a2e', deep: '#c24a16', mid: '#ffd36b', core: '#fff3c4', glow: '#ff8a3c' },  // ember
  { hi: '#ffe27a', lo: '#ffa31f', deep: '#d9700a', mid: '#fff2a8', core: '#ffffff', glow: '#ffc23c' },  // spark
  { hi: '#ffb052', lo: '#ff6a1f', deep: '#c44612', mid: '#ffc93a', core: '#fff4b8', glow: '#ff8c42' },  // flame
  { hi: '#ff9c4f', lo: '#ff4f26', deep: '#b8300f', mid: '#ffe066', core: '#ffffff', glow: '#ff6a2e' },  // blaze
  { hi: '#ff5f8f', lo: '#d90f4a', deep: '#7a0628', mid: '#ff8a3c', core: '#ffe680', glow: '#ff2e6a' },  // wildfire
  { hi: '#6fd4ff', lo: '#1676f0', deep: '#0c47a8', mid: '#9be8ff', core: '#f2fdff', glow: '#1cb0f6' },  // azure
  { hi: '#ff8fd0', lo: '#b04ae8', deep: '#6a1fa8', mid: '#ffb36b', core: '#fff1e0', glow: '#c060f0' },  // phoenix
  { hi: '#fff6c8', lo: '#ffd23a', deep: '#d97a00', mid: '#ffffff', core: '#ffffff', glow: '#ffc800' },  // solar
  { hi: '#c7a8ff', lo: '#6a3ff0', deep: '#3b1ca8', mid: '#8fe4ff', core: '#ffffff', glow: '#a07bff' },  // supernova
  { hi: '#d6c8ff', lo: '#8a5cff', deep: '#3a1fa0', mid: '#ff9ae0', core: '#ffffff', glow: '#7a5cf0' }   // eternal
];

// where each form's flame sits: outline, size, how far its bottom is lifted off the ground
const BODY: { d: string; s: number; lift: number }[] = [
  { d: F1, s: 0, lift: 0 },       // ember: no flame yet
  { d: F1, s: 0.4, lift: 22 },    // spark: a small bright drop
  { d: F2, s: 0.72, lift: 16 },   // flame: two tongues
  { d: F3, s: 0.76, lift: 16 },   // blaze: three, white-hot inside
  { d: FW, s: 0.86, lift: 12 },
  { d: F5, s: 0.7, lift: 22 },
  { d: F5, s: 0.62, lift: 22 },
  { d: F5, s: 0.6, lift: 22 },
  { d: F5, s: 0.58, lift: 24 },
  { d: F5, s: 0.58, lift: 24 }
];

// a perfect streak: the fire turns gold (later forms keep their own colours, in a ring of gold)
const GOLD: Pal = { hi: '#ffd93b', lo: '#f0a000', deep: '#b87300', mid: '#ffe98a', core: '#fffbe0', glow: '#ffc800' };

/** Each form's own colour, for things drawn around it (the evolution ring) */
export const STAGE_GLOW = PAL.map(p => p.glow);

/** A four-pointed twinkle */
const twinkle = (x: number, y: number, r: number) => `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`;

const place = (s: number, lift: number) => `translate(0 ${-lift}) translate(60 110) scale(${s}) translate(-60 -110)`;
const deg = (r: number) => (r * 180) / Math.PI;

/** progress: how far through this form the streak is (0 to 1); the flame grows and glows with it */
export function StreakFlame({ stage, size = 40, still = false, locked = false, progress = 0, gold = false }: { stage: number; size?: number; still?: boolean; locked?: boolean; progress?: number; gold?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const k = Math.max(0, Math.min(STAGES.length - 1, stage));
  const pr = Math.max(0, Math.min(1, progress));
  const lk = locked, golden = gold && !lk, P = golden ? (k < 5 ? GOLD : { ...PAL[k], glow: GOLD.glow }) : PAL[k];
  const B = { ...BODY[k], s: BODY[k].s * (1 + 0.16 * pr) };
  const g = (n: string) => `${id}-${n}`;
  const url = (n: string) => `url(#${g(n)})`;
  const live = !still && !lk;
  const ink = (c: string) => (lk ? 'var(--line-strong)' : c);
  const back = (c: string) => (lk ? 'var(--line)' : c);

  // ── pieces ──
  /** A log lying across: a bark cylinder with a cut end showing its rings */
  const log = (cx: number, cy: number, len: number, r: number, a: number, end: 1 | -1 = 1, key?: string) => (
    <g key={key} transform={`translate(${cx} ${cy}) rotate(${a})`}>
      <rect x={-len / 2} y={-r} width={len} height={r * 2} rx={r * 0.5} fill={lk ? 'var(--line-strong)' : url('bark')} />
      {!lk && <>
        <path d={`M${-len / 2 + 4} ${-r * 0.35} H${len / 2 - 6} M${-len / 2 + 8} ${r * 0.4} H${len / 2 - 10}`} stroke="#4a2c18" strokeWidth="1.1" opacity=".45" strokeLinecap="round" />
        <path d={`M${-len / 2 + 3} ${-r * 0.72} H${len / 2 - 4}`} stroke="#c58a5a" strokeWidth="1.4" opacity=".7" strokeLinecap="round" />
      </>}
      <ellipse cx={(end * len) / 2} cy="0" rx={r * 0.48} ry={r} fill={lk ? 'var(--line)' : '#f0c48a'} stroke={lk ? 'none' : '#a86a3a'} strokeWidth="1.2" />
      {!lk && <ellipse cx={(end * len) / 2} cy="0" rx={r * 0.24} ry={r * 0.5} fill="none" stroke="#c08850" strokeWidth="0.9" />}
    </g>
  );
  /** A stone: a rounded lump, lit from the top left */
  const stone = (cx: number, cy: number, w: number, h: number, key: string) => (
    <g key={key}>
      <path d={`M${cx - w / 2} ${cy} C${cx - w / 2} ${cy - h} ${cx + w / 2} ${cy - h} ${cx + w / 2} ${cy} C${cx + w / 2} ${cy + h * 0.45} ${cx - w / 2} ${cy + h * 0.45} ${cx - w / 2} ${cy} Z`} fill={lk ? 'var(--line-strong)' : url('stone')} />
      {!lk && <ellipse cx={cx - w * 0.12} cy={cy - h * 0.5} rx={w * 0.26} ry={h * 0.18} fill="#fff" opacity=".28" />}
    </g>
  );
  /** A crystal: a six-sided prism with a lit, a front and a shaded face */
  const crystal = (cx: number, by: number, w: number, h: number, tilt: number, key: string) => (
    <g key={key} transform={`rotate(${tilt} ${cx} ${by})`}>
      <path d={`M${cx - w / 2} ${by} V${by - h} L${cx} ${by - h - w * 0.8} L${cx - w * 0.15} ${by - h} V${by} Z`} fill={ink('#bdf1ff')} />
      <path d={`M${cx - w * 0.15} ${by} V${by - h} L${cx} ${by - h - w * 0.8} L${cx + w * 0.2} ${by - h} V${by} Z`} fill={ink('#5cc8ff')} />
      <path d={`M${cx + w * 0.2} ${by} V${by - h} L${cx} ${by - h - w * 0.8} L${cx + w / 2} ${by - h} V${by} Z`} fill={back('#1a6fd0')} />
      {!lk && <path d={`M${cx - w * 0.36} ${by - 3} V${by - h + 2}`} stroke="#fff" strokeWidth="1.3" opacity=".7" strokeLinecap="round" />}
    </g>
  );
  /** A wing of layered feathers (side -1 left, 1 right) */
  const wing = (side: 1 | -1) => (
    <g transform={side < 0 ? 'translate(120 0) scale(-1 1)' : undefined}>
      {[0, 1, 2].map(i => {
        const r = 46 - i * 9, a0 = -0.15 - i * 0.05, n = 5 - (i === 2 ? 1 : 0);
        return (
          <g key={i}>
            {Array.from({ length: n }, (_, j) => {
              const a = a0 - j * (0.95 / n), x = 66 + Math.cos(a) * r, y = 78 + Math.sin(a) * r * 0.95;
              return <ellipse key={j} cx={(66 + x) / 2 + 4} cy={(78 + y) / 2} rx={r * 0.55} ry={6.2 - i * 0.8} transform={`rotate(${deg(a)} ${(66 + x) / 2 + 4} ${(78 + y) / 2})`}
                fill={lk ? (i ? 'var(--line-strong)' : 'var(--line)') : i === 0 ? url('wing0') : i === 1 ? url('wing1') : '#ffd9a8'} />;
            })}
          </g>
        );
      })}
    </g>
  );
  /** An orbit ring, tilted: the back half goes behind the flame, the front half in front */
  const orbit = (rx: number, ry: number, tilt: number, color: string, half: 'back' | 'front', w = 3.4, key?: string) => (
    <path key={key} d={half === 'back' ? `M${60 - rx} 72 A${rx} ${ry} 0 0 1 ${60 + rx} 72` : `M${60 - rx} 72 A${rx} ${ry} 0 0 0 ${60 + rx} 72`}
      transform={`rotate(${tilt} 60 72)`} fill="none" stroke={ink(color)} strokeWidth={w} strokeLinecap="round" opacity={half === 'back' ? 0.55 : 1} />
  );

  // ── the flame body: back face, lit side, shaded side, rim light, middle layer, core ──
  const body = (
    <g className="f-body">
      <g transform={place(B.s, B.lift)}>
        <path d={B.d} transform="translate(5 6)" fill={back(P.deep)} />
        <path d={B.d} fill={lk ? 'var(--line-strong)' : url('o')} />
        {!lk && <>
          <g clipPath={url('clip')}><path d={SHADE} fill={P.deep} opacity=".32" /></g>
          <path d={B.d} fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" clipPath={url('rim')} />
          {/* the size sits on its own group: an animated transform on the same one would replace it */}
          <g transform="translate(60 110) scale(.64) translate(-60 -110)"><g className="f-inner">
            <path d={B.d} fill={url('m')} />
            <g clipPath={url('clip')}><path d={SHADE} fill={P.lo} opacity=".3" /></g>
          </g></g>
          <g className="f-core"><path d={F1} transform={`translate(60 112) scale(${k === 3 || k === 4 ? 0.52 : 0.38}) translate(-60 -110)`} fill={P.core} /></g>
          <path d="M44 66 C40 76 41 88 47 96" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".5" />
        </>}
      </g>
    </g>
  );

  // ── what sits behind and under each form ──
  let behind: ReactNode = null, under: ReactNode = null, front: ReactNode = null;
  switch (k) {
    case 0: // ember: no flame yet, one big coal glowing in its cracks, a curl of smoke
      behind = !lk && <g fill="none" strokeLinecap="round">
        <path d="M62 70 C54 60 68 52 60 42 C54 34 64 28 58 18" stroke="#7d8697" strokeWidth="5.5" opacity=".6" className="f-smoke" />
        <path d="M66 74 C62 66 72 60 68 52" stroke="#9aa3b2" strokeWidth="4" opacity=".5" className="f-smoke" />
      </g>;
      under = <>
        <path d="M30 104 L34 86 L48 76 L68 74 L86 82 L92 98 L84 108 L40 110 Z" fill={back('#2a2d36')} transform="translate(3 3)" />
        <path d="M30 104 L34 86 L48 76 L68 74 L86 82 L92 98 L84 108 L40 110 Z" fill={ink('#4b4f5c')} />
        <path d="M34 86 L48 76 L68 74 L60 90 L40 94 Z" fill={ink('#737a8a')} />
        <path d="M68 74 L86 82 L92 98 L74 96 L60 90 Z" fill={back('#353944')} />
        {!lk && <>
          <ellipse cx="60" cy="96" rx="22" ry="9" fill="#ff5a1f" opacity=".35" className="f-glow" />
          <path d="M40 98 L50 92 L56 98 L66 90 L74 96 M50 92 L48 84 M66 90 L70 82 M56 98 L58 106" fill="none" stroke="#ff8a3c" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="f-crack" />
          <path d="M40 98 L50 92 L56 98 L66 90 L74 96" fill="none" stroke="#ffd36b" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
        </>}
      </>;
      break;
    case 1: // spark: a small bright drop jumping off one coal, sparks flying out
      under = <>
        <ellipse cx="60" cy="104" rx="18" ry="7.5" fill={ink('#3f434e')} />
        <ellipse cx="57" cy="101.5" rx="10" ry="3.4" fill={ink('#6b7180')} />
        {!lk && <path d="M50 104 L56 101 L61 105 L67 102" fill="none" stroke="#ff9a3c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="f-crack" />}
      </>;
      front = !lk && <g>
        {[[30, 40, 40, 52], [92, 32, 82, 46], [96, 74, 84, 72], [24, 76, 36, 74]].map(([x, y, tx, ty], i) => (
          <g key={i}>
            <path d={`M${tx} ${ty} L${x} ${y}`} stroke={P.lo} strokeWidth="2" strokeLinecap="round" opacity=".55" />
            <path d={twinkle(x, y, i % 2 ? 4.5 : 6)} fill={P.mid} className={'f-twinkle' + (i ? ' t' + (i % 3) : '')} />
          </g>
        ))}
      </g>;
      break;
    case 2: // flame: two tongues on a little teepee of sticks
      under = <>{log(46, 98, 46, 4.6, -52, 1, 'a')}{log(74, 98, 46, 4.6, 52, -1, 'b')}{log(60, 106, 58, 5, 0, 1, 'c')}</>;
      break;
    case 3: // blaze: three tongues, white-hot inside, logs in a ring of stones, embers rising
      under = <>{log(62, 96, 64, 7.5, -18, -1, 'a')}{log(58, 98, 64, 7.5, 16, 1, 'b')}</>;
      front = <>
        {[[24, 106, 18, 11], [44, 110, 20, 11], [66, 111, 20, 11], [88, 109, 20, 11], [104, 104, 15, 10]].map(([x, y, w, h], i) => stone(x, y, w, h, 's' + i))}
        {!lk && <g>{[[34, 30, 2.6], [50, 14, 2], [72, 10, 2.4], [88, 24, 2], [96, 44, 1.6], [26, 50, 1.6]].map(([x, y, r], i) => <g key={i}><circle cx={x} cy={y} r={r * 2.2} fill={P.glow} opacity=".25" /><circle cx={x} cy={y} r={r} fill={P.mid} /></g>)}</g>}
      </>;
      break;
    case 4: // wildfire: a big crimson fire bursting out of glowing cracked ground, sparks everywhere, heat above
      behind = !lk && <>
        <path d={F1} transform={place(0.46, 14) + ' translate(-60 6)'} fill={P.lo} opacity=".9" />
        <path d={F1} transform={place(0.4, 14) + ' translate(66 12)'} fill={P.lo} opacity=".9" />
        <g fill="none" stroke={P.hi} strokeWidth="2.6" strokeLinecap="round">
          <path d="M38 10 Q49 2 60 10 T82 10" className="f-heat" />
          <path d="M42 10 Q51 3 60 10 T78 10" className="f-heat h1" />
        </g>
      </>;
      under = <>
        <ellipse cx="60" cy="106" rx="50" ry="11" fill={ink('#3a1f2a')} />
        <ellipse cx="60" cy="104" rx="46" ry="8.5" fill={ink('#55303d')} />
        {!lk && <path d="M18 106 L32 102 L40 108 L54 101 L64 107 L76 100 L88 106 L102 103" fill="none" stroke="#ff7a2e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="f-crack" />}
      </>;
      front = !lk && <g fill={P.mid}>
        <path d={twinkle(16, 44, 6)} className="f-twinkle" /><path d={twinkle(104, 36, 7)} className="f-twinkle t1" />
        <path d={twinkle(108, 76, 5)} className="f-twinkle t2" /><path d={twinkle(12, 80, 4.5)} className="f-twinkle t1" />
        <path d={twinkle(30, 22, 4)} className="f-twinkle t2" /><path d={twinkle(92, 14, 4)} className="f-twinkle" />
      </g>;
      break;
    case 5: // azure: a blue flame grown out of crystals
      under = <>
        {crystal(36, 106, 15, 14, -18, 'c1')}{crystal(84, 106, 15, 16, 16, 'c2')}
        {crystal(50, 104, 17, 18, -6, 'c3')}{crystal(70, 104, 17, 20, 7, 'c4')}
        {crystal(60, 108, 14, 9, 0, 'c5')}
      </>;
      break;
    case 6: // phoenix: wings of feathers and a long tail
      behind = <>{wing(1)}{wing(-1)}</>;
      under = <>
        {[-1, 1, 0].map(dir => (
          <g key={dir} transform={`rotate(${dir * 28} 60 90)`}>
            <path d="M60 88 C55 96 54 104 60 116 C66 104 65 96 60 88 Z" fill={ink(dir ? '#c04ad8' : '#ff8a5c')} />
            {!lk && <path d="M60 92 V112" stroke="#fff" strokeWidth="1" opacity=".45" strokeLinecap="round" />}
            <circle cx="60" cy="112" r="3.2" fill={ink(dir ? '#ffb36b' : '#ffe066')} />
          </g>
        ))}
      </>;
      break;
    case 7: // solar: in front of its own sun
      behind = <>
        <g className="f-spin">
          {Array.from({ length: 14 }, (_, i) => (
            <g key={i} transform={`rotate(${i * (360 / 14)} 60 64)`}>
              <path d="M60 6 L66 22 L60 22 Z" fill={ink('#ffd84d')} />
              <path d="M60 6 L54 22 L60 22 Z" fill={back('#f29a00')} />
            </g>
          ))}
        </g>
        <circle cx="61" cy="65" r="38" fill={lk ? 'var(--line)' : '#b84e00'} />
        <circle cx="58" cy="62" r="37" fill={lk ? 'var(--line-strong)' : url('sun')} />
        {!lk && <circle cx="58" cy="62" r="31" fill="none" stroke="#ffd36b" strokeWidth="1.6" opacity=".7" />}
      </>;
      break;
    case 8: // supernova: a star with orbits around it
      behind = <>
        {!lk && <path d="M60 4 L68 52 L116 64 L68 76 L60 124 L52 76 L4 64 L52 52 Z" fill="#fff" opacity=".22" className="f-spin" />}
        {orbit(52, 16, -18, '#5ce0ff', 'back', 3.2, 'o1')}{orbit(48, 14, 22, '#ff7ad9', 'back', 3, 'o2')}
      </>;
      front = <>
        {orbit(52, 16, -18, '#5ce0ff', 'front', 3.2, 'o1')}{orbit(48, 14, 22, '#ff7ad9', 'front', 3, 'o2')}
        <circle cx="13" cy="81" r="5" fill={ink('#ffc800')} /><circle cx="101" cy="90" r="4" fill={ink('#12c79b')} />
        {!lk && <><circle cx="11.5" cy="79.5" r="1.6" fill="#fff" opacity=".8" /><circle cx="99.8" cy="88.8" r="1.2" fill="#fff" opacity=".8" /></>}
      </>;
      break;
    case 9: // eternal: a galaxy, a ring of gold, a crown
      behind = <>
        <circle cx="61" cy="67" r="40" fill={back('#0c0826')} />
        <circle cx="59" cy="65" r="39" fill={lk ? 'var(--line-strong)' : url('sky')} />
        {!lk && <g className="f-spin" fill="#fff">
          {[[30, 50, 1.2], [88, 40, 1], [96, 78, 1.4], [24, 82, 1], [44, 34, 0.9], [78, 98, 1.1], [36, 96, 0.8], [92, 58, 0.8], [62, 30, 1]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} opacity={0.5 + (i % 3) * 0.2} />)}
        </g>}
        {orbit(56, 15, -12, '#ffc800', 'back', 4.5)}
      </>;
      front = <>
        {orbit(56, 15, -12, '#ffc800', 'front', 4.5)}
        <g transform="translate(0 -6)">
          <path d="M42 30 L46 12 L53 22 L60 6 L67 22 L74 12 L78 30 Z" fill={ink('#ffc800')} />
          <path d="M60 6 L67 22 L74 12 L78 30 L60 30 Z" fill={back('#e09a00')} />
          <rect x="41" y="28" width="38" height="6" rx="2" fill={ink('#f0a800')} />
          {!lk && <><circle cx="60" cy="22" r="3" fill="#ff4b8a" /><circle cx="48" cy="24" r="2.2" fill="#5ce0ff" /><circle cx="72" cy="24" r="2.2" fill="#5ce0ff" /></>}
        </g>
      </>;
      break;
  }

  const stars = k === 9 && !lk && (
    <g transform={place(B.s, B.lift)} clipPath={url('clip')} fill="#fff">
      {[[44, 50, 1.8], [72, 40, 1.4], [52, 70, 1.3], [80, 66, 2], [40, 88, 1.4], [68, 92, 1.6], [58, 28, 1.2]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
    </g>
  );

  return (
    <svg className={'flame' + (live ? ' live' : '')} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id={g('o')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.hi} /><stop offset="1" stopColor={P.lo} /></linearGradient>
        <linearGradient id={g('m')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.core} /><stop offset="1" stopColor={P.mid} /></linearGradient>
        <radialGradient id={g('glow')}><stop offset="0" stopColor={P.glow} stopOpacity=".5" /><stop offset="1" stopColor={P.glow} stopOpacity="0" /></radialGradient>
        <linearGradient id={g('bark')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9a6440" /><stop offset=".55" stopColor="#74482c" /><stop offset="1" stopColor="#4e2f1c" /></linearGradient>
        <linearGradient id={g('stone')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a7aebb" /><stop offset="1" stopColor="#626a78" /></linearGradient>
        <linearGradient id={g('wing0')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ff7ad9" /><stop offset="1" stopColor="#8a3fe0" /></linearGradient>
        <linearGradient id={g('wing1')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffb36b" /><stop offset="1" stopColor="#ff5fa2" /></linearGradient>
        <radialGradient id={g('sun')} cx=".38" cy=".32"><stop offset="0" stopColor="#ffb12e" /><stop offset=".7" stopColor="#ff8a00" /><stop offset="1" stopColor="#f06a00" /></radialGradient>
        <radialGradient id={g('sky')} cx=".4" cy=".35"><stop offset="0" stopColor="#4a2fb0" /><stop offset=".7" stopColor="#24166a" /><stop offset="1" stopColor="#150d44" /></radialGradient>
        <clipPath id={g('clip')}><path d={B.d} /></clipPath>
        <clipPath id={g('rim')}><rect x="0" y="0" width="58" height="120" /></clipPath>
      </defs>

      {/* shadow on the ground, and the glow */}
      <ellipse cx="60" cy="112" rx="40" ry="5.5" fill={lk ? 'var(--line)' : '#000'} opacity={lk ? 0.6 : 0.14} />
      {!lk && <circle cx="60" cy="66" r={48 + 14 * pr} fill={url('glow')} className="f-glow" opacity={0.75 + 0.25 * pr} />}
      {golden && k >= 5 && <circle cx="60" cy="64" r="55" fill="none" stroke="#ffc800" strokeWidth="3.5" />}
      {golden && <g fill="#ffd84d"><path d={twinkle(16, 40, 8)} className="f-twinkle" /><path d={twinkle(104, 30, 9)} className="f-twinkle t1" /><path d={twinkle(102, 84, 6)} className="f-twinkle t2" /></g>}

      {behind}
      {under}
      {k > 0 && body}
      {stars}
      {front}

      {/* floating sparks */}
      {live && k >= 1 && [0, 1, 2, 3, 4].slice(0, 3 + Math.round(pr * 2)).map(i => (
        <circle key={i} className={`f-spark s${i}`} cx={[46, 60, 74, 53, 67][i]} cy={60 - B.s * 30} r={2.6 - (i % 3) * 0.4} fill={P.mid} />
      ))}
    </svg>
  );
}
