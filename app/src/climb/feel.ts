// How each mountain climbs. The ground decides the way you move, as it does for a real mountaineer:
// hands on bare rock, poles on a hillside, steps that slide back in ash, two axes in ice, rests where the
// air is thin, and long floating leaps on Mars.
export type Ground = 'rock' | 'hill' | 'ash' | 'snow' | 'ice' | 'mars';
export interface Feel {
  ground: Ground;
  /** climb: hand over hand. walk: upright, with poles. leap: both hands and feet let go */
  gait: 'climb' | 'walk' | 'leap';
  /** One pull: how long it takes (ms) and how far it gets you */
  pace: number; step: number;
  /** The longest a day's climb may take (ms) */
  most?: number;
  /** Weight: 1 on Earth */
  g?: number;
  /** How far apart the holds are */
  wide?: number;
  /** How hard a hand or an axe lands, 0 to 1 */
  hit?: number;
  /** The ground gives way: how far a step slides back */
  slip?: number;
  /** Part of every pull spent standing still to breathe */
  rest?: number;
  /** From the side, and against which you lean. It pulls on the rope too */
  wind?: number;
  /** What a hold shakes loose, and how much of it */
  loose: string; bits: number;
  /** Footprints that stay behind */
  prints?: string;
  axes?: boolean; lamp?: boolean; oxygen?: boolean;
  wear: 'light' | 'warm' | 'down' | 'space';
}

const STONE = '#f4ede4', SNOW = '#ffffff', ICE = '#dff1ff';
export const FEELS: Record<string, Feel> = {
  sugarloaf: { ground: 'rock', gait: 'climb', pace: 330, step: 5.4, loose: STONE, bits: 3, wear: 'light' }, // warm, dry rock: quick and easy
  table: { ground: 'rock', gait: 'climb', pace: 470, step: 7, wide: 1.4, hit: 0.3, loose: '#cfc3b2', bits: 4, wear: 'light' }, // a steep wall: long reaches
  nevis: { ground: 'hill', gait: 'walk', pace: 340, step: 5, loose: '#8fbf6e', bits: 2, wear: 'light' }, // a hillside, at a good walking pace
  kosciuszko: { ground: 'rock', gait: 'climb', pace: 360, step: 5.2, hit: 0.2, loose: STONE, bits: 3, wear: 'light' },
  olympus: { ground: 'rock', gait: 'climb', pace: 420, step: 6, wide: 1.2, wind: 0.45, loose: '#e8d3a4', bits: 3, wear: 'light' }, // the wind comes up from the sea
  fuji: { ground: 'ash', gait: 'walk', pace: 400, step: 5.4, slip: 1.7, loose: '#6d5566', bits: 5, prints: '#4a3548', wear: 'warm' }, // ash: every step slides back a little
  blanc: { ground: 'snow', gait: 'climb', pace: 460, step: 5.6, hit: 0.3, loose: SNOW, bits: 5, prints: '#5673ab', wear: 'warm' }, // the first deep snow
  kilimanjaro: { ground: 'hill', gait: 'walk', pace: 540, step: 5, rest: 0.16, loose: '#e2b98c', bits: 3, wear: 'warm' }, // "pole, pole": slowly, slowly
  aconcagua: { ground: 'rock', gait: 'climb', pace: 470, step: 5.6, wind: 1, loose: '#ead9b8', bits: 3, wear: 'warm' }, // the white wind
  annapurna: { ground: 'ice', gait: 'climb', pace: 500, step: 6, hit: 0.8, axes: true, loose: ICE, bits: 5, wear: 'down' }, // a wall of ice
  k2: { ground: 'ice', gait: 'climb', pace: 560, step: 6, hit: 1, axes: true, lamp: true, wind: 0.6, loose: ICE, bits: 6, wear: 'down' }, // ice, wind and night
  everest: { ground: 'snow', gait: 'climb', pace: 700, step: 6.6, most: 5200, hit: 0.2, rest: 0.3, wind: 0.35, oxygen: true, loose: SNOW, bits: 5, prints: '#5563a6', wear: 'down' }, // hardly any air: a pull, a breath
  maunakea: { ground: 'ash', gait: 'walk', pace: 420, step: 5.2, slip: 1, lamp: true, loose: '#3b3560', bits: 4, prints: '#241f46', wear: 'warm' }, // black sand under the stars
  pavonis: { ground: 'mars', gait: 'leap', pace: 1000, step: 15, g: 0.38, loose: '#f0b184', bits: 7, prints: '#93513a', wear: 'space' }, // a third of your weight
  ascraeus: { ground: 'mars', gait: 'leap', pace: 1050, step: 16, g: 0.38, wind: 0.5, loose: '#eba47c', bits: 7, prints: '#7c3f38', wear: 'space' }, // dust on the wind
  mons: { ground: 'mars', gait: 'leap', pace: 1250, step: 21, g: 0.38, loose: '#e8936a', bits: 8, prints: '#6b2f2c', wear: 'space' }, // the longest leaps of all
};

export type Wear = { coat: string; lit: string; dark: string; leg: string; legLit: string; boot: string; glove: string; hat: string; hatLit: string; pack: string; packLit: string; packDark: string; thick: number };
const BASE: Wear = { coat: '#f26a16', lit: '#ff8b38', dark: '#dd5a0e', leg: '#2c3a63', legLit: '#3d4e80', boot: '#4b2d1f', glove: '#263052', hat: '#232d4d', hatLit: '#4a5a8e', pack: '#2b56a4', packLit: '#4f7fd0', packDark: '#1d3f7c', thick: 1 };
export const WEAR: Record<Feel['wear'], Wear> = {
  light: { ...BASE, glove: '#e0a981' }, warm: BASE, down: { ...BASE, hat: '#e3600f', hatLit: '#ff9a4d', leg: '#33426f', legLit: '#46588f', thick: 1.18 },
  space: { coat: '#e9edf6', lit: '#ffffff', dark: '#c3cbdd', leg: '#cfd6e6', legLit: '#f4f6fb', boot: '#5d6787', glove: '#f26a16', hat: '#f4f6fb', hatLit: '#ffffff', pack: '#aeb8cf', packLit: '#dfe5f1', packDark: '#7d88a6', thick: 1.2 },
};

/** Pulls and time for a stretch of the way. Never longer than about four seconds: your day goes on */
export function pulls(units: number, f: Feel): { n: number; ms: number } { const most = f.most || 3900, n = Math.max(f.gait === 'leap' ? 1 : 2, Math.min(Math.round(units / f.step), Math.floor(most / f.pace)), Math.ceil(units / (f.gait === 'leap' ? 30 : 10))); return { n, ms: Math.min(most, n * f.pace) }; }
