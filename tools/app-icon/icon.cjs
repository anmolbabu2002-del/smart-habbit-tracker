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

// big eyes that hold their own on a strong colour: white, with the app's own pupils. gx, gy: where they look; only: one of the two
const L2 = 39.4, R2 = 68.6;
const look = (gx, gy, o = {}) => [L2, R2].filter((_, i) => o.only == null || o.only === i).map(x => `<ellipse cx="${x}" cy="61.6" rx="12" ry="13.2" fill="#fff"/><ellipse cx="${x + gx}" cy="${62 + gy}" rx="8.3" ry="9.8" fill="${o.ink || INK}"/><circle cx="${x + gx + 3}" cy="${58.4 + gy}" r="3.3" fill="#fff"/><circle cx="${x + gx - 3}" cy="${66.2 + gy}" r="1.5" fill="#fff" opacity=".8"/>`).join('');
const BLUE = ['#3cc3ff', '#129be0'], WHITE = ['#ffffff', '#eef3f9'];
const MOODS = {
  // an ordinary day: calm, so the others can stand out
  normal: () => [pad(BLUE, WHITE), rings() + cheeks() + eyes() + smile()],
  // ── The ones that call for you ──
  // The same Noto, never a different creature: one strong colour over the whole tile (on a full home screen that's
  // what the eye catches), big eyes straight at you, and one thing that isn't as it should be, so you look twice.
  // one left: a star in the eye
  star: () => [pad(['#5a1fd6', '#4614b8'], ['#a04bff', '#7a2cf5']), rings({ edge: '#33108a' }) + look(0, 0, { only: 0 })
    + star(R2, 62, 14.4, '#ff9d00') + star(R2, 61, 13, '#ffd21f') + star(R2 - 1, 60, 6, '#fff0a0') + line('M31.4 46.4q7 -4.6 14.6 -1.6', 3.8, '#fff') + grin(77.4, 9.6, 9.6)],
  // the hour before the lock: one eye is on the time
  soon: () => [pad(['#ff5a1f', '#ea430c'], ['#ffd81f', '#ffb80a']), rings({ edge: '#7c2606' }) + look(3, 0, { only: 0 })
    + `<circle cx="${R2}" cy="61.8" r="16" fill="${INK}"/><circle cx="${R2}" cy="61.8" r="12.6" fill="#fff"/>` + [0, 90, 180, 270].map(a => `<rect x="${R2 - 1}" y="51" width="2" height="3.4" rx="1" fill="#9aa4b8" transform="rotate(${a} ${R2} 61.8)"/>`).join('')
    + line(`M${R2} 61.8l5 3`, 3.6) + line(`M${R2} 61.8v-8.4`, 3.2, '#ff2d3f') + `<circle cx="${R2}" cy="61.8" r="2.4" fill="${INK}"/>` + line('M31.6 45.6q7 -3.6 14 -.6', 3.8) + line('M43.6 82h14', 4.8)],
  // the apps are locked, and Noto is the lock: a light shines through the keyhole
  locked: () => {
    const g = glow('#fff27a', .95);
    return [pad(['#e8380c', '#c92a04'], ['#ff7a24', '#ff5410']), `<defs>${g.def}</defs>` + rings({ edge: '#6e1a03' }) + look(0, .6)
      + brows(44.6, 2.2, 3.8) + `<ellipse cx="54" cy="81" rx="20" ry="17" fill="${g.id}"/><path d="M54 70.4a5.6 5.6 0 0 1 3 10.3l1.8 6.7h-9.6l1.8 -6.7a5.6 5.6 0 0 1 3 -10.3z" fill="#fff59b" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>`];
  },
  // late, and still open: about to cry
  risk: () => [pad(['#c20f33', '#a00828'], ['#ff4058', '#f01f42']), rings({ edge: '#5e0618' }) + look(0, -1)
    + [L2, R2].map(x => `<path d="M${x - 11.4} 66.6q5.6 -3.4 11.4 0t11.4 0q-2.6 8.4 -11.4 8.4t-11.4 -8.4z" fill="#7fdcff"/>`).join('') + line('M32 74q-2.4 8.6 -.6 17', 6, '#7fdcff') + line('M76 74q2.4 8.6 .6 17', 6, '#7fdcff')
    + brows(43.4, 4, 4, '#fff') + line('M46.4 83.4q3.8 -5.4 7.6 -2t7.6 2', 4.6, '#fff')],
  // the streak really ends tonight: its last flame, and Noto's eyes on nothing else
  ember: () => {
    const g = glow('#ff8a2b', .95), h = glow('#ffd27a', .9);
    return [pad(['#1a1440', '#120d30'], ['#251c58', '#120d30']) + `<defs>${g.def}${h.def}</defs><circle cx="54" cy="84" r="50" fill="${g.id}"/><circle cx="54" cy="80" r="26" fill="${h.id}"/>`,
      rings({ fill: '#ff9a4a', edge: '#0c0824' }) + look(0, 1.6, { ink: '#120d30' }).replace(/<circle[^>]*\/>/g, '') + flame(L2 + 1, 71.6, .36) + flame(R2 - 1, 71.6, .36) + brows(44.8, 3, 3.8, '#fff') + flame(54, 95, .86)];
  },
  // a Cryo day: frozen stiff
  ice: () => {
    const g = lin('#ffffff', '#c9f1ff');
    return [pad(['#0c7be0', '#0a66c4'], ['#4fd0ff', '#15a0f2']), rings({ edge: '#063c80' }) + look(0, 1.4)
      + `<defs>${g.def}</defs><path d="M10 40.6h88v8q-3 5 -7 1.4q-2.4 7.4 -5.4 7.4t-5 -8q-4 -3 -7.6 .6q-3.6 3.4 -7.4 -.6q-2.6 9.6 -5.4 9.6t-5.2 -9.6q-4 -3 -8 .4q-4 3 -7.6 -.8q-2.4 6.4 -5 6.4t-4.8 -6.4q-3.4 -3 -6.6 .4q-2 8.4 -4.8 8.4t-4.8 -8.4q-5 2 -9.4 -1.4z" fill="${g.id}"/>`
      + line('M43 82.4l3.8 -3.6l3.7 3.6l3.7 -3.6l3.7 3.6l3.7 -3.6l3.6 3.6', 4, '#fff')];
  },
  // a day missed: Noto looks up over the edge for you, in a colour that's never there otherwise
  fade: () => { const p = lin('#ffffff', '#e9f3fb'), t = lin('#3cc3ff', '#0f93dc'), b = lin('#ffe11f', '#ffb400');
    return [`<defs>${b.def}</defs>${full(b.id)}`, `<defs>${p.def}${t.def}</defs><path d="M22 108V50a10 10 0 0 1 10 -10h44a10 10 0 0 1 10 10v58z" fill="#a85b00" opacity=".35" transform="translate(0 -2.4)"/><path d="M22 108V50a10 10 0 0 1 10 -10h44a10 10 0 0 1 10 10v58z" fill="${p.id}"/><path d="M22 58.4V50a10 10 0 0 1 10 -10h44a10 10 0 0 1 10 10v8.4z" fill="${t.id}"/>`
      + [35, 47.7, 60.3, 73].map(x => `<rect x="${x - 2.9}" y="33" width="5.8" height="14" rx="2.9" fill="#fff" stroke="#4d5670" stroke-width="2"/>`).join('') + eye(41, 74.6, 9.4, 11.8, 0, -.8) + eye(67, 74.6, 9.4, 11.8, 0, -.8)]; },
  // three days: hanging upside down to be seen
  away: () => { const b = lin('#ff5fa8', '#f0247a');
    const [p, f] = MOODS.normal(); const id = 'c' + ++N;
    return [`<defs>${b.def}</defs>${full(b.id)}`, `<clipPath id="${id}"><rect x="21" y="20" width="66" height="96" rx="13"/></clipPath><g transform="rotate(180 54 54) translate(0 5) rotate(-5 54 90)"><rect x="21" y="18" width="66" height="96" rx="13" fill="#8a0a42" opacity=".45"/><g clip-path="url(#${id})">${p}</g>${rings()}`
      + cheeks('#ff9fb4', 74) + eye(40, 60.6, 8.2, 10.4, 0, 1.4) + eye(68, 60.6, 8.2, 10.4, 0, 1.4) + smile(7, 7, 77.4) + '</g>']; },
  // a week: Noto left a light on for you
  dark: () => {
    const n = (d, c, w = 3.4) => line(d, w * 2.6, c, 'opacity=".2"') + line(d, w * 1.6, c, 'opacity=".35"') + line(d, w, c) + line(d, w * .36, '#fff', 'opacity=".85"');
    const g = glow('#19d3ff', .34), o = (x, y, rx, ry) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0`;
    return [`${full('#0b0a1c')}<defs>${g.def}</defs><circle cx="54" cy="58" r="48" fill="${g.id}"/>`,
      n('M36 30H72a8 8 0 0 1 8 8V78a8 8 0 0 1 -8 8H36a8 8 0 0 1 -8 -8V38a8 8 0 0 1 8 -8z', '#19d3ff', 3) + n('M41 24.6v9.6M54 24.6v9.6M67 24.6v9.6', '#ff3fa4', 3) + n('M29.6 42.6h48.8', '#19d3ff', 2)
      + n(o(43.4, 57.6, 4.6, 6.4), '#ffe14d', 3) + n(o(64.6, 57.6, 4.6, 6.4), '#ffe14d', 3) + n('M46.4 73.4q7.6 5.4 15.2 0', '#ff3fa4', 3)];
  },
  // one of the phone's settings is off, so Noto can't look after you: a mouth that's a switch, and it's off
  off: () => { const g = lin('#39424f', '#1f2733'), k = lin('#ffffff', '#dfe6ee');
    return [pad(['#58b80a', '#459c00'], ['#d3f73a', '#a4e31a']), rings({ edge: '#2c6300' }) + look(-2.4, 2.8) + brows(43.6, 3, 3.8)
      + `<defs>${g.def}${k.def}</defs><rect x="38.6" y="73.4" width="30.8" height="14.8" rx="7.4" fill="${g.id}"/><circle cx="46.200" cy="81.600" r="5.800" fill="#000" opacity=".3"/><circle cx="46.200" cy="80.800" r="5.600" fill="${k.id}"/><circle cx="61.400" cy="80.800" r="2.500" fill="none" stroke="#7f8b9b" stroke-width="1.9"/>`]; },
  // won
  done: () => [pad(['#3fe8b8', '#0bae86'], ['#ffffff', '#ecfaf4']), rings() + cheeks('#ff9fb4', 74) + happy() + line('M43.8 74.4l7 7l14 -13.4', 5.9, '#0bae86')],
};
const LIST = Object.keys(MOODS);
const wrap = i => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108">${i}</svg>`;
const notoFull = (st, part = 'all') => { const [b, f] = MOODS[st](); return wrap(part === 'bg' ? b : part === 'fg' ? f : b + f); };
module.exports = { notoFull, LIST };
