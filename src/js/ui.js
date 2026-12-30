import { zip } from './lib/zip.js';
import ITEMS from './lib/item-list.js';

export const $ = (s, root = document) => root.querySelector(s);
export const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? Math.round(+v) : lo));

export function canvas(w, h, smooth = true) {
  const c = el('canvas', { width: w, height: h });
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingEnabled = smooth;
  x.imageSmoothingQuality = 'high';
  return [c, x];
}

export async function png(c) {
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  if (!blob) throw new Error('Your browser could not turn the picture into a PNG.');
  return new Uint8Array(await blob.arrayBuffer());
}

/** Reads a picture and shrinks very large photos once, so later redraws stay fast. */
export async function loadPicture(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth || 512;
    const h = img.naturalHeight || 512;
    const k = Math.min(1, 2048 / Math.max(w, h));
    const [c, x] = canvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
    x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } catch {
    throw new Error(`"${file.name}" could not be opened. Try a PNG, JPG or WebP picture.`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Draws src into a w x h box. cover: crop to fill, contain: keep all of it, stretch: distort. */
export function place(x, src, w, h, mode, dx = 0, dy = 0) {
  if (mode === 'stretch') { x.drawImage(src, dx, dy, w, h); return; }
  const k = (mode === 'cover' ? Math.max : Math.min)(w / src.width, h / src.height);
  const sw = Math.min(src.width, w / k);
  const sh = Math.min(src.height, h / k);
  const tw = sw * k;
  const th = sh * k;
  x.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, dx + (w - tw) / 2, dy + (h - th) / 2, tw, th);
}

/** Resizes to a square texture. Small pixel art is copied without blurring. */
export function texture(src, size, mode = 'contain') {
  const smooth = Math.max(src.width, src.height) > size;
  // Halve in steps: a single big downscale skips pixels in some browsers.
  let from = src;
  while (smooth && Math.min(from.width, from.height) > size * 4) {
    const [half, hx] = canvas(from.width >> 1, from.height >> 1);
    hx.drawImage(from, 0, 0, half.width, half.height);
    from = half;
  }
  const [c, x] = canvas(size, size, smooth);
  place(x, from, size, size, mode);
  return c;
}

export async function packIcon(src) {
  const [c, x] = canvas(256, 256, src.width > 64);
  x.fillStyle = '#17324d';
  x.fillRect(0, 0, 256, 256);
  place(x, src, 224, 224, 'contain', 16, 16);
  return png(c);
}

export function save(bytes, name, type = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = el('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export const saveAddon = (files, name) => {
  const file = `${name.replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim() || 'nimdoo'}.mcaddon`;
  save(zip(files), file);
  return file;
};

/** File input plus drag and drop. */
export function dropZone(label, onFiles) {
  const input = $('input', label);
  input.addEventListener('change', () => { if (input.files.length) onFiles([...input.files]); input.value = ''; });
  for (const t of ['dragenter', 'dragover']) label.addEventListener(t, e => { e.preventDefault(); label.classList.add('over'); });
  for (const t of ['dragleave', 'drop']) label.addEventListener(t, e => { e.preventDefault(); label.classList.remove('over'); });
  label.addEventListener('drop', e => { if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]); });
}

export const showError = e => {
  $('#done').textContent = '';
  $('#fail').textContent = e?.message ?? e ?? '';
};

/** Runs a download handler with the button disabled and errors shown on the page. */
export function onDownload(button, make) {
  button.addEventListener('click', async () => {
    const was = button.textContent;
    button.disabled = true;
    button.textContent = 'Building…';
    showError('');
    try {
      const done = await make();
      $('#done').replaceChildren(...done);
    } catch (e) {
      showError(e);
    } finally {
      button.disabled = false;
      button.textContent = was;
    }
  });
}

export const nextSteps = (file, extra) => [
  el('strong', { textContent: `Saved ${file}` }),
  el('p', { textContent: `Open the file to import it, then turn it on in your world's settings. ${extra}` }),
  el('a', { href: '/guides', textContent: 'How to install an add-on' }),
];

export const itemName = id => {
  const s = id.replace(/^.*:/, '').replace(/_/g, ' ');
  return s[0].toUpperCase() + s.slice(1);
};

/** Search box and list for choosing a game item. onPick gets the item id. */
export function picker(root, { label, value = '', onPick }) {
  const input = el('input', { type: 'search', placeholder: 'Search items', autocomplete: 'off' });
  const list = el('ul', { className: 'pick' });
  let chosen = value;
  const draw = () => {
    const q = input.value.trim().toLowerCase().replace(/\s+/g, '_');
    const found = ITEMS.filter(i => i.includes(q))
      .sort((a, b) => (b === q) - (a === q) || b.startsWith(q) - a.startsWith(q))
      .slice(0, 40);
    if (chosen && !q) found.unshift(...[chosen].filter(c => !found.includes(c)));
    list.replaceChildren(...(found.length ? found.map(id => {
      const b = el('button', { type: 'button', textContent: itemName(id) });
      b.setAttribute('aria-pressed', id === chosen);
      b.onclick = () => {
        chosen = id;
        for (const o of list.querySelectorAll('button')) o.setAttribute('aria-pressed', o === b);
        onPick(id);
      };
      return el('li', {}, b);
    }) : [el('li', { className: 'hint', textContent: 'No item with that name.', style: 'padding:10px' })]));
  };
  input.addEventListener('input', draw);
  root.append(el('label', { textContent: label }, input), list);
  draw();
  if (value) onPick(value);
  return { set(id) { chosen = id; input.value = ''; draw(); } };
}

/** 3x3 crafting grid. Choose an item on the right, then tap slots to place or clear it. */
export function craftGrid(root, first = 'stick', onChange = () => {}) {
  const grid = Array(9).fill('');
  let brush = first;
  const slots = grid.map((_, i) => {
    const b = el('button', { type: 'button', className: 'slot' });
    b.onclick = () => { grid[i] = grid[i] === brush ? '' : brush; draw(); };
    return b;
  });
  const draw = () => {
    slots.forEach((b, i) => {
      b.textContent = grid[i] ? itemName(grid[i]) : '';
      b.setAttribute('aria-label', `Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${grid[i] ? itemName(grid[i]) : 'empty'}`);
    });
    onChange(grid);
  };
  const side = el('div');
  root.append(el('div', { className: 'slots' }, ...slots), side);
  picker(side, { label: 'Item to place', value: first, onPick: id => { brush = id; } });
  draw();
  return { grid, clear() { grid.fill(''); draw(); } };
}

/** Pixel art from rows of palette letters, used for the starting examples. */
export function pixels(rows, colours) {
  const [c, x] = canvas(rows[0].length, rows.length, false);
  rows.forEach((r, y) => [...r].forEach((k, i) => { if (colours[k]) { x.fillStyle = colours[k]; x.fillRect(i, y, 1, 1); } }));
  return c;
}
