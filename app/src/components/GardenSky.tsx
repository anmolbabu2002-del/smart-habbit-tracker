// How Noto's line for the visit appears: always up in the open sky, where no plant ever stands.
// Ten ways, picked in lib/gardenTalk.ts so the same one never comes twice in a row:
// by day a kite's ribbon (its string down to Noto's hand), a paper plane towing a banner, two
// birds carrying a ribbon, a balloon with a little card, words in a drifting cloud; at dusk and
// night a paper lantern rising, words among the stars; and now and then a surprise: a rainbow
// with the words along its arc, a shooting star that leaves them in its trail, or a hot-air
// balloon drifting slowly across.
import type { TalkStyle } from '../lib/gardenTalk';

type P = { text: string; style: TalkStyle; W: number; H: number; hand?: { x: number; y: number } | null; top: number; gone: boolean };

const Bird = ({ flip }: { flip?: boolean }) => (
  <svg className={'gs-bird' + (flip ? ' flip' : '')} viewBox="0 0 30 22" width="30" height="22" aria-hidden="true">
    <ellipse cx="15" cy="13" rx="7" ry="5" fill="#5f7fa8" />
    <circle cx="21" cy="10" r="3.6" fill="#5f7fa8" /><circle cx="22.3" cy="9.2" r="0.8" fill="#fff" />
    <path d="M24.4 10 L27.5 10.8 L24.4 11.8 Z" fill="#f2b64a" />
    <path className="gs-wing" d="M10 11 Q13 1 19 9 Z" fill="#7fa0c8" />
    <path d="M8.5 13 L3 11 L4.5 15 Z" fill="#5f7fa8" />
  </svg>
);

export function SkyNote({ text, style, W, H, hand, top, gone }: P) {
  const cls = 'gs gs-' + style + (gone ? ' gone' : '');
  const box = { top, height: H };
  if (style === 'kite') {
    if (!hand) return null;
    const kx = Math.round(W * 0.6), ky = Math.round(top + H * 0.3), L = Math.min(kx - 14, Math.max(150, text.length * 7.9 + 48));
    const ribbon = `M ${kx - L} ${ky + 60} C ${kx - L * 0.62} ${ky + 28}, ${kx - L * 0.3} ${ky + 80}, ${kx} ${ky + 30}`;
    const string = `M ${kx} ${ky + 4} Q ${(kx + hand.x) / 2 + 34} ${(ky + hand.y) / 2 + 26}, ${hand.x} ${hand.y}`;
    return (
      <svg className={cls + ' gs-full'} width={W} height={hand.y + 6} viewBox={`0 0 ${W} ${hand.y + 6}`} aria-hidden="true">
        <path d={string} className="gs-string" />
        <g className="gs-sway" style={{ transformOrigin: `${kx}px ${ky}px` }}>
          <path id="gs-ribbon" d={ribbon} fill="none" />
          <path d={ribbon} className="gs-ribbon-edge" pathLength={1} />
          <path d={ribbon} className="gs-ribbon" pathLength={1} />
          <text className="gs-path-text" dy="5"><textPath href="#gs-ribbon" startOffset="50%" textAnchor="middle">{text}</textPath></text>
          <path d={`M ${kx} ${ky - 30} L ${kx + 23} ${ky - 4} L ${kx} ${ky + 30} L ${kx - 23} ${ky - 4} Z`} fill="#ffd36e" stroke="#c9683f" strokeWidth="1.2" strokeLinejoin="round" />
          <path d={`M ${kx} ${ky - 30} L ${kx + 23} ${ky - 4} L ${kx} ${ky - 4} Z M ${kx} ${ky - 4} L ${kx - 23} ${ky - 4} L ${kx} ${ky + 30} Z`} fill="#ff8f6b" />
          <path d={`M ${kx} ${ky - 30} L ${kx} ${ky + 30} M ${kx - 23} ${ky - 4} L ${kx + 23} ${ky - 4}`} stroke="#8a6447" strokeWidth="1" />
        </g>
      </svg>
    );
  }
  if (style === 'rainbow') {
    const cx = W / 2, cy = top + H + 30, R = Math.min(W * 0.44, H + 10);
    const arc = (r: number) => `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
    const bands = ['#ff9a9a', '#ffc178', '#ffe48a', '#a8e0a0', '#9cc8f0', '#c3a8ee'];
    return (
      <svg className={cls + ' gs-full'} width={W} height={cy} viewBox={`0 0 ${W} ${cy}`} aria-hidden="true">
        {bands.map((c, i) => <path key={c} d={arc(R - i * 7)} className="gs-band" stroke={c} pathLength={1} style={{ animationDelay: `${i * 0.08}s` }} />)}
        <path id="gs-arc" d={arc(R + 15)} fill="none" />
        <path d={arc(R + 15)} className="gs-arc-back" pathLength={1} />
        <text className="gs-path-text" dy="5"><textPath href="#gs-arc" startOffset="50%" textAnchor="middle">{text}</textPath></text>
      </svg>
    );
  }
  if (style === 'meteor') {
    const x0 = W * 0.92, y0 = top + 6, x1 = W * 0.08, y1 = top + H * 0.62;
    const streak = `M ${x0} ${y0} Q ${W * 0.55} ${top + H * 0.12}, ${x1} ${y1}`;
    const under = `M ${W * 0.1} ${top + H * 0.62 + 16} Q ${W * 0.55} ${top + H * 0.14 + 22}, ${W * 0.9} ${top + 30}`;
    return (
      <svg className={cls + ' gs-full'} width={W} height={top + H} viewBox={`0 0 ${W} ${top + H}`} aria-hidden="true">
        <path d={streak} className="gs-trail" pathLength={1} />
        <circle r="3.2" className="gs-head"><animateMotion dur="1.3s" fill="freeze" path={streak} keyTimes="0;1" keySplines="0.3 0 0.6 1" calcMode="spline" /></circle>
        <path id="gs-under" d={under} fill="none" />
        <text className="gs-path-text glow" dy="4"><textPath href="#gs-under" startOffset="50%" textAnchor="middle">{text}</textPath></text>
      </svg>
    );
  }
  // the rest are laid out as ordinary elements in a band of sky
  return (
    <div className={cls} style={box} aria-hidden="true">
      {style === 'plane' && <div className="gs-move">
        <span className="gs-flag">{text}</span><i className="gs-tow" />
        <svg viewBox="0 0 34 22" width="34" height="22"><path d="M1 12 L33 2 L14 21 L12 14 Z" fill="#ffffff" stroke="#9fb3cc" strokeWidth="1.1" strokeLinejoin="round" /><path d="M12 14 L33 2 L18 13 Z" fill="#dfe8f3" /></svg>
      </div>}
      {style === 'birds' && <div className="gs-move">
        <Bird flip /><span className="gs-ribbon-banner">{text}</span><Bird />
      </div>}
      {style === 'balloon' && <div className="gs-move">
        <svg viewBox="0 0 40 70" width="34" height="60"><path d="M20 2 C34 2 38 16 33 27 C29 36 24 40 20 42 C16 40 11 36 7 27 C2 16 6 2 20 2 Z" fill="#ff8f8f" /><path d="M13 9 Q10 15 12 21" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity="0.6" fill="none" /><path d="M18 42 L22 42 L20 45 Z" fill="#e06f6f" /><path d="M20 45 Q24 55 19 70" stroke="#9a8a7a" strokeWidth="1" fill="none" /></svg>
        <span className="gs-card">{text}</span>
      </div>}
      {style === 'cloud' && <div className="gs-move"><span className="gs-puff">{text}</span></div>}
      {style === 'lantern' && <div className="gs-move">
        <svg viewBox="0 0 30 38" width="28" height="36"><defs><radialGradient id="gs-lg" cx="50%" cy="60%" r="60%"><stop offset="0" stopColor="#fff1b8" /><stop offset="1" stopColor="#ff9f4a" /></radialGradient></defs><path d="M6 4 Q15 0 24 4 L27 30 Q15 35 3 30 Z" fill="url(#gs-lg)" /><path d="M10 31 L20 31 L18 36 L12 36 Z" fill="#c4673a" /></svg>
        <span className="gs-glow">{text}</span>
      </div>}
      {style === 'stars' && <div className="gs-move">
        <svg className="gs-const" viewBox="0 0 120 30" width="120" height="30"><path d="M6 22 L34 8 L62 18 L88 6 L114 16" stroke="rgba(220,230,255,0.35)" strokeWidth="0.8" fill="none" />{[[6, 22], [34, 8], [62, 18], [88, 6], [114, 16]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 1.9 : 1.4} fill="#f4f6ff" className="gs-twinkle" style={{ animationDelay: `${i * 0.7}s` }} />)}</svg>
        <span className="gs-starry">{text}</span>
      </div>}
      {style === 'hotair' && <div className="gs-move gs-drift">
        <svg viewBox="0 0 60 84" width="52" height="73"><path d="M30 2 C50 2 58 18 54 32 C50 44 40 52 36 58 L24 58 C20 52 10 44 6 32 C2 18 10 2 30 2 Z" fill="#ffd36e" /><path d="M30 2 C38 2 42 18 40 32 C38 44 34 52 33 58 L27 58 C26 52 22 44 20 32 C18 18 22 2 30 2 Z" fill="#ff8f6b" /><path d="M30 2 C33 10 33 40 30 58 C27 40 27 10 30 2 Z" fill="#fff4dc" /><path d="M25 58 L24 66 M35 58 L36 66" stroke="#8a6447" strokeWidth="1" /><rect x="22" y="66" width="16" height="10" rx="2" fill="#b07d52" stroke="#7a5638" strokeWidth="1" /></svg>
        <span className="gs-card small">{text}</span>
      </div>}
    </div>
  );
}
