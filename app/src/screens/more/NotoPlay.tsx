// Meet Noto: the living character on its own stage. Poke it, hold it, drag it, shake the phone,
// try every feeling and move, and hear it talk. The conversation is built on top of this.
import { useEffect, useReducer, useRef, useState } from 'react';
import { ChatCircleDots, PaperPlaneRight } from '@phosphor-icons/react';
import { Page } from './Page';
import { NotoLive, useNotoBrain } from '../../components/NotoLive';
import { EXPRESSIONS, type ExpressionId, type Gesture } from '../../lib/noto/face';
import type { NotoBrain, Say } from '../../lib/noto/brain';
import { getState } from '../../lib/store';
import { play } from '../../lib/sound';

const MOVES: { g: Gesture; label: string }[] = [
  { g: 'wave', label: 'Wave' }, { g: 'jump', label: 'Jump' }, { g: 'dance', label: 'Dance' }, { g: 'spin', label: 'Spin' },
  { g: 'nod', label: 'Nod' }, { g: 'shake', label: 'Shake head' }, { g: 'flex', label: 'Flex' }, { g: 'shrug', label: 'Shrug' },
  { g: 'clap', label: 'Clap' }, { g: 'facepalm', label: 'Facepalm' }
];

const first = () => (getState().name || '').trim().split(/\s+/)[0];

const LINES = (): Say[] => [
  { text: `Hi${first() ? ' ' + first() : ''}! I'm Noto. Poke me, I dare you.`, feel: 'joy', gesture: 'wave' },
  { text: 'You did all your habits today? That is amazing!', feel: 'starstruck', gesture: 'jump' },
  { text: 'Hmm. What if we start with just two minutes?', feel: 'thinking' },
  { text: 'Oh no. You skipped the gym again, didn\'t you?', feel: 'annoyed', gesture: 'shake' },
  { text: 'Ten more minutes. You can do this. I believe in you!', feel: 'determined' },
  { text: 'Okay, okay. I may have eaten a page or two.', feel: 'embarrassed' }
];

// what Noto says when you play with it (picked at random, never the same twice in a row)
const REACT: Record<string, Say[]> = {
  giggle: [{ text: 'Hehe!', quiet: false }, { text: 'That tickles!' }, { text: 'Hey!' }],
  flustered: [{ text: 'Okay, okay!' }, { text: 'Stop it, I\'m blushing!' }],
  cross: [{ text: 'Enough poking!' }, { text: 'I\'m a notebook, not a button!' }],
  woke: [{ text: 'Huh? I wasn\'t sleeping!' }],
  hug: [{ text: 'Aww. Hug!' }, { text: 'I like you too.' }],
  dropped: [{ text: 'Whee!' }, { text: 'Again!' }],
  flung: [{ text: 'Whoa. The room is spinning.' }],
  shaken: [{ text: 'Earthquake!' }, { text: 'My pages! My pages!' }]
};
let lastLine = '';
function pick(list: Say[]) {
  const opts = list.filter(l => l.text !== lastLine);
  const l = (opts.length ? opts : list)[Math.floor(Math.random() * (opts.length || list.length))];
  lastLine = l.text;
  return l;
}

function Caption({ brain }: { brain: NotoBrain }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => brain.subscribe(redraw), [brain]);
  const text = brain.caption.slice(0, brain.captionShown);
  return <div className={'noto-say' + (brain.caption ? ' on' : '')} aria-live="polite">{text}<span className="noto-say-rest">{brain.caption.slice(text.length)}</span></div>;
}

export function NotoPlay({ onBack, onChat }: { onBack: () => void; onChat: () => void }) {
  const brain = useNotoBrain();
  const [mine, setMine] = useState('');
  const [mood, setMood] = useState<ExpressionId>('happy');

  useEffect(() => { const t = setTimeout(() => brain.say(LINES()[0]), 450); return () => { clearTimeout(t); brain.hush(); }; }, [brain]);

  // a new kind of reaction speaks over the last one; more of the same waits its turn
  const lastReact = useRef('');
  const react = (what: string) => {
    const l = REACT[what];
    if (!l || (brain.talking && lastReact.current === what)) return;
    lastReact.current = what;
    void brain.say(pick(l));
  };
  const feel = (id: ExpressionId) => { play('tap'); setMood(id); brain.feel(id, 3200); };
  const say = (s: Say) => { void brain.say(s); };

  return (
    <Page title="Noto" onBack={onBack} className="noto-page"
      action={<button type="button" className="rd-ic" onClick={() => { play('tap'); onChat(); }} aria-label="Chat with Noto"><ChatCircleDots size={24} weight="bold" /></button>}>
      <div className="noto-stage">
        <Caption brain={brain} />
        <NotoLive brain={brain} size={210} onReact={react} />
        <p className="noto-hint">Poke, hold or drag Noto. Shake your phone.</p>
      </div>

      <h2 className="noto-h">Feelings</h2>
      <div className="chips wrap noto-chips">
        {(Object.keys(EXPRESSIONS) as ExpressionId[]).map(id => (
          <button key={id} type="button" className={'chip' + (mood === id ? ' on' : '')} onClick={() => feel(id)}>{EXPRESSIONS[id].label}</button>
        ))}
      </div>

      <h2 className="noto-h">Moves</h2>
      <div className="chips wrap noto-chips">
        {MOVES.map(m => <button key={m.g} type="button" className="chip" onClick={() => { play('tap'); brain.gesture(m.g); }}>{m.label}</button>)}
      </div>

      <h2 className="noto-h">Talk</h2>
      <div className="noto-lines">
        {LINES().map(l => <button key={l.text} type="button" className="card noto-line" onClick={() => say(l)}>{l.text}</button>)}
      </div>
      <form className="noto-mine" onSubmit={e => { e.preventDefault(); const t = mine.trim(); if (t) { say({ text: t.slice(0, 160) }); setMine(''); } }}>
        <input className="field" value={mine} maxLength={160} placeholder="Type a line for Noto to say" onChange={e => setMine(e.target.value)} />
        <button type="submit" className="btn round" disabled={!mine.trim()} aria-label="Say it"><PaperPlaneRight size={22} weight="fill" /></button>
      </form>
      <p className="fine noto-fine">Noto's voice is made on your phone. Nothing on this page is sent anywhere.</p>
    </Page>
  );
}
