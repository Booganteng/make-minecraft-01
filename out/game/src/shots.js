// The four scenes behind ?shot=title|cover|craft|win. Each starts from a fresh world on the seed and
// then builds the world and the run by hand — a lantern-lit tower at night, a den with the workbench
// open, the Sunforge relit — so a screenshot shows a real game state, not an illustration. Every
// frame is painted afterwards by the live renderer.
import {
  AIR, BLOCKS, BRICK, CRYSTAL, DAY, EMBER, LANTERN, PLANK, PLAYER, SUNSTONES,
} from './config.js';
import { MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

function clear(world, x0, x1, y0, y1) {
  for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) world.set(x, y, AIR);
}

function light(game, x, y) {
  game.world.set(x, y, LANTERN);
  game.lanterns.push({ x, y, r: BLOCKS[LANTERN].light, kind: 'lantern' });
}

function standOn(game, x, y) {
  game.player.body.x = x + 0.5 - PLAYER.width / 2;
  game.player.body.y = y - PLAYER.height - 0.001;
  game.player.body.vx = 0;
  game.player.body.vy = 0;
  game.player.body.onGround = true;
}

/** Build a squat brick watchtower on the spawn shelf and dress its top with lanterns. */
function buildTower(game) {
  const { world } = game;
  const run = game.run;
  const px = world.state.spawnX;
  const ground = world.state.surface[px];
  const platform = ground - 7;
  clear(world, px - 9, px + 9, platform - 7, ground - 1);
  for (let x = px - 6; x <= px + 6; x += 1) world.set(x, platform, BRICK);
  for (const x of [px - 6, px + 6]) for (let y = platform + 1; y < ground; y += 1) world.set(x, y, BRICK);
  // A low parapet with two lantern posts.
  for (const x of [px - 6, px + 6]) {
    world.set(x, platform - 1, BRICK);
    light(game, x, platform - 2);
  }
  // A little store of planks and a banner of bricks behind the keeper.
  for (let x = px + 2; x <= px + 4; x += 1) world.set(x, platform - 1, PLANK);
  // Ore glinting in the exposed rock below the shelf.
  world.set(px - 3, ground + 2, EMBER);
  world.set(px - 2, ground + 3, EMBER);
  world.set(px + 3, ground + 4, CRYSTAL);
  standOn(game, px, platform);
  game.player.body.facing = 1;
  // The night's visitors, below and to either side.
  game.hollows.spawnAt(px - 9, ground);
  game.hollows.spawnAt(px + 8, ground);
  game.hollows.spawnAt(px + 12, ground);
  run.mode = MODE_PLAY;
  run.message = 'Night 2. The hollows are waking — stay in the light.';
  run.messageTime = 9;
  run.nights = 2;
  run.hp = 58;
  run.delivered = 1;
  run.inventory.sunstone = 1;
  run.inventory.ember = 2;
  run.inventory.plank = 12;
  run.inventory.pick = 1;
  run.inventory.blade = 1;
  run.mined = 23;
  run.placed = 19;
  run.kills = 2;
  run.clock = DAY + 26;
  run.slot = 2;
  game.follow(1);
}

/** Dig a snug den under the shelf, with the workbench open and materials in the bag. */
function buildDen(game) {
  const { world } = game;
  const run = game.run;
  const px = world.state.spawnX;
  const ground = world.state.surface[px];
  clear(world, px - 7, px + 7, ground, ground + 4);
  for (let x = px - 7; x <= px + 7; x += 1) world.set(x, ground + 5, BRICK);
  // A crystal seam left in the den wall, and a lantern by the bench.
  world.set(px + 6, ground + 2, CRYSTAL);
  world.set(px + 6, ground + 3, CRYSTAL);
  light(game, px - 5, ground + 2);
  standOn(game, px, ground + 5);
  game.player.body.facing = 1;
  Object.assign(run.inventory, { timber: 6, shale: 11, plank: 9, stick: 4, ember: 3, lantern: 2, loam: 15, sand: 4 });
  run.mode = MODE_PLAY;
  run.crafting = true;
  run.clock = 34;
  run.slot = 2;
  run.message = 'Craft a pick before the stone gets stubborn.';
  run.messageTime = 8;
  run.mined = 18;
  run.placed = 12;
  run.nights = 1;
  run.hp = 86;
  game.follow(1);
}

/** Stand at the Sunforge as the last sunstone goes in. */
function relight(game) {
  const { world } = game;
  const run = game.run;
  const px = world.state.forgeX + 3;
  const ground = world.state.surface[px];
  clear(world, px - 5, px + 4, ground - 6, ground - 1);
  for (let x = px - 4; x <= px + 2; x += 1) world.set(x, ground - 1, BRICK);
  light(game, px - 4, ground - 2);
  light(game, px + 2, ground - 2);
  standOn(game, px - 1, ground - 1);
  game.player.body.facing = 1;
  run.mode = MODE_WON;
  run.delivered = SUNSTONES;
  run.clock = 3;
  run.nights = 2;
  run.hp = 44;
  run.mined = 61;
  run.placed = 38;
  run.kills = 6;
  run.best = 0;
  run.message = 'The Sunforge roars back to life.';
  run.messageTime = 10;
  game.spawnParticles(world.state.forgeX + 1, world.state.forgeY, '#ffd36e', 26, 4, 1.4);
  game.follow(1);
}

/**
 * Set `game` to the named scene. Returns the best time the screen shows (0 for none), so the title
 * screen takes the same path a real player's does.
 */
export function stageShot(name, game) {
  game.reset();
  const run = game.run;
  if (name === 'title') {
    run.mode = MODE_TITLE;
    run.clock = DAY - 12;
    game.follow(1);
    return 0;
  }
  if (name === 'craft') {
    buildDen(game);
    return 0;
  }
  if (name === 'win') {
    relight(game);
    return 0;
  }
  buildTower(game);
  return 0;
}
