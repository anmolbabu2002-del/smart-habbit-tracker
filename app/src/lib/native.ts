// Talking to the Android app (Capacitor) without bundling its JS: the native shell injects
// window.Capacitor, and every plugin call goes through it. On the website these calls just fail
// quietly and the features that need them stay hidden.

type Cap = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: Record<string, Record<string, (o?: unknown) => Promise<unknown>>>;
  nativePromise?: (plugin: string, method: string, o?: unknown) => Promise<unknown>;
};
const cap = () => (window as unknown as { Capacitor?: Cap }).Capacitor;

export const isNative = (() => {
  try {
    const c = cap();
    if (c?.isNativePlatform) return c.isNativePlatform();
    if (c?.getPlatform) return c.getPlatform() !== 'web';
  } catch { /* website */ }
  return false;
})();

export function native<T = unknown>(plugin: string, method: string, options: object = {}): Promise<T> {
  const c = cap();
  if (!isNative || !c) return Promise.reject(new Error('Not running in the Android app'));
  const p = c.Plugins?.[plugin];
  if (p && typeof p[method] === 'function') return p[method](options) as Promise<T>;
  if (c.nativePromise) return c.nativePromise(plugin, method, options) as Promise<T>;
  return Promise.reject(new Error(plugin + ' is not available'));
}

// The AI chat, voices and book proxy live on the website, where the API keys stay hidden.
export const REMOTE = 'https://ultradiann.netlify.app';
export const api = (path: string) => (isNative ? REMOTE : '') + path;

// ── Haptics ──
// Android's own crisp effects (the Feel plugin): a tick, a firm click, a double tap for "done", a
// swell into a click for a finished habit, a knock for the lock, a stutter for an error. Every
// sound in the app comes with its matching one (lib/sound.ts). One effect at a time: the first
// one in a moment wins, so a tap never doubles up with what it triggered.
export type Feel = 'tick' | 'tap' | 'click' | 'heavy' | 'toggle' | 'pop' | 'success' | 'rise' | 'warning' | 'error' | 'party' | 'notch' | 'notchBig';
let feelOn = true;
export function setHapticsEnabled(on: boolean) { feelOn = on; }
let lastBuzz = 0;
export function feel(name: Feel) {
  if (!feelOn) return;
  const now = performance.now();
  if (now - lastBuzz < (name === 'notch' || name === 'notchBig' ? 30 : 90)) return; // a dial turned fast: every step is felt
  lastBuzz = now;
  if (isNative) native('Feel', 'play', { name }).catch(() => older(name));
  else navigator.vibrate?.(WEB[name]);
}
const WEB: Record<Feel, number | number[]> = { tick: 6, tap: 10, click: 16, heavy: 30, toggle: [8, 50, 12], pop: 14, success: [12, 60, 24], rise: [10, 40, 30], warning: [20, 80, 12], error: [30, 50, 30, 50, 30], party: [14, 90, 14, 90, 20, 90, 40], notch: 22, notchBig: 38 };
// an app built before the Feel plugin: Capacitor's plain haptics
function older(name: Feel) {
  if (name === 'success' || name === 'rise' || name === 'party') native('Haptics', 'notification', { type: 'SUCCESS' }).catch(() => {});
  else if (name === 'error' || name === 'warning') native('Haptics', 'notification', { type: name.toUpperCase() }).catch(() => {});
  else native('Haptics', 'impact', { style: name === 'heavy' || name.startsWith('notch') ? 'HEAVY' : name === 'click' ? 'MEDIUM' : 'LIGHT' }).catch(() => {});
}
export const haptic = {
  tap: () => feel('tap'),
  medium: () => feel('click'),
  heavy: () => feel('heavy'),
  success: () => feel('success'),
  warning: () => feel('warning'),
  error: () => feel('error'),
  party: () => feel('party')
};

/**
 * Every button, icon, tab, switch and option gives a light tick under the finger, like the big
 * apps. A tap whose own action already vibrates (ticking a habit, an error) doesn't get a second one.
 */
export function tapHaptics() {
  const TAPPABLE = 'button, a[href], [role="button"], [role="tab"], [role="switch"], label, select, input[type="checkbox"], input[type="radio"], .tappable';
  document.addEventListener('click', e => {
    const el = (e.target as Element | null)?.closest?.(TAPPABLE) as HTMLButtonElement | null;
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    const at = performance.now();
    setTimeout(() => { if (lastBuzz < at) feel('tap'); }, 0); // after the tap's own handler has run
  }, true);
}

/** Big media files (meditation sounds) stream from the website instead of bloating the app */
export const media = (file: string) => (isNative ? `${REMOTE}/media/${file}` : `media/${file}`);

/** Listen to a native plugin event (Plugins proxy, or the bridge's callback API as a fallback) */
export function listenNative<T = unknown>(plugin: string, eventName: string, cb: (data: T) => void) {
  if (!isNative) return;
  const c = cap() as Cap & { nativeCallback?: (p: string, m: string, o: unknown, cb: (d: T) => void) => void };
  try {
    const p = c?.Plugins?.[plugin] as unknown as { addListener?: (e: string, f: (d: T) => void) => void } | undefined;
    if (p && typeof p.addListener === 'function') p.addListener(eventName, cb);
    else c?.nativeCallback?.(plugin, 'addListener', { eventName }, cb);
  } catch { /* plugin missing in an older build */ }
}
