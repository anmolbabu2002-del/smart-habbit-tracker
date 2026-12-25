// Writes the notification cards for Android: scene_<name>.webp (or _0.._3 for the ones that move) and card_<name>.xml,
// the coloured card behind it. Colours: cards.json. Needs Playwright, and python3 with Pillow for the webp files.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { SCENES, wrap } = require('./scenes.cjs'), CARDS = require('./cards.json');
const RES = path.resolve(__dirname, '../../.github/android/res'), TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cards-'));
(async () => {
  for (const [k, [a, b]] of Object.entries(CARDS)) fs.writeFileSync(`${RES}/drawable/card_${k}.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android"><gradient android:startColor="${a}" android:endColor="${b}" android:angle="315" /><corners android:radius="18dp" /></shape>\n`);
  const br = await chromium.launch(), jobs = [];
  for (const [k, make] of Object.entries(SCENES)) make().forEach((f, i, all) => jobs.push([`scene_${k}${all.length > 1 ? '_' + i : ''}`, f]));
  await Promise.all([0, 1, 2, 3].map(async () => { // a few at a time
    const p = await br.newPage({ viewport: { width: 516, height: 387 } }); // 172 x 129 dp, three times
    for (let j; (j = jobs.shift());) { await p.setContent(`<body style="margin:0">${wrap(j[1]).replace('<svg ', '<svg width="516" height="387" style="display:block" ')}</body>`); await p.screenshot({ path: `${TMP}/${j[0]}.png`, omitBackground: true }); }
  }));
  await br.close();
  execFileSync('python3', ['-c', `import glob, os, sys
from PIL import Image
for f in glob.glob(sys.argv[1] + '/*.png'): Image.open(f).save(sys.argv[2] + '/' + os.path.basename(f)[:-4] + '.webp', quality=86, method=6)`, TMP, `${RES}/drawable-nodpi`]);
  fs.rmSync(TMP, { recursive: true });
})();
