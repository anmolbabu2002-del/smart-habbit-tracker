// How each part of the mountain looks. Calm on purpose: every world is one soft family of colours,
// big plain shapes and lots of air, and only its light, ground and trees change as you get higher.
import type { WorldId } from '../lib/climb';

export type Way = 'stones' | 'ladder' | 'bridge' | 'rope' | 'trail';
export type Look = {
  sky: [string, string]; dusk: string[]; dark?: boolean;   // dark: light text on it
  far: string; near: string; cloud: string;
  rock: string; shade: string;                             // the mountain's lit side and its shaded side
  top: string; lip: string;                                // what lies on a ledge, and its edge
  tree?: [kind: 'round' | 'pine', light: string, dark: string]; snow?: boolean; petals?: [string, string]; // tiny flowers, in the world's own family
  sun: [x: number, y: number, r: number, c: string];
};
const NIGHT = ['#2a3268', '#5b5590', '#a97f9f', '#eab39c'];
export const LOOKS: Record<WorldId, Look> = {
  valley: { sky: ['#b9e3fa', '#eefaf0'], dusk: NIGHT, far: '#cfe9df', near: '#b5dec8', cloud: '#ffffff', rock: '#f1e7d4', shade: '#d3c3a8', top: '#a3de7f', lip: '#6fbf60', tree: ['round', '#7fca79', '#5fb067'], petals: ['#ffffff', '#ffe08a'], sun: [302, 150, 30, '#fff6d6'] },
  blossom: { sky: ['#f9d0de', '#fff5ef'], dusk: NIGHT, far: '#f3d8e1', near: '#eac5d3', cloud: '#ffffff', rock: '#f7ebe8', shade: '#dac4cb', top: '#c0e0a2', lip: '#93c882', tree: ['round', '#f8bccd', '#eb9fb7'], petals: ['#ffd3e0', '#ffffff'], sun: [84, 170, 30, '#fffaf0'] },
  autumn: { sky: ['#fdd9a8', '#fff7e8'], dusk: NIGHT, far: '#f5dcba', near: '#ecca9f', cloud: '#fffdf8', rock: '#f5e3cd', shade: '#d9ba9a', top: '#f2d080', lip: '#d9ad55', tree: ['round', '#f4a765', '#e08a4a'], petals: ['#fff3d6', '#f0986a'], sun: [304, 190, 34, '#fffbe6'] },
  pines: { sky: ['#b6e3ec', '#edfaf6'], dusk: NIGHT, far: '#c3e2e1', near: '#a6d2ce', cloud: '#ffffff', rock: '#dfe9e5', shade: '#aac4c1', top: '#a3d6a6', lip: '#74b98a', tree: ['pine', '#5fae93', '#46917c'], petals: ['#ffffff', '#bcd4f7'], sun: [88, 150, 28, '#fffdf0'] },
  snow: { sky: ['#c6daf9', '#f9f5fd'], dusk: NIGHT, far: '#d3dff6', near: '#bfd0f1', cloud: '#ffffff', rock: '#d8e1f7', shade: '#a3b6e3', top: '#ffffff', lip: '#dbe5fb', tree: ['pine', '#7fb3b5', '#629a9f'], snow: true, sun: [300, 170, 30, '#fffdf4'] },
  clouds: { sky: ['#aec7f2', '#fde6d8'], dusk: NIGHT, far: '#d9cde6', near: '#e9d3dc', cloud: '#fffaf6', rock: '#f6ebed', shade: '#c9b7d3', top: '#ffffff', lip: '#f3dfe0', snow: true, sun: [292, 330, 42, '#fff6df'] },
  aurora: { sky: ['#263468', '#7ea3c4'], dusk: ['#1a2450', '#3a4f86', '#6f8fb4'], dark: true, far: '#5b7bab', near: '#4a6799', cloud: '#a9c3de', rock: '#b4c9ea', shade: '#849ccf', top: '#f3f9ff', lip: '#c5dbf5', snow: true, sun: [300, 150, 24, '#f4f7ff'] },
  stars: { sky: ['#1f2552', '#6a67a6'], dusk: ['#161b40', '#35366f', '#6a67a6'], dark: true, far: '#5b5a98', near: '#4b4a86', cloud: '#a7a5d0', rock: '#c3c1e8', shade: '#918fc9', top: '#f7f4ff', lip: '#d6cff2', snow: true, sun: [96, 190, 34, '#fdf6e4'] }
};
