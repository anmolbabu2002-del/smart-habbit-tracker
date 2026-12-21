// Trees: oak, cherry blossom, ginkgo, olive, apple, magnolia, jacaranda, flame tree, cypress, cedar.
import { X, Y, f, rng, uid, radial, linear, stroke, leaf, clump, trunk, branch, ground, BARK, type Pal, type Art } from './kit';

type Mark = (x: number, y: number, c: string, rr: () => number) => string;
type Crown = [number, number, number][]; // clumps as [dx, dy, radius] from the trunk's foot

/** a broadleaf tree: trunk, branches into the crown, and the crown's clumps drawn back to front */
function crownTree(seed: number, o: { h: number; w0: number; w1: number; bend: number; bark: [string, string, string]; pal: Pal; crown: Crown; shadow: number; ry?: number; mark?: Mark; marks?: number; bumps?: number; amp?: number }, defs: string[]) {
  const tx = X + o.bend * 0.4, ty = Y - o.h;
  let s = ground(o.shadow) + trunk(defs, X, Y, tx, ty, o.w0, o.w1, o.bend, o.bark, true, seed);
  o.crown.forEach(([dx, dy], i) => { if (i % 2 === 0 && dy > -o.h - 60) s += branch(tx, ty + 8, X + dx * 0.8, Y + dy + 8, Math.max(2, o.w1 * 0.55), o.bark[0], dx > 0 ? 6 : -6); });
  o.crown.forEach(([dx, dy, r], i) => { s += clump(X + dx, Y + dy, r, o.pal, seed + i * 13, { defs, ry: o.ry, mark: o.mark, marks: o.marks, bumps: o.bumps, amp: o.amp }); });
  return s;
}

const flower5 = (x: number, y: number, r: number, petal: string, mid: string, rot = 0) =>
  `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})">${[0, 72, 144, 216, 288].map(a => `<ellipse cy="${f(-r * 0.62)}" rx="${f(r * 0.46)}" ry="${f(r * 0.62)}" fill="${petal}" transform="rotate(${a})"/>`).join('')}<circle r="${f(r * 0.32)}" fill="${mid}"/></g>`;

export function oak(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const pal: Pal = ['#24572c', '#3c8540', '#69b558', '#c4ec8e'];
  let s = crownTree(seed, { h: 82, w0: 26, w1: 13, bend: -6, bark: BARK, pal, shadow: 68, marks: 18, bumps: 11,
    crown: [[-50, -112, 28], [50, -114, 28], [-28, -146, 32], [28, -148, 32], [0, -168, 28], [-56, -92, 22], [56, -94, 22], [-20, -104, 32], [22, -102, 32], [0, -130, 34]] }, defs);
  // roots at the foot
  s += stroke(`M${X - 13} ${Y - 2}q-8 2 -14 3M${X + 12} ${Y - 2}q8 2 15 3`, BARK[0], 4);
  // acorns among the leaves
  for (let i = 0; i < 6; i++) {
    const x = X - 56 + r() * 112, y = Y - 96 - r() * 60;
    s += `<g transform="translate(${f(x)} ${f(y)})"><ellipse cy="2.2" rx="3.2" ry="4.2" fill="#b98143"/><ellipse cx="-1" cy="1.6" rx=".9" ry="2.2" fill="#e0b47a"/><path d="M-4 -.2Q0 -5.4 4 -.2Q0 1 -4 -.2Z" fill="#6b4626"/></g>`;
  }
  return { defs, s };
}

export function cherry(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const pal: Pal = ['#d26b92', '#ef9dbb', '#ffc8da', '#fff1f6'];
  const bark: [string, string, string] = ['#3a2826', '#5a403b', '#82645a'];
  const blossom: Mark = (x, y, c, rr) => flower5(x, y, 2.4 + rr() * 1.2, c === pal[0] ? '#e889ad' : '#fff', '#e0567f', rr() * 72);
  let s = ground(64) + trunk(defs, X, Y, X - 8, Y - 70, 16, 9, 16, bark, true, seed);
  // the trunk forks into two spreading limbs
  s += branch(X - 8, Y - 68, X - 52, Y - 112, 7, bark[0], -14) + branch(X - 8, Y - 70, X + 46, Y - 118, 7, bark[0], 16) + branch(X - 8, Y - 72, X - 2, Y - 140, 5, bark[0], 6);
  const crown: Crown = [[-64, -112, 22], [60, -118, 24], [-40, -140, 28], [36, -146, 28], [0, -160, 26], [-20, -118, 26], [18, -124, 26]];
  crown.forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 7, { defs, ry: 0.72, mark: blossom, marks: 16, bumps: 12, amp: 0.32 }); });
  // petals drifting down
  for (let i = 0; i < 7; i++) s += `<ellipse cx="${f(X - 60 + r() * 120)}" cy="${f(Y - 90 + r() * 80)}" rx="2.4" ry="1.5" fill="#ffc2d4" transform="rotate(${f(r() * 180)} ${f(X)} ${f(Y)})" opacity=".9"/>`;
  return { defs, s };
}

export function ginkgo(seed: number): Art {
  const defs: string[] = [];
  const pal: Pal = ['#b77d0e', '#e2a821', '#f8d351', '#fff4b5'];
  const fan: Mark = (x, y, c, rr) => `<path transform="translate(${f(x)} ${f(y)}) rotate(${f((rr() - 0.5) * 80)})" d="M0 2L-3.6 -2.6Q0 -4.6 3.6 -2.6Z" fill="${c}"/><path transform="translate(${f(x)} ${f(y)})" d="M0 2V-1.5" stroke="${c}" stroke-width=".5"/>`;
  let s = crownTree(seed, { h: 110, w0: 16, w1: 8, bend: 2, bark: ['#4a3a2c', '#6f5a46', '#9c8468'], pal, shadow: 46, ry: 0.92, mark: fan, marks: 20, bumps: 10,
    crown: [[-26, -114, 22], [26, -118, 22], [-18, -150, 24], [18, -154, 24], [0, -184, 20], [0, -128, 26], [-30, -96, 16], [30, -98, 16]] }, defs);
  // fallen fans on the grass
  const r = rng(seed + 5);
  for (let i = 0; i < 6; i++) s += fan(X - 40 + r() * 80, Y + 1 + r() * 4, i % 2 ? pal[2] : pal[1], r);
  return { defs, s };
}

export function olive(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const pal: Pal = ['#4c6248', '#7b9470', '#a9c09a', '#e4f0d6'];
  const bark: [string, string, string] = ['#4f4a42', '#7d766a', '#aaa293'];
  const slim: Mark = (x, y, c, rr) => leaf(x, y, (rr() - 0.5) * 160, 5 + rr() * 2, 1.1, c, 'opacity=".9"');
  let s = ground(56);
  // a gnarled, twisted trunk in two strands with a hollow
  const id = uid('ol'); defs.push(linear(id, [[0, bark[2]], [0.5, bark[1]], [1, bark[0]]]));
  s += `<path d="M${X - 24} ${Y + 1}Q${X - 12} ${Y - 20} ${X - 20} ${Y - 46}Q${X - 26} ${Y - 70} ${X - 12} ${Y - 86}L${X - 2} ${Y - 84}Q${X - 8} ${Y - 60} ${X + 2} ${Y - 44}Q${X + 14} ${Y - 62} ${X + 8} ${Y - 88}L${X + 18} ${Y - 88}Q${X + 26} ${Y - 56} ${X + 14} ${Y - 30}Q${X + 12} ${Y - 10} ${X + 26} ${Y + 1}Q${X} ${Y + 6} ${X - 24} ${Y + 1}Z" fill="url(#${id})"/>`;
  s += `<ellipse cx="${X - 2}" cy="${Y - 24}" rx="4" ry="8" fill="#3a352e"/>`;
  s += stroke(`M${X - 18} ${Y - 6}Q${X - 10} ${Y - 30} ${X - 16} ${Y - 52}M${X + 16} ${Y - 8}Q${X + 8} ${Y - 30} ${X + 16} ${Y - 60}`, '#c9c1b0', 1, 'opacity=".5"');
  s += branch(X - 8, Y - 84, X - 50, Y - 104, 4, bark[0], -8) + branch(X + 12, Y - 86, X + 50, Y - 108, 4, bark[0], 8);
  const crown: Crown = [[-52, -110, 20], [52, -112, 20], [-26, -130, 24], [26, -134, 24], [0, -148, 20], [0, -114, 24]];
  crown.forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 9, { defs, ry: 0.66, mark: slim, marks: 22, bumps: 13, amp: 0.22 }); });
  for (let i = 0; i < 12; i++) { const x = X - 60 + r() * 120, y = Y - 100 - r() * 50; s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="2" ry="2.7" fill="${i % 3 ? '#3b3046' : '#6b7a3a'}"/><ellipse cx="${f(x - 0.6)}" cy="${f(y - 0.9)}" rx=".6" ry=".9" fill="#fff" opacity=".45"/>`; }
  return { defs, s };
}

export function apple(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const pal: Pal = ['#2c6b32', '#47944a', '#76bf62', '#d0f29e'];
  let s = crownTree(seed, { h: 70, w0: 18, w1: 10, bend: 6, bark: BARK, pal, shadow: 58, marks: 16, bumps: 10,
    crown: [[-44, -102, 24], [44, -104, 24], [-24, -132, 28], [24, -134, 28], [0, -150, 24], [0, -110, 30]] }, defs);
  // apples with a shine and a leaf
  const spots: [number, number][] = [];
  for (let i = 0; i < 40 && spots.length < 11; i++) { const x = X - 58 + r() * 116, y = Y - 84 - r() * 70; if (Math.hypot((x - X) / 60, (y - (Y - 120)) / 42) < 1 && spots.every(([a, b]) => Math.hypot(a - x, b - y) > 13)) spots.push([x, y]); }
  spots.forEach(([x, y]) => {
    const id = uid('ap'); defs.push(radial(id, [[0, '#ff8a7a'], [0.5, '#e0322f'], [1, '#9e1420']]));
    s += `<g transform="translate(${f(x)} ${f(y)})"><path d="M0 -4Q5 -6.5 6 -1Q6.4 5 1.6 6.2Q0 5.6 -1.6 6.2Q-6.4 5 -6 -1Q-5 -6.5 0 -4Z" fill="url(#${id})"/><path d="M0 -4Q.4 -6.6 1.4 -8" stroke="#5a3a22" stroke-width="1" fill="none"/><path d="M1.2 -7.4Q5 -9.4 6.4 -6.6Q3 -5.4 1.2 -7.4Z" fill="#4c9a44"/><ellipse cx="-2.4" cy="-1.4" rx="1.3" ry="2" fill="#fff" opacity=".55"/></g>`;
  });
  // one fallen apple
  s += `<g transform="translate(${X + 30} ${Y + 3})"><ellipse rx="5" ry="4.4" fill="#c42a2a"/><ellipse cx="-1.8" cy="-1.2" rx="1.1" ry="1.5" fill="#fff" opacity=".5"/></g>`;
  return { defs, s };
}

export function magnolia(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const pal: Pal = ['#3a6a36', '#5b9150', '#86ba70', '#cfeab0'];
  const bark: [string, string, string] = ['#4b4440', '#76706a', '#a39d95'];
  let s = ground(50);
  // several slim stems fanning out
  [[-30, -84, -12], [0, -104, 2], [28, -88, 12]].forEach(([dx, h, b], k) => { s += trunk(defs, X + dx * 0.15, Y, X + dx, Y + h, 10, 5, b, bark, false, seed + k); });
  const crown: Crown = [[-44, -100, 22], [44, -104, 22], [-20, -126, 26], [20, -130, 26], [0, -150, 20], [0, -106, 24]];
  crown.forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 5, { defs, ry: 0.72, marks: 10 }); });
  // big cup flowers: pink at the base fading to white
  const spots: [number, number][] = [];
  for (let i = 0; i < 80 && spots.length < 11; i++) { const x = X - 58 + r() * 116, y = Y - 92 - r() * 70; if (Math.hypot((x - X) / 62, (y - (Y - 122)) / 38) < 1 && spots.every(([a, b]) => Math.hypot(a - x, b - y) > 18)) spots.push([x, y]); }
  for (const [x, y0] of spots) {
    const y = y0 + 8, id = uid('mg'), k = 0.9 + r() * 0.35;
    defs.push(linear(id, [[0, '#ffffff'], [0.55, '#f7d2e2'], [1, '#c2477a']], 0, 1));
    s += `<g transform="translate(${f(x)} ${f(y)}) scale(${f(k)}) rotate(${f((r() - 0.5) * 30)})">`
      + `<path d="M-7 -2Q-9 -14 -2 -16Q0 -8 0 2Z" fill="url(#${id})"/><path d="M7 -2Q9 -14 2 -16Q0 -8 0 2Z" fill="url(#${id})"/>`
      + `<path d="M-4.6 1Q-6 -12 0 -17Q6 -12 4.6 1Q0 4 -4.6 1Z" fill="url(#${id})"/><path d="M-1.6 -12Q-2.4 -6 -1.2 -1" stroke="#fff" stroke-width="1" opacity=".7" fill="none"/></g>`;
  }
  return { defs, s };
}

export function jacaranda(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const pal: Pal = ['#5a4aa6', '#8272d6', '#ad9ff0', '#e7e0ff'];
  const bell: Mark = (x, y, c, rr) => `<path transform="translate(${f(x)} ${f(y)}) rotate(${f((rr() - 0.5) * 60)})" d="M-1.8 -2.6Q0 -3.6 1.8 -2.6L2.4 1.6Q0 2.6 -2.4 1.6Z" fill="${c}"/>`;
  let s = ground(66);
  // carpet of fallen blossoms
  for (let i = 0; i < 34; i++) s += `<circle cx="${f(X - 62 + r() * 124)}" cy="${f(Y - 2 + r() * 8)}" r="${f(1.2 + r())}" fill="${i % 3 ? '#a898ee' : '#7e6ed2'}" opacity=".85"/>`;
  s += trunk(defs, X, Y, X + 4, Y - 66, 16, 8, -8, ['#3e342c', '#62544a', '#8c7c6e'], true, seed);
  s += branch(X + 2, Y - 62, X - 56, Y - 104, 5, '#3e342c', -14) + branch(X + 4, Y - 64, X + 58, Y - 106, 5, '#3e342c', 14) + branch(X + 4, Y - 66, X + 2, Y - 120, 4, '#3e342c', 4);
  const crown: Crown = [[-66, -106, 20], [66, -108, 20], [-42, -122, 24], [42, -126, 24], [-14, -132, 26], [16, -134, 26], [0, -112, 22]];
  crown.forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 11, { defs, ry: 0.62, mark: bell, marks: 18, bumps: 12, amp: 0.3 }); });
  return { defs, s };
}

export function flame(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const leafPal: Pal = ['#2f6a2c', '#4f9440', '#7cbf5a', '#cdeea0'], red: Pal = ['#a81e12', '#e0401c', '#ff7a2e', '#ffd08a'];
  let s = ground(74);
  s += trunk(defs, X, Y, X - 4, Y - 58, 18, 10, 6, ['#4a3d34', '#73624f', '#9c8a76'], true, seed);
  // a wide, flat umbrella
  s += branch(X - 4, Y - 56, X - 70, Y - 92, 5, '#4a3d34', -10) + branch(X - 4, Y - 58, X + 70, Y - 94, 5, '#4a3d34', 10) + branch(X - 4, Y - 58, X - 24, Y - 100, 4, '#4a3d34', -4) + branch(X - 4, Y - 58, X + 26, Y - 102, 4, '#4a3d34', 4);
  const crown: Crown = [[-56, -96, 22], [56, -98, 22], [-74, -100, 18], [74, -102, 18], [-36, -114, 24], [36, -116, 24], [0, -100, 22], [-12, -122, 24], [14, -124, 24]];
  crown.forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, i < 2 || i === 6 ? leafPal : red, seed + i * 7, { defs, ry: 0.5, marks: 14, bumps: 12, amp: 0.3 }); });
  // flower sprays on top of the green
  for (let i = 0; i < 22; i++) s += flower5(X - 76 + r() * 152, Y - 100 - r() * 26 + Math.abs(r() - 0.5) * 8, 2.4 + r(), r() < 0.5 ? '#ff6a2a' : '#e8341c', '#ffd23f', r() * 72);
  return { defs, s };
}

export function cypress(seed: number): Art {
  const defs: string[] = [], r = rng(seed), id = uid('cy');
  defs.push(linear(id, [[0, '#4f8a54'], [0.45, '#2c6638'], [1, '#163d22']]));
  let s = ground(22) + trunk(defs, X, Y, X, Y - 20, 8, 7, 0, BARK, false, seed);
  // a tall, narrow flame of foliage built from overlapping tufts
  const H = 200, top = Y - 12 - H;
  s += `<path d="M${X} ${top}Q${X + 12} ${top + 40} ${X + 20} ${Y - 90}Q${X + 22} ${Y - 30} ${X + 8} ${Y - 12}L${X - 8} ${Y - 12}Q${X - 22} ${Y - 30} ${X - 20} ${Y - 90}Q${X - 12} ${top + 40} ${X} ${top}Z" fill="url(#${id})"/>`;
  for (let i = 0; i < 70; i++) {
    const t = r(), y = top + 8 + t * (H - 16), half = Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) * 19 + 2, x = X + (r() - 0.5) * 2 * half * 0.9;
    const lit = x < X - half * 0.2;
    s += `<path d="M${f(x)} ${f(y + 6)}Q${f(x - 3)} ${f(y)} ${f(x)} ${f(y - 6)}Q${f(x + 3)} ${f(y)} ${f(x)} ${f(y + 6)}Z" fill="${lit ? '#6fae6a' : x > X + half * 0.35 ? '#123321' : '#3f7d48'}" opacity=".9"/>`;
  }
  s += stroke(`M${X - 10} ${top + 50}Q${X - 14} ${Y - 90} ${X - 12} ${Y - 30}`, '#a6dca0', 1.4, 'opacity=".35"');
  return { defs, s };
}

export function cedar(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const pal: Pal = ['#2a5650', '#3f7d6e', '#6aa894', '#c2e6d6'];
  let s = ground(70) + trunk(defs, X, Y, X + 2, Y - 150, 18, 8, -4, BARK, true, seed);
  // flat, layered shelves of foliage on long horizontal limbs
  const shelves: [number, number, number][] = [[-46, -56, 40], [48, -64, 40], [-36, -94, 34], [38, -100, 34], [0, -76, 30], [-22, -128, 28], [24, -132, 28], [0, -112, 24], [0, -156, 22]];
  shelves.forEach(([dx, dy, w], i) => {
    s += branch(X + 1, Y + dy + 4, X + dx, Y + dy + 2, 3.5, BARK[0], dx > 0 ? -3 : 3);
    s += clump(X + dx, Y + dy - 4, w, pal, seed + i * 9, { defs, ry: 0.34, bumps: 15, amp: 0.24, marks: 18, mark: (x, y, c) => stroke(`M${f(x - 3)} ${f(y)}h6`, c, 1.2, 'opacity=".8"') });
  });
  s += `<ellipse cx="${X + 40}" cy="${Y - 100}" rx="2.6" ry="4" fill="#8a6a4a"/><ellipse cx="${X - 30}" cy="${Y - 58}" rx="2.6" ry="4" fill="#8a6a4a"/>`;
  r();
  return { defs, s };
}
