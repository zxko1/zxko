import { NS, FORMAT, assemble, blockTextures, cleanName, itemTextures, lang, uniqueIds } from './addon.js';

export const MAX_SIDE = 8;

/**
 * paintings: [{ name, w, h, tiles: [[png,...],...] (rows from the top), thumb: png }]
 * Each painting is one item and one block type. The block keeps its own column
 * and row as states; the script lays out the remaining tiles.
 */
export function buildPaintings({ name, icon, paintings, tail }) {
  const ids = uniqueIds(paintings, 'painting', tail);
  const bp = {};
  const blockPng = {};
  const itemPng = {};
  const names = [];
  const sizes = {};
  paintings.forEach((p, i) => {
    const id = ids[i];
    const label = cleanName(p.name, `Painting ${i + 1}`);
    sizes[`${NS}:${id}`] = [p.w, p.h];
    itemPng[`${NS}_${id}`] = p.thumb;
    names.push([`item.${NS}:${id}_item`, label], [`tile.${NS}:${id}.name`, label]);
    const material = (c, r) => ({ '*': { texture: `${NS}_${id}_${c}_${r}`, render_method: 'alpha_test' } });
    const tiles = [];
    for (let r = 0; r < p.h; r++) {
      for (let c = 0; c < p.w; c++) {
        // r counts from the bottom row, tiles from the top one
        blockPng[`${NS}_${id}_${c}_${r}`] = p.tiles[p.h - 1 - r][c];
        if (c || r) {
          tiles.push({
            condition: `q.block_state('${NS}:col') == ${c} && q.block_state('${NS}:row') == ${r}`,
            components: { 'minecraft:material_instances': material(c, r) },
          });
        }
      }
    }
    const range = n => Array.from({ length: Math.max(n, 2) }, (_, k) => k);
    bp[`blocks/${id}.json`] = {
      format_version: FORMAT,
      'minecraft:block': {
        description: {
          identifier: `${NS}:${id}`,
          states: { [`${NS}:col`]: range(p.w), [`${NS}:row`]: range(p.h) },
          traits: { 'minecraft:placement_position': { enabled_states: ['minecraft:block_face'] } },
        },
        components: {
          'minecraft:geometry': `geometry.${NS}_painting`,
          'minecraft:material_instances': material(0, 0),
          'minecraft:collision_box': false,
          'minecraft:selection_box': { origin: [-8, 0, 7], size: [16, 16, 1] },
          'minecraft:destructible_by_mining': { seconds_to_destroy: 0.2 },
          'minecraft:destructible_by_explosion': { explosion_resistance: 0.2 },
          'minecraft:light_dampening': 0,
          'minecraft:placement_filter': { conditions: [{ allowed_faces: ['side'] }] },
          'minecraft:loot': `loot_tables/${NS}/${id}.json`,
        },
        permutations: [
          ...[['south', 180], ['west', 90], ['east', -90]].map(([face, y]) => ({
            condition: `q.block_state('minecraft:block_face') == '${face}'`,
            components: { 'minecraft:transformation': { rotation: [0, y, 0] } },
          })),
          ...tiles,
        ],
      },
    };
    bp[`items/${id}.json`] = {
      format_version: FORMAT,
      'minecraft:item': {
        description: { identifier: `${NS}:${id}_item`, menu_category: { category: 'construction' } },
        components: {
          'minecraft:icon': `${NS}_${id}`,
          'minecraft:display_name': { value: label },
          'minecraft:max_stack_size': 16,
          'minecraft:block_placer': { block: `${NS}:${id}` },
        },
      },
    };
    bp[`loot_tables/${NS}/${id}.json`] = {
      pools: [{ rolls: 1, entries: [{ type: 'item', name: `${NS}:${id}_item`, weight: 1 }] }],
    };
    bp[`recipes/${id}.json`] = {
      format_version: '1.20.10',
      'minecraft:recipe_shapeless': {
        description: { identifier: `${NS}:${id}_cut` },
        tags: ['stonecutter'],
        priority: 0,
        ingredients: [{ item: 'minecraft:painting', count: 1 }],
        unlock: [{ item: 'minecraft:painting' }],
        result: { item: `${NS}:${id}_item`, count: 1 },
      },
    };
  });
  const rp = {
    ...blockTextures(blockPng),
    ...itemTextures(itemPng),
    ...lang(names),
    'models/blocks/painting.geo.json': GEOMETRY,
    'blocks.json': { format_version: '1.21.40', ...Object.fromEntries(ids.map(id => [`${NS}:${id}`, { sound: 'wood' }])) },
  };
  return assemble({ name, icon, bp, rp, script: `const SIZES = ${JSON.stringify(sizes)};\n${SCRIPT}` });
}

// A 1px thick panel against the wall behind it, with the picture on the front.
const face = (u, v, w, h) => ({ uv: [u, v], uv_size: [w, h] });
const GEOMETRY = {
  format_version: '1.12.0',
  'minecraft:geometry': [{
    description: {
      identifier: `geometry.${NS}_painting`,
      texture_width: 16,
      texture_height: 16,
      visible_bounds_width: 2,
      visible_bounds_height: 2.5,
      visible_bounds_offset: [0, 0.75, 0],
    },
    bones: [{
      name: 'panel',
      pivot: [0, 0, 0],
      cubes: [{
        origin: [-8, 0, 7],
        size: [16, 16, 1],
        uv: {
          north: face(0, 0, 16, 16),
          south: face(0, 0, 16, 16),
          east: face(0, 0, 1, 16),
          west: face(15, 0, 1, 16),
          up: face(0, 0, 16, 1),
          down: face(0, 15, 16, 1),
        },
      }],
    }],
  }],
};

const SCRIPT = `import { world } from '@minecraft/server';

const COL = '${NS}:col';
const ROW = '${NS}:row';
const FACE = 'minecraft:block_face';
// Direction from the left edge to the right edge, as seen by someone facing the painting.
const RIGHT = { north: [-1, 0], south: [1, 0], west: [0, 1], east: [0, -1] };

function tiles(dimension, origin, id, face) {
  const [w, h] = SIZES[id];
  const [dx, dz] = RIGHT[face];
  const out = [];
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      const block = dimension.getBlock({ x: origin.x + dx * col, y: origin.y + row, z: origin.z + dz * col });
      out.push({ col, row, block });
    }
  }
  return out;
}

function giveBack(player, id) {
  if (player.getGameMode() === 'Creative') return;
  player.dimension.runCommand('loot spawn ' + player.location.x + ' ' + player.location.y + ' ' + player.location.z + ' loot "nimdoo/' + id.split(':')[1] + '"');
}

world.afterEvents.playerPlaceBlock.subscribe(({ block, player }) => {
  const id = block.typeId;
  if (!SIZES[id]) return;
  const base = block.permutation;
  const face = base.getState(FACE);
  if (!RIGHT[face]) return;
  let all;
  try { all = tiles(block.dimension, block.location, id, face); } catch { all = []; }
  const rest = all.slice(1);
  if (!all.length || rest.some(t => !t.block || !t.block.isAir)) {
    const [w, h] = SIZES[id];
    block.setType('minecraft:air');
    giveBack(player, id);
    player.sendMessage('This painting needs ' + w + 'x' + h + ' free blocks, going right and up from here.');
    return;
  }
  for (const t of rest) t.block.setPermutation(base.withState(COL, t.col).withState(ROW, t.row));
});

world.afterEvents.playerBreakBlock.subscribe(({ block, brokenBlockPermutation: broken }) => {
  const id = broken.type.id;
  if (!SIZES[id]) return;
  const face = broken.getState(FACE);
  if (!RIGHT[face]) return;
  const [dx, dz] = RIGHT[face];
  const col = broken.getState(COL);
  const origin = { x: block.x - dx * col, y: block.y - broken.getState(ROW), z: block.z - dz * col };
  let all;
  try { all = tiles(block.dimension, origin, id, face); } catch { return; }
  for (const t of all) {
    const p = t.block?.permutation;
    if (t.block?.typeId === id && p.getState(FACE) === face && p.getState(COL) === t.col && p.getState(ROW) === t.row) {
      t.block.setType('minecraft:air');
    }
  }
});
`;
