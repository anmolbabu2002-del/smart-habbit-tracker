// Moves Noto up the mountain. The mountain is painted once onto canvases; from then on only whole
// layers slide and small pictures move (all on the graphics chip), each layer at its own depth. That
// is where the feeling of 3D comes from: near things pass quicker than far ones, up and sideways.
import type { Look, Way } from './look';
import { bridgeOf, ladderOf, ropeOf, stonesOf, type Node, type P, type Route } from './route';
import { slice } from './draw';
import { campArt, wayUp } from './props';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';

const W = 390, SLICE = 480, PAD = 60;
export type Pose = 'stand' | 'hop' | 'pull' | 'calm' | 'run' | 'rest';
type Refs = Record<'box' | 'inner' | 'far' | 'clouds' | 'world' | 'props' | 'chips' | 'lights' | 'hero' | 'body', HTMLElement>;
export type Setup = { look: Look; route: Route; campAt: (n: Node) => [level: number, pals: number]; from: number; calm: boolean; aim?: number };

export class Climber {
  at: number; private cam = 0; private fx = 195; private vh = 600; private k = 1; private raf = 0; private dead = false; private fast = 1;
  private slices = new Map<number, HTMLCanvasElement>(); private pose_: Pose = 'stand'; private timers = new Set<() => void>(); private vel = 0;
  busy = false; private top: number; private low: number;
  constructor(private r: Refs, private s: Setup) {
    this.at = s.route.base + s.from;
    this.top = s.route.nodes[Math.min(s.route.nodes.length - 1, s.route.base + s.route.of + 2)].y; this.low = s.route.nodes[0].y;
    const n = s.route.nodes;
    r.props.innerHTML = n.map((b, i) => i ? wayUp(s.look, n[i - 1], b, i <= this.at).replace('<svg', `<svg data-i="${i}"`) : '').reverse().join('') + n.map(b => b.camp ? campArt(s.look, b, ...s.campAt(b), !!b.lit) : '').join('');
    this.ways = new Map([...r.props.querySelectorAll<SVGElement>('[data-i]')].map(e => [+e.dataset.i!, e]));
    this.lights(); this.fit(); this.place(); this.prepare();
  }
  private ways: Map<number, SVGElement>;
  private lights() {
    const n = this.s.route.nodes.filter(b => b.camp);
    this.r.lights.innerHTML = n.map(b => { const s = b.x < 195 ? -1 : 1; return `<i data-day="${b.day}" class="${b.lit ? 'on' : ''}" style="left:${b.x - s * 58}px;top:${b.y - 41}px"></i><i class="fire" data-day="${b.day}f" style="left:${b.x - s * 43}px;top:${b.y - 6}px"></i>`; }).join('');
  }

  // ── the camera ──
  fit() { const b = this.r.box; this.k = b.clientWidth / W || 1; this.vh = b.clientHeight / this.k; this.r.inner.style.transform = `scale(${this.k})`; this.r.inner.style.height = this.vh + 'px'; this.draw(); }
  private place() { const n = this.node(); this.cam = n.y; this.fx = n.x; this.r.hero.style.transform = this.tf([n.x, n.y]); this.pose(this.s.from && n.camp ? 'rest' : 'stand'); this.draw(); }
  private node(i = this.at) { return this.s.route.nodes[i]; }
  private draw() {
    const y = this.vh * (this.s.aim ?? 0.66) - this.cam, x = (195 - this.fx) * 0.13, r = this.r, t = (e: HTMLElement, dx: number, dy: number) => { e.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0)`; };
    for (const e of [r.world, r.props, r.chips, r.lights, r.hero.parentElement!]) t(e, x, y);
    t(r.far, x * 0.25, -this.cam * 0.035); t(r.clouds, x * 0.75, ((-this.cam * 0.2) % 900 + 900) % 900 - 900);
    this.paint(r.world, this.cam - this.vh * 0.72, this.cam + this.vh * 0.42);
  }
  /** Paint the slices in view, and let go of the ones far away */
  private paint(el: HTMLElement, y0: number, y1: number) {
    const a = Math.floor(y0 / SLICE), b = Math.floor(y1 / SLICE), lo = Math.min(a - 1, this.ahead), hi = Math.max(b + 1, Math.floor(this.vh * 0.4 / SLICE));
    for (const [i, c] of this.slices) if (i < lo || i > hi) { c.remove(); c.width = 0; this.slices.delete(i); }
    for (let i = b; i >= a; i--) this.one(el, i);
  }
  private one(el: HTMLElement, i: number) {
    if (this.slices.has(i)) return false;
    const c = document.createElement('canvas'), q = Math.min(2, devicePixelRatio || 1) * Math.min(1.15, this.k), w = W + PAD * 2;
    c.width = Math.round(w * q); c.height = Math.round((SLICE + 1) * q); c.style.cssText = `left:${-PAD}px;top:${i * SLICE}px;width:${w}px;height:${SLICE + 1}px`;
    const g = c.getContext('2d')!; g.scale(c.width / w, c.height / (SLICE + 1)); g.translate(PAD, -i * SLICE); slice(g, this.s.look, this.s.route.nodes, i * SLICE, (i + 1) * SLICE); this.slices.set(i, c); el.append(c); return true;
  }
  private ahead = 0;
  /** While Noto stands still, paint what today's climb will pass, a slice at a time: then nothing has to be painted on the way */
  private prepare() {
    const n = this.s.route.nodes, end = n[Math.min(n.length - 1, this.s.route.base + this.s.route.of)].y - this.vh * 0.75; this.ahead = Math.floor(end / SLICE); let i = Math.floor((this.cam - this.vh * 0.72) / SLICE) - 1;
    const go = () => { if (this.dead) return; if (this.busy) { setTimeout(go, 400); return; } while (i >= this.ahead && !this.one(this.r.world, i)) i--; if (--i >= this.ahead) setTimeout(go, 40); }; setTimeout(go, 60);
  }
  private pan(to: Node, ms: number) {
    cancelAnimationFrame(this.raf); const y0 = this.cam, x0 = this.fx, t0 = performance.now(), d = this.ms(ms);
    const go = (t: number) => { if (this.dead) return; const u = d < 2 ? 1 : Math.min(1, (t - t0) * this.fast / d), e = u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2; this.cam = y0 + (to.y - y0) * e; this.fx = x0 + (to.x - x0) * e; this.draw(); if (u < 1) this.raf = requestAnimationFrame(go); };
    this.raf = requestAnimationFrame(go);
  }
  /** Look around: a finger moves the mountain */
  drag(dy: number) { if (this.busy) return; cancelAnimationFrame(this.raf); const c = Math.max(this.top, Math.min(this.low, this.cam - dy / this.k)); this.vel = c - this.cam; this.cam = c; this.draw(); }
  fling() { const g = () => { if (this.dead || this.busy || Math.abs(this.vel) < 0.3) return; this.vel *= 0.94; this.cam = Math.max(this.top, Math.min(this.low, this.cam + this.vel)); this.draw(); this.raf = requestAnimationFrame(g); }; this.raf = requestAnimationFrame(g); }
  home() { if (!this.busy) this.pan(this.node(), 700); }
  get away() { return Math.abs(this.cam - this.node().y) > 60; }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.timers.forEach(f => f()); this.slices.forEach(c => { c.width = 0; c.remove(); }); this.slices.clear(); }
  /** A tap hurries everything along */
  hurry() { this.fast = 3.2; this.r.box.getAnimations({ subtree: true }).forEach(a => { a.playbackRate = 3.2; }); this.timers.forEach(f => f()); }

  // ── small helpers ──
  private ms(n: number) { return this.s.calm ? 1 : n; }
  private wait(n: number) { return new Promise<void>(ok => { if (this.dead) return; const t = window.setTimeout(done, this.ms(n) / this.fast), self = this; function done() { clearTimeout(t); self.timers.delete(done); ok(); } this.timers.add(done); }); }
  private tf([x, y]: P) { return `translate3d(${(x - 39).toFixed(1)}px,${(y - 78).toFixed(1)}px,0)`; }
  pose(p: Pose) { this.pose_ = p; for (const e of this.r.body.children) (e as HTMLElement).classList.toggle('on', (e as HTMLElement).dataset.p === this.pose_); }
  private async anim(el: Element | null | undefined, k: Keyframe[], ms: number, easing = 'linear', delay = 0) { if (!el) return; const a = el.animate(k, { duration: this.ms(ms), easing, delay: this.ms(delay), fill: 'forwards' }); a.playbackRate = this.fast; await a.finished.catch(() => {}); if (this.dead) await new Promise(() => {}); }
  private async move(el: HTMLElement, pts: P[], ms: number, easing = 'linear', tf = (p: P) => this.tf(p)) { const k = pts.map(p => ({ transform: tf(p) })); await this.anim(el, k, ms, easing); el.style.transform = k.at(-1)!.transform; el.getAnimations().forEach(a => a.cancel()); }
  private body(k: (string | [string, number])[], ms: number) { return this.anim(this.r.body, k.map(x => typeof x === 'string' ? { transform: x } : { transform: x[0], offset: x[1] }), ms, 'ease-out'); }
  private crouch() { return this.body(['none', 'scale(1.13,.83)'], 120); }
  private settle(ms = 400) { return this.body(['scale(1.17,.8)', ['scale(.94,1.08)', 0.4], ['scale(1.03,.98)', 0.7], 'none'], ms); }
  private async jump(a: P, b: P, h: number, ms: number, p: Pose = 'hop', flip = false) {
    this.pose(p); const top = Math.min(a[1], b[1]) - h, c = 2 * top - (a[1] + b[1]) / 2;
    void this.body(flip ? ['scale(.9,1.14)', ['rotate(90deg)', 0.3], ['rotate(270deg)', 0.72], 'rotate(360deg)'] : ['scale(.92,1.13)', [`rotate(${b[0] > a[0] ? 7 : -7}deg)`, 0.5], 'scale(.96,1.06)'], ms);
    await this.move(this.r.hero, line(u => [a[0] + (b[0] - a[0]) * u, (1 - u) ** 2 * a[1] + 2 * u * (1 - u) * c + u * u * b[1]]), ms, 'cubic-bezier(.38,.1,.6,.92)');
  }
  /** Snow, leaves or star dust flying up where he lands */
  private dust([x, y]: P, n = 5, s = 1) {
    if (this.s.calm) return; const g = document.createElement('div'); g.className = 'cl-dust'; g.style.transform = `translate(${x}px,${y - 3}px)`; const c = [this.s.look.top, '#ffffff', this.s.look.lip];
    for (let i = 0; i < n; i++) { const e = document.createElement('i'), d = i - (n - 1) / 2; e.style.background = c[i % 3]; g.append(e); e.animate([{ transform: `translate(${d * 9}px,0) scale(${s})`, opacity: 1 }, { transform: `translate(${d * 17 * s}px,${-10 - (i % 2) * 11 * s}px) scale(${0.25 * s})`, opacity: 0 }], { duration: 520, easing: 'ease-out', fill: 'forwards' }); }
    this.r.hero.parentElement!.append(g); setTimeout(() => g.remove(), 540);
  }

  // ── the climb ──
  /** Climb `n` more parts. onPart(i): one is done */
  async climb(n: number, onPart?: (left: number) => void) {
    this.busy = true; this.fast = 1;
    if (this.away) { this.pan(this.node(), 320); await this.wait(330); }
    for (let i = 0; i < n; i++) {
      const a = this.node(), b = this.node(this.at + 1); if (!b) break;
      await this.go(b.way!, a, b, this.ways.get(this.at + 1)); this.at++;
      const k = this.at - this.s.route.base; play('ground'); play('step', Math.round((k / this.s.route.of) * 7)); haptic.tap(); this.pose('rest'); void this.settle(); this.r.chips.querySelector(`[data-part="${k}"]`)?.classList.remove('soon'); this.dust([b.x, b.y]); onPart?.(n - 1 - i);
      await this.wait(i < n - 1 ? 230 : 420);
    }
    if (!this.node().camp) this.pose('stand'); this.busy = false;
  }
  private async go(way: Way, a: Node, b: Node, el?: SVGElement) {
    const A: P = [a.x, a.y], B: P = [b.x, b.y], hero = this.r.hero;
    switch (way) {
      case 'stones': {
        const S = stonesOf(a, b), G = [...(el?.querySelectorAll('.stn') || [])]; this.pan(b, 1450); let p = A;
        for (let k = 0; k < 4; k++) {
          const q = k < 3 ? S[k] : B;
          if (k < 3) { void this.anim(G[k], [{ transform: 'none' }, { transform: 'translateY(4px)', offset: 0.4 }, { transform: 'none' }], 300); void this.anim(G[k]?.querySelector('.lit'), [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0.5 }], 900); play('glowstone', k); }
          await this.wait(k ? 40 : 110); await this.jump(p, q, k < 3 ? 24 : 32, k < 3 ? 250 : 310); if (k < 3) { void this.settle(140); play('wood', k); } p = q;
        } return;
      }
      case 'rope': case 'ladder': {
        const rope = way === 'rope', r = rope ? ropeOf(a, b) : ladderOf(a, b), low = a.y - (rope ? 22 : 8), high = b.y + (rope ? 32 : 26), n = rope ? 4 : 5;
        this.pan(b, 1850); await this.crouch(); await this.jump(A, [r.x, low], 16, 260, 'pull'); play('wood');
        if (rope) void this.anim(el?.querySelector('.swing'), ['none', 'rotate(2.6deg)', 'rotate(-1.8deg)', 'rotate(.9deg)', 'none'].map(t => ({ transform: t })), 1000, 'ease-in-out');
        let y = low;
        for (let k = 0; k < n; k++) { const y2 = low + (high - low) * (k + 1) / n, d = k % 2 ? -1 : 1; void this.body([`scale(1.06,.92)`, [`scale(.93,1.1) rotate(${d * 7}deg)`, 0.55], `rotate(${d * 3}deg)`], 260); await this.move(hero, [[r.x, y], [r.x, y2]], rope ? 225 : 170, 'cubic-bezier(.3,0,.2,1)'); play('wood', k); y = y2; await this.wait(rope ? 60 : 30); }
        await this.jump([r.x, y], B, 36, 370); return;
      }
      case 'bridge': {
        const br = bridgeOf(a, b), pl = [...(el?.querySelectorAll('.pl') || [])], n = pl.length;
        pl.forEach((p, k) => { if (k < 1 || k > n - 2) return; void this.anim(p, [{ opacity: 0, transform: 'translateY(-38px) rotate(14deg)' }, { opacity: 1, transform: 'translateY(3px)', offset: 0.7 }, { opacity: 1, transform: 'none' }], 260, 'ease-in', k * 58); setTimeout(() => !this.dead && play('plank', k), this.ms(k * 58 + 170)); });
        await this.wait(620); this.pan(b, 1250); this.pose('run');
        const way = line(u => { const p: P = u < 0.18 ? [a.x + (br.A[0] - a.x) * u / 0.18, a.y] : u > 0.82 ? [br.B[0] + (b.x - br.B[0]) * (u - 0.82) / 0.18, br.B[1] + (b.y - br.B[1]) * (u - 0.82) / 0.18] : br.at((u - 0.18) / 0.64); return [p[0], p[1] - 4 - Math.abs(Math.sin(u * Math.PI * 6)) * 8]; }, 48);
        void this.body([4, -4, 4, -4, 4, -4, 0].map(d => `rotate(${d + br.s * 3}deg)`), 1100); for (let k = 1; k < 6; k++) setTimeout(() => !this.dead && play('wood', k % 2), this.ms(k * 180)); await this.move(hero, way, 1100); return;
      }
      case 'trail': {
        const run = el?.querySelector<SVGPathElement>('.run'); if (!run) { await this.jump(A, B, 40, 500); return; }
        const L = run.getTotalLength(), q = (u: number): P => { const p = run.getPointAtLength(L * u); return [p.x, p.y]; }, e = (u: number) => u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2; this.pan(b, 1450); this.pose('run'); await this.body(['none', 'scale(1.14,.84) rotate(-8deg)'], 190);
        void this.anim(run, Array.from({ length: 31 }, (_, i) => ({ strokeDashoffset: 1 - e(i / 30) })), 1300); void this.body(Array.from({ length: 17 }, (_, i) => { const u = e(i / 16), a1 = q(Math.min(1, u + 0.02)), b1 = q(Math.max(0, u - 0.02)); return `rotate(${Math.max(-20, Math.min(20, (a1[0] - b1[0]) * 1.3)).toFixed(1)}deg) scale(1.04,.97)`; }), 1300);
        for (let k = 1; k < 9; k++) setTimeout(() => { if (this.dead) return; const p = q(e(k / 9)); this.dust([p[0], p[1] + 4], 3, 0.8); if (k % 2) play('ground'); }, this.ms(k * 140)); await this.move(hero, line(q, 60, e), 1300); return;
      }
    }
  }

  // ── the evening ──
  /** The day is finished: the lantern, the fire, the animals, the lights of the days before.
   *  grow: the camp becomes this level tonight; pals: how many animals live here from tonight */
  async evening(grow: number, pals: number, was: [number, number]) {
    this.busy = true; const n = this.node(), day = n.day, camp = [...this.r.props.querySelectorAll('.camp')][this.s.route.nodes.filter(x => x.camp).indexOf(n)] as SVGElement, light = (d: string) => this.r.lights.querySelector(`[data-day="${d}"]`);
    this.r.box.dataset.eve = '1'; play('camp'); camp?.classList.add('on'); light(day)?.classList.add('on'); this.pose('rest'); await this.wait(720);
    light(day + 'f')?.classList.add('on'); await this.wait(560);
    if (grow > was[0] || pals > was[1]) {
      const hx = n.x + (n.x < 195 ? -50 : 50), house = camp?.querySelector('.house'); if (grow > was[0] && was[0] > 0) { void this.anim(house, [{ transform: 'none' }, { transform: 'scale(1.1,.7)', offset: 0.5 }, { transform: 'scale(.2)', opacity: 0 }], 360, 'ease-in'); await this.wait(330); }
      const t = document.createElement('div'); t.innerHTML = campArt(this.s.look, n, grow, pals, true); const next = t.firstElementChild!; camp?.replaceWith(next); play('grow'); haptic.success(); this.dust([hx, n.y], 7, 1.7); this.dust([hx, n.y - 26], 7, 1.5);
      if (grow > was[0]) void this.anim(next.querySelector('.house'), [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.12,1.18)', opacity: 1, offset: 0.55 }, { transform: 'scale(.97)', offset: 0.78 }, { transform: 'none', opacity: 1 }], 640, 'ease-out');
      if (pals > was[1]) { const p = next.querySelectorAll('.pal')[pals - 1]; void this.anim(p?.firstElementChild?.parentElement, [{ opacity: 0, translate: '0 -40px' }, { opacity: 1, translate: '0 0', offset: 0.6 }, { translate: '0 -7px', offset: 0.8 }, { translate: '0 0' }], 700, 'ease-out'); }
      await this.wait(760);
    }
    this.busy = false;
  }
  /** It was already evening here (opened again after the day was done) */
  night() { this.r.box.dataset.eve = this.r.box.dataset.still = '1'; const n = this.node(), i = this.s.route.nodes.filter(x => x.camp).indexOf(n); this.r.props.querySelectorAll('.camp')[i]?.classList.add('on'); this.r.lights.querySelectorAll(`[data-day="${n.day}"],[data-day="${n.day}f"]`).forEach(e => e.classList.add('on')); this.pose('rest'); }
}
const line = (fn: (u: number) => P, n = 26, e = (u: number) => u): P[] => Array.from({ length: n + 1 }, (_, i) => fn(e(i / n)));
