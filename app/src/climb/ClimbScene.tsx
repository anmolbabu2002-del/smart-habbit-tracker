// The climb as one picture that can climb: used full screen in Climb, small on Today after a tick, and
// for the evening camp. The layers here never re-render while Noto moves; the engine slides them.
import { forwardRef, memo, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { WORLDS, campLevel, gearAt, partAt, FRIENDS, type Today } from '../lib/climb';
import { REST } from '../lib/noto/face';
import { NotoArt } from '../components/NotoArt';
import { HabitIcon } from '../components/HabitIcon';
import type { Habit } from '../lib/types';
import { LOOKS } from './look';
import { routeOf } from './route';
import { cloudArt, farArt } from './far';
import { Climber, type Pose } from './engine';

const POSES: Record<Pose, Partial<typeof REST>> = {
  stand: { gazeY: -0.5, gazeX: 0.25 }, hop: { armL: 150, armR: 150, eyeOpen: 0, eyeHappy: 1 }, pull: { armL: 150, armR: 150, eyeOpen: 0, eyeHappy: 2 },
  calm: { eyeOpen: 0, eyeHappy: -0.7, armL: 30, armR: 30 }, run: { armL: 75, armR: 75, gazeY: -0.6 }, rest: { eyeOpen: 0, eyeHappy: 1 }
};
export type SceneRef = { climb: (parts: number, onPart?: (left: number) => void) => Promise<void>; evening: () => Promise<void>; night: () => void; hurry: () => void; home: () => void; drag: (dy: number) => void; fling: () => void; away: () => boolean; busy: () => boolean };
type Props = { t: Today; past: { day: string; done: number; of: number }[]; from: number; aim?: number; last?: string; onReady?: () => void; className?: string };

export const ClimbScene = memo(forwardRef<SceneRef, Props>(function ClimbScene({ t, past, from, aim, last, onReady, className = '' }, ref) {
  const w = WORLDS[t.world], look = LOOKS[w.id], box = useRef<HTMLDivElement>(null), eng = useRef<Climber | null>(null), [ready, setReady] = useState(false);
  const key = `${t.day}|${t.of}|${w.id}|${past.length}`;
  const route = useMemo(() => routeOf(t, past, ['stones', 'ladder', 'bridge', 'rope', 'trail']), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const kit = gearAt(t.start), pals = (n: number) => FRIENDS.filter(f => n >= f.at).length;
  const start = useRef(from); // where Noto stands when the picture is made
  if (!eng.current) start.current = from;
  // the icons of what got Noto here, one on each ledge (the one just ticked is the last)
  const icons = useMemo(() => {
    const out: { h: Habit; i: number }[] = [], done = t.habits.filter(h => h.history.includes(t.day)).sort((a, b) => +(a.id === last) - +(b.id === last));
    done.forEach((h, k) => { const p = partAt(k + 1, t.of); if (p && p < route.of) out.push({ h, i: route.base + p }); }); return out;
  }, [t, last, route]);

  useLayoutEffect(() => {
    let off = false; setReady(false); const el = box.current!, q = (n: string) => el.querySelector<HTMLElement>('[data-l="' + n + '"]')!;
    void Promise.resolve().then(() => {
      if (off || !el.clientWidth) return;
      const camps = route.nodes.filter(n => n.camp && n.lit !== false);
      const campAt = (n: typeof camps[0]): [number, number] => {
        if (n.day > t.day) return [0, 0]; // tomorrow's camp is only a lantern
        if (n.day === t.day) return start.current >= route.of && t.of && t.done >= t.of ? [campLevel(t.camps + 1), pals(t.camps + 1)] : [0, 0]; // it is set up tonight
        const back = camps.length - 1 - camps.indexOf(n) - camps.filter(c => c.day >= t.day && c.day !== 'start').length, had = t.camps - back;
        return n.lit ? [campLevel(had), pals(had)] : [0, 0];
      };
      eng.current = new Climber({ box: el, inner: q('inner'), far: q('far'), clouds: q('clouds'), world: q('world'), props: q('props'), chips: q('chips'), lights: q('lights'), hero: q('hero'), body: q('body') }, { look, route, campAt, from: start.current, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, aim });
      if (start.current >= route.of && t.of && t.done >= t.of) eng.current.night();
      setReady(true); onReady?.();
    });
    const ro = new ResizeObserver(() => eng.current?.fit()); ro.observe(el);
    return () => { off = true; ro.disconnect(); eng.current?.destroy(); eng.current = null; delete el.dataset.eve; delete el.dataset.still; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { start.current = partAt(t.done, t.of); }, [t.done, t.of]);

  useImperativeHandle(ref, () => ({
    climb: async (n, f) => { await eng.current?.climb(n, f); },
    evening: async () => { await eng.current?.evening(campLevel(t.camps + 1), pals(t.camps + 1), [0, pals(t.camps)]); },
    night: () => eng.current?.night(), hurry: () => eng.current?.hurry(), home: () => eng.current?.home(), drag: d => eng.current?.drag(d), fling: () => eng.current?.fling(), away: () => !!eng.current?.away, busy: () => !!eng.current?.busy
  }), [t]); // eslint-disable-line react-hooks/exhaustive-deps

  const notos = useMemo(() => (Object.keys(POSES) as Pose[]).map(p => <span key={p} data-p={p} className={p === 'stand' ? 'on' : ''}><NotoArt f={{ ...REST, blush: 0, ...POSES[p] }} size={78} kit={kit} /></span>), [kit]);
  const G = (c: string[], a = '180deg') => `linear-gradient(${a},${c.join(',')})`;
  return <div ref={box} className={`cl w-${w.id} ${ready ? 'ready' : ''} ${className}`} style={{ background: G(look.sky), ['--mist' as string]: look.sky[0] }} aria-hidden>
    <div data-l="inner" className="cl-in">
      <div className="cl-dusk" style={{ background: G(look.dusk) }} />
      {w.id === 'aurora' && <div className="cl-aurora"><i /><i /></div>}
      <div data-l="far" className="cl-l" dangerouslySetInnerHTML={{ __html: useMemo(() => farArt(w.id, look), [w.id, look]) }} />
      <div data-l="clouds" className="cl-l" dangerouslySetInnerHTML={{ __html: useMemo(() => cloudArt(w.id, look), [w.id, look]) }} />
      <div className="cl-far-dusk" />
      <div data-l="world" className="cl-l cl-world" />
      <div data-l="props" className="cl-l cl-props" />
      <div data-l="chips" className="cl-l">{icons.map(({ h, i }) => { const n = route.nodes[i], s = n.x < 195 ? -1 : 1; return <span key={h.id} className={'cl-chip' + (i - route.base > (eng.current ? eng.current.at - route.base : start.current) ? ' soon' : '')} data-part={i - route.base} style={{ left: n.x - s * n.w * 0.35, top: n.y + 9 }}><HabitIcon icon={h.icon} color={h.color} size={19} /></span>; })}</div>
      <div className="cl-shade" />
      <div data-l="lights" className="cl-l cl-lights" />
      <div className="cl-l cl-heroes">
        <div data-l="hero" className="cl-hero"><i className="cl-foot" /><div data-l="body" className="cl-body">{notos}</div></div>
      </div>
    </div>
    <div className="cl-mist" />
  </div>;
}));
