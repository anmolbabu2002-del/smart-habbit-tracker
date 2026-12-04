// Noto's voice and ears.
// - Voice: Noto's lines acted out by Gemini's voice (asked for through lib/noto/ask.ts), played
//   here. While it plays, the mouth opens with the loudness of the sound. Lines Noto says often
//   (greetings, ritual openers) are kept on the phone after the first time.
// - Murmur: Noto's own cute sounds (voice.ts), used for quick reactions and whenever the voice
//   isn't available (offline, or the free daily limit).
// - Ears: Android's speech dialog (the app never records audio itself).
import { voiceOut } from '../sound';

export type VoiceMode = 'voice' | 'murmur' | 'off';
export function voiceMode(): VoiceMode {
  const m = localStorage.getItem('notoVoice');
  return m === 'murmur' || m === 'off' ? m : 'voice';
}
export function setVoiceMode(m: VoiceMode) { localStorage.setItem('notoVoice', m); }

// ── playing a clip ──
export type Clip = { duration: number; elapsed: () => number; level: () => number; done: Promise<void>; stop: () => void };
const PITCH = 1.06; // a touch higher and quicker: cuter
let current: Clip | null = null;

function b64ToBytes(b64: string) { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }

export async function playClip(b64: string): Promise<Clip | null> {
  stopClip();
  const o = voiceOut();
  if (!o) return null;
  const { c, send } = o;
  let buf: AudioBuffer;
  try { buf = await c.decodeAudioData(b64ToBytes(b64).buffer); } catch { return null; }
  const src = c.createBufferSource();
  src.buffer = buf; src.playbackRate.value = PITCH;
  const an = c.createAnalyser(); an.fftSize = 512;
  const gain = c.createGain(); gain.gain.value = 1.15;
  src.connect(an).connect(gain); send(gain, 0.05);
  const data = new Float32Array(an.fftSize);
  const start = c.currentTime + 0.02;
  let finish = () => {};
  const done = new Promise<void>(r => { finish = r; });
  src.onended = () => finish();
  src.start(start);
  const clip: Clip = {
    duration: buf.duration / PITCH,
    elapsed: () => Math.max(0, c.currentTime - start),
    level: () => { an.getFloatTimeDomainData(data); let s = 0; for (const v of data) s += v * v; return Math.min(1, Math.sqrt(s / data.length) * 7); },
    done,
    stop: () => { try { src.stop(); } catch { /* not started */ } finish(); }
  };
  return (current = clip);
}
export function stopClip() { current?.stop(); current = null; }

// ── lines Noto says often, kept on the phone ──
const CACHE = 'noto-voice-1';
const keyOf = (lines: { text: string; feel: string }[]) => 'https://noto.voice/' + encodeURIComponent(lines.map(l => l.feel + ':' + l.text).join('|').slice(0, 600));
export async function cachedVoice(lines: { text: string; feel: string }[]): Promise<string> {
  try { const r = await (await caches.open(CACHE)).match(keyOf(lines)); return r ? await r.text() : ''; } catch { return ''; }
}
export async function keepVoice(lines: { text: string; feel: string }[], b64: string) {
  try { await (await caches.open(CACHE)).put(keyOf(lines), new Response(b64)); } catch { /* no cache storage: fine */ }
}

// ── ears ──
type Plugin = { listen: (o: { prompt: string }) => Promise<{ text: string }>; available: () => Promise<{ listen: boolean }> };
const plugin = (): Plugin | null => {
  const c = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; Plugins?: Record<string, unknown> } }).Capacitor;
  return c?.isNativePlatform?.() && c.Plugins?.NotoVoice ? (c.Plugins.NotoVoice as Plugin) : null;
};

/** Can Noto hear you on this device? */
export async function canListen(): Promise<boolean> {
  const p = plugin();
  if (p) { try { return (await p.available()).listen; } catch { return false; } }
  return typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);
}

/** Listens once and returns what was said ('' if nothing) */
export async function listenOnce(prompt = 'Talk to Noto'): Promise<string> {
  stopClip();
  const p = plugin();
  if (p) { const r = await p.listen({ prompt }); return (r.text || '').trim(); }
  type Rec = { lang: string; interimResults: boolean; maxAlternatives: number; start: () => void; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onerror: () => void; onend: () => void };
  const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  const R = W.SpeechRecognition || W.webkitSpeechRecognition;
  if (!R) return '';
  return new Promise(res => {
    const r = new R();
    let text = '';
    r.lang = navigator.language || 'en-US'; r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = e => { text = e.results[0][0].transcript; };
    r.onerror = () => res('');
    r.onend = () => res(text.trim());
    r.start();
  });
}
