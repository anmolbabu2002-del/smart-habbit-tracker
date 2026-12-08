// What every page of Noto's pad shares: its frame, the box you type or talk into, and manners.
import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Microphone } from '@phosphor-icons/react';
import { NotoCaption, NotoLive } from '../../components/NotoLive';
import type { NotoBrain } from '../../lib/noto/brain';
import type { ExpressionId, Gesture } from '../../lib/noto/face';
import { memoryOn, notes, remember } from '../../lib/noto/memory';
import { canListen, listenOnce } from '../../lib/noto/speech';
import { firstName } from '../../components/NotoCards';
import { onBack } from '../../lib/back';
import { toast } from '../../lib/celebrate';
import { startFocus } from '../../lib/focus';
import { iconFor } from '../../components/HabitIcon';
import { play } from '../../lib/sound';

export type Power = { exit: () => void; leave: () => void }; // back to the pad; out of Noto altogether

/** Who's asking: the first name, and Noto's notes if memory is on */
export const me = () => ({ name: firstName(), memory: memoryOn(), notes: memoryOn() ? notes().map(n => n.text) : [] });
export function keep(list: string[]) {
  const added = remember(list);
  if (added.length) toast(`Noto will remember: ${added.join(', ')}`);
}
/** The AI's answer, or our own if it's slow, offline or busy */
export async function orElse<T>(ask: Promise<T>, ms: number): Promise<T | null> {
  const late = new Promise<null>(r => setTimeout(() => r(null), ms));
  return Promise.race([ask.catch(() => null), late]);
}
export function begin(label: string, minutes: number, leave: () => void) {
  startFocus({ planned: minutes, label, icon: iconFor(label), lock: true });
  leave();
}
export const rise = (delay = 0) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.45, ease: [0.2, 0.8, 0.2, 1] as const } });

/** A full-screen power: its world behind, a way back, and the step in front */
export function Frame({ scene, back, children, tone, className = '' }: { scene: ReactNode; back: () => void; children: ReactNode; tone: string; className?: string }) {
  useEffect(() => onBack(() => { back(); return true; }), [back]);
  return (
    <motion.div className={`nx nx-${tone} ${className}`} initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
      <div className="nx-scene">{scene}</div>
      <button type="button" className="nx-back" onClick={() => { play('tap'); back(); }} aria-label="Back"><ArrowLeft size={24} weight="bold" /></button>
      <div className="nx-body">{children}</div>
    </motion.div>
  );
}

/** Noto at the top of a step, saying something */
export function Says({ brain, text, feel = 'happy', move = 'none', size = 104 }: { brain: NotoBrain; text: string; feel?: ExpressionId; move?: Gesture; size?: number }) {
  useEffect(() => { const t = setTimeout(() => void brain.say({ text, feel, gesture: move }), 250); return () => clearTimeout(t); }, [brain, text, feel, move]);
  return (
    <div className="nx-noto">
      <NotoLive brain={brain} size={size} />
      <p className="nx-say">{text}</p>
    </div>
  );
}
export { NotoCaption };

/** Type it or say it */
export function Field({ value, onChange, onSend, placeholder, max = 300, label }: { value: string; onChange: (s: string) => void; onSend?: () => void; placeholder: string; max?: number; label: string }) {
  const [hears, setHears] = useState(false), [on, setOn] = useState(false);
  useEffect(() => { void canListen().then(setHears); }, []);
  const hear = async () => {
    if (on) return;
    play('tap'); setOn(true);
    const said = await listenOnce(placeholder).catch(() => '');
    setOn(false);
    if (said) onChange((value ? value + ' ' : '') + said);
  };
  return (
    <div className="nx-field">
      <textarea rows={2} value={value} maxLength={max} placeholder={placeholder} aria-label={label} onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && onSend) { e.preventDefault(); if (value.trim()) onSend(); } }} />
      {onSend && value.trim()
        ? <button type="button" className="nx-field-go" onClick={onSend} aria-label="Next"><ArrowRight size={22} weight="bold" /></button>
        : hears && <button type="button" className={'nx-field-go mic' + (on ? ' on' : '')} onClick={() => void hear()} aria-label="Say it"><Microphone size={22} weight="fill" /></button>}
    </div>
  );
}
export const Dots = ({ text }: { text: string }) => <div className="nx-dots" role="status"><i /><i /><i /><span>{text}</span></div>;
