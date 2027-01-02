// The designs at the size a notification normally has (48 high, as wide as the phone gives it), complete as they are.
// There's no card: words and picture stand on the notification itself, so its whole box is the design, light or dark.
// A line too long for a design with one row gets 'sayink' instead (NotoCard.row).
// NotoCard.row draws the same on the phone: change both together.
//   node tools/notify-art/rows.cjs out.png [names] [width]      NIGHT=1  FULL=1 (in colour)  LONG=1  NAMES=1  SCENES="a b"
const { BEHIND } = require('./designs.cjs'), OR = '#ff7a1f', BL = '#1499e0', VI = '#7a4ce6', CO = '#f2554a', YE = '#ffb300';

/** Pictures of a design's own: a piece of the big one's, [x, y, width, height], on its colour with round corners (tile) or on nothing */
const ART = { blocks: [284, 28, 84, 90], orbs: [278, 14, 146, 92], tiles: [260, 28, 148, 88], arch: [284, 18, 108, 102], discs: [286, 8, 108, 116], sunrise: [226, 6, 208, 122], blooms: [266, 6, 164, 122], pulse: [232, 12, 186, 108], way: [226, 8, 160, 116], dots: [284, 4, 152, 120], stairs: [272, 12, 148, 94, 'tile'], shapes: [217, 0, 203, 128, 'tile'], waves: [100, 30, 155, 98, 'tile'] };
const wideOf = k => Math.round(ART[k][2] / ART[k][3] * 48);
const clip = (w, shape) => `<defs><clipPath id="cut">${shape === 'moon' ? '<circle cx="24" cy="24" r="24"/>' : shape === 'win' ? '<path d="M0 24a24 24 0 0 1 48 0v14a10 10 0 0 1 -10 10H10a10 10 0 0 1 -10 -10z"/>' : `<rect width="${w}" height="48" rx="13"/>`}</clipPath></defs>`;
const ownArt = k => {
  const [x, y, w, h, tile] = ART[k], W = wideOf(k); let art = BEHIND[k]();
  if (!tile) art = art.replace(/<rect width="420" height="128"[^>]*>/, '').replace(/<ellipse [^>]*(rx="200"|data-soft)[^>]*>/g, '');
  if (k === 'pulse' || k === 'way') art = art.replace(/#fff\b/g, k === 'way' ? '#ff8c42' : '#8b5cf6').replace(/stroke-width="3(\.400)?"/, 'stroke-width="5"');
  if (k === 'arch') art = art.replace(/#ffffff/, '#cdd7ea').replace(/#cfd8e8/, '#aebbd4');
  const a = `<svg width="${W}" height="48" viewBox="${x} ${y} ${w} ${h}">${art}</svg>`;
  return [W, tile ? `${clip(W)}<g clip-path="url(#cut)">${a}</g>` : a];
};
/** A view as a small picture: tile (76 x 48), moon (round) or win (a window). Pale things get a round one too, on their own colour */
const SHAPES = { tile: 76, moon: 48, win: 48 };
const viewArt = (s, shape, BACK) => {
  const W = SHAPES[shape], call = f => (f ? f() : ''), h = 69, w = h * W / 48, view = !!s.back;
  const inner = `${s.on ? BACK[s.on]() : ''}${view ? s.back() : call(s.still)}${s.move()}${call(s.front)}`;
  return `${clip(W, shape)}<g clip-path="url(#cut)"><svg width="${W}" height="48" viewBox="${view ? `${Math.min(151 - w / 2, 199 - w)} ${s.way === 'flag' ? 8 : 30} ${w} ${h}` : `${146 - 66} -4 132 132`}" preserveAspectRatio="xMidYMid slice">${inner}</svg></g>`;
};

/** name: [picture's side (s, e, or - for none), what it is, its width, words lined up, biggest letters, rows, extra, last word's colour, all words' colour or a gradient "from,to"] */
const r = (side, art, aw, al = 's', max = 22, rows = 2, extra = '', last = '-', all = '-') => [side, art, aw, al, max, rows, extra, last, all];
const own = (k, side = 'e', ...rest) => r(side, 'own', wideOf(k), ...rest), words = (...x) => r('-', '-', 0, ...x);
const ROWS = {
  lt_right: r('e', 'thing', 50), lt_left: r('s', 'thing', 50, 's', 22, 2, '', OR), lt_top: r('s', 'thing', 46, 's', 23, 2, '', BL), lt_huge: r('e', 'thing', 54, 's', 22, 2, '', OR),
  blocks: own('blocks'), orbs: own('orbs', 's'), tiles: own('tiles'), arch: own('arch', 'e', 's', 22, 2, '', OR), discs: own('discs', 's'),
  slab: words('s', 20, 2, 'slab'), ring: words('s', 21, 2, 'ring'),
  num3d: words('s', 21, 2, 'num3d'), numcut: words('s', 21, 2, 'numend'), numbig: words('s', 21, 2, 'numbig'), grid: words('s', 18, 1, 'grid'), date: words('s', 21, 2, 'date'),
  sayorange: words('c', 27, 2, 'caps', '-', OR), sayink: words('s', 27, 2, '', OR), saysnow: words('s', 27, 2, '', BL), sayyellow: words('s', 25, 2, 'mark'), sayblue: words('s', 27, 2, '', '-', BL), sayunder: words('s', 25, 1, 'under'), sayecho: words('c', 26, 1, 'echo', '-', VI),
  viewtop: r('e', 'tile', 76), viewlow: r('e', 'win', 48), viewflip: r('s', 'tile', 76), viewflop: r('s', 'moon', 48),
  meshday: words('c', 27, 2, '', '-', '#1499e0,#8b5cf6'), meshsun: words('s', 27, 2, '', '-', '#ff5a6a,#ffa800'), meshnight: words('s', 27, 2, '', '-', '#5b5bf0,#ff7a45'), meshmilk: words('c', 27, 2, '', '-', '#f0629a,#ff9a3c'),
  shapes: own('shapes'), sunrise: own('sunrise'), stairs: own('stairs', 's'), blooms: own('blooms', 'e', 's', 22, 2, '', VI), pulse: own('pulse', 'e', 's', 22, 2, '', VI), way: own('way', 'e', 's', 22, 2, '', OR), ticks: words('s', 23, 2, 'tick'), dots: own('dots'), waves: own('waves', 's'),
  says: r('s', 'thing', 50, 's', 18, 2, 'bubble', BL), saysr: r('e', 'thing', 50, 's', 18, 2, 'bubble', OR), peeks: r('e', 'thing', 56),
  page: words('s', 19, 1, 'page'), note: words('c', 18, 2, 'note'), chat: words('e', 14.5, 1, 'chat'),
  onright: r('e', 'thing', 52, 's', 22, 2, '', VI), onleft: r('s', 'thing', 52), ontop: r('s', 'thing', 48, 's', 23, 2, '', CO), onhuge: r('e', 'thing', 56),
  lockring: words('s', 17, 2, 'clock'), lockink: words('s', 17, 2, 'clock'), lockorange: words('s', 17, 2, 'clock'), week: words('s', 19, 1, 'week')
};
module.exports = { ROWS, ART, SHAPES, ownArt, viewArt };

/** NotoCard.rowWords, in the browser */
function drawRow(all) {
  document.querySelectorAll('canvas').forEach((cv, n) => {
    const { R, W, night, full, marks } = all[n]; let { head, sub } = all[n]; let [side, , aw, al, max, most, extra, last, tone] = R;
    const g = cv.getContext('2d'); g.scale(3, 3);
    const lift = c => (night ? '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .72 + 255 * .28).toString(16).padStart(2, '0')).join('') : c);
    const ink = night ? '#f1f4fa' : '#1d2433', quiet = full ? ink : night ? '#aab4ca' : '#6b7690', OR = full ? '#ffffff' : lift('#ff8c42'), DEEP = night ? '#b5531a' : '#c95312', empty = full ? '#ffffff55' : night ? '#3a4152' : '#e6e9f0';
    if (full) last = tone = '-';
    const grad = tone.includes(',') ? tone.split(',').map(lift) : null; let col = tone === '-' || grad ? ink : lift(tone); last = last === '-' ? '' : lift(last);
    const wid = (t, f = 'NB') => { g.font = `100px ${f}`; return g.measureText(t).width / 100; };
    const text = (t, X, Y, s, c, f = 'NB', A = 's') => { g.font = `${s}px ${f}`; g.fillStyle = c; g.textAlign = { s: 'left', c: 'center', e: 'right' }[A]; g.fillText(t, X, Y); };
    const box = (X, Y, Wd, H, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(X, Y, Wd, H, r); g.fill(); }, line = (c, lw, f) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); f(); g.stroke(); };
    let x = side === 's' ? aw + 10 : 1, w = W - (side === '-' ? 2 : aw + 11), y = 2, h = 44;
    if (extra.startsWith('num')) {
      const num = head.match(/\d+/)[0], deep = extra === 'num3d', z = 46 * Math.min(1, 92 / (wid(num) * 46)), nw = wid(num) * z, X = extra === 'numend' ? W - nw - 2 : 1, Y = 24 + z * .36; head = head.replace(num, '').trim();
      if (deep) { for (let i = 4; i > 0; i--) text(num, X + i * .6, Y + i - 2, z, DEEP); text(num, X, Y - 2, z, OR); }
      else { const q = g.createLinearGradient(X, 6, X + nw, 42); (extra === 'numend' ? ['#ffc400', '#ff8a1f'] : ['#1cb0f6', '#7a5cf6']).forEach((c, i) => q.addColorStop(i, full ? ink : lift(c))); text(num, X, Y, z, q); }
      if (extra !== 'numend') x = nw + 12; w = W - nw - 14;
      if (!head) { head = sub; sub = ''; }
    }
    const on = /^[a-z]/.test(sub);
    if (sub && (on || ['grid', 'chat', 'page', 'week'].includes(extra))) { head += (on || /[.?!…]$/.test(head) ? ' ' : '. ') + sub; sub = ''; } // (one sentence)
    if (head.endsWith('…')) last = '';
    if (extra === 'caps' && head.length <= 22) head = head.toUpperCase();
    const at = { ring: () => { x = 54; w = W - 55; }, date: () => { x = 52; w = W - 53; }, tick: () => { x = 46; w = W - 47; }, clock: () => { x = 84; w = W - 85; }, slab: () => { x = 16; w = W - 34; y = 6; h = 32; }, grid: () => { h = 24; }, week: () => { y = 21; h = 26; }, under: () => { h = 37; }, bubble: () => { x += side === 's' ? 12 : 11; w -= 24; y = 6; h = 36; }, echo: () => { w -= 6; h = 36; }, note: () => { x = 18; w = W - 36; y = 7; h = 34; }, chat: () => { x = 14; w = W - 27; y = 23; h = 22; }, page: () => { x = 24; w = W - 25; y = 20; h = 26; } }[extra];
    if (at) at();
    let sr = sub ? [sub] : [], small = sub ? Math.min(13, w / wid(sub, 'NM')) : 0;
    if (small && small < 10) { const q = sub.split(' '); let best = 1e9; for (let i = 1; i < q.length; i++) { const two = [q.slice(0, i).join(' '), q.slice(i).join(' ')], m = Math.max(...two.map(t => wid(t, 'NM'))); if (m < best) { best = m; sr = two; } } if (best < 1e9) small = Math.min(11, w / best); }
    const sh = sr.length * small * 1.2 + (sub ? 1 : 0), ws = head.split(' '); let L = null;
    const go = (i, rs) => { if (i === ws.length) { const s = Math.min(max, w / Math.max(...rs.map(r => wid(r))), (h - sh) / (rs.length * 1.08)), score = s * (rs.slice(0, -1).every(r => /[.,?]$/.test(r)) ? 1.15 : 1) * (1 - .07 * rs.length) - Math.abs(wid(rs[0]) - wid(rs[rs.length - 1])) * .1; if (!L || score > L.score) L = { s, rs, score }; return; } if (rs.length === (sub ? 1 : most)) return; for (let e = i + 1; e <= ws.length; e++) go(e, [...rs, ws.slice(i, e).join(' ')]); };
    go(0, []);
    const lh = L.s * 1.08, H = L.rs.length * lh + sh, top = y + (h - H) / 2, X = al === 's' ? x : al === 'e' ? x + w : x + w / 2, wide = Math.max(...L.rs.map(r => wid(r) * L.s), ...sr.map(t => wid(t, 'NM') * small)), left = al === 's' ? x : al === 'e' ? x + w - wide : x + (w - wide) / 2;
    let fillWith = col, subc = quiet;
    if (grad) { const q = g.createLinearGradient(left, 0, left + wide, 0); grad.forEach((c, i) => q.addColorStop(i, c)); fillWith = q; }
    if (extra === 'slab') { box(1, 7, wide + 30, 37, 14, DEEP); box(1, 3, wide + 30, 37, 14, '#ff8c42'); line('#ffffff70', 1.6, () => { g.moveTo(15, 6.5); g.lineTo(wide + 17, 6.5); }); fillWith = '#ffffff'; subc = '#fff0e4'; }
    if (extra === 'bubble') { const B = x - 11, e = side === 's' ? B : B + wide + 22, q = side === 's' ? -1 : 1, c = night ? '#2c3650' : '#e8f4fd'; box(B, 4, wide + 22, 40, 13, c); g.beginPath(); g.moveTo(e - q * 2, 19); g.lineTo(e + q * 6, 24); g.lineTo(e - q * 2, 29); g.fill(); }
    if (extra === 'note') { g.save(); g.translate(W / 2, 24); g.rotate(-.025); box(-wide / 2 - 15, -20, wide + 32, 43, 3, '#00000022'); box(-wide / 2 - 16, -21.5, wide + 32, 43, 3, '#ffe169'); g.translate(-W / 2, -24); fillWith = '#5a4300'; subc = '#8a6c10'; }
    if (extra === 'chat') { const t = 'Maybe tomorrow?'; box(1, 2, wid(t, 'NM') * 11 + 18, 18, 9, empty); text(t, 10, 14.7, 11, quiet, 'NM'); box(left - 12, 23, wide + 24, 24, 12, '#1499e0'); fillWith = '#ffffff'; }
    if (extra === 'page') { const t = 'Tomorrow.'; text(t, 24, 15.5, 13, quiet); line(quiet, 1.5, () => { g.moveTo(22, 11.5); g.lineTo(26 + wid(t) * 13, 11.5); }); line(OR, 2, () => g.roundRect(2, 26.5, 13, 13, 4)); }
    if (extra === 'date') { box(1, 4, 42, 42, 10, night ? '#00000040' : '#3a466422'); box(1, 2, 42, 42, 10, night ? '#f4f6fb' : '#ffffff'); line(night ? '#f4f6fb' : '#dfe4ee', .8, () => g.roundRect(1, 2, 42, 42, 10)); g.save(); g.beginPath(); g.roundRect(1, 2, 42, 42, 10); g.clip(); g.fillStyle = '#ff5a5a'; g.fillRect(0, 2, 44, 13); g.restore(); text('SAT', 22, 12, 9, '#fff', 'NB', 'c'); text('12', 22, 38, 25, '#1d2433', 'NB', 'c'); }
    if (extra === 'ring') { const arc = (c, lw, dy, e) => line(c, lw, () => g.arc(22, 23 + dy, 17.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * e)); arc(empty, 7, 0, 1); arc(DEEP, 7, 1.6, .75); arc(OR, 7, 0, .75); text('3/4', 22, 26.8, 11, ink, 'NB', 'c'); }
    if (extra === 'grid') { const q = Math.min(17, (W - 2) / 15), b = q - 3.5; for (let i = 0; i < 15; i++) { const X2 = 1 + i * q; if (i === 12) line(OR, 1.8, () => g.roundRect(X2 + .9, 30.9, b - 1.8, b - 1.8, 3)); else box(X2, 30, b, b, 3.4, i < 12 ? OR : empty); } }
    if (extra === 'week') for (let i = 0; i < 7; i++) { const cx = 9 + i * 21; if (i < marks) { box(cx - 8, 2, 16, 16, 8, OR); line(full ? '#d8641c' : '#ffffff', 2.2, () => { g.moveTo(cx - 3.4, 10.2); g.lineTo(cx - .9, 12.7); g.lineTo(cx + 3.6, 7.5); }); } else line(i === marks ? OR : empty, 2, () => g.arc(cx, 10, 7, 0, 7)); }
    if (extra === 'tick') { const t = (c, dy) => line(c, 7.5, () => { g.moveTo(6, 25 + dy); g.lineTo(15, 35 + dy); g.lineTo(33, 12 + dy); }); t(DEEP, 2); t(OR, 0); }
    if (extra === 'mark') { const b = top + L.rs.length * lh; g.fillStyle = night ? '#8a6a00' : '#ffe067'; g.beginPath(); const ww = wid(L.rs[L.rs.length - 1]) * L.s; g.moveTo(x - 1, b - lh * .5); g.lineTo(x + ww + 4, b - lh * .56); g.lineTo(x + ww + 2, b - lh * .05); g.lineTo(x, b - lh * .02); g.fill(); }
    if (extra === 'echo') text(L.rs[0], X + 2.4, top + lh * .8 + 2.8, L.s, col + '50', 'NB', al);
    L.rs.forEach((r, i) => { const Y = top + lh * (i + .8), cut = r.lastIndexOf(' ') + 1; if (last && i === L.rs.length - 1 && (cut > 0 || L.rs.length > 1)) { const wd = wid(r) * L.s, sx = al === 's' ? X : al === 'e' ? X - wd : X - wd / 2; text(r.slice(0, cut), sx, Y, L.s, fillWith); text(r.slice(cut), sx + wid(r.slice(0, cut)) * L.s, Y, L.s, last); } else text(r, X, Y, L.s, fillWith, 'NB', al); });
    sr.forEach((t, i) => text(t, X, top + L.rs.length * lh + 1 + small * (i * 1.2 + .9), small, subc, 'NM', al));
    if (extra === 'under') line(OR, 3.8, () => { g.moveTo(left + wide * .02, top + H + 3.5); g.quadraticCurveTo(left + wide * .5, top + H - 1, left + wide * .96, top + H + 2.5); });
    if (extra === 'note') g.restore();
    if (extra === 'clock') text('28:50', 1, 33, 27, ink);
  });
}

if (require.main === module) {
  const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { S, BACK } = require('./scenes.cjs'), { DESIGNS, PALE } = require('./designs.cjs'), call = f => (f ? f() : '');
  const W = +process.argv[4] || 234, only = process.argv[3], F = n => fs.readFileSync(path.resolve(__dirname, `../../.github/android/res/font/nunito_${n}.ttf`)).toString('base64'), night = !!process.env.NIGHT, full = !!process.env.FULL;
  const SAY = process.env.LONG ? [['Nothing to explain. Just start.', ''], ['Drink two full litres of…', 'No spare days left this week.'], ['You came back. That’s the hard part.', ''], ['Good timing. Phone’s in your hand.', '']]
    : [['You said you would.', ''], ['Boring works.', ''], ['Your turn.', ''], ['Small thing. Big pattern.', ''], ['Proof over plans.', ''], ['Before you feel like it.', ''], ['Steady wins.', ''], ['Gym', 'Your usual time.'], ['Less thinking. More doing.', ''], ['12 days', 'on the line.'], ['Noto is paused.', 'Turn on “Usage access” and I’m back.']];
  const TH = ['i_shoe', 'p_bonsai', 'i_target', 'p_cherry', 'flame3', 'hour', 'i_book', 'key', 'rocket', 'i_chess', 'p_maple', 'medal'], FA = ['n_smug', 'n_hi', 'n_proud', 'n_wink'], VW = 'lake m_k2 city m_fuji aurora pines'.split(' ');
  const SC = process.env.SCENES && (process.env.SCENES === 'all' ? Object.keys(S).filter(k => S[k].move && !S[k].under && !S[k].wide) : process.env.SCENES.split(' '));
  const names = SC ? SC.map((k, i) => (S[k].back ? ['viewtop', 'viewlow', 'viewflip', 'viewflop'][i % 4] : 'onright')) : Object.keys(DESIGNS).filter(k => !only || new RegExp(only).test(k));
  let id = 0; const uniq = s => { const u = `u${++id}_`; return s.replace(/id="/g, `id="${u}`).replace(/url\(#/g, `url(#${u}`); };
  const data = names.map((k, i) => {
    const need = DESIGNS[k][1], j = SC ? i : Object.keys(DESIGNS).indexOf(k); let [side, art, aw] = ROWS[k];
    const m = need === '#' ? [['12 days', 'Tonight decides.'], ['2 minutes', 'still counts.'], ['365 days', 'Keep the flame.']][j % 3] : need === 'C' ? [['until your apps lock', ''], ['left to keep your apps', '']][j % 2] : need === 'F' ? [['Instagram? Already?', ''], ['Hey. Good to see you.', ''], ['Nobody’s watching. Do it anyway.', '']][j % 3] : SAY[j % SAY.length];
    const sc = SC ? SC[i] : need === 'F' ? FA[j % 4] : /[VU]/.test(need) ? VW[j % VW.length] : TH[j % TH.length], s = S[sc]; let pic = '', pw = aw;
    if (art === 'own') pic = `<svg width="${aw}" height="48">${ownArt(k)[1]}</svg>`;
    else if (SHAPES[art]) pic = `<svg width="${aw}" height="48">${viewArt(s, art, BACK)}</svg>`;
    else if (art === 'thing') { if (PALE.includes(sc)) { pw = 48; pic = `<svg width="48" height="48">${viewArt(s, 'moon', BACK)}</svg>`; } else pic = `<svg width="${aw}" height="${aw}" viewBox="${146 - 64 * .87} ${62 - 64 * .87} ${128 * .87} ${128 * .87}">${call(s.still)}${s.move()}</svg>`; }
    if (pic) pic = `<div style="position:absolute;${side === 's' ? 'left' : 'right'}:${(aw - pw) / 2}px;top:${art === 'thing' && pw === aw ? 24 - aw / 2 : 0}px">${uniq(pic)}</div>`;
    return { html: `<div class="n"${full ? ` style="background:${night ? '#b04a10' : '#ff9a50'}"` : ''}><i></i><div class="c">${pic}<canvas width="${W * 3}" height="144" style="position:absolute;left:0;top:0;width:${W}px;height:48px"></canvas></div><b></b>${process.env.NAMES ? `<u>${SC ? sc : k}</u>` : ''}</div>`, R: ROWS[k], W, night, full, head: m[0], sub: m[1], marks: 5 };
  });
  (async () => {
    const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 3 * 346 + 14, height: 300 }, deviceScaleFactor: 2 });
    await p.setContent(`<style>@font-face{font-family:NB;src:url(data:font/ttf;base64,${F('black')})}@font-face{font-family:NM;src:url(data:font/ttf;base64,${F('bold')})}body{margin:10px 7px;background:${night ? '#0c0e13' : '#6e6e6e'};display:flex;flex-wrap:wrap;gap:9px 14px}.n{width:332px;height:78px;border-radius:20px;background:${night ? '#262a33' : '#fcfcfc'};position:relative}.n>i{position:absolute;left:16px;top:27px;width:24px;height:24px;border-radius:12px;background:#1cb0f6}.c{position:absolute;left:52px;top:15px;width:${W}px;height:48px}.n>b{position:absolute;right:16px;top:27px;width:24px;height:24px;border-radius:12px;background:#8890a030}u{position:absolute;left:52px;bottom:0;font:8px sans-serif;text-decoration:none;color:#889}svg{display:block}</style>${data.map(d => d.html).join('')}`);
    await p.evaluate(() => Promise.all([document.fonts.load('20px NB'), document.fonts.load('20px NM')]));
    await p.evaluate(`(${drawRow})(${JSON.stringify(data.map(({ html, ...d }) => d))})`);
    await p.screenshot({ path: process.argv[2], fullPage: true }); await b.close();
  })();
}
