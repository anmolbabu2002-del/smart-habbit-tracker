// The bud a habit starts each day as, and the same bud asleep under frost on a Cryo day.
import { FERN, SAGE, at, f, glow, ground, leaf, lin, line, lit, pal, path, rad, sparkle, stem } from './kit.mjs';

const ICE = pal('#ffffff', '#e8f8ff', '#b8e4fa', '#7cbde6', '#4886bd');
function bud(R, F, frost) {
  const P = frost ? ICE : F.id === 'green' ? pal('#f4ffcf', '#c9f084', '#7ccb58', '#3a9650', '#1a5f45') : F.a, G = frost ? pal('#f2fcff', '#bfe6ee', '#7dbccd', '#4a8aa6', '#2c5f80') : FERN;
  let s = glow(100, 150, 62, lit(P, 0.9), 0.6) + stem(100, 238, 100, 176, G, 7);
  s += leaf(99, 234, -58, 54, 15, G, 0.66) + leaf(101, 234, 58, 54, 15, G, 0.42) + leaf(98, 236, -24, 40, 11, G, 0.7) + leaf(102, 236, 26, 40, 11, G, 0.46);
  const pet = (d, a, b) => path(d, lin([[0, lit(P, a)], [1, lit(P, b)]], 0.1, 0, 0.8, 1));
  s += at(100, 146, 0, 1.12, `${pet('M-6,30C-34,22 -34,-14 -6,-40C-4,-14 -4,10 -6,30Z', 0.78, 0.4)}${pet('M6,30C34,22 34,-14 6,-40C4,-14 4,10 6,30Z', 0.5, 0.16)}${pet('M0,34C-28,26 -26,-18 3,-47C27,-18 28,26 0,34Z', 0.94, 0.42)}${path('M3,-47C27,-18 28,26 0,34C14,14 16,-16 3,-47Z', lit(P, 0.34), 'opacity=".55"')}${line('M-1,28C-14,8 -12,-14 1,-36', lit(P, 0.34), 1, 'opacity=".4"')}<path d="M-13,-8C-17,4 -15,14 -11,20" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7"/>`
    + path('M-22,20C-20,34 -10,40 0,40C10,40 20,34 22,20C16,24 12,16 9,10C6,20 3,22 0,14C-3,22 -6,20 -9,10C-12,16 -16,24 -22,20Z', lin([[0, lit(G, 0.8)], [0.5, lit(G, 0.5)], [1, lit(G, 0.18)]], 0, 0, 1, 0.3)));
  if (frost) { s += path('M78,122C84,104 94,96 103,93C112,102 119,112 122,122C116,118 113,130 108,124C104,120 100,134 95,126C91,121 86,130 78,122Z', '#ffffff', 'opacity=".92"') + `<ellipse cx="100" cy="240" rx="42" ry="8" fill="${rad([[0, '#ffffff'], [0.7, '#e6f6ff'], [1, '#c4e6f8']])}"/>`; for (const [x, y, r] of [[60, 126, 8], [142, 112, 9], [134, 168, 6], [70, 176, 5]]) s += sparkle(x, y, r); return s; }
  for (const [x, y, r] of [[62, 118, 6], [140, 106, 7], [136, 160, 4.6]]) s += sparkle(x, y, r, '#fffbe0'); return s + ground(R, F, 26, { flowers: 0, stones: 2 });
}
export const BUDS = { bud: (R, F) => bud(R, F, false), frost: (R, F) => bud(R, F, true) };
