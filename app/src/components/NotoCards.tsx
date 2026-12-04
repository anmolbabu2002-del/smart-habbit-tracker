// The cards Noto hands you in a conversation. Nothing happens until you tap: the phone does the
// work itself, with its own data (the AI never sees your habits).
import { useState } from 'react';
import { Timer, Plus, Check, Play, Coffee, ListChecks, PushPin } from '@phosphor-icons/react';
import type { Card, PlanItem } from '../lib/noto/talk-types';
import { getState, useApp } from '../lib/store';
import { saveHabit } from '../lib/actions';
import { startFocus } from '../lib/focus';
import { iconFor, colorFor, HabitIcon } from './HabitIcon';
import { play } from '../lib/sound';
import { toast } from '../lib/celebrate';

const clock = (min: number) => { const h = Math.floor(min / 60) % 24, m = min % 60; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const hhmm = (t: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t); return m ? +m[1] * 60 + +m[2] : null; };

export type CardDone = (what: 'focus' | 'habit' | 'plan', detail: string) => void;

export function NotoCard({ card, onDone }: { card: Card; onDone: CardDone }) {
  if (card.type === 'focus') return <FocusCard label={card.label} minutes={card.minutes} onDone={onDone} />;
  if (card.type === 'habit') return <HabitCard name={card.name} time={card.time} onDone={onDone} />;
  return <PlanCard items={card.items} onDone={onDone} />;
}

function FocusCard({ label, minutes, onDone }: { label: string; minutes: number; onDone: CardDone }) {
  const busy = !!useApp().focus.active;
  return (
    <div className="nc">
      <span className="nc-ico orange"><Timer size={22} weight="fill" /></span>
      <span className="nc-text"><small>Focus session</small><b>{label}</b><small>{minutes} min{busy ? ' · a session is already running' : ''}</small></span>
      <button type="button" className="nc-go" disabled={busy} onClick={() => { startFocus({ planned: minutes, label, icon: iconFor(label), lock: true }); onDone('focus', label); }}>
        <Play size={16} weight="fill" /> Start
      </button>
    </div>
  );
}

function HabitCard({ name, time, onDone }: { name: string; time: string; onDone: CardDone }) {
  const exists = useApp().habits.some(h => h.name.trim().toLowerCase() === name.trim().toLowerCase());
  const [added, setAdded] = useState(false);
  const icon = iconFor(name), at = hhmm(time);
  const add = () => {
    if (saveHabit({ name, icon, color: colorFor(icon), at })) { play('add'); setAdded(true); toast(`${name} added to your habits`, 'good'); onDone('habit', name); }
  };
  return (
    <div className="nc">
      <span className="nc-ico"><HabitIcon icon={icon} color={colorFor(icon)} size={26} /></span>
      <span className="nc-text"><small>New habit</small><b>{name}</b><small>Every day{at != null ? ' at ' + clock(at) : ''}</small></span>
      {added || exists
        ? <span className="nc-done"><Check size={16} weight="bold" /> {added ? 'Added' : 'You have it'}</span>
        : <button type="button" className="nc-go" onClick={add}><Plus size={16} weight="bold" /> Add</button>}
    </div>
  );
}

// ── the day plan: a timeline from the next 5 minutes, focus blocks start with one tap ──
export function startOfPlan(now = new Date()) { return Math.ceil((now.getHours() * 60 + now.getMinutes() + 1) / 5) * 5; }

export function PlanCard({ items, onDone, start: start0, pinned }: { items: PlanItem[]; onDone?: CardDone; start?: number; pinned?: boolean }) {
  const busy = !!useApp().focus.active;
  const [start] = useState(() => start0 ?? startOfPlan());
  const [kept, setKept] = useState(false);
  let t = start;
  const rows = items.map(i => { const at = t; t += i.minutes; return { ...i, at }; });
  const keep = () => {
    try { localStorage.setItem('notoPlan', JSON.stringify({ day: new Date().toDateString(), start, items })); } catch { /* full */ }
    play('add'); setKept(true); onDone?.('plan', `${items.length} items`);
  };
  return (
    <div className="nc plan">
      <div className="nc-plan-head"><ListChecks size={20} weight="bold" /> <b>{pinned ? "Today's plan" : 'Your plan'}</b><small>{clock(start)} to {clock(t)}</small></div>
      <ol className="nc-plan">
        {rows.map((r, i) => (
          <li key={i} className={'k-' + r.kind}>
            <span className="nc-at">{clock(r.at)}</span>
            <span className="nc-dot">{r.kind === 'break' ? <Coffee size={13} weight="fill" /> : r.kind === 'focus' ? <Timer size={13} weight="fill" /> : <Check size={13} weight="bold" />}</span>
            <span className="nc-what"><b>{r.title}</b><small>{r.minutes} min{r.kind === 'focus' ? ' focus' : ''}</small></span>
            {r.kind === 'focus' && <button type="button" className="nc-go sm" disabled={busy} onClick={() => { startFocus({ planned: Math.max(15, r.minutes), label: r.title, icon: iconFor(r.title), lock: true }); onDone?.('focus', r.title); }}><Play size={13} weight="fill" /> Start</button>}
          </li>
        ))}
      </ol>
      {!pinned && (kept
        ? <span className="nc-done wide"><Check size={16} weight="bold" /> Kept as today's plan</span>
        : <button type="button" className="nc-keep" onClick={keep}><PushPin size={16} weight="fill" /> Keep as today's plan</button>)}
    </div>
  );
}

/** Today's kept plan, if there is one */
export function keptPlan(): { start: number; items: PlanItem[] } | null {
  try {
    const p = JSON.parse(localStorage.getItem('notoPlan') || 'null');
    return p && p.day === new Date().toDateString() && Array.isArray(p.items) ? p : null;
  } catch { return null; }
}

export const firstName = () => (getState().name || '').trim().split(/\s+/)[0];
