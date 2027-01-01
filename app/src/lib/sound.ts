// Sound effects, synthesised live with Web Audio: no files to download, works offline, and every
// sound is our own. Built from soft, round instruments, not bare beeps: a felt key, marimba, a warm
// chime, a pad and a bubble pop, all in a small room (a light reverb) so they sound finished.
// No strings, metal or hiss in the happy ones: a plucked string here once made them sound like steel. Happy moments climb a major scale; "no" moments are soft and low, never harsh.

import { feel, type Feel } from './native';

export type Sfx =
  | 'tap' | 'toggle' | 'add' | 'pop' | 'check' | 'habit' | 'combo' | 'allDone' | 'streak' | 'evolve'
  | 'focusStart' | 'focusEnd' | 'feat' | 'locked' | 'error' | 'giveUp' | 'shutter' | 'whoosh' | 'pass' | 'tick' | 'notch' | 'bowl' | 'breath' | 'chimeIn' | 'chimeOut' | 'chimeHold' | 'rustle' | 'knock' | 'count' | 'fill' | 'pip' | 'land'
  | 'float' | 'camp' | 'grow' | 'summit' | 'hold';

let ctx: AudioContext | null = null;
let dryBus: GainNode | null = null;
let wetBus: GainNode | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean) { enabled = on; }
export function soundEnabled() { return enabled; }

/** A short stereo room: decaying noise, darker as it fades */
function roomImpulse(c: AudioContext, done: (b: AudioBuffer) => void, seconds = 1.1) {
  const len = Math.floor(c.sampleRate * seconds), buf = c.createBuffer(2, len, c.sampleRate), PART = 6000; let ch = 0, i = 0, lp = 0, d = buf.getChannelData(0);
  const part = () => { // a little at a time, so it never holds up what's on the screen
    for (const end = Math.min(len, i + PART); i < end; i++) {
      const k = i / len, white = Math.random() * 2 - 1;
      lp += (white - lp) * (0.34 - 0.28 * k); // the tail gets darker
      d[i] = lp * Math.pow(1 - k, 2.6) * (i < c.sampleRate * 0.008 ? i / (c.sampleRate * 0.008) : 1);
    }
    if (i >= len) { if (ch) { done(buf); return; } ch = 1; i = 0; lp = 0; d = buf.getChannelData(1); }
    setTimeout(part, 16);
  };
  setTimeout(part, 60);
}

function audio(): AudioContext | null {
  if (!enabled) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // voices → dry bus + reverb send → soft top-end roll-off → gentle compressor → speaker
      const master = ctx.createGain(); master.gain.value = 0.8;
      const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 6000; tone.Q.value = 0.3;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.2;
      master.connect(tone).connect(comp).connect(ctx.destination);
      dryBus = ctx.createGain(); dryBus.connect(master);
      const verb = ctx.createConvolver(); roomImpulse(ctx, b => { verb.buffer = b; });
      const verbOut = ctx.createGain(); verbOut.gain.value = 0.55;
      wetBus = ctx.createGain(); wetBus.connect(verb).connect(verbOut).connect(master);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

// Browsers only allow sound after a touch: wake the engine on the first one.
if (typeof window !== 'undefined') {
  const wake = () => { audio(); window.removeEventListener('pointerdown', wake); };
  window.addEventListener('pointerdown', wake);
}

/** For other voices (Noto's babble): the audio engine and a way into the same speakers and room */
export function voiceOut(): { c: AudioContext; send: (node: AudioNode, room?: number) => void } | null {
  const c = audio();
  return c ? { c, send: (node, room = 0.12) => out(c, node, room) } : null;
}

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Hz

/** Send a voice to the speakers: some of it into the room (send), placed left/right (pan) */
function out(c: AudioContext, node: AudioNode, send = 0.2, pan = 0) {
  let o: AudioNode = node;
  if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; node.connect(p); o = p; }
  o.connect(dryBus!);
  if (send > 0) { const s = c.createGain(); s.gain.value = send; o.connect(s).connect(wetBus!); }
}

function env(c: AudioContext, at: number, vol: number, dur: number, attack = 0.003) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  return g;
}

function sine(c: AudioContext, f: number, at: number, dur: number, vol: number, dest: AudioNode, attack = 0.003, type: OscillatorType = 'sine') {
  const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at);
  const g = env(c, at, vol, dur, attack);
  o.connect(g).connect(dest); o.start(at); o.stop(at + dur + 0.05);
}

function noise(c: AudioContext, at: number, dur: number, o: { vol?: number; from?: number; to?: number; q?: number; type?: BiquadFilterType; send?: number; pan?: number } = {}) {
  const len = Math.max(1, Math.floor(c.sampleRate * dur)), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.Q.value = o.q ?? 1.2;
  f.frequency.setValueAtTime(o.from ?? 1200, at);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, at + Math.min(0.03, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g); out(c, g, o.send ?? 0.15, o.pan ?? 0);
  src.start(at); src.stop(at + dur + 0.05);
}

// ── instruments ──

/** Marimba: a round wooden note with a soft mallet knock */
function mallet(c: AudioContext, f: number, at: number, vol = 0.2, o: { dur?: number; send?: number; pan?: number; bright?: number } = {}) {
  const dur = o.dur ?? Math.min(0.9, 0.22 + 140 / f), bright = o.bright ?? 1;
  const bus = c.createGain(); out(c, bus, o.send ?? 0.18, o.pan ?? 0);
  sine(c, f, at, dur, vol, bus, 0.002);
  sine(c, f * 4, at, dur * 0.22, vol * 0.1 * bright, bus, 0.002);
  // the knock
  const len = Math.floor(c.sampleRate * 0.012), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = Math.min(2200, f * 2); bp.Q.value = 1.4;
  const g = c.createGain(); g.gain.value = vol * 0.2;
  src.connect(bp).connect(g).connect(bus); src.start(at);
}

/** A warm chime, like a kalimba or a soft electric piano: in-tune overtones only, a gentle touch, and
 *  never too high (anything above E6 drops an octave). Not a metal bar: those clanging, out-of-tune
 *  overtones were what made celebrations sound like steel. */
function glock(c: AudioContext, f: number, at: number, vol = 0.1, o: { dur?: number; send?: number; pan?: number } = {}) {
  while (f > NOTE(88)) f /= 2;
  const dur = o.dur ?? 1.1, bus = c.createGain(); out(c, bus, o.send ?? 0.3, o.pan ?? 0);
  [[1, 1, 1], [2, 0.22, 0.45], [3, 0.06, 0.25]].forEach(([k, v, d]) => sine(c, f * k, at, dur * d, vol * v * 1.2, bus, 0.006));
}

/** A felt key: a round, bouncy note with almost nothing on top. The voice of every reward */
function key(c: AudioContext, n: number, at: number, vol = 0.2, o: { dur?: number; send?: number; pan?: number } = {}) {
  const f = NOTE(n), dur = o.dur ?? 0.7, bus = c.createGain(); out(c, bus, o.send ?? 0.2, o.pan ?? 0);
  const v = (k: number, vol: number, d: number, attack: number) => {
    const osc = c.createOscillator(); osc.type = 'sine';
    osc.frequency.setValueAtTime(f * k * 0.97, at); osc.frequency.exponentialRampToValueAtTime(f * k, at + 0.03); // a tiny scoop up: it bounces
    const g = env(c, at, vol, d, attack); osc.connect(g).connect(bus); osc.start(at); osc.stop(at + d + 0.05);
  };
  v(1, vol, dur, 0.008); v(2, vol * 0.24, dur * 0.45, 0.006); v(3, vol * 0.07, dur * 0.25, 0.005); v(0.5, vol * 0.16, dur * 0.7, 0.012);
}

/** A soft, warm chord that swells and fades (detuned triangles through a low-pass) */
function pad(c: AudioContext, notes: number[], at: number, dur = 1.6, vol = 0.05, send = 0.5) {
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, at); lp.frequency.exponentialRampToValueAtTime(2200, at + dur * 0.4);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.25, dur * 0.25)); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  lp.connect(g); out(c, g, send);
  notes.forEach(n => [-7, 7].forEach(cents => {
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = NOTE(n); o.detune.value = cents;
    o.connect(lp); o.start(at); o.stop(at + dur + 0.05);
  }));
}

/** A bubble pop: a tiny sine that leaps in pitch */
function bubble(c: AudioContext, at: number, from: number, to: number, vol = 0.2, dur = 0.09) {
  const o = c.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + dur * 0.6);
  const g = env(c, at, vol, dur, 0.004);
  o.connect(g); out(c, g, 0.12); o.start(at); o.stop(at + dur + 0.05);
}

/** A soft low thud, like a stamp or a closing drawer */
function thump(c: AudioContext, at: number, vol = 0.3) {
  const o = c.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(52, at + 0.12);
  const g = env(c, at, vol, 0.16, 0.002);
  o.connect(g); out(c, g, 0.05); o.start(at); o.stop(at + 0.2);
}

/** A quick shower of soft chime notes from the pentatonic scale, spread left to right */
function sparkle(c: AudioContext, at: number, count = 8, spread = 0.6, vol = 0.035) {
  const scale = [72, 74, 76, 79, 81, 84, 86, 88];
  for (let i = 0; i < count; i++) {
    const n = scale[Math.floor(Math.random() * scale.length)];
    glock(c, NOTE(n), at + (i / count) * spread + Math.random() * 0.03, vol, { dur: 0.5, send: 0.45, pan: Math.random() * 1.4 - 0.7 });
  }
}

// the meditation screen's sounds (unchanged): plain sine bells
function bell(c: AudioContext, freq: number, at: number, dur = 0.5, vol = 0.22) {
  const bus = c.createGain(); out(c, bus, 0.35);
  sine(c, freq, at, dur, vol, bus, 0.005);
  sine(c, freq * 2, at, dur * 0.6, vol * 0.35, bus, 0.005);
  sine(c, freq * 3.01, at, dur * 0.3, vol * 0.12, bus, 0.005);
}

// Plain taps, picking an option, tab switches and closing things make no sound (like the big
// apps): sound is kept for moments that mean something, so it never gets tiring. The touch
// still vibrates.
const SILENT: Sfx[] = ['tap', 'toggle'];

// the vibration that goes with each sound (sound and touch together, like the big apps); sounds
// that repeat (timers, meditation bells) don't vibrate
const FEEL: Partial<Record<Sfx, Feel>> = {
  toggle: 'toggle', add: 'pop', pop: 'click', check: 'success', habit: 'rise', combo: 'success', allDone: 'party',
  streak: 'party', evolve: 'party', feat: 'party', count: 'success', fill: 'heavy', pip: 'tick', land: 'tick', focusStart: 'rise', focusEnd: 'success', pass: 'success',
  locked: 'heavy', error: 'error', giveUp: 'warning', shutter: 'click', whoosh: 'tick', knock: 'click', grow: 'success', camp: 'rise', summit: 'party', hold: 'tick'
};

/** `step` (some sounds): how far along you are, so each one lands a little higher than the last */
export function play(name: Sfx, step = 0) {
  const f = FEEL[name];
  if (f) feel(f);
  if (SILENT.includes(name)) return;
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.01;
  switch (name) {
    case 'tap': // a soft wooden tock
      mallet(c, NOTE(91), t, 0.06, { dur: 0.07, send: 0.04, bright: 0.4 });
      break;
    case 'hold': // a hand, an axe or a boot on the mountain, barely there. step: rock, hill, ash, snow, ice, Mars
      if (step === 0) mallet(c, NOTE(76), t, 0.045, { dur: 0.05, send: 0.05, bright: 0.2 });
      else if (step === 4) mallet(c, NOTE(88), t, 0.04, { dur: 0.05, send: 0.18, bright: 0.25 });
      else if (step === 5) sine(c, 92, t, 0.2, 0.09, dryBus!, 0.012);
      else noise(c, t, step === 3 ? 0.13 : 0.09, { vol: step === 1 ? 0.022 : 0.032, from: step === 3 ? 900 : 520, to: step === 3 ? 420 : 260, q: 0.5, type: 'lowpass', send: 0.04 });
      break;
    case 'notch': // the focus dial: a soft wooden tock, a little higher with every step; every half hour it's fuller
      mallet(c, NOTE(60 + step * 0.5), t, step % 6 ? 0.1 : 0.15, { dur: step % 6 ? 0.07 : 0.16, send: step % 6 ? 0.02 : 0.1, bright: 0.25 });
      if (step % 6 === 0) mallet(c, NOTE(48 + step * 0.5), t, 0.12, { dur: 0.16, send: 0.06, bright: 0.2 });
      break;
    case 'tick':
      mallet(c, NOTE(98), t, 0.035, { dur: 0.04, send: 0, bright: 0.3 });
      break;
    case 'toggle': // two quick notes up
      mallet(c, NOTE(84), t, 0.08, { dur: 0.12, send: 0.08 });
      mallet(c, NOTE(91), t + 0.045, 0.08, { dur: 0.16, send: 0.1 });
      break;
    case 'whoosh': // air moving past, left to right
      noise(c, t, 0.26, { vol: 0.06, from: 350, to: 2400, q: 0.7, send: 0.25, pan: -0.2 });
      break;
    case 'pop':
      bubble(c, t, 420, 1100, 0.2);
      mallet(c, NOTE(91), t + 0.03, 0.05, { dur: 0.12, send: 0.1 });
      break;
    case 'add': // something new appears: a bubble and a little rising pair
      bubble(c, t, 300, 900, 0.22, 0.11);
      mallet(c, NOTE(84), t + 0.06, 0.12);
      mallet(c, NOTE(88), t + 0.13, 0.12);
      break;
    case 'check': { // task done: a bright rising pair, wood and metal together
      mallet(c, NOTE(79), t, 0.17); glock(c, NOTE(91), t, 0.05, { dur: 0.5 });
      mallet(c, NOTE(84), t + 0.085, 0.19); glock(c, NOTE(96), t + 0.085, 0.06, { dur: 0.8 });
      break;
    }
    case 'habit': { // a habit done: "ba-ding!". The day is one tune: every habit starts it a step higher
      const up = [67, 69, 72, 74, 76, 79], i = Math.min(step, 4), a = up[i], b = up[i + 1] + (i > 3 ? 5 : 3);
      bubble(c, t, 260, 620, 0.13, 0.08);
      key(c, a, t + 0.02, 0.2, { dur: 0.3 });
      key(c, b, t + 0.13, 0.25, { dur: 0.85, send: 0.28 });
      key(c, b - 12, t + 0.13, 0.08, { dur: 0.6 });
      break;
    }
    case 'land': // the spark reaches the bar: a soft drop
      bubble(c, t, 300, 560, 0.14, 0.1);
      key(c, 72 + Math.min(step, 5) * 2, t + 0.04, 0.09, { dur: 0.4 });
      break;
    case 'pip': // today's habits stamped one by one, up the scale
      bubble(c, t, 240, 520, 0.09, 0.07);
      key(c, [67, 69, 72, 74, 76, 79, 81, 84][Math.min(step, 7)], t + 0.02, 0.15, { dur: 0.35 });
      break;
    case 'combo':
      [79, 83, 86, 91, 95].forEach((n, i) => glock(c, NOTE(n), t + i * 0.045, 0.06, { dur: 0.6, pan: -0.4 + i * 0.2 }));
      break;
    case 'allDone': { // the day is done: "da da da DAA, da-DAAA!" on felt keys, over a big soft chord
      ([[67, 0], [72, 0.12], [76, 0.24], [79, 0.36], [76, 0.62], [84, 0.76]] as const).forEach(([n, at], i) => key(c, n, t + at, i === 5 ? 0.26 : 0.2, { dur: i === 5 ? 1.5 : i === 3 ? 0.55 : 0.32, send: 0.26, pan: -0.25 + i * 0.1 }));
      [60, 64, 67].forEach(n => key(c, n, t + 0.36, 0.08, { dur: 0.5 }));
      [60, 64, 67, 72, 79].forEach(n => key(c, n, t + 0.76, 0.09, { dur: 1.7, send: 0.35 }));
      key(c, 48, t + 0.36, 0.2, { dur: 0.45, send: 0.1 }); key(c, 48, t + 0.76, 0.26, { dur: 1.4, send: 0.1 });
      pad(c, [60, 64, 67, 72], t + 0.76, 1.9, 0.045);
      break;
    }
    case 'count': // the streak number lands: a round, bouncy double note
      thump(c, t, 0.16);
      key(c, 79, t, 0.2, { dur: 0.3 });
      key(c, 84, t + 0.09, 0.24, { dur: 0.8, send: 0.28 });
      break;
    case 'fill': // today is stamped: a soft thud and a happy little turn
      thump(c, t, 0.24);
      [76, 79, 84].forEach((n, i) => key(c, n, t + 0.03 + i * 0.07, 0.15, { dur: 0.6, send: 0.28 }));
      break;
    case 'streak': { // the flame catches: a low, soft "whoomph", then warmth opening up. No hiss, no crackle
      noise(c, t, 0.5, { vol: 0.3, from: 260, to: 900, q: 0.5, type: 'lowpass', send: 0.2 });
      const o = c.createOscillator(), g = env(c, t, 0.26, 0.5, 0.06); o.type = 'sine';
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(330, t + 0.3); o.connect(g); out(c, g, 0.1); o.start(t); o.stop(t + 0.6);
      [60, 64, 67, 72, 76].forEach((n, i) => key(c, n, t + 0.2 + i * 0.055, 0.13 + i * 0.012, { dur: 1.1, send: 0.35, pan: -0.3 + i * 0.15 }));
      pad(c, [55, 60, 64, 67], t + 0.2, 1.7, 0.05);
      break;
    }
    // ── the climb ──
    case 'float': pad(c, [60, 67, 72, 76], t, 1.9, 0.045, 0.6); [72, 76, 79, 84].forEach((n, i) => key(c, n, t + 0.2 + i * 0.32, 0.06, { dur: 0.9, send: 0.45, pan: -0.3 + i * 0.2 })); break;
    case 'camp': // the day's climb: a small breath, then a warm chord opening like a door
      bubble(c, t, 200, 420, 0.1, 0.12); pad(c, [53, 60, 64, 69], t + 0.1, 2.4, 0.055, 0.5);
      [65, 69, 72, 76].forEach((n, i) => key(c, n, t + 0.12 + i * 0.09, 0.12, { dur: 1.6, send: 0.4, pan: -0.2 + i * 0.13 })); break;
    case 'grow': bubble(c, t, 220, 700, 0.18, 0.14); [67, 72, 76, 79].forEach((n, i) => key(c, n, t + 0.08 + i * 0.07, 0.14, { dur: 0.7, send: 0.3 })); break;
    case 'summit': // the top: a slow breath in, then the biggest, warmest chord in the app and a tune over it
      pad(c, [48, 55, 60], t, 1, 0.05, 0.4); [60, 64, 67, 72, 74, 76].forEach((n, i) => key(c, n, t + i * 0.12, 0.09 + i * 0.015, { dur: 0.4, send: 0.3 })); thump(c, t + 0.78, 0.34);
      [48, 60, 64, 67, 72, 76, 79, 84].forEach((n, i) => key(c, n, t + 0.78 + i * 0.02, i ? 0.115 : 0.26, { dur: 2.2, send: 0.4, pan: -0.35 + i * 0.1 })); pad(c, [60, 64, 67, 72, 79], t + 0.78, 3, 0.06, 0.6);
      ([[79, 1.3], [84, 1.48], [88, 1.66], [86, 1.94], [91, 2.12]] as const).forEach(([n, at], i) => key(c, n, t + at, 0.16, { dur: i > 3 ? 1.6 : 0.4, send: 0.4 })); break;
    case 'evolve': // something is being born: soft keys climbing, quicker and fuller, then a wide warm chord
      pad(c, [48, 55, 60], t, 1.4, 0.05, 0.4);
      [60, 62, 64, 67, 69, 72, 74, 76, 79, 81].forEach((n, i) => key(c, n, t + 1.2 * (1 - Math.pow(1 - i / 10, 1.35)), 0.07 + i * 0.01, { dur: 0.35, send: 0.35, pan: Math.sin(i) * 0.4 }));
      thump(c, t + 1.2, 0.3);
      [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => key(c, n, t + 1.2 + i * 0.025, 0.12, { dur: 1.9, send: 0.4, pan: -0.3 + i * 0.1 }));
      key(c, 48, t + 1.2, 0.26, { dur: 1.6 });
      pad(c, [60, 64, 67, 72], t + 1.2, 2.0, 0.055);
      break;
    case 'focusStart': // settle in: a soft low swell, then three calm notes
      thump(c, t, 0.18);
      pad(c, [55, 62], t, 0.9, 0.04, 0.5);
      [67, 74, 79].forEach((n, i) => key(c, n, t + 0.22 + i * 0.11, 0.15, { dur: 1.1, pan: -0.3 + i * 0.3 }));
      break;
    case 'focusEnd': // well done: a gentle arpeggio over a warm chord
      [72, 76, 79, 84].forEach((n, i) => glock(c, NOTE(n), t + i * 0.12, 0.08, { dur: 1.4, pan: -0.3 + i * 0.2 }));
      [72, 76, 79, 84].forEach((n, i) => mallet(c, NOTE(n - 12), t + i * 0.12, 0.12, { send: 0.3 }));
      pad(c, [60, 67, 72], t + 0.45, 1.8, 0.05);
      sparkle(c, t + 0.6, 8, 0.8, 0.025);
      break;
    case 'feat': // a milestone: a short, proud fanfare on felt keys
      ([[72, 0], [72, 0.11], [76, 0.22], [79, 0.36], [84, 0.52]] as const).forEach(([n, at], i) => key(c, n, t + at, 0.19 + i * 0.012, { dur: i > 3 ? 1.3 : 0.3, send: 0.28 }));
      [60, 64, 67, 72].forEach(n => key(c, n, t + 0.52, 0.09, { dur: 1.5, send: 0.35 }));
      pad(c, [60, 64, 67], t + 0.5, 1.5, 0.045);
      break;
    case 'pass': // a ticket stamped: a soft thud, then a bright two-note ding
      thump(c, t, 0.3);
      noise(c, t, 0.05, { vol: 0.05, from: 1800, q: 0.8, send: 0.05 });
      glock(c, NOTE(88), t + 0.11, 0.09, { dur: 0.6 });
      glock(c, NOTE(93), t + 0.19, 0.1, { dur: 1.1 });
      break;
    case 'shutter':
      noise(c, t, 0.04, { vol: 0.22, from: 3000, q: 0.6, type: 'highpass', send: 0.05 });
      noise(c, t + 0.06, 0.05, { vol: 0.14, from: 2000, q: 0.6, type: 'highpass', send: 0.05 });
      break;
    case 'locked': // "not now": a light double knock, like tapping on a closed door
      mallet(c, NOTE(76), t, 0.09, { dur: 0.09, send: 0.06, bright: 0.25 });
      mallet(c, NOTE(76), t + 0.085, 0.07, { dur: 0.12, send: 0.08, bright: 0.25 });
      break;
    case 'error': // "not quite, try again": two soft glass notes, the second a step lower, kind not sad
      glock(c, NOTE(83), t, 0.05, { dur: 0.45, send: 0.2 });
      mallet(c, NOTE(71), t, 0.08, { dur: 0.12, send: 0.1, bright: 0.3 });
      glock(c, NOTE(79), t + 0.12, 0.05, { dur: 0.7, send: 0.25 });
      break;
    case 'giveUp': // a focus session let go: a calm falling chime over a soft chord, an ending not a punishment
      [79, 76, 72].forEach((n, i) => glock(c, NOTE(n), t + i * 0.16, 0.055, { dur: 1.1, send: 0.35, pan: 0.2 - i * 0.2 }));
      pad(c, [57, 64], t + 0.1, 1.4, 0.03);
      break;
    case 'rustle': // leaves brushed by a hand: a few soft, airy crackles, left to right
      for (let i = 0; i < 7; i++) noise(c, t + i * 0.045 + Math.random() * 0.03, 0.07 + Math.random() * 0.06, { vol: 0.035 + Math.random() * 0.025, from: 2200 + Math.random() * 3800, q: 0.9, send: 0.18, pan: -0.5 + i * 0.15 });
      noise(c, t, 0.35, { vol: 0.02, from: 1500, to: 3500, q: 0.4, send: 0.2 });
      break;
    case 'knock': // bamboo canes knocking: two hollow wooden notes
      mallet(c, NOTE(62), t, 0.16, { dur: 0.22, send: 0.25, bright: 0.25 });
      mallet(c, NOTE(69), t + 0.09, 0.12, { dur: 0.2, send: 0.25, bright: 0.25 });
      mallet(c, NOTE(65), t + 0.2, 0.07, { dur: 0.18, send: 0.3, bright: 0.2 });
      break;
    case 'bowl': { // singing bowl: a low tone with slow-beating partials and a long fade
      const f = 196, bus = c.createGain(); out(c, bus, 0.3);
      [[1, 0.32, 6], [2.76, 0.12, 4.5], [5.4, 0.06, 3], [8.9, 0.025, 2]].forEach(([k, v, d]) => {
        sine(c, f * k, t, d, v, bus, 0.02);
        sine(c, f * k * 1.004, t, d, v * 0.6, bus, 0.02); // gentle beating
      });
      noise(c, t, 0.08, { vol: 0.05, from: 2500, q: 2 });
      break;
    }
    case 'breath': // a soft airy swell for phase changes
      noise(c, t, 0.9, { vol: 0.025, from: 400, to: 900, q: 0.5, type: 'lowpass' });
      break;
    case 'chimeIn': // soft rising pair for "breathe in"
      bell(c, NOTE(76), t, 1.4, 0.07); bell(c, NOTE(81), t + 0.35, 1.6, 0.07);
      break;
    case 'chimeHold':
      bell(c, NOTE(81), t, 1.2, 0.05);
      break;
    case 'chimeOut': // soft falling pair for "breathe out"
      bell(c, NOTE(81), t, 1.4, 0.07); bell(c, NOTE(74), t + 0.4, 1.8, 0.07);
      break;
  }
}
