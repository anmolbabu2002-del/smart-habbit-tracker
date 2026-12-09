// Reflection, the Atomic Habits way. Every tick is a vote for who you're becoming, so once a week
// you look at the votes you cast for each identity, catch any habit missed twice in a row (never
// miss twice), and pick one small change for next week. The week after, you say whether you made
// it: the review closes its own loop. Everything stays on the phone. Older notes stay readable.
import { useMemo, useState } from 'react';
import { Check, Trash, CaretRight } from '@phosphor-icons/react';
import { AnimatePresence } from 'motion/react';
import { useApp } from '../../lib/store';
import { journal, weekOf, type Entry } from '../../lib/reflect';
import { identityOf } from '../../lib/identity';
import { isRequired } from '../../lib/schedule';
import { addDays, parseYmd, today } from '../../lib/dates';
import { play } from '../../lib/sound';
import { toast } from '../../lib/celebrate';
import { haptic } from '../../lib/native';
import { HabitIcon } from '../../components/HabitIcon';
import { Page } from './Page';
import type { Habit } from '../../lib/types';

export const htmlToText = (html: string) => {
  const d = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|li|blockquote)>/gi, '\n'), 'text/html');
  return (d.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
};
const esc = (t: string) => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const week = (mon: string) => Array.from({ length: 7 }, (_, i) => addDays(mon, i));
/** A real vote: the habit was done that day (a free-pass day isn't a vote) */
const voted = (h: Habit, d: string) => h.history.includes(d) && !(h.passDays || []).includes(d);
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
function span(mon: string) {
  const a = parseYmd(mon), b = parseYmd(addDays(mon, 6));
  const m = (d: Date) => d.toLocaleDateString(undefined, { month: 'short' });
  return a.getMonth() === b.getMonth() ? `${m(a)} ${a.getDate()}–${b.getDate()}` : `${m(a)} ${a.getDate()} – ${m(b)} ${b.getDate()}`;
}

type Mark = 'done' | 'miss' | 'open' | 'off';
type Row = { h: Habit; marks: Mark[]; votes: number; twice: boolean };
/** Each habit's week: voted, missed (was due, not done), still open (today or later), or not due */
function rowsOf(habits: Habit[], mon: string, t: string): Row[] {
  const end = addDays(mon, 6);
  return habits.filter(h => h.createdAt <= end).map(h => {
    const marks: Mark[] = week(mon).map(d => voted(h, d) ? 'done' : d >= t ? 'open' : isRequired(h, d) ? 'miss' : 'off');
    let run = 0, twice = false;
    for (const m of marks) { if (m === 'miss') { if (++run >= 2) twice = true; } else if (m === 'done') run = 0; }
    return { h, marks, votes: marks.filter(m => m === 'done').length, twice };
  });
}

function saveWeek(mon: string, change: string, had?: Entry) {
  const all = journal.get();
  const fields = { ...(had?.fields || {}), week: mon, change };
  const next: Entry = { title: `Week of ${span(mon)}`, content: `<p>${esc(change)}</p>`, template: 'week', fields, tags: [], date: had?.date || Date.now() };
  journal.set(had ? all.map(e => (e.date === had.date ? next : e)) : [...all, next]);
}
function setKept(e: Entry, kept: 'yes' | 'no') {
  journal.set(journal.get().map(x => (x.date === e.date ? { ...x, fields: { ...(x.fields || {}), kept } } : x)));
}

export function Reflection({ onBack }: { onBack: () => void }) {
  const s = useApp();
  const entries = journal.use();
  const t = today(), mon = weekOf(t), prev = addDays(mon, -7);
  const rows = useMemo(() => rowsOf(s.habits, mon, t), [s.habits, mon, t]);
  const total = rows.reduce((a, r) => a + r.votes, 0);
  // compared with the same point last week (Monday to this weekday), so a week in progress isn't judged against a full one
  const upTo = week(mon).indexOf(t), before = s.habits.reduce((a, h) => a + week(prev).slice(0, upTo + 1).filter(d => voted(h, d)).length, 0);
  const weeks = entries.filter(e => e.template === 'week');
  const mine = weeks.find(e => e.fields?.week === mon), last = weeks.find(e => e.fields?.week === prev);
  const past = weeks.filter(e => e !== mine).sort((a, b) => (b.fields?.week || '').localeCompare(a.fields?.week || ''));
  const notes = entries.filter(e => e.template !== 'week').sort((a, b) => b.date - a.date);
  const [text, setText] = useState(mine?.fields?.change || '');
  const [editing, setEditing] = useState(!mine);
  const [showNotes, setShowNotes] = useState(false);
  const [reading, setReading] = useState<Entry | null>(null);
  const twice = rows.filter(r => r.twice);

  const save = () => {
    const v = text.trim().replace(/\s+/g, ' ');
    if (!v) { play('error'); toast('Write one small change first'); return; }
    saveWeek(mon, v, mine); play('check'); haptic.success(); setEditing(false);
  };
  const keep = (k: 'yes' | 'no') => { if (!last) return; play(k === 'yes' ? 'check' : 'tap'); setKept(last, k); };

  return (
    <Page title="Reflection" onBack={onBack}>
      <section className="card rv-hero">
        <span className="rv-eyebrow">This week · {span(mon)}</span>
        <div className="rv-total"><b>{total}</b><span>{total === 1 ? 'vote' : 'votes'} for who you’re becoming</span></div>
        {before > 0 && <small className="rv-vs">{total > before ? `${total - before} more than this point last week` : total < before ? `${before - total} fewer than this point last week` : 'Same as this point last week'}</small>}
      </section>

      {last?.fields?.change && (
        <section className="card rv-loop">
          <span className="rv-eyebrow">Last week’s change</span>
          <p className="rv-change">{last.fields.change}</p>
          {last.fields.kept
            ? <span className={'rv-kept' + (last.fields.kept === 'yes' ? ' yes' : '')}>{last.fields.kept === 'yes' ? <><Check size={14} weight="bold" /> You did it</> : 'Not yet. Carry it into this week, or make it smaller.'}</span>
            : <div className="rv-two"><button type="button" className="btn" onClick={() => keep('yes')}>I did it</button><button type="button" className="btn white" onClick={() => keep('no')}>Not yet</button></div>}
        </section>
      )}

      {rows.length > 0 && <>
        <h2 className="section-title">Votes by identity</h2>
        <section className="card rv-list">
          <div className="rv-row rv-head" aria-hidden="true"><span /><span className="rv-dots">{LETTERS.map((l, i) => <i key={i}>{l}</i>)}</span><span /></div>
          {rows.map(r => (
            <div key={r.h.id} className="rv-row">
              <span className="rv-who">
                <span className="rv-ico" style={{ background: `var(--${r.h.color}-soft)` }}><HabitIcon icon={r.h.icon} color={r.h.color} size={22} /></span>
                <span><b>{cap(identityOf(r.h))}</b><small>{r.h.name.trim()}</small></span>
              </span>
              <span className="rv-dots" style={{ ['--hc' as string]: `var(--${r.h.color})` }}>{r.marks.map((m, i) => <i key={i} className={m} />)}</span>
              <b className="rv-n">{r.votes}</b>
            </div>
          ))}
        </section>
        {twice.length > 0 && (
          <p className="rv-twice"><b>Never miss twice.</b> {twice.map(r => r.h.name.trim()).join(', ')} slipped two days in a row. One miss is an accident; make the next one so easy it can’t be skipped.</p>
        )}
      </>}

      <section className="card rv-next">
        <span className="rv-eyebrow">One change for next week</span>
        {editing ? <>
          <input className="field" value={text} maxLength={120} placeholder="e.g. Run before work, not after" onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') save(); }} />
          <small className="rv-hint">Small and specific. Next week you’ll say whether you did it.</small>
          <button type="button" className="btn block" onClick={save}>Save</button>
        </> : <button type="button" className="rv-set" onClick={() => { play('tap'); setEditing(true); }}><span className="rv-change">{mine?.fields?.change}</span><small>Edit</small></button>}
      </section>

      {past.length > 0 && <>
        <h2 className="section-title">Past weeks</h2>
        <section className="card rv-past">
          {past.map(e => (
            <div key={e.date} className="rv-week">
              <small>{span(e.fields!.week)}</small>
              <span>{e.fields?.change}</span>
              {e.fields?.kept && <i className={e.fields.kept === 'yes' ? 'yes' : ''}>{e.fields.kept === 'yes' ? 'Done' : 'Not yet'}</i>}
            </div>
          ))}
        </section>
      </>}

      {notes.length > 0 && <>
        <button type="button" className="link rv-notes-link" onClick={() => { play('tap'); setShowNotes(v => !v); }}>{showNotes ? 'Hide older notes' : `Older notes (${notes.length})`}</button>
        {showNotes && <section className="card rv-past">
          {notes.map(e => (
            <button key={e.date} type="button" className="rv-week rv-note" onClick={() => { play('tap'); setReading(e); }}>
              <small>{new Date(e.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</small>
              <span>{e.fields?.question || e.title || 'Untitled'}</span>
              <CaretRight size={14} weight="bold" />
            </button>
          ))}
        </section>}
      </>}

      <AnimatePresence>{reading && <Note key="note" entry={reading} onClose={() => setReading(null)} />}</AnimatePresence>
    </Page>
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
      <article className="card rv-read">
        <h2>{entry.fields?.question || entry.title || 'Untitled'}</h2>
        {htmlToText(entry.content).split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
        {entry.doodle && <img src={entry.doodle} alt="Your drawing" />}
      </article>
      <button type="button" className={'rd-del' + (armed ? ' armed' : '')} onClick={del}><Trash size={13} weight="bold" /> {armed ? 'Tap again to delete' : 'Delete'}</button>
    </Page>
  );
}
