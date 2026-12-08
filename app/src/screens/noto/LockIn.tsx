// Lock me in: say what you're doing, answer two quick questions, get one exact session, go.
import { useCallback, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Flag, LockSimple, Minus, Play, Plus } from '@phosphor-icons/react';
import { LockScene } from './scenes';
import { Dots, Field, Frame, Says, begin, keep, me, orElse, rise, type Power } from './shared';
import { useNotoBrain } from '../../components/NotoLive';
import { dayPartOf, focusStep, type FocusPlan } from '../../lib/noto/ask';
import { ASK, planFor } from '../../lib/noto/ideas';
import { haptic } from '../../lib/native';
import { play } from '../../lib/sound';
import { nowDate } from '../../lib/dates';
import { useApp } from '../../lib/store';

export function LockIn({ exit, leave }: Power) {
  const brain = useNotoBrain();
  const busyAlready = !!useApp().focus.active;
  const [goal, setGoal] = useState('');
  const [asked, setAsked] = useState<{ q: string; options: string[] } | null>(null);
  const [answers, setAnswers] = useState<{ q: string; a: string }[]>([]);
  const [plan, setPlan] = useState<FocusPlan | null>(null);
  const [wait, setWait] = useState(false), [fly, setFly] = useState(false);
  const local = useRef(false); // the AI didn't answer: our own questions from here on

  const next = async (got: { q: string; a: string }[]) => {
    setAnswers(got); setAsked(null); setWait(true); brain.feel('thinking');
    const r = local.current ? null : await orElse(focusStep({ ...me(), goal, answers: got, dayPart: dayPartOf(nowDate().getHours()) }), 9000);
    if (!r) local.current = true;
    setWait(false); brain.feel('determined');
    if (got.length < 2) setAsked(r?.ask || ASK[got.length]);
    else { if (r) keep(r.remember); play('add'); setPlan(r?.plan || planFor(goal, got.map(x => x.a))); }
  };
  const back = useCallback(() => {
    if (fly) return;
    if (plan || asked || wait) { setPlan(null); setAsked(null); setWait(false); setAnswers([]); } else exit();
  }, [plan, asked, wait, fly, exit]);
  const launch = () => {
    if (!plan) return;
    setFly(true); play('focusStart'); haptic.heavy();
    setTimeout(() => begin(plan.label, plan.minutes, leave), 1150);
  };

  return (
    <Frame tone="lock" scene={<LockScene fly={fly} />} back={back} className={fly ? 'flying' : ''}>
      <AnimatePresence mode="wait">
        {fly ? null : plan ? (
          <motion.div key="plan" className="nx-step low" {...rise()} exit={{ opacity: 0 }}>
            <Says brain={brain} text={plan.says || 'Ready when you are.'} feel="determined" move="flex" />
            <div className="nx-ticket">
              <small>Your session</small>
              <h2>{plan.label}</h2>
              <div className="nx-mins">
                <button type="button" onClick={() => { play('tick'); setPlan({ ...plan, minutes: Math.max(10, plan.minutes - 5) }); }} aria-label="5 minutes less"><Minus size={20} weight="bold" /></button>
                <b>{plan.minutes}<em>min</em></b>
                <button type="button" onClick={() => { play('tick'); setPlan({ ...plan, minutes: Math.min(120, plan.minutes + 5) }); }} aria-label="5 minutes more"><Plus size={20} weight="bold" /></button>
              </div>
              <i className="nx-tear" />
              <p><span className="nx-dot orange"><Play size={14} weight="fill" /></span><span><small>Start by</small>{plan.first}</span></p>
              <p><span className="nx-dot mint"><Flag size={14} weight="fill" /></span><span><small>Done when</small>{plan.done}</span></p>
            </div>
            <button type="button" className="nx-go" disabled={busyAlready} onClick={launch}><LockSimple size={22} weight="fill" /> {busyAlready ? 'A session is already on' : 'Lock me in'}</button>
          </motion.div>
        ) : asked ? (
          <motion.div key={'q' + answers.length} className="nx-step low" {...rise()} exit={{ opacity: 0, x: -40 }}>
            <Says brain={brain} text={asked.q} feel="thinking" />
            <div className="nx-choices">
              {asked.options.map((o, i) => <motion.button key={o} type="button" {...rise(0.12 + i * 0.08)} onClick={() => { play('pop'); void next([...answers, { q: asked.q, a: o }]); }}>{o}</motion.button>)}
            </div>
            <div className="nx-steps" aria-label={`Question ${answers.length + 1} of 2`}>{[0, 1].map(i => <i key={i} className={i <= answers.length ? 'on' : ''} />)}</div>
          </motion.div>
        ) : wait ? (
          <motion.div key="wait" className="nx-step low" {...rise()} exit={{ opacity: 0 }}><Dots text="Noto is thinking" /></motion.div>
        ) : (
          <motion.div key="goal" className="nx-step low" {...rise()} exit={{ opacity: 0, x: -40 }}>
            <Says brain={brain} text="What are we doing?" feel="excited" move="bounce" />
            <Field value={goal} onChange={setGoal} onSend={() => void next([])} placeholder="Finish my pitch, study physics…" label="What you want to focus on" />
          </motion.div>
        )}
      </AnimatePresence>
    </Frame>
  );
}
