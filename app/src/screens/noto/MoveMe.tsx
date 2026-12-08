// Move me: see both futures, take a call from yourself ten years on, or watch a true story. Each
// one ends at the same place: ten minutes, now.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowsLeftRight, BookOpen, CaretRight, Lightning, Phone, PhoneDisconnect, X } from '@phosphor-icons/react';
import { MoveScene, Room, StoryArt } from './scenes';
import { Field, Frame, begin, keep, me, orElse, rise, type Power } from './shared';
import { NotoLive, useNotoBrain } from '../../components/NotoLive';
import { futures, voiceStream, NOTO_URL, type Futures } from '../../lib/noto/ask';
import { CALLS, FUTURES, STORIES, YEARS, type Story } from '../../lib/noto/ideas';
import { streamClip, stopClip, voiceMode } from '../../lib/noto/speech';
import { haptic } from '../../lib/native';
import { voiceOut, play } from '../../lib/sound';
import { nowDate } from '../../lib/dates';
import { onBack } from '../../lib/back';
import { useApp } from '../../lib/store';

type Step = 'menu' | 'two' | 'call' | 'stories' | 'story';
const dayOf = () => Math.floor(Date.now() / 86400000);

export function MoveMe({ exit, leave }: Power) {
  const busy = !!useApp().focus.active;
  const [step, setStep] = useState<Step>('menu');
  const [goal, setGoal] = useState('');
  const [story, setStory] = useState<Story | null>(null);
  const mine = useRef<{ goal: string; got: Promise<Futures | null> } | null>(null);
  const back = useCallback(() => { if (step === 'menu') exit(); else setStep(step === 'story' ? 'stories' : 'menu'); }, [step, exit]);

  /** Their own two futures and call (one request, kept), or null to use ours */
  const ask = (): Promise<Futures | null> => {
    const g = goal.trim();
    if (!g) return Promise.resolve(null);
    if (mine.current?.goal !== g) mine.current = { goal: g, got: orElse(futures({ ...me(), goal: g }), 12000).then(r => { if (r) keep(r.remember); return r; }) };
    return mine.current.got;
  };
  const start = () => { if (busy) return; play('focusStart'); haptic.heavy(); begin(goal.trim().slice(0, 48) || 'Ten minutes that count', 10, leave); };
  const go = (s: Step) => { play('pop'); if (s !== 'stories') void ask(); setStep(s); };

  return (
    <Frame tone="move" scene={<MoveScene />} back={back} className={step === 'menu' ? '' : 'deep'}>
      <AnimatePresence mode="wait">
        {step === 'menu' && (
          <motion.div key="menu" className="nx-step low" {...rise()} exit={{ opacity: 0 }}>
            <div className="nx-panel dark">
              <Field value={goal} onChange={setGoal} placeholder="What do you keep putting off?" label="What you keep putting off" />
              <button type="button" className="nx-row" onClick={() => go('two')}><span className="nx-dot orange"><ArrowsLeftRight size={20} weight="bold" /></span><span><b>Two futures</b><small>You in ten years, both ways</small></span><CaretRight size={20} weight="bold" /></button>
              <button type="button" className="nx-row" onClick={() => go('call')}><span className="nx-dot mint"><Phone size={20} weight="fill" /></span><span><b>A call from {nowDate().getFullYear() + 10}</b><small>Someone wants to talk to you</small></span><CaretRight size={20} weight="bold" /></button>
              <button type="button" className="nx-row" onClick={() => go('stories')}><span className="nx-dot purple"><BookOpen size={20} weight="fill" /></span><span><b>True stories</b><small>They nearly quit too</small></span><CaretRight size={20} weight="bold" /></button>
            </div>
            {goal.trim() && <p className="nx-fine">Noto’s AI gets what you wrote{me().memory ? ', its notes' : ''} and your first name, to make it yours.</p>}
          </motion.div>
        )}
        {step === 'two' && <TwoFutures key="two" ask={ask} start={start} busy={busy} />}
        {step === 'call' && <Call key="call" ask={ask} start={start} busy={busy} end={() => setStep('menu')} />}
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
function TwoFutures({ ask, start, busy }: { ask: () => Promise<Futures | null>; start: () => void; busy: boolean }) {
  const [f, setF] = useState<Futures>(FUTURES);
  const [year, setYear] = useState(0), [split, setSplit] = useState(50), [hrs, setHrs] = useState(1);
  const box = useRef<HTMLDivElement>(null), touched = useRef(false);
  useEffect(() => { let on = true; void ask().then(r => { if (on && r) setF(r); }); return () => { on = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // the first time, the years roll by themselves
  useEffect(() => { const ts = [700, 1500, 2300, 3100].map((ms, i) => setTimeout(() => { if (!touched.current) { setYear(YEARS[i]); haptic.tap(); } }, ms)); return () => ts.forEach(clearTimeout); }, []);
  const move = (e: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); setSplit(Math.max(6, Math.min(94, ((e.clientX - r.left) / r.width) * 100))); };
  const k = [...YEARS].reverse().findIndex(y => year >= y), line = k < 0 ? -1 : YEARS.length - 1 - k, t = year / 10, total = Math.round(hrs * 365 * Math.max(year, 1));
  return (
    <motion.div className="nx-step two" {...rise()} exit={{ opacity: 0 }}>
      <div className="nx-years"><b>{year ? `${year} ${year === 1 ? 'year' : 'years'} from now` : 'Today'}</b></div>
      <div ref={box} className="nx-split" onPointerDown={e => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); move(e); }} onPointerMove={e => { if (e.buttons) move(e); }}>
        <Room good={false} t={t} />
        <div className="nx-good" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}><Room good t={t} /></div>
        <span className="nx-tag good" style={{ opacity: split > 26 ? 1 : 0 }}>You started</span><span className="nx-tag bad" style={{ opacity: split < 74 ? 1 : 0 }}>You didn’t</span>
        <i className="nx-handle" style={{ left: `${split}%` }}><ArrowsLeftRight size={20} weight="bold" /></i>
      </div>
      <input className="nx-range" type="range" min="0" max="10" step="1" value={year} style={{ ['--p' as string]: `${year * 10}%` }} onChange={e => { touched.current = true; setYear(+e.target.value); haptic.tap(); }} aria-label="Years from now" />
      <div className="nx-two-lines"><p className="good">{line < 0 ? 'You start small, today.' : f.good[line]}</p><p className="bad">{line < 0 ? '“I’ll start Monday.”' : f.bad[line]}</p></div>
      <div className="nx-hours"><span>{[0.5, 1, 2].map(h => <button key={h} type="button" className={hrs === h ? 'on' : ''} onClick={() => { play('tick'); setHrs(h); }}>{h === 0.5 ? '30 min' : h + ' h'}</button>)}</span><p>a day for {Math.max(year, 1)} {year > 1 ? 'years' : 'year'} is <b>{total.toLocaleString()} hours</b>. {total >= 1000 ? `That’s ${Math.round(total / 8).toLocaleString()} working days on one thing.` : 'Built, or scrolled away.'}</p></div>
      <Go start={start} busy={busy} text="Start the bright one" />
    </motion.div>
  );
}

// ── A call from yourself, ten years on ──
function Call({ ask, start, busy, end }: { ask: () => Promise<Futures | null>; start: () => void; busy: boolean; end: () => void }) {
  const brain = useNotoBrain();
  const [state, setState] = useState<'ring' | 'talk' | 'over'>('ring'), [line, setLine] = useState(''), [secs, setSecs] = useState(0);
  const alive = useRef(true), year = nowDate().getFullYear() + 10;
  useEffect(() => { alive.current = true; return () => { alive.current = false; brain.hush(); stopClip(); }; }, [brain]);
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

  const answer = async () => {
    play('pop'); haptic.success(); setState('talk'); brain.feel('happy');
    const got = await Promise.race([ask(), new Promise<null>(r => setTimeout(() => r(null), 7000))]);
    const lines = got?.call || CALLS[dayOf() % CALLS.length];
    const feels = ['joy', 'love', 'proud', 'determined'] as const;
    const clip = voiceMode() === 'voice' ? await streamClip(voiceStream(NOTO_URL, lines.map((text, i) => ({ text, feel: feels[i] || 'happy' })))) : null;
    if (!alive.current) { clip?.stop(); return; }
    const weight = lines.map(l => l.length + 14), sum = weight.reduce((a, b) => a + b, 0), segs = lines.map(() => ({ clip: clip!, from: 0, to: 0 }));
    const place = (dur: number, last: boolean) => { let acc = 0; segs.forEach((s, i) => { s.from = (dur * acc) / sum; acc += weight[i]; s.to = i === segs.length - 1 ? (last ? dur + 0.3 : Infinity) : (dur * acc) / sum; }); };
    if (clip) { place(Math.max(clip.duration, lines.join('').length * 0.066), false); void clip.ended.then(d => place(d, true)); }
    for (let i = 0; i < lines.length; i++) {
      if (!alive.current) return;
      setLine(lines[i]);
      await brain.say({ text: lines[i], feel: feels[i] || 'happy', gesture: i === 0 ? 'wave' : i === lines.length - 1 ? 'flex' : 'none' }, clip ? segs[i] : undefined);
      if (!clip) await new Promise(r => setTimeout(r, 900));
    }
    if (alive.current) setState('over');
  };
  return (
    <motion.div className={'nx-call is-' + state} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="nx-caller"><i /><i /><i /><span><NotoLive brain={brain} size={132} wear="crown" /></span></div>
      <h1>You, {year}</h1>
      <p className="nx-call-sub">{state === 'ring' ? 'is calling from ten years ahead' : state === 'talk' ? `0:${String(secs % 60).padStart(2, '0')}` : 'Call ended'}</p>
      <div className="nx-call-line" aria-live="polite">{state !== 'ring' && <motion.p key={line} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>{line || '…'}</motion.p>}</div>
      {state === 'ring' ? (
        <div className="nx-call-btns">
          <button type="button" className="nx-round no" onClick={() => { play('tap'); end(); }} aria-label="Decline"><PhoneDisconnect size={30} weight="fill" /></button>
          <button type="button" className="nx-round yes" onClick={() => void answer()} aria-label="Answer"><Phone size={30} weight="fill" /></button>
        </div>
      ) : state === 'talk' ? <div className="nx-call-btns"><button type="button" className="nx-round no" onClick={() => { play('tap'); brain.hush(); stopClip(); end(); }} aria-label="Hang up"><PhoneDisconnect size={30} weight="fill" /></button></div>
        : <div className="nx-call-end"><Go start={start} busy={busy} /><button type="button" className="nx-link" onClick={() => { play('tap'); end(); }}>Not now</button></div>}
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
      {last ? <Go start={start} busy={busy} /> : <button type="button" className="nx-link" onClick={() => step(1)}>Tap to go on</button>}
    </motion.div>
  );
}
