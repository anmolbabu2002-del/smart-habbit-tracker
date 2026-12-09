// Reflection entries: weekly reviews, plus older notes (saved separately, same storage as the old journal)
import { makeSlice } from './store';
import { addDays, parseYmd, today } from './dates';

export type Template = 'week' | 'night' | 'morning' | 'evening' | 'dump' | 'free';
export type Entry = { title: string; content: string; tags?: string[]; paperStyle?: string; doodle?: string | null; date: number; template?: Template; fields?: Record<string, string> };
export const journal = makeSlice<Entry[]>('journalEntries', []);

/** The Monday that starts the week of this day */
export const weekOf = (day: string) => addDays(day, -((parseYmd(day).getDay() + 6) % 7));
/** This week's review is done (its one change is saved) */
export const reviewedThisWeek = (entries: Entry[]) => entries.some(e => e.template === 'week' && e.fields?.week === weekOf(today()));
export const openReflection = () => window.dispatchEvent(new CustomEvent('ultradian:page', { detail: 'journal' }));
