// Four staged scenes for the screenshots. Each starts from a fresh world on the seed, builds a
// believable game state by hand (a finished cottage, a lit mine tunnel, a night siege), and lets
// the real renderer paint it — these are captures of the game, not drawn mockups.
import {
  AIR, BRICK, CHEST, COAL, COPPER, DAY, DIAMOND, DIRT, FURNACE, GLASS, GOLD, GRASS, IRON,
  PLANK, STONE, TABLE, TORCH, WHEAT2, WHEAT3, WOOD,
} from './config.js';
import { MODE_PLAY, MODE_TITLE } from './game.js';
import { createEntity } from './entities.js';
import { createInventory } from './inventory.js';

function clear(world, x0, x1, y0, y1) {
  for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) if (world.inside(x, y)) world.set(x, y, AIR);
}

function stand(game, x, feetY, facing = 1) {
  const p = game.player;
  p.x = x + 0.5 - p.w / 2;
  p.y = feetY - p.h - 0.001;
  p.vx = 0;
  p.vy = 0;
  p.facing = facing;
  p.onGround = true;
}

function kit(game, items) {
  game.inventory = createInventory(items);
}

function follow(game, dx = 0, dy = 0) {
  game.follow(1);
  game.camera.x += dx;
  game.camera.y += dy;
}

/** Find a broad, dry, flat shelf for a staged build. */
function findFlat(world, from, to, span) {
  let best = from;
  let bestScore = Infinity;
  for (let x = Math.max(span + 4, from); x <= Math.min(world.width - span - 4, to); x += 2) {
    if (world.surfaceAt(x) > world.sea - 3) continue;
    let min = 999;
    let max = 0;
    for (let d = -span; d <= span; d += 2) {
      min = Math.min(min, world.surfaceAt(x + d));
      max = Math.max(max, world.surfaceAt(x + d));
    }
    const score = (max - min) * 3 + Math.abs(world.surfaceAt(x) - 46);
    if (score < bestScore) {
      bestScore = score;
      best = x;
    }
  }
  return best;
}

function buildCottage(game, x0, ground) {
  const { world } = game;
  clear(world, x0 - 5, x0 + 16, ground - 14, ground - 1);
  for (let x = x0 - 1; x <= x0 + 10; x += 1) world.set(x, ground, STONE);
  // Solid plank walls, seen from the side.
  for (let x = x0; x <= x0 + 9; x += 1) {
    for (let y = ground - 7; y <= ground - 1; y += 1) world.set(x, y, PLANK);
  }
  for (const wx of [x0 + 2, x0 + 7]) {
    world.set(wx, ground - 5, GLASS);
    world.set(wx, ground - 4, GLASS);
    world.set(wx + 1, ground - 5, GLASS);
    world.set(wx + 1, ground - 4, GLASS);
  }
  for (let x = x0 + 4; x <= x0 + 5; x += 1) {
    world.set(x, ground - 2, WOOD);
    world.set(x, ground - 1, WOOD);
  }
  for (let x = x0; x <= x0 + 9; x += 1) world.set(x, ground - 8, WOOD);
  // A slate roof with an overhang and a brick chimney.
  for (let x = x0 - 1; x <= x0 + 10; x += 1) world.set(x, ground - 9, BRICK);
  for (let i = 0; i < 3; i += 1) {
    for (let x = x0 + i; x <= x0 + 9 - i; x += 1) world.set(x, ground - 10 - i, BRICK);
  }
  for (let y = ground - 15; y <= ground - 9; y += 1) {
    world.set(x0 + 7, y, BRICK);
    world.set(x0 + 8, y, BRICK);
  }
  world.set(x0 + 7, ground - 16, AIR);
  world.set(x0 + 8, ground - 16, AIR);
  world.set(x0 + 1, ground - 3, TORCH);
  world.set(x0 + 8, ground - 3, TORCH);
  world.set(x0 - 6, ground - 1, TABLE);
  world.set(x0 + 12, ground - 1, FURNACE);
  world.set(x0 + 14, ground - 1, CHEST);
  // Wheat field.
  for (let x = x0 + 15; x <= x0 + 20; x += 1) {
    world.set(x, ground - 1, DIRT);
    world.set(x, ground - 2, x % 2 === 0 ? WHEAT3 : WHEAT2);
  }
}

function buildShack(game, x0, ground) {
  const { world } = game;
  clear(world, x0 - 1, x0 + 7, ground - 8, ground - 1);
  for (let x = x0; x <= x0 + 5; x += 1) {
    for (let y = ground - 5; y <= ground - 1; y += 1) world.set(x, y, PLANK);
  }
  world.set(x0 + 1, ground - 4, GLASS);
  world.set(x0 + 2, ground - 4, GLASS);
  for (let x = x0 + 1; x <= x0 + 2; x += 1) world.set(x, ground - 1, WOOD);
  for (let x = x0 - 1; x <= x0 + 6; x += 1) world.set(x, ground - 6, BRICK);
  for (let i = 0; i < 2; i += 1) {
    for (let x = x0 - 1 + i; x <= x0 + 6 - i; x += 1) world.set(x, ground - 7 - i, BRICK);
  }
  world.set(x0 - 1, ground - 2, TORCH);
  world.set(x0 + 6, ground - 2, TORCH);
}

function stageTitle(game) {
  game.reset(game.seed);
  game.time = 22;
  game.mode = MODE_TITLE;
  game.day = 1;
  game.best = 3;
  const x = findFlat(game.world, game.world.spawnX - 20, game.world.spawnX + 20, 8);
  const ground = game.world.surfaceAt(x);
  stand(game, x + 13, ground, -1);
  game.camera.x = x + 3;
  game.camera.y = ground - 8;
  game.aimActive = false;
  game.panel = null;
  game.weather.rain = 0;
  game.note('', 0);
  kit(game, { bread: 2, torch: 2, plank: 4 });
}

function stageBuild(game) {
  game.reset(game.seed);
  game.time = 40;
  game.day = 2;
  const { world } = game;
  const x0 = findFlat(world, world.spawnX + 8, world.spawnX + 90, 12);
  const ground = world.surfaceAt(x0 + 4);
  for (let x = x0 - 8; x <= x0 + 26; x += 1) {
    for (let y = ground - 16; y < ground; y += 1) world.set(x, y, AIR);
    world.set(x, ground, GRASS);
    for (let y = ground + 1; y < ground + 4; y += 1) world.set(x, y, DIRT);
  }
  buildCottage(game, x0, ground);
  stand(game, x0 - 4, ground, 1);
  game.player.health = 92;
  game.player.hunger = 78;
  game.stats = { mined: 87, placed: 63, kills: 4, crafted: 14, days: 1 };
  kit(game, {
    plank: 48, wood: 16, stone: 26, torch: 12, seeds: 8, glass: 6, brick: 12,
    table: 1, furnace: 1, chest: 1, bread: 3, iron_pick: 1, iron_sword: 1, iron_armor: 1,
    coal: 7, copper: 4, iron: 3, apple: 2, wheat: 3,
  });
  game.slot = 1;
  game.buildMode = true;
  game.aim = { x: x0 - 1, y: ground - 3 };
  game.aimActive = true;
  game.spawnParticles(x0 + 7.5, ground - 16, '#d8d8d8', 14, 0.8, 2.4);
  follow(game, 4, -6);
  game.notes = [{ text: 'Home by nightfall. Room for a farm.', life: 9 }];
  game.weather = { rain: 0, next: 60, kind: 'rain' };
}

function stageMine(game) {
  game.reset(game.seed);
  const { world } = game;
  const cx = world.spawnX + 18;
  const baseY = Math.round(world.surfaceAt(cx) + 22);
  // Fill a block of solid rock first, so the tunnel is cut into clean stone rather than a cave.
  for (let x = cx - 18; x <= cx + 20; x += 1) {
    for (let y = baseY - 16; y <= baseY + 10; y += 1) {
      if (world.inside(x, y)) world.set(x, y, STONE);
    }
  }
  clear(world, cx - 11, cx + 10, baseY - 4, baseY - 1);
  for (let x = cx - 11; x <= cx + 10; x += 1) world.set(x, baseY, STONE);
  // Timber posts at the tunnel mouth, and ceiling beams that do not block the floor.
  for (const x of [cx - 11, cx + 10]) {
    for (let y = baseY - 4; y <= baseY - 1; y += 1) world.set(x, y, WOOD);
  }
  for (let x = cx - 7; x <= cx + 7; x += 7) {
    world.set(x, baseY - 4, WOOD);
    world.set(x, baseY - 3, WOOD);
  }
  // A side chamber with a brick doorway and a chest.
  clear(world, cx + 11, cx + 17, baseY - 5, baseY - 1);
  for (let x = cx + 11; x <= cx + 17; x += 1) world.set(x, baseY, STONE);
  world.set(cx + 18, baseY - 1, BRICK);
  world.set(cx + 18, baseY - 2, BRICK);
  world.set(cx + 18, baseY - 3, BRICK);
  world.set(cx + 16, baseY - 1, CHEST);
  world.set(cx + 14, baseY - 1, TORCH);
  // Ore veins exposed in the walls and ceiling.
  const ores = [
    [11, -2, IRON], [11, -3, COPPER], [11, -1, COPPER], [8, -5, COAL], [9, -5, COAL],
    [-4, -5, GOLD], [-5, -5, COAL], [-11, -2, COAL], [-11, -3, IRON], [3, -5, COPPER],
    [14, -3, DIAMOND], [6, -5, IRON],
  ];
  for (const [dx, dy, block] of ores) world.set(cx + dx, baseY + dy, block);
  world.set(cx - 7, baseY - 1, TORCH);
  world.set(cx + 1, baseY - 1, TORCH);
  world.set(cx + 8, baseY - 3, TORCH);
  stand(game, cx + 7, baseY, 1);
  game.player.health = 84;
  game.player.hunger = 62;
  game.player.mine = { x: cx + 11, y: baseY - 2, progress: 0.62 };
  game.player.swing = 0.24;
  game.aim = { x: cx + 11, y: baseY - 2 };
  game.aimActive = true;
  game.time = 30;
  game.day = 2;
  game.stats = { mined: 134, placed: 42, kills: 7, crafted: 12, days: 1 };
  kit(game, {
    stone_pick: 1, iron_pick: 1, iron_sword: 1, torch: 14, plank: 24, coal: 9,
    copper: 6, iron: 3, bread: 2, stone: 18, diamond: 1,
  });
  game.slot = 1;
  game.spawnParticles(cx + 8, baseY - 2, '#d3824d', 10, 2.2, 0.6);
  follow(game, 2, 0);
  game.notes = [{ text: 'Copper and iron in the same seam.', life: 9 }];
  game.weather = { rain: 0, next: 90, kind: 'rain' };
}

function stageNight(game) {
  game.reset(game.seed);
  game.time = DAY + 62;
  game.day = 3;
  const { world } = game;
  const x0 = findFlat(world, world.spawnX + 4, world.spawnX + 70, 10);
  const ground = world.surfaceAt(x0 + 3);
  for (let x = x0 - 10; x <= x0 + 24; x += 1) {
    for (let y = ground - 12; y < ground; y += 1) world.set(x, y, AIR);
    world.set(x, ground, GRASS);
    for (let y = ground + 1; y < ground + 3; y += 1) world.set(x, y, DIRT);
  }
  buildShack(game, x0, ground);
  world.set(x0 + 7, ground - 1, CHEST);
  world.set(x0 + 11, ground - 1, WOOD);
  world.set(x0 + 11, ground - 2, TORCH);
  world.set(x0 - 4, ground - 1, WOOD);
  world.set(x0 - 4, ground - 2, TORCH);
  stand(game, x0 + 9, ground, -1);
  game.player.health = 58;
  game.player.hunger = 41;
  game.stats = { mined: 152, placed: 96, kills: 11, crafted: 19, days: 2 };
  kit(game, {
    iron_sword: 1, iron_pick: 1, iron_armor: 1, torch: 16, plank: 32, stone: 12,
    bread: 2, cooked_meat: 3, iron: 4, coal: 6,
  });
  game.slot = 0;
  game.buildMode = false;
  game.aimActive = false;
  game.aim = { x: x0 + 6, y: ground - 1 };

  const enemies = [
    ['zombie', x0 + 12, 0.55],
    ['skeleton', x0 + 17, 0.75],
    ['spider', x0 + 20, 0.5],
    ['zombie', x0 - 3, 0.4],
  ];
  for (const [type, ex, hpFrac] of enemies) {
    const gy = world.surfaceAt(ex);
    const def = { zombie: 1.7, skeleton: 1.7, spider: 0.7 }[type];
    const e = createEntity(type, ex + 0.5 - 0.4, gy - def - 0.01);
    e.hp = Math.max(5, Math.round(e.maxHp * hpFrac));
    e.facing = ex > x0 + 9 ? -1 : 1;
    e.anim = ex * 0.7;
    game.entities.push(e);
  }
  game.arrows.push({ x: x0 + 13, y: ground - 1.4, vx: 14, vy: -2, life: 2 });
  game.entities = game.entities.filter((e) => e.def && e.def.hostile);
  follow(game, 2, -2);
  game.notes = [{ text: 'Night falls. They can smell the torchlight.', life: 10 }];
  game.weather = { rain: 0, next: 90, kind: 'rain' };
}

export function stageShot(name, game) {
  switch (name) {
    case 'build':
      stageBuild(game);
      break;
    case 'mine':
      stageMine(game);
      break;
    case 'night':
      stageNight(game);
      break;
    case 'title':
    default:
      stageTitle(game);
      break;
  }
  game.mode = name === 'title' ? MODE_TITLE : MODE_PLAY;
  return game;
}
