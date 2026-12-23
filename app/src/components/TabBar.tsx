import { HouseSimple, Timer, Mountains, SquaresFour } from '@phosphor-icons/react';
import { haptic } from '../lib/native';

export type Tab = 'today' | 'focus' | 'climb' | 'more';

const TABS: { id: Tab; label: string; Icon: typeof HouseSimple }[] = [
  { id: 'today', label: 'Today', Icon: HouseSimple },
  { id: 'focus', label: 'Focus', Icon: Timer },
  { id: 'climb', label: 'Climb', Icon: Mountains },
  { id: 'more', label: 'More', Icon: SquaresFour }
];

export function TabBar({ active, onChange }: { active: Tab; onChange: (t: Tab) => void }) {
  // the tab bar stays still when you tick a habit: the moment belongs to the habit's own row
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map(({ id, label, Icon }) => (
        <button key={id} type="button" className={'tab' + (active === id ? ' on' : '')} onClick={() => { haptic.tap(); onChange(id); }} aria-current={active === id ? 'page' : undefined}>
          <span className="tab-icon">
            <Icon size={24} weight={active === id ? 'fill' : 'bold'} />
          </span>
          <span className="tab-label">{label}</span>
        </button>
      ))}
    </nav>
  );
}
