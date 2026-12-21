// All the garden's plant species, drawn in code (see kit.ts for the drawing style).
import * as first from './first';
import * as trees from './trees';

export const FLORA = {
  maple: { name: 'Maple', draw: first.maple },
  willow: { name: 'Weeping willow', draw: first.willow },
  birch: { name: 'Birch', draw: first.birch },
  spruce: { name: 'Spruce', draw: first.spruce },
  palm: { name: 'Coconut palm', draw: first.palm },
  saguaro: { name: 'Saguaro cactus', draw: first.saguaro },
  wisteria: { name: 'Wisteria', draw: first.wisteria },
  hydrangea: { name: 'Hydrangea', draw: first.hydrangea },
  tulips: { name: 'Tulips', draw: first.tulips },
  baobab: { name: 'Baobab', draw: first.baobab },
  oak: { name: 'Oak', draw: trees.oak },
  cherry: { name: 'Cherry blossom', draw: trees.cherry },
  ginkgo: { name: 'Ginkgo', draw: trees.ginkgo },
  olive: { name: 'Olive', draw: trees.olive },
  apple: { name: 'Apple', draw: trees.apple },
  magnolia: { name: 'Magnolia', draw: trees.magnolia },
  jacaranda: { name: 'Jacaranda', draw: trees.jacaranda },
  flame: { name: 'Flame tree', draw: trees.flame },
  cypress: { name: 'Cypress', draw: trees.cypress },
  cedar: { name: 'Cedar', draw: trees.cedar },
} as const;
export type FloraId = keyof typeof FLORA;

/** one species as SVG markup for the 200 x 260 box */
export function floraArt(id: FloraId, seed = 1) {
  const { defs, s } = FLORA[id].draw(seed);
  return `<defs>${defs.join('')}</defs>${s}`;
}
