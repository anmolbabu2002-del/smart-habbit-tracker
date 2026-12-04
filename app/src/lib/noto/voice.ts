// Noto's murmur: soft, pitched syllable sounds (like a cartoon character babbling), timed to the
// mouth and shaped by how Noto feels: higher and bouncier when excited, low and slow when sad,
// wobbly when crying, gruff when cross, drowsy glides when sleepy. Made on the phone.
import { voiceOut } from '../sound';
import type { ExpressionId, Viseme } from './face';

// each mouth shape gets its own pitch, so words have a melody
const PITCH: Partial<Record<Viseme, number>> = { open: 1, wide: 1.26, mid: 1.12, round: 0.84, pucker: 0.78, teeth: 1.18, closed: 0.92 };
const BASE = 392; // G4: bright but not squeaky

type Tone = { pitch: number; gap: number; len: number; rise: number; wave: OscillatorType; wobble: number; vol: number; slide: number };
const PLAIN: Tone = { pitch: 1, gap: 85, len: 0.085, rise: 0.06, wave: 'triangle', wobble: 0, vol: 1, slide: 1.04 };
const TONES: Partial<Record<ExpressionId, Partial<Tone>>> = {
  joy: { pitch: 1.14, rise: 0.12, slide: 1.08 }, laugh: { pitch: 1.2, gap: 70, len: 0.07, rise: 0.15, slide: 1.12 },
  excited: { pitch: 1.24, gap: 68, len: 0.07, rise: 0.18, slide: 1.1, vol: 1.1 }, starstruck: { pitch: 1.2, rise: 0.2, slide: 1.1 },
  proud: { pitch: 1.06, rise: 0.08, len: 0.1 }, love: { pitch: 1.08, gap: 100, len: 0.11, wave: 'sine', rise: 0.05 },
  surprised: { pitch: 1.18, rise: 0.25 }, shocked: { pitch: 1.25, rise: 0.3, vol: 1.1 },
  sad: { pitch: 0.82, gap: 120, len: 0.13, rise: -0.14, wave: 'sine', slide: 0.97, vol: 0.85 },
  crying: { pitch: 0.9, gap: 115, len: 0.14, rise: -0.1, wave: 'sine', wobble: 0.06, slide: 0.95 },
  sorry: { pitch: 0.86, gap: 110, len: 0.12, rise: -0.1, wave: 'sine', vol: 0.85 },
  angry: { pitch: 0.82, gap: 78, len: 0.06, rise: -0.05, wave: 'sawtooth', vol: 0.75, slide: 1 },
  annoyed: { pitch: 0.88, gap: 95, len: 0.08, rise: -0.06, vol: 0.85 },
  smug: { pitch: 0.95, gap: 95, len: 0.1, rise: 0.04, slide: 0.98 },
  sleepy: { pitch: 0.76, gap: 150, len: 0.16, rise: -0.16, wave: 'sine', slide: 0.94, vol: 0.75 },
  thinking: { pitch: 0.94, gap: 110, len: 0.1, rise: 0.02 }, confused: { pitch: 0.97, gap: 100, rise: 0.02 },
  nervous: { pitch: 1.1, gap: 72, len: 0.06, wobble: 0.04, vol: 0.9 }, embarrassed: { pitch: 1.08, gap: 95, wobble: 0.03, vol: 0.85 },
  determined: { pitch: 0.98, gap: 80, len: 0.08, rise: 0.06, vol: 1.05 }, dizzy: { pitch: 1, gap: 100, wobble: 0.09, slide: 0.92 },
  singing: { pitch: 1.1, gap: 130, len: 0.18, wave: 'sine', rise: 0.1, wobble: 0.02 }
};

let playing: { stop: () => void } | null = null;

export function babble(track: { at: number; v: Viseme }[], opts: { feel?: ExpressionId; volume?: number } = {}) {
  playing?.stop();
  const o = voiceOut();
  if (!o) return;
  const tone: Tone = { ...PLAIN, ...(opts.feel ? TONES[opts.feel] : {}) };
  const { c, send } = o;
  const bus = c.createGain(); bus.gain.value = (opts.volume ?? 0.16) * tone.vol;
  const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = tone.wave === 'sawtooth' ? 1700 : 2600; filt.Q.value = 0.7;
  bus.connect(filt); send(filt, 0.1);
  const start = c.currentTime + 0.03, base = BASE * tone.pitch;
  const end = track[track.length - 1]?.at || 1;
  let last = -1, n = 0;
  for (const k of track) {
    const mul = PITCH[k.v];
    if (!mul || k.at - last < tone.gap) continue; // one sound per syllable-ish
    last = k.at;
    const at = start + k.at / 1000, phrase = k.at / end;
    // the melody of the line: rises or falls with the feeling, a lift on every third syllable
    const f = base * mul * (1 + tone.rise * phrase) * (1 + (n++ % 3 === 0 ? 0.03 : 0));
    const osc = c.createOscillator(); osc.type = tone.wave;
    osc.frequency.setValueAtTime(f * tone.slide, at);
    osc.frequency.exponentialRampToValueAtTime(f, at + tone.len * 0.45);
    if (tone.wobble) { // a trembling voice
      const lfo = c.createOscillator(), depth = c.createGain();
      lfo.frequency.value = 9; depth.gain.value = f * tone.wobble;
      lfo.connect(depth).connect(osc.frequency); lfo.start(at); lfo.stop(at + tone.len + 0.02);
    }
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(k.v === 'closed' ? 0.5 : 1, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + tone.len);
    osc.connect(g).connect(bus);
    osc.start(at); osc.stop(at + tone.len + 0.02);
  }
  playing = { stop: () => { try { bus.gain.setTargetAtTime(0, c.currentTime, 0.02); } catch { /* already gone */ } } };
}

export function hushVoice() { playing?.stop(); playing = null; }
