// The 1% page: one screen, one thing, one button (rules in lib/trial.ts). One true thing about your own days that you
// couldn't see yourself (lib/insight.ts), a tap to let Noto act on it, and a week later whether it worked. With nothing to
// say it shows what you've built so far. Everything stays on the phone.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { CaretRight, Moon, MoonStars, Sun, SunHorizon, Trash, type Icon } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { nextAsked, notNow, type Offer, type Trial } from '../../lib/improve';
import { DAY, type Art, type Find } from '../../lib/insight';
import { sums } from '../../lib/built';
import { DAYS, FIRST, daysOf, findLater, finish, gainOf, gotOf, grow, little, markSeen, nowOf, start, titleOf, unitOf, verdict, whenAsked, worked } from '../../lib/trial';
import { getState, useApp } from '../../lib/store';
import { journal, type Entry } from '../../lib/reflect';
import { today } from '../../lib/dates';
import { lockedToast, nameTaken, setHabitTime } from '../../lib/actions';
import { habitLocked } from '../../lib/lock';
import { clockText } from '../../lib/nudge';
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

const NOTO = { ...REST, ...EXPRESSIONS.joy.face };

export function Reflection({ onBack }: { onBack: () => void }) {
  const s = useApp(), now = nowOf(s, today());
  useEffect(markSeen, []);
  const notes = journal.use().filter(e => e.template !== 'week').sort((a, b) => b.date - a.date);
  const [sheet, setSheet] = useState(false), [reading, setReading] = useState<Entry | null>(null);
  const h = 'h' in now ? now.h : now.k === 'find' ? now.f.h : now.k === 'grow' && now.offer.kind === 'raise' ? now.offer.h : undefined;
  const any = s.habits.some(x => x.history.length) || notes.length > 0, built = <Built s={s} notes={notes} onRead={e => { setSheet(false); setReading(e); }} />;
  return (
    <Page title="1% better" onBack={onBack} className="one">
      <div className="one-wash" style={{ ['--hc' as string]: now.k === 'find' && now.f.art.k === 'towers' || !h ? 'var(--mint)' : `var(--${h.color})` }} />
      {now.k === 'find' ? <Found key={now.f.key} f={now.f} />
        : now.k === 'when' ? <When key={now.h.id} h={now.h} />
        : now.k === 'run' ? <Running t={now.t} h={now.h} />
        : now.k === 'result' ? <Result t={now.t} h={now.h} />
        : now.k === 'grow' ? (now.offer.kind === 'raise' ? <Grow key={now.offer.h.id} s={s} o={now.offer} /> : <NextHabit s={s} o={now.offer} />)
        : now.k === 'built' && any ? <motion.section className="one-built" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: 'easeOut' }}><h2>What you’ve built</h2>{built}{now.day ? <Soon day={now.day} /> : null}</motion.section>
        : <Stage id="empty" art={<Ring n={now.k === 'built' ? 1 : 0} of={DAYS} color="var(--mint)"><NotoArt f={NOTO} size={104} /></Ring>} title={now.k === 'empty' ? 'Add a habit first' : 'It starts with one'} line={now.k === 'empty' ? 'Then your days start to tell you things.' : 'Your first tick shows up here.'} />}
      {any && now.k !== 'built' && now.k !== 'empty' && <button type="button" className="one-more" onClick={() => { play('tap'); setSheet(true); }}>What you’ve built<CaretRight size={14} weight="bold" /></button>}
      <Sheet open={sheet} onClose={() => setSheet(false)} title="What you’ve built"><div className="one-sheet">{built}</div></Sheet>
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
      <div className="one-mid">{art}<h2 className={title.length > 34 ? 'long' : ''}>{title}</h2>{line && <p>{line}</p>}{children}</div>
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

// ── the pictures: flat drawings of solid things, seen a little from above ──
const Slab = ({ x, y, w, h, d = 11, on, i = 0 }: { x: number; y: number; w: number; h: number; d?: number; on: string; i?: number }) => <g className={'slab ' + on} style={{ animationDelay: `${0.12 + i * 0.045}s` }}>
  <path className="s" d={`M${x + w},${y}l${d},${-d * 0.62}v${h}l${-d},${d * 0.62}z`} /><path className="t" d={`M${x},${y}l${d},${-d * 0.62}h${w}l${-d},${d * 0.62}z`} /><rect className="f" x={x} y={y} width={w} height={h} /></g>;
/** Two stacks side by side, `of` high */
function Towers({ l, r, of = 10 }: { l: { n: number; on: string; label: string }; r: { n: number; on: string; label: string }; of?: number }) {
  const step = Math.min(24, 184 / of), one = (x: number, t: typeof l) => <g key={x}><ellipse className="sh" cx={x + 46} cy="210" rx="62" ry="6.5" />
    {Array.from({ length: of }, (_, i) => <Slab key={i} x={x} y={208 - (i + 1) * step} w={82} h={step * 0.8} on={i < t.n ? t.on : 'none'} i={i} />)}<text x={x + 45} y="238">{t.label}</text></g>;
  return <svg className="one-pic" viewBox="0 0 330 248" aria-hidden>{one(38, l)}{one(198, r)}</svg>;
}
/** When it was done, hour by hour, and the hour it stops */
function DayPic({ at, cut, color }: { at: number[]; cut?: number; color: string }) {
  const n: number[] = Array(18).fill(0); at.forEach(m => { n[Math.min(17, Math.max(0, Math.floor(m / 60) - 6))]++; });
  const most = Math.max(...n), rows = n.map(x => (x ? Math.max(1, Math.round(most > 7 ? (x * 7) / most : x)) : 0)), X = (h: number) => 9 + (h - 6) * 17.35, c = cut == null ? null : X(cut / 60), lx = c == null ? 0 : Math.min(296, Math.max(34, c));
  return <svg className="one-pic" viewBox="0 0 330 214" aria-hidden style={{ ['--pc' as string]: `var(--${color})`, ['--pe' as string]: `var(--${color}-edge)` }}>
    <rect className="zone" x="4" y="22" width={(c ?? 326) - 4} height="148" rx="16" />
    {rows.map((k, i) => Array.from({ length: k }, (_, j) => <g key={i + '-' + j} className="ball" style={{ animationDelay: `${0.12 + i * 0.03 + j * 0.04}s` }}><circle className="e" cx={X(i + 6) + 8.7} cy={158 - j * 18.4} r="8" /><circle className="c" cx={X(i + 6) + 8.7} cy={155 - j * 18.4} r="8" /><ellipse cx={X(i + 6) + 6} cy={152 - j * 18.4} rx="2.1" ry="1.5" fill="#fff" opacity=".7" /></g>))}
    {c != null && <path className="cut" d={`M${c},12V176`} />}
    {(c == null || c > 104) && <text className="q" x="6" y="200" textAnchor="start">Morning</text>}{(c == null || c < 226) && <text className="q" x="324" y="200" textAnchor="end">Night</text>}{c != null && <text className="lo" x={lx} y="200">{clockText(cut!).replace(':00', '')}</text>}
  </svg>;
}
/** Monday to Sunday, and the one that falls behind */
const WeekPic = ({ v, low }: { v: (number | null)[]; low: number }) => <svg className="one-pic" viewBox="0 0 330 222" aria-hidden>{v.map((p, i) => { const h = Math.max(5, (p ?? 0) * 150), x = 11 + i * 45; return <g key={i}><ellipse className="sh" cx={x + 19} cy="188" rx="20" ry="4.5" /><Slab x={x} y={186 - h} w={28} h={h} d={9} on={p == null ? 'none' : i === low ? 'bad' : 'good'} i={i} /><text className={i === low ? 'lo' : 'q'} x={x + 16} y="212">{DAY[(i + 1) % 7].slice(0, 3)}</text></g>; })}</svg>;
const Pic = ({ a, color }: { a: Art; color: string }) => a.k === 'day' ? <DayPic at={a.at} cut={a.cut} color={color} /> : a.k === 'week' ? <WeekPic v={a.v} low={a.low} /> : <Towers l={{ n: a.a, on: 'good', label: a.la }} r={{ n: a.b, on: 'bad', label: a.lb }} />;

/** One true thing about your days, and what Noto can do about it */
const Found = ({ f }: { f: Find }) => <Stage id={f.key} art={<Pic a={f.art} color={f.h.color} />} title={f.title} line={f.line}
  btn={[f.act.label, () => { start(f); if (f.act.at != null) askToNotify(); play('check'); haptic.success(); }]} link={['Not now', () => { play('tap'); findLater(f); }]} />;

/** The first days: a habit gets its time */
const TIMES: [string, number, Icon, string][] = [['Morning', 8 * 60, SunHorizon, 'orange'], ['Midday', 13 * 60, Sun, 'yellow'], ['Evening', 18 * 60, Moon, 'purple'], ['Night', 21 * 60, MoonStars, 'blue']];
function When({ h }: { h: Habit }) {
  const pick = (at: number) => { setHabitTime(h.id, at, false); askToNotify(); haptic.success(); toast(`${h.name.trim()} at ${clockText(at)}. I’ll remind you.`, 'good'); whenAsked(); };
  return <Stage id="when" art={<HabitIcon icon={h.icon} color={h.color} size={84} />} title="When will you do it?" line={h.name.trim()} link={['Not now', () => { play('tap'); whenAsked(); }]}>
    <div className="one-times">{TIMES.map(([label, at, I, c]) => <button key={label} type="button" onClick={() => pick(at)}><i style={{ color: `var(--${c})` }}><I size={34} weight="fill" /></i>{label}<small>{clockText(at).replace(':00', '')}</small></button>)}</div>
  </Stage>;
}

/** What the habits have come to, and what turned out to work. It never goes down */
function Built({ s, notes, onRead }: { s: State; notes: Entry[]; onRead: (e: Entry) => void }) {
  const list = sums(s), works = worked(s).slice(0, 6), [all, setAll] = useState(false), [old, setOld] = useState(false);
  return <>
    {(all ? list : list.slice(0, 5)).map(x => <div key={x.h.id} className="one-sum"><HabitIcon icon={x.h.icon} color={x.h.color} size={50} /><div><b>{x.total}</b><span>{x.sub}</span></div></div>)}
    {list.length > 5 && !all && <button type="button" className="link" onClick={() => { play('tap'); setAll(true); }}>Show all</button>}
    {works.length > 0 && <><h3>What works for you</h3>{works.map(x => { const q = s.habits.find(y => y.id === x.habit)!; return <div key={x.id} className="one-row"><HabitIcon icon={q.icon} color={q.color} size={34} /><span>{titleOf(x, q)}</span><b>+{gainOf(x, x.got!).replace(' more', '')}</b></div>; })}</>}
    {notes.length > 0 && <button type="button" className="link" onClick={() => { play('tap'); setOld(v => !v); }}>{old ? 'Hide older notes' : `Older notes (${notes.length})`}</button>}
    {old && notes.map(e => <button key={e.date} type="button" className="one-row note" onClick={() => { play('tap'); onRead(e); }}><span>{e.fields?.question || e.title || 'Untitled'}</span><small>{new Date(e.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small></button>)}
  </>;
}
/** The first two weeks: how far until there's something to compare */
const Soon = ({ day }: { day: number }) => <div className="one-soon"><i><b style={{ width: `${Math.min(100, (100 * day) / FIRST)}%` }} /></i><p>{FIRST - day > 0 ? `${FIRST - day} more ${FIRST - day === 1 ? 'day' : 'days'}, then your days tell you something new` : 'From tomorrow, your days tell you something new'}</p></div>;

/** Its days, filling up */
function Running({ t, h }: { t: Trial; h: Habit }) {
  const [sure, setSure] = useState(false), days = daysOf(t, h), n = days.filter(d => d.k !== 'ahead').length, wd = t.wd != null ? DAY[t.wd] : '';
  return <Stage id="run" art={<Ring of={days.length} color={`var(--${h.color})`} marks={days.map(d => d.k)}><Big h={h} /></Ring>} title={titleOf(t, h)} line={wd ? (n ? `${wd} ${n} of ${days.length}` : `Starts on ${wd}`) : n ? `Day ${n} of ${days.length}` : t.change === 'week' ? 'Starts on Monday' : 'Starts tomorrow'}
    link={[sure ? 'Tap again to stop' : 'Stop', () => { play('tap'); if (sure) finish(t, false); else { setSure(true); setTimeout(() => setSure(false), 3000); } }]} />;
}

/** Over: did it work? */
function Result({ t, h }: { t: Trial; h: Habit }) {
  const got = gotOf(t, h), v = verdict(t, h), up = v === 'up', raise = t.change === 'raise', back = raise ? `Back to ${t.was}` : 'Undo it', of = Math.min(10, Math.max(1, t.need)), fit = (n: number) => Math.round((n * of) / Math.max(1, t.need));
  const keep = () => { finish(t, true); play(up ? 'check' : 'tap'); if (up) haptic.success(); }, drop = () => { play('tap'); finish(t, false); };
  return <Stage id="result" art={raise ? <Ring n={got} of={t.need} color={`var(--${h.color})`}><Big h={h} /></Ring> : <Towers of={of} l={{ n: fit(t.before), on: 'was', label: `Before: ${t.before}` }} r={{ n: fit(got), on: up ? 'good' : 'bad', label: `Now: ${got}` }} />}
    title={raise ? (up ? 'You held it' : 'Too much for now') : up ? (got > t.before ? gainOf(t, got) : 'Nothing missed') : v === 'same' ? 'No change yet' : 'This one didn’t help'}
    line={raise ? `${got} of ${t.need} days` : up ? titleOf(t, h) : `${got} of ${t.need} ${unitOf(t)}`} btn={v !== 'down' ? ['Keep it', keep] : [back, drop]} link={v !== 'down' ? [back, drop] : ['Keep it anyway', keep]} />;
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
