// Live proof: the app's own camera (no gallery), checked on the phone, never saved.
// The user picks: Photo (the picture check) or Video (a few seconds, judged by the action model).
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Check, CameraRotate, VideoCamera, ArrowClockwise, ShieldCheck } from '@phosphor-icons/react';
import { check, hold, loadVision, proofOf, release, textFingerprint, useProofEngine } from '../lib/proof';
import { completeHabit } from '../lib/actions';
import { Clip, judgeClip, loadAction, needsMotion, canJudge } from '../lib/action';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import { onBack } from '../lib/back';
import { HabitIcon } from './HabitIcon';
import type { Habit } from '../lib/types';

type Phase = 'camera' | 'scanning' | 'recording' | 'checking' | 'pass' | 'fail' | 'error';
// The live check: watch for a few seconds and pass once 2 of any 3 frames in a row show the habit.
// In a row matters: a real activity matches continuously, while sweeping the camera around until
// two random views happen to match would otherwise get many more chances.
const NEED = 2, WINDOW = 3;
const WATCH_MS = 6000, WATCH_ACTIVE_MS = 12000;
// Active habits must move between frames (a still photo or a screen showing someone exercising fails)
const MOTION_MIN = 4;
// A transparent poster: without one, Android shows a big "play" image until the camera starts
// Video: a 5-second countdown (prop the phone up), then up to 8 seconds at 5 frames a second,
// the rate the action model learned at. It passes early once 3 seconds clearly show the habit.
const VIDEO_COUNTDOWN = 5, VIDEO_MS = 8000, VIDEO_FPS = 5, VIDEO_MIN_FRAMES = 15;
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export function ProofCamera({ habit, onClose }: { habit: Habit; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [phase, setPhase] = useState<Phase>('camera');
  const phaseRef = useRef<Phase>('camera');
  phaseRef.current = phase;
  const [count, setCount] = useState(0);
  const [left, setLeft] = useState(0);
  const [failWhy, setFailWhy] = useState<'' | 'still' | 'unknown' | 'video'>('');
  const [camError, setCamError] = useState('');
  const [scan, setScan] = useState({ seen: 0, total: 0, still: false });
  const engine = useProofEngine();
  const proof = proofOf(habit.name);

  const stop = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; };
  const start = useCallback(async () => {
    stop();
    setCamError('');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      stream.current = s;
      if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => {}); }
    } catch (e) {
      setCamError((e as Error)?.name === 'NotAllowedError' ? 'Camera permission is off. Allow it for Ultradian in your phone’s settings.' : 'Couldn’t open the camera.');
    }
  }, [facing]);

  // the camera keeps running while it watches (camera → scanning), and stops once a result shows
  const live = phase === 'camera' || phase === 'scanning' || phase === 'recording';
  useEffect(() => { if (live) start(); return () => stop(); }, [start, live]); // eslint-disable-line react-hooks/exhaustive-deps
  // Once, when the camera opens (not on every re-render: that used to unload the photo check
  // and leave the shutter disabled until the camera was switched)
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    hold();
    loadVision();
    if (!proof.known && proof.show) textFingerprint('a photo of ' + proof.show).catch(() => {});
    const off = onBack(() => { closeRef.current(); return true; });
    const vis = () => { if (document.hidden) stop(); else if (phaseRef.current === 'camera') start(); };
    document.addEventListener('visibilitychange', vis);
    return () => { off(); stop(); document.removeEventListener('visibilitychange', vis); release(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Video countdown: prop the phone up and get into position (the model loads meanwhile)
  useEffect(() => {
    if (!count) return;
    const t = setTimeout(() => {
      if (count === 1) { setCount(0); record(); return; }
      play(count <= 4 ? 'tick' : 'tap');
      setCount(count - 1);
    }, 1000);
    return () => clearTimeout(t);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // Live check: instead of one snapshot, watch for a few seconds (12 after the timer for active
  // habits), checking a frame about every half second, and pass as soon as 2 frames show the habit.
  // So the bad moment of a sit-up, a blurry frame or someone walking past no longer fails you.
  async function snap() {
    const v = video.current, c = canvas.current;
    if (!v || !c || !stream.current) return;
    play('shutter');
    haptic.medium();
    const active = !!proof.timer;
    const w = v.videoWidth || 640, h = v.videoHeight || 480, k = Math.min(1, 640 / Math.max(w, h));
    const grab = () => { const f = document.createElement('canvas'); f.width = Math.round(w * k); f.height = Math.round(h * k); f.getContext('2d', { willReadFrequently: true })!.drawImage(v, 0, 0, f.width, f.height); return f; };
    // a tiny grey version of each frame, to see whether anything moved
    const tiny = (f: HTMLCanvasElement) => { const t = document.createElement('canvas'); t.width = t.height = 24; const x = t.getContext('2d', { willReadFrequently: true })!; x.drawImage(f, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data; const g = new Float32Array(576); for (let i = 0; i < 576; i++) g[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3; return g; };
    setScan({ seen: 0, total: 0, still: false });
    phaseRef.current = 'scanning'; // at once: the loop below reads it before the screen re-renders
    setPhase('scanning');
    // tapped before the photo check finished loading: it starts watching the moment it's ready
    await loadVision();
    if (phaseRef.current !== 'scanning') return;
    const t0 = Date.now(), limit = active ? WATCH_ACTIVE_MS : WATCH_MS;
    let passes = 0, recent: boolean[] = [], prev: Float32Array | null = null, motion = 0, n = 0, last: HTMLCanvasElement | null = null;
    try {
      while (Date.now() - t0 < limit) {
        if (phaseRef.current !== 'scanning' || !stream.current) return; // closed meanwhile
        const f = grab();
        const g = tiny(f);
        if (prev) { let d = 0; for (let i = 0; i < 576; i++) d += Math.abs(g[i] - prev[i]); motion = Math.max(motion, d / 576); }
        prev = g;
        const r = await check(f, habit.name);
        n++;
        recent = [...recent, r.pass].slice(-WINDOW);
        passes = recent.filter(Boolean).length;
        if (last) last.getContext('2d')!.clearRect(0, 0, last.width, last.height);
        last = f;
        setScan({ seen: Math.min(passes, NEED), total: n, still: active && passes >= NEED && motion < MOTION_MIN });
        if (passes >= NEED && (!active || motion >= MOTION_MIN)) break;
        await new Promise(r => setTimeout(r, 250));
      }
    } catch { stop(); setPhase('error'); play('error'); return; }
    const ok = passes >= NEED && (!active || motion >= MOTION_MIN);
    if ((window as unknown as { __proofDebug?: boolean }).__proofDebug) console.log(`[proof] ${ok ? 'PASS' : 'FAIL'} after ${n} frames, ${Date.now() - t0}ms, motion ${motion.toFixed(1)}`);
    // freeze the last frame behind the result, then wipe everything (photos are never kept)
    if (last) { c.width = last.width; c.height = last.height; c.getContext('2d')!.drawImage(last, 0, 0); last.getContext('2d')!.clearRect(0, 0, last.width, last.height); }
    stop();
    setFailWhy(!ok && passes >= NEED ? 'still' : '');
    if (ok) {
      setPhase('pass');
      play('habit');
      setTimeout(() => { onClose(); completeHabit(habit.id, { x: innerWidth / 2, y: innerHeight / 2 }); c.getContext('2d')!.clearRect(0, 0, c.width, c.height); }, 1100);
    } else {
      setPhase('fail'); play('error'); haptic.error();
      setTimeout(() => c.getContext('2d')!.clearRect(0, 0, c.width, c.height), 4000);
    }
  }

  function startVideo() {
    play('tap');
    loadAction().catch(() => {});
    setCount(VIDEO_COUNTDOWN);
  }

  function fail(why: typeof failWhy) {
    stop(); setFailWhy(why); setPhase('fail'); play('error'); haptic.error();
  }

  // Film a few seconds and let the action model watch it frame by frame, as it comes in
  async function record() {
    const v = video.current;
    if (!v || !stream.current) return;
    phaseRef.current = 'recording';
    setPhase('recording');
    setLeft(Math.ceil(VIDEO_MS / 1000));
    try { await loadAction(); } catch { stop(); setPhase('error'); play('error'); return; }
    if (phaseRef.current !== 'recording') return;
    if (!canJudge(habit.name)) { fail('unknown'); return; }
    play('shutter'); haptic.medium();
    const active = needsMotion(habit.name);
    const clip = new Clip();
    const queue: HTMLCanvasElement[] = [];
    let prev: Float32Array | null = null, motion = 0, done = false, passed = false;
    // a small square frame for the model, plus a tiny grey copy to see whether anything moved
    const grab = () => {
      const w = v.videoWidth || 640, h = v.videoHeight || 480, sq = Math.min(w, h);
      const f = document.createElement('canvas'); f.width = f.height = 172;
      f.getContext('2d', { willReadFrequently: true })!.drawImage(v, (w - sq) / 2, (h - sq) / 2, sq, sq, 0, 0, 172, 172);
      const t = document.createElement('canvas'); t.width = t.height = 24; const x = t.getContext('2d', { willReadFrequently: true })!;
      x.drawImage(f, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data; const g = new Float32Array(576);
      for (let i = 0; i < 576; i++) g[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
      if (prev) { let s2 = 0; for (let i = 0; i < 576; i++) s2 += Math.abs(g[i] - prev[i]); motion = Math.max(motion, s2 / 576); }
      prev = g;
      return f;
    };
    const t0 = Date.now();
    const timer = setInterval(() => {
      if (done || phaseRef.current !== 'recording' || !stream.current) { clearInterval(timer); return; }
      const el = Date.now() - t0;
      if (el >= VIDEO_MS) { clearInterval(timer); done = true; return; }
      setLeft(Math.ceil((VIDEO_MS - el) / 1000));
      queue.push(grab());
    }, 1000 / VIDEO_FPS);
    try {
      // the model works through the frames in order while filming goes on
      while (!passed && (!done || queue.length)) {
        if (phaseRef.current !== 'recording' && phaseRef.current !== 'checking') { clearInterval(timer); return; } // closed
        const f = queue.shift();
        if (!f) { await new Promise(r => setTimeout(r, 40)); continue; }
        await clip.add(f);
        if (clip.frames >= VIDEO_MIN_FRAMES && judgeClip(clip.probs(), habit.name, clip.habitScores()).pass && (!active || motion >= MOTION_MIN)) passed = true;
        if (done && !passed && queue.length && phaseRef.current === 'recording') { phaseRef.current = 'checking'; setPhase('checking'); stop(); }
      }
    } catch { clearInterval(timer); stop(); setPhase('error'); play('error'); return; }
    clearInterval(timer); done = true;
    const j = judgeClip(clip.probs(), habit.name, clip.habitScores());
    if ((window as unknown as { __proofDebug?: boolean }).__proofDebug) console.log(`[video] ${passed ? 'PASS' : 'FAIL'} ${clip.frames} frames, score ${j.score.toFixed(2)}, motion ${motion.toFixed(1)}, top ${j.top.map(t => t.label + ' ' + t.p.toFixed(2)).join(', ')}`);
    stop();
    if (passed) {
      setPhase('pass'); play('habit');
      setTimeout(() => { onClose(); completeHabit(habit.id, { x: innerWidth / 2, y: innerHeight / 2 }); }, 1100);
    } else fail(j.pass && active && motion < MOTION_MIN ? 'still' : 'video');
  }

  // the shutter works at once: only a first-time download (or a failed load) holds it back
  const downloading = !engine.ready && engine.progress > 0 && engine.progress < 1;
  const ready = !downloading && !engine.error;
  const status = camError || (engine.error ? (navigator.onLine === false ? 'The photo check needs internet once to download. Connect and try again.' : 'Couldn’t load the photo check. Close and try again.')
    : downloading ? `Getting the photo check ready (one-time download)… ${Math.round(engine.progress * 100)}%`
    : proof.timer ? 'Prop your phone up and film yourself doing it, or take a photo.' : `Show ${proof.show} in a photo or a short video.`);

  return (
    <motion.div className="cam" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 360, damping: 36 }}>
      <header className="cam-top">
        <button type="button" className="cam-x" onClick={() => { play('tap'); onClose(); }} aria-label="Close"><X size={22} weight="bold" /></button>
        <span className="cam-title"><HabitIcon icon={habit.icon} color={habit.color} size={30} /><b>{habit.name}</b></span>
        <span className="cam-private"><ShieldCheck size={16} weight="fill" /> Never saved</span>
      </header>

      <div className="cam-stage">
        <video ref={video} playsInline muted autoPlay poster={BLANK} hidden={!live} style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }} />
        <canvas ref={canvas} hidden={live} />
        <AnimatePresence>
          {count > 0 && <motion.span key={count} className="cam-count" initial={{ scale: 1.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}>{count}</motion.span>}
          {phase === 'checking' && <motion.div className="cam-over" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><span className="spinner" />Checking…</motion.div>}
          {phase === 'scanning' && (
            <motion.div key="scan" className="cam-scan" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <span className="cam-scan-dots">{Array.from({ length: NEED }, (_, i) => <i key={i} className={i < scan.seen ? 'on' : ''} />)}</span>
              {!engine.ready ? 'Getting ready…' : scan.still ? 'Keep moving so it can see you doing it' : proof.timer ? 'Keep going…' : 'Hold it in view…'}
            </motion.div>
          )}
          {phase === 'recording' && (
            <motion.div key="rec" className="cam-scan" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <i className="cam-rec" />{proof.timer ? 'Keep going…' : 'Filming…'} {left}s
            </motion.div>
          )}
          {phase === 'pass' && <motion.div className="cam-over ok" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}><span className="cam-tick"><Check size={44} weight="bold" /></span>Looks like {habit.name}!</motion.div>}
        </AnimatePresence>
      </div>

      {phase === 'camera' && <>
        <p className="cam-status">{status}</p>
        <div className="cam-controls">
          <button type="button" className="cam-side" onClick={() => { play('toggle'); setFacing(f => f === 'user' ? 'environment' : 'user'); }} aria-label="Switch camera"><CameraRotate size={26} weight="bold" /></button>
          <button type="button" className="cam-shutter" disabled={!ready || !!camError || count > 0} onClick={snap} aria-label="Take photo"><i /></button>
          <button type="button" className="cam-side" disabled={!!camError || count > 0} onClick={startVideo} aria-label="Film a video"><VideoCamera size={26} weight="bold" /><small>Video</small></button>
        </div>
      </>}

      {(phase === 'fail' || phase === 'error') && (
        <div className="cam-result">
          <b>{phase === 'error' ? 'The check didn’t load' : failWhy === 'still' ? 'Keep moving' : failWhy === 'unknown' ? 'Video can’t check this one' : `Couldn’t see ${habit.name} clearly`}</b>
          <small>{phase === 'error' ? 'Check your internet once, then try again.'
            : failWhy === 'still' ? 'It needs to see you doing it live, not a photo or a screen.'
            : failWhy === 'unknown' ? `Take a photo of ${proof.show || habit.name} instead.`
            : failWhy === 'video' ? 'Film it with your whole body or hands in view and good light, or take a photo.'
            : proof.timer ? 'Prop the phone up so your whole body is in view and try a video.' : 'Try again with it clearly in the frame and good light.'}</small>
          <button type="button" className="btn block" onClick={() => { play('tap'); setFailWhy(''); setPhase('camera'); }}><ArrowClockwise size={20} weight="bold" /> Retake</button>
        </div>
      )}

    </motion.div>
  );
}
