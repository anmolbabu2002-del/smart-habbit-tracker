// Reflection: getting 1% better every day (Atomic Habits). One card each evening (see lib/improve.ts):
// a habit still open gets a time and place for tomorrow (never miss twice); a clean day offers one
// small step for a habit that's been steady for a week. Below it, the record of steps taken so far.
// Older notes from the nightly questions stay readable. Everything stays on the phone.
import { useMemo, useState } from 'react';
import { Check, Trash, CaretRight, Alarm as AlarmIcon } from '@phosphor-icons/react';
import { AnimatePresence } from 'motion/react';
import { useApp } from '../../lib/store';
import { journal, type Entry } from '../../lib/reflect';
import { pendingHabits, requiredHabits } from '../../lib/lock';
import { inCryo } from '../../lib/streak';
const clockText = (m: number) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
import { addDays, nowDate, parseYmd, today } from '../../lib/dates';
import { MAX_SAME_ALARM, alarmsOn, daysToSteady, improveOf, journeys, notNow, offerFor, planOf, planTomorrow, plansKept, slipped, stepBackOf, steady, takeStep, type Offer } from '../../lib/improve';
import { play } from '../../lib/sound';
import { toast } from '../../lib/celebrate';
import { haptic } from '../../lib/native';
import { HabitIcon } from '../../components/HabitIcon';
import { askToNotify } from '../../components/Reminder';
import { Page } from './Page';
import type { Habit, State } from '../../lib/types';

export const htmlToText = (html: string) => {
  const d = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|li|blockquote)>/gi, '\n'), 'text/html');
  return (d.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
};

const EVENING = 18;
const TIMES: [string, number][] = [['Morning', 7 * 60], ['Midday', 12 * 60 + 30], ['After work', 18 * 60], ['Evening', 20 * 60]];
const shortDay = (d: string) => parseYmd(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const planText = (p: { at?: number; place?: string }) => [p.at != null ? clockText(p.at) : '', p.place || ''].filter(Boolean).join(' · ');
const names = (hs: Habit[]) => hs.length === 1 ? hs[0].name.trim() : `${hs.slice(0, -1).map(h => h.name.trim()).join(', ')} and ${hs[hs.length - 1].name.trim()}`;

/** Pick a time: a few common ones, or your own */
function When({ at, onPick }: { at?: number; onPick: (m: number) => void }) {
  const own = at != null && !TIMES.some(([, m]) => m === at);
  return (
    <div className="rf-times">
      {TIMES.map(([l, m]) => <button key={l} type="button" className={'rf-time' + (at === m ? ' on' : '')} onClick={() => { play('tap'); onPick(m); }}><b>{l}</b><small>{clockText(m)}</small></button>)}
      <label className={'rf-time own' + (own ? ' on' : '')}><b>Other</b>
        <input type="time" value={own ? `${String(Math.floor(at! / 60)).padStart(2, '0')}:${String(at! % 60).padStart(2, '0')}` : ''}
          onChange={e => { const [h, m] = e.target.value.split(':').map(Number); if (!Number.isNaN(h)) onPick(h * 60 + (m || 0)); }} />
      </label>
    </div>
  );
}

export function Reflection({ onBack }: { onBack: () => void }) {
  const s = useApp();
  const entries = journal.use();
  const t = today(), evening = nowDate().getHours() >= EVENING;
  const req = requiredHabits(s), open = pendingHabits(s), clean = open.length === 0;
  const imp = improveOf(s), checked = imp.checked === t;
  const [again, setAgain] = useState(false);
  const offer = useMemo(() => (clean ? offerFor(s, t) : null), [clean, t, checked]); // eslint-disable-line react-hooks/exhaustive-deps
  const steps = journeys(s), kept = plansKept(s, t);
  const notes = entries.filter(e => e.template !== 'week').sort((a, b) => b.date - a.date);
  const [showNotes, setShowNotes] = useState(false);
  const [reading, setReading] = useState<Entry | null>(null);

  let card;
  if (!clean && !evening) card = <TodaySoFar s={s} req={req} open={open} />;
  else if (!clean && (!checked || again)) card = <Slips s={s} open={open} onDone={() => setAgain(false)} />;
  else if (clean && offer && !checked) card = <Step offer={offer} />;
  else card = <Settled s={s} clean={clean} onChange={!clean ? () => { play('tap'); setAgain(true); } : undefined} />;

  return (
    <Page title="Reflection" onBack={onBack}>
      <p className="rf-lede">Get 1% better every day. Small steps, kept, compound.</p>
      {card}

      {(steps.length > 0 || kept.of > 0) && <>
        <h2 className="section-title">Your 1% steps</h2>
        <section className="card rf-list">
          {steps.map(j => (
            <div key={j.h.id} className="rf-item">
              <span className="rf-ico" style={{ background: `var(--${j.h.color}-soft)` }}><HabitIcon icon={j.h.icon} color={j.h.color} size={20} /></span>
              <span className="rf-item-t"><b>{j.chain}</b><small>{[j.time != null && `at ${clockText(j.time)}`, j.after && `after ${j.after.name.trim()}`, `since ${shortDay(j.since)}`].filter(Boolean).join(' · ')}</small></span>
            </div>
          ))}
          {kept.of > 0 && <div className="rf-item rf-kept"><span className="rf-ico"><Check size={16} weight="bold" /></span><span className="rf-item-t"><b>{kept.kept} of {kept.of} plans kept</b><small>Times you set after a slip, and did it</small></span></div>}
        </section>
      </>}

      {notes.length > 0 && <>
        <button type="button" className="link rf-notes-link" onClick={() => { play('tap'); setShowNotes(v => !v); }}>{showNotes ? 'Hide older notes' : `Older notes (${notes.length})`}</button>
        {showNotes && <section className="card rf-list">
          {notes.map(e => (
            <button key={e.date} type="button" className="rf-item rf-note" onClick={() => { play('tap'); setReading(e); }}>
              <span className="rf-item-t"><small>{new Date(e.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</small><b>{e.fields?.question || e.title || 'Untitled'}</b></span>
              <CaretRight size={14} weight="bold" />
            </button>
          ))}
        </section>}
      </>}

      <AnimatePresence>{reading && <Note key="note" entry={reading} onClose={() => setReading(null)} />}</AnimatePresence>
    </Page>
  );
}

/** Before the evening: how today is going, and any plan made for it last night */
function TodaySoFar({ s, req, open }: { s: State; req: Habit[]; open: Habit[] }) {
  const planned = req.map(h => ({ h, p: planOf(s, h.id) })).filter(x => x.p);
  return (
    <section className="card rf-card">
      <span className="rf-eyebrow">Today</span>
      <h2 className="rf-title">{req.length - open.length} of {req.length} done</h2>
      <p className="rf-sub">Check in here this evening. Anything still open gets a time for tomorrow.</p>
      {planned.map(({ h, p }) => (
        <div key={h.id} className={'rf-plan' + (h.history.includes(today()) ? ' done' : '')}>
          {h.history.includes(today()) ? <Check size={14} weight="bold" /> : <i />}<b>{h.name.trim()}</b><small>{planText(p!)}</small>
        </div>
      ))}
    </section>
  );
}

/** Evening, habits still open: never miss twice, so each gets a time (and place) for tomorrow */
function Slips({ s, open, onDone }: { s: State; open: Habit[]; onDone: () => void }) {
  const t = today(), tmr = addDays(t, 1), many = open.length >= 3;
  const [pick, setPick] = useState<string | null>(many ? null : 'all');
  type Draft = { at?: number; place: string; alarm: boolean };
  // a plan already made for tomorrow comes back as it was; otherwise each one starts empty
  const [f, setF] = useState<Record<string, Draft>>(() => Object.fromEntries(open.map(h => {
    const p = planOf(s, h.id, tmr);
    return [h.id, { at: p?.at, place: p?.place || '', alarm: !!p?.alarm }];
  })));
  const rows = pick === 'all' ? open : open.filter(h => h.id === pick);
  // Save only once every habit here has its time
  const ready = rows.length > 0 && rows.every(h => f[h.id].at != null);
  const left = rows.filter(h => f[h.id].at == null).length;
  /** Alarms already at this minute tomorrow: other habits, and the other rows here */
  const ringing = (id: string, at: number) => alarmsOn(s, tmr, at, rows.map(h => h.id)) + rows.filter(h => h.id !== id && f[h.id].alarm && f[h.id].at === at).length;
  const set = (id: string, v: Partial<Draft>) => setF(x => {
    const d = { ...x[id], ...v };
    if (d.alarm && d.at != null && v.at != null && ringing(id, d.at) >= MAX_SAME_ALARM) d.alarm = false; // moved onto a full minute
    return { ...x, [id]: d };
  });
  const save = () => {
    if (!ready) return;
    rows.forEach(h => planTomorrow(h.id, f[h.id].at, f[h.id].place, f[h.id].alarm));
    if (rows.some(h => f[h.id].alarm)) askToNotify();
    const ready_ = rows;
    play('check'); haptic.success(); toast(ready_.length === 1 ? `Planned: ${ready_[0].name.trim()} tomorrow` : 'Planned for tomorrow', 'good'); onDone();
  };
  return (
    <section className="card rf-card">
      <span className="rf-eyebrow">Never miss twice</span>
      <h2 className="rf-title">{many ? 'Tough day.' : `${names(open)} ${open.length === 1 ? 'is' : 'are'} still open.`}</h2>
      <p className="rf-sub">{many ? 'Pick the one that matters most tomorrow, and when you’ll do it.' : 'If not tonight, when tomorrow?'}{inCryo(s) ? ' Your flame is in cryo: finishing tomorrow breaks it out.' : ''}</p>
      {many && (
        <div className="rf-chips">
          {open.map(h => <button key={h.id} type="button" className={'rf-chip' + (pick === h.id ? ' on' : '')} onClick={() => { play('tap'); setPick(h.id); }}>{h.name.trim()}</button>)}
        </div>
      )}
      {rows.map(h => {
        const back = stepBackOf(s, h, t);
        return (
          <div key={h.id} className="rf-row">
            <div className="rf-row-h">
              <span className="rf-ico" style={{ background: `var(--${h.color}-soft)` }}><HabitIcon icon={h.icon} color={h.color} size={20} /></span>
              <b>{h.name.trim()}</b>
              {slipped(h, addDays(t, -1)) && <small className="rf-twice">Missed yesterday too</small>}
            </div>
            <When at={f[h.id].at} onPick={m => set(h.id, { at: m })} />
            {f[h.id].at != null && (() => {
              const at = f[h.id].at!, on = f[h.id].alarm, full = !on && ringing(h.id, at) >= MAX_SAME_ALARM;
              return (
                <button type="button" className={'rf-alarm' + (on ? ' on' : '')} disabled={full} onClick={() => { play('toggle'); set(h.id, { alarm: !on }); }}>
                  <AlarmIcon size={18} weight={on ? 'fill' : 'bold'} />
                  <span><b>Alarm at {clockText(at)}</b><small>{full ? `Two habits already ring at ${clockText(at)}. Pick another time for an alarm.` : on ? 'A real alarm rings, only if it isn’t done yet.' : 'Off: a notification at that time instead.'}</small></span>
                  <span className={'switch' + (on ? ' on' : '')}><i /></span>
                </button>
              );
            })()}
            <input className="field rf-place" placeholder="Where? (optional)" maxLength={40} value={f[h.id].place} onChange={e => set(h.id, { place: e.target.value })} />
            {back && back.kind === 'down' && (
              <button type="button" className="link rf-back" onClick={() => { play('tap'); takeStep(back); toast(`Back to ${back.to}. Easier is fine; showing up is what counts.`, 'good'); }}>Too much lately? Step back to “{back.to}”</button>
            )}
          </div>
        );
      })}
      {rows.length > 0 && <button type="button" className="btn block" disabled={!ready} onClick={save}>{ready || rows.length === 1 ? 'Save plan' : `Pick a time for ${left} more`}</button>}
    </section>
  );
}

/** Clean day: one 1% step for a habit that's been steady for a week */
function Step({ offer: o }: { offer: Offer }) {
  const [at, setAt] = useState<number | undefined>(undefined);
  const name = o.h.name.trim();
  const take = () => {
    if (o.kind === 'time' && at == null) return;
    takeStep(o, at); play('check'); haptic.success();
    toast(o.kind === 'up' || o.kind === 'down' ? `Now: ${o.to}` : o.kind === 'time' ? `${name} at ${clockText(at!)}, every day` : `${name} now comes after ${(o as { after: Habit }).after.name.trim()}`, 'good');
  };
  return (
    <section className="card rf-card">
      <span className="rf-eyebrow">Clean day · your 1% step</span>
      <h2 className="rf-title">{name} has been steady for a week.</h2>
      {o.kind === 'up' || o.kind === 'down' ? <p className="rf-sub">Ready for a little more? <b>{o.to}</b>. Its votes and history stay.</p>
        : o.kind === 'time' ? <p className="rf-sub">Give it a fixed time. The same time every day makes it automatic, and you’ll get a reminder then.</p>
        : <p className="rf-sub">Stack it: after <b>{(o as { after: Habit }).after.name.trim()}</b>, do <b>{name}</b>. One habit becomes the cue for the next.</p>}
      {o.kind === 'time' && <When at={at} onPick={setAt} />}
      <div className="rf-two">
        <button type="button" className="btn" disabled={o.kind === 'time' && at == null} onClick={take}>{o.kind === 'up' || o.kind === 'down' ? 'Step up' : o.kind === 'time' ? 'Set time' : 'Stack it'}</button>
        <button type="button" className="btn white" onClick={() => { play('tap'); notNow(o.h.id); toast('Not now. Asked again next week.'); }}>Not now</button>
      </div>
    </section>
  );
}

/** After the check-in, or a clean day with nothing to step up yet */
function Settled({ s, clean, onChange }: { s: State; clean: boolean; onChange?: () => void }) {
  const t = today(), tmr = addDays(t, 1), imp = improveOf(s);
  const plans = s.habits.map(h => ({ h, p: planOf(s, h.id, tmr) })).filter(x => x.p);
  const step = [...imp.steps].reverse().find(x => x.day === t);
  const stepH = step && s.habits.find(h => h.id === step.habit);
  const next = s.habits.filter(h => !steady(h, t)).map(h => ({ h, n: daysToSteady(h, t) })).filter(x => x.n > 0).sort((a, b) => a.n - b.n)[0];
  return (
    <section className="card rf-card">
      <span className="rf-eyebrow">{clean ? 'Clean day' : 'Tomorrow'}</span>
      <h2 className="rf-title">{clean ? (step ? 'Step taken.' : 'Keep the chain.') : 'Planned. Never miss twice.'}</h2>
      {step && stepH && <p className="rf-sub">{step.kind === 'up' || step.kind === 'down' ? <>Now: <b>{stepH.name.trim()}</b>.</> : step.kind === 'time' ? <><b>{stepH.name.trim()}</b> at {clockText(stepH.at ?? 0)}, every day.</> : <><b>{stepH.name.trim()}</b> now comes after {s.habits.find(h => h.id === step.to)?.name.trim()}.</>}</p>}
      {clean && !step && <p className="rf-sub">{next ? `${next.h.name.trim()} is ${next.n} ${next.n === 1 ? 'day' : 'days'} from its next step.` : 'Every habit got its vote today.'}</p>}
      {plans.map(({ h, p }) => <div key={h.id} className="rf-plan">{p!.alarm ? <AlarmIcon size={13} weight="bold" /> : <i />}<b>{h.name.trim()}</b><small>{planText(p!)}</small></div>)}
      {onChange && <button type="button" className="link rf-change" onClick={onChange}>Change</button>}
    </section>
  );
}

/** An older note (from the nightly questions or free writing), to read or delete */
function Note({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const [armed, setArmed] = useState(false);
  const d = new Date(entry.date);
  const del = () => {
    if (!armed) { setArmed(true); play('tap'); setTimeout(() => setArmed(false), 3000); return; }
    journal.set(journal.get().filter(e => e.date !== entry.date)); play('whoosh'); toast('Deleted'); onClose();
  };
  return (
    <Page title={d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} onBack={onClose}>
      <article className="card rf-read">
        <h2>{entry.fields?.question || entry.title || 'Untitled'}</h2>
        {htmlToText(entry.content).split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
        {entry.doodle && <img src={entry.doodle} alt="Your drawing" />}
      </article>
      <button type="button" className={'rd-del' + (armed ? ' armed' : '')} onClick={del}><Trash size={13} weight="bold" /> {armed ? 'Tap again to delete' : 'Delete'}</button>
    </Page>
  );
}
