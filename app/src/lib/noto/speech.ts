// Noto's voice and ears, on the phone:
// - speaking: the phone's own text-to-speech (NotoVoicePlugin on Android, the browser's voice on
//   the web), pitched up a little. Word-by-word timings keep the mouth in step with the voice.
// - listening: Android's speech dialog (the app never records audio itself).
// Nothing here goes to Noto's AI; what you say is typed into the box for you to send.

export type VoiceMode = 'voice' | 'murmur' | 'off';
export type VoiceLine = { onRange: (cb: (charIndex: number) => void) => void; done: Promise<void>; stop: () => void };

type Handle = { remove: () => void };
type Plugin = {
  speak: (o: { text: string; id: string; pitch: number; rate: number }) => Promise<unknown>;
  stop: () => Promise<unknown>;
  listen: (o: { prompt: string }) => Promise<{ text: string }>;
  available: () => Promise<{ speak: boolean; listen: boolean }>;
  addListener: (e: string, cb: (d: { id: string; start?: number }) => void) => Promise<Handle> | Handle;
};
const plugin = (): Plugin | null => {
  const c = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; Plugins?: Record<string, unknown> } }).Capacitor;
  return c?.isNativePlatform?.() && c.Plugins?.NotoVoice ? (c.Plugins.NotoVoice as Plugin) : null;
};

const PITCH = 1.35, RATE = 1.05;
// browsers load their voices lazily: ask early so the first line can use one
if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.getVoices();
let seq = 0;
let current: VoiceLine | null = null;

export function voiceMode(): VoiceMode {
  const m = localStorage.getItem('notoVoice');
  return m === 'murmur' || m === 'off' ? m : 'voice';
}
export function setVoiceMode(m: VoiceMode) { localStorage.setItem('notoVoice', m); }

/** Starts saying a line out loud; null when there's no voice to use (then Noto murmurs instead) */
export function speakLine(text: string): VoiceLine | null {
  current?.stop();
  let onRange: ((i: number) => void) | null = null;
  let finish = () => {};
  const done = new Promise<void>(r => { finish = r; });
  const p = plugin();
  if (p) {
    const id = 'noto' + ++seq;
    const handles: Handle[] = [];
    let over = false;
    const end = () => { if (over) return; over = true; handles.forEach(h => h.remove()); finish(); };
    Promise.all([
      p.addListener('range', d => { if (d.id === id && d.start != null) onRange?.(d.start); }),
      p.addListener('done', d => { if (d.id === id) end(); })
    ]).then(hs => { handles.push(...hs); if (over) hs.forEach(h => h.remove()); return p.speak({ text, id, pitch: PITCH, rate: RATE }); }).catch(end);
    return (current = { onRange: cb => { onRange = cb; }, done, stop: () => { void p.stop().catch(() => {}); end(); } });
  }
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  if (synth && typeof SpeechSynthesisUtterance !== 'undefined' && synth.getVoices().length) {
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = PITCH; u.rate = RATE;
    u.onboundary = e => onRange?.(e.charIndex);
    u.onend = u.onerror = () => finish();
    synth.cancel(); synth.speak(u);
    return (current = { onRange: cb => { onRange = cb; }, done, stop: () => { synth.cancel(); finish(); } });
  }
  return null;
}

export function stopSpeaking() { current?.stop(); current = null; }

/** Can Noto hear you on this device? */
export async function canListen(): Promise<boolean> {
  const p = plugin();
  if (p) { try { return (await p.available()).listen; } catch { return false; } }
  return typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);
}

/** Listens once and returns what was said ('' if nothing) */
export async function listenOnce(prompt = 'Talk to Noto'): Promise<string> {
  stopSpeaking();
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
