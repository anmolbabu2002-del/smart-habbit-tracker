// "Let Noto remember": on unless you turn it off. Short notes Noto asked to keep (like
// "Physics exam on Friday"), stored on this phone only. They're sent along while you talk to
// Noto, and you can read and delete every one.
export type Note = { text: string; at: number };
const KEY = 'notoNotes', MAX = 20;

export const memoryOn = () => localStorage.getItem('notoMemory') !== 'off';
export function setMemory(on: boolean) {
  localStorage.setItem('notoMemory', on ? 'on' : 'off');
}
export function notes(): Note[] {
  try { const n = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(n) ? n.filter(x => x && typeof x.text === 'string') : []; } catch { return []; }
}
function save(list: Note[]) { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); }
/** Keeps new notes (skipping ones it already has); returns the ones actually added */
export function remember(texts: string[]): string[] {
  if (!memoryOn()) return [];
  const list = notes(), have = new Set(list.map(n => n.text.toLowerCase()));
  const added = texts.map(t => t.trim()).filter(t => t && !have.has(t.toLowerCase()));
  if (added.length) save([...list, ...added.map(text => ({ text, at: Date.now() }))]);
  return added;
}
export function forget(at: number) { save(notes().filter(n => n.at !== at)); }
export function forgetAll() { localStorage.removeItem(KEY); localStorage.removeItem('notoMission'); localStorage.removeItem('notoFix'); }
