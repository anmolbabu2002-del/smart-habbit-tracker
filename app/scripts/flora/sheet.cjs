// Contact sheet for looking at the drawings: node sheet.cjs out.png fam[,fam] id[,id] [size]
const { chromium } = require('playwright');
(async () => {
  const [out, fams, ids, size = 230] = process.argv.slice(2);
  const { svgOf, ALL } = await import('./species.mjs');
  const list = ids === 'all' ? ALL : ids.split(',');
  const html = fams.split(',').flatMap(fm => list.map(id => `<div style="width:${size}px"><img width="${size}" src="data:image/svg+xml,${encodeURIComponent(svgOf(id, fm))}"></div>`)).join('');
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: Math.min(list.length, 8) * size + 20, height: 400 } });
  await p.setContent(`<body style="margin:10px;background:linear-gradient(#e6f5ee,#bfe59a);display:flex;flex-wrap:wrap">${html}`); await p.waitForTimeout(600);
  await p.screenshot({ path: out, fullPage: true }); await b.close();
})();
