// Noto's bubble on Today. Each time the app is opened, Noto says it instead of it just being there: the bubble grows out of
// Noto, the words come one after the other, and then everything is still. A new message later on only brings its words.
// It never starts under something else on the screen (the climb, a celebration), and it's said once, not on every visit to
// the tab. All of it is CSS on opacity and transform, so it stays smooth on any phone.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { CaretRight } from '@phosphor-icons/react';
import type { Bubble } from '../lib/bubble';
import { gistOf, heard, nextTurn, round, touch, turn } from '../lib/noto/turn';
import { paceOf } from '../lib/noto/pace';
import type { Voice } from './NotoSeat';
import { feel } from '../lib/native';
import { still } from '../lib/showrow';
import { SPARK_MS } from '../lib/tickfx';

const AWAY = 15000, GROW = 480, QUIET = 2200;                      // ms: back within this, nothing is said again; the bubble first, then the words (lib/noto/pace.ts)
const words = (t?: string) => (t || '').split(/\s+/).filter(Boolean);
/** A countdown ("Apps lock in 34 min") isn't a new message */
const gist = (b: Bubble | null) => gistOf(b?.title, b?.line);
/** What matters in the title, lit up now and then: "3 habits", "10 days", or the habit in "Gym next?". Nothing else */
const markOf = (w: string[]) => { const i = w.findIndex(x => /^\d+$/.test(x)); return i >= 0 ? [i, i + 1] : /^(next|now|first)\?$/.test(w[w.length - 1] || '') ? w.map((_, j) => j).slice(0, -1) : []; };
const covered = () => !!document.querySelector('.party, .peek, .page');
/** Not where you'd see it: scrolled away, or Noto is out on a visit (NotoVisit) */
const unseen = (hero: HTMLElement) => hero.getBoundingClientRect().bottom < 60 || !!hero.dataset.away;
/** While Noto begins, the rest of Today steps back a little (body[data-quiet] in app.css). A touch anywhere ends it */
let calm = 0;
const loud = () => { clearTimeout(calm); delete document.body.dataset.quiet; removeEventListener('pointerdown', loud, true); };
const quiet = (ms: number) => { if (still()) return; loud(); document.body.dataset.quiet = '1'; addEventListener('pointerdown', loud, true); calm = window.setTimeout(loud, ms); };
let said: string | null = null;                      // since the app was opened

type How = 'open' | 'new' | 'still';
// how the bubble comes in, and how its words do: 4 x 4 ways, a different one each time. Dots: Noto thinks for a moment first
const COMES = ['grow', 'dots', 'unroll', 'drop'], WORDS = ['rise', 'pop', 'mouth', 'fall'], DOTS = 1250;
const styleOf = (n: number) => ({ come: COMES[round(4, n)], word: WORDS[round(4, n + Math.floor(n / 8) + 1)], mark: round(3, n) === 0 });

export function NotoSays({ bubble, ready, fed, cheer, voice, onTap }: { bubble: Bubble | null; ready: boolean; fed: number; cheer: string; voice: RefObject<Voice | null>; onTap?: () => void }) {
  const text = gist(bubble), box = useRef<HTMLElement | null>(null);
  const [run, setRun] = useState<{ text: string | null; how: How; id: number }>(() => ({ text: said, how: 'still', id: 0 }));
  const told = run.text === text, opening = run.text === null, busy = fed > 0;
  const a = words(bubble?.title), b = words(bubble?.line), { n, k } = turn(), style = styleOf(n), dots = run.how === 'open' && style.come === 'dots';
  const pace = paceOf(a, b, run.how === 'open' ? dots ? DOTS : GROW : 0, k > 4 ? 0.72 : 1); // opened often today: a bit quicker
  const key = style.mark && run.how !== 'still' ? markOf(a) : [];

  // leaving the app: the bubble waits, empty, for the next time it's opened
  useEffect(() => {
    let left = 0, was: string | null = said;
    const v = () => {
      if (document.hidden) { left = Date.now(); was = said; said = null; /* a new greeting waits for the next time */ setRun(r => ({ ...r, text: null })); }
      else if (left && Date.now() - left < AWAY) { said = was; setRun(r => ({ ...r, text: was, how: 'still' })); }
      else if (left) nextTurn();
    };
    document.addEventListener('visibilitychange', v);
    return () => document.removeEventListener('visibilitychange', v);
  }, []);

  useEffect(() => {
    const hero = box.current?.closest<HTMLElement>('.hero');
    if (told || !ready || busy || !hero) return;
    let t = 0;
    const begin = () => {
      if (unseen(hero)) { delete hero.dataset.say; t = window.setTimeout(begin, 350); return; } // said when you can see it; until then Noto is free to go
      if (covered() || document.hidden) { t = window.setTimeout(begin, 350); return; }
      hero.dataset.say = 'wait'; said = text; heard(text); setRun(r => ({ text, how: r.text === null ? 'open' : 'new', id: r.id + 1 }));
    };
    hero.dataset.say = 'wait'; // Noto doesn't jump off to a habit before it's said (NotoVisit)
    t = window.setTimeout(begin, opening ? 420 : SPARK_MS + 150);
    return () => { clearTimeout(t); delete hero.dataset.say; };
  }, [told, text, ready, busy, opening]);

  // while it's being said, and a moment to read it
  useEffect(() => {
    const hero = box.current?.closest<HTMLElement>('.hero');
    if (!told || run.how === 'still' || !hero) return;
    const over = pace.end + 400;
    hero.dataset.say = run.how; voice.current?.say(pace);
    const open = run.how === 'open', big = !!bubble?.big, hey = touch(open, big);
    if (hey) feel(hey);
    if (open || big) quiet(Math.min(pace.end, QUIET));
    const hush = window.setTimeout(() => { hero.dataset.say = 'read'; }, over), end = window.setTimeout(() => { delete hero.dataset.say; clearInterval(look); }, over + 1500);
    // something came over it: said again once that's gone
    const look = window.setInterval(() => { if (covered()) { said = null; setRun(r => ({ ...r, text: null })); } }, 300);
    return () => { clearTimeout(hush); clearTimeout(end); clearInterval(look); loud(); voice.current?.hush(); delete hero.dataset.say; };
  }, [run.id, told]); // eslint-disable-line react-hooks/exhaustive-deps

  const spell = (list: string[], at: number[], mark: number[] = []) => list.map((w, i) => <i key={i} className={mark.includes(i) ? 'mark' + (mark.includes(i + 1) ? ' on' : '') : undefined} style={{ animationDelay: `${Math.round(at[i])}ms`, ...(mark.includes(i) ? { ['--mark' as string]: `${Math.round(pace.a[pace.a.length - 1] + 420 + 260 * mark.indexOf(i))}ms` } : {}) }}>{w}{' '}</i>);
  const body = <><b>{spell(a, pace.a, key)}</b><span>{spell(b, pace.b)}</span>{dots && told && <em className="dots" aria-hidden="true"><u /><u /><u /></em>}{busy && <b key={cheer} className="cheer">{cheer}</b>}</>;
  const cls = 'bubble' + (told ? run.how === 'still' ? '' : ` say ${run.how} w-${style.word} c-${style.come}` : opening ? ' hush shut' : ' hush');
  return onTap
    ? <button key={run.id} ref={e => { box.current = e; }} type="button" className={cls + ' tap'} onClick={onTap} style={{ ['--go' as string]: `${Math.round(pace.end)}ms` }}>{body}<CaretRight className="go" size={14} weight="bold" aria-hidden="true" /></button>
    : <div key={run.id} ref={e => { box.current = e; }} className={cls}>{body}</div>;
}
