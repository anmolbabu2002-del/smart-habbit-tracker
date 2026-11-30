// Habit Lock settings: which apps (the 5 always, plus any you add) and the lock hours
// (at least 5 hours; changes start tomorrow; nothing can be loosened while apps are locked).
import { useEffect, useMemo, useState } from 'react';
import { LockSimple, MagnifyingGlass, Minus, Plus } from '@phosphor-icons/react';
import { Sheet } from './Sheet';
import { useApp } from '../lib/store';
import { LOCK_APPS, MIN_LOCK_MINUTES, fitHours, listApps, lockHours, setExtraApp, setLockHours, type PhoneApp } from '../lib/lock';
import { addDays, today } from '../lib/dates';
import { isNative } from '../lib/native';
import { play } from '../lib/sound';
import { toast } from '../lib/celebrate';

const Switch = ({ on }: { on: boolean }) => <span className={'switch' + (on ? ' on' : '')}><i /></span>;
export const clockText = (min: number) => {
  if (min >= 24 * 60) return 'midnight';
  const h = Math.floor(min / 60), m = min % 60, h12 = h % 12 || 12;
  return `${h12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`;
};
export const hoursText = (h: { start: number; end: number }) => `${clockText(h.start)} – ${clockText(h.end)}`;

export function LockedAppsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useApp();
  const [apps, setApps] = useState<PhoneApp[] | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => { if (open && isNative) listApps().then(setApps); }, [open]);
  const core = useMemo(() => new Set(LOCK_APPS.flatMap(a => a.pkgs)), []);
  const chosen = new Set((s.lock.extra || []).map(a => a.pkg));
  const list = (apps || []).filter(a => !core.has(a.pkg) && (!q || a.name.toLowerCase().includes(q.toLowerCase())));
  // chosen ones first
  list.sort((a, b) => Number(chosen.has(b.pkg)) - Number(chosen.has(a.pkg)));
  const toggle = (a: PhoneApp) => {
    const on = !chosen.has(a.pkg);
    if (!setExtraApp(a, on)) { play('locked'); toast('Apps can be taken off once today’s habits are done', 'lock'); return; }
    play(on ? 'toggle' : 'pop');
  };
  return (
    <Sheet open={open} onClose={onClose} title="Locked apps">
      <h3 className="field-label">Always locked</h3>
      <div className="la-core">{LOCK_APPS.map(a => <span key={a.name} className="la-chip"><LockSimple size={13} weight="fill" />{a.name}</span>)}</div>
      <h3 className="field-label">Add more {chosen.size > 0 && <small>{chosen.size} added</small>}</h3>
      {!isNative ? <p className="fine left">Works in the Android app.</p> : <>
        <div className="search"><MagnifyingGlass size={20} weight="bold" /><input placeholder="Search your apps…" value={q} onChange={e => setQ(e.target.value)} /></div>
        <div className="card set-group la-list">
          {apps === null ? <p className="fine">Finding your apps…</p> : list.length === 0 ? <p className="fine">No apps match.</p> : list.map(a => (
            <button key={a.pkg} type="button" className="set-row" onClick={() => toggle(a)}>
              {a.icon ? <img className="la-ico" src={a.icon} alt="" /> : <span className="la-ico" />}
              <span className="set-text"><b>{a.name}</b></span>
              <Switch on={chosen.has(a.pkg)} />
            </button>
          ))}
        </div>
      </>}
      <p className="fine">Locked during the lock hours until your habits are done, and during focus. Added apps can be taken off when apps aren’t locked.</p>
    </Sheet>
  );
}

export function LockHoursSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useApp();
  const next = lockHours(s, addDays(today(), 1)), now = lockHours(s);
  const [h, setH] = useState(next);
  useEffect(() => { if (open) setH(lockHours(s, addDays(today(), 1))); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (k: 'start' | 'end', d: number) => {
    const want = { ...h, [k]: h[k] + d };
    // moving the start keeps the length; the end can't come closer than 5 hours
    const f = k === 'start' ? fitHours(want.start, Math.max(want.end, want.start + MIN_LOCK_MINUTES)) : fitHours(h.start, want.end);
    if (f.start === h.start && f.end === h.end) { play('locked'); return; }
    play('tap'); setH(f);
  };
  const len = h.end - h.start;
  const save = () => {
    if (!setLockHours(h.start, h.end)) { play('locked'); toast('Lock hours can be changed once today’s habits are done', 'lock'); return; }
    play('pop'); toast(h.start === now.start && h.end === now.end ? 'Lock hours saved' : `From tomorrow: ${hoursText(h)}`, 'good'); onClose();
  };
  const Step = ({ k, label }: { k: 'start' | 'end'; label: string }) => (
    <div className="lh-row">
      <span>{label}</span>
      <button type="button" className="rp-step" aria-label={`${label} earlier`} onClick={() => move(k, -30)}><Minus size={18} weight="bold" /></button>
      <b>{clockText(h[k])}</b>
      <button type="button" className="rp-step" aria-label={`${label} later`} onClick={() => move(k, 30)}><Plus size={18} weight="bold" /></button>
    </div>
  );
  return (
    <Sheet open={open} onClose={onClose} title="Lock hours">
      <div className="card lh-card">
        <Step k="start" label="Starts" />
        <Step k="end" label="Ends" />
        <p className="lh-len">{Math.floor(len / 60)} h{len % 60 ? ` ${len % 60} min` : ''} a day</p>
      </div>
      <p className="fine">At least 5 hours, between 6 AM and midnight. Changes start tomorrow, and can’t be made while apps are locked.{(now.start !== next.start || now.end !== next.end) ? ` Today: ${hoursText(now)}.` : ''}</p>
      <button type="button" className="btn big block" onClick={save} disabled={!isNative}>Save</button>
    </Sheet>
  );
}

