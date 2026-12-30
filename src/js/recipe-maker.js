import { $, clamp, craftGrid, el, itemName, nextSteps, onDownload, packIcon, picker, saveAddon, showError } from './ui.js';
import { buildRecipes } from './lib/recipes.js';

const recipes = [];
let input = '';
let result = '';
const grid = craftGrid($('#craft'), 'leather');
const inPick = picker($('#input'), { label: 'Goes in', value: 'rotten_flesh', onPick: id => { input = id; } });
picker($('#result'), { label: 'You get', value: 'saddle', onPick: id => { result = id; } });
const type = () => $('[name=type]:checked').value;

function mode() {
  const smelt = type() === 'smelt';
  $('#table').hidden = smelt;
  $('#smelt').hidden = !smelt;
  $('#countbox').hidden = smelt;
}

function describe(r) {
  if (r.type === 'smelt') return `${itemName(r.input)} → ${itemName(r.result)}`;
  const n = r.grid.filter(Boolean).length;
  return `${n} ${n === 1 ? 'item' : 'items'} → ${r.count > 1 ? `${r.count} × ` : ''}${itemName(r.result)}`;
}

function draw() {
  $('#list').replaceChildren(...recipes.map(r => {
    const x = el('button', { type: 'button', className: 'x', textContent: '×' });
    x.setAttribute('aria-label', `Remove ${describe(r)}`);
    x.onclick = () => { recipes.splice(recipes.indexOf(r), 1); draw(); };
    return el('li', {}, el('span', { textContent: describe(r) }), x);
  }));
  $('#empty').hidden = recipes.length > 0;
  $('#make').disabled = !recipes.length;
}

$('#add').onclick = () => {
  showError('');
  const r = { type: type(), result, count: clamp($('#count').value, 1, 64) };
  if (r.type === 'smelt') {
    r.input = input;
    r.stations = [...document.querySelectorAll('[name=station]:checked')].map(i => i.value);
    if (!r.stations.length) { showError('Choose at least one place to cook it.'); return; }
  } else {
    if (!grid.grid.some(Boolean)) { showError('Put at least one item in the grid first.'); return; }
    r.grid = [...grid.grid];
  }
  recipes.push(r);
  grid.clear();
  draw();
};
$('#clear').onclick = () => grid.clear();
for (const i of document.querySelectorAll('[name=type]')) i.addEventListener('change', mode);

onDownload($('#make'), async () => {
  const name = $('#name').value.trim() || 'My recipes';
  const img = new Image();
  img.src = '/assets/img/icons/recipe-maker.webp';
  await img.decode();
  const file = saveAddon(buildRecipes({ name, icon: await packIcon(img), recipes }), name);
  return nextSteps(file, 'The recipes work at the normal crafting table and furnaces.');
});
mode();
draw();
