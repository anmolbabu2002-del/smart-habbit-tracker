export type Color = 'orange' | 'mint' | 'blue' | 'purple' | 'yellow' | 'red';
export const COLORS: Color[] = ['orange', 'mint', 'blue', 'purple', 'yellow', 'red'];

/** When a habit is due (see lib/schedule.ts) */
export type Schedule = { kind: 'daily' } | { kind: 'days'; days: number[] } | { kind: 'weekly'; times: number };

export interface Habit {
  id: string;
  name: string;
  icon: string;           // id from HabitIcon (our own drawings, no emoji)
  color: Color;
  createdAt: string;      // ymd
  history: string[];      // days it was done (ymd)
  passDays?: string[];    // days a free pass covered it (older versions)
  doneAt?: number;        // when it was last ticked off (undo only shortly after)
  times?: number[];       // what time of day it was ticked (minutes after midnight), the last 30, for "usually around"
  clock?: Record<string, number>; // the same by day, the last 90 (lib/clock.ts)
  identity?: string;      // who it makes you, in the user's words (else from the icon, lib/identity.ts)
  side?: number;          // which days its row in the garden grows a tree (0 or 2, lib/weekGarden.ts)
  bed?: string;           // its colour in the garden (lib/weekGarden.ts)
  path?: number;          // which order it grows the garden's plants in (lib/plantPaths.ts)
  pathFrom?: string;      // the day that began, for a habit with older plants
  schedules?: { from: string; s: Schedule }[]; // schedule changes, each from a day on (none = every day)
  at?: number;            // its own time of day (minutes after midnight): a reminder then, if it isn't done
  alarm?: boolean;        // ring a real alarm at that time instead of just a notification
}

/** What the garden keeps of a deleted habit */
export type GardenPast = Pick<Habit, 'id' | 'name' | 'icon' | 'color' | 'bed' | 'side' | 'path' | 'pathFrom' | 'createdAt' | 'history' | 'passDays' | 'schedules'> & { until: string };

export interface Task {
  id: string;
  title: string;
  note?: string;
  due?: string;           // ymd; none = "Anytime"
  repeat?: 'daily' | 'weekdays' | 'weekly' | 'monthly';
  doneAt?: string;        // ymd it was completed
  createdAt: number;
}

export type FocusRef = { kind: 'task' | 'habit'; id: string };

export interface FocusSession {
  id: string;
  day: string;            // ymd
  start: number;          // epoch ms
  minutes: number;        // minutes actually focused
  planned: number;
  label: string;
  icon: string;           // id from HabitIcon (our own drawings, no emoji)
  ref?: FocusRef;
  finished: boolean;      // ran to the end
}

export interface ActiveFocus {
  start: number;
  planned: number;        // minutes
  label: string;
  icon: string;           // id from HabitIcon (our own drawings, no emoji)
  ref?: FocusRef;
  pausedAt?: number;
  pausedMs: number;
  lock: boolean;
}

export type PassUse = { habitId: string; day: string };

/** The streak's record: what each finished day came to, kept for good (days done are in perfectDays) */
export interface StreakLog {
  upTo: string;            // days up to this one are judged
  days: Record<string, 'rest' | 'frozen' | 'skip'>; // neither listed here nor done = missed
  freezes: number;         // Cryos left in the week below
  week?: string;           // the week (its Monday) they belong to: 2 new ones every Monday
  news?: { frozen: string[]; lost?: number; lostOn?: string }; // to tell the user: days a freeze saved, the streak that ended
  unlocked?: string[];     // days a Cryo was spent on the Habit Lock screen to open the apps (the day stays frozen)
}

export interface State {
  v: 2;
  name: string;
  theme: 'light' | 'dark';
  sound: boolean;
  haptics?: boolean; // vibration on taps and moments (on unless turned off)
  habits: Habit[];
  tasks: Task[];
  perfectDays: string[];  // days every habit was done
  streakLog?: StreakLog;
  improve?: import('./improve').Improve; // Reflection: plans after a slip, 1% steps (lib/improve.ts)
  bestStreak: number;
  celebratedDay: string;  // last day the "all done" party ran
  passes: Record<string, PassUse | PassUse[]>; // week (Monday ymd) → passes spent on a photo (older versions; now only read once, by startLog)
  perfectWeeks?: string[]; // the days a perfect week was reached: 7, 14, 21… days in a row with no cryo (older ones: the Monday of a full week)
  focus: { sessions: FocusSession[]; lastPlanned: number; lockApps: boolean; active?: ActiveFocus; giveUps?: { day: string; minutes: number }[];
    wholePhone?: boolean; fullLock?: boolean; silence?: boolean; blockCalls?: boolean; blockAlarms?: boolean }; // focus settings (whole phone is on unless switched off; fullLock = Home is blocked too; alarms are only silenced along with calls)
  lock: {
    enabled: boolean;
    extra?: { pkg: string; name: string }[];            // apps locked on top of the 5 that always are
  };
  remind?: boolean;        // habit reminders 10 AM–4 PM (on unless switched off)
  feats: string[];        // milestones already celebrated
  tasksDone: number;      // lifetime count, for milestones
  migrated: boolean;
  lockDefaulted?: boolean; // Habit Lock was switched on by default once
  gardenPast?: GardenPast[]; // deleted habits, kept only so the garden's past weeks stay as they were
  climb?: import('./climb').Climb; // the mountain: the days climbed, what was already celebrated
  gardenSeen?: { day: string; ids: string[] }; // today's plants already seen opening in the garden
  iconArt?: Record<string, string>; // custom habit icons: Phosphor SVG markup or a photo (data URL)
  myIcons?: string[];      // custom icons made so far, latest first (the "Yours" row)
  hadHabits?: boolean;
  guardAsk?: { no: number; last: number };  // the same for uninstall protection (lib/guard.ts)
  widgetAsk?: { no: number; last: number }; // the occasional "add the widget" prompt: times declined, when last shown     // has ever had a habit (empty screen says "clean slate" instead of "first habit")           // the user's own line ('' = use the default)
}
