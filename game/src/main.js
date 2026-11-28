// Boot and the one loop: input is read every frame, the game advances in fixed 1/60 s steps and the
// renderer paints what is there. Title, play, workbench, pause, victory and defeat all pass through
// here. ?seed=N fixes the world; ?shot=title|cover|craft|win stages one screenshot scene.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import {
  createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON,
} from './game.js';
import { ACTION_CONFIRM, ACTION_CRAFT, ACTION_PAUSE, ACTION_USE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { recipeAt } from './ui.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off; the best time then lasts this visit only.
  }
}

/** Paint a staged scene twice, then tell the screenshotter it is ready. */
function runShot(name) {
  const best = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, { x: VIEW.width * 0.5 + 60, y: VIEW.height * 0.42 }, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let holdUntil = 0;

  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock);
  // Losing the window mid-fight should not cost the keeper their run.
  window.addEventListener('blur', () => {
    if (game.run.mode === MODE_PLAY && !game.run.crafting) game.run.mode = MODE_PAUSED;
  });
  window.addEventListener('keydown', (event) => {
    unlock();
    if (event.code === 'KeyM') {
      const muted = audio.toggleMute();
      game.note(muted ? 'Sound off.' : 'Sound on.');
    }
  });

  function finish() {
    if (game.run.mode === MODE_WON && (best === 0 || game.run.clock < best)) {
      best = Math.floor(game.run.clock);
      saveBest(best);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const clicks = input.takeClicks();
    const { run } = game;

    const begin = (actions & ACTION_CONFIRM) !== 0;
    if (begin && (run.mode === MODE_TITLE || run.mode === MODE_WON || run.mode === MODE_LOST)) {
      game.reset();
      run.mode = MODE_PLAY;
      input.takeClicks();
      input.takeActions();
      input.takeSlot();
      holdUntil = now + 180;
      accumulator = 0;
    } else {
      if (begin && run.crafting) {
        for (const click of clicks) {
          const index = click.button === 0 ? recipeAt(click.x, click.y) : -1;
          if (index >= 0) game.craftAt(index);
        }
      }
      if ((actions & ACTION_CRAFT) && run.mode === MODE_PLAY) {
        game.toggleCrafting();
        if (run.crafting) input.takeClicks();
      }
      if ((actions & ACTION_PAUSE) && run.mode === MODE_PLAY) {
        if (run.crafting) run.crafting = false;
        else run.mode = MODE_PAUSED;
      } else if ((actions & (ACTION_PAUSE | ACTION_CONFIRM)) && run.mode === MODE_PAUSED) {
        run.mode = MODE_PLAY;
        accumulator = 0;
      }
    }

    const slot = input.takeSlot();
    const use = (actions & ACTION_USE) !== 0;
    const canAct = run.mode === MODE_PLAY && !run.crafting;
    let first = true;
    while (accumulator >= STEP) {
      const controls = {
        move: canAct ? input.move() : 0,
        jump: canAct && input.jump(),
        slot,
        left: canAct && now > holdUntil && input.mouse.left,
        right: canAct && now > holdUntil && input.mouse.right,
        use: first && canAct && use,
        mouse: input.mouse,
      };
      const before = run.mode;
      game.step(STEP, controls);
      if (before === MODE_PLAY && run.mode !== MODE_PLAY && run.mode !== MODE_PAUSED) finish();
      accumulator -= STEP;
      first = false;
    }
    for (const sound of game.takeSounds()) audio.play(sound.name);

    renderer.draw(game, input.mouse, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
