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

/** Sentences, so each stays on one line if it fits */
const parts = (line: string) => (line.match(/[^.?!]+[.?!]+/g) || [line]).map(t => t.trim());

/** The line on Today, small and quiet beside the streak: tap to edit */
export function WhyLine() {
  const s = useApp();
  const [open, setOpen] = useState(false);
  const own = !!(s.why || '').trim(), line = lineFor(today());
  const long = own && s.why!.trim().length > 60; // a long one gets smaller, and three lines at most: the habits are what matter here
  return (
    <>
      <button type="button" className={'why' + (long ? ' long' : '')} onClick={() => { play('tap'); setOpen(true); }} aria-label={own ? 'Edit your note to self' : 'Write your note to self'}>
        <span className="why-mark" aria-hidden="true">“</span>
        <span className="why-text">{own ? s.why : parts(line).map((t, i, all) => (
          // not their own yet: a small pencil, kept beside the last word
          <Fragment key={i}>{i > 0 && ' '}<span className="why-part">{i < all.length - 1 ? t : <>{t.replace(/\S+$/, '')}<span className="nowrap">{t.match(/\S+$/)?.[0]}<PencilSimple className="why-pen" size={14} weight="bold" aria-hidden="true" /></span></>}</span></Fragment>
        ))}</span>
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
        <textarea className="field big why-field" rows={2} maxLength={90} autoFocus placeholder={lineFor(today())} value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save(text); } }} />
        <button type="button" className="btn big block" onClick={() => save(text)}>Save</button>
        {(s.why || '').trim() && <button type="button" className="btn block ghost" onClick={() => save('')}>Show a new line every day</button>}
      </div>
    </Sheet>
  );
}

/** Big version for the hard moments */
