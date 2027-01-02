// Noto's bubble on Today. Each time the app is opened, Noto says it instead of it just being there: the bubble grows out of
// Noto, the words come one after the other, and then everything is still. A new message later on only brings its words.
// It never starts under something else on the screen (the climb, a celebration), and it's said once, not on every visit to
// the tab. All of it is CSS on opacity and transform, so it stays smooth on any phone.
import { useEffect, useRef, useState } from 'react';
import type { Bubble } from '../lib/bubble';
import { SPARK_MS } from '../lib/tickfx';

const AWAY = 15000;                                  // back within this: nothing is said again
const WORD = 130, SOFT = 85, GROW = 480, GAP = 380;  // ms: between the title's words, the line's words, the bubble first, before the line
const words = (t?: string) => (t || '').split(/\s+/).filter(Boolean);
/** The message without its numbers: "Apps lock in 34 min" counting down isn't a new one */
const gist = (b: Bubble | null) => `${b?.title}|${b?.line}`.replace(/\d+ habits?/g, '# habit').replace(/\d+/g, '#');
const covered = () => !!document.querySelector('.party, .peek, .page');
let said: string | null = null;                      // since the app was opened

type How = 'open' | 'new' | 'still';

export function NotoSays({ bubble, ready, fed, cheer, onTap }: { bubble: Bubble | null; ready: boolean; fed: number; cheer: string; onTap: () => void }) {
  const text = gist(bubble), box = useRef<HTMLElement | null>(null);
  const [run, setRun] = useState<{ text: string | null; how: How; id: number }>(() => ({ text: said, how: 'still', id: 0 }));
  const told = run.text === text, opening = run.text === null, busy = fed > 0;
  const a = words(bubble?.title), b = words(bubble?.line);

  // leaving the app: the bubble waits, empty, for the next time it's opened
  useEffect(() => {
    let left = 0, was: string | null = said;
    const v = () => {
      if (document.hidden) { left = Date.now(); was = said; said = null; setRun(r => ({ ...r, text: null })); }
      else if (left && Date.now() - left < AWAY) { said = was; setRun(r => ({ ...r, text: was, how: 'still' })); }
    };
    document.addEventListener('visibilitychange', v);
    return () => document.removeEventListener('visibilitychange', v);
  }, []);

  useEffect(() => {
    const hero = box.current?.closest<HTMLElement>('.hero');
    if (told || !ready || busy || !hero) return;
    let t = 0;
    const begin = () => {
      if (covered() || document.hidden) { t = window.setTimeout(begin, 350); return; }
      said = text; setRun(r => ({ text, how: r.text === null ? 'open' : 'new', id: r.id + 1 }));
    };
    hero.dataset.say = 'wait'; // Noto doesn't jump off to a habit before it's said (NotoVisit)
    t = window.setTimeout(begin, opening ? 420 : SPARK_MS + 150);
    return () => { clearTimeout(t); delete hero.dataset.say; };
  }, [told, text, ready, busy, opening]);

  // while it's being said, and a moment to read it
  useEffect(() => {
    const hero = box.current?.closest<HTMLElement>('.hero');
    if (!told || run.how === 'still' || !hero) return;
    const over = (run.how === 'open' ? GROW : 0) + a.length * WORD + GAP + b.length * SOFT + 500;
    hero.dataset.say = run.how;
    const hush = window.setTimeout(() => { hero.dataset.say = 'read'; }, over), end = window.setTimeout(() => { delete hero.dataset.say; clearInterval(look); }, over + 1500);
    // something came over it: said again once that's gone
    const look = window.setInterval(() => { if (covered()) { said = null; setRun(r => ({ ...r, text: null })); } }, 300);
    return () => { clearTimeout(hush); clearTimeout(end); clearInterval(look); delete hero.dataset.say; };
  }, [run.id, told]); // eslint-disable-line react-hooks/exhaustive-deps

  const from = run.how === 'open' ? GROW : 0, start = from + a.length * WORD + GAP;
  const spell = (list: string[], at: number, step: number) => list.map((w, i) => <i key={i} style={{ animationDelay: `${at + i * step}ms` }}>{w}{' '}</i>);
  const body = <><b>{spell(a, from, WORD)}</b><span>{spell(b, start, SOFT)}</span>{busy && <b key={cheer} className="cheer">{cheer}</b>}</>;
  const cls = 'bubble' + (told ? run.how === 'still' ? '' : ' say ' + run.how : opening ? ' hush shut' : ' hush'), key = run.id;
  return bubble?.reflect
    ? <button key={key} ref={e => { box.current = e; }} type="button" className={cls + ' tap'} onClick={onTap}>{body}</button>
    : <div key={key} ref={e => { box.current = e; }} className={cls}>{body}</div>;
}
