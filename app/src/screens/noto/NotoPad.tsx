// Noto, opened: a living flip-pad. Swipe up and a page turns over the rings, like the notebook Noto
// is; every page is its own world with one power. Noto stands on whichever page is up.
import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type MotionValue, type PanInfo } from 'motion/react';
import { ArrowLeft, CaretDoubleUp, ChatCircleDots, FlowerLotus, GearSix, Lightning, LockSimple, MagnifyingGlass, RocketLaunch, type Icon } from '@phosphor-icons/react';
import { NotoCaption, NotoLive, useNotoBrain } from '../../components/NotoLive';
import { NotoSettings } from '../../components/NotoSettings';
import { NotoTalk } from '../more/NotoTalk';
import { CalmScene, LevelScene, LockScene, MoveScene, RateScene } from './scenes';
import { LockIn } from './LockIn';
import { RateMe } from './RateMe';
import { LevelUp } from './LevelUp';
import { MoveMe } from './MoveMe';
import { CalmMe } from './CalmMe';
import type { Power } from './shared';
import type { ExpressionId, Gesture } from '../../lib/noto/face';
import { REACT, pick } from '../../lib/noto/reactions';
import { notoDay } from '../../lib/noto/day';
import { nowDate } from '../../lib/dates';
import { onBack as onBackKey } from '../../lib/back';
import { haptic } from '../../lib/native';
import { play } from '../../lib/sound';
import '../../styles/noto.css';

type Id = 'lock' | 'rate' | 'level' | 'move' | 'calm';
const PAGES: { id: Id; title: string; go: string; say: string; feel: ExpressionId; move: Gesture; icon: Icon; Scene: ComponentType; Do: ComponentType<Power> }[] = [
  { id: 'lock', title: 'Lock me in', go: 'Focus now', say: 'Tell me what. I’ll hold the door.', feel: 'determined', move: 'flex', icon: LockSimple, Scene: LockScene, Do: LockIn },
  { id: 'rate', title: 'Rate me', go: 'Judge my habits', say: 'I’ll be honest. Promise.', feel: 'smug', move: 'nod', icon: MagnifyingGlass, Scene: RateScene, Do: RateMe },
  { id: 'level', title: 'Level me up', go: 'Find my habits', say: 'Who do you want to be?', feel: 'excited', move: 'jump', icon: RocketLaunch, Scene: LevelScene, Do: LevelUp },
  { id: 'move', title: 'Move me', go: 'Wake me up', say: 'Want to see your future?', feel: 'starstruck', move: 'bounce', icon: Lightning, Scene: MoveScene, Do: MoveMe },
  { id: 'calm', title: 'Calm me', go: 'Quiet my mind', say: 'Come sit with me a minute.', feel: 'love', move: 'none', icon: FlowerLotus, Scene: CalmScene, Do: CalmMe }
];
const LAST = PAGES.length - 1, clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
/** Opens at the page that fits the hour */
const startPage = () => { const d = nowDate(), h = d.getHours(); return h >= 22 || h < 5 ? 4 : d.getDay() === 0 && h >= 17 ? 1 : h >= 13 && h < 17 ? 3 : 0; };

/** One leaf: turns up and over the rings as `pos` goes past it */
function Leaf({ n, pos, near, children }: { n: number; pos: MotionValue<number>; near: boolean; children: React.ReactNode }) {
  const rotateX = useTransform(pos, p => clamp(p - n, 0, 1) * 176);
  const visibility = useTransform(pos, p => (p - n > 0.97 || n - p > 1.02 ? 'hidden' as const : 'visible' as const));
  const shade = useTransform(pos, p => clamp(n - p, 0, 1) * 0.6), shine = useTransform(pos, p => { const k = clamp(p - n, 0, 1); return k > 0 && k < 1 ? 0.35 * Math.sin(k * Math.PI) : 0; });
  return (
    <motion.section className={'np-leaf ' + PAGES[n].id} style={{ rotateX, visibility, zIndex: 10 - n, transformPerspective: 1500 }} aria-label={PAGES[n].title}>
      <div className="np-front">{near && children}<motion.i className="np-shade" style={{ opacity: shade }} /><motion.i className="np-shine" style={{ opacity: shine }} /></div>
      <div className="np-backside" />
    </motion.section>
  );
}

export function NotoPad({ onBack }: { onBack: () => void }) {
  const brain = useNotoBrain();
  const [i, setI] = useState(startPage);
  const pos = useMotionValue(i), from = useRef(0), skip = useRef(false);
  const [open, setOpen] = useState<Id | null>(null);
  const [talk, setTalk] = useState(false), [info, setInfo] = useState(false);
  const [hint, setHint] = useState(() => localStorage.getItem('notoFlipped') !== '1');
  const [day] = useState(() => notoDay());
  const page = PAGES[i], away = !!open || talk;

  useEffect(() => onBackKey(() => { onBack(); return true; }), [onBack]);
  useEffect(() => () => brain.hush(), [brain]);
  useEffect(() => { // Noto says what this page is for
    if (away) { brain.hush(); return; }
    const t = setTimeout(() => void brain.say({ text: page.say, feel: page.feel, gesture: page.move }), 500);
    return () => clearTimeout(t);
  }, [page, away, brain]);

  const go = (n: number) => {
    const to = clamp(n, 0, LAST);
    if (to !== i) { play('whoosh'); haptic.tap(); if (hint) { setHint(false); localStorage.setItem('notoFlipped', '1'); } }
    setI(to);
    animate(pos, to, matchMedia('(prefers-reduced-motion: reduce)').matches ? { duration: 0 } : { type: 'spring', stiffness: 150, damping: 24 });
  };
  const pan = {
    // on Noto itself, sideways is stroking; only a clear up or down turns the page
    onPanStart: (e: PointerEvent, p: PanInfo) => { const el = e.target as Element; skip.current = !!el.closest?.('.np-tabs') || (!!el.closest?.('.noto-live') && Math.abs(p.offset.y) < Math.abs(p.offset.x) * 2); pos.stop(); from.current = pos.get(); },
    onPan: (_: PointerEvent, p: PanInfo) => { if (!skip.current) pos.set(clamp(from.current - p.offset.y / (innerHeight * 0.6), 0, LAST)); },
    onPanEnd: (_: PointerEvent, p: PanInfo) => {
      if (skip.current) return;
      const at = pos.get(), v = -p.velocity.y;
      const by = at - from.current; // a fifth of the way counts
      go(v > 300 ? Math.ceil(at) : v < -300 ? Math.floor(at) : by > 0.2 ? Math.ceil(at) : by < -0.2 ? Math.floor(at) : Math.round(at));
    }
  };
  const exit = useCallback(() => setOpen(null), []);
  const enter = () => { play('evolve'); haptic.medium(); brain.gesture('jump'); setOpen(page.id); };
  const Do = PAGES.find(p => p.id === open)?.Do;

  return (
    <motion.div className="np" initial={{ opacity: 0, y: 60, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 60 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
      <motion.div className="np-pad" {...pan} inert={away}
        tabIndex={0} aria-roledescription="flip pad" onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'PageDown') go(i + 1); if (e.key === 'ArrowDown' || e.key === 'PageUp') go(i - 1); }}>
        {PAGES.map((p, n) => (
          <Leaf key={p.id} n={n} pos={pos} near={Math.abs(n - i) < 2}>
            <p.Scene />
            <h1>{p.title}</h1>
            <button type="button" className="np-go" tabIndex={n === i ? 0 : -1} onClick={enter}><p.icon size={22} weight="fill" /> {p.go}</button>
          </Leaf>
        ))}
        <div className="np-rings" aria-hidden="true">{Array.from({ length: 9 }, (_, k) => <i key={k} />)}</div>
        <div className="np-noto">
          <NotoCaption brain={brain} />
          <NotoLive brain={brain} size={150} wear={day.wear} onReact={w => { const l = REACT[w]; if (l) void brain.say(pick(l)); }} />
        </div>
        <nav className="np-tabs" aria-label="Pages">{PAGES.map((p, n) => <button key={p.id} type="button" className={p.id + (n === i ? ' on' : '')} aria-label={p.title} aria-current={n === i} onClick={() => go(n)}><p.icon size={19} weight="fill" /></button>)}</nav>
        <div className="np-bar">
          <button type="button" onClick={() => { play('tap'); onBack(); }} aria-label="Back"><ArrowLeft size={24} weight="bold" /></button>
          <span />
          <button type="button" onClick={() => { play('tap'); setTalk(true); }} aria-label="Talk to Noto"><ChatCircleDots size={24} weight="fill" /></button>
          <button type="button" onClick={() => { play('tap'); setInfo(true); }} aria-label="Noto settings"><GearSix size={24} weight="fill" /></button>
        </div>
        {hint && i < LAST && <div className="np-hint" aria-hidden="true"><CaretDoubleUp size={20} weight="bold" /></div>}
      </motion.div>
      <AnimatePresence>{Do && <Do key={open} exit={exit} leave={onBack} />}</AnimatePresence>
      <AnimatePresence>{talk && <NotoTalk key="talk" onBack={() => setTalk(false)} />}</AnimatePresence>
      <NotoSettings open={info} onClose={() => setInfo(false)} brain={brain} />
    </motion.div>
  );
}
