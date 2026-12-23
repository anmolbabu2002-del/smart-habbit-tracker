// Reflection, kept to one question and one tap. In the evening, a habit still open is asked what got
// in the way; the tap makes the plan that answers it (never miss twice), and "Deal" keeps it. A clean
// day offers one small step instead (lib/improve.ts). Below: the one thing worth knowing now
// (lib/findings.ts) and what the habits add up to. Everything else waits behind "Show more".
// Everything stays on the phone.
import { useEffect, useMemo, useState } from 'react';
import { Check, Trash, CaretRight, Bell, Alarm as AlarmIcon, Lightbulb, HandHeart, BatteryLow, HourglassMedium, Question, DeviceMobile, CloudRain, Shuffle, X } from '@phosphor-icons/react';
import { NEEDED, WHYS, daysIn, findings, sums, whyOf, type Bar, type Finding } from '../../lib/findings';
import { AnimatePresence } from 'motion/react';
import { getState, useApp } from '../../lib/store';
import { journal, takeCheckIn, type Entry } from '../../lib/reflect';
import { pendingHabits, requiredHabits } from '../../lib/lock';
const clockText = (m: number) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
import { addDays, nowDate, parseYmd, today } from '../../lib/dates';
import { MAX_SAME_ALARM, NAME_MAX, alarmsOn, giveReason, improveOf, journeys, nextAsked, notNow, offerFor, planOf, planFor, plansKept, raiseHabit, reasonOf, slipped, stepBack, stepBackOf, type Offer, type Why } from '../../lib/improve';
import { nameTaken, takenToast } from '../../lib/actions';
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
const shortDay = (d: string) => parseYmd(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const planText = (p: { at?: number; place?: string; small?: boolean }) => [p.at != null ? clockText(p.at) : '', p.small ? '2 minutes' : '', p.place || ''].filter(Boolean).join(' · ');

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
  const [more, setMore] = useState(false), extra = (rest.length > 0 && !(!clean && evening && (!checked || again))) || steps.length > 0 || kept.of > 0 || notes.length > 0;

  // tonight's one job: plan what's still open, or take a step on a clean day
  const job: 'plan' | 'offer' | null = !clean && evening && (!checked || again) ? 'plan' : clean && offer && !checked ? 'offer' : null;
  const [sheet, setSheet] = useState(() => takeCheckIn());
  const close = () => { setSheet(false); setAgain(false); };
  useEffect(() => { if (!job) setSheet(false); }, [job]);
  void req;
  return (
    <Page title="Reflection" onBack={onBack}>
      {job === 'plan' ? <section className="card rf-ask-card"><Plan key={t} s={s} open={open} onDone={close} /></section>
        : job === 'offer' && offer ? <CheckIn s={s} offer={offer} onGo={() => { play('tap'); setSheet(true); }} />
          : <Tonight s={s} clean={clean} evening={evening} onChange={!clean && evening ? () => { play('tap'); setAgain(true); } : undefined} />}
      {/* while the question waits, nothing else asks for attention */}
      {job === 'plan' ? null : main ? <Main key={main.id} f={main.act?.do === 'plan' && planOf(s, main.act.habit, main.act.day) ? { ...main, act: undefined } : main} onAct={() => { play('tap'); setAct(main.act || null); }} />
        : <section className="card rf-wait">
          <span className="rf-badge"><Lightbulb size={24} weight="fill" /></span>
          {days < NEEDED ? <><b>Noto is getting to know you</b><p>After two weeks, this page shows what helps you and what stops you.</p>
            <span className="hero-progress"><span className="progress"><i style={{ width: `${Math.max(3, (days / NEEDED) * 100)}%` }} /></span><b>{days}/{NEEDED} days</b></span></>
            : <><b>Nothing stands out right now</b><p>You’re steady. If something starts to slip, it shows up here first.</p></>}
        </section>}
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
        {act?.do === 'plan' && actH && <Plan s={s} open={[actH]} day={act.day} why={act.why} onDone={() => setAct(null)} />}
      </Sheet>
      <HabitEditor open={act?.do === 'edit' && !!actH} habit={actH || null} onClose={() => setAct(null)} />
      <Sheet open={sheet && job === 'offer'} onClose={close} className="rf-check-sheet">
        {job === 'offer' && offer && (offer.kind === 'raise' ? <Raise key={offer.h.id} s={s} o={offer} /> : <NextHabit s={s} o={offer} />)}
      </Sheet>

      {extra && !more && <button type="button" className="link rf-notes-link" onClick={() => { play('tap'); setMore(true); }}>Show more</button>}
      {more && <>
      {rest.length > 0 && job !== 'plan' && <>
        <h2 className="section-title">Also worth knowing</h2>
        <section className="card rf-list">
          {rest.map(f => (
            <button key={f.id} type="button" className="rf-item rf-note" onClick={() => { play('tap'); setFirst(f.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
              <Mark f={f} size={20} /><span className="rf-item-t"><b>{f.title}</b></span><CaretRight size={16} weight="bold" />
            </button>
          ))}
        </section>
      </>}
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

/** A clean day's small step, at the top: one line, one button */
function CheckIn({ s, offer, onGo }: { s: State; offer: Offer; onGo: () => void }) {
  const raise = offer.kind === 'raise', icons = raise ? [offer.h] : s.habits;
  const title = raise ? offer.h.name.trim() : 'Your habits run themselves', why = raise ? 'Steady for a week. Raise the bar?' : 'Ready for one more?', go = raise ? 'Raise' : 'Ideas';
  return (
    <section className="card rf-ci" onClick={onGo} role="button" tabIndex={0}>
      <span className="rf-ci-icons">{icons.slice(0, 2).map(h => <span key={h.id} className="rf-ico" style={{ background: `var(--${h.color}-soft)` }}><HabitIcon icon={h.icon} color={h.color} size={22} /></span>)}</span>
      <span className="rf-ci-t"><b>{title}</b><span>{why}</span></span>
      <span className="rf-ci-go">{go}</span>
    </section>
  );
}

const WHY_ICON: Record<Why, typeof BatteryLow> = { tired: BatteryLow, time: HourglassMedium, forgot: Question, phone: DeviceMobile, mood: CloudRain, life: Shuffle };
const PHONE = 'phone in another room', APART = 30, AT_ONCE = 2;
/** When the habit usually happens: its own time, else the middle of its ticks, else 7 PM */
const usually = (h: Habit) => { const l = [...(h.times || [])].sort((a, b) => a - b); return h.at ?? (l.length ? Math.round(l[l.length >> 1] / 15) * 15 : 19 * 60) % 1440; };

/** Habits still open: one question, one tap, and the plan is made. Each reason brings its own fix
 *  (earlier, just 2 minutes, an alarm, the phone away), already filled in; only the time can be
 *  changed. Two habits at most, so tomorrow stays doable. Opened from a finding for another `day`,
 *  nothing is asked. */
function Plan({ s, open, day, why: given, onDone }: { s: State; open: Habit[]; day?: string; why?: Why; onDone: () => void }) {
  const t = today(), on = day || addDays(t, 1), ask = !day;
  // missed yesterday too: that one first
  const rows = [...open].sort((a, b) => +slipped(b, addDays(t, -1)) - +slipped(a, addDays(t, -1))).slice(0, AT_ONCE);
  const [why, setWhy] = useState<Why | undefined>(() => given || (ask ? rows.map(h => reasonOf(s, h.id, t)).find(Boolean) : undefined));
  const timesFor = (w?: Why, keep = false) => {
    const out: Record<string, number> = {}, taken: number[] = [];
    for (const h of rows) {
      const was = keep ? planOf(s, h.id, on)?.at : undefined, u = usually(h);
      let at = was ?? (w === 'tired' ? (u >= 18 * 60 ? 17 * 60 : u >= 13 * 60 ? 12 * 60 + 30 : 7 * 60) : u);
      while (was == null && taken.some(x => Math.abs(x - at) < APART) && at + APART < 1440) at += APART;
      taken.push(at); out[h.id] = at;
    }
    return out;
  };
  const [at, setAt] = useState(() => timesFor(why, true));
  const small = why === 'time' || why === 'mood';
  /** Rings for "forgot", unless two alarms are already set for that minute */
  const rings = (h: Habit) => why === 'forgot' && alarmsOn(s, on, at[h.id], rows.map(x => x.id)) + rows.slice(0, rows.indexOf(h)).filter(x => at[x.id] === at[h.id]).length < MAX_SAME_ALARM;
  const dayName = on === addDays(t, 1) ? 'tomorrow' : 'on ' + parseYmd(on).toLocaleDateString('en', { weekday: 'long' });
  const pick = (w: Why) => { play('tap'); open.forEach(h => giveReason(h.id, w)); setWhy(w); setAt(timesFor(w)); };
  const save = () => {
    rows.forEach(h => planFor(h.id, on, at[h.id], why === 'phone' ? PHONE : '', rings(h), small));
    if (rows.some(rings)) askToNotify();
    play('check'); haptic.success(); toast(`Deal. See you ${dayName}.`, 'good'); onDone();
  };
  if (ask && !why) return (
    <div className="rf-ask">
      <h2>What got in the way?</h2>
      <div className="rf-whys">{WHYS.map(w => { const I = WHY_ICON[w.id]; return <button key={w.id} type="button" className={'rf-why ' + w.id} onClick={() => pick(w.id)}><I size={26} weight="fill" /><b>{w.label}</b></button>; })}</div>
    </div>
  );
  return (
    <div className="rf-ask">
      {ask && why && <button type="button" className="rf-said" onClick={() => { play('tap'); setWhy(undefined); }} aria-label="Change the reason">{whyOf(why).label}<X size={13} weight="bold" /></button>}
      <h2>{why ? whyOf(why).plan.replace('tomorrow', dayName) : `When ${dayName}?`}</h2>
      {rows.map(h => {
        const back = stepBackOf(s, h, t), m = at[h.id], sub = small ? '2 minutes is enough' : rings(h) ? 'With an alarm' : why === 'phone' ? 'Phone in another room' : '';
        return (
          <div key={h.id} className="rf-deal">
            <span className="rf-ico" style={{ background: `var(--${h.color}-soft)` }}><HabitIcon icon={h.icon} color={h.color} size={24} /></span>
            <span className="rf-item-t"><b>{h.name.trim()}</b>{sub && <small>{sub}</small>}</span>
            <label className="rf-at">{clockText(m)}
              <input type="time" aria-label={`Time for ${h.name.trim()}`} value={`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`}
                onChange={e => { const [hh, mm] = e.target.value.split(':').map(Number); if (!Number.isNaN(hh)) setAt(x => ({ ...x, [h.id]: hh * 60 + (mm || 0) })); }} />
            </label>
            {back && <button type="button" className="link rf-back" onClick={() => { play('tap'); stepBack(back); toast(`Back to ${back.to}. Showing up is what counts.`, 'good'); }}>Too much? Go back to “{back.to}”</button>}
          </div>
        );
      })}
      <button type="button" className="btn block" onClick={save}>Deal</button>
    </div>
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
  const use = () => { if (!v || v === name) return; if (nameTaken(v, o.h.id)) { takenToast(v); return; } raiseHabit(o.h, v); play('check'); haptic.success(); toast(`Now: ${v}`, 'good'); };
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
  else if (clean && evening && s.habits.some(h => h.history.includes(t))) lead = 'Clean day';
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
