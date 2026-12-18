// Reflection: getting 1% better every day (Atomic Habits). Tonight's check-in comes first, as one
// line with one button (what's waiting, why it's worth 10 seconds); the work itself opens in a short
// sheet (see lib/improve.ts): a habit still open gets a time for tomorrow (never miss twice); a clean
// day offers one small step for a habit steady for a week. Once done it shrinks to a single line.
// Then the record: the 1% graph, patterns, steps taken.
// Older notes from the nightly questions stay readable. Everything stays on the phone.
import { useEffect, useMemo, useState } from 'react';
import { Check, Trash, CaretRight, Plus, MapPin, Bell, Alarm as AlarmIcon, TrendUp, TrendDown, Trophy, Plant, CalendarCheck } from '@phosphor-icons/react';
import { insightsOf, type Insights } from '../../lib/insights';
import { AnimatePresence, motion } from 'motion/react';
import { getState, useApp } from '../../lib/store';
import { classify } from '../../lib/proofDictionary';
import { journal, takeCheckIn, type Entry } from '../../lib/reflect';
import { pendingHabits, requiredHabits } from '../../lib/lock';
const clockText = (m: number) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
import { addDays, nowDate, parseYmd, today } from '../../lib/dates';
import { MAX_SAME_ALARM, NAME_MAX, alarmsOn, improveOf, journeys, nextAsked, notNow, offerFor, planOf, planTomorrow, plansKept, raiseHabit, slipped, stepBack, stepBackOf, type Offer } from '../../lib/improve';
import { suggest } from '../../lib/noto/ask';
import { HabitEditor } from '../../components/HabitEditor';
import { play } from '../../lib/sound';
import { toast } from '../../lib/celebrate';
import { haptic } from '../../lib/native';
import { HabitIcon } from '../../components/HabitIcon';
import { Blob, Sparkle } from '../../components/Blob';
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
const planText = (p: { at?: number; place?: string }) => [p.at != null ? clockText(p.at) : '', p.place || ''].filter(Boolean).join(' · ');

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
      {ins && <OnePercent i={ins} />}
      {ins && <Patterns i={ins} />}
      <Sheet open={sheet && !!job} onClose={close} className="rf-check-sheet">
        {job === 'plan' && <Slips s={s} open={open} onDone={close} />}
        {job === 'offer' && offer && (offer.kind === 'raise' ? <Raise key={offer.h.id} s={s} o={offer} /> : <NextHabit s={s} o={offer} />)}
      </Sheet>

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

const shortDate = (d: string) => parseYmd(d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

/** The headline: the number, one smart line, and the graph: where it's been (tap a dip to see what was
 *  missed) and, dashed, where your recent pace leads */
function OnePercent({ i }: { i: Insights }) {
  const [dip, setDip] = useState<number | null>(null);
  const W = 300, H = 74, P = i.points, fc = i.forecast;
  const HX = fc ? W * 0.74 : W - 18; // the past takes this much; the forecast the rest
  const vals = [...P.map(p => p.f), fc?.f ?? P[P.length - 1].f];
  const lo = Math.min(...vals) - 0.004, hi = Math.max(...vals, lo + 0.03) + 0.004;
  const x = (n: number) => (P.length < 2 ? HX : (n / (P.length - 1)) * HX), y = (v: number) => H - 6 - ((v - lo) / (hi - lo)) * (H - 16);
  const line = P.map((p, n) => `${n ? 'L' : 'M'}${x(n).toFixed(1)} ${y(p.f).toFixed(1)}`).join(' ');
  const end = { x: x(P.length - 1), y: y(P[P.length - 1].f) }, fEnd = fc && { x: W - 14, y: y(fc.f) };
  const diff = Math.round((i.week.rate - i.last.rate) * 100), trend = i.week.due > 0 && i.last.due > 0 && diff !== 0;
  const up = i.factor >= 1, at = (px: number, py: number) => ({ left: `${(px / W) * 100}%`, top: `${(py / H) * 100}%` });
  const d = dip !== null ? P[dip] : null;
  return (
    <Blob shape={0} fill={up ? 'url(#rfHeroFill)' : '#8d95a8'} edge={up ? 'var(--orange-edge)' : '#565d6e'} depth={8} className={'rf-hero' + (up ? '' : ' down')}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs>
        <radialGradient id="rfHeroFill" cx="0.2" cy="0" r="1.2"><stop offset="0" stopColor="#ffb36b" /><stop offset="0.5" stopColor="#ff9142" /><stop offset="1" stopColor="#f0641a" /></radialGradient>
      </defs></svg>
      <div className="rf-hero-top">
        <span className="rf-hero-k">1% better a day</span>
        {i.week.due > 0 && <span className="rf-hero-chip" title="Against the same days last week">{trend && (diff > 0 ? <TrendUp size={14} weight="bold" /> : <TrendDown size={14} weight="bold" />)}{pct(i.week.rate)} this week</span>}
      </div>
      <b className="rf-hero-n">{i.factor.toFixed(2)}<i>×</i>
        <svg className="rf-squiggle" viewBox="0 0 120 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 8 C18 2 30 11 46 6 C62 1 74 10 90 5 C100 2 110 6 118 4" /></svg>
      </b>
      <p className="rf-hero-line">{i.line}</p>
      <div className="rf-curve-w">
        <svg className="rf-curve" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={line} className="rf-line" />
          {fEnd && <path d={`M${end.x} ${end.y} Q${(end.x + fEnd.x) / 2} ${(end.y + fEnd.y) / 2 + 4} ${fEnd.x} ${fEnd.y}`} className="rf-fore" />}
        </svg>
        {i.dips.map(n => (
          <button key={n} type="button" className={'rf-dip' + (dip === n ? ' on' : '')} style={at(x(n), y(P[n].f))} aria-label={'What happened on ' + shortDate(P[n].day)}
            onClick={() => { play('tap'); setDip(dip === n ? null : n); }} />
        ))}
        <span className="rf-star" style={at(end.x, end.y)}><Sparkle size={24} /></span>
        {fc && fEnd && <span className="rf-fore-tag" style={at(fEnd.x, fEnd.y)}>{fc.f.toFixed(2)}×<small>{fc.label}</small></span>}
        {/* the day's note pops up over the graph, above its dot: the card never changes size */}
        <AnimatePresence>{d && dip !== null && (() => {
          const px = (x(dip) / W) * 100, side = px < 30 ? 'l' : px > 70 ? 'r' : 'c';
          return (
            <motion.span key={d.day} className={'rf-dip-note ' + side} style={{ left: `${px}%`, top: `${(y(d.f) / H) * 100}%` }}
              initial={{ opacity: 0, scale: 0.6, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.08 } }}
              transition={{ type: 'spring', stiffness: 520, damping: 28 }}>
              <b>{shortDate(d.day)}</b><span>{pct(d.share ?? 0)} done{d.missed.length ? <> · missed {d.missed.join(', ')}</> : null}</span>
            </motion.span>
          );
        })()}</AnimatePresence>
      </div>
    </Blob>
  );
}

const DAY_SHORT: Record<string, string> = { Mondays: 'Mon', Tuesdays: 'Tue', Wednesdays: 'Wed', Thursdays: 'Thu', Fridays: 'Fri', Saturdays: 'Sat', Sundays: 'Sun' };
type Tile = { tone: 'gold' | 'care' | 'mint'; ico: React.ReactNode; k: string; names: string[]; all?: string; list?: { h: Habit; rate: number; was?: number; slipping?: boolean }[]; days?: string[]; weak?: string[] };

/** Three tiles: the habits you never drop, the ones to nurse (low, or slipping), your best and weak days.
 *  Two fit by name ("A & B"); more show the first and "+2", stacked like a pile of stickers, and a tap opens them all. */
function Patterns({ i }: { i: Insights }) {
  const [open, setOpen] = useState<Tile | null>(null);
  const tiles: Tile[] = [];
  if (i.strong.length) tiles.push({ tone: 'gold', ico: <Trophy size={20} weight="fill" />, k: i.strong.length > 1 ? 'Your rocks' : 'Your rock', names: i.strong.map(x => x.h.name.trim()), list: i.strong,
    all: i.strong.length > 2 && i.strong.length === i.habits ? `All ${i.habits} habits` : undefined });
  if (i.care.length) tiles.push({ tone: 'care', ico: <Plant size={20} weight="fill" />, k: i.care.every(c => c.slipping) ? 'Slipping' : 'Needs care', names: i.care.map(x => x.h.name.trim()), list: i.care });
  if (i.bestDays.length || i.weakDays.length) {
    const b = i.bestDays;
    tiles.push({ tone: 'mint', ico: <CalendarCheck size={20} weight="fill" />, k: b.length ? (b.length > 1 ? 'Best days' : 'Best day') : 'Weak day',
      names: b.length ? (b.length === 1 ? [b[0].replace(/s$/, '')] : b.map(x => DAY_SHORT[x])) : [i.weakDays[0].replace(/s$/, '')], days: b, weak: i.weakDays });
  }
  if (!tiles.length) return null;
  const TINT: Record<Tile['tone'], [string, string]> = {
    gold: ['color-mix(in srgb, var(--yellow) 20%, var(--card))', 'color-mix(in srgb, var(--yellow) 55%, var(--card))'],
    care: ['color-mix(in srgb, var(--orange) 16%, var(--card))', 'color-mix(in srgb, var(--orange) 45%, var(--card))'],
    mint: ['color-mix(in srgb, var(--mint) 18%, var(--card))', 'color-mix(in srgb, var(--mint) 50%, var(--card))']
  };
  return <>
    <div className="rf-tiles">
      {tiles.map((t, n) => {
        const many = t.names.length > 1, both = t.names.length === 2 && t.names.join(' & ').length <= 15;
        const more = t.all || both ? 0 : t.names.length - 1, tap = many || !!t.weak?.length;
        return (
          <button key={t.k} type="button" className={'rf-tile-btn' + (tap ? ' many' : '')} disabled={!tap} onClick={() => { play('tap'); setOpen(t); }}>
            <Blob shape={n + 1} fill={TINT[t.tone][0]} edge={TINT[t.tone][1]} depth={5} stack={many} className={'rf-tile ' + t.tone}>
              {more > 0 && <em className="rf-more">+{more}</em>}
              <span className="rf-tile-ico">{t.ico}</span>
              <b>{t.all || (both ? t.names.join(' & ') : t.names[0])}</b>
              <small>{t.k}</small>
              {t.days?.length && t.weak?.length ? <span className="rf-weak"><TrendDown size={12} weight="bold" />{t.weak.map(w => DAY_SHORT[w]).join(' ')}</span> : null}
            </Blob>
          </button>
        );
      })}
    </div>
    <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.k} className="rf-sheet">
      {open?.list && <div className="rf-pile">
        {open.list.map((x, n) => (
          <Blob key={x.h.id} shape={n} fill={TINT[open.tone][0]} edge={TINT[open.tone][1]} depth={4} className={'rf-pile-row ' + open.tone}>
            <span className="rf-ico" style={{ background: `var(--${x.h.color}-soft)` }}><HabitIcon icon={x.h.icon} color={x.h.color} size={20} /></span>
            <span className="rf-pile-t"><b>{x.h.name.trim()}</b>{x.slipping && x.was !== undefined && <small><TrendDown size={12} weight="bold" /> from {pct(x.was)}</small>}</span>
            <span className="rf-pct">{pct(x.rate)}</span>
          </Blob>
        ))}
        <p className="rf-pile-note">{open.tone === 'gold' ? 'Done on most of their days in the last 4 weeks.' : 'Low or slipping lately. A smaller version beats skipping.'}</p>
      </div>}
      {(open?.days || open?.weak) && <div className="rf-week">
        {['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'].map(d => {
          const on = open.days?.includes(d), weak = open.weak?.includes(d);
          return <span key={d} className={'rf-wday' + (on ? ' on' : weak ? ' weak' : '')}>{on && <Sparkle size={16} color="#fff" />}{weak && <TrendDown size={15} weight="bold" />}<b>{DAY_SHORT[d]}</b></span>;
        })}
        <p className="rf-pile-note">{open.days?.length ? 'Your best days: put anything new or hard there. ' : ''}{open.weak?.length ? `You miss most on ${open.weak.map(w => w.replace(/s$/, '')).join(' and ')}. Do those habits early that day.` : ''}</p>
      </div>}
    </Sheet>
  </>;
}

/** Tonight's check-in, at the top: what's waiting, why it's worth 10 seconds, one button */
function CheckIn({ s, job, open, offer, kept, onGo }: { s: State; job: 'plan' | 'offer'; open: Habit[]; offer: Offer | null; kept: { kept: number; of: number }; onGo: () => void }) {
  const t = today();
  let icons: Habit[] = [], k = '', title = '', why = '', go = '';
  if (job === 'plan') {
    const twice = open.some(h => slipped(h, addDays(t, -1)));
    icons = open; k = twice ? 'Never miss twice' : 'Tonight · 10 sec';
    title = open.length === 1 ? `${open[0].name.trim()} is still open` : `${open.length} habits still open`;
    // the reason to act: your own record once there is one, else what planning does
    why = kept.of >= 2 ? `You kept ${kept.kept} of ${kept.of} plans so far` : 'A set time makes tomorrow 2× likelier';
    go = 'Plan tomorrow';
  } else if (offer?.kind === 'raise') {
    icons = [offer.h]; k = 'Clean day'; title = `${offer.h.name.trim()}: steady for a week`; why = 'Make it a bit harder. Its streak stays.'; go = 'Raise it';
  } else {
    icons = s.habits; k = 'Clean day'; title = 'Your habits run themselves'; why = 'Ready for one more?'; go = 'See ideas';
  }
  return (
    <Blob shape={2} fill="var(--card)" edge="var(--line-strong)" depth={5} className="rf-ci">
      <span className="rf-ci-icons">{icons.slice(0, 3).map(h => <span key={h.id} className="rf-ico" style={{ background: `var(--${h.color}-soft)` }}><HabitIcon icon={h.icon} color={h.color} size={22} /></span>)}</span>
      <span className="rf-ci-t"><small>{k}</small><b>{title}</b><span>{why}</span></span>
      <button type="button" className="btn cta rf-ci-go" onClick={onGo}>{go}</button>
    </Blob>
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
    rows.forEach(h => planTomorrow(h.id, f[h.id].at, f[h.id].place, f[h.id].alarm));
    if (rows.some(h => f[h.id].alarm)) askToNotify();
    const ready_ = rows;
    play('check'); haptic.success(); toast(ready_.length === 1 ? `Planned: ${ready_[0].name.trim()} tomorrow` : 'Planned for tomorrow', 'good'); onDone();
  };
  return (
    <section className="card rf-card">
      <h2 className="rf-title">{many ? 'Tough day. Pick one for tomorrow.' : 'If not tonight, when tomorrow?'}</h2>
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
      <b>{lead}</b>
      <span className="rf-line-t">
        {plans.length ? plans.map(({ h, p }) => <span key={h.id}>{p!.alarm ? <AlarmIcon size={12} weight="bold" /> : <Bell size={12} weight="bold" />}{h.name.trim()} · {planText(p!)}</span>)
          : step && stepH ? <span>{stepH.name.trim()}</span> : <span>Every habit got its vote</span>}
      </span>
      {onChange && plans.length > 0 && <button type="button" className="link" onClick={onChange}>Change</button>}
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
