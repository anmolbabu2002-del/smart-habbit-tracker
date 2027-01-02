// Writes the pictures of the notifications for Android, NotoScenes.java (the pictures) and NotoDesigns.java (the designs):
//   row_<...>        the 2.5D pieces and places of the notification at its normal size (models.cjs, clay.cjs, NotoRow.java)
//   bg_<colour>      a background several share        art_<name>_b  a view's own      dsg_<name>  what's behind a design's words
//   art_<name>_s     what stands still on it          art_<name>_m  what moves once   art_<name>_f  in front of it
// Needs Playwright, and python3 with Pillow for the webp files.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
let S, BACK, wide, right, scrim, STAGES, PEAKS; // (scenes.cjs takes the photographed things, so those come first)
const { BEHIND, DESIGNS, LATER, PUT_OFF } = require('./designs.cjs'), { ROWS } = require('./rows.cjs'), { MODELS } = require('./models.cjs'), { CLAY, photograph } = require('./clay.cjs');
const square = i => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="82 -2 128 128">${i}</svg>`, long = i => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 128">${i}</svg>`;
const AND = path.resolve(__dirname, '../../.github/android'), OUT = `${AND}/res/drawable-nodpi`, TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cards-'));
(async () => {
  fs.mkdirSync(CLAY, { recursive: true }); await photograph(CLAY); // (only what changed)
  ({ S, BACK, wide, right, scrim, STAGES, PEAKS } = require('./scenes.cjs'));
  const jobs = [], rows = [];
  for (const [k, make] of Object.entries(BACK)) jobs.push([`bg_${k}`, wide(make())]);
  for (const [k, make] of Object.entries(BEHIND)) jobs.push([`dsg_${k}`, long(make())]);
  for (const [k, s] of Object.entries(S)) {
    const own = s.back || s.under, view = !!s.back, still = s.still && s.still(), frame = view ? right : square;
    if (own) jobs.push([`art_${k}_b`, wide((s.on ? BACK[s.on]() : '') + (view ? s.back() : s.under()) + (s.wide ? s.wide() : '') + (s.front ? '' : scrim(s.scrim)))]);
    if (still) jobs.push([`art_${k}_s`, frame(still)]);
    if (s.move) jobs.push([`art_${k}_m`, frame(s.move())]);
    if (s.front) jobs.push([`art_${k}_f`, wide(s.front() + scrim())]);
    rows.push(`        {"${k}", "${own ? `art_${k}_b` : `bg_${s.on}`}", "${s.way || ''}"}`);
  }
  const br = await chromium.launch(), all = jobs.length;
  await Promise.all([0, 1, 2].map(async () => {
    const p = await br.newPage({ viewport: { width: 1050, height: 320 } }); // 2.5 times 336 x 128 dp
    for (let j; (j = jobs.shift());) { const [, bw, bh] = j[1].match(/viewBox="[-\d]+ [-\d]+ (\d+) (\d+)/), z = 2.5, w = Math.round(bw * z), h = Math.round(bh * z); await p.setContent(`<body style="margin:0">${j[1].replace('<svg ', `<svg width="${w}" height="${h}" style="display:block" `)}</body>`); await p.screenshot({ path: `${TMP}/${j[0]}.png`, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } }); }
  }));
  await br.close();
  for (const f of fs.readdirSync(OUT)) if (/^(art|bg|dsg|row)_.*\.webp$/.test(f)) fs.rmSync(`${OUT}/${f}`);
  execFileSync('python3', ['-c', `import glob, os, sys
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
def go(f): Image.open(f).save(sys.argv[2] + '/' + os.path.basename(f)[:-4] + '.webp', quality=80, alpha_quality=85, method=4)
def row(a): # a piece is cut to its edge; 48 dp at three times is all that's shown
    k, cut, most = a.split(':'); im = Image.open(sys.argv[3] + '/' + k + '.png').convert('RGBA')
    if cut == '1': im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    im.thumbnail((int(most), int(most)), Image.LANCZOS); im.save(sys.argv[2] + '/row_' + k + '.webp', quality=84, alpha_quality=90, method=4)
with ThreadPoolExecutor(3) as p: list(p.map(go, glob.glob(sys.argv[1] + '/*.png'))); list(p.map(row, sys.argv[4].split(',')))`, TMP, OUT, CLAY, Object.entries(MODELS).filter(([k]) => !S[k] || S[k].back).map(([k, m]) => `${k}:${m.crop ? 1 : 0}:${k.startsWith('w_') ? 900 : m.w === 440 || m.w === 480 ? 300 : 260}`).join(',')]);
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

    private static final java.util.Map<String, String[]> BY = new java.util.HashMap<>();
    static { for (String[] s : ALL) BY.put(s[0], s); }
    static String[] of(String name) { return BY.get(name); }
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
  const q = JSON.stringify, arr = a => `{${a.map(q).join(', ')}}`;
  fs.writeFileSync(`${AND}/NotoDesigns.java`, `package com.anmoljha.ultradian;

/** The designs of the notifications (tools/notify-art/designs.cjs explains each part). Written by tools/notify-art/render.cjs, not by hand */
final class NotoDesigns {
    private NotoDesigns() {}

    static final class D {
        final String name, family, needs, behind, side, extra, move;
        final String words;     // "side x y width height up/down letters rows colour last small lined-up"
        final String pic;       // "side x y size", or nothing
        final int wide, high, rows; // of the words
        final String row;       // how it's laid out at its normal size in the list (NotoRow)
        D(String name, String family, String needs, String behind, String side, String words, String pic, String extra, String move, String row) { this.row = row; this.name = name; this.family = family; this.needs = needs; this.behind = behind; this.side = side; this.words = words; this.pic = pic; this.extra = extra; this.move = move; String[] w = words.split(" "); wide = Integer.parseInt(w[3]); high = Integer.parseInt(w[4]); rows = Integer.parseInt(w[7]); }
    }
    static final D[] ALL = {
${Object.entries(DESIGNS).map(([k, [f, n, b, sd, w, pic, x, m]]) => `        new D(${[k, f, n, b, sd, w.map(v => v === '' ? '-' : v).join(' '), pic ? pic.join(' ') : '', x, m, ROWS[k]].map(q).join(', ')})`).join(',\n')}
    };
    static D of(String name) {
        for (D d : ALL) if (d.name.equals(name)) return d;
        return null;
    }
    /** What you'd say instead: crossed out, or answered */
    static final String[] LATER = ${arr(LATER)}, PUT_OFF = ${arr(PUT_OFF)};
}
`);
  console.log(`${Object.keys(DESIGNS).length} designs, ${all} files, ${rows.length} pictures`);
})();
