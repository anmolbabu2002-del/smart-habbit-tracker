// Live proof: the app's own camera (no gallery), checked on the phone, never saved.
// The user picks: Photo (the picture check) or Video (a few seconds, judged by the action model).
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Check, CameraRotate, VideoCamera, ArrowClockwise, ShieldCheck } from '@phosphor-icons/react';
import { check, hold, loadVision, proofOf, release, textFingerprint, useProofEngine } from '../lib/proof';
import { completeHabit } from '../lib/actions';
import { Clip, judgeClip, loadAction, needsMotion, canJudge, SIZE } from '../lib/action';
import { frame, square, whole, cropsAway, tune, brighten, light, nearMiss, clearNearMiss } from '../lib/frames';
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
// Video: a 5-second countdown (prop the phone up), then up to 8 seconds (12 for active habits:
// more reps for a slow or grainy camera) at 5 frames a second, the rate the action model learned
// at. It passes early once 3 seconds clearly show the habit.
const VIDEO_COUNTDOWN = 5, VIDEO_MS = 8000, VIDEO_ACTIVE_MS = 12000, VIDEO_FPS = 5, VIDEO_MIN_FRAMES = 15;
// a fresh look from 3 seconds in, so getting into position doesn't water down the reps
const LATE_FROM = 15;
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
// a tiny grey version of a frame, to see whether anything moved between frames
function tinyGrey(f: HTMLCanvasElement) {
  const t = document.createElement('canvas'); t.width = t.height = 24;
  const x = t.getContext('2d', { willReadFrequently: true })!; x.drawImage(f, 0, 0, 24, 24);
  const d = x.getImageData(0, 0, 24, 24).data, g = new Float32Array(576);
  for (let i = 0; i < 576; i++) g[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
  return g;
}
const moved = (a: Float32Array, b: Float32Array) => { let d = 0; for (let i = 0; i < 576; i++) d += Math.abs(a[i] - b[i]); return d / 576; };
// How the view has looked while you lined up the shot (checked on the phone, never kept)
type Look = { recent: boolean[]; near: boolean; motion: number; prev: Float32Array | null; last: HTMLCanvasElement | null };
const freshLook = (): Look => ({ recent: [], near: false, motion: 0, prev: null, last: null });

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
  const [failWhy, setFailWhy] = useState<'' | 'still' | 'unknown' | 'video' | 'near'>('');
  const [dark, setDark] = useState(false);
  const [camError, setCamError] = useState('');
  const [scan, setScan] = useState({ seen: 0, total: 0, still: false });
  const engine = useProofEngine();
  const proof = proofOf(habit.name);
  const moving = needsMotion(habit.name);
  const look = useRef<Look>(freshLook());
  const looking = useRef<Promise<void> | null>(null);

  const stop = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; };
  const start = useCallback(async () => {
    stop();
    setCamError('');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      stream.current = s;
      tune(s); // keep exposure and focus adjusting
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
    return () => { off(); stop(); document.removeEventListener('visibilitychange', vis); release(); const l = look.current.last; l?.getContext('2d')!.clearRect(0, 0, l.width, l.height); look.current = freshLook(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Coaching before it starts: a dark room is the most common reason a real attempt fails, so say
  // so (and ask the camera for more exposure) while there's still time to turn a light on
  useEffect(() => {
    if (phase !== 'camera') { setDark(false); return; }
    let raised = false;
    const t = setInterval(() => {
      const v = video.current;
      if (!v || !stream.current || !v.videoWidth) return;
      const { mean } = light(v);
      if (mean < 55) { setDark(true); if (!raised) { raised = true; brighten(stream.current); } }
      else if (mean > 75) setDark(false);
    }, 700);
    return () => clearInterval(t);
  }, [phase, facing]);

  // While you line up the shot, it already looks (about 3 times a second), so tapping the shutter
  // usually answers at once. Nothing is kept: only whether the last few views showed the habit.
  useEffect(() => {
    if (phase !== 'camera' || !engine.ready || camError || count > 0) return;
    let on = true;
    look.current = freshLook();
    const wideToo = () => !!video.current && cropsAway(video.current);
    const loop = async () => {
      while (on) {
        const v = video.current;
        if (v && stream.current && v.videoWidth && phaseRef.current === 'camera') {
          const run = (async () => {
            const f = frame(v, 640), g = tinyGrey(f), l = look.current;
            if (l.prev) l.motion = Math.max(l.motion, moved(g, l.prev));
            l.prev = g;
            let r = await check(f, habit.name);
            if (!r.pass && wideToo()) { const r2 = await check(whole(f, 448), habit.name); if (r2.pass || (r2.near && !r.near)) r = r2; }
            if (!on || look.current !== l) { f.getContext('2d')!.clearRect(0, 0, f.width, f.height); return; }
            l.recent = [...l.recent, r.pass].slice(-WINDOW);
            l.near = l.near || r.near;
            l.last?.getContext('2d')!.clearRect(0, 0, l.last.width, l.last.height);
            l.last = f;
          })().catch(() => {});
          looking.current = run;
          await run;
          looking.current = null;
        }
        await new Promise(r => setTimeout(r, 300));
      }
    };
    void loop();
    return () => { on = false; };
  }, [phase, engine.ready, camError, count, facing]); // eslint-disable-line react-hooks/exhaustive-deps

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
    const grab = () => frame(v, 640); // brightened if dim
    // the photo AI looks at the centre square; if that misses, it also gets the whole view
    const wideToo = cropsAway(v);
    phaseRef.current = 'scanning'; // at once: the loop below reads it before the screen re-renders
    // what it already saw while you lined up the shot counts: often that's the answer already
    await looking.current;
    const seen = look.current;
    look.current = freshLook();
    let recent = seen.recent, passes = recent.filter(Boolean).length, prev = seen.prev, motion = seen.motion, n = recent.length, last = seen.last, near = seen.near;
    setScan({ seen: Math.min(passes, NEED), total: n, still: false });
    setPhase('scanning');
    // tapped before the photo check finished loading: it starts watching the moment it's ready
    await loadVision();
    if (phaseRef.current !== 'scanning') return;
    const t0 = Date.now(), limit = active ? WATCH_ACTIVE_MS : WATCH_MS;
    const already = passes >= NEED && (!active || motion >= MOTION_MIN);
    try {
      while (!already && Date.now() - t0 < limit) {
        if (phaseRef.current !== 'scanning' || !stream.current) return; // closed meanwhile
        const f = grab();
        const g = tinyGrey(f);
        if (prev) motion = Math.max(motion, moved(g, prev));
        prev = g;
        let r = await check(f, habit.name);
        if (!r.pass && wideToo) { const r2 = await check(whole(f, 448), habit.name); if (r2.pass || (r2.near && !r.near)) r = r2; }
        near = near || r.near;
        n++;
        recent = [...recent, r.pass].slice(-WINDOW);
        passes = recent.filter(Boolean).length;
        if (last) last.getContext('2d')!.clearRect(0, 0, last.width, last.height);
        last = f;
        setScan({ seen: Math.min(passes, NEED), total: n, still: active && passes >= NEED && motion < MOTION_MIN });
        if (passes >= NEED && (!active || motion >= MOTION_MIN)) break;
        await new Promise(r => setTimeout(r, 120));
      }
    } catch { stop(); setPhase('error'); play('error'); return; }
    let ok = passes >= NEED && (!active || motion >= MOTION_MIN);
    let why: typeof failWhy = !ok && passes >= NEED ? 'still' : '';
    // close but not quite, and moving if it should be: the second near-miss within 10 minutes passes
    if (!ok && !why && (near || passes > 0) && (!active || motion >= MOTION_MIN)) { if (nearMiss(habit.id)) ok = true; else why = 'near'; }
    if ((window as unknown as { __proofDebug?: boolean }).__proofDebug) console.log(`[proof] ${ok ? 'PASS' : 'FAIL'} after ${n} frames, ${Date.now() - t0}ms, motion ${motion.toFixed(1)}, near ${near}`);
    // freeze the last frame behind the result, then wipe everything (photos are never kept)
    if (last) { c.width = last.width; c.height = last.height; c.getContext('2d')!.drawImage(last, 0, 0); last.getContext('2d')!.clearRect(0, 0, last.width, last.height); }
    stop();
    setFailWhy(why);
    if (ok) {
      clearNearMiss(habit.id);
      setPhase('pass');
      play('habit');
      setTimeout(() => { onClose(); completeHabit(habit.id, { x: innerWidth / 2, y: innerHeight / 2 }, true); c.getContext('2d')!.clearRect(0, 0, c.width, c.height); }, 750);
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
    const active = moving, limit = active ? VIDEO_ACTIVE_MS : VIDEO_MS;
    phaseRef.current = 'recording';
    setPhase('recording');
    setLeft(Math.ceil(limit / 1000));
    try { await loadAction(); } catch { stop(); setPhase('error'); play('error'); return; }
    if (phaseRef.current !== 'recording') return;
    if (!canJudge(habit.name)) { fail('unknown'); return; }
    play('shutter'); haptic.medium();
    // The main look: the centre square, from the start. If the phone keeps up, two more: the whole
    // frame (the centre crop cuts off the head and feet of someone lying sideways), and a fresh
    // start a few seconds in. It passes if any of them is sure.
    const views: { clip: Clip; wide: boolean; from: number }[] = [{ clip: new Clip(), wide: false, from: 0 }];
    const wideUseful = cropsAway(v);
    type Shot = { i: number; sq: HTMLCanvasElement; wide: HTMLCanvasElement | null };
    const queue: Shot[] = [];
    let prev: Float32Array | null = null, motion = 0, done = false, passed = false, shots = 0, spent = 0, planned = false;
    const tiny = document.createElement('canvas'); tiny.width = tiny.height = 24;
    const tx = tiny.getContext('2d', { willReadFrequently: true })!;
    const grab = (): Shot => {
      const f = frame(v, 480); // brightened if dim
      const sq = square(f, SIZE);
      tx.drawImage(sq, 0, 0, 24, 24); const d = tx.getImageData(0, 0, 24, 24).data; const g = new Float32Array(576);
      for (let i = 0; i < 576; i++) g[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
      if (prev) { let s2 = 0; for (let i = 0; i < 576; i++) s2 += Math.abs(g[i] - prev[i]); motion = Math.max(motion, s2 / 576); }
      prev = g;
      return { i: shots++, sq, wide: wideUseful ? whole(f, SIZE) : null };
    };
    const t0 = Date.now();
    const timer = setInterval(() => {
      if (done || phaseRef.current !== 'recording' || !stream.current) { clearInterval(timer); return; }
      const el = Date.now() - t0;
      if (el >= limit) { clearInterval(timer); done = true; return; }
      setLeft(Math.ceil((limit - el) / 1000));
      queue.push(grab());
    }, 1000 / VIDEO_FPS);
    const sure = () => views.some(w => w.clip.frames >= VIDEO_MIN_FRAMES && judgeClip(w.clip.probs(), habit.name, w.clip.habitScores()).pass);
    try {
      // the model works through the frames in order while filming goes on
      while (!passed && (!done || queue.length)) {
        if (phaseRef.current !== 'recording' && phaseRef.current !== 'checking') { clearInterval(timer); return; } // closed
        const f = queue.shift();
        if (!f) { await new Promise(r => setTimeout(r, 40)); continue; }
        for (const w of views) if (f.i >= w.from) {
          const t1 = performance.now();
          await w.clip.add(w.wide && f.wide ? f.wide : f.sq);
          if (w === views[0] && f.i >= 1 && f.i <= 4) spent += performance.now() - t1; // the first frame warms up
        }
        // after a few frames: how many looks this phone can keep up with at 5 frames a second
        if (!planned && f.i >= 4) {
          planned = true;
          const room = Math.floor((1000 / VIDEO_FPS) * 0.85 / Math.max(spent / 4, 1)) - 1;
          if (room >= 1 && wideUseful) views.push({ clip: new Clip(), wide: true, from: f.i + 1 });
          if (room >= (wideUseful ? 2 : 1)) views.push({ clip: new Clip(), wide: false, from: LATE_FROM });
          if ((window as unknown as { __proofDebug?: boolean }).__proofDebug) console.log(`[video] ${(spent / 4).toFixed(0)} ms a frame, ${views.length} looks`);
        }
        if (sure() && (!active || motion >= MOTION_MIN)) passed = true;
        if (done && !passed && queue.length && phaseRef.current === 'recording') { phaseRef.current = 'checking'; setPhase('checking'); stop(); }
      }
    } catch { clearInterval(timer); stop(); setPhase('error'); play('error'); return; }
    clearInterval(timer); done = true;
    const results = views.filter(w => w.clip.frames >= VIDEO_MIN_FRAMES).map(w => judgeClip(w.clip.probs(), habit.name, w.clip.habitScores()));
    const anyPass = results.some(r => r.pass), anyNear = results.some(r => r.near);
    if ((window as unknown as { __proofDebug?: boolean }).__proofDebug) console.log(`[video] ${passed ? 'PASS' : 'FAIL'} ${shots} frames, motion ${motion.toFixed(1)}, ` + results.map(j => `score ${j.score.toFixed(2)} (${j.top.map(t => t.label + ' ' + t.p.toFixed(2)).join(', ')})`).join(' | '));
    stop();
    let why: typeof failWhy = anyPass && active && motion < MOTION_MIN ? 'still' : 'video';
    // close but not quite, and moving if it should be: the second near-miss within 10 minutes passes
    if (!passed && why === 'video' && anyNear && (!active || motion >= MOTION_MIN)) { if (nearMiss(habit.id)) passed = true; else why = 'near'; }
    if (passed) {
      clearNearMiss(habit.id);
      setPhase('pass'); play('habit');
      setTimeout(() => { onClose(); completeHabit(habit.id, { x: innerWidth / 2, y: innerHeight / 2 }, true); }, 750);
    } else fail(why);
  }

  // the shutter works at once: only a first-time download (or a failed load) holds it back
  const downloading = !engine.ready && engine.progress > 0 && engine.progress < 1;
  const ready = !downloading && !engine.error;
  const status = camError || (engine.error ? (navigator.onLine === false ? 'The photo check needs internet once to download. Connect and try again.' : 'Couldn’t load the photo check. Close and try again.')
    : downloading ? `Getting the photo check ready (one-time download)… ${Math.round(engine.progress * 100)}%`
    : proof.timer ? 'Prop your phone up and film yourself doing it, or take a photo.' : 'Take a photo of you doing it, or a short video.');
  // while getting ready: a dark room first, then where to stand during the video countdown
  const coach = dark ? 'It’s dark here. Turn a light on or face a window.' : count > 0 ? (moving ? 'Step back so all of you is in view' : 'Get your hands and it in view') : '';
  const statusShown = camError || engine.error ? status : coach || status; // the coaching beats the download progress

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
        <p className={'cam-status' + (dark ? ' warn' : '')}>{statusShown}</p>
        <div className="cam-controls">
          <button type="button" className="cam-side" onClick={() => { play('toggle'); setFacing(f => f === 'user' ? 'environment' : 'user'); }} aria-label="Switch camera"><CameraRotate size={26} weight="bold" /></button>
          <button type="button" className="cam-shutter" disabled={!ready || !!camError || count > 0} onClick={snap} aria-label="Take photo"><i /></button>
          <button type="button" className="cam-side" disabled={!!camError || count > 0} onClick={startVideo} aria-label="Film a video"><VideoCamera size={26} weight="bold" /><small>Video</small></button>
        </div>
      </>}

      {(phase === 'fail' || phase === 'error') && (
        <div className="cam-result">
          <b>{phase === 'error' ? 'The check didn’t load' : failWhy === 'near' ? 'So close' : failWhy === 'still' ? 'Keep moving' : failWhy === 'unknown' ? 'Video can’t check this one' : `Couldn’t see ${habit.name} clearly`}</b>
          <small>{phase === 'error' ? 'Check your internet once, then try again.'
            : failWhy === 'near' ? 'Almost had it. One more go in the next 10 minutes counts.'
            : failWhy === 'still' ? 'It needs to see you doing it live, not a photo or a screen.'
            : failWhy === 'unknown' ? 'Take a photo of you doing it instead.'
            : failWhy === 'video' ? (moving ? 'Lean the phone about 2 m away, sideways if you can, so all of you is in view, with the lights on.' : 'Film it with your hands in view and good light, or take a photo.')
            : proof.timer ? 'Prop the phone up so your whole body is in view and try a video.' : 'Try again with it clearly in the frame and good light.'}</small>
          <button type="button" className="btn block" onClick={() => { play('tap'); setFailWhy(''); setPhase('camera'); }}><ArrowClockwise size={20} weight="bold" /> Retake</button>
        </div>
      )}

    </motion.div>
  );
}
