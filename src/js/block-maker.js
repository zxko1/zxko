import { $, clamp, craftGrid, dropZone, loadPicture, nextSteps, onDownload, packIcon, pixels, png, saveAddon, showError, texture } from './ui.js';
import { buildBlock } from './lib/blocks.js';

const k = { a: '#1f5f6b', b: '#2f8f9b', c: '#5fd0cf', d: '#c9fff2', e: '#17454f' };
const art = rows => pixels(rows.concat([...rows].reverse()).map(r => r + [...r].reverse().join('')), k);
const sample = { side: art(['eeeeeeee', 'eaaaaaaa', 'eabbbbbb', 'eabaaaaa', 'eabaccca', 'eabacddc', 'eabacdcc', 'eabaaccb']), top: null, bottom: null };
const src = { ...sample };
const view = $('#preview');
const size = () => +$('[name=size]:checked').value;
const recipe = craftGrid($('#craft'), 'stone');
const face = f => texture(src[f] ?? src.side, size(), 'cover');

/** Three faces of a cube, drawn with skewed squares. */
function draw() {
  view.width = 640;
  view.height = 640;
  const x = view.getContext('2d');
  x.clearRect(0, 0, 640, 640);
  const light = clamp($('#light').value, 0, 15);
  if (light) {
    const g = x.createRadialGradient(320, 320, 120, 320, 320, 320);
    g.addColorStop(0, `rgba(255,214,130,${light / 26})`);
    g.addColorStop(1, 'rgba(255,214,130,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 640, 640);
  }
  x.imageSmoothingEnabled = false;
  const u = 220;
  const cos = Math.cos(Math.PI / 6);
  const sides = [['top', [cos, -0.5, cos, 0.5, 320 - u * cos, 320 - u / 2], 0], ['side', [cos, 0.5, 0, 1, 320 - u * cos, 320 - u / 2], 0.2], ['side', [cos, -0.5, 0, 1, 320, 320], 0.4]];
  for (const [f, m, shade] of sides) {
    x.setTransform(...m);
    x.drawImage(face(f), 0, 0, u, u);
    if (shade && !$('#see').checked) { x.fillStyle = `rgba(0,0,0,${shade})`; x.fillRect(0, 0, u, u); }
  }
  x.setTransform(1, 0, 0, 1, 0, 0);
  $('#lightv').textContent = light;
}

for (const f of ['side', 'top', 'bottom']) {
  dropZone($(`#drop-${f}`), async ([file]) => {
    showError('');
    try {
      src[f] = await loadPicture(file);
      $(`#drop-${f} span`).textContent = file.name;
      draw();
    } catch (e) { showError(e); }
  });
}
for (const i of document.querySelectorAll('[name=size], #light, #see')) i.addEventListener('input', draw);
$('#clear').onclick = () => recipe.clear();

onDownload($('#make'), async () => {
  const name = $('#name').value.trim() || (src.side === sample.side ? 'Tide Tile' : 'Custom block');
  const files = buildBlock({
    icon: await packIcon(face('side')),
    block: {
      name,
      png: { side: await png(face('side')), top: src.top && await png(face('top')), bottom: src.bottom && await png(face('bottom')) },
      hardness: +$('#hardness').value, light: clamp($('#light').value, 0, 15), sound: $('#sound').value, seeThrough: $('#see').checked,
      grid: recipe.grid, count: clamp($('#count').value, 1, 64),
    },
  });
  const file = saveAddon(files, name);
  return nextSteps(file, recipe.grid.some(Boolean) ? 'Craft it at a crafting table, or find it in the Construction tab.' : 'Find it in the Construction tab.');
});
draw();
