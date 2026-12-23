// "Your why": the user's own words, on Today and the widget, only if they wrote some. The app has no quotes of
// its own: anyone's words but yours turn into wallpaper. Nowhere else either: on a lock screen or a 'give up?'
// moment it would read as pressure.
import { useState } from 'react';
import { Sheet } from './Sheet';
import { useApp, update } from '../lib/store';
import { syncLock } from '../lib/lock';
import { play } from '../lib/sound';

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

export function WhyEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useApp();
  const [text, setText] = useState(s.why || '');
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) { setWasOpen(open); if (open) setText(s.why || ''); }
  const save = (value: string) => {
    play('pop');
    update(d => { d.why = value.trim().replace(/\s+/g, ' ').slice(0, 120); if (d.why) d.whyOff = false; });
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
