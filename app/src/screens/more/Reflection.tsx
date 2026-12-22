// Reflection: what helps you, what stops you, and what to do about it. Tonight's check-in comes
// first, as one line with one button; the work opens in a short sheet: a habit still open is asked
// what got in the way (one tap) and gets the plan that answers it (never miss twice); a clean day
// offers one small step for a habit steady for a week (lib/improve.ts).
// Then the one thing worth knowing now, with its numbers and one button (lib/findings.ts), up to
// three more, and what the habits add up to. Older notes stay readable. Everything stays on the phone.
import { useEffect, useMemo, useState } from 'react';
import { Check, Trash, CaretRight, Plus, MapPin, Bell, Alarm as AlarmIcon, Lightbulb, HandHeart } from '@phosphor-icons/react';
import { NEEDED, WHYS, daysIn, findings, sums, whyOf, type Bar, type Finding } from '../../lib/findings';
import { AnimatePresence } from 'motion/react';
import { getState, useApp } from '../../lib/store';
import { classify } from '../../lib/proofDictionary';
import { journal, takeCheckIn, type Entry } from '../../lib/reflect';
import { pendingHabits, requiredHabits } from '../../lib/lock';
const clockText = (m: number) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
import { addDays, nowDate, parseYmd, today } from '../../lib/dates';
import { MAX_SAME_ALARM, NAME_MAX, alarmsOn, giveReason, improveOf, journeys, nextAsked, notNow, offerFor, planOf, planFor, plansKept, raiseHabit, reasonOf, slipped, stepBack, stepBackOf, type Offer, type Why } from '../../lib/improve';
import { suggest } from '../../lib/noto/ask';
import { HabitEditor } from '../../components/HabitEditor';
import { play } from '../../lib/sound';
import { toast } from '../../lib/celebrate';
import { haptic } from '../../lib/native';
import { HabitIcon } from '../../components/HabitIcon';
import { Sheet } from '../../components/Sheet';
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
// an example place for the Where field, from what the habit is ("Where? e.g. the park")
const PLACES: Record<string, string> = {
  running: 'the park', walking: 'the park', walkdog: 'the park', cycling: 'the river path', swimming: 'the pool', sports: 'the court',
  gym: 'the gym', workout: 'the gym', pushups: 'my bedroom', squats: 'my bedroom', plank: 'my bedroom', skipping: 'the terrace',
  yoga: 'my mat', stretch: 'my mat', meditate: 'my bedroom', reading: 'the sofa', study: 'my desk', coding: 'my desk', writing: 'my desk',
  speaking: 'my room', music: 'my room', art: 'my desk', cooking: 'the kitchen', healthyfood: 'the kitchen', dishes: 'the kitchen',
  water: 'my desk', plants: 'the balcony', makebed: 'my bedroom', cleaning: 'my room', teeth: 'the bathroom', skincare: 'the bathroom'
};
const placeFor = (name: string) => PLACES[classify(name).category || ''] || 'at home';
const planText = (p: { at?: number; place?: string; small?: boolean }) => [p.at != null ? clockText(p.at) : '', p.small ? '2 minutes' : '', p.place || ''].filter(Boolean).join(' · ');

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
  const found = useMemo(() => findings(s, t), [s, t]), adds = useMemo(() => sums(s, t), [s, t]), days = daysIn(s, t);
  const [first, setFirst] = useState<string | null>(null); // a smaller one tapped open
  const main = found.find(f => f.id === first) || found[0], rest = found.filter(f => f !== main).slice(0, 3);
  const [act, setAct] = useState<Finding['act'] | null>(null); // what its button opened
  const actH = act ? s.habits.find(h => h.id === act.habit) : undefined;
  const [allSums, setAllSums] = useState(false);

  // tonight's one job: plan what's still open, or take a step on a clean day
  const job: 'plan' | 'offer' | null = !clean && evening && (!checked || again) ? 'plan' : clean && offer && !checked ? 'offer' : null;
  const [sheet, setSheet] = useState(() => takeCheckIn());
  const close = () => { setSheet(false); setAgain(false); };
  useEffect(() => { if (!job) setSheet(false); }, [job]);
  void req;
  return (
    <Page title="Reflection" onBack={onBack}>
      {job ? <CheckIn s={s} job={job} open={open} offer={offer} kept={kept} onGo={() => { play('tap'); setSheet(true); }} />
        : <Tonight s={s} clean={clean} evening={evening} onChange={!clean && evening ? () => { play('tap'); setAgain(true); setSheet(true); } : undefined} />}
      {main ? <Main key={main.id} f={main} onAct={() => { play('tap'); setAct(main.act || null); }} />
        : <section className="card rf-wait">
          <span className="rf-badge"><Lightbulb size={24} weight="fill" /></span>
          {days < NEEDED ? <><b>Noto is getting to know you</b><p>After two weeks, this page shows what helps you and what stops you.</p>
            <span className="hero-progress"><span className="progress"><i style={{ width: `${Math.max(3, (days / NEEDED) * 100)}%` }} /></span><b>{days}/{NEEDED} days</b></span></>
            : <><b>Nothing stands out right now</b><p>You’re steady. If something starts to slip, it shows up here first.</p></>}
        </section>}
      {rest.length > 0 && <>
        <h2 className="section-title">Also worth knowing</h2>
        <section className="card rf-list">
          {rest.map(f => (
            <button key={f.id} type="button" className="rf-item rf-note" onClick={() => { play('tap'); setFirst(f.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
              <Mark f={f} size={20} /><span className="rf-item-t"><b>{f.title}</b></span><CaretRight size={16} weight="bold" />
            </button>
          ))}
        </section>
      </>}
      {adds.length > 0 && <>
        <h2 className="section-title">What it adds up to</h2>
        <section className="card rf-list">
          {(allSums ? adds : adds.slice(0, 3)).map(x => (
            <div key={x.h.id} className="rf-item rf-sum">
              <span className="rf-ico" style={{ background: `var(--${x.h.color}-soft)` }}><HabitIcon icon={x.h.icon} color={x.h.color} size={24} /></span>
              <span className="rf-item-t"><b>{x.total}</b><small>{x.sub}</small></span>
              {x.year && <span className="rf-year"><b>{x.year.replace(' in a year', '')}</b><small>in a year like this</small></span>}
            </div>
          ))}
          {adds.length > 3 && !allSums && <button type="button" className="link rf-more-sums" onClick={() => { play('tap'); setAllSums(true); }}>Show all {adds.length}</button>}
        </section>
      </>}
      <Sheet open={act?.do === 'plan' && !!actH} onClose={() => setAct(null)} className="rf-check-sheet">
        {act?.do === 'plan' && actH && <Slips s={s} open={[actH]} day={act.day} why={act.why} onDone={() => setAct(null)} />}
      </Sheet>
      <HabitEditor open={act?.do === 'edit' && !!actH} habit={actH || null} onClose={() => setAct(null)} />
      <Sheet open={sheet && !!job} onClose={close} className="rf-check-sheet">
        {job === 'plan' && <Slips s={s} open={open} onDone={close} />}
        {job === 'offer' && offer && (offer.kind === 'raise' ? <Raise key={offer.h.id} s={s} o={offer} /> : <NextHabit s={s} o={offer} />)}
      </Sheet>

      {(steps.length > 0 || kept.of > 0) && <>
        <h2 className="section-title">Steps you took</h2>
        <section className="card rf-list">
          {steps.map(j => (
            <div key={j.h.id} className="rf-item">
              <span className="rf-ico" style={{ background: `var(--${j.h.color}-soft)` }}><HabitIcon icon={j.h.icon} color={j.h.color} size={20} /></span>
              <span className="rf-item-t"><b>{(j.names.length > 3 ? ['…', ...j.names.slice(-3)] : j.names).join(' → ')}</b><small>since {shortDay(j.since)}</small></span>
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

/** A finding's picture: its habit, or a light (or a heart, for good news) */
function Mark({ f, size }: { f: Finding; size: number }) {
  if (f.habit) return <span className="rf-ico" style={{ background: `var(--${f.habit.color}-soft)` }}><HabitIcon icon={f.habit.icon} color={f.habit.color} size={size + 4} /></span>;
  return <span className={'rf-ico ' + (f.good ? 'good' : 'tip')}>{f.good ? <HandHeart size={size} weight="fill" /> : <Lightbulb size={size} weight="fill" />}</span>;
}
const Bars = ({ bars }: { bars: Bar[] }) => <div className="rf-bars">{bars.map(b => (
  <div key={b.label}><span>{b.label}</span><i><i className={b.tone || ''} style={{ width: `${Math.max(3, Math.min(1, b.v) * 100)}%` }} /></i><b>{b.text}</b></div>
))}</div>;

/** The one thing worth knowing now: what it is, what to do, the numbers, one button */
function Main({ f, onAct }: { f: Finding; onAct: () => void }) {
  return (
    <section className={'card rf-main' + (f.good ? ' good' : '')}>
      <div className="rf-main-h"><Mark f={f} size={26} /><h2>{f.title}</h2></div>
      <p>{f.line}</p>
      {f.bars && <Bars bars={f.bars} />}
      {f.days && <div className="rf-days">{f.days.map((d, i) => <span key={i} className={d.v < 0 ? 'none' : d.tone}><i><i style={{ height: `${Math.max(6, d.v * 100)}%` }} /></i><b>{d.label}</b></span>)}</div>}
      {f.act && <button type="button" className="btn block" onClick={onAct}>{f.act.label}</button>}
    </section>
  );
}

/** Tonight's check-in, at the top: what's waiting, why it's worth 10 seconds, one button */
function CheckIn({ s, job, open, offer, kept, onGo }: { s: State; job: 'plan' | 'offer'; open: Habit[]; offer: Offer | null; kept: { kept: number; of: number }; onGo: () => void }) {
  const t = today();
  let icons: Habit[] = [], title = '', why = '', go = '';
  if (job === 'plan') {
    const twice = open.some(h => slipped(h, addDays(t, -1)));
    icons = open;
    title = open.length === 1 ? `${open[0].name.trim()} is still open` : `${open.length} habits still open`;
    // the reason to act: missing twice, your own record once there is one, else the plain ask
    why = twice ? 'Missed yesterday too. Plan it for tomorrow' : kept.of >= 2 ? `What got in the way? · ${kept.kept} of ${kept.of} plans kept` : 'What got in the way?';
    go = 'Plan';
  } else if (offer?.kind === 'raise') {
    icons = [offer.h]; title = offer.h.name.trim(); why = 'Steady for a week. Raise the bar?'; go = 'Raise';
  } else {
    icons = s.habits; title = 'Your habits run themselves'; why = 'Ready for one more?'; go = 'Ideas';
  }
  return (
    <section className="card rf-ci" onClick={onGo} role="button" tabIndex={0}>
      <span className="rf-ci-icons">{icons.slice(0, 2).map(h => <span key={h.id} className="rf-ico" style={{ background: `var(--${h.color}-soft)` }}><HabitIcon icon={h.icon} color={h.color} size={22} /></span>)}</span>
      <span className="rf-ci-t"><b>{title}</b><span>{why}</span></span>
      <span className="rf-ci-go">{go}</span>
    </section>
  );
}

/** Evening, habits still open: what got in the way (one tap), then a time for tomorrow that answers
 *  it, since never missing twice is what counts. Also opened from a finding for another `day`: then
 *  nothing is asked, only planned. */
function Slips({ s, open, day, why, onDone }: { s: State; open: Habit[]; day?: string; why?: Why; onDone: () => void }) {
  const t = today(), tmr = day || addDays(t, 1), ask = !day, many = open.length >= 3;
  const [pick, setPick] = useState<string | null>(many ? null : 'all');
  type Draft = { at?: number; place: string; alarm: boolean; small: boolean; why?: Why };
  /** What each reason changes in the plan: the fix, already filled in */
  const fix = (h: Habit, w: Why, d: Draft): Partial<Draft> => {
    const usual = [...(h.times || [])].sort((a, b) => a - b), mid = usual.length ? usual[usual.length >> 1] : 20 * 60;
    const phone = 'phone in another room', place = d.place === phone ? '' : d.place;
    return { why: w, small: w === 'time' || w === 'mood', place: w === 'phone' ? phone : place, ...(w === 'tired' ? { at: mid >= 13 * 60 ? (mid >= 18 * 60 ? 17 * 60 : 12 * 60 + 30) : 7 * 60 } : {}), alarm: w === 'forgot' ? d.at == null || ringing(h.id, d.at) < MAX_SAME_ALARM : d.alarm };
  };
  // a plan already made for tomorrow comes back as it was; otherwise each one starts empty
  const [f, setF] = useState<Record<string, Draft>>(() => Object.fromEntries(open.map(h => {
    const p = planOf(s, h.id, tmr), w = why || (ask ? reasonOf(s, h.id, t) : undefined), d: Draft = { at: p?.at, place: p?.place || '', alarm: !!p?.alarm, small: !!p?.small, why: w };
    return [h.id, why && !p ? { ...d, small: w === 'time' || w === 'mood', place: w === 'phone' ? 'phone in another room' : '', alarm: w === 'forgot' } : d];
  })));
  const dayName = tmr === addDays(t, 1) ? 'tomorrow' : parseYmd(tmr).toLocaleDateString('en', { weekday: 'long' });
  const rows = pick === 'all' ? open : open.filter(h => h.id === pick);
  const [where, setWhere] = useState<Record<string, boolean>>({});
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
    rows.forEach(h => { const d = f[h.id]; if (ask && d.why) giveReason(h.id, d.why); planFor(h.id, tmr, d.at, d.place, d.alarm, d.small); });
    if (rows.some(h => f[h.id].alarm)) askToNotify();
    const ready_ = rows;
    play('check'); haptic.success(); toast(ready_.length === 1 ? `Planned: ${ready_[0].name.trim()}, ${dayName}` : `Planned for ${dayName}`, 'good'); onDone();
  };
  return (
    <section className="card rf-card">
      <h2 className="rf-title">{many ? 'Tough day. Pick one for tomorrow.' : ask ? 'What got in the way?' : `When on ${dayName}?`.replace('on tomorrow', 'tomorrow')}</h2>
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
            {ask && <div className="rf-chips">{WHYS.map(w => <button key={w.id} type="button" aria-pressed={f[h.id].why === w.id} className={'rf-chip' + (f[h.id].why === w.id ? ' on' : '')} onClick={() => { play('tap'); set(h.id, fix(h, w.id, f[h.id])); giveReason(h.id, w.id); }}>{w.label}</button>)}</div>}
            {(!ask || f[h.id].why) && f[h.id].why && <p className="rf-fix"><Lightbulb size={18} weight="fill" />{whyOf(f[h.id].why!).fix}</p>}
            {ask && <span className="rf-when">When tomorrow?</span>}
            <When at={f[h.id].at} onPick={m => set(h.id, { at: m })} />
            {f[h.id].small && <button type="button" className="rf-small" onClick={() => { play('tap'); set(h.id, { small: false }); }}>Just 2 minutes<span>Tap to do it in full</span></button>}
            {f[h.id].at != null && (() => {
              const at = f[h.id].at!, on = f[h.id].alarm, full = !on && ringing(h.id, at) >= MAX_SAME_ALARM;
              return (
                <button type="button" className={'rf-alarm' + (on ? ' on' : '')} disabled={full} onClick={() => { play('toggle'); set(h.id, { alarm: !on }); }}>
                  <AlarmIcon size={18} weight={on ? 'fill' : 'bold'} />
                  <span><b>{on ? 'Alarm' : 'Reminder'} at {clockText(at)}</b>{full && <small>Two alarms already at {clockText(at)}</small>}</span>
                  <span className={'switch' + (on ? ' on' : '')}><i /></span>
                </button>
              );
            })()}
            {f[h.id].at != null && (where[h.id] || f[h.id].place
              ? <input className="field rf-place" autoFocus={!f[h.id].place} placeholder={`Where? e.g. ${placeFor(h.name)}`} maxLength={40} value={f[h.id].place} onChange={e => set(h.id, { place: e.target.value })} />
              : <button type="button" className="rf-where" onClick={() => { play('tap'); setWhere(w => ({ ...w, [h.id]: true })); }}><Plus size={13} weight="bold" /><MapPin size={14} weight="bold" />Where</button>)}
            {back && (
              <button type="button" className="link rf-back" onClick={() => { play('tap'); stepBack(back); toast(`Back to ${back.to}. Easier is fine; showing up is what counts.`, 'good'); }}>Too much lately? Go back to “{back.to}”</button>
            )}
          </div>
        );
      })}
      {rows.length > 0 && <button type="button" className="btn block" disabled={!ready} onClick={save}>{ready || rows.length === 1 ? 'Save plan' : `Pick a time for ${left} more`}</button>}
    </section>
  );
}

/** Clean day, a habit steady for a week: raise the bar. Noto suggests better versions (only this
 *  habit's name is sent, and only on Suggest), or they write their own; the one used becomes its name. */
function Raise({ s, o }: { s: State; o: Extract<Offer, { kind: 'raise' }> }) {
  const name = o.h.name.trim();
  const [phase, setPhase] = useState<'ask' | 'wait' | 'pick'>('ask');
  const [picks, setPicks] = useState<string[]>([]);
  const [own, setOwn] = useState('');
  const ask = async () => {
    play('tap'); setPhase('wait');
    try { setPicks((await suggest('raise', { name: s.name, habit: name, past: o.past })).picks); }
    catch { toast('Noto is busy right now. Write your own, or try again in a minute.'); }
    setPhase('pick');
  };
  const v = own.trim().replace(/\s+/g, ' ');
  const use = () => { if (!v || v === name) return; raiseHabit(o.h, v); play('check'); haptic.success(); toast(`Now: ${v}`, 'good'); };
  return (
    <section className="card rf-card">
      <span className="rf-eyebrow">Clean day · raise the bar</span>
      <h2 className="rf-title">{name} has been steady for a week.</h2>
      <p className="rf-sub">Make it a little harder. Its streak stays.</p>
      {phase === 'pick' ? <>
        {picks.length > 0 && <div className="rf-picks">{picks.map(p => <button key={p} type="button" className={'rf-pick' + (v === p ? ' on' : '')} onClick={() => { play('tap'); setOwn(p); }}>{p}</button>)}</div>}
        <label className="rf-own">
          <input className="field" value={own} maxLength={NAME_MAX} placeholder={picks.length ? 'Or write your own' : 'The better version'} onChange={e => setOwn(e.target.value)} />
          <small>{own.length}/{NAME_MAX}</small>
        </label>
        <div className="rf-two">
          <button type="button" className="btn" disabled={!v || v === name} onClick={use}>Raise the bar</button>
          <button type="button" className="btn white" onClick={() => { play('tap'); notNow(o.h.id); toast('Not now. Asked again next week.'); }}>Not now</button>
        </div>
      </> : <>
        <div className="rf-two">
          <button type="button" className="btn" disabled={phase === 'wait'} onClick={ask}>{phase === 'wait' ? 'Thinking…' : 'Suggest'}</button>
          <button type="button" className="btn white" onClick={() => { play('tap'); notNow(o.h.id); toast('Not now. Asked again next week.'); }}>Not now</button>
        </div>
        <span className="rf-fine">Suggest sends only this habit’s name to Noto. <button type="button" className="link" onClick={() => { play('tap'); setPhase('pick'); }}>Write my own</button></span>
      </>}
    </section>
  );
}

/** Clean day, every habit automatic (three weeks steady): the next habit. Noto suggests three (only
 *  the habit names are sent, and only on Suggest); one opens Add habit with its name filled in. */
function NextHabit({ s, o }: { s: State; o: Extract<Offer, { kind: 'next' }> }) {
  const [phase, setPhase] = useState<'ask' | 'wait' | 'pick'>('ask');
  const [ideas, setIdeas] = useState<{ name: string; why: string }[]>([]);
  const [add, setAdd] = useState<string | null>(null);
  const before = s.habits.length;
  const ask = async () => {
    play('tap'); setPhase('wait');
    try { setIdeas((await suggest('next', { name: s.name, names: o.names })).ideas); setPhase('pick'); }
    catch { toast('Noto is busy right now. Try again in a minute.'); setPhase('ask'); }
  };
  return (
    <section className="card rf-card">
      <span className="rf-eyebrow">Clean day · the next habit</span>
      <h2 className="rf-title">Your habits run themselves now.</h2>
      <p className="rf-sub">Ready for the next one?</p>
      {phase === 'pick' ? (
        <div className="rf-picks">
          {ideas.map(x => <button key={x.name} type="button" className="rf-pick idea" onClick={() => { play('tap'); setAdd(x.name); }}><b>{x.name}</b>{x.why && <small>{x.why}</small>}</button>)}
          <button type="button" className="link rf-change" onClick={() => { play('tap'); setAdd(''); }}>Add my own</button>
        </div>
      ) : <>
        <div className="rf-two">
          <button type="button" className="btn" disabled={phase === 'wait'} onClick={ask}>{phase === 'wait' ? 'Thinking…' : 'Suggest'}</button>
          <button type="button" className="btn white" onClick={() => { play('tap'); nextAsked(); toast('Not now. Asked again in two weeks.'); }}>Not now</button>
        </div>
        <span className="rf-fine">Suggest sends only your habit names to Noto.</span>
      </>}
      <HabitEditor open={add !== null} habit={null} initialName={add || ''} onClose={() => { setAdd(null); if (getState().habits.length > before) nextAsked(); }} />
    </section>
  );
}

/** Nothing waiting: one quiet line. Tomorrow's plans once made (with Change), the step taken today,
 *  or this morning, today's own plan from last night. Nothing at all when there's nothing to say. */
function Tonight({ s, clean, evening, onChange }: { s: State; clean: boolean; evening: boolean; onChange?: () => void }) {
  const t = today(), day = evening ? addDays(t, 1) : t, imp = improveOf(s);
  const plans = s.habits.map(h => ({ h, p: planOf(s, h.id, day) })).filter(x => x.p && !(day === t && x.h.history.includes(t)));
  const step = [...imp.steps].reverse().find(x => x.day === t && (x.kind === 'raise' || x.kind === 'back'));
  const stepH = step && s.habits.find(h => h.id === step.habit);
  let lead = '';
  if (plans.length) lead = evening ? 'Tomorrow' : 'Today';
  else if (step && stepH) lead = step.kind === 'raise' ? 'Bar raised' : 'Stepped back';
  else if (clean && evening) lead = 'Clean day';
  if (!lead) return null;
  return (
    <div className="rf-line">
      <span className="rf-line-ok"><Check size={14} weight="bold" /></span>
      <span className="rf-line-m"><b>{lead}</b>
      <span className="rf-line-t">
        {plans.length ? plans.map(({ h, p }) => <span key={h.id}>{p!.alarm ? <AlarmIcon size={12} weight="bold" /> : <Bell size={12} weight="bold" />}{h.name.trim()} · {planText(p!)}</span>)
          : step && stepH ? <span>{stepH.name.trim()}</span> : <span>Every habit got its vote</span>}
      </span></span>
      {onChange && plans.length > 0 && <button type="button" className="rf-line-edit" onClick={onChange}>Edit</button>}
    </div>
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
