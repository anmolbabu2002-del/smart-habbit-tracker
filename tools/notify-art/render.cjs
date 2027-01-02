// Writes the pictures of the notification cards for Android: art_<name>_b (behind), _m (moves once), _f (in front) as webp.
// Needs Playwright, and python3 with Pillow for the webp files.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { SCENES, wrap } = require('./scenes.cjs');
const RES = path.resolve(__dirname, '../../.github/android/res'), TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cards-'));
(async () => {
  const br = await chromium.launch(), jobs = [];
  for (const [k, make] of Object.entries(SCENES)) { const s = make(); for (const [part, l] of [['back', 'b'], ['move', 'm'], ['front', 'f']]) if (s[part]) jobs.push([`art_${k}_${l}`, s[part]]); }
  await Promise.all([0, 1, 2, 3].map(async () => { // a few at a time
    const p = await br.newPage({ viewport: { width: 600, height: 384 } }); // 200 x 128 dp, three times
    for (let j; (j = jobs.shift());) { await p.setContent(`<body style="margin:0">${wrap(j[1]).replace('<svg ', '<svg width="600" height="384" style="display:block" ')}</body>`); await p.screenshot({ path: `${TMP}/${j[0]}.png`, omitBackground: true }); }
  }));
  await br.close();
  execFileSync('python3', ['-c', `import glob, os, sys
from PIL import Image
for f in glob.glob(sys.argv[1] + '/*.png'): Image.open(f).save(sys.argv[2] + '/' + os.path.basename(f)[:-4] + '.webp', quality=88, method=6)`, TMP, `${RES}/drawable-nodpi`]);
  fs.rmSync(TMP, { recursive: true });
})();
