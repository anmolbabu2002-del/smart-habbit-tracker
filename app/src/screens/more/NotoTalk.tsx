// Talk to Noto: face to face with the living character. Pick a ritual (plan my day, evening
// debrief, I'm stuck) or just talk; Noto acts out every reply and hands you cards to tap.
// Private by design: only what you type here (plus your first name, the ritual, the part of the
// day and Noto's own notes) is sent, through lib/noto/ask.ts. Never your habits or other data.
import { useEffect, useRef, useState } from 'react';
import { PaperPlaneRight, Microphone, GearSix, NotePencil, X, ArrowCounterClockwise, Sun, MoonStars, Lightning, ChatCircle, Check } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { Page } from './Page';
import { Sheet } from '../../components/Sheet';
import { NotoLive, NotoCaption, useNotoBrain } from '../../components/NotoLive';
import { NotoCard, PlanCard, keptPlan, firstName, type CardDone } from '../../components/NotoCards';
import { askNoto, dayPartOf, voiceFor, voiceStream, NOTO_URL, type Ritual } from '../../lib/noto/ask';
import type { Card, Line } from '../../lib/noto/talk-types';
import { REACT, pick } from '../../lib/noto/reactions';
import { notoDay } from '../../lib/noto/day';
import { forget, forgetAll, memoryOn, notes as keptNotes, remember, setMemory, type Note } from '../../lib/noto/memory';
import { cachedVoice, canListen, keepVoice, listenOnce, playClip, setVoiceMode, streamClip, voiceMode, type Clip, type VoiceMode } from '../../lib/noto/speech';
import { play } from '../../lib/sound';

type Turn = { id: number; role: 'user' | 'model'; text: string; cards?: Card[]; failed?: boolean; noted?: string[] };
type Saved = { day: string; ritual: Ritual; turns: Turn[] };

const VOICES: { id: VoiceMode; label: string; sub: string }[] = [
  { id: 'voice', label: 'Voice', sub: 'Noto talks out loud, with feeling' },
  { id: 'murmur', label: 'Murmur', sub: 'Cute little sounds instead of words' },
  { id: 'off', label: 'Silent', sub: 'Just the speech bubble' }
];

const RITUALS: { id: Ritual; title: string; sub: string; icon: typeof Sun; tone: string }[] = [
  { id: 'huddle', title: 'Plan my day', sub: 'Tell Noto everything, get a plan', icon: Sun, tone: 'orange' },
  { id: 'debrief', title: 'Evening debrief', sub: 'Wins, slips, tomorrow’s first step', icon: MoonStars, tone: 'purple' },
  { id: 'stuck', title: 'I’m stuck', sub: 'Get unstuck in two minutes', icon: Lightning, tone: 'yellow' },
  { id: 'chat', title: 'Just talk', sub: 'Anything on your mind', icon: ChatCircle, tone: 'blue' }
];

// Noto opens each ritual itself, on the phone (nothing is sent until you reply)
const OPENERS: Record<Ritual, Line[]> = {
  huddle: [{ say: 'Huddle time! Tell me everything on your plate today.', feel: 'excited', move: 'jump' }, { say: 'Messy is fine. I love a good brain dump.', feel: 'wink', move: 'none' }],
  debrief: [{ say: 'Debrief time. Let’s look at your day together.', feel: 'happy', move: 'nod' }, { say: 'First: what went well today? Even a small thing counts.', feel: 'love', move: 'none' }],
  stuck: [{ say: 'Stuck? Happens to the best notebooks.', feel: 'determined', move: 'flex' }, { say: 'What’s the thing you can’t make yourself start?', feel: 'thinking', move: 'none' }],
  chat: [{ say: 'I’m all ears. Well, all pages.', feel: 'joy', move: 'wave' }, { say: 'What’s on your mind?', feel: 'happy', move: 'none' }]
};

const today = () => new Date().toDateString();
function load(): Saved | null {
  try { const s = JSON.parse(localStorage.getItem('notoTalk') || 'null'); return s && s.day === today() && Array.isArray(s.turns) ? s : null; } catch { return null; }
}
let nextId = Date.now();
const toSpeech = (lines: Line[]) => lines.map(l => ({ text: l.say, feel: l.feel }));
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

// Lines Noto says often get their voice in the background, one request at a time and well
// spaced (the free voice allows only a few a minute), then kept on the phone for next time.
const waiting: Line[][] = [];
let fetching = false;
function voiceLater(lines: Line[]) {
  const key = JSON.stringify(toSpeech(lines));
  if (waiting.some(w => JSON.stringify(toSpeech(w)) === key)) return;
  waiting.push(lines);
  if (fetching) return;
  fetching = true;
  void (async () => {
    while (waiting.length) {
      const next = waiting.shift()!;
      const b64 = await voiceFor(NOTO_URL, toSpeech(next));
      if (b64) await keepVoice(toSpeech(next), b64);
      await sleep(b64 ? 22000 : 60000);
    }
    fetching = false;
  })();
}

export function NotoTalk({ onBack }: { onBack: () => void }) {
  const brain = useNotoBrain();
  const saved = useRef(load()).current;
  const [ritual, setRitual] = useState<Ritual | null>(saved?.ritual ?? null);
  const [turns, setTurns] = useState<Turn[]>(saved?.turns ?? []);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [voice, setVoice] = useState<VoiceMode>(voiceMode);
  const [hears, setHears] = useState(false);
  const [listening, setListening] = useState(false);
  const [mem, setMem] = useState(memoryOn);
  const [memNotes, setMemNotes] = useState<Note[]>(keptNotes);
  const [plan] = useState(keptPlan);
  const [day] = useState(() => notoDay());
  const end = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const speaking = useRef(false);

  useEffect(() => { alive.current = true; return () => { alive.current = false; brain.hush(); }; }, [brain]);
  useEffect(() => { void canListen().then(setHears); }, []);
  useEffect(() => { try { localStorage.setItem('notoTalk', JSON.stringify({ day: today(), ritual, turns: turns.slice(-60) })); } catch { /* full */ } }, [ritual, turns]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [turns.length, busy]);

  // hello: a greeting that fits the time of day (on the phone, nothing sent)
  useEffect(() => {
    const n = firstName();
    const t = setTimeout(() => {
      const hi: Line = saved?.turns.length ? { say: `Welcome back${n ? ', ' + n : ''}! Where were we?`, feel: 'joy', move: 'wave' } : { say: day.hello.text, feel: day.hello.feel || 'happy', move: day.hello.gesture || 'none' };
      void sayOwn([hi]);
    }, 380);
    return () => clearTimeout(t);
  }, [brain, saved, day]);

  /** Noto says lines one after another, each acted out: in its voice when there's a clip for
   *  them (split across the lines by length), otherwise murmured. Optionally adds them to the
   *  conversation (with any cards and notes on the last one). */
  async function perform(lines: Line[], o: { b64?: string; clip?: Clip | null; log?: boolean; cards?: Card[]; noted?: string[] } = {}) {
    speaking.current = true;
    const clip: Clip | null = o.clip ?? (o.b64 ? await playClip(o.b64) : null);
    // each line's stretch of the clip, by length; a streamed clip's length is guessed (about 66 ms a
    // letter) until the last piece arrives, then corrected
    const weight = lines.map(l => l.say.length + 14), sum = weight.reduce((a, b) => a + b, 0);
    const segs = lines.map(() => ({ clip: clip!, from: 0, to: 0 }));
    const place = (dur: number, final: boolean) => {
      let acc = 0;
      segs.forEach((s, i) => { s.from = (dur * acc) / sum; acc += weight[i]; s.to = i === segs.length - 1 ? (final ? dur + 0.3 : Infinity) : (dur * acc) / sum; });
    };
    if (clip) { place(Math.max(clip.duration, lines.reduce((a, l) => a + l.say.length, 0) * 0.066), false); void clip.ended.then(d => place(d, true)); }
    for (let i = 0; i < lines.length; i++) {
      if (!alive.current) return;
      const l = lines[i], last = i === lines.length - 1;
      if (o.log !== false) setTurns(ts => [...ts, { id: nextId++, role: 'model', text: l.say, cards: last && o.cards?.length ? o.cards : undefined, noted: last && o.noted?.length ? o.noted : undefined }]);
      await brain.say({ text: l.say, feel: l.feel, gesture: l.move }, clip ? segs[i] : undefined);
    }
    speaking.current = false;
  }

  /** Noto's own fixed lines (greetings, openers): its voice if kept on the phone, otherwise a
   *  murmur now and the voice fetched quietly for next time */
  async function sayOwn(lines: Line[], log = false) {
    let b64 = '';
    if (voiceMode() === 'voice') { b64 = await cachedVoice(toSpeech(lines)); if (!b64) voiceLater(lines); }
    if (alive.current) await perform(lines, { b64, log });
  }

  function begin(r: Ritual) {
    play('tap');
    brain.hush();
    setRitual(r);
    setTurns([]);
    void sayOwn(OPENERS[r], true);
  }

  async function send(msg = text) {
    const m = msg.trim();
    if (!m || busy) return;
    play('pop');
    setText('');
    const r = ritual ?? 'chat';
    if (!ritual) setRitual('chat');
    const history = turns.filter(t => !t.failed).map(t => ({ role: t.role, text: t.text }));
    setTurns(ts => [...ts.filter(t => !t.failed), { id: nextId++, role: 'user', text: m }]);
    setBusy(true);
    brain.hush();
    brain.feel('thinking');
    try {
      const reply = await askNoto(NOTO_URL, { message: m, name: firstName(), ritual: r, dayPart: dayPartOf(new Date().getHours()), history, memory: mem, notes: mem ? keptNotes().map(n => n.text) : [] });
      if (!alive.current) return;
      const noted = remember(reply.remember);
      if (noted.length) setMemNotes(keptNotes());
      // Noto's voice for the reply, streamed: it starts talking as soon as the first sound arrives
      // (it murmurs if there's none)
      const clip = voiceMode() === 'voice' ? await streamClip(voiceStream(NOTO_URL, toSpeech(reply.lines))) : null;
      if (!alive.current) { clip?.stop(); return; }
      brain.feel('happy');
      setBusy(false);
      await perform(reply.lines, { clip, cards: reply.cards, noted });
    } catch {
      if (!alive.current) return;
      setBusy(false);
      brain.feel('happy');
      setTurns(ts => [...ts, { id: nextId++, role: 'model', text: 'I can’t reach my brain right now. Check your internet and try again?', failed: true }]);
      void brain.say({ text: 'I can’t reach my brain right now. Check your internet?', feel: 'sorry', gesture: 'shrug' });
    }
  }

  // talk instead of typing: Noto leans in and listens; what you said is sent like a typed message
  async function hear() {
    if (busy || listening) return;
    play('tap');
    setListening(true);
    brain.hush();
    brain.feel('listening');
    let said = '';
    try { said = await listenOnce(ritual === 'huddle' ? 'Tell Noto everything on your plate' : 'Talk to Noto'); } catch { said = ''; }
    if (!alive.current) return;
    setListening(false);
    brain.feel('happy');
    if (said) void send(said);
    else void brain.say({ text: 'I didn’t catch that. Try again?', feel: 'confused', gesture: 'shrug' });
  }

  const done: CardDone = (what, detail) => {
    if (what === 'habit') void brain.say({ text: `${detail}, added! I’ll cheer when you tick it.`, feel: 'proud', gesture: 'clap' });
    if (what === 'plan') void brain.say({ text: 'Plan kept. Look at us, organised!', feel: 'starstruck', gesture: 'jump' });
  };

  const react = (what: string) => { const l = REACT[what]; if (l && !busy && !speaking.current) void brain.say(pick(l)); };
  const fresh = () => { play('whoosh'); brain.hush(); setTurns([]); setRitual(null); setInfoOpen(false); void sayOwn([{ say: 'Fresh page! What shall we do?', feel: 'happy', move: 'spin' }]); };
  const tod = new Date().getHours();
  const suggested: Ritual = tod >= 18 || tod < 5 ? 'debrief' : tod < 12 ? 'huddle' : 'stuck';

  return (
    <Page title="Noto" onBack={onBack} className="noto-page talk"
      action={<>
        <button type="button" className="rd-ic" onClick={() => { play('tap'); setInfoOpen(true); }} aria-label="Noto settings"><GearSix size={24} weight="bold" /></button>
      </>}>
      <div className="noto-stage talk">
        <NotoCaption brain={brain} />
        <NotoLive brain={brain} size={turns.length ? 128 : 168} onReact={react} wear={day.wear} />
      </div>

      {!ritual && !turns.length ? (
        <div className="rituals">
          {plan && <PlanCard items={plan.items} start={plan.start} pinned />}
          {RITUALS.map(r => (
            <button key={r.id} type="button" className={'card ritual' + (r.id === suggested ? ' hot' : '')} onClick={() => begin(r.id)}>
              <span className={'set-ico ' + r.tone}><r.icon size={22} weight="fill" /></span>
              <span className="ritual-text"><b>{r.title}</b><small>{r.sub}</small></span>
            </button>
          ))}
        </div>
      ) : (
        <div className="talk-log">
          {turns.map(t => (
            <motion.div key={t.id} className={'tl ' + t.role + (t.failed ? ' failed' : '')} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <p>{t.text}</p>
              {t.cards?.map((c, i) => <NotoCard key={i} card={c} onDone={done} />)}
              {t.noted?.map(n => <span key={n} className="tl-noted"><NotePencil size={14} weight="fill" /> Noto will remember: {n}</span>)}
            </motion.div>
          ))}
          <AnimatePresence>{busy && <motion.div className="tl model typing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><i /><i /><i /></motion.div>}</AnimatePresence>
          <div ref={end} />
        </div>
      )}

      <form className="composer talk" onSubmit={e => { e.preventDefault(); void send(); }}>
        <textarea rows={1} value={text} maxLength={2000} placeholder={ritual === 'huddle' ? 'Everything on your plate today…' : 'Talk to Noto…'}
          onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} />
        {hears && !text.trim()
          ? <button type="button" className={'btn round mic' + (listening ? ' on' : '')} disabled={busy} onClick={() => void hear()} aria-label="Talk to Noto"><Microphone size={22} weight="fill" /></button>
          : <button type="submit" className="btn round" disabled={!text.trim() || busy} aria-label="Send"><PaperPlaneRight size={22} weight="fill" /></button>}
      </form>

      <Sheet open={infoOpen} onClose={() => setInfoOpen(false)} title="Noto">
        <p className="sheet-label">Noto’s voice</p>
        <div className="card list">
          {VOICES.map(v => (
            <button key={v.id} type="button" className={'task style-pick' + (voice === v.id ? ' on' : '')} onClick={() => { play('toggle'); setVoice(v.id); setVoiceMode(v.id); if (v.id !== 'off') void sayOwn([{ say: v.id === 'voice' ? 'Hi! This is my voice!' : 'Mm hm hmm!', feel: 'joy', move: 'bounce' }]); }}>
              <span className="task-text"><b>{v.label}</b><small>{v.sub}</small></span>{voice === v.id && <Check size={20} weight="bold" />}
            </button>
          ))}
        </div>
        <p className="sheet-label">Memory</p>
        <div className="card list">
          <button type="button" className="set-row" onClick={() => { play('toggle'); const on = !mem; setMem(on); setMemory(on); }}>
            <span className="set-ico purple"><NotePencil size={22} weight="fill" /></span>
            <span className="set-text"><b>Let Noto remember</b><small>Short notes like “Exam on Friday”, kept on this phone and sent along when you talk to Noto</small></span>
            <span className={'switch' + (mem ? ' on' : '')} aria-hidden="true"><i /></span>
          </button>
          {memNotes.map(n => (
            <div key={n.at} className="task mem-note">
              <span className="task-text"><b>{n.text}</b><small>{new Date(n.at).toLocaleDateString()}</small></span>
              <button type="button" className="rd-ic" aria-label={'Forget ' + n.text} onClick={() => { play('whoosh'); forget(n.at); setMemNotes(keptNotes()); }}><X size={18} weight="bold" /></button>
            </div>
          ))}
          {mem && !memNotes.length && <p className="fine mem-empty">Nothing yet. Tell Noto about a goal or a deadline and it’ll keep a note.</p>}
          {memNotes.length > 0 && <button type="button" className="link mem-forget" onClick={() => { play('whoosh'); forgetAll(); setMemNotes([]); }}>Forget everything</button>}
        </div>
        <button type="button" className="btn block ghost noto-fresh" onClick={fresh}><ArrowCounterClockwise size={18} weight="bold" /> Start a new conversation</button>
      </Sheet>
    </Page>
  );
}
