// The "note to self" (stored as `why`): the user's own line, or a new one every day (lib/quotes.ts).
import { addDays, today } from './dates';
import { lineFor } from './quotes';
import { getState, legacyGet, update } from './store';

export const whyText = () => (getState().why || '').trim() || lineFor(today());

/** The next two weeks' lines, so the widget changes every day even if the app isn't opened (none with their own line) */
export function whyAhead(): Record<string, string> {
  if ((getState().why || '').trim()) return {};
  const t = today();
  return Object.fromEntries(Array.from({ length: 14 }, (_, i) => [addDays(t, i), lineFor(addDays(t, i))]));
}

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
