// Meditation: Noto sits in a lotus that breathes with you, in the app's own look. How long, Begin, and one quiet
// line for the rest. With the phone left alone, the screen goes dark after 20 seconds.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, X } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { media, haptic, isNative, native } from '../../lib/native';
import { play } from '../../lib/sound';
import { REST } from '../../lib/noto/face';
import { NotoArt } from '../../components/NotoArt';
import { Sheet } from '../../components/Sheet';
import type { Color } from '../../lib/types';
import { onBack as onBackKey } from '../../lib/back';

type Phase = { name: string; s: number; open: number };
type Style = { label: string; color: Color; phases?: Phase[] };
const STYLES: Record<string, Style> = {
  sit: { label: 'Just sit', color: 'mint' },
  calm: { label: 'Calm', color: 'blue', phases: [{ name: 'Breathe in', s: 4, open: 1 }, { name: 'Hold', s: 2, open: 1 }, { name: 'Breathe out', s: 6, open: 0.15 }] },
  relax: { label: 'Relax', color: 'yellow', phases: [{ name: 'Breathe in', s: 4, open: 1 }, { name: 'Hold', s: 7, open: 1 }, { name: 'Breathe out', s: 8, open: 0.15 }] },
  focus: { label: 'Focus', color: 'orange', phases: [{ name: 'Breathe in', s: 4, open: 1 }, { name: 'Hold', s: 4, open: 1 }, { name: 'Breathe out', s: 4, open: 0.15 }, { name: 'Hold', s: 4, open: 0.15 }] },
  sleep: { label: 'Sleep', color: 'purple', phases: [{ name: 'Breathe in', s: 4, open: 1 }, { name: 'Breathe out', s: 8, open: 0.15 }] }
};
const SOUNDS = [{ id: 'none', label: 'Silence' }, { id: 'nature.mp3', label: 'Nature' }, { id: 'deepfocus.mp3', label: 'Deep focus' }, { id: 'peaceful.mp4', label: 'Peaceful' }, { id: 'spiritual.mp4', label: 'Spiritual' }];
const LENGTHS = [3, 5, 10, 15, 20];
type Prefs = { mins: number; style: string; sound: string; vibrate: boolean };
const loadPrefs = (): Prefs => { try { return { mins: 10, style: 'sit', sound: 'none', vibrate: true, ...JSON.parse(localStorage.getItem('medPrefs') || '{}') }; } catch { return { mins: 10, style: 'sit', sound: 'none', vibrate: true }; } };
type Stats = { sessions: number; minutes: number };
const getStats = (): Stats => { try { return { sessions: 0, minutes: 0, ...JSON.parse(localStorage.getItem('medStats') || '{}') }; } catch { return { sessions: 0, minutes: 0 }; } };
const layersFor = (sessions: number) => Math.min(5, 1 + Math.floor(sessions / 3)); // the lotus grows a row every 3 sessions

export function Meditate({ onBack }: { onBack: () => void }) {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [state, setState] = useState<'idle' | 'running' | 'done'>('idle');
  const [sheet, setSheet] = useState(false);
  const [phase, setPhase] = useState(0);
  const [left, setLeft] = useState(prefs.mins * 60);
  const [dim, setDim] = useState(false);
  const [stats, setStats] = useState(getStats);
  const [grew, setGrew] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const endAt = useRef(0);
  const dimTimer = useRef(0);
  const st = STYLES[prefs.style] || STYLES.sit;
  const ph = st.phases?.[phase % st.phases.length];

  useEffect(() => { localStorage.setItem('medPrefs', JSON.stringify(prefs)); if (state === 'idle') setLeft(prefs.mins * 60); }, [prefs, state]);
  useEffect(() => { play('breath'); }, []);
  useEffect(() => onBackKey(() => { if (sheet) { setSheet(false); return true; } if (state === 'running') { stop(); return true; } onBack(); return true; }), [state, sheet]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { audio.current?.pause(); clearTimeout(dimTimer.current); }, []);

  // clock
  useEffect(() => {
    if (state !== 'running') return;
    const iv = setInterval(() => {
      const l = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setLeft(l);
      if (l <= 0) finish();
    }, 500);
    return () => clearInterval(iv);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  // guided breathing: cues you can feel and hear with your eyes closed
  useEffect(() => {
    if (state !== 'running' || !ph) return;
    cue(ph);
    const t = setTimeout(() => setPhase(p => p + 1), ph.s * 1000);
    return () => clearTimeout(t);
  }, [state, phase]); // eslint-disable-line react-hooks/exhaustive-deps
  // keep the screen on while meditating
  useEffect(() => {
    if (state !== 'running') return;
    let l: { release: () => Promise<void> } | null = null;
    (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen').then(x => { l = x; }).catch(() => {});
    return () => { l?.release().catch(() => {}); };
  }, [state]);

  function cue(p: Phase) {
    const kind = p.name === 'Breathe in' ? 'in' : p.name === 'Breathe out' ? 'out' : 'hold';
    play(kind === 'in' ? 'chimeIn' : kind === 'out' ? 'chimeOut' : 'chimeHold');
    if (!prefs.vibrate) return;
    if (kind === 'in') { haptic.tap(); setTimeout(() => haptic.tap(), 160); }
    else if (kind === 'hold') haptic.tap();
    else if (isNative) native('Haptics', 'vibrate', { duration: 420 }).catch(() => {});
    else navigator.vibrate?.(420);
  }
  function scheduleDim() { clearTimeout(dimTimer.current); setDim(false); dimTimer.current = window.setTimeout(() => setDim(true), 20000); }

  function begin() {
    play('bowl');
    endAt.current = Date.now() + prefs.mins * 60000 + 800;
    setPhase(0); setLeft(prefs.mins * 60); setGrew(false); setSheet(false);
    setState('running');
    scheduleDim();
    if (prefs.sound !== 'none') {
      audio.current = new Audio(media(prefs.sound));
      audio.current.loop = true; audio.current.volume = 0;
      audio.current.play().then(() => { let v = 0; const iv = setInterval(() => { v = Math.min(0.5, v + 0.04); if (audio.current) audio.current.volume = v; if (v >= 0.5) clearInterval(iv); }, 220); }).catch(() => {});
    }
  }
  function fadeOut() {
    const a = audio.current; audio.current = null;
    if (!a) return;
    const iv = setInterval(() => { a.volume = Math.max(0, a.volume - 0.04); if (a.volume <= 0) { a.pause(); clearInterval(iv); } }, 120);
  }
  function finish() {
    fadeOut(); play('bowl'); if (prefs.vibrate) haptic.success();
    clearTimeout(dimTimer.current); setDim(false);
    const next = { sessions: stats.sessions + 1, minutes: stats.minutes + prefs.mins };
    setGrew(layersFor(next.sessions) > layersFor(stats.sessions));
    localStorage.setItem('medStats', JSON.stringify(next));
    setStats(next);
    setState('done');
  }
  function stop() { fadeOut(); clearTimeout(dimTimer.current); setDim(false); play('pop'); setState('idle'); }

  // how open the lotus is
  const open = state === 'done' ? 1 : state === 'running' ? (ph ? ph.open : 0.85) : 0.8;
  const dur = state === 'running' && ph ? ph.s : 2.5;

  const running = state === 'running', label = `${st.label} · ${SOUNDS.find(x => x.id === prefs.sound)?.label}`;
  return (
    <motion.div className={'page one md' + (running ? ' on' : '')} style={{ ['--hc' as string]: `var(--${st.color})` }} initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 38 }}
      onClick={() => { if (running) scheduleDim(); }}>
      <div className="one-wash" />
      <header className="page-bar">
        <button type="button" className="rd-ic" onClick={e => { e.stopPropagation(); play('tap'); if (running) stop(); else onBack(); }} aria-label={running ? 'End session' : 'Back'}>{running ? <X size={24} weight="bold" /> : <ArrowLeft size={24} weight="bold" />}</button>
        <h1>{running ? '' : 'Meditate'}</h1>
      </header>
      <div className="page-body">
        <div className="one-stage">
          <div className="one-mid">
            <Lotus rows={layersFor(stats.sessions) + 1} open={open} dur={dur} />
            {running ? <AnimatePresence mode="wait"><motion.h2 key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>{ph?.name || 'Just be here'}</motion.h2></AnimatePresence>
              : <h2>{state === 'done' ? 'Well done' : 'Take a moment'}</h2>}
            <p>{running ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : state === 'done' ? `${prefs.mins} calm minutes${grew ? '. Your lotus grew' : ''}` : stats.minutes > 0 ? `${stats.minutes} calm minutes so far` : 'Noto sits with you'}</p>
            {state === 'idle' && <div className="pills">{LENGTHS.map(l => <button key={l} type="button" className={prefs.mins === l ? 'on' : ''} aria-label={`${l} minutes`} onClick={() => { play('toggle'); setPrefs({ ...prefs, mins: l }); }}>{l}</button>)}<small>min</small></div>}
          </div>
          <div className="one-end">
            {state === 'idle' && <><button type="button" className="btn big block" onClick={begin}>Begin</button><button type="button" className="link" onClick={() => { play('tap'); setSheet(true); }}>{label}</button></>}
            {state === 'done' && <button type="button" className="btn big block" onClick={() => { play('tap'); setState('idle'); }}>Done</button>}
          </div>
        </div>
      </div>
      <div className={'md-dim' + (dim ? ' on' : '')} />

      <Sheet open={sheet} onClose={() => setSheet(false)} title="How">
        <div className="md-how">
          <b>Breathing</b>
          <div className="pills">{Object.entries(STYLES).map(([id, x]) => <button key={id} type="button" className={prefs.style === id ? 'on' : ''} onClick={() => { play('toggle'); setPrefs({ ...prefs, style: id }); }}>{x.label}</button>)}</div>
          <b>Sound</b>
          <div className="pills">{SOUNDS.map(x => <button key={x.id} type="button" className={prefs.sound === x.id ? 'on' : ''} onClick={() => { play('toggle'); setPrefs({ ...prefs, sound: x.id }); }}>{x.label}</button>)}</div>
          <button type="button" className="md-row" onClick={() => { play('toggle'); setPrefs({ ...prefs, vibrate: !prefs.vibrate }); }}><b>Feel each breath</b><span className={'switch' + (prefs.vibrate ? ' on' : '')}><i /></span></button>
        </div>
      </Sheet>
    </motion.div>
  );
}

const CALM = { ...REST, eyeOpen: 0, eyeHappy: -1, mouthSmile: 0.7, mouthWide: 0.8, blush: 0.5, armL: 12, armR: 12 };
/** Noto in a lotus that opens as you breathe in and folds as you breathe out. It has one more row of petals every 3 sessions */
function Lotus({ rows, open, dur }: { rows: number; open: number; dur: number }) {
  const petal = (L: number, W: number) => `M0 0C${W} ${-L * 0.3} ${W * 0.9} ${-L * 0.72} 0 ${-L}C${-W * 0.9} ${-L * 0.72} ${-W} ${-L * 0.3} 0 0Z`, move = `transform ${dur}s cubic-bezier(.45,0,.3,1)`;
  const row = (L: number, n: number, spread: number, mix: number, key: number) => Array.from({ length: n }, (_, i) => { const a = n === 1 ? 0 : -spread + (2 * spread * i) / (n - 1); return { a, i }; }).sort((p, q) => Math.abs(q.a) - Math.abs(p.a)) // the outer ones behind
    .map(({ a, i }) => <path key={key + '-' + i} d={petal(L, L * 0.34)} fill={`color-mix(in srgb, var(--hc) ${mix}%, var(--petal))`} style={{ transform: `rotate(${(a * (0.5 + 0.5 * open)).toFixed(1)}deg) scale(${(0.86 + 0.14 * open).toFixed(3)})`, transition: move }} />);
  return (
    <div className="lotus" aria-hidden="true">
      <i className="lotus-air" style={{ transform: `scale(${0.72 + 0.28 * open})`, transition: move }} />
      <svg viewBox="0 0 320 270"><ellipse cx="160" cy="246" rx="92" ry="10" className="lotus-sh" /><g transform="translate(160 236)">{Array.from({ length: rows }, (_, k) => rows - 1 - k).map(k => row(128 + k * 15, 6 + (k % 2), 74, Math.min(92, 46 + k * 11), k))}</g></svg>
      <span className="lotus-noto" style={{ transform: `translateY(${(-5 * open).toFixed(1)}px)`, transition: move }}><NotoArt f={CALM} size={128} /></span>
      <svg viewBox="0 0 320 270" className="lotus-front"><g transform="translate(160 240)">{row(66, 6, 84, 22, 9)}</g></svg>
    </div>
  );
}
