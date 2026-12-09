// Rate me: Noto walks through your last 8 weeks, drawn as a city, and points at what it finds. The
// AI sees only the habits you pick, only after you press Send; the counts next to what it points at
// are worked out on the phone, so they're always true.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, Eye, Lightning, ShieldCheck } from '@phosphor-icons/react';
import { City, RateScene, cityAt } from './scenes';
import { Dots, Frame, Says, me, rise, type Power } from './shared';
import { Convo, useLive } from './live';
import { NotoLive, useNotoBrain } from '../../components/NotoLive';
import { HabitIcon } from '../../components/HabitIcon';
import { Sheet } from '../../components/Sheet';
import { buildLive, type Fix, type Stop } from '../../lib/noto/ask';
import { cellsOf, evidence, filesOf, study } from '../../lib/noto/study';
import { memoryOn } from '../../lib/noto/memory';
import { useApp } from '../../lib/store';
import { parseYmd, today } from '../../lib/dates';
import { toast } from '../../lib/celebrate';
import { haptic } from '../../lib/native';
import { play } from '../../lib/sound';

const MAX = 12, KEY = 'notoFix';
/** 2026-10-01, 2026-10-02 … as "Oct 1, 2; Nov 5" */
function short(days: string[]) {
  const by = new Map<string, number[]>();
  for (const d of days) { const x = parseYmd(d), m = x.toLocaleDateString(undefined, { month: 'short' }); by.set(m, [...(by.get(m) || []), x.getDate()]); }
  return [...by].map(([m, l]) => `${m} ${l.join(', ')}`).join('; ') || 'none';
}
type Kept = { text: string; ids: string[]; day: string };
function kept(): Kept | null { try { return memoryOn() ? JSON.parse(localStorage.getItem(KEY) || 'null') : null; } catch { return null; } }

export function RateMe({ exit }: Power) {
  const brain = useNotoBrain(), live = useLive('rate', brain);
  const habits = useApp().habits;
  const [picked, setPicked] = useState<string[]>([]); // nothing is ticked until you tick it
  const [step, setStep] = useState<'pick' | 'scan' | 'walk' | 'talk'>('pick');
  const [see, setSee] = useState(false), [sent, setSent] = useState(false);
  const [stops, setStops] = useState<Stop[]>([]), [at, setAt] = useState(0), [fix, setFix] = useState<Fix | null>(null), [took, setTook] = useState(false);
  const chosen = useMemo(() => habits.filter(h => picked.includes(h.id)), [habits, picked]);
  const st = useMemo(() => study(chosen), [chosen]), cells = useMemo(() => cellsOf(chosen), [chosen]);
  const all = habits.slice(0, MAX), allOn = all.length > 0 && all.every(h => picked.includes(h.id));
  const back = useCallback(() => { if (step === 'pick') exit(); else { setStep('pick'); setSent(false); live.reset(); } }, [step, exit, live]);

  // only the ticked habits, and the fix agreed last time if it was about these same ones
  const last = kept(), mayLast = last && last.ids.every(id => picked.includes(id)) ? `"${last.text}", on ${last.day}` : '';
  const extra = { picked, files: filesOf(chosen), found: st.findings.map(f => `${f.title}: ${f.text}`), last: mayLast };
  const body = buildLive('rate', { name: me().name, ...extra, turns: [] }) as { name: string; habits: { name: string; plan: string; since: string; votes: number; done: string[]; missed: string[]; facts: string }[] };
  const own = (): Stop[] => st.findings.map(f => ({ title: f.title, say: f.text, good: f.good, feel: f.good ? 'proud' : 'thinking', move: f.good ? 'clap' : 'none', show: f.show }));
  /** what Noto points at must really show it */
  const honest = (l: Stop[]) => { const avg = evidence(chosen, {}); const p = avg.due ? avg.done / avg.due : 0; return l.filter(s => { const e = evidence(chosen, s.show); if (!e.due) return false; const r = e.done / e.due; return e.due === avg.due || (s.good ? r >= p - 0.03 : r <= p + 0.03); }); };

  const go = async (ask: boolean) => {
    setStep('scan'); setSent(ask); setAt(0); setTook(false); play('whoosh');
    const r = ask ? await live.send('Walk me through it. Be honest.', extra, { quiet: true }) : (await new Promise(res => setTimeout(res, 1600)), null);
    const l = r ? honest(r.stops || []) : [];
    if (!r) live.reset();
    setSent(!!r); setStops(l.length ? l : own()); setFix(r?.fix || { text: st.move, why: st.why });
    setStep('walk'); haptic.success();
  };
  const ask = async (text: string) => {
    const r = await live.send(text, extra);
    const l = r ? honest(r.stops || []) : [];
    if (l.length) { setStops([l[0]]); setAt(0); }
    if (r?.fix) { setFix(r.fix); setTook(false); }
  };
  const s = step === 'walk' || step === 'talk' ? stops[at] : undefined, proof = s ? evidence(chosen, s.show) : null;
  const lit = useMemo(() => (proof && s ? new Set(proof.days) : null), [s]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (step === 'walk' && s) { const t = setTimeout(() => void brain.say({ text: s.say, feel: s.feel, gesture: s.move }), sent && at === 0 ? 5200 : 400); return () => clearTimeout(t); } }, [step, at]); // eslint-disable-line react-hooks/exhaustive-deps
  const spot = cityAt(cells, lit);
  const next = () => { play('pop'); brain.hush(); if (at < stops.length - 1) setAt(at + 1); else { setStep('talk'); play(st.grade === 'S' || st.grade === 'A' ? 'feat' : 'check'); haptic.heavy(); } };
  const toggle = (id: string) => { play('pop'); setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id].slice(-MAX))); };

  return (
    <Frame tone="rate" scene={step === 'pick' || step === 'scan' ? <RateScene /> : null} back={back} className={step === 'walk' || step === 'talk' ? 'report' : ''}>
      {step === 'pick' && (
        <motion.div key="pick" className="nx-step low" {...rise()}>
          <Says brain={brain} text={habits.length ? 'Which ones should I judge?' : 'Add a habit first, then I’ll judge it.'} feel="smug" />
          {habits.length > 0 && <>
            <div className="nx-panel">
              <button type="button" className={'nx-all' + (allOn ? ' on' : '')} onClick={() => { play('toggle'); setPicked(allOn ? [] : all.map(h => h.id)); }}>{allOn ? 'Clear' : 'All of them'}</button>
              <div className="nx-picks">{habits.map(h => <button key={h.id} type="button" className={'nx-pick' + (picked.includes(h.id) ? ' on' : '')} aria-pressed={picked.includes(h.id)} onClick={() => toggle(h.id)}><HabitIcon icon={h.icon} color={h.color} size={38} /><span>{h.name}</span><i><Check size={13} weight="bold" /></i></button>)}</div>
              <div className="nx-privacy"><ShieldCheck size={18} weight="fill" /><span>{chosen.length ? <>Noto’s AI gets your first name and <b>only {chosen.length === 1 ? `“${chosen[0].name}”` : `these ${chosen.length} habits`}</b>: the days done and missed in the last 12 weeks, votes{mayLast ? ', and the fix you agreed last time' : ''}. Then whatever you ask here.</> : 'Nothing is sent until you pick a habit and press the button.'}</span>{chosen.length > 0 && <button type="button" onClick={() => setSee(true)}><Eye size={15} weight="bold" /> See it</button>}</div>
            </div>
            <button type="button" className="nx-go" disabled={!chosen.length} onClick={() => void go(true)}>{chosen.length ? `Send ${chosen.length} and rate me` : 'Pick a habit'}</button>
            {chosen.length > 0 && <button type="button" className="nx-link" onClick={() => void go(false)}>Rate me without sending anything</button>}
          </>}
        </motion.div>
      )}
      {step === 'scan' && (
        <motion.div key="scan" className="nx-step mid" {...rise()}>
          <div className="nx-orbit">{chosen.slice(0, 8).map((h, i, l) => <span key={h.id} style={{ ['--a' as string]: `${(360 / l.length) * i}deg` }}><b><HabitIcon icon={h.icon} color={h.color} size={40} /></b></span>)}<i /></div>
          <Dots text="Reading your days" />
        </motion.div>
      )}
      {(step === 'walk' || step === 'talk') && (
        <motion.div key="walk" className="nx-report" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="nl-city">
            <City cells={cells} lit={lit} />
            {step === 'walk' && <motion.div className="nl-walker" initial={false} animate={{ left: `${spot.x}%`, top: `${spot.y}%` }} transition={{ type: 'spring', stiffness: 60, damping: 14 }}><NotoLive brain={brain} size={78} /></motion.div>}
            {s && proof && <span className="nl-proof">{proof.done} of {proof.due} done</span>}
          </div>
          {step === 'walk' ? <>
            {at === 0 && live.r && <p className="nl-intro">{live.r.lines.map(l => l.say).join(' ')}</p>}
            {s ? <motion.div key={at + s.title} className={'nl-stop ' + (s.good ? 'good' : 'leak')} {...rise(0.15)}><h2>{s.title}</h2><p>{s.say}</p></motion.div> : <div className="nl-stop"><h2>{st.headline}</h2><p>{st.why}</p></div>}
            <div className="nx-steps">{stops.map((_, i) => <i key={i} className={i <= at ? 'on' : ''} />)}</div>
            <button type="button" className="nx-go" onClick={next}>{at < stops.length - 1 ? 'Show me more' : 'Give me my grade'} <ArrowRight size={20} weight="bold" /></button>
          </> : <>
            <div className="nx-grade">
              <motion.b className={'g-' + (st.grade === '?' ? 'q' : st.grade)} initial={{ scale: 2.4, rotate: -24, opacity: 0 }} animate={{ scale: 1, rotate: -6, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}>{st.grade}</motion.b>
              <div><h2>{st.headline}</h2>{st.enough && <small>{st.pct}% finished in the last 4 weeks</small>}</div>
            </div>
            {fix && <motion.div className="nx-find good" {...rise(0.3)}><span><Lightning size={20} weight="fill" /></span><div><b>{fix.text}</b><p>{fix.why}</p>{sent && memoryOn() && <button type="button" className="nl-take" disabled={took} onClick={() => { setTook(true); play('add'); haptic.success(); localStorage.setItem(KEY, JSON.stringify({ text: fix.text, ids: picked, day: today() })); toast('Next time, Noto checks if it worked'); }}>{took ? 'Deal' : 'I’ll do it'}</button>}</div></motion.div>}
            {sent ? <Convo brain={brain} live={live} onSend={t => void ask(t)} placeholder="Ask Noto about your days" bubble={live.said ? undefined : 'Ask me anything about it.'} /> : <p className="nx-fine">{live.failed ? 'Noto’s AI couldn’t be reached, so your phone worked this out.' : 'Worked out on your phone.'}</p>}
            <button type="button" className="nx-link" onClick={() => { play('tap'); exit(); }}>Done</button>
          </>}
        </motion.div>
      )}
      <Sheet open={see} onClose={() => setSee(false)} title="Exactly what’s sent">
        <p className="why-help">Your first name{body.name ? ` (${body.name})` : ''}, this, and patterns counted from it. Nothing else leaves your phone.{mayLast ? ` Last time’s fix: ${mayLast}.` : ''}</p>
        <div className="nx-sent">{body.habits.map(h => <div key={h.name} className="card"><b>{h.name}</b><small>{h.plan}, since {h.since}. {h.votes} {h.votes === 1 ? 'vote' : 'votes'}.</small><small><b>Done:</b> {short(h.done)}</small><small><b>Missed:</b> {short(h.missed)}</small><small><b>Counted:</b> {h.facts}</small></div>)}</div>
      </Sheet>
    </Frame>
  );
}
