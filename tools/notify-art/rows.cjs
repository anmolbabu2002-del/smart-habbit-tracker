// The designs at the size a notification normally has (48 high, as wide as the phone gives it): all of it at a glance,
// nothing to pull open. NotoCard.row draws the same on the phone: change both together.
//   node tools/notify-art/rows.cjs out.png [names] [width]
const { DESIGNS, BEHIND } = require('./designs.cjs');

// A piece of the big design's background, at the right end: [x, y, width, height] of it, and how wide it gets, and how much of that the words leave free
const CROP = { blocks: [231, 16, 183, 110, 80, 62], orbs: [235, 18, 185, 112, 80, 62], tiles: [214, 18, 194, 116, 80, 62], arch: [220, 12, 194, 116, 80, 62], discs: [222, 10, 194, 116, 80, 62], shapes: [262, 0, 158, 122, 62, 62], sunrise: [222, 12, 198, 116, 82, 76], stairs: [272, 8, 148, 115, 62, 62], blooms: [262, 8, 158, 122, 62, 62], pulse: [224, 8, 196, 116, 81, 82], way: [214, 8, 176, 116, 73, 70], dots: [262, 6, 150, 116, 62, 62], ticks: [0, 22, 420, 76, 264, 0] };
/** The background of a row, 420 x 48 */
const rowBack = k => {
  if (k === 'lines') return '<rect width="420" height="48" fill="#fffdf6"/><path d="M0 19.500H420M0 39.500H420" stroke="#cfe3f2"/><path d="M28 0V48" stroke="#ffb3a6" stroke-width="1.200" transform="translate(-20 0)"/>';
  const at = (art, x, y, w, h, X, W) => `<svg x="${X}" y="0" width="${W}" height="48" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="none">${art}</svg>`, all = BEHIND[k](), c = CROP[k];
  if (!c) return at(all, 0, 0, 420, 128, 0, 420);
  // the art without what's behind it, on the same colour: no edge between them
  const art = all.replace(/<rect width="420" height="128"[^>]*>/, '').replace(/<ellipse [^>]*rx="200"[^>]*>/, ''), base = /rx="200"/.test(all) ? BEHIND.white() : all.match(/^(<defs>.*?<\/defs>)?<rect width="420" height="128"[^>]*>/)[0];
  return at(base, 0, 0, 420, 128, 0, 420) + at(art, ...c.slice(0, 4), 420 - c[4], c[4]);
};
/** A view as a strip: from how high, by what it is */
const STRIP = { flag: 8 }, strip = way => STRIP[way] ?? 30;

/** [words: x, what they leave free of the width, biggest letters, rows, lined up s/c/e], [picture: s/e, middle from that side, its height, size] */
const ROWS = {};
for (const [k, [fam, need, bg, , words, pic, extra]] of Object.entries(DESIGNS)) {
  const al = words[11];
  let w = [14, 28, 25, 2, al], p = null;
  if (CROP[bg] && bg !== 'ticks') w = [14, 18 + CROP[bg][5], 21, 2, 's'];
  if (pic) { const huge = pic[3] === 2, left = pic[0] !== 'e'; p = huge ? ['e', 36, 33, 78] : [left ? 's' : 'e', 32, 24, pic[3] < .7 ? 40 : 45]; w = huge ? [14, 92, 21, 2, 's'] : left ? [62, 74, 21, 2, 's'] : [14, 76, 21, 2, 's']; }
  Object.assign(w, { slab: [24, 48, 20, 2, 'c'], ring: [56, 68, 20, 2, 's'], num3d: [14, 26, 20, 2, 's'], numbig: [14, 26, 20, 2, 's'], numcut: [14, 110, 20, 2, 's'], grid: [14, 26, 17, 1, 's'], date: [60, 72, 20, 2, 's'], echo: [14, 28, 25, 1, 'c'], under: [14, 28, 23, 1, 'c'], caps: [14, 28, 27, 2, 'c'], pill: [24, 66, 17, 2, 's'], bubble: [74, 92, 18, 2, 's'], bubbler: [18, 92, 18, 2, 's'], note: [44, 88, 17, 2, 'c'], chat: [14, 28, 14, 1, 'e'], page: [34, 46, 18, 1, 's'] }[extra] || {});
  if (need === 'C') { w = [98, 110, 17, 2, 's']; p = null; }
  if (need === 'K') w = [14, 28, 17, 1, 's'];
  if (need === 'V' || need === 'U') w = need === 'U' ? [62, 76, 22, 2, 'e'] : [14, 76, 22, 2, 's'];
  ROWS[k] = [w, p, k === 'waves' ? 'glow' : extra];
}
module.exports = { ROWS, rowBack, strip };

/** NotoCard.row's words, in the browser */
function drawRow(all) {
  document.querySelectorAll('canvas').forEach((cv, n) => {
    const { R, W, words, extra, clock, marks } = all[n]; let { head, sub } = all[n];
    const g = cv.getContext('2d'); g.scale(3, 3); g.textBaseline = 'alphabetic';
    let [x, free, max, most, al] = R; const col = words[8], last = words[9] === '-' ? '' : words[9], subc = words[10];
    let w = W - free;
    const wid = (t, f = 'NB') => { g.font = `100px ${f}`; return g.measureText(t).width / 100; };
    const text = (t, X, Y, s, c, f = 'NB', A = 's') => { g.font = `${s}px ${f}`; g.fillStyle = c; g.textAlign = { s: 'left', c: 'center', e: 'right' }[A]; g.fillText(t, X, Y); };
    const box = (X, Y, Wd, H, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(X, Y, Wd, H, r); g.fill(); }, line = (c, lw, f) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); f(); g.stroke(); };
    let y = 4, h = 40;
    if (extra.startsWith('num')) {
      const num = head.match(/\d+/)[0], rest = head.replace(num, '').trim(), cut = extra === 'numcut', z = (cut ? 78 : 42) * Math.min(1, (cut ? 84 : 84) / (wid(num) * (cut ? 78 : 42)));
      if (cut) text(num, W - 6, 24 + z * .37 + 6, z, '#ffc800', 'NB', 'e');
      else { if (extra === 'num3d') for (let i = 4; i > 0; i--) text(num, 14 + i * .6, 24 + z * .36 + i - 2, z, '#c95312'); text(num, 14, 24 + z * .36 - (extra === 'num3d' ? 2 : 0), z, extra === 'num3d' ? '#ff8c42' : '#ffffff'); const nw = wid(num) * z + 12; x += nw; w -= nw; }
      head = rest;
    }
    if (sub && (/^[a-z]/.test(sub) || ['grid', 'chat', 'page'].includes(extra))) { head = head + (/^[a-z]/.test(sub) || /[.?]$/.test(head) ? ' ' : '. ') + sub; sub = ''; } // (one sentence)
    if (extra === 'caps' && head.length <= 22) head = head.toUpperCase();
    if (extra === 'grid') { y = 4; h = 22; } else if (marks) { y = 23; h = 22; } else if (extra === 'chat') { y = 22; h = 20; } else if (extra === 'page') { y = 20; h = 22; } else if (extra === 'slab') { y = 7; h = 31; } else if (extra === 'under') h = 36; else if (/bubble/.test(extra)) { y = 7; h = 34; } else if (extra === 'pill' || extra === 'note') { y = 8; h = 32; }
    let sr = sub ? [sub] : [], small = sub ? Math.min(12, w / wid(sub, 'NM')) : 0;
    if (small && small < 9.5) { const q = sub.split(' '); let best = 1e9; for (let i = 1; i < q.length; i++) { const two = [q.slice(0, i).join(' '), q.slice(i).join(' ')], m = Math.max(...two.map(t => wid(t, 'NM'))); if (m < best) { best = m; sr = two; } } small = Math.min(10.5, w / best); }
    const sh = sr.length * small * 1.2 + (sub ? 1 : 0);
    const ws = head.split(' '); let L = null;
    const go = (i, rs) => { if (i === ws.length) { const s = Math.min(max, w / Math.max(...rs.map(r => wid(r))), (h - sh) / (rs.length * 1.08)), score = s * (rs.slice(0, -1).every(r => /[.,?]$/.test(r)) ? 1.15 : 1) * (1 - .07 * rs.length) - Math.abs(wid(rs[0]) - wid(rs[rs.length - 1])) * .1; if (!L || score > L.score) L = { s, rs, score }; return; } if (rs.length === (sub ? 1 : most)) return; for (let e = i + 1; e <= ws.length; e++) go(e, [...rs, ws.slice(i, e).join(' ')]); };
    go(0, []);
    const lh = L.s * 1.08, H = L.rs.length * lh + sh, top = y + (h - H) / 2, X = al === 's' ? x : al === 'e' ? x + w : x + w / 2, wide = Math.max(...L.rs.map(r => wid(r) * L.s), ...sr.map(t => wid(t, 'NM') * small)), left = al === 's' ? x : al === 'e' ? x + w - wide : x + (w - wide) / 2;
    if (extra === 'slab') { box(8, 8, W - 16, 36, 13, '#00000012'); box(8, 6, W - 16, 36, 13, '#c9571a'); box(8, 3, W - 16, 36, 13, '#ff8c42'); line('#ffffff70', 1.6, () => { g.moveTo(22, 6.5); g.lineTo(W - 22, 6.5); }); }
    if (extra === 'pill') box(left - 12, top - 4, wide + 24, H + 8, (H + 8) / 2, '#ffffff');
    if (/bubble/.test(extra)) { const r = extra === 'bubbler', B = r ? 8 : 64, bw = W - 72, t = r ? B + bw : B, q = r ? 1 : -1; box(B, 5, bw, 38, 12, '#ffffff'); g.beginPath(); g.moveTo(t - q * 2, 19); g.lineTo(t + q * 6, 24); g.lineTo(t - q * 2, 29); g.fill(); }
    if (extra === 'note') { g.save(); g.translate(W / 2, 24); g.rotate(-.025); box(-wide / 2 - 17, -21, wide + 36, 45, 3, '#00000022'); box(-wide / 2 - 18, -22.5, wide + 36, 45, 3, '#ffe169'); g.translate(-W / 2, -24); }
    if (extra === 'chat') { const t = 'Maybe tomorrow?'; box(8, 3, wid(t, 'NM') * 10.5 + 16, 17, 8.5, '#e9edf4'); text(t, 16, 15, 10.5, '#5b6272', 'NM'); box(left - 11, 22, wide + 22, 23, 11, '#1cb0f6'); }
    if (extra === 'page') { const t = 'Tomorrow.'; text(t, 34, 15.500, 12, '#9aa4b8'); line('#9aa4b8', 1.5, () => { g.moveTo(33, 11.800); g.lineTo(35 + wid(t) * 12, 11.800); }); line('#1d2433', 1.8, () => g.roundRect(15, 25, 11.500, 11.500, 3.500)); }
    if (extra === 'date') { box(12, 6, 40, 39, 9, '#3a466422'); box(12, 4, 40, 39, 9, '#ffffff'); g.save(); g.beginPath(); g.roundRect(12, 4, 40, 39, 9); g.clip(); g.fillStyle = '#ff5a5a'; g.fillRect(12, 4, 40, 12); g.restore(); text('SAT', 32, 13.200, 8.5, '#fff', 'NB', 'c'); text('12', 32, 37.500, 23, '#1d2433', 'NB', 'c'); }
    if (extra === 'ring') { const arc = (c, lw, dy, e) => line(c, lw, () => g.arc(30, 23 + dy, 15.500, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * e)); arc('#dbe2ee', 6.5, 0, 1); arc('#c95312', 6.5, 1.5, .75); arc('#ff8c42', 6.5, 0, .75); text('3/4', 30, 26.500, 10, '#1d2433', 'NB', 'c'); }
    if (extra === 'grid') { const q = (W - 28 + 3.5) / 15; for (let i = 0; i < 15; i++) { const X2 = 14 + i * q, S = 12; if (i === S) line('#ff8c42', 1.8, () => g.roundRect(X2 + .9, 30.900, q - 5.300, q - 5.300, 3)); else box(X2, 30, q - 3.5, q - 3.5, 3.2, i < S ? '#ff8c42' : '#f3dcc5'); } }
    if (marks) for (let i = 0; i < 7; i++) { const cx = 21 + i * 19, on = i < marks; if (on) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, 13, 7, 0, 7); g.fill(); line('#0f9b76', 2, () => { g.moveTo(cx - 3, 13.200); g.lineTo(cx - .8, 15.400); g.lineTo(cx + 3.2, 10.800); }); } else line(i === marks ? '#ffffff' : '#ffffff55', 1.8, () => g.arc(cx, 13, 6.1, 0, 7)); }
    if (extra === 'echo') for (const q of [-1, 1]) text(L.rs[0], X, top + lh * .8 + q * lh * .95, L.s, '#ffffff38', 'NB', al);
    if (extra === 'glow' || clock && col === '#ffffff') { g.shadowColor = '#00000070'; g.shadowBlur = 9; g.shadowOffsetY = 2; }
    L.rs.forEach((r, i) => { const Y = top + lh * (i + .8), cut = r.lastIndexOf(' ') + 1; if (last && i === L.rs.length - 1 && (cut > 0 || L.rs.length > 1)) { const wd = wid(r) * L.s, sx = al === 's' ? X : al === 'e' ? X - wd : X - wd / 2; text(r.slice(0, cut), sx, Y, L.s, col); text(r.slice(cut), sx + wid(r.slice(0, cut)) * L.s, Y, L.s, last); } else text(r, X, Y, L.s, col, 'NB', al); });
    sr.forEach((t, i) => text(t, X, top + L.rs.length * lh + 1 + small * (i * 1.2 + .9), small, subc, 'NM', al));
    g.shadowColor = 'transparent';
    if (extra === 'under') line('#ff8c42', 3.6, () => { g.moveTo(left + wide * .1, top + H + 2.5); g.quadraticCurveTo(left + wide * .5, top + H - 1.5, left + wide * .9, top + H + 2); });
    if (extra === 'note') g.restore();
    if (clock) text('28:50', 14, 32.500, 25, clock, 'NB');
  });
}

if (require.main === module) {
  const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { S, BACK, scrim } = require('./scenes.cjs'), call = f => (f ? f() : '');
  const W = +process.argv[4] || 234, only = process.argv[3], F = n => fs.readFileSync(path.resolve(__dirname, `../../.github/android/res/font/nunito_${n}.ttf`)).toString('base64');
  const SAY = process.env.LONG ? [['Nothing to explain. Just start.', ''], ['Drink two full litres of…', 'No spare days left this week.'], ['You came back. That’s the hard part.', ''], ['Good timing. Phone’s in your hand.', '']]
    : [['You said you would.', ''], ['Boring works.', ''], ['Your turn.', ''], ['Small thing. Big pattern.', ''], ['Proof over plans.', ''], ['Before you feel like it.', ''], ['Steady wins.', ''], ['Gym', 'Your usual time.'], ['Less thinking. More doing.', ''], ['12 days', 'on the line.'], ['Noto is paused.', 'Turn on “Usage access” and I’m back.']];
  const TH = ['i_shoe', 'p_bonsai', 'i_target', 'p_cherry', 'flame3', 'hour', 'i_book', 'key', 'rocket', 'i_chess', 'p_maple', 'medal'], FA = ['n_smug', 'n_hi', 'n_proud', 'n_wink'], VI = (process.env.VIEWS || 'lake m_k2 city m_fuji aurora pines').split(' ');
  let names = Object.keys(DESIGNS).filter(k => !only || new RegExp(only).test(k)); if (process.env.VIEWS) names = VI.map(() => 'viewtop');
  const data = names.map((k, i) => {
    const [, need, bg, , words] = DESIGNS[k], j = process.env.VIEWS ? i : Object.keys(DESIGNS).indexOf(k), [R, p, rx] = ROWS[k];
    const m = need === '#' ? [['12 days', 'Tonight decides.'], ['2 minutes', 'still counts.'], ['365 days', 'Keep the flame.']][j % 3] : need === 'C' ? [['until your apps lock', ''], ['left to keep your apps', '']][j % 2] : need === 'F' ? [['Instagram? Already?', ''], ['Hey. Good to see you.', ''], ['Nobody’s watching. Do it anyway.', '']][j % 3] : SAY[j % SAY.length];
    const sc = need === 'F' ? FA[j % 4] : /[VU]/.test(need) ? VI[j % VI.length] : need === 'K' ? 'week5' : need === 'C' ? 'ring' : TH[j % TH.length], s = S[sc];
    let back = bg ? `<svg style="position:absolute;top:0;${bg === 'sky' && need === 'F' ? 'left' : 'right'}:0" width="420" height="48" viewBox="0 0 420 48">${rowBack(bg)}</svg>` : /[VU]/.test(need) ? `<svg style="position:absolute;inset:0;${need === 'U' ? 'transform:scaleX(-1)' : ''}" width="${W}" height="48" viewBox="-136 ${strip(s.way)} 336 69" preserveAspectRatio="xMaxYMid slice">${s.on ? BACK[s.on]() : ''}${call(s.back)}${s.move()}${call(s.front)}${scrim()}</svg>` : `<svg style="position:absolute;inset:0" width="${W}" height="48" viewBox="-136 0 336 128" preserveAspectRatio="none">${s.on ? BACK[s.on]() : ''}</svg>`;
    if (p) { const q = p[3], cx = p[0] === 's' ? p[1] : W - p[1]; back += `<svg style="position:absolute;left:${cx - q / 2}px;top:${p[2] - q / 2}px" width="${q}" height="${q}" viewBox="82 -2 128 128">${call(s.still)}${s.move()}</svg>`; }
    return { html: `<div class="n"><i></i><div class="c">${back}<canvas width="${W * 3}" height="144" style="position:absolute;left:0;top:0;width:${W}px;height:48px"></canvas></div><b></b>${process.env.NAMES ? `<u>${process.env.VIEWS ? sc : k}</u>` : ''}</div>`, R, W, words, extra: rx, head: m[0], sub: m[1], clock: need === 'C' ? '#ffffff' : '', marks: need === 'K' ? 5 : 0 };
  });
  (async () => {
    const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 3 * 346 + 14, height: 300 }, deviceScaleFactor: 2 });
    await p.setContent(`<style>@font-face{font-family:NB;src:url(data:font/ttf;base64,${F('black')})}@font-face{font-family:NM;src:url(data:font/ttf;base64,${F('bold')})}body{margin:10px 7px;background:#6e6e6e;display:flex;flex-wrap:wrap;gap:9px 14px}.n{width:332px;height:78px;border-radius:20px;background:#f4f4f4;position:relative}.n>i{position:absolute;left:16px;top:27px;width:24px;height:24px;border-radius:12px;background:#1cb0f6}.c{position:absolute;left:52px;top:15px;width:${W}px;height:48px;overflow:hidden;border-radius:11px}.n>b{position:absolute;right:16px;top:27px;width:24px;height:24px;border-radius:12px;background:#dfe3ea}u{position:absolute;left:52px;bottom:1px;font:9px sans-serif;text-decoration:none;color:#889}</style>${data.map(d => d.html).join('')}`);
    await p.evaluate(() => Promise.all([document.fonts.load('20px NB'), document.fonts.load('20px NM')]));
    await p.evaluate(`(${drawRow})(${JSON.stringify(data.map(({ html, ...d }) => d))})`);
    await p.screenshot({ path: process.argv[2], fullPage: true }); await b.close();
  })();
}
