import { $, canvas, clamp, craftGrid, dropZone, loadPicture, nextSteps, onDownload, packIcon, pixels, png, saveAddon, showError, texture } from './ui.js';
import { buildItem } from './lib/items.js';

const SAMPLE = pixels([
  '.............kkk', '............krrk', '...........krwrk', '..........krwrk.', '.........krwrk..', '........krwrk...', '.......krwrk....', '..kk..krwrk.....',
  '..kykkrwrk......', '..kyykrrk.......', '...kyykk........', '...kkyyk........', '..kbkkyyk.......', '.kbbk.kkk.......', 'kybk............', 'kkk.............',
], { k: '#3a0d1c', r: '#d3304f', w: '#ff8fa0', y: '#f2cf4a', b: '#7a4f2a' });
let src = SAMPLE;
const view = $('#preview');
const type = () => $('[name=type]:checked').value;
const size = () => +$('[name=size]:checked').value;
const recipe = craftGrid($('#craft'), 'diamond');

function draw() {
  const t = texture(src, size());
  view.width = view.height = 640;
  const x = view.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.fillStyle = '#3a4750';
  x.fillRect(0, 0, 640, 640);
  x.fillStyle = '#1a2329'; x.fillRect(0, 0, 640, 20); x.fillRect(0, 0, 20, 640);
  x.fillStyle = '#64757f'; x.fillRect(0, 620, 640, 20); x.fillRect(620, 0, 20, 640);
  x.drawImage(t, 64, 64, 512, 512);
  for (const n of document.querySelectorAll('[data-for]')) n.hidden = !n.dataset.for.split(' ').includes(type());
}

dropZone($('#drop'), async ([f]) => {
  showError('');
  try {
    src = await loadPicture(f);
    if (!$('#name').value) $('#name').value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 40);
    draw();
  } catch (e) { showError(e); }
});
for (const i of document.querySelectorAll('[name=type], [name=size]')) i.addEventListener('change', draw);
$('#clear').onclick = () => recipe.clear();

onDownload($('#make'), async () => {
  const name = $('#name').value.trim() || (src === SAMPLE ? 'Ruby Sword' : 'Custom item');
  const t = texture(src, size());
  const files = buildItem({
    icon: await packIcon(t),
    item: {
      name, type: type(), png: await png(t), glint: $('#glint').checked,
      stack: clamp($('#stack').value, 1, 64), damage: clamp($('#damage').value, 1, 100), durability: clamp($('#durability').value, 1, 10000),
      nutrition: clamp($('#nutrition').value, 1, 20), always: $('#always').checked,
      grid: recipe.grid, count: type() === 'sword' ? 1 : clamp($('#count').value, 1, 64),
    },
  });
  const file = saveAddon(files, name);
  return nextSteps(file, recipe.grid.some(Boolean) ? 'Craft it at a crafting table, or find it in the creative inventory.' : 'Find it in the creative inventory.');
});
draw();
