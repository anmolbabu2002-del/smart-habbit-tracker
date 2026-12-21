// Tropical and desert plants: rainbow eucalyptus, banana, monstera, bird of paradise, dragon blood tree,
// barrel cactus, prickly pear, aloe, agave, echeveria.
import { X, Y, f, rng, uid, radial, linear, stroke, leaf, clump, branch, ground, type Pal, type Art } from './kit';

/** a leaf shape from (0,0) pointing up, `l` long and `w` wide, with a fuller or slimmer body */
const blade = (l: number, w: number, belly = 0.4) => `M0 0C${f(-w)} ${f(-l * belly)} ${f(-w * 0.7)} ${f(-l * 0.9)} 0 ${f(-l)}C${f(w * 0.7)} ${f(-l * 0.9)} ${f(w)} ${f(-l * belly)} 0 0Z`;
const at = (x: number, y: number, rot: number, body: string) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})">${body}</g>`;

export function eucalyptus(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const pal: Pal = ['#3d6a5e', '#5e9484', '#8cc0ac', '#d6f0e4'];
  let s = ground(46);
  // a tall, smooth trunk striped in green, orange, purple and blue
  const cols = ['#7fbf5a', '#f29a3a', '#9a5ab8', '#4a8fd0', '#c84a4a', '#e6d26a'];
  const w0 = 34, w1 = 18, h = 116;
  const id = uid('eu'); defs.push(linear(id, [[0, '#fff', 0.35], [0.4, '#fff', 0], [1, '#000', 0.3]]));
  s += `<path d="M${X - w0 / 2 - 3} ${Y + 1}Q${X - w0 / 2} ${Y - 6} ${X - w0 / 2} ${Y - 14}L${X - w1 / 2} ${Y - h}L${X + w1 / 2} ${Y - h}L${X + w0 / 2} ${Y - 14}Q${X + w0 / 2} ${Y - 6} ${X + w0 / 2 + 3} ${Y + 1}Z" fill="#8a9a5a"/>`;
  for (let i = 0; i < 8; i++) {
    const t = i / 8 - 0.5, c = cols[(i * 7 + Math.floor(r() * 3)) % cols.length], wb = 0.125;
    s += `<path d="M${f(X + t * w0)} ${Y}Q${f(X + (t + (r() - 0.5) * 0.1) * (w0 + w1) / 2)} ${Y - h / 2} ${f(X + t * w1)} ${Y - h}L${f(X + (t + wb) * w1)} ${Y - h}Q${f(X + (t + wb) * (w0 + w1) / 2)} ${Y - h / 2} ${f(X + (t + wb) * w0)} ${Y}Z" fill="${c}" opacity=".9"/>`;
  }
  s += `<path d="M${X - w0 / 2} ${Y}L${X - w1 / 2} ${Y - h}L${X + w1 / 2} ${Y - h}L${X + w0 / 2} ${Y}Z" fill="url(#${id})"/>`;
  s += branch(X, Y - h + 6, X - 42, Y - h - 30, 6, '#8a6a9a', -6) + branch(X, Y - h + 4, X + 44, Y - h - 34, 6, '#c87a3a', 6);
  const slim = (x: number, y: number, c: string, rr: () => number) => leaf(x, y, 160 + (rr() - 0.5) * 50, 6 + rr() * 2, 1.4, c, 'opacity=".9"');
  [[-50, -h - 30, 24], [50, -h - 34, 24], [-22, -h - 56, 28], [24, -h - 58, 28], [0, -h - 30, 26]].forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 7, { defs, ry: 0.7, mark: slim, marks: 18 }); });
  return { defs, s };
}

export function banana(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(44);
  const id = uid('bn'); defs.push(linear(id, [[0, '#b6d98a'], [0.5, '#7fae55'], [1, '#4f7d36']]));
  // a paddle leaf: wide, with a pale midrib, ribs, and a few wind tears
  const paddle = (x: number, y: number, rot: number, l: number, back: boolean) => {
    const lid = uid('bl'); defs.push(linear(lid, back ? [[0, '#3f7a2e'], [1, '#2a5a22']] : [[0, '#a6dc6a'], [0.5, '#6cb648'], [1, '#3f8a30']], 1, 0));
    let o = `<path d="M0 0C-16 ${f(-l * 0.2)} -18 ${f(-l * 0.75)} -2 ${f(-l)}L2 ${f(-l)}C18 ${f(-l * 0.75)} 16 ${f(-l * 0.2)} 0 0Z" fill="url(#${lid})"/>`;
    o += stroke(`M0 0V${f(-l * 0.98)}`, back ? '#5a8a40' : '#e6f5b8', 1.6);
    for (let k = 1; k < 10; k++) { const u = k / 10.5, yy = -l * u, w = 14 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.82) * 0.85; o += stroke(`M0 ${f(yy)}l${f(-w)} ${f(-w * 0.35)}M0 ${f(yy)}l${f(w)} ${f(-w * 0.35)}`, back ? '#2f6626' : '#4f9636', 0.6, 'opacity=".55"'); }
    return at(x, y, rot, o);
  };
  s += paddle(X - 2, Y - 82, -62, 66, true) + paddle(X + 2, Y - 86, 58, 64, true);
  // the stem: sheathed layers
  s += `<path d="M${X - 11} ${Y + 1}Q${X - 9} ${Y - 50} ${X - 5} ${Y - 92}L${X + 5} ${Y - 92}Q${X + 9} ${Y - 50} ${X + 11} ${Y + 1}Z" fill="url(#${id})"/>`;
  for (let k = 0; k < 4; k++) s += stroke(`M${X - 9 + k * 2} ${Y - 4 - k * 18}Q${X} ${Y - 10 - k * 18} ${X + 9 - k} ${Y - 26 - k * 18}`, '#3f6a2a', 0.9, 'opacity=".5"');
  // a hanging bunch of bananas and its purple bud
  s += stroke(`M${X + 4} ${Y - 88}Q${X + 22} ${Y - 92} ${X + 26} ${Y - 60}`, '#6a8a3a', 2.4);
  for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) {
    const x = X + 16 + k * 4.4 - row, y = Y - 82 + row * 8;
    s += `<path d="M${f(x)} ${f(y)}q-6 -2 -6 -9q3 5 7 6z" fill="${row % 2 ? '#d8c43a' : '#e8d84a'}" stroke="#a89a22" stroke-width=".5"/>`;
  }
  s += `<path d="M${X + 26} ${Y - 58}Q${X + 32} ${Y - 50} ${X + 26} ${Y - 40}Q${X + 20} ${Y - 50} ${X + 26} ${Y - 58}Z" fill="#7a2a5a"/><path d="M${X + 24} ${Y - 54}q1 6 1 10" stroke="#b05a8a" stroke-width="1" fill="none"/>`;
  s += paddle(X - 3, Y - 90, -32, 74, false) + paddle(X + 3, Y - 92, 26, 76, false) + paddle(X, Y - 92, -4, 60, false);
  r();
  return { defs, s };
}

export function monstera(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(54, 10);
  const HEART = 'M0 -6C-6 2 -26 -2 -29 -18C-32 -36 -15 -51 0 -56C15 -51 32 -36 29 -18C26 -2 6 2 0 -6Z';
  // one mask for every leaf: the heart, with slits from the edge and holes near the rib
  const mid = uid('mm');
  let cut = '';
  ([[-14, 10, -2], [-26, 8, 3], [-38, 6, 6], [-47, 4, 4]] as const).forEach(([yy, drop, inner], k) => {
    cut += `<path d="M-34 ${yy - drop}Q-18 ${yy - drop * 0.4} ${-9 + inner * 0.3} ${yy}M34 ${yy - drop - 1}Q18 ${yy - drop * 0.4} ${9 - inner * 0.3} ${yy}" stroke="#000" stroke-width="${2.8 - k * 0.3}" stroke-linecap="round" fill="none"/>`;
    if (k < 3) cut += `<ellipse cx="-6" cy="${yy - 6}" rx="1.5" ry="2.8" fill="#000"/><ellipse cx="6.5" cy="${yy - 5}" rx="1.4" ry="2.4" fill="#000"/>`;
  });
  defs.push(`<mask id="${mid}" maskUnits="userSpaceOnUse" x="-40" y="-62" width="80" height="70"><path d="${HEART}" fill="#fff"/>${cut}</mask>`);
  const big = (x: number, y: number, rot: number, k: number, back: boolean) => {
    const gid = uid('mg'); defs.push(linear(gid, back ? [[0, '#2a6a3e'], [1, '#174a2a']] : [[0, '#6cc46e'], [0.5, '#3e9a50'], [1, '#22703a']], 1, 1));
    const stem = stroke(`M0 ${f(46 / k)}Q-3 20 0 -4`, back ? '#2a6e3e' : '#4f9a50', 2.4 / k);
    const leafBody = `<g mask="url(#${mid})"><path d="${HEART}" fill="url(#${gid})"/><path d="M0 -6Q1 -30 0 -54" stroke="${back ? '#3f8a50' : '#bfeaa8'}" stroke-width="1.3" fill="none" opacity=".75"/>`
      + (back ? '' : `<path d="M-14 -40Q-20 -30 -22 -20" stroke="#a6e29a" stroke-width="2" fill="none" opacity=".35" stroke-linecap="round"/>`) + '</g>';
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(k)})">${stem}${leafBody}</g>`;
  };
  s += big(X - 34, Y - 70, -48, 1.05, true) + big(X + 36, Y - 72, 50, 1.05, true) + big(X + 6, Y - 104, 8, 1.0, true);
  s += big(X - 22, Y - 48, -26, 1.2, false) + big(X + 26, Y - 52, 30, 1.2, false) + big(X - 2, Y - 74, -6, 1.25, false);
  // a young leaf still rolled up
  s += `<path d="M${X + 10} ${Y}Q${X + 14} ${Y - 30} ${X + 8} ${Y - 50}Q${X + 4} ${Y - 30} ${X + 5} ${Y}Z" fill="#9edc7a"/>`;
  r();
  return { defs, s };
}

export function paradise(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(40, 8);
  // tall stalks with paddle leaves, back ones darker
  const stalkLeaf = (dx: number, h: number, rot: number, back: boolean) => {
    const x = X + dx, top = Y - h, c = back ? '#2f6a3c' : '#4a9a58';
    return stroke(`M${x} ${Y}Q${f(x + rot * 0.2)} ${f(Y - h / 2)} ${f(x + rot * 0.5)} ${f(top)}`, back ? '#356e40' : '#5aa564', 2.2)
      + at(x + rot * 0.5, top, rot, `<path d="${blade(46, 11, 0.45)}" fill="${c}"/><path d="M0 -2V-44" stroke="${back ? '#4f8a58' : '#c4ecb8'}" stroke-width="1" opacity=".7"/>`);
  };
  [[-18, 84, -26, true], [16, 90, 22, true], [-6, 110, -6, true]].forEach(([dx, h, rot, b]) => { s += stalkLeaf(dx as number, h as number, rot as number, b as boolean); });
  // the bird flowers: a green-purple beak, orange crest, blue tongue
  const bird = (x: number, y: number, flip: number) => at(x, y, 0, `<g transform="scale(${flip} 1)">`
    + `<path d="M-2 2Q-20 -2 -30 -10Q-14 -4 4 -4Z" fill="#3f6a4a"/><path d="M-2 0Q-16 -2 -28 -9" stroke="#9a4a8a" stroke-width="1.6" fill="none"/>`
    + `<path d="M-6 -4Q-12 -26 -4 -32Q-4 -18 0 -6Z" fill="#ff8a1f"/><path d="M-2 -4Q-4 -28 6 -34Q2 -18 2 -4Z" fill="#ffa632"/><path d="M0 -4Q6 -24 14 -26Q6 -12 4 -2Z" fill="#ff7a12"/>`
    + `<path d="M-10 -5Q-20 -14 -22 -20Q-14 -12 -8 -6Z" fill="#3a5ad8"/></g>`);
  s += stroke(`M${X - 4} ${Y}Q${X - 6} ${Y - 50} ${X - 10} ${Y - 92}`, '#4f8a50', 2.4) + bird(X - 8, Y - 92, 1);
  s += stroke(`M${X + 6} ${Y}Q${X + 8} ${Y - 40} ${X + 12} ${Y - 72}`, '#4f8a50', 2.4) + bird(X + 12, Y - 72, -1);
  [[-28, 70, -40, false], [28, 74, 38, false], [6, 96, 12, false]].forEach(([dx, h, rot, b]) => { s += stalkLeaf(dx as number, h as number, rot as number, b as boolean); });
  r();
  return { defs, s };
}

export function dragon(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const pal: Pal = ['#244a2e', '#3a6e44', '#5e9a62', '#b6e0a8'];
  let s = ground(56);
  const id = uid('dg'); defs.push(linear(id, [[0, '#c8b8a2'], [0.45, '#9c8a74'], [1, '#6a5a4a']]));
  s += `<path d="M${X - 12} ${Y + 1}Q${X - 8} ${Y - 30} ${X - 8} ${Y - 60}L${X + 8} ${Y - 60}Q${X + 8} ${Y - 30} ${X + 12} ${Y + 1}Z" fill="url(#${id})"/>`;
  // branches forking again and again into a dense umbrella
  const fork = (x: number, y: number, ang: number, len: number, w: number, d: number): string => {
    const x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len;
    let o = stroke(`M${f(x)} ${f(y)}L${f(x1)} ${f(y1)}`, '#8a7864', w);
    if (d > 0) o += fork(x1, y1, ang - 0.42, len * 0.78, w * 0.75, d - 1) + fork(x1, y1, ang + 0.42, len * 0.78, w * 0.75, d - 1);
    return o;
  };
  s += fork(X, Y - 58, -Math.PI / 2 - 0.5, 26, 7, 2) + fork(X, Y - 58, -Math.PI / 2 + 0.5, 26, 7, 2) + fork(X, Y - 60, -Math.PI / 2, 22, 6, 1);
  // the canopy: a flat-bottomed dome, with spiky leaf tufts
  const cid = uid('dc'); defs.push(radial(cid, [[0, pal[2]], [0.6, pal[1]], [1, pal[0]]], 0.4, 0.2, 0.9));
  s += `<path d="M${X - 76} ${Y - 112}Q${X - 74} ${Y - 168} ${X} ${Y - 172}Q${X + 74} ${Y - 168} ${X + 76} ${Y - 112}Q${X} ${Y - 98} ${X - 76} ${Y - 112}Z" fill="url(#${cid})"/>`;
  s += `<path d="M${X - 76} ${Y - 112}Q${X} ${Y - 98} ${X + 76} ${Y - 112}Q${X} ${Y - 106} ${X - 76} ${Y - 112}Z" fill="${pal[0]}"/>`;
  for (let i = 0; i < 46; i++) {
    const u = r() * 2 - 1, edge = 1 - u * u, x = X + u * 70, y = Y - 116 - r() * 50 * edge;
    const c = x < X - 10 && y < Y - 140 ? pal[3] : y > Y - 124 ? pal[0] : pal[2];
    s += at(x, y, (r() - 0.5) * 40, `<path d="M0 0L-4 -7L-1.4 -3L0 -9L1.4 -3L4 -7Z" fill="${c}" opacity=".85"/>`);
  }
  return { defs, s };
}

export function barrel(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(40, 8);
  const ball = (cx: number, k: number) => {
    const id = uid('br'); defs.push(radial(id, [[0, '#a8de8a'], [0.55, '#5ea85a'], [1, '#2e6a3a']], 0.35, 0.3, 0.8));
    const rx = 30 * k, ry = 26 * k, cy = Y - ry + 2;
    let o = `<ellipse cx="${cx}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#${id})"/>`;
    for (let i = -4; i <= 4; i++) {
      const u = i / 5, x0 = cx + u * rx;
      o += `<path d="M${f(cx + u * rx * 0.25)} ${f(cy - ry + 2)}Q${f(x0 + u * 6)} ${f(cy)} ${f(cx + u * rx * 0.6)} ${f(cy + ry - 2)}" stroke="${u < 0 ? '#c4f0a8' : '#1f5530'}" stroke-width="1" fill="none" opacity=".6"/>`;
      for (let k2 = 0; k2 < 5; k2++) { const t = 0.15 + k2 * 0.17, px = cx + u * rx * (0.25 + Math.sin(t * Math.PI) * 0.75), py = cy - ry + 4 + t * (ry * 2 - 8); o += `<path d="M${f(px)} ${f(py)}l-2 -2.6M${f(px)} ${f(py)}l2.4 -2M${f(px)} ${f(py)}l0 -3" stroke="#f2d25a" stroke-width=".7" opacity=".9"/>`; }
    }
    // a crown of flowers
    for (let i = 0; i < 6; i++) { const a = -Math.PI * (0.2 + i * 0.12), fx = cx + Math.cos(a) * rx * 0.35, fy = cy - ry + 2 + Math.sin(a) * 3; o += at(fx, fy, (r() - 0.5) * 30, `<path d="M0 0Q-3 -6 0 -9Q3 -6 0 0Z" fill="${i % 2 ? '#ff6a3a' : '#ffc23a'}"/><path d="M0 0Q-5 -4 -5 -7Q-1 -5 0 0Z" fill="#ff8a3a"/><path d="M0 0Q5 -4 5 -7Q1 -5 0 0Z" fill="#ffb03a"/>`); }
    return o;
  };
  s += ball(X + 26, 0.62) + ball(X - 8, 1);
  return { defs, s };
}

export function pricklypear(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(44, 8);
  // flat oval pads, each growing from the one below
  const pad = (x: number, y: number, rot: number, k: number) => {
    const id = uid('pp'); defs.push(radial(id, [[0, '#b2e08a'], [0.6, '#6eae58'], [1, '#3e7a40']], 0.35, 0.3, 0.85));
    let o = `<ellipse cx="0" cy="-20" rx="14" ry="20" fill="url(#${id})"/><ellipse cx="2" cy="-19" rx="14" ry="20" fill="none" stroke="#2e5e34" stroke-width="1" opacity=".4"/>`;
    for (let i = 0; i < 9; i++) { const ax = (r() - 0.5) * 20, ay = -6 - r() * 28; o += `<circle cx="${f(ax)}" cy="${f(ay)}" r="1" fill="#f6eebc"/><path d="M${f(ax)} ${f(ay)}l-2 -2M${f(ax)} ${f(ay)}l2 -2" stroke="#f6eebc" stroke-width=".5"/>`; }
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(k)})">${o}</g>`;
  };
  const fruit = (x: number, y: number) => `<g transform="translate(${f(x)} ${f(y)})"><path d="M0 0Q-5 -3 -4 -9Q0 -12 4 -9Q5 -3 0 0Z" fill="#c2245a"/><ellipse cx="-1.6" cy="-7" rx="1" ry="1.6" fill="#fff" opacity=".4"/></g>`;
  s += pad(X - 2, Y, -4, 1.15) + pad(X - 22, Y - 34, -38, 0.95) + pad(X + 18, Y - 38, 30, 1) + pad(X - 4, Y - 42, 4, 0.9);
  s += pad(X - 44, Y - 58, -56, 0.75) + pad(X + 34, Y - 72, 18, 0.75) + pad(X - 6, Y - 80, -10, 0.72);
  s += fruit(X + 30, Y - 88) + fruit(X + 38, Y - 84) + fruit(X - 52, Y - 76) + fruit(X - 8, Y - 112);
  s += at(X + 2, Y - 110, 10, `${[0, 60, 120, 180, 240, 300].map(a => `<ellipse cy="-4" rx="2.8" ry="4.4" fill="#ffd23a" transform="rotate(${a})"/>`).join('')}<circle r="2.2" fill="#e88a1a"/>`);
  return { defs, s };
}

export function aloe(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(42, 8);
  // a flower spike of orange tubes
  s += stroke(`M${X + 4} ${Y - 30}Q${X + 8} ${Y - 90} ${X + 6} ${Y - 150}`, '#7a8a50', 2);
  for (let i = 0; i < 16; i++) { const t = i / 15, y = Y - 108 - t * 44, x = X + 6 + Math.sin(i) * 2; s += at(x, y, (i % 2 ? 1 : -1) * (40 + t * 20), `<path d="M0 0Q-1.8 5 0 9Q1.8 5 0 0Z" fill="${t < 0.5 ? '#ff7a2a' : '#ffb24a'}"/>`); }
  // thick, toothed leaves around the heart, back to front
  const thick = (rot: number, l: number, back: boolean) => {
    const lid = uid('al'); defs.push(linear(lid, back ? [[0, '#4a7a5a'], [1, '#2e5a40']] : [[0, '#a8d8a8'], [0.5, '#6aa878'], [1, '#3e7a52']], 1, 0));
    let o = `<path d="${blade(l, 9, 0.3)}" fill="url(#${lid})"/>`;
    for (let k = 1; k < 7; k++) { const yy = -l * k / 7.4, w = 8 * (1 - k / 8); o += `<path d="M${f(-w)} ${f(yy)}l-2 -1.4l2.4 -.4ZM${f(w)} ${f(yy)}l2 -1.4l-2.4 -.4Z" fill="#e0e8b8"/>`; if (!back) o += `<ellipse cx="${f((r() - 0.5) * w)}" cy="${f(yy + 2)}" rx="1.4" ry=".7" fill="#e6f6e0" opacity=".8"/>`; }
    return at(X, Y - 4, rot, o);
  };
  [-70, 70, -46, 46, -16, 18].forEach((a, i) => { s += thick(a, 58 - Math.abs(a) * 0.12, i < 2); });
  [-58, 58, -30, 32, 2].forEach(a => { s += thick(a, 64 - Math.abs(a) * 0.2, false); });
  return { defs, s };
}

export function agave(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(56, 10);
  // stiff blue-grey blades with a dark spine at the tip and imprints of their neighbours
  const sword = (rot: number, l: number, depth: number) => {
    const lid = uid('ag'); defs.push(linear(lid, depth ? [[0, '#c6dcd8'], [0.5, '#8ab0aa'], [1, '#56807a']] : [[0, '#6a908a'], [1, '#3e6660']], 1, 0));
    let o = `<path d="M0 0C-10 ${f(-l * 0.25)} -6 ${f(-l * 0.8)} 0 ${f(-l)}C6 ${f(-l * 0.8)} 10 ${f(-l * 0.25)} 0 0Z" fill="url(#${lid})"/>`;
    o += `<path d="M0 ${f(-l)}l-1.2 -7l2.4 0Z" fill="#3a2a22"/>`;
    if (depth) o += `<path d="M-3 ${f(-l * 0.35)}Q0 ${f(-l * 0.4)} 3 ${f(-l * 0.33)}" stroke="#e6f2ee" stroke-width=".8" fill="none" opacity=".6"/>`;
    for (let k = 1; k < 6; k++) { const yy = -l * k / 6.2, w = 7.5 * Math.sin((k / 6) * Math.PI) + 1; o += `<path d="M${f(-w)} ${f(yy)}l-1.6 -1.2M${f(w)} ${f(yy)}l1.6 -1.2" stroke="#5a3a2a" stroke-width=".8"/>`; }
    return at(X, Y - 2, rot, o);
  };
  [-80, 80, -62, 62].forEach(a => { s += sword(a, 64, 0); });
  [-44, 44, -24, 26, -6].forEach((a, i) => { s += sword(a, 76 - Math.abs(a) * 0.15 - i, 1); });
  [-34, 36, 12, -14].forEach(a => { s += sword(a, 52, 1); });
  r();
  return { defs, s };
}

export function echeveria(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(54, 10);
  const lid = uid('ec'); defs.push(linear(lid, [[0, '#d8ece8'], [0.5, '#8fbdb6'], [1, '#5f9890']], 0, 1));
  const tip = uid('et'); defs.push(radial(tip, [[0, '#f4a0b8', 0.9], [1, '#f4a0b8', 0]], 0.5, 0.1, 0.5));
  // a rosette of plump pointed leaves, seen from a little above; back leaves first, the heart in the middle, front last
  const rosette = (cx: number, cy: number, k: number) => {
    const all: { x: number; y: number; rot: number; l: number; key: number }[] = [];
    ([[13, 30, 15], [11, 22, 13], [9, 14, 11], [7, 7, 9], [5, 2, 7]] as const).forEach(([n, rad, l], ri) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ri * 0.35, dy = Math.sin(a) * rad * k * 0.5;
        all.push({ x: cx + Math.cos(a) * rad * k, y: cy + dy - ri * 4.2 * k, rot: ((Math.atan2(Math.sin(a) * 0.5, Math.cos(a)) * 180) / Math.PI + 90) * (Math.sin(a) > 0 ? 1 - ri * 0.2 : 1 - ri * 0.14), l: l * k * (1 + ri * 0.06), key: dy - ri * 0.01 });
      }
    });
    all.sort((p, q) => p.key - q.key);
    return all.map(p => at(p.x, p.y, p.rot, `<path d="M0 ${f(-p.l * 0.95)}C${f(-p.l * 0.72)} ${f(-p.l * 0.45)} ${f(-p.l * 0.58)} ${f(p.l * 0.45)} 0 ${f(p.l * 0.5)}C${f(p.l * 0.58)} ${f(p.l * 0.45)} ${f(p.l * 0.72)} ${f(-p.l * 0.45)} 0 ${f(-p.l * 0.95)}Z" fill="url(#${lid})" stroke="#4f8a82" stroke-width=".7"/><ellipse cy="${f(-p.l * 0.7)}" rx="${f(p.l * 0.25)}" ry="${f(p.l * 0.28)}" fill="url(#${tip})"/><path d="M${f(-p.l * 0.2)} ${f(-p.l * 0.3)}Q0 ${f(-p.l * 0.6)} ${f(p.l * 0.05)} ${f(-p.l * 0.75)}" stroke="#fff" stroke-width=".8" fill="none" opacity=".55"/>`)).join('');
  };
  s += rosette(X + 40, Y - 8, 0.62) + rosette(X - 38, Y - 6, 0.7) + rosette(X, Y - 14, 1.15);
  r();
  return { defs, s };
}
