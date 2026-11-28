// Keyboard and mouse. Held keys walk and jump; the cursor aims; the left button mines or swings and
// the right button places; 1 to 7 choose a hotbar slot; E opens the workbench, F works the Sunforge,
// P pauses. One-shot presses are queued as flags and clicks as points for the loop to take once.
import { HOTBAR } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CRAFT = 4;
export const ACTION_USE = 8;

export function createInput(canvas, view) {
  const held = new Set();
  const mouse = { x: view.width * 0.5, y: view.height * 0.4, left: false, right: false };
  const clicks = [];
  let actions = 0;
  let slot = -1;

  const toView = (event) => {
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) / box.width) * view.width;
    mouse.y = ((event.clientY - box.top) / box.height) * view.height;
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (['Space', 'Enter'].includes(event.code)) actions |= ACTION_CONFIRM;
    if (['KeyP', 'Escape'].includes(event.code)) actions |= ACTION_PAUSE;
    if (event.code === 'KeyE') actions |= ACTION_CRAFT;
    if (event.code === 'KeyF') actions |= ACTION_USE;
    if (/^Digit[1-9]$/.test(event.code)) {
      // Only the slots the hotbar actually has; 8 and 9 must not leave an empty selection.
      const index = Number(event.code.slice(5)) - 1;
      if (index < HOTBAR.length) slot = index;
    }
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    mouse.left = false;
    mouse.right = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', toView);
  canvas.addEventListener('pointerdown', (event) => {
    toView(event);
    if (event.button === 0) mouse.left = true;
    if (event.button === 2) mouse.right = true;
    clicks.push({ x: mouse.x, y: mouse.y, button: event.button });
    if (event.button === 0) actions |= ACTION_CONFIRM;
    canvas.setPointerCapture?.(event.pointerId);
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) mouse.left = false;
    if (event.button === 2) mouse.right = false;
  });
  const release = () => {
    mouse.left = false;
    mouse.right = false;
  };
  canvas.addEventListener('pointerleave', release);
  // A cancelled pointer (touch scroll, pen leaving range) must not leave a button held down.
  canvas.addEventListener('pointercancel', release);
  window.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const next = (slot < 0 ? 2 : slot) + (event.deltaY > 0 ? 1 : -1);
    slot = (next + HOTBAR.length) % HOTBAR.length;
  }, { passive: false });

  return {
    mouse,
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    takeSlot() {
      const taken = slot;
      slot = -1;
      return taken;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClicks() {
      const taken = clicks.slice();
      clicks.length = 0;
      return taken;
    },
  };
}
