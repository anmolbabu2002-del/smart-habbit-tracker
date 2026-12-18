// Bottom sheet: slides up over a dimmed backdrop; tap outside, swipe the top bar down or press back to close.
// Only the top bar drags: the rest scrolls, so a tall sheet can always be read to the end.
import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { onBack } from '../lib/back';

export function Sheet({ open, onClose, children, title, className = '' }: { open: boolean; onClose: () => void; children: ReactNode; title?: string; className?: string }) {
  const drag = useDragControls();
  useEffect(() => {
    if (!open) return;
    const off = onBack(() => { onClose(); return true; });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', esc);
    return () => { off(); removeEventListener('keydown', esc); };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="sheet-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="sheet-backdrop" onClick={onClose} />
          <motion.div className={'sheet ' + className} role="dialog" aria-modal="true" aria-label={title}
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            drag="y" dragListener={false} dragControls={drag} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 600) onClose(); }}>
            <div className="sheet-grab" onPointerDown={e => drag.start(e)}>
              <span className="sheet-handle" />
              {title && <h2 className="sheet-title">{title}</h2>}
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
