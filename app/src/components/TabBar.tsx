import { useEffect, useRef, useState } from 'react';
import { HouseSimple, Timer, Plant, SquaresFour } from '@phosphor-icons/react';
import { useApp } from '../lib/store';
import { votesNow } from '../lib/garden';
import { haptic } from '../lib/native';

export type Tab = 'today' | 'focus' | 'garden' | 'more';

const TABS: { id: Tab; label: string; Icon: typeof HouseSimple }[] = [
  { id: 'today', label: 'Today', Icon: HouseSimple },
  { id: 'focus', label: 'Focus', Icon: Timer },
  { id: 'garden', label: 'Garden', Icon: Plant },
  { id: 'more', label: 'More', Icon: SquaresFour }
];

export function TabBar({ active, onChange }: { active: Tab; onChange: (t: Tab) => void }) {
  // when a tick adds a vote, the Garden tab's plant gives a little growing bounce and a leaf
  const habits = useApp().habits;
  const total = Object.values(votesNow(habits)).reduce((a, b) => a + b, 0);
  const last = useRef(total);
  const [grow, setGrow] = useState(0);
  useEffect(() => {
    if (total > last.current) { setGrow(g => g + 1); }
    last.current = total;
  }, [total]);
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map(({ id, label, Icon }) => (
        <button key={id} type="button" className={'tab' + (active === id ? ' on' : '')} onClick={() => { haptic.tap(); onChange(id); }} aria-current={active === id ? 'page' : undefined}>
          <span className={'tab-icon' + (id === 'garden' && grow ? ' grow' : '')} key={id === 'garden' ? grow : undefined}>
            <Icon size={24} weight={active === id ? 'fill' : 'bold'} />
            {id === 'garden' && grow > 0 && <i className="tab-leaf" />}
          </span>
          <span className="tab-label">{label}</span>
        </button>
      ))}
    </nav>
  );
}
