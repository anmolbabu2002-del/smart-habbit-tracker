// Writes the pictures of the notification cards for Android, and NotoScenes.java (what belongs to which):
//   bg_<colour>      a background several share        art_<name>_b  its own view
//   art_<name>_s     what stands still on it          art_<name>_m  what moves once       art_<name>_f  in front of it
// Needs Playwright, and python3 with Pillow for the webp files.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { S, BACK, wide, right, scrim, STAGES, PEAKS } = require('./scenes.cjs');
const AND = path.resolve(__dirname, '../../.github/android'), OUT = `${AND}/res/drawable-nodpi`, TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cards-'));
const round = i => `<defs><clipPath id="card"><rect x="-136" width="336" height="128" rx="18"/></clipPath></defs><g clip-path="url(#card)">${i}</g>`;
(async () => {
  const jobs = [], rows = [];
  for (const [k, make] of Object.entries(BACK)) jobs.push([`bg_${k}`, wide(round(make() + scrim()))]);
  for (const [k, s] of Object.entries(S)) {
    const own = s.back || s.under, still = s.still && s.still(), move = s.wide || s.move;
    if (own) jobs.push([`art_${k}_b`, wide(round((s.on ? BACK[s.on]() : '') + (s.back ? s.back() : s.under()) + (s.front ? '' : scrim(s.scrim))))]);
    if (still) jobs.push([`art_${k}_s`, right(still)]);
    if (move) jobs.push([`art_${k}_m`, s.wide ? wide(s.wide()) : right(s.move())]);
    if (s.front) jobs.push([`art_${k}_f`, wide(round(s.front() + scrim()))]);
    rows.push(`        {"${k}", "${own ? `art_${k}_b` : `bg_${s.on}`}", "${s.way}"}`);
  }
  const br = await chromium.launch(), all = jobs.length;
  await Promise.all([0, 1, 2].map(async () => {
    const p = await br.newPage({ viewport: { width: 840, height: 320 } }); // 2.5 times 336 x 128 dp
    for (let j; (j = jobs.shift());) { const w = j[1].includes('viewBox="-136') ? 840 : 500; await p.setContent(`<body style="margin:0">${j[1].replace('<svg ', `<svg width="${w}" height="320" style="display:block" `)}</body>`); await p.screenshot({ path: `${TMP}/${j[0]}.png`, omitBackground: true, clip: { x: 0, y: 0, width: w, height: 320 } }); }
  }));
  await br.close();
  for (const f of fs.readdirSync(OUT)) if (/^(art|bg)_.*\.webp$/.test(f)) fs.rmSync(`${OUT}/${f}`);
  execFileSync('python3', ['-c', `import glob, os, sys
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
def go(f): Image.open(f).save(sys.argv[2] + '/' + os.path.basename(f)[:-4] + '.webp', quality=80, alpha_quality=85, method=4)
list(ThreadPoolExecutor(3).map(go, glob.glob(sys.argv[1] + '/*.png')))`, TMP, OUT]);
  fs.rmSync(TMP, { recursive: true });
  const peaks = [...new Map(PEAKS.map(p => [p.name, p.art]))];
  fs.writeFileSync(`${AND}/NotoScenes.java`, `package com.anmoljha.ultradian;

/** The pictures of the notification cards. Written by tools/notify-art/render.cjs, not by hand */
final class NotoScenes {
    private NotoScenes() {}

    /** Name, background, and how its one thing moves */
    static final String[][] ALL = {
${rows.join(',\n')}
    };
    /** The mountains of the climb (app/src/lib/climb.ts) and their pictures */
    static final String[][] PEAKS = {${peaks.map(([n, a]) => `{"${n}", "${a}"}`).join(', ')}};
    /** From how many days each form of the flame is there (app/src/lib/streak.ts) */
    private static final int[] FORMS = {${STAGES.map(s => s.min).join(', ')}};

    static String[] of(String name) {
        for (String[] s : ALL) if (s[0].equals(name)) return s;
        return null;
    }
    static int form(int streak) {
        int f = 0;
        for (int i = 0; i < FORMS.length; i++) if (streak >= FORMS[i]) f = i;
        return f;
    }
    static String mountain(String name) {
        for (String[] p : PEAKS) if (p[0].equals(name)) return p[1];
        return PEAKS[0][1];
    }
}
`);
  console.log(`${all} files, ${rows.length} pictures`);
})();
