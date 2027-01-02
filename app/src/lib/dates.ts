const pad = (n: number) => String(n).padStart(2, '0');

// The app goes by the same trusted time as Habit Lock (see TrustedClock.java): if the phone's clock
// or time zone was changed by hand, clockShift moves "now" back to the real time.
// zoneShift is the part of it that only comes from the time zone: moments (epoch ms) leave it out.
let clockShift = 0, zoneShift = 0;
const real = (ms: number) => (Math.abs(ms) > 2 * 60000 ? ms : 0);
export const setClockShift = (clock: number, zone = 0) => { zoneShift = zone; clockShift = real(clock) + zone; };
export const nowMs = () => Date.now() + clockShift;
export const nowDate = () => new Date(nowMs());
/** This moment (epoch ms) by the trusted clock: for timers, which a changed phone clock mustn't move */
export const realNow = () => nowMs() - zoneShift;
/** The day a moment (from realNow) falls on */
export const dayOf = (ms: number) => ymd(new Date(ms + zoneShift));

/** Local calendar day as "2026-11-25" */
export const ymd = (d: Date = nowDate()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Minutes after midnight of a moment: from realNow(), or (phone) straight from the phone's own clock */
export const minuteOf = (ms: number, phone = false) => { const d = new Date(ms + (phone ? clockShift : zoneShift)); return d.getHours() * 60 + d.getMinutes(); };
export const parseYmd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
export const today = () => ymd();
/** Monday of the week the day falls in */
export const weekOf = (s: string = today()) => { const d = parseYmd(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); };
export const daysBetween = (a: string, b: string) => Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 86400000);
export const fromAnyDate = (v: unknown): string | null => {
  if (!v) return null;
  const d = new Date(v as string);
  return isNaN(d.getTime()) ? null : ymd(d);
};

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type DueGroup = 'overdue' | 'today' | 'tomorrow' | 'week' | 'later' | 'anytime';

export function dueInfo(due: string | undefined, now = today()): { group: DueGroup; label: string; tone: 'red' | 'orange' | 'blue' | 'purple' | 'grey' } {
  if (!due) return { group: 'anytime', label: '', tone: 'grey' };
  const diff = daysBetween(now, due);
  const d = parseYmd(due);
  if (diff < 0) return { group: 'overdue', label: diff === -1 ? 'Yesterday' : `${-diff} days late`, tone: 'red' };
  if (diff === 0) return { group: 'today', label: 'Today', tone: 'orange' };
  if (diff === 1) return { group: 'tomorrow', label: 'Tomorrow', tone: 'blue' };
  if (diff < 7) return { group: 'week', label: WEEKDAY[d.getDay()], tone: 'purple' };
  return { group: 'later', label: `${WEEKDAY[d.getDay()]} ${d.getDate()} ${MONTH[d.getMonth()]}`, tone: 'purple' };
}

export const prettyDay = (s: string) => { const d = parseYmd(s); return `${WEEKDAY[d.getDay()]} · ${d.getDate()} ${MONTH[d.getMonth()]}`; };
export const longDay = (d = nowDate()) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });

export function fmtMinutes(min: number) {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}
