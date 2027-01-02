// Noto on Today's card: sits there in the mood of the moment, talks with his lips when the bubble speaks (NotoSays), and now and
// then does one small thing (lib/noto/feel.ts). He's only drawn while something moves, so at rest he costs the phone nothing.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { NotoArt } from './NotoArt';
import { stillMotion } from './NotoActor';
import { REST, VISEMES, visemeAt, type Face, type Fx } from '../lib/noto/face';
import { FEELS, RARE, STARTS, type Feel, type Move } from '../lib/noto/feel';
import { round } from '../lib/noto/turn';
import type { Pace } from '../lib/noto/pace';
import { hop } from '../lib/noto/act';

/** What the bubble asks of him: say this now, or stop */
export type Voice = { say: (p: Pace) => void; hush: () => void };
const ART = 80, LIP = 60;                                    // ms the lips wait for the word to show
const MOUTH = ['mouthOpen', 'mouthWide', 'mouthRound', 'teeth', 'tongue'], QUICK = ['tilt', 'lift', 'squash', 'wink', 'eyeOpen'];
type Full = Face & { wink: number };
const base: Full = { ...REST, blush: 0, wink: 0 };
const poseOf = (feel: Feel): Full => ({ ...base, ...FEELS[feel].sit });

export function NotoSeat({ feel, voice }: { feel: Feel; voice: RefObject<Voice | null> }) {
  const [f, draw] = useState<Full>(() => poseOf(feel)), [fx, show] = useState<{ fx: Fx[]; t: number } | null>(null), box = useRef<HTMLSpanElement>(null), mood = useRef(feel), wake = useRef<() => void>(() => {});
  useEffect(() => { mood.current = feel; wake.current(); }, [feel]);

  useEffect(() => {
    if (stillMotion()) { wake.current = () => draw(poseOf(mood.current)); wake.current(); return; }
    let raf = 0, nap = 0, prev = 0, shown = 0, slow = 0, last: Move | undefined, said: { p: Pace; from: number } | null = null, act: { m: Move; from: number } | null = null, blink = -1, felt = mood.current;
    const now: Full = poseOf(felt);
    const go = () => { if (!raf) { prev = 0; raf = requestAnimationFrame(step); } };
    const doze = (ms: number, first = false) => { clearTimeout(nap); nap = window.setTimeout(() => life(first), ms); };
    let odd = 4 + Math.floor(Math.random() * 6); // small things until a rare one
    let quiet = 0; // blinks until the next small thing
    /** At rest: a blink every few seconds, and after two or three of them one small thing */
    const life = (first: boolean) => {
      const r = box.current?.getBoundingClientRect(), away = !r || r.bottom < 0 || document.hidden || !!document.querySelector('.party, .peek, .page, .sheet-wrap, .hero[data-away], .hero[data-say="wait"]');
      if (!away && !said && !act) {
        const list = FEELS[mood.current].now, t = performance.now();
        if (first || quiet-- > 0 || !list.length) { if (first) quiet = 1; blink = t; }
        else { const rare = RARE[mood.current], o = rare && odd-- <= 0 ? rare : list.filter(x => x !== last); if (o === rare) odd = 8 + Math.floor(Math.random() * 8); const pick = o[Math.floor(Math.random() * o.length)] || list[0]; last = pick; act = { m: pick, from: t }; quiet = 1 + Math.floor(Math.random() * 2); }
        go();
      }
      doze(2600 + Math.random() * 2000);
    };
    const step = (t: number) => {
      raf = requestAnimationFrame(step);
      const dt = prev ? Math.min(60, t - prev) : 16; if (prev) slow += ((t - prev > 26 ? 1 : 0) - slow) * 0.12; prev = t;
      const feels = FEELS[mood.current], want: Full = { ...base, ...feels.sit }; let moving = false, lips = false;
      if (felt !== mood.current) { felt = mood.current; if (felt === 'cheer') act = { m: { ms: 900, f: s => ({ lift: hop(s, 0, 12, 0.44) + hop(s, 0.46, 7, 0.36) }) }, from: t }; else if (act && !said) act = null; }
      if (said) {
        const s = t - said.from, { p } = said;
        if (s > p.end + 260) said = null;
        else {
          moving = true;
          if (s > p.a[0] - 120) Object.assign(want, feels.talk);
          if (s >= p.a[0] + LIP && s < p.end + LIP) { lips = true; Object.assign(want, VISEMES[visemeAt(p.track, s - LIP)]); want.tongue = want.mouthOpen > 0.3 ? 0.5 : 0; if (want.eyeOpen < 0.2) want.eyeOpen = 1; }
          // a small nod on each of the title's words; brows up for a "!", a tilted head for a "?"
          const b = p.beats.find(x => s >= x && s < x + 170); if (b != null) want.squash += 0.045 * Math.sin(((s - b) / 170) * Math.PI);
          if (p.cry >= 0 && s > p.cry && s < p.cry + 620) { want.browY = 0.9; want.mouthSmile = Math.max(want.mouthSmile, 0.9); want.lift += hop((s - p.cry) / 1000, 0, 4, 0.3); }
          if (p.ask >= 0 && s > p.ask - 250 && s < p.ask + 800) { want.tilt += 7; want.browAsym = 0.9; }
        }
      }
      if (act) { const s = t - act.from; if (s > act.m.ms) act = null; else if (s >= 0) { moving = true; const g = act.m.f(s / 1000); for (const k in g) { if (lips && MOUTH.includes(k)) continue; (want as Record<string, number>)[k] = (g as Record<string, number>)[k]; } } else moving = true; }
      if (blink >= 0) { const s = t - blink; if (s > 150) blink = -1; else { moving = true; want.eyeOpen = Math.min(want.eyeOpen, 0); if (now.eyeOpen > 0.5) want.eyeHappy = 0.15; } }
      let far = 0;
      for (const k in want) { const K = k as keyof Full, tau = MOUTH.includes(k) ? (lips ? 26 : 70) : k === 'lift' ? 14 : k === 'spin' ? 60 : QUICK.includes(k) ? 42 : 95, d = want[K] - now[K]; now[K] += d * (1 - Math.exp(-dt / tau)); far = Math.max(far, Math.abs(d) / (/^arm|tilt|lift/.test(k) ? 40 : 1)); }
      const end = !moving && far < 0.012; if (end) Object.assign(now, want);
      if (end || t - shown > 1000 / (slow > 0.35 ? 20 : 40) - 4) { shown = t; draw({ ...now }); show(act?.m.fx ? { fx: act.m.fx, t: (t - act.from) / 1000 } : null); }
      if (end) { cancelAnimationFrame(raf); raf = 0; }
    };
    wake.current = go;
    const me: Voice = {
      say: p => { const t = performance.now(), list = STARTS[mood.current], start = list?.[round(list.length)]; said = { p, from: t }; act = start ? { m: start, from: t + Math.max(0, p.a[0] - 250) } : null; blink = -1; clearTimeout(nap); doze(p.end + 3200, true); go(); },
      hush: () => { if (said) { said = null; act = null; go(); } }
    };
    voice.current = me;
    doze(5200, true); // (not talking? he still lives)
    return () => { cancelAnimationFrame(raf); clearTimeout(nap); if (voice.current === me) voice.current = null; wake.current = () => {}; };
  }, [voice]);

  return <span ref={box} className="noto-sit" aria-hidden="true"><NotoArt f={f} wink={f.wink} fx={fx?.fx} t={fx?.t} size={ART} /></span>;
}
