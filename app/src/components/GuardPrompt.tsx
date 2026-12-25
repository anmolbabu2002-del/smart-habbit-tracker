// "Make Noto harder to delete?": asks first and says exactly what it does; Android then asks once more itself.
// Offered once there's a streak to protect (lib/guard.ts), and always there in Settings.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LockSimpleOpen, ShieldCheck, Trash } from '@phosphor-icons/react';
import { NotoArt } from './NotoArt';
import { EXPRESSIONS, REST } from '../lib/noto/face';
import { askGuard, guardOn, markGuardAsked, shouldAskGuard } from '../lib/guard';
import { useApp } from '../lib/store';
import { streakOf } from '../lib/streak';
import { onBack } from '../lib/back';
import { play } from '../lib/sound';
import { haptic } from '../lib/native';
import { toast, useParty } from '../lib/celebrate';

const CALM = { ...REST, ...EXPRESSIONS.joy.face, armL: 12, armR: 12, tilt: 0 };

export function GuardCard({ open, onNo, onYes }: { open: boolean; onNo: () => void; onYes: () => void }) {
  const n = streakOf(useApp()), no = useRef(onNo);
  no.current = onNo;
  useEffect(() => (open ? onBack(() => { no.current(); return true; }) : undefined), [open]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="confirm coach" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="confirm-card wp gp" role="dialog" aria-label="Uninstall protection" initial={{ y: 60, opacity: 0, scale: 0.94 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 30, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}>
            <div className="gp-art"><NotoArt f={CALM} size={112} /><ShieldCheck size={46} weight="fill" /></div>
            <b>Protect Noto from a weak day?</b>
            <span>{n > 1 ? `Your ${n}-day streak took real work. One bad evening shouldn’t be able to delete it.` : 'One bad evening shouldn’t be able to delete your work.'}</span>
            <ul className="wp-list">
              <li><Trash size={18} weight="fill" /> Noto can’t be uninstalled while this is on</li>
              <li><ShieldCheck size={18} weight="fill" /> It gets no other control of your phone</li>
              <li><LockSimpleOpen size={18} weight="fill" /> Turn it off in Settings when apps aren’t locked</li>
            </ul>
            <button type="button" className="btn big block" onClick={onYes}>Protect Noto</button>
            <small className="gp-next">Android asks you once more. Tap “Activate” there.</small>
            <button type="button" className="coach-no" onClick={onNo}>Not now</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Opens Android's question and calls back with the answer once the user is in Noto again */
export async function protect(done: (on: boolean) => void) {
  if (!(await askGuard())) { toast('This phone doesn’t offer it.'); return; }
  let left = false, over = false;
  const end = () => { document.removeEventListener('visibilitychange', look); removeEventListener('focus', look); };
  const look = async () => {
    if (document.hidden) { left = true; return; }
    await new Promise(r => setTimeout(r, 500));
    const on = await guardOn();
    if (over || (!on && !left)) return;
    over = true;
    end();
    if (on) { play('combo'); haptic.success(); toast('Protected. Your work is safe with me.', 'good'); }
    done(!!on);
  };
  document.addEventListener('visibilitychange', look);
  addEventListener('focus', look);
}

/** The offer by itself, at a quiet moment: nothing else on screen */
export function GuardPrompt({ quiet }: { quiet: boolean }) {
  const [open, setOpen] = useState(false);
  const party = useParty(), calm = quiet && !party, now = useRef(calm);
  now.current = calm;
  useEffect(() => {
    if (!calm || open) return;
    const t = setTimeout(() => { shouldAskGuard().then(ok => { if (ok && now.current) { play('pop'); setOpen(true); } }); }, 5000);
    return () => clearTimeout(t);
  }, [calm]); // eslint-disable-line react-hooks/exhaustive-deps
  return <GuardCard open={open} onNo={() => { play('tap'); markGuardAsked(true); setOpen(false); }}
    onYes={() => { play('tap'); markGuardAsked(false); setOpen(false); protect(() => {}); }} />;
}
