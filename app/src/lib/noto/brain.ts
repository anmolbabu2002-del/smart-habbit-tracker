// Noto's body and reflexes: what it is feeling, what it is doing, where it is looking, and the
// little life in between (breathing, blinking, glancing around, dozing off when left alone).
// Every frame it works out a target face and springs each number towards it, so changes are
// never sudden. Nothing here knows about the user's data.
import { EXPRESSIONS, REST, VISEMES, visemesFor, visemeAt, type ExpressionId, type Face, type Fx, type Gesture, type Viseme } from './face';
import { babble, hushVoice } from './voice';
import { stopClip, voiceMode, type Clip } from './speech';

type Keys = keyof Face;
const KEYS = Object.keys(REST) as Keys[];
const SPRING = Object.fromEntries(KEYS.map(k => {
  const stiff = k.startsWith('mouth') || k === 'teeth' ? 700 : k === 'spin' || k === 'lift' || k === 'squash' ? 420 : k.startsWith('arm') ? 260 : 320;
  return [k, [stiff, 2 * Math.sqrt(stiff) * (k === 'squash' || k === 'lift' ? 0.6 : 0.85)]];
})) as Record<Keys, [number, number]>;
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
const env = (p: number, inn = 0.15, out = 0.2) => (p < inn ? ease(p / inn) : p > 1 - out ? ease((1 - p) / out) : 1);
const TAU = Math.PI * 2;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

// How each gesture moves Noto over its run (p: 0 → 1). `add` is added to the face, `set` pulls
// a number to a value (weighted by the envelope, so it eases in and out).
type Move = { add?: Partial<Face>; set?: Partial<Face> };
const GESTURES: Record<Exclude<Gesture, 'none'>, { ms: number; at: (p: number) => Move }> = {
  jump: { ms: 760, at: p => p < 0.18 ? { add: { squash: 0.16 * ease(p / 0.18) } } // crouch
    : p < 0.78 ? { add: { lift: Math.sin(((p - 0.18) / 0.6) * Math.PI) * 30, squash: -0.12 * Math.sin(((p - 0.18) / 0.6) * Math.PI) }, set: { armL: 150, armR: 150 } }
    : { add: { squash: 0.14 * Math.sin(((p - 0.78) / 0.22) * Math.PI) } } }, // land
  nod: { ms: 700, at: p => ({ add: { gazeY: Math.sin(p * TAU * 2) * 0.5 * (1 - p), squash: Math.sin(p * TAU * 2) * 0.04 * (1 - p), tilt: 0 } }) },
  shake: { ms: 800, at: p => ({ add: { tilt: Math.sin(p * TAU * 3) * 7 * (1 - p), gazeX: Math.sin(p * TAU * 3) * 0.7 * (1 - p) } }) },
  wave: { ms: 1400, at: p => ({ set: { armR: 140 + Math.sin(p * TAU * 3.5) * 28 }, add: { tilt: Math.sin(p * TAU * 1.75) * 3 } }) },
  dance: { ms: 2200, at: p => ({ add: { tilt: Math.sin(p * TAU * 4) * 10, lift: Math.abs(Math.sin(p * TAU * 4)) * 8, squash: -Math.abs(Math.sin(p * TAU * 4)) * 0.05 }, set: { armL: 90 + Math.sin(p * TAU * 4) * 60, armR: 90 - Math.sin(p * TAU * 4) * 60 } }) },
  spin: { ms: 900, at: p => ({ set: { spin: Math.cos(p * TAU) }, add: { lift: Math.sin(p * Math.PI) * 22, squash: -Math.sin(p * Math.PI) * 0.08 } }) },
  bounce: { ms: 520, at: p => ({ add: { lift: Math.sin(p * Math.PI) * 9, squash: Math.cos(p * TAU) * 0.05 } }) },
  shiver: { ms: 420, at: p => ({ add: { tilt: Math.sin(p * TAU * 7) * 1.6 } }) },
  flex: { ms: 1100, at: p => ({ set: { armL: 150, armR: 150 }, add: { squash: -0.06 * Math.sin(p * Math.PI * 3) ** 2, lift: Math.sin(p * Math.PI) * 4 } }) },
  shrug: { ms: 900, at: p => ({ set: { armL: 75, armR: 75 }, add: { lift: Math.sin(p * Math.PI) * 5, tilt: Math.sin(p * Math.PI) * -5, browY: Math.sin(p * Math.PI) * 0.8 } }) },
  facepalm: { ms: 1500, at: () => ({ set: { armR: -95, eyeOpen: 0, eyeHappy: -1, mouthSmile: -0.3 }, add: { tilt: 6, gazeY: 0.6 } }) },
  clap: { ms: 1200, at: p => ({ set: { armL: -35 - Math.abs(Math.sin(p * TAU * 4)) * 30, armR: -35 - Math.abs(Math.sin(p * TAU * 4)) * 30 }, add: { lift: Math.abs(Math.sin(p * TAU * 4)) * 3 } }) }
};

export type Say = { text: string; feel?: ExpressionId; gesture?: Gesture; quiet?: boolean };

export class NotoBrain {
  f: Face = { ...REST };            // what's drawn this frame
  private s: Face = { ...REST };    // the springs (the drawn face adds blinks on top)
  private v: Record<Keys, number> = Object.fromEntries(KEYS.map(k => [k, 0])) as Record<Keys, number>;
  t = 0;                            // seconds since birth (effects use it)
  wink = 0;
  mood: ExpressionId = 'happy';
  private moodUntil = 0;            // a passing reaction; back to `rest` after it
  private rest: ExpressionId = 'happy';
  private gest: { g: Exclude<Gesture, 'none'>; t0: number; loops: number } | null = null;
  private blinkAt = 2;
  private blinkT0 = -1;
  private glance = { x: 0, y: 0, next: 1.5 };
  private look: { x: number; y: number; until: number } | null = null;
  private talk: { track: { at: number; v: Viseme }[]; t0: number; end: number; text: string; seg: { clip: Clip; from: number; to: number } | null; finished: () => void } | null = null;
  private drag = { x: 0, y: 0, on: false };
  private lastPoke = -9;
  private pokes = 0;
  private quietSince = 0;
  private sleepy = 0;               // 0 awake, 1 drowsy, 2 asleep
  private listeners = new Set<() => void>();
  private level = 0;                // the voice's loudness, smoothed (raw loudness flickers)
  caption = '';
  private captionOff = 0;           // when the last line's bubble goes away
  captionShown = 0;                 // characters of the caption revealed so far

  // ── what Noto is told to do ──
  feel(id: ExpressionId, ms = 0) {
    this.wake();
    this.mood = id;
    this.moodUntil = ms ? this.t + ms / 1000 : 0;
    if (!ms) this.rest = id;
    const g = EXPRESSIONS[id] as { gesture?: Gesture };
    if (g.gesture && g.gesture !== 'none') this.gesture(g.gesture);
  }
  gesture(g: Gesture, loops = 1) {
    if (g === 'none') { this.gest = null; return; }
    this.gest = { g, t0: this.t, loops };
  }
  lookAt(x: number, y: number, ms = 600) { this.look = { x: clamp(x, -1, 1), y: clamp(y, -1, 1), until: this.t + ms / 1000 }; }
  /** Says a line. With a voice clip segment (from/to, in seconds of the clip) the mouth opens
   *  with the sound and the bubble follows the clip; without one Noto murmurs, in the mood of its
   *  face (or stays silent). Resolves when the line is finished. */
  say(s: Say, seg?: { clip: Clip; from: number; to: number }): Promise<void> {
    this.wake();
    if (s.feel) this.feel(s.feel, 0);
    if (s.gesture) this.gesture(s.gesture);
    const track = visemesFor(s.text, 62);
    const end = track[track.length - 1].at / 1000;
    if (this.talk && !this.talk.seg) hushVoice();
    if (!seg && !s.quiet && voiceMode() !== 'off') babble(track, { feel: this.current });
    let finished = () => {};
    const done = new Promise<void>(r => { finished = r; });
    const talk = { track, t0: this.t, end, text: s.text, seg: seg || null, finished };
    this.talk?.finished();
    this.talk = talk;
    this.caption = s.text;
    this.captionShown = 0;
    this.captionOff = 0;
    const sleep = (ms: number) => new Promise<void>(res => setTimeout(res, ms));
    if (seg) { void seg.clip.done.then(() => { if (this.talk === talk) this.endTalk(); }); return done.then(() => sleep(60)); }
    return Promise.race([done, sleep(end * 1000)]).then(() => sleep(250));
  }
  private endTalk() { const tk = this.talk; this.talk = null; this.captionShown = this.caption.length; this.captionOff = this.t + 2.6; tk?.finished(); }
  /** Stops talking (and any voice playing) */
  hush() { if (this.talk) { if (this.talk.seg) stopClip(); else hushVoice(); this.talk.finished(); } this.talk = null; }
  get talking() { return !!this.talk; }

  // ── touch ──
  /** A tap on Noto: giggles, then gets flustered, then cross if you keep at it. Where it lands
   *  matters: a tap on its rings makes it jump, on its face it squints and winks. */
  poke(zone: 'head' | 'face' | 'body' = 'body'): 'giggle' | 'flustered' | 'cross' | 'woke' {
    const was = this.sleepy;
    this.wake();
    if (was === 2) { this.feel('surprised', 1300); this.gesture('jump'); return 'woke'; }
    this.pokes = this.t - this.lastPoke < 2.2 ? this.pokes + 1 : 1;
    this.lastPoke = this.t;
    if (this.pokes >= 7) { this.feel('angry', 2200); this.gesture('shake'); return 'cross'; }
    if (this.pokes >= 4) { this.feel('embarrassed', 1800); this.gesture('shiver'); return 'flustered'; }
    if (zone === 'head') { this.feel('surprised', 800); this.gesture('jump'); }
    else if (zone === 'face') { this.feel(this.pokes === 1 ? 'wink' : 'joy', 900); this.gesture('shiver'); }
    else { this.feel(this.pokes === 1 ? 'joy' : 'laugh', 900); this.gesture('bounce'); }
    return 'giggle';
  }
  hug() { this.wake(); this.feel('love', 2400); this.gesture('shiver'); }
  dragTo(dx: number, dy: number) { this.wake(); this.drag = { x: dx, y: dy, on: true }; }
  release(speed: number) {
    this.drag.on = false;
    if (speed > 2.2) { this.feel('dizzy', 2000); } else { this.feel('surprised', 700); this.gesture('jump'); }
  }
  shaken() { this.wake(); this.feel('dizzy', 2400); }

  private wake() {
    this.quietSince = this.t;
    if (this.sleepy) { this.sleepy = 0; if (this.rest === 'sleepy' || this.rest === 'asleep') this.rest = 'happy'; }
  }

  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }

  get fx(): Fx[] {
    const e = EXPRESSIONS[this.current] as { fx?: Fx[] };
    return e.fx || [];
  }
  private get current(): ExpressionId {
    if (this.sleepy === 2) return 'asleep';
    if (this.sleepy === 1) return 'sleepy';
    return this.moodUntil && this.t < this.moodUntil ? this.mood : this.rest;
  }

  /** One frame: work out the target face, then spring every number towards it */
  step(dt: number) {
    dt = Math.min(dt, 1 / 20);
    this.t += dt;
    const t = this.t;
    if (this.captionOff && t > this.captionOff) { this.caption = ''; this.captionOff = 0; }
    if (this.moodUntil && t >= this.moodUntil) { this.moodUntil = 0; this.mood = this.rest; }
    // left alone: drowsy after 40 s, asleep after 80 s (never mid-sentence)
    if (!this.talk && !this.drag.on) {
      const idle = t - this.quietSince;
      this.sleepy = idle > 80 ? 2 : idle > 40 ? 1 : 0;
    }
    const exp = EXPRESSIONS[this.current] as { face: Partial<Face>; loop?: Gesture };
    const target: Face = { ...REST, ...exp.face };

    // talking: the mouth follows the words
    if (this.talk) {
      const seg = this.talk.seg;
      // with a voice: where we are in this line of the clip, scaled onto the line's mouth shapes
      const ms = seg ? Math.max(0, (seg.clip.elapsed() - seg.from) / Math.max(0.2, seg.to - seg.from)) * this.talk.end * 1000 : (t - this.talk.t0) * 1000;
      Object.assign(target, VISEMES[visemeAt(this.talk.track, ms)]);
      if (seg) {
        const lv = seg.clip.level();
        this.level += (lv - this.level) * Math.min(1, dt * (lv > this.level ? 22 : 9));
        target.mouthOpen *= clamp(this.level * 2.2, 0.08, 1.15);
      }
      target.mouthSmile = Math.max(target.mouthSmile, 0.1);
      if (/[?]\s*$/.test(this.talk.text) && ms > this.talk.end * 1000 - 600) target.browY += 0.6, target.tilt -= 5;
      this.captionShown = Math.min(this.talk.text.length, Math.ceil((ms / (this.talk.end * 1000)) * this.talk.text.length * 1.05));
      if (seg ? seg.clip.elapsed() >= seg.to : t > this.talk.t0 + this.talk.end) this.endTalk();
    }

    // gestures (and the expression's own loop, e.g. laughing bounces)
    let g = this.gest;
    if (!g && exp.loop && exp.loop !== 'none') g = this.gest = { g: exp.loop, t0: t, loops: 1 };
    if (g) {
      const spec = GESTURES[g.g];
      const p = (t - g.t0) / (spec.ms / 1000);
      if (p >= 1) {
        if (g.loops > 1) this.gest = { ...g, t0: t, loops: g.loops - 1 }; else this.gest = null;
      } else {
        const m = spec.at(p), w = env(p);
        for (const k in m.add) target[k as Keys] += m.add[k as Keys]!;
        for (const k in m.set) target[k as Keys] += (m.set[k as Keys]! - target[k as Keys]) * w;
      }
    }

    // idle life: breathing and a slow sway
    target.squash += Math.sin(t * TAU / 3.4) * 0.016;
    target.tilt += Math.sin(t * 0.7) * 1.1;
    // eyes: follow a finger when asked, otherwise glance about now and then
    if (this.look && t < this.look.until) { target.gazeX += this.look.x; target.gazeY += this.look.y * 0.8; target.tilt += this.look.x * 4; }
    else {
      if (t > this.glance.next) {
        const away = Math.random() < 0.35;
        this.glance = { x: away ? rand(-0.6, 0.6) : 0, y: away ? rand(-0.4, 0.3) : 0, next: t + rand(1.2, 3.6) };
      }
      target.gazeX += this.glance.x; target.gazeY += this.glance.y;
    }
    // dragged: leans after the finger, stretches a little
    if (this.drag.on) {
      target.tilt += clamp(this.drag.x * 0.25, -18, 18);
      target.lift += clamp(-this.drag.y * 0.3, -6, 30);
      target.squash -= clamp(Math.abs(this.drag.y) * 0.002, 0, 0.12);
      target.mouthRound = Math.max(target.mouthRound, 0.8); target.mouthOpen = Math.max(target.mouthOpen, 0.4);
      target.armL = 150; target.armR = 150;
    }

    // spring every number towards its target (fast for the mouth, bouncy for the body), in small
    // steps: one big step on a slow frame overshoots, and the face and body start to shake
    const steps = Math.ceil(dt / (1 / 240)), h = dt / steps;
    for (const k of KEYS) {
      const [stiff, damp] = SPRING[k];
      for (let i = 0; i < steps; i++) {
        this.v[k] += (stiff * (target[k] - this.s[k]) - damp * this.v[k]) * h;
        this.s[k] += this.v[k] * h;
      }
      if (!Number.isFinite(this.s[k])) { this.s[k] = target[k]; this.v[k] = 0; }
    }
    this.f = { ...this.s };

    // blinking: every few seconds, sometimes twice (only with open eyes)
    if (t > this.blinkAt) { this.blinkT0 = t; this.blinkAt = t + (Math.random() < 0.2 ? 0.28 : rand(2.4, 5.6)); }
    const bp = (t - this.blinkT0) / 0.15;
    if (bp >= 0 && bp < 1 && this.sleepy < 2) this.f.eyeOpen *= 1 - Math.sin(bp * Math.PI);
    this.wink = this.current === 'wink' ? 1 : 0;

    this.listeners.forEach(fn => fn());
  }
}
