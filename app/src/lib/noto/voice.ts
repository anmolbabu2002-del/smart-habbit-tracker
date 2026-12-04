// Noto's own little voice: soft, pitched syllable blips (like a cartoon character murmuring),
// made on the phone and timed to the mouth. No recording, nothing sent anywhere.
import { voiceOut } from '../sound';
import type { Viseme } from './face';

// each mouth shape gets its own pitch and colour, so words have a melody
const PITCH: Partial<Record<Viseme, number>> = { open: 1, wide: 1.26, mid: 1.12, round: 0.84, pucker: 0.78, teeth: 1.18, closed: 0.92 };
const BASE = 392; // G4: bright but not squeaky

let playing: { stop: () => void } | null = null;

export function babble(track: { at: number; v: Viseme }[], opts: { pitch?: number; volume?: number } = {}) {
  playing?.stop();
  const o = voiceOut();
  if (!o) return;
  const { c, send } = o;
  const bus = c.createGain(); bus.gain.value = opts.volume ?? 0.16;
  const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2600; tone.Q.value = 0.7;
  bus.connect(tone); send(tone, 0.1);
  const start = c.currentTime + 0.03, base = BASE * (opts.pitch ?? 1);
  let last = -1, n = 0;
  // a gentle melody across the line: rises a little, falls at the end (or rises for a question)
  const end = track[track.length - 1]?.at || 1;
  for (const k of track) {
    const mul = PITCH[k.v];
    if (!mul || k.at - last < 85) continue; // one blip per syllable-ish
    last = k.at;
    const at = start + k.at / 1000, phrase = k.at / end;
    const f = base * mul * (1 + 0.06 * Math.sin(phrase * Math.PI)) * (1 + (n++ % 3 === 0 ? 0.03 : 0)) * (phrase > 0.85 ? 0.94 : 1);
    const osc = c.createOscillator(); osc.type = 'triangle';
    osc.frequency.setValueAtTime(f * 1.04, at);
    osc.frequency.exponentialRampToValueAtTime(f, at + 0.04);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(k.v === 'closed' ? 0.5 : 1, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.085);
    osc.connect(g).connect(bus);
    osc.start(at); osc.stop(at + 0.1);
  }
  playing = { stop: () => { try { bus.gain.setTargetAtTime(0, c.currentTime, 0.02); } catch { /* already gone */ } } };
}

export function hushVoice() { playing?.stop(); playing = null; }
