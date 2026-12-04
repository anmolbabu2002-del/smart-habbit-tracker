import { ChatCircleDots, MoonStars, FlowerLotus, GearSix, type Icon } from '@phosphor-icons/react';
import { play } from '../lib/sound';
import type { Color } from '../lib/types';

export type MorePage = 'journal' | 'noto' | 'notoplay' | 'meditate' | 'settings';
// the app's own places use the same plain icons as Settings; the illustrated ones are for habits
const TILES: { id: MorePage; title: string; sub: string; icon: Icon; color: Color }[] = [
  { id: 'noto', title: 'Noto', sub: 'Plan, debrief, get unstuck', icon: ChatCircleDots, color: 'blue' },
  { id: 'journal', title: 'Reflection', sub: 'One question a night', icon: MoonStars, color: 'purple' },
  { id: 'meditate', title: 'Meditate', sub: 'Breathe and focus', icon: FlowerLotus, color: 'mint' },
  { id: 'settings', title: 'Settings', sub: 'Lock, backup, theme', icon: GearSix, color: 'yellow' }
];

export function More({ open }: { open: (p: MorePage) => void }) {
  return (
    <main className="screen">
      <header className="page-head"><h1>More</h1></header>
      <div className="more-grid">
        {TILES.map(t => (
          <button key={t.id} type="button" className="card more-tile" style={{ ['--tc' as string]: `var(--${t.color}-soft)` }} onClick={() => { play('tap'); open(t.id); }}>
            <span className="more-ico" style={{ color: `var(--${t.color}-edge)` }}><t.icon size={28} weight="fill" /></span>
            <b>{t.title}</b><small>{t.sub}</small>
          </button>
        ))}
      </div>
    </main>
  );
}
