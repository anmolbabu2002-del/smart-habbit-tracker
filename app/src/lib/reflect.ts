// Older Reflection notes (the nightly questions and free writing; saved separately, same storage as the old journal)
import { makeSlice } from './store';

export type Template = 'week' | 'night' | 'morning' | 'evening' | 'dump' | 'free';
export type Entry = { title: string; content: string; tags?: string[]; paperStyle?: string; doodle?: string | null; date: number; template?: Template; fields?: Record<string, string> };
export const journal = makeSlice<Entry[]>('journalEntries', []);

let checkIn = false;
/** Open Reflection; checkIn: straight into tonight's check-in (Noto's "Tap to plan it") */
export const openReflection = (toCheckIn = false) => { checkIn = toCheckIn; window.dispatchEvent(new CustomEvent('ultradian:page', { detail: 'journal' })); };
export const takeCheckIn = () => { const c = checkIn; checkIn = false; return c; };
