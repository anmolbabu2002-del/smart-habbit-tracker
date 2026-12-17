// Noto's frames for the missed-alarm note (it uses frame 0 only, still) (the other notifications have their own scenes: scenes.cjs), flipped
// through natively (a ViewFlipper in the notification). node frames.cjs (needs Playwright);
// writes res/drawable-nodpi/anim_<mood>_<n>.png at 144x148.
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || 'playwright');
const here = __dirname, out = path.join(here, '../../res/drawable-nodpi');
const MOVES = {
  sad: [[0, 0, 0], [0, 3, -2], [0, 5, 0], [0, 3, 2]]        // droops (the missed-alarm note)
};
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 144, height: 148 } });
  for (const [mood, moves] of Object.entries(MOVES)) {
    let svg = fs.readFileSync(path.join(here, `noto_${mood}.svg`), 'utf8');
    for (let i = 0; i < moves.length; i++) {
      const [x, y, r] = moves[i];
      let s;
      if (mood === 'upset') s = svg.replace(/<svg([^>]*)>/, (m, a) => `<svg${a.replace(/width="\d+"/, 'width="144"').replace(/height="\d+"/, 'height="148"')} preserveAspectRatio="xMidYMid meet"><g transform="translate(${x} ${y}) rotate(${r} 90 100)">`).replace('</svg>', '</g></svg>');
      else s = svg.replace(/width="\d+" height="\d+"/, 'width="144" height="148"')
        .replace('<g transform="translate(21 24) scale(1.0)">', `<g transform="translate(${21 + x} ${24 + y}) rotate(${r} 59 66)">`);
      await p.setContent(`<html><body style="margin:0;background:transparent">${s}</body></html>`);
      await p.screenshot({ path: path.join(out, `anim_${mood}_${i}.png`), omitBackground: true, clip: { x: 0, y: 0, width: 144, height: 148 } });
    }
  }
  await b.close();
  console.log('frames written');
})();
