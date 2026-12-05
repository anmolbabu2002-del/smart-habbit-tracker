// "Your why": one line in the user's own words, big on Today and on the widget. Nowhere else:
// on a lock screen or a 'give up?' moment it would read as pressure.
import { useState } from 'react';
import { PencilSimple } from '@phosphor-icons/react';
import { Sheet } from './Sheet';
import { useApp, update } from '../lib/store';
import { WHY_DEFAULT } from '../lib/why';
import { syncLock } from '../lib/lock';
import { play } from '../lib/sound';

/** The line on Today: tap to edit */
export function WhyLine() {
  const s = useApp();
  const [open, setOpen] = useState(false);
  const own = !!(s.why || '').trim();
  // longer lines get smaller, so even the longest (120 letters) stays about three lines
  const len = own ? s.why!.trim().length : 0, size = len > 85 ? ' long' : len > 50 ? ' mid' : '';
  return (
    <>
      <button type="button" className={'why' + (own ? ' own' : '') + size} onClick={() => { play('tap'); setOpen(true); }} aria-label={own ? 'Edit your note to self' : 'Write your note to self'}>
        <span className="why-mark" aria-hidden="true">“</span>
        {own ? <span className="why-text">{s.why}</span> : (
          // the default line, with a small pencil kept on the same line as its last word
          <span className="why-text">{WHY_DEFAULT.replace(/\S+$/, '')}<span className="nowrap">{WHY_DEFAULT.match(/\S+$/)?.[0]}<PencilSimple className="why-pen" size={14} weight="bold" aria-hidden="true" /></span></span>
        )}
      </button>
      <WhyEditor open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function WhyEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useApp();
  const [text, setText] = useState(s.why || '');
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) { setWasOpen(open); if (open) setText(s.why || ''); }
  const save = (value: string) => {
    play('pop');
    update(d => { d.why = value.trim().replace(/\s+/g, ' ').slice(0, 120); });
    syncLock();
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Note to self">
      <div className="editor">
        <p className="why-help">Anything you want to see every day: a reason, a quote, a reminder. It sits at the top of Today and on your home screen widget.</p>
        <textarea className="field big why-field" rows={2} maxLength={120} autoFocus placeholder={WHY_DEFAULT} value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save(text); } }} />
        <button type="button" className="btn big block" onClick={() => save(text)}>Save</button>
        {(s.why || '').trim() && <button type="button" className="btn block ghost" onClick={() => save('')}>Use the default line</button>}
      </div>
    </Sheet>
  );
}

/** Big version for the hard moments */
