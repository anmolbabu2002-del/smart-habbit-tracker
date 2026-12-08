// THE ONLY PLACE that builds what the app sends to Noto's AI.
// A message sends: what you typed in this conversation, your first name, which ritual you're in,
// the part of the day, and (unless you turned "Let Noto remember" off) the short notes Noto kept.
// Noto's voice sends only Noto's own lines and how to say them.
// Noto's pages send one thing each: the words typed there. The one exception is "Rate me": the
// habits you tick on that screen, and only those, with the days they were done (buildRate).
// Nothing else, ever: not your other habits, streaks, focus, screen time, reflections or anything
// else stored in the app. This file imports no app data (only types), and the build fails if that
// changes or if anything else could be sent (app/scripts/noto-privacy-check.mjs).
import type { Card, Line } from './talk-types';

// Noto's server runs on Cloudflare Workers (free), for the website and the Android app alike
export const NOTO_URL = 'https://ultradian-noto.notoooo.workers.dev/noto';
export const SENT_FIELDS = ['message', 'name', 'ritual', 'dayPart', 'history', 'memory', 'notes'] as const;
export const VOICE_FIELDS = ['speak'] as const; // plus `stream: true` when it's streamed
export type Ritual = 'chat' | 'huddle' | 'debrief' | 'stuck';
export type Turn = { role: 'user' | 'model'; text: string };
export type Outgoing = { message: string; name: string; ritual: Ritual; dayPart: string; history: Turn[]; memory: boolean; notes: string[] };

const RITUALS: Ritual[] = ['chat', 'huddle', 'debrief', 'stuck'];
const PARTS = ['morning', 'afternoon', 'evening', 'night'];
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');

export function dayPartOf(hour: number) { return hour < 5 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 22 ? 'evening' : 'night'; }

/** Builds the request from scratch, field by field, so nothing extra can ride along */
export function buildPayload(input: { message: unknown; name?: unknown; ritual?: unknown; dayPart?: unknown; history?: unknown; memory?: unknown; notes?: unknown }): Outgoing {
  const memory = input.memory === true;
  const history: Turn[] = Array.isArray(input.history)
    ? input.history.slice(-16).map((t: { role?: unknown; text?: unknown }) => ({ role: t && t.role === 'user' ? 'user' as const : 'model' as const, text: str(t && t.text, 1500) })).filter(t => t.text.trim())
    : [];
  return {
    message: str(input.message, 2000).trim(),
    name: str(input.name, 60).trim().split(/\s+/)[0].slice(0, 30), // first name only
    ritual: RITUALS.includes(input.ritual as Ritual) ? (input.ritual as Ritual) : 'chat',
    dayPart: PARTS.includes(input.dayPart as string) ? (input.dayPart as string) : '',
    history,
    memory,
    // notes only travel when memory is on: short plain strings, a handful at most
    notes: memory && Array.isArray(input.notes) ? input.notes.filter((n): n is string => typeof n === 'string').map(n => n.slice(0, 100)).filter(n => n.trim()).slice(-12) : []
  };
}

export type Reply = { lines: Line[]; cards: Card[]; remember: string[] };

async function post(url: string, body: object, ms: number) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  } finally { clearTimeout(timer); }
}

/** Sends one message to Noto */
export async function askNoto(url: string, input: Parameters<typeof buildPayload>[0]): Promise<Reply> {
  const { ok, data } = await post(url, buildPayload(input), 25000);
  if (!ok || !Array.isArray(data.lines)) throw new Error(data.error || 'Noto is busy');
  return { lines: data.lines, cards: Array.isArray(data.cards) ? data.cards : [], remember: Array.isArray(data.remember) ? data.remember.filter((r: unknown) => typeof r === 'string').slice(0, 2) : [] };
}

// ── Noto's pages ──
export type HabitFile = { id: string; name: string; plan: string; since: string; votes: number; done: string[]; missed: string[]; facts: string };
export type Rating = { headline: string; patterns: { title: string; text: string; good: boolean }[]; move: string; why: string };
export type Idea = { name: string; why: string; tiny: string; time: string; icon?: string };
export type FocusPlan = { label: string; minutes: number; first: string; done: string; says: string };
export type Kinder = { heard: string; true: string[]; step: string; serious: boolean };
export type Futures = { good: string[]; bad: string[]; call: string[] };
export const PAGE_FIELDS = {
  rate: ['do', 'name', 'habits'],
  habits: ['do', 'name', 'areas', 'wish', 'memory', 'notes'],
  focus: ['do', 'name', 'goal', 'answers', 'dayPart', 'memory', 'notes'],
  calm: ['do', 'name', 'thought', 'mood'],
  future: ['do', 'name', 'goal', 'memory', 'notes']
} as const;
const strs = (v: unknown, n: number, len: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map(x => x.trim().slice(0, len)).filter(Boolean).slice(0, n) : []);
const days = (v: unknown) => (Array.isArray(v) ? v.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-100) : []);

/** "Rate me": the ticked habits, and only those. A habit that isn't ticked is dropped here even if it was passed in. */
export function buildRate(input: { name?: unknown; picked: string[]; files: HabitFile[] }) {
  const { name } = buildPayload({ message: '', name: input.name });
  return {
    do: 'rate' as const, name,
    habits: input.files.filter(f => input.picked.includes(f.id)).slice(0, 12).map(f => ({
      name: str(f.name, 60), plan: str(f.plan, 60), since: days([f.since])[0] || '', votes: Math.max(0, Math.round(Number(f.votes)) || 0), done: days(f.done), missed: days(f.missed), facts: str(f.facts, 400)
    }))
  };
}
type PageInput = { name?: unknown; areas?: unknown; wish?: unknown; goal?: unknown; answers?: unknown; thought?: unknown; mood?: unknown; dayPart?: unknown; memory?: unknown; notes?: unknown };
/** The other pages: what was typed or tapped there (and Noto's notes, where a goal is discussed and memory is on) */
export function buildPage(kind: 'habits' | 'focus' | 'calm' | 'future', i: PageInput) {
  const { name, memory, notes, dayPart } = buildPayload({ message: '', name: i.name, memory: i.memory, notes: i.notes, dayPart: i.dayPart });
  if (kind === 'habits') return { do: kind, name, areas: strs(i.areas, 4, 30), wish: str(i.wish, 300).trim(), memory, notes };
  if (kind === 'calm') return { do: kind, name, thought: str(i.thought, 500).trim(), mood: str(i.mood, 30) };
  if (kind === 'future') return { do: kind, name, goal: str(i.goal, 300).trim(), memory, notes };
  const answers = (Array.isArray(i.answers) ? i.answers : []).slice(0, 2).map((a: { q?: unknown; a?: unknown }) => ({ q: str(a && a.q, 140), a: str(a && a.a, 140) }));
  return { do: kind, name, goal: str(i.goal, 300).trim(), answers, dayPart, memory, notes };
}
async function page<T>(body: object): Promise<T & { remember: string[] }> {
  const { ok, data } = await post(NOTO_URL, body, 28000);
  if (!ok || !data || data.error || data.lines) throw new Error(data?.error || 'Noto is busy');
  return { ...data, remember: strs(data.remember, 2, 100) };
}
export const rateMe = (i: Parameters<typeof buildRate>[0]) => page<Rating>(buildRate(i));
export const ideasFor = (i: PageInput) => page<{ says: string; habits: Idea[] }>(buildPage('habits', i));
export const focusStep = (i: PageInput) => page<{ ask?: { q: string; options: string[] }; plan?: FocusPlan }>(buildPage('focus', i));
export const kinder = (i: PageInput) => page<Kinder>(buildPage('calm', i));
export const futures = (i: PageInput) => page<Futures>(buildPage('future', i));

/** Noto's voice: only Noto's own lines (what it says and the feeling to say it with) */
export function buildSpeech(lines: unknown): { speak: { text: string; feel: string }[] } {
  const list = Array.isArray(lines) ? lines : [];
  return {
    speak: list.slice(0, 4).map((l: { text?: unknown; feel?: unknown }) => ({
      text: str(l && l.text, 240).trim(),
      feel: /^[a-z]{2,16}$/.test(str(l && l.feel, 16)) ? str(l && l.feel, 16) : 'happy'
    })).filter(l => l.text)
  };
}

/** Asks for Noto's voice saying these lines: a WAV (base64), or '' when there's none (offline, or
 *  the free limit) */
export async function voiceFor(url: string, lines: { text: string; feel: string }[], ms = 12000): Promise<string> {
  const body = buildSpeech(lines);
  if (!body.speak.length) return '';
  try {
    const { ok, data } = await post(url, body, ms);
    if (!ok || typeof data.audio !== 'string' || !data.audio) return '';
    return typeof data.rate === 'number' && data.rate > 0 ? wavOf(data.audio, Math.round(data.rate * CUTE)) : data.audio;
  } catch { return ''; }
}

/** Noto's voice, streamed: pieces of raw 16-bit mono PCM as Gemini makes them (Noto starts
 *  talking with the first one). Nothing comes out if there's no voice (offline, or the free limit). */
export async function* voiceStream(url: string, lines: { text: string; feel: string }[], firstMs = 8000): AsyncGenerator<{ pcm: Uint8Array; rate: number }> {
  const body = buildSpeech(lines);
  if (!body.speak.length) return;
  const ctrl = new AbortController();
  let timer = setTimeout(() => ctrl.abort(), firstMs);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, stream: true }), signal: ctrl.signal });
    if (!res.ok || !res.body) return;
    const reader = res.body.getReader(), dec = new TextDecoder();
    // the backup voice (Inworld) comes as a WAV file: read its header, then the sound as it arrives
    if ((res.headers.get('Content-Type') || '').startsWith('audio/wav')) {
      let head = new Uint8Array(0), rate = 0, first = true;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (first) { first = false; clearTimeout(timer); timer = setTimeout(() => ctrl.abort(), 60000); }
        if (rate) { yield { pcm: value, rate }; continue; }
        const joined = new Uint8Array(head.length + value.length); joined.set(head); joined.set(value, head.length); head = joined;
        const at = wavData(head);
        if (!at) continue;
        rate = at.rate;
        if (at.start < head.length) yield { pcm: head.subarray(at.start), rate };
      }
      return;
    }
    let buf = '', first = true;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i: number;
      while ((i = buf.search(/\r?\n\r?\n/)) >= 0) {
        const ev = buf.slice(0, i);
        buf = buf.slice(i).replace(/^\r?\n\r?\n/, '');
        const data = ev.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5)).join('');
        if (!data) continue;
        let parts: { inlineData?: { mimeType?: string; data?: string } }[] = [];
        try { parts = JSON.parse(data)?.candidates?.[0]?.content?.parts || []; } catch { continue; }
        for (const p of parts) {
          if (!p.inlineData?.data) continue;
          if (first) { first = false; clearTimeout(timer); timer = setTimeout(() => ctrl.abort(), 60000); } // then let it finish
          const s = atob(p.inlineData.data), pcm = new Uint8Array(s.length);
          for (let k = 0; k < s.length; k++) pcm[k] = s.charCodeAt(k);
          yield { pcm, rate: (Number((/rate=(\d+)/.exec(p.inlineData.mimeType || '') || [])[1]) || 24000) * CUTE };
        }
      }
    }
  } catch { /* offline or cut off: what arrived still plays */ } finally { clearTimeout(timer); }
}

// Gemini's voice is played a touch higher and quicker: cuter. (Its raw audio is simply played at a
// slightly higher sample rate.)
const CUTE = 1.06;

/** Where the sound starts in a WAV file, and its sample rate (null until the header has arrived) */
function wavData(b: Uint8Array): { start: number; rate: number } | null {
  if (b.length < 12) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.length);
  let rate = 0;
  for (let o = 12; o + 8 <= b.length;) {
    const id = String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]), size = v.getUint32(o + 4, true);
    if (id === 'fmt ' && o + 16 <= b.length) rate = v.getUint32(o + 12, true);
    if (id === 'data') return rate ? { start: o + 8, rate } : null;
    o += 8 + size + (size % 2);
  }
  return null;
}

/** Raw 16-bit mono PCM (base64) -> a WAV file (base64) the phone can play */
function wavOf(pcm64: string, rate: number) {
  const s = atob(pcm64), n = s.length, out = new Uint8Array(44 + n), v = new DataView(out.buffer);
  const tag = (o: number, t: string) => { for (let i = 0; i < 4; i++) out[o + i] = t.charCodeAt(i); };
  tag(0, 'RIFF'); v.setUint32(4, 36 + n, true); tag(8, 'WAVE'); tag(12, 'fmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); tag(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) out[44 + i] = s.charCodeAt(i);
  let bin = '';
  for (let i = 0; i < out.length; i += 0x8000) bin += String.fromCharCode(...out.subarray(i, i + 0x8000));
  return btoa(bin);
}
