// BLOCKBOUND's simulation and run state: the world, the builder, the bag, the clock, the weather,
// the creatures, mining and placing, damage, and the localStorage save. Rendering and input live
// elsewhere; this module never touches the DOM except for the optional save.
import {
  AIR, BEST_KEY, BLOCKS, BLOCK_BY_KEY, CHEST, CYCLE, DAY, DAY_COLORS, ITEMS, LAVA, LEAVES,
  MAX_ANIMALS, MAX_HOSTILES, MAX_PARTICLES, NIGHT, PLAYER, SAVE_KEY, STEP, TILE, WHEAT0, WHEAT3,
  WORLD, GRASS, DIRT, SAND,
} from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInventory, hotbarItems } from './inventory.js';
import { bestArmor, bestSword, bestTool, createPlayer, respawn, updatePlayer } from './player.js';
import { playerAttack, spawnAnimal, spawnMonster, updateEntities } from './entities.js';
import { craft, recipeState, stationNear } from './crafting.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_DEAD = 'dead';

const START_KIT = { bread: 2, torch: 2, plank: 4 };

export function createGame(seed) {
  const game = {
    seed,
    world: null,
    player: null,
    entities: [],
    arrows: [],
    particles: [],
    inventory: createInventory(START_KIT),
    time: 14,
    day: 1,
    mode: MODE_TITLE,
    panel: null,
    slot: 0,
    buildMode: false,
    aim: { x: 0, y: 0 },
    camera: { x: 0, y: 0 },
    shots: [],
    notes: [],
    stats: { mined: 0, placed: 0, kills: 0, crafted: 0, days: 0 },
    spawnTimer: 2,
    weather: { rain: 0, next: 40, kind: 'rain' },
    saveTimer: 0,
    hurtFlash: 0,
    placeholderTime: 0,
    maxHostiles: MAX_HOSTILES,
    soundQueue: [],
    best: readBest(),
    loaded: false,
    onDawn: null,
    onNight: null,
    onDead: null,
  };

  game.itemName = (key) => {
    if (ITEMS[key]) return ITEMS[key].name;
    if (BLOCK_BY_KEY[key] !== undefined) return BLOCKS[BLOCK_BY_KEY[key]].name;
    return key;
  };
  game.blockName = (id) => (BLOCKS[id] ? BLOCKS[id].name : 'Air');
  game.sound = (name) => { game.soundQueue.push(name); };
  game.takeSounds = () => { const out = game.soundQueue; game.soundQueue = []; return out; };
  game.note = (text, life = 3.4) => {
    if (game.notes.length && game.notes[game.notes.length - 1].text === text) {
      game.notes[game.notes.length - 1].life = life;
      return;
    }
    game.notes.push({ text, life });
    if (game.notes.length > 4) game.notes.shift();
  };

  game.hotbar = () => hotbarItems(game.inventory);
  game.selected = () => {
    const bar = game.hotbar();
    return bar[game.slot] ?? null;
  };
  game.pick = () => bestTool(game.inventory, 'pick');
  game.axe = () => bestTool(game.inventory, 'axe');
  game.sword = () => bestSword(game.inventory);
  game.armor = () => bestArmor(game.inventory);
  game.stationNear = (station) => stationNear(game, station);
  game.recipeState = (recipe) => recipeState(game, recipe);
  game.craft = (recipe) => {
    const ok = craft(game, recipe);
    if (ok) {
      game.stats.crafted += 1;
      game.save();
    }
    return ok;
  };

  // -------------------------------------------------------------- time of day

  game.phase = () => game.time % CYCLE;
  game.isDaylight = () => game.phase() < DAY * 0.92;
  game.isNight = () => game.phase() > DAY;
  game.dayFraction = () => game.phase() / CYCLE;
  game.clockText = () => {
    const p = game.phase();
    const dayPart = p < DAY;
    const hours = dayPart ? 6 + (p / DAY) * 12 : (18 + ((p - DAY) / NIGHT) * 12) % 24;
    const h = Math.floor(hours);
    const m = Math.floor((hours - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };
  game.sky = () => {
    const p = game.phase();
    const topKeys = [
      [0, DAY_COLORS.dawnTop],
      [16, DAY_COLORS.dayTop],
      [DAY - 22, DAY_COLORS.dayTop],
      [DAY, DAY_COLORS.duskTop],
      [DAY + 18, DAY_COLORS.nightTop],
      [CYCLE - 8, DAY_COLORS.nightTop],
      [CYCLE, DAY_COLORS.dawnTop],
    ];
    const bottomKeys = [
      [0, DAY_COLORS.dawnBottom],
      [16, DAY_COLORS.dayBottom],
      [DAY - 22, DAY_COLORS.dayBottom],
      [DAY, DAY_COLORS.duskBottom],
      [DAY + 18, DAY_COLORS.nightBottom],
      [CYCLE - 8, DAY_COLORS.nightBottom],
      [CYCLE, DAY_COLORS.dawnBottom],
    ];
    return {
      top: sampleColors(topKeys, p),
      bottom: sampleColors(bottomKeys, p),
      night: Math.max(0, Math.min(1, (game.darkness() - 0.15) / 0.85)),
    };
  };

  let prevPhase = game.phase();
  game._prevPhase = () => prevPhase;
  game._setPrevPhase = (p) => { prevPhase = p; };

  /** 0 = full daylight, 1 = pitch dark. Depth adds darkness underground. */
  game.darkness = () => {
    const p = game.phase();
    let sky = 0;
    if (p < DAY * 0.82) sky = 0.02;
    else if (p < DAY * 0.95) sky = ((p - DAY * 0.82) / (DAY * 0.13)) * 0.55;
    else if (p < DAY) sky = 0.55 + ((p - DAY * 0.95) / (DAY * 0.05)) * 0.45;
    else if (p < CYCLE - NIGHT * 0.12) sky = 1;
    else sky = 1 - ((p - (CYCLE - NIGHT * 0.12)) / (NIGHT * 0.12));
    const surface = game.world ? game.world.surfaceAt(game.player.x) : 40;
    const depth = Math.max(0, game.player.y - surface - 2);
    const cave = Math.min(0.92, depth / 16);
    return Math.min(0.96, Math.max(sky * 0.94, cave));
  };

  // -------------------------------------------------------------- lifecycle

  game.reset = (newSeed = game.seed) => {
    game.seed = newSeed;
    game.world = createWorld(newSeed);
    game.player = createPlayer(game.world);
    game.entities = [];
    game.arrows = [];
    game.particles = [];
    game.inventory = createInventory(START_KIT);
    game.time = 14;
    game.day = 1;
    game.panel = null;
    game.slot = 0;
    game.buildMode = false;
    game.mode = MODE_PLAY;
    game.stats = { mined: 0, placed: 0, kills: 0, crafted: 0, days: 0 };
    game.spawnTimer = 2;
    game.weather = { rain: 0, next: 45, kind: 'rain' };
    game.saveTimer = 0;
    game.notes = [];
    game.placeholderTime = 0;
    game.camera = { x: game.player.x, y: game.player.y };
    prevPhase = game.time;
    game.follow(1);
    for (let i = 0; i < 10; i += 1) spawnAnimal(game);
    game.loaded = false;
    return game;
  };

  game.startNew = (newSeed) => {
    try { window.localStorage.removeItem(SAVE_KEY); } catch { /* storage may be off */ }
    game.reset(newSeed);
    game.mode = MODE_PLAY;
    game.note('Build anything. Explore everything. Survive together.', 5);
  };

  game.follow = (snap = 0) => {
    const targetX = game.player.x + game.player.w / 2 + game.player.facing * 1.4;
    const targetY = game.player.y + game.player.h / 2 - 1.4;
    if (snap >= 1) {
      game.camera.x = targetX;
      game.camera.y = targetY;
    } else {
      game.camera.x += (targetX - game.camera.x) * 0.16;
      game.camera.y += (targetY - game.camera.y) * 0.13;
    }
    const halfW = 1280 / TILE / 2;
    const halfH = 720 / TILE / 2;
    game.camera.x = Math.max(halfW - 2, Math.min(WORLD.width - halfW + 2, game.camera.x));
    game.camera.y = Math.max(halfH - 3, Math.min(WORLD.height - halfH + 1, game.camera.y));
  };

  // -------------------------------------------------------------- targeting

  game.tileUnderAim = () => {
    const tx = Math.floor(game.aim.x);
    const ty = Math.floor(game.aim.y);
    return { x: tx, y: ty };
  };

  game.target = () => {
    const player = game.player;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    const aimT = game.aim ? game.tileUnderAim() : null;
    const reach = PLAYER.reach;
    if (aimT) {
      const d = Math.hypot(aimT.x + 0.5 - px, aimT.y + 0.5 - py);
      if (d <= reach) return aimT;
    }
    // No aim in reach (phone players without a mouse): reach in front of the builder.
    return { x: Math.floor(px + player.facing * 1.7), y: Math.floor(py + 0.2) };
  };

  game.actionTarget = game.target;

  // -------------------------------------------------------------- damage

  game.hurtPlayer = (amount, reason = '', knock = 0) => {
    const player = game.player;
    if (player.invuln > 0 || player.dead || game.mode !== MODE_PLAY) return;
    const armor = game.armor();
    const reduced = amount * (1 - (armor ? armor.defense : 0));
    player.health = Math.max(0, player.health - reduced);
    player.hurtTimer = 0.35;
    player.invuln = amount > 3 ? 0.55 : 0.12;
    player.vx += knock;
    if (knock) player.vy = Math.min(player.vy, -4.2);
    game.hurtFlash = Math.min(1, game.hurtFlash + 0.5);
    game.sound('hurt');
    if (reason && amount > 4) game.note(reason, 1.8);
    if (player.health <= 0 && !player.dead) {
      player.dead = true;
      game.mode = MODE_DEAD;
      game.sound('lose');
      game.save();
      if (game.onDead) game.onDead();
    }
  };

  game.healPlayer = (amount) => {
    game.player.health = Math.min(PLAYER.maxHp, game.player.health + amount);
  };

  game.eat = () => {
    if (game.mode !== MODE_PLAY) return false;
    const order = ['cooked_meat', 'bread', 'meat', 'apple', 'mushroom'];
    for (const key of order) {
      if (game.inventory.count(key) > 0) {
        game.inventory.take(key, 1);
        const food = ITEMS[key].food ?? 10;
        game.player.hunger = Math.min(PLAYER.maxHunger, game.player.hunger + food);
        game.healPlayer(3);
        game.sound('eat');
        game.note(`Ate ${game.itemName(key)}.`, 1.8);
        return true;
      }
    }
    game.note('No food in the bag. Hunt, bake, or harvest.', 2.4);
    game.sound('deny');
    return false;
  };

  game.onDeath = () => {
    if (game.mode !== MODE_DEAD) {
      game.mode = MODE_DEAD;
      game.sound('lose');
      if (game.onDead) game.onDead();
    }
  };

  game.respawn = () => {
    respawn(game.player, game.world);
    game.mode = MODE_PLAY;
    game.panel = null;
    game.note('You wake at the trailhead. The world is unchanged.', 4);
    game.follow(1);
  };

  // -------------------------------------------------------------- creatures

  game.onEntityDead = (e) => {
    game.stats.kills += 1;
    const px = e.x + e.w / 2;
    const py = e.y + e.h / 2;
    game.spawnParticles(px, py, e.def.hostile ? '#7d8c63' : '#d9a05c', 16, 4, 0.9);
    game.sound(e.def.hostile ? 'slay' : 'pop');
    for (const [item, n] of e.def.drops) {
      const count = Math.max(1, Math.round(n * (0.7 + Math.random() * 0.6)));
      game.inventory.add(item, count);
      game.note(`+${count} ${game.itemName(item)}`, 1.4);
    }
    if (!e.def.hostile && Math.random() < 0.4) game.inventory.add('meat', 1);
  };

  game.spawnParticles = (x, y, color, count = 6, speed = 2, life = 0.6) => {
    for (let i = 0; i < count; i += 1) {
      if (game.particles.length >= MAX_PARTICLES) break;
      const a = Math.random() * Math.PI * 2;
      const s = Math.random() * speed;
      game.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - speed * 0.4,
        life: life * (0.6 + Math.random() * 0.7),
        maxLife: life,
        color,
        size: 0.08 + Math.random() * 0.14,
        gravity: 9,
      });
    }
  };

  // -------------------------------------------------------------- mining

  function canMine(key) {
    const def = BLOCKS[key];
    if (!def || def.hardness === Infinity) return { ok: false, why: 'Bedrock cannot be broken.' };
    if (def.tier && def.tier > 0) {
      const pick = game.pick();
      if (!pick || pick.tier < def.tier) {
        return { ok: false, why: `Needs a stronger pick (tier ${def.tier}).` };
      }
    }
    return { ok: true };
  }

  game.breakBlock = (tx, ty) => {
    const id = game.world.get(tx, ty);
    const def = BLOCKS[id];
    if (!def || id === AIR) return false;
    game.world.set(tx, ty, AIR);
    game.stats.mined += 1;
    game.player.swing = 0.25;
    game.spawnParticles(tx + 0.5, ty + 0.5, def.accent || def.body || '#cbb', 7, 2.2, 0.55);
    game.sound(def.tool === 'pick' ? 'breakstone' : 'break');

    // Wheat: ripe gives grain and seeds; a young plant gives the seed back.
    if (id === WHEAT3) {
      game.inventory.add('wheat', 1 + Math.floor(Math.random() * 2));
      game.inventory.add('seeds', 1);
      game.note('+ Wheat, + Wheat Seeds', 1.6);
      return true;
    }
    if (id >= WHEAT0 && id <= WHEAT3) {
      game.inventory.add('seeds', 1);
      return true;
    }
    if (id === CHEST) {
      game.inventory.add('chest', 1);
      giveChestLoot(tx, ty, def);
      return true;
    }
    if (def.drop) {
      game.inventory.add(def.drop, 1);
      game.note(`+ ${def.name}`, 1.1);
    }
    if (id === LEAVES && Math.random() < 0.16) {
      game.inventory.add('apple', 1);
      game.note('+ Apple', 1.3);
    }
    // Clear the plants sitting on a removed block's head.
    return true;
  };

  function giveChestLoot(tx, ty) {
    const depth = Math.max(0, ty - game.world.surfaceAt(tx));
    const pool = ['torch', 'bread', 'plank', 'iron', 'gold', 'diamond', 'copper', 'seeds'];
    const count = depth > 30 ? 4 : 3;
    const got = [];
    for (let i = 0; i < count; i += 1) {
      const key = pool[Math.floor(Math.random() * pool.length)];
      const n = key === 'diamond' ? 1 + Math.floor(Math.random() * (depth > 40 ? 2 : 1)) : 1 + Math.floor(Math.random() * 3);
      game.inventory.add(key, n);
      got.push(`${n} ${game.itemName(key)}`);
    }
    game.note(`Chest: ${got.join(', ')}`, 4.5);
    game.sound('chest');
  }

  game.mineTick = (dt) => {
    const target = game.target();
    const id = game.world.get(target.x, target.y);
    const def = BLOCKS[id];
    if (!def || id === AIR) {
      game.player.mine = null;
      return;
    }
    const check = canMine(id);
    if (!check.ok) {
      game.player.mine = null;
      if (game.player.mineFlash <= 0) {
        game.note(check.why, 1.8);
        game.sound('deny');
        game.player.mineFlash = 1;
      }
      return;
    }
    if (!game.player.mine || game.player.mine.x !== target.x || game.player.mine.y !== target.y) {
      game.player.mine = { x: target.x, y: target.y, progress: 0 };
    }
    const pick = game.pick();
    const axe = game.axe();
    let speed = 1.15;
    if (def.tool === 'pick' && pick) speed = pick.power;
    else if (def.tool === 'axe' && axe) speed = axe.power;
    else if (def.tool === 'axe') speed = 1.4;
    else speed = 1.3;
    game.player.mine.progress += (dt * speed) / Math.max(0.05, def.hardness);
    game.player.facing = target.x + 0.5 > game.player.x + game.player.w / 2 ? 1 : -1;
    game.player.swing = 0.2;
    if (Math.random() < dt * 6) {
      game.sound(def.tool === 'pick' ? 'dig' : 'digwood');
    }
    if (Math.random() < dt * 9) {
      game.spawnParticles(target.x + 0.5, target.y + 0.8, def.accent || def.body || '#cbb', 1, 1.2, 0.4);
    }
    if (game.player.mine.progress >= 1) {
      game.breakBlock(target.x, target.y);
      game.player.mine = null;
    }
  };

  /** One tap of the world: aim there and take a swing at the block. */
  game.quickMine = (worldX, worldY) => {
    if (game.mode !== MODE_PLAY || game.buildMode || game.panel) return;
    game.aim = { x: worldX, y: worldY };
    game.aimActive = true;
    game.player.mineHold = 0.6;
    game.mineTick(0.26);
  };

  // -------------------------------------------------------------- placing

  game.tryPlace = () => {
    const key = game.selected();
    if (!key) {
      game.note('Nothing selected in the hotbar.', 1.6);
      return false;
    }
    const target = game.target();
    const { x, y } = target;
    const id = game.world.get(x, y);
    if (id !== AIR && !(id >= WHEAT0 && id <= WHEAT3)) {
      game.note('That space is not empty.', 1.2);
      return false;
    }
    if (key === 'seeds') {
      if (game.world.plant(x, y)) {
        game.inventory.take('seeds', 1);
        game.sound('place');
        game.stats.placed += 1;
        return true;
      }
      game.note('Seeds need grass or dirt below them.', 1.8);
      game.sound('deny');
      return false;
    }
    const blockId = BLOCK_BY_KEY[key];
    if (blockId === undefined) return false;
    const def = BLOCKS[blockId];
    const player = game.player;
    const overlaps =
      x + 1 > player.x && x < player.x + player.w && y + 1 > player.y && y < player.y + player.h;
    if (def.solid && overlaps) {
      game.note('You are standing there.', 1.2);
      return false;
    }
    const support =
      game.world.solid(x - 1, y) || game.world.solid(x + 1, y) || game.world.solid(x, y - 1) || game.world.solid(x, y + 1);
    if (!support) {
      game.note('Needs a block to build against.', 1.5);
      game.sound('deny');
      return false;
    }
    game.world.set(x, y, blockId);
    game.inventory.take(key, 1);
    game.stats.placed += 1;
    game.sound('place');
    game.spawnParticles(x + 0.5, y + 0.5, def.body || '#cbb', 3, 1.2, 0.3);
    return true;
  };

  // -------------------------------------------------------------- save / load

  game.save = () => {
    if (!game.world || game.mode === MODE_TITLE) return;
    try {
      const data = {
        v: 1,
        seed: game.seed,
        edits: game.world.modifications(),
        px: game.player.x,
        py: game.player.y,
        health: game.player.health,
        hunger: game.player.hunger,
        items: game.inventory.items,
        time: game.time,
        day: game.day,
        slot: game.slot,
        stats: game.stats,
        weather: game.weather,
        best: game.best,
      };
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Saving is optional; a full or blocked store just means this run is not persisted.
    }
  };

  game.hasSave = () => {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      return Boolean(data && data.seed !== undefined && Array.isArray(data.edits));
    } catch {
      return false;
    }
  };

  game.load = () => {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || data.seed === undefined) return false;
      game.reset(data.seed);
      game.world.base = game.world.tiles.slice();
      for (let i = 0; i < data.edits.length; i += 3) {
        game.world.set(data.edits[i], data.edits[i + 1], data.edits[i + 2]);
      }
      game.player.x = data.px ?? game.player.x;
      game.player.y = data.py ?? game.player.y;
      game.player.health = data.health ?? PLAYER.maxHp;
      game.player.hunger = data.hunger ?? PLAYER.maxHunger;
      game.player.dead = false;
      game.inventory = createInventory(data.items ?? {});
      game.time = data.time ?? 14;
      game.day = data.day ?? 1;
      game.slot = data.slot ?? 0;
      if (data.stats) game.stats = { ...game.stats, ...data.stats };
      if (data.weather) game.weather = data.weather;
      game.best = data.best ?? game.best;
      game.mode = MODE_PLAY;
      game.loaded = true;
      prevPhase = game.phase();
      game.entities = [];
      for (let i = 0; i < 6; i += 1) spawnAnimal(game);
      game.follow(1);
      game.note('Welcome back to BLOCKBOUND.', 3.5);
      return true;
    } catch {
      return false;
    }
  };

  // -------------------------------------------------------------- the frame

  game.step = (dt, controls) => {
    if (game.mode !== MODE_PLAY) return;
    const { player, world } = game;
    game.time += dt;

    // Day count and the two daily announcements.
    const phase = game.phase();
    const newDay = 1 + Math.floor(game.time / CYCLE);
    if (newDay !== game.day) {
      game.day = newDay;
      game.stats.days = newDay - 1;
      game.note(`Day ${newDay}. The world is yours.`, 4.5);
      game.sound('dawn');
      if (game.onDawn) game.onDawn();
    }
    if (prevPhase < DAY && phase >= DAY) {
      game.note('Night falls. Light a torch, or carry a blade.', 5);
      game.sound('night');
      if (game.onNight) game.onNight();
    }
    if (prevPhase > phase && phase < DAY * 0.2) {
      game.note('Dawn breaks over BLOCKBOUND.', 4);
      game.sound('dawn');
    }
    prevPhase = phase;

    if (game.aim) {
      const want = game.aim;
      want.x = Number.isFinite(want.x) ? want.x : game.player.x;
      want.y = Number.isFinite(want.y) ? want.y : game.player.y;
    }

    updatePlayer(game, dt, controls);
    if (game.mode !== MODE_PLAY) return;

    // Auto-attack anything hostile that comes within arm's reach.
    if (player.attackTimer <= 0) {
      const px = player.x + player.w / 2;
      const py = player.y + player.h / 2;
      const threat = game.entities.some((e) => e.def.hostile && Math.hypot(e.x + e.w / 2 - px, e.y + e.h / 2 - py) < PLAYER.attackRange + 0.4);
      if (threat) {
        player.attackTimer = PLAYER.attackCooldown;
        player.swing = 0.22;
        playerAttack(game);
      }
    }

    // A tap is worth a little progress, and progress lingers briefly so taps add up.
    if (controls.mine) {
      player.mineHold = 0.6;
      game.mineTick(dt);
    } else if (player.mineHold > 0) {
      player.mineHold -= dt;
      if (player.mineHold <= 0) player.mine = null;
    } else {
      player.mine = null;
    }
    if (controls.place) {
      if (player.attackTimer <= 0 || game.buildMode) {
        if (game.tryPlace()) player.attackTimer = Math.max(player.attackTimer, 0.16);
      }
    }

    updateEntities(game, dt);

    // Crops grow while you get on with other things.
    world.tickCrops(dt);

    // Spawning: animals by day, monsters in the dark.
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) {
      game.spawnTimer = 2.1;
      const hostiles = game.entities.filter((e) => e.def.hostile).length;
      const animals = game.entities.filter((e) => !e.def.hostile).length;
      if ((game.isNight() || game.darkness() > 0.8) && hostiles < MAX_HOSTILES) spawnMonster(game);
      if (game.isDaylight() && animals < MAX_ANIMALS && Math.random() < 0.5) spawnAnimal(game);
    }

    // Weather rolls through every minute or two.
    const w = game.weather;
    w.next -= dt;
    if (w.rain > 0) {
      w.rain -= dt;
      if (w.rain <= 0) w.next = 55 + Math.random() * 60;
    } else if (w.next <= 0) {
      w.kind = world.biomeAt(player.x) === 'Snow' ? 'snow' : 'rain';
      w.rain = 18 + Math.random() * 16;
      w.next = 80;
    }

    for (const p of game.particles) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    game.particles = game.particles.filter((p) => p.life > 0);
    for (const n of game.notes) n.life -= dt;
    game.notes = game.notes.filter((n) => n.life > 0);
    game.hurtFlash = Math.max(0, game.hurtFlash - dt * 1.8);

    game.follow();
    game.saveTimer += dt;
    if (game.saveTimer > 12) {
      game.saveTimer = 0;
      game.save();
    }
  };

  return game;
}

function sampleColors(keys, p) {
  for (let i = 0; i < keys.length - 1; i += 1) {
    const [t0, c0] = keys[i];
    const [t1, c1] = keys[i + 1];
    if (p >= t0 && p <= t1) {
      const t = t1 === t0 ? 0 : (p - t0) / (t1 - t0);
      return mixColor(c0, c1, t);
    }
  }
  return keys[keys.length - 1][1];
}

function mixColor(a, b, t) {
  const pa = parseHex(a);
  const pb = parseHex(b);
  const lerp = (x, y) => Math.round(x + (y - x) * t);
  return `rgb(${lerp(pa[0], pb[0])},${lerp(pa[1], pb[1])},${lerp(pa[2], pb[2])})`;
}

function parseHex(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

export { readBest, START_KIT, LAVA, STEP };
