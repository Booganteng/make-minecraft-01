// The cutaway world: a grid of blocks generated from a seed, with rolling ground, buried strata,
// caves, trees, ember veins and the deep sunstone seams, plus the Sunforge shrine. Here live only
// the cells and the rules for reading, breaking, placing and testing them; nothing moves or draws.
import {
  AIR, BEDROCK, BLOCKS, BRICK, CANOPY, CRYSTAL, EMBER, FORGE, LOAM, SAND, SHALE, TIMBER, WORLD,
} from './config.js';
import { intBetween } from './random.js';

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  const state = {
    surface: new Int16Array(w),
    crystals: 0,
    forgeX: 0,
    forgeY: 0,
    spawnX: 0,
  };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : BEDROCK);
  const set = (x, y, id) => {
    if (inside(x, y)) cells[index(x, y)] = id;
  };
  const solid = (x, y) => BLOCKS[get(x, y)].solid;
  const forgeBlocks = [];

  function generate() {
    cells.fill(AIR);
    state.crystals = 0;
    forgeBlocks.length = 0;
    let ground = WORLD.surface;
    for (let x = 0; x < w; x += 1) {
      ground += Math.round((random() - 0.5) * 2.4);
      ground = Math.max(WORLD.surface - 5, Math.min(WORLD.surface + 5, ground));
      state.surface[x] = ground;
      for (let y = ground; y < h; y += 1) {
        const depth = y - ground;
        set(x, y, depth === 0 ? LOAM : depth < 4 ? LOAM : SHALE);
      }
      set(x, h - 1, BEDROCK);
    }
    // Sand flats where the ground runs low: a pale beach on a slope.
    for (let patch = 0; patch < 5; patch += 1) {
      const start = intBetween(random, 4, w - 14);
      const width = intBetween(random, 4, 10);
      for (let x = start; x < Math.min(w, start + width); x += 1) {
        const top = state.surface[x];
        for (let d = 0; d < 3; d += 1) if (get(x, top + d) !== AIR) set(x, top + d, d === 0 ? SAND : SAND);
      }
    }
    // Caves: short drunken walks that hollow out seams of air, never right under the surface.
    for (let cave = 0; cave < 16; cave += 1) {
      let cx = intBetween(random, 4, w - 4);
      let cy = intBetween(random, WORLD.surface + 7, h - 6);
      const steps = intBetween(random, 18, 60);
      for (let s = 0; s < steps; s += 1) {
        for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
          if (get(cx + dx, cy + dy) === SHALE) set(cx + dx, cy + dy, AIR);
        }
        cx += pick2(random, [-1, 0, 0, 1]);
        cy += pick2(random, [-1, 0, 0, 1]);
        cx = Math.max(3, Math.min(w - 4, cx));
        cy = Math.max(WORLD.surface + 5, Math.min(h - 4, cy));
      }
    }
    // Ember veins: a warm ore that lanterns are made from.
    for (let vein = 0; vein < 26; vein += 1) {
      const cx = intBetween(random, 4, w - 5);
      const cy = intBetween(random, WORLD.surface + 6, h - 4);
      const size = intBetween(random, 2, 4);
      for (let i = 0; i < size; i += 1) {
        const x = cx + intBetween(random, -1, 1);
        const y = cy + intBetween(random, -1, 1);
        if (get(x, y) === SHALE) set(x, y, EMBER);
      }
    }
    // Sunstone seams, deep and rare: each broken crystal is one sunstone for the forge.
    for (let vein = 0; vein < 10; vein += 1) {
      const cx = intBetween(random, 5, w - 6);
      const cy = intBetween(random, Math.min(h - 8, WORLD.surface + 22), h - 5);
      const size = intBetween(random, 2, 4);
      for (let i = 0; i < size; i += 1) {
        const x = cx + intBetween(random, -1, 1);
        const y = cy + intBetween(random, -1, 1);
        if (get(x, y) === SHALE) {
          set(x, y, CRYSTAL);
          state.crystals += 1;
        }
      }
    }
    // Trees, kept back from the spawn shelf so the shrine has sky above it.
    state.spawnX = Math.floor(w / 2);
    for (let x = 6; x < w - 6; x += intBetween(random, 9, 16)) {
      if (Math.abs(x - state.spawnX) < 14) continue;
      if (state.surface[x] > WORLD.surface + 3 || state.surface[x] < WORLD.surface - 3) continue;
      // Trees root in loam, never on the pale sand flats.
      if (get(x, state.surface[x]) !== LOAM) continue;
      const trunk = intBetween(random, 3, 6);
      const base = state.surface[x] - 1;
      for (let i = 0; i < trunk; i += 1) set(x, base - i, TIMBER);
      const top = base - trunk;
      for (let dy = -2; dy <= 1; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          if (Math.abs(dx) === 2 && (dy === 1 || dy === -2)) continue;
          if (get(x + dx, top + dy) === AIR) set(x + dx, top + dy, CANOPY);
        }
      }
    }
    // The Sunforge shrine: two forge blocks on the spawn shelf, with a brick footing.
    const fx = state.spawnX + 8;
    const fy = state.surface[fx] - 1;
    set(fx, state.surface[fx], FORGE);
    set(fx + 1, state.surface[fx + 1], FORGE);
    state.forgeX = fx;
    state.forgeY = fy;
    forgeBlocks.push([fx, state.surface[fx]], [fx + 1, state.surface[fx + 1]]);
    for (let dx = -1; dx <= 2; dx += 1) if (get(fx + dx, fy + 1) === LOAM || get(fx + dx, fy + 1) === SHALE) set(fx + dx, fy + 1, BRICK);
  }

  function pick2(rng, list) {
    return list[Math.floor(rng() * list.length)];
  }

  /** Break a cell: returns the inventory key it drops ('' for nothing, null when unbreakable). */
  function mine(x, y) {
    if (!inside(x, y)) return null;
    const id = get(x, y);
    const block = BLOCKS[id];
    if (!block.solid || block.hardness === Infinity) return null;
    set(x, y, AIR);
    return block.drop;
  }

  /** Put a block in an empty cell. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    set(x, y, id);
    return true;
  }

  /** Whether a cell touches anything solid, so nothing is placed floating in the sky. */
  function supported(x, y) {
    return solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1);
  }

  /** The first non-air cell from the top of a column. */
  function topAt(x) {
    for (let y = 0; y < h; y += 1) if (get(x, y) !== AIR) return y;
    return h - 1;
  }

  /** The first solid cell from the top of a column, for spawning. */
  function groundAt(x) {
    for (let y = 0; y < h; y += 1) if (solid(x, y)) return y;
    return h - 1;
  }

  generate();
  return {
    state, get, set, solid, mine, place, supported, topAt, groundAt, generate,
    forgeBlocks, width: w, height: h,
  };
}
