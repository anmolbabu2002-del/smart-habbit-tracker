// All of them on one page, as they look at rest: node tools/notify-art/sheet.cjs out.png [names]
const { chromium } = require('playwright'), { S, BACK, scrim } = require('./scenes.cjs');
const call = f => (f ? f() : '');
const all = k => { const s = S[k]; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-136 0 336 128">${s.on ? BACK[s.on]() : ''}${call(s.back)}${call(s.under)}${call(s.still)}${s.front ? '' : scrim(s.scrim)}${call(s.move)}${call(s.wide)}${call(s.front)}${s.front ? scrim() : ''}</svg>`; };
module.exports = { all };
if (require.main === module) (async () => {
  const only = process.argv[3], names = Object.keys(S).filter(k => !only || new RegExp(only).test(k)), b = await chromium.launch(), p = await b.newPage({ viewport: { width: +process.argv[4] || 1420, height: 300 } });
  await p.setContent(`<style>body{margin:8px;background:#333;display:grid;grid-template-columns:repeat(${+process.argv[5] || 6},1fr);gap:8px;font:800 11px sans-serif;color:#fff}svg{display:block;border-radius:14px;width:100%}</style>` + names.map(k => `<div>${all(k)}${k}</div>`).join(''));
  await p.screenshot({ path: process.argv[2], fullPage: true }); await b.close();
})();
