// Each timed habit's icon, drawn to a small picture for its reminder and alarm on Android
// (notifications can't draw the app's icons themselves). Redrawn only when the icon or colour changes.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { HabitIcon } from '../components/HabitIcon';
import { native, isNative } from './native';
import type { Color, Habit } from './types';

const SOFT: Record<Color, string> = { orange: '#fff0e5', mint: '#dcf8ef', blue: '#ddf4ff', purple: '#f3e8ff', yellow: '#fff6cc', red: '#ffe1e1' };
const EDGE: Record<Color, string> = { orange: '#ffd2b0', mint: '#a8ecd9', blue: '#b5e5fc', purple: '#dcc2f6', yellow: '#ffe98a', red: '#ffc0c0' };
const KEY = 'habitArtSig2'; // v1 was never really saved (wrong plugin name), so every phone redraws once

function iconSrc(h: Habit): string {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-9999px;top:0;';
  document.body.appendChild(host);
  const root = createRoot(host);
  flushSync(() => root.render(<HabitIcon icon={h.icon} color={h.color} size={120} />));
  const el = host.firstElementChild;
  let src = '';
  if (el instanceof HTMLImageElement) src = el.src;
  else if (el) {
    el.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    (el as SVGElement).style.filter = '';
    src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(el));
  }
  root.unmount(); host.remove();
  return src;
}

/** A rounded tile in the habit's soft colour with its icon, as PNG base64 */
export async function tile(h: Habit): Promise<string> {
  const src = iconSrc(h), S = 192;
  const img = new Image();
  await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error('icon')); img.src = src; });
  const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
  const g = cv.getContext('2d')!;
  const round = (y: number, fill: string) => { g.beginPath(); g.roundRect(4, y, S - 8, S - 14, 44); g.fillStyle = fill; g.fill(); };
  round(10, EDGE[h.color] || EDGE.orange);
  round(4, SOFT[h.color] || SOFT.orange);
  const n = 124, x = (S - n) / 2, y = (S - 10 - n) / 2;
  if (img.src.startsWith('data:image/svg')) g.drawImage(img, x, y, n, n);
  else { g.save(); g.beginPath(); g.roundRect(x, y, n, n, 30); g.clip(); g.drawImage(img, x, y, n, n); g.restore(); }
  return cv.toDataURL('image/png').split(',')[1];
}

export async function syncHabitArt(habits: Habit[]) {
  if (!isNative) return;
  const old: Record<string, string> = JSON.parse(localStorage.getItem(KEY) || '{}');
  const next: Record<string, string> = {}, icons: { id: string; png: string }[] = [];
  for (const h of habits) {
    if (h.at == null) continue;
    const sig = h.icon + '|' + h.color;
    next[h.id] = sig;
    if (old[h.id] === sig) continue;
    try { icons.push({ id: h.id, png: await tile(h) }); } catch { delete next[h.id]; }
  }
  if (!icons.length && Object.keys(old).length === Object.keys(next).length) return;
  try {
    await native('UltradianHabitLock', 'saveHabitArt', { icons, keep: Object.keys(next) });
    localStorage.setItem(KEY, JSON.stringify(next)); // remembered only once the phone has them, so a failure retries
  } catch (e) { console.warn('Habit pictures not saved', e); }
}
