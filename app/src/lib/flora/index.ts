// All the garden's plant species, drawn in code (see kit.ts for the drawing style).
import * as first from './first';
import * as trees from './trees';
import * as warm from './warm';
import * as flowers from './flowers';
import * as more from './more';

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
  eucalyptus: { name: 'Rainbow eucalyptus', draw: warm.eucalyptus },
  banana: { name: 'Banana', draw: warm.banana },
  monstera: { name: 'Monstera', draw: warm.monstera },
  paradise: { name: 'Bird of paradise', draw: warm.paradise },
  dragon: { name: 'Dragon blood tree', draw: warm.dragon },
  barrel: { name: 'Barrel cactus', draw: warm.barrel },
  pricklypear: { name: 'Prickly pear', draw: warm.pricklypear },
  aloe: { name: 'Aloe', draw: warm.aloe },
  agave: { name: 'Agave', draw: warm.agave },
  echeveria: { name: 'Echeveria', draw: warm.echeveria },
  sunflower: { name: 'Sunflower', draw: flowers.sunflower },
  rose: { name: 'Rose', draw: flowers.rose },
  lavender: { name: 'Lavender', draw: flowers.lavender },
  lotus: { name: 'Lotus', draw: flowers.lotus },
  peony: { name: 'Peony', draw: flowers.peony },
  lily: { name: 'Lily', draw: flowers.lily },
  orchid: { name: 'Orchid', draw: flowers.orchid },
  poppy: { name: 'Poppy', draw: flowers.poppy },
  iris: { name: 'Iris', draw: flowers.iris },
  hibiscus: { name: 'Hibiscus', draw: flowers.hibiscus },
  foxglove: { name: 'Foxglove', draw: more.foxglove },
  daisy: { name: 'Daisy', draw: more.daisy },
  bonsai: { name: 'Bonsai', draw: more.bonsai },
  fern: { name: 'Fern', draw: more.fern },
  bamboo: { name: 'Bamboo', draw: more.bamboo },
  topiary: { name: 'Topiary', draw: more.topiary },
  blueberry: { name: 'Blueberry', draw: more.blueberry },
  holly: { name: 'Holly', draw: more.holly },
  crystal: { name: 'Crystal tree', draw: more.crystal },
  starlight: { name: 'Starlight tree', draw: more.starlight },
} as const;
export type FloraId = keyof typeof FLORA;

/** one species as SVG markup for the 200 x 260 box */
export function floraArt(id: FloraId, seed = 1) {
  const { defs, s } = FLORA[id].draw(seed);
  return `<defs>${defs.join('')}</defs>${s}`;
}
