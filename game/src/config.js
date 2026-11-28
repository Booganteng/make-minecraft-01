// Every tuning number for Duskhollow in one place: the view, the cutaway world's size, the block
// table, the player's body, the length of a day and the recipes. Tiles are the unit of length;
// seconds the unit of time. Nothing here draws or simulates.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is scaled to fit the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 32;
/** The world, in tiles: wide enough to wander, deep enough to bury three sunstones. */
export const WORLD = { width: 180, height: 84, surface: 30 };
/** Seconds of daylight, then of night, in each cycle. */
export const DAY = 100;
export const NIGHT = 62;
export const CYCLE = DAY + NIGHT;
/** Sunstones the Sunforge needs before the valley is relit. */
export const SUNSTONES = 3;
/** Live particles never exceed this, so long fights cannot pile up without bound. */
export const MAX_PARTICLES = 260;
export const BEST_KEY = 'duskhollow-best';

export const AIR = 0;
export const LOAM = 1;
export const SHALE = 2;
export const SAND = 3;
export const TIMBER = 4;
export const CANOPY = 5;
export const EMBER = 6;
export const CRYSTAL = 7;
export const BEDROCK = 8;
export const PLANK = 9;
export const BRICK = 10;
export const LANTERN = 11;
export const FORGE = 12;

/**
 * Each block: `key` is its inventory key, `name` the word the HUD uses, `hardness` the seconds of
 * hand-work to break it (Infinity never breaks), `tool` the tool it needs ('pick' or ''), `drop`
 * the item a broken block yields, `place` whether it can be put back, `light` its lantern radius in
 * tiles and `kind` the pattern the renderer paints.
 */
export const BLOCKS = [
  { key: 'air', name: 'Air', solid: false, hardness: Infinity, tool: '', drop: '', place: false, light: 0, kind: 'air' },
  { key: 'loam', name: 'Loam', solid: true, hardness: 0.5, tool: '', drop: 'loam', place: true, light: 0, kind: 'loam', color: '#6d4b2f', top: '#5f9b48', accent: '#7fb45c' },
  { key: 'shale', name: 'Shale', solid: true, hardness: 1.5, tool: '', drop: 'shale', place: true, light: 0, kind: 'shale', color: '#5c6270', top: '#6f7686', accent: '#4a4f5c' },
  { key: 'sand', name: 'Sand', solid: true, hardness: 0.35, tool: '', drop: 'sand', place: true, light: 0, kind: 'sand', color: '#c9b071', top: '#dcc488', accent: '#b49a5f' },
  { key: 'timber', name: 'Timber', solid: true, hardness: 0.85, tool: '', drop: 'timber', place: true, light: 0, kind: 'timber', color: '#7a5634', top: '#8d6640', accent: '#5d3f25' },
  { key: 'canopy', name: 'Canopy', solid: true, hardness: 0.15, tool: '', drop: '', place: false, light: 0, kind: 'canopy', color: '#3f7d3c', top: '#52964a', accent: '#2f6632' },
  { key: 'ember', name: 'Ember Vein', solid: true, hardness: 1.9, tool: 'pick', drop: 'ember', place: false, light: 1.2, kind: 'ember', color: '#4b3b38', top: '#5a4642', accent: '#ff8a3c' },
  { key: 'crystal', name: 'Sunstone', solid: true, hardness: 2.6, tool: 'pick', drop: 'sunstone', place: false, light: 2.2, kind: 'crystal', color: '#33405c', top: '#3d4c6d', accent: '#9fe4ff' },
  { key: 'bedrock', name: 'The Deep', solid: true, hardness: Infinity, tool: '', drop: '', place: false, light: 0, kind: 'bedrock', color: '#22242c', top: '#2b2e38', accent: '#181a20' },
  { key: 'plank', name: 'Plank', solid: true, hardness: 0.6, tool: '', drop: 'plank', place: true, light: 0, kind: 'plank', color: '#a9763f', top: '#bd8850', accent: '#8a5c30' },
  { key: 'brick', name: 'Sunbrick', solid: true, hardness: 1.2, tool: '', drop: 'brick', place: true, light: 0, kind: 'brick', color: '#8a6f5a', top: '#9d816a', accent: '#6e5746' },
  { key: 'lantern', name: 'Lantern', solid: true, hardness: 0.4, tool: '', drop: 'lantern', place: true, light: 6.2, kind: 'lantern', color: '#4a3a2c', top: '#5c4836', accent: '#ffd47a' },
  { key: 'forge', name: 'Sunforge', solid: true, hardness: Infinity, tool: '', drop: '', place: false, light: 7.5, kind: 'forge', color: '#5b5246', top: '#6d6254', accent: '#ffb648' },
];

/** What the player can place, in hotbar order (keys 1 to 7). */
export const HOTBAR = ['loam', 'shale', 'plank', 'brick', 'sand', 'timber', 'lantern'];

export const PLAYER = {
  width: 0.72,
  height: 1.72,
  speed: 7,
  jump: 13.2,
  gravity: 34,
  reach: 5.4,
  maxHp: 100,
  attack: 9,
  attackCooldown: 0.34,
};

/** The night's walkers: slow, fragile, and afraid of any light. */
export const HOLLOW = {
  width: 0.8,
  height: 1.45,
  speed: 2.5,
  hp: 26,
  damage: 14,
  attackEvery: 1.15,
  lightDamage: 9,
  maxAtOnce: 9,
  spawnEvery: 1.9,
  reach: 26,
};

export const DAY_COLORS = {
  dayTop: '#7cc4e8',
  dayBottom: '#d9eef5',
  duskTop: '#3d4a7a',
  duskBottom: '#e98a5a',
  nightTop: '#0a0e22',
  nightBottom: '#1b2145',
};

/** Food for the craft panel: what each recipe costs and makes. */
export const RECIPES = [
  { id: 'plank', name: 'Saw Planks', needs: { timber: 1 }, out: { plank: 4 }, note: 'Timber into buildable planks.' },
  { id: 'stick', name: 'Whittle Sticks', needs: { plank: 2 }, out: { stick: 4 }, note: 'The handle of every tool.' },
  { id: 'brick', name: 'Fire Bricks', needs: { shale: 4 }, out: { brick: 4 }, note: 'Tough walls that hold back the dark.' },
  { id: 'pick', name: 'Stone Pick', needs: { shale: 3, stick: 2 }, out: { pick: 1 }, note: 'Cuts shale and ember far faster, and cracks sunstone.' },
  { id: 'blade', name: 'Shard Blade', needs: { shale: 2, stick: 1 }, out: { blade: 1 }, note: 'A weapon that turns a hollow back.' },
  { id: 'lantern', name: 'Lantern', needs: { ember: 1, plank: 1 }, out: { lantern: 2 }, note: 'Place light: hollows shrink from it.' },
];

/** Item display names beyond the blocks. */
export const ITEM_NAMES = { stick: 'Stick', pick: 'Stone Pick', blade: 'Shard Blade', sunstone: 'Sunstone' };

/** Colours for the items the renderer draws as icons. */
export const ITEM_COLORS = { stick: '#a9763f', pick: '#7c8494', blade: '#9fe4ff', sunstone: '#ffd36e' };
