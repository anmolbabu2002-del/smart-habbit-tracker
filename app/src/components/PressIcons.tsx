// The habit row's button faces, drawn in 2.5D: a little camera (charcoal body with a top and a side,
// a silver ring, a glossy lens, a flash and an orange shutter) and a chunky raised tick. The same on
// every habit; the habit's own colour stays on its tile, and mint means done.
import { useId } from 'react';

export function Camera3D() {
  const id = useId().replace(/:/g, '');
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5d6880" /><stop offset="1" stopColor="#363d4e" /></linearGradient>
        <radialGradient id={`${id}l`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#7fd8ff" /><stop offset=".45" stopColor="#2f86d9" /><stop offset="1" stopColor="#16306b" /></radialGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#b9c1cf" /></linearGradient>
      </defs>
      <rect x="9.5" y="4.6" width="9.5" height="5.5" rx="2" fill="#2a303d" />
      <rect x="9.5" y="4" width="9.5" height="5" rx="2" fill="#4e576b" />
      <rect x="21" y="5.2" width="5.2" height="3.4" rx="1.4" fill="#c2541a" />
      <rect x="21" y="4.6" width="5.2" height="3" rx="1.4" fill="#ff8c42" />
      <rect x="2.5" y="9.5" width="27" height="18" rx="5.5" fill="#262b36" />
      <rect x="2.5" y="8" width="27" height="17.5" rx="5.5" fill={`url(#${id}b)`} />
      <path d="M6 9.4h20" stroke="#fff" strokeOpacity=".28" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="5.2" y="11" width="4" height="2.6" rx="1.1" fill="#ffe27a" />
      <circle cx="16.5" cy="17.6" r="7.4" fill="#262b36" />
      <circle cx="16.5" cy="16.8" r="7.4" fill={`url(#${id}r)`} />
      <circle cx="16.5" cy="16.8" r="5.4" fill="#1b202b" />
      <circle cx="16.5" cy="16.8" r="4" fill={`url(#${id}l)`} />
      <ellipse cx="14.9" cy="15.1" rx="1.6" ry="1.1" fill="#fff" opacity=".9" transform="rotate(-30 14.9 15.1)" />
      <circle cx="18.3" cy="18.7" r=".7" fill="#fff" opacity=".55" />
    </svg>
  );
}

const TICK = 'M5.5 14l5 5L21 8';

/** A raised tick: grey to tap, white on mint once done */
export function Tick3D({ done }: { done?: boolean }) {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" className="tick3d">
      <path d={TICK} transform="translate(0 2)" fill="none" stroke={done ? 'rgba(8, 110, 85, 0.55)' : '#5b6374'} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d={TICK} fill="none" stroke={done ? '#fff' : '#8a93a5'} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 13.3l3.4 3.4" stroke="#fff" strokeOpacity=".45" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
