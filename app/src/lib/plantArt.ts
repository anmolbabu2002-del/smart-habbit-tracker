// A habit's plant: grows with every vote (see stageOf). Drawn as an SVG string.
// Pot in the habit's colour; flowers from 50 votes, fruit in the habit's colour from 100, golden at 365.
/* eslint-disable */
// @ts-nocheck
const POT = {
  purple: ['#b57cf0', '#8f4fe0', '#6a2fb8', '#f3e8ff'],
  orange: ['#ffa463', '#ff7d2e', '#d4561a', '#fff0e5'],
  blue:   ['#4cc3fb', '#1a9de0', '#0b74b0', '#ddf4ff'],
  mint:   ['#3ad9b0', '#14b48b', '#0b8667', '#dcf8ef'],
  red:    ['#ff7b7b', '#f04848', '#c22a2a', '#ffe1e1'],
  yellow: ['#ffd84d', '#ffbf1a', '#d99a00', '#fff6cc'],
};
let uid = 0;
// leaf shape pointing up, centred at base (0,0)
const leafPath = (l, w) => `M0 0 C${-w} ${-l * 0.3} ${-w * 0.8} ${-l * 0.85} 0 ${-l} C${w * 0.8} ${-l * 0.85} ${w} ${-l * 0.3} 0 0 Z`;
export function plantSvg(stage: number, color: string, size: number, fill = 1): string {
  const P = POT[color] || POT.orange, id = 'pl' + (uid++);
  const G = { d: '#1f8a4c', m: '#2fae5e', l: '#5fd37f', h: '#a8f0b8' };
  let s = `<defs>
    <linearGradient id="${id}pot" x1="0" x2="1"><stop offset="0" stop-color="${P[0]}"/><stop offset=".55" stop-color="${P[1]}"/><stop offset="1" stop-color="${P[2]}"/></linearGradient>
    <linearGradient id="${id}rim" x1="0" x2="1"><stop offset="0" stop-color="${P[0]}"/><stop offset="1" stop-color="${P[1]}"/></linearGradient>
    <linearGradient id="${id}lf" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${G.m}"/><stop offset="1" stop-color="${G.l}"/></linearGradient>
    <linearGradient id="${id}lfd" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${G.d}"/><stop offset="1" stop-color="${G.m}"/></linearGradient>
    <radialGradient id="${id}can" cx=".38" cy=".3" r=".75"><stop offset="0" stop-color="#7ee39a"/><stop offset=".6" stop-color="${G.m}"/><stop offset="1" stop-color="${G.d}"/></radialGradient>
    <radialGradient id="${id}glow"><stop offset="0" stop-color="#fff4b0" stop-opacity="1"/><stop offset=".55" stop-color="#ffe066" stop-opacity=".45"/><stop offset="1" stop-color="#ffd84d" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}fr" cx=".35" cy=".3"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="${P[0]}"/><stop offset="1" stop-color="${P[2]}"/></radialGradient>
    <linearGradient id="${id}tr" x1="0" x2="1"><stop offset="0" stop-color="#a8774d"/><stop offset="1" stop-color="#7a5131"/></linearGradient>
  </defs>`;
  const pot = `<ellipse cx="60" cy="113" rx="30" ry="4.5" fill="#000" opacity=".08"/>
    <path d="M37 86 L83 86 L78 110 Q77 113 73 113 L47 113 Q43 113 42 110 Z" fill="url(#${id}pot)"/>
    <rect x="33" y="80" width="54" height="10" rx="5" fill="url(#${id}rim)"/>
    <ellipse cx="60" cy="81.5" rx="24" ry="3.2" fill="#6b4a32"/><ellipse cx="60" cy="81" rx="22" ry="2.2" fill="#8a6142"/>
    <path d="M40 92 Q41 104 45 110" stroke="#fff" stroke-opacity=".45" stroke-width="3" fill="none" stroke-linecap="round"/>
    <rect x="37" y="82" width="12" height="3" rx="1.5" fill="#fff" opacity=".45"/>`;
  const leaf = (x, y, rot, l, w, grad = 'lf') => `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="${leafPath(l, w)}" fill="url(#${id}${grad})"/><path d="M0 -1 L0 ${-l * 0.85}" stroke="${G.h}" stroke-opacity=".6" stroke-width="${w * 0.12}" stroke-linecap="round"/></g>`;
  const flower = (x, y, r = 4.2, petal = '#fff') => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="${-r * 0.62}" rx="${r * 0.48}" ry="${r * 0.62}" fill="${petal}" transform="rotate(${a})" stroke="#ffd1e3" stroke-width=".5"/>`).join('')}<circle r="${r * 0.32}" fill="#ffc531"/><circle r="${r * 0.14}" cx="-${r * 0.08}" cy="-${r * 0.08}" fill="#fff6c9"/></g>`;
  const fruit = (x, y, r = 4) => `<g><path d="M${x} ${y - r} q1 -3 3 -3.5" stroke="#6b4a32" stroke-width="1.2" fill="none" stroke-linecap="round"/><ellipse cx="${x + 2.4}" cy="${y - r - 2.4}" rx="2.2" ry="1.1" fill="${G.l}" transform="rotate(-30 ${x + 2.4} ${y - r - 2.4})"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}fr)"/></g>`;
  // the leafy crown, built from layered leaves (dark back, light front)
  const crown = (cx, cy, r, gold) => {
    // a soft, rounded crown: overlapping blobs in three tones (shade below right, light above left)
    const blobs = [[-0.55, 0.18, 0.55], [0.55, 0.2, 0.55], [0, 0.32, 0.62], [-0.32, -0.32, 0.55], [0.34, -0.3, 0.55], [0, -0.55, 0.5], [-0.7, -0.12, 0.42], [0.72, -0.1, 0.42]];
    const t = gold ? ['#c99a1e', '#f2c53d', '#ffe27a', '#fff3b8'] : ['#1f8a4c', '#2fae5e', '#5fd37f', '#a8f0b8'];
    let g = blobs.map(([x, y, k]) => `<circle cx="${cx + x * r + r * 0.06}" cy="${cy + y * r + r * 0.1}" r="${k * r}" fill="${t[0]}"/>`).join('');
    g += blobs.map(([x, y, k]) => `<circle cx="${cx + x * r}" cy="${cy + y * r}" r="${k * r * 0.94}" fill="${t[1]}"/>`).join('');
    g += blobs.filter(([x, y]) => y < 0.25).map(([x, y, k]) => `<circle cx="${cx + x * r - r * 0.07}" cy="${cy + y * r - r * 0.08}" r="${k * r * 0.62}" fill="${t[2]}"/>`).join('');
    g += [[-0.42, -0.45, 0.2], [0.2, -0.68, 0.16], [-0.78, -0.2, 0.13], [0.45, -0.42, 0.13]].map(([x, y, k]) => `<ellipse cx="${cx + x * r}" cy="${cy + y * r}" rx="${k * r}" ry="${k * r * 0.6}" fill="${t[3]}" opacity=".75" transform="rotate(-25 ${cx + x * r} ${cy + y * r})"/>`).join('');
    return g;
  };
  const trunk = (top, w) => `<path d="M${60 - w} 82 C${60 - w} ${top + 18} ${60 - w * 0.4} ${top + 8} 58 ${top} L62 ${top} C${60 + w * 0.4} ${top + 8} ${60 + w} ${top + 18} ${60 + w} 82 Z" fill="url(#${id}tr)"/><path d="M${60 - w * 0.3} 78 C${60 - w * 0.3} ${top + 20} 59 ${top + 10} 59 ${top + 4}" stroke="#c9976a" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".7"/>`;
  const SP = [[60, 32], [47, 40], [73, 40], [53, 27], [67, 27], [41, 50], [79, 50], [56, 46], [65, 50], [49, 56], [72, 58], [60, 20], [37, 40], [83, 40], [60, 58], [44, 30]];
  const n = k => Math.max(1, Math.round(k * fill));
  let b = '';
  if (stage === 6) b += `<circle cx="60" cy="44" r="56" fill="url(#${id}glow)"/>`;
  if (stage === 0) b += `<ellipse cx="60" cy="79" rx="5" ry="3.6" fill="#a8774d"/><path d="M60 77 C60 72 62 69 66 68" stroke="${G.m}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` + leaf(66, 68, 60, 9, 4.2);
  if (stage === 1) b += `<path d="M60 81 C60 74 60 68 60 62" stroke="${G.d}" stroke-width="3" fill="none" stroke-linecap="round"/>` + leaf(60, 64, -55, 17, 8) + leaf(60, 62, 55, 19, 8.5, 'lfd');
  if (stage === 2) b += `<path d="M60 81 C59 66 61 52 60 38" stroke="${G.d}" stroke-width="3.2" fill="none" stroke-linecap="round"/>` +
    [[60, 70, -60, 15], [60, 62, 60, 16], [60, 54, -55, 15], [60, 46, 55, 14], [60, 40, -20, 13], [60, 38, 25, 12]].slice(0, n(6)).map(([x, y, a, l], i) => leaf(x, y, a, l, l * 0.45, i % 2 ? 'lfd' : 'lf')).join('');
  if (stage >= 3) {
    const r = [0, 0, 0, 19, 22, 24, 27][stage], cy = [0, 0, 0, 46, 44, 43, 42][stage];
    b += trunk(cy + 4, [0, 0, 0, 4.2, 4.6, 5, 5.6][stage]) + crown(60, cy, r, stage === 6);
    
    if (stage === 4) b += SP.slice(0, n(11)).map(([x, y]) => flower(x, y + 4)).join('');
    if (stage === 5) b += SP.slice(0, 6).map(([x, y]) => flower(x, y + 4, 3.6)).join('') + SP.slice(6, 6 + n(9)).map(([x, y]) => fruit(x, y + 6)).join('');
    if (stage === 6) b += SP.slice(0, 7).map(([x, y]) => flower(x, y + 3, 3.8)).join('') + SP.slice(7, 16).map(([x, y]) => fruit(x, y + 5, 4.3)).join('') +
      [[18, 30], [102, 26], [14, 62], [106, 60], [36, 10], [86, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#ffe066" opacity=".35"/><circle cx="${x}" cy="${y}" r="2" fill="#fff6c0"/>`).join('');
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 120 120">${s}${b}${pot}</svg>`;
}
