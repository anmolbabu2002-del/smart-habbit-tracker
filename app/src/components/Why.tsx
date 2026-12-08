// "Your why": a new line every day, or one in the user's own words. On Today and on the widget, nowhere else:
// on a lock screen or a 'give up?' moment it would read as pressure.
import { Fragment, useState } from 'react';
import { PencilSimple } from '@phosphor-icons/react';
import { Sheet } from './Sheet';
import { useApp, update } from '../lib/store';
import { lineFor } from '../lib/quotes';
import { today } from '../lib/dates';
import { syncLock } from '../lib/lock';
import { play } from '../lib/sound';

/** The line on Today: tap to edit */
export function WhyLine() {
  const s = useApp();
  const [open, setOpen] = useState(false);
  const own = !!(s.why || '').trim(), line = lineFor(today());
  // longer lines get smaller, so even the longest (120 letters) stays about three lines
  const len = own ? s.why!.trim().length : 0, size = len > 85 ? ' long' : len > 50 ? ' mid' : '';
  return (
    <>
      <button type="button" className={'why' + (own ? ' own' : '') + size} onClick={() => { play('tap'); setOpen(true); }} aria-label={own ? 'Edit your note to self' : 'Write your note to self'}>
        <span className="why-mark" aria-hidden="true">“</span>
        {own ? <span className="why-text">{s.why}</span> : (
          // today's line: a sentence stays on one line if it fits, and the small pencil stays with the last word
          <span className="why-text">{(line.match(/[^.?!]+[.?!]+\s*/g) || [line]).map((t, i, all) => i < all.length - 1 ? <Fragment key={i}><span className="why-part">{t.trim()}</span>{' '}</Fragment> : <span key={i} className="why-part">{t.replace(/\S+$/, '')}<span className="nowrap">{line.match(/\S+$/)?.[0]}<PencilSimple className="why-pen" size={14} weight="bold" aria-hidden="true" /></span></span>)}</span>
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
        <p className="why-help">Today and your widget show a new line every day. Write your own here and it stays instead.</p>
        <textarea className="field big why-field" rows={2} maxLength={120} autoFocus placeholder={lineFor(today())} value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save(text); } }} />
        <button type="button" className="btn big block" onClick={() => save(text)}>Save</button>
        {(s.why || '').trim() && <button type="button" className="btn block ghost" onClick={() => save('')}>Show a new line every day</button>}
      </div>
    </Sheet>
  );
}

/** Big version for the hard moments */
