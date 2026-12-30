import { $, canvas, clamp, dropZone, el, loadPicture, nextSteps, onDownload, packIcon, place, png, saveAddon, showError, texture } from './ui.js';
import { buildPaintings, MAX_SIDE } from './lib/paintings.js';

const MAX = 20;
const MAX_PIXELS = 4096 * 2048;
const FRAMES = { none: null, oak: ['#7a4f2a', '#a8743f'], dark: ['#2f1d12', '#4a2f1c'], gold: ['#b8801f', '#f2cf4a'], white: ['#b9bdc1', '#f4f5f3'] };
const list = [];
let current = null;
const wall = $('#wall');

const detail = () => +$('[name=detail]:checked').value;

/** The finished picture at `res` pixels per block. */
function render(p, res) {
  const w = p.w * res;
  const h = p.h * res;
  let src = p.src;
  while (Math.min(src.width / w, src.height / h) > 3) {
    const [half, hx] = canvas(src.width >> 1, src.height >> 1);
    hx.drawImage(src, 0, 0, half.width, half.height);
    src = half;
  }
  const [c, x] = canvas(w, h, src.width > w || src.height > h || src.width > 128);
  place(x, src, w, h, p.fit);
  const frame = FRAMES[$('#frame').value];
  if (frame) {
    const t = Math.max(1, Math.round(res / 8));
    const edge = Math.max(1, Math.round(res / 16));
    for (const [colour, inset, size] of [[frame[0], 0, t], [frame[1], 0, edge]]) {
      x.fillStyle = colour;
      x.fillRect(inset, 0, w, size);
      x.fillRect(0, h - size, w, size);
      x.fillRect(0, 0, size, h);
      x.fillRect(w - size, 0, size, h);
    }
  }
  return c;
}

function bricks(x, w, h, unit) {
  const px = unit / 16;
  const tones = ['#a6714a', '#9a6641', '#b07a51', '#a06b45'];
  x.fillStyle = '#7b4f32';
  x.fillRect(0, 0, w, h);
  for (let row = 0; row * 4 * px < h; row++) {
    const y = h - (row + 1) * 4 * px;
    for (let i = -1; i * 8 * px < w; i++) {
      x.fillStyle = tones[(row * 7 + i * 13 + row * i + 400) % 4];
      x.fillRect((i * 8 + (row % 2) * 4) * px, y, 7 * px, 3 * px);
    }
  }
}

function drawWall() {
  const p = current;
  const cols = Math.max(7, (p?.w ?? 3) + 4);
  const rows = Math.max(5, (p?.h ?? 2) + 2);
  const unit = Math.floor(1120 / cols);
  wall.width = cols * unit;
  wall.height = rows * unit;
  const x = wall.getContext('2d');
  bricks(x, wall.width, wall.height, unit);
  // Someone two blocks tall, to judge the size
  const s = unit / 16;
  const px = (cols - 1.4) * unit;
  const part = (colour, a, b, w, h) => { x.fillStyle = colour; x.fillRect(px + a * s, wall.height - b * s, w * s, h * s); };
  part('#26323a', -4, 12, 8, 12); part('#3d6f8f', -4, 24, 8, 12); part('#335e7a', -8, 24, 4, 12); part('#335e7a', 4, 24, 4, 12); part('#b98a66', -4, 32, 8, 8); part('#3a2a20', -4, 32, 8, 3);
  const w = p?.w ?? 3;
  const h = p?.h ?? 2;
  const left = Math.max(1, Math.floor((cols - 2 - w) / 2)) * unit;
  const top = Math.max(1, Math.floor((rows - h) / 2)) * unit;
  if (p) {
    x.fillStyle = '#0005';
    x.fillRect(left + 3 * s, top + 3 * s, w * unit, h * unit);
    x.imageSmoothingEnabled = detail() > unit;
    x.imageSmoothingQuality = 'high';
    x.drawImage(render(p, detail()), left, top, w * unit, h * unit);
  } else {
    x.strokeStyle = '#f4f1e6';
    x.lineWidth = 4;
    x.setLineDash([14, 12]);
    x.strokeRect(left, top, w * unit, h * unit);
  }
  $('#size').textContent = p ? `${p.name || 'Painting'}: ${w} × ${h} blocks` : 'Your painting will hang here.';
}

function sizeSelect(p, key, label) {
  const s = el('select', {}, ...Array.from({ length: MAX_SIDE }, (_, i) => el('option', { value: i + 1, textContent: i + 1 })));
  s.setAttribute('aria-label', label);
  s.value = p[key];
  s.onchange = () => { p[key] = +s.value; select(p); };
  return s;
}

function row(p) {
  const name = el('input', { value: p.name, maxLength: 40 });
  name.setAttribute('aria-label', 'Painting name');
  name.oninput = () => { p.name = name.value; drawWall(); };
  const fit = el('select', {}, el('option', { value: 'cover', textContent: 'Fill, crop edges' }), el('option', { value: 'contain', textContent: 'Show all of it' }), el('option', { value: 'stretch', textContent: 'Stretch' }));
  fit.setAttribute('aria-label', 'How the picture fits');
  fit.onchange = () => { p.fit = fit.value; select(p); };
  const x = el('button', { className: 'x', type: 'button', textContent: '×' });
  x.setAttribute('aria-label', `Remove ${p.name}`);
  x.onclick = e => {
    e.stopPropagation();
    list.splice(list.indexOf(p), 1);
    p.li.remove();
    select(list.includes(current) ? current : list.at(-1) ?? null);
  };
  p.li = el('li', {}, texture(p.src, 144), el('div', {}, name, el('div', { className: 'set' }, sizeSelect(p, 'w', 'Blocks wide'), '×', sizeSelect(p, 'h', 'Blocks high'), 'blocks', fit)), x);
  p.li.onclick = () => current !== p && select(p);
  p.li.addEventListener('focusin', () => current !== p && select(p));
  $('#list').append(p.li);
}

function select(p) {
  current = p;
  for (const q of list) q.li.classList.toggle('on', q === p);
  $('#make').disabled = !list.length;
  drawWall();
}

/** Closest whole-block size for a picture's shape, about three blocks on the long side. */
function guess({ width: w, height: h }) {
  const long = 3;
  return w >= h ? [long, clamp((h / w) * long, 1, long)] : [clamp((w / h) * long, 1, long), long];
}

async function add(files) {
  showError('');
  for (const f of files) {
    if (list.length >= MAX) { showError(`One add-on can hold ${MAX} paintings.`); break; }
    try {
      const src = await loadPicture(f);
      const [w, h] = guess(src);
      const p = { src, w, h, fit: 'cover', name: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 40) };
      list.push(p);
      row(p);
      select(p);
    } catch (e) { showError(e); }
  }
}

dropZone($('#drop'), add);
for (const i of document.querySelectorAll('[name=detail], #frame')) i.addEventListener('change', drawWall);

onDownload($('#make'), async () => {
  const res = detail();
  if (list.reduce((n, p) => n + p.w * p.h * res * res, 0) > MAX_PIXELS) {
    throw new Error('That is too much picture for one add-on. Choose a lower detail, smaller sizes, or split it into two add-ons.');
  }
  const paintings = [];
  for (const p of list) {
    const full = render(p, res);
    const tiles = [];
    for (let r = 0; r < p.h; r++) {
      const line = [];
      for (let c = 0; c < p.w; c++) {
        const [t, x] = canvas(res, res, false);
        x.drawImage(full, -c * res, -r * res);
        line.push(await png(t));
      }
      tiles.push(line);
    }
    paintings.push({ name: p.name, w: p.w, h: p.h, tiles, thumb: await png(texture(full, 64)) });
  }
  const name = $('#name').value.trim() || 'My paintings';
  const file = saveAddon(buildPaintings({ name, icon: await packIcon(render(list[0], 64)), paintings }), name);
  return nextSteps(file, 'Find your paintings in the Construction tab, or put a normal painting in a stonecutter.');
});

drawWall();
