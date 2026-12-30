import { assemble, cleanName, slug } from './addon.js';

const DYES = 'white orange magenta light_blue yellow lime pink gray light_gray cyan purple blue brown green red black'.split(' ');
// Approximate average colour of each block, in the order of DYES.
const COLOURS = {
  concrete: 'cfd5d6 e06101 a9309f 2489c7 f1af15 5ea919 d6658f 373a3e 7d7d73 157788 64209c 2d2f8f 603c20 495b24 8e2121 080a0f',
  wool: 'e9ecec f07613 bd44b3 3aafd9 f8c627 70b919 ed8dac 3e4447 8e8e86 158991 792aac 35399d 724728 546d1b a12722 141519',
  terracotta: 'd1b2a1 a15325 95586c 716c89 ba8523 677535 a14e4e 392a23 876a61 565b5b 764656 4a3b5b 4d3323 4c532a 8f3d2e 251610',
};
export const FAMILIES = Object.keys(COLOURS);
/** The game stops a function after 10,000 commands, so the picture has to stay under that. */
export const MAX_SIDE = 96;

const hex = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));

function lab([r, g, b]) {
  const f = v => ((v /= 255) > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92);
  const [R, G, B] = [f(r), f(g), f(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function palette(families) {
  return families.flatMap(f => COLOURS[f].split(' ').map((h, i) => {
    const rgb = hex(h);
    return { id: `${DYES[i]}_${f}`, rgb, lab: lab(rgb) };
  }));
}

/** RGBA pixels -> array of palette entries (null where transparent). */
export function match({ data, width, height }, blocks, dither) {
  const px = Float32Array.from(data);
  const out = new Array(width * height).fill(null);
  const cache = new Map();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 128) continue;
      const rgb = [0, 1, 2].map(k => Math.max(0, Math.min(255, Math.round(px[i + k]))));
      const key = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
      let best = cache.get(key);
      if (!best) {
        const c = lab(rgb);
        let d = Infinity;
        for (const b of blocks) {
          const e = (c[0] - b.lab[0]) ** 2 + (c[1] - b.lab[1]) ** 2 + (c[2] - b.lab[2]) ** 2;
          if (e < d) { d = e; best = b; }
        }
        cache.set(key, best);
      }
      out[y * width + x] = best;
      if (!dither) continue;
      for (const [dx, dy, f] of [[1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= width || ny >= height) continue;
        const j = (ny * width + nx) * 4;
        for (let k = 0; k < 3; k++) px[j + k] += ((rgb[k] - best.rgb[k]) * f) / 16;
      }
    }
  }
  return out;
}

export function materials(cells) {
  const n = new Map();
  for (const c of cells) if (c) n.set(c.id, (n.get(c.id) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]);
}

/** Commands relative to a player who faces north; equal neighbours in a row become one fill. */
export function commands(cells, width, height, layout) {
  const out = [];
  const left = Math.floor(width / 2);
  const pos = (x, y) => (layout === 'floor'
    ? `~${x - left} ~-1 ~${y - height}`
    : `~${x - left} ~${height - 1 - y} ~-5`);
  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width;) {
      const c = cells[y * width + x];
      let end = x;
      while (end + 1 < width && cells[y * width + end + 1] === c) end++;
      if (c) out.push(end > x ? `fill ${pos(x, y)} ${pos(end, y)} ${c.id}` : `setblock ${pos(x, y)} ${c.id}`);
      x = end + 1;
    }
  }
  return out;
}

export function buildBlockArt({ name, icon, cells, width, height, layout }) {
  const label = cleanName(name, 'Block art');
  const fn = slug(label, 'block_art');
  return {
    command: `/function nimdoo/${fn}`,
    files: assemble({ name: label, icon, bp: { [`functions/nimdoo/${fn}.mcfunction`]: commands(cells, width, height, layout).join('\n') + '\n' } }),
  };
}
