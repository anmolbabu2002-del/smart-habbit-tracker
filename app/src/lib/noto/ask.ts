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

export type Reply = { lines: Line[]; cards: Card[]; remember: string[]; show: Visual | null };

/** A visual Noto shows while it talks (drawn by components/NotoVisual.tsx) */
export type VisualItem = { id: string; label: string; note: string; group: number; value: number | null; minutes: number | null; to: string[]; points: string[]; tone: 'key' | 'good' | 'bad' | 'plain'; act: 'ask' | 'focus' | 'habit' | 'none'; ask: string };
export type Visual = { kind: 'grid' | 'timeline' | 'choice' | 'loop' | 'flow' | 'ladder' | 'bars' | 'scale' | 'checklist'; title: string; items: VisualItem[]; groups: string[]; unit: string; low: string; high: string };
const KINDS = ['grid', 'timeline', 'choice', 'loop', 'flow', 'ladder', 'bars', 'scale', 'checklist'];
function visualOf(v: unknown): Visual | null {
  const x = v as Visual | null;
  if (!x || typeof x !== 'object' || !KINDS.includes(x.kind) || !Array.isArray(x.items)) return null;
  const items = x.items.filter(i => i && typeof i.id === 'string' && typeof i.label === 'string').map(i => ({ ...i, note: str(i.note, 90), to: Array.isArray(i.to) ? i.to : [], points: Array.isArray(i.points) ? i.points : [], ask: str(i.ask, 60) }));
  return { ...x, title: str(x.title, 60), items, groups: Array.isArray(x.groups) ? x.groups : [], unit: str(x.unit, 16), low: str(x.low, 24), high: str(x.high, 24) };
}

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
  return { lines: data.lines, show: visualOf(data.show), cards: Array.isArray(data.cards) ? data.cards : [], remember: Array.isArray(data.remember) ? data.remember.filter((r: unknown) => typeof r === 'string').slice(0, 2) : [] };
}

// ── Noto's powers: live conversations where the AI also runs the screen ──
export type Part = 'rate' | 'habits' | 'focus' | 'calm' | 'future' | 'call' | 'story' | 'raise' | 'next';
export type LiveTurn = { me: boolean; text: string };
export type HabitFile = { id: string; name: string; plan: string; since: string; votes: number; done: string[]; missed: string[]; facts: string };
export type Show = { weekdays?: number[]; from?: string; to?: string; habits?: string[] };
export type Stop = { title: string; say: string; feel: Line['feel']; move: Line['move']; good: boolean; show: Show };
export type Fix = { text: string; why: string };
export type Idea = { name: string; why: string; tiny: string; time: string; icon?: string };
export type FocusStep = { label: string; minutes: number; first: string; done: string };
export type Exercise = { kind: 'breathe' | 'unclench' | 'ground' | 'release' | 'rewrite'; in: number; out: number; rounds: number; text: string; lines: string[] };
export type Beat = { when: string; text: string; mood: string; pic: string };
export type Live = {
  lines: Line[]; options: string[]; remember: string[];
  stops?: Stop[]; fix?: Fix | null; cards?: Idea[]; steps?: FocusStep[]; exercise?: Exercise | null; serious?: boolean;
  show?: Visual | null; good?: string[]; bad?: string[]; items?: string[]; beat?: Beat; go?: { label: string; minutes: number } | null;
};
export const LIVE_FIELDS: Record<Part, readonly string[]> = {
  rate: ['do', 'part', 'name', 'turns', 'habits', 'found', 'last'],
  habits: ['do', 'part', 'name', 'turns', 'memory', 'notes'],
  focus: ['do', 'part', 'name', 'turns', 'dayPart', 'memory', 'notes'],
  calm: ['do', 'part', 'name', 'turns'],
  future: ['do', 'part', 'name', 'turns', 'memory', 'notes'],
  call: ['do', 'part', 'name', 'turns', 'side', 'memory', 'notes'],
  story: ['do', 'part', 'name', 'turns', 'memory', 'notes'],
  raise: ['do', 'part', 'name', 'turns', 'habit', 'past'],
  next: ['do', 'part', 'name', 'turns', 'habits']
};
const strs = (v: unknown, n: number, len: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map(x => x.trim().slice(0, len)).filter(Boolean).slice(0, n) : []);
const days = (v: unknown) => (Array.isArray(v) ? v.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-100) : []);
export type LiveInput = { name?: unknown; turns?: unknown; picked?: string[]; files?: HabitFile[]; found?: unknown; last?: unknown; dayPart?: unknown; side?: unknown; memory?: unknown; notes?: unknown; habit?: unknown; past?: unknown; names?: unknown };

/** What one of Noto's powers sends: the conversation there, and that power's own fields. "Rate me"
 *  sends the ticked habits, and only those: one that isn't ticked is dropped even if passed in. */
export function buildLive(part: Part, i: LiveInput) {
  const { name, memory, notes, dayPart } = buildPayload({ message: '', name: i.name, memory: i.memory, notes: i.notes, dayPart: i.dayPart });
  const turns = (Array.isArray(i.turns) ? i.turns : []).slice(-24).map((t: LiveTurn) => ({ me: !!(t && t.me === true), text: str(t && t.text, 700) })).filter(t => t.text.trim());
  const base = { do: 'live' as const, part, name, turns };
  if (part === 'calm') return base;
  // Reflection's 1% step: only the one habit's name (and its earlier names), or only habit names
  if (part === 'raise') return { ...base, habit: str(i.habit, 60), past: strs(i.past, 6, 60) };
  if (part === 'next') return { ...base, habits: strs(i.names, 12, 60) };
  if (part === 'rate') {
    const picked = i.picked || [], files = (i.files || []).filter(f => picked.includes(f.id)).slice(0, 12);
    return {
      ...base, found: files.length ? strs(i.found, 8, 220) : [], last: files.length ? str(i.last, 260) : '',
      habits: files.map(f => ({ name: str(f.name, 60), plan: str(f.plan, 60), since: days([f.since])[0] || '', votes: Math.max(0, Math.round(Number(f.votes)) || 0), done: days(f.done), missed: days(f.missed), facts: str(f.facts, 400) }))
    };
  }
  if (part === 'focus') return { ...base, dayPart, memory, notes };
  if (part === 'call') return { ...base, side: i.side === 'bad' ? 'bad' : 'good', memory, notes };
  return { ...base, memory, notes };
}
/** Reflection, after a tap: three better versions of one habit ('raise'), or three new habits ('next') */
export async function suggest(part: 'raise' | 'next', i: LiveInput): Promise<{ picks: string[]; ideas: { name: string; why: string }[] }> {
  const { ok, data } = await post(NOTO_URL, buildLive(part, { ...i, turns: [{ me: true, text: 'Suggest' }] }), 30000);
  const picks = strs(data?.picks, 3, 32), ideas = (Array.isArray(data?.ideas) ? data.ideas : []).map((x: { name?: unknown; why?: unknown }) => ({ name: str(x && x.name, 32).trim(), why: str(x && x.why, 90).trim() })).filter((x: { name: string }) => x.name).slice(0, 3);
  if (!ok || !data || data.error || (part === 'raise' ? picks.length < 2 : ideas.length < 2)) throw new Error(data?.error || 'Noto is busy');
  return { picks, ideas };
}
export async function live(part: Part, i: LiveInput): Promise<Live> {
  const { ok, data } = await post(NOTO_URL, buildLive(part, i), 30000);
  if (!ok || !data || data.error || !Array.isArray(data.lines) || !data.lines.length) throw new Error(data?.error || 'Noto is busy');
  return { ...data, show: visualOf(data.show), options: strs(data.options, 4, 60), remember: strs(data.remember, 2, 100) };
}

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
