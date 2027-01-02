// The designs on one page, drawn the way NotoCard draws them on the phone: node tools/notify-art/preview.cjs out.png [names] [card width]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { S, BACK, scrim } = require('./scenes.cjs'), { BEHIND, DESIGNS } = require('./designs.cjs');
const call = f => (f ? f() : ''), W = +process.argv[4] || 324, only = process.argv[3];
const font = fs.readFileSync(path.resolve(__dirname, '../../.github/android/res/font/nunito_black.ttf')).toString('base64'), bold = fs.readFileSync(path.resolve(__dirname, '../../.github/android/res/font/nunito_bold.ttf')).toString('base64');
// [head, small line, number], things, faces and views to try them with
const SAY = [['You said you would.', ''], ['Boring works.', ''], ['Your turn.', ''], ['Small thing. Big pattern.', ''], ['Proof over plans.', ''], ['Before you feel like it.', ''], ['Steady wins.', ''], ['Gym', 'Your usual time.'], ['Less thinking. More doing.', ''], ['Noto is paused.', 'Turn on “Usage access” and I’m back.']];
if (process.env.LONG) SAY.splice(0, 99, ['Nothing to explain. Just start.', ''], ['Drink two full litres of water', 'Right on time for day 365.'], ['You came back. That’s the hard part.', '']);
const NUM = [['12 days', 'Tonight decides.'], ['12 days', 'Keep the flame.'], ['2 minutes', 'still counts.']];
const TH = ['i_shoe', 'p_bonsai', 'i_target', 'p_cherry', 'flame3', 'hour', 'i_book', 'key', 'rocket', 'i_chess', 'p_maple', 'medal'], FA = ['n_smug', 'n_hi', 'n_proud', 'n_wink'], VI = ['lake', 'm_k2', 'city', 'm_fuji', 'aurora', 'pines'];
const names = Object.keys(DESIGNS).filter(k => !only || new RegExp(only).test(k));
const cards = names.map((k, i) => {
  const [fam, need, bg, side, words, pic, extra] = DESIGNS[k], j = Object.keys(DESIGNS).indexOf(k), m = need === '#' ? NUM[j % 3] : need === 'F' ? [['Instagram? Already?', ''], ['Hey. Good to see you.', ''], ['Nobody’s watching. Do it anyway.', '']][j % 3] : SAY[j % SAY.length];
  const sc = need === 'F' ? FA[j % 4] : /[VU]/.test(need) ? VI[j % 6] : need === 'K' ? 'week5' : need === 'C' ? 'ring' : TH[j % TH.length], s = S[sc], own = !bg;
  let back = own ? `<svg class="b" viewBox="-136 0 336 128" preserveAspectRatio="none" style="width:100%">${s.on ? BACK[s.on]() : ''}${call(s.back)}${call(s.under)}${need === 'K' ? call(s.wide) : ''}${/[VU]/.test(need) ? scrim() : ''}</svg>` : `<svg class="b" viewBox="0 0 420 128" style="width:420px;${side === 'e' ? 'right:0' : 'left:0'}">${BEHIND[bg]()}</svg>`;
  if (/[VU]/.test(need)) back += `<svg class="b" viewBox="0 0 200 128" style="width:200px;right:0">${s.move()}</svg><svg class="b" viewBox="-136 0 336 128" preserveAspectRatio="none" style="width:100%">${call(s.front)}${s.front ? scrim() : ''}</svg>`;
  if (need === 'U' || need === 'T' && pic[0] === 's') back = `<div style="position:absolute;inset:0;transform:scaleX(-1)">${back}</div>`;
  let thing = '';
  if (pic) { const q = pic[3] === 2 ? 250 : 128 * pic[3], cy = pic[3] === 2 ? 100 : pic[2], x = pic[0] === 's' ? pic[1] : pic[0] === 'e' ? W - pic[1] : W / 2 + pic[1]; thing = `<svg class="b" viewBox="82 -2 128 128" style="width:${q}px;height:${q}px;left:${x - q / 2}px;top:${cy - q / 2}px">${call(s.still)}${s.move()}</svg>`; }
  return `<div class="x"><div class="card" style="width:${W}px">${back}${thing}<canvas data-i="${i}" width="780" height="320" style="position:absolute;top:0;width:312px;height:128px;${words[0] === 's' ? 'left:0' : words[0] === 'e' ? 'right:0' : `left:${(W - 312) / 2}px`}"></canvas></div>${k}</div>`;
});
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: (W + 14) * 4 + 16, height: 300 }, deviceScaleFactor: 1.5 });
  await p.setContent(`<style>@font-face{font-family:NB;src:url(data:font/ttf;base64,${font})}@font-face{font-family:NM;src:url(data:font/ttf;base64,${bold})}body{margin:8px;background:#8b93a3;display:flex;flex-wrap:wrap;gap:12px;font:700 11px sans-serif;color:#fff}.card{position:relative;height:128px;overflow:hidden;border-radius:18px;background:#fff}.b{position:absolute;top:0;height:128px;display:block}</style>${cards.join('')}<p style="font-family:NB">.</p><p style="font-family:NM">.</p>`);
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(`(${draw})(${JSON.stringify(names.map(k => { const j = Object.keys(DESIGNS).indexOf(k), [, need, , , words, , extra] = DESIGNS[k], m = need === '#' ? NUM[j % 3] : need === 'F' ? [['Instagram? Already?', ''], ['Hey. Good to see you.', ''], ['Nobody’s watching. Do it anyway.', '']][j % 3] : SAY[j % SAY.length]; return { words, extra, head: m[0], sub: m[1] }; }))})`);
  await p.screenshot({ path: process.argv[2], fullPage: true }); await b.close();
})();
/** NotoCard.words, in the browser. Change both together */
function draw(all) {
  document.querySelectorAll('canvas').forEach((cv, n) => {
    const { words, extra } = all[n]; let { head, sub } = all[n];
    const g = cv.getContext('2d'); g.scale(2.5, 2.5); g.textBaseline = 'alphabetic';
    let [a, x0, y, w, h, v, max, rows, col, last, subc, al] = words, x = a === 's' ? x0 : a === 'e' ? 312 - x0 - w : (312 - w) / 2 + x0;
    const num = (head.match(/\d+/) || [''])[0], box = (X, Y, Wd, H, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(X, Y, Wd, H, r); g.fill(); };
    const text = (t, X, Y, s, c, f = 'NB', align = 'left') => { g.font = `${s}px ${f}`; g.fillStyle = c; g.textAlign = align; g.fillText(t, X, Y); };
    if (extra.startsWith('num')) { // the number is the picture, the rest goes with it
      const rest = head.replace(num, '').trim(), s = { num3d: 84, numcut: 158, numbig: 112 }[extra]; g.font = `${s}px NB`;
      const wide = g.measureText(num).width, k = Math.min(1, (extra === 'num3d' ? 240 : extra === 'numcut' ? 190 : 128) / wide), z = s * k;
      if (extra === 'num3d') for (let i = 7; i >= 0; i--) text(num, 156 + i * .7, 80 + i, z, i ? '#c95312' : '#ff8c42', 'NB', 'center');
      else if (extra === 'numcut') text(num, 318, 64 + z * .37 + 8, z, '#ffc800', 'NB', 'right');
      else text(num, 16, 64 + z * .36, z, '#ffffff', 'NB');
      if (extra === 'num3d') { head = (rest + (sub ? (/^[A-Z]/.test(sub) ? '. ' : ' ') + sub : '')).trim(); sub = ''; } else head = rest;
    }
    if (extra === 'caps' && head.length <= 22) head = head.toUpperCase();
    // the biggest letters that fit: rows break where the sentence does, if that's about as big
    const lay = (t, W, H, mx, rw) => {
      const ws = t.split(' '); let best = null; g.font = '100px NB'; const wid = l => g.measureText(l).width / 100;
      const go = (i, rs) => { if (i === ws.length) { const s = Math.min(mx, W / Math.max(...rs.map(wid)), H / (rs.length * 1.08)), score = s * (rs.slice(0, -1).every(r => /[.,?]$/.test(r)) ? 1.15 : 1) * (1 - .07 * rs.length) - Math.abs(wid(rs[0]) - wid(rs[rs.length - 1])) * .1; if (!best || score > best.score) best = { s, rs, score }; return; } if (rs.length === rw) return; for (let e = i + 1; e <= ws.length; e++) go(e, [...rs, ws.slice(i, e).join(' ')]); };
      go(0, []); return best;
    };
    const small = sub ? Math.min(15, Math.max(11.5, max * .5)) : 0; let sr = [];
    if (sub) { g.font = `${small}px NM`; if (g.measureText(sub).width <= w) sr = [sub]; else { const ws = sub.split(' '); let best = 1e9; for (let i = 1; i < ws.length; i++) { const q = [ws.slice(0, i).join(' '), ws.slice(i).join(' ')], m = Math.max(...q.map(t => g.measureText(t).width)); if (m < best) { best = m; sr = q; } } } } // two rows, about as long
    const sh = sr.length * small * 1.2 + (sr.length ? 4 : 0), L = lay(head, w, h - sh, max, sub && h < 60 ? 1 : rows), lh = L.s * 1.08, H = L.rs.length * lh + sh;
    let top = v === 't' ? y : v === 'b' ? y + h - H : y + (h - H) / 2;
    const X = al === 's' ? x : al === 'e' ? x + w : x + w / 2, A = { s: 'left', c: 'center', e: 'right' }[al]; g.font = `${L.s}px NB`;
    let wide = Math.max(...L.rs.map(r => g.measureText(r).width)); g.font = `${small}px NM`; if (extra === 'pill') wide = Math.max(wide, ...sr.map(r => g.measureText(r).width)); const left = al === 's' ? x : al === 'e' ? x + w - wide : x + (w - wide) / 2;
    if (extra === 'pill') box(left - 16, top - 9, wide + 32, H + 18, (H + 18) / 2, '#ffffff');
    if (extra === 'bubble' || extra === 'bubbler') { const r = extra === 'bubbler', bx = r ? 312 - 306 + 0 : 112, bw = 188; const B = r ? 12 : 112; box(B, 24, bw, 80, 18, '#ffffff'); g.beginPath(); const t = r ? B + bw : B, q = r ? 1 : -1; g.moveTo(t - q * 2, 54); g.lineTo(t + q * 11, 65); g.lineTo(t - q * 2, 74); g.fill(); }
    if (extra === 'slab') { box(28, 24, 256, 84, 26, '#00000014'); box(28, 20, 256, 82, 26, '#c9571a'); box(28, 14, 256, 80, 26, '#ff8c42'); g.strokeStyle = '#ffffff70'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(54, 21); g.lineTo(258, 21); g.stroke(); }
    if (extra === 'note') { g.save(); g.translate(156, 64); g.rotate(-.045); box(-104, -50, 212, 108, 5, '#00000022'); box(-106, -54, 212, 108, 5, '#ffe169'); box(-34, -61, 68, 16, 2, '#ffffff90'); g.translate(-156, -64); }
    if (extra === 'chat') { box(16, 16, 168, 36, 18, '#e9edf4'); text('Maybe tomorrow?', 32, 39, 15, '#5b6272', 'NM'); box(312 - 32 - wide - 18, 64, wide + 36, 44, 20, '#1cb0f6'); }
    if (extra === 'page') { text('Tomorrow.', 84, 51, 20, '#9aa4b8'); g.font = '20px NB'; const q = g.measureText('Tomorrow.').width; g.strokeStyle = '#9aa4b8'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(82, 45); g.lineTo(86 + q, 45); g.stroke(); g.strokeStyle = '#1d2433'; g.lineWidth = 2.6; g.beginPath(); g.roundRect(55, 70, 17, 17, 5); g.stroke(); }
    if (extra === 'date') { box(24, 20, 88, 94, 18, '#3a466422'); box(22, 14, 88, 94, 18, '#cfdbe8'); box(22, 12, 88, 92, 18, '#ffffff'); g.save(); g.beginPath(); g.roundRect(22, 12, 88, 92, 18); g.clip(); g.fillStyle = '#ff5a5a'; g.fillRect(22, 12, 88, 27); g.restore(); text('SAT', 66, 31, 14, '#ffffff', 'NB', 'center'); text('2', 66, 89, 50, '#1d2433', 'NB', 'center'); }
    if (extra === 'ring') { const P = 3 / 4, arc = (c, lw, dx, dy, e) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.arc(66 + dx, 62 + dy, 36, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * e); g.stroke(); }; arc('#3a46641c', 17, 2, 7, 1); arc('#dbe2ee', 17, 0, 0, 1); arc('#c95312', 17, 1, 3, P); arc('#ff8c42', 17, 0, 0, P); g.strokeStyle = '#ffffff90'; g.lineWidth = 3; g.beginPath(); g.arc(66, 62, 39.500, -1.35, -.4); g.stroke(); text('3/4', 66, 70, 22, '#1d2433', 'NB', 'center'); }
    if (extra === 'grid') { const S = 12; for (let i = 0; i < 30; i++) { const X2 = 20 + (i % 15) * 18.3, Y = 22 + (i / 15 | 0) * 22; if (i === S) { g.strokeStyle = '#ff8c42'; g.lineWidth = 2.4; g.beginPath(); g.roundRect(X2 + 1.2, Y + 1.2, 12.600, 12.600, 4); g.stroke(); } else box(X2, Y, 15, 15, 4.500, i < S ? '#ff8c42' : '#f3dcc5'); } }
    if (extra === 'echo') for (const q of [-2, -1, 1, 2]) L.rs.forEach((r, i) => text(r, X, top + lh * (i + .8) + q * lh * .98, L.s, `rgba(255,255,255,${Math.abs(q) === 1 ? .26 : .12})`, 'NB', A));
    if (extra === 'glow') { g.shadowColor = '#00000066'; g.shadowBlur = 14; g.shadowOffsetY = 2; }
    L.rs.forEach((r, i) => { const Y = top + lh * (i + .8), cut = r.lastIndexOf(' ') + 1; g.font = `${L.s}px NB`; if (last && i === L.rs.length - 1 && (cut > 0 || L.rs.length > 1)) { const wd = g.measureText(r).width, sx = al === 's' ? X : al === 'e' ? X - wd : X - wd / 2; text(r.slice(0, cut), sx, Y, L.s, col); text(r.slice(cut), sx + g.measureText(r.slice(0, cut)).width, Y, L.s, last); } else text(r, X, Y, L.s, col, 'NB', A); });
    sr.forEach((r, i) => text(r, X, top + L.rs.length * lh + 4 + small * (i * 1.2 + .85), small, subc, 'NM', A));
    if (extra === 'under') { const Y = top + H + 5; g.strokeStyle = '#ff8c42'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(left + wide * .12, Y); g.quadraticCurveTo(left + wide * .5, Y - 7, left + wide * .88, Y - 1); g.stroke(); }
    if (extra === 'note') g.restore();
  });
}
