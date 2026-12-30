// Shared parts of every Bedrock add-on we generate. No DOM in here, so the
// builders can be tested in Node.
export const NS = 'nimdoo';
export const FORMAT = '1.21.90';
const ENGINE = [1, 21, 90];

export const uuid = () => crypto.randomUUID();

/** Turns a display name into an id part. Falls back when nothing usable is left (Arabic, emoji...). */
export function slug(name, fallback) {
  const s = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
  return s || fallback;
}

/** Gives every entry a unique id made of its name plus a short random tail, so packs never clash. */
export function uniqueIds(entries, fallback, tail = Math.random().toString(36).slice(2, 6).padEnd(4, '0')) {
  const seen = new Set();
  return entries.map((e, i) => {
    let id = `${slug(e.name, fallback)}_${tail}`;
    if (seen.has(id)) id += `_${i + 1}`;
    seen.add(id);
    return id;
  });
}

export const cleanName = (name, fallback) => name.replace(/[\r\n\t§%]+/g, ' ').trim().slice(0, 60) || fallback;

/**
 * Wraps behavior and resource files into the layout of a .mcaddon.
 * `bp` / `rp` map paths inside each pack to contents; leave `rp` out for behavior-only packs.
 */
export function assemble({ name, icon, bp, rp, script }) {
  const title = cleanName(name, 'Nimdoo pack');
  const files = {};
  const ids = { bp: uuid(), rp: uuid() };
  const manifest = (kind, id, extra) => ({
    format_version: 2,
    header: {
      name: title,
      description: 'Made with nimdoo.com',
      uuid: id,
      version: [1, 0, 0],
      min_engine_version: ENGINE,
    },
    modules: [{ type: kind, uuid: uuid(), version: [1, 0, 0] }, ...(extra?.modules ?? [])],
    ...(extra?.dependencies?.length ? { dependencies: extra.dependencies } : {}),
  });
  const deps = [];
  if (rp) deps.push({ uuid: ids.rp, version: [1, 0, 0] });
  if (script) deps.push({ module_name: '@minecraft/server', version: '2.0.0' });
  files['behavior_pack/manifest.json'] = manifest('data', ids.bp, {
    dependencies: deps,
    modules: script ? [{ type: 'script', language: 'javascript', uuid: uuid(), entry: 'scripts/main.js', version: [1, 0, 0] }] : [],
  });
  if (icon) files['behavior_pack/pack_icon.png'] = icon;
  if (script) files['behavior_pack/scripts/main.js'] = script;
  for (const [p, v] of Object.entries(bp)) files[`behavior_pack/${p}`] = v;
  if (rp) {
    files['resource_pack/manifest.json'] = manifest('resources', ids.rp);
    if (icon) files['resource_pack/pack_icon.png'] = icon;
    for (const [p, v] of Object.entries(rp)) files[`resource_pack/${p}`] = v;
  }
  return files;
}

/** RP files that register item icons: { key: png } */
export function itemTextures(map) {
  const out = {
    'textures/item_texture.json': {
      resource_pack_name: NS,
      texture_name: 'atlas.items',
      texture_data: Object.fromEntries(Object.keys(map).map(k => [k, { textures: [`textures/items/${k}`] }])),
    },
  };
  for (const [k, png] of Object.entries(map)) out[`textures/items/${k}.png`] = png;
  return out;
}

/** RP files that register block textures: { key: png } */
export function blockTextures(map) {
  const out = {
    'textures/terrain_texture.json': {
      resource_pack_name: NS,
      texture_name: 'atlas.terrain',
      padding: 8,
      num_mip_levels: 4,
      texture_data: Object.fromEntries(Object.keys(map).map(k => [k, { textures: [`textures/blocks/${k}`] }])),
    },
  };
  for (const [k, png] of Object.entries(map)) out[`textures/blocks/${k}.png`] = png;
  return out;
}

export const lang = pairs => ({
  'texts/en_US.lang': pairs.map(([k, v]) => `${k}=${v}`).join('\n') + '\n',
  'texts/languages.json': ['en_US'],
});

const full = id => (id.includes(':') ? id : `minecraft:${id}`);

/**
 * Crafting table recipe from a 3x3 grid of item ids ('' for empty).
 * Empty rows and columns around the pattern are trimmed so it can be placed anywhere.
 */
export function craftingRecipe({ id, grid, result, count = 1, shapeless = false }) {
  const used = grid.filter(Boolean);
  if (!used.length) return null;
  const base = {
    description: { identifier: `${NS}:${id}` },
    tags: ['crafting_table'],
    unlock: [...new Set(used)].map(i => ({ item: full(i) })),
  };
  const out = { item: full(result), count };
  if (shapeless) {
    const counts = new Map();
    for (const i of used) counts.set(i, (counts.get(i) ?? 0) + 1);
    return {
      format_version: '1.20.10',
      'minecraft:recipe_shapeless': {
        ...base,
        ingredients: [...counts].map(([i, n]) => ({ item: full(i), count: n })),
        result: out,
      },
    };
  }
  const rows = [0, 1, 2].filter(r => [0, 1, 2].some(c => grid[r * 3 + c]));
  const cols = [0, 1, 2].filter(c => [0, 1, 2].some(r => grid[r * 3 + c]));
  const letters = new Map([...new Set(used)].map((i, n) => [i, 'ABCDEFGHI'[n]]));
  const pattern = [];
  for (let r = rows[0]; r <= rows.at(-1); r++) {
    let line = '';
    for (let c = cols[0]; c <= cols.at(-1); c++) line += letters.get(grid[r * 3 + c]) ?? ' ';
    pattern.push(line);
  }
  return {
    format_version: '1.20.10',
    'minecraft:recipe_shaped': {
      ...base,
      pattern,
      key: Object.fromEntries([...letters].map(([i, l]) => [l, { item: full(i) }])),
      result: out,
    },
  };
}

export function furnaceRecipe({ id, input, result, tags }) {
  return {
    format_version: '1.20.10',
    'minecraft:recipe_furnace': {
      description: { identifier: `${NS}:${id}` },
      tags,
      input: full(input),
      output: full(result),
    },
  };
}
