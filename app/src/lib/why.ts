// The "note to self" (stored as `why`): the user's own line, or nothing.
import { getState, legacyGet, update } from './store';

export const ownLine = () => { const s = getState(); return s.whyOff ? '' : (s.why || '').trim(); };

/** Once: bring over the custom quote from the old app (localStorage, or its IndexedDB backup) */
export async function importOldQuote() {
  if (getState().why !== undefined) return;
  const read = async (k: string) => localStorage.getItem(k) ?? (await legacyGet<string>(k));
  let text = '';
  try {
    if ((await read('quoteMode')) === 'custom') text = String((await read('customQuoteText')) || '').trim().slice(0, 120);
  } catch { /* nothing to bring over */ }
  update(d => { d.why = text; });
}
