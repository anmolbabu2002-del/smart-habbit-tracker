// Each habit's icon, drawn to a small picture for its reminder and alarm and for the Habit Lock
// screen on Android (they can't draw the app's icons themselves). Redrawn only when the icon or colour changes.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { HabitIcon } from '../components/HabitIcon';
import { native, isNative } from './native';
import type { Color, Habit } from './types';

const MAIN: Record<Color, string> = { orange: '#ff8c42', mint: '#12c79b', blue: '#1cb0f6', purple: '#a560e8', yellow: '#ffc800', red: '#ff4b4b' };
const LIT: Record<Color, string> = { orange: '#ffb482', mint: '#5fdcbd', blue: '#6accfa', purple: '#c699f1', yellow: '#ffdf6b', red: '#ff8b8b' };
const EDGE: Record<Color, string> = { orange: '#c9601c', mint: '#0a8769', blue: '#137fb4', purple: '#7139ab', yellow: '#c79200', red: '#bf2f35' };
const KEY = 'habitArtSig3'; // a new number when the drawing changes, so every phone redraws once

function iconSrc(h: Habit): string {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-9999px;top:0;';
  document.body.appendChild(host);
  const root = createRoot(host);
  flushSync(() => root.render(<HabitIcon icon={h.icon} color={h.color} size={120} light />));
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

/** The habit's tile as on Today, in full colour: a solid, polished key lit from above, with a white icon on it
 *  (or their own photo filling it), as PNG base64 */
export async function tile(h: Habit): Promise<string> {
  const src = iconSrc(h), S = 192, photo = !src.startsWith('data:image/svg');
  const img = new Image();
  await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error('icon')); img.src = src; });
  const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
  const g = cv.getContext('2d')!, c = MAIN[h.color] ? h.color : 'orange';
  const X = 6, W = S - 12, H = 170, R = 50, shape = (y: number) => { g.beginPath(); g.roundRect(X, y, W, H, R); };
  shape(18); g.fillStyle = EDGE[c]; g.fill(); // its side
  g.save(); shape(4); g.clip();
  if (photo) g.drawImage(img, X, 4, W, H);
  else {
    const face = g.createLinearGradient(0, 4, 0, 4 + H);
    face.addColorStop(0, LIT[c]); face.addColorStop(0.65, MAIN[c]);
    g.fillStyle = face; g.fillRect(0, 0, S, S);
  }
  const shine = g.createRadialGradient(66, 4, 0, 66, 4, 130);
  shine.addColorStop(0, `rgba(255, 255, 255, ${photo ? 0.28 : 0.32})`); shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = shine; g.fillRect(0, 0, S, S);
  const rim = g.createLinearGradient(0, 4, 0, 80);
  rim.addColorStop(0, 'rgba(255, 255, 255, 0.55)'); rim.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.lineWidth = 7; g.strokeStyle = rim; shape(5); g.stroke(); // light on the rim, only along the top
  g.restore();
  if (!photo) {
    const n = 116, x = (S - n) / 2, y = 4 + (H - n) / 2;
    g.shadowColor = EDGE[c]; g.shadowOffsetY = 5; g.shadowBlur = 3;
    g.drawImage(img, x, y, n, n);
  }
  return cv.toDataURL('image/png').split(',')[1];
}

export async function syncHabitArt(habits: Habit[]) {
  if (!isNative) return;
  const old: Record<string, string> = JSON.parse(localStorage.getItem(KEY) || '{}');
  const next: Record<string, string> = {}, icons: { id: string; png: string }[] = [];
  for (const h of habits) {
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
