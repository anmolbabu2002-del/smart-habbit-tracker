// Climb, the tab: one mountain, your path on it, you now and you 30 days ago. Whatever wasn't seen yet
// (a tick from the widget, the habits of today) grows in front of you when you open it. Then it's still.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Plus } from '@phosphor-icons/react';
import { useApp } from '../lib/store';
import { goalOf } from '../lib/climb';
import { useParty } from '../lib/celebrate';
import { play } from '../lib/sound';
import { PeakArt, fullCam, growMs, placeArt, spotOf } from './Peak';
import { Height } from './Height';
import { fullDay, gained, meters, monthAgo, sawToday, seenHeight, useClimb } from './useClimb';

export function Climb() {
  const s = useApp(), t = useClimb(s), party = useParty(), { peak, base } = goalOf(s, t.now), ago = monthAgo(s);
  const [from] = useState(() => seenHeight(s, t)), [m, setM] = useState(from);
  const { dark, mist } = placeArt(peak, spotOf(peak, base, m).n), ms = useRef(0); if (t.now > m) ms.current = growMs(peak, base, m, t.now);
  useEffect(() => {
    if (party) return; if (t.now <= m) { setM(t.now); sawToday(t); return; }
    const x = setTimeout(() => { play(fullDay(t) ? 'camp' : 'grow'); setM(t.now); sawToday(t); }, 520);
    return () => clearTimeout(x);
  }, [t.now, t.done, party]); // eslint-disable-line react-hooks/exhaustive-deps

  // the mountain stands just above the card, whatever the size of the phone
  const box = useRef<HTMLElement>(null), card = useRef<HTMLElement>(null), [size, setSize] = useState({ w: 0, foot: 0 }), cam = useMemo(() => fullCam(size.w, size.foot), [size]);
  useLayoutEffect(() => {
    const fit = () => { const w = box.current!.clientWidth, foot = card.current!.offsetTop; setSize(s => s.w === w && s.foot === foot ? s : { w, foot }); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(box.current!); ro.observe(card.current!); return () => ro.disconnect();
  }, []);

  const up = ago == null ? 0 : t.now - ago, empty = !s.habits.length;
  const say = t.mark ? 'The climb goes on tomorrow' : up > 0 ? `+${meters(up)} in 30 days` : t.now > Math.min(from, t.start) ? gained(s, t, from) : `Every finished day is ${meters(50)}`;
  return <main ref={box} className={'screen climb' + (dark ? ' dark' : '')} style={{ background: mist }}>
    <h1 className="sr-only">Climb</h1>
    {size.w > 0 && <PeakArt key={peak.m} peak={peak} base={base} m={m} next={t.now} ago={ago} cam={cam} />}
    <header className="climb-head" role="status" aria-label={`${t.now} metres up. ${say}`}><b><Height to={m} ms={ms.current} /><small> m</small></b><span>{say}</span></header>
    <section ref={card} className={'climb-card' + (empty ? ' bare' : '')}>
      {empty ? <button type="button" className="btn big block cta" onClick={() => { play('tap'); window.dispatchEvent(new CustomEvent('ultradian:tab', { detail: 'today' })); }}><Plus size={18} weight="bold" /> Add a habit to start</button>
        : <><i>Next{peak.note ? `, ${peak.note}` : ''}</i><b>{peak.name}</b><span>{meters(Math.max(0, peak.m - t.now))} to go</span></>}
    </section>
  </main>;
}
