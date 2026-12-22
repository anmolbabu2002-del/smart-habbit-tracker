// "Your why": the user's own words, on Today (until the day is done) and the widget. Once every habit is done, the
// day's line takes its place: a small thing earned. No words of their own yet: just the date until then. Nowhere else:
// on a lock screen or a 'give up?' moment it would read as pressure.
import { Fragment, useState } from 'react';
import { Sheet } from './Sheet';
import { useApp, update } from '../lib/store';
import { earnedFor } from '../lib/quotes';
import { today } from '../lib/dates';
import { syncLock } from '../lib/lock';
import { play } from '../lib/sound';

/** Sentences, so each stays on one line if it fits */
const parts = (line: string) => (line.match(/[^.?!]+[.?!]+/g) || [line]).map(t => t.trim());

/** Your own line on Today, small and quiet beside the streak: tap to edit */
export function WhyLine() {
  const s = useApp();
  const [open, setOpen] = useState(false);
  const long = (s.why || '').trim().length > 60; // a long one gets smaller, and three lines at most: the habits are what matter here
  return (
    <>
      <button type="button" className={'why' + (long ? ' long' : '')} onClick={() => { play('tap'); setOpen(true); }} aria-label="Edit your note to self">
        <span className="why-mark" aria-hidden="true">“</span>
        <span className="why-text">{s.why}</span>
      </button>
      <WhyEditor open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** The day's line, once every habit is done: a different one each day, about what you just did */
export function EarnedLine() {
  return (
    <div className="why earned">
      <span className="why-mark" aria-hidden="true">“</span>
      <span className="why-text">{parts(earnedFor(today())).map((t, i) => <Fragment key={i}>{i > 0 && ' '}<span className="why-part">{t}</span></Fragment>)}</span>
    </div>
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
        <p className="why-help">Add your personal touch: the line that pulls you forward, in your own words. It stays on Today and your widget.</p>
        <textarea className="field big why-field" rows={2} maxLength={90} autoFocus placeholder="e.g. Build the company I’d want to work for." value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save(text); } }} />
        <button type="button" className="btn big block" onClick={() => save(text)}>Save</button>
      </div>
    </Sheet>
  );
}

/** Big version for the hard moments */
