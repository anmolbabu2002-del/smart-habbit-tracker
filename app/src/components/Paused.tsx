// Noto is paused: a phone setting it can't work without is off. This is the whole app until it's back on: what each
// one does for you, and one button that goes to the right page. It lets you in by itself the moment all are on.
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BellRinging, Check, Eye, HandPalm } from '@phosphor-icons/react';
import { NotoArt } from './NotoArt';
import { EXPRESSIONS, REST, type Face } from '../lib/noto/face';
import { askNeeds, openNeed, useNeeds, type Need } from '../lib/needs';
import { syncLock } from '../lib/lock';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import { useApp } from '../lib/store';

const HOPE: Face = { ...REST, eyeOpen: 1.12, eyeSize: 1.06, browAngle: -0.5, browY: 0.5, mouthSmile: 0.35, mouthWide: 0.75, gazeY: 0.9, tilt: -3, armL: 8, armR: 8 };
const JOY: Face = { ...REST, ...EXPRESSIONS.joy.face, armL: 150, armR: 150 };
const ALL = [
  { id: 'usage' as Need, Icon: Eye, tint: 'blue', name: 'Usage access', good: 'Notices when a distracting app opens', how: 'If you see a list, tap Noto, then switch it on.' },
  { id: 'overlay' as Need, Icon: HandPalm, tint: 'orange', name: 'Display over other apps', good: 'Holds it back until your habits are done', how: 'If you see a list, tap Noto, then switch it on.' },
  { id: 'popups' as Need, Icon: BellRinging, tint: 'purple', name: 'Pop-up reminders', good: 'Nudges you at the right moment', how: 'Allow notifications, and “Pop on screen” or “Floating”.' }
];
export const MET = 'needsMet'; // they were all on once: from then on it's "paused", not a first setup

export function Paused({ onReady }: { onReady: () => void }) {
  const s = useApp(), needs = useNeeds(), on = needs.length === 0;
  const [first] = useState(() => localStorage.getItem(MET) !== '1');
  const [help, setHelp] = useState(false);
  const ready = useRef(onReady);
  ready.current = onReady;
  const rows = ALL.filter(r => needs.includes(r.id) || (r.id === 'popups' ? s.remind !== false : s.lock.enabled));
  const next = ALL.find(r => needs.includes(r.id));
  const was = useRef(needs.length);

  // back from the phone's settings: look at once, and again each second (some phones answer late)
  useEffect(() => {
    const look = () => { if (!document.hidden) askNeeds(); };
    const iv = setInterval(look, 1000);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', look); };
  }, []);
  useEffect(() => {
    if (needs.length < was.current) { syncLock(); setHelp(false); if (!on) { play('toggle'); haptic.success(); } }
    was.current = needs.length;
    if (!on) return;
    localStorage.setItem(MET, '1');
    play('combo');
    haptic.success();
    const t = setTimeout(() => ready.current(), 1500);
    return () => clearTimeout(t);
  }, [needs, on]);

  return (
    <main className={'paused' + (on ? ' on' : '')}>
      <div className="pz-top">
        <NotoArt f={on ? JOY : HOPE} size={156} />
        <span className="pz-switch" aria-hidden="true"><i /></span>
      </div>
      <h1>{on ? 'We’re on' : first ? 'Let’s switch Noto on' : 'Noto is paused'}</h1>
      <p>{on ? 'I’ll take it from here.' : first ? 'This is how I help you show up for your habits every day.' : `${needs.length === 1 ? 'One setting is' : `${needs.length} settings are`} off, so I can’t look after your habits. Turn ${needs.length === 1 ? 'it' : 'them'} on and we go on.`}</p>
      <ul className="card pz-list">
        {rows.map(({ id, Icon, tint, name, good }) => {
          const ok = !needs.includes(id);
          return (
            <li key={id} className={ok ? 'ok' : id === next?.id ? 'next' : ''}>
              <span className={'set-ico ' + (ok ? 'mint' : tint)}><Icon size={21} weight="fill" /></span>
              <span className="set-text"><b>{name}</b><small>{good}</small></span>
              <span className="pz-tick" aria-label={ok ? 'On' : 'Off'}>{ok && <Check size={14} weight="bold" />}</span>
            </li>
          );
        })}
      </ul>
      {next && (
        <div className="pz-foot">
          <button type="button" className="btn big block" onClick={() => { play('tap'); openNeed(next.id); }}>Turn on {next.name.charAt(0).toLowerCase() + next.name.slice(1)} <ArrowRight size={20} weight="bold" /></button>
          <small>{next.how}</small>
          {next.id !== 'popups' && (help
            ? <div className="pz-help"><span>Open Noto’s page, tap ⋮ at the top and choose “Allow restricted settings”. Then come back here.</span><button type="button" className="btn small" onClick={() => { play('tap'); openNeed('app'); }}>Open</button></div>
            : <button type="button" className="link" onClick={() => { play('tap'); setHelp(true); }}>Is the switch grey?</button>)}
          <small className="pz-private">Your app use stays on this phone.</small>
        </div>
      )}
    </main>
  );
}
