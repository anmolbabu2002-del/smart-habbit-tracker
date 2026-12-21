// Flowers: sunflower, rose, lavender, lotus, peony, lily, orchid, poppy, iris, hibiscus.
import { X, Y, f, rng, uid, radial, linear, stroke, leaf, clump, ground, type Pal, type Art } from './kit';

const at = (x: number, y: number, rot: number, body: string, k = 1) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})${k !== 1 ? ` scale(${f(k)})` : ''}">${body}</g>`;
const petal = (l: number, w: number, tip = 0.85) => `M0 0C${f(-w)} ${f(-l * 0.25)} ${f(-w * 0.9)} ${f(-l * tip)} 0 ${f(-l)}C${f(w * 0.9)} ${f(-l * tip)} ${f(w)} ${f(-l * 0.25)} 0 0Z`;
const LEAF_PAL: Pal = ['#2c6034', '#428a46', '#6cb45e', '#c2ea9e'];
/** a stem leaf with a vein, lit on top */
const stemLeaf = (x: number, y: number, rot: number, l: number, w: number, c = '#4a9a4e', vein = '#9ad68a') =>
  at(x, y, rot, `<path d="${petal(l, w, 0.8)}" fill="${c}"/><path d="M0 -1Q${f(w * 0.15)} ${f(-l * 0.5)} 0 ${f(-l * 0.9)}" stroke="${vein}" stroke-width=".9" fill="none" opacity=".7"/>`);

export function sunflower(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(40, 8);
  const head = (x: number, y: number, k: number, tilt: number) => {
    const pid = uid('sf'), did = uid('sd');
    defs.push(linear(pid, [[0, '#ffe36a'], [0.6, '#ffc21a'], [1, '#e8930a']], 0, 1), radial(did, [[0, '#8a5a2a'], [0.7, '#5a3418'], [1, '#3a200e']], 0.4, 0.35, 0.7));
    let o = '';
    for (let i = 0; i < 22; i++) o += at(0, 0, i * 16.4 + 8, `<path d="${petal(24, 5.2)}" fill="#e09a10"/>`);
    for (let i = 0; i < 20; i++) o += at(0, 0, i * 18, `<path d="${petal(22, 5.4)}" fill="url(#${pid})"/>`);
    o += `<circle r="13.5" fill="url(#${did})"/>`;
    for (let i = 0; i < 60; i++) { const a = i * 2.39996, q = Math.sqrt(i / 60) * 12; o += `<circle cx="${f(Math.cos(a) * q)}" cy="${f(Math.sin(a) * q)}" r=".9" fill="${q < 5 ? '#a8783a' : '#2a160a'}"/>`; }
    o += `<ellipse cx="-4" cy="-5" rx="4" ry="2.4" fill="#fff" opacity=".12"/>`;
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(tilt)}) scale(${f(k)} ${f(k * 0.92)})">${o}</g>`;
  };
  const stalk = (x0: number, x1: number, top: number, w: number) => {
    let o = stroke(`M${x0} ${Y}Q${f((x0 + x1) / 2 + 4)} ${f((Y + top) / 2)} ${x1} ${top}`, '#4f8a3a', w) + stroke(`M${x0 - w * 0.2} ${Y}Q${f((x0 + x1) / 2 + 3)} ${f((Y + top) / 2)} ${x1 - w * 0.2} ${top}`, '#8cc86a', w * 0.3, 'opacity=".6"');
    for (let k = 0; k < 3; k++) { const t = 0.3 + k * 0.2, y = Y + (top - Y) * t, x = x0 + (x1 - x0) * t; o += stemLeaf(x, y, k % 2 ? 62 : -62, 26 - k * 3, 11); }
    return o;
  };
  s += stalk(X + 22, X + 30, Y - 108, 3) + head(X + 30, Y - 112, 0.72, 14);
  s += stalk(X - 18, X - 26, Y - 128, 3) + head(X - 26, Y - 132, 0.8, -12);
  s += stalk(X, X + 2, Y - 168, 3.6) + head(X + 2, Y - 172, 1, 4);
  r();
  return { defs, s };
}

/** a rose seen a little from above: rings of cupped petals spiralling into a tight heart */
function roseHead(defs: string[], x: number, y: number, k: number, c: [string, string, string]) {
  const id = uid('ro'); defs.push(radial(id, [[0, c[2]], [0.55, c[1]], [1, c[0]]], 0.4, 0.3, 0.8));
  let o = `<ellipse cy="2" rx="12" ry="9" fill="${c[0]}"/>`;
  for (let i = 0; i < 5; i++) o += at(0, 2, -100 + i * 50, `<path d="M0 0C-9 -2 -10 -12 0 -13C10 -12 9 -2 0 0Z" fill="url(#${id})"/>`);
  o += `<path d="M-8 -1C-8 -10 8 -10 8 -1C6 5 -6 5 -8 -1Z" fill="url(#${id})"/>`;
  o += `<path d="M-5 -3C-4 -9 5 -9 5 -3C3 1 -3 1 -5 -3Z" fill="${c[1]}"/>`;
  o += `<path d="M-6 -2Q-6 -8 0 -8Q5 -8 5 -4" stroke="${c[0]}" stroke-width="1" fill="none"/><path d="M-3 -4Q-1 -7 2 -5Q3 -3 0 -2" stroke="${c[0]}" stroke-width=".9" fill="none"/>`;
  o += `<path d="M-9 0Q-7 -8 -2 -10" stroke="#fff" stroke-width="1" fill="none" opacity=".45"/>`;
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(k)})">${o}</g>`;
}

export function rose(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(50, 9);
  // a bush of small, serrated dark leaves
  const serr = (x: number, y: number, c: string, rr: () => number) => leaf(x, y, (rr() - 0.5) * 140, 4.4, 2.4, c, 'opacity=".9"');
  const pal: Pal = ['#1f4a2a', '#2f6a3a', '#4f9054', '#a8d89a'];
  [[-30, -40, 30], [30, -42, 30], [0, -64, 32], [-14, -30, 26], [16, -30, 26]].forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 5, { defs, ry: 0.78, mark: serr, marks: 24, bumps: 12, amp: 0.3 }); });
  const red: [string, string, string] = ['#8a0f24', '#d0213f', '#ff6a7e'];
  ([[-34, -60, 1.05], [10, -88, 1.15], [36, -58, 1], [-10, -50, 1.1], [22, -36, 0.9], [-40, -30, 0.85]] as const).forEach(([dx, dy, k]) => { s += roseHead(defs, X + dx, Y + dy, k, red); });
  // two buds
  [[-18, -86], [44, -80]].forEach(([dx, dy]) => { s += at(X + dx, Y + dy, (r() - 0.5) * 30, `<path d="M0 0C-4 -2 -4 -9 0 -12C4 -9 4 -2 0 0Z" fill="#b8183a"/><path d="M0 1L-4 -5M0 1L4 -5" stroke="#3f7a3a" stroke-width="1.6"/>`); });
  return { defs, s };
}

export function lavender(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(46, 8);
  // a mound of narrow grey-green leaves
  for (let i = 0; i < 40; i++) { const a = -150 + r() * 120, x = X + (r() - 0.5) * 60; s += at(x, Y - 2, a + 90, `<path d="${petal(16 + r() * 10, 1.6)}" fill="${r() < 0.5 ? '#7a9a7a' : '#5e7e62'}"/>`); }
  // tall stems topped with spikes of tiny purple whorls
  for (let i = 0; i < 26; i++) {
    const t = (i + 0.5) / 26, base = X + (t - 0.5) * 50, lean = (t - 0.5) * 70 + (r() - 0.5) * 10, h = 90 + r() * 40 - Math.abs(t - 0.5) * 50;
    const tx = base + lean, ty = Y - h;
    s += stroke(`M${f(base)} ${Y - 6}Q${f(base + lean * 0.3)} ${f(Y - h * 0.5)} ${f(tx)} ${f(ty)}`, '#6a8a5a', 1);
    for (let k = 0; k < 9; k++) {
      const u = k / 8, x = tx - lean * 0.06 * u, y = ty + u * 26, w = 2.6 - u * 0.6;
      const c = u < 0.3 ? '#b49ae8' : u < 0.7 ? '#8a6ad0' : '#6a4aa8';
      s += `<ellipse cx="${f(x - w * 0.6)}" cy="${f(y)}" rx="${f(w)}" ry="${f(w * 0.8)}" fill="${c}"/><ellipse cx="${f(x + w * 0.6)}" cy="${f(y + 0.6)}" rx="${f(w)}" ry="${f(w * 0.8)}" fill="${c}" opacity=".85"/>`;
      if (k % 3 === 0) s += `<circle cx="${f(x - w)}" cy="${f(y - 0.8)}" r=".7" fill="#ece0ff"/>`;
    }
  }
  return { defs, s };
}

export function lotus(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const wid = uid('wa'); defs.push(radial(wid, [[0, '#9ad8f0'], [0.6, '#5ab4dc'], [1, '#2f86b4']], 0.4, 0.3, 0.8));
  // a little pond with ripples
  let s = `<ellipse cx="${X}" cy="${Y - 4}" rx="76" ry="22" fill="#6b4a32"/><ellipse cx="${X}" cy="${Y - 6}" rx="72" ry="19" fill="url(#${wid})"/>`;
  s += stroke(`M${X - 50} ${Y - 2}q10 -2 20 0M${X + 20} ${Y + 2}q12 -2 24 0M${X - 10} ${Y - 16}q8 -1.5 16 0`, '#d6f2fc', 1.2, 'opacity=".7"');
  // round pads with a notch
  const pad = (x: number, y: number, rx: number, rot: number) => {
    const id = uid('lp'); defs.push(radial(id, [[0, '#8ad07a'], [0.7, '#4f9a4a'], [1, '#2f6a34']], 0.4, 0.35, 0.8));
    const ry = rx * 0.36, a = (rot * Math.PI) / 180, nx = Math.cos(a) * rx, ny = Math.sin(a) * ry;
    let o = `<ellipse cx="${f(x)}" cy="${f(y + 1.5)}" rx="${rx}" ry="${f(ry)}" fill="#1f5a3a" opacity=".35"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${rx}" ry="${f(ry)}" fill="url(#${id})"/>`;
    o += `<path d="M${f(x)} ${f(y)}L${f(x + nx - Math.sin(a) * 4)} ${f(y + ny - 1.4)}L${f(x + nx + Math.sin(a) * 4)} ${f(y + ny + 1.4)}Z" fill="#5ab4dc"/>`;
    for (let k = 0; k < 6; k++) { const b = a + 0.6 + k * 0.85; o += stroke(`M${f(x)} ${f(y)}L${f(x + Math.cos(b) * rx * 0.8)} ${f(y + Math.sin(b) * ry * 0.8)}`, '#a6e08a', 0.7, 'opacity=".45"'); }
    return o;
  };
  s += pad(X - 44, Y - 10, 20, 20) + pad(X + 44, Y - 4, 22, 160) + pad(X + 26, Y - 16, 14, 200);
  // a bud on its stem
  s += stroke(`M${X + 40} ${Y - 8}Q${X + 44} ${Y - 40} ${X + 40} ${Y - 62}`, '#4f8a4a', 2) + at(X + 40, Y - 62, 6, `<path d="M0 0C-7 -4 -6 -16 0 -22C6 -16 7 -4 0 0Z" fill="#f28ab4"/><path d="M0 0C-3 -6 -2 -14 0 -20" stroke="#fff" stroke-width="1" opacity=".5" fill="none"/>`);
  // the open flower: three rings of pointed petals, pink tips fading to white
  const cx = X - 6, cy = Y - 30, id = uid('lt'); defs.push(linear(id, [[0, '#e8538e'], [0.5, '#f7a8c8'], [1, '#fff4f8']], 0, 1));
  s += `<ellipse cx="${cx}" cy="${cy + 6}" rx="26" ry="5" fill="#1f5a7a" opacity=".3"/>`;
  [[-78, 30, 1], [-52, 34, 1], [-26, 36, 1], [26, 36, 1], [52, 34, 1], [78, 30, 1]].forEach(([a, l]) => { s += at(cx, cy, a, `<path d="${petal(l, 9, 0.7)}" fill="url(#${id})"/>`, 1); });
  [[-40, 30], [-14, 34], [14, 34], [40, 30]].forEach(([a, l]) => { s += at(cx, cy - 2, a, `<path d="${petal(l, 8.5, 0.7)}" fill="url(#${id})"/><path d="M0 -2Q-1 ${f(-l * 0.5)} 0 ${f(-l * 0.85)}" stroke="#e8538e" stroke-width=".7" opacity=".4" fill="none"/>`); });
  s += `<ellipse cx="${cx}" cy="${cy - 12}" rx="7" ry="3.4" fill="#f2c23a"/><ellipse cx="${cx}" cy="${cy - 13}" rx="5" ry="2.2" fill="#c8a02a"/>`;
  for (let i = 0; i < 5; i++) s += `<circle cx="${f(cx - 3 + i * 1.5)}" cy="${f(cy - 13 + (i % 2) * 0.8)}" r=".6" fill="#7a5a12"/>`;
  [[-12, 30], [12, 30], [0, 32]].forEach(([a, l]) => { s += at(cx, cy + 2, a, `<path d="${petal(l, 9, 0.7)}" fill="url(#${id})"/>`); });
  r();
  return { defs, s };
}

export function peony(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(50, 9);
  [[-30, -30, 28], [30, -32, 28], [0, -46, 30]].forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, LEAF_PAL, seed + i * 3, { defs, ry: 0.7, marks: 14, mark: (x, y, c, rr) => leaf(x, y, (rr() - 0.5) * 120, 6, 2.2, c, 'opacity=".85"') }); });
  // big ruffled blooms: many rounded petals, crowded into a ball
  const bloom = (x: number, y: number, k: number, c: string[]) => {
    const id = uid('pe'); defs.push(radial(id, [[0, c[3]], [0.5, c[2]], [1, c[1]]], 0.4, 0.3, 0.9));
    let o = '';
    for (let ring = 0; ring < 4; ring++) {
      const n = 9 - ring, rad = 15 - ring * 3.6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring, px = Math.cos(a) * rad * 0.55, py = Math.sin(a) * rad * 0.42 - ring * 2.6;
        o += `<ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(rad * 0.48)}" ry="${f(rad * 0.4)}" fill="${ring === 0 ? c[0] : `url(#${id})`}" stroke="${c[0]}" stroke-width=".5" transform="rotate(${f(a * 30)} ${f(px)} ${f(py)})"/>`;
      }
    }
    o += `<ellipse cx="-1" cy="-12" rx="3.4" ry="2.2" fill="${c[3]}"/>`;
    return at(x, y, 0, o, k);
  };
  const pink = ['#c2457a', '#e872a2', '#f8a8c8', '#fff0f6'], white = ['#c8a8b0', '#f0dce2', '#fff4f6', '#ffffff'];
  s += bloom(X - 28, Y - 52, 1.2, pink) + bloom(X + 30, Y - 56, 1.15, white) + bloom(X + 2, Y - 74, 1.35, pink);
  s += at(X - 44, Y - 70, -20, `<circle r="5.4" fill="#d8588a"/><path d="M-4 2Q0 6 4 2" stroke="#3f7a3a" stroke-width="2" fill="none"/>`);
  r();
  return { defs, s };
}

export function lily(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(38, 8);
  const pid = uid('li'); defs.push(linear(pid, [[0, '#ff8a3a'], [0.5, '#ffb070'], [1, '#fff2e0']], 0, 1));
  // a trumpet of six recurved petals with freckles and long stamens
  const flower = (x: number, y: number, rot: number, k: number) => {
    let o = '';
    for (let i = 0; i < 6; i++) {
      const a = i * 60 + 30, back = i === 0 || i === 5 || i === 1;
      o += at(0, 0, a, `<path d="M0 0C-7 -6 -7 -18 0 -26C2 -22 5 -20 7 -20C5 -12 4 -4 0 0Z" fill="${back ? '#e8742a' : `url(#${pid})`}"/>${back ? '' : `<circle cx="-1.6" cy="-9" r=".9" fill="#a8341a"/><circle cx="1" cy="-12" r=".8" fill="#a8341a"/><circle cx="-.6" cy="-15" r=".7" fill="#a8341a"/>`}<path d="M0 -2V-22" stroke="#fff" stroke-width=".8" opacity=".5"/>`);
    }
    for (let i = 0; i < 6; i++) { const a = -150 + i * 20; o += stroke(`M0 0Q${f(Math.cos(a * Math.PI / 180) * 8)} ${f(Math.sin(a * Math.PI / 180) * 8)} ${f(Math.cos(a * Math.PI / 180) * 16)} ${f(Math.sin(a * Math.PI / 180) * 16)}`, '#d8e8a0', 0.8) + `<ellipse cx="${f(Math.cos(a * Math.PI / 180) * 16)}" cy="${f(Math.sin(a * Math.PI / 180) * 16)}" rx="1.8" ry="1" fill="#8a3a1a"/>`; }
    return at(x, y, rot, o, k);
  };
  const stalk = (x0: number, top: number, bend: number) => {
    let o = stroke(`M${x0} ${Y}Q${f(x0 + bend)} ${f((Y + top) / 2)} ${f(x0 + bend * 0.5)} ${top}`, '#3f7a3a', 2.4);
    for (let k = 0; k < 8; k++) { const t = 0.1 + k * 0.1, y = Y + (top - Y) * t, x = x0 + bend * t * 1.2; o += stemLeaf(x, y, k % 2 ? 50 : -50, 18, 3.4); }
    return o;
  };
  s += stalk(X - 22, Y - 112, -6) + flower(X - 26, Y - 116, -20, 0.9);
  s += stalk(X + 20, Y - 100, 8) + flower(X + 24, Y - 104, 22, 0.85);
  s += stalk(X, Y - 150, 4) + flower(X + 2, Y - 154, 0, 1.05) + at(X + 10, Y - 132, 30, `<path d="M0 0C-4 -6 -3 -18 0 -22C3 -18 4 -6 0 0Z" fill="#f0a060"/>`);
  r();
  return { defs, s };
}

export function orchid(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(40, 8);
  // broad, glossy leaves at the base
  [[-60, 40], [60, 40], [-30, 46], [28, 44]].forEach(([a, l]) => { s += at(X, Y - 4, a, `<path d="${petal(l, 12, 0.75)}" fill="${Math.abs(a) > 40 ? '#2f6a3a' : '#4a9a50'}"/><path d="M0 -2V${f(-l * 0.9)}" stroke="#9ad68a" stroke-width="1" opacity=".5"/><path d="M-5 -10Q-8 ${f(-l * 0.5)} -4 ${f(-l * 0.75)}" stroke="#d6f2c8" stroke-width="1.4" fill="none" opacity=".4"/>`); });
  // an arching spike with moth-like flowers
  const P = (t: number) => t < 0.4 ? [X - 6 + t * 30, Y - 20 - t * 260] as const : [X + 6 + ((t - 0.4) / 0.6) * 84, Y - 124 + ((t - 0.4) / 0.6) ** 2 * 36] as const;
  let d = ''; for (let i = 0; i <= 20; i++) { const [x, y] = P(i / 20); d += `${i ? 'L' : 'M'}${f(x)} ${f(y)}`; }
  s += stroke(d, '#5a7a3a', 1.8);
  const wid = uid('or'); defs.push(radial(wid, [[0, '#ffffff'], [0.7, '#f4e6fa'], [1, '#d8b6ea']], 0.5, 0.4, 0.7));
  const moth = (x: number, y: number, k: number) => at(x, y, (r() - 0.5) * 20,
    `<ellipse cx="-7" cy="-4" rx="8" ry="7" fill="url(#${wid})"/><ellipse cx="7" cy="-4" rx="8" ry="7" fill="url(#${wid})"/>`
    + `<path d="M0 -4C-3 -10 -2 -16 0 -17C2 -16 3 -10 0 -4Z" fill="#f0e0f8"/><path d="M-6 2C-8 8 -3 10 0 6C3 10 8 8 6 2Z" fill="#f0e0f8"/>`
    + `<path d="M-3 0Q0 7 3 0Q0 2 -3 0Z" fill="#b0306a"/><circle cy="-2" r="1.8" fill="#ffd23a"/>`
    + `<path d="M-10 -6Q-8 -2 -5 -3M10 -6Q8 -2 5 -3" stroke="#c88ad8" stroke-width=".7" fill="none"/>`, k);
  [0.47, 0.6, 0.72, 0.84, 0.94].forEach((t, i) => { const [x, y] = P(t); s += moth(x, y + 12, 1.3 - i * 0.1); });
  const [bx, by] = P(0.99); s += `<ellipse cx="${f(bx)}" cy="${f(by + 4)}" rx="3" ry="3.6" fill="#e8d8f0"/>`;
  return { defs, s };
}

export function poppy(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(44, 8);
  // feathery grey-green leaves at the base
  for (let i = 0; i < 10; i++) s += stemLeaf(X - 30 + i * 6.6, Y - 1, -60 + i * 13, 18 + r() * 6, 4, '#6a9a6a', '#b6dab0');
  const id = uid('pp'); defs.push(radial(id, [[0, '#ff8a6a'], [0.6, '#f0301e'], [1, '#a8140c']], 0.4, 0.3, 0.8));
  const cup = (x: number, y: number, k: number, tilt: number) => at(x, y, tilt,
    `<path d="M-12 -6C-14 -18 -4 -20 0 -14C4 -20 14 -18 12 -6C10 2 -10 2 -12 -6Z" fill="#c21a10"/>`
    + `<path d="M-13 -4C-16 -14 -8 -17 -2 -10C-2 -2 -8 4 -13 -4Z" fill="url(#${id})"/><path d="M13 -4C16 -14 8 -17 2 -10C2 -2 8 4 13 -4Z" fill="url(#${id})"/>`
    + `<ellipse cy="-9" rx="5" ry="2.6" fill="#1a1414"/><ellipse cy="-9.6" rx="2.4" ry="1.2" fill="#5a6a3a"/>`
    + `<path d="M-6 -2C-8 4 8 4 6 -2C4 2 -4 2 -6 -2Z" fill="#e0281a"/><path d="M-9 -10Q-8 -14 -4 -15" stroke="#fff" stroke-width="1" fill="none" opacity=".45"/>`, k);
  // wiry, slightly hairy stems
  const stalk = (x0: number, x1: number, top: number) => {
    let o = stroke(`M${x0} ${Y}Q${f((x0 + x1) / 2 + (r() - 0.5) * 14)} ${f((Y + top) / 2)} ${x1} ${top}`, '#5a8a4a', 1.5);
    for (let k = 0; k < 5; k++) { const t = 0.2 + k * 0.15, x = x0 + (x1 - x0) * t, y = Y + (top - Y) * t; o += stroke(`M${f(x)} ${f(y)}l1.6 -1`, '#9ac08a', 0.5); }
    return o;
  };
  ([[-30, -36, -110, 1, -10], [-6, -4, -140, 1.1, 4], [22, 30, -118, 1, 14], [8, 14, -92, 0.85, 8], [-20, -26, -84, 0.8, -16]] as const).forEach(([x0, x1, top, k, tilt]) => { s += stalk(X + x0, X + x1, Y + top) + cup(X + x1, Y + top + 2, k, tilt); });
  // a nodding bud
  s += stroke(`M${X + 36} ${Y}Q${X + 44} ${Y - 60} ${X + 50} ${Y - 70}Q${X + 54} ${Y - 72} ${X + 54} ${Y - 64}`, '#5a8a4a', 1.4) + `<ellipse cx="${X + 54}" cy="${Y - 60}" rx="3.4" ry="5" fill="#6a9a5a"/>`;
  return { defs, s };
}

export function iris(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(40, 8);
  // fans of upright sword leaves
  for (let i = 0; i < 9; i++) { const a = -26 + i * 6.5 + (r() - 0.5) * 4, l = 80 + r() * 30 - Math.abs(i - 4) * 6; s += at(X - 10 + i * 2.6, Y - 1, a, `<path d="M0 0C-4 ${f(-l * 0.3)} -3 ${f(-l * 0.8)} 0 ${f(-l)}C2 ${f(-l * 0.8)} 4 ${f(-l * 0.3)} 0 0Z" fill="${i % 2 ? '#4a8a6a' : '#3a7258'}"/><path d="M-1 -2V${f(-l * 0.9)}" stroke="#9ad0b0" stroke-width=".8" opacity=".5"/>`); }
  const fid = uid('if'), sid = uid('is');
  defs.push(linear(fid, [[0, '#7a5ae0'], [0.6, '#5a3ab8'], [1, '#3a2280']], 0, 1), linear(sid, [[0, '#c8b8ff'], [1, '#8a6ae0']], 0, 1));
  // three falls hanging down with a yellow beard, three standards up
  const bloom = (x: number, y: number, k: number) => at(x, y, 0,
    `<path d="M0 0C-14 2 -22 14 -14 22C-8 26 -2 14 0 4Z" fill="url(#${fid})"/><path d="M0 0C14 2 22 14 14 22C8 26 2 14 0 4Z" fill="url(#${fid})"/>`
    + `<path d="M0 2C-6 10 -6 24 0 28C6 24 6 10 0 2Z" fill="url(#${fid})"/><path d="M0 4V20" stroke="#ffd23a" stroke-width="2.4" stroke-linecap="round"/><path d="M-2 8L0 12L2 8M-2 14L0 18L2 14" stroke="#fff" stroke-width=".6" fill="none"/>`
    + `<path d="M0 0C-9 -4 -10 -18 -2 -24C0 -14 1 -6 0 0Z" fill="url(#${sid})"/><path d="M0 0C9 -4 10 -18 2 -24C0 -14 -1 -6 0 0Z" fill="url(#${sid})"/><path d="M0 0C-4 -8 -3 -20 0 -26C3 -20 4 -8 0 0Z" fill="#b8a4ff"/>`, k);
  s += stroke(`M${X - 4} ${Y}Q${X - 8} ${Y - 70} ${X - 14} ${Y - 118}`, '#3f7a5a', 2.2) + bloom(X - 14, Y - 118, 0.95);
  s += stroke(`M${X + 6} ${Y}Q${X + 12} ${Y - 60} ${X + 22} ${Y - 96}`, '#3f7a5a', 2.2) + bloom(X + 22, Y - 96, 0.85);
  s += stroke(`M${X} ${Y}Q${X + 2} ${Y - 90} ${X + 2} ${Y - 140}`, '#3f7a5a', 2) + at(X + 2, Y - 140, 0, `<path d="M0 0C-4 -6 -3 -18 0 -22C3 -18 4 -6 0 0Z" fill="#6a4ad0"/>`);
  return { defs, s };
}

export function hibiscus(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(54, 10);
  const pal: Pal = ['#1f5a2a', '#2f7a3a', '#4fa054', '#b6e8a0'];
  const gloss = (x: number, y: number, c: string, rr: () => number) => leaf(x, y, (rr() - 0.5) * 140, 6.5, 3.4, c, 'opacity=".9"');
  [[-34, -52, 30], [34, -54, 30], [0, -80, 32], [-14, -36, 28], [18, -36, 28], [0, -58, 30]].forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 9, { defs, ry: 0.8, mark: gloss, marks: 18 }); });
  // big flowers: five wide crinkled petals, a dark eye and a long stamen column
  const bloom = (x: number, y: number, k: number, rot: number, c: string[]) => {
    const id = uid('hb'); defs.push(radial(id, [[0, c[0]], [0.3, c[1]], [1, c[2]]], 0.5, 0.5, 0.6));
    let o = '';
    for (let i = 0; i < 5; i++) o += at(0, 0, i * 72, `<path d="M0 0C-10 -4 -14 -18 -6 -21C-2 -22 2 -22 6 -21C14 -18 10 -4 0 0Z" fill="url(#${id})" stroke="${c[0]}" stroke-width=".5"/><path d="M0 -2Q-2 -10 -1 -18M0 -2Q2 -10 3 -17" stroke="${c[0]}" stroke-width=".5" opacity=".5" fill="none"/>`);
    o += `<circle r="4" fill="${c[0]}"/>` + stroke('M0 0Q4 -10 10 -18', '#ffe6a0', 1.4) + `<circle cx="10" cy="-18" r="1.6" fill="#ff5a3a"/><circle cx="8" cy="-16" r="1" fill="#ffd23a"/><circle cx="11" cy="-15" r="1" fill="#ffd23a"/>`;
    return at(x, y, rot, o, k);
  };
  const red = ['#7a0a1a', '#e0283a', '#ff7a6a'], pink = ['#a0204a', '#f05a8a', '#ffc0d4'];
  s += bloom(X - 30, Y - 60, 1, -20, red) + bloom(X + 28, Y - 70, 1.05, 30, pink) + bloom(X - 2, Y - 98, 1.1, 5, red) + bloom(X + 10, Y - 40, 0.85, 60, red);
  r();
  return { defs, s };
}
