// Move me: see both futures, take a call from yourself ten years on, or watch a true story. Each
// one ends at the same place: ten minutes, now.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowsLeftRight, BookOpen, CaretRight, Lightning, Phone, PhoneDisconnect, X } from '@phosphor-icons/react';
import { MoveScene, Room, StoryArt } from './scenes';
import { Field, Frame, begin, keep, me, orElse, rise, type Power } from './shared';
import { Convo, useLive } from './live';
import { NotoLive, useNotoBrain } from '../../components/NotoLive';
import { HabitIcon, colorFor } from '../../components/HabitIcon';
import { live } from '../../lib/noto/ask';
import { FUTURES, STORIES, YEARS, type Futures, type Story } from '../../lib/noto/ideas';
import { haptic } from '../../lib/native';
import { voiceOut, play } from '../../lib/sound';
import { nowDate } from '../../lib/dates';
import { onBack } from '../../lib/back';
import { useApp } from '../../lib/store';

type Step = 'menu' | 'two' | 'call' | 'tale' | 'stories' | 'story';
type Seen = Omit<Futures, 'call'>;

export function MoveMe({ exit, leave }: Power) {
  const busy = !!useApp().focus.active;
  const [step, setStep] = useState<Step>('menu');
  const [goal, setGoal] = useState(''), [side, setSide] = useState<'good' | 'bad'>('good');
  const [story, setStory] = useState<Story | null>(null);
  const mine = useRef<{ goal: string; got: Promise<Seen | null> } | null>(null);
  const back = useCallback(() => { if (step === 'menu') exit(); else setStep(step === 'story' ? 'stories' : 'menu'); }, [step, exit]);

  /** Their own two futures and call (one request, kept), or null to use ours */
  const ask = (): Promise<Seen | null> => {
    const g = goal.trim();
    if (!g) return Promise.resolve(null);
    if (mine.current?.goal !== g) mine.current = { goal: g, got: orElse(live('future', { ...me(), turns: [{ me: true, text: g }] }), 20000).then(r => { if (!r?.good || !r.bad) return null; keep(r.remember); return { good: r.good, bad: r.bad, items: r.items }; }) };
    return mine.current.got;
  };
  const start = (label?: string, minutes?: number) => { if (busy) return; play('focusStart'); haptic.heavy(); begin(label || goal.trim().slice(0, 48) || 'Ten minutes that count', minutes || 10, leave); };
  const go = (s: Step) => { play('pop'); if (s === 'two') void ask(); setSide('good'); setStep(s); }, want = !!goal.trim();

  return (
    <Frame tone="move" scene={<MoveScene />} back={back} className={step === 'menu' ? '' : 'deep'}>
      <AnimatePresence mode="wait">
        {step === 'menu' && (
          <motion.div key="menu" className="nx-step low" {...rise()} exit={{ opacity: 0 }}>
            <div className="nx-panel dark">
              <Field value={goal} onChange={setGoal} placeholder="What do you keep putting off?" label="What you keep putting off" />
              <button type="button" className="nx-row" disabled={!want} onClick={() => go('two')}><span className="nx-dot orange"><ArrowsLeftRight size={20} weight="bold" /></span><span><b>Two futures</b><small>You in ten years, both ways</small></span><CaretRight size={20} weight="bold" /></button>
              <button type="button" className="nx-row" disabled={!want} onClick={() => go('call')}><span className="nx-dot mint"><Phone size={20} weight="fill" /></span><span><b>A call from {nowDate().getFullYear() + 10}</b><small>It’s you. Pick up and talk back</small></span><CaretRight size={20} weight="bold" /></button>
              <button type="button" className="nx-row" disabled={!want} onClick={() => go('tale')}><span className="nx-dot purple"><BookOpen size={20} weight="fill" /></span><span><b>Your story</b><small>You’re the hero. You choose</small></span><CaretRight size={20} weight="bold" /></button>
              <button type="button" className="nx-link" onClick={() => go('stories')}>Or a true story</button>
            </div>
            {goal.trim() && <p className="nx-fine">Noto’s AI gets what you wrote{me().memory ? ', its notes' : ''} and your first name, to make it yours.</p>}
          </motion.div>
        )}
        {step === 'two' && <TwoFutures key="two" ask={ask} start={start} busy={busy} call={w => { play('pop'); setSide(w); setStep('call'); }} />}
        {step === 'call' && <Call key={'call' + side} goal={goal.trim()} side={side} start={start} busy={busy} end={() => setStep('menu')} />}
        {step === 'tale' && <YourStory key="tale" goal={goal.trim()} start={start} busy={busy} end={() => setStep('menu')} />}
        {step === 'stories' && (
          <motion.div key="stories" className="nx-step mid" {...rise()} exit={{ opacity: 0 }}>
            <h1>They nearly quit too.</h1>
            {STORIES.map((s, i) => <motion.button key={s.id} type="button" className={'nx-story-tile s' + i} {...rise(0.1 + i * 0.1)} onClick={() => { play('pop'); setStory(s); setStep('story'); }}><span><b>{s.title}</b><small>{s.teaser}</small></span><StoryArt id={s.id} frame={s.id === 'dyson' ? 3 : 2} /></motion.button>)}
          </motion.div>
        )}
        {step === 'story' && story && <StoryView key={story.id} story={story} close={() => setStep('stories')} start={start} busy={busy} />}
      </AnimatePresence>
    </Frame>
  );
}

const Go = ({ start, busy, text = 'Give it ten minutes' }: { start: () => void; busy: boolean; text?: string }) => <button type="button" className="nx-go" disabled={busy} onClick={start}><Lightning size={22} weight="fill" /> {busy ? 'A session is already on' : text}</button>;

// ── Two futures: drag the line across the room, and the years along the bottom ──
function TwoFutures({ ask, start, busy, call }: { ask: () => Promise<Seen | null>; start: () => void; busy: boolean; call: (side: 'good' | 'bad') => void }) {
  const [f, setF] = useState<Seen | null>(null);
  const [year, setYear] = useState(0), [split, setSplit] = useState(50);
  const box = useRef<HTMLDivElement>(null), touched = useRef(false);
  useEffect(() => { let on = true; void ask().then(r => { if (on) { setF(r || FUTURES); play('add'); } }); return () => { on = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // the first time, the years roll by themselves
  useEffect(() => { if (!f) return; const ts = [700, 1500, 2300, 3100].map((ms, i) => setTimeout(() => { if (!touched.current) { setYear(YEARS[i]); haptic.tap(); } }, ms)); return () => ts.forEach(clearTimeout); }, [f]);
  const move = (e: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); setSplit(Math.max(6, Math.min(94, ((e.clientX - r.left) / r.width) * 100))); };
  const k = [...YEARS].reverse().findIndex(y => year >= y), line = k < 0 ? -1 : YEARS.length - 1 - k, t = year / 10;
  return (
    <motion.div className="nx-step two" {...rise()} exit={{ opacity: 0 }}>
      <div className="nx-years"><b>{year ? `${year} ${year === 1 ? 'year' : 'years'} from now` : 'Today'}</b></div>
      <div ref={box} className="nx-split" onPointerDown={e => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); move(e); }} onPointerMove={e => { if (e.buttons) move(e); }}>
        <Room good={false} t={t} />
        <div className="nx-good" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}><Room good t={t} items={f?.items} /></div>
        <span className="nx-tag good" style={{ opacity: split > 26 ? 1 : 0 }}>You started</span><span className="nx-tag bad" style={{ opacity: split < 74 ? 1 : 0 }}>You didn’t</span>
        <i className="nx-handle" style={{ left: `${split}%` }}><ArrowsLeftRight size={20} weight="bold" /></i>
      </div>
      <input className="nx-range" type="range" min="0" max="10" step="1" value={year} style={{ ['--p' as string]: `${year * 10}%` }} onChange={e => { touched.current = true; setYear(+e.target.value); haptic.tap(); }} aria-label="Years from now" />
      <div className="nx-two-lines"><p className="good">{!f ? 'Noto is looking ahead…' : line < 0 ? 'You start small, today.' : f.good[line]}</p><p className="bad">{!f ? '' : line < 0 ? '“I’ll start Monday.”' : f.bad[line]}</p></div>
      <div className="nl-two"><button type="button" onClick={() => call('good')}><Phone size={18} weight="fill" /> Call this you</button><button type="button" onClick={() => call('bad')}><Phone size={18} weight="fill" /> Call this you</button></div>
      <Go start={() => start()} busy={busy} text="Start the bright one" />
    </motion.div>
  );
}

// ── A call with yourself, ten years on: you can talk back ──
function Call({ goal, side, start, busy, end }: { goal: string; side: 'good' | 'bad'; start: (label?: string, minutes?: number) => void; busy: boolean; end: () => void }) {
  const brain = useNotoBrain(), live = useLive('call', brain);
  const [state, setState] = useState<'ring' | 'talk'>('ring'), [secs, setSecs] = useState(0), year = nowDate().getFullYear() + 10;
  useEffect(() => { // it really rings
    if (state !== 'ring') return;
    const ring = () => {
      haptic.heavy(); setTimeout(() => haptic.heavy(), 260);
      const o = voiceOut();
      if (!o) return;
      const g = o.c.createGain(); g.gain.value = 0.0001; o.send(g, 0.3);
      [0, 0.5].forEach(at => { const t = o.c.currentTime + at; [659.3, 830.6, 987.8].forEach((f, i) => { const osc = o.c.createOscillator(); osc.type = 'triangle'; osc.frequency.value = f; osc.connect(g); osc.start(t + i * 0.1); osc.stop(t + i * 0.1 + 0.2); }); g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45); });
    };
    ring();
    const iv = setInterval(ring, 2200);
    return () => clearInterval(iv);
  }, [state]);
  useEffect(() => { if (state !== 'talk') return; const iv = setInterval(() => setSecs(s => s + 1), 1000); return () => clearInterval(iv); }, [state]);
  const answer = () => { play('pop'); haptic.success(); setState('talk'); void live.send(`(I pick up.) What I dream of, or keep putting off: ${goal}`, { side }, { quiet: true }); };
  const go = live.r?.go;
  return (
    <motion.div className={'nx-call is-' + state} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      {state === 'ring' ? <>
        <div className="nx-caller"><i /><i /><i /><span><NotoLive brain={brain} size={132} wear={side === 'good' ? 'crown' : 'nightcap'} /></span></div>
        <h1>You, {year}</h1>
        <p className="nx-call-sub">{side === 'good' ? 'is calling from ten years ahead' : 'the one who never started is calling'}</p>
        <div className="nx-call-line" />
        <div className="nx-call-btns"><button type="button" className="nx-round no" onClick={() => { play('tap'); end(); }} aria-label="Decline"><PhoneDisconnect size={30} weight="fill" /></button><button type="button" className="nx-round yes" onClick={answer} aria-label="Answer"><Phone size={30} weight="fill" /></button></div>
      </> : <>
        <h1>You, {year}</h1><p className="nx-call-sub">{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</p>
        <div className="nx-call-talk"><Convo brain={brain} live={live} wear={side === 'good' ? 'crown' : null} onSend={t => void live.send(t, { side })} placeholder="Talk to yourself">
          {go && !live.busy && <button type="button" className="nx-go" disabled={busy} onClick={() => start(go.label, go.minutes)}><Lightning size={22} weight="fill" /> {busy ? 'A session is already on' : `${go.label}, ${go.minutes} min`}</button>}
        </Convo></div>
        <button type="button" className="nx-link" onClick={() => { play('tap'); end(); }}><PhoneDisconnect size={20} weight="fill" /> Hang up</button>
      </>}
    </motion.div>
  );
}

// ── Your story: five scenes, and you choose what happens ──
function YourStory({ goal, start, busy, end }: { goal: string; start: (label?: string, minutes?: number) => void; busy: boolean; end: () => void }) {
  const brain = useNotoBrain(), live = useLive('story', brain);
  useEffect(() => { void live.send(`Tell my story. What I dream of, or keep putting off: ${goal}`, {}, { quiet: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const b = live.r?.beat, n = live.log.current.filter(t => !t.me).length, go = live.r?.go;
  return (
    <motion.div className={'nl-tale m-' + (b?.mood || 'night')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="nx-bars">{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</div>
      <button type="button" className="nx-x" onClick={() => { play('tap'); end(); }} aria-label="Close"><X size={24} weight="bold" /></button>
      {b && !live.busy && <motion.div key={n} className="nl-beat" {...rise()}><HabitIcon icon={b.pic} color={colorFor(b.pic)} size={130} /><small>{b.when}</small><p>{b.text}</p></motion.div>}
      <Convo brain={brain} live={live} onSend={t => void live.send(t)} placeholder="Or do something else…" field={!!b && !go}>
        {go && !live.busy && <Go start={() => start(go.label, go.minutes)} busy={busy} text={`${go.label}, ${go.minutes} min`} />}
      </Convo>
    </motion.div>
  );
}

// ── True stories: tap to go on ──
function StoryView({ story, close, start, busy }: { story: Story; close: () => void; start: () => void; busy: boolean }) {
  const [f, setF] = useState(0), last = f === story.frames.length - 1;
  useEffect(() => onBack(() => { close(); return true; }), [close]);
  const step = (n: number) => { const to = f + n; if (to < 0 || to >= story.frames.length) return; play(to === story.frames.length - 1 ? 'streak' : 'pop'); setF(to); };
  return (
    <motion.div className={'nx-story ' + story.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} onClick={e => { if ((e.target as Element).closest('button')) return; step(e.clientX < innerWidth * 0.3 ? -1 : 1); }}>
      <div className="nx-bars">{story.frames.map((_, i) => <i key={i} className={i <= f ? 'on' : ''} />)}</div>
      <button type="button" className="nx-x" onClick={() => { play('tap'); close(); }} aria-label="Close"><X size={24} weight="bold" /></button>
      <StoryArt id={story.id} frame={f} />
      <motion.p key={f} className={last ? 'last' : ''} aria-live="polite" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>{story.frames[f]}</motion.p>
      {last ? <Go start={() => start()} busy={busy} /> : <button type="button" className="nx-link" onClick={() => step(1)}>Tap to go on</button>}
    </motion.div>
  );
}
