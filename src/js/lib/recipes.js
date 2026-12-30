import { assemble, craftingRecipe, furnaceRecipe, uniqueIds } from './addon.js';

/** recipes: [{ type: 'shaped'|'shapeless'|'smelt', grid, input, stations, result, count }] */
export function buildRecipes({ name, icon, recipes, tail }) {
  const ids = uniqueIds(recipes.map(r => ({ name: r.result })), 'recipe', tail);
  const bp = {};
  recipes.forEach((r, i) => {
    const id = ids[i];
    bp[`recipes/${id}.json`] = r.type === 'smelt'
      ? furnaceRecipe({ id, input: r.input, result: r.result, tags: r.stations })
      : craftingRecipe({ id, grid: r.grid, result: r.result, count: r.count, shapeless: r.type === 'shapeless' });
  });
  return assemble({ name, icon, bp });
}
