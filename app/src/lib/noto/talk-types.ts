// What Noto's replies are made of (shared by the conversation and its cards).
import type { ExpressionId, Gesture } from './face';

export type Line = { say: string; feel: ExpressionId; move: Gesture; point?: string[] }; // point: ids in the visual this line is about
export type PlanItem = { title: string; minutes: number; kind: 'focus' | 'task' | 'break' };
export type Card =
  | { type: 'focus'; label: string; minutes: number }
  | { type: 'habit'; name: string; time: string }
  | { type: 'plan'; items: PlanItem[] };
