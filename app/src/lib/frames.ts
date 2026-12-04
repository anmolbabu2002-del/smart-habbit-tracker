// Camera frames for the proof checks: a clearer picture from a weaker camera, the whole view
// (not only the centre square the AI would otherwise crop to), and the near-miss rule.
// Everything stays on the phone; nothing here is saved except a time for the near-miss.

const probe = document.createElement('canvas');
probe.width = probe.height = 32;
const px = probe.getContext('2d', { willReadFrequently: true })!;

/** Average brightness (0–255) and contrast (spread) of a picture, from a tiny copy */
export function light(src: CanvasImageSource) {
  px.filter = 'none';
  px.drawImage(src, 0, 0, 32, 32);
  const d = px.getImageData(0, 0, 32, 32).data;
  let sum = 0, sq = 0;
  for (let i = 0; i < 1024; i++) { const g = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3; sum += g; sq += g * g; }
  const mean = sum / 1024;
  return { mean, spread: Math.sqrt(Math.max(0, sq / 1024 - mean * mean)) };
}

/** A dim or flat picture, brightened and given some contrast, towards what the models learned on */
function fix(c: HTMLCanvasElement) {
  const { mean, spread } = light(c);
  if (mean >= 90 && spread >= 28) return c;
  const b = Math.min(2.2, Math.max(1, 115 / Math.max(mean, 20))), k = Math.min(1.6, Math.max(1, 40 / Math.max(spread, 10)));
  const out = document.createElement('canvas');
  out.width = c.width; out.height = c.height;
  const x = out.getContext('2d', { willReadFrequently: true })!;
  x.filter = `brightness(${b.toFixed(2)}) contrast(${k.toFixed(2)})`;
  x.drawImage(c, 0, 0);
  return out;
}

const size = (v: HTMLVideoElement) => ({ w: v.videoWidth || 640, h: v.videoHeight || 480 });

/** The whole frame at up to `max` pixels on its long side, cleaned up */
export function frame(v: HTMLVideoElement, max: number) {
  const { w, h } = size(v), k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d', { willReadFrequently: true })!.drawImage(v, 0, 0, c.width, c.height);
  return fix(c);
}

/** The centre square (what the models see by default), cleaned up */
export function square(src: HTMLCanvasElement | HTMLVideoElement, side: number) {
  const w = src instanceof HTMLVideoElement ? size(src).w : src.width, h = src instanceof HTMLVideoElement ? size(src).h : src.height, s = Math.min(w, h);
  const c = document.createElement('canvas');
  c.width = c.height = side;
  c.getContext('2d', { willReadFrequently: true })!.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, side, side);
  return src instanceof HTMLVideoElement ? fix(c) : c;
}

/** The whole frame fitted inside a square (the edges the centre crop would cut off), on its own average colour */
export function whole(src: HTMLCanvasElement, side: number) {
  const w = src.width, h = src.height, k = side / Math.max(w, h), dw = w * k, dh = h * k;
  const c = document.createElement('canvas');
  c.width = c.height = side;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  px.drawImage(src, 0, 0, 1, 1);
  const [r, g, b] = px.getImageData(0, 0, 1, 1).data;
  x.fillStyle = `rgb(${r},${g},${b})`;
  x.fillRect(0, 0, side, side);
  x.drawImage(src, (side - dw) / 2, (side - dh) / 2, dw, dh);
  return c;
}

/** Wider than square enough that the centre crop loses part of the view */
export const cropsAway = (v: HTMLVideoElement) => { const { w, h } = size(v); return Math.max(w, h) / Math.min(w, h) > 1.15; };

type Track = { getCapabilities?: () => Record<string, unknown>; applyConstraints: MediaStreamTrack['applyConstraints'] };

/** Keep exposure, focus and white balance adjusting (some phones fix them at the start, often too dark) */
export async function tune(stream: MediaStream) {
  const t = stream.getVideoTracks()[0] as unknown as Track | undefined;
  const caps = t?.getCapabilities?.() || {};
  const want: Record<string, string> = {};
  for (const k of ['exposureMode', 'focusMode', 'whiteBalanceMode']) if ((caps[k] as string[] | undefined)?.includes('continuous')) want[k] = 'continuous';
  if (t && Object.keys(want).length) await t.applyConstraints({ advanced: [want] } as MediaTrackConstraints).catch(() => {});
}

/** A dark room: ask the camera itself for more exposure (better than brightening afterwards) */
export async function brighten(stream: MediaStream) {
  const t = stream.getVideoTracks()[0] as unknown as Track | undefined;
  const ec = t?.getCapabilities?.().exposureCompensation as { max: number } | undefined;
  if (t && ec && ec.max > 0) await t.applyConstraints({ advanced: [{ exposureCompensation: Math.min(ec.max, 1.5) }] } as unknown as MediaTrackConstraints).catch(() => {});
}

// ── The near-miss rule ──
// A real attempt on a weak camera usually lands just under the bar; cheats (a photo of a screen,
// sitting still) land far below it. So two near-misses within 10 minutes count as a pass.
const KEY = 'proofNearMiss', WITHIN = 10 * 60000;

/** Note a near-miss; true if there was another one for this habit in the last 10 minutes */
export function nearMiss(habitId: string): boolean {
  let all: Record<string, number> = {};
  try { all = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* start over */ }
  const now = Date.now(), before = all[habitId];
  for (const k of Object.keys(all)) if (now - all[k] > WITHIN) delete all[k];
  const second = before != null && now - before <= WITHIN;
  if (second) delete all[habitId]; else all[habitId] = now;
  localStorage.setItem(KEY, JSON.stringify(all));
  return second;
}

export function clearNearMiss(habitId: string) {
  try { const all = JSON.parse(localStorage.getItem(KEY) || '{}'); delete all[habitId]; localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* nothing kept */ }
}
