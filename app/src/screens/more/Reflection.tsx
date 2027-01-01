// The 1% page: one screen, one thing, one button (rules in lib/trial.ts). The habit that struggles most, what gets in
// the way, one change to try, its seven days, and whether it worked. Never more than one of those at a time; the weeks
// so far and what turned out to work wait behind one quiet line at the bottom. Everything stays on the phone.
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Alarm as AlarmIcon, BatteryLow, CaretRight, Clock, CloudRain, DeviceMobile, DeviceMobileSlash, HourglassMedium, LinkSimple, Question, Shuffle, SunHorizon, Timer, Trash, TrendUp, type Icon } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { WHYS } from '../../lib/findings';
import { nextAsked, notNow, type Change, type Offer, type Trial, type Why } from '../../lib/improve';
import { DAYS, daysOf, finish, gotOf, grow, lately, little, markSeen, needOf, nowOf, optionsFor, start, titleOf, verdict, weeksOf, worked, type Week } from '../../lib/trial';
import { getState, useApp } from '../../lib/store';
import { journal, type Entry } from '../../lib/reflect';
import { today } from '../../lib/dates';
import { lockedToast, nameTaken } from '../../lib/actions';
import { habitLocked } from '../../lib/lock';
import { suggest } from '../../lib/noto/ask';
import { EXPRESSIONS, REST } from '../../lib/noto/face';
import { HabitEditor } from '../../components/HabitEditor';
import { HabitIcon } from '../../components/HabitIcon';
import { NotoArt } from '../../components/NotoArt';
import { Sheet } from '../../components/Sheet';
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
const per = (need: number) => (need === DAYS ? 'days a week' : 'times a week');
const NOTO = { ...REST, ...EXPRESSIONS.joy.face };

export function Reflection({ onBack }: { onBack: () => void }) {
  const s = useApp(), t = today(), [go, setGo] = useState(false); // go: asked for another one today
  const [again, setAgain] = useState<{ id: string; why?: Why } | null>(null); // didn't help: straight to the next idea
  const now = nowOf(s, t, go), retry = again && now.k !== 'run' && now.k !== 'result' ? s.habits.find(x => x.id === again.id) : undefined;
  useEffect(markSeen, []);
  const weeks = useMemo(() => weeksOf(s, t), [s, t]), up = weeks.length > 1 ? weeks[weeks.length - 1].pct - weeks[weeks.length - 2].pct : 0;
  const notes = journal.use().filter(e => e.template !== 'week').sort((a, b) => b.date - a.date), works = worked(s).slice(0, 5);
  const [sheet, setSheet] = useState(false), [showNotes, setShowNotes] = useState(false), [reading, setReading] = useState<Entry | null>(null);
  const h = retry || ('h' in now ? now.h : now.k === 'grow' && now.offer.kind === 'raise' ? now.offer.h : undefined), done = () => { setAgain(null); setGo(false); };
  const calm = !retry && now.k === 'calm';
  return (
    <Page title="1% better" onBack={onBack} className="one">
      <div className="one-wash" style={{ ['--hc' as string]: h ? `var(--${h.color})` : 'var(--mint)' }} />
      {retry || now.k === 'fix' ? <Fix key={h!.id + !!retry} s={s} h={h!} why={retry ? again!.why : undefined} onDone={done} />
        : now.k === 'run' ? <Running t={now.t} h={now.h} />
        : now.k === 'result' ? <Result t={now.t} h={now.h} onAgain={() => setAgain({ id: now.h.id, why: now.t.why })} />
        : now.k === 'grow' ? (now.offer.kind === 'raise' ? <Grow key={now.offer.h.id} s={s} o={now.offer} /> : <NextHabit s={s} o={now.offer} />)
        : now.k === 'wait' || now.k === 'empty' ? <Stage id="wait" art={<Ring n={now.k === 'wait' ? now.days : 0} of={DAYS} color="var(--mint)"><NotoArt f={NOTO} size={104} /></Ring>} title={now.k === 'wait' ? `Day ${Math.min(DAYS, now.days + 1)} of ${DAYS}` : 'Add a habit first'} line={now.k === 'wait' ? 'Keep going. Then we fix one thing together.' : 'After a week, we fix one thing together.'} />
        : <Stage id="calm" art={weeks.length > 2 ? <Line weeks={weeks} /> : <Ring n={DAYS} of={DAYS} color="var(--mint)"><NotoArt f={NOTO} size={104} /></Ring>} title={up > 0 ? `${up}% better` : 'You’re holding up'} line={up > 0 ? 'than the week before' : 'Nothing needs fixing today.'}
          link={now.k === 'calm' && now.more ? ['Fix another habit', () => { play('tap'); setGo(true); }] : undefined} />}
      {(weeks.length > 1 || works.length > 0 || notes.length > 0) && <button type="button" className="one-more" onClick={() => { play('tap'); setSheet(true); }}>{!calm && up > 0 ? <><TrendUp size={17} weight="bold" />{up}% better than last week</> : 'Your progress'}<CaretRight size={14} weight="bold" /></button>}

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Your progress">
        <div className="one-sheet">
          {weeks.length > 2 && <Line weeks={weeks} ends />}
          {works.length > 0 && <><h3>What works for you</h3>{works.map(x => { const q = s.habits.find(y => y.id === x.habit)!; return <div key={x.id} className="one-row"><HabitIcon icon={q.icon} color={q.color} size={34} /><span>{titleOf(x, q)}</span><b>{x.before} → {x.got}</b></div>; })}</>}
          {weeks.length < 3 && !works.length && <p>Your weeks show up here as you go.</p>}
          {notes.length > 0 && <button type="button" className="link" onClick={() => { play('tap'); setShowNotes(v => !v); }}>{showNotes ? 'Hide older notes' : `Older notes (${notes.length})`}</button>}
          {showNotes && notes.map(e => <button key={e.date} type="button" className="one-row note" onClick={() => { play('tap'); setSheet(false); setReading(e); }}><span>{e.fields?.question || e.title || 'Untitled'}</span><small>{new Date(e.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small></button>)}
        </div>
      </Sheet>
      <AnimatePresence>{reading && <Note key="note" entry={reading} onClose={() => setReading(null)} />}</AnimatePresence>
    </Page>
  );
}

// ── the one screen ──
type Press = [string, () => void, boolean?];
/** A picture, a few words, one button, and at most one quiet way out */
function Stage({ id, art, title, line, btn, link, children }: { id: string; art?: ReactNode; title: string; line?: ReactNode; btn?: Press; link?: Press; children?: ReactNode }) {
  return (
    <motion.section key={id} className="one-stage" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: 'easeOut' }}>
      <div className="one-mid">{art}<h2>{title}</h2>{line && <p>{line}</p>}{children}</div>
      <div className="one-end">{btn && <button type="button" className="btn block" disabled={btn[2]} onClick={btn[1]}>{btn[0]}</button>}{link && <button type="button" className="link" onClick={link[1]}>{link[0]}</button>}</div>
    </motion.section>
  );
}
/** n of `of` parts of a ring, round whatever it's about */
function Ring({ n, of, color, marks, children }: { n?: number; of: number; color: string; marks?: string[]; children: ReactNode }) {
  const R = 84, gap = of > 1 ? 15 : 0, step = 360 / of, at = (a: number) => [95 + R * Math.sin((a * Math.PI) / 180), 95 - R * Math.cos((a * Math.PI) / 180)].map(v => v.toFixed(2)).join(',');
  return <div className="one-ring" style={{ ['--hc' as string]: color } as CSSProperties}>
    <svg viewBox="0 0 190 190" aria-hidden>{Array.from({ length: of }, (_, i) => <path key={i} className={marks ? marks[i] : i < n! ? 'done' : ''} style={{ animationDelay: `${0.15 + i * 0.07}s` }} d={`M${at(i * step + gap / 2)}A${R},${R} 0 ${step - gap > 180 ? 1 : 0} 1 ${at((i + 1) * step - gap / 2)}`} />)}</svg>
    <span>{children}</span>
  </div>;
}
const Big = ({ h }: { h: Habit }) => <HabitIcon icon={h.icon} color={h.color} size={92} />;
/** How much of it got done, week by week */
function Line({ weeks, ends }: { weeks: Week[]; ends?: boolean }) {
  const W = 320, H = 130, lo = Math.min(...weeks.map(w => w.pct)), hi = Math.max(...weeks.map(w => w.pct)), span = Math.max(24, hi - lo), x = (i: number) => 12 + (i * (W - 24)) / (weeks.length - 1), y = (v: number) => H - 22 - ((v - lo) / span) * (H - 42);
  const pts = weeks.map((w, i) => [x(i), y(w.pct)]), line = pts.map(([a, b], i) => { if (!i) return `M${a},${b}`; const [c, d] = pts[i - 1], m = (a + c) / 2; return `C${m},${d} ${m},${b} ${a},${b}`; }).join(''), end = pts[pts.length - 1];
  return <div className="one-line"><svg viewBox={`0 0 ${W} ${H}`} aria-hidden><defs><linearGradient id="oneg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--mint)" stopOpacity=".26" /><stop offset="1" stopColor="var(--mint)" stopOpacity="0" /></linearGradient></defs><path d={`${line}L${end[0]},${H}L${pts[0][0]},${H}Z`} fill="url(#oneg)" /><path d={line} className="ln" /><circle cx={end[0]} cy={end[1]} r="8" /></svg>
    {ends && <p><span>{weeks.length - 1} weeks ago <b>{weeks[0].pct}%</b></span><span>Now <b>{weeks[weeks.length - 1].pct}%</b></span></p>}</div>;
}

/** The habit that struggles most → what gets in the way → one idea → go */
function Fix({ s, h, why: given, onDone }: { s: State; h: Habit; why?: Why; onDone: () => void }) {
  const [ask, setAsk] = useState(false), [why, setWhy] = useState<Why | undefined>(given), [i, setI] = useState(0), r = lately(h);
  const opts = useMemo(() => (why ? optionsFor(s, h, why) : []), [s, h, why]), o = opts[i % Math.max(1, opts.length)];
  if (why && o) { const I = ICON[o.change]; return <Stage id={o.change} art={<Ring n={0} of={DAYS} color={`var(--${h.color})`}><I size={84} weight="fill" color={`var(--${h.color})`} /></Ring>} title={o.title} line={`${h.name.trim()}, just for 7 days`}
    btn={['Try it', () => { start(h, o, why); if (o.at != null) askToNotify(); play('check'); haptic.success(); onDone(); }]} link={opts.length > 1 ? ['Another idea', () => { play('tap'); setI(i + 1); }] : undefined} />; }
  if (ask) return <Stage id="why" title="What gets in the way?" line={h.name.trim()}><div className="one-whys">{WHYS.map(w => { const I = WHY_ICON[w.id]; return <button key={w.id} type="button" className={w.id} onClick={() => { play('tap'); setWhy(w.id); }}><i><I size={34} weight="fill" /></i>{w.label}</button>; })}</div></Stage>;
  return <Stage id="fix" art={<Ring n={r.week} of={needOf(h)} color={`var(--${h.color})`}><Big h={h} /></Ring>} title={`${h.name.trim()} needs a little help`} line={`${r.week} of ${needOf(h)} ${needOf(h) === DAYS ? 'days' : 'times a week'}`}
    btn={['Fix it', () => { play('tap'); setAsk(true); }]} link={['Not now', () => { play('tap'); notNow(h.id); onDone(); }]} />;
}

/** Its seven days, filling up */
function Running({ t, h }: { t: Trial; h: Habit }) {
  const [sure, setSure] = useState(false), days = daysOf(t, h), n = days.filter(d => d.k !== 'ahead').length;
  return <Stage id="run" art={<Ring of={DAYS} color={`var(--${h.color})`} marks={days.map(d => d.k)}><Big h={h} /></Ring>} title={titleOf(t, h)} line={n ? `Day ${n} of ${DAYS}` : 'Starts tomorrow'}
    link={[sure ? 'Tap again to stop' : 'Stop', () => { play('tap'); if (sure) finish(t, false); else { setSure(true); setTimeout(() => setSure(false), 3000); } }]} />;
}

/** Seven days on: did it work? */
function Result({ t, h, onAgain }: { t: Trial; h: Habit; onAgain: () => void }) {
  const got = gotOf(t, h), v = verdict(t, h), up = v === 'up', raise = t.change === 'raise', back = raise ? `Back to ${t.was}` : 'Try something else';
  const keep = () => { finish(t, true); play(up ? 'check' : 'tap'); if (up) haptic.success(); };
  const drop = () => { play('tap'); finish(t, false); if (!raise) onAgain(); };
  return <Stage id="result" art={<Ring n={got} of={t.need} color={`var(--${h.color})`}><Big h={h} /></Ring>} title={up ? 'It worked' : v === 'same' ? 'No change yet' : 'Not this one'}
    line={<><b className="one-num">{t.before} → {got}</b>{per(t.need)}</>} btn={up ? ['Keep it', keep] : [back, drop]} link={up ? [back, drop] : ['Keep it anyway', keep]} />;
}

/** Nothing struggles: a steady habit, a little more. A number in its name grows by itself; else Noto suggests (only its name is sent, only on a tap) */
function Grow({ s, o }: { s: State; o: Extract<Offer, { kind: 'raise' }> }) {
  const name = o.h.name.trim(), up = little(name), [picks, setPicks] = useState<string[]>(() => (up && up.length <= 32 && !nameTaken(up, o.h.id) ? [up] : [])), [i, setI] = useState(0), [wait, setWait] = useState(false);
  const v = picks[i % Math.max(1, picks.length)], art = <Ring n={DAYS} of={DAYS} color={`var(--${o.h.color})`}><Big h={o.h} /></Ring>, no: Press = ['Not now', () => { play('tap'); notNow(o.h.id); }];
  const ask = async () => {
    play('tap'); setWait(true);
    try { setPicks((await suggest('raise', { name: s.name, habit: name, past: o.past })).picks.filter(x => x !== name && !nameTaken(x, o.h.id))); } catch { toast('Noto is busy right now. Try again in a minute.'); }
    setWait(false);
  };
  if (!v) return <Stage id="grow" art={art} title={`${name} is solid`} line="Ready for a little more?" btn={[wait ? 'Thinking…' : 'Suggest a step', ask, wait]} link={no}><small className="one-fine">Only its name is sent to Noto</small></Stage>;
  return <Stage id={v} art={art} title={`${v}?`} line="One small step up, just for 7 days" btn={['Try it', () => { if (habitLocked()) { lockedToast('Renaming habits'); return; } grow(o.h, v); play('check'); haptic.success(); }]} link={picks.length > 1 ? ['Another idea', () => { play('tap'); setI(i + 1); }] : no} />;
}

/** Every habit runs itself: one more? Noto suggests (only the habit names are sent, only on a tap) */
function NextHabit({ s, o }: { s: State; o: Extract<Offer, { kind: 'next' }> }) {
  const [ideas, setIdeas] = useState<{ name: string; why: string }[]>([]), [i, setI] = useState(0), [wait, setWait] = useState(false), [add, setAdd] = useState<string | null>(null), before = s.habits.length, x = ideas[i % Math.max(1, ideas.length)];
  const ask = async () => { play('tap'); setWait(true); try { setIdeas((await suggest('next', { name: s.name, names: o.names })).ideas); } catch { toast('Noto is busy right now. Try again in a minute.'); } setWait(false); };
  const art = <Ring n={DAYS} of={DAYS} color="var(--mint)"><NotoArt f={NOTO} size={104} /></Ring>;
  return <>
    {x ? <Stage id={x.name} art={art} title={x.name} line={x.why} btn={['Add it', () => { play('tap'); setAdd(x.name); }]} link={['Another idea', () => { play('tap'); setI(i + 1); }]} />
      : <Stage id="next" art={art} title="Your habits run themselves" line="Ready for one more?" btn={[wait ? 'Thinking…' : 'Show me ideas', ask, wait]} link={['Not now', () => { play('tap'); nextAsked(); }]}><small className="one-fine">Only your habit names are sent to Noto</small></Stage>}
    <HabitEditor open={add !== null} habit={null} initialName={add || ''} onClose={() => { setAdd(null); if (getState().habits.length > before) nextAsked(); }} />
  </>;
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
