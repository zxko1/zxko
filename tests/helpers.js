import { deflateSync } from 'node:zlib';
import { crc32 } from '../src/js/lib/zip.js';

/** Solid colour PNG, enough to stand in for a canvas export. */
export function png(w, h, [r, g, b] = [200, 80, 40]) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 6, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.concat(Array(w).fill(Buffer.from([r, g, b, 255])))]);
  return new Uint8Array(Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(Buffer.concat(Array(h).fill(row)))),
    chunk('IEND', Buffer.alloc(0)),
  ]));
}

const empty = Array(9).fill('');
export const samples = async () => {
  const [{ buildPaintings }, { buildItem }, { buildBlock }, { buildRecipes }, art] = await Promise.all(
    ['paintings', 'items', 'blocks', 'recipes', 'blockart'].map(m => import(`../src/js/lib/${m}.js`)));
  const icon = png(256, 256);
  const tiles = (w, h) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => png(64, 64, [x * 30, y * 30, 90])));
  const sword = [...empty];
  sword[1] = 'diamond'; sword[4] = 'diamond'; sword[7] = 'stick';
  const px = { width: 16, height: 16, data: new Uint8ClampedArray(16 * 16 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 7) % 256)) };
  const cells = art.match(px, art.palette(art.FAMILIES), true);
  return {
    paintings: buildPaintings({ name: 'My wall', icon, paintings: [
      { name: 'Sunset', w: 3, h: 2, tiles: tiles(3, 2), thumb: png(32, 32) },
      { name: 'قطة', w: 1, h: 1, tiles: tiles(1, 1), thumb: png(32, 32) },
      { name: 'Huge', w: 8, h: 8, tiles: tiles(8, 8), thumb: png(32, 32) },
    ] }),
    sword: buildItem({ icon, item: { name: 'Ruby Sword', type: 'sword', png: png(16, 16), glint: true, stack: 1, damage: 9, durability: 900, grid: sword, count: 1 } }),
    food: buildItem({ icon, item: { name: 'Pizza', type: 'food', png: png(16, 16), stack: 64, nutrition: 8, always: true, grid: empty, count: 1 } }),
    plain: buildItem({ icon, item: { name: 'Coin', type: 'item', png: png(16, 16), stack: 64, grid: empty, count: 1 } }),
    block: buildBlock({ icon, block: { name: 'Neon', png: { side: png(16, 16), top: png(16, 16) }, hardness: 1.5, light: 12, sound: 'glass', seeThrough: false, grid: Array(9).fill('glowstone'), count: 4 } }),
    recipes: buildRecipes({ name: 'My recipes', icon, recipes: [
      { type: 'shaped', grid: sword, result: 'saddle', count: 1 },
      { type: 'shapeless', grid: ['dirt', 'dirt', 'stick', '', '', '', '', '', ''], result: 'grass_block', count: 2 },
      { type: 'smelt', input: 'rotten_flesh', result: 'leather', stations: ['furnace', 'smoker'] },
    ] }),
    blockart: art.buildBlockArt({ name: 'Art', icon, cells, width: 16, height: 16, layout: 'wall' }).files,
  };
};
