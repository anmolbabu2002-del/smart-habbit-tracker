import { useEffect, useRef, useState } from 'react';
import { LockSimple, Bell, BellRinging, SquaresFour, Moon, SpeakerHigh, DownloadSimple, UploadSimple, User, CheckCircle, WarningCircle, CaretRight, Vibrate, ShieldCheck } from '@phosphor-icons/react';
import { useApp, update } from '../../lib/store';
import { habitLocked, lockStatus, openOverlay, openUsageAccess, syncLock, lockHours, lockedAppNames, type LockStatus } from '../../lib/lock';
import { LockedAppsSheet, hoursText } from '../../components/LockSettings';
import { isNative, native, feel, setHapticsEnabled } from '../../lib/native';
import { saveBackup, restoreBackup } from '../../lib/backup';
import { lockedToast } from '../../lib/actions';
import { play, setSoundEnabled } from '../../lib/sound';
import { toast } from '../../lib/celebrate';
import { Page } from './Page';
import { Sheet } from '../../components/Sheet';
import { TurnOffCoach } from '../../components/TurnOffCoach';
import { streakOf } from '../../lib/streak';
import { widgetStatus, pinWidget, type WidgetStatus } from '../../lib/widget';
import { GuardCard, protect } from '../../components/GuardPrompt';
import { dropGuard, guardOn } from '../../lib/guard';
import { ConfirmOff } from '../../components/ConfirmOff';
import { MANUAL_STEPS } from '../../components/WidgetPrompt';

function Switch({ on }: { on: boolean }) { return <span className={'switch' + (on ? ' on' : '')}><i /></span>; }

export function Settings({ onBack }: { onBack: () => void }) {
  const s = useApp();
  const [st, setSt] = useState<LockStatus>({ usageAccess: false, overlay: false });
  const [name, setName] = useState(s.name);
  const file = useRef<HTMLInputElement>(null);
  const refresh = () => { if (isNative) lockStatus().then(setSt); };
  useEffect(() => { refresh(); const v = () => { if (!document.hidden) refresh(); }; document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v); }, []);

  const [coach, setCoach] = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [taps, setTaps] = useState(0);
  const [diag, setDiag] = useState<string | null>(null); // tap 'Habit Lock' 5 times: what the lock saw (for bug reports)
  const names = lockedAppNames(s), hrs = lockHours();
  const setLock = (on: boolean) => { update(d => { d.lock.enabled = on; }); syncLock(); };
  const toggleLock = () => {
    if (s.lock.enabled && habitLocked()) { lockedToast('Turning Habit Lock off'); return; }
    if (s.lock.enabled) { play('tap'); setCoach(true); return; }
    setLock(true);
    play('toggle');
    toast(`Habit Lock on: apps lock ${hoursText(hrs)} until your habits are done`, 'lock');
  };
  const restore = async (f?: File) => {
    if (!f) return;
    if (habitLocked()) { lockedToast('Restoring a backup'); return; }
    try { await restoreBackup(f); } catch (e) { play('error'); toast((e as Error).message); }
  };

  return (
    <Page title="Settings" onBack={onBack}>
      <h2 className="section-title">You</h2>
      <div className="card set-group">
        <div className="set-row">
        <span className="set-ico blue"><User size={22} weight="fill" /></span>
        <input className="set-input" placeholder="Your name (Noto greets you with it)" value={name} maxLength={30} onChange={e => setName(e.target.value)} onBlur={() => update(d => { d.name = name.trim(); })} />
        </div>
      </div>

      <h2 className="section-title" onClick={() => { const n = taps + 1; setTaps(n); if (n >= 5) { setTaps(0); native<{ log: string }>('UltradianHabitLock', 'diag').then(r => setDiag(r.log || '(nothing recorded yet)')).catch(() => setDiag('(not available)')); } }}>Habit Lock</h2>
      <div className="card set-group">
        <button type="button" className="set-row" onClick={toggleLock} disabled={!isNative}>
          <span className="set-ico orange"><LockSimple size={22} weight="fill" /></span>
          <span className="set-text"><b>Lock apps until habits are done</b><small>{isNative ? `${hoursText(hrs)} · ${names.length} apps` : 'Works in the Android app'}</small></span>
          <Switch on={s.lock.enabled} />
        </button>
        <button type="button" className="set-row" onClick={() => { play('tap'); setAppsOpen(true); }}>
          <span className="set-ico red"><SquaresFour size={22} weight="fill" /></span>
          <span className="set-text"><b>Locked apps</b><small>{names.length <= 6 ? names.join(', ') : `${names.slice(0, 5).join(', ')} and ${names.length - 5} more`}</small></span>
          <CaretRight size={18} weight="bold" />
        </button>
        {isNative && <>
          <PermRow ok={st.usageAccess} title="Usage access" text="Lets the lock see which app is open." onClick={() => openUsageAccess().catch(() => {})} />
          <PermRow ok={st.overlay} title="Display over other apps" text="Lets the lock screen cover a blocked app." onClick={() => openOverlay().catch(() => {})} />
        </>}
        {isNative && <GuardRow />}
        <p className="fine left">While apps are locked you can’t turn this off, delete or rename habits, or restore a backup. Focus sessions use the same two permissions. Nothing about your app use is saved or sent.</p>
      </div>

      <h2 className="section-title">App</h2>
      <div className="card set-group">
        <button type="button" className="set-row" onClick={() => { update(d => { d.theme = d.theme === 'dark' ? 'light' : 'dark'; }); play('toggle'); }}>
          <span className="set-ico purple"><Moon size={22} weight="fill" /></span>
          <span className="set-text"><b>Dark mode</b></span>
          <Switch on={s.theme === 'dark'} />
        </button>
        {isNative && <WidgetRow />}
        <button type="button" className="set-row" disabled={!isNative} onClick={() => { const on = s.remind === false; update(d => { d.remind = on; }); syncLock(); play('toggle'); if (on) native('LocalNotifications', 'requestPermissions').catch(() => {}); }}>
          <span className="set-ico orange"><Bell size={22} weight="fill" /></span>
          <span className="set-text"><b>Habit reminders</b><small>{isNative ? s.remind === false ? 'Off. Only the times you set on a habit still come' : 'At each habit’s own time, and at least three a day for the rest' : 'Works in the Android app'}</small></span>
          <Switch on={s.remind !== false} />
        </button>
        {isNative && s.remind !== false && <TryReminder />}
        <button type="button" className="set-row" onClick={() => { const on = !s.sound; setSoundEnabled(on); update(d => { d.sound = on; }); if (on) play('toggle'); }}>
          <span className="set-ico mint"><SpeakerHigh size={22} weight="fill" /></span>
          <span className="set-text"><b>Sound effects</b></span>
          <Switch on={s.sound} />
        </button>
        <button type="button" className="set-row" onClick={() => { const on = s.haptics === false; setHapticsEnabled(on); update(d => { d.haptics = on; }); if (on) feel('toggle'); }}>
          <span className="set-ico purple"><Vibrate size={22} weight="fill" /></span>
          <span className="set-text"><b>Vibration</b><small>A light touch on taps, a bigger one for wins</small></span>
          <Switch on={s.haptics !== false} />
        </button>
      </div>

      <h2 className="section-title">Backup</h2>
      <div className="card set-group">
        <button type="button" className="set-row" onClick={async () => { play('tap'); try { toast(await saveBackup(), 'good'); } catch { toast('Couldn’t save the backup'); } }}>
          <span className="set-ico yellow"><DownloadSimple size={22} weight="bold" /></span>
          <span className="set-text"><b>Save a backup</b><small>{isNative ? 'To Documents › Noto. A copy is also saved there every day.' : 'Downloads a file with all your data.'}</small></span>
        </button>
        <button type="button" className="set-row" onClick={() => { play('tap'); file.current?.click(); }}>
          <span className="set-ico red"><UploadSimple size={22} weight="bold" /></span>
          <span className="set-text"><b>Restore from a backup</b><small>Replaces what’s on this phone. Old-app backups work too.</small></span>
        </button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={e => restore(e.target.files?.[0])} />
      </div>
      <p className="fine">Noto · made by Anmol Jha</p>
      <LockedAppsSheet open={appsOpen} onClose={() => setAppsOpen(false)} />
      <Sheet open={diag !== null} onClose={() => setDiag(null)} title="What Habit Lock saw">
        <p className="fine left">Newest first. Kept only on this phone. Take a screenshot to report a problem.</p>
        <pre className="diag-log">{diag}</pre>
      </Sheet>
      <TurnOffCoach open={coach} streak={streakOf(s)} onKeep={() => setCoach(false)} onOff={() => { setCoach(false); setLock(false); play('pop'); toast('Habit Lock is off'); }} />
    </Page>
  );
}

/** Uninstall protection: explained before it's asked for; like the lock itself, it can't be dropped while apps are locked */
function GuardRow() {
  const [on, setOn] = useState<boolean | null>(null), [ask, setAsk] = useState(false), [sure, setSure] = useState(false);
  useEffect(() => {
    const look = () => { if (!document.hidden) guardOn().then(setOn); };
    look();
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);
  if (on === null) return null;
  const tap = () => {
    if (!on) { play('tap'); setAsk(true); return; }
    if (habitLocked()) { lockedToast('Turning protection off'); return; }
    play('tap');
    setSure(true);
  };
  return <>
    <button type="button" className="set-row" onClick={tap}>
      <span className="set-ico mint"><ShieldCheck size={22} weight="fill" /></span>
      <span className="set-text"><b>Uninstall protection</b><small>{on ? 'Noto can’t be uninstalled' : 'So a weak day can’t delete your work'}</small></span>
      <Switch on={on} />
    </button>
    <GuardCard open={ask} onNo={() => { play('tap'); setAsk(false); }} onYes={() => { play('tap'); setAsk(false); protect(setOn); }} />
    <ConfirmOff open={sure} onKeep={() => { play('tap'); setSure(false); }} onOff={async () => { setSure(false); await dropGuard(); play('toggle'); setOn(false); toast('Protection is off'); }} />
  </>;
}

function PermRow({ ok, title, text, onClick }: { ok: boolean; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" className="set-row" onClick={onClick} disabled={ok}>
      <span className={'set-ico ' + (ok ? 'mint' : 'red')}>{ok ? <CheckCircle size={22} weight="fill" /> : <WarningCircle size={22} weight="fill" />}</span>
      <span className="set-text"><b>{title}</b><small>{ok ? 'Allowed' : text}</small></span>
      {!ok && <span className="btn small-btn">Allow</span>}
    </button>
  );
}

/** Settings: add the home-screen widget (the launcher's own "Add" dialog, or how to do it by hand) */
/** Shows one right now. Some phones keep pop-ups off until you allow them on their own page: the second tap opens it */
function TryReminder() {
  const [sent, setSent] = useState(false);
  const go = async () => {
    play('tap');
    if (sent) { native('UltradianHabitLock', 'openPopups').catch(() => {}); return; }
    await native('LocalNotifications', 'requestPermissions').catch(() => {});
    const r = await native<{ popsUp: boolean }>('UltradianHabitLock', 'tryReminder').catch(() => null);
    setSent(true);
    if (r && !r.popsUp) native('UltradianHabitLock', 'openPopups').catch(() => {});
  };
  return (
    <button type="button" className="set-row" onClick={go}>
      <span className="set-ico blue"><BellRinging size={22} weight="fill" /></span>
      <span className="set-text"><b>{sent ? 'Didn’t pop up?' : 'Try a reminder'}</b><small>{sent ? 'Tap, then allow it to pop on screen' : 'It should pop up at the top of your screen'}</small></span>
      <CaretRight size={18} weight="bold" />
    </button>
  );
}

function WidgetRow() {
  const [st, setSt] = useState<WidgetStatus | null>(null);
  useEffect(() => {
    const load = () => { widgetStatus().then(setSt); };
    load();
    const v = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', v);
    return () => document.removeEventListener('visibilitychange', v);
  }, []);
  const add = async () => {
    play('tap');
    if (st?.placed) { toast('Noto is already on your home screen. You can add another one too.'); }
    if (!(await pinWidget())) toast(MANUAL_STEPS);
  };
  return (
    <button type="button" className="set-row" onClick={add}>
      <span className="set-ico orange"><SquaresFour size={22} weight="fill" /></span>
      <span className="set-text"><b>Home-screen widget</b><small>{st?.placed ? 'Added. Tap to add another' : 'Tick habits right from your home screen'}</small></span>
    </button>
  );
}
