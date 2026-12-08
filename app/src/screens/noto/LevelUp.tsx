// Level me up: pick who you're becoming, get a deck of habits with the exact reason for each one.
// Flick a card right to add it, left to pass.
import { useCallback, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform } from 'motion/react';
import { Clock, Plus, ShootingStar, Sparkle, X } from '@phosphor-icons/react';
import { LevelScene } from './scenes';
import { Dots, Field, Frame, Says, keep, me, orElse, rise, type Power } from './shared';
import { useNotoBrain } from '../../components/NotoLive';
import { HABIT_ICONS, HabitIcon, colorFor, iconFor } from '../../components/HabitIcon';
import { ideasFor, type Idea } from '../../lib/noto/ask';
import { AREAS, ideasFrom } from '../../lib/noto/ideas';
import { saveHabit } from '../../lib/actions';
import { getState } from '../../lib/store';
import { burst } from '../../lib/celebrate';
import { haptic } from '../../lib/native';
import { play } from '../../lib/sound';
import type { Color } from '../../lib/types';

const minutesOf = (t: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t); return m ? +m[1] * 60 + +m[2] : null; };
const clock = (min: number) => `${Math.floor(min / 60) % 12 || 12}:${String(min % 60).padStart(2, '0')} ${min < 720 ? 'AM' : 'PM'}`;
const pictureOf = (i: Idea) => (i.icon && HABIT_ICONS.includes(i.icon) ? i.icon : iconFor(i.name));
const have = () => getState().habits.map(h => h.name);

export function LevelUp({ exit }: Power) {
  const brain = useNotoBrain();
  const [areas, setAreas] = useState<string[]>([]);
  const [wish, setWish] = useState('');
  const [deck, setDeck] = useState<Idea[] | null>(null);
  const [at, setAt] = useState(0);
  const [added, setAdded] = useState<Idea[]>([]);
  const [wait, setWait] = useState(false), [sorry, setSorry] = useState(false);
  const back = useCallback(() => { if (deck || wait) { setDeck(null); setWait(false); } else exit(); }, [deck, wait, exit]);

  // tapped areas come straight from the phone; their own words (or "more") go to the AI
  const show = async (ask: boolean) => {
    setSorry(false);
    if (!ask) { play('add'); setAt(0); setAdded([]); setDeck(ideasFrom(areas, have())); return; }
    setWait(true); brain.feel('thinking');
    const r = await orElse(ideasFor({ ...me(), areas: AREAS.filter(a => areas.includes(a.id)).map(a => a.label), wish }), 15000);
    setWait(false); brain.feel('happy');
    const mine = have().map(x => x.toLowerCase()), got = r?.habits.filter(h => !mine.includes(h.name.toLowerCase())) || [];
    if (r) keep(r.remember);
    const list = got.length ? got : areas.length && !deck ? ideasFrom(areas, have()) : [];
    if (!list.length) { setSorry(true); return; }
    play('add'); setAt(0); setAdded([]); setDeck(list);
  };
  const choose = (yes: boolean) => {
    const c = deck?.[at];
    if (!c) return;
    if (yes) {
      const icon = pictureOf(c);
      if (!saveHabit({ name: c.name, icon, color: colorFor(icon), at: minutesOf(c.time) })) return;
      play('add'); haptic.success(); burst({ x: innerWidth / 2, y: innerHeight * 0.4, count: 26 });
      setAdded(a => [...a, c]);
    } else play('whoosh');
    setAt(n => n + 1);
  };

  const card = deck?.[at];
  return (
    <Frame tone="level" scene={<LevelScene />} back={back} className={deck ? 'dim' : ''}>
      <AnimatePresence mode="wait">
        {wait ? <motion.div key="wait" className="nx-step mid" {...rise()} exit={{ opacity: 0 }}><Dots text="Finding your habits" /></motion.div>
          : !deck ? (
            <motion.div key="areas" className="nx-step low" {...rise()} exit={{ opacity: 0 }}>
              <Says brain={brain} text="Who are you becoming?" feel="excited" move="jump" />
              <div className="nx-panel">
                <div className="nx-areas">
                  {AREAS.map(a => <button key={a.id} type="button" className={'nx-area' + (areas.includes(a.id) ? ' on' : '')} aria-pressed={areas.includes(a.id)} onClick={() => { play('pop'); setAreas(x => (x.includes(a.id) ? x.filter(y => y !== a.id) : [...x, a.id].slice(-3))); }}><HabitIcon icon={a.icon} color={colorFor(a.icon)} size={32} /><span>{a.label}</span></button>)}
                </div>
                <Field value={wish} onChange={setWish} placeholder="Or say it in your own words" label="Who you want to become" />
              </div>
              {sorry && <p className="nx-sorry">I can’t reach my brain right now. Pick one above and I’ll use what I know.</p>}
              <button type="button" className="nx-go" disabled={!areas.length && !wish.trim()} onClick={() => void show(!!wish.trim())}><Sparkle size={20} weight="fill" /> Show me</button>
            </motion.div>
          ) : card ? (
            <motion.div key="deck" className="nx-step deck" {...rise()} exit={{ opacity: 0 }}>
              <div className="nx-steps">{deck.map((_, i) => <i key={i} className={i <= at ? 'on' : ''} />)}</div>
              <div className="nx-deck">
                {deck.slice(at + 1, at + 3).reverse().map((d, i, l) => <div key={d.name} className="nx-card under" style={{ transform: `translateY(${(l.length - i) * 12}px) scale(${1 - (l.length - i) * 0.05})` }} />)}
                <AnimatePresence initial={false}><HabitCard key={card.name} idea={card} onPick={choose} /></AnimatePresence>
              </div>
              <div className="nx-deck-btns">
                <button type="button" className="nx-round no" onClick={() => choose(false)} aria-label={`Skip ${card.name}`}><X size={28} weight="bold" /></button>
                <button type="button" className="nx-go add" onClick={() => choose(true)}><Plus size={22} weight="bold" /> Add</button>
              </div>
            </motion.div>
          ) : (
            <motion.div key="end" className="nx-step mid" {...rise()}>
              <Says brain={brain} size={140} text={added.length ? `${added.length} new ${added.length === 1 ? 'habit' : 'habits'}. Look at you.` : 'Picky. I respect it.'} feel={added.length ? 'starstruck' : 'smug'} move={added.length ? 'dance' : 'shrug'} />
              {added.length > 0 && <div className="nx-added">{added.map(d => <span key={d.name}><HabitIcon icon={pictureOf(d)} color={colorFor(pictureOf(d))} size={26} /> {d.name}</span>)}</div>}
              {sorry && <p className="nx-sorry">I can’t reach my brain right now. Try again in a minute.</p>}
              <button type="button" className="nx-go" onClick={() => { play('tap'); exit(); }}>Done</button>
              <button type="button" className="nx-link" onClick={() => void show(true)}><ShootingStar size={16} weight="fill" /> Surprise me with more</button>
            </motion.div>
          )}
      </AnimatePresence>
    </Frame>
  );
}

function HabitCard({ idea, onPick }: { idea: Idea; onPick: (yes: boolean) => void }) {
  const x = useMotionValue(0), rotate = useTransform(x, [-200, 200], [-14, 14]), yes = useTransform(x, [20, 110], [0, 1]), no = useTransform(x, [-110, -20], [1, 0]);
  const icon = pictureOf(idea), color: Color = colorFor(icon), at = minutesOf(idea.time);
  return (
    <motion.div className="nx-card" style={{ x, rotate, ['--c' as string]: `var(--${color})`, ['--e' as string]: `var(--${color}-edge)` }} drag="x" dragSnapToOrigin dragElastic={0.9} dragConstraints={{ left: 0, right: 0 }}
      onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 100 || Math.abs(i.velocity.x) > 550) onPick(i.offset.x > 0); }}
      initial={{ scale: 0.92, opacity: 0.4, y: 14 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ opacity: 0, y: -60, scale: 0.9, transition: { duration: 0.2 } }}>
      <motion.b className="nx-stamp yes" style={{ opacity: yes }}>Add</motion.b><motion.b className="nx-stamp no" style={{ opacity: no }}>Skip</motion.b>
      <div className="nx-card-art"><i /><HabitIcon icon={icon} color={color} size={128} /></div>
      <div className="nx-card-text">
        <h2>{idea.name}</h2>
        <p>{idea.why}</p>
        <div className="nx-tags">{at != null && <span><Clock size={14} weight="bold" /> {clock(at)}</span>}{idea.tiny && <span>Bad day: {idea.tiny.charAt(0).toLowerCase() + idea.tiny.slice(1)}</span>}</div>
      </div>
    </motion.div>
  );
}
