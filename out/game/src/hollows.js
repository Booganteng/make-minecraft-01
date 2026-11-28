// The hollows: the night's walkers, shadows with two pale eyes. They climb out of the dark toward
// the keeper, batter at walls, and shrink back from any lantern's light. This file is their bodies
// and their small cunning; the game decides when night falls and what a bite costs.
import { HOLLOW, PLAYER } from './config.js';

export function createHollows(world, random) {
  const list = [];

  function make(x, groundY) {
    const y = groundY - HOLLOW.height - 0.002;
    return {
      x: x + 0.5 - HOLLOW.width / 2,
      y,
      vx: 0,
      vy: 0,
      hp: HOLLOW.hp,
      onGround: false,
      facing: -1,
      hurt: 0,
      cooldown: 0.6 + random() * 0.8,
      wobble: random() * Math.PI * 2,
      dead: false,
    };
  }

  function clear() {
    list.length = 0;
  }

  /** Place one standing on the solid row `feetY` at column x (surface by default), if there is room. */
  function spawnAt(x, feetY = null) {
    const cx = Math.max(2, Math.min(world.width - 3, Math.round(x)));
    const ground = feetY === null ? world.groundAt(cx) : feetY;
    const body = make(cx, ground);
    for (let lift = 0; lift < 3 && blocked(body, body.x, body.y); lift += 1) body.y -= 1;
    if (blocked(body, body.x, body.y)) return null;
    list.push(body);
    return body;
  }

  function blocked(h, x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + HOLLOW.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + HOLLOW.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    return false;
  }

  /** Advance every hollow against the keeper. `lightAt(x, y)` returns 0 or more. */
  function update(dt, ctx) {
    const keeper = ctx.player.body;
    const keeperX = keeper.x + PLAYER.width / 2;
    const keeperY = keeper.y + PLAYER.height / 2;
    for (const h of list) {
      h.hurt = Math.max(0, h.hurt - dt);
      h.cooldown = Math.max(0, h.cooldown - dt);
      h.wobble += dt * 6;
      const cx = h.x + HOLLOW.width / 2;
      const cy = h.y + HOLLOW.height / 2;
      const dx = keeperX - cx;
      const dy = keeperY - cy;
      const dist = Math.hypot(dx, dy);
      const lit = ctx.lightAt(cx, cy);
      let move = 0;
      if (lit > 0.05) {
        // A lantern burns it: back away, and it cannot bite while in the light.
        move = dx > 0 ? -1 : 1;
        h.hp -= HOLLOW.lightDamage * dt * Math.min(1, lit);
        if (h.hp <= 0) h.dead = true;
      } else if (!ctx.isNight) {
        h.hp -= 40 * dt;
        if (h.hp <= 0) h.dead = true;
      } else if (dist < HOLLOW.reach) {
        move = Math.abs(dx) > 0.6 ? Math.sign(dx) : 0;
      }
      // Keep a little room between walkers so a pack doesn't merge into one dark blob.
      let shove = 0;
      for (const other of list) {
        if (other === h) continue;
        if (Math.abs(other.x - h.x) < 0.62 && Math.abs(other.y - h.y) < 0.9) shove += h.x <= other.x ? -1 : 1;
      }
      h.vx = move * HOLLOW.speed + Math.sign(shove) * 0.9;
      if (move !== 0) h.facing = move > 0 ? 1 : -1;
      if (h.onGround && move !== 0) {
        const aheadX = Math.floor(h.x + HOLLOW.width / 2 + move * 0.6);
        const footY = Math.floor(h.y + HOLLOW.height - 0.15);
        if (world.solid(aheadX, footY) || (dy < -1.2 && world.solid(aheadX, Math.floor(h.y)))) h.vy = -10.5;
        // A drop ahead needs no special case: gravity walks them off the edge.
      }
      h.vy = Math.min(h.vy + 30 * dt, 28);
      const nx = h.x + h.vx * dt;
      if (!blocked(h, nx, h.y)) h.x = nx;
      const ny = h.y + h.vy * dt;
      h.onGround = false;
      if (!blocked(h, h.x, ny)) h.y = ny;
      else {
        if (h.vy > 0) {
          h.y = Math.floor(ny + HOLLOW.height) - HOLLOW.height - 0.001;
          h.onGround = true;
        } else h.y = Math.ceil(ny) + 0.001;
        h.vy = 0;
      }
      if (dist < 1.15 && Math.abs(dy) < 1.5 && h.cooldown <= 0 && lit <= 0.05) {
        // Never bite through a wall: the cell midway between the two bodies must be clear.
        const midX = Math.floor((cx + keeperX) / 2);
        const midY = Math.floor((cy + keeperY) / 2);
        if (!world.solid(midX, midY)) {
          h.cooldown = HOLLOW.attackEvery;
          ctx.bite(HOLLOW.damage, h);
        }
      }
    }
    for (let i = list.length - 1; i >= 0; i -= 1) {
      if (list[i].dead || list[i].y > world.height) list.splice(i, 1);
    }
  }

  /** A blow from the keeper's blade; true when it dies. */
  function hit(h, damage) {
    h.hp -= damage;
    h.hurt = 0.16;
    if (h.hp <= 0) {
      h.dead = true;
      return true;
    }
    h.vy = Math.min(h.vy, 0) - 4;
    h.x += h.facing > 0 ? -0.35 : 0.35;
    return false;
  }

  return { list, clear, spawnAt, update, hit };
}
