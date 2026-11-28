// BLOCKBOUND — every tuning number in one place: the view, the world, the block table, the items,
// the recipes, the creatures and the length of a day. Tiles are the unit of length, seconds the
// unit of time. Nothing here draws or simulates; the other modules read these tables.

export const STEP = 1 / 60;
export const VIEW = { width: 1280, height: 720 };
export const TILE = 32;
export const CHUNK = 16;
export const WORLD = { width: 384, height: 128, sea: 52, bedrock: 126 };
export const DAY = 165;
export const NIGHT = 95;
export const CYCLE = DAY + NIGHT;
export const MAX_PARTICLES = 300;
export const SAVE_KEY = 'blockbound-save-v1';
export const BEST_KEY = 'blockbound-best-v1';

// ------------------------------------------------------------------ blocks

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const SAND = 4;
export const GRAVEL = 5;
export const WOOD = 6;
export const LEAVES = 7;
export const COAL = 8;
export const COPPER = 9;
export const IRON = 10;
export const GOLD = 11;
export const DIAMOND = 12;
export const WATER = 13;
export const LAVA = 14;
export const ICE = 15;
export const SNOW = 16;
export const PLANK = 17;
export const BRICK = 18;
export const GLASS = 19;
export const TORCH = 20;
export const CHEST = 21;
export const TABLE = 22;
export const FURNACE = 23;
export const WHEAT0 = 24;
export const WHEAT1 = 25;
export const WHEAT2 = 26;
export const WHEAT3 = 27;
export const CACTUS = 28;
export const BEDROCK = 29;
export const FLOWER = 30;
export const TALLGRASS = 31;
export const MUSHROOM = 32;
export const SNOWGRASS = 33;
export const LANTERN = 34;

// `tool` is the tool class that mines the block fastest ('pick' or 'axe'); `tier` is the pick
// tier needed before it yields anything; `drop` is the item a broken block leaves.
export const BLOCKS = [
  { key: 'air', name: 'Air', solid: false, hardness: 0, drop: '', kind: 'air' },
  { key: 'grass', name: 'Grass', solid: true, hardness: 0.4, tier: 0, drop: 'dirt', place: true, kind: 'grass', body: '#6a472c', top: '#5d9c45', accent: '#79bb57' },
  { key: 'dirt', name: 'Dirt', solid: true, hardness: 0.35, drop: 'dirt', place: true, kind: 'dirt', body: '#6a472c', accent: '#7b5636' },
  { key: 'stone', name: 'Stone', solid: true, hardness: 1.5, tool: 'pick', tier: 1, drop: 'stone', place: true, kind: 'stone', body: '#6a707c', accent: '#7d8492' },
  { key: 'sand', name: 'Sand', solid: true, hardness: 0.35, drop: 'sand', place: true, kind: 'sand', body: '#d2b878', accent: '#e4cc8f' },
  { key: 'gravel', name: 'Gravel', solid: true, hardness: 0.45, drop: 'gravel', place: true, kind: 'gravel', body: '#7d7a75', accent: '#96928b' },
  { key: 'wood', name: 'Timber', solid: true, hardness: 0.9, tool: 'axe', drop: 'wood', place: true, kind: 'wood', body: '#6f4d2d', accent: '#8a6239', leaf: '#4d8a3d' },
  { key: 'leaves', name: 'Leaves', solid: true, hardness: 0.2, drop: 'leaves', place: true, kind: 'leaves', body: '#3f7f3c', accent: '#57a24b' },
  { key: 'coal_ore', name: 'Coal Ore', solid: true, hardness: 1.8, tool: 'pick', tier: 1, drop: 'coal', kind: 'ore', body: '#585e6b', accent: '#26282e' },
  { key: 'copper_ore', name: 'Copper Ore', solid: true, hardness: 2.0, tool: 'pick', tier: 1, drop: 'copper', kind: 'ore', body: '#585e6b', accent: '#d3824d' },
  { key: 'iron_ore', name: 'Iron Ore', solid: true, hardness: 2.6, tool: 'pick', tier: 2, drop: 'iron', kind: 'ore', body: '#5c6270', accent: '#d8c7b0' },
  { key: 'gold_ore', name: 'Gold Ore', solid: true, hardness: 3.0, tool: 'pick', tier: 3, drop: 'gold', kind: 'ore', body: '#5c6270', accent: '#f3c64f' },
  { key: 'diamond_ore', name: 'Diamond Ore', solid: true, hardness: 3.6, tool: 'pick', tier: 4, drop: 'diamond', kind: 'ore', body: '#4d5566', accent: '#72e0e6' },
  { key: 'water', name: 'Water', solid: false, liquid: true, hardness: 0, kind: 'water', body: '#2f6fa8', accent: '#77c3e6' },
  { key: 'lava', name: 'Lava', solid: false, liquid: true, hardness: 0, kind: 'lava', body: '#c6481c', accent: '#ffb347', light: 4 },
  { key: 'ice', name: 'Ice', solid: true, hardness: 0.5, drop: 'ice', place: true, kind: 'ice', body: '#8fcadf', accent: '#d9f4ff' },
  { key: 'snow', name: 'Snow', solid: true, hardness: 0.3, drop: 'snow', place: true, kind: 'snow', body: '#e6f1f7', accent: '#ffffff' },
  { key: 'plank', name: 'Plank', solid: true, hardness: 0.7, tool: 'axe', drop: 'plank', place: true, kind: 'plank', body: '#a9763f', accent: '#c18d52' },
  { key: 'brick', name: 'Stone Brick', solid: true, hardness: 1.6, tool: 'pick', tier: 1, drop: 'brick', place: true, kind: 'brick', body: '#85817a', accent: '#a09b92' },
  { key: 'glass', name: 'Glass', solid: true, hardness: 0.3, drop: 'glass', place: true, kind: 'glass', body: '#b8e2ec', accent: '#e8faff' },
  { key: 'torch', name: 'Torch', solid: false, hardness: 0.1, drop: 'torch', place: true, kind: 'torch', light: 6.5 },
  { key: 'chest', name: 'Chest', solid: true, hardness: 0.6, tool: 'axe', drop: 'chest', place: true, kind: 'chest', body: '#8a5f2e', accent: '#e0b66a' },
  { key: 'table', name: 'Crafting Table', solid: true, hardness: 0.8, tool: 'axe', drop: 'table', place: true, kind: 'table', body: '#8a5f2e', accent: '#c99a58' },
  { key: 'furnace', name: 'Furnace', solid: true, hardness: 1.5, tool: 'pick', tier: 1, drop: 'furnace', place: true, kind: 'furnace', body: '#77736d', accent: '#3a3835' },
  { key: 'wheat0', name: 'Wheat Sprout', solid: false, hardness: 0.02, drop: '', kind: 'wheat', stage: 0 },
  { key: 'wheat1', name: 'Young Wheat', solid: false, hardness: 0.02, drop: '', kind: 'wheat', stage: 1 },
  { key: 'wheat2', name: 'Tall Wheat', solid: false, hardness: 0.02, drop: '', kind: 'wheat', stage: 2 },
  { key: 'wheat3', name: 'Ripe Wheat', solid: false, hardness: 0.02, drop: 'wheat', kind: 'wheat', stage: 3 },
  { key: 'cactus', name: 'Cactus', solid: true, hardness: 0.4, drop: 'cactus', place: true, kind: 'cactus', body: '#3e8a4a', accent: '#63b565' },
  { key: 'bedrock', name: 'Bedrock', solid: true, hardness: Infinity, drop: '', kind: 'bedrock', body: '#24262c', accent: '#34373f' },
  { key: 'flower', name: 'Flower', solid: false, hardness: 0.02, drop: '', kind: 'flower' },
  { key: 'tallgrass', name: 'Tall Grass', solid: false, hardness: 0.02, drop: 'seeds', kind: 'tallgrass' },
  { key: 'mushroom', name: 'Mushroom', solid: false, hardness: 0.02, drop: 'mushroom', place: true, kind: 'mushroom' },
  { key: 'snowgrass', name: 'Snowy Grass', solid: true, hardness: 0.4, drop: 'dirt', place: true, kind: 'snowgrass', body: '#6a472c', top: '#dbe9f2', accent: '#ffffff' },
  { key: 'lantern', name: 'Lantern', solid: false, hardness: 0.2, drop: 'lantern', place: true, kind: 'lantern', light: 8.5 },
];

export const BLOCK_BY_KEY = {};
BLOCKS.forEach((b, id) => { BLOCK_BY_KEY[b.key] = id; });

// ------------------------------------------------------------------ items

// Tools, materials and food. `tier` for a pick is its mining tier; `power` speeds the swing;
// `damage` is what a sword adds to a blow. Food fills hunger.
export const ITEMS = {
  stick: { name: 'Stick', icon: 'stick', kind: 'material' },
  seeds: { name: 'Wheat Seeds', icon: 'seeds', kind: 'seed' },
  wheat: { name: 'Wheat', icon: 'wheat', kind: 'material' },
  coal: { name: 'Coal', icon: 'coal', kind: 'material' },
  copper: { name: 'Copper Ingot', icon: 'copper', kind: 'material' },
  iron: { name: 'Iron Ingot', icon: 'iron', kind: 'material' },
  gold: { name: 'Gold Ingot', icon: 'gold', kind: 'material' },
  diamond: { name: 'Diamond', icon: 'diamond', kind: 'material' },
  meat: { name: 'Raw Meat', icon: 'meat', kind: 'food', food: 24 },
  cooked_meat: { name: 'Cooked Meat', icon: 'cooked_meat', kind: 'food', food: 55 },
  bread: { name: 'Bread', icon: 'bread', kind: 'food', food: 45 },
  apple: { name: 'Apple', icon: 'apple', kind: 'food', food: 18 },
  mushroom: { name: 'Mushroom', icon: 'mushroom', kind: 'food', food: 12 },
  wood_pick: { name: 'Wooden Pick', icon: 'pick', kind: 'tool', tool: 'pick', tier: 1, power: 2.1 },
  stone_pick: { name: 'Stone Pick', icon: 'pick_stone', kind: 'tool', tool: 'pick', tier: 2, power: 2.9 },
  copper_pick: { name: 'Copper Pick', icon: 'pick_copper', kind: 'tool', tool: 'pick', tier: 3, power: 3.7 },
  iron_pick: { name: 'Iron Pick', icon: 'pick_iron', kind: 'tool', tool: 'pick', tier: 4, power: 4.6 },
  gold_pick: { name: 'Gold Pick', icon: 'pick_gold', kind: 'tool', tool: 'pick', tier: 5, power: 5.4 },
  diamond_pick: { name: 'Diamond Pick', icon: 'pick_diamond', kind: 'tool', tool: 'pick', tier: 6, power: 6.8 },
  wood_axe: { name: 'Wooden Axe', icon: 'axe', kind: 'tool', tool: 'axe', power: 1.7, damage: 3 },
  stone_axe: { name: 'Stone Axe', icon: 'axe_stone', kind: 'tool', tool: 'axe', power: 2.4, damage: 4 },
  iron_axe: { name: 'Iron Axe', icon: 'axe_iron', kind: 'tool', tool: 'axe', power: 3.3, damage: 6 },
  wood_sword: { name: 'Wooden Sword', icon: 'sword', kind: 'weapon', damage: 6 },
  stone_sword: { name: 'Stone Sword', icon: 'sword_stone', kind: 'weapon', damage: 9 },
  iron_sword: { name: 'Iron Sword', icon: 'sword_iron', kind: 'weapon', damage: 13 },
  gold_sword: { name: 'Gold Sword', icon: 'sword_gold', kind: 'weapon', damage: 15 },
  diamond_sword: { name: 'Diamond Sword', icon: 'sword_diamond', kind: 'weapon', damage: 19 },
  iron_armor: { name: 'Iron Armor', icon: 'armor_iron', kind: 'armor', defense: 0.18 },
  diamond_armor: { name: 'Diamond Armor', icon: 'armor_diamond', kind: 'armor', defense: 0.3 },
};

export const ITEM_NAMES = {};
for (const [key, item] of Object.entries(ITEMS)) ITEM_NAMES[key] = item.name;
BLOCKS.forEach((b) => { if (b.place && b.key !== 'air') ITEM_NAMES[b.key] = b.name; });

// The order a hotbar fills up with placeable things you are carrying.
export const PLACE_ORDER = [
  'torch', 'lantern', 'plank', 'brick', 'stone', 'dirt', 'grass', 'sand', 'gravel', 'glass',
  'wood', 'leaves', 'cactus', 'snow', 'ice', 'mushroom', 'seeds', 'table', 'furnace', 'chest',
];
export const HOTBAR_SLOTS = 9;

// ------------------------------------------------------------------ recipes

export const RECIPES = [
  { id: 'plank', name: 'Saw Planks', needs: { wood: 1 }, out: { plank: 4 }, note: 'Timber into buildable planks.' },
  { id: 'stick', name: 'Whittle Sticks', needs: { plank: 2 }, out: { stick: 4 }, note: 'The handle of every tool.' },
  { id: 'table', name: 'Crafting Table', needs: { plank: 4 }, out: { table: 1 }, note: 'Unlocks tools, armor and furniture.' },
  { id: 'chest', name: 'Chest', needs: { plank: 8 }, out: { chest: 1 }, note: 'Furniture — and village loot is inside them.', station: 'table' },
  { id: 'furnace', name: 'Furnace', needs: { stone: 8 }, out: { furnace: 1 }, note: 'Bakes meat, melts sand to glass.', station: 'table' },
  { id: 'torch', name: 'Torches', needs: { coal: 1, stick: 1 }, out: { torch: 4 }, note: 'Light keeps monsters out of your tunnels.' },
  { id: 'lantern', name: 'Lantern', needs: { iron: 1, coal: 2 }, out: { lantern: 2 }, note: 'A bright light you can hang anywhere.' },
  { id: 'wood_pick', name: 'Wooden Pick', needs: { plank: 3, stick: 2 }, out: { wood_pick: 1 }, note: 'Cracks stone. Tier 1.', station: 'table' },
  { id: 'stone_pick', name: 'Stone Pick', needs: { stone: 3, stick: 2 }, out: { stone_pick: 1 }, note: 'Mines iron. Tier 2.', station: 'table' },
  { id: 'copper_pick', name: 'Copper Pick', needs: { copper: 3, stick: 2 }, out: { copper_pick: 1 }, note: 'Mines gold. Tier 3.', station: 'table' },
  { id: 'iron_pick', name: 'Iron Pick', needs: { iron: 3, stick: 2 }, out: { iron_pick: 1 }, note: 'Mines diamond. Tier 4.', station: 'table' },
  { id: 'gold_pick', name: 'Gold Pick', needs: { gold: 3, stick: 2 }, out: { gold_pick: 1 }, note: 'Fast, and tier 5.', station: 'table' },
  { id: 'diamond_pick', name: 'Diamond Pick', needs: { diamond: 3, stick: 2 }, out: { diamond_pick: 1 }, note: 'The deepest tier. Tier 6.', station: 'table' },
  { id: 'wood_axe', name: 'Wooden Axe', needs: { plank: 3, stick: 2 }, out: { wood_axe: 1 }, note: 'Chops trees faster.', station: 'table' },
  { id: 'stone_axe', name: 'Stone Axe', needs: { stone: 3, stick: 2 }, out: { stone_axe: 1 }, note: 'Chops trees faster.', station: 'table' },
  { id: 'iron_axe', name: 'Iron Axe', needs: { iron: 3, stick: 2 }, out: { iron_axe: 1 }, note: 'Cuts deep and hits hard.', station: 'table' },
  { id: 'wood_sword', name: 'Wooden Sword', needs: { plank: 2, stick: 1 }, out: { wood_sword: 1 }, note: 'A first blade for the night.', station: 'table' },
  { id: 'stone_sword', name: 'Stone Sword', needs: { stone: 2, stick: 1 }, out: { stone_sword: 1 }, note: 'Sharper than wood.', station: 'table' },
  { id: 'iron_sword', name: 'Iron Sword', needs: { iron: 2, stick: 1 }, out: { iron_sword: 1 }, note: 'Cuts through the dark.', station: 'table' },
  { id: 'gold_sword', name: 'Gold Sword', needs: { gold: 2, stick: 1 }, out: { gold_sword: 1 }, note: 'Glitters, and bites.', station: 'table' },
  { id: 'diamond_sword', name: 'Diamond Sword', needs: { diamond: 2, stick: 1 }, out: { diamond_sword: 1 }, note: 'The finest blade in the world.', station: 'table' },
  { id: 'iron_armor', name: 'Iron Armor', needs: { iron: 5 }, out: { iron_armor: 1 }, note: 'Wear it: 18% less damage.', station: 'table' },
  { id: 'diamond_armor', name: 'Diamond Armor', needs: { diamond: 5 }, out: { diamond_armor: 1 }, note: 'Wear it: 30% less damage.', station: 'table' },
  { id: 'bread', name: 'Bake Bread', needs: { wheat: 3 }, out: { bread: 1 }, note: 'Three wheat make a meal.' },
  { id: 'cooked_meat', name: 'Cook Meat', needs: { meat: 1 }, out: { cooked_meat: 1 }, note: 'Hot food fills you further.', station: 'furnace' },
  { id: 'glass', name: 'Melt Glass', needs: { sand: 1, coal: 1 }, out: { glass: 1 }, note: 'Sand, coal and a furnace.', station: 'furnace' },
];

// ------------------------------------------------------------------ player & creatures

// On-screen touch layout, in the game's own 1280 x 720 coordinates. Both the HUD drawing and the
// pointer hit-testing read this, so a button is always exactly where it looks.
export const TOUCH = {
  joystick: { x: 122, y: 592, r: 68, knob: 34 },
  jump: { x: 1188, y: 610, r: 46 },
  action: { x: 1066, y: 596, r: 50 },
  build: { x: 1170, y: 508, r: 34 },
  eat: { x: 1062, y: 490, r: 31 },
  bag: { x: 1176, y: 38, r: 25 },
  craft: { x: 1120, y: 38, r: 25 },
  pause: { x: 1232, y: 38, r: 25 },
  hotbar: { y: 632, slot: 54, gap: 6 },
};

export const PLAYER = {
  width: 0.72,
  height: 1.72,
  speed: 7.4,
  jump: 13.4,
  gravity: 36,
  reach: 6.2,
  maxHp: 100,
  maxHunger: 100,
  attackCooldown: 0.38,
  attackRange: 2.4,
};

export const CREATURES = {
  cow: { name: 'Cow', w: 1.28, h: 0.95, hp: 20, speed: 1.4, hostile: false, drops: [['meat', 2]], xp: 0 },
  pig: { name: 'Pig', w: 1.05, h: 0.78, hp: 16, speed: 1.9, hostile: false, drops: [['meat', 2]] },
  chicken: { name: 'Chicken', w: 0.66, h: 0.72, hp: 8, speed: 2.2, hostile: false, drops: [['meat', 1]] },
  sheep: { name: 'Sheep', w: 1.05, h: 0.95, hp: 14, speed: 1.5, hostile: false, drops: [['meat', 1]] },
  zombie: { name: 'Zombie', w: 0.74, h: 1.7, hp: 30, speed: 2.5, hostile: true, damage: 12, attackEvery: 1.2, drops: [['coal', 1]], range: 26 },
  skeleton: { name: 'Skeleton', w: 0.7, h: 1.7, hp: 22, speed: 2.2, hostile: true, damage: 8, attackEvery: 1.7, drops: [['iron', 1]], range: 26, ranged: true },
  slime: { name: 'Slime', w: 1.0, h: 0.85, hp: 18, speed: 1.6, hostile: true, damage: 7, attackEvery: 1.1, drops: [['mushroom', 1]], range: 24, hopper: true },
  spider: { name: 'Spider', w: 1.3, h: 0.7, hp: 16, speed: 3.6, hostile: true, damage: 8, attackEvery: 0.9, drops: [['stick', 2]], range: 26, crawler: true },
};

export const MAX_HOSTILES = 12;
export const MAX_ANIMALS = 18;

export const DAY_COLORS = {
  dawnTop: '#5d8fc4', dawnBottom: '#f0b27a',
  dayTop: '#67b6e6', dayBottom: '#cfeaf4',
  duskTop: '#3a4d86', duskBottom: '#e8825c',
  nightTop: '#080c1e', nightBottom: '#1a2245',
};
