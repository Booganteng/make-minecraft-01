// Animals and monsters. Every creature is a small physics body that reuses the player's tile
// collision. Animals wander and flee; monsters hunt at night and in the dark, with four distinct
// behaviours: zombies walk you down, skeletons shoot arrows, slimes hop, spiders sprint and leap.
import {
  CREATURES, LAVA, PLAYER, WATER, WORLD,
} from './config.js';
import { createRandom } from './random.js';
import { moveX, moveY } from './player.js';

const rand = createRandom(0xb10c4b0b);

export function createEntity(type, x, y) {
  const def = CREATURES[type];
  return {
    type,
    def,
    x,
    y,
    w: def.w,
    h: def.h,
    vx: 0,
    vy: 0,
    hp: def.hp,
    maxHp: def.hp,
    facing: rand.chance(0.5) ? 1 : -1,
    onGround: false,
    hurt: 0,
    attackCd: 0,
    actionCd: rand.range(0.6, 2.4),
    wander: rand.range(0, 2),
    hop: 0,
    anim: rand.range(0, 10),
    dead: false,
    panic: 0,
  };
}

function solidAt(world, x, y) {
  return world.solid(Math.floor(x), Math.floor(y));
}

function feetIn(world, e, id) {
  return world.get(Math.floor(e.x + e.w / 2), Math.floor(e.y + e.h - 0.1)) === id;
}

function lineOfSight(world, x0, y0, x1, y1) {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    if (world.solid(Math.floor(x0 + (x1 - x0) * t), Math.floor(y0 + (y1 - y0) * t))) return false;
  }
  return true;
}

function hurtEntity(game, e, amount, knockX = 0) {
  e.hp -= amount;
  e.hurt = 0.28;
  e.panic = 4;
  e.vx += knockX;
  game.spawnParticles(e.x + e.w / 2, e.y + e.h / 2, e.def.hostile ? '#d95757' : '#e8c07a', 4, 2, 0.5);
  if (e.hp <= 0 && !e.dead) {
    e.dead = true;
    game.onEntityDead(e);
  }
}

export function updateEntities(game, dt) {
  const { world, player } = game;
  const px = player.x + player.w / 2;
  const py = player.y + player.h / 2;
  for (const e of game.entities) {
    if (e.dead) continue;
    e.hurt = Math.max(0, e.hurt - dt);
    e.attackCd = Math.max(0, e.attackCd - dt);
    e.actionCd -= dt;
    e.anim += dt;
    e.panic = Math.max(0, e.panic - dt);

    const ex = e.x + e.w / 2;
    const ey = e.y + e.h / 2;
    const dx = px - ex;
    const dy = py - ey;
    const dist = Math.hypot(dx, dy);
    const sight = dist < 30 ? lineOfSight(world, ex, ey - 0.3, px, py, 0) : true;
    const water = feetIn(world, e, WATER);
    const lava = feetIn(world, e, LAVA);
    if (lava) e.hp -= dt * 8;

    let move = 0;
    if (e.def.hostile) {
      const aggro = dist < 22 || e.panic > 0;
      if (aggro) {
        e.facing = dx >= 0 ? 1 : -1;
        if (e.type === 'skeleton' && dist < 13) {
          // Hold range and loose an arrow.
          if (dist < 5) move = -Math.sign(dx);
          if (e.actionCd <= 0 && Math.abs(dy) < 6 && sight) {
            e.actionCd = 2.4;
            const len = Math.max(0.001, Math.hypot(dx, dy));
            game.arrows.push({
              x: ex, y: ey - 0.2,
              vx: (dx / len) * 15, vy: (dy / len) * 15,
              life: 3.2, from: 'skeleton',
            });
            game.sound('shoot');
          }
        } else if (e.type === 'slime' && e.onGround && e.actionCd <= 0) {
          e.vy = -9.4;
          e.vx = Math.sign(dx) * 4.4;
          e.actionCd = 1.1;
          e.hop = 1;
        } else if (e.type === 'spider' && e.onGround && Math.abs(dx) < 7) {
          move = Math.sign(dx) * 1.25;
          if (e.actionCd <= 0) {
            e.vy = -8.6;
            e.actionCd = 1.6;
          }
        } else {
          move = Math.sign(dx) * (dist < 0.7 ? 0 : 1);
        }
        // A melee bite when close and in the open.
        if (dist < 1.5 && Math.abs(dy) < 1.8 && e.attackCd <= 0 && sight) {
          e.attackCd = e.def.attackEvery;
          game.hurtPlayer(e.def.damage, `${e.def.name}!`, Math.sign(px - ex) * 7);
        }
        // Sunlight burns the walking dead.
        if ((e.type === 'zombie' || e.type === 'skeleton') && game.isDaylight()) {
          const sky = world.get(Math.floor(ex), Math.floor(e.y - 1));
          if (sky === 0 && e.y < WORLD.sea + 10) {
            e.hp -= dt * 6;
            if (rand.chance(dt * 6)) game.spawnParticles(ex, e.y, '#ffb26b', 1, 1, 0.4);
            if (e.hp <= 0 && !e.dead) { e.dead = true; game.onEntityDead(e); }
          }
        }
      } else {
        // Idle shuffle in the dark.
        if (e.actionCd <= 0) {
          e.actionCd = rand.range(1.4, 3.4);
          e.wander = rand.range(-1, 1);
        }
        move = Math.abs(e.wander) > 0.3 ? Math.sign(e.wander) * 0.35 : 0;
      }
      if (dist > 38) e.dead = true;
    } else {
      // Animals: wander, and run from a fight.
      if (e.panic > 0) {
        e.facing = dx >= 0 ? -1 : 1;
        move = e.facing * 1.35;
      } else if (e.actionCd <= 0) {
        e.actionCd = rand.range(1.2, 3.6);
        e.wander = rand.chance(0.55) ? rand.range(-1, 1) : 0;
        e.facing = e.wander >= 0 ? 1 : -1;
      } else {
        move = Math.abs(e.wander) > 0.35 ? Math.sign(e.wander) * 0.45 : 0;
      }
      if (dist > 46) e.dead = true;
    }

    const speed = e.def.speed * (water ? 0.5 : 1);
    if (e.type !== 'slime' || e.onGround || water) {
      const target = move * speed;
      e.vx += (target - e.vx) * Math.min(1, dt * (e.onGround ? 12 : 3));
    }
    e.vy += (water ? 8 : 30) * dt;
    if (water && e.vy > 3) e.vy = 3;
    if (e.vy > 22) e.vy = 22;

    // Hop over a one-tile ledge instead of grinding against it.
    if (move !== 0 && e.onGround) {
      const aheadX = Math.floor(ex + Math.sign(move) * (e.w / 2 + 0.35));
      const footY = Math.floor(e.y + e.h - 0.05);
      if (world.solid(aheadX, footY) && !world.solid(aheadX, footY - 2)) e.vy = -8.6;
    }

    moveX(e, world, e.vx * dt);
    const landed = moveY(e, world, e.vy * dt);
    e.onGround = landed;
    if (landed) {
      e.hop *= 0.2;
      if (e.type === 'slime' && Math.abs(e.vy) > 4) game.sound('squish');
    }

    if (water && e.type !== 'skeleton') e.vy = Math.min(e.vy, -1.2);
  }
  game.entities = game.entities.filter((e) => !e.dead);

  // Arrows: simple fast projectiles, stopped by stone and by the player.
  for (const a of game.arrows) {
    a.life -= dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.vy += 4 * dt;
    const tx = Math.floor(a.x);
    const ty = Math.floor(a.y);
    if (world.solid(tx, ty)) a.life = 0;
    const hitPlayer = a.x > player.x && a.x < player.x + player.w && a.y > player.y && a.y < player.y + player.h;
    if (hitPlayer) {
      game.hurtPlayer(9, 'Arrow!', Math.sign(a.vx) * 5);
      a.life = 0;
    }
    if (rand.chance(0.6)) game.spawnParticles(a.x, a.y, '#cbbfa4', 1, 0.5, 0.25);
  }
  game.arrows = game.arrows.filter((a) => a.life > 0);
}

export function playerAttack(game) {
  const { player } = game;
  const sword = game.sword;
  const power = 7 + (sword ? sword.damage : 0);
  const px = player.x + player.w / 2;
  const py = player.y + player.h / 2;
  let target = null;
  let bestScore = Infinity;
  for (const e of game.entities) {
    const ex = e.x + e.w / 2;
    const ey = e.y + e.h / 2;
    const dist = Math.hypot(ex - px, ey - py);
    if (dist > PLAYER.attackRange + 0.5) continue;
    if (e.def.hostile) {
      const score = dist - (Math.sign(ex - px) === player.facing ? 0.8 : 0);
      if (score < bestScore) { bestScore = score; target = e; }
    }
  }
  if (!target) {
    // Also let a swing hit a passive animal that is right in front.
    for (const e of game.entities) {
      const ex = e.x + e.w / 2;
      const ey = e.y + e.h / 2;
      const dist = Math.hypot(ex - px, ey - py);
      if (dist < PLAYER.attackRange - 0.4 && Math.sign(ex - px) === player.facing) {
        const score = dist;
        if (score < bestScore) { bestScore = score; target = e; }
      }
    }
  }
  if (!target) {
    game.spawnParticles(px + player.facing * 1.2, py, '#dfe9f5', 3, 1.5, 0.25);
    return false;
  }
  hurtEntity(game, target, power, Math.sign(target.x - player.x) * 7);
  game.sound(target.def.hostile ? 'hit' : 'hitflesh');
  game.spawnParticles(target.x + target.w / 2, target.y + target.h / 2, '#f4efe0', 5, 2, 0.3);
  return true;
}

export function spawnAnimal(game) {
  const world = game.world;
  const px = game.player.x;
  const tries = 24;
  for (let i = 0; i < tries; i += 1) {
    const x = Math.round(px + rand.range(-30, 30));
    if (x < 4 || x > world.width - 4) continue;
    const y = world.surfaceAt(x);
    if (y >= world.sea) continue;
    if (world.solid(x, y - 1) || world.solid(x, y - 2)) continue;
    const type = rand.pick(['cow', 'pig', 'chicken', 'sheep']);
    const e = createEntity(type, x + 0.5 - CREATURES[type].w / 2, y - CREATURES[type].h - 0.01);
    game.entities.push(e);
    return e;
  }
  return null;
}

export function spawnMonster(game) {
  const world = game.world;
  const player = game.player;
  const px = player.x;
  const py = player.y;
  const underground = py > world.surfaceAt(px) + 6;
  if (game.entities.filter((e) => e.def.hostile).length >= game.maxHostiles) return null;
  for (let i = 0; i < 30; i += 1) {
    const dx = rand.range(-26, 26);
    const x = Math.round(px + dx);
    if (x < 4 || x > world.width - 4) continue;
    let y;
    if (underground) {
      y = Math.round(py + rand.range(-14, 10));
    } else {
      y = world.surfaceAt(x) - 2;
    }
    if (y < 4 || y > world.height - 8) continue;
    // Need headroom and a floor.
    if (world.solid(x, y) || world.solid(x, y - 1)) continue;
    if (!world.solid(x, y + 1)) continue;
    if (Math.abs(dx) < 9) continue;
    const type = underground
      ? rand.pick(['zombie', 'skeleton', 'spider', 'slime'])
      : rand.pick(['zombie', 'zombie', 'skeleton', 'spider']);
    const def = CREATURES[type];
    const e = createEntity(type, x + 0.5 - def.w / 2, y + 1 - def.h - 0.01);
    game.entities.push(e);
    return e;
  }
  return null;
}
