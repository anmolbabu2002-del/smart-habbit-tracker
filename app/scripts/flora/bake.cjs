// Turns the drawings into the garden's small pictures: app/public/flora/{plant}-{colour}.webp
// (only when a drawing changes): NODE_PATH=/opt/node22/lib/node_modules node scripts/flora/bake.cjs [id,id]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const { ALL, COLOURS, svgOf } = await import('./species.mjs');
  const out = path.join(__dirname, '../../public/flora'); fs.mkdirSync(out, { recursive: true });
  const only = process.argv[2] && process.argv[2].split(',');
  // only the colours a plant really has (src/lib/weekGarden.ts); a bud has them all
  const real = Object.fromEntries([...fs.readFileSync(path.join(__dirname, '../../src/lib/weekGarden.ts'), 'utf8').matchAll(/id: '(\w+)'.*?real: '([^']+)'/g)].map(m => [m[1], m[2].split(' ')]));
  const jobs = [...ALL.flatMap(id => (real[id] || COLOURS).map(c => [id, c, `${id}-${c}`])), ['frost', 'blue', 'frost']].filter(j => !only || only.includes(j[0]));
  const b = await chromium.launch(); let total = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    const p = await b.newPage(); await p.setContent('<canvas width="320" height="416"></canvas>');
    for (let j; (j = jobs.shift());) {
      const data = await p.evaluate(async svg => { const i = new Image(); i.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); await i.decode(); const c = document.querySelector('canvas'), x = c.getContext('2d'); x.clearRect(0, 0, 320, 416); x.imageSmoothingQuality = 'high'; x.filter = 'saturate(.9)'; x.drawImage(i, 0, 0, 320, 416); return c.toDataURL('image/webp', 0.84); }, svgOf(j[0], j[1]));
      const buf = Buffer.from(data.split(',')[1], 'base64'); total += buf.length; fs.writeFileSync(path.join(out, j[2] + '.webp'), buf);
    }
  }));
  await b.close(); console.log(fs.readdirSync(out).length, 'pictures,', (total / 1048576).toFixed(2), 'MB written');
})();
