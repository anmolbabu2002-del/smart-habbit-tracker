// Animation frames for the notifications, one little scene per situation, flipped through natively
// (a ViewFlipper in the notification). node scenes.cjs (needs Playwright);
// writes res/drawable-nodpi/anim_<scene>_<n>.png at 144x144.
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || 'playwright');
const out = path.join(__dirname, '../../res/drawable-nodpi');
const INK = '#2f3542', W = 'stroke="' + INK + '" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
const disc = fill => `<circle cx="60" cy="60" r="56" fill="${fill}"/>`;
const spark = (x, y, s, c = '#FFC93C') => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -8 L2 -2 L8 0 L2 2 L0 8 L-2 2 L-8 0 L-2 -2Z" fill="${c}"/>`;

const SCENES = {
  // the alarm: a clock rattling on its legs
  alarm: i => {
    const r = [-11, 11, -8, 8][i], side = i % 2 ? 1 : -1;
    const lines = [0, 1].map(k => `<path d="M${60 + side * (44 + k * 7)} ${44 - k * 4} q${side * 6} 14 0 28" fill="none" ${W} stroke-width="3.5" opacity="${1 - k * .4}"/>`).join('');
    return disc('#FFE7E0') + lines + `<g transform="rotate(${r} 60 96)">
      <path d="M40 92 l-8 12 M80 92 l8 12" ${W}/>
      <circle cx="38" cy="32" r="12" fill="#FFC93C" ${W}/><circle cx="82" cy="32" r="12" fill="#FFC93C" ${W}/>
      <circle cx="60" cy="66" r="34" fill="#FF6B6B" ${W}/><circle cx="60" cy="66" r="25" fill="#fff" ${W} stroke-width="3"/>
      <path d="M60 66 V50 M60 66 l11 7" ${W}/><circle cx="60" cy="66" r="3" fill="${INK}"/>
      <path d="M54 26 h12" ${W}/><path d="M60 26 v6" ${W}/></g>`;
  },
  // the morning: the sun coming up over a hill
  sunrise: i => {
    const y = [86, 74, 64, 58][i], rot = i * 12;
    const rays = Array.from({ length: 8 }, (_, k) => `<path d="M0 -27 V-35" transform="rotate(${k * 45 + rot})" ${W} stroke="#FF9600" stroke-width="4"/>`).join('');
    return disc('#FFF1CF') + `<defs><clipPath id="c"><circle cx="60" cy="60" r="56"/></clipPath></defs><g clip-path="url(#c)">
      <g transform="translate(60 ${y})" opacity="${i ? 1 : .8}">${rays}<circle r="20" fill="#FFC93C" ${W}/>
        <path d="M-8 -2 q3 -4 6 0 M3 -2 q3 -4 6 0" fill="none" ${W} stroke-width="3"/><path d="M-6 6 q6 6 12 0" fill="none" ${W} stroke-width="3"/></g>
      <path d="M-4 96 Q34 72 70 90 T130 84 V130 H-4Z" fill="#58CC02" ${W}/>
      <path d="M-4 108 Q40 92 80 106 T130 100 V130 H-4Z" fill="#46A302"/></g>` + (i === 3 ? spark(96, 34, .9) + spark(24, 40, .6) : '');
  },
  // midday: a box getting ticked
  tick: i => {
    const off = [68, 40, 0, 0][i], done = i >= 2, s = i === 3 ? 1.06 : 1;
    return disc('#DDF7EC') + `<g transform="translate(60 60) scale(${s}) translate(-60 -60)">
      <rect x="28" y="28" width="64" height="64" rx="16" fill="${done ? '#2ED39B' : '#fff'}" ${W}/>
      <path d="M42 60 L55 73 L80 46" fill="none" stroke="${done ? '#fff' : INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"
        stroke-dasharray="68" stroke-dashoffset="${off}"/></g>`
      + (i === 3 ? spark(100, 26, 1) + spark(20, 34, .7, '#2ED39B') + spark(98, 96, .6, '#2ED39B') : i === 2 ? spark(100, 26, .6) : '');
  },
  // the evening: the sand running out
  hourglass: i => {
    const top = [1, .66, .36, .1][i], bot = [.1, .4, .68, .95][i];
    const ty = 30 + (1 - top) * 26, by = 92 - bot * 26, half = k => 22 * k;
    return disc('#FFE9D2') + `<g transform="rotate(${[0, -3, 3, 0][i]} 60 60)">
      <path d="M40 30 h40 q0 22 -16 30 q16 8 16 30 h-40 q0 -22 16 -30 q-16 -8 -16 -30z" fill="#E8F6FF" ${W}/>
      <path d="M${60 - half(top * .9)} ${ty} h${half(top * .9) * 2} L60 58z" fill="#FFB020"/>
      <path d="M60 58 V${by}" stroke="#FFB020" stroke-width="3" stroke-dasharray="4 3" stroke-dashoffset="${i * 3}"/>
      <path d="M${60 - half(bot)} 90 Q60 ${by - 4} ${60 + half(bot)} 90z" fill="#FFB020"/>
      <path d="M40 30 h40 q0 22 -16 30 q16 8 16 30 h-40 q0 -22 16 -30 q-16 -8 -16 -30z" fill="none" ${W}/>
      <rect x="32" y="22" width="56" height="9" rx="4.5" fill="#A0522D" ${W}/><rect x="32" y="89" width="56" height="9" rx="4.5" fill="#A0522D" ${W}/></g>`;
  },
  // the lock warning: a padlock snapping shut
  padlock: i => {
    const lift = [16, 9, 0, 0][i], shake = [0, 0, 0, i === 3 ? -6 : 0][i];
    const snap = i === 2 ? [[-1, 1], [1, 1]].map(([sx]) => `<path d="M${60 + sx * 40} 46 l${sx * 8} -6 M${60 + sx * 42} 58 h${sx * 9}" ${W} stroke="#FF4B4B" stroke-width="3.5"/>`).join('') : '';
    return disc('#FFE0E0') + snap + `<g transform="rotate(${shake} 60 100)">
      <path d="M42 ${58 - lift} V44 a18 18 0 0 1 36 0 V${58 - (i < 2 ? lift - 10 : 0)}" fill="none" ${W} stroke-width="9" stroke="${INK}"/>
      <path d="M42 ${58 - lift} V44 a18 18 0 0 1 36 0 V${58 - (i < 2 ? lift - 10 : 0)}" fill="none" stroke="#B8C2CC" stroke-width="3"/>
      <rect x="30" y="56" width="60" height="46" rx="12" fill="#FF4B4B" ${W}/>
      <circle cx="60" cy="74" r="6" fill="${INK}"/><path d="M60 76 v10" ${W} stroke-width="5"/>
      <path d="M36 64 v20" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/></g>`;
  },
  // last call: the streak flame flickering under the moon
  flame: i => {
    const sy = [1, .9, 1.05, .94][i], sk = [0, 5, -4, 3][i];
    const tw = k => (i + k) % 2 ? 1 : .35;
    return disc('#E6E3FF') + `<path d="M88 22 a14 14 0 1 0 12 22 a11 11 0 1 1 -12 -22z" fill="#FFE27A" ${W} stroke-width="3"/>`
      + `<g opacity="${tw(0)}">${spark(26, 28, .6, '#fff')}</g><g opacity="${tw(1)}">${spark(40, 16, .45, '#fff')}</g><g opacity="${tw(1)}">${spark(102, 64, .5, '#fff')}</g>`
      + `<g transform="translate(60 100) skewX(${sk}) scale(1 ${sy}) translate(-60 -100)">
      <path d="M60 30 C72 46 86 56 86 76 a26 26 0 0 1 -52 0 C34 62 44 56 48 44 C52 54 56 56 58 56 C56 46 56 38 60 30z" fill="#FF9600" ${W}/>
      <path d="M60 58 C67 66 74 72 74 82 a14 14 0 0 1 -28 0 C46 74 52 70 54 64 C56 70 58 70 60 70 C59 66 58 62 60 58z" fill="#FFC93C"/></g>
      <path d="M40 103 h40" ${W} stroke-width="5" opacity=".25"/>`;
  }
};

(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 144, height: 144 } });
  for (const [name, draw] of Object.entries(SCENES)) for (let i = 0; i < 4; i++) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 120 120">${draw(i)}</svg>`;
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    await p.screenshot({ path: path.join(out, `anim_${name}_${i}.png`), omitBackground: true });
  }
  await b.close();
  console.log('scenes written');
})();
