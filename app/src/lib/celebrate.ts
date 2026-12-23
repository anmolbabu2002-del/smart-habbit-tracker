// Celebrations: big full-screen moments go into a queue (one at a time); small bursts of
// confetti and praise fire instantly where your finger is.
import { useSyncExternalStore } from 'react';

export type Party =
  | { kind: 'allDone'; streak: number; prev: number; best: boolean; evolvedTo?: number; due?: boolean; thaw?: boolean } // due: habits were due (not a rest day); thaw: the flame was in cryo
  | { kind: 'fresh'; who: string[]; days: number; streak: number; counted: boolean } // the first day, or starting over: days finished before, the streak now (counted: it starts today, else it waits)
  | { kind: 'freezeUsed'; days: string[]; streak: number; left: number }
  | { kind: 'streakLost'; was: number; on: string; frozen: string[]; best: number }
  | { kind: 'focus'; minutes: number; label: string; icon: string; weekMinutes: number; finished: boolean; proveHabitId?: string }
  | { kind: 'feat'; icon: string; title: string; text: string; kicker?: string }
  | { kind: 'evolve'; from: number; to: number }
  | { kind: 'perfectWeek'; weeks: number }
  | { kind: 'camp'; day: string; from: number } // the day's climb ends at a camp: from = the parts already seen
  | { kind: 'summit'; m: number; world?: number } // a place reached; world: a new world begins above it
  | { kind: 'gaveup'; minutes: number; planned: number; week: number };

let queue: Party[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());

export function party(p: Party) { queue = [...queue, p]; emit(); }
export function nextParty() { queue = queue.slice(1); emit(); }
export const useParty = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => queue[0]);

// ── Small effects ──
export type BurstOpts = { x: number; y: number; count?: number; colors?: string[]; power?: number; shapes?: ('rect' | 'circle' | 'star')[] };
type XY = { x: number; y: number };
type Fx = { burst: (o: BurstOpts) => void; rain: (ms?: number) => void; praise: (x: number, y: number, text: string, color?: string) => void; ring: (x: number, y: number, color: string) => void; spark: (from: XY, to: XY, color: string, ms: number) => void };
let fx: Fx | null = null;
export const registerFx = (f: Fx | null) => { fx = f; };
export const burst = (o: BurstOpts) => fx?.burst(o);
export const rain = (ms?: number) => fx?.rain(ms);
export const praise = (x: number, y: number, text: string, color?: string) => fx?.praise(x, y, text, color);

/** A ring of light running out of a point; a glowing spark flying from one place to another */
export const ring = (x: number, y: number, color: string) => fx?.ring(x, y, color);
export const spark = (from: XY, to: XY, color: string, ms: number) => fx?.spark(from, to, color, ms);

/** Centre of an element (for bursts from a button) */
export function centerOf(el: Element | null | undefined) {
  if (!el) return { x: innerWidth / 2, y: innerHeight / 2 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

const PRAISE = ['Nice!', 'Boom!', 'Crushed it!', 'Yes!', 'Awesome!', 'On fire!', 'Let’s go!', 'Smashed it!', 'Legend!', 'Unstoppable!'];
export const randomPraise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];

/** Ask the app to open the photo-proof camera for a habit */
export const requestProof = (habitId: string) => window.dispatchEvent(new CustomEvent('ultradian:prove', { detail: habitId }));

// ── Toasts ──
export type Toast = { id: number; text: string; tone?: 'default' | 'lock' | 'good'; action?: { label: string; run: () => void } };
let toasts: Toast[] = [];
const tsubs = new Set<() => void>();
export function toast(text: string, tone: Toast['tone'] = 'default', action?: Toast['action']) {
  const t = { id: Date.now() + Math.random(), text, tone, action };
  toasts = [...toasts.slice(-2), t];
  tsubs.forEach(f => f());
  setTimeout(() => dismissToast(t.id), action ? 4500 : 2800);
}
export function dismissToast(id: number) {
  toasts = toasts.filter(x => x.id !== id); tsubs.forEach(f => f());
}
export const useToasts = () => useSyncExternalStore(f => { tsubs.add(f); return () => tsubs.delete(f); }, () => toasts);
