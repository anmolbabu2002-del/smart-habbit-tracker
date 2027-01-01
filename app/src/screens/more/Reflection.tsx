// The 1% page: one small change at a time, and proof that it helped (rules in lib/trial.ts). On top is always the one
// next step: what gets in the way of the habit that struggles most (one tap), the change to try (one tap), its seven
// days, then before and after. Below it: are you getting better week by week, what turned out to work for you, and what
// it adds up to. Everything stays on the phone.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alarm as AlarmIcon, BatteryLow, CaretRight, Check, Clock, CloudRain, DeviceMobile, DeviceMobileSlash, HourglassMedium, Lightbulb, LinkSimple, Question, Shuffle, SunHorizon, Timer, Trash, TrendUp, X, type Icon } from '@phosphor-icons/react';
import { AnimatePresence } from 'motion/react';
import { WHYS, findings, sums, whyOf } from '../../lib/findings';
import { NAME_MAX, journeys, nextAsked, notNow, type Change, type Offer, type Trial, type Why } from '../../lib/improve';
import { DAYS, daysOf, finish, gotOf, grow, lately, little, markSeen, needOf, nowOf, optionsFor, start, titleOf, verdict, weeksOf, worked, type Option, type Week } from '../../lib/trial';
import { getState, useApp } from '../../lib/store';
import { journal, type Entry } from '../../lib/reflect';
import { parseYmd, today } from '../../lib/dates';
import { lockedToast, nameTaken, setHabitTime, takenToast } from '../../lib/actions';
import { habitLocked } from '../../lib/lock';
import { suggest } from '../../lib/noto/ask';
import { HabitEditor } from '../../components/HabitEditor';
import { HabitIcon } from '../../components/HabitIcon';
import { askToNotify } from '../../components/Reminder';
import { play } from '../../lib/sound';
import { toast } from '../../lib/celebrate';
import { haptic } from '../../lib/native';
import { Page } from './Page';
import type { Habit, State } from '../../lib/types';

export const htmlToText = (html: string) => {
  const d = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|li|blockquote)>/gi, '\n'), 'text/html');
  return (d.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
};

const WHY_ICON: Record<Why, Icon> = { tired: BatteryLow, time: HourglassMedium, forgot: Question, phone: DeviceMobile, mood: CloudRain, life: Shuffle };
const ICON: Record<Change, Icon> = { small: Timer, early: SunHorizon, alarm: AlarmIcon, time: Clock, phone: DeviceMobileSlash, after: LinkSimple, raise: TrendUp };
const per = (need: number) => (need === DAYS ? 'days' : 'times');

export function Reflection({ onBack }: { onBack: () => void }) {
  const s = useApp(), t = today(), entries = journal.use();
  const [go, setGo] = useState(false); // asked for another one today
  const [fix, setFix] = useState<{ id: string; why?: Why } | null>(null); // the habit being looked at, when it's not the one that came up
  const now = nowOf(s, t, go), h = fix && now.k !== 'run' && now.k !== 'result' ? s.habits.find(x => x.id === fix.id) : undefined;
  useEffect(markSeen, []);
  const weeks = useMemo(() => weeksOf(s, t), [s, t]), adds = useMemo(() => sums(s, t).slice(0, 3), [s, t]), works = worked(s).slice(0, 4), grew = journeys(s).slice(0, 3);
  const noticed = useMemo(() => findings(s, t).find(f => ['day', 'twice', 'key', 'load', 'back'].includes(f.id)), [s, t]);
  const notes = entries.filter(e => e.template !== 'week').sort((a, b) => b.date - a.date);
  const [showNotes, setShowNotes] = useState(false), [reading, setReading] = useState<Entry | null>(null);
  const done = () => { setFix(null); setGo(false); };
  return (
    <Page title="1% better" onBack={onBack}>
      {h ? <Fix key={h.id} s={s} h={h} why={fix!.why} onDone={done} onOther={id => setFix({ id })} />
        : now.k === 'fix' ? <Fix key={now.h.id} s={s} h={now.h} onDone={done} onOther={id => setFix({ id })} />
        : now.k === 'run' ? <Running t={now.t} h={now.h} />
        : now.k === 'result' ? <Result t={now.t} h={now.h} onAgain={() => setFix({ id: now.h.id, why: now.t.why })} />
        : now.k === 'grow' ? (now.offer.kind === 'raise' ? <Grow key={now.offer.h.id} s={s} o={now.offer} /> : <NextHabit s={s} o={now.offer} />)
        : <section className="card bt-card bt-quiet">
          {now.k === 'wait' ? <><h2>One small change a week</h2><p>After your first week, Noto finds the habit that needs help, and you fix it together.</p>
            <span className="hero-progress"><span className="progress"><i style={{ width: `${Math.max(4, (now.days / DAYS) * 100)}%` }} /></span><b>Day {Math.min(DAYS, now.days + 1)} of {DAYS}</b></span></>
            : now.k === 'empty' ? <><h2>One small change a week</h2><p>Add a habit first. After a week, this page helps you get better at it.</p></>
            : now.more ? <><h2>That’s enough for today</h2><p>One change at a time is what sticks.</p><button type="button" className="link" onClick={() => { play('tap'); setGo(true); }}>Look at another habit</button></>
            : <><h2>Nothing needs fixing</h2><p>Your habits are holding up. If one starts to slip, it shows up here first.</p></>}
        </section>}

      {weeks.length > 1 && <>
        <h2 className="section-title">Are you getting better?</h2>
        <Better weeks={weeks} noticed={noticed} />
      </>}

      {(works.length > 0 || grew.length > 0) && <>
        <h2 className="section-title">What works for you</h2>
        <section className="card rf-list">
          {works.map(x => { const q = s.habits.find(y => y.id === x.habit)!; return (
            <div key={x.id} className="rf-item"><Ico h={q} size={24} /><span className="rf-item-t"><b>{titleOf(x, q)}</b><small>{q.name.trim()}</small></span><span className="bt-gain"><b>{x.before} → {x.got}</b><small>{per(x.need)} a week</small></span></div>
          ); })}
          {grew.map(j => <div key={j.h.id} className="rf-item"><Ico h={j.h} size={24} /><span className="rf-item-t"><b>{j.names.slice(-2).join(' → ')}</b><small>since {parseYmd(j.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small></span></div>)}
        </section>
      </>}

      {adds.length > 0 && <>
        <h2 className="section-title">What it adds up to</h2>
        <section className="card rf-list">
          {adds.map(x => (
            <div key={x.h.id} className="rf-item"><Ico h={x.h} size={24} /><span className="rf-item-t"><b>{x.total}</b><small>{x.sub}</small></span>
              {x.year && <span className="bt-gain"><b>{x.year.replace(' in a year', '')}</b><small>in a year like this</small></span>}</div>
          ))}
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

const Ico = ({ h, size }: { h: Habit; size: number }) => <span className="rf-ico bt-ico" style={{ background: `var(--${h.color}-soft)` }}><HabitIcon icon={h.icon} color={h.color} size={size} /></span>;
const Head = ({ h, title, line }: { h: Habit; title: string; line: ReactNode }) => <div className="bt-head"><Ico h={h} size={30} /><div><h2>{title}</h2><p>{line}</p></div></div>;
/** How many of how many, as dots */
const Dots = ({ n, of, color }: { n: number; of: number; color?: string }) => <span className="bt-dots" aria-hidden>{Array.from({ length: of }, (_, i) => <i key={i} style={i < n ? { background: color || 'var(--ink-faint)' } : undefined} />)}</span>;

/** The habit that struggles most: what gets in the way, then the change to try. Two taps, and it's running */
function Fix({ s, h, why: given, onDone, onOther }: { s: State; h: Habit; why?: Why; onDone: () => void; onOther: (id: string) => void }) {
  const [why, setWhy] = useState<Why | undefined>(given), [other, setOther] = useState(false), name = h.name.trim(), r = lately(h);
  const opts = useMemo(() => (why ? optionsFor(s, h, why) : []), [s, h, why]);
  const go = (o: Option) => { start(h, o, why!); if (o.at != null) askToNotify(); play('check'); haptic.success(); onDone(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  return (
    <section className="card bt-card">
      <Head h={h} title={why ? 'Try one small change' : name} line={why ? `${name}, for the next 7 days` : <>Done <b>{r.done} of {r.due}</b> {per(needOf(h))} in {r.n >= 14 ? 'two weeks' : 'your first days'}</>} />
      {!why ? <>
        <h3>What gets in the way?</h3>
        <div className="rf-whys">{WHYS.map(w => { const I = WHY_ICON[w.id]; return <button key={w.id} type="button" className={'rf-why ' + w.id} onClick={() => { play('tap'); setWhy(w.id); }}><I size={26} weight="fill" /><b>{w.label}</b></button>; })}</div>
        {other ? <div className="bt-others">{s.habits.filter(x => x.id !== h.id).map(x => <button key={x.id} type="button" onClick={() => { play('tap'); onOther(x.id); }}><Ico h={x} size={22} /><span>{x.name.trim()}</span></button>)}</div>
          : <div className="bt-links">{s.habits.length > 1 && <button type="button" className="link" onClick={() => { play('tap'); setOther(true); }}>Another habit</button>}<button type="button" className="link" onClick={() => { play('tap'); notNow(h.id); onDone(); }}>Not now</button></div>}
      </> : <>
        <button type="button" className="rf-said" onClick={() => { play('tap'); setWhy(undefined); }} aria-label="Change what gets in the way">{whyOf(why).label}<X size={13} weight="bold" /></button>
        <div className="bt-opts">{opts.map((o, i) => { const I = ICON[o.change]; return <button key={o.change} type="button" className={i ? '' : 'best'} onClick={() => go(o)}><I size={24} weight="bold" /><span><b>{o.title}</b><small>{o.line}</small></span><em>{i ? 'Try' : 'Start'}</em></button>; })}</div>
      </>}
    </section>
  );
}

/** Its week: seven days, filling up */
function Running({ t, h }: { t: Trial; h: Habit }) {
  const [stop, setStop] = useState(false), days = daysOf(t, h), n = days.filter(d => d.k !== 'ahead').length, got = gotOf(t, h), I = ICON[t.change];
  const timed = t.at != null && h.at != null && t.change !== 'raise', hhmm = timed ? `${String(Math.floor(h.at! / 60)).padStart(2, '0')}:${String(h.at! % 60).padStart(2, '0')}` : '';
  return (
    <section className="card bt-card">
      <Head h={h} title={titleOf(t, h)} line={<>{t.change === 'raise' ? 'One step up' : h.name.trim()} · {n ? `day ${n} of ${DAYS}` : 'starts tomorrow'}</>} />
      <div className="bt-week" style={{ ['--hc' as string]: `var(--${h.color})` }}>{days.map(d => <span key={d.d} className={d.k}><i>{d.k === 'done' ? <Check size={17} weight="bold" /> : d.k === 'missed' ? <X size={13} weight="bold" /> : null}</i><b>{parseYmd(d.d).toLocaleDateString('en', { weekday: 'narrow' })}</b></span>)}</div>
      <p className="bt-so"><I size={18} weight="bold" />{n ? <span><b>{got} of {t.need}</b> so far. Before, it was {t.before} a week.</span> : <span>Before, it was <b>{t.before} of {t.need}</b> a week.</span>}</p>
      <div className="bt-links">
        {timed && <label className="link bt-time">Change the time<input type="time" aria-label="Time" value={hhmm} onChange={e => { const [a, b] = e.target.value.split(':').map(Number); if (!Number.isNaN(a)) setHabitTime(h.id, a * 60 + (b || 0), !!h.alarm); }} /></label>}
        <button type="button" className={'link' + (stop ? ' sure' : '')} onClick={() => { play('tap'); if (stop) finish(t, false); else { setStop(true); setTimeout(() => setStop(false), 3000); } }}>{stop ? 'Tap again to stop' : 'Stop this'}</button>
      </div>
    </section>
  );
}

/** Seven days on: before and after, and one decision */
function Result({ t, h, onAgain }: { t: Trial; h: Habit; onAgain: () => void }) {
  const got = gotOf(t, h), v = verdict(t, h), up = v === 'up', raise = t.change === 'raise', color = `var(--${h.color})`;
  const title = raise ? (up ? 'You can handle it' : 'A bit too much for now') : up ? 'That helped' : v === 'same' ? 'No difference yet' : 'That didn’t help';
  const keep = () => { finish(t, true); play(up ? 'check' : 'tap'); if (up) haptic.success(); toast(raise ? `${h.name.trim()} it is.` : up ? 'Kept. That’s one thing that works for you.' : 'Kept. Give it some more time.', 'good'); };
  const drop = () => { play('tap'); finish(t, false); if (raise) toast(`Back to ${t.was}. Showing up is what counts.`, 'good'); else onAgain(); };
  return (
    <section className="card bt-card">
      <Head h={h} title={title} line={raise ? h.name.trim() : `${h.name.trim()} · ${titleOf(t, h)}`} />
      <div className="bt-vs">
        <div><span>Before</span><Dots n={t.before} of={t.need} /><b>{t.before} of {t.need}</b></div>
        <div className="now"><span>This week</span><Dots n={got} of={t.need} color={color} /><b>{got} of {t.need}</b></div>
      </div>
      {up ? <><button type="button" className="btn block" onClick={keep}>Keep it</button><div className="bt-links"><button type="button" className="link" onClick={drop}>{raise ? `Go back to ${t.was}` : 'Try something else'}</button></div></>
        : <><button type="button" className="btn block" onClick={drop}>{raise ? `Go back to ${t.was}` : 'Try something else'}</button><div className="bt-links"><button type="button" className="link" onClick={keep}>Keep it anyway</button></div></>}
    </section>
  );
}

/** This week against the one before, and every week so far */
function Better({ weeks, noticed }: { weeks: Week[]; noticed?: { title: string; line: string } }) {
  const a = weeks[weeks.length - 1], b = weeks[weeks.length - 2], d = a.pct - b.pct, W = 300, H = 74, lo = Math.min(...weeks.map(w => w.pct)), hi = Math.max(...weeks.map(w => w.pct)), span = Math.max(20, hi - lo);
  const pts = weeks.map((w, i) => [8 + (i * (W - 16)) / (weeks.length - 1), H - 10 - ((w.pct - lo) / span) * (H - 22)]), line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(''), end = pts[pts.length - 1];
  return (
    <section className={'card bt-better' + (d > 0 ? ' up' : '')}>
      <div className="bt-big"><b>{d > 0 ? `${d}% better` : d ? `${-d}% lower` : a.pct === 100 ? 'Nothing missed' : 'Holding steady'}</b><span>{d ? 'than the week before' : a.pct === 100 ? 'two weeks in a row' : 'same as the week before'}</span></div>
      {weeks.length > 2 && <>
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden><path className="ar" d={`${line}L${end[0]},${H}L8,${H}Z`} /><path className="ln" d={line} />{pts.slice(0, -1).map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="2.6" />)}<circle className="end" cx={end[0]} cy={end[1]} r="6" /></svg>
        <div className="bt-ends"><span>{weeks.length - 1} weeks ago <b>{weeks[0].pct}%</b></span><span>now <b>{a.pct}%</b></span></div>
      </>}
      <p>Last 7 days: <b>{a.done} of {a.due}</b> done. The 7 before: {b.done} of {b.due}.</p>
      {noticed && <div className="bt-noticed"><Lightbulb size={22} weight="fill" /><span><b>{noticed.title}</b>{noticed.line}</span></div>}
    </section>
  );
}

/** Nothing struggles: a steady habit, a little better, tried for a week. A number in its name grows by itself; else
 *  Noto suggests (only this habit's name is sent, only on Suggest), or they write their own */
function Grow({ s, o }: { s: State; o: Extract<Offer, { kind: 'raise' }> }) {
  const name = o.h.name.trim(), up = little(name), ok = up && up.length <= NAME_MAX && !nameTaken(up, o.h.id) ? up : null;
  const [phase, setPhase] = useState<'ask' | 'wait' | 'pick'>('ask'), [picks, setPicks] = useState<string[]>([]), [own, setOwn] = useState('');
  const ask = async () => {
    play('tap'); setPhase('wait');
    try { setPicks((await suggest('raise', { name: s.name, habit: name, past: o.past })).picks); }
    catch { toast('Noto is busy right now. Write your own, or try again in a minute.'); }
    setPhase('pick');
  };
  const use = (x: string) => { const v = x.trim().replace(/\s+/g, ' '); if (!v || v === name) return; if (habitLocked()) { lockedToast('Renaming habits'); return; } if (nameTaken(v, o.h.id)) { takenToast(v); return; } grow(o.h, v); play('check'); haptic.success(); };
  return (
    <section className="card bt-card">
      <Head h={o.h} title="Make it a little better?" line={`${name} has been steady. Try one step up for 7 days.`} />
      {phase === 'pick' ? <>
        {picks.length > 0 && <div className="bt-opts">{picks.map(p => <button key={p} type="button" onClick={() => use(p)}><TrendUp size={22} weight="bold" /><span><b>{p}</b></span><em>Try</em></button>)}</div>}
        <label className="rf-own"><input className="field" value={own} maxLength={NAME_MAX} placeholder={picks.length ? 'Or write your own' : 'The better version'} onChange={e => setOwn(e.target.value)} /><small>{own.length}/{NAME_MAX}</small></label>
        {own.trim() && <button type="button" className="btn block" onClick={() => use(own)}>Start</button>}
      </> : <>
        {ok ? <div className="bt-opts"><button type="button" className="best" onClick={() => use(ok)}><TrendUp size={24} weight="bold" /><span><b>{ok}</b><small>Just a little more than now.</small></span><em>Start</em></button></div>
          : <button type="button" className="btn block" disabled={phase === 'wait'} onClick={ask}>{phase === 'wait' ? 'Thinking…' : 'Suggest a step'}</button>}
        {!ok && <span className="rf-fine">Only this habit’s name is sent to Noto.</span>}
      </>}
      <div className="bt-links">{phase !== 'pick' && <button type="button" className="link" onClick={() => { play('tap'); setPhase('pick'); }}>Write my own</button>}<button type="button" className="link" onClick={() => { play('tap'); notNow(o.h.id); }}>Not now</button></div>
    </section>
  );
}

/** Every habit automatic (three weeks steady): the next habit. Noto suggests three (only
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
    <section className="card bt-card">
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
