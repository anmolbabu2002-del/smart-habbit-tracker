// Older Reflection notes (the nightly questions and free writing; saved separately, same storage as the old journal)
import { makeSlice } from './store';

export type Template = 'week' | 'night' | 'morning' | 'evening' | 'dump' | 'free';
export type Entry = { title: string; content: string; tags?: string[]; paperStyle?: string; doodle?: string | null; date: number; template?: Template; fields?: Record<string, string> };
export const journal = makeSlice<Entry[]>('journalEntries', []);

/** Open the 1% page (Noto's bubble on Today) */
export const openReflection = () => { window.dispatchEvent(new CustomEvent('ultradian:page', { detail: 'journal' })); };
