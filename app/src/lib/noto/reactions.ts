// What Noto says when it's poked, hugged, dragged or shaken (made on the phone, never sent).
import type { Say } from './brain';

// what Noto says when you play with it (picked at random, never the same twice in a row)
export const REACT: Record<string, Say[]> = {
  giggle: [{ text: 'Hehe!', quiet: false }, { text: 'That tickles!' }, { text: 'Hey!' }],
  flustered: [{ text: 'Okay, okay!' }, { text: 'Stop it, I\'m blushing!' }],
  cross: [{ text: 'Enough poking!' }, { text: 'I\'m a notebook, not a button!' }],
  woke: [{ text: 'Huh? I wasn\'t sleeping!' }],
  hug: [{ text: 'Aww. Hug!' }, { text: 'I like you too.' }],
  dropped: [{ text: 'Whee!' }, { text: 'Again!' }],
  flung: [{ text: 'Whoa. The room is spinning.' }],
  shaken: [{ text: 'Earthquake!' }, { text: 'My pages! My pages!' }]
};
let lastLine = '';
export function pick(list: Say[]) {
  const opts = list.filter(l => l.text !== lastLine);
  const l = (opts.length ? opts : list)[Math.floor(Math.random() * (opts.length || list.length))];
  lastLine = l.text;
  return l;
}

