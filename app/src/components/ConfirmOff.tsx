// Turning uninstall protection off: one question, both answers clear.
import { AnimatePresence, motion } from 'motion/react';
import { ShieldSlash } from '@phosphor-icons/react';

export function ConfirmOff({ open, onKeep, onOff }: { open: boolean; onKeep: () => void; onOff: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="confirm coach" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="confirm-card" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}>
            <ShieldSlash size={52} weight="fill" color="var(--ink-faint)" />
            <b>Turn protection off?</b>
            <span>Noto can be uninstalled again. Your habits and streak stay as they are.</span>
            <button type="button" className="btn big block mint" onClick={onKeep}>Keep it on</button>
            <button type="button" className="coach-no" onClick={onOff}>Turn it off</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
