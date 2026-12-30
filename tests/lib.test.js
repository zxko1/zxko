import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { zip } from '../src/js/lib/zip.js';
import { craftingRecipe, slug, uniqueIds } from '../src/js/lib/addon.js';
import { commands, match, materials, palette, FAMILIES, MAX_SIDE } from '../src/js/lib/blockart.js';
import { samples } from './helpers.js';

const all = await samples();

test('zip output opens in an ordinary unzip', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nimdoo-'));
  writeFileSync(join(dir, 'a.zip'), zip({ 'x/نص.txt': 'hello', 'y.json': { a: 1 }, 'z.bin': new Uint8Array([0, 255]) }));
  execFileSync('python3', ['-I', '-c', 'import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;assert z.read("x/نص.txt")==b"hello";assert z.read("z.bin")==bytes([0,255])', join(dir, 'a.zip')]);
  rmSync(dir, { recursive: true });
});

test('every add-on has linked manifests with unique uuids', () => {
  for (const [name, files] of Object.entries(all)) {
    const bp = files['behavior_pack/manifest.json'];
    const rp = files['resource_pack/manifest.json'];
    const ids = [bp, rp].filter(Boolean).flatMap(m => [m.header.uuid, ...m.modules.map(x => x.uuid)]);
    assert.equal(new Set(ids).size, ids.length, name);
    if (rp) assert.ok(bp.dependencies.some(d => d.uuid === rp.header.uuid), name);
  }
});

test('every texture that is referenced exists, and the other way round', () => {
  for (const [name, files] of Object.entries(all)) {
    for (const atlas of ['item', 'terrain']) {
      const t = files[`resource_pack/textures/${atlas}_texture.json`];
      if (!t) continue;
      for (const v of Object.values(t.texture_data)) assert.ok(files[`resource_pack/${v.textures[0]}.png`], `${name}: ${v.textures}`);
    }
    const used = JSON.stringify(Object.entries(files).filter(([p]) => /blocks\/|items\//.test(p) && p.endsWith('.json')));
    const terrain = files['resource_pack/textures/terrain_texture.json'];
    for (const k of Object.keys(terrain?.texture_data ?? {})) assert.ok(used.includes(`\\"${k}\\"`) || used.includes(`"${k}"`), `${name}: unused ${k}`);
  }
});

test('painting states cover every tile', () => {
  const [, huge] = Object.entries(all.paintings).find(([p]) => /blocks\/huge/.test(p));
  const block = huge['minecraft:block'];
  assert.equal(block.permutations.length, 3 + 63);
  assert.deepEqual(block.description.states['nimdoo:col'], [0, 1, 2, 3, 4, 5, 6, 7]);
});

test('names that leave no id characters still get distinct ids', () => {
  assert.equal(slug('قطة', 'painting'), 'painting');
  const ids = uniqueIds([{ name: 'قطة' }, { name: 'كلب' }, { name: 'A b!' }], 'p', 'zz');
  assert.deepEqual(ids, ['p_zz', 'p_zz_2', 'a_b_zz']);
});

test('shaped recipes are trimmed to the used area', () => {
  const g = ['', '', '', '', 'diamond', '', '', 'stick', ''];
  const r = craftingRecipe({ id: 'x', grid: g, result: 'nimdoo:x' })['minecraft:recipe_shaped'];
  assert.deepEqual(r.pattern, ['A', 'B']);
  assert.equal(r.key.A.item, 'minecraft:diamond');
  assert.equal(craftingRecipe({ id: 'x', grid: Array(9).fill(''), result: 'y' }), null);
});

test('block art matches plain colours and stays under the command limit', () => {
  const blocks = palette(FAMILIES);
  const red = { width: 1, height: 1, data: new Uint8ClampedArray([142, 33, 33, 255]) };
  assert.equal(match(red, blocks, false)[0].id, 'red_concrete');
  assert.equal(match({ width: 1, height: 1, data: new Uint8ClampedArray(4) }, blocks, false)[0], null);
  const n = MAX_SIDE;
  const noise = { width: n, height: n, data: new Uint8ClampedArray(n * n * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 2654435761) >>> 24)) };
  const cells = match(noise, blocks, true);
  const cmds = commands(cells, n, n, 'wall');
  assert.ok(cmds.length <= 10000);
  const placed = cmds.reduce((s, c) => {
    const m = c.match(/^fill ~(-?\d+) \S+ \S+ ~(-?\d+) /);
    return s + (m ? m[2] - m[1] + 1 : 1);
  }, 0);
  assert.equal(placed, materials(cells).reduce((s, [, k]) => s + k, 0));
  assert.equal(placed, n * n);
});

test('commands place the picture upright', () => {
  const [a, b] = palette(['wool']);
  assert.deepEqual(commands([a, a, null, b], 2, 2, 'wall'), ['setblock ~0 ~0 ~-5 orange_wool', 'fill ~-1 ~1 ~-5 ~0 ~1 ~-5 white_wool']);
});

test('painting script is valid JavaScript', () => {
  const src = all.paintings['behavior_pack/scripts/main.js'];
  const f = join(mkdtempSync(join(tmpdir(), 'nimdoo-')), 'm.mjs');
  writeFileSync(f, src);
  execFileSync(process.execPath, ['--check', f]);
  assert.ok(readFileSync(f, 'utf8').includes('SIZES'));
});
