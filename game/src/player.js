// The builder: a small AABB that walks, jumps, swims and falls through a tile world. Movement is
// resolved one axis at a time so a corner never traps the body. Health, hunger and the tools the
// builder is carrying live here; the game loop passes in this frame's controls.
import { ITEMS, LAVA, PLAYER, WATER } from './config.js';

export function createPlayer(world) {
  const spawnX = world.spawnX;
  const ground = world.surfaceAt(spawnX);
  return {
    x: spawnX + 0.5 - PLAYER.width / 2,
    y: ground - PLAYER.height - 0.01,
    w: PLAYER.width,
    h: PLAYER.height,
    vx: 0,
    vy: 0,
    onGround: false,
    facing: 1,
    health: PLAYER.maxHp,
    hunger: PLAYER.maxHunger,
    hurtTimer: 0,
    invuln: 0,
    attackTimer: 0,
    swing: 0,
    walkTime: 0,
    mine: null,
    mineFlash: 0,
    drown: 0,
    lastY: ground,
    airStart: ground,
    inWater: false,
    inLava: false,
    dead: false,
  };
}

export function bestTool(inventory, kind) {
  let best = null;
  for (const [key, n] of inventory.entries()) {
    if (n <= 0) continue;
    const item = ITEMS[key];
    if (!item || item.kind !== 'tool' || item.tool !== kind) continue;
    if (!best || item.tier > best.tier || (item.tier === best.tier && item.power > best.power)) best = item;
  }
  return best;
}

export function bestSword(inventory) {
  let best = null;
  for (const [key, n] of inventory.entries()) {
    if (n <= 0) continue;
    const item = ITEMS[key];
    if (!item || item.kind !== 'weapon') continue;
    if (!best || item.damage > best.damage) best = item;
  }
  return best;
}

export function bestArmor(inventory) {
  let best = null;
  for (const [key, n] of inventory.entries()) {
    if (n <= 0) continue;
    const item = ITEMS[key];
    if (!item || item.kind !== 'armor') continue;
    if (!best || item.defense > best.defense) best = item;
  }
  return best;
}

function tileSolid(world, x, y) {
  return world.solid(x, y);
}

export function moveX(body, world, dx) {
  if (dx === 0) return;
  body.x += dx;
  const top = Math.floor(body.y + 0.02);
  const bottom = Math.floor(body.y + body.h - 0.02);
  if (dx > 0) {
    const tx = Math.floor(body.x + body.w);
    for (let y = top; y <= bottom; y += 1) {
      if (tileSolid(world, tx, y)) {
        body.x = tx - body.w - 0.0001;
        body.vx = 0;
        return;
      }
    }
  } else {
    const tx = Math.floor(body.x);
    for (let y = top; y <= bottom; y += 1) {
      if (tileSolid(world, tx, y)) {
        body.x = tx + 1.0001;
        body.vx = 0;
        return;
      }
    }
  }
}

export function moveY(body, world, dy) {
  if (dy === 0) return false;
  body.y += dy;
  const left = Math.floor(body.x + 0.02);
  const right = Math.floor(body.x + body.w - 0.02);
  if (dy > 0) {
    const ty = Math.floor(body.y + body.h);
    for (let x = left; x <= right; x += 1) {
      if (tileSolid(world, x, ty)) {
        body.y = ty - body.h - 0.0001;
        body.vy = 0;
        return true;
      }
    }
  } else {
    const ty = Math.floor(body.y);
    for (let x = left; x <= right; x += 1) {
      if (tileSolid(world, x, ty)) {
        body.y = ty + 1.0001;
        body.vy = 0;
        return false;
      }
    }
  }
  return false;
}

export function tileAtPlayer(body, world, dy = 0) {
  const x = Math.floor(body.x + body.w / 2);
  const y = Math.floor(body.y + body.h / 2 + dy);
  return world.get(x, y);
}

export function updatePlayer(game, dt, controls) {
  const { world, player } = game;
  const move = controls.move;
  const inWaterNow = world.liquid(Math.floor(player.x + player.w / 2), Math.floor(player.y + player.h * 0.7));
  const waterNow = world.get(Math.floor(player.x + player.w / 2), Math.floor(player.y + player.h * 0.7)) === WATER;
  const lavaNow = world.get(Math.floor(player.x + player.w / 2), Math.floor(player.y + player.h * 0.7)) === LAVA;
  player.inWater = waterNow;
  player.inLava = lavaNow;

  const speed = PLAYER.speed * (waterNow ? 0.62 : 1);
  if (Math.abs(move) > 0.06) player.facing = move > 0 ? 1 : -1;
  player.vx += (move * speed - player.vx) * Math.min(1, dt * 22);

  if (controls.jump) {
    if (player.onGround) {
      player.vy = -PLAYER.jump;
      player.onGround = false;
      game.sound('jump');
    } else if (waterNow) {
      player.vy = Math.max(player.vy - 30 * dt, -5.4);
      game.sound('swim');
    }
  }

  const gravity = waterNow ? 12 : PLAYER.gravity;
  player.vy += gravity * dt;
  const maxFall = waterNow ? 4.2 : 24;
  if (player.vy > maxFall) player.vy = maxFall;

  if (player.onGround) player.airStart = player.y;
  if (player.vy < 0) player.airStart = Math.min(player.airStart, player.y);
  moveX(player, world, player.vx * dt);
  const landed = moveY(player, world, player.vy * dt);
  if (landed) {
    // Only a drop longer than a jump hurts; the jump itself is free.
    const fall = player.y - player.airStart;
    if (fall > 3.6) {
      const hurt = Math.round((fall - 3.6) * 8.4);
      if (hurt > 0) game.hurtPlayer(hurt, 'The fall bites.');
    }
    player.onGround = true;
    player.airStart = player.y;
  } else {
    player.onGround = false;
  }

  player.walkTime += Math.abs(player.vx) * dt * 1.6;
  player.attackTimer = Math.max(0, player.attackTimer - dt);
  player.swing = Math.max(0, player.swing - dt);
  player.invuln = Math.max(0, player.invuln - dt);
  player.hurtTimer = Math.max(0, player.hurtTimer - dt);
  player.mineFlash = Math.max(0, player.mineFlash - dt * 3);

  if (lavaNow) game.hurtPlayer(26 * dt, 'Lava!');
  else if (waterNow) player.drown += dt;
  else player.drown = 0;
  if (player.drown > 12 && Math.floor(player.drown * 2) % 2 === 0) game.hurtPlayer(3 * dt, 'Out of air.');

  // Hunger falls slowly; a full belly heals, an empty one starves.
  player.hunger = Math.max(0, player.hunger - dt * 0.24);
  if (player.hunger > 55 && player.health < PLAYER.maxHp && player.hurtTimer <= 0) {
    game.healPlayer(dt * 1.4);
  }
  if (player.hunger <= 0) game.hurtPlayer(1.6 * dt, 'Starving.');

  if (player.health <= 0 && !player.dead) {
    player.dead = true;
    game.onDeath();
  }

  // A guard rail: if something ever shoves the body inside rock, lift it out.
  if (world.solid(Math.floor(player.x + player.w / 2), Math.floor(player.y + 0.3))) {
    for (let i = 1; i < 5; i += 1) {
      if (!world.solid(Math.floor(player.x + player.w / 2), Math.floor(player.y) - i)) {
        player.y -= i;
        player.vy = 0;
        break;
      }
    }
  }
  if (inWaterNow) player.airStart = player.y;
}

export function respawn(player, world) {
  player.x = world.spawnX + 0.5 - PLAYER.width / 2;
  player.y = world.surfaceAt(world.spawnX) - PLAYER.height - 0.01;
  player.vx = 0;
  player.vy = 0;
  player.health = PLAYER.maxHp;
  player.hunger = PLAYER.maxHunger;
  player.dead = false;
  player.mine = null;
  player.hurtTimer = 1.2;
}
