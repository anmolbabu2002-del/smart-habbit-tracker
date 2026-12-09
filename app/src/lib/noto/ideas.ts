// What Noto knows without asking anyone: habits worth starting and exactly why, quick focus
// questions, two futures, calls from ten years ahead, and true stories. All of it works offline.
import type { Idea } from './ask';
export type FocusPlan = { label: string; minutes: number; first: string; done: string; says: string };
export type Futures = { good: string[]; bad: string[]; call: string[]; items?: string[] };

const idea = (name: string, icon: string, time: string, tiny: string, why: string): Idea => ({ name, icon, time, tiny, why });

export type Area = { id: string; label: string; icon: string; ideas: Idea[] };
export const AREAS: Area[] = [
  { id: 'founder', label: 'Founder mind', icon: 'bulb', ideas: [
    idea('Talk to one customer', 'tea', '11:00', 'Send one message', 'Most startups die building something nobody wanted. One real conversation a day is the cheapest cure there is.'),
    idea('Write ten ideas', 'bulb', '08:00', 'Write one', 'The first three are obvious. The last three hurt, and that’s where the good one hides.'),
    idea('Ask for one thing', 'target', '14:00', 'Ask for a small favour', 'Hearing “no” stops stinging after about the tenth time. Founders who can ask, get.'),
    idea('Ship something small', 'laptop', '17:00', 'Publish one sentence', 'A big launch teaches you once. A small release every day lets reality correct you every day.')
  ] },
  { id: 'focus', label: 'Sharp focus', icon: 'target', ideas: [
    idea('Phone-free first hour', 'nophone', '07:00', 'Ten minutes without it', 'Whatever you see first is what your mind chews on all morning. Make it your own plan, not someone’s post.'),
    idea('One deep hour', 'headphones', '09:00', 'Five minutes, one tab', 'Every switch leaves part of your attention behind on the last thing. One unbroken hour leaves nothing behind.'),
    idea('Plan tomorrow', 'checklist', '21:00', 'Write one task', 'Choosing tonight means waking up and starting, instead of waking up and deciding.'),
    idea('Clear the desk', 'broom', '18:00', 'Move three things', 'Your eyes keep checking whatever is in front of them. A clear desk is fewer fights to win tomorrow.')
  ] },
  { id: 'body', label: 'Strong body', icon: 'dumbbell', ideas: [
    idea('Walk 20 minutes', 'footsteps', '17:30', 'Walk to the corner', 'Stuck on a problem? Walking loosens thinking better than staring at it, and lifts your mood the same day.'),
    idea('Do 20 push-ups', 'dumbbell', '07:30', 'Do two', 'It takes one minute and no gym. What you’re really training is starting without negotiating.'),
    idea('Stretch 5 minutes', 'lotus', '21:30', 'Touch your toes', 'Hours of sitting shorten your hips and round your back. Five minutes a night undoes most of the day.'),
    idea('Lift something heavy', 'kettlebell', '18:00', 'One set at home', 'Muscle is the easiest thing to keep and the hardest to get back later. Start the account early.')
  ] },
  { id: 'learn', label: 'Fast learner', icon: 'cap', ideas: [
    idea('Read 10 pages', 'book', '21:00', 'Read one page', 'Ten pages a day is about twelve books a year. Most people will finish none of them.'),
    idea('Teach it back', 'cap', '19:00', 'Explain it in one line', 'Say what you learned in plain words, out loud. The spot where you stumble is exactly what you don’t know yet.'),
    idea('Quiz yourself', 'brain', '16:00', 'Recall three facts', 'Pulling something out of memory makes it stick far better than reading it again. It feels harder because it’s working.'),
    idea('Learn a language', 'speech', '08:30', 'Learn one word', 'Five words a day is over 1,800 a year, about what everyday conversation runs on.')
  ] },
  { id: 'calm', label: 'Calm mind', icon: 'lotus', ideas: [
    idea('Breathe 2 minutes', 'leaf', '13:00', 'Three slow breaths', 'A long breath out slows your heart on the spot. It’s the one calm switch you carry everywhere.'),
    idea('Write one worry', 'pencil', '20:30', 'Three words', 'In your head a worry loops. On paper it’s one sentence, and a sentence can be answered.'),
    idea('Name three good things', 'heart', '22:00', 'Name one', 'Your brain is built to spot threats. Two minutes of looking for the good evens out the search.'),
    idea('Sit outside', 'sunrise', '12:30', 'Step out the door', 'Ten minutes of sky and no screen. It’s where your mind files everything you threw at it today.')
  ] },
  { id: 'sleep', label: 'Deep sleep', icon: 'moon', ideas: [
    idea('Wake at one time', 'alarm', '06:30', 'Feet on the floor', 'A steady wake-up time sets your body clock more than bedtime does. Fix the morning and the night follows.'),
    idea('Get morning light', 'sun', '07:00', 'Open the curtains', 'Bright light early tells your body when the day began, so it knows when to get sleepy tonight.'),
    idea('No caffeine after 2', 'nocaffeine', '14:00', 'Swap one cup', 'About half of an afternoon coffee is still in you at bedtime. You fall asleep, but you sleep shallow.'),
    idea('Screens off by 10', 'moon', '22:00', 'Phone across the room', 'It’s not only the light. One more video is built to have no end, so you have to build one.')
  ] },
  { id: 'money', label: 'Money smart', icon: 'coin', ideas: [
    idea('Log every spend', 'calculator', '21:00', 'Log the biggest one', 'You can’t fix a leak you can’t see. Writing it down is usually enough to make it shrink.'),
    idea('Save before spending', 'piggy', '09:00', 'Move a tiny amount', 'What’s left at the end of the month is never enough. What you move first, you never miss.'),
    idea('Read about money', 'coin', '20:00', 'Read one paragraph', 'School skipped it. Five pages a day and within months you’ll know more than most adults around you.'),
    idea('Make one offer', 'trophy', '15:00', 'Message one person', 'Income is mostly the number of times you offered something useful. Most people’s number is zero.')
  ] },
  { id: 'people', label: 'Magnetic', icon: 'mic', ideas: [
    idea('Record a one-minute talk', 'mic', '19:30', 'Ten seconds', 'Hearing yourself is uncomfortable, which is why almost nobody does it. That’s the whole advantage.'),
    idea('Speak up once', 'mountain', '10:00', 'Ask one question', 'Confidence doesn’t come first. It’s what’s left after you’ve spoken up enough times and survived.'),
    idea('Message someone you admire', 'phone', '12:00', 'Say thank you', 'One short, specific message a day. Most won’t answer. The one who does can change your year.'),
    idea('Remember a name', 'smile', '18:30', 'Use it once', 'People forget what you said and keep how you made them feel. Their own name is the fastest way in.')
  ] }
];

/** Habits for the chosen areas, a fair mix, without ones already there */
export function ideasFrom(areas: string[], have: string[], n = 5): Idea[] {
  const lists = AREAS.filter(a => areas.includes(a.id)).map(a => a.ideas.filter(i => !have.some(h => h.trim().toLowerCase() === i.name.toLowerCase())));
  const out: Idea[] = [];
  for (let r = 0; r < 4; r++) for (const l of lists) if (l[r] && out.length < n) out.push(l[r]);
  return out;
}

// ── Lock me in, without the AI ──
export const ASK: { q: string; options: string[] }[] = [
  { q: 'What does done look like today?', options: ['Finished and sent', 'A solid chunk', 'Just started'] },
  { q: 'How much have you got in you?', options: ['Full tank', 'Enough', 'Running low'] }
];
export function planFor(goal: string, answers: string[]): FocusPlan {
  const at = (k: number) => { const i = ASK[k].options.indexOf(answers[k]); return i < 0 ? 1 : i; }, size = at(0), tank = at(1); // 1: the middle one
  const minutes = [[90, 50, 25], [50, 45, 25], [25, 25, 15]][size][tank];
  const label = goal.trim().replace(/^(i (need|want|have) to|work on|to)\s+/i, '').replace(/[.!]+$/, '').slice(0, 48);
  return {
    label: label.charAt(0).toUpperCase() + label.slice(1), minutes,
    first: /\b(write|essay|report|blog|email|draft|script)\b/i.test(goal) ? 'Open it and type one ugly sentence.' : /\b(study|read|chapter|exam|learn|revise|notes)\b/i.test(goal) ? 'Open to the page and read the first line out loud.' : /\b(code|app|bug|build|website|design)\b/i.test(goal) ? 'Open the file and change one line.' : 'Put the one thing you need in front of you.',
    done: ['It’s finished, and someone else has it.', 'A chunk you could show someone.', 'It’s moving, and that was the hard part.'][size],
    says: tank === 2 ? 'Low battery counts. Fifteen honest minutes.' : 'Phone’s mine now. Go get it.'
  };
}

// ── Move me ──
export const YEARS = [1, 3, 5, 10];
export const FUTURES: Futures = {
  good: ['People start asking how you do it.', 'You’re the one they call for advice.', 'The thing you kept talking about is real.', 'You don’t wonder “what if”. You know.'],
  bad: ['Same plan. Newer notebook.', 'Someone else launches your idea.', 'You say “I was going to” a lot.', 'Nothing went wrong. Nothing went anywhere.'],
  call: ['Hey. It’s you, ten years on. I can’t stay long.', 'That thing you keep putting off? It turned out to be the thing.', 'I never felt ready. I started badly, on a day exactly like today.', 'Do ten minutes now. I only exist because you did.']
};
export const CALLS: string[][] = [
  FUTURES.call,
  ['Hi, it’s me. Well, it’s you. Older, better haircut.', 'I remember today. You almost skipped it. You were this close.', 'Nobody saw what you did instead. That’s the part I’m proudest of.', 'Ten minutes. Then hang up on me and go live it.'],
  ['Finally, you picked up. It’s you from 10 years ahead.', 'You want to know the secret? It was boring. You just kept showing up.', 'The talented ones quit around year two. You were too stubborn.', 'So be stubborn. Ten minutes, right now.']
];

export type Story = { id: 'dyson' | 'cereal' | 'bin'; title: string; teaser: string; frames: string[] };
// true, and well documented: James Dyson's 5,127 prototypes; Airbnb's election cereal (2008);
// Stephen King's Carrie (1973)
export const STORIES: Story[] = [
  { id: 'dyson', title: '5,126 failures', teaser: 'The vacuum that didn’t work', frames: ['1979. A man builds a vacuum cleaner in a shed. It doesn’t work.', 'He changes one thing and builds it again. And again. Fifteen. Two hundred. Two thousand.', 'Five years go by. 5,126 machines that failed.', 'Number 5,127 worked. His name was James Dyson.', 'You’re not failing. You’re on number 12.'] },
  { id: 'cereal', title: 'The cereal box', teaser: 'How broke founders paid rent', frames: ['2008. Three founders, maxed-out credit cards, and a website almost nobody uses.', 'Investors say no. So they fold cardboard and glue cereal boxes by hand.', 'They sell them for $40 each, and make about $30,000.', 'It kept the company alive. The company was Airbnb.', 'You don’t need permission. You need to keep the lights on one more week.'] },
  { id: 'bin', title: 'In the bin', teaser: 'The book that was thrown away', frames: ['1973. A teacher, living in a trailer, writes three pages at night.', 'He hates them. He throws them in the bin.', 'His wife pulls them out, shakes off the dust and says: keep going.', 'The paperback rights sold for $400,000. It was Carrie. He was Stephen King.', 'Don’t grade it yet. Just write the next page.'] }
];

// ── Calm me ──
export const MOODS = ['Anxious', 'Overwhelmed', 'Angry', 'Sad', 'Guilty', 'Can’t sleep'];
export const KIND: Record<string, string[]> = {
  Anxious: ['Your body is getting ready for something that hasn’t happened.', 'You’ve been sure it would go badly before. Mostly, it didn’t.', 'You only have to handle the next ten minutes.'],
  Overwhelmed: ['It feels like everything because it’s all in your head at once.', 'You can’t do it all today. Nobody could.', 'One thing. Pick it, and let the rest wait.'],
  Angry: ['Anger is usually guarding something that hurt.', 'You’re allowed to feel it without acting on it yet.', 'The reply can wait. You’ll write a better one tomorrow.'],
  Sad: ['Sad isn’t broken. It means something mattered.', 'You don’t have to fix it tonight.', 'Being gentle with yourself counts as progress.'],
  Guilty: ['You care, or it wouldn’t sting.', 'A bad day isn’t a bad person.', 'The next small thing is how you make it right.'],
  'Can’t sleep': ['Resting with your eyes closed still helps.', 'Nothing in your head needs solving at this hour.', 'Tomorrow can be ordinary. That’s allowed.']
};
/** Words that mean this needs a person, not an app. Checked on the phone. */
export const CRISIS = /\b(suicid\w*|kill (myself|me)|end (it all|my life)|want to die|don.?t want to (live|be here|exist)|self.?harm\w*|hurt(ing)? myself|cut(ting)? myself|no reason to live|better off dead)\b/i;
