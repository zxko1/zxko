import { NS, FORMAT, assemble, blockTextures, cleanName, craftingRecipe, lang, uniqueIds } from './addon.js';

export const SOUNDS = { stone: 'Stone', wood: 'Wood', metal: 'Metal', glass: 'Glass', grass: 'Grass', wool: 'Wool', sand: 'Sand' };

/** block: { name, png: {top, side, bottom} (side always set), hardness, light, sound, seeThrough, grid, count } */
export function buildBlock({ block, icon, tail }) {
  const label = cleanName(block.name, 'Custom block');
  const [id] = uniqueIds([{ name: label }], 'block', tail);
  const png = {};
  const materials = {};
  const method = block.seeThrough ? 'alpha_test' : 'opaque';
  const add = (face, key, data) => {
    png[key] = data;
    materials[face] = { texture: key, render_method: method };
  };
  add('*', `${NS}_${id}`, block.png.side);
  if (block.png.top) add('up', `${NS}_${id}_top`, block.png.top);
  if (block.png.bottom) add('down', `${NS}_${id}_bottom`, block.png.bottom);
  const bp = {
    [`blocks/${id}.json`]: {
      format_version: FORMAT,
      'minecraft:block': {
        description: { identifier: `${NS}:${id}`, menu_category: { category: 'construction' } },
        components: {
          'minecraft:geometry': 'minecraft:geometry.full_block',
          'minecraft:material_instances': materials,
          'minecraft:destructible_by_mining': { seconds_to_destroy: block.hardness },
          'minecraft:destructible_by_explosion': { explosion_resistance: block.hardness * 2 },
          'minecraft:light_emission': block.light,
          'minecraft:light_dampening': block.seeThrough ? 0 : 15,
        },
      },
    },
  };
  const recipe = craftingRecipe({ id: `${id}_recipe`, grid: block.grid, result: `${NS}:${id}`, count: block.count });
  if (recipe) bp[`recipes/${id}.json`] = recipe;
  const rp = {
    ...blockTextures(png),
    ...lang([[`tile.${NS}:${id}.name`, label]]),
    'blocks.json': { format_version: '1.21.40', [`${NS}:${id}`]: { sound: block.sound } },
  };
  return assemble({ name: label, icon, bp, rp });
}
