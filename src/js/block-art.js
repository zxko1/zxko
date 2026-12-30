import { $, canvas, clamp, dropZone, el, loadPicture, itemName, nextSteps, onDownload, packIcon, save, saveAddon, showError, png } from './ui.js';
import { buildBlockArt, match, materials, MAX_SIDE, palette } from './lib/blockart.js';

const view = $('#preview');
let src = sample();
let named = '';
let art = null;

/** A sunset, so the page shows a result before you add a picture. */
function sample() {
  const [c, x] = canvas(480, 320);
  const g = x.createLinearGradient(0, 0, 0, 230);
  [['#25406b', 0], ['#7a5b98', 0.35], ['#e0788a', 0.6], ['#ffc27a', 1]].forEach(([k, o]) => g.addColorStop(o, k));
  x.fillStyle = g; x.fillRect(0, 0, 480, 320);
  x.fillStyle = '#fff1bd'; x.beginPath(); x.arc(320, 165, 38, 0, 7); x.fill();
  const hill = (colour, base, a, f, p) => { x.fillStyle = colour; x.beginPath(); x.moveTo(0, 320); for (let i = 0; i <= 480; i += 4) x.lineTo(i, base - a * Math.sin(i / f + p)); x.lineTo(480, 320); x.fill(); };
  hill('#5b3a63', 205, 32, 70, 0.6); hill('#33254a', 250, 22, 46, 2); hill('#1d1a30', 290, 14, 60, 4);
  return c;
}

function draw() {
  const w = clamp($('#width').value, 8, MAX_SIDE);
  let width = w;
  let height = Math.max(1, Math.round((w * src.height) / src.width));
  if (height > MAX_SIDE) { width = Math.max(1, Math.round((MAX_SIDE * src.width) / src.height)); height = MAX_SIDE; }
  const families = [...document.querySelectorAll('[name=family]:checked')].map(i => i.value);
  $('#make').disabled = $('#picture').disabled = !families.length;
  if (!families.length) { showError('Choose at least one kind of block.'); return; }
  showError('');
  let from = src;
  while (from.width > width * 3) {
    const [half, hx] = canvas(Math.max(1, from.width >> 1), Math.max(1, from.height >> 1));
    hx.drawImage(from, 0, 0, half.width, half.height);
    from = half;
  }
  const [, x] = canvas(width, height);
  x.drawImage(from, 0, 0, width, height);
  const cells = match(x.getImageData(0, 0, width, height), palette(families), $('#dither').checked);
  art = { cells, width, height };
  paint(view, Math.max(4, Math.floor(1120 / width)));
  const mats = materials(cells);
  const total = mats.reduce((n, [, k]) => n + k, 0);
  $('#size').textContent = `${width} × ${height} blocks, ${total.toLocaleString('en')} in total`;
  $('#mats').replaceChildren(...mats.map(([id, n]) => {
    const { rgb } = cells.find(c => c?.id === id);
    const stacks = Math.floor(n / 64);
    const amount = stacks ? `${stacks} × 64${n % 64 ? ` + ${n % 64}` : ''}` : n;
    return el('li', {}, el('i', { style: `background:rgb(${rgb})` }), itemName(id), el('span', { textContent: amount }));
  }));
  $('#widthv').textContent = width;
}

function paint(c, unit) {
  c.width = art.width * unit;
  c.height = art.height * unit;
  const x = c.getContext('2d');
  art.cells.forEach((b, i) => {
    if (!b) return;
    const px = (i % art.width) * unit;
    const py = Math.floor(i / art.width) * unit;
    x.fillStyle = `rgb(${b.rgb})`;
    x.fillRect(px, py, unit, unit);
    x.fillStyle = 'rgba(0,0,0,.14)';
    x.fillRect(px + unit - 1, py, 1, unit);
    x.fillRect(px, py + unit - 1, unit, 1);
  });
  return c;
}

const title = () => $('#name').value.trim() || named || 'Block art';
dropZone($('#drop'), async ([f]) => {
  try {
    src = await loadPicture(f);
    named = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 40);
    draw();
  } catch (e) { showError(e); }
});
let queued = 0;
for (const i of document.querySelectorAll('#width, #dither, [name=family]')) {
  i.addEventListener('input', () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(draw); });
}
$('#picture').onclick = async () => {
  try { save(await png(paint(el('canvas'), 16)), `${title()} plan.png`, 'image/png'); } catch (e) { showError(e); }
};

onDownload($('#make'), async () => {
  const layout = $('[name=layout]:checked').value;
  const { files, command } = buildBlockArt({ name: title(), icon: await packIcon(src), ...art, layout });
  const file = saveAddon(files, title());
  return [
    ...nextSteps(file, 'Cheats need to be on.'),
    el('p', {}, 'In the game, stand facing north and run ', el('code', { textContent: command }), layout === 'wall' ? '. The picture replaces the blocks 5 steps in front of you.' : '. The picture replaces the ground in front of you.'),
  ];
});
draw();
