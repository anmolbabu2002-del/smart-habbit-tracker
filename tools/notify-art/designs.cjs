// The designs of Noto's notifications: where the words go, how they look, what's behind them and where the picture sits.
// One list for both: the phone (render.cjs writes it into NotoDesigns.java, NotoCard draws it) and the preview here:
//   node designs.cjs out.png [names]
// Everything is measured on a card of 312 x 128. A side (a) is s = from the left edge, e = from the right, c = from the middle.
const mix = (c, d, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k) + parseInt(d.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
let N = 0;
const lin = (a, b, v = 'x1="0" y1="0" x2="0" y2="1"') => { const id = 'd' + ++N; return [`url(#${id})`, `<defs><linearGradient id="${id}" ${v}><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`]; };
const blur = (x, y, r, c, o, ry = r) => { const id = 'd' + ++N; return `<defs><radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset=".5" stop-color="${c}" stop-opacity="${o * .42}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="url(#${id})"/>`; };
const fill = (a, b = a, v) => { const [g, d] = lin(a, b, v); return `${d}<rect width="420" height="128" fill="${g}"/>`; };
const soft = (x, y, r, o = .24) => blur(x, y, r, '#3a4664', o, r * .34);
const white = () => fill('#ffffff', '#e8ecf4') + blur(300, 24, 200, '#ffffff', 1);
/** A block seen from one corner */
const block = (x, y, w, h, c) => { const e = w * .5, [a, d] = lin(mix(c, '#ffffff', .52), mix(c, '#ffffff', .22)), [b, f] = lin(c, mix(c, '#000000', .1)), [g, i] = lin(mix(c, '#000000', .16), mix(c, '#000000', .32)); return d + f + i + `<path d="M${x} ${y}l${-w} ${-e}v${-h}l${w} ${e}z" fill="${b}"/><path d="M${x} ${y}l${w} ${-e}v${-h}l${-w} ${e}z" fill="${g}"/><path d="M${x} ${y - h}l${-w} ${-e}l${w} ${-e}l${w} ${e}z" fill="${a}"/>`; };
const orb = (x, y, r, c) => { const id = 'd' + ++N; return soft(x, y + r * 1.02, r * 1.25, .3) + `<defs><radialGradient id="${id}" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="${mix(c, '#ffffff', .75)}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, '#000000', .28)}"/></radialGradient></defs><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`; };
const flag = (x, y, c = '#12c79b') => `<path d="M${x} ${y}v-28" stroke="#1d2433" stroke-width="2.400" stroke-linecap="round"/><path d="M${x + 1} ${y - 28}q7 -3 12 0t9 0v11q-5 3 -9 0t-12 0z" fill="${c}"/>`;

/** What's behind the words, 420 wide: the side that matters stays in view on every phone */
const BEHIND = {
  // white, and it looks 3D: drawn with light and shade
  white: () => white(), cream: () => fill('#fff8ee', '#ffeeda') + blur(330, 20, 170, '#ffffff', .9),
  blocks: () => white() + soft(340, 110, 84) + [[306, 92, 8], [324, 101, 22], [342, 110, 38]].map(([x, y, h], i) => block(x, y, 18, h, ['#ffb27a', '#ff9a55', '#ff8c42'][i])).join('') + flag(342, 62),
  orbs: () => white() + orb(296, 84, 15, '#ffc93c') + orb(336, 74, 24, '#ff8c42') + orb(384, 60, 37, '#1cb0f6'),
  tiles: () => white() + soft(330, 116, 100, .2) + [0, 1, 2].map(r => [0, 1, 2].map(c => { const x = 334 + (c - r) * 25, y = 50 + (c + r) * 12.5, on = r === 1 && c === 1; return block(x, y + 12, 22, on ? 20 : 8, on ? '#12c79b' : '#dfe5f0'); }).join('')).join(''),
  arch: () => { const [a, d] = lin('#ffffff', '#cfd8e8', 'x1="0" y1="0" x2="1" y2="0"'), [b, e] = lin('#ff9f5a', '#ffd08a'); return white() + soft(338, 116, 92) + d + e + `<path d="M286 116V74a52 52 0 0 1 104 0v42z" fill="${a}"/><path d="M302 116V76a36 36 0 0 1 72 0v40z" fill="#b9c4da"/><path d="M308 116V78a33 33 0 0 1 66 0v38z" fill="${b}"/><circle cx="342" cy="84" r="14" fill="#fff" opacity=".9"/>`; },
  discs: () => white() + soft(340, 112, 74) + [['#1cb0f6', 104, 52], ['#12c79b', 88, 42], ['#ffc800', 72, 32], ['#ff8c42', 56, 22]].map(([c, y, r]) => `<path d="M${340 - r} ${y - 10}v10a${r} ${r * .32} 0 0 0 ${2 * r} 0v-10z" fill="${mix(c, '#000000', .16)}"/><ellipse cx="340" cy="${y - 10}" rx="${r}" ry="${r * .32}" fill="${mix(c, '#ffffff', .22)}"/>`).join('') + flag(340, 46, '#ff5a5a'),
  // colour, and nothing on it
  orange: () => fill('#ff9a50', '#f97a24'), ink: () => fill('#1a2033', '#0f1320'), snow: () => fill('#ffffff'), yellow: () => fill('#ffd23f', '#ffc107'), blue: () => fill('#2fb9fb', '#1499e0'), mint: () => fill('#1fd6a8', '#0fb98f'), coral: () => fill('#ff7a6b', '#f2554a'), violet: () => fill('#8b5cf6', '#6a3fd6'),
  // soft light
  meshday: () => fill('#1cb0f6', '#12c79b', 'x1="0" y1="0" x2="1" y2="1"') + blur(70, 0, 200, '#8f6bff', .75) + blur(380, 140, 220, '#ffe06b', .6) + blur(260, 20, 140, '#ffffff', .28),
  meshsun: () => fill('#ff8c42', '#ff5f6d', 'x1="0" y1="0" x2="1" y2="1"') + blur(360, 0, 210, '#ffd75e', .85) + blur(60, 130, 210, '#c43b8c', .55),
  meshnight: () => fill('#141a3a', '#2a1b52', 'x1="0" y1="0" x2="1" y2="1"') + blur(350, 120, 220, '#ff7a45', .6) + blur(120, 0, 200, '#2f6bff', .5),
  meshmilk: () => fill('#fdf4ff', '#eaf6ff') + blur(60, 120, 190, '#ffc9a3', .7) + blur(360, 10, 200, '#9fdcff', .75) + blur(230, 130, 130, '#ffe9a0', .6),
  // flat shapes
  shapes: () => `<rect width="420" height="128" fill="#12c79b"/><circle cx="420" cy="128" r="92" fill="#0c9e7a"/><circle cx="420" cy="128" r="58" fill="#ffc800"/><path d="M276 128V64a32 32 0 0 1 64 0v64z" fill="#fff"/><rect x="308" width="32" height="32" fill="#ff8c42"/><path d="M340 0h32v32a32 32 0 0 1 -32 -32z" fill="#1d2433"/>`,
  sunrise: () => '<rect width="420" height="128" fill="#ffe3c2"/>' + [[104, '#ffc98e'], [80, '#ffab5c'], [56, '#ff8c42'], [32, '#fff3e0']].map(([r, c]) => `<circle cx="330" cy="128" r="${r}" fill="${c}"/>`).join(''),
  stairs: () => '<rect width="420" height="128" fill="#1cb0f6"/>' + [0, 1, 2, 3].map(i => `<rect x="${292 + i * 32}" y="${98 - i * 24}" width="140" height="130" fill="${['#1499e0', '#0f7fc0', '#0b669e', '#084f7d'][i]}"/>`).join('') + '<circle cx="336" cy="33" r="14" fill="#ffc800"/>',
  blooms: () => '<rect width="420" height="128" fill="#2b1f4d"/>' + [[300, 92, '#ff8c42'], [348, 40, '#ffc800'], [396, 96, '#1cb0f6']].map(([x, y, c]) => [0, 1, 2, 3].map(i => `<ellipse cx="${x}" cy="${y}" rx="29" ry="12" fill="${c}" opacity=".88" transform="rotate(${i * 45} ${x} ${y})"/>`).join('') + `<circle cx="${x}" cy="${y}" r="8" fill="#fff"/>`).join(''),
  pulse: () => '<rect width="420" height="128" fill="#6c3bb0"/><path d="M-4 104H168l10 -16l12 28l16 -44l14 32h40c26 0 20 -44 44 -44s18 30 40 30s22 -52 46 -52s22 22 80 22" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="374" cy="29" r="6.500" fill="#ffc800"/>',
  way: () => '<rect width="420" height="128" fill="#ff8c42"/><path d="M0 120C120 120 190 116 232 96S282 74 306 74S340 70 352 40" fill="none" stroke="#fff" stroke-width="3.400" stroke-linecap="round" stroke-dasharray="1 9"/>' + `<path d="M352 40v-24" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M353 16q8 -3 14 0t10 0v13q-5 3 -10 0t-14 0z" fill="#fff"/>`,
  ticks: () => { let o = fill('#ff8c42', '#f2711f'); for (let r = 0; r < 5; r++) for (let c = 0; c < 11; c++) o += `<g transform="translate(${c * 46 - 10 + (r % 2) * 23} ${r * 34 - 6}) rotate(-14)"><path d="M-8 0l6 6l11 -13" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="${r === 2 && c === 8 ? 1 : .2}"/></g>`; return o; },
  dots: () => { let o = '<rect width="420" height="128" fill="#101628"/>'; for (let r = 0; r < 8; r++) for (let c = 0; c < 24; c++) { const x = 10 + c * 18, y = 10 + r * 16; o += `<circle cx="${x}" cy="${y}" r="${(1.2 + Math.max(0, 1 - Math.hypot(x - 360, (y - 64) * 1.3) / 120) * 6.5).toFixed(1)}" fill="${x > 250 ? '#ff8c42' : '#3a4568'}"/>`; } return o; },
  waves: () => '<rect width="420" height="128" fill="#0f7fc0"/>' + [0, 1, 2, 3].map(i => `<path d="M0 ${52 + i * 20}q35 -22 70 0t70 0t70 0t70 0t70 0t70 0t70 0t70 0V128H0z" fill="${['#1b95d8', '#36aeea', '#6cc8f4', '#b5e4fb'][i]}" transform="translate(${-i * 24} 0)"/>`).join(''),
  lines: () => '<rect width="420" height="128" fill="#fffdf6"/>' + [34, 58, 82, 106].map(y => `<path d="M0 ${y}H420" stroke="#cfe3f2" stroke-width="1.300"/>`).join('') + '<path d="M44 0V128" stroke="#ffb3a6" stroke-width="1.500"/>' + [14, 38, 62, 86, 110].map(y => `<circle cx="16" cy="${y}" r="4.500" fill="#dbe2ec"/>`).join(''),
  sky: () => fill('#dff4ff', '#bfe8ff'), night2: () => fill('#1a0f0c') + blur(300, 150, 230, '#ff6a1f', .75, 120)
};

const INK = '#1d2433', W = '#ffffff', OR = '#f2711f';
/** name: [family, needs, behind, its side, words, picture, extra, the words' own move, a row's colour]
 *  needs: - = nothing   L = a thing that looks good on white   T = any thing, on its own colour   V/U = a view, as it is or mirrored
 *         F = Noto   # = a number ("12 days")   G = a streak   R = some of today done   K = this week's marks
 *  words: [side, x, y, width, height, t/m/b = top, middle, bottom, biggest letters, rows, colour, colour of the last word, colour of the small line, s/c/e = lined up] */
const w = (a, x, y, wd, h, v, max, rows, c, last = '', sub = c, al = a) => [a, x, y, wd, h, v, max, rows, c, last, sub, al];
const o = (a, cx, cy, k) => [a, cx, cy, k];
const DESIGNS = {
  lt_right: ['lit', 'L', 'white', 'e', w('s', 20, 12, 168, 104, 'm', 26, 3, INK, '', '#6b7690'), o('e', 66, 62, .96), '', '', '#f1f4f9'],
  lt_left: ['lit', 'L', 'cream', 's', w('e', 18, 12, 168, 104, 'm', 26, 3, INK, '', '#8a6a4c', 's'), o('s', 66, 62, .96), '', '', '#fff3e4'],
  lt_top: ['lit', 'L', 'white', 'e', w('c', 0, 80, 276, 38, 'm', 22, 1, INK, '', '#6b7690'), o('c', 0, 41, .62), '', '', '#f1f4f9'],
  lt_huge: ['lit', 'L', 'white', 'e', w('s', 20, 12, 134, 104, 'b', 25, 3, INK, OR, '#6b7690'), o('e', 78, 0, 2), '', '', '#f1f4f9'],
  blocks: ['three', '-', 'blocks', 'e', w('s', 20, 12, 168, 104, 'm', 27, 3, INK, '', '#6b7690'), null, '', '', '#ff9a55'],
  orbs: ['three', '-', 'orbs', 'e', w('s', 20, 12, 158, 104, 'm', 27, 3, INK, '', '#6b7690'), null, '', 'pop', '#1cb0f6'],
  tiles: ['three', '-', 'tiles', 'e', w('s', 20, 12, 126, 104, 'm', 26, 3, INK, '', '#6b7690'), null, '', '', '#12c79b'],
  arch: ['three', '-', 'arch', 'e', w('s', 20, 12, 158, 104, 'm', 27, 3, INK, '', '#6b7690'), null, '', '', '#ff9f5a'],
  discs: ['three', '-', 'discs', 'e', w('s', 20, 12, 138, 104, 'm', 27, 3, INK, '', '#6b7690'), null, '', '', '#1cb0f6'],
  slab: ['three', '-', 'white', 'e', w('c', 0, 24, 224, 62, 'm', 27, 2, W, '', '#ffe3cf'), null, 'slab', 'pop', '#ff8c42'],
  ring: ['three', 'R', 'white', 'e', w('e', 16, 14, 168, 100, 'm', 23, 3, INK, '', '#6b7690', 's'), null, 'ring', '', '#ff9a55'],
  num3d: ['number', '#', 'white', 'e', w('c', 0, 88, 276, 32, 'm', 19, 1, INK, '', '#6b7690'), null, 'num3d', 'pop', '#ff8c42'],
  numcut: ['number', '#', 'ink', 'e', w('s', 20, 20, 138, 90, 'b', 27, 3, W, '', '#aab6d6'), null, 'numcut', '', '#101628'],
  numbig: ['number', '#', 'orange', 'e', w('e', 18, 14, 134, 100, 'm', 24, 3, W, '#7c3208', '#ffe7d6', 's'), null, 'numbig', '', '#ff8c42'],
  grid: ['number', 'G', 'cream', 'e', w('s', 20, 76, 272, 42, 'm', 20, 1, '#5a2a0c', '', '#a06a40'), null, 'grid', '', '#ff9a55'],
  date: ['number', '-', 'sky', 's', w('e', 18, 12, 170, 104, 'm', 25, 3, INK, '', '#4f6b82', 's'), null, 'date', '', '#1cb0f6'],
  sayorange: ['words', '-', 'orange', 'e', w('c', 0, 12, 280, 104, 'm', 48, 2, W, '#7c3208', '#ffe7d6'), null, 'caps', 'pop', '#ff8c42'],
  sayink: ['words', '-', 'ink', 'e', w('s', 20, 14, 272, 100, 'b', 42, 2, W, '#ff8c42', '#8e9bbd'), null, '', '', '#151b2c'],
  saysnow: ['words', '-', 'snow', 'e', w('s', 20, 12, 272, 104, 'm', 42, 2, INK, OR, '#6b7690'), null, '', '', '#ffffff'],
  sayyellow: ['words', '-', 'yellow', 'e', w('e', 20, 14, 272, 100, 'b', 42, 2, INK, '', '#6b4f00'), null, '', 'pop', '#ffc93c'],
  sayblue: ['words', '-', 'blue', 'e', w('s', 20, 14, 272, 100, 't', 40, 2, W, '#ffe06b', '#dff3ff'), null, '', '', '#1ca7ee'],
  sayunder: ['words', '-', 'snow', 'e', w('c', 0, 12, 272, 88, 'm', 34, 2, INK, '', '#6b7690'), null, 'under', '', '#ffffff'],
  sayecho: ['words', '-', 'violet', 'e', w('c', 0, 44, 290, 40, 'm', 36, 1, W, '', W), null, 'echo', '', '#7a4ce6'],
  viewtop: ['view', 'V', '', '', w('s', 20, 14, 190, 100, 't', 24, 3, W), null, 'glow', '', ''],
  viewlow: ['view', 'V', '', '', w('s', 20, 14, 200, 100, 'b', 24, 3, W), null, 'glow', '', ''],
  viewflip: ['view', 'U', '', '', w('e', 20, 14, 190, 100, 't', 24, 3, W), null, 'glow', '', ''],
  viewflop: ['view', 'U', '', '', w('e', 20, 14, 200, 100, 'b', 24, 3, W), null, 'glow', '', ''],
  meshday: ['light', '-', 'meshday', 'e', w('c', 0, 12, 270, 104, 'm', 34, 2, W), null, '', 'rise', '#1db8cf'],
  meshsun: ['light', '-', 'meshsun', 'e', w('s', 20, 14, 240, 100, 'b', 32, 2, W), null, '', '', '#ff7a55'],
  meshnight: ['light', '-', 'meshnight', 'e', w('e', 20, 14, 240, 100, 't', 32, 2, W), null, '', 'rise', '#2a2050'],
  meshmilk: ['light', '-', 'meshmilk', 'e', w('c', 0, 12, 270, 104, 'm', 32, 2, INK, '', '#5b6272'), null, '', '', '#eef3fb'],
  shapes: ['flat', '-', 'shapes', 'e', w('s', 20, 12, 138, 104, 'm', 25, 3, W), null, '', '', '#12c79b'],
  sunrise: ['flat', '-', 'sunrise', 'e', w('s', 18, 12, 158, 104, 't', 25, 3, '#6b2f08', '', '#a8622c'), null, '', '', '#ffc98e'],
  stairs: ['flat', '-', 'stairs', 'e', w('s', 20, 12, 142, 104, 'm', 25, 3, W), null, '', '', '#1499e0'],
  blooms: ['flat', '-', 'blooms', 'e', w('s', 20, 12, 142, 104, 'b', 25, 3, W, '#ffc800'), null, '', '', '#2b1f4d'],
  pulse: ['flat', '-', 'pulse', 'e', w('s', 20, 14, 180, 54, 't', 20, 2, W), null, '', '', '#6c3bb0'],
  way: ['flat', '-', 'way', 'e', w('s', 20, 14, 196, 66, 't', 24, 2, W), null, '', '', '#ff8c42'],
  ticks: ['flat', '-', 'ticks', 'e', w('s', 32, 36, 200, 56, 'm', 20, 1, '#c2500f', '', '#a8622c'), null, 'pill', 'pop', '#ff8c42'],
  dots: ['flat', '-', 'dots', 'e', w('s', 20, 12, 142, 104, 'm', 26, 3, W), null, '', '', '#101628'],
  waves: ['flat', '-', 'waves', 'e', w('s', 20, 12, 250, 42, 't', 24, 1, W), null, '', '', '#1b95d8'],
  says: ['noto', 'F', 'sky', 's', w('s', 130, 24, 160, 80, 'm', 21, 3, INK, '#1480c4', '#4f6b82'), o('s', 60, 64, .9), 'bubble', '', '#cdeeff'],
  saysr: ['noto', 'F', 'cream', 'e', w('e', 130, 24, 160, 80, 'm', 21, 3, INK, OR, '#8a6a4c', 's'), o('e', 60, 64, .9), 'bubbler', '', '#ffe9d2'],
  peeks: ['noto', 'F', 'meshsun', 'e', w('s', 20, 12, 120, 104, 'm', 24, 3, W), o('e', 78, 0, 2), '', '', '#ff7a55'],
  page: ['paper', '-', 'lines', 's', w('s', 84, 57, 212, 44, 'm', 22, 1, INK, '', '#6b7690'), null, 'page', '', '#fffdf6'],
  note: ['paper', '-', 'blue', 'e', w('c', 0, 24, 180, 78, 'm', 23, 3, '#5a4300', '', '#8a6c10'), null, 'note', 'pop', '#ffd84d'],
  chat: ['paper', '-', 'snow', 'e', w('e', 32, 66, 210, 40, 'm', 19, 1, W, '', W), null, 'chat', 'rise', '#ffffff'],
  onright: ['thing', 'T', '', '', w('s', 20, 14, 170, 100, 'b', 24, 3, W), o('e', 64, 62, .98), 'glow', '', ''],
  onleft: ['thing', 'T', '', '', w('e', 18, 14, 166, 100, 'm', 24, 3, W, '', W, 's'), o('s', 66, 62, .98), 'glow', '', ''],
  ontop: ['thing', 'T', '', '', w('c', 0, 80, 280, 38, 'm', 22, 1, W), o('c', 0, 41, .62), 'glow', '', ''],
  onhuge: ['thing', 'T', '', '', w('s', 20, 14, 134, 100, 'm', 24, 3, W), o('e', 78, 0, 2), 'glow', '', ''],
  // a clock running down to the lock (C)
  lockring: ['clock', 'C', '', '', w('s', 20, 78, 170, 34, 'm', 18, 2, W), o('e', 64, 62, .98), 'glow', '', ''],
  lockink: ['clock', 'C', 'ink', 'e', w('c', 0, 80, 276, 30, 'm', 18, 1, '#ffb27a'), null, '', '', '#151b2c'],
  lockorange: ['clock', 'C', 'orange', 'e', w('e', 20, 78, 250, 34, 'm', 18, 1, '#7c3208'), null, '', '', '#ff8c42'],
  week: ['number', 'K', '', '', w('s', 20, 66, 272, 50, 'm', 24, 1, W), null, 'glow', '', '#12c79b']
};
/** What you'd say instead, crossed out or answered */
const LATER = ['Later.', 'Tomorrow.', 'Someday.', 'Maybe.', 'Not now.', 'In a minute.', 'Next week.'], PUT_OFF = ['I’ll do it later', 'Maybe tomorrow?', 'Not in the mood', 'Just 5 more minutes', 'I’m a bit tired'];
/** Things too pale for a white card */
const PALE = ['spark', 'ring', 'steps', 'cup', 'plane', 'switch', 'ice'];
module.exports = { BEHIND, DESIGNS, LATER, PUT_OFF, PALE, fill };
if (require.main === module) require('./preview.cjs');
