// Noto, drawn from numbers (lib/noto/face.ts): the notebook body with its spiral rings, a face
// that can make any expression, little arms, and effects (tears, hearts, sparkles...). Pure:
// the same numbers always draw the same picture; `t` (seconds) only moves the effects.
import { useId } from 'react';
import type { Face, Fx } from '../lib/noto/face';

const INK = '#2f3542', PAGE = '#ffffff', BLUE = '#1cb0f6', DEEP = '#1899d6', LINE = '#d4d9e3';
const f1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

// body: pages from (38,40) to (120,128); bottom centre (79,128)
const CX = 79, BASE = 128;
const EYES: [number, number][] = [[63, 82], [95, 82]];

function heart(x: number, y: number, s: number, fill: string, key?: string | number) {
  return <path key={key} d={`M${x} ${y + 3 * s}c${-6 * s} ${-4 * s} ${-7 * s} ${-9 * s} ${-3.6 * s} ${-10.6 * s}c${2 * s} ${-1 * s} ${3.2 * s} ${0.4 * s} ${3.6 * s} ${2 * s}c${0.4 * s} ${-1.6 * s} ${1.6 * s} ${-3 * s} ${3.6 * s} ${-2 * s}c${3.4 * s} ${1.6 * s} ${2.4 * s} ${6.6 * s} ${-3.6 * s} ${10.6 * s}z`} fill={fill} />;
}
function star(x: number, y: number, r: number, fill: string, rot = 0, key?: string | number) {
  const p = Array.from({ length: 10 }, (_, i) => { const a = rot + (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; return `${f1(x + Math.cos(a) * rr)} ${f1(y + Math.sin(a) * rr)}`; });
  return <path key={key} d={`M${p.join(' L')} Z`} fill={fill} strokeLinejoin="round" />;
}
function sparkle(x: number, y: number, r: number, fill: string, key?: string | number) {
  return <path key={key} d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`} fill={fill} />;
}

export type Wear = 'nightcap' | 'party' | 'crown' | null;

export function NotoArt({ f, fx = [], t = 0, size = 160, className, wink = 0, wear = null, kit = 0 }: { f: Face; fx?: Fx[]; t?: number; size?: number; className?: string; wink?: number; wear?: Wear; kit?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const has = (x: Fx) => fx.includes(x);
  const sx = (1 + f.squash * 0.6) * f.spin, sy = 1 - f.squash;
  const back = f.spin < 0;
  const body = `translate(0 ${f1(-f.lift)}) rotate(${f1(f.tilt)} ${CX} ${BASE}) translate(${CX} ${BASE}) scale(${f1(sx * 1000) / 1000} ${f1(sy * 1000) / 1000}) translate(${-CX} ${-BASE})`;
  const gx = clamp(f.gazeX, -1, 1) * 3.4, gy = clamp(f.gazeY, -1, 1) * 2.6;
  const ringJig = clamp(f.lift * 0.6 + f.squash * 40, -14, 14);

  // ── an arm: a short sleeve and a mitten, swinging from the shoulder ──
  const arm = (side: -1 | 1, deg: number) => {
    const sh = side < 0 ? 38 : 122;
    const d = deg > 90 ? 90 + (deg - 90) * 0.6 : deg; // raised arms open into a V instead of hiding behind the body
    return (
      <g transform={`rotate(${f1(side < 0 ? d : -d)} ${sh} 98)`}>
        <rect x={sh - 3.6} y="96" width="7.2" height="21" rx="3.6" fill={DEEP} />
        <circle cx={sh} cy="119" r="5.6" fill={BLUE} stroke={DEEP} strokeWidth="1.6" />
      </g>
    );
  };

  // ── eyes ──
  const eye = (k: 0 | 1) => {
    const [ex0, ey0] = EYES[k], ex = ex0 + gx, ey = ey0 + gy;
    const mirror = k === 0 ? 1 : -1; // inner corner is to the right of the left eye
    const open = clamp(k === 1 ? f.eyeOpen * (1 - wink) : f.eyeOpen, 0, 1.4);
    if (has('heartEyes')) return <g key={k}>{heart(ex, ey + 4, 1.25 + Math.sin(t * 6) * 0.08, '#ff4b6e')}</g>;
    if (has('starEyes')) return <g key={k}>{star(ex, ey, 9 + Math.sin(t * 5 + k) * 0.8, '#ffc800', t * 0.8)}{star(ex, ey, 9, 'none')}</g>;
    if (has('dizzy')) {
      const a = t * 6 * (k ? 1 : -1);
      return <path key={k} d={`M${ex} ${ey}m-1 0a1 1 0 0 1 2 0a2.5 2.5 0 0 1 -5 0a4 4 0 0 1 8 0a5.5 5.5 0 0 1 -11 0`} transform={`rotate(${f1(deg(a))} ${ex} ${ey})`} fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />;
    }
    if (open < 0.14 && f.eyeHappy > 1.5) { // squeezed shut: > <
      const d = 6 * mirror;
      return <path key={k} d={`M${ex - d} ${ey - 6}L${ex + d} ${ey}L${ex - d} ${ey + 6}`} fill="none" stroke={INK} strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />;
    }
    if (open < 0.14) {
      const c = f.eyeHappy >= 0 ? -6 * f.eyeHappy : 6 * -f.eyeHappy; // ^ for happy, u for asleep
      return <path key={k} d={`M${ex - 7} ${ey + 1}Q${ex} ${ey + 1 + c} ${ex + 7} ${ey + 1}`} fill="none" stroke={INK} strokeWidth="3.8" strokeLinecap="round" />;
    }
    const rx = 6.5 * f.eyeSize, ry = 8.5 * f.eyeSize * Math.min(open, 1.25);
    const lid = clamp(f.lidTop, 0, 0.9), top = ey - ry, h = ry * 2;
    const tiltY = f.lidAngle * 4 * mirror; // positive: the inner side lower
    const yIn = top + lid * h + tiltY, yOut = top + lid * h - tiltY;
    const xIn = ex + 10 * mirror, xOut = ex - 10 * mirror;
    return (
      <g key={k}>
        <ellipse cx={ex} cy={ey} rx={rx} ry={ry} fill={INK} />
        {open > 0.35 && <circle cx={ex + 2.4 * f.eyeSize + gx * 0.2} cy={ey - ry * 0.42} r={2.6 * f.eyeSize} fill="#fff" />}
        {open > 0.35 && <circle cx={ex - 2 * f.eyeSize} cy={ey + ry * 0.4} r={1.1 * f.eyeSize} fill="#fff" opacity=".7" />}
        {(lid > 0.01 || Math.abs(f.lidAngle) > 0.05) && <path d={`M${xOut} ${top - 6}L${xIn} ${top - 6}L${xIn} ${f1(Math.max(top - 6, yIn))}L${xOut} ${f1(Math.max(top - 6, yOut))}Z`} fill={PAGE} />}
        {(lid > 0.01 || Math.abs(f.lidAngle) > 0.05) && <path d={`M${xOut} ${f1(Math.max(top, yOut))}L${xIn} ${f1(Math.max(top, yIn))}`} stroke={INK} strokeWidth="2.6" strokeLinecap="round" opacity={lid > 0.08 ? 1 : 0} />}
        {f.lidBottom > 0.02 && <ellipse cx={ex} cy={f1(ey + ry + 7 - f.lidBottom * 9)} rx={rx + 4} ry="8" fill={PAGE} />}
      </g>
    );
  };

  // ── brows: short strokes that lift, drop and tilt ──
  const brow = (k: 0 | 1) => {
    const [ex0, ey0] = EYES[k], mirror = k === 0 ? 1 : -1;
    const y = ey0 - 15 - (f.browY + (k === 1 ? f.browAsym : -f.browAsym * 0.2)) * 4 + gy * 0.4;
    const a = f.browAngle * 16 * mirror;
    return <path key={'b' + k} d={`M${ex0 - 6 + gx * 0.5} ${f1(y)}h12`} transform={`rotate(${f1(a)} ${ex0} ${f1(y)})`} stroke={INK} strokeWidth="3" strokeLinecap="round" opacity=".9" />;
  };

  // ── mouth: from a closed smile or frown, through open, to an "o" ──
  const mouth = () => {
    const mx = CX + f.mouthSide * 6 + gx * 0.5, my = 100 + gy * 0.3;
    const round = clamp(f.mouthRound, 0, 1), open = clamp(f.mouthOpen, 0, 1.1), smile = clamp(f.mouthSmile, -1, 1);
    const w = 11 * f.mouthWide * (1 - round * 0.5);
    const cy = my - smile * 4.5; // the corners lift with a smile
    if (open < 0.06 && round < 0.5) return <path d={`M${f1(mx - w)} ${f1(cy)}Q${f1(mx)} ${f1(my + smile * 8)} ${f1(mx + w)} ${f1(cy)}`} fill="none" stroke={INK} strokeWidth="3.8" strokeLinecap="round" />;
    let d: string;
    if (round > 0.5) {
      const ry = 3.4 + open * 8, rx = Math.max(3.6, w);
      d = `M${f1(mx - rx)} ${f1(my)}a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(rx * 2)} 0a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(-rx * 2)} 0Z`;
    } else {
      const frown = Math.max(0, -smile); // an open frown arches up instead of curving into a grin
      const topY = cy - open * 2 - frown * (5 + open * 6), botY = my + 2 + Math.max(0, smile) * 6 + open * 15 * (1 - frown * 0.5);
      d = `M${f1(mx - w)} ${f1(cy)}Q${f1(mx)} ${f1(topY)} ${f1(mx + w)} ${f1(cy)}Q${f1(mx + w * 0.6)} ${f1(botY)} ${f1(mx)} ${f1(botY)}Q${f1(mx - w * 0.6)} ${f1(botY)} ${f1(mx - w)} ${f1(cy)}Z`;
    }
    return (
      <g>
        <clipPath id={`${id}m`}><path d={d} /></clipPath>
        <path d={d} fill="#9e1d4a" />
        <g clipPath={`url(#${id}m)`}>
          {f.teeth > 0.05 && <rect x={mx - 16} y={cy - 12} width="32" height={f1(10 + f.teeth * 4.5)} fill="#fff" opacity={clamp(f.teeth * 1.4, 0, 1)} />}
          {f.tongue > 0.05 && <ellipse cx={mx} cy={f1(my + 4 + open * 15)} rx={f1(w * 0.75)} ry={f1(4 + open * 5)} fill="#ff6f8e" opacity={clamp(f.tongue * 1.5, 0, 1)} />}
        </g>
        <path d={d} fill="none" stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
      </g>
    );
  };

  // ── effects around Noto ──
  const loop = (period: number, off = 0) => ((t + off) % period) / period;
  const effects = (
    <g className="noto-fx">
      {has('tears') && [0, 1].map(k => [0, 0.5].map(o => {
        const p = loop(1.1, o + k * 0.3), [ex, ey] = EYES[k];
        return <path key={`${k}${o}`} d={`M0 -6C3.6 0 5 3 5 5a5 5 0 0 1 -10 0C-5 3 -3.6 0 0 -6Z`} transform={`translate(${f1(ex + (k ? 9 : -9) + p * (k ? 8 : -8))} ${f1(ey + 6 + p * 30)}) scale(${f1(0.6 + p * 0.5)})`} fill="#5cc8ff" stroke="#2f9fe0" strokeWidth="1" opacity={f1(p > 0.75 ? (1 - p) * 4 : 1)} />;
      }))}
      {has('sweat') && <path d="M0 -6C3 -1 4.5 2 4.5 4a4.5 4.5 0 0 1 -9 0C-4.5 2 -3 -1 0 -6Z" transform={`translate(124 ${f1(54 + Math.sin(t * 3) * 1.5)})`} fill="#8fdcff" stroke="#4ab4ee" strokeWidth="1.2" />}
      {has('zzz') && [0, 1, 2].map(i => { const p = loop(2.4, i * 0.8); return <text key={i} x={f1(124 + p * 16)} y={f1(46 - p * 30)} fontSize={f1(10 + p * 8)} fontWeight="900" fill="#7a8294" opacity={f1(p < 0.15 ? p / 0.15 : 1 - p)} fontFamily="Nunito, sans-serif">z</text>; })}
      {has('hearts') && [0, 1, 2].map(i => { const p = loop(1.8, i * 0.6); return <g key={i} opacity={f1(1 - p)}>{heart(f1(30 + i * 50 + Math.sin(t * 2 + i) * 5), f1(40 - p * 30), 0.8 + i * 0.1, '#ff4b6e')}</g>; })}
      {has('sparkle') && [[26, 46, 6], [134, 40, 7], [140, 88, 5], [22, 92, 5]].map(([x, y, r], i) => <g key={i} opacity={f1(0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i * 1.7)))}>{sparkle(x, y, r * (0.7 + 0.3 * Math.abs(Math.sin(t * 3 + i))), '#ffc800')}</g>)}
      {has('question') && <text x="128" y={f1(40 + Math.sin(t * 2.5) * 2)} fontSize="26" fontWeight="900" fill="#a560e8" fontFamily="Nunito, sans-serif" transform={`rotate(12 132 32)`}>?</text>}
      {has('exclaim') && <text x="128" y="40" fontSize="28" fontWeight="900" fill="#ff4b4b" fontFamily="Nunito, sans-serif" transform={`rotate(10 132 30)`}>!</text>}
      {has('anger') && <g transform={`translate(128 40) scale(${f1(1 + Math.sin(t * 8) * 0.08)})`} stroke="#ff4b4b" strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M-7 -2Q-2 -2 -2 -7M2 -7Q2 -2 7 -2M7 2Q2 2 2 7M-2 7Q-2 2 -7 2" />
      </g>}
      {has('music') && [0, 1].map(i => { const p = loop(2, i); return <g key={i} transform={`translate(${f1(128 + i * -96 + p * 10)} ${f1(56 - p * 34)})`} opacity={f1(1 - p)} fill="#a560e8"><ellipse cx="0" cy="8" rx="4" ry="3" /><rect x="3" y="-6" width="2" height="14" /><path d="M5 -6q5 2 6 7q-3 -3 -6 -3z" /></g>; })}
      {has('idea') && <g transform={`translate(79 ${f1(18 + Math.sin(t * 3) * 1.5)})`}>
        <circle r="9" fill="#ffe066" stroke="#e0a800" strokeWidth="2" /><rect x="-4" y="8" width="8" height="5" rx="1.5" fill="#9aa0ad" />
        {[0, 1, 2, 3, 4].map(i => <path key={i} d="M0 -14v-4" stroke="#ffc800" strokeWidth="2.4" strokeLinecap="round" transform={`rotate(${-60 + i * 30})`} />)}
      </g>}
    </g>
  );

  return (
    <svg className={'noto-art' + (className ? ' ' + className : '')} width={size} height={size * (170 / 160)} viewBox="0 0 160 170" aria-hidden="true">
      <ellipse cx={CX} cy="136" rx={f1(Math.max(14, 36 - f.lift * 0.5) * (1 + f.squash * 0.5))} ry="5" fill="#000" opacity={f1(Math.max(0.04, 0.12 - f.lift * 0.002))} />
      <g transform={body}>
        {kit > 0 && kitBack(kit)}
        {!back && f.armL >= 0 && arm(-1, f.armL)}
        {!back && f.armR >= 0 && arm(1, f.armR)}
        {back ? (
          <>
            <rect x="38" y="40" width="82" height="88" rx="16" fill={DEEP} />
            <rect x="46" y="50" width="66" height="70" rx="10" fill={BLUE} opacity=".5" />
            <rect x="58" y="72" width="42" height="22" rx="5" fill={PAGE} opacity=".95" />
            <rect x="64" y="79" width="30" height="3.4" rx="1.7" fill="#c9d0dc" /><rect x="64" y="85" width="20" height="3.4" rx="1.7" fill="#c9d0dc" />
            <rect x="104" y="40" width="7" height="88" fill="#12c79b" />
          </>
        ) : (
          <>
            <rect x="42" y="44" width="82" height="88" rx="16" fill={DEEP} />
            <rect x="38" y="40" width="82" height="88" rx="16" fill={PAGE} stroke={LINE} strokeWidth="3" />
            <path d="M38 56a16 16 0 0 1 16 -16h50a16 16 0 0 1 16 16v6h-82z" fill={BLUE} />
            <path d="M52 114l4 4l7 -8" stroke="#12c79b" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="68" y="112" width="34" height="5" rx="2.5" fill="#e5e8ef" />
            {eye(0)}{eye(1)}
            <ellipse cx="54" cy="98" rx="7.5" ry="4.6" fill="#ff9fb2" opacity={f1(clamp(f.blush, 0, 1))} />
            <ellipse cx="104" cy="98" rx="7.5" ry="4.6" fill="#ff9fb2" opacity={f1(clamp(f.blush, 0, 1))} />
            {!has('heartEyes') && !has('starEyes') && !has('dizzy') && <>{brow(0)}{brow(1)}</>}
            {mouth()}
          </>
        )}
        {[52, 68, 84, 100].map((x, i) => (
          <rect key={x} x={x - 3.5} y="32" width="7" height="18" rx="3.5" fill="#fff" stroke="#7a8294" strokeWidth="2.5" transform={`rotate(${f1(ringJig * (i % 2 ? 1 : -0.7))} ${x} 46)`} />
        ))}
        {wear && hat(wear, t)}
        {kit > 0 && kitFront(kit)}
        {!back && f.armL < 0 && arm(-1, f.armL)}
        {!back && f.armR < 0 && arm(1, f.armR)}
      </g>
      {effects}
    </svg>
  );
}

// ── climbing gear (lib/climb.ts gearAt): 1 a woolly hat, 2 + a backpack, 3 + goggles, 4 a gold hat ──
const kitBack = (k: number) => <g>
  {k >= 2 && <><rect x="28" y="68" width="102" height="50" rx="17" fill="#b9551c" /><rect x="28" y="68" width="102" height="44" rx="17" fill="#ef7d2f" /><rect x="31" y="51" width="96" height="19" rx="9.5" fill="#1f9d8a" /><path d="M31 61h96" stroke="#17806f" strokeWidth="3" /></>}
</g>;
const kitFront = (k: number) => <g>
  <path d="M41 43C41 15 58 7 79 7s38 8 38 36Z" fill={k >= 4 ? '#ffc93c' : '#ff8a34'} /><path d="M79 7c21 0 38 8 38 36H98C98 24 92 12 79 7Z" fill={k >= 4 ? '#f0ac1a' : '#ec6d1c'} />
  <path d="M58 13q-6 12-6 28M79 8v33M100 13q6 12 6 28" stroke={k >= 4 ? '#ffe28a' : '#ffb36b'} strokeWidth="3" fill="none" strokeLinecap="round" opacity=".75" />
  <rect x="36" y="35" width="86" height="16" rx="8" fill="#fff4e3" /><path d="M48 39v8M60 39v8M72 39v8M84 39v8M96 39v8M108 39v8" stroke="#e8d3b5" strokeWidth="2.6" strokeLinecap="round" />
  <circle cx="79" cy="4" r="9.5" fill="#fff4e3" /><path d="M73 2q3-4 7-3M76 8q5 2 8-2" stroke="#e8d3b5" strokeWidth="2.2" fill="none" strokeLinecap="round" />
  {k >= 3 && <g><path d="M40 27Q79 14 118 27" stroke="#3a4468" strokeWidth="6" fill="none" /><rect x="50" y="14" width="27" height="19" rx="9" fill="#3a4468" /><rect x="81" y="14" width="27" height="19" rx="9" fill="#3a4468" /><rect x="53" y="17" width="21" height="13" rx="6.5" fill="#ffc24d" /><rect x="84" y="17" width="21" height="13" rx="6.5" fill="#ffc24d" /><path d="M57 26l7-7M88 26l7-7" stroke="#fff3cf" strokeWidth="3" strokeLinecap="round" /></g>}
</g>;

const deg = (r: number) => (r * 180) / Math.PI;

// Something to wear, sitting on the spiral rings (the rings top out at y 32)
function hat(w: Exclude<Wear, null>, t: number) {
  if (w === 'nightcap') {
    const sway = Math.sin(t * 1.6) * 3;
    return (
      <g>
        <path d={`M48 40Q56 6 ${f1(104 + sway)} ${f1(14 + Math.abs(sway) * 0.4)}Q98 26 112 40Z`} fill="#5b6cff" />
        <path d="M60 22q6 -3 10 1M76 14q6 -2 9 2M90 24q5 -3 9 1" stroke="#8f9bff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <rect x="44" y="34" width="72" height="11" rx="5.5" fill="#fff" stroke="#d6dbf5" strokeWidth="1.5" />
        <circle cx={f1(106 + sway)} cy={f1(13 + Math.abs(sway) * 0.4)} r="6.5" fill="#fff" stroke="#d6dbf5" strokeWidth="1.5" />
      </g>
    );
  }
  if (w === 'party') {
    return (
      <g transform="translate(0 7) rotate(-12 80 30) scale(.94) translate(5 2)">
        <path d="M66 38L80 2L94 38Z" fill="#ff6fa1" />
        <path d="M71 26L89 26M68.5 32L91.5 32M74 18L86 18M76.5 11L83.5 11" stroke="#ffd84d" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="80" cy="38" rx="15" ry="3.4" fill="#e04b84" />
        {[0, 1, 2, 3, 4].map(i => <circle key={i} cx={80 + Math.cos(i * 1.26 + t * 2) * 5} cy={2 + Math.sin(i * 1.26 + t * 2) * 5} r="2.6" fill={['#ffc800', '#1cb0f6', '#12c79b', '#a560e8', '#ff9600'][i]} />)}
      </g>
    );
  }
  return (
    <g>
      <path d="M58 40L54 16L67 28L79 8L91 28L104 16L100 40Z" fill="#ffc800" stroke="#e0a000" strokeWidth="2.4" strokeLinejoin="round" />
      <rect x="57" y="34" width="44" height="8" rx="3" fill="#ffb000" />
      <circle cx="79" cy="28" r="3.6" fill="#ff4b6e" /><circle cx="66" cy="34" r="2.4" fill="#1cb0f6" /><circle cx="92" cy="34" r="2.4" fill="#12c79b" />
      <path d="M72 17l2 -4" stroke="#fff6c2" strokeWidth="2" strokeLinecap="round" opacity={0.5 + 0.5 * Math.abs(Math.sin(t * 2))} />
    </g>
  );
}
