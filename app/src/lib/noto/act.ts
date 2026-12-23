// Small tools for acting: a story is a pure function of its own time (seconds), built from these.
export type Keys = [number, number][];
/** A value over time: through its key points, easing in and out of each */
export const at = (t: number, k: Keys) => {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const [a, x] = k[i - 1], [b, y] = k[i], u = (t - a) / (b - a); return x + (y - x) * u * u * (3 - 2 * u); }
  return k[k.length - 1][1];
};
/** Grows in with a small overshoot from `a`, or shrinks away again by `b` */
export const pop = (t: number, a: number, b = 1e9) => { const u = Math.min(1, Math.max(0, (t - a) / 0.42)), v = Math.min(1, Math.max(0, (b - t) / 0.25)), c = 1.9; return Math.max(0, (1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2)) * v; };
export const hop = (t: number, a: number, h: number, d = 0.42) => t < a || t > a + d ? 0 : h * 4 * ((t - a) / d) * (1 - (t - a) / d);
/** 0 until `a`, 1 from `b` on, easing between */
export const ramp = (t: number, a: number, b: number) => at(t, [[a, 0], [b, 1]]);
