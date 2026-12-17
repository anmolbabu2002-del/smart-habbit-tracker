// Reflection: getting 1% better every day (Atomic Habits). One card each evening (see lib/improve.ts):
// a habit still open gets a time and place for tomorrow (never miss twice); a clean day offers one
// small step for a habit that's been steady for a week. Below it, the record of steps taken so far.
// Older notes from the nightly questions stay readable. Everything stays on the phone.
import { useMemo, useState } from 'react';
import { Check, Trash, CaretRight, Alarm as AlarmIcon, TrendUp, TrendDown, Trophy, Plant, CalendarCheck } from '@phosphor-icons/react';
import { insightsOf, type Insights } from '../../lib/insights';
import { AnimatePresence } from 'motion/react';
import { getState, useApp } from '../../lib/store';
import { classify } from '../../lib/proofDictionary';
import { journal, type Entry } from '../../lib/reflect';
import { pendingHabits, requiredHabits } from '../../lib/lock';
import { inCryo } from '../../lib/streak';
const clockText = (m: number) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
import { addDays, nowDate, parseYmd, today } from '../../lib/dates';
import { MAX_SAME_ALARM, NAME_MAX, alarmsOn, daysToSteady, improveOf, journeys, nextAsked, notNow, offerFor, planOf, planTomorrow, plansKept, raiseHabit, slipped, stepBack, stepBackOf, steady, type Offer } from '../../lib/improve';
import { suggest } from '../../lib/noto/ask';
import { HabitEditor } from '../../components/HabitEditor';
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
// an example place for the Where field, from what the habit is ("Where? e.g. the park")
const PLACES: Record<string, string> = {
  running: 'the park', walking: 'the park', walkdog: 'the park', cycling: 'the river path', swimming: 'the pool', sports: 'the court',
  gym: 'the gym', workout: 'the gym', pushups: 'my bedroom', squats: 'my bedroom', plank: 'my bedroom', skipping: 'the terrace',
  yoga: 'my mat', stretch: 'my mat', meditate: 'my bedroom', reading: 'the sofa', study: 'my desk', coding: 'my desk', writing: 'my desk',
  speaking: 'my room', music: 'my room', art: 'my desk', cooking: 'the kitchen', healthyfood: 'the kitchen', dishes: 'the kitchen',
  water: 'my desk', plants: 'the balcony', makebed: 'my bedroom', cleaning: 'my room', teeth: 'the bathroom', skincare: 'the bathroom'
};
const placeFor = (name: string) => PLACES[classify(name).category || ''] || 'at home';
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
  const ins = useMemo(() => insightsOf(s, t), [s, t]);

  let card;
  if (!clean && !evening) card = <TodaySoFar s={s} req={req} open={open} />;
  else if (!clean && (!checked || again)) card = <Slips s={s} open={open} onDone={() => setAgain(false)} />;
  else if (clean && offer && !checked) card = offer.kind === 'raise' ? <Raise key={offer.h.id} s={s} o={offer} /> : <NextHabit s={s} o={offer} />;
  else card = <Settled s={s} clean={clean} onChange={!clean ? () => { play('tap'); setAgain(true); } : undefined} />;

  return (
    <Page title="Reflection" onBack={onBack}>
      {ins && <OnePercent i={ins} />}
      {ins && <WeekTiles i={ins} />}
      <h2 className="section-title">{evening || clean ? 'Tonight' : 'Today'}</h2>
      {card}
      {ins && <Patterns i={ins} />}

      {(steps.length > 0 || kept.of > 0) && <>
        <h2 className="section-title">Your 1% steps</h2>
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

const pct = (r: number) => `${Math.round(r * 100)}%`;

/** The headline: how much better you are than day one, if every kept day is 1% and every miss costs 1% */
function OnePercent({ i }: { i: Insights }) {
  const W = 300, H = 86, pts = i.curve.length > 60 ? i.curve.filter((_, n) => n % Math.ceil(i.curve.length / 60) === 0 || n === i.curve.length - 1) : i.curve;
  const lo = Math.min(1, ...pts) - 0.005, hi = Math.max(1.02, ...pts) + 0.005;
  const x = (n: number) => (pts.length < 2 ? W : (n / (pts.length - 1)) * W), y = (v: number) => H - 6 - ((v - lo) / (hi - lo)) * (H - 14);
  const line = pts.map((v, n) => `${n ? 'L' : 'M'}${x(n).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const up = i.factor >= 1, gain = Math.round((i.factor - 1) * 100);
  return (
    <section className={'rf-hero' + (up ? '' : ' down')}>
      <span className="rf-hero-k">Your 1% curve</span>
      <div className="rf-hero-n"><b>{i.factor.toFixed(2)}×</b><span>{gain > 0 ? `${gain}% better than day one` : gain < 0 ? 'a dip. One kept day turns it' : 'where every journey starts'}</span></div>
      <svg className="rf-curve" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="rfFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.35" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient></defs>
        <line x1="0" x2={W} y1={y(1)} y2={y(1)} className="rf-base" />
        <path d={`${line} L${W} ${H} L0 ${H} Z`} fill="url(#rfFill)" />
        <path d={line} className="rf-line" />
        <circle cx={x(pts.length - 1)} cy={y(pts[pts.length - 1])} r="5" className="rf-dot" />
      </svg>
      <div className="rf-hero-f"><span><b>{i.kept}</b> {i.kept === 1 ? 'day' : 'days'} kept</span><span><b>{i.missed}</b> missed</span><span>Keep a day: +1%. Miss one: −1%.</span></div>
    </section>
  );
}

/** This week against last, and every tick counted as a vote */
function WeekTiles({ i }: { i: Insights }) {
  const diff = Math.round((i.week.rate - i.last.rate) * 100), cmp = i.week.due > 0 && i.last.due > 0;
  return (
    <div className="rf-tiles">
      <div className="card rf-tile">
        <small>This week</small>
        <b>{i.week.due ? pct(i.week.rate) : '—'}</b>
        {cmp ? <span className={'rf-trend' + (diff < 0 ? ' down' : '')}>{diff < 0 ? <TrendDown size={14} weight="bold" /> : <TrendUp size={14} weight="bold" />}{diff === 0 ? 'Same as last week' : `${Math.abs(diff)}% ${diff > 0 ? 'up' : 'down'} on last week`}</span>
          : <span className="rf-trend flat">of what was due</span>}
      </div>
      <div className="card rf-tile">
        <small>Votes cast</small>
        <b>{i.votes}</b>
        <span className="rf-trend flat">each one for who you’re becoming</span>
      </div>
    </div>
  );
}

/** What your record says: the habit you never drop, the one that needs care, your best day */
function Patterns({ i }: { i: Insights }) {
  const rows: { ico: React.ReactNode; tone: string; title: React.ReactNode; sub: string }[] = [];
  if (i.strong) rows.push({ ico: <Trophy size={18} weight="fill" />, tone: 'gold', title: <><b>{i.strong.h.name.trim()}</b> is your rock</>, sub: `${pct(i.strong.rate)} of its days in the last 4 weeks` });
  if (i.care) rows.push({ ico: <Plant size={18} weight="fill" />, tone: 'care', title: <><b>{i.care.h.name.trim()}</b> needs care</>, sub: `${pct(i.care.rate)} lately. A smaller version beats skipping it` });
  if (i.bestDay) rows.push({ ico: <CalendarCheck size={18} weight="fill" />, tone: 'blue', title: <>You show up best on <b>{i.bestDay}</b></>, sub: 'Put anything new or hard on that day' });
  if (!rows.length) return null;
  return <>
    <h2 className="section-title">What your record says</h2>
    <section className="card rf-list">
      {rows.map((r, n) => (
        <div key={n} className="rf-item rf-insight">
          <span className={'rf-ico ' + r.tone}>{r.ico}</span>
          <span className="rf-item-t"><span className="rf-it-t">{r.title}</span><small>{r.sub}</small></span>
        </div>
      ))}
    </section>
  </>;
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
            <input className="field rf-place" placeholder={`Where? e.g. ${placeFor(h.name)}`} maxLength={40} value={f[h.id].place} onChange={e => set(h.id, { place: e.target.value })} />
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
      <p className="rf-sub">Make it a little better: the new version becomes its name. Its votes, plant and streak stay.</p>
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
      <p className="rf-sub">Three weeks steady, every one of them. Ready to add the next habit?</p>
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

/** After the check-in, or a clean day with nothing to raise yet */
function Settled({ s, clean, onChange }: { s: State; clean: boolean; onChange?: () => void }) {
  const t = today(), tmr = addDays(t, 1), imp = improveOf(s);
  const plans = s.habits.map(h => ({ h, p: planOf(s, h.id, tmr) })).filter(x => x.p);
  const step = [...imp.steps].reverse().find(x => x.day === t && (x.kind === 'raise' || x.kind === 'back'));
  const stepH = step && s.habits.find(h => h.id === step.habit);
  const next = s.habits.filter(h => !steady(h, t)).map(h => ({ h, n: daysToSteady(h, t) })).filter(x => x.n > 0).sort((a, b) => a.n - b.n)[0];
  return (
    <section className="card rf-card">
      <span className="rf-eyebrow">{clean ? 'Clean day' : 'Tomorrow'}</span>
      <h2 className="rf-title">{clean ? (step ? (step.kind === 'raise' ? 'Bar raised.' : 'Stepped back.') : 'Keep the chain.') : 'Planned. Never miss twice.'}</h2>
      {step && stepH && <p className="rf-sub">{step.kind === 'raise' ? <>Now: <b>{stepH.name.trim()}</b>.</> : <>Back to <b>{stepH.name.trim()}</b>. Easier is fine; showing up is what counts.</>}</p>}
      {clean && !step && <p className="rf-sub">{next ? `${next.h.name.trim()} is ${next.n} ${next.n === 1 ? 'day' : 'days'} from raising its bar.` : 'Every habit got its vote today.'}</p>}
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
