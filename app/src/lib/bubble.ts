// What Noto says in the Today card. One message at a time, checked in order; the first match
// wins, so two situations can never fight over the bubble. Pure function: easy to test.
import { fmtTime, levelOf, MIN, type Usage } from './usage';
import { gistOf } from './noto/turn';
import type { Feel } from './noto/feel';

export interface Bubble { title: string; line: string; feel: Feel; reflect?: boolean;
  about?: string;  // the habit it's about: a tap on the bubble shows you its row
  big?: boolean }  // it can't wait: the lock is near, or tonight a streak ends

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
  seen?: string[];          // what Noto said before (lib/noto/turn.ts)
  turn?: number;            // how many times the app was opened
  doable?: string;          // the first habit left you can start on now ("No sugar" isn't one)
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

/** What can be said right now: the one you haven't heard for the longest */
type Say = [title: string, line: string, feel?: Feel];
const oneOf = (list: (Say | false | undefined | '' | 0)[], seen: string[], feel: Feel): Bubble => {
  const l = list.filter((x): x is Say => !!x), age = l.map(x => seen.lastIndexOf(gistOf(x[0], x[1]))), x = l[age.indexOf(Math.min(...age))];
  return { title: x[0], line: x[1], feel: x[2] || feel };
};

export function bubbleFor(c: BubbleCtx): Bubble | null {
  const b = messageFor(c); if (!b || b.reflect || c.allDone) return b;
  const m = c.now.getHours() * 60 + c.now.getMinutes(), toLock = c.lockFrom - m;
  return { ...b, about: b.about || (c.dueToday ? c.doable || c.left[0] : c.optional?.[0]),
    big: c.left.length > 0 && c.dueToday > 0 && ((c.lockOn && toLock > 0 && toLock <= 60) || (c.streak >= 3 && !c.cryo && m >= 21 * 60)) };
}

function messageFor(c: BubbleCtx): Bubble | null {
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
  const turn = c.turn || 0, seen = c.seen || [], todo = c.doable, brief = todo && todo.length <= 18 ? todo : '', late = nowMin >= 21 * 60 || nowMin < 5 * 60, did = Math.max(0, c.dueToday - n);
  const waits = todo ? `${todo} is waiting.` : n === 1 ? 'One habit is waiting.' : 'Your habits are waiting.';
  const days = c.streak + 1, grows = c.streak >= 2 && !c.cryo; // finishing today makes it this many days

  // 1. No habits yet: invite the first one (the "No habits yet" screen sits below)
  if (!c.habits) {
    if (u && (level === 'veryHigh' || level === 'high')) return { title: `${subject}.`, line: 'Add one habit and win some of that time back.', feel: 'aside' };
    if (c.hadHabits) return {
      title: 'A clean slate.',
      line: c.bestStreak > 2 ? `Your best run was ${c.bestStreak} days. Pick one habit and beat it.` : 'Pick one habit you’ll actually keep. Small beats perfect.',
      feel: 'fresh'
    };
    return {
      title: hi('Let’s build your day'),
      line: c.lockOn ? `Add your first habit. ${c.lockApps} apps lock at ${clock(c.lockFrom)} until it’s done.` : 'Start with one small thing you’ll do every day.',
      feel: 'welcome'
    };
  }

  // 1'. A hard day: two minutes of one habit. Before tonight's planning, which would give today up (that's for after 10 PM)
  if (c.two && !c.allDone && [...c.left, ...(c.optional || [])].includes(c.two) && nowMin < 22 * 60) return { about: c.two, ...oneOf([['Just 2 minutes.', `${c.two}. It still counts.`], ['Make today small.', `2 minutes of ${c.two} is enough.`], ['A short one today?', `${c.two}, just 2 minutes.`]], seen, 'gentle') };

  // 1a. The 1% page has something (tap opens it): a week's change is over, or a habit could use one. Never in the way of
  // tonight's habits: when they're done, or after the lock
  if (c.step === 'result' && (c.allDone || nowMin < 12 * 60 || nowMin >= 21 * 60)) return { title: 'Your change is done.', line: 'Did it help? Tap to see.', feel: 'curious', reflect: true };
  if (c.step && c.step !== 'result' && (c.allDone || nowMin >= 21 * 60)) return { title: c.step === 'find' ? 'I noticed something.' : c.allDone ? 'All done for today!' : 'One small step?', line: c.step === 'grow' ? 'Ready to get 1% better? Tap to see.' : 'It’s about your days. Tap to see.', feel: c.step === 'find' ? 'noticed' : 'eager', reflect: true };

  // 1b. Rest day: habits exist but none is due today (e.g. a Mon/Wed/Fri habit on a Tuesday)
  if (!c.dueToday && !c.allDone) {
    const opt = c.optional || [];
    const line = opt.length ? `Nothing due today. Want to get ahead on ${names(opt)}?` : c.streak > 0 ? `Nothing due today. Your ${c.streak}-day streak is safe.` : 'Nothing due today. Back at it tomorrow.';
    return oneOf([['Rest day.', line], ['Nothing due today.', opt.length ? `You could get ahead on ${names(opt)}.` : 'Enjoy it. You’ve earned a slow one.'], ['Take it easy today.', opt.length ? `Or get ahead on ${names(opt)}.` : c.streak > 0 ? `Your ${c.streak}-day streak is safe.` : 'Back at it tomorrow.']], seen, 'relaxed');
  }

  // 2. All done: habits matter more than screen time, so no screen time here
  if (c.allDone) {
    const row = c.streak > 1 ? `That’s ${c.streak} days in a row.` : '';
    return oneOf([
      [hi('All done for today'), row ? `${row} See you tomorrow.` : 'See you tomorrow.'],
      [hi('You showed up today', '.'), row || 'That’s how it starts.'],
      [c.dueToday > 1 ? `${c.dueToday} out of ${c.dueToday}.` : 'Done for today.', nowMin >= 17 * 60 ? 'The evening is yours.' : 'The rest of the day is yours.'],
      ['Nothing left to do.', nowMin >= 20 * 60 ? 'Rest well. See you tomorrow.' : 'Enjoy the rest of your day.', 'relaxed'],
      grows && [`Day ${c.streak}, done.`, `Tomorrow is day ${c.streak + 1}.`]
    ], seen, 'proud');
  }

  // 3. Apps are locked right now
  if (c.lockOn && nowMin >= c.lockFrom && nowMin < c.lockUntil) {
    const minsLeft = c.lockUntil - nowMin;
    let line = `Your ${c.lockApps} apps are locked until they’re done.`;
    if (u && (level === 'veryHigh' || level === 'high')) line = `Your ${c.lockApps} apps are locked, after ${fmtTime(u.today)} on them today.`;
    else if (minsLeft <= 60) line = `Your apps stay locked till ${clock(c.lockUntil)}, or until they’re done.`;
    return oneOf([
      [`${togo}.`, line],
      n === 1 ? ['Just one left.', 'Finish it and your apps open.'] : [`${n} habits, then your apps open.`, todo ? `Start with ${todo}.` : 'One at a time.'],
      brief && [`${brief} now?`, n === 1 ? 'Then your apps are back.' : `Then ${n - 1} more and your apps are back.`],
      did > 0 && [`${did} done already.`, `${plural(n, 'more', 'more')} and your apps are back.`],
      grows && [`Make it ${days} days in a row.`, `${togo}, and your apps open.`]
    ], seen, 'focused');
  }

  // 4. The lock starts within the hour
  const toLock = c.lockFrom - nowMin;
  if (c.lockOn && toLock > 0 && toLock <= 60) {
    return oneOf([[`Apps lock in ${plural(toLock, 'min', 'min')}.`, `Left: ${names(c.left)}.`], [`Apps lock at ${clock(c.lockFrom)}.`, todo ? `Want to start with ${todo}?` : `${togo}.`], [`${plural(toLock, 'minute')} until the lock.`, n === 1 ? 'Just one habit left.' : `${n} habits left.`]], seen, 'alert');
  }

  // 5. Screen time way above the usual
  if (u && level === 'veryHigh') {
    const options: string[] = [`Time to put it down. ${waits}`];
    if (u.avgDay && u.avgDay * 365 >= 24 * 60 * MIN) options.push(`At this pace, that’s ${Math.round((u.avgDay * 365) / (24 * 60 * MIN))} full days a year on your phone.`);
    const sessions = Math.floor(u.today / (Math.max(c.focusMinutes, 10) * MIN));
    if (sessions >= 2) options.push(`That’s ${sessions} focus sessions of ${c.focusMinutes} min. ${todo ? `Start ${todo} instead?` : 'Put it down for now?'}`);
    if (u.usualByNow) options.push(`More than double your usual by now. ${waits}`);
    return { title: `${subject}.`, line: options[turn % options.length], feel: 'aside' };
  }

  // 6. Screen time above the usual
  if (u && level === 'high') {
    const line = u.usualByNow ? `${fmtTime(u.today - u.usualByNow)} more than usual by now. ${waits}` : `Time to put it down. ${waits}`;
    return { title: `${subject}.`, line, feel: 'aside' };
  }

  // 7. A fresh morning
  if (c.dueToday > 0 && n === c.dueToday && nowMin < 12 * 60) {
    const go = todo ? `Begin with ${todo}.` : `${togo} today.`;
    return oneOf([
      [hi('Good morning', '.'), go], ['Fresh start.', go],
      grows && [`Day ${days} starts now.`, go],
      ['New day.', n === 1 ? 'One habit, and it’s yours.' : `${n} habits. One at a time.`],
      brief && [`${brief} first?`, n === 1 ? 'Then the day is done.' : 'The first one gets the day going.'],
      grows && days > c.bestStreak && ['Today can be your best streak.', `${days} days in a row. ${togo}.`]
    ], seen, c.cryo ? 'cold' : 'morning');
  }

  // 8. Light day on the phone
  if (u && level === 'low') {
    if (turn % 3 === 0) return { title: `${togo}!`, line: `Only ${fmtTime(u.today)} on social media today. Keep it that way.`, feel: 'pleased' };
  }

  // 9. Everything else
  const lock = c.lockOn && nowMin < c.lockFrom ? `${c.lockApps} apps lock at ${clock(c.lockFrom)} if ${n === 1 ? 'it’s' : 'they’re'} not done.` : late ? 'Still time before midnight.' : 'You’ve got this.';
  return oneOf([
    [`${togo}!`, lock],
    brief && [`${brief} next?`, n === 1 ? 'Then the day is done.' : `Then only ${n - 1} left.`],
    did > 0 && [`${did} done already.`, n === 1 ? `Only ${first} left.` : `${n} more to finish the day.`],
    grows && [`Make it ${days} days in a row.`, `${togo} today.`],
    n === 1 && ['Just one left.', first + '.'],
    todo && !late && ['Got two minutes?', `Start ${todo}. You can stop after that.`],
    late && ['Before you sleep.', n === 1 ? `Only ${first} left.` : `${togo}.`],
    grows && days > c.bestStreak && ['Today can be your best streak.', `${days} days in a row. ${togo}.`],
    c.cryo && ['Let’s warm up your streak.', `${togo} today.`]
  ], seen, late ? 'sleepy' : c.cryo ? 'cold' : 'keen');
}
