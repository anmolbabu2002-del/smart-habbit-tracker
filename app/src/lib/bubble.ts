// What Noto says in the Today card. One message at a time, checked in order; the first match
// wins, so two situations can never fight over the bubble. Pure function: easy to test.
import { fmtTime, levelOf, MIN, type Usage } from './usage';
import type { Feel } from './noto/feel';

export interface Bubble { title: string; line: string; feel: Feel; tappable: boolean; reflect?: boolean }

export interface BubbleCtx {
  habits: number;           // habits in total
  dueToday: number;         // habits that count today (0 = rest day)
  optional?: string[];      // weekly habits you could get ahead on today
  hadHabits: boolean;       // had habits before (all deleted) vs brand new
  bestStreak: number;
  left: string[];           // names of habits not done yet, in list order
  allDone: boolean;
  lockOn: boolean;
  lockFrom: number;         // minutes after midnight
  lockUntil: number;        // minutes after midnight
  lockApps: number;         // how many apps the lock covers
  now: Date;
  streak: number;
  focusMinutes: number;     // the user's usual focus length
  usage: Usage | null;
  step?: 'result' | 'find' | 'grow'; // the 1% page has something to look at (lib/trial.ts)
  two?: string;             // a hard day: the phone asks just two minutes of this habit (lib/two.ts)
  cryo?: boolean;           // the flame is frozen after a missed day
  name?: string;            // what Noto calls you (Settings)
}

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** "Workout", "Workout and Read", "Workout, Read and 2 more" */
export function names(list: string[]) {
  if (list.length <= 1) return list[0] || '';
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list[0]}, ${list[1]} and ${list.length - 2} more`;
}

function clock(min: number) {
  const h = Math.floor(min / 60) % 24, m = min % 60, h12 = h % 12 || 12, ap = h < 12 ? 'AM' : 'PM';
  return m ? `${h12}:${String(m).padStart(2, '0')} ${ap}` : `${h12} ${ap}`;
}

/** Same pick for the whole hour, so the text doesn't change on every redraw */
function pick<T>(list: T[], now: Date) {
  const seed = now.getFullYear() * 1000 + now.getMonth() * 50 + now.getDate() * 24 + now.getHours();
  return list[seed % list.length];
}

export function bubbleFor(c: BubbleCtx): Bubble | null {
  const nowMin = c.now.getHours() * 60 + c.now.getMinutes();
  const n = c.left.length;
  const first = c.left[0] || '';
  const u = c.usage;
  const level = levelOf(u, nowMin);
  const togo = `${plural(n, 'habit')} to go`;
  const you = (c.name || '').trim().split(/\s+/)[0] || ''; // first name only
  const hi = (text: string, end = '!') => (you ? `${text}, ${you}${end}` : `${text}${end}`);


  // Screen time phrasing: name the app when one clearly leads, else the total
  const top = u?.apps[0];
  const subject = u && top && top.today >= 0.6 * u.today ? `${top.name}: ${fmtTime(top.today)} today` : u ? `${fmtTime(u.today)} on social media today` : '';
  const tappable = !!u;

  // 1. No habits yet: invite the first one (the "No habits yet" screen sits below)
  if (!c.habits) {
    if (u && (level === 'veryHigh' || level === 'high')) return { title: `${subject}.`, line: 'Add one habit and win some of that time back.', feel: 'aside', tappable };
    if (c.hadHabits) return {
      title: 'A clean slate.',
      line: c.bestStreak > 2 ? `Your best run was ${c.bestStreak} days. Pick one habit and beat it.` : 'Pick one habit you’ll actually keep. Small beats perfect.',
      feel: 'fresh', tappable
    };
    return {
      title: hi('Let’s build your day'),
      line: c.lockOn ? `Add your first habit. ${c.lockApps} apps lock at ${clock(c.lockFrom)} until it’s done.` : 'Start with one small thing you’ll do every day.',
      feel: 'welcome', tappable
    };
  }

  // 1'. A hard day: two minutes of one habit. Before tonight's planning, which would give today up (that's for after 10 PM)
  if (c.two && !c.allDone && [...c.left, ...(c.optional || [])].includes(c.two) && nowMin < 22 * 60) return { title: 'Just 2 minutes.', line: `${c.two}. It still counts.`, feel: 'gentle', tappable };

  // 1a. The 1% page has something (tap opens it): a week's change is over, or a habit could use one. Never in the way of
  // tonight's habits: when they're done, or after the lock
  if (c.step === 'result' && (c.allDone || nowMin < 12 * 60 || nowMin >= 21 * 60)) return { title: 'Your change is done.', line: 'Did it help? Tap to see.', feel: 'curious', tappable: true, reflect: true };
  if (c.step && c.step !== 'result' && (c.allDone || nowMin >= 21 * 60)) return { title: c.step === 'find' ? 'I noticed something.' : c.allDone ? 'All done for today!' : 'One small step?', line: c.step === 'grow' ? 'Ready to get 1% better? Tap to see.' : 'It’s about your days. Tap to see.', feel: c.step === 'find' ? 'noticed' : 'eager', tappable: true, reflect: true };

  // 1b. Rest day: habits exist but none is due today (e.g. a Mon/Wed/Fri habit on a Tuesday)
  if (!c.dueToday && !c.allDone) {
    const opt = c.optional || [];
    const line = opt.length ? `Nothing due today. Want to get ahead on ${names(opt)}?` : c.streak > 0 ? `Nothing due today. Your ${c.streak}-day streak is safe.` : 'Nothing due today. Back at it tomorrow.';
    return { title: 'Rest day.', line, feel: 'relaxed', tappable };
  }

  // 2. All done: habits matter more than screen time, so no screen time here
  if (c.allDone) {
    return { title: hi('All done for today'), line: c.streak > 1 ? `That’s ${c.streak} days in a row. See you tomorrow.` : 'See you tomorrow.', feel: 'proud', tappable: false };
  }

  // 3. Apps are locked right now
  if (c.lockOn && nowMin >= c.lockFrom && nowMin < c.lockUntil) {
    const minsLeft = c.lockUntil - nowMin;
    let line = `Your ${c.lockApps} apps are locked until they’re done.`;
    if (u && (level === 'veryHigh' || level === 'high')) line = `Your ${c.lockApps} apps are locked, after ${fmtTime(u.today)} on them today.`;
    else if (minsLeft <= 60) line = `Your apps stay locked till ${clock(c.lockUntil)}, or until they’re done.`;
    return { title: `${togo}.`, line, feel: 'focused', tappable };
  }

  // 4. The lock starts within the hour
  const toLock = c.lockFrom - nowMin;
  if (c.lockOn && toLock > 0 && toLock <= 60) {
    return { title: `Apps lock in ${plural(toLock, 'min', 'min')}.`, line: `Left: ${names(c.left)}.`, feel: 'alert', tappable };
  }

  // 5. Screen time way above the usual
  if (u && level === 'veryHigh') {
    const options: string[] = [`Time to put it down. ${first} is waiting.`];
    if (u.avgDay && u.avgDay * 365 >= 24 * 60 * MIN) options.push(`At this pace, that’s ${Math.round((u.avgDay * 365) / (24 * 60 * MIN))} full days a year on your phone.`);
    const sessions = Math.floor(u.today / (Math.max(c.focusMinutes, 10) * MIN));
    if (sessions >= 2) options.push(`That’s ${sessions} focus sessions of ${c.focusMinutes} min. Start ${first} instead?`);
    if (u.usualByNow) options.push(`More than double your usual by now. ${first} is waiting.`);
    return { title: `${subject}.`, line: pick(options, c.now), feel: 'aside', tappable };
  }

  // 6. Screen time above the usual
  if (u && level === 'high') {
    const line = u.usualByNow ? `${fmtTime(u.today - u.usualByNow)} more than usual by now. ${first} is waiting.` : `Time to put it down. ${first} is waiting.`;
    return { title: `${subject}.`, line, feel: 'aside', tappable };
  }

  // 7. A fresh morning
  if (c.dueToday > 0 && n === c.dueToday && nowMin < 12 * 60) {
    return { title: you ? `Morning, ${you}.` : 'Fresh start.', line: `Begin with ${first}.`, feel: c.cryo ? 'cold' : 'morning', tappable };
  }

  // 8. Light day on the phone
  if (u && level === 'low') {
    return { title: `${togo}!`, line: `Only ${fmtTime(u.today)} on social media today. Keep it that way.`, feel: 'pleased', tappable };
  }

  // 9. Everything else
  let line = 'You’ve got this.';
  if (c.lockOn && nowMin < c.lockFrom) line = `${c.lockApps} apps lock at ${clock(c.lockFrom)} if they’re not done.`;
  else if (c.now.getHours() >= 21) line = 'Still time before midnight.';
  return { title: `${togo}!`, line, feel: c.now.getHours() >= 21 || c.now.getHours() < 5 ? 'sleepy' : c.cryo ? 'cold' : 'keen', tappable };
}
