// Calm me: breathe with the moon by touch, put the thought in a lantern and let it go, then see it
// a little more kindly. What's written here isn't saved, and is only sent if you ask Noto about it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp, Heart, Phone } from '@phosphor-icons/react';
import { BigLantern, CalmScene } from './scenes';
import { Dots, Field, Frame, orElse, rise, type Power } from './shared';
import { firstName } from '../../components/NotoCards';
import { kinder, type Kinder } from '../../lib/noto/ask';
import { CRISIS, KIND, MOODS } from '../../lib/noto/ideas';
import { haptic } from '../../lib/native';
import { play } from '../../lib/sound';

const BREATHS = 5, IN = 4, OUT = 6;
type Step = 'mood' | 'breathe' | 'let' | 'after' | 'help';

export function CalmMe({ exit }: Power) {
  const [step, setStep] = useState<Step>('mood');
  const [mood, setMood] = useState(''), [thought, setThought] = useState('');
  const [hold, setHold] = useState(false), [breaths, setBreaths] = useState(0);
  const [gone, setGone] = useState(false);
  const [ai, setAi] = useState<Kinder | null>(null), [wait, setWait] = useState(false), [sorry, setSorry] = useState(false);
  const since = useRef(0);
  const back = useCallback(() => { if (step === 'mood') exit(); else { setStep('mood'); setHold(false); setGone(false); setAi(null); } }, [step, exit]);

  const start = () => { play('breath'); if (CRISIS.test(thought)) { setStep('help'); return; } setBreaths(0); setStep('breathe'); };
  // the screen stays on while breathing
  useEffect(() => {
    if (step !== 'breathe') return;
    let l: { release: () => Promise<void> } | null = null;
    (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen').then(x => { l = x; }).catch(() => {});
    return () => { l?.release().catch(() => {}); };
  }, [step]);
  const down = () => { if (step !== 'breathe' || breaths >= BREATHS || hold) return; since.current = Date.now(); setHold(true); play('chimeIn'); haptic.tap(); };
  const up = () => {
    if (!hold) return;
    setHold(false);
    if (Date.now() - since.current < 1800) return; // a tap isn't a breath
    play('chimeOut'); haptic.medium();
    const n = breaths + 1;
    setBreaths(n);
    if (n >= BREATHS) setTimeout(() => { play('bowl'); setGone(false); setStep(s => (s === 'breathe' ? 'let' : s)); }, OUT * 800);
  };
  const letGo = () => { if (gone) return; setGone(true); play('whoosh'); setTimeout(() => play('bowl'), 700); haptic.success(); setTimeout(() => setStep('after'), 3400); };
  const see = async () => {
    setWait(true); setSorry(false);
    const r = await orElse(kinder({ name: firstName(), thought, mood }), 15000);
    setWait(false);
    if (r?.serious) setStep('help'); else if (r) { play('add'); setAi(r); } else setSorry(true);
  };

  const lines = KIND[mood] || KIND.Overwhelmed;
  return (
    <Frame tone="calm" back={back} scene={<CalmScene glow={step === 'breathe' ? (hold ? 1 : 0) : step === 'after' ? 0.8 : 0.45} sec={step === 'breathe' ? (hold ? IN : OUT) : 2} lanterns={step === 'after' ? 9 : 4} />}>
      <AnimatePresence mode="wait">
        {step === 'mood' && (
          <motion.div key="mood" className="nx-step low" {...rise()} exit={{ opacity: 0 }}>
            <h1>What’s loud right now?</h1>
            <div className="nx-moods">{MOODS.map(m => <button key={m} type="button" className={mood === m ? 'on' : ''} aria-pressed={mood === m} onClick={() => { play('pop'); setMood(mood === m ? '' : m); }}>{m}</button>)}</div>
            <Field value={thought} onChange={setThought} max={500} placeholder="Put it into words, if you want" label="What’s on your mind" />
            <button type="button" className="nx-go" disabled={!mood && !thought.trim()} onClick={start}>Quiet it</button>
            <p className="nx-fine">Not saved, not sent. Noto is a friend, not a therapist.</p>
          </motion.div>
        )}
        {step === 'breathe' && (
          <motion.div key="breathe" className="nx-breathe" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="button" tabIndex={0} aria-label="Hold to breathe in, let go to breathe out"
            onPointerDown={down} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} onContextMenu={e => e.preventDefault()}
            onKeyDown={e => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); down(); } }} onKeyUp={e => { if (e.key === ' ') up(); }}>
            <motion.h1 key={hold ? 'in' : 'out' + breaths} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>{breaths >= BREATHS ? 'Let it all out' : hold ? 'Breathe in' : breaths ? 'Let go, breathe out' : 'Press and hold'}</motion.h1>
            <p>{breaths >= BREATHS ? ' ' : hold ? 'Keep holding while the moon fills' : breaths ? 'When you’re empty, hold again' : 'Breathe in as the moon fills'}</p>
            <div className="nx-breaths" aria-label={`${breaths} of ${BREATHS} breaths`}>{Array.from({ length: BREATHS }, (_, i) => <i key={i} className={i < breaths ? 'on' : ''} />)}</div>
          </motion.div>
        )}
        {step === 'let' && (
          <motion.div key="let" className="nx-let" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.h1 animate={{ opacity: gone ? 0 : 1 }}>Put it in the lantern</motion.h1>
            <motion.div className="nx-lantern" drag={gone ? false : 'y'} dragConstraints={{ top: -400, bottom: 10 }} dragElastic={0.15} onDragEnd={(_, i) => { if (i.offset.y < -60 || i.velocity.y < -300) letGo(); }}
              animate={gone ? { y: -innerHeight, scale: 0.3, opacity: [1, 1, 0.9, 0] } : { y: 0 }} transition={gone ? { duration: 3.2, ease: [0.3, 0, 0.4, 1] } : { type: 'spring' }}>
              <BigLantern size={310} />
              <span>{thought.trim() || mood}</span>
            </motion.div>
            <motion.button type="button" className="nx-link up" animate={{ opacity: gone ? 0 : 1 }} onClick={letGo}><ArrowUp size={20} weight="bold" /> Swipe up to let it go</motion.button>
          </motion.div>
        )}
        {step === 'after' && (
          <motion.div key="after" className="nx-step low" {...rise()} exit={{ opacity: 0 }}>
            <h1>It’s lighter now.</h1>
            <div className="nx-panel soft">
              {(ai ? [ai.heard, ...ai.true] : lines).map((l, i) => <motion.p key={l} className={ai && i === 0 ? 'heard' : ''} {...rise(0.3 + i * 0.7)}>{l}</motion.p>)}
              {ai?.step && <motion.p className="step" {...rise(0.3 + (ai.true.length + 1) * 0.7)}><Heart size={18} weight="fill" /> {ai.step}</motion.p>}
            </div>
            {wait ? <Dots text="Noto is thinking it over" /> : thought.trim() && !ai && <motion.div className="nx-ask" {...rise(2.4)}><button type="button" className="nx-go ghost" onClick={() => void see()}>Help me see it differently</button><p className="nx-fine">{sorry ? 'I can’t reach my brain right now. Try again in a minute.' : 'This sends what you wrote, how you feel and your first name to Noto’s AI.'}</p></motion.div>}
            <button type="button" className="nx-go" onClick={() => { play('tap'); exit(); }}>I’m okay now</button>
          </motion.div>
        )}
        {step === 'help' && (
          <motion.div key="help" className="nx-step low" {...rise()} exit={{ opacity: 0 }}>
            <h1>You deserve a real person right now.</h1>
            <div className="nx-panel soft">
              <p>That sounds really heavy, and you don’t have to carry it alone.</p>
              <p>If you might be in danger, call your local emergency number now, or go to someone you trust.</p>
            </div>
            <a className="nx-go" href="https://findahelpline.com" target="_blank" rel="noreferrer"><Phone size={20} weight="fill" /> Find a free helpline</a>
            <button type="button" className="nx-link" onClick={() => { play('breath'); setBreaths(0); setStep('breathe'); }}>Breathe with me first</button>
          </motion.div>
        )}
      </AnimatePresence>
    </Frame>
  );
}
