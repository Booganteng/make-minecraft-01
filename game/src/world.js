// The world: one large seeded slice of land, 384 x 128 tiles. It is generated once into a flat
// Uint8Array, then only edited — every break and place goes through set(), which marks the 16x16
// chunk dirty so the renderer can cache it. Biomes run in bands (plains, forest, desert, snow),
// with lakes, caves, ore seams, trees, villages and dungeons laid on top.
import {
  AIR, BEDROCK, BLOCKS, BRICK, CACTUS, CHEST, CHUNK, COAL, COPPER, DIAMOND, DIRT, FLOWER,
  FURNACE, GOLD, GRASS, GRAVEL, ICE, IRON, LAVA, LEAVES, MUSHROOM, PLANK, SAND, SNOW,
  SNOWGRASS, STONE, TABLE, TALLGRASS, TORCH, WATER, WHEAT0, WHEAT1, WHEAT2, WHEAT3, WOOD, WORLD,
} from './config.js';
import { createRandom, fbm1, fbm2 } from './random.js';

export const BIOME_NAMES = ['Plains', 'Forest', 'Desert', 'Snow'];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createWorld(seed) {
  const { width: W, height: H, sea: SEA, bedrock: BEDROCK_Y } = WORLD;
  const tiles = new Uint8Array(W * H);
  const surface = new Int16Array(W);
  const biome = new Uint8Array(W);
  const rng = createRandom(seed ^ 0x51ed270b);
  const chunkCols = Math.ceil(W / CHUNK);
  const chunkRows = Math.ceil(H / CHUNK);
  const chunkVersion = new Uint32Array(chunkCols * chunkRows);
  const lights = [];
  const grow = [];
  let version = 0;

  const idx = (x, y) => y * W + x;
  const inside = (x, y) => x >= 0 && x < W && y >= 0 && y < H;

  function mark(x, y) {
    version += 1;
    const cx = (x / CHUNK) | 0;
    const cy = (y / CHUNK) | 0;
    if (cx >= 0 && cx < chunkCols && cy >= 0 && cy < chunkRows) chunkVersion[cy * chunkCols + cx] = version;
  }

  function get(x, y) {
    if (!inside(x, y)) return x < 0 || x >= W ? BEDROCK : AIR;
    return tiles[idx(x, y)];
  }

  function set(x, y, id) {
    if (!inside(x, y)) return;
    const i = idx(x, y);
    const old = tiles[i];
    if (old === id) return;
    const oldDef = BLOCKS[old];
    if (oldDef && oldDef.light) {
      const li = lights.findIndex((l) => l.x === x && l.y === y);
      if (li >= 0) lights.splice(li, 1);
    }
    tiles[i] = id;
    const def = BLOCKS[id];
    if (def && def.light) lights.push({ x, y, r: def.light, id });
    if (id >= WHEAT0 && id <= WHEAT3 && !grow.some((g) => g.x === x && g.y === y)) {
      grow.push({ x, y, at: 0, stage: id - WHEAT0 });
    }
    mark(x, y);
  }

  function solid(x, y) {
    const def = BLOCKS[get(x, y)];
    return Boolean(def && def.solid);
  }

  function liquid(x, y) {
    const def = BLOCKS[get(x, y)];
    return Boolean(def && def.liquid);
  }

  // ------------------------------------------------------------ terrain

  for (let x = 0; x < W; x += 1) {
    const b = fbm1(x * 0.0075, 101, 3);
    let bi = 0;
    if (b < 0.34) bi = 2;
    else if (b < 0.5) bi = 0;
    else if (b < 0.72) bi = 1;
    else bi = 3;
    // Keep the spawn island calm and green.
    if (Math.abs(x - W / 2) < 20) bi = 1;
    biome[x] = bi;
  }
  // Melt biome bands into each other so the seams are not straight lines.
  for (let pass = 0; pass < 3; pass += 1) {
    const copy = biome.slice();
    for (let x = 0; x < W; x += 1) {
      const l = copy[Math.max(0, x - 1)];
      const r = copy[Math.min(W - 1, x + 1)];
      if (l === r) biome[x] = l;
    }
  }

  for (let x = 0; x < W; x += 1) {
    const bi = biome[x];
    const broad = fbm1(x * 0.011, 211, 4) - 0.5;
    const ridge = fbm1(x * 0.045, 331, 2) - 0.5;
    let h = 45 + broad * 15 + ridge * 3;
    if (bi === 2) h = 47 + broad * 6; // desert: low and flat
    if (bi === 3) h = 42 + broad * 12; // snow: higher
    const basin = fbm1(x * 0.008, 421, 3);
    if (basin < 0.26 && bi !== 3) h += (0.26 - basin) * 90;
    if (x < 12 || x > W - 12) h += 8;
    surface[x] = clamp(Math.round(h), 32, 74);
  }

  for (let x = 0; x < W; x += 1) {
    const top = surface[x];
    const bi = biome[x];
    const underwater = top >= SEA;
    for (let y = top; y < H; y += 1) {
      let id = STONE;
      const depth = y - top;
      if (y >= BEDROCK_Y) id = BEDROCK;
      else if (y === BEDROCK_Y - 1 && rng.chance(0.55)) id = BEDROCK;
      else if (depth === 0) {
        if (underwater) id = rng.chance(0.7) ? SAND : GRAVEL;
        else if (bi === 2) id = SAND;
        else if (bi === 3) id = SNOWGRASS;
        else id = GRASS;
      } else if (depth < (bi === 2 ? 5 : 4)) {
        id = bi === 2 ? SAND : DIRT;
      } else if (depth < 7 && bi === 3) {
        id = rng.chance(0.5) ? GRAVEL : DIRT;
      } else {
        id = STONE;
        const n = fbm2(x * 0.06, y * 0.09, 77, 3);
        if (depth > 3) {
          const cave = fbm2(x * 0.055, y * 0.085, 501, 4);
          const worm = fbm2(x * 0.03, y * 0.045, 917, 3);
          if (Math.abs(cave - 0.5) < 0.052 && depth > 5) id = AIR;
          else if (Math.abs(worm - 0.5) < 0.022 && depth > 12) id = AIR;
          else if (n > 0.72 && depth > 8) id = GRAVEL;
        }
        if (id === AIR && y > 112 && y < BEDROCK_Y) id = LAVA;
        if (id === STONE) {
          const roll = rng.next();
          if (depth > 52 && roll < 0.0028) id = DIAMOND;
          else if (depth > 38 && roll < 0.006) id = GOLD;
          else if (depth > 20 && roll < 0.013) id = IRON;
          else if (depth > 9 && roll < 0.026) id = COPPER;
          else if (depth > 4 && roll < 0.05) id = COAL;
        }
      }
      tiles[idx(x, y)] = id;
    }
    // Water only where the ground sits below the sea line: fill the open column above it.
    if (top > SEA) {
      for (let y = SEA; y < top; y += 1) {
        if (tiles[idx(x, y)] === AIR) tiles[idx(x, y)] = WATER;
      }
    }
    // Snow caps on high ground, and a sheet of ice over cold water.
    if (bi === 3 && surface[x] < SEA && rng.chance(0.55)) tiles[idx(x, surface[x])] = SNOW;
    if (bi === 3 && surface[x] > SEA) {
      for (let y = SEA; y < surface[x]; y += 1) {
        if (tiles[idx(x, y)] === WATER) { tiles[idx(x, y)] = ICE; break; }
      }
    }
  }

  // Caves that breach the surface get a lip of stone so they read as cave mouths.
  for (let x = 0; x < W; x += 1) {
    const top = surface[x];
    if (get(x, top) === AIR) {
      for (let y = top; y < top + 4; y += 1) if (get(x, y) === AIR && y + 1 < top + 5) tiles[idx(x, y)] = STONE;
      tiles[idx(x, top)] = get(x, top) === STONE ? AIR : get(x, top);
    }
  }

  // ------------------------------------------------------------ decoration

  function grassTop(x, y) {
    const t = get(x, y);
    return t === GRASS || t === SNOWGRASS;
  }

  function plantTree(x, ground, pine) {
    const height = pine ? rng.int(6, 10) : rng.int(4, 6);
    for (let i = 1; i <= height; i += 1) {
      if (ground - i > 2) set(x, ground - i, WOOD);
    }
    const crownY = ground - height;
    if (pine) {
      for (let ly = 0; ly < 5; ly += 1) {
        const r = ly === 4 ? 0 : Math.min(3, Math.ceil(ly / 1.5));
        for (let dx = -r; dx <= r; dx += 1) {
          for (let dz = -r; dz <= r; dz += 1) {
            if (Math.abs(dx) + Math.abs(dz) > r + 1) continue;
            const ty = crownY + ly - 1;
            if (inside(x + dx, ty) && get(x + dx, ty) === AIR) set(x + dx, ty, LEAVES);
          }
        }
      }
      if (inside(x, crownY - 2) && get(x, crownY - 2) === AIR) set(x, crownY - 2, LEAVES);
    } else {
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dy = -2; dy <= 1; dy += 1) {
          if (Math.abs(dx) === 2 && Math.abs(dy) === 2) continue;
          if (Math.abs(dx) === 2 && dy === 1) continue;
          const tx = x + dx;
          const ty = crownY + dy;
          if (inside(tx, ty) && get(tx, ty) === AIR) set(tx, ty, LEAVES);
        }
      }
    }
  }

  let lastTree = -9;
  for (let x = 3; x < W - 3; x += 1) {
    const top = surface[x];
    const bi = biome[x];
    if (top >= SEA || !grassTop(x, top)) continue;
    const spacing = bi === 1 ? 3 : bi === 0 ? 7 : bi === 3 ? 5 : 99;
    if (x - lastTree < spacing) continue;
    const chance = bi === 1 ? 0.42 : bi === 0 ? 0.1 : bi === 3 ? 0.28 : 0;
    if (!rng.chance(chance)) continue;
    plantTree(x, top, bi === 3);
    lastTree = x;
    // A little undergrowth.
    if (bi === 1 && rng.chance(0.5) && get(x + 1, top - 1) === AIR) set(x + 1, top - 1, rng.chance(0.5) ? TALLGRASS : FLOWER);
    if (bi === 0 && rng.chance(0.45) && get(x + 1, top - 1) === AIR) set(x + 1, top - 1, rng.chance(0.7) ? TALLGRASS : FLOWER);
  }

  for (let x = 2; x < W - 2; x += 1) {
    const top = surface[x];
    if (top >= SEA) continue;
    if (biome[x] === 2 && get(x, top) === SAND && rng.chance(0.05)) {
      const h = rng.int(2, 4);
      for (let i = 1; i <= h; i += 1) if (get(x, top - i) === AIR) set(x, top - i, CACTUS);
    }
    if (get(x, top - 1) === AIR && rng.chance(0.09) && biome[x] !== 3) {
      set(x, top - 1, rng.chance(0.75) ? TALLGRASS : MUSHROOM);
    }
  }

  // ------------------------------------------------------------ structures

  function carveRect(x0, y0, x1, y1, id) {
    for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) if (inside(x, y)) set(x, y, id);
  }

  function buildDungeon(cx, cy) {
    const hw = rng.int(6, 8);
    const hh = rng.int(3, 4);
    carveRect(cx - hw, cy - hh, cx + hw, cy + hh, AIR);
    carveRect(cx - hw - 1, cy - hh - 1, cx + hw + 1, cy - hh - 1, BRICK);
    carveRect(cx - hw - 1, cy + hh + 1, cx + hw + 1, cy + hh + 1, BRICK);
    carveRect(cx - hw - 1, cy - hh, cx - hw - 1, cy + hh, BRICK);
    carveRect(cx + hw + 1, cy - hh, cx + hw + 1, cy + hh, BRICK);
    // A pillar or two, a chest on a plinth, torches at the corners.
    set(cx, cy + hh, CHEST);
    set(cx - hw + 2, cy + hh, BRICK);
    set(cx + hw - 2, cy + hh, BRICK);
    set(cx - hw + 1, cy - hh, TORCH);
    set(cx + hw - 1, cy - hh, TORCH);
    set(cx - hw + 3, cy + hh - 1, COPPER);
    set(cx + hw - 3, cy + hh - 1, IRON);
    if (rng.chance(0.5)) set(cx + 2, cy + hh - 1, GOLD);
    // Stairs down through the ceiling so the room is findable from a tunnel.
    for (let i = 0; i < 7; i += 1) set(cx - hw + 4 + (i % 2), cy - hh - 1 - i, AIR);
  }

  const dungeonSpots = [
    [W * 0.18, 0.55], [W * 0.42, 0.7], [W * 0.63, 0.58], [W * 0.85, 0.76],
  ];
  for (const [fx, fy] of dungeonSpots) {
    const cx = Math.round(fx + rng.range(-8, 8));
    const cy = Math.round(WORLD.height * fy + rng.range(-6, 6));
    buildDungeon(cx, cy);
  }

  function buildVillage(vx) {
    const base = surface[vx];
    const width = 24;
    for (let x = vx - width / 2; x <= vx + width / 2; x += 1) {
      for (let y = base - 12; y < base; y += 1) if (inside(x, y)) set(x, y, AIR);
      surface[x] = base;
      if (inside(x, base)) set(x, base, GRASS);
      for (let y = base + 1; y < base + 3; y += 1) if (inside(x, y)) set(x, y, DIRT);
    }
    const huts = [-7, 6];
    for (const dx of huts) {
      const hx = vx + dx;
      const floor = base - 1;
      for (let x = hx - 3; x <= hx + 3; x += 1) {
        for (let y = floor - 4; y <= floor; y += 1) {
          if (y === floor) set(x, y, PLANK);
          else if (y === floor - 4) set(x, y, PLANK);
          else if (x === hx - 3 || x === hx + 3) set(x, y, PLANK);
          else set(x, y, AIR);
        }
      }
      set(hx, floor, AIR); // doorway
      set(hx - 2, floor - 1, TABLE);
      set(hx + 2, floor - 1, CHEST);
      set(hx + 1, floor - 3, TORCH);
      // Roof gable.
      for (let i = 0; i < 3; i += 1) {
        for (let x = hx - 3 + i; x <= hx + 3 - i; x += 1) set(x, floor - 5 - i, PLANK);
      }
    }
    for (const dx of [-1, 0, 1]) {
      for (let x = vx + dx - 1; x <= vx + dx + 1; x += 1) set(x, base, PLANK);
    }
    set(vx - 2, base - 1, TORCH);
    set(vx + 2, base - 1, TORCH);
    // A small wheat field beside the path.
    for (let x = vx + 2; x <= vx + 7; x += 1) {
      set(x, base - 1, DIRT);
      if (rng.chance(0.7)) set(x, base - 2, rng.chance(0.5) ? WHEAT3 : WHEAT1);
    }
  }

  buildVillage(Math.round(W * 0.3));
  buildVillage(Math.round(W * 0.72));

  // Spawn: a clear grassy shelf with a couple of trees in view.
  const spawnX = Math.round(W / 2);
  const spawnSurface = surface[spawnX];
  for (let x = spawnX - 4; x <= spawnX + 4; x += 1) {
    for (let y = spawnSurface - 6; y < spawnSurface; y += 1) set(x, y, AIR);
  }
  set(spawnX - 3, spawnSurface - 1, TALLGRASS);
  set(spawnX + 3, spawnSurface - 1, FLOWER);

  // Rebuild the light list from the finished terrain.
  lights.length = 0;
  grow.length = 0;
  for (let x = 0; x < W; x += 1) {
    for (let y = 0; y < H; y += 1) {
      const id = get(x, y);
      const def = BLOCKS[id];
      if (def && def.light) {
        if (def.key === 'lava' && Math.abs(x - spawnX) > 40) continue;
        lights.push({ x, y, r: def.light, id });
      }
      if (id >= WHEAT0 && id <= WHEAT3) grow.push({ x, y, at: 0, stage: id - WHEAT0 });
    }
  }
  // Only keep a manageable set of static lava lights; placed torches get added by set().
  if (lights.length > 420) {
    const torches = lights.filter((l) => l.id !== LAVA);
    lights.length = 0;
    lights.push(...torches.slice(0, 200));
  }

  const base = tiles.slice();

  return {
    width: W,
    height: H,
    seed,
    tiles,
    base,
    surface,
    biome,
    spawnX,
    spawnY: spawnSurface,
    sea: SEA,
    lights,
    grow,
    chunkCols,
    chunkRows,
    chunkVersion,
    get version() { return version; },
    get,
    set,
    solid,
    liquid,
    inside,
    biomeAt: (x) => BIOME_NAMES[biome[clamp(Math.round(x), 0, W - 1)]],
    surfaceAt: (x) => surface[clamp(Math.round(x), 0, W - 1)],
    /** Grow planted wheat a stage whenever its timer runs out. */
    tickCrops(dt) {
      for (let i = grow.length - 1; i >= 0; i -= 1) {
        const g = grow[i];
        const id = get(g.x, g.y);
        if (id < WHEAT0 || id > WHEAT3) { grow.splice(i, 1); continue; }
        if (id === WHEAT3) continue;
        g.at += dt;
        if (g.at > 18) {
          g.at = 0;
          set(g.x, g.y, id + 1);
        }
      }
    },
    plant(x, y) {
      if (get(x, y) !== AIR) return false;
      const below = get(x, y + 1);
      if (below !== GRASS && below !== DIRT && below !== SNOWGRASS) return false;
      set(x, y, WHEAT0);
      return true;
    },
    /** Only edited tiles go to the save; generation is reproduced from the seed. */
    modifications() {
      if (!base) return [];
      const out = [];
      for (let i = 0; i < tiles.length; i += 1) {
        if (tiles[i] !== base[i]) {
          out.push(i % W, (i / W) | 0, tiles[i]);
        }
      }
      return out;
    },
  };
}
