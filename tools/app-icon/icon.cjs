// Noto's launcher icons: Noto fills the tile, in many moods (which one shows when: .github/android/NotoMood.java).
// Drawn as SVG on the 108x108 adaptive-icon canvas: 18..90 is visible, a round mask cuts the corners.
// Render with: node tools/app-icon/render.cjs
const INK = '#2a3040';
let N = 0;
const lin = (a, b, x = 0) => { const id = 'g' + ++N; return { id: `url(#${id})`, def: `<linearGradient id="${id}" x1="0" y1="0" x2="${x}" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>` }; };
const glow = (c, o = 1) => { const id = 'g' + ++N; return { id: `url(#${id})`, def: `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>` }; };
const line = (d, w = 4, c = INK, o = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;

// ── the notebook that fills the tile ──
function pad(band, page, o = {}) {
  const p = lin(...page), t = lin(...band);
  return `<defs>${p.def}${t.def}</defs><rect width="108" height="108" fill="${p.id}"/>
  <rect y="43" width="108" height="${o.soft ? 0 : 5}" fill="#000" opacity=".06"/>
  <rect width="108" height="43" fill="${t.id}"/><rect y="40.6" width="108" height="2.4" fill="#000" opacity=".1"/>`;
}
const rings = (o = {}) => [35, 47.7, 60.3, 73].map(x => `<rect x="${x - 3}" y="25.5" width="6" height="14" rx="3" fill="${o.fill || '#fff'}" stroke="${o.edge || '#4d5670'}" stroke-width="2"/><circle cx="${x}" cy="40.2" r="2.2" fill="#1d2433" opacity="${o.hole ?? .35}"/>`).join('');

// ── the face (eyes at 41 and 67, mouth around 75) ──
const EL = 41.2, ER = 66.8;
const eye = (x, y, rx, ry, gx = 0, gy = 0, c = INK) => `<ellipse cx="${x + gx}" cy="${y + gy}" rx="${rx}" ry="${ry}" fill="${c}"/><circle cx="${x + gx * 1.35 + rx * .38}" cy="${y + gy * 1.35 - ry * .4}" r="${rx * .4}" fill="#fff"/><circle cx="${x + gx - rx * .4}" cy="${y + gy + ry * .42}" r="${rx * .17}" fill="#fff" opacity=".75"/>`;
const eyes = (o = {}) => eye(EL, o.y ?? 63, o.rx ?? 6, o.ry ?? 8, o.gx, o.gy, o.c) + eye(ER, o.y ?? 63, o.rx ?? 6, o.ry ?? 8, o.gx, o.gy, o.c);
const cheeks = (c = '#ff9fb4', y = 74, o = 1) => `<g opacity="${o}"><ellipse cx="33" cy="${y}" rx="5.4" ry="3.4" fill="${c}"/><ellipse cx="75" cy="${y}" rx="5.4" ry="3.4" fill="${c}"/></g>`;
const smile = (w = 8, d = 9, y = 74, c = INK) => line(`M${54 - w} ${y}q${w} ${d} ${w * 2} 0`, 4.2, c);
const grin = (y = 72, w = 10, h = 11) => { const id = 'c' + ++N; const d = `M${54 - w} ${y}Q54 ${y + 2.6} ${54 + w} ${y}Q${54 + w * .8} ${y + h} 54 ${y + h}Q${54 - w * .8} ${y + h} ${54 - w} ${y}Z`; return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="#9e1d4a"/><g clip-path="url(#${id})"><rect x="${54 - w}" y="${y - 2}" width="${w * 2}" height="5.4" fill="#fff"/><ellipse cx="54" cy="${y + h}" rx="${w * .6}" ry="4.4" fill="#ff6f8e"/></g><path d="${d}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`; };
const brows = (y, lift, w = 3.2, c = INK) => line(`M35.6 ${y + lift}q5 ${-lift * .2} 10.4 ${-lift}`, w, c) + line(`M72.4 ${y + lift}q-5 ${-lift * .2} -10.4 ${-lift}`, w, c); // lift > 0: inner ends up (worried)
const happy = (y = 64, c = INK, w = 4.8) => line(`M34.8 ${y}q6.4 -8.4 12.8 0`, w, c) + line(`M60.4 ${y}q6.4 -8.4 12.8 0`, w, c);
const asleep = (y = 63, c = INK) => line(`M35 ${y}q6.2 6 12.4 0`, 4.2, c) + line(`M60.6 ${y}q6.2 6 12.4 0`, 4.2, c);
const spark = (x, y, r, c = '#fff', o = 1) => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${c}" opacity="${o}"/>`;
const star = (x, y, r, c, rot = 0) => `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = rot + i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .5 : r; return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }).join('L')}Z" fill="${c}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`;
const drop = (x, y, s = 1, c = '#6fd0ff') => `<path d="M0 -7C4 -1 5.4 1.6 5.4 4.2a5.4 5.4 0 0 1 -10.8 0C-5.4 1.6 -4 -1 0 -7Z" transform="translate(${x} ${y}) scale(${s})" fill="${c}"/><circle cx="${x - 1.8 * s}" cy="${y + 4 * s}" r="${1.4 * s}" fill="#fff" opacity=".8"/>`;
const FLAME = 'M0 0C-9 0 -14 -6.4 -14 -13.6C-14 -20 -10 -23.4 -8.4 -29C-5.6 -27 -4 -24.6 -3.6 -21.6C-1 -25 .4 -31 -1.4 -37C6.4 -33.6 14 -23.6 14 -13.6C14 -6.4 9 0 0 0Z';
const flame = (x, y, s, r = 0, a = '#ffb62e', b = '#ff5a1f') => { const g = lin(a, b); return `<defs>${g.def}</defs><g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="${FLAME}" fill="${g.id}"/><path d="${FLAME}" transform="translate(.4 0) scale(.52)" fill="#ffe680"/></g>`; };
const full = c => `<rect width="108" height="108" fill="${c}"/>`;

const BLUE = ['#3cc3ff', '#129be0'], WHITE = ['#ffffff', '#eef3f9'];
const MOODS = {
  // the everyday face, and three others that take turns so the eye never gets used to it
  normal: () => [pad(BLUE, WHITE), rings() + cheeks() + eyes() + smile()],
  peek: () => {
    const p = lin('#ffffff', '#e9eff7'), b = lin('#3cc3ff', '#129be0'), s = lin('#ffc24d', '#ff8a2b');
    const hand = x => `<rect x="${x - 6}" y="80" width="12" height="15" rx="6" fill="#1cb0f6" stroke="#0f86c4" stroke-width="2"/>`;
    return [`<defs>${s.def}</defs>${full(s.id)}<circle cx="54" cy="92" r="46" fill="#fff" opacity=".14"/><circle cx="54" cy="92" r="60" fill="#fff" opacity=".1"/>`,
      `<defs>${p.def}${b.def}</defs><rect x="25" y="44" width="58" height="70" rx="13" fill="#0f86c4"/><rect x="25" y="42" width="58" height="70" rx="13" fill="${p.id}"/><path d="M25 58V55a13 13 0 0 1 13 -13h32a13 13 0 0 1 13 13v3z" fill="${b.id}"/><rect x="25" y="58" width="58" height="2.4" fill="#000" opacity=".08"/>`
      + [36, 48, 60, 72].map(x => `<rect x="${x - 2.6}" y="35" width="5.2" height="13" rx="2.6" fill="#fff" stroke="#4d5670" stroke-width="1.9"/>`).join('')
      + eye(42.5, 73, 7, 9, 1.6, -2) + eye(65.5, 73, 7, 9, 1.6, -2) + hand(29) + hand(79)];
  },
  wink: () => [pad(['#ffb35c', '#ff7a1f'], ['#ffffff', '#fff3e6']), rings() + cheeks() + eye(EL, 62, 6.4, 8.4) + line('M60 60.4l11.4 3.6l-10.6 4', 4.4) + grin(72, 10.5, 12)],
  closeup: () => [pad(['#b98bff', '#8447e6'], ['#ffffff', '#f3ecff']).replace(/height="43"/, 'height="27"').replace('y="40.6"', 'y="25"').replace('y="43"', 'y="27"'),
    [35, 54, 73].map(x => `<rect x="${x - 4.4}" y="10" width="8.8" height="17" rx="4.4" fill="#fff" stroke="#4d5670" stroke-width="2.6"/>`).join('')
    + eye(38, 57, 12.4, 16.6, 2, -2.4) + eye(70, 57, 12.4, 16.6, 2, -2.4) + `<ellipse cx="25" cy="78" rx="6" ry="4" fill="#ff9fb4"/><ellipse cx="83" cy="78" rx="6" ry="4" fill="#ff9fb4"/>` + line('M48.4 79.4q5.6 6 11.2 0', 4.4)],
  // the day
  morning: () => {
    const g = glow('#fff3b0', .95);
    return [pad(['#ffd65a', '#ff9d2e'], ['#fffdf5', '#ffeccb']) + `<defs>${g.def}</defs><circle cx="54" cy="44" r="30" fill="${g.id}" opacity=".55"/>`,
      rings() + cheeks('#ffab9f', 73) + `<path d="M34.8 61.4h12.8a6.4 7.6 0 0 1 -12.8 0z" fill="${INK}"/><circle cx="43.6" cy="64" r="1.5" fill="#fff"/>` + line('M34 61h14.4', 3.8) + line('M60.6 63.4q6.2 4.6 12.4 0', 4.2)
      + `<ellipse cx="54" cy="77" rx="5" ry="6.2" fill="#9e1d4a" stroke="${INK}" stroke-width="3"/><ellipse cx="54" cy="80.4" rx="3" ry="2" fill="#ff6f8e"/>`];
  },
  star: () => [pad(['#b98bff', '#8447e6'], ['#ffffff', '#f3ecff']), rings() + cheeks() + star(EL, 62.6, 9, '#ffb800') + star(ER, 62.6, 9, '#ffb800') + spark(EL - 2.4, 59.4, 2.6) + spark(ER - 2.4, 59.4, 2.6) + grin(73, 9.5, 11)],
  curious: () => [pad(BLUE, WHITE), rings() + cheeks() + eye(EL, 63, 6.4, 8.8, 1.4, -1.4) + eye(ER, 63, 5.2, 7, 1.4, -1.4) + line('M35 51.6q6 -3.4 11.4 -.6', 3.2) + line('M62 53.4h9.4', 3.2)
    + line('M49.6 76.4q4 2.6 8.4 -.6', 4) + `<g transform="translate(78 78) rotate(38)"><rect x="-4" y="-17" width="8" height="19" fill="#ffc800"/><rect x="-4" y="-17" width="3" height="19" fill="#ffe066"/><rect x="-4" y="-21.6" width="8" height="5.4" rx="2" fill="#ff7d95"/><path d="M-4 2h8L0 10z" fill="#ffe3c2"/><path d="M-1.6 6.6h3.2L0 10z" fill="${INK}"/></g>`],
  soon: () => {
    const a = lin('#ffd24d', '#ff9f1a');
    return [pad(['#ffc02e', '#f58a07'], ['#ffffff', '#fff4d9']),
      rings() + cheeks('#ffab9f') + `<ellipse cx="40" cy="62" rx="7.6" ry="8.8" fill="#fff" stroke="${INK}" stroke-width="3"/><ellipse cx="66" cy="62" rx="7.6" ry="8.8" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="43.4" cy="64.4" r="4.2" fill="${INK}"/><circle cx="69.4" cy="64.4" r="4.2" fill="${INK}"/><circle cx="44.6" cy="62.8" r="1.4" fill="#fff"/><circle cx="70.6" cy="62.8" r="1.4" fill="#fff"/>`
      + brows(49.8, 1.6) + line('M40 77q3.2 -3.4 6.2 0t6.2 0', 3.6) + drop(29.4, 54, .8)
      + `<defs>${a.def}</defs><circle cx="69.6" cy="78" r="11.6" fill="#fff"/><circle cx="69.6" cy="78" r="9.4" fill="${a.id}"/><circle cx="69.6" cy="78" r="6.8" fill="#fff"/>` + line('M69.6 74.2v3.8l2.8 1.8', 2, '#e02b3a')];
  },
  // a padlock with Noto's face: your apps are waiting
  locked: () => {
    const b = lin('#ff9a3d', '#f4591c'), s = lin('#ffffff', '#ffe9da'), k = lin('#dfe6f1', '#a9b4c8');
    return [`<defs>${b.def}</defs>${full(b.id)}<circle cx="54" cy="54" r="44" fill="#fff" opacity=".1"/>`,
      `<defs>${s.def}${k.def}</defs><path d="M39 50V40a15 15 0 0 1 30 0v10" fill="none" stroke="#7d3310" stroke-opacity=".35" stroke-width="10.6" transform="translate(0 2.4)"/><path d="M39 50V40a15 15 0 0 1 30 0v10" fill="none" stroke="${k.id}" stroke-width="9"/><path d="M36.4 47V40a17.6 17.6 0 0 1 9 -15.4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>
      <rect x="27" y="48" width="54" height="40" rx="12" fill="#a83a0c" opacity=".55"/><rect x="27" y="45" width="54" height="40" rx="12" fill="${s.id}"/>`
      + eye(43, 61.6, 5, 6.8) + eye(65, 61.6, 5, 6.8) + `<ellipse cx="35.6" cy="70.6" rx="4" ry="2.6" fill="#ffab8f"/><ellipse cx="72.4" cy="70.6" rx="4" ry="2.6" fill="#ffab8f"/>` + `<circle cx="54" cy="71" r="4.2" fill="${INK}"/><path d="M52.2 72h3.6l1.4 8h-6.4z" fill="${INK}"/>`];
  },
  risk: () => [pad(['#ff6b6b', '#e02b3a'], ['#fff4f4', '#ffdcdc']), rings() + cheeks('#ff9fb4', 74) + brows(50, 3.4)
    + eyes({ rx: 7, ry: 8.4 }) + `<path d="M34.6 65.6q6.6 5 13.2 0v2q-6.6 5.8 -13.2 0z" fill="#6fd0ff"/><path d="M60.2 65.6q6.6 5 13.2 0v2q-6.6 5.8 -13.2 0z" fill="#6fd0ff"/>` + line('M38 70q-1.4 9 .8 17', 4.4, '#6fd0ff') + line('M70 70q1.4 9 -.8 17', 4.4, '#6fd0ff')
    + line('M47 80q3.4 -3.8 7 -.8q3.6 -3 7 .8', 3.6)],
  // the streak's little flame, sheltered at night
  ember: () => {
    const g = glow('#ffb04a', .95), g2 = glow('#ffd98a', .9);
    return [pad(['#5a4bd6', '#33268f'], ['#3a3380', '#1d1a4a']) + `<defs>${g.def}${g2.def}</defs><circle cx="54" cy="84" r="46" fill="${g.id}"/>`,
      rings({ fill: '#e9e6ff', edge: '#1d1a4a' }) + `<circle cx="54" cy="80" r="20" fill="${g2.id}"/>` + eye(39, 59, 6.6, 8.2, 1.2, 1.4, '#fff').replace(/fill="#fff"\/><circle/g, 'fill="#fff"/><circle').replace(/<circle[^>]*>/g, '') + eye(69, 59, 6.6, 8.2, -1.2, 1.4, '#fff').replace(/<circle[^>]*>/g, '')
      + `<circle cx="41.8" cy="62.6" r="4.2" fill="#1d1a4a"/><circle cx="66.2" cy="62.6" r="4.2" fill="#1d1a4a"/><circle cx="43.2" cy="61.2" r="1.5" fill="#ffd98a"/><circle cx="67.6" cy="61.2" r="1.5" fill="#ffd98a"/>` + brows(47.4, 2.6, 3.2, '#fff') + flame(54, 87.6, .66)];
  },
  // a Cryo day: frozen, but safe
  ice: () => {
    const g = lin('#ffffff', '#bfe9ff');
    return [pad(['#a6ecff', '#4fbdf0'], ['#f4fcff', '#c4ebff']),
      rings({ fill: '#f2fbff', edge: '#3f8fc0' }) + `<defs>${g.def}</defs><path d="M12 41h84v3q-3 9 -6 9t-5 -7q-2 -3 -4.6 0q-2.6 14 -5.4 14t-4.6 -12q-2.4 -4 -5 0q-2 6 -4 6t-4 -6q-3 -4 -6 0q-1.6 5 -3.6 5t-3.6 -5q-3 -4 -5 0q-2.4 15 -5 15t-5 -14q-3 -4 -5 0q-2 8 -5 8t-6 -10z" fill="${g.id}" stroke="#8fd6f7" stroke-width="1.4"/>`
      + eyes({ y: 67, rx: 5.6, ry: 6.8, c: '#1f5f8c' }) + cheeks('#8ecbff', 77) + line('M45 79.6l3.6 -3l3.6 3l3.6 -3l3.6 3l3.6 -3', 3.4, '#1f5f8c') + spark(28, 62, 4, '#fff') + spark(81, 64, 3.2, '#fff')];
  },
  // nobody writes, so the ink fades: a day, a few days, longer
  fade: () => [pad(['#a9c9dd', '#83a7bf'], ['#ffffff', '#eef1f5']), rings({ edge: '#93a3b5', hole: .18 }) + `<g opacity=".62">` + brows(51, 3, 3.2, '#6b7a90') + eyes({ rx: 6, ry: 7.6, gy: 1, c: '#6b7a90' }) + line('M47 78.6q7 -6 14 0', 4, '#6b7a90') + `</g>`
    + line('M26 87h20M52 87h10', 2.6, '#c9d3df')],
  ghost: () => [pad(['#cfd8e2', '#b4c0cd'], ['#fbfcfd', '#e6eaf0']), rings({ edge: '#aeb9c7', hole: .12 })
    + `<g fill="none" stroke="#8b99ac" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="3.4 5.2"><ellipse cx="${EL}" cy="63" rx="6.6" ry="8.4"/><ellipse cx="${ER}" cy="63" rx="6.6" ry="8.4"/><path d="M46 79.6q8 -7 16 0"/></g>`
    + `<circle cx="${EL}" cy="65" r="2.6" fill="#8b99ac"/><circle cx="${ER}" cy="65" r="2.6" fill="#8b99ac"/>`
    + `<g fill="none" stroke="#a9b4c2" stroke-width="1.5" stroke-linecap="round"><path d="M90 43L68 47M90 43L74 60M90 43L86 68M79.6 45q-1 5 2.2 6.6q3 1.6 6.6 4.8M73.4 46.2q-.6 8 5.4 9.2q6 1 8.4 7.6"/></g>`],
  dark: () => {
    const g = lin('#2b3560', '#10142c'), h = glow('#6f8cff', .5);
    return [`<defs>${g.def}${h.def}</defs>${full(g.id)}<circle cx="54" cy="60" r="44" fill="${h.id}"/>`,
      [35, 47.7, 60.3, 73].map(x => `<rect x="${x - 3}" y="25.5" width="6" height="14" rx="3" fill="none" stroke="#5a68a8" stroke-width="2" opacity=".55"/>`).join('')
      + `<ellipse cx="41" cy="60" rx="9.4" ry="11.4" fill="#fff"/><ellipse cx="67" cy="60" rx="9.4" ry="11.4" fill="#fff"/><circle cx="43" cy="58" r="5.6" fill="#10142c"/><circle cx="69" cy="58" r="5.6" fill="#10142c"/><circle cx="45" cy="55.8" r="2" fill="#fff"/><circle cx="71" cy="55.8" r="2" fill="#fff"/>` + brows(43.4, 2.6, 3.2, '#8fa0e6') + line('M48.6 78.4q5.4 -3.6 10.8 0', 3.6, '#8fa0e6')];
  },
  // won
  done: () => [pad(['#3fe8b8', '#0bae86'], ['#ffffff', '#ecfaf4']), rings() + cheeks('#ff9fb4', 74) + happy() + line('M43.8 74.4l7 7l14 -13.4', 5.9, '#0bae86')],
  fire: () => {
    const b = lin('#ff7a2e', '#d92316'), p = lin('#ffffff', '#fff0e2'), s = lin('#3a4258', '#0f1320');
    return [`<defs>${b.def}</defs>${full(b.id)}<circle cx="54" cy="60" r="40" fill="#ffb300" opacity=".22"/>`,
      flame(35, 56, .86, -16) + flame(73, 56, .86, 16) + flame(54, 54, 1.06)
      + `<defs>${p.def}${s.def}</defs><rect x="26" y="46" width="56" height="46" rx="13" fill="#8f1c0a" opacity=".5"/><rect x="26" y="43" width="56" height="46" rx="13" fill="${p.id}"/>`
      + `<path d="M29 55h50" stroke="#0f1320" stroke-width="4"/><path d="M31 54h20v7.4a8 8 0 0 1 -8 8h-4a8 8 0 0 1 -8 -8zM57 54h20v7.4a8 8 0 0 1 -8 8h-4a8 8 0 0 1 -8 -8z" fill="${s.id}"/>` + line('M36 65l6 -8M62 65l6 -8', 2.6, '#fff', 'opacity=".5"')
      + line('M46 76.4q9 6.4 17 -2', 4)];
  },
  crown: () => {
    const c = lin('#ffe169', '#ffab00');
    return [pad(['#ffc933', '#f09000'], ['#fffdf3', '#ffeeb8']).replace(/height="43"/, 'height="50"').replace('y="40.6"', 'y="47.6"').replace('y="43"', 'y="50"'),
      `<defs>${c.def}</defs><path d="M34 45.4L30 25.4L43 34.6L54 20.6L65 34.6L78 25.4L74 45.4Z" fill="#a85f00" opacity=".45" transform="translate(0 2.6)" stroke="#a85f00" stroke-width="3" stroke-linejoin="round"/><path d="M34 45.4L30 25.4L43 34.6L54 20.6L65 34.6L78 25.4L74 45.4Z" fill="${c.id}" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><circle cx="54" cy="38" r="3.6" fill="#ff4b6e"/><circle cx="42.4" cy="40" r="2.3" fill="#1cb0f6"/><circle cx="65.6" cy="40" r="2.3" fill="#12c79b"/>`
      + cheeks('#ff9f8f', 74) + happy(65) + grin(73, 9.5, 11) + spark(28, 58, 3.6, '#ffb800') + spark(80, 57, 4.2, '#ffb800')];
  },
  night: () => {
    const cap = lin('#7f8cff', '#4a56e0');
    return [pad(['#4757c9', '#2b3790'], ['#eef0ff', '#c9d0f5']) + spark(30, 27, 2.4, '#fff', .7) + spark(80, 33, 3, '#fff', .8),
      rings({ fill: '#eef0ff', edge: '#222b6b' }) + cheeks('#f0a3c4', 74) + asleep() + line('M50 76.4q4 3.4 8 0', 3.8)
      + line('M73 49.6h7.4l-7.4 8.4h7.4', 2.8, '#6b78dd') + line('M80 45h4.6l-4.6 5.2h4.6', 2, '#fff')];
  },
};
const LIST = Object.keys(MOODS);
const wrap = i => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108">${i}</svg>`;
const notoFull = (st, part = 'all') => { const [b, f] = MOODS[st](); return wrap(part === 'bg' ? b : part === 'fg' ? f : b + f); };
module.exports = { notoFull, LIST };
