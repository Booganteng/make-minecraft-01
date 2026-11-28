// Input for both hands and keyboards. Pointer events drive a virtual joystick, a hold-to-mine
// button, jump, build-mode and tap-to-aim; the keyboard drives the same actions so a desktop
// player never has to touch the on-screen buttons. Every coordinate is mapped from the canvas
// rectangle into the game's fixed 1280 x 720 space.
import { TOUCH, VIEW } from './config.js';

export function createInput(canvas, options = {}) {
  const { uiHit = () => false } = options;
  const keys = new Set();
  const mouse = { x: VIEW.width / 2, y: VIEW.height / 2, left: false, right: false, seen: false };
  const pointers = new Map();
  const actions = [];
  let slot = -1;
  let touchBuild = false;
  let jumpHeld = false;
  let actionHeld = false;
  let joystick = null;
  let aimPointer = null;
  let aimLast = null;
  let touchUsed = false;

  function map(ev) {
    const rect = canvas.getBoundingClientRect();
    const sx = rect.width > 0 ? VIEW.width / rect.width : 1;
    const sy = rect.height > 0 ? VIEW.height / rect.height : 1;
    return {
      x: (ev.clientX - rect.left) * sx,
      y: (ev.clientY - rect.top) * sy,
      touch: ev.pointerType === 'touch' || ev.pointerType === 'pen',
    };
  }

  const dist = (p, c) => Math.hypot(p.x - c.x, p.y - c.y);

  function down(ev) {
    const p = map(ev);
    if (p.touch) {
      touchUsed = true;
      canvas.setPointerCapture?.(ev.pointerId);
    }
    if (ev.pointerType === 'mouse') {
      mouse.seen = true;
      mouse.x = p.x;
      mouse.y = p.y;
      if (ev.button === 0) mouse.left = true;
      if (ev.button === 2) mouse.right = true;
      if (uiHit(p.x, p.y)) actions.push({ type: 'click', x: p.x, y: p.y, button: ev.button });
      else pointers.set(ev.pointerId, { role: 'mouse' });
      return;
    }
    if (dist(p, TOUCH.joystick) < TOUCH.joystick.r + 22) {
      joystick = { x: p.x, y: p.y, axis: 0, id: ev.pointerId };
      pointers.set(ev.pointerId, { role: 'joystick' });
      return;
    }
    if (dist(p, TOUCH.action) < TOUCH.action.r + 8) {
      actionHeld = true;
      pointers.set(ev.pointerId, { role: 'action' });
      return;
    }
    if (dist(p, TOUCH.jump) < TOUCH.jump.r + 8) {
      jumpHeld = true;
      pointers.set(ev.pointerId, { role: 'jump' });
      return;
    }
    if (uiHit(p.x, p.y)) {
      actions.push({ type: 'click', x: p.x, y: p.y, button: 0 });
      pointers.set(ev.pointerId, { role: 'ui' });
      return;
    }
    // Any other touch on the world aims and digs.
    aimPointer = { x: p.x, y: p.y, id: ev.pointerId };
    aimLast = { x: p.x, y: p.y };
    pointers.set(ev.pointerId, { role: 'world' });
    actions.push({ type: 'worldtap', x: p.x, y: p.y });
  }

  function move(ev) {
    const p = map(ev);
    if (ev.pointerType === 'mouse') {
      mouse.x = p.x;
      mouse.y = p.y;
      mouse.seen = true;
      return;
    }
    const role = pointers.get(ev.pointerId);
    if (!role) return;
    if (role.role === 'joystick' && joystick) {
      joystick.x = p.x;
      joystick.y = p.y;
      joystick.axis = Math.max(-1, Math.min(1, (p.x - TOUCH.joystick.x) / (TOUCH.joystick.r * 0.78)));
    } else if (role.role === 'world' && aimPointer && aimPointer.id === ev.pointerId) {
      aimPointer.x = p.x;
      aimPointer.y = p.y;
      aimLast = { x: p.x, y: p.y };
    }
  }

  function up(ev) {
    if (ev.pointerType === 'mouse') {
      if (ev.button === 0) mouse.left = false;
      if (ev.button === 2) mouse.right = false;
      pointers.delete(ev.pointerId);
      return;
    }
    const role = pointers.get(ev.pointerId);
    pointers.delete(ev.pointerId);
    if (!role) return;
    if (role.role === 'joystick' && joystick && joystick.id === ev.pointerId) joystick = null;
    if (role.role === 'action') actionHeld = false;
    if (role.role === 'jump') jumpHeld = false;
    if (role.role === 'world' && aimPointer && aimPointer.id === ev.pointerId) aimPointer = null;
  }

  canvas.addEventListener('pointerdown', (ev) => { ev.preventDefault(); down(ev); });
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') mouse.left = false; });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
  canvas.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    slot = (slot + (ev.deltaY > 0 ? 1 : -1) + 9) % 9;
  }, { passive: false });

  window.addEventListener('keydown', (ev) => {
    const code = ev.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) ev.preventDefault();
    keys.add(code);
    if (ev.repeat) return;
    if (code === 'KeyE' || code === 'Tab') actions.push({ type: 'action', name: 'bag' });
    else if (code === 'KeyC') actions.push({ type: 'action', name: 'craft' });
    else if (code === 'Escape') actions.push({ type: 'action', name: 'pause' });
    else if (code === 'KeyQ') actions.push({ type: 'action', name: 'eat' });
    else if (code === 'ShiftLeft' || code === 'ShiftRight') actions.push({ type: 'action', name: 'build' });
    else if (code === 'Space' || code === 'Enter') actions.push({ type: 'action', name: 'confirm' });
    else if (code === 'KeyM') actions.push({ type: 'action', name: 'mute' });
    else if (code === 'KeyP') actions.push({ type: 'action', name: 'pause' });
    else if (/^Digit[1-9]$/.test(code)) slot = Number(code.slice(5)) - 1;
    else if (code === 'KeyR' && ev.shiftKey) actions.push({ type: 'action', name: 'respawn' });
  });
  window.addEventListener('keyup', (ev) => keys.delete(ev.code));
  window.addEventListener('blur', () => {
    keys.clear();
    mouse.left = false;
    mouse.right = false;
    joystick = null;
    jumpHeld = false;
    actionHeld = false;
    aimPointer = null;
    aimLast = null;
    pointers.clear();
  });

  return {
    mouse,
    get touchUsed() { return touchUsed; },
    get buildMode() { return touchBuild; },
    toggleBuild() {
      touchBuild = !touchBuild;
      return touchBuild;
    },
    setBuild(value) { touchBuild = value; },
    /** Horizontal walk axis in [-1, 1]. */
    move() {
      let m = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) m -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) m += 1;
      if (joystick) m += joystick.axis;
      return Math.max(-1, Math.min(1, m));
    },
    jump() {
      return jumpHeld || keys.has('Space') || keys.has('KeyW') || keys.has('ArrowUp');
    },
    primary() {
      if (touchBuild) return actionHeld || aimPointer !== null || mouse.left;
      return actionHeld || aimPointer !== null || mouse.left;
    },
    secondaryPlace() {
      return mouse.right;
    },
    /** Feed the camera each frame so the aim can be turned into world tiles. */
    aimWorld(camera) {
      const p = aimPointer ?? aimLast ?? (mouse.seen ? mouse : null);
      if (!p) return null;
      const worldX = camera.x + (p.x - VIEW.width / 2) / 32;
      const worldY = camera.y + (p.y - VIEW.height / 2) / 32;
      return { x: worldX, y: worldY };
    },
    takeActions() {
      if (!actions.length) return [];
      const out = actions.slice();
      actions.length = 0;
      return out;
    },
    takeSlot() {
      const s = slot;
      slot = -1;
      return s;
    },
  };
}
