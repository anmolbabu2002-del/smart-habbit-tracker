// Level me up: Noto interviews you, then designs habits for exactly you. Flick right to add, left
// to refuse; say why, and it designs a better one.
import { useCallback, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform } from 'motion/react';
import { Clock, Plus, X } from '@phosphor-icons/react';
import { LevelScene } from './scenes';
import { Frame, rise, type Power } from './shared';
import { Convo, useLive } from './live';
import { useNotoBrain } from '../../components/NotoLive';
import { HABIT_ICONS, HabitIcon, colorFor, iconFor } from '../../components/HabitIcon';
import type { Idea } from '../../lib/noto/ask';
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
  const brain = useNotoBrain(), live = useLive('habits', brain);
  const [deck, setDeck] = useState<Idea[]>([]), [added, setAdded] = useState<Idea[]>([]), [no, setNo] = useState<Idea | null>(null);
  const back = useCallback(() => { if (no) setNo(null); else if (deck.length) setDeck([]); else exit(); }, [deck.length, no, exit]);
  const send = async (text: string) => {
    const r = await live.send(text), mine = [...have(), ...deck.map(d => d.name)].map(x => x.toLowerCase());
    const got = r?.cards?.filter(c => !mine.includes(c.name.toLowerCase())) || [];
    if (got.length) { play('add'); setDeck(d => [...got, ...d]); }
  };
  const card = deck[0];
  const choose = (yes: boolean) => {
    if (!card) return;
    if (yes) {
      const icon = pictureOf(card);
      if (!saveHabit({ name: card.name, icon, color: colorFor(icon), at: minutesOf(card.time) })) return;
      play('add'); haptic.success(); burst({ x: innerWidth / 2, y: innerHeight * 0.35, count: 26 });
      setAdded(a => [...a, card]); brain.hush(); void brain.say({ text: 'Yes!', feel: 'starstruck', gesture: 'jump' });
    } else { play('whoosh'); setNo(card); brain.hush(); void brain.say({ text: 'Ouch. Why not?', feel: 'sad', gesture: 'shrug' }); }
    setDeck(d => d.slice(1));
  };
  const why = (reason: string) => { const n = no; setNo(null); if (n && reason) void send(`I refused "${n.name}": ${reason}. Design one better habit in its place.`); };
  const showing = !!card && !no && !live.busy;
  return (
    <Frame tone="level" scene={<LevelScene />} back={back} className={live.r || deck.length ? 'dim' : ''}>
      <div className={'nx-step ' + (showing ? 'deck' : 'low')}>
        {showing ? <>
          <p className="nl-cap">{live.r?.lines[live.r.lines.length - 1].say}</p>
          <div className="nx-deck">
            {deck.slice(1, 3).reverse().map((d, i, l) => <div key={d.name} className="nx-card under" style={{ transform: `translateY(${(l.length - i) * 12}px) scale(${1 - (l.length - i) * 0.05})` }} />)}
            <AnimatePresence initial={false}><HabitCard key={card.name} idea={card} onPick={choose} /></AnimatePresence>
          </div>
          <div className="nx-deck-btns">
            <button type="button" className="nx-round no" onClick={() => choose(false)} aria-label={`Refuse ${card.name}`}><X size={28} weight="bold" /></button>
            <button type="button" className="nx-go add" onClick={() => choose(true)}><Plus size={22} weight="bold" /> Add</button>
          </div>
        </> : (
          <Convo brain={brain} live={live} hello={live.r ? undefined : 'Who are you becoming?'} placeholder={live.r ? 'Tell Noto anything' : 'A founder, strong, confident…'}
            bubble={no ? `Why not “${no.name}”? I’ll make a better one.` : undefined}
            onSend={t => { if (no) why(t); else void send(t); }}
            options={no ? ['Too hard', 'Not me', 'No time', 'I already do it'] : live.r?.cards?.length ? ['Show me different ones', 'Make them easier'] : undefined}
            offline={<button type="button" className="nx-link" onClick={() => { live.reset(); setDeck(ideasFrom(['founder', 'focus'], have(), 4)); }}>Show me some anyway</button>}>
            {!live.r && !live.busy && !live.failed && <div className="nx-areas">{AREAS.map(a => <button key={a.id} type="button" className="nx-area" onClick={() => { play('pop'); void send(`I want to become: ${a.label}`); }}><HabitIcon icon={a.icon} color={colorFor(a.icon)} size={30} /><span>{a.label}</span></button>)}</div>}
            {no && <button type="button" className="nx-link" onClick={() => { play('tap'); setNo(null); }}>Just skip it</button>}
            {added.length > 0 && !card && <motion.div className="nx-added" {...rise()}>{added.map(d => <span key={d.name}><HabitIcon icon={pictureOf(d)} color={colorFor(pictureOf(d))} size={26} /> {d.name}</span>)}<button type="button" className="nx-go" onClick={() => { play('tap'); exit(); }}>Done</button></motion.div>}
          </Convo>
        )}
      </div>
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
      <motion.b className="nx-stamp yes" style={{ opacity: yes }}>Add</motion.b><motion.b className="nx-stamp no" style={{ opacity: no }}>Nope</motion.b>
      <div className="nx-card-art"><i /><HabitIcon icon={icon} color={color} size={120} /></div>
      <div className="nx-card-text">
        <h2>{idea.name}</h2>
        <p>{idea.why}</p>
        <div className="nx-tags">{at != null && <span><Clock size={14} weight="bold" /> {clock(at)}</span>}{idea.tiny && <span>Bad day: {idea.tiny.charAt(0).toLowerCase() + idea.tiny.slice(1)}</span>}</div>
      </div>
    </motion.div>
  );
}
