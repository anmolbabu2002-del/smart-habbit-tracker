// The rest: foxglove, daisy, bonsai, fern, bamboo, topiary, blueberry, holly, and two rare ones,
// the crystal tree and the starlight tree.
import { X, Y, f, rng, uid, radial, linear, stroke, leaf, clump, ground, type Pal, type Art } from './kit';

const at = (x: number, y: number, rot: number, body: string, k = 1) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})${k !== 1 ? ` scale(${f(k)})` : ''}">${body}</g>`;
const petal = (l: number, w: number, tip = 0.85) => `M0 0C${f(-w)} ${f(-l * 0.25)} ${f(-w * 0.9)} ${f(-l * tip)} 0 ${f(-l)}C${f(w * 0.9)} ${f(-l * tip)} ${f(w)} ${f(-l * 0.25)} 0 0Z`;

export function foxglove(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(40, 8);
  // a rosette of broad soft leaves
  [[-70, 30], [70, 30], [-40, 34], [40, 34], [-12, 28], [14, 28]].forEach(([a, l]) => { s += at(X, Y - 2, a, `<path d="${petal(l, 10, 0.75)}" fill="${Math.abs(a) > 50 ? '#3f7a44' : '#5a9a58'}"/><path d="M0 -2V${f(-l * 0.85)}" stroke="#b6e0a0" stroke-width=".8" opacity=".6"/>`); });
  const bid = uid('fx'); defs.push(linear(bid, [[0, '#f0a6d8'], [0.6, '#c45aa8'], [1, '#8a2a78']], 1, 0));
  // spikes of hanging bells, big at the bottom, buds at the tip; spotted throats face us
  const spike = (x0: number, h: number, lean: number) => {
    let o = stroke(`M${x0} ${Y - 6}Q${f(x0 + lean * 0.4)} ${f(Y - h * 0.5)} ${f(x0 + lean)} ${f(Y - h)}`, '#4f7a3a', 2);
    for (let k = 0; k < 10; k++) {
      const u = k / 9, y = Y - 40 - u * (h - 44), x = x0 + lean * ((Y - y) / h), side = k % 2 ? 1 : -1, sz = 1.2 - u * 0.75;
      if (u > 0.8) { o += `<ellipse cx="${f(x + side * 2)}" cy="${f(y)}" rx="${f(2.4 * sz + 0.6)}" ry="${f(3.2 * sz + 0.8)}" fill="#c87ab8"/>`; continue; }
      o += at(x + side * 6 * sz, y, side * 22, `<path d="M-5 -6Q-6 4 -7 8Q0 11 7 8Q6 4 5 -6Q0 -9 -5 -6Z" fill="url(#${bid})"/><ellipse cy="7.6" rx="6" ry="2.4" fill="#f6d2ec"/><circle cx="-2" cy="7.4" r=".8" fill="#7a1a5a"/><circle cx="1.6" cy="7" r=".7" fill="#7a1a5a"/><circle cx="0" cy="8.6" r=".6" fill="#7a1a5a"/>`, sz);
    }
    return o;
  };
  s += spike(X - 22, 120, -8) + spike(X + 20, 110, 10) + spike(X, 150, 2);
  r();
  return { defs, s };
}

export function daisy(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(50, 9);
  for (let i = 0; i < 18; i++) s += at(X - 40 + r() * 80, Y - 1, -60 + r() * 120, `<path d="${petal(12 + r() * 8, 3.2)}" fill="${r() < 0.5 ? '#4f9a4e' : '#3c8240'}"/>`);
  const did = uid('dy'); defs.push(radial(did, [[0, '#ffe680'], [0.7, '#f4b81a'], [1, '#c88a0a']], 0.4, 0.35, 0.7));
  // white daisies, some facing us and some turned (squashed into ovals)
  const bloom = (x: number, y: number, k: number, turn: number) => {
    let o = '';
    for (let i = 0; i < 16; i++) o += at(0, 0, i * 22.5, `<path d="${petal(9, 2.2, 0.9)}" fill="${i % 2 ? '#ffffff' : '#f2f4f8'}" stroke="#d6dce6" stroke-width=".4"/>`);
    o += `<circle r="3.6" fill="url(#${did})"/><circle cx="-1" cy="-1" r="1" fill="#fff6c8" opacity=".7"/>`;
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(k)} ${f(k * turn)})">${o}</g>`;
  };
  const spots: [number, number, number, number][] = [];
  for (let i = 0; i < 60 && spots.length < 13; i++) { const x = X - 52 + r() * 104, y = Y - 30 - r() * 60; if (spots.every(([a, b]) => Math.hypot(a - x, b - y) > 17)) spots.push([x, y, 0.9 + r() * 0.35, 0.55 + r() * 0.45]); }
  spots.sort((a, b) => a[1] - b[1]).forEach(([x, y, k, t]) => { s += stroke(`M${f(x + (r() - 0.5) * 10)} ${Y - 2}Q${f(x + (r() - 0.5) * 8)} ${f((y + Y) / 2)} ${f(x)} ${f(y)}`, '#4f8a3e', 1.2) + bloom(x, y, k, t); });
  return { defs, s };
}

export function bonsai(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const pal: Pal = ['#244e2c', '#3a7a40', '#62a85a', '#c0e8a0'];
  let s = ground(46, 7);
  // a glazed shallow pot
  const pid = uid('bp'); defs.push(linear(pid, [[0, '#4a7ab8'], [0.5, '#2f5a94'], [1, '#1f3e6a']], 1, 0));
  s += `<path d="M${X - 46} ${Y - 20}L${X + 46} ${Y - 20}L${X + 40} ${Y - 2}L${X - 40} ${Y - 2}Z" fill="url(#${pid})"/><rect x="${X - 48}" y="${Y - 24}" width="96" height="6" rx="2" fill="#3f6aa8"/><path d="M${X - 44} ${Y - 22}H${X + 30}" stroke="#a6c4f0" stroke-width="1" opacity=".6"/>`;
  s += `<rect x="${X - 36}" y="${Y - 3}" width="8" height="4" rx="1" fill="#1f3e6a"/><rect x="${X + 28}" y="${Y - 3}" width="8" height="4" rx="1" fill="#1f3e6a"/>`;
  s += `<ellipse cx="${X}" cy="${Y - 24}" rx="44" ry="4" fill="#5a4a32"/><ellipse cx="${X - 14}" cy="${Y - 25}" rx="12" ry="2.4" fill="#6a9a4a"/><ellipse cx="${X + 18}" cy="${Y - 25}" rx="9" ry="2" fill="#5a8a42"/>`;
  // an S-curved trunk with roots gripping the soil
  const tid = uid('bt'); defs.push(linear(tid, [[0, '#a07a5a'], [0.5, '#6e5036'], [1, '#4a3424']]));
  s += `<path d="M${X - 14} ${Y - 24}Q${X - 6} ${Y - 40} ${X - 18} ${Y - 58}Q${X - 30} ${Y - 78} ${X - 4} ${Y - 92}Q${X + 18} ${Y - 102} ${X + 10} ${Y - 118}L${X + 18} ${Y - 118}Q${X + 28} ${Y - 98} ${X + 4} ${Y - 86}Q${X - 18} ${Y - 74} ${X - 6} ${Y - 56}Q${X + 6} ${Y - 40} ${X + 6} ${Y - 24}Z" fill="url(#${tid})"/>`;
  s += stroke(`M${X - 12} ${Y - 25}q-10 1 -16 3M${X + 4} ${Y - 25}q8 1 14 3`, '#5a4030', 3);
  s += stroke(`M${X - 18} ${Y - 70}Q${X - 40} ${Y - 78} ${X - 50} ${Y - 74}M${X + 10} ${Y - 92}Q${X + 34} ${Y - 92} ${X + 46} ${Y - 98}M${X + 12} ${Y - 112}Q${X - 10} ${Y - 124} ${X - 22} ${Y - 122}`, '#5a4030', 3);
  // flat cloud pads of foliage
  [[-50, -82, 22], [46, -104, 22], [-22, -128, 20], [14, -132, 24]].forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 7, { defs, ry: 0.48, bumps: 12, amp: 0.25, marks: 14 }); });
  r();
  return { defs, s };
}

export function fern(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(54, 10);
  // a frond: an arching stem with paired leaflets shrinking to the tip
  const frond = (ang: number, len: number, back: boolean) => {
    const a = (ang * Math.PI) / 180, ex = X + Math.cos(a) * len, ey = Math.min(Y - 4, Y - 6 + Math.sin(a) * len * 0.75 + len * 0.35), cx = X + Math.cos(a) * len * 0.5, cy = Y - 6 + Math.sin(a) * len * 0.75 - 20;
    const cA = back ? '#2a5e32' : '#4f9a4a', cB = back ? '#1f4a28' : '#3a7e3c', cL = back ? '#2f6a38' : '#8ad070';
    let o = stroke(`M${X} ${Y - 6}Q${f(cx)} ${f(cy)} ${f(ex)} ${f(ey)}`, back ? '#2a5e32' : '#5a9a48', 1.4);
    for (let k = 2; k < 18; k++) {
      const u = k / 18, bx = (1 - u) ** 2 * X + 2 * (1 - u) * u * cx + u * u * ex, by = (1 - u) ** 2 * (Y - 6) + 2 * (1 - u) * u * cy + u * u * ey;
      const dx = 2 * (1 - u) * (cx - X) + 2 * u * (ex - cx), dy = 2 * (1 - u) * (cy - Y + 6) + 2 * u * (ey - cy), dir = (Math.atan2(dy, dx) * 180) / Math.PI;
      const l = 13 * Math.sin(Math.min(1, u * 1.1) * Math.PI * 0.9) + 2;
      o += at(bx, by, dir - 90 + 60, `<path d="${petal(l, 2.4)}" fill="${u < 0.5 ? cL : cA}"/>`) + at(bx, by, dir + 90 - 60, `<path d="${petal(l * 0.95, 2.3)}" fill="${cB}"/>`);
    }
    return o;
  };
  [-160, -20, -140, -40].forEach(a => { s += frond(a, 74, true); });
  [-170, -10, -125, -55, -100, -80].forEach((a, i) => { s += frond(a + (r() - 0.5) * 6, 84 - (i > 3 ? 12 : 0), false); });
  // a fiddlehead uncurling in the middle
  s += stroke(`M${X + 2} ${Y - 6}Q${X + 4} ${Y - 40} ${X + 10} ${Y - 52}`, '#8ac060', 2) + `<path d="M${X + 10} ${Y - 52}a5 5 0 1 1 -2 6a3 3 0 1 0 1 -3" stroke="#8ac060" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  return { defs, s };
}

export function bamboo(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(44, 8);
  const cid = uid('bm'); defs.push(linear(cid, [[0, '#b6e08a'], [0.45, '#6aa850'], [1, '#3a7a3a']]));
  // jointed canes, back ones paler, with sprays of narrow leaves
  const cane = (x0: number, h: number, w: number, lean: number) => {
    let o = '';
    const segs = Math.round(h / 18);
    for (let k = 0; k < segs; k++) {
      const y0 = Y - k * (h / segs), y1 = y0 - h / segs + 1.5, xa = x0 + lean * (k / segs), xb = x0 + lean * ((k + 1) / segs);
      o += `<path d="M${f(xa - w / 2)} ${f(y0)}L${f(xb - w / 2)} ${f(y1)}L${f(xb + w / 2)} ${f(y1)}L${f(xa + w / 2)} ${f(y0)}Z" fill="url(#${cid})"/>`;
      o += `<rect x="${f(xb - w / 2 - 0.8)}" y="${f(y1 - 1.6)}" width="${f(w + 1.6)}" height="2.6" rx="1.2" fill="#4f8a3a"/><path d="M${f(xb - w / 2)} ${f(y1 + 1.4)}h${f(w * 0.5)}" stroke="#e6f6c8" stroke-width=".8" opacity=".7"/>`;
      if (k > segs * 0.45 && k % 2 === 0) {
        const side = k % 4 ? 1 : -1, bx = xb + side * w / 2, tx = bx + side * 20, ty = y1 - 10;
        o += stroke(`M${f(bx)} ${f(y1)}Q${f(bx + side * 10)} ${f(y1 - 2)} ${f(tx)} ${f(ty)}`, '#5a8a3a', 1);
        for (let q = 0; q < 4; q++) o += at(tx - side * q * 4, ty + q * 2, side * (100 + q * 16), `<path d="${petal(15 + r() * 4, 2.4, 0.7)}" fill="${q % 2 ? '#4f9a44' : '#78c05c'}"/>`);
      }
    }
    return o;
  };
  s += cane(X - 30, 150, 7, -6) + cane(X + 26, 140, 7, 8);
  s += cane(X - 10, 180, 9, -2) + cane(X + 8, 166, 8.5, 4) + cane(X + 40, 110, 7, 10) + cane(X - 42, 100, 6.5, -10);
  return { defs, s };
}

export function topiary(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(40, 8);
  // clipped box balls stacked on a slim trunk
  const ball = (cx: number, cy: number, rad: number) => {
    const id = uid('tp'); defs.push(radial(id, [[0, '#8ad070'], [0.55, '#3f8a44'], [1, '#1f5a2c']], 0.36, 0.3, 0.8));
    let o = `<circle cx="${f(cx + 1.5)}" cy="${f(cy + 2)}" r="${rad}" fill="#1a4a26"/><circle cx="${cx}" cy="${cy}" r="${rad}" fill="url(#${id})"/>`;
    for (let i = 0; i < rad * 4; i++) {
      const a = r() * Math.PI * 2, q = Math.sqrt(r()) * 0.94, x = cx + Math.cos(a) * rad * q, y = cy + Math.sin(a) * rad * q;
      const lit = (x - cx) + (y - cy) < -rad * 0.3, dark = (x - cx) + (y - cy) > rad * 0.6;
      o += leaf(x, y, r() * 360, 2.6, 1.3, lit ? '#b8ec98' : dark ? '#1a4a26' : '#5aa058', 'opacity=".85"');
    }
    return o + `<ellipse cx="${f(cx - rad * 0.38)}" cy="${f(cy - rad * 0.42)}" rx="${f(rad * 0.18)}" ry="${f(rad * 0.1)}" fill="#fff" opacity=".35" transform="rotate(-35 ${f(cx - rad * 0.38)} ${f(cy - rad * 0.42)})"/>`;
  };
  const tid = uid('tt'); defs.push(linear(tid, [[0, '#a07a52'], [1, '#5a3e28']]));
  s += `<rect x="${X - 3}" y="${Y - 160}" width="6" height="160" rx="3" fill="url(#${tid})"/>`;
  s += ball(X, Y - 26, 28) + ball(X, Y - 90, 22) + ball(X, Y - 142, 16);
  s += `<path d="M${X} ${Y - 158}l-3 -6l3 -4l3 4Z" fill="#3f8a44"/>`;
  return { defs, s };
}

export function blueberry(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(52, 9);
  const pal: Pal = ['#2a5a3a', '#3f7e4c', '#6aa866', '#c4e8a8'];
  const oval = (x: number, y: number, c: string, rr: () => number) => leaf(x, y, (rr() - 0.5) * 140, 5.6, 2.6, rr() < 0.12 ? '#c8504a' : c, 'opacity=".9"');
  [[-36, -44, 28], [36, -46, 28], [0, -72, 30], [-16, -34, 26], [18, -34, 26], [0, -50, 28]].forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 11, { defs, ry: 0.78, mark: oval, marks: 18 }); });
  // clusters of dusty blue berries with a star-shaped crown
  const berry = (x: number, y: number, k: number, ripe: boolean) => {
    const id = uid('bb'); defs.push(radial(id, ripe ? [[0, '#9ab4ea'], [0.5, '#4a62b8'], [1, '#26307a']] : [[0, '#e8f4c8'], [1, '#9ac07a']], 0.35, 0.3, 0.8));
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(k)})"><circle r="4" fill="url(#${id})"/><path d="M-1.4 -3.2l1.4 .8l1.4 -.8l-.4 1.4l-1 -.2l-1 .2Z" fill="${ripe ? '#1a1e4a' : '#6a8a4a'}"/><ellipse cx="-1.4" cy="-.6" rx="1" ry="1.4" fill="#fff" opacity=".35"/></g>`;
  };
  for (let c = 0; c < 8; c++) {
    const cx = X - 50 + r() * 100, cy = Y - 34 - r() * 56;
    for (let k = 0; k < 5; k++) s += berry(cx + (r() - 0.5) * 12, cy + (r() - 0.5) * 9, 0.9 + r() * 0.3, r() > 0.15);
  }
  return { defs, s };
}

export function holly(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const pal: Pal = ['#123a22', '#1f5a32', '#3a8a4a', '#a8e0a0'];
  // spiny, glossy leaves
  const spiky = (x: number, y: number, c: string, rr: () => number) => at(x, y, (rr() - 0.5) * 160, `<path d="M0 0L-2.6 -1.6L-2 -3.4L-3.4 -5L-2 -6.4L-2.4 -8.4L0 -10L2.4 -8.4L2 -6.4L3.4 -5L2 -3.4L2.6 -1.6Z" fill="${c}"/>`, 0.9);
  let s = ground(44, 8);
  s += `<rect x="${X - 4}" y="${Y - 20}" width="8" height="20" fill="#5a3e28"/>`;
  // a full cone of a shrub
  [[0, -50, 40], [0, -88, 32], [0, -120, 24], [0, -146, 15], [-20, -40, 26], [22, -42, 26]].forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 5, { defs, ry: 0.82, mark: spiky, marks: 22, bumps: 12, amp: 0.3 }); });
  // red berries in threes
  for (let c = 0; c < 9; c++) {
    const t = r(), y = Y - 30 - t * 120, half = 40 * (1 - t * 0.8), x = X + (r() - 0.5) * 2 * half;
    for (let k = 0; k < 3; k++) { const bx = x + (k - 1) * 3.6, by = y + (k === 1 ? -2.4 : 0); s += `<circle cx="${f(bx)}" cy="${f(by)}" r="2.6" fill="#d0182a"/><circle cx="${f(bx - 0.8)}" cy="${f(by - 0.9)}" r=".8" fill="#fff" opacity=".6"/>`; }
  }
  return { defs, s };
}

export function crystal(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  let s = ground(44);
  const g1 = uid('cr'), g2 = uid('cg');
  defs.push(linear(g1, [[0, '#e8f8ff'], [0.4, '#8ad8f0'], [1, '#5a7ae0']], 1, 1), linear(g2, [[0, '#f4e8ff'], [0.5, '#b89af0'], [1, '#6a4ac8']], 1, 1));
  const glow = uid('gl'); defs.push(radial(glow, [[0, '#b8e8ff', 0.8], [1, '#c8f0ff', 0]], 0.5, 0.5, 0.5));
  s += `<ellipse cx="${X}" cy="${Y - 130}" rx="84" ry="72" fill="url(#${glow})"/>`;
  // a faceted trunk: two halves, light and shade
  s += `<path d="M${X - 13} ${Y}L${X - 6} ${Y - 96}L${X} ${Y - 104}L${X} ${Y}Z" fill="#bfeaff"/><path d="M${X} ${Y}L${X} ${Y - 104}L${X + 6} ${Y - 96}L${X + 13} ${Y}Z" fill="#6a9ae0"/>`;
  s += stroke(`M${X - 4} ${Y - 10}L${X - 2} ${Y - 60}`, '#fff', 1, 'opacity=".7"');
  // shards: long pointed prisms fanning out, each split into a lit and a shaded face
  const shard = (x: number, y: number, rot: number, l: number, w: number, g: string) => at(x, y, rot,
    `<path d="M0 0L${f(-w)} ${f(-l * 0.25)}L0 ${f(-l)}Z" fill="#fff" opacity=".9"/><path d="M0 0L${f(-w)} ${f(-l * 0.25)}L0 ${f(-l)}Z" fill="url(#${g})" opacity=".55"/><path d="M0 0L${f(w)} ${f(-l * 0.25)}L0 ${f(-l)}Z" fill="url(#${g})"/><path d="M0 0L0 ${f(-l)}" stroke="#fff" stroke-width=".6" opacity=".8"/>`);
  const parts: [number, number, number, number, number, boolean][] = [];
  for (let i = 0; i < 26; i++) { const a = -80 + (i / 25) * 160 + (r() - 0.5) * 10, d = 18 + r() * 26; parts.push([X + Math.sin((a * Math.PI) / 180) * d * 0.35, Y - 98 - Math.cos((a * Math.PI) / 180) * d * 0.3, a, 30 + r() * 34 - Math.abs(a) * 0.08, 6 + r() * 4, r() < 0.4]); }
  parts.sort((p, q) => q[3] - p[3]).forEach(([x, y, a, l, w, purple]) => { s += shard(x, y, a, l, w, purple ? g2 : g1); });
  // sparkles
  for (let i = 0; i < 8; i++) { const x = X - 60 + r() * 120, y = Y - 170 + r() * 90, k = 2 + r() * 2.4; s += `<path d="M${f(x)} ${f(y - k)}Q${f(x)} ${f(y)} ${f(x + k)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y + k)}Q${f(x)} ${f(y)} ${f(x - k)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y - k)}Z" fill="#fff"/>`; }
  return { defs, s };
}

export function starlight(seed: number): Art {
  const defs: string[] = [], r = rng(seed);
  const pal: Pal = ['#1c1f5a', '#2f3a8a', '#4f62c0', '#a8b8ff'];
  let s = ground(56);
  const glow = uid('sg'); defs.push(radial(glow, [[0, '#8aa0ff', 0.45], [1, '#8aa0ff', 0]], 0.5, 0.5, 0.5));
  s += `<ellipse cx="${X}" cy="${Y - 120}" rx="92" ry="78" fill="url(#${glow})"/>`;
  const tid = uid('st'); defs.push(linear(tid, [[0, '#8a7ab8'], [0.5, '#5a4a8a'], [1, '#3a2e5e']]));
  s += `<path d="M${X - 13} ${Y + 1}Q${X - 6} ${Y - 40} ${X - 10} ${Y - 84}L${X + 6} ${Y - 84}Q${X + 4} ${Y - 40} ${X + 13} ${Y + 1}Z" fill="url(#${tid})"/>`;
  s += stroke(`M${X - 4} ${Y - 80}Q${X - 30} ${Y - 98} ${X - 46} ${Y - 112}M${X + 2} ${Y - 82}Q${X + 28} ${Y - 100} ${X + 46} ${Y - 116}`, '#3a2e5e', 4);
  // deep blue foliage studded with tiny stars
  const star = (x: number, y: number, c: string, rr: () => number) => { const k = 1.2 + rr() * 1.6; return `<path d="M${f(x)} ${f(y - k)}Q${f(x)} ${f(y)} ${f(x + k)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y + k)}Q${f(x)} ${f(y)} ${f(x - k)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y - k)}Z" fill="${c === pal[0] ? '#8a9ae0' : '#fff6d0'}"/>`; };
  [[-50, -116, 26], [50, -120, 26], [-24, -148, 30], [26, -150, 30], [0, -170, 24], [0, -126, 30]].forEach(([dx, dy, rad], i) => { s += clump(X + dx, Y + dy, rad, pal, seed + i * 7, { defs, ry: 0.8, mark: star, marks: 12, bumps: 11 }); });
  // little glowing orbs hanging on threads
  for (let i = 0; i < 7; i++) {
    const x = X - 56 + r() * 112, y0 = Y - 108 + r() * 10, y = y0 + 10 + r() * 16, oid = uid('ob');
    defs.push(radial(oid, [[0, '#fffbe0'], [0.4, '#ffe27a'], [1, '#ffb84a', 0]], 0.5, 0.5, 0.5));
    s += stroke(`M${f(x)} ${f(y0)}V${f(y)}`, '#c8c0f0', 0.6, 'opacity=".7"') + `<circle cx="${f(x)}" cy="${f(y + 3)}" r="7" fill="url(#${oid})"/><circle cx="${f(x)}" cy="${f(y + 3)}" r="2.2" fill="#fffbe8"/>`;
  }
  return { defs, s };
}
