import { FAM, begin, end, rng } from './kit.mjs';
import { EARLY } from './early.mjs';
import { LATE } from './late.mjs';
import { MORE } from './more.mjs';
import { BUDS } from './buds.mjs';
const DRAW = { ...EARLY, ...LATE, ...MORE, ...BUDS };
export const ALL = Object.keys(DRAW).filter(k => k !== 'frost');
export const COLOURS = Object.keys(FAM);
const seed = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };
/** One plant in one colour, as a complete SVG */
export function svgOf(id, fam) { begin(); return end(DRAW[id](rng(seed(id)), FAM[fam])).replace('<svg ', '<svg width="640" height="832" '); }
