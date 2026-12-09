// The engine under every one of Noto's powers: a live conversation where the AI also runs the
// screen. The power says what may be sent (lib/noto/ask.ts) and draws what comes back.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { ArrowClockwise } from '@phosphor-icons/react';
import { Dots, Field, keep, me, rise } from './shared';
import { NotoLive } from '../../components/NotoLive';
import type { NotoBrain } from '../../lib/noto/brain';
import { live, voiceStream, NOTO_URL, type Live, type LiveInput, type LiveTurn, type Part } from '../../lib/noto/ask';
import type { Line } from '../../lib/noto/talk-types';
import { stopClip, streamClip, voiceMode } from '../../lib/noto/speech';
import { play } from '../../lib/sound';
import { haptic } from '../../lib/native';

/** Noto says its lines, acted out: in its voice when it can, otherwise murmured */
export async function speak(brain: NotoBrain, lines: Line[], ok: () => boolean = () => true) {
  const clip = voiceMode() === 'voice' ? await streamClip(voiceStream(NOTO_URL, lines.map(l => ({ text: l.say, feel: l.feel })))).catch(() => null) : null;
  if (!ok()) { clip?.stop(); return; }
  const w = lines.map(l => l.say.length + 14), sum = w.reduce((a, b) => a + b, 0), segs = lines.map(() => ({ clip: clip!, from: 0, to: 0 }));
  const place = (dur: number, last: boolean) => { let acc = 0; segs.forEach((s, i) => { s.from = (dur * acc) / sum; acc += w[i]; s.to = i === segs.length - 1 ? (last ? dur + 0.3 : Infinity) : (dur * acc) / sum; }); };
  if (clip) { place(Math.max(clip.duration, lines.reduce((a, l) => a + l.say.length, 0) * 0.066), false); void clip.ended.then(d => place(d, true)); }
  for (let i = 0; i < lines.length && ok(); i++) await brain.say({ text: lines[i].say, feel: lines[i].feel, gesture: lines[i].move }, clip ? segs[i] : undefined);
}

export function useLive(part: Part, brain: NotoBrain) {
  const [r, setR] = useState<Live | null>(null), [busy, setBusy] = useState(false), [failed, setFailed] = useState(''), [said, setSaid] = useState('');
  const log = useRef<LiveTurn[]>([]), run = useRef(0);
  useEffect(() => () => { run.current++; brain.hush(); stopClip(); }, [brain]);
  const send = async (text: string, extra: LiveInput = {}, o: { quiet?: boolean } = {}): Promise<Live | null> => {
    const n = ++run.current, t = [...log.current, { me: true, text }];
    brain.hush(); stopClip(); brain.feel('thinking');
    setBusy(true); setFailed(''); if (!o.quiet) setSaid(text);
    const got = await live(part, { ...me(), ...extra, turns: t }).catch(() => null);
    if (n !== run.current) return null;
    setBusy(false);
    if (!got) { setFailed(text); void brain.say({ text: 'I can’t reach my brain right now.', feel: 'sorry', gesture: 'shrug' }); return null; }
    const more = [got.beat && 'SCENE: ' + got.beat.text, got.cards?.length && 'CARDS: ' + got.cards.map(c => c.name).join(', '), got.steps?.length && 'STEPS: ' + got.steps.map(s => `${s.label} (${s.minutes} min)`).join('; '), got.exercise && 'EXERCISE: ' + got.exercise.kind].filter(Boolean).join(' ');
    log.current = [...t, { me: false, text: got.lines.map(l => l.say).join(' ') + (more ? ' ' + more : '') }];
    if (part !== 'rate' && part !== 'calm') keep(got.remember);
    setR(got); play('pop');
    void speak(brain, got.lines, () => n === run.current);
    return got;
  };
  const reset = (turns: LiveTurn[] = [], reply: Live | null = null) => { run.current++; brain.hush(); stopClip(); log.current = turns; setR(reply); setBusy(false); setFailed(''); setSaid(''); };
  return { r, busy, failed, said, send, reset, log };
}
export type LiveState = ReturnType<typeof useLive>;

/** Noto in the middle, talking; what you can tap or say back underneath */
export function Convo({ brain, live: l, hello, options, onSend, placeholder, children, field = true, wear, offline, bubble, below }: { brain: NotoBrain; live: LiveState; hello?: string; options?: string[]; onSend: (s: string) => void; placeholder: string; children?: ReactNode; field?: boolean; wear?: 'crown' | null; offline?: ReactNode; bubble?: string; below?: ReactNode }) {
  const [text, setText] = useState('');
  useEffect(() => { if (!hello) return; const t = setTimeout(() => void brain.say({ text: hello, feel: 'happy', gesture: 'wave' }), 400); return () => clearTimeout(t); }, [brain, hello]);
  const go = (s: string) => { const m = s.trim(); if (!m || l.busy) return; haptic.tap(); setText(''); onSend(m); };
  const all = bubble ? [bubble] : l.r?.lines.map(x => x.say) || (hello ? [hello] : []), lines = below ? all.slice(-1) : all, opts = options || l.r?.options || [];
  return (
    <div className="nl">
      {children}
      {l.said && !below && <p className="nl-me">{l.said}</p>}
      <div className="nl-bubble" aria-live="polite">
        {l.busy ? <Dots text="" /> : l.failed ? <p>I can’t reach my brain right now. Check your internet?</p> : lines.map((s, i) => <motion.p key={s + i} {...rise(i * 0.25)}>{s}</motion.p>)}
      </div>
      <NotoLive brain={brain} size={below ? 92 : 118} className="nl-noto" wear={wear} />
      {below}
      {l.failed && !l.busy && <><button type="button" className="nx-go ghost" onClick={() => go(l.failed)}><ArrowClockwise size={20} weight="bold" /> Try again</button>{offline}</>}
      {!l.busy && !l.failed && opts.length > 0 && <div className="nl-opts">{opts.map((o, i) => <motion.button key={o} type="button" {...rise(0.15 + i * 0.07)} onClick={() => { play('pop'); go(o); }}>{o}</motion.button>)}</div>}
      {field && !l.busy && !l.failed && <Field value={text} onChange={setText} onSend={() => go(text)} placeholder={placeholder} label={placeholder} />}
    </div>
  );
}
