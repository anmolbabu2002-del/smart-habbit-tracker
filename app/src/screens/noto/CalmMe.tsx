// Calm me: Noto beside you on a lake at night. It listens, picks the exercise that fits, and adapts
// to how it felt. Nothing here is saved; what you write goes to Noto's AI to answer you. "Just
// breathe" sends nothing.
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUp, Phone, Wind } from '@phosphor-icons/react';
import { BigLantern, CalmScene } from './scenes';
import { Frame, rise, type Power } from './shared';
import { Convo, useLive } from './live';
import { useNotoBrain } from '../../components/NotoLive';
import type { Exercise } from '../../lib/noto/ask';
import { CRISIS, MOODS } from '../../lib/noto/ideas';
import { haptic } from '../../lib/native';
import { play } from '../../lib/sound';

const JUST: Exercise = { kind: 'breathe', in: 4, out: 6, rounds: 5, text: '', lines: [] };
const DID: Record<string, string> = { breathe: 'I did the breathing.', unclench: 'I squeezed and let go.', ground: 'I noticed all of them.', release: 'I let the lantern go.', rewrite: 'I picked a truer version.' };

export function CalmMe({ exit }: Power) {
  const brain = useNotoBrain(), live = useLive('calm', brain);
  const [ex, setEx] = useState<Exercise | null>(null), [alone, setAlone] = useState(false), [help, setHelp] = useState(false), [after, setAfter] = useState(''), [breath, setBreath] = useState<{ up: boolean; sec: number } | null>(null);
  const back = useCallback(() => { if (ex) { setEx(null); setBreath(null); } else if (help) setHelp(false); else exit(); }, [ex, help, exit]);
  const send = async (text: string) => {
    if (CRISIS.test(text)) { brain.hush(); live.reset(); setHelp(true); return; } // this needs a person: nothing is sent
    const t = after ? `${after} It feels: ${text}` : text;
    const r = await live.send(t);
    if (!r) return;
    setAfter('');
    if (r.serious) setHelp(true);
  };
  const done = (extra = '') => { const e = ex; setEx(null); setBreath(null); play('bowl'); if (alone || !e) { setAlone(false); return; } setAfter(`${DID[e.kind]}${extra}`); void brain.say({ text: 'How does it feel now?', feel: 'love', gesture: 'nod' }); };
  const offer = live.r?.exercise && !after && !live.busy ? live.r.exercise : null;
  return (
    <Frame tone="calm" back={back} scene={<CalmScene glow={breath ? (breath.up ? 1 : 0) : 0.5} sec={breath?.sec || 2} />}>
      {help ? (
        <motion.div className="nx-step low" {...rise()}>
          <h1>You deserve a real person right now.</h1>
          <div className="nx-panel soft"><p>That sounds really heavy, and you don’t have to carry it alone.</p><p>If you might be in danger, call your local emergency number now, or go to someone you trust.</p></div>
          <a className="nx-go" href="https://findahelpline.com" target="_blank" rel="noreferrer"><Phone size={20} weight="fill" /> Find a free helpline</a>
          <button type="button" className="nx-link" onClick={() => { setHelp(false); setAlone(true); setEx(JUST); }}>Breathe first</button>
        </motion.div>
      ) : ex ? <Do key={ex.kind} ex={ex} onBreath={setBreath} done={done} /> : (
        <motion.div className="nx-step low" {...rise()}>
          <Convo brain={brain} live={live} hello={live.r ? undefined : 'I’m right here. What’s loud right now?'} onSend={t => void send(t)} placeholder="Tell Noto what’s wrong" field={!offer} bubble={after ? 'How does it feel now?' : undefined}
            options={after ? ['Lighter', 'A little lighter', 'The same', 'Worse'] : offer ? [] : live.r ? undefined : MOODS.slice(0, 5)}
            offline={<button type="button" className="nx-link" onClick={() => { live.reset(); setAlone(true); setEx(JUST); }}>Just breathe</button>}>
          </Convo>
          {offer && <button type="button" className="nx-go" onClick={() => { play('breath'); brain.hush(); setEx(offer); }}>Let’s do it</button>}
          {offer && <button type="button" className="nx-link" onClick={() => void send('I don’t want to do that one right now')}>Not that one</button>}
          {!live.r && !live.busy && <><button type="button" className="nx-link" onClick={() => { play('breath'); setAlone(true); setEx(JUST); }}><Wind size={18} weight="bold" /> Just breathe</button><p className="nx-fine">What you say goes to Noto’s AI to answer you, with your first name. It isn’t saved here. Noto is a friend, not a therapist.</p></>}
        </motion.div>
      )}
    </Frame>
  );
}

function Do({ ex, onBreath, done }: { ex: Exercise; onBreath: (b: { up: boolean; sec: number } | null) => void; done: (extra?: string) => void }) {
  if (ex.kind === 'breathe' || ex.kind === 'unclench') return <Breathe ex={ex} onBreath={onBreath} done={done} />;
  if (ex.kind === 'release') return <Release text={ex.text} done={done} />;
  if (ex.kind === 'ground') return <Ground lines={ex.lines} done={done} />;
  return <Rewrite ex={ex} done={done} />;
}

/** Hold to breathe in (or squeeze), let go to breathe out: the moon breathes with you */
function Breathe({ ex, onBreath, done }: { ex: Exercise; onBreath: (b: { up: boolean; sec: number }) => void; done: () => void }) {
  const squeeze = ex.kind === 'unclench', total = squeeze ? ex.lines.length : ex.rounds;
  const [hold, setHold] = useState(false), [n, setN] = useState(0);
  const since = useRef(0), over = n >= total;
  useEffect(() => { // the screen stays on
    let l: { release: () => Promise<void> } | null = null;
    (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen').then(x => { l = x; }).catch(() => {});
    return () => { l?.release().catch(() => {}); };
  }, []);
  useEffect(() => { if (!over) return; const t = setTimeout(done, ex.out * 800); return () => clearTimeout(t); }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  const down = () => { if (over || hold) return; since.current = Date.now(); setHold(true); onBreath({ up: true, sec: ex.in }); play('chimeIn'); haptic.tap(); };
  const up = () => {
    if (!hold) return;
    setHold(false); onBreath({ up: false, sec: ex.out });
    if (Date.now() - since.current < 1800) return; // a tap isn't a breath
    play('chimeOut'); haptic.medium(); setN(n + 1);
  };
  const cue = over ? 'Let it all out' : squeeze ? (hold ? 'Hold it tight' : ex.lines[n]) : hold ? 'Breathe in' : n ? 'Let go, breathe out' : 'Press and hold';
  return (
    <motion.div className="nx-breathe" initial={{ opacity: 0 }} animate={{ opacity: 1 }} role="button" tabIndex={0} aria-label="Hold, then let go"
      onPointerDown={down} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} onContextMenu={e => e.preventDefault()}
      onKeyDown={e => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); down(); } }} onKeyUp={e => { if (e.key === ' ') up(); }}>
      <motion.h1 key={cue} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>{cue}</motion.h1>
      <p>{over ? ' ' : hold ? 'Keep holding while the moon fills' : squeeze ? 'Press and hold the screen while you do, then let go' : n ? 'When you’re empty, hold again' : 'Breathe in as the moon fills'}</p>
      <div className="nx-breaths">{Array.from({ length: total }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</div>
    </motion.div>
  );
}

/** Put the thought in a lantern and let it go */
function Release({ text, done }: { text: string; done: () => void }) {
  const [gone, setGone] = useState(false);
  const letGo = () => { if (gone) return; setGone(true); play('whoosh'); haptic.success(); setTimeout(done, 3400); };
  return (
    <motion.div className="nx-let" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <motion.h1 animate={{ opacity: gone ? 0 : 1 }}>Let this one go</motion.h1>
      <motion.div className="nx-lantern" drag={gone ? false : 'y'} dragConstraints={{ top: -400, bottom: 10 }} dragElastic={0.15} onDragEnd={(_, i) => { if (i.offset.y < -60 || i.velocity.y < -300) letGo(); }}
        animate={gone ? { y: -innerHeight, scale: 0.3, opacity: [1, 1, 0.9, 0] } : { y: 0 }} transition={gone ? { duration: 3.2, ease: [0.3, 0, 0.4, 1] } : { type: 'spring' }}><BigLantern size={310} /><span>{text}</span></motion.div>
      <motion.button type="button" className="nx-link up" animate={{ opacity: gone ? 0 : 1 }} onClick={letGo}><ArrowUp size={20} weight="bold" /> Swipe up to let it go</motion.button>
    </motion.div>
  );
}

/** Notice what's around you: each one lights a star */
function Ground({ lines, done }: { lines: string[]; done: () => void }) {
  const [n, setN] = useState(0), over = n >= lines.length;
  useEffect(() => { if (!over) return; const t = setTimeout(done, 2200); return () => clearTimeout(t); }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  const pts = lines.map((_, i) => [60 + (i * 240) / Math.max(1, lines.length - 1), i % 2 ? 60 : 130]);
  return (
    <motion.div className="nx-step low" {...rise()}>
      <svg className="nl-stars" viewBox="0 0 360 190" aria-hidden="true">
        {pts.slice(1, n).map((p, i) => <path key={i} d={`M${pts[i][0]} ${pts[i][1]} L${p[0]} ${p[1]}`} stroke="#fff" strokeWidth="2" opacity=".6" />)}
        {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i < n ? 9 : 5} fill={i < n ? '#ffe9a8' : '#fff'} opacity={i < n ? 1 : 0.3} style={{ filter: i < n ? 'drop-shadow(0 0 12px #ffe9a8)' : undefined, transition: 'all .4s' }} />)}
      </svg>
      <motion.h1 key={n} {...rise()}>{over ? 'You’re here. You’re okay.' : lines[n]}</motion.h1>
      {!over && <button type="button" className="nx-go" onClick={() => { play('chimeHold'); haptic.medium(); setN(n + 1); }}>Got it</button>}
    </motion.div>
  );
}

/** A harsh thought, and truer ones: pick the one you can believe */
function Rewrite({ ex, done }: { ex: Exercise; done: (extra: string) => void }) {
  const [pick, setPick] = useState(-1);
  return (
    <motion.div className="nx-step low" {...rise()}>
      <h1 className={'nl-harsh' + (pick >= 0 ? ' gone' : '')}>{ex.text}</h1>
      <p className="nx-fine">Tap the one you can actually believe</p>
      <div className="nl-opts tall">{ex.lines.map((l, i) => <button key={l} type="button" className={pick === i ? 'on' : ''} onClick={() => { if (pick >= 0) return; play('bowl'); haptic.success(); setPick(i); setTimeout(() => done(` I can believe this one: "${l}".`), 2200); }}>{l}</button>)}</div>
    </motion.div>
  );
}
