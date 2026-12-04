// Noto's face as numbers. Every expression is a set of these; the live character springs from
// one set to the next, so any two expressions blend smoothly and can be mixed with talking,
// blinking and gestures on top.

export type Face = {
  eyeOpen: number;   // 1 normal, 0 shut, up to 1.3 wide
  eyeHappy: number;  // how shut eyes look: 1 smiling arcs, -1 sleepy arcs, 2 squeezed > <
  eyeSize: number;   // 1 normal
  lidTop: number;    // 0..1 how far the upper lids come down (squint, sleepy, unimpressed)
  lidAngle: number;  // -1 sad (outer corners down) .. 1 cross (inner corners down)
  lidBottom: number; // 0..1 cheeks pushing up from below (smiling eyes)
  gazeX: number;     // -1 left .. 1 right
  gazeY: number;     // -1 up .. 1 down
  browY: number;     // -1 lowered .. 1 raised
  browAngle: number; // -1 worried (inner ends up) .. 1 cross (inner ends down)
  browAsym: number;  // raises the right brow only (smug, puzzled)
  mouthOpen: number; // 0..1
  mouthSmile: number; // -1 frown .. 1 big smile
  mouthWide: number; // 0.6 .. 1.5
  mouthRound: number; // 0..1 an "o"
  mouthSide: number; // -1..1 slides the mouth to one side (smirk)
  teeth: number;     // 0..1
  tongue: number;    // 0..1
  blush: number;     // 0..1
  tilt: number;      // degrees, the whole body
  squash: number;    // + squashed wide, - stretched tall
  lift: number;      // pixels off the ground
  spin: number;      // 1 facing, -1 back (a turn around goes 1 → -1 → 1)
  armL: number;      // degrees: 0 hanging, 90 out to the side, 160 up; below 0 reaches across in front
  armR: number;
};

export type Fx = 'tears' | 'sweat' | 'zzz' | 'hearts' | 'heartEyes' | 'starEyes' | 'sparkle' | 'question' | 'anger' | 'dizzy' | 'music' | 'idea' | 'exclaim';

export const REST: Face = {
  eyeOpen: 1, eyeHappy: 1, eyeSize: 1, lidTop: 0, lidAngle: 0, lidBottom: 0, gazeX: 0, gazeY: 0,
  browY: 0, browAngle: 0, browAsym: 0,
  mouthOpen: 0, mouthSmile: 0.55, mouthWide: 1, mouthRound: 0, mouthSide: 0, teeth: 0, tongue: 0,
  blush: 0.55, tilt: 0, squash: 0, lift: 0, spin: 1, armL: 14, armR: 14
};

export type Gesture = 'none' | 'jump' | 'nod' | 'shake' | 'wave' | 'dance' | 'spin' | 'bounce' | 'shiver' | 'flex' | 'shrug' | 'facepalm' | 'clap';

export type Expression = { label: string; face: Partial<Face>; fx?: Fx[]; gesture?: Gesture; loop?: Gesture };

export const EXPRESSIONS = {
  happy: { label: 'Happy', face: {} },
  joy: { label: 'Joy', face: { eyeOpen: 0, eyeHappy: 1, mouthOpen: 0.55, mouthSmile: 1, mouthWide: 1.15, tongue: 0.6, blush: 0.8, armL: 40, armR: 40 } },
  laugh: { label: 'Laughing', face: { eyeOpen: 0, eyeHappy: 1, mouthOpen: 0.85, mouthSmile: 1, mouthWide: 1.2, tongue: 0.7, teeth: 0.6, blush: 0.9, tilt: -4 }, loop: 'bounce' },
  proud: { label: 'Proud', face: { eyeOpen: 0, eyeHappy: 1, browY: 0.5, mouthSmile: 0.9, mouthWide: 1.1, tilt: -6, blush: 0.6, armL: -30, armR: -30 }, fx: ['sparkle'] },
  love: { label: 'Love', face: { mouthSmile: 0.9, mouthOpen: 0.2, blush: 1, tilt: 5, armL: -40, armR: -40 }, fx: ['heartEyes', 'hearts'] },
  starstruck: { label: 'Starstruck', face: { mouthOpen: 0.6, mouthSmile: 0.8, mouthRound: 0.2, blush: 0.8, browY: 0.8, armL: 150, armR: 150 }, fx: ['starEyes', 'sparkle'] },
  excited: { label: 'Excited', face: { eyeOpen: 1.2, eyeSize: 1.08, browY: 0.8, mouthOpen: 0.7, mouthSmile: 1, mouthWide: 1.2, tongue: 0.5, blush: 0.8, armL: 150, armR: 150 }, loop: 'bounce' },
  surprised: { label: 'Surprised', face: { eyeOpen: 1.3, eyeSize: 1.1, browY: 1, mouthOpen: 0.6, mouthRound: 1, mouthSmile: 0, armL: 55, armR: 55 }, fx: ['exclaim'] },
  shocked: { label: 'Shocked', face: { eyeOpen: 1.3, eyeSize: 0.75, browY: 1, mouthOpen: 1, mouthRound: 0.7, mouthSmile: -0.3, squash: -0.1, blush: 0.2, armL: 120, armR: 120 }, fx: ['exclaim'] },
  sad: { label: 'Sad', face: { eyeOpen: 0.85, lidTop: 0.25, lidAngle: -0.8, browAngle: -1, browY: 0.2, mouthSmile: -0.7, mouthWide: 0.85, gazeY: 0.5, tilt: 3, blush: 0.3, armL: 4, armR: 4, squash: 0.04 } },
  crying: { label: 'Crying', face: { eyeOpen: 0, eyeHappy: 2, browAngle: -1, browY: 0.3, mouthOpen: 0.55, mouthSmile: -0.9, mouthWide: 1.1, blush: 0.6, armL: -60, armR: -60 }, fx: ['tears'], loop: 'shiver' },
  angry: { label: 'Cross', face: { lidTop: 0.32, lidAngle: 1, browAngle: 1, browY: -0.6, mouthSmile: -0.6, mouthWide: 0.9, teeth: 0.5, mouthOpen: 0.15, blush: 0.2, squash: 0.06, armL: -20, armR: -20 }, fx: ['anger'] },
  annoyed: { label: 'Unimpressed', face: { lidTop: 0.5, lidAngle: 0, browY: -0.2, mouthSmile: -0.2, mouthWide: 0.8, mouthSide: 0.5, gazeX: -0.6, blush: 0.3 } },
  smug: { label: 'Smug', face: { lidTop: 0.4, lidBottom: 0.4, browAsym: 1, mouthSmile: 0.8, mouthWide: 0.9, mouthSide: 0.6, tilt: -5, gazeX: 0.4, armL: -30, armR: -30 } },
  thinking: { label: 'Thinking', face: { gazeX: 0.7, gazeY: -0.8, browAsym: 0.8, mouthSmile: 0.05, mouthWide: 0.7, mouthSide: 0.4, tilt: 4, armR: -78 }, fx: ['question'] },
  idea: { label: 'Idea', face: { eyeOpen: 1.2, browY: 1, mouthOpen: 0.35, mouthSmile: 0.9, gazeY: -0.6, armR: 165 }, fx: ['idea'], gesture: 'jump' },
  sleepy: { label: 'Sleepy', face: { lidTop: 0.62, browY: -0.1, mouthSmile: 0.1, mouthWide: 0.8, tilt: 6, gazeY: 0.3, squash: 0.05, armL: 2, armR: 2 }, fx: ['zzz'] },
  asleep: { label: 'Asleep', face: { eyeOpen: 0, eyeHappy: -1, mouthOpen: 0.18, mouthRound: 0.8, mouthWide: 0.7, tilt: 9, squash: 0.08, armL: 0, armR: 0 }, fx: ['zzz'] },
  nervous: { label: 'Nervous', face: { eyeOpen: 1.1, eyeSize: 0.85, browAngle: -0.7, browY: 0.4, mouthSmile: 0.2, mouthWide: 1.2, teeth: 1, mouthOpen: 0.25, gazeX: -0.4, blush: 0.5, armL: -45, armR: -45 }, fx: ['sweat'], loop: 'shiver' },
  determined: { label: 'Determined', face: { lidTop: 0.18, lidAngle: 0.6, browAngle: 0.8, browY: -0.3, mouthSmile: 0.5, mouthWide: 0.9, armR: 150, squash: -0.04 }, gesture: 'flex' },
  confused: { label: 'Confused', face: { browAsym: 1, browAngle: -0.3, mouthSmile: -0.15, mouthSide: -0.5, mouthWide: 0.8, tilt: -10, gazeY: -0.3 }, fx: ['question'], gesture: 'shrug' },
  wink: { label: 'Wink', face: { mouthSmile: 1, mouthWide: 1.1, mouthSide: 0.3, blush: 0.8, tilt: -5, armR: 120 } },
  embarrassed: { label: 'Embarrassed', face: { eyeOpen: 0, eyeHappy: 1, mouthSmile: 0.5, mouthWide: 0.7, blush: 1, gazeX: -0.8, tilt: -8, armL: -70, armR: -70, squash: 0.06 }, fx: ['sweat'] },
  dizzy: { label: 'Dizzy', face: { mouthOpen: 0.3, mouthSmile: -0.1, mouthSide: 0.6, tilt: 12, blush: 0.4 }, fx: ['dizzy'], loop: 'shiver' },
  singing: { label: 'Singing', face: { eyeOpen: 0, eyeHappy: 1, mouthOpen: 0.5, mouthRound: 0.7, blush: 0.7, tilt: -6, armL: 60, armR: 60 }, fx: ['music'], loop: 'dance' },
  listening: { label: 'Listening', face: { eyeOpen: 1.12, eyeSize: 1.04, browY: 0.6, mouthSmile: 0.45, mouthWide: 0.85, tilt: -7, gazeY: -0.1, blush: 0.6, armR: 62 } },
  sorry: { label: 'Sorry', face: { eyeOpen: 0.9, browAngle: -0.9, browY: 0.4, mouthSmile: -0.25, mouthWide: 0.7, gazeY: 0.6, blush: 0.6, armL: -55, armR: -55, squash: 0.05 } }
} satisfies Record<string, Expression>;

export type ExpressionId = keyof typeof EXPRESSIONS;

// ── Talking: the mouth shape for each kind of sound ──
export type Viseme = 'rest' | 'closed' | 'open' | 'wide' | 'mid' | 'round' | 'pucker' | 'teeth';
export const VISEMES: Record<Viseme, Partial<Face>> = {
  rest: { mouthOpen: 0.04, mouthRound: 0, mouthWide: 1, teeth: 0 },
  closed: { mouthOpen: 0, mouthRound: 0, mouthWide: 0.92, teeth: 0 },          // m b p
  open: { mouthOpen: 0.78, mouthRound: 0, mouthWide: 1.08, teeth: 0.2 },        // a
  wide: { mouthOpen: 0.42, mouthRound: 0, mouthWide: 1.3, teeth: 0.6 },         // e i
  mid: { mouthOpen: 0.28, mouthRound: 0, mouthWide: 1.05, teeth: 0.4 },         // t d n s k l r
  round: { mouthOpen: 0.55, mouthRound: 0.9, mouthWide: 0.85, teeth: 0 },       // o
  pucker: { mouthOpen: 0.25, mouthRound: 1, mouthWide: 0.7, teeth: 0 },         // u w
  teeth: { mouthOpen: 0.14, mouthRound: 0, mouthWide: 1.05, teeth: 1 }          // f v
};

const SOUND: [RegExp, Viseme][] = [
  [/[mbp]/, 'closed'], [/[aá]/, 'open'], [/[eéiíy]/, 'wide'], [/[oó]/, 'round'], [/[uúwq]/, 'pucker'], [/[fv]/, 'teeth'],
  [/[a-zñ]/, 'mid']
];

/** A line of text as timed mouth shapes (used until a real voice gives its own timings) */
/** charAt (optional) is filled with the moment each character starts, to follow a real voice */
export function visemesFor(text: string, charMs = 62, charAt?: number[]): { at: number; v: Viseme }[] {
  const out: { at: number; v: Viseme }[] = [];
  let t = 0;
  const s = text.toLowerCase();
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (charAt) charAt[i] = t;
    if (/[.!?]/.test(ch)) { out.push({ at: t, v: 'rest' }); t += 300; continue; }
    if (/[,;:]/.test(ch)) { out.push({ at: t, v: 'rest' }); t += 170; continue; }
    if (/\s/.test(ch)) { out.push({ at: t, v: 'mid' }); t += charMs * 0.6; continue; }
    if (ch === 'h' || (ch === s[i - 1] && /[a-z]/.test(ch))) { t += charMs * 0.5; continue; } // silent-ish, doubled letters
    const v = SOUND.find(([re]) => re.test(ch))?.[1];
    if (!v) continue;
    out.push({ at: t, v });
    t += v === 'open' || v === 'round' ? charMs * 1.25 : charMs;
  }
  out.push({ at: t, v: 'rest' });
  return out;
}

/** The mouth shape at a moment of a viseme track */
export function visemeAt(track: { at: number; v: Viseme }[], ms: number): Viseme {
  let v: Viseme = 'rest';
  for (const k of track) { if (k.at > ms) break; v = k.v; }
  return v;
}
