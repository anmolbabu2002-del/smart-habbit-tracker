// Noto: one calm screen. A conversation, and four things Noto does well: plan focus, review your
// habits, suggest a habit, reset your head. Answers come back as plain cards in the thread.
// Private by design (lib/noto/ask.ts): a review sends only the habits you tick, and only when you
// press Send. What you write in "Reset" is never saved on the phone.
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowCounterClockwise, ChartLineUp, Check, GearSix, Lightning, Microphone, PaperPlaneRight, Phone, Play, Plus, ShieldCheck, Timer, Wind, type Icon } from '@phosphor-icons/react';
import { Page } from './Page';
import { NotoSettings } from '../../components/NotoSettings';
import { NotoLive, useNotoBrain } from '../../components/NotoLive';
import { NotoCard, firstName } from '../../components/NotoCards';
import { NotoVisual } from '../../components/NotoVisual';
import { HABIT_ICONS, HabitIcon, colorFor, iconFor } from '../../components/HabitIcon';
import { askNoto, dayPartOf, live, voiceStream, NOTO_URL, type Exercise, type FocusStep, type Visual, type VisualItem, type Fix, type Idea, type Live, type LiveTurn, type Part, type Stop } from '../../lib/noto/ask';
import type { Card, Line } from '../../lib/noto/talk-types';
import type { NotoBrain } from '../../lib/noto/brain';
import { EXPRESSIONS, type ExpressionId } from '../../lib/noto/face';
import { AREAS, CRISIS, ideasFrom, planFor } from '../../lib/noto/ideas';
import { evidence, filesOf, study } from '../../lib/noto/study';
import { memoryOn, notes as keptNotes, remember } from '../../lib/noto/memory';
import { canListen, listenOnce, stopClip, streamClip, voiceMode } from '../../lib/noto/speech';
import { saveHabit } from '../../lib/actions';
import { startFocus } from '../../lib/focus';
import { getState, useApp } from '../../lib/store';
import { realNow, today } from '../../lib/dates';
import { toast } from '../../lib/celebrate';
import { play } from '../../lib/sound';

type Mode = 'chat' | 'focus' | 'rate' | 'habits' | 'calm';
type Item =
  | { id: number; k: 'me'; text: string }
  | { id: number; k: 'noto'; text: string; failed?: boolean }
  | { id: number; k: 'noted'; text: string }
  | { id: number; k: 'cards'; cards: Card[] }
  | { id: number; k: 'steps'; steps: FocusStep[] }
  | { id: number; k: 'pick' }
  | { id: number; k: 'review'; stops: Stop[]; fix: Fix | null; sent: boolean }
  | { id: number; k: 'ideas'; ideas: Idea[] }
  | { id: number; k: 'exercise'; ex: Exercise; alone?: boolean }
  | { id: number; k: 'visual'; show: Visual }
  | { id: number; k: 'help' };
type New = { [K in Item['k']]: Omit<Extract<Item, { k: K }>, 'id'> }[Item['k']];
type Saved = { day: string; mode: Mode; items: Item[]; log: LiveTurn[]; options: string[]; picked: string[] };

const SHORTCUTS: { mode: Exclude<Mode, 'chat'>; title: string; sub: string; icon: Icon; tone: string }[] = [
  { mode: 'focus', title: 'Plan my focus', sub: 'Turn a goal into focus sessions', icon: Timer, tone: 'orange' },
  { mode: 'rate', title: 'Review my habits', sub: 'Patterns in your last 12 weeks, and one fix', icon: ChartLineUp, tone: 'blue' },
  { mode: 'habits', title: 'Suggest a habit', sub: 'Designed around what you’re working toward', icon: Lightning, tone: 'mint' },
  { mode: 'calm', title: 'Reset my head', sub: 'A minute to get clear again', icon: Wind, tone: 'purple' }
];
const STATUS: Record<Mode, string> = { chat: 'Ask me anything', focus: 'Planning your focus', rate: 'Reviewing your habits', habits: 'Finding a habit for you', calm: 'Reset' };
const HINT: Record<Mode, string> = { chat: 'Ask Noto anything…', focus: 'Tell Noto the goal…', rate: 'Ask about your habits…', habits: 'Tell Noto more…', calm: 'Tell Noto what’s on your mind…' };
const JUST: Exercise = { kind: 'breathe', in: 4, out: 6, rounds: 5, text: '', lines: [] };
const DID: Record<Exercise['kind'], string> = { breathe: 'I did the breathing.', unclench: 'I squeezed and let go.', ground: 'I noticed all of them.', release: 'I let the thought go.', rewrite: 'I picked a truer version.' };
const THREAD = 'notoThread', MISSION = 'notoMission', FIX = 'notoFix';

let nextId = Date.now();
const note = (l: string[]) => { const a = remember(l); if (a.length) toast(`Noto will remember: ${a.join(', ')}`); };
const day = () => new Date().toDateString();
function load(): Saved | null {
  try { const s = JSON.parse(localStorage.getItem(THREAD) || 'null'); return s && s.day === day() && Array.isArray(s.items) && Array.isArray(s.log) ? s : null; } catch { return null; }
}
type Mission = { label: string; at: number; log: LiveTurn[] };
function mission(): Mission | null { try { const m = JSON.parse(localStorage.getItem(MISSION) || 'null'); return m && typeof m.label === 'string' && Array.isArray(m.log) ? m : null; } catch { return null; } }
type Kept = { text: string; ids: string[]; day: string };
function keptFix(): Kept | null { try { return memoryOn() ? JSON.parse(localStorage.getItem(FIX) || 'null') : null; } catch { return null; } }
const minutesOf = (t: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t); return m ? +m[1] * 60 + +m[2] : null; };
const clock = (min: number) => `${Math.floor(min / 60) % 12 || 12}:${String(min % 60).padStart(2, '0')} ${min < 720 ? 'AM' : 'PM'}`;
const pictureOf = (i: Idea) => (i.icon && HABIT_ICONS.includes(i.icon) ? i.icon : iconFor(i.name));

/** Noto stays composed: no jumps, spins or star eyes, whatever the AI asked for */
function composed(l: Line): { text: string; feel: ExpressionId; gesture: 'nod' | 'none' } {
  const e = EXPRESSIONS[l.feel] as { gesture?: string; loop?: string; fx?: unknown[] } | undefined;
  const loud = !e || (e.gesture && e.gesture !== 'none') || (e.loop && e.loop !== 'none') || (e.fx && e.fx.length);
  return { text: l.say, feel: loud ? 'happy' : l.feel, gesture: l.move === 'nod' ? 'nod' : 'none' };
}
/** Says the lines: in Noto's voice when it's on, split across the lines by length */
async function speak(brain: NotoBrain, lines: Line[], ok: () => boolean, voice = true, onLine: (l: Line | null) => void = () => {}) {
  const clip = voice && voiceMode() === 'voice' ? await streamClip(voiceStream(NOTO_URL, lines.map(l => ({ text: l.say, feel: l.feel })))).catch(() => null) : null;
  if (!ok()) { clip?.stop(); return; }
  const w = lines.map(l => l.say.length + 14), sum = w.reduce((a, b) => a + b, 0), segs = lines.map(() => ({ clip: clip!, from: 0, to: 0 }));
  const place = (dur: number, last: boolean) => { let acc = 0; segs.forEach((s, i) => { s.from = (dur * acc) / sum; acc += w[i]; s.to = i === segs.length - 1 ? (last ? dur + 0.3 : Infinity) : (dur * acc) / sum; }); };
  if (clip) { place(Math.max(clip.duration, lines.reduce((a, l) => a + l.say.length, 0) * 0.066), false); void clip.ended.then(d => place(d, true)); }
  for (let i = 0; i < lines.length && ok(); i++) { onLine(lines[i]); await brain.say(composed(lines[i]), clip ? segs[i] : undefined); }
  if (ok()) onLine(null);
}
const onScreen = (v: Visual) => `${v.kind} "${v.title}", ids ${v.items.map(x => `${x.id}=${x.label}`).join(', ')}`;
const summary = (r: Live) => r.lines.map(l => l.say).join(' ') + [
  r.steps?.length && ' STEPS: ' + r.steps.map(s => `${s.label} (${s.minutes} min)`).join('; '),
  r.cards?.length && ' CARDS: ' + r.cards.map(c => c.name).join(', '),
  r.exercise && ' EXERCISE: ' + r.exercise.kind,
  r.fix && ' FIX: ' + r.fix.text,
  r.show && ` SHOWN: ${onScreen(r.show)}`
].filter(Boolean).join('');

export function NotoTalk({ onBack }: { onBack: () => void }) {
  const brain = useNotoBrain();
  const saved = useRef(load()).current;
  const habits = useApp().habits;
  const [mode, setMode] = useState<Mode>(saved?.mode ?? 'chat');
  const [items, setItems] = useState<Item[]>(saved?.items ?? []);
  const [options, setOptions] = useState<string[]>(saved?.options ?? []);
  const [picked, setPicked] = useState<string[]>(saved?.picked ?? []);
  const [lit, setLit] = useState<string[]>([]), [view, setView] = useState<number | null>(null), [text, setText] = useState(''), [busy, setBusy] = useState(false), [talking, setTalking] = useState(false);
  const [info, setInfo] = useState(false), [hears, setHears] = useState(false), [listening, setListening] = useState(false);
  const [touchSaid, setTouchSaid] = useState<string | null>(null), touchOff = useRef(0); // what Noto said when touched, for a moment
  const onTouchLine = (t: string) => { clearTimeout(touchOff.current); setTouchSaid(t); touchOff.current = window.setTimeout(() => setTouchSaid(null), 3400); };
  const log = useRef<LiveTurn[]>(saved?.log ?? []), run = useRef(0), alive = useRef(true), end = useRef<HTMLDivElement>(null);
  const report = useRef(''), after = useRef('');

  useEffect(() => { alive.current = true; return () => { alive.current = false; run.current++; brain.hush(); stopClip(); }; }, [brain]);
  useEffect(() => { void canListen().then(setHears); }, []);
  useEffect(() => { end.current?.closest('.page')?.scrollTo({ top: 0, behavior: 'smooth' }); }, [items.length, busy]);
  // the thread is kept for the day, except a reset: that is never written down
  useEffect(() => {
    try {
      if (mode === 'calm') localStorage.removeItem(THREAD);
      else localStorage.setItem(THREAD, JSON.stringify({ day: day(), mode, items: items.slice(-60), log: log.current.slice(-24), options, picked }));
    } catch { /* full */ }
  }, [mode, items, options, picked]);

  const add = (...l: New[]) => setItems(xs => [...xs, ...l.map(x => ({ ...x, id: nextId++ }) as Item)]);
  const answer = (lines: Line[], more: New[] = [], opts: string[] = [], voice = true) => {
    const n = ++run.current;
    add(...lines.map(l => ({ k: 'noto', text: l.say }) as New), ...more);
    setView(null);
    setOptions(opts); setTalking(true);
    void speak(brain, lines, () => n === run.current && alive.current, voice, l => setLit(l?.point || [])).then(() => { if (n === run.current && alive.current) setTalking(false); });
  };
  const own = (say: string, opts: string[] = [], more: New[] = []) => answer([{ say, feel: 'happy', move: 'none' }], more, opts, false);
  const quiet = () => { run.current++; brain.hush(); stopClip(); setTalking(false); setLit([]); };

  // back from a focus session Noto planned: how did it go?
  useEffect(() => {
    const m = mission();
    if (!m || !getState().focus.sessions.some(x => x.start >= m.at - 5000 && x.label === m.label)) return;
    localStorage.removeItem(MISSION);
    log.current = m.log; report.current = m.label; setMode('focus'); setItems([]);
    const t = setTimeout(() => own(`How did “${m.label}” go?`, ['Finished it', 'I got stuck', 'I got distracted']), 300);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // what a review may send: the ticked habits, and last time's fix if it was about the same ones
  const chosen = useMemo(() => habits.filter(h => picked.includes(h.id)), [habits, picked]);
  const st = useMemo(() => study(chosen), [chosen]);
  const last = keptFix(), mayLast = last && last.ids.length && last.ids.every(id => picked.includes(id)) ? `"${last.text}", on ${last.day}` : '';
  const honest = (l: Stop[]) => {
    const avg = evidence(chosen, {}), p = avg.due ? avg.done / avg.due : 0;
    return l.filter(s => { const e = evidence(chosen, s.show); if (!e.due) return false; const r = e.done / e.due; return e.due === avg.due || (s.good ? r >= p - 0.03 : r <= p + 0.03); });
  };
  const mine = (): Stop[] => st.findings.map(f => ({ title: f.title, say: f.text, good: f.good, feel: 'thinking', move: 'none', show: f.show }));

  function begin(m: Mode) {
    play('tap'); quiet();
    log.current = []; report.current = ''; after.current = '';
    setItems([]); setOptions([]); setMode(m);
    if (m === 'focus') own('What has to get done? Tell me the goal, and when it’s due.');
    if (m === 'rate') own(habits.length ? 'Pick the habits to review. Only those are sent, and only when you press Send.' : 'Add a habit first, then I can review it.', [], habits.length ? [{ k: 'pick' }] : []);
    if (m === 'habits') own('What are you working toward right now?', AREAS.slice(0, 6).map(a => a.label));
    if (m === 'calm') own('What’s on your mind? Tell me, or just breathe with me.', ['Anxious', 'Overwhelmed', 'Can’t switch off', 'Just breathe']);
  }
  const fresh = () => { quiet(); play('tap'); log.current = []; setItems([]); setOptions([]); setMode('chat'); setInfo(false); };

  async function send(raw: string, shown = raw) {
    const m = raw.trim();
    if (!m || busy) return;
    play('pop'); setText(''); setOptions([]); quiet();
    const n = run.current;
    if (mode === 'calm' && m === 'Just breathe') { add({ k: 'me', text: m }, { k: 'exercise', ex: JUST, alone: true }); return; }
    if (mode === 'calm' && CRISIS.test(m)) { add({ k: 'me', text: shown }, { k: 'help' }); return; } // this needs a person: nothing is sent
    const said = (report.current ? `I did the session "${report.current}". ` : '') + (after.current ? `${after.current} It feels: ` : '') + m;
    report.current = ''; after.current = '';
    add({ k: 'me', text: shown });
    setBusy(true); brain.feel('thinking');
    const who = { name: firstName(), memory: memoryOn(), notes: memoryOn() ? keptNotes().map(x => x.text) : [] };
    try {
      if (mode === 'chat') {
        const history = items.flatMap((i): { role: 'user' | 'model'; text: string }[] => (i.k === 'me' ? [{ role: 'user' as const, text: i.text }] : i.k === 'noto' && !i.failed ? [{ role: 'model' as const, text: i.text }] : i.k === 'visual' ? [{ role: 'model' as const, text: `(On screen: ${onScreen(i.show)})` }] : []));
        const r = await askNoto(NOTO_URL, { ...who, message: m, ritual: 'chat', dayPart: dayPartOf(new Date().getHours()), history });
        if (n !== run.current || !alive.current) return;
        setBusy(false); brain.feel('happy');
        answer(r.lines, [...(r.show ? [{ k: 'visual', show: r.show } as New] : []), ...(r.cards.length ? [{ k: 'cards', cards: r.cards } as New] : [])]); note(r.remember);
        return;
      }
      const part = mode as Part, turns = [...log.current, { me: true, text: said }];
      const extra = part === 'rate' ? { picked, files: filesOf(chosen), found: st.findings.map(f => `${f.title}: ${f.text}`), last: mayLast } : part === 'focus' ? { dayPart: dayPartOf(new Date().getHours()) } : {};
      const r = await live(part, { ...who, ...extra, turns });
      if (n !== run.current || !alive.current) return;
      setBusy(false); brain.feel('happy');
      log.current = [...turns, { me: false, text: summary(r) }];
      const more: New[] = [];
      if (part !== 'rate' && part !== 'calm') note(r.remember);
      if (r.steps?.length) more.push({ k: 'steps', steps: r.steps });
      if (r.cards?.length) { const have = getState().habits.map(h => h.name.toLowerCase()), c = r.cards.filter(x => !have.includes(x.name.toLowerCase())); if (c.length) more.push({ k: 'ideas', ideas: c }); }
      if (part === 'rate' && turns.length === 1) { const s = honest(r.stops || []); if (s.length || r.fix) more.push({ k: 'review', stops: s, fix: r.fix || null, sent: true }); }
      if (r.exercise) more.push({ k: 'exercise', ex: r.exercise });
      if (r.show) more.push({ k: 'visual', show: r.show });
      if (r.serious) more.push({ k: 'help' });
      answer(r.lines, more, r.exercise ? [] : r.options);
    } catch {
      if (n !== run.current || !alive.current) return;
      setBusy(false); brain.feel('happy');
      // the phone's own answer, so the screen is still useful offline
      const fallback: New[] = mode === 'focus' && !log.current.length ? [{ k: 'steps', steps: [planFor(m, [])] }]
        : mode === 'habits' && !log.current.length ? [{ k: 'ideas', ideas: ideasFrom(['founder', 'focus'], getState().habits.map(h => h.name), 3) }]
        : mode === 'rate' ? [{ k: 'review', stops: mine(), fix: { text: st.move, why: st.why }, sent: false }] : [];
      add({ k: 'noto', text: fallback.length ? 'I can’t reach my brain right now, so here’s what your phone worked out.' : 'I can’t reach my brain right now. Check your internet and try again.', failed: true }, ...fallback);
      if (!fallback.length) setText(m);
    }
  }

  function review(ask: boolean) {
    if (!chosen.length) return;
    setItems(xs => xs.filter(i => i.k !== 'pick'));
    const names = chosen.map(h => h.name).join(', ');
    if (ask) { void send('Review these habits. Be honest and specific.', `Review ${names}`); return; }
    add({ k: 'me', text: `Review ${names} on my phone only` });
    own(st.headline, [], [{ k: 'review', stops: mine(), fix: { text: st.move, why: st.why }, sent: false }]);
  }
  function startStep(s: FocusStep) {
    if (getState().focus.active) return;
    play('focusStart');
    if (memoryOn()) localStorage.setItem(MISSION, JSON.stringify({ label: s.label, at: realNow(), log: log.current }));
    startFocus({ planned: s.minutes, label: s.label, icon: iconFor(s.label), lock: true });
    onBack();
  }
  function exerciseDone(ex: Exercise, alone: boolean, extra = '') {
    play('bowl');
    if (alone) { own('Good. I’m here if you want to talk.'); return; }
    after.current = DID[ex.kind] + extra;
    own('How do you feel now?', ['Lighter', 'A little lighter', 'The same', 'Worse']);
  }

  function act(x: VisualItem) {
    if (x.act === 'focus') startStep({ label: x.label, minutes: x.minutes || 25, first: '', done: '' });
    else if (x.act === 'habit') { const icon = iconFor(x.label); if (saveHabit({ name: x.label, icon, color: colorFor(icon), at: null })) { play('add'); toast(`${x.label} added`); } }
    else if (x.act === 'ask') void send(x.ask || `Tell me more about ${x.label}`);
  }

  async function hear() {
    if (busy || listening) return;
    play('tap'); quiet(); setListening(true); brain.feel('listening');
    let said = '';
    try { said = await listenOnce(HINT[mode]); } catch { said = ''; }
    if (!alive.current) return;
    setListening(false); brain.feel('happy');
    if (said) void send(said);
  }

  // face to face: Noto says its latest reply in a bubble; what it's working on sits below
  const lastMe = [...items].reverse().find(i => i.k === 'me') as Extract<Item, { k: 'me' }> | undefined;
  const latest = items.slice(lastMe ? items.indexOf(lastMe) + 1 : 0);
  const said = latest.filter(i => i.k === 'noto') as Extract<Item, { k: 'noto' }>[];
  const isCard = (i: Item) => !['me', 'noto', 'noted'].includes(i.k);
  const fresh0 = latest.filter(isCard), cards = fresh0.length ? fresh0 : [...items].reverse().filter(isCard).slice(0, 1);
  // every visual of this conversation, newest last: the dots step back through them
  const visuals = items.filter((i): i is Extract<Item, { k: 'visual' }> => i.k === 'visual');
  const at = view == null || view >= visuals.length ? visuals.length - 1 : view;
  const bubble = busy ? null : touchSaid && !talking ? [touchSaid] : said.length ? said.map(x => x.text) : items.length ? [] : [`What do you need${firstName() ? `, ${firstName()}` : ''}?`];
  const status = listening ? 'Listening…' : busy ? 'Thinking…' : talking ? 'Speaking' : STATUS[mode];
  return (
    <Page title="Noto" onBack={onBack} className="noto-page nt"
      action={<>
        {items.length > 0 && <button type="button" className="nt-new" onClick={fresh}><ArrowCounterClockwise size={16} weight="bold" /> New</button>}
        <button type="button" className="rd-ic" onClick={() => { play('tap'); setInfo(true); }} aria-label="Noto settings"><GearSix size={24} weight="bold" /></button>
      </>}>
      <div className="nt-stage">
        <div className={'nt-bubble' + (said.some(x => x.failed) ? ' failed' : '')} aria-live="polite">
          {bubble ? <motion.div key={bubble.join('|')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>{bubble.map((t, n) => <p key={n}>{t}</p>)}</motion.div>
            : <div className="nt-dots" role="status" aria-label="Thinking"><i /><i /><i /></div>}
        </div>
        <div className="nt-noto"><NotoLive brain={brain} size={118} talkBack={!busy && !listening} onLine={onTouchLine} /></div>
        <small className="nt-status">{status}</small>
      </div>

      <div className="nt-work">
        {lastMe && <p className="nt-you">{lastMe.text}</p>}
        {!items.length ? SHORTCUTS.map(s => (
          <button key={s.mode} type="button" className="nt-short" onClick={() => begin(s.mode)}>
            <span className={'nt-ico ' + s.tone}><s.icon size={22} weight="bold" /></span>
            <span><b>{s.title}</b><small>{s.sub}</small></span>
          </button>
        )) : cards.map(card => (
          <motion.div key={card.id} className={'nt-item nt-i-' + card.k} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
            {card.k === 'visual' ? <>
              <NotoVisual key={visuals[at]?.id} v={(visuals[at] || card).show} lit={at === visuals.length - 1 ? lit : []} onAct={act} onSay={t => void send(t)} />
              {visuals.length > 1 && <div className="vz-pages" role="tablist" aria-label="Earlier visuals">
                {visuals.map((x, n) => <button key={x.id} type="button" role="tab" aria-selected={n === at} aria-label={x.show.title || `Visual ${n + 1}`} className={n === at ? 'on' : ''} onClick={() => { play('tap'); setView(n === visuals.length - 1 ? null : n); }} />)}
              </div>}
            </>
              : <Thing item={card} habits={chosen} picked={picked} setPicked={setPicked} review={review} st={st} sentLast={!!mayLast} start={startStep} done={exerciseDone} />}
          </motion.div>
        ))}
        {!items.length && <p className="nt-fine">Or just talk to Noto. Its AI sees what you say and your first name, never your other data.</p>}
        <div ref={end} />
      </div>

      {!busy && options.length > 0 && <div className="nt-opts">{options.map(o => <button key={o} type="button" onClick={() => void send(o)}>{o}</button>)}</div>}
      <form className="composer talk" onSubmit={e => { e.preventDefault(); void send(text); }}>
        <textarea rows={1} value={text} maxLength={700} placeholder={HINT[mode]} aria-label={HINT[mode]}
          onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(text); } }} />
        {hears && !text.trim()
          ? <button type="button" className={'btn round mic' + (listening ? ' on' : '')} disabled={busy} onClick={() => void hear()} aria-label="Talk to Noto"><Microphone size={22} weight="fill" /></button>
          : <button type="submit" className="btn round" disabled={!text.trim() || busy} aria-label="Send"><PaperPlaneRight size={22} weight="fill" /></button>}
      </form>

      <NotoSettings open={info} onClose={() => setInfo(false)} brain={brain}>
        <button type="button" className="btn block ghost noto-fresh" onClick={fresh}><ArrowCounterClockwise size={18} weight="bold" /> Start a new conversation</button>
      </NotoSettings>
    </Page>
  );
}

type Habits = ReturnType<typeof useApp>['habits'];
function Thing({ item: i, habits, picked, setPicked, review, st, sentLast, start, done }: {
  item: Item; habits: Habits; picked: string[]; setPicked: (f: (p: string[]) => string[]) => void; review: (ask: boolean) => void; st: ReturnType<typeof study>; sentLast: boolean;
  start: (s: FocusStep) => void; done: (ex: Exercise, alone: boolean, extra?: string) => void;
}) {
  if (i.k === 'me') return <div className="tl user"><p>{i.text}</p></div>;
  if (i.k === 'noto') return <div className={'tl model' + (i.failed ? ' failed' : '')}><p>{i.text}</p></div>;
  if (i.k === 'noted') return <span className="tl-noted">Noto will remember: {i.text}</span>;
  if (i.k === 'cards') return <div className="nt-cards">{i.cards.map((c, n) => <NotoCard key={n} card={c} onDone={() => {}} />)}</div>;
  if (i.k === 'steps') return <Steps steps={i.steps} start={start} />;
  if (i.k === 'pick') return <Pick picked={picked} setPicked={setPicked} review={review} sentLast={sentLast} />;
  if (i.k === 'review') return <Review stops={i.stops} fix={i.fix} sent={i.sent} habits={habits} st={st} picked={picked} />;
  if (i.k === 'ideas') return <Ideas ideas={i.ideas} />;
  if (i.k === 'exercise') return <Practice ex={i.ex} done={extra => done(i.ex, !!i.alone, extra)} />;
  return (
    <div className="nt-card">
      <h3>Please talk to a real person</h3>
      <p>That sounds heavy, and you don’t have to carry it alone. If you might be in danger, call your local emergency number now, or reach someone you trust.</p>
      <a className="nt-btn" href="https://findahelpline.com" target="_blank" rel="noreferrer"><Phone size={18} weight="fill" /> Find a free helpline</a>
    </div>
  );
}

function Steps({ steps, start }: { steps: FocusStep[]; start: (s: FocusStep) => void }) {
  const busy = !!useApp().focus.active, [first, ...rest] = steps;
  return (
    <div className="nt-card">
      <small className="nt-label">Next session</small>
      <h3>{first.label}</h3>
      <p className="nt-meta">{first.minutes} min</p>
      {first.first && <p><b>Start by:</b> {first.first}</p>}
      {first.done && <p><b>Done when:</b> {first.done}</p>}
      {rest.length > 0 && <ol className="nt-list">{rest.map((s, n) => <li key={s.label + n}><span>{s.label}</span><em>{s.minutes} min</em></li>)}</ol>}
      <button type="button" className="nt-btn" disabled={busy} onClick={() => start(first)}><Play size={18} weight="fill" /> {busy ? 'A session is already running' : `Start ${first.minutes} min`}</button>
    </div>
  );
}

function Pick({ picked, setPicked, review, sentLast }: { picked: string[]; setPicked: (f: (p: string[]) => string[]) => void; review: (ask: boolean) => void; sentLast: boolean }) {
  const habits = useApp().habits, n = habits.filter(h => picked.includes(h.id)).length, all = habits.length > 0 && habits.every(h => picked.includes(h.id));
  return (
    <div className="nt-card">
      <div className="nt-picks">
        <button type="button" className={'nt-pick' + (all ? ' on' : '')} onClick={() => { play('toggle'); setPicked(() => (all ? [] : habits.slice(0, 12).map(h => h.id))); }}>All</button>
        {habits.map(h => (
          <button key={h.id} type="button" className={'nt-pick' + (picked.includes(h.id) ? ' on' : '')} aria-pressed={picked.includes(h.id)}
            onClick={() => { play('pop'); setPicked(p => (p.includes(h.id) ? p.filter(x => x !== h.id) : [...p, h.id].slice(-12))); }}>
            <HabitIcon icon={h.icon} color={h.color} size={22} /> {h.name}{picked.includes(h.id) && <Check size={14} weight="bold" />}
          </button>
        ))}
      </div>
      <p className="nt-privacy"><ShieldCheck size={16} weight="fill" /> {n ? `Sends your first name and these ${n === 1 ? 'habit' : n + ' habits'} only: the days done and missed in the last 12 weeks, and votes${sentLast ? ', and the fix you agreed last time' : ''}.` : 'Nothing is sent until you pick and press Send.'}</p>
      <button type="button" className="nt-btn" disabled={!n} onClick={() => review(true)}>{n ? `Send ${n} and review` : 'Pick a habit'}</button>
      {n > 0 && <button type="button" className="nt-link" onClick={() => review(false)}>Review on my phone only</button>}
    </div>
  );
}

function Review({ stops, fix, sent, habits, st, picked }: { stops: Stop[]; fix: Fix | null; sent: boolean; habits: Habits; st: ReturnType<typeof study>; picked: string[] }) {
  const [took, setTook] = useState(false);
  return (
    <div className="nt-card">
      {st.enough && <small className="nt-label">{st.pct}% done in the last 4 weeks</small>}
      {stops.length > 0 && <ul className="nt-finds">{stops.map((s, n) => { const e = evidence(habits, s.show); return (
        <li key={s.title + n} className={s.good ? 'good' : 'leak'}>
          <div><b>{s.title}</b>{e.due > 0 && <em>{e.done} of {e.due} done</em>}</div>
          <p>{s.say}</p>
        </li>); })}</ul>}
      {fix && <div className="nt-fix">
        <small className="nt-label">One fix</small>
        <b>{fix.text}</b>
        <p>{fix.why}</p>
        {sent && memoryOn() && <button type="button" className="nt-btn ghost" disabled={took} onClick={() => { setTook(true); play('add'); localStorage.setItem(FIX, JSON.stringify({ text: fix.text, ids: picked, day: today() })); toast('Next review, Noto checks if it worked'); }}>{took ? <><Check size={16} weight="bold" /> Deal</> : 'I’ll do it'}</button>}
      </div>}
      {!sent && <p className="nt-fine">Worked out on your phone. Nothing was sent.</p>}
    </div>
  );
}

function Ideas({ ideas }: { ideas: Idea[] }) {
  const have = useApp().habits.map(h => h.name.toLowerCase());
  return (
    <div className="nt-card nt-ideas">
      {ideas.map(i => {
        const icon = pictureOf(i), at = minutesOf(i.time), added = have.includes(i.name.toLowerCase());
        return (
          <div key={i.name} className="nt-idea">
            <HabitIcon icon={icon} color={colorFor(icon)} size={34} />
            <div>
              <b>{i.name}</b>
              <p>{i.why}</p>
              <small>{[at != null && clock(at), i.tiny && `Bad day: ${i.tiny.charAt(0).toLowerCase() + i.tiny.slice(1)}`].filter(Boolean).join(' · ')}</small>
            </div>
            {added ? <span className="nt-added"><Check size={16} weight="bold" /> Added</span>
              : <button type="button" className="nt-add" onClick={() => { if (saveHabit({ name: i.name, icon, color: colorFor(icon), at })) { play('add'); toast(`${i.name} added`); } }} aria-label={`Add ${i.name}`}><Plus size={18} weight="bold" /> Add</button>}
          </div>
        );
      })}
    </div>
  );
}

/** The exercise Noto picked, done in place: plain words, one simple circle for breathing */
function Practice({ ex, done }: { ex: Exercise; done: (extra?: string) => void }) {
  const [over, setOver] = useState(false), [n, setN] = useState(0), [pick, setPick] = useState(-1), [go, setGo] = useState(false);
  const finish = (extra?: string) => { if (over) return; setOver(true); done(extra); };
  if (over) return <div className="nt-card"><p className="nt-meta"><Check size={16} weight="bold" /> Done</p></div>;
  if (ex.kind === 'breathe') return <Breathe ex={ex} go={go} start={() => setGo(true)} finish={() => finish()} />;
  if (ex.kind === 'rewrite') return (
    <div className="nt-card">
      <small className="nt-label">The thought</small>
      <h3 className="nt-harsh">{ex.text}</h3>
      <small className="nt-label">Pick the one you can believe</small>
      <div className="nt-choices">{ex.lines.map((l, k) => <button key={l} type="button" className={pick === k ? 'on' : ''} onClick={() => { if (pick >= 0) return; setPick(k); play('bowl'); setTimeout(() => finish(` I can believe this one: "${l}".`), 900); }}>{l}</button>)}</div>
    </div>
  );
  if (ex.kind === 'release') return (
    <div className="nt-card">
      <small className="nt-label">Let this go</small>
      <motion.h3 animate={go ? { opacity: 0, y: -24 } : {}} transition={{ duration: 1.6 }}>{ex.text}</motion.h3>
      <p>Read it once. Then let it pass, like a cloud.</p>
      <button type="button" className="nt-btn" disabled={go} onClick={() => { setGo(true); play('whoosh'); setTimeout(() => finish(), 1800); }}>Let it go</button>
    </div>
  );
  const lines = ex.lines.length ? ex.lines : [ex.text];
  return (
    <div className="nt-card">
      <small className="nt-label">{n + 1} of {lines.length}</small>
      <h3>{lines[Math.min(n, lines.length - 1)]}</h3>
      <button type="button" className="nt-btn" onClick={() => { play('chimeHold'); if (n + 1 >= lines.length) finish(); else setN(n + 1); }}>{n + 1 >= lines.length ? 'Done' : 'Next'}</button>
    </div>
  );
}

function Breathe({ ex, go, start, finish }: { ex: Exercise; go: boolean; start: () => void; finish: () => void }) {
  const inn = Math.min(8, Math.max(3, ex.in || 4)), out = Math.min(10, Math.max(3, ex.out || 6)), rounds = Math.min(10, Math.max(3, ex.rounds || 5));
  const [round, setRound] = useState(0), [up, setUp] = useState(true);
  useEffect(() => {
    if (!go) return;
    if (round >= rounds) { const t = setTimeout(finish, 600); return () => clearTimeout(t); }
    const t = setTimeout(() => { if (up) setUp(false); else { setUp(true); setRound(r => r + 1); } play(up ? 'chimeOut' : 'chimeIn'); }, (up ? inn : out) * 1000);
    return () => clearTimeout(t);
  }, [go, up, round]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="nt-card nt-breathe">
      <div className="nt-circle" style={{ transform: `scale(${go && up && round < rounds ? 1 : 0.55})`, transitionDuration: `${up ? inn : out}s` }} />
      <h3>{!go ? `Breathe in for ${inn}, out for ${out}` : round >= rounds ? 'Well done' : up ? 'Breathe in' : 'Breathe out'}</h3>
      <p className="nt-meta">{go ? `${Math.min(round + 1, rounds)} of ${rounds}` : `${rounds} breaths, about ${Math.round(((inn + out) * rounds) / 60 * 2) / 2 || 1} min`}</p>
      {!go ? <button type="button" className="nt-btn" onClick={() => { play('chimeIn'); start(); }}>Begin</button>
        : <button type="button" className="nt-link" onClick={finish}>Stop</button>}
    </div>
  );
}
