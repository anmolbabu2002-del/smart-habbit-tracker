// Lock me in: tell Noto what has to get done. It asks, builds a ladder of focus sessions, and after
// each one asks how it went and changes the rest.
import { useCallback, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Flag, LockSimple, Play } from '@phosphor-icons/react';
import { LockScene } from './scenes';
import { Frame, begin, rise, type Power } from './shared';
import { Convo, useLive } from './live';
import { useNotoBrain } from '../../components/NotoLive';
import { dayPartOf, type FocusStep, type LiveTurn } from '../../lib/noto/ask';
import { planFor } from '../../lib/noto/ideas';
import { memoryOn } from '../../lib/noto/memory';
import { haptic } from '../../lib/native';
import { play } from '../../lib/sound';
import { nowDate } from '../../lib/dates';
import { useApp } from '../../lib/store';

type Mission = { goal: string; turns: LiveTurn[]; steps: FocusStep[]; done: string[]; at: number };
const KEY = 'notoMission';
function load(): Mission | null { try { const m = JSON.parse(localStorage.getItem(KEY) || 'null'); return m && Array.isArray(m.steps) && Array.isArray(m.turns) && m.steps.length ? m : null; } catch { return null; } }
const save = (m: Mission | null) => { if (m && memoryOn()) localStorage.setItem(KEY, JSON.stringify(m)); else localStorage.removeItem(KEY); };

export function LockIn({ exit, leave }: Power) {
  const brain = useNotoBrain(), live = useLive('focus', brain);
  const s = useApp(), busyAlready = !!s.focus.active;
  const [m, setM] = useState<Mission | null>(() => { const x = load(); if (x) live.log.current = x.turns; return x; });
  const [fly, setFly] = useState(false);
  // a session of this mission has ended: how did it go?
  const [ask, setAsk] = useState(() => !!m && m.at > 0 && s.focus.sessions.some(x => x.start >= m.at - 5000 && x.label === m.steps[0].label));
  const put = (x: Mission | null) => { setM(x); save(x); };
  const send = async (text: string) => {
    const was = ask && m ? m.steps[0].label : '';
    const r = await live.send(was ? `I did the session "${was}". ${text}` : text, { dayPart: dayPartOf(nowDate().getHours()) });
    if (!r) return;
    setAsk(false);
    const goal = m?.goal || text, done = was && /finish|nailed|done|did it/i.test(text) ? [...(m?.done || []), was] : m?.done || [];
    if (r.steps?.length) { play('add'); put({ goal, turns: live.log.current, steps: r.steps, done, at: 0 }); }
    else if (was && done.length > (m?.done.length || 0)) { play('feat'); haptic.success(); put(null); }
    else if (m) put({ ...m, turns: live.log.current });
  };
  const back = useCallback(() => { if (!fly) exit(); }, [fly, exit]);
  const launch = () => {
    if (!m) return;
    const x = m.steps[0];
    save({ ...m, at: Date.now() });
    brain.hush(); setFly(true); play('focusStart'); haptic.heavy();
    setTimeout(() => begin(x.label, x.minutes, leave), 1150);
  };
  const fresh = () => { play('whoosh'); put(null); setAsk(false); live.reset(); };
  const hello = ask && m ? `How did “${m.steps[0].label}” go?` : m ? 'Your mission’s still here. Ready?' : 'What has to get done?';
  const step = m?.steps[0];
  return (
    <Frame tone="lock" scene={<LockScene fly={fly} />} back={back} className={fly ? 'flying' : ''}>
      {!fly && <div className="nx-step low">
        <Convo brain={brain} live={live} hello={hello} onSend={t => void send(t)} placeholder={m ? 'Tell Noto anything' : 'Finish my pitch, study physics…'}
          options={ask ? ['Finished it', 'I got stuck', 'I got distracted'] : step ? [] : undefined}
          offline={!m && live.failed ? <button type="button" className="nx-link" onClick={() => { const p = planFor(live.failed, []); put({ goal: live.failed, turns: [], steps: [p], done: [], at: 0 }); live.reset(); }}>Just give me a session</button> : undefined}
          below={step && !ask && !live.busy && (
            <motion.div className="nx-ticket" {...rise()}>
              <small>{m!.done.length ? `Session ${m!.done.length + 1}` : 'First session'}</small>
              <h2>{step.label}</h2>
              <p><b className="nl-mins">{step.minutes} min</b></p>
              {step.first && <p><span className="nx-dot orange"><Play size={14} weight="fill" /></span><span><small>Start by</small>{step.first}</span></p>}
              {step.done && <p><span className="nx-dot mint"><Flag size={14} weight="fill" /></span><span><small>Done when</small>{step.done}</span></p>}
              {(m!.steps.length > 1 || m!.done.length > 0) && <ol className="nl-ladder">{m!.done.map(d => <li key={'d' + d} className="done"><Check size={14} weight="bold" /> {d}</li>)}{m!.steps.slice(1).map((x, i) => <li key={x.label + i}><i>{m!.done.length + i + 2}</i> {x.label}<em>{x.minutes} min</em></li>)}</ol>}
              <button type="button" className="nx-go" disabled={busyAlready} onClick={launch}><LockSimple size={22} weight="fill" /> {busyAlready ? 'A session is already on' : 'Lock me in'}</button>
              <button type="button" className="nl-fresh" onClick={fresh}>New mission</button>
            </motion.div>
          )} />
      </div>}
    </Frame>
  );
}
