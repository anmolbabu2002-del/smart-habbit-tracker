// Full-screen celebrations, one at a time from the queue in lib/celebrate.ts.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { nextParty, rain, burst, useParty, requestProof, centerOf, type Party } from '../lib/celebrate';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import { DAYS_PER_FREEZE, PERFECT_WEEK, perfectLine, STAGES, perfectOf, stageIndex, lastWeek, nextStage, stageProgress, streakOf } from '../lib/streak';
import { getState } from '../lib/store';
import { fmtMinutes } from '../lib/dates';
import { Snowflake } from '@phosphor-icons/react';
import { StreakFlame } from './StreakFlame';
import { CryoFlame } from './Cryo';
import { EvoRing } from './EvoRing';
import { HabitIcon } from './HabitIcon';
import { Mascot } from './Mascot';
import { WeekTrack } from './WeekTrack';
import { daysBetween, parseYmd, today } from '../lib/dates';

export function CelebrationHost() {
  const p = useParty();
  return (
    <AnimatePresence>
      {p && (
        <motion.div key={JSON.stringify(p)} className={'party party-' + p.kind}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
          {p.kind === 'allDone' && <AllDone p={p} />}
          {p.kind === 'fresh' && <Fresh p={p} />}
          {p.kind === 'focus' && <FocusDone p={p} />}
          {p.kind === 'feat' && <Feat p={p} />}
          {p.kind === 'evolve' && <Evolve from={p.from} to={p.to} onDone={nextParty} />}
          {p.kind === 'gaveup' && <GaveUp p={p} />}
          {p.kind === 'perfectWeek' && <PerfectWeek p={p} />}
          {p.kind === 'freezeUsed' && <FreezeUsed p={p} />}
          {p.kind === 'streakLost' && <StreakLost p={p} />}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** One line, picked once when the screen opens, for the button that closes it: something you'd say, not "Continue" */
function useLine(lines: string[]) { return useState(() => lines[Math.floor(Math.random() * lines.length)])[0]; }
const DONE_LINES = ['Let’s go!', 'Cheers to me', 'I’ll be back tomorrow', 'Too easy', 'Who’s on fire? Me', 'See you tomorrow', 'Another one'];
const FEAT_LINES = ['Cheers to me', 'Heck yes', 'Let’s go!', 'I earned that'];
const FOCUS_LINES = ['Let’s go!', 'I earned that', 'Locked in', 'Cheers to me'];
const GOLD_LINES = ['Gold looks good on me', 'Cheers to me', 'Let’s go!', 'Keep it shining'];
const EVOLVE_LINES = ['Whoa, let’s go!', 'Look at it!', 'That’s my flame'];

const pop = { initial: { scale: 0.4, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { type: 'spring' as const, stiffness: 320, damping: 16 } };
const rise = (delay: number) => ({ initial: { y: 24, opacity: 0 }, animate: { y: 0, opacity: 1 }, transition: { delay, type: 'spring' as const, stiffness: 260, damping: 22 } });

function useCountUp(from: number, to: number, start: number, ms = 700) {
  const [n, setN] = useState(from);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now() + start;
    const step = (now: number) => {
      const k = Math.max(0, Math.min(1, (now - t0) / ms));
      setN(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [from, to, start, ms]);
  return n;
}

/** The streak number rolling over to the next one, like a counter: the old one slides up, the new one bounces in */
function Roll({ from, to, go }: { from: number; to: number; go: boolean }) {
  const n = go ? to : from;
  return (
    <span className="roll">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.b key={n} initial={{ y: '85%', opacity: 0, scale: 0.6 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: '-85%', opacity: 0, scale: 0.8 }}
          transition={{ type: 'spring', stiffness: 420, damping: 17 }}>{n}</motion.b>
      </AnimatePresence>
    </span>
  );
}

/** Every habit done, told in beats (like Duolingo), each with its own sound and buzz: confetti cannons and a
 *  fanfare, the flame catches, the streak number rolls over, today's circle fills in. */
function AllDone({ p }: { p: Extract<Party, { kind: 'allDone' }> }) {
  const [phase, setPhase] = useState<'count' | 'evolve'>('count');
  const [lit, setLit] = useState(false); // the flame starts grey, as it's been all day, then catches fire
  const [rolled, setRolled] = useState(p.prev === p.streak);
  const [filled, setFilled] = useState(false);
  const todayDot = useRef<HTMLElement>(null);
  const stage = stageIndex(p.streak);
  const week = lastWeek(getState());
  const nxt = nextStage(p.streak);
  const lockOn = getState().lock.enabled;
  const pw = perfectOf(getState()), from = p.evolvedTo !== undefined ? stageIndex(p.prev) : stage; // the old form, until it evolves
  const line = useLine(DONE_LINES);

  useEffect(() => {
    play('allDone');
    haptic.success();
    const lightAt = p.thaw ? 1200 : 900;
    const ts = [
      setTimeout(() => rain(650), 250), // the confetti cannons, with the fanfare's big chord
      setTimeout(() => { setLit(true); play('streak'); haptic.heavy(); }, lightAt),
      setTimeout(() => { if (p.prev !== p.streak) { setRolled(true); play('count'); haptic.medium(); } }, lightAt + 450),
      setTimeout(() => {
        setFilled(true); play('fill'); haptic.medium();
        const at = centerOf(todayDot.current);
        burst({ ...at, count: 22, power: 0.55, colors: ['#ffffff', '#ffe27a', '#ffb36b'], shapes: ['circle', 'star'] });
      }, lightAt + 1000)
    ];
    return () => ts.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'evolve' && p.evolvedTo !== undefined) return <Evolve from={stageIndex(p.prev)} to={p.evolvedTo} onDone={nextParty} />;

  return (
    <div className="party-body">
      <motion.div {...rise(0)}><Mascot size={74} mood="cheer" className="party-mascot" /></motion.div>
      <motion.h1 {...rise(0.1)}>{p.thaw ? 'You broke it out!' : p.due === false ? 'Streak extended!' : 'All habits done!'}</motion.h1>
      <motion.div className="party-flame" {...pop} transition={{ ...pop.transition, delay: 0.5 }}>
        <EvoRing days={p.streak} prev={p.prev} size={190} delay={1.1} gold={pw.n > PERFECT_WEEK}>{p.thaw ? <CryoFlame stage={from} size={150} cracks={1} broken={lit} /> : <span className={'flame-catch' + (lit ? ' lit' : '')}><StreakFlame stage={from} size={122} progress={p.evolvedTo !== undefined ? 1 : stageProgress(p.streak)} still={!lit} gold={pw.n > PERFECT_WEEK} /></span>}</EvoRing>
      </motion.div>
      <motion.div className="party-count" {...rise(0.6)}>
        <Roll from={p.prev} to={p.streak} go={rolled} /><span>day streak</span>
      </motion.div>
      {p.best && <motion.div className="party-badge" {...pop} transition={{ ...pop.transition, delay: 1.5 }}>New best streak!</motion.div>}
      {p.freeze && <motion.div className="party-badge ice-badge" {...pop} transition={{ ...pop.transition, delay: 1.6 }}><Snowflake size={18} weight="bold" /> You earned a cryo</motion.div>}
      {pw.started ? (
        <motion.div className="party-perfect" {...rise(1.1)}>
          <div><b>{perfectLine(pw.n)}</b><span>{pw.inWeek} of {PERFECT_WEEK}</span></div>
          <WeekTrack days={pw.days} gold />
        </motion.div>
      ) : <motion.div className="party-week" {...rise(1.1)}>
        {week.map(d => {
          const done = d.isToday ? filled : d.done; // today fills in as the last beat
          return <span key={d.day} className={'wd' + (done ? ' done' : '') + (d.rest ? ' rest' : '') + (d.frozen ? ' frozen' : '') + (d.isToday ? ' today' : '') + (d.isToday && filled ? ' pop' : '')}>
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'][new Date(d.day + 'T12:00').getDay()]}<i ref={d.isToday ? todayDot : undefined}>{d.frozen && <Snowflake size={15} weight="bold" />}</i></span>;
        })}
      </motion.div>}
      <motion.p className="party-sub" {...rise(1.25)}>
        {lockOn && p.due !== false ? 'Your apps are unlocked. ' : ''}{p.evolvedTo !== undefined ? 'Wait… something is happening to your flame!' : nxt ? `${nxt.min - p.streak} more ${nxt.min - p.streak === 1 ? 'day' : 'days'} until ${nxt.name}.` : 'You reached the final form.'}
      </motion.p>
      <motion.button type="button" className="btn big block cta" {...rise(1.4)}
        onClick={() => { play('tap'); if (p.evolvedTo !== undefined) setPhase('evolve'); else nextParty(); }}>
        {p.evolvedTo !== undefined ? 'See what happens' : line}
      </motion.button>
    </div>
  );
}

function Evolve({ from, to, onDone }: { from: number; to: number; onDone: () => void }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    play('evolve');
    haptic.medium();
    const a = setTimeout(() => haptic.medium(), 500);
    const b = setTimeout(() => haptic.heavy(), 1000);
    const c = setTimeout(() => {
      setShown(true);
      haptic.party();
      rain(1600);
      burst({ x: innerWidth / 2, y: innerHeight * 0.4, count: 70, power: 1.4, shapes: ['star', 'circle'] });
    }, 1450);
    return () => [a, b, c].forEach(clearTimeout);
  }, []);
  const st = STAGES[to], line = useLine(EVOLVE_LINES);
  return (
    <div className="party-body evolve">
      <motion.p className="evolve-kicker" {...rise(0)}>{shown ? 'Your flame evolved into' : 'Your flame is evolving…'}</motion.p>
      <div className="evolve-stage">
        {!shown ? (
          <motion.div className="evolve-old" animate={{ scale: [1, 1.08, 0.96, 1.12, 0.9, 1.2], rotate: [0, -6, 6, -8, 8, 0], filter: ['brightness(1)', 'brightness(1.6)', 'brightness(1.2)', 'brightness(2.2)', 'brightness(1.5)', 'brightness(4)'] }}
            transition={{ duration: 1.4, ease: 'easeIn' }}>
            <StreakFlame stage={from} size={180} />
          </motion.div>
        ) : (
          <motion.div initial={{ scale: 0.2, opacity: 0, filter: 'brightness(4)' }} animate={{ scale: 1, opacity: 1, filter: 'brightness(1)' }} transition={{ type: 'spring', stiffness: 200, damping: 12 }}>
            <StreakFlame stage={to} size={200} />
          </motion.div>
        )}
        {!shown && <motion.div className="evolve-flash" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 1] }} transition={{ duration: 1.45, times: [0, 0.8, 1] }} />}
      </div>
      {shown && <>
        <motion.h1 {...pop}>{st.name}!</motion.h1>
        <motion.p className="party-sub" {...rise(0.2)}>{st.blurb}</motion.p>
        <motion.button type="button" className="btn big block cta" {...rise(0.4)} onClick={() => { play('tap'); onDone(); }}>{line}</motion.button>
      </>}
    </div>
  );
}

function FocusDone({ p }: { p: Extract<Party, { kind: 'focus' }> }) {
  const n = useCountUp(0, p.minutes, 450, 900), line = useLine(p.finished ? FOCUS_LINES : ['Next time, all of it', 'I’ll go longer']);
  useEffect(() => {
    play('focusEnd');
    haptic.party();
    if (p.finished) rain(1600);
  }, [p.finished]);
  return (
    <div className="party-body">
      <motion.div {...pop}><HabitIcon icon={p.icon} color="purple" size={86} /></motion.div>
      <motion.h1 {...rise(0.15)}>{p.finished ? 'Session complete!' : 'Nice effort!'}</motion.h1>
      <motion.p className="party-sub" {...rise(0.25)}>{p.label}</motion.p>
      <motion.div className="party-count" {...rise(0.35)}><b>+{n}</b><span>min deep work</span></motion.div>
      <motion.div className="party-badge" {...rise(0.6)}>{fmtMinutes(p.weekMinutes)} this week</motion.div>
      {p.proveHabitId ? <>
        <motion.p className="party-sub" {...rise(0.75)}>Now show it with a quick photo to tick the habit off.</motion.p>
        <motion.button type="button" className="btn big block cta" {...rise(0.8)} onClick={() => { play('tap'); nextParty(); requestProof(p.proveHabitId!); }}>Prove it now</motion.button>
        <motion.button type="button" className="btn block ghost-white" {...rise(0.9)} onClick={() => { play('tap'); nextParty(); }}>Later</motion.button>
      </> : <motion.button type="button" className="btn big block cta" {...rise(0.8)} onClick={() => { play('tap'); nextParty(); }}>{line}</motion.button>}
    </div>
  );
}

function GaveUp({ p }: { p: Extract<Party, { kind: 'gaveup' }> }) {
  useEffect(() => { play('giveUp'); haptic.warning(); }, []);
  const nth = (n: number) => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  return (
    <div className="party-body">
      <motion.div {...rise(0)}><Mascot size={84} mood="sleepy" /></motion.div>
      <motion.h1 {...rise(0.1)}>You gave up</motion.h1>
      <motion.p className="party-sub" {...rise(0.2)}>After {fmtMinutes(p.minutes)} of {p.planned} minutes.</motion.p>
      <motion.div className="party-count" {...rise(0.3)}><b>{p.week}</b><span>{p.week === 1 ? 'give-up' : 'give-ups'} this week</span></motion.div>
      <motion.p className="party-sub" {...rise(0.4)}>{p.week === 1 ? 'Everyone slips once. Next session, go the distance.' : `That’s your ${nth(p.week)} this week. Your future self is watching.`}</motion.p>
      <motion.button type="button" className="btn big block cta" {...rise(0.5)} onClick={() => { play('tap'); nextParty(); }}>I’ll do better</motion.button>
    </div>
  );
}

function Feat({ p }: { p: Extract<Party, { kind: 'feat' }> }) {
  const line = useLine(FEAT_LINES);
  useEffect(() => {
    play('feat');
    haptic.success();
    const t = setTimeout(() => burst({ x: innerWidth / 2, y: innerHeight * 0.36, count: 60, power: 1.3, shapes: ['star', 'rect'] }), 350);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="party-body">
      <motion.p className="evolve-kicker" {...rise(0)}>{p.kicker || 'Milestone unlocked'}</motion.p>
      <motion.div className="medal" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 13, delay: 0.15 }}>
        <span className="medal-ribbon" />
        <span className="medal-disc"><HabitIcon icon={p.icon} color="orange" size={70} /></span>
      </motion.div>
      <motion.h1 {...rise(0.3)}>{p.title}</motion.h1>
      <motion.p className="party-sub" {...rise(0.4)}>{p.text}</motion.p>
      <motion.button type="button" className="btn big block cta" {...rise(0.55)} onClick={() => { play('tap'); nextParty(); }}>{line}</motion.button>
    </div>
  );
}

/** "Saturday", "Saturday and Sunday" (or the date, if it's more than a week ago) */
const dayName = (d: string) => daysBetween(d, today()) === 1 ? 'yesterday' : parseYmd(d).toLocaleDateString(undefined, daysBetween(d, today()) < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
const dayNames = (list: string[]) => list.map(dayName).join(' and ');

/** A missed day, saved: the flame goes into a block of ice */
function FreezeUsed({ p }: { p: Extract<Party, { kind: 'freezeUsed' }> }) {
  useEffect(() => {
    const t = setTimeout(() => { play('pass'); haptic.heavy(); }, 550);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="party-body">
      <motion.div initial={{ y: -60, scale: 1.15, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 17, delay: 0.3 }}><CryoFlame stage={stageIndex(p.streak)} size={190} /></motion.div>
      <motion.h1 {...rise(0.7)}>Your flame is in cryo</motion.h1>
      <motion.p className="party-sub" {...rise(0.8)}>You missed {dayNames(p.days)}, but your {p.streak}-day streak is safe inside. Finish everything due in a day and it breaks out.</motion.p>
      <motion.div className="party-badge ice-badge" {...rise(0.95)}><Snowflake size={18} weight="bold" /> {p.left ? `${p.left} ${p.left === 1 ? 'cryo' : 'cryos'} left` : 'No cryos left'}</motion.div>
      <motion.p className="party-sub" {...rise(1.05)}>{p.left ? 'Every' : 'Miss another day and it ends. Every'} {DAYS_PER_FREEZE} days done earns one back.</motion.p>
      <motion.button type="button" className="btn big block cta" {...rise(1.2)} onClick={() => { play('tap'); nextParty(); }}>Break it out</motion.button>
    </div>
  );
}

/** The streak ended: the flame dies down to an ember. Honest, then straight to starting again. */
function StreakLost({ p }: { p: Extract<Party, { kind: 'streakLost' }> }) {
  const [out, setOut] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => { setOut(true); play('giveUp'); haptic.warning(); }, 800);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="party-body">
      <div className="lost-flame">
        {!out ? <motion.div key="a" animate={{ scale: [1, 1.04, 0.5], opacity: [1, 1, 0.4], filter: ['grayscale(0)', 'grayscale(0.4)', 'grayscale(1)'] }} transition={{ duration: 0.8, ease: 'easeIn' }}><StreakFlame stage={stageIndex(p.was)} size={140} /></motion.div>
          : <motion.div key="b" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}><StreakFlame stage={0} size={140} /></motion.div>}
      </div>
      <motion.h1 {...rise(0.9)}>Your streak ended</motion.h1>
      <motion.div className="party-count" {...rise(1)}><b>{p.was}</b><span>{p.was === 1 ? 'day' : 'days in a row'}</span></motion.div>
      <motion.p className="party-sub" {...rise(1.1)}>{p.frozen.length ? `Cryo covered ${dayNames(p.frozen)}, but you missed ${dayName(p.on)} too.` : `You missed ${dayName(p.on)}, with no cryo left to save it.`}</motion.p>
      {p.best > 1 && <motion.div className="party-badge" {...rise(1.2)}>{p.best > p.was ? `Best so far: ${p.best} days` : 'Your best streak so far'}</motion.div>}
      <motion.p className="party-sub" {...rise(1.3)}>You did it once. Finish today’s habits and the flame is back.</motion.p>
      <motion.button type="button" className="btn big block cta" {...rise(1.4)} onClick={() => { play('tap'); nextParty(); }}>Start again</motion.button>
    </div>
  );
}

/** The very first day, or every habit deleted and started again: one small flame in the dark, and who
 *  these habits make you. No confetti: it's for days kept up. */
function Fresh({ p }: { p: Extract<Party, { kind: 'fresh' }> }) {
  const [lit, setLit] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => { setLit(true); play('streak'); haptic.medium(); }, 900);
    return () => clearTimeout(t);
  }, []);
  const first = !p.days && p.counted, more = p.who.length - 3;
  return (
    <div className="party-body">
      <div className={'fresh-flame' + (lit ? ' lit' : '')}><StreakFlame stage={p.counted ? 1 : stageIndex(p.streak)} size={150} still={!lit} /></div>
      <motion.h1 {...rise(1.3)}>{first ? 'Day one.' : 'Fresh start.'}</motion.h1>
      <motion.p className="party-sub" {...rise(1.6)}>You just voted for who you’re becoming:</motion.p>
      <div className="fresh-who">
        {p.who.slice(0, 3).map((w, i) => <motion.b key={w} {...rise(1.9 + i * 0.35)}>{w}</motion.b>)}
        {more > 0 && <motion.small {...rise(2.9)}>and {more} more</motion.small>}
      </div>
      <motion.p className="party-sub" {...rise(3)}>{p.days > 0 && `${p.days} finished ${p.days === 1 ? 'day' : 'days'} behind you. `}{p.counted ? (first ? 'Come back tomorrow for day two.' : 'Today is day one of a new streak.') : `Your ${p.streak}-day streak is safe, and grows again tomorrow.`}</motion.p>
      <motion.button type="button" className="btn big block cta" {...rise(3.2)} onClick={() => { play('tap'); nextParty(); }}>{first ? 'I’ll be back tomorrow' : 'Let’s do this'}</motion.button>
    </div>
  );
}

/** Seven perfect days: they light up one by one, then the flame turns gold */
function PerfectWeek({ p }: { p: Extract<Party, { kind: 'perfectWeek' }> }) {
  const s = getState(), streak = streakOf(s), pw = perfectOf(s);
  const days = pw.days.map(d => ({ ...d, isToday: false }));
  const [gold, setGold] = useState(pw.n > PERFECT_WEEK); // already gold from the weeks before
  const line = useLine(GOLD_LINES);
  useEffect(() => {
    play('allDone');
    haptic.party();
    const ticks = days.map((_, i) => setTimeout(() => haptic.tap(), 350 + i * 130));
    const t2 = setTimeout(() => { setGold(true); play('feat'); haptic.heavy(); rain(1800); burst({ x: innerWidth / 2, y: innerHeight * 0.32, count: 60, power: 1.3, colors: ['#ffc800', '#ffe27a', '#ff8c42', '#ffffff'], shapes: ['star', 'circle'] }); }, 1350);
    return () => { ticks.forEach(clearTimeout); clearTimeout(t2); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="party-body">
      <motion.p className="evolve-kicker" {...rise(0)}>{pw.n} days, no misses</motion.p>
      <div className={'gold-flame' + (gold ? ' on' : '')}><StreakFlame stage={stageIndex(streak)} size={160} gold={gold} /></div>
      <motion.h1 {...rise(1.45)}>Perfect week!</motion.h1>
      <WeekTrack days={days} gold pop />
      <motion.p className="party-sub" {...rise(1.6)}>{pw.n > PERFECT_WEEK ? 'Another one. Your flame stays gold.' : 'Your flame turned gold. It stays gold until you miss a day.'}</motion.p>
      {p.weeks > 1 && <motion.div className="party-badge" {...pop} transition={{ ...pop.transition, delay: 1.8 }}>{p.weeks} perfect weeks</motion.div>}
      <motion.button type="button" className="btn big block cta gold" {...rise(1.9)} onClick={() => { play('tap'); nextParty(); }}>{line}</motion.button>
    </div>
  );
}
