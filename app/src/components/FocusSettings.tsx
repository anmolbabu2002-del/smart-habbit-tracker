// Focus settings (the gear on Focus): two choices. How much locks (social apps, the whole phone, or
// full lock: Home is blocked too), and what's silenced (each step adds to the one before).
// Silencing needs Android's "Do Not Disturb access": asked for only when chosen, in one step, and
// switched on by itself once allowed.
import { useEffect, useState } from 'react';
import { BellSlash, LockSimple, ArrowSquareOut } from '@phosphor-icons/react';
import { Sheet } from './Sheet';
import { update, useApp } from '../lib/store';
import { lockStatus, openDndAccess, syncLock } from '../lib/lock';
import { isNative } from '../lib/native';
import { play } from '../lib/sound';
import { toast } from '../lib/celebrate';

const LOCKS = [
  { name: 'Social apps', text: 'Only social apps lock until the timer ends.', set: { wholePhone: false, fullLock: false } },
  { name: 'All apps', text: 'Every app locks until the timer ends.', set: { wholePhone: true, fullLock: false } },
  { name: 'Full lock', text: 'Even Home stops working. To leave early, press Back 10 times. Android asks you to confirm when you start.', set: { wholePhone: true, fullLock: true } }
];
const QUIET = [
  { name: 'Off', text: 'Your phone rings and buzzes as usual.', set: { silence: false } },
  { name: 'Alerts', text: 'Notifications stay hidden and silent. Calls and alarms still ring.', set: { silence: true, blockCalls: false, blockAlarms: false } },
  { name: '+ Calls', text: 'Notifications and calls stay silent. Alarms still ring.', set: { silence: true, blockCalls: true, blockAlarms: false } },
  { name: '+ Alarms', text: 'Everything stays silent, even alarms you’ve set.', set: { silence: true, blockCalls: true, blockAlarms: true } }
];

export function FocusSettings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useApp(), f = s.focus;
  const [dnd, setDnd] = useState(true);
  const [asking, setAsking] = useState(0); // the silence choice waiting for Android's permission
  const set = (patch: Partial<typeof f>) => { update(d => { Object.assign(d.focus, patch); }); syncLock(); };
  const lock = f.wholePhone === false ? 0 : f.fullLock ? 2 : 1;
  const quiet = !f.silence || !dnd ? 0 : !f.blockCalls ? 1 : f.blockAlarms ? 3 : 2;

  // check the permission when the sheet opens, and again on coming back from Android's settings
  useEffect(() => {
    if (!open || !isNative) return;
    const check = () => lockStatus().then(st => {
      const ok = !!st.dnd;
      setDnd(ok);
      if (ok && asking) { set(QUIET[asking].set); setAsking(0); play('toggle'); toast('Done. Your phone stays quiet while you focus.', 'good'); }
    });
    check();
    const vis = () => { if (!document.hidden) check(); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [open, asking]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickQuiet = (i: number) => {
    if (i && !dnd) { play('tap'); setAsking(i); return; }
    play('toggle'); setAsking(0); set(QUIET[i].set);
  };

  return (
    <Sheet open={open} onClose={() => { setAsking(0); onClose(); }} title="Focus settings">
      <div className="card fs-group">
        <div className="fs-head"><span className="set-ico orange"><LockSimple size={22} weight="fill" /></span>Lock</div>
        <div className="seg">
          {LOCKS.map((o, i) => <button key={o.name} type="button" className={lock === i ? 'on' : ''} aria-pressed={lock === i} disabled={!isNative} onClick={() => { play('toggle'); set(o.set); }}>{o.name}</button>)}
        </div>
        <p>{LOCKS[lock].text}</p>
      </div>

      <div className="card fs-group">
        <div className="fs-head"><span className="set-ico purple"><BellSlash size={22} weight="fill" /></span>Silence</div>
        <div className="seg four">
          {QUIET.map((o, i) => <button key={o.name} type="button" className={(asking || quiet) === i ? 'on' : ''} aria-pressed={(asking || quiet) === i} disabled={!isNative} onClick={() => pickQuiet(i)}>{o.name}</button>)}
        </div>
        <p>{QUIET[asking || quiet].text}</p>
      </div>

      {asking > 0 && (
        <div className="card fs-ask">
          <b>One quick step</b>
          <ol>
            <li>Tap <b>Allow</b> below.</li>
            <li>Find <b>Ultradian</b> in the list and switch it on.</li>
            <li>Come back here. It turns on by itself.</li>
          </ol>
          <button type="button" className="btn block" onClick={() => { play('tap'); openDndAccess().catch(() => toast('Couldn’t open the settings')); }}>Allow <ArrowSquareOut size={18} weight="bold" /></button>
        </div>
      )}

      <p className="fine">{isNative ? 'Your own Do Not Disturb settings come back the moment the session ends.' : 'These work in the Android app.'}</p>
    </Sheet>
  );
}
