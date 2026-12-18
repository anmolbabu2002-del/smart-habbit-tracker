// Noto's settings: how it sounds, and what it remembers.
import { useEffect, useState, type ReactNode } from 'react';
import { Check, NotePencil, X, HandPointing } from '@phosphor-icons/react';
import { Sheet } from './Sheet';
import type { NotoBrain } from '../lib/noto/brain';
import { forget, forgetAll, memoryOn, notes, setMemory } from '../lib/noto/memory';
import { setVoiceMode, voiceMode, type VoiceMode } from '../lib/noto/speech';
import { play } from '../lib/sound';
import { setVisitsOn, visitsOn } from '../lib/visit';

const VOICES: { id: VoiceMode; label: string; sub: string }[] = [
  { id: 'voice', label: 'Voice', sub: 'Noto talks out loud, with feeling' },
  { id: 'murmur', label: 'Murmur', sub: 'Cute little sounds instead of words' },
  { id: 'off', label: 'Silent', sub: 'Just the speech bubble' }
];

export function NotoSettings({ open, onClose, brain, children }: { open: boolean; onClose: () => void; brain: NotoBrain; children?: ReactNode }) {
  const [voice, setVoice] = useState(voiceMode), [mem, setMem] = useState(memoryOn), [list, setList] = useState(notes), [visits, setVisits] = useState(visitsOn);
  useEffect(() => { if (open) { setVoice(voiceMode()); setMem(memoryOn()); setList(notes()); setVisits(visitsOn()); } }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title="Noto">
      <p className="sheet-label">Noto’s voice</p>
      <div className="card list">
        {VOICES.map(v => (
          <button key={v.id} type="button" className={'task style-pick' + (voice === v.id ? ' on' : '')} onClick={() => { play('toggle'); setVoice(v.id); setVoiceMode(v.id); if (v.id !== 'off') void brain.say({ text: v.id === 'voice' ? 'Okay, I’ll talk to you!' : 'Little noises it is.', feel: 'joy', gesture: 'nod' }); }}>
            <span className="task-text"><b>{v.label}</b><small>{v.sub}</small></span>{voice === v.id && <Check size={20} weight="bold" />}
          </button>
        ))}
      </div>
      <p className="sheet-label">Visits</p>
      <div className="card list">
        <button type="button" className="set-row" onClick={() => { play('toggle'); const on = !visits; setVisits(on); setVisitsOn(on); }}>
          <span className="set-ico orange"><HandPointing size={22} weight="fill" /></span>
          <span className="set-text"><b>Noto points out what’s next</b><small>Now and then, Noto hops over to a habit you haven’t done yet</small></span>
          <span className={'switch' + (visits ? ' on' : '')} aria-hidden="true"><i /></span>
        </button>
      </div>
      <p className="sheet-label">Memory</p>
      <div className="card list">
        <button type="button" className="set-row" onClick={() => { play('toggle'); const on = !mem; setMem(on); setMemory(on); }}>
          <span className="set-ico purple"><NotePencil size={22} weight="fill" /></span>
          <span className="set-text"><b>Let Noto remember</b><small>Short notes like “Exam on Friday”, kept on this phone and sent along when you talk about your goals</small></span>
          <span className={'switch' + (mem ? ' on' : '')} aria-hidden="true"><i /></span>
        </button>
        {list.map(n => (
          <div key={n.at + n.text} className="task mem-note">
            <span className="task-text"><b>{n.text}</b><small>{new Date(n.at).toLocaleDateString()}</small></span>
            <button type="button" className="rd-ic" aria-label={'Forget ' + n.text} onClick={() => { play('whoosh'); forget(n.at); setList(notes()); }}><X size={18} weight="bold" /></button>
          </div>
        ))}
        {mem && !list.length && <p className="fine mem-empty">Nothing yet. Tell Noto about a goal or a deadline and it’ll keep a note.</p>}
        {list.length > 0 && <button type="button" className="link mem-forget" onClick={() => { play('whoosh'); forgetAll(); setList([]); }}>Forget everything</button>}
      </div>
      {children}
    </Sheet>
  );
}
