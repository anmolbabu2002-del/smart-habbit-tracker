// A tap on what Noto says takes you to the habit it's about: the row comes to the middle and lights up once. Nothing more:
// it isn't ticked and the camera stays closed.
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The smooth scroll has come to rest */
export async function settled(el: HTMLElement) {
  for (let i = 0, y = NaN; i < 14; i++) { await wait(70); const n = el.getBoundingClientRect().top; if (Math.abs(n - y) < 0.5) return; y = n; }
}
const LIT = 1900; let off = 0;
export async function showRow(id: string) {
  const el = document.querySelector<HTMLElement>(`[data-habit="${id}"]`); if (!el) return;
  clearTimeout(off); document.querySelectorAll('.card.shown').forEach(x => x.classList.remove('shown'));
  const r = el.getBoundingClientRect();
  if (r.top < 60 || r.bottom > innerHeight - 110) { el.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); await settled(el); }
  void el.offsetWidth; el.classList.add('shown'); // starts again when tapped twice
  off = window.setTimeout(() => el.classList.remove('shown'), LIT);
}
