export const SITE = {
  name: 'Nimdoo',
  url: 'https://nimdoo.com',
  // Fill in once AdSense approves the site, e.g. 'ca-pub-1234567890123456'.
  // The build then adds the script to every page and writes ads.txt.
  adsenseClient: '',
};

export const LIVE = [
  { slug: 'painting-maker', name: 'Custom Paintings', icon: 'paintings', line: 'Hang your own pictures in your world' },
  { slug: 'item-maker', name: 'Item Maker', icon: 'item-maker', line: 'Your picture as an item', tint: '#2f6f86' },
  { slug: 'block-maker', name: 'Block Maker', icon: 'block-maker', line: 'Your own blocks', tint: '#6d5a34' },
  { slug: 'recipe-maker', name: 'Recipe Maker', icon: 'recipe-maker', line: 'Craft it your way', tint: '#8a4b2c' },
  { slug: 'block-art', name: 'Block Art', icon: 'block-art', line: 'Pictures made of blocks', tint: '#4c4478' },
];

export const SOON = [
  'Texture Changer', 'Totem Maker', 'Music Discs', 'Emoji Pack', 'HUD & Crosshair', 'Player Heads', 'Armor Stands',
  'Skin Editor', 'Skin Pack', 'Cape Maker', 'Avatar Maker', 'Map Art', 'Circle & Sphere', 'Banner Maker',
  'Armor Trims', 'Pack Merger', 'Java to Bedrock', 'Pack Starter', 'Pack Checker', 'Nether Portal', 'Color Codes',
].map(name => ({ name, icon: name.toLowerCase().replace(/[^a-z]+/g, '-') }));
