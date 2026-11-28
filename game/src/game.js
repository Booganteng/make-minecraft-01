// The rules of a run: one generated cutaway world, the keeper, the bag and the workbench, the clock,
// the hollows that come with the dark, and how a run ends. One step advances time, the keeper, the
// creatures, mining, building and the Sunforge; nothing here draws.
import {
  BLOCKS, FORGE, HOTBAR, LANTERN, MAX_PARTICLES, PLAYER, RECIPES, SUNSTONES, TILE, VIEW,
} from './config.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createHollows } from './hollows.js';
import { cycleInfo } from './daynight.js';
import { chance } from './random.js';
import { BLOCK_BY_KEY, addTo, canCraft, countOf, craft, createInventory, itemName, takeFrom } from './crafting.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

const START_CLOCK = 9;

export function createGame(random) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const hollows = createHollows(world, random);
  const camera = { x: 0, y: 0 };
  const rid = (() => {
    let n = 1;
    return () => {
      n += 1;
      return n;
    };
  })();

  const run = {
    mode: MODE_TITLE,
    clock: START_CLOCK,
    hp: PLAYER.maxHp,
    slot: 2,
    inventory: createInventory({ loam: 14, plank: 6, lantern: 1, sand: 3 }),
    delivered: 0,
    mined: 0,
    placed: 0,
    kills: 0,
    nights: 0,
    best: 0,
    message: '',
    messageTime: 0,
    hurt: 0,
    invuln: 0,
    crafting: false,
    attackCooldown: 0,
    placeCooldown: 0,
    spawnClock: 0,
    nightSeen: false,
    particles: [],
    sounds: [],
    aim: { x: -1, y: -1, progress: 0 },
    forgeHint: false,
  };

  const aim = run.aim;
  const lanterns = [];

  function note(text) {
    run.message = text;
    run.messageTime = 4.2;
  }

  function sound(name, extra) {
    run.sounds.push({ name, ...extra });
  }

  function reset() {
    world.generate();
    hollows.clear();
    lanterns.length = 0;
    world.forgeBlocks.forEach(([x, y]) => lanterns.push({ x, y, r: BLOCKS[FORGE].light, kind: 'forge' }));
    player.spawn(world.state.spawnX);
    Object.assign(run, {
      mode: MODE_TITLE,
      clock: START_CLOCK,
      hp: PLAYER.maxHp,
      slot: 2,
      inventory: createInventory({ loam: 14, plank: 6, lantern: 1, sand: 3 }),
      delivered: 0,
      mined: 0,
      placed: 0,
      kills: 0,
      nights: 0,
      message: '',
      messageTime: 0,
      hurt: 0,
      invuln: 0,
      crafting: false,
      attackCooldown: 0,
      placeCooldown: 0,
      spawnClock: 0,
      nightSeen: false,
      particles: [],
      sounds: [],
      aim: { x: -1, y: -1, progress: 0 },
      forgeHint: false,
    });
    follow(1);
  }

  function follow(rate) {
    const b = player.body;
    const tx = (b.x + PLAYER.width / 2) * TILE - VIEW.width / 2;
    const ty = (b.y + PLAYER.height / 2) * TILE - VIEW.height / 2;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  /** Light falling on the middle of a cell, 0 to 1 or a little more. */
  function lightAt(px, py) {
    let strongest = 0;
    for (const lamp of lanterns) {
      const d = Math.hypot(lamp.x + 0.5 - px, lamp.y + 0.5 - py);
      if (d < lamp.r) strongest = Math.max(strongest, 1 - d / lamp.r);
    }
    return strongest;
  }

  function addLight(x, y, r, kind) {
    lanterns.push({ x, y, r, kind: kind ?? 'lantern' });
  }

  function removeLight(x, y) {
    for (let i = lanterns.length - 1; i >= 0; i -= 1) {
      const lamp = lanterns[i];
      if (lamp.kind !== 'forge' && lamp.x === x && lamp.y === y) lanterns.splice(i, 1);
    }
  }

  function spawnParticles(x, y, color, n, spread, life) {
    const room = MAX_PARTICLES - run.particles.length;
    for (let i = 0; i < Math.min(n, room); i += 1) {
      const angle = Math.random() * Math.PI * 2;
      run.particles.push({
        id: rid(),
        x, y,
        vx: Math.cos(angle) * spread * (0.4 + Math.random()),
        vy: Math.sin(angle) * spread * (0.4 + Math.random()) - 1.5,
        life: life * (0.6 + Math.random() * 0.6),
        max: life,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  function updateParticles(dt) {
    for (let i = run.particles.length - 1; i >= 0; i -= 1) {
      const p = run.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        run.particles.splice(i, 1);
        continue;
      }
      p.vy += 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  /** The hollow under a screen point within reach, if any. */
  function hollowAt(px, py) {
    const wx = (px + camera.x) / TILE;
    const wy = (py + camera.y) / TILE;
    for (const h of hollows.list) {
      if (wx >= h.x - 0.15 && wx <= h.x + 0.95 && wy >= h.y - 0.15 && wy <= h.y + 1.6) {
        if (player.reaches(Math.floor(h.x), Math.floor(h.y))) return h;
      }
    }
    return null;
  }

  function attackHollow(h) {
    if (run.attackCooldown > 0) return;
    run.attackCooldown = PLAYER.attackCooldown;
    const damage = PLAYER.attack + (countOf(run.inventory, 'blade') > 0 ? 13 : 0);
    const died = hollows.hit(h, damage);
    spawnParticles(h.x + 0.4, h.y + 0.6, died ? '#6a5acd' : '#c9b8ff', died ? 14 : 5, 3, 0.5);
    sound(died ? 'hollowDie' : 'hit');
    if (died) {
      run.kills += 1;
      note('A hollow breaks apart.');
    }
  }

  function mineCell(cx, cy, dt) {
    const id = world.get(cx, cy);
    const block = BLOCKS[id];
    if (!block.solid || block.hardness === Infinity) {
      aim.progress = 0;
      return;
    }
    if (aim.x !== cx || aim.y !== cy) {
      aim.x = cx;
      aim.y = cy;
      aim.progress = 0;
    }
    if (block.tool === 'pick' && countOf(run.inventory, 'pick') === 0) {
      if (run.messageTime <= 0.2) note('Too hard for bare hands. Craft a Stone Pick (press E).');
      aim.progress = 0;
      return;
    }
    const power = countOf(run.inventory, 'pick') > 0 ? 2.7 : 1;
    aim.progress += (dt * power) / block.hardness;
    if (aim.progress >= 1) {
      const drop = world.mine(cx, cy);
      aim.progress = 0;
      if (drop) {
        addTo(run.inventory, drop, 1);
        run.mined += 1;
        sound(block.kind === 'crystal' ? 'sunstone' : block.kind === 'ember' ? 'ember' : 'dig');
        if (drop === 'sunstone') note(`A sunstone! ${countOf(run.inventory, 'sunstone')} of ${SUNSTONES} carried.`);
        else if (run.messageTime > 0 && run.message.startsWith('Too hard')) note('');
        spawnParticles(cx + 0.5, cy + 0.5, block.kind === 'crystal' ? '#bfeaff' : block.color, 8, 3, 0.55);
      }
      if (id === LANTERN) removeLight(cx, cy);
    }
  }

  function placeAt(cx, cy) {
    if (run.placeCooldown > 0) return;
    const key = HOTBAR[run.slot];
    if (!key || countOf(run.inventory, key) <= 0) {
      note(`No ${itemName(key)} to place.`);
      return;
    }
    if (!player.reaches(cx, cy) || player.overlaps(cx, cy)) return;
    if (!world.supported(cx, cy)) {
      note('That block would float. Build from something solid.');
      return;
    }
    const id = BLOCK_BY_KEY[key];
    if (!world.place(cx, cy, id)) return;
    takeFrom(run.inventory, key, 1);
    run.placed += 1;
    run.placeCooldown = 0.16;
    sound('place');
    spawnParticles(cx + 0.5, cy + 0.5, BLOCKS[id].top ?? '#ffffff', 4, 1.6, 0.35);
    if (id === LANTERN) {
      addLight(cx, cy, BLOCKS[id].light, 'lantern');
      note('A lantern burns. The dark keeps its distance.');
    }
    if (countOf(run.inventory, key) === 0 && key === HOTBAR[run.slot]) {
      for (let i = 0; i < HOTBAR.length; i += 1) {
        if (countOf(run.inventory, HOTBAR[i]) > 0) {
          run.slot = i;
          break;
        }
      }
    }
  }

  function nearForge() {
    return world.forgeBlocks.some(([x, y]) => Math.abs(x + 0.5 - player.centerX()) < 3.6 && Math.abs(y + 0.5 - player.centerY()) < 3.2);
  }

  function useForge() {
    if (!nearForge()) {
      note('Nothing to use here.');
      return;
    }
    const carried = countOf(run.inventory, 'sunstone');
    if (run.delivered >= SUNSTONES) {
      note('The Sunforge already burns.');
      return;
    }
    if (carried <= 0) {
      note(`The Sunforge is cold. It needs ${SUNSTONES - run.delivered} more sunstone${SUNSTONES - run.delivered === 1 ? '' : 's'}, deep below.`);
      return;
    }
    const given = Math.min(carried, SUNSTONES - run.delivered);
    takeFrom(run.inventory, 'sunstone', given);
    run.delivered += given;
    sound('forge');
    spawnParticles(world.state.forgeX + 1, world.state.forgeY, '#ffd36e', 22, 4, 0.9);
    if (run.delivered >= SUNSTONES) {
      run.mode = MODE_WON;
      note('The Sunforge roars back to life.');
      sound('win');
    } else {
      note(`Sunstone set: ${run.delivered} of ${SUNSTONES}. Keep going.`);
    }
  }

  function damagePlayer(amount, sourceX) {
    if (run.invuln > 0 || run.mode !== MODE_PLAY) return;
    run.hp = Math.max(0, run.hp - Math.max(1, Math.round(amount)));
    run.invuln = 0.75;
    run.hurt = 0.5;
    sound('hurt');
    const away = player.centerX() < sourceX ? -1 : 1;
    player.push(away * 5, -5);
    spawnParticles(player.centerX(), player.centerY(), '#e05c5c', 8, 3, 0.5);
    if (run.hp <= 0) {
      run.mode = MODE_LOST;
      note('The dark takes you.');
      sound('lose');
    }
  }

  function spawnNightHollow() {
    const side = chance(random, 0.5) ? -1 : 1;
    const px = player.centerX();
    // A whole column: the world grid is indexed by integer cells, never fractions.
    const x = Math.round(Math.max(3, Math.min(world.width - 4, px + side * (15 + random() * 7))));
    // Prefer a floor at the keeper's own depth (a cave), else the surface above.
    const feetRow = Math.floor(player.body.y + PLAYER.height);
    let feetY = null;
    for (let y = feetRow - 3; y <= feetRow + 5; y += 1) {
      if (world.solid(x, y) && !world.solid(x, y - 1) && !world.solid(x, y - 2)) {
        feetY = y;
        break;
      }
    }
    hollows.spawnAt(x, feetY);
  }

  function step(dt, controls) {
    if (run.mode !== MODE_PLAY || run.crafting) return;
    run.clock += dt;
    const info = cycleInfo(run.clock);
    run.messageTime = Math.max(0, run.messageTime - dt);
    run.hurt = Math.max(0, run.hurt - dt);
    run.invuln = Math.max(0, run.invuln - dt);
    run.attackCooldown = Math.max(0, run.attackCooldown - dt);
    run.placeCooldown = Math.max(0, run.placeCooldown - dt);

    if (info.isNight && !run.nightSeen) {
      run.nightSeen = true;
      run.nights += 1;
      note(`Night ${run.nights}. The hollows are waking — stay in the light.`);
      sound('night');
    } else if (!info.isNight && run.nightSeen) {
      run.nightSeen = false;
      run.hp = Math.min(PLAYER.maxHp, run.hp + 28);
      note('Dawn. The hollows burn away, and your wounds close a little.');
      sound('dawn');
    }

    if (controls.slot >= 0) run.slot = controls.slot;
    player.update(dt, controls.move, controls.jump);
    if (player.state.impact > 0) damagePlayer(Math.min(70, (player.state.impact - 16) * 4), player.centerX());
    if (run.mode !== MODE_PLAY) return;

    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    const hollow = hollowAt(controls.mouse.x, controls.mouse.y);

    if (controls.left) {
      if (hollow) attackHollow(hollow);
      else mineCell(cell.x, cell.y, dt);
    } else {
      aim.progress = 0;
      aim.x = -1;
    }
    if (controls.right) placeAt(cell.x, cell.y);
    if (controls.use) {
      useForge();
      controls.use = false;
    }

    // Night brings its walkers.
    run.spawnClock -= dt;
    if (info.isNight && hollows.list.length < 3 + Math.min(6, run.nights) && run.spawnClock <= 0) {
      spawnNightHollow();
      run.spawnClock = 1.6 + random() * 1.6;
    }
    hollows.update(dt, {
      player,
      isNight: info.isNight,
      lightAt,
      bite: (amount, h) => damagePlayer(amount, h.x + 0.4),
    });

    updateParticles(dt);
    follow(0.16);
  }

  /** Buy a recipe by its index; true when the bag could pay for it. */
  function craftAt(index) {
    const recipe = RECIPES[index];
    if (!recipe) return false;
    if (canCraft(run.inventory, recipe)) {
      craft(run.inventory, recipe);
      sound('craft');
      note(`Crafted ${itemName(Object.keys(recipe.out)[0])}.`);
      return true;
    }
    note('Not enough materials for that.');
    sound('deny');
    return false;
  }

  function takeSounds() {
    const out = run.sounds.slice();
    run.sounds.length = 0;
    return out;
  }

  function toggleCrafting(open) {
    run.crafting = open === undefined ? !run.crafting : open;
    if (run.crafting) sound('open');
  }

  reset();
  return {
    world, player, hollows, run, camera, lanterns,
    reset, step, follow, cellAt, lightAt, craftAt, takeSounds, toggleCrafting,
    nearForge, useForge, damagePlayer, note, spawnParticles, hollowAt,
    info: () => cycleInfo(run.clock),
    forgeX: () => world.state.forgeX,
  };
}
