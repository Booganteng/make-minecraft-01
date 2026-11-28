// Boot and the one loop. Input is read every frame, the simulation advances in fixed 1/60 s
// steps, and the renderer paints the result. Title, play, pause, bag, workbench and death all
// pass through here. ?seed=N fixes the world; ?shot=title|build|mine|night stages a screenshot.
import { BEST_KEY, RECIPES, STEP, TOUCH, VIEW } from './config.js';
import { createGame, MODE_DEAD, MODE_PAUSED, MODE_PLAY, MODE_TITLE } from './game.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { hitAction } from './ui.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 2147483647);

const canvas = document.getElementById('game');
const game = createGame(seed);
// Exposed for the screenshot harness and for curious players with a console.
window.__game = game;
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas, { uiHit: (x, y) => hitAction(game, x, y) !== null });

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.max(240, Math.round(VIEW.width * scale))}px`;
  canvas.style.height = `${Math.max(135, Math.round(VIEW.height * scale))}px`;
}
window.addEventListener('resize', resize);
resize();

function noteMuted() {
  game.note('Sound off.', 2);
}

function writeBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* optional */ }
}

function handleAction(name) {
  if (!name) return;
  if (name.startsWith('slot:')) {
    const index = Number.parseInt(name.slice(5), 10);
    if (index >= 0 && index < 9) {
      game.slot = index;
      game.sound('pick');
    }
    return;
  }
  if (name.startsWith('craft:')) {
    const index = Number.parseInt(name.slice(6), 10);
    if (RECIPES[index]) game.craft(RECIPES[index]);
    return;
  }
  if (name.startsWith('page:')) {
    const dir = name.endsWith('next') ? 1 : -1;
    const pages = Math.max(1, Math.ceil(RECIPES.length / 10));
    game.uiPage = ((game.uiPage ?? 0) + dir + pages) % pages;
    return;
  }
  switch (name) {
    case 'new': {
      const newSeed = Math.floor(Math.random() * 2147483647);
      game.startNew(newSeed);
      audio.unlock();
      input.setBuild(false);
      break;
    }
    case 'continue':
      if (!game.load()) {
        game.note('No save found — starting fresh.', 2.5);
        game.startNew(Math.floor(Math.random() * 2147483647));
      } else {
        audio.unlock();
      }
      break;
    case 'bag':
      if (game.mode === MODE_PLAY) {
        game.panel = game.panel === 'bag' ? null : 'bag';
        game.sound('pick');
      }
      break;
    case 'craft':
      if (game.mode === MODE_PLAY) {
        game.panel = game.panel === 'craft' ? null : 'craft';
        game.uiPage = 0;
        game.sound('pick');
      }
      break;
    case 'pause':
      if (game.mode === MODE_PLAY) {
        if (game.panel) game.panel = null;
        else {
          game.mode = MODE_PAUSED;
          game.save();
        }
      } else if (game.mode === MODE_PAUSED) {
        game.mode = MODE_PLAY;
      }
      break;
    case 'resume':
      game.mode = MODE_PLAY;
      break;
    case 'close':
      game.panel = null;
      break;
    case 'eat': {
      if (game.mode !== MODE_PLAY) break;
      game.panel = null;
      game.eat();
      break;
    }
    case 'build':
      if (game.mode === MODE_PLAY) {
        game.buildMode = input.toggleBuild();
        game.panel = null;
        game.note(game.buildMode ? 'Build mode: tap the world to place.' : 'Mining mode.', 2.2);
        game.sound('pick');
      }
      break;
    case 'save':
      game.save();
      game.note('Saved.', 2);
      break;
    case 'title':
      game.save();
      game.panel = null;
      game.mode = MODE_TITLE;
      input.setBuild(false);
      game.buildMode = false;
      break;
    case 'respawn':
      if (game.mode === MODE_DEAD) game.respawn();
      break;
    case 'confirm':
      if (game.mode === MODE_TITLE) handleAction('new');
      else if (game.mode === MODE_DEAD) game.respawn();
      else if (game.mode === MODE_PAUSED) game.mode = MODE_PLAY;
      break;
    case 'mute':
      audio.toggleMute();
      noteMuted();
      break;
    case 'noop':
      break;
    default:
      break;
  }
}

function runGame() {
  game.reset(seed);
  game.mode = MODE_TITLE;
  game.best = game.best || 0;

  let best = game.best;
  let accumulator = 0;
  let last = performance.now();

  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock, { once: false });
  window.addEventListener('keydown', unlock);
  window.addEventListener('blur', () => {
    if (game.mode === MODE_PLAY) {
      if (game.panel) game.panel = null;
      else game.mode = MODE_PAUSED;
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.mode === MODE_PLAY) {
      game.panel = null;
      game.mode = MODE_PAUSED;
      game.save();
    }
  });

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += elapsed;

    for (const event of input.takeActions()) {
      if (event.type === 'click') {
        const action = hitAction(game, event.x, event.y);
        if (action) handleAction(action);
      } else if (event.type === 'action') {
        handleAction(event.name);
      } else if (event.type === 'worldtap') {
        const wx = game.camera.x + (event.x - VIEW.width / 2) / 32;
        const wy = game.camera.y + (event.y - VIEW.height / 2) / 32;
        game.quickMine(wx, wy);
      }
    }
    const slot = input.takeSlot();
    if (slot >= 0) game.slot = slot;

    if (game.mode === MODE_PLAY) {
      game.buildMode = input.buildMode;
      const aim = input.aimWorld(game.camera);
      if (aim) {
        game.aim = aim;
        game.aimActive = true;
      } else {
        game.aimActive = false;
      }
      const canAct = !game.panel;
      const primary = canAct && input.primary();
      const controls = {
        move: canAct ? input.move() : 0,
        jump: canAct && input.jump(),
        mine: primary && !game.buildMode,
        place: canAct && ((game.buildMode && primary) || input.secondaryPlace()),
      };
      let first = true;
      while (accumulator >= STEP) {
        const stepControls = first ? controls : { ...controls, place: false };
        game.step(STEP, stepControls);
        accumulator -= STEP;
        first = false;
        if (game.mode !== MODE_PLAY) break;
      }
      // Keep aim valid after the camera has followed.
      const aim2 = input.aimWorld(game.camera);
      if (aim2) game.aim = aim2;
      if (game.mode === MODE_PLAY && game.day > best) {
        best = game.day;
        game.best = best;
        writeBest(best);
      }
    } else {
      accumulator = 0;
    }
    for (const sound of game.takeSounds()) audio.play(sound);
    renderer.draw(game, { best, touch: input.touchUsed, axis: input.move() });
  }
  requestAnimationFrame(frame);
}

function runShot(name) {
  stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, { best: game.best ?? 0, touch: true, axis: 0 });
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (shot) runShot(shot);
else runGame();

export { TOUCH };
