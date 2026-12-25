// You on the rock: a small mountaineer who really climbs, by a few rules of the real world.
//   - A hand or a foot that holds the rock stays where it is while the body moves. Only one hand and the
//     opposite foot let go at a time, reach for the next hold, and then the body is pulled up to it.
//   - The body has weight: it sinks a little when it hangs on two holds, swings after each pull, and the
//     backpack follows a moment later. Elbows and knees bend the way they have to.
//   - How it goes depends on the ground (feel.ts): what the steps do, the wind, the weight.
//   - The rope is tied to the waist: near you it hangs with gravity, further down it lies on the rock.
// For every phone: only a small patch around the climber is drawn, the world is worked out in fixed small steps
// (a slow phone shows fewer pictures, never a slower climb), and when it's over nothing runs at all.
import type { Point } from './Peak';
import { WEAR, pulls, type Feel, type Wear } from './feel';

type V = { x: number; y: number };
type Limb = { hand: boolean; side: 1 | -1; at: V; from: V; to: V; turn: number };
type Bit = { x: number; y: number; vx: number; vy: number; t: number; life: number; r: number; grow: number; g: number; c: string; blown: boolean; a: number };
const STEP = 1 / 120, LINK = 3, TAIL = 30;
const ease = (x: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const TORSO = 'M-3.5,-9.2C-3.5,-11.7,3.5,-11.7,3.5,-9.2L2.7,.4C1.6,1.5,-1.6,1.5,-2.7,.4Z', PACK = 'M-3.1,-9.6C-3,-11.8,3,-11.8,3.1,-9.6L3.3,-3.4C3.2,-1.5,-3.2,-1.5,-3.3,-3.4Z';

const ORDER = [1, 3, 0, 2]; // feet first, hands on top

export class Climber {
  private g: CanvasRenderingContext2D; private len: number[] = [0];
  private s = 0; private pos: V = { x: 0, y: 0 }; private vel: V = { x: 0, y: 0 }; private turn = 0; private spin = 0; private pack = 0; private swing = 0; private look = 0;
  private limbs: Limb[] = []; private rope: { p: V; q: V; s: number }[] = []; private bits: Bit[] = []; private prints: (V & { s: number; z: number })[] = []; private air = 0; private seed = 1; private wear: Wear;
  private raf = 0; private torso = new Path2D(TORSO); private sack = new Path2D(PACK); private rich = true;
  /** colour: the rope's, at each point of the way. unit: how large the picture is shown (asking the page would hold it up). onHold: a hand, an axe or a boot lands */
  constructor(private cv: HTMLCanvasElement, private way: Point[], private sun: number, private z: number, private colour: string[], private f: Feel, private unit: number, private onHold?: () => void, private tall = 844) {
    this.wear = WEAR[f.wear];
    this.g = cv.getContext('2d')!; for (let i = 1; i < way.length; i++) this.len.push(this.len[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
  }
  get length() { return this.len.at(-1)!; }
  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  // ── the way ──
  private idx(s: number) { let i = Math.min(this.way.length - 2, Math.floor(clamp(s / this.length, 0, 1) * (this.way.length - 1))); while (i > 0 && this.len[i] > s) i--; while (i < this.way.length - 2 && this.len[i + 1] < s) i++; return i; }
  private on(s: number): V & { n: number } { if (s < 0) { const w = this.way[0]; return { x: w[0], y: w[1] - s, n: w[3] }; } const i = this.idx(s), a = this.way[i], b = this.way[i + 1], t = clamp((s - this.len[i]) / (this.len[i + 1] - this.len[i]), 0, 1); return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, n: a[3] + (b[3] - a[3]) * t }; }
/** Which way it goes: 0 is up, plus or minus a quarter turn is sideways, more is down */
  private way2(s: number) { const a = this.on(s - 7), b = this.on(s + 9); return Math.atan2(b.x - a.x, a.y - b.y); }
  private lean(s: number) { const a = this.way2(s); return (Math.abs(a) < Math.PI / 2 ? 0.42 : 0.16) * Math.sin(2 * a); }
  /** The part of the route: a wall to climb, a ledge to step along, or down on the rope */
  private part(s: number): 'up' | 'ledge' | 'down' { const a = Math.abs(this.way2(s)) * 57.3; return a < 66 ? 'up' : a < 112 ? 'ledge' : 'down'; }
  private size(s: number) { return 1.12 * this.on(s).n * this.z; }
  /** A hold, seen from where the body is at s */
  private hold(s: number, x: number, y: number, k = 0): V { const p = this.on(s), a = this.lean(s), c = Math.cos(a), i = Math.sin(a), z = this.size(s), r = Math.sin(k * 91.7 + x) * 0.6; return { x: p.x + ((x + r) * c - y * i) * z, y: p.y + ((x + r) * i + y * c) * z }; }
  /** Where a hand or foot is on you, halfway through its hold: ahead of that it reaches, after it pushes */
  private pose(l: Limb, part: 'up' | 'ledge' | 'down'): [number, number] {
    const f = this.f, w = f.wide || 1, axe = f.axes ? 2.4 : 0; if (f.gait === 'leap') return l.hand ? [4.6, -13.6] : [3.4, 7.4];
    if (f.gait === 'walk') return l.hand ? [part === 'up' ? 5.6 : 6.2, -3.6] : [part === 'up' ? 1.9 : 2.4, part === 'up' ? 8.8 : 10.2];
    if (part === 'ledge') return l.hand ? [5.4, -13.8 + axe] : [2.5, 10.6]; // face to the rock, standing on the ledge
    if (part === 'down') return l.hand ? l.side > 0 ? [0.5, -15] : [-5, -1.5] : [3, 10.2]; // one hand on the rope above, the other lets it out
    return l.hand ? [4.2 * w, -14.4 + axe] : [3.7 * w, 8.2];
  }
  private next(l: Limb, s: number, k: number, part: 'up' | 'ledge' | 'down') { const [x, y] = this.pose(l, part); return this.hold(s, part === 'down' && l.hand && this.f.gait === 'climb' ? x : l.side * x, y, k); }
  /** Where hands and feet are when you just stay there, one side higher */
  private stance(l: Limb, s: number, high: boolean) {
    const part = this.f.gait === 'leap' ? 'up' : this.part(s), h = high ? 1 : -1, up = part === 'up'; if (this.f.gait === 'walk') return this.hold(s, l.side * (l.hand ? 5.4 : up ? 1.9 : 2.4), l.hand ? -5 - h * 0.4 : 10.8 - h * (up ? 1 : 0.4));
    if (!up) { const [x, y] = this.pose(l, part); return this.hold(s, part === 'down' && l.hand ? x : l.side * x, y - h * 0.5); }
    return l.hand ? this.hold(s, l.side * 4.6, (this.f.axes ? -10.8 : -12.8) - h * 1.9) : this.hold(s, l.side * 3.3, 9.8 - h * 1.9);
  }

  // ── standing still ──
  private place(s: number) {
    const p = this.on(s); this.s = s; this.pos = { x: p.x, y: p.y }; this.vel = { x: 0, y: 0 }; this.turn = this.pack = this.lean(s); this.spin = this.swing = this.look = 0; this.bits = []; this.air = 0; this.prints = [];
    if (this.f.prints) for (let k = 7; k > 0; k--) { const q = s - 4 - k * 4.5; if (q > 0) { const h = this.hold(q, (k % 2 ? 1 : -1) * 2.7, 8); this.prints.push({ ...h, s: q, z: this.size(q) }); } }
    this.limbs = ([[true, 1], [false, -1], [true, -1], [false, 1]] as const).map(([hand, side], i) => { const l: Limb = { hand, side, at: p, from: p, to: p, turn: 0 }; l.at = l.from = l.to = this.stance(l, s, i > 1); return l; });
    this.rope = []; for (let i = Math.max(0, Math.ceil((s - TAIL) / LINK)); i * LINK < s - 1; i++) { const q = this.on(i * LINK); this.rope.push({ p: { x: q.x, y: q.y }, q: { x: q.x, y: q.y }, s: i * LINK }); }
    for (let i = 0; i < 130; i++) this.hang();
  }
  /** Where the drawn rope of the picture ends and the living one begins */
  static tail(s: number) { return Math.max(0, Math.ceil((s - TAIL) / LINK) * LINK); }
  private drop(x: number, y: number, c: string, o: Partial<Bit>) { if (this.rich) this.bits.push({ x, y, vx: 0, vy: 0, t: 0, life: 0.55, r: 0.6, grow: 0, g: 150 * (this.f.g || 1), c, blown: false, a: 0.85, ...o }); }
  private frame(a: number, b: number) { // the small patch that gets drawn
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let s = Math.max(0, a - TAIL); s <= b + 1; s += 2) { const p = this.on(Math.min(s, b)); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const m = (this.f.lamp ? 58 : this.f.gait === 'leap' ? 38 : 32) * Math.max(0.8, this.z); x0 -= m; y0 -= m; x1 += m; y1 += m; const st = this.cv.style, w = x1 - x0, h = y1 - y0, d = this.unit * Math.min(devicePixelRatio || 1, 2.5);
    st.left = `${x0 / 3.9}%`; st.top = `${y0 / this.tall * 100}%`; st.width = `${w / 3.9}%`; st.height = `${h / this.tall * 100}%`; this.cv.width = Math.ceil(w * d); this.cv.height = Math.ceil(h * d); this.g.setTransform(d, 0, 0, d, -x0 * d, -y0 * d);
  }
  rest(s: number) { this.stop(); this.frame(s, s); this.place(s); this.draw(); }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  // ── climbing ──
  climb(a: number, b: number) {
    this.stop(); this.frame(a, b); this.place(a);
    const F = this.f, { n, ms } = pulls(b - a, F), stride = (b - a) / n, all = ms / 1000, one = all / n, work = 1 - (F.rest || 0), leap = F.gait === 'leap', soft = F.ground === 'snow' || F.ground === 'ash' || F.ground === 'mars', all4 = [0, 1, 2, 3];
    let t = 0, last = 0, k = -1, part: 'up' | 'ledge' | 'down' = 'up', movers: readonly number[] = all4, landed = false, out = false, wind = 0;
    const land = (l: Limb) => { // it holds: something comes loose, and stays or falls the way it would there
      const z = this.size(this.s); if (!l.hand && F.prints) { this.prints.push({ x: l.to.x, y: l.to.y, s: this.s, z }); if (this.prints.length > 24) this.prints.shift(); }
      if (l.hand === (F.gait === 'walk') && !leap) return; const m = leap ? Math.ceil(F.bits / 4) : F.bits;
      for (let q = 0; q < m; q++) { const u = this.rnd() - 0.5, v = this.rnd(); this.drop(l.to.x + u * 2, l.to.y - (F.axes ? 3 * z : 0), F.loose, soft ? { vx: u * 16, vy: -5 - v * 9, g: 26 * (F.g || 1), life: 0.55 + v * 0.35, r: (0.6 + v * 0.5) * this.z, grow: 2.2, a: 0.6 } : { vx: u * (F.axes ? 44 : 20), vy: (F.axes ? -16 : -4) - v * 10, life: 0.5 + v * 0.3, r: (0.4 + v * 0.35) * this.z }); }
    };
    const tick = () => { // one small step of the world
      t += STEP; if (t > all) { settle(); return; } const j = Math.min(n - 1, Math.floor(t / one)), whole = t / one - j, f = Math.min(1, whole / work), base = a + stride * j, z0 = this.size(this.s);
      if (j !== k) { k = j; landed = out = false; part = leap ? 'up' : this.part(base + stride * 0.6); const right = this.way2(base) > 0; // a wall: a hand and the other foot. A ledge: one side, then the other
        movers = leap || (part === 'down' && F.gait === 'climb') ? all4 : part === 'ledge' ? (j % 2 === 0) === right ? [0, 3] : [2, 1] : j % 2 ? [2, 3] : [0, 1]; for (const i of movers) { const l = this.limbs[i]; l.from = l.at; l.to = this.next(l, Math.min(base + stride, this.length), j + 4 + i, part); } }
      const side = this.limbs[movers[0]].side;
      if (leap) { // crouch, push off, float, land softly
        const u = clamp((f - 0.2) / 0.62, 0, 1), r = clamp((f - 0.24) / 0.6, 0, 1), go = u * 0.75 + ease(u) * 0.25; this.air = Math.sin(Math.PI * u) * clamp(stride / 14, 0.7, 1);
        for (const i of all4) { const l = this.limbs[i], tuck = Math.sin(Math.PI * r); l.at = { x: l.from.x + (l.to.x - l.from.x) * r + l.side * tuck * (l.hand ? 2.6 : -0.6) * z0, y: l.from.y + (l.to.y - l.from.y) * r + tuck * (l.hand ? 1.5 : 2) * z0 }; }
        if (r >= 1 && !landed) { landed = true; for (const l of this.limbs) land(l); this.onHold?.(); }
        this.s = base + stride * go; body((ease(f / 0.16) * (f < 0.2 ? 1 : 0) + Math.sin(Math.PI * clamp((f - 0.8) / 0.2, 0, 1)) * 0.8) * 1.9 * z0, 0); return;
      }
      if (movers === all4) { // down the rope: lean back, push off with both feet, a small hop, and again
        const u = clamp((f - 0.12) / 0.6, 0, 1); this.air = Math.sin(Math.PI * u) * 0.32; this.s = base + stride * ease((f - 0.1) / 0.75);
        for (const i of all4) { const l = this.limbs[i], r = ease(l.hand ? f / 0.4 : u); if (l.hand) { const q = this.next(l, this.s, 0, part); l.at = { x: l.from.x + (q.x - l.from.x) * r, y: l.from.y + (q.y - l.from.y) * r }; } else l.at = { x: l.from.x + (l.to.x - l.from.x) * r, y: l.from.y + (l.to.y - l.from.y) * r - Math.sin(Math.PI * u) * 1.6 * z0 }; l.turn = 0; }
        if (u >= 1 && !landed) { landed = true; for (const i of [1, 3]) { const l = this.limbs[i]; for (let q = 0; q < 2; q++) this.drop(l.to.x + this.rnd() * 2 - 1, l.to.y, F.loose, { vx: this.rnd() * 20 - 10, r: 0.5 * this.z }); } this.onHold?.(); }
        body(Math.sin(Math.PI * clamp((f - 0.7) / 0.3, 0, 1)) * z0, 0); return;
      }
      this.air = 0; const reach = clamp(f / 0.46, 0, 1), h = F.hit || 0, r = ease(reach) * (1 - h) + reach ** 3 * h, slide = (F.slip || 0) * ease((f - 0.5) / 0.32) * z0; // the harder it lands, the later and faster it comes
      for (const i of movers) { const l = this.limbs[i], up = Math.sin(Math.PI * reach); l.turn = -l.side * up * 0.75; l.at = { x: l.from.x + (l.to.x - l.from.x) * r + up * 1.3 * this.z * l.side * (F.gait === 'walk' && !l.hand ? 0.3 : 1), y: l.from.y + (l.to.y - l.from.y) * r + (l.hand ? up * h * 2.2 * this.z : slide) }; }
      if (reach >= 1 && !landed) { landed = true; for (const i of movers) land(this.limbs[i]); this.vel.y += h * 16 * this.z; this.onHold?.(); }
      if (F.rest && whole > work && !out) { out = true; const c = this.lean(this.s); for (let q = 0; q < 3; q++) this.drop(this.pos.x + (14 * Math.sin(c) + side * 3.4) * z0, this.pos.y - 14.6 * z0, '#ffffff', { vx: side * (5 + q * 3), vy: -4 - q, g: 0, life: 0.75, r: 0.7 * this.z, grow: 3.4, a: 0.42 }); }
      this.s = base + stride * ease((f - 0.32) / 0.68);
      body(Math.sin(Math.PI * clamp(f / 0.5, 0, 1)) * 0.9 * z0 + slide * Math.sin(Math.PI * clamp((f - 0.45) / 0.55, 0, 1)) * 0.7 - (whole > work ? Math.sin(Math.PI * (whole - work) / (1 - work)) * 0.7 * z0 : 0), side);
    };
    const body = (sink: number, side: number) => {
      const goal = this.on(this.s), gone = clamp((t - all) / 0.6, 0, 1), W = F.wind || 0, low = F.g || 1; wind = W * (0.62 + 0.38 * Math.sin(t * 3.1) * Math.cos(t * 1.3)) * (1 - gone) * Math.min(1, t * 3);
      if (W && t < all && this.rnd() < W * 0.15) { const v = this.rnd(); this.drop(this.pos.x - (30 + 18 * v) * this.z, this.pos.y + (this.rnd() * 56 - 34) * this.z, soft || F.axes ? F.loose : '#fff6e2', { vx: 90 + 70 * v, vy: 8 * v, g: 0, life: 0.6, r: (0.5 + 0.6 * v) * this.z, grow: 0.8, blown: true, a: 0.6 }); }
      this.vel.x += ((goal.x - this.pos.x) * 260 - this.vel.x * 23) * STEP; this.vel.y += ((goal.y + sink - this.pos.y) * 260 - this.vel.y * 23) * STEP; this.pos.x += this.vel.x * STEP; this.pos.y += this.vel.y * STEP;
      const want = this.lean(this.s) + side * -0.075 - wind * 0.1; this.spin += ((want - this.turn) * 150 - this.spin * 15) * STEP; this.turn += this.spin * STEP; // leans away from the hand that reaches
      this.swing += ((this.turn - this.pack) * 210 * low - this.swing * 11) * STEP; this.pack += this.swing * STEP; this.look += (side * 0.8 - this.look) * 9 * STEP;
      while ((this.rope.at(-1)?.s ?? -LINK) + LINK < this.s - 1) { const s = (this.rope.at(-1)?.s ?? -LINK) + LINK; this.rope.push({ p: { ...this.pos }, q: { ...this.pos }, s }); }
      this.hang(wind * 95);
      for (const d of this.bits) { d.t += STEP; d.vy += d.g * STEP; d.x += (d.vx + (d.blown ? 0 : wind * 34)) * STEP; d.y += d.vy * STEP; } if (this.bits.length) this.bits = this.bits.filter(d => d.t < d.life);
    };
    const settle = () => { // there: the hands and feet find a comfortable stand, one pair after the other, and the rope comes to rest
      const e = t - all, high = n % 2 ? [0, 1] : [2, 3], low = n % 2 ? [2, 3] : [0, 1]; this.s = b; this.air = 0;
      if (k !== n) { k = n; for (const i of [0, 1, 2, 3]) { const l = this.limbs[i]; l.from = l.at; l.to = this.stance(l, b, high.includes(i)); } }
      for (const [set, at] of [[low, 0], [high, 0.3]] as const) for (const i of set) { const l = this.limbs[i], r = ease((e - at) / 0.36); l.turn = 0; l.at = { x: l.from.x + (l.to.x - l.from.x) * r, y: l.from.y + (l.to.y - l.from.y) * r }; }
      body(0, 0);
    };
    let left = 0, slow = 0; const end = all + 1.1;
    const go = (now: number) => {
      const dt = last ? (now - last) / 1000 : 1 / 60; last = now; if (dt > 0.034 && ++slow === 4) { this.rich = false; this.bits = []; } // a slow phone: only you and the rope
      left += Math.min(dt, 0.25); while (left >= STEP) { left -= STEP; tick(); }
      this.draw(); this.raf = t < end ? requestAnimationFrame(go) : 0;
    };
    this.raf = requestAnimationFrame(go);
  }
  private hang(wind = 0) { // the rope: weight, the rock that holds it, and links that can't stretch
    const R = this.rope, n = R.length; if (!n) return; const h2 = STEP * STEP, W = 70 * (this.f.g || 1);
    for (let i = 1; i < n; i++) { const o = R[i], p = o.p, back = clamp((this.s - o.s) / 26, 0, 1), k = 45 + 420 * back * back, on = this.on(o.s), vx = (p.x - o.q.x) * 0.955, vy = (p.y - o.q.y) * 0.955; o.q = { x: p.x, y: p.y }; p.x += vx + ((on.x - p.x) * k + wind * (1 - back)) * h2; p.y += vy + (W + (on.y - p.y) * k) * h2; }
    for (let c = 0; c < 4; c++) for (let i = 1; i <= n; i++) { const a = R[i - 1].p, b = i < n ? R[i].p : this.pos, max = i < n ? LINK * 1.05 : (this.s - R[n - 1].s) * 1.05 + 0.3, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d <= max || !d) continue; const e = (d - max) / d; if (i === n) { if (i > 1) { a.x += dx * e; a.y += dy * e; } } else { const w = i === 1 ? 1 : 0.5; b.x -= dx * e * w; b.y -= dy * e * w; if (i > 1) { a.x += dx * e * 0.5; a.y += dy * e * 0.5; } } }
  }

  // ── drawing ──
  private bend(a: V, b: V, l1: number, l2: number, side: number): [V, V] { // the elbow or knee between two points
    let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01; const max = (l1 + l2) * 0.995; if (d > max) { b = { x: a.x + dx / d * max, y: a.y + dy / d * max }; dx = b.x - a.x; dy = b.y - a.y; d = max; }
    const m = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)); let nx = -dy / d, ny = dx / d; const c = Math.cos(this.turn), s = Math.sin(this.turn); if ((nx * c + ny * s) * side < 0) { nx = -nx; ny = -ny; } // outwards
    return [{ x: a.x + dx / d * m + nx * h, y: a.y + dy / d * m + ny * h }, b];
  }
  private body(z: number, flat: string | null) {
    const g = this.g, w = this.wear, F = this.f, c = Math.cos(this.turn), s = Math.sin(this.turn), P = (x: number, y: number): V => ({ x: this.pos.x + (x * c - y * s) * z, y: this.pos.y + (x * s + y * c) * z });
    const line = (pts: V[], wide: number, col: string) => { g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y); g.lineWidth = wide * z; g.strokeStyle = flat || col; g.stroke(); };
    for (const i of ORDER) {
      const l = this.limbs[i], root = l.hand ? P(l.side * 2.7, -9.3) : P(l.side * 1.5, -0.4), [mid, tip] = this.bend(root, l.at, (l.hand ? 5.4 : 6.5) * z, (l.hand ? 5.6 : 6.7) * z, l.side), lit = l.side === this.sun;
      if (l.hand && F.gait === 'walk') { const a = l.turn * 0.35, q = { x: tip.x + (l.side * 1.2 * c - 11 * (s + a)) * z, y: tip.y + 11 * z * c }; line([{ x: tip.x + 1.2 * s * z, y: tip.y - 1.2 * c * z }, q], 0.85, '#39456e'); } // a pole, planted
      if (l.hand && F.axes) { const a = this.turn + l.turn, x = Math.sin(a), y = -Math.cos(a), at = (u: number, v: number): V => ({ x: tip.x + (x * u - y * v) * z, y: tip.y + (y * u + x * v) * z }); line([at(-2.6, 0), at(4.6, 0)], 1.1, '#ffb027'); line([at(4.4, -2.9 * l.side), at(5, 0), at(4.4, 1.7 * l.side)], 1.15, '#2a3558'); }
      line([root, mid, tip], (l.hand ? 2.5 : 2.9) * w.thick, l.hand ? lit ? w.lit : w.dark : lit ? w.legLit : w.leg);
      const u = { x: tip.x - mid.x, y: tip.y - mid.y }, d = Math.hypot(u.x, u.y) || 1; line(l.hand ? [tip, { x: tip.x + u.x / d * 1.1 * z, y: tip.y + u.y / d * 1.1 * z }] : [tip, { x: tip.x + (l.side * 1.3 * c) * z, y: tip.y + (l.side * 1.3 * s + 0.3) * z }], (l.hand ? 2.3 : 2.6) * (w.thick > 1 ? 1.08 : 1), l.hand ? w.glove : w.boot);
    }
    const fill = (p: Path2D, col: string) => { g.fillStyle = flat || col; g.fill(p); }, ball = (x: number, y: number, r: number, col: string) => { g.fillStyle = flat || col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, sun = this.sun, x = this.look, R = F.wear === 'space' ? 3.7 : F.wear === 'down' ? 3.15 : 2.75;
    g.save(); g.translate(this.pos.x, this.pos.y); g.rotate(this.turn); g.scale(z, z);
    fill(this.torso, w.coat); if (!flat) { g.strokeStyle = w.lit; g.lineWidth = 0.9; g.beginPath(); g.moveTo(sun * 3, -8.6); g.lineTo(sun * 2.4, -0.4); g.stroke(); g.strokeStyle = '#1f2947'; g.lineWidth = 1; g.beginPath(); g.moveTo(-2.7, 0.2); g.quadraticCurveTo(0, 1.4, 2.7, 0.2); g.stroke(); }
    if (R < 3) { g.strokeStyle = flat || '#e0a981'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -11.4); g.lineTo(x * 0.5, -12.6); g.stroke(); }
    ball(x, -14.3, R, w.hat); if (!flat) { g.strokeStyle = w.hatLit; g.lineWidth = 0.8; g.beginPath(); g.arc(x, -14.3, R - 0.75, sun > 0 ? -1.3 : -2.6, sun > 0 ? -0.3 : -1.7); g.stroke(); if (F.wear === 'space') { g.strokeStyle = '#f26a16'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x, -14.3 - R + 0.4); g.lineTo(x, -13); g.stroke(); } else { g.strokeStyle = '#1b2340'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(x - R + 0.2, -14); g.quadraticCurveTo(x, -13, x + R - 0.2, -14); g.stroke(); } } // the strap of the goggles or the lamp
    g.restore();
    const top = P(0, -10.4); g.save(); g.translate(top.x, top.y); g.rotate(this.pack); g.scale(z, z); g.translate(0, 10.4); // the backpack hangs from the shoulders
    fill(this.sack, w.pack); if (!flat) { g.strokeStyle = w.packLit; g.lineWidth = 0.9; g.beginPath(); g.moveTo(sun * 2.5, -9.4); g.lineTo(sun * 2.7, -3.4); g.stroke(); g.strokeStyle = w.packDark; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-3, -7.3); g.quadraticCurveTo(0, -6.3, 3, -7.3); g.stroke(); if (F.oxygen) { g.strokeStyle = '#e8f0fb'; g.lineWidth = 2; g.beginPath(); g.moveTo(-sun * 1.2, -9); g.lineTo(-sun * 1.2, -4.2); g.stroke(); } if (F.wear === 'space') ball(sun * -1.4, -4.4, 0.6, '#f26a16'); } g.restore();
  }
  private draw() {
    const g = this.g, air = this.air, z = this.size(this.s) * (1 + air * 0.13), R = this.rope, u = this.cv.width, dark = '#141c3c'; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, u, this.cv.height); g.restore(); g.lineCap = g.lineJoin = 'round';
    const lead = R.length && R[0].s > 0 ? this.on(R[0].s - LINK) : null, pts = [...R.map(o => o.p), this.pos], w = 3.5 * this.z * this.on(this.s).n;
    // everything's shadow, as one soft shape on the rock
    g.save(); g.translate(-this.sun * 1.5 * this.z, 1.7 * this.z); g.beginPath(); pts.slice(1).forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.lineWidth = w * 1.15; g.strokeStyle = dark; g.stroke(); g.translate(-this.sun * (1.2 + air * 9) * this.z, (0.5 + air * 11) * this.z); this.body(z, dark); g.restore();
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(0, 0, u, this.cv.height); g.restore();
    if (this.f.lamp) { const a = this.turn, x = this.pos.x + 22 * Math.sin(a) * z, y = this.pos.y - 22 * Math.cos(a) * z, l = g.createRadialGradient(x, y, 0, x, y, 21 * z); l.addColorStop(0, 'rgba(255,240,205,.5)'); l.addColorStop(0.45, 'rgba(255,232,190,.2)'); l.addColorStop(1, 'rgba(255,232,190,0)'); g.fillStyle = l; g.beginPath(); g.arc(x, y, 21 * z, 0, 7); g.fill(); }
    for (const p of this.prints) { const a = 0.4 * (1 - (this.s - p.s) / 38); if (a <= 0) continue; g.globalAlpha = Math.min(0.4, a); g.fillStyle = this.f.prints!; g.beginPath(); g.ellipse(p.x, p.y, 1.25 * p.z, 1.7 * p.z, 0, 0, 7); g.fill(); } g.globalAlpha = 1;
    if (lead) { g.beginPath(); g.moveTo(lead.x, lead.y); g.lineTo(pts[0].x, pts[0].y); g.lineWidth = w; g.strokeStyle = this.colour[this.idx(R[0].s - LINK)]; g.stroke(); }
    for (let i = 1; i < pts.length; i++) { g.beginPath(); g.moveTo(pts[i - 1].x, pts[i - 1].y); g.lineTo(pts[i].x, pts[i].y); g.lineWidth = w; g.strokeStyle = this.colour[this.idx(R[i - 1].s)]; g.stroke(); }
    const specks = (blown: boolean) => { for (const d of this.bits) { if (d.blown !== blown) continue; const u = d.t / d.life; { g.globalAlpha = d.a * (d.blown ? Math.sin(Math.PI * u) : 1 - u); g.fillStyle = d.c; g.beginPath(); g.arc(d.x, d.y, d.r + d.grow * u * this.z, 0, 7); g.fill(); } } g.globalAlpha = 1; };
    specks(true); this.body(z, null);
    specks(false);
  }
}
