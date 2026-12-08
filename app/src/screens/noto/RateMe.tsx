// Rate me: an honest review of the habits you tick. Your last 8 weeks become a city (drawn on the
// phone); the AI sees only the ticked habits, only after you press the button that says so.
import { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Eye, Lightning, ShieldCheck, TrendDown, TrendUp } from '@phosphor-icons/react';
import { City, RateScene } from './scenes';
import { Dots, Frame, Says, orElse, rise, type Power } from './shared';
import { useNotoBrain } from '../../components/NotoLive';
import { HabitIcon } from '../../components/HabitIcon';
import { firstName } from '../../components/NotoCards';
import { Sheet } from '../../components/Sheet';
import { buildRate, rateMe, type Rating } from '../../lib/noto/ask';
import { filesOf, study, type Study } from '../../lib/noto/study';
import { useApp } from '../../lib/store';
import { parseYmd } from '../../lib/dates';
import { burst } from '../../lib/celebrate';
import { haptic } from '../../lib/native';
import { play } from '../../lib/sound';
import type { ExpressionId, Gesture } from '../../lib/noto/face';

const FACE: Record<string, [ExpressionId, Gesture]> = { S: ['starstruck', 'jump'], A: ['proud', 'clap'], B: ['smug', 'nod'], C: ['determined', 'flex'], D: ['wink', 'bounce'], '?': ['thinking', 'none'] };
const MAX = 12;
/** 2026-10-01, 2026-10-02 … as "Oct 1, 2; Nov 5" */
function short(days: string[]) {
  const by = new Map<string, number[]>();
  for (const d of days) { const x = parseYmd(d), m = x.toLocaleDateString(undefined, { month: 'short' }); by.set(m, [...(by.get(m) || []), x.getDate()]); }
  return [...by].map(([m, l]) => `${m} ${l.join(', ')}`).join('; ') || 'none';
}

export function RateMe({ exit }: Power) {
  const brain = useNotoBrain();
  const habits = useApp().habits;
  const [picked, setPicked] = useState<string[]>([]); // nothing is ticked until you tick it
  const [step, setStep] = useState<'pick' | 'scan' | 'report'>('pick');
  const [see, setSee] = useState(false);
  const [st, setSt] = useState<Study | null>(null);
  const [ai, setAi] = useState<Rating | null>(null);
  const chosen = habits.filter(h => picked.includes(h.id));
  const all = habits.slice(0, MAX), allOn = all.length > 0 && all.every(h => picked.includes(h.id));
  const back = useCallback(() => { if (step === 'pick') exit(); else setStep('pick'); }, [step, exit]);

  const go = async (ask: boolean) => {
    const mine = study(chosen);
    setSt(mine); setAi(null); setStep('scan'); play('whoosh');
    const t0 = Date.now();
    const r = ask ? await orElse(rateMe({ name: firstName(), picked, files: filesOf(chosen) }), 15000) : null;
    await new Promise(res => setTimeout(res, Math.max(0, 2200 - (Date.now() - t0))));
    setAi(r); setStep('report');
    play(mine.grade === 'S' || mine.grade === 'A' ? 'feat' : 'check'); haptic.success();
    if (mine.grade === 'S') burst({ x: innerWidth / 2, y: innerHeight * 0.2, count: 50 });
  };
  const toggle = (id: string) => { play('pop'); setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id].slice(-MAX))); };
  const findings = ai?.patterns.length ? ai.patterns : st?.findings || [];
  const sent = buildRate({ name: firstName(), picked, files: filesOf(chosen) });

  return (
    <Frame tone="rate" scene={step === 'report' ? null : <RateScene />} back={back} className={step === 'report' ? 'report' : ''}>
      <AnimatePresence mode="wait">
        {step === 'pick' && (
          <motion.div key="pick" className="nx-step low" {...rise()} exit={{ opacity: 0 }}>
            <Says brain={brain} text={habits.length ? 'Which ones should I judge?' : 'Add a habit first, then I’ll judge it.'} feel="smug" />
            {habits.length > 0 && (
              <div className="nx-panel">
                <button type="button" className={'nx-all' + (allOn ? ' on' : '')} onClick={() => { play('toggle'); setPicked(allOn ? [] : all.map(h => h.id)); }}>{allOn ? 'Clear' : 'All of them'}</button>
                <div className="nx-picks">
                  {habits.map(h => (
                    <button key={h.id} type="button" className={'nx-pick' + (picked.includes(h.id) ? ' on' : '')} aria-pressed={picked.includes(h.id)} onClick={() => toggle(h.id)}>
                      <HabitIcon icon={h.icon} color={h.color} size={38} /><span>{h.name}</span><i><Check size={13} weight="bold" /></i>
                    </button>
                  ))}
                </div>
                <div className="nx-privacy"><ShieldCheck size={18} weight="fill" /><span>{chosen.length ? <>Noto’s AI gets your first name and <b>only {chosen.length === 1 ? `“${chosen[0].name}”` : `these ${chosen.length} habits`}</b>: the days done and missed in the last 12 weeks, and votes.</> : 'Nothing is sent until you pick a habit and press the button.'}</span>{chosen.length > 0 && <button type="button" onClick={() => setSee(true)}><Eye size={15} weight="bold" /> See it</button>}</div>
              </div>
            )}
            {habits.length > 0 && <button type="button" className="nx-go" disabled={!chosen.length} onClick={() => void go(true)}>{chosen.length ? `Send ${chosen.length} and rate me` : 'Pick a habit'}</button>}
            {chosen.length > 0 && <button type="button" className="nx-link" onClick={() => void go(false)}>Rate me without sending anything</button>}
          </motion.div>
        )}
        {step === 'scan' && (
          <motion.div key="scan" className="nx-step mid" {...rise()} exit={{ opacity: 0 }}>
            <div className="nx-orbit">{chosen.slice(0, 8).map((h, i, l) => <span key={h.id} style={{ ['--a' as string]: `${(360 / l.length) * i}deg` }}><b><HabitIcon icon={h.icon} color={h.color} size={40} /></b></span>)}<i /></div>
            <Dots text="Reading your days" />
          </motion.div>
        )}
        {step === 'report' && st && (
          <motion.div key="report" className="nx-report" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <City cells={st.cells} />
            <p className="nx-city-key">Your last 8 weeks. Every tower is a day, and <b>gold</b> means you did it all.</p>
            <div className="nx-grade">
              <motion.b className={'g-' + (st.grade === '?' ? 'q' : st.grade)} initial={{ scale: 2.4, rotate: -24, opacity: 0 }} animate={{ scale: 1, rotate: -6, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.7 }}>{st.grade}</motion.b>
              <motion.div {...rise(0.9)}><h2>{ai?.headline || st.headline}</h2>{st.enough && <small>{st.pct}% finished in the last 4 weeks</small>}</motion.div>
            </div>
            {findings.map((f, i) => (
              <motion.div key={f.title} className={'nx-find ' + (f.good ? 'good' : 'leak')} {...rise(1.1 + i * 0.12)}>
                <span>{f.good ? <TrendUp size={20} weight="bold" /> : <TrendDown size={20} weight="bold" />}</span><div><b>{f.title}</b><p>{f.text}</p></div>
              </motion.div>
            ))}
            <motion.div className="nx-next" {...rise(1.3 + findings.length * 0.12)}>
              <Says brain={brain} size={84} text={ai?.move || st.move} feel={FACE[st.grade][0]} move={FACE[st.grade][1]} />
              <p><Lightning size={16} weight="fill" /> {ai?.why || st.why}</p>
            </motion.div>
            <p className="nx-fine">{ai ? 'Noto read only the habits you picked.' : 'Worked out on your phone. Nothing was sent.'}</p>
            <button type="button" className="nx-go" onClick={() => { play('tap'); exit(); }}>Got it <ArrowRight size={20} weight="bold" /></button>
          </motion.div>
        )}
      </AnimatePresence>
      <Sheet open={see} onClose={() => setSee(false)} title="Exactly what’s sent">
        <p className="why-help">Your first name{sent.name ? ` (${sent.name})` : ''} and this. Nothing else leaves your phone.</p>
        <div className="nx-sent">
          {sent.habits.map(h => <div key={h.name} className="card"><b>{h.name}</b><small>{h.plan}, since {h.since}. {h.votes} {h.votes === 1 ? 'vote' : 'votes'}.</small><small><b>Done:</b> {short(h.done)}</small><small><b>Missed:</b> {short(h.missed)}</small><small><b>Counted:</b> {h.facts}</small></div>)}
        </div>
      </Sheet>
    </Frame>
  );
}
