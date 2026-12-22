// The reward for one habit done, all of it within a second and a half: the button bursts, a spark of its
// colour flies up into the day's bar, the bar jumps forward and Noto cheers. Today does the last part
// when the spark lands (SPARK_MS). Small on purpose: the big show is for finishing the day.
import { burst, ring, spark } from './celebrate';

export const SPARK_MS = 460;
const seen = (r: DOMRect) => r.width > 0 && r.top > -4 && r.bottom < innerHeight + 4;

/** Can the spark reach the bar (is it on the screen, with nothing over it)? */
export const barOnScreen = () => { const b = document.querySelector('.hero-progress .progress'); return !!b && !document.hidden && seen(b.getBoundingClientRect()); };

export function tickFx(id: string, color: string, counts: boolean) {
  const btn = document.querySelector(`[data-habit="${id}"] .habit-go, [data-habit="${id}"] .check-done`)?.getBoundingClientRect();
  if (!btn || document.hidden || !seen(btn) || document.querySelector('.party, .sheet-wrap')) return;
  const at = { x: btn.left + btn.width / 2, y: btn.top + btn.height / 2 }, c = getComputedStyle(document.documentElement).getPropertyValue(`--${color}`).trim() || '#12c79b';
  ring(at.x, at.y, '#12c79b');
  burst({ ...at, count: 16, power: 0.52, colors: [c, '#12c79b', '#ffc800'], shapes: ['circle', 'circle', 'star'] });
  const bar = document.querySelector('.hero-progress .progress'), fill = bar?.firstElementChild?.getBoundingClientRect();
  if (counts && bar && fill && barOnScreen()) spark(at, { x: Math.max(fill.right, fill.left + 6), y: fill.top + fill.height / 2 }, c, SPARK_MS);
}
