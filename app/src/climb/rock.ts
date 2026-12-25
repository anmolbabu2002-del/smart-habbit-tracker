// You on the rock: a small mountaineer who really climbs, by a few rules of the real world.
//   - A hand or a foot that holds the rock stays where it is while the body moves. Only one hand and the
//     opposite foot let go at a time, reach for the next hold, and then the body is pulled up to it.
//   - The body has weight: it sinks a little when it hangs on two holds, swings after each pull, and the
//     backpack follows a moment later. Elbows and knees bend the way they have to.
//   - The rope is tied to the waist: near you it hangs with gravity, further down it lies on the rock.
// For every phone: only a small patch around the climber is drawn, the world is worked out in fixed small steps
// (a slow phone shows fewer pictures, never a slower climb), and when it's over nothing runs at all.
import type { Point } from './Peak';

type V = { x: number; y: number };
type Limb = { hand: boolean; side: 1 | -1; at: V; from: V; to: V };
const STEP = 1 / 120, LINK = 3, TAIL = 30, STRIDE = 4.5;
const ease = (x: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const TORSO = 'M-3.5,-9.2C-3.5,-11.7,3.5,-11.7,3.5,-9.2L2.7,.4C1.6,1.5,-1.6,1.5,-2.7,.4Z', PACK = 'M-3.1,-9.6C-3,-11.8,3,-11.8,3.1,-9.6L3.3,-3.4C3.2,-1.5,-3.2,-1.5,-3.3,-3.4Z';

export class Climber {
  private g: CanvasRenderingContext2D; private len: number[] = [0];
  private s = 0; private pos: V = { x: 0, y: 0 }; private vel: V = { x: 0, y: 0 }; private turn = 0; private spin = 0; private pack = 0; private swing = 0; private look = 0;
  private limbs: Limb[] = []; private rope: { p: V; q: V; s: number }[] = []; private bits: { x: number; y: number; vx: number; vy: number; t: number; r: number }[] = [];
  private raf = 0; private torso = new Path2D(TORSO); private sack = new Path2D(PACK); private dust = true;
  /** colour: the rope's, at each point of the way */
  constructor(private cv: HTMLCanvasElement, private way: Point[], private sun: number, private z: number, private colour: string[]) {
    this.g = cv.getContext('2d')!; for (let i = 1; i < way.length; i++) this.len.push(this.len[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
  }
  get length() { return this.len.at(-1)!; }
  /** How long climbing from one height to another takes: a pull is a pull, near or far */
  static ms(units: number) { return clamp(Math.round(units / 5) * 400, 1700, 3800); }

  // ── the way ──
  private idx(s: number) { let i = Math.min(this.way.length - 2, Math.floor(clamp(s / this.length, 0, 1) * (this.way.length - 1))); while (i > 0 && this.len[i] > s) i--; while (i < this.way.length - 2 && this.len[i + 1] < s) i++; return i; }
  private on(s: number): V & { n: number } { if (s < 0) { const w = this.way[0]; return { x: w[0], y: w[1] - s, n: w[3] }; } const i = this.idx(s), a = this.way[i], b = this.way[i + 1], t = clamp((s - this.len[i]) / (this.len[i + 1] - this.len[i]), 0, 1); return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, n: a[3] + (b[3] - a[3]) * t }; }
  private lean(s: number) { const a = this.on(s - 10), b = this.on(s + 16); return clamp(Math.atan2(b.x - a.x, a.y - b.y) * 0.55, -0.46, 0.46); }
  private size(s: number) { return 1.12 * this.on(s).n * this.z; }
  /** A hold, seen from where the body is at s */
  private hold(s: number, x: number, y: number, k = 0): V { const p = this.on(s), a = this.lean(s), c = Math.cos(a), i = Math.sin(a), z = this.size(s), r = Math.sin(k * 91.7 + x) * 0.6; return { x: p.x + ((x + r) * c - y * i) * z, y: p.y + ((x + r) * i + y * c) * z }; }
  private next(l: Limb, s: number, k: number) { return l.hand ? this.hold(s, l.side * 4.2, -18.8, k) : this.hold(s, l.side * 3.7, 3.8, k); }

  /** Where hands and feet are when you just hang there, one side higher */
  private stance(l: Limb, s: number, high: boolean) { const y = STRIDE * (high ? 0.9 : 1.75); return l.hand ? this.hold(s, l.side * 4.6, -18.8 + y) : this.hold(s, l.side * 3.3, 3.8 + y); }

  // ── standing still ──
  private place(s: number) {
    const p = this.on(s); this.s = s; this.pos = { x: p.x, y: p.y }; this.vel = { x: 0, y: 0 }; this.turn = this.pack = this.lean(s); this.spin = this.swing = this.look = 0; this.bits = [];
    this.limbs = ([[true, 1], [false, -1], [true, -1], [false, 1]] as const).map(([hand, side], i) => { const l: Limb = { hand, side, at: p, from: p, to: p }; l.at = l.from = l.to = this.stance(l, s, i > 1); return l; });
    this.rope = []; for (let i = Math.max(0, Math.ceil((s - TAIL) / LINK)); i * LINK < s - 1; i++) { const q = this.on(i * LINK); this.rope.push({ p: { x: q.x, y: q.y }, q: { x: q.x, y: q.y }, s: i * LINK }); }
    for (let i = 0; i < 130; i++) this.hang();
  }
  /** Where the drawn rope of the picture ends and the living one begins */
  static tail(s: number) { return Math.max(0, Math.ceil((s - TAIL) / LINK) * LINK); }
  private frame(a: number, b: number) { // the small patch that gets drawn
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let s = Math.max(0, a - TAIL); s <= b + 1; s += 2) { const p = this.on(Math.min(s, b)); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const m = 30 * Math.max(0.8, this.z); x0 -= m; y0 -= m; x1 += m; y1 += m; const st = this.cv.style, w = x1 - x0, h = y1 - y0, unit = (this.cv.parentElement!.clientWidth || 390) / 390, d = unit * Math.min(devicePixelRatio || 1, 2.5);
    st.left = `${x0 / 3.9}%`; st.top = `${y0 / 8.44}%`; st.width = `${w / 3.9}%`; st.height = `${h / 8.44}%`; this.cv.width = Math.ceil(w * d); this.cv.height = Math.ceil(h * d); this.g.setTransform(d, 0, 0, d, -x0 * d, -y0 * d);
  }
  rest(s: number) { this.stop(); this.frame(s, s); this.place(s); this.draw(); }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  // ── climbing ──
  climb(a: number, b: number, ms: number) {
    this.stop(); this.frame(a, b); this.place(a);
    const far = b - a, n = Math.max(2, Math.round(ms / 400)), stride = far / n, all = ms / 1000, one = all / n; let t = 0, last = 0, seen = 0, k = -1;
    const tick = () => { // one small step of the world
      t += STEP; if (t > all) { settle(); return; } const j = Math.min(n - 1, Math.floor(t / one)), f = t / one - j, base = a + stride * j, movers = j % 2 ? [2, 3] : [0, 1];
      if (j !== k) { k = j; for (const i of movers) { const l = this.limbs[i]; l.from = l.at; l.to = this.next(l, base, j + 4 + i); } }
      const reach = clamp(f / 0.46, 0, 1), r = ease(reach);
      for (const i of movers) { const l = this.limbs[i], was = reach < 1, lift = Math.sin(Math.PI * r) * 1.3 * this.z * l.side; l.at = { x: l.from.x + (l.to.x - l.from.x) * r + lift, y: l.from.y + (l.to.y - l.from.y) * r }; if (!was && seen !== j * 4 + i + 1 && f < 0.6) { if (this.dust && l.hand) for (let q = 0; q < 3; q++) this.bits.push({ x: l.to.x, y: l.to.y, vx: (Math.sin(j * 7 + q * 2.4)) * 9, vy: -4 - q * 3, t: 0, r: 0.45 + q * 0.16 }); if (l.hand) seen = j * 4 + i + 1; } }
      this.s = a + stride * (j + ease((f - 0.32) / 0.68));
      const z = this.size(this.s), sink = Math.sin(Math.PI * clamp(f / 0.5, 0, 1)) * 0.9 * z, side = this.limbs[movers[0]].side; body(sink, side);
    };
    const body = (sink: number, side: number) => {
      const goal = this.on(this.s);
      this.vel.x += ((goal.x - this.pos.x) * 260 - this.vel.x * 23) * STEP; this.vel.y += ((goal.y + sink - this.pos.y) * 260 - this.vel.y * 23) * STEP; this.pos.x += this.vel.x * STEP; this.pos.y += this.vel.y * STEP;
      const want = this.lean(this.s) + side * -0.075; this.spin += ((want - this.turn) * 150 - this.spin * 15) * STEP; this.turn += this.spin * STEP; // leans away from the hand that reaches
      this.swing += ((this.turn - this.pack) * 210 - this.swing * 11) * STEP; this.pack += this.swing * STEP; this.look += (side * 0.8 - this.look) * 9 * STEP;
      while ((this.rope.at(-1)?.s ?? -LINK) + LINK < this.s - 1) { const s = (this.rope.at(-1)?.s ?? -LINK) + LINK; this.rope.push({ p: { ...this.pos }, q: { ...this.pos }, s }); }
      this.hang();
      for (const d of this.bits) { d.t += STEP; d.vy += 150 * STEP; d.x += d.vx * STEP; d.y += d.vy * STEP; } if (this.bits.length) this.bits = this.bits.filter(d => d.t < 0.55);
    };
    const settle = () => { // there: the hands and feet find a comfortable stand, one pair after the other, and the rope comes to rest
      const e = t - all, high = n % 2 ? [0, 1] : [2, 3], low = n % 2 ? [2, 3] : [0, 1]; this.s = b;
      if (k !== n) { k = n; for (const i of [0, 1, 2, 3]) { const l = this.limbs[i]; l.from = l.at; l.to = this.stance(l, b, high.includes(i)); } }
      for (const [set, at] of [[low, 0], [high, 0.3]] as const) for (const i of set) { const l = this.limbs[i], r = ease((e - at) / 0.36); l.at = { x: l.from.x + (l.to.x - l.from.x) * r, y: l.from.y + (l.to.y - l.from.y) * r }; }
      body(0, 0);
    };
    let left = 0, slow = 0; const end = all + 1.1;
    const go = (now: number) => {
      const dt = last ? (now - last) / 1000 : 1 / 60; last = now; if (dt > 0.034 && ++slow === 4) this.dust = false; // a slow phone: leave out the little stones
      left += Math.min(dt, 0.25); while (left >= STEP) { left -= STEP; tick(); }
      this.draw(); this.raf = t < end ? requestAnimationFrame(go) : 0;
    };
    this.raf = requestAnimationFrame(go);
  }
  private hang() { // the rope: weight, the rock that holds it, and links that can't stretch
    const R = this.rope, n = R.length; if (!n) return; const h2 = STEP * STEP;
    for (let i = 1; i < n; i++) { const o = R[i], p = o.p, back = clamp((this.s - o.s) / 26, 0, 1), k = 45 + 420 * back * back, on = this.on(o.s), vx = (p.x - o.q.x) * 0.955, vy = (p.y - o.q.y) * 0.955; o.q = { x: p.x, y: p.y }; p.x += vx + (on.x - p.x) * k * h2; p.y += vy + (70 + (on.y - p.y) * k) * h2; }
    for (let c = 0; c < 4; c++) for (let i = 1; i <= n; i++) { const a = R[i - 1].p, b = i < n ? R[i].p : this.pos, max = i < n ? LINK * 1.05 : (this.s - R[n - 1].s) * 1.05 + 0.3, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d <= max || !d) continue; const e = (d - max) / d; if (i === n) { if (i > 1) { a.x += dx * e; a.y += dy * e; } } else { const w = i === 1 ? 1 : 0.5; b.x -= dx * e * w; b.y -= dy * e * w; if (i > 1) { a.x += dx * e * 0.5; a.y += dy * e * 0.5; } } }
  }

  // ── drawing ──
  private bend(a: V, b: V, l1: number, l2: number, side: number): [V, V] { // the elbow or knee between two points
    let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01; const max = (l1 + l2) * 0.995; if (d > max) { b = { x: a.x + dx / d * max, y: a.y + dy / d * max }; dx = b.x - a.x; dy = b.y - a.y; d = max; }
    const m = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)); let nx = -dy / d, ny = dx / d; const c = Math.cos(this.turn), s = Math.sin(this.turn); if ((nx * c + ny * s) * side < 0) { nx = -nx; ny = -ny; } // outwards
    return [{ x: a.x + dx / d * m + nx * h, y: a.y + dy / d * m + ny * h }, b];
  }
  private body(z: number, flat: string | null) {
    const g = this.g, c = Math.cos(this.turn), s = Math.sin(this.turn), P = (x: number, y: number): V => ({ x: this.pos.x + (x * c - y * s) * z, y: this.pos.y + (x * s + y * c) * z });
    const line = (pts: V[], w: number, col: string) => { g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y); g.lineWidth = w * z; g.strokeStyle = flat || col; g.stroke(); };
    for (const l of [...this.limbs].sort((a, b) => +a.hand - +b.hand)) {
      const root = l.hand ? P(l.side * 2.7, -9.3) : P(l.side * 1.5, -0.4), [mid, tip] = this.bend(root, l.at, (l.hand ? 5.4 : 6.5) * z, (l.hand ? 5.6 : 6.7) * z, l.side), lit = l.side === this.sun;
      line([root, mid, tip], l.hand ? 2.5 : 2.9, l.hand ? lit ? '#ff7d22' : '#dd5a0e' : lit ? '#3d4e80' : '#2c3a63');
      const u = { x: tip.x - mid.x, y: tip.y - mid.y }, d = Math.hypot(u.x, u.y) || 1; line(l.hand ? [tip, { x: tip.x + u.x / d * 1.1 * z, y: tip.y + u.y / d * 1.1 * z }] : [tip, { x: tip.x + (l.side * 1.3 * c) * z, y: tip.y + (l.side * 1.3 * s + 0.3) * z }], l.hand ? 2.3 : 2.6, l.hand ? '#263052' : '#4b2d1f');
    }
    const part = (turn: number, f: () => void) => { g.save(); g.translate(this.pos.x, this.pos.y); g.rotate(turn); g.scale(z, z); f(); g.restore(); }, fill = (p: Path2D, col: string) => { g.fillStyle = flat || col; g.fill(p); };
    part(this.turn, () => { fill(this.torso, '#f26a16'); if (!flat) { g.strokeStyle = '#ff9a4d'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(this.sun * 3, -8.6); g.lineTo(this.sun * 2.4, -0.4); g.stroke(); g.strokeStyle = '#1f2947'; g.lineWidth = 1; g.beginPath(); g.moveTo(-2.7, 0.2); g.quadraticCurveTo(0, 1.4, 2.7, 0.2); g.stroke(); }
      g.strokeStyle = flat || '#e0a981'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -11.4); g.lineTo(this.look * 0.5, -12.6); g.stroke(); g.fillStyle = flat || '#232d4d'; g.beginPath(); g.arc(this.look, -14.3, 2.75, 0, 7); g.fill(); if (!flat) { g.strokeStyle = '#4a5a8e'; g.lineWidth = 0.8; g.beginPath(); g.arc(this.look, -14.3, 2, this.sun > 0 ? -1.3 : -2.6, this.sun > 0 ? -0.3 : -1.7); g.stroke(); } });
    const top = P(0, -10.4); g.save(); g.translate(top.x, top.y); g.rotate(this.pack); g.scale(z, z); g.translate(0, 10.4); // the backpack hangs from the shoulders
    fill(this.sack, '#2b56a4'); if (!flat) { g.strokeStyle = '#4f7fd0'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(this.sun * 2.5, -9.4); g.lineTo(this.sun * 2.7, -3.4); g.stroke(); g.strokeStyle = '#1d3f7c'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-3, -7.3); g.quadraticCurveTo(0, -6.3, 3, -7.3); g.stroke(); } g.restore();
  }
  private draw() {
    const g = this.g, z = this.size(this.s), R = this.rope, u = this.cv.width, dark = '#141c3c'; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, u, this.cv.height); g.restore(); g.lineCap = g.lineJoin = 'round';
    const lead = R.length && R[0].s > 0 ? this.on(R[0].s - LINK) : null, pts = [...R.map(o => o.p), this.pos], w = 3.5 * this.z * this.on(this.s).n;
    // everything's shadow, as one soft shape on the rock
    g.save(); g.translate(-this.sun * 1.5 * this.z, 1.7 * this.z); g.beginPath(); pts.slice(1).forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.lineWidth = w * 1.15; g.strokeStyle = dark; g.stroke(); g.translate(-this.sun * 1.2 * this.z, 0.5 * this.z); this.body(z, dark); g.restore();
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(0, 0, u, this.cv.height); g.restore();
    if (lead) { g.beginPath(); g.moveTo(lead.x, lead.y); g.lineTo(pts[0].x, pts[0].y); g.lineWidth = w; g.strokeStyle = this.colour[this.idx(R[0].s - LINK)]; g.stroke(); }
    for (let i = 1; i < pts.length; i++) { g.beginPath(); g.moveTo(pts[i - 1].x, pts[i - 1].y); g.lineTo(pts[i].x, pts[i].y); g.lineWidth = w; g.strokeStyle = this.colour[this.idx(R[i - 1].s)]; g.stroke(); }
    this.body(z, null);
    for (const d of this.bits) { g.globalAlpha = 0.85 * (1 - d.t / 0.55); g.fillStyle = '#f4ede4'; g.beginPath(); g.arc(d.x, d.y, d.r * this.z, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
}
