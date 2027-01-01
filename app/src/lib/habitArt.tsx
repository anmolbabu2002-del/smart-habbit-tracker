// Each habit's icon, drawn to a small picture for its reminder and alarm and for the Habit Lock
// screen on Android (they can't draw the app's icons themselves). Redrawn only when the icon or colour changes.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { HabitIcon } from '../components/HabitIcon';
import { SECOND } from '../components/StageRing';
import { crownKit } from './crown';
import { votesOf } from './identity';
import { native, isNative } from './native';
import type { Color, Habit } from './types';

const MAIN: Record<Color, string> = { orange: '#ff8c42', mint: '#12c79b', blue: '#1cb0f6', purple: '#a560e8', yellow: '#ffc800', red: '#ff4b4b' };
const soft = (hex: string, k: number) => '#' + [1, 3, 5].map(n => Math.round(255 + (parseInt(hex.slice(n, n + 2), 16) - 255) * k).toString(16).padStart(2, '0')).join('');
const KEY = 'habitArtSig4'; // a new number when the drawing changes, so every phone redraws once

function iconSrc(h: Habit, light: boolean): string {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-9999px;top:0;';
  document.body.appendChild(host);
  const root = createRoot(host);
  flushSync(() => root.render(<HabitIcon icon={h.icon} color={h.color} size={144} light={light} />));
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

/** The habit's tile as on Today, flat and calm: its own coloured icon on a soft tint, later in full colour with a
 *  white icon, as the habit grows (lib/crown.ts), or their own photo. As PNG base64, solid, so it looks the same on
 *  the widget, in a reminder and on the orange lock screen */
export async function tile(h: Habit): Promise<string> {
  const grown = crownKit(votesOf(h)).tile, full = grown === 2 || grown === 3;
  const src = iconSrc(h, full), S = 192, c = MAIN[h.color] || MAIN.orange;
  const img = new Image();
  await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error('icon')); img.src = src; });
  const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
  const g = cv.getContext('2d')!;
  g.beginPath(); g.roundRect(4, 4, S - 8, S - 8, 54); 
  const face = g.createLinearGradient(40, 0, 130, S); face.addColorStop(0.35, soft(c, 0.84)); face.addColorStop(1, soft(grown === 3 ? SECOND[h.color] || c : c, 0.84));
  g.fillStyle = grown === 5 ? '#f4d68c' : full ? face : soft(c, grown ? 0.22 : 0.17); g.fill();
  if (src.startsWith('data:image/svg')) g.drawImage(img, 28, 28, 136, 136);
  else { g.clip(); g.drawImage(img, 4, 4, S - 8, S - 8); }
  return cv.toDataURL('image/png').split(',')[1];
}

export async function syncHabitArt(habits: Habit[]) {
  if (!isNative) return;
  const old: Record<string, string> = JSON.parse(localStorage.getItem(KEY) || '{}');
  const next: Record<string, string> = {}, icons: { id: string; png: string }[] = [];
  for (const h of habits) {
    const sig = h.icon + '|' + h.color + '|' + crownKit(votesOf(h)).tile;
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
