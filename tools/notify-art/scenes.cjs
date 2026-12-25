// The scenes on Noto's notification cards (which one goes with which words: .github/android/NotoNudge.java).
// Most are one well-drawn thing that says what it's about; Noto (the app's own drawing, app/src/components/NotoArt.tsx)
// is only in a few, so it stays a pleasure to see them. A habit's own card shows its icon instead. Each scene sits at the right end of a coloured
// card, 160 x 120, see-through around it. A few scenes have 4 frames. Render with: node tools/notify-art/render.cjs
const path = require('path'), APP = path.resolve(__dirname, '../../app');
const esbuild = require(APP + '/node_modules/esbuild');
const built = esbuild.buildSync({ stdin: { contents: `import { createElement as h } from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { NotoArt } from './src/components/NotoArt'; import { EXPRESSIONS, REST } from './src/lib/noto/face';
  export const noto = (ex, more = {}, o = {}) => renderToStaticMarkup(h(NotoArt, { f: { ...REST, ...EXPRESSIONS[ex].face, ...more }, fx: o.fx ?? EXPRESSIONS[ex].fx ?? [], t: o.t ?? 0.35, wear: o.wear ?? null, wink: o.wink ?? 0 }));`, resolveDir: APP, loader: 'tsx' },
  bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic', logLevel: 'error' });
const m = { exports: {} }; new Function('module', 'exports', 'require', built.outputFiles[0].text)(m, m.exports, require);

let N = 0;
/** Noto with their feet at (x, y), h units tall */
const noto = (x, y, h, ex, more, o = {}) => {
  const k = h / 100, s = m.exports.noto(ex, more, o).replace(/<svg[^>]*>/, '').replace('</svg>', '');
  return `<g transform="translate(${x} ${y}) rotate(${o.rot || 0}) scale(${(o.flip ? -k : k).toFixed(3)} ${k.toFixed(3)}) translate(-80 -132)" ${o.op ? `opacity="${o.op}"` : ''}>${s}</g>`;
};
const lin = (a, b) => { const id = 'n' + ++N; return [`url(#${id})`, `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`]; };
const rad = (a, o = 1) => { const id = 'n' + ++N; return [`url(#${id})`, `<defs><radialGradient id="${id}"><stop offset="0" stop-color="${a}" stop-opacity="${o}"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient></defs>`]; };
const line = (d, w, c = '#fff', o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;
const spark = (x, y, r, c = '#fff', o = 1) => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${c}" opacity="${o}"/>`;
const shade = (x, y, w) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * .12}" fill="#000" opacity=".14"/>`;
// a soft hill to stand on: fades into the card at both ends
const hill = (y, c, o = 1, x = 92, w = 74) => { const [g, d] = rad(c, o); return `${d}<ellipse cx="${x}" cy="${y + 16}" rx="${w}" ry="22" fill="${g}"/>`; };
const disc = (x, y, r, o = .16) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${o}"/><circle cx="${x}" cy="${y}" r="${r * .74}" fill="#fff" opacity="${o}"/>`;
const FL = 'M0 0C-9 0 -14 -6.4 -14 -13.6C-14 -20 -10 -23.4 -8.4 -29C-5.6 -27 -4 -24.6 -3.6 -21.6C-1 -25 .4 -31 -1.4 -37C6.4 -33.6 14 -23.6 14 -13.6C14 -6.4 9 0 0 0Z';
const flame = (x, y, s, r = 0, sx = 1, sy = 1) => { const [g, d] = lin('#ffc23d', '#ff4f1a'); return `${d}<g transform="translate(${x} ${y}) rotate(${r}) scale(${s * sx} ${s * sy})"><path d="${FL}" fill="#c9320a" transform="translate(1.6 .6)"/><path d="${FL}" fill="${g}"/><path d="${FL}" transform="translate(.4 -1) scale(.52)" fill="#fff0a3"/></g>`; };
const paper = (x, y, w, h, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="2.4" y="3" width="${w}" height="${h}" rx="6" fill="#000" opacity=".16"/><rect width="${w}" height="${h}" rx="6" fill="#fff"/>`;

const ball = (x, y, r, a, b) => { const [g, d] = lin(a, b); return `${d}<circle cx="${x}" cy="${y}" r="${r}" fill="${g}"/>`; };
const soft = (x, y, r, c = '#fff', o = .5) => { const [g, d] = rad(c, o); return `${d}<circle cx="${x}" cy="${y}" r="${r}" fill="${g}"/>`; };
/** a dark copy under something, for a little depth */
const deep = (i, dx = 0, dy = 5, o = .2) => `<g transform="translate(${dx} ${dy})" style="filter:brightness(0)" opacity="${o}">${i}</g>${i}`;
/** The week as seven stones, n of them ticked, today's glowing */
const week = n => { const [g, d] = lin('#ffffff', '#d5fff0'), P = [[30, 82], [51, 60], [75, 74], [97, 50], [118, 66], [133, 40], [147, 18]];
  return [`${d}` + soft(92, 60, 66, '#fff', .28) + line('M' + P.map(p => p.join(' ')).join('L'), 6, '#fff', .35) + P.map(([x, y], i) => i < n ? deep(`<circle cx="${x}" cy="${y}" r="13" fill="${g}"/>`, 0, 3) + line(`M${x - 5} ${y + .4}l3.6 3.8l7 -7.6`, 3.8, '#0ca678') : i === n ? soft(x, y, 24, '#fff27a', .95) + deep(`<circle cx="${x}" cy="${y}" r="13" fill="#ffd21f"/>`, 0, 3) + spark(x, y, 9) : `<circle cx="${x}" cy="${y}" r="11" fill="#fff" opacity=".3"/>`).join('')]; };
const S = {
  sunrise: () => { const [h, d] = lin('#ff9d4d', '#f2683c'), [k, d2] = lin('#ffc46b', '#ff9448'), [w, d3] = lin('#fff', '#ffe3a8');
    return [soft(98, 60, 62, '#fff2b8', .95) + `<circle cx="98" cy="58" r="44" fill="#fff" opacity=".16"/>` + ball(98, 58, 30, '#fffbe0', '#ffd23f') + `${d}${d2}${d3}<path d="M22 120q18 -40 52 -40t58 26q10 8 28 4v10z" fill="${k}"/><path d="M4 120q30 -26 66 -20t90 -8v28z" fill="${h}"/><path d="M66 120q22 -8 8 -15t14 -9q-4 5 6 9t-8 15z" fill="${w}" opacity=".9"/>` + line('M40 40q6 -6 12 0q6 -6 12 0M58 24q4 -4 8 0q4 -4 8 0', 2.6, '#fff', .85)]; },
  wave: () => [disc(88, 62, 50) + shade(88, 110, 27) + noto(88, 110, 86, 'happy', { armR: 138, tilt: -5, mouthSmile: .95, mouthOpen: .32, tongue: .5, blush: .8 }) + line('M133 42q5 5 4 12M139 35q9 9 7 21', 3.2, '#fff', .85)],
  flex: () => [disc(88, 62, 50) + shade(88, 110, 27) + noto(88, 110, 86, 'determined', { armL: 148, armR: 148, lidAngle: .25, browAngle: .35, mouthSmile: .9 }, { fx: [] }) + spark(38, 38, 8, '#ffe066') + spark(140, 26, 6, '#fff') + spark(147, 84, 5, '#ffe066')],
  page: () => { const [p, d] = lin('#ffd84d', '#ff9d00'), [b, d2] = lin('#ffffff', '#e6f3fb'), [t, d3] = lin('#ff7d95', '#f0476a');
    const pad = `<rect x="38" y="16" width="78" height="92" rx="12" fill="${b}"/><path d="M38 38V28a12 12 0 0 1 12 -12h54a12 12 0 0 1 12 12v10z" fill="${t}"/>` + [54, 69, 84, 99].map(x => `<rect x="${x - 3}" y="8" width="6" height="16" rx="3" fill="#fff" stroke="#4d5670" stroke-width="2"/>`).join('');
    return [`${d}${d2}${d3}` + soft(84, 62, 66, '#fff', .3) + `<g transform="rotate(-6 77 62)">${deep(pad)}` + line('M52 56h34M52 72h48M52 88h26', 5, '#dfe7f0') + '</g>'
      + `<g transform="translate(112 96) rotate(36)">${deep(`<rect x="-8" y="-66" width="16" height="54" fill="${p}"/><rect x="-8" y="-78" width="16" height="13" rx="5" fill="#ff7d95"/><rect x="-8" y="-68" width="16" height="5" fill="#dfe5ee"/><path d="M-8 -12h16L0 8z" fill="#ffe3c2"/><path d="M-3.2 0h6.4L0 8z" fill="#2f3542"/>`, 3, 3, .16)}<rect x="-8" y="-63" width="5" height="51" fill="#fff" opacity=".4"/></g>`]; },
  run: () => [disc(90, 62, 48) + line('M18 52h24M10 72h28M24 92h18', 5, '#fff', .55) + shade(90, 111, 27) + noto(90, 106, 84, 'excited', { tilt: 9, armL: 62, armR: 70, gazeX: .7, eyeOpen: 1.05 }) + line('M132 26l6 6l12 -13', 5.4, '#fff') + spark(141, 88, 5, '#fff', .8)],
  star: () => [0, 1, 2, 3].map(i => { const u = [0, 1, 0, -1][i]; return disc(88, 62, 50) + shade(88, 110, 27 - Math.abs(u)) + noto(88, 110 - (i % 2 ? 5 : 0), 84, 'starstruck', { tilt: u * 4 }, { fx: ['starEyes'], t: 0 }) + spark(34, 36, 7 + u * 2, '#ffe066') + spark(142, 30, 8 - u * 2, '#fff') + spark(146, 84, 5 + u, '#ffe066'); }),
  phone: () => { const [g, d] = lin('#56627f', '#232a3e'), [f, d2] = lin('#ffb06b', '#f0559b'), [q, d3] = lin('#fff', '#ffe9a8');
    return [`${d}${d2}${d3}` + soft(86, 60, 64, '#fff', .3) + `<g transform="rotate(-9 66 62)">` + deep(`<rect x="38" y="6" width="58" height="108" rx="13" fill="${g}"/>`) + `<rect x="43" y="13" width="48" height="94" rx="8" fill="#f3f5fa"/><rect x="48" y="19" width="38" height="34" rx="6" fill="${f}"/><rect x="48" y="58" width="38" height="34" rx="6" fill="#8fd0ff"/><rect x="48" y="97" width="22" height="4" rx="2" fill="#cfd6e4"/><path d="M61 30l13 7l-13 7z" fill="#fff"/></g>`
      + `<g transform="translate(118 54) rotate(8)">${deep(`<path d="M-22 -24h44a6 6 0 0 1 6 6V12L14 26h-36a6 6 0 0 1 -6 -6V-18a6 6 0 0 1 6 -6z" fill="${q}"/>`)}<path d="M28 12L14 26V16a4 4 0 0 1 4 -4z" fill="#f0c95a"/>` + line('M-13 0l8.6 9L13 -10', 7, '#12b886') + '</g>']; },
  clock: () => { const [g, d] = lin('#fff', '#e3e9f4'), [r, d2] = lin('#ffd84d', '#ff9d00');
    return [`${d}${d2}` + soft(92, 60, 68, '#fff', .3) + deep(`<circle cx="92" cy="60" r="48" fill="${r}"/>`) + `<circle cx="92" cy="60" r="39" fill="${g}"/>` + Array.from({ length: 12 }, (_, i) => `<rect x="90.6" y="25.4" width="2.8" height="${i % 3 ? 4 : 8}" rx="1.4" fill="${i % 3 ? '#c3ccdb' : '#7d889e'}" transform="rotate(${i * 30} 92 60)"/>`).join('')
      + `<path d="M92 60V29a31 31 0 0 1 26.8 46.5z" fill="#ff5a36" opacity=".18"/>` + line('M92 60V34', 6, '#2f3542') + line('M92 60L112 71.6', 6, '#2f3542') + '<circle cx="92" cy="60" r="5.4" fill="#ff5a36"/>' + line('M56 42a42 42 0 0 1 16 -19', 4, '#fff', .6)]; },
  mountain: () => { const [a, d] = lin('#ffffff', '#c3dcf2'), [b, d2] = lin('#a7cdec', '#4b80b6'), [c, d3] = lin('#5f97cc', '#30609a'), [h, d4] = lin('#3f74ae', '#28518a');
    return [`${d}${d2}${d3}${d4}` + soft(92, 46, 62, '#fff', .6) + `<path d="M4 120L50 62L72 86L96 30L156 120Z" fill="${b}"/><path d="M96 30L156 120H104L92 86L103 66Z" fill="${c}" opacity=".8"/><path d="M96 30L75.6 77.6L85 72L91 80L98 67L106 77L114 68L122.6 70Z" fill="${a}"/><path d="M50 62L37 78.4L45 77L50 82L57 74L61.4 74.4Z" fill="${a}"/><path d="M0 120q28 -20 62 -12t98 -4v16z" fill="${h}"/>`
      + line('M60 112q18 -6 12 -14t12 -12t4 -14', 3, '#fff', .9).replace('stroke-linejoin', 'stroke-dasharray=".5 7" stroke-linejoin') + '<path d="M96 32V7" stroke="#2f3542" stroke-width="3.4" stroke-linecap="round"/><path d="M97.6 8q10 -4.6 18 0t14 0v14q-7 4.6 -14 0t-18 0z" fill="#ff5a36"/><path d="M97.6 8q10 -4.6 18 0v14q-8 -4.6 -18 0z" fill="#ff7d5c"/>']; },
  lock: () => { const [g, d] = lin('#ffffff', '#ffd9c2'), [k, d2] = lin('#f4f7fc', '#9fabc2');
    return [`${d}${d2}` + soft(92, 62, 68, '#fff3c4', .5) + deep(`<path d="M66 62V40a26 26 0 0 1 52 0v22" fill="none" stroke="${k}" stroke-width="13"/><rect x="50" y="54" width="84" height="62" rx="17" fill="${g}"/>`) + line('M70 40a22 22 0 0 1 12 -18', 3.6, '#fff', .8)
      + `<path d="M50 98v1a17 17 0 0 0 17 17h50a17 17 0 0 0 17 -17v-1a17 17 0 0 1 -17 12H67a17 17 0 0 1 -17 -12z" fill="#e8a27f" opacity=".5"/><circle cx="92" cy="79" r="9" fill="#d9480f"/><path d="M88 82h8l3 18h-14z" fill="#d9480f"/>`]; },
  flame: () => [[1, 1, 0], [1.05, .94, -3], [.96, 1.07, 2.4], [1.02, .97, -1.4]].map(([sx, sy, r], i) => soft(94, 74, 62 + (i % 2) * 4, '#ff9d3d', .8) + shade(94, 114, 26) + flame(94, 113, 2.9, r, sx, sy)
    + [[50, 50, 2.6], [136, 42, 3.2], [128, 20, 2], [60, 24, 2.2]].map(([x, y, q], n) => `<circle cx="${x}" cy="${y - ((i + n) % 4) * 5}" r="${q}" fill="#ffd27a" opacity="${[.9, .7, .45, .2][(i + n) % 4]}"/>`).join('')),
  night: () => [0, 1, 2, 3].map(i => { const [g, d] = lin('#fffbe3', '#ffcf5c'), [h, d2] = lin('#5b6be0', '#3545ae'), [k, d3] = lin('#3c4bb8', '#262f86');
    return `${d}${d2}${d3}` + soft(96, 48, 60, '#ffe9a8', .5) + `<path d="M104 12a36 36 0 1 0 25 62a42 42 0 0 1 -25 -62z" fill="${g}"/><circle cx="80" cy="50" r="4.4" fill="#eab54a" opacity=".35"/><circle cx="92" cy="68" r="3" fill="#eab54a" opacity=".35"/><circle cx="74" cy="66" r="2.4" fill="#eab54a" opacity=".3"/>`
      + spark(130, 30, 8, '#fff', [1, .5, .9, .4][i]) + spark(46, 24, 5, '#fff', [.4, .9, .5, 1][i]) + spark(146, 62, 5, '#fff', [.6, 1, .5, .9][i]) + spark(38, 64, 3.6, '#fff', [.9, .5, 1, .6][i])
      + `<path d="M10 120q26 -34 62 -24t88 -10v34z" fill="${h}"/><path d="M0 120q40 -20 84 -12t76 -4v16z" fill="${k}"/><path d="M118 100v-9l9 -7l9 7v9z" fill="#1d2468"/><rect x="123.6" y="91" width="6.6" height="6.6" rx="1.4" fill="#ffd76b"/>`; }),
  ice: () => { const [a, d] = lin('#ffffff', '#b8ecff'), [b, d2] = lin('#8edcff', '#2f9fe6'), [c, d3] = lin('#d8f6ff', '#5cbff2');
    const flake = (x, y, r, o = 1) => `<g transform="translate(${x} ${y})" stroke="#fff" stroke-width="${r * .16}" stroke-linecap="round" fill="none" opacity="${o}">` + [0, 60, 120].map(q => `<path d="M0 ${-r}V${r}M${-r * .3} ${-r * .8}L0 ${-r * .5}L${r * .3} ${-r * .8}M${-r * .3} ${r * .8}L0 ${r * .5}L${r * .3} ${r * .8}" transform="rotate(${q})"/>`).join('') + '</g>';
    return [`${d}${d2}${d3}` + soft(92, 60, 66, '#fff', .5) + deep(`<path d="M92 10L126 34V86L92 112L58 86V34Z" fill="${b}"/>`) + `<path d="M92 10L126 34L92 52L58 34Z" fill="${a}"/><path d="M58 34L92 52V112L58 86Z" fill="${c}"/><path d="M92 52L126 34V86L92 112Z" fill="${b}"/><path d="M66 46v30" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>` + flake(108, 74, 13, .95) + flake(142, 28, 10, .9) + flake(38, 88, 8, .8) + spark(42, 30, 6)]; },
  fade: () => { const [g, d] = lin('#7fa2ff', '#3558d6'); return [`${d}` + disc(84, 62, 48, .12) + shade(80, 110, 25) + noto(80, 110, 82, 'sorry', { gazeY: -.2, gazeX: .5, tilt: -3, armL: 8, armR: 60 }, { op: .5 }) + `<g fill="none" stroke="#fff" stroke-width="2.6" stroke-dasharray="4 6" stroke-linecap="round" opacity=".9"><rect x="45.6" y="34.6" width="67.4" height="72.4" rx="13" transform="rotate(-3 80 108)"/></g>`
    + `<path d="M134 34C143 48 147 54 147 61a13 13 0 0 1 -26 0C121 54 125 48 134 34Z" fill="#000" opacity=".14" transform="translate(1.6 3)"/><path d="M134 34C143 48 147 54 147 61a13 13 0 0 1 -26 0C121 54 125 48 134 34Z" fill="${g}"/><path d="M127 60a7.4 7.4 0 0 0 5 7" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".8"/>`]; },
  alarm: () => [-7, 6, -5, 7].map((r, i) => { const [g, d] = lin('#fff', '#e3e9f4'), [b, d2] = lin('#ffb13d', '#ff7a1f');
    return `${d}${d2}` + soft(92, 62, 66, '#fff', .35) + `<g transform="rotate(${r} 92 70)">` + deep(`<path d="M52 34a18 18 0 0 1 30 -16zM132 34a18 18 0 0 0 -30 -16z" fill="#ffd84d"/><path d="M62 104l-8 11M122 104l8 11" stroke="#2f3542" stroke-width="7" stroke-linecap="round"/><circle cx="92" cy="68" r="42" fill="${b}"/>`) + `<circle cx="92" cy="68" r="33" fill="${g}"/><path d="M92 16v-6M85 9h14" stroke="#2f3542" stroke-width="5" stroke-linecap="round"/>` + line('M92 68V46', 5.6, '#2f3542') + line('M92 68l14 9', 5.6, '#2f3542') + '<circle cx="92" cy="68" r="4.4" fill="#ff5a36"/></g>' + line(i % 2 ? 'M144 50q9 14 3 30M40 50q-9 14 -3 30' : 'M140 46q12 18 4 38M44 46q-12 18 -4 38', 4, '#fff', .9); }),
  trophy: () => { const [g, d] = lin('#fff0a3', '#ffab0f'), [h, d2] = lin('#ffc93d', '#e88400'), [b, d3] = lin('#ffffff', '#cfc6ff');
    const cup = `<path d="M62 26H44q-4 30 24 36M122 26h18q4 30 -24 36" fill="none" stroke="${h}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M58 14h68v26q0 32 -34 36q-34 -4 -34 -36z" fill="${g}"/><path d="M86 74h12l3 18H83z" fill="${h}"/><rect x="66" y="92" width="52" height="20" rx="6" fill="${b}"/>`;
    return [`${d}${d2}${d3}` + soft(92, 54, 68, '#fff6c9', .75) + deep(cup) + `<path d="M66 20h9v24q0 16 8 25q-17 -8 -17 -28z" fill="#fff" opacity=".5"/>` + `<g transform="translate(92 41)"><path d="M0 -15l4.6 9.6l10.4 1.4l-7.6 7.4l1.8 10.4L0 8.8l-9.2 5l1.8 -10.4L-15 -4l10.4 -1.4z" fill="#fff" transform="scale(.92)"/></g>` + spark(38, 74, 6) + spark(146, 72, 8) + spark(140, 12, 5) + spark(42, 12, 4)]; },
  medal: () => { const [g, d] = lin('#fff3b0', '#ffa90f'), [r, d2] = lin('#ff6b7d', '#e02b52'), [q, d3] = lin('#ffd23f', '#f08c00');
    return [`${d}${d2}${d3}` + soft(92, 66, 66, '#fff6c9', .7) + deep(`<path d="M58 4h26l14 44H78zM126 4h-26L86 48h20z" fill="${r}"/><circle cx="92" cy="74" r="38" fill="${q}"/>`) + `<circle cx="92" cy="74" r="30" fill="${g}"/><path d="M68 66a26 26 0 0 1 18 -18" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>` + line('M79 75l9.6 9.6L107 65', 9, '#e07a00') + spark(142, 44, 7) + spark(42, 60, 6) + spark(138, 104, 5)]; },
  week3: () => week(3),
  week4: () => week(4),
  week5: () => week(5),
  week6: () => week(6),
};
module.exports = { SCENES: S, wrap: i => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">${i}</svg>` };
