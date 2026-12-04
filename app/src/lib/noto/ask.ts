// THE ONLY PLACE that builds what the app sends to Noto's AI.
// It sends: what you typed in this conversation, your first name, the coaching style, which
// ritual you're in and the part of the day. Nothing else, ever: not your habits, streaks, focus,
// screen time, reflections or anything else stored in the app.
// Kept deliberately separate: this file imports no app data (only types), and the build fails
// if that changes or if anything other than these fields could be sent
// (app/scripts/noto-privacy-check.mjs).
import type { Card, Line } from './talk-types';

export const NOTO_PATH = '/.netlify/functions/noto';
export const SENT_FIELDS = ['message', 'name', 'style', 'ritual', 'dayPart', 'history'] as const;
export type Ritual = 'chat' | 'huddle' | 'debrief' | 'stuck';
export type Style = 'supportive' | 'professional' | 'savage';
export type Turn = { role: 'user' | 'model'; text: string };
export type Outgoing = { message: string; name: string; style: Style; ritual: Ritual; dayPart: string; history: Turn[] };

const STYLES: Style[] = ['supportive', 'professional', 'savage'];
const RITUALS: Ritual[] = ['chat', 'huddle', 'debrief', 'stuck'];
const PARTS = ['morning', 'afternoon', 'evening', 'night'];
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');

export function dayPartOf(hour: number) { return hour < 5 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 22 ? 'evening' : 'night'; }

/** Builds the request from scratch, field by field, so nothing extra can ride along */
export function buildPayload(input: { message: unknown; name?: unknown; style?: unknown; ritual?: unknown; dayPart?: unknown; history?: unknown }): Outgoing {
  const history: Turn[] = Array.isArray(input.history)
    ? input.history.slice(-16).map((t: { role?: unknown; text?: unknown }) => ({ role: t && t.role === 'user' ? 'user' as const : 'model' as const, text: str(t && t.text, 1500) })).filter(t => t.text.trim())
    : [];
  return {
    message: str(input.message, 2000).trim(),
    name: str(input.name, 60).trim().split(/\s+/)[0].slice(0, 30), // first name only
    style: STYLES.includes(input.style as Style) ? (input.style as Style) : 'supportive',
    ritual: RITUALS.includes(input.ritual as Ritual) ? (input.ritual as Ritual) : 'chat',
    dayPart: PARTS.includes(input.dayPart as string) ? (input.dayPart as string) : '',
    history
  };
}

export type Reply = { lines: Line[]; cards: Card[] };

/** Sends one message; remembers exactly what was sent so you can look at it (What Noto sends) */
export async function askNoto(url: string, input: Parameters<typeof buildPayload>[0]): Promise<Reply> {
  const body = buildPayload(input);
  try { localStorage.setItem('notoLastSent', JSON.stringify({ at: Date.now(), body })); } catch { /* storage full: not important */ }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !Array.isArray(data.lines)) throw new Error(data.error || 'Noto is busy');
    return { lines: data.lines, cards: Array.isArray(data.cards) ? data.cards : [] };
  } finally { clearTimeout(timer); }
}

export function lastSent(): { at: number; body: Outgoing } | null {
  try { return JSON.parse(localStorage.getItem('notoLastSent') || 'null'); } catch { return null; }
}
