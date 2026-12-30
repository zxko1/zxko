import { NS, FORMAT, assemble, cleanName, craftingRecipe, itemTextures, lang, uniqueIds } from './addon.js';

/** item: { name, type: 'item'|'sword'|'food', png, glint, stack, damage, durability, nutrition, always, grid, count } */
export function buildItem({ item, icon, tail }) {
  const label = cleanName(item.name, 'Custom item');
  const [id] = uniqueIds([{ name: label }], 'item', tail);
  const key = `${NS}_${id}`;
  const components = {
    'minecraft:icon': key,
    'minecraft:display_name': { value: label },
    'minecraft:max_stack_size': item.type === 'sword' ? 1 : item.stack,
  };
  if (item.glint) components['minecraft:glint'] = true;
  if (item.type === 'sword') {
    Object.assign(components, {
      'minecraft:hand_equipped': true,
      'minecraft:damage': item.damage,
      'minecraft:durability': { max_durability: item.durability },
      'minecraft:enchantable': { slot: 'sword', value: 14 },
      'minecraft:can_destroy_in_creative': false,
    });
  }
  if (item.type === 'food') {
    Object.assign(components, {
      'minecraft:food': { nutrition: item.nutrition, saturation_modifier: 0.6, can_always_eat: item.always },
      'minecraft:use_animation': 'eat',
      'minecraft:use_modifiers': { use_duration: 1.6, movement_modifier: 0.35 },
    });
  }
  const bp = {
    [`items/${id}.json`]: {
      format_version: FORMAT,
      'minecraft:item': {
        description: {
          identifier: `${NS}:${id}`,
          menu_category: { category: item.type === 'sword' ? 'equipment' : item.type === 'food' ? 'nature' : 'items' },
        },
        components,
      },
    },
  };
  const recipe = craftingRecipe({ id: `${id}_recipe`, grid: item.grid, result: `${NS}:${id}`, count: item.type === 'sword' ? 1 : item.count });
  if (recipe) bp[`recipes/${id}.json`] = recipe;
  return assemble({ name: label, icon, bp, rp: { ...itemTextures({ [key]: item.png }), ...lang([[`item.${NS}:${id}`, label]]) } });
}
