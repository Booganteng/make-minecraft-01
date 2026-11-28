// The lantern-keeper's body: a box that walks, jumps and falls through the cutaway grid, stopped by
// solid cells on each axis in turn. It also answers which cell the cursor reaches and whether a hard
// landing this step should hurt.
import { PLAYER } from './config.js';

export function createPlayer(world) {
  const body = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1 };
  const state = { fallPeak: 0, impact: 0, stepUp: 0 };

  function spawn(x) {
    const top = world.groundAt(x);
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = top - PLAYER.height - 0.001;
    body.vx = 0;
    body.vy = 0;
    body.onGround = true;
    body.facing = 1;
    state.fallPeak = 0;
    state.impact = 0;
    // If a block sits where the body starts, climb out of it.
    for (let i = 0; i < 6 && blocked(body.x, body.y); i += 1) body.y -= 1;
  }

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    return false;
  }

  function push(vx, vy) {
    body.vx = vx;
    body.vy = vy;
  }

  /** Advance one step; returns true when the keeper is standing on solid ground. */
  function update(dt, move, jump) {
    body.vx = move * PLAYER.speed;
    if (move !== 0) body.facing = move;
    if (jump && body.onGround && body.vy >= 0) body.vy = -PLAYER.jump;
    body.vy = Math.min(body.vy + PLAYER.gravity * dt, 32);

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else if (body.onGround && !blocked(nx, body.y - 1)) {
      // A one-tile ledge is walked up rather than stopped dead. Asking whether the raised body
      // fits at the new x keeps this symmetric for both walking directions.
      body.x = nx;
      body.y -= 1;
      state.stepUp = 1;
    } else body.vx = 0;

    const ny = body.y + body.vy * dt;
    const wasGround = body.onGround;
    body.onGround = false;
    if (!blocked(body.x, ny)) body.y = ny;
    else {
      if (body.vy > 0) {
        body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
        body.onGround = true;
      } else body.y = Math.ceil(ny) + 0.001;
      body.vy = 0;
    }

    state.impact = 0;
    if (!wasGround && body.onGround && state.fallPeak > 17) state.impact = state.fallPeak;
    state.fallPeak = body.onGround ? 0 : Math.max(state.fallPeak, body.vy);
    // Step out of any cell the body ended up embedded in (a tight landing or a placed block).
    for (let i = 0; i < 6 && blocked(body.x, body.y); i += 1) body.y -= 0.25;
    return body.onGround;
  }

  /** Whether a cell is within reach of the keeper's middle. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a cell overlaps the keeper's box, so no block is placed inside them. */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  /** The cell in the world under a screen point. */
  return {
    body,
    state,
    spawn,
    blocked,
    update,
    push,
    reaches,
    overlaps,
    centerX: () => body.x + PLAYER.width / 2,
    centerY: () => body.y + PLAYER.height / 2,
    feetY: () => body.y + PLAYER.height,
  };
}
