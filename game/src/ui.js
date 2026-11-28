// The HUD and every menu: hearts, hunger, clock, biome, hotbar, touch controls, the bag and
// crafting panels, title, pause and death screens. Layout constants come from config.TOUCH so
// hit-testing and drawing cannot drift apart.
import {
  BLOCKS, BLOCK_BY_KEY, HOTBAR_SLOTS, ITEMS, RECIPES, TOUCH, VIEW,
} from './config.js';
import { drawBlockIcon, drawItemIcon } from './art.js';
import { recipeState } from './crafting.js';
import { bestArmor, bestSword, bestTool } from './player.js';

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const INK = '#f4efe2';
const GOLD = '#ffd36e';
const GREEN = '#8fe3a4';
const PANEL = 'rgba(14,18,28,0.94)';
const CRAFT_PAGE = 10;
const BAG_COLS = 8;
const BAG_ROWS = 5;

const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const inCircle = (x, y, c) => Math.hypot(x - c.x, y - c.y) <= c.r;

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function panelBox(g, r, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = 'rgba(4,6,12,0.55)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.fillStyle = PANEL;
  rr(g, r.x, r.y, r.w, r.h, 18);
  g.fill();
  g.strokeStyle = 'rgba(255,211,110,0.28)';
  g.lineWidth = 2;
  g.stroke();
  g.restore();
}

const CRAFT_RECT = { x: 116, y: 55, w: 1048, h: 610 };
const BAG_RECT = { x: 150, y: 86, w: 980, h: 548 };
const PAUSE_RECT = { x: 400, y: 170, w: 480, h: 380 };

function craftRows() {
  const rows = [];
  for (let i = 0; i < CRAFT_PAGE; i += 1) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    rows.push({
      x: CRAFT_RECT.x + 28 + col * 500,
      y: CRAFT_RECT.y + 92 + row * 86,
      w: 480,
      h: 78,
      index: i,
    });
  }
  return rows;
}

function craftClose() {
  return { x: CRAFT_RECT.x + CRAFT_RECT.w - 58, y: CRAFT_RECT.y + 16, w: 40, h: 40 };
}

function bagSlots() {
  const out = [];
  const startX = BAG_RECT.x + 30;
  const startY = BAG_RECT.y + 118;
  const cw = 112;
  const ch = 76;
  for (let row = 0; row < BAG_ROWS; row += 1) {
    for (let col = 0; col < BAG_COLS; col += 1) {
      out.push({ x: startX + col * (cw + 8), y: startY + row * (ch + 8), w: cw, h: ch });
    }
  }
  return out;
}

function hotbarRects() {
  const total = HOTBAR_SLOTS * TOUCH.hotbar.slot + (HOTBAR_SLOTS - 1) * TOUCH.hotbar.gap;
  const x0 = (VIEW.width - total) / 2;
  const list = [];
  for (let i = 0; i < HOTBAR_SLOTS; i += 1) {
    list.push({
      x: x0 + i * (TOUCH.hotbar.slot + TOUCH.hotbar.gap),
      y: TOUCH.hotbar.y,
      w: TOUCH.hotbar.slot,
      h: TOUCH.hotbar.slot,
    });
  }
  return list;
}

function hudButtons() {
  return {
    bag: TOUCH.bag,
    craft: TOUCH.craft,
    pause: TOUCH.pause,
    eat: TOUCH.eat,
    build: TOUCH.build,
  };
}

// ---------------------------------------------------------------- hit-testing

export function hitAction(game, x, y) {
  if (game.mode === 'title') {
    const hasSave = game.hasSave ? game.hasSave() : false;
    const newBtn = hasSave ? { x: 366, y: 486, w: 250, h: 62 } : { x: 515, y: 486, w: 250, h: 62 };
    const contBtn = { x: 664, y: 486, w: 250, h: 62 };
    if (inRect(x, y, newBtn)) return 'new';
    if (hasSave && inRect(x, y, contBtn)) return 'continue';
    return null;
  }
  if (game.mode === 'dead') {
    if (inRect(x, y, { x: 540, y: 480, w: 200, h: 58 })) return 'respawn';
    return null;
  }
  if (game.mode === 'paused') {
    const b = PAUSE_RECT;
    if (inRect(x, y, { x: b.x + 60, y: b.y + 120, w: b.w - 120, h: 54 })) return 'resume';
    if (inRect(x, y, { x: b.x + 60, y: b.y + 188, w: b.w - 120, h: 54 })) return 'save';
    if (inRect(x, y, { x: b.x + 60, y: b.y + 256, w: b.w - 120, h: 54 })) return 'title';
    return null;
  }
  if (game.panel === 'craft') {
    if (inRect(x, y, craftClose())) return 'close';
    const rows = craftRows();
    const page = game.uiPage ?? 0;
    for (const row of rows) {
      if (inRect(x, y, row)) {
        const index = page * CRAFT_PAGE + row.index;
        if (index < RECIPES.length) return `craft:${index}`;
      }
    }
    if (inRect(x, y, { x: CRAFT_RECT.x + 28, y: CRAFT_RECT.y + CRAFT_RECT.h - 54, w: 84, h: 36 })) return 'page:prev';
    if (inRect(x, y, { x: CRAFT_RECT.x + 124, y: CRAFT_RECT.y + CRAFT_RECT.h - 54, w: 84, h: 36 })) return 'page:next';
    return 'close';
  }
  if (game.panel === 'bag') {
    if (inRect(x, y, { x: BAG_RECT.x + BAG_RECT.w - 62, y: BAG_RECT.y + 14, w: 44, h: 44 })) return 'close';
    if (inRect(x, y, { x: BAG_RECT.x + 26, y: BAG_RECT.y + BAG_RECT.h - 56, w: 190, h: 38 })) return 'eat';
    return 'close';
  }
  if (game.mode !== 'play') return null;

  const hb = hotbarRects();
  for (let i = 0; i < hb.length; i += 1) if (inRect(x, y, hb[i])) return `slot:${i}`;
  const buttons = hudButtons();
  if (inCircle(x, y, buttons.bag)) return 'bag';
  if (inCircle(x, y, buttons.craft)) return 'craft';
  if (inCircle(x, y, buttons.pause)) return 'pause';
  if (inCircle(x, y, buttons.eat)) return 'eat';
  if (inCircle(x, y, buttons.build)) return 'build';
  if (inCircle(x, y, TOUCH.action) || inCircle(x, y, TOUCH.jump)) return 'noop';
  if (inCircle(x, y, TOUCH.joystick)) return 'noop';
  return null;
}

// ---------------------------------------------------------------- small pieces

function heart(g, x, y, size, filled, half) {
  g.beginPath();
  g.moveTo(x, y + size * 0.32);
  g.bezierCurveTo(x - size, y - size * 0.24, x - size * 0.52, y - size * 0.84, x, y - size * 0.24);
  g.bezierCurveTo(x + size * 0.52, y - size * 0.84, x + size, y - size * 0.24, x, y + size * 0.32);
  g.closePath();
  g.fillStyle = filled ? '#d9504e' : half ? '#7d3a3a' : 'rgba(255,255,255,0.13)';
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = filled ? '#ff9e92' : half ? '#b06a62' : 'rgba(255,255,255,0.22)';
  g.stroke();
}

function drumstick(g, x, y, size, filled) {
  g.fillStyle = filled ? '#c98545' : 'rgba(255,255,255,0.13)';
  g.beginPath();
  g.ellipse(x, y - size * 0.15, size * 0.55, size * 0.42, -0.5, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = filled ? '#efe0b8' : 'rgba(255,255,255,0.2)';
  g.lineWidth = Math.max(3, size * 0.22);
  g.beginPath();
  g.moveTo(x + size * 0.1, y + size * 0.05);
  g.lineTo(x + size * 0.55, y + size * 0.45);
  g.stroke();
}

function chip(g, x, y, w, h, text, color = INK) {
  g.fillStyle = 'rgba(8,11,20,0.55)';
  rr(g, x, y, w, h, h / 2);
  g.fill();
  g.fillStyle = color;
  g.textAlign = 'center';
  g.font = `600 14px ${FONT}`;
  g.fillText(text, x + w / 2, y + h / 2 + 5);
}

function glyph(g, kind, x, y, size, color) {
  g.save();
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = Math.max(2, size * 0.09);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (kind === 'bag') {
    g.fillRect(x - size * 0.3, y - size * 0.05, size * 0.6, size * 0.42);
    g.strokeRect(x - size * 0.3, y - size * 0.05, size * 0.6, size * 0.42);
    g.beginPath();
    g.arc(x, y - size * 0.05, size * 0.2, Math.PI, 0);
    g.stroke();
    g.fillRect(x - size * 0.06, y + size * 0.08, size * 0.12, size * 0.14);
  } else if (kind === 'craft') {
    g.beginPath();
    g.moveTo(x - size * 0.3, y + size * 0.12);
    g.lineTo(x + size * 0.26, y - size * 0.3);
    g.lineTo(x + size * 0.36, y - size * 0.2);
    g.lineTo(x - size * 0.18, y + size * 0.24);
    g.closePath();
    g.fill();
    g.fillRect(x - size * 0.36, y + size * 0.16, size * 0.28, size * 0.14);
  } else if (kind === 'pause') {
    g.fillRect(x - size * 0.22, y - size * 0.26, size * 0.16, size * 0.52);
    g.fillRect(x + size * 0.06, y - size * 0.26, size * 0.16, size * 0.52);
  } else if (kind === 'eat') {
    g.beginPath();
    g.moveTo(x - size * 0.22, y + size * 0.3);
    g.lineTo(x - size * 0.22, y - size * 0.22);
    g.stroke();
    g.beginPath();
    g.moveTo(x - size * 0.3, y - size * 0.3);
    g.lineTo(x - size * 0.3, y - size * 0.05);
    g.stroke();
    g.beginPath();
    g.moveTo(x - size * 0.14, y - size * 0.3);
    g.lineTo(x - size * 0.14, y - size * 0.05);
    g.stroke();
    g.beginPath();
    g.moveTo(x + size * 0.16, y + size * 0.3);
    g.lineTo(x + size * 0.16, y - size * 0.1);
    g.quadraticCurveTo(x + size * 0.38, y - size * 0.16, x + size * 0.28, y - size * 0.32);
    g.stroke();
  } else if (kind === 'build') {
    g.fillRect(x - size * 0.3, y - size * 0.16, size * 0.42, size * 0.2);
    g.beginPath();
    g.moveTo(x + size * 0.05, y - size * 0.24);
    g.lineTo(x + size * 0.34, y - size * 0.12);
    g.lineTo(x + size * 0.3, y + size * 0.12);
    g.lineTo(x + size * 0.02, y + size * 0.04);
    g.closePath();
    g.fill();
    g.lineWidth = size * 0.1;
    g.beginPath();
    g.moveTo(x - size * 0.14, y + size * 0.04);
    g.lineTo(x - size * 0.26, y + size * 0.3);
    g.stroke();
  } else if (kind === 'jump') {
    g.beginPath();
    g.moveTo(x, y - size * 0.28);
    g.lineTo(x + size * 0.26, y + size * 0.06);
    g.lineTo(x + size * 0.08, y + size * 0.06);
    g.lineTo(x + size * 0.08, y + size * 0.3);
    g.lineTo(x - size * 0.08, y + size * 0.3);
    g.lineTo(x - size * 0.08, y + size * 0.06);
    g.lineTo(x - size * 0.26, y + size * 0.06);
    g.closePath();
    g.fill();
  }
  g.restore();
}

function clockFace(g, game) {
  const cx = VIEW.width / 2;
  const y = 20;
  const night = game.isNight();
  g.fillStyle = 'rgba(8,11,20,0.6)';
  rr(g, cx - 126, y, 252, 54, 27);
  g.fill();
  g.strokeStyle = night ? 'rgba(150,170,255,0.28)' : 'rgba(255,211,110,0.24)';
  g.lineWidth = 1.5;
  g.stroke();
  // Sun/moon dial.
  g.fillStyle = night ? '#cdd8ff' : GOLD;
  g.beginPath();
  g.arc(cx - 96, y + 27, 9, 0, Math.PI * 2);
  g.fill();
  if (night) {
    g.fillStyle = 'rgba(8,11,20,0.8)';
    g.beginPath();
    g.arc(cx - 92, y + 23, 8, 0, Math.PI * 2);
    g.fill();
  }
  g.textAlign = 'left';
  g.font = `700 17px ${FONT}`;
  g.fillStyle = INK;
  g.fillText(`Day ${game.day}`, cx - 74, y + 24);
  g.font = `600 13px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.62)';
  g.fillText(game.clockText(), cx - 74, y + 42);
  g.textAlign = 'right';
  g.font = `600 13px ${FONT}`;
  g.fillStyle = night ? '#a9baff' : 'rgba(255,255,255,0.7)';
  g.fillText(game.world.biomeAt(game.player.x), cx + 108, y + 24);
  g.fillStyle = 'rgba(255,255,255,0.46)';
  g.fillText(game.weather.rain > 0 ? (game.weather.kind === 'snow' ? 'Snowing' : 'Raining') : (night ? 'Clear night' : 'Clear'), cx + 108, y + 42);
}

function itemGridIcon(g, key, x, y, size) {
  if (BLOCK_BY_KEY[key] !== undefined) drawBlockIcon(g, key, x, y, size);
  else drawItemIcon(g, key, x, y, size);
}

function hotbar(g, game) {
  const slots = game.hotbar();
  const rects = hotbarRects();
  g.save();
  g.fillStyle = 'rgba(8,11,20,0.6)';
  rr(g, rects[0].x - 10, TOUCH.hotbar.y - 10, rects[8].x + rects[8].w - rects[0].x + 20, TOUCH.hotbar.slot + 20, 14);
  g.fill();
  for (let i = 0; i < HOTBAR_SLOTS; i += 1) {
    const r = rects[i];
    const key = slots[i];
    const selected = i === game.slot;
    g.fillStyle = selected ? 'rgba(255,211,110,0.18)' : 'rgba(255,255,255,0.055)';
    rr(g, r.x, r.y, r.w, r.h, 9);
    g.fill();
    g.strokeStyle = selected ? GOLD : 'rgba(255,255,255,0.14)';
    g.lineWidth = selected ? 2.5 : 1;
    g.stroke();
    if (key) {
      itemGridIcon(g, key, r.x + 9, r.y + 7, r.w - 18);
      const n = game.inventory.count(key);
      g.textAlign = 'right';
      g.font = `700 13px ${FONT}`;
      g.fillStyle = '#10141c';
      g.fillText(String(n), r.x + r.w - 4, r.y + r.h - 4);
      g.fillStyle = INK;
      g.fillText(String(n), r.x + r.w - 5, r.y + r.h - 5);
    }
    g.textAlign = 'left';
    g.font = `600 10px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillText(String(i + 1), r.x + 5, r.y + 12);
  }
  g.restore();
}

function touchControls(g, game, options) {
  const axis = options.axis ?? 0;
  // Joystick.
  const j = TOUCH.joystick;
  g.save();
  g.fillStyle = 'rgba(8,12,20,0.4)';
  g.beginPath();
  g.arc(j.x, j.y, j.r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.lineWidth = 2;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.18)';
  g.beginPath();
  g.moveTo(j.x - j.r * 0.55, j.y);
  g.lineTo(j.x + j.r * 0.55, j.y);
  g.stroke();
  const kx = j.x + Math.max(-1, Math.min(1, axis)) * (j.r - j.knob - 2);
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.beginPath();
  g.arc(j.x, j.y, j.knob, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = GOLD;
  g.beginPath();
  g.arc(kx, j.y, j.knob * 0.72, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(60,42,12,0.55)';
  g.beginPath();
  g.arc(kx, j.y, j.knob * 0.38, 0, Math.PI * 2);
  g.fill();
  g.font = `600 11px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillText('MOVE', j.x, j.y + j.r + 18);

  // Jump.
  const jb = TOUCH.jump;
  buttonCircle(g, jb, 'rgba(116,196,150,0.22)', 'rgba(146,235,180,0.8)', false);
  glyph(g, 'jump', jb.x, jb.y, 40, '#dff7e6');
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.font = `700 11px ${FONT}`;
  g.fillText('JUMP', jb.x, jb.y + jb.r + 16);

  // Mine / place.
  const ab = TOUCH.action;
  const active = game.buildMode;
  buttonCircle(g, ab, active ? 'rgba(255,196,90,0.26)' : 'rgba(120,180,255,0.2)', active ? 'rgba(255,220,140,0.95)' : 'rgba(170,215,255,0.85)', false);
  if (active) {
    const key = game.selected();
    if (key) drawBlockIcon(g, key, ab.x - 16, ab.y - 22, 32);
    else glyph(g, 'build', ab.x, ab.y, 38, '#ffe8b0');
  } else {
    g.save();
    g.translate(ab.x, ab.y + 2);
    g.rotate(-0.5);
    drawItemIcon(g, game.pick() ? pickKey(game) : 'wood_pick', -18, -22, 36);
    g.restore();
  }
  g.textAlign = 'center';
  g.font = `700 11px ${FONT}`;
  g.fillStyle = active ? GOLD : 'rgba(220,236,255,0.85)';
  g.fillText(active ? 'PLACE' : 'MINE', ab.x, ab.y + ab.r + 16);

  // Build toggle.
  const bb = TOUCH.build;
  buttonCircle(g, bb, active ? 'rgba(255,211,110,0.3)' : 'rgba(8,12,20,0.45)', active ? GOLD : 'rgba(255,255,255,0.4)', true);
  glyph(g, 'build', bb.x, bb.y, 30, active ? '#2a1e08' : '#efe6d2');
  g.fillStyle = active ? GOLD : 'rgba(255,255,255,0.55)';
  g.font = `700 10px ${FONT}`;
  g.fillText('BUILD', bb.x, bb.y + bb.r + 14);

  // Eat.
  const eb = TOUCH.eat;
  buttonCircle(g, eb, 'rgba(8,12,20,0.45)', 'rgba(255,255,255,0.32)', true);
  glyph(g, 'eat', eb.x, eb.y, 30, '#ffd9a0');
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.font = `700 10px ${FONT}`;
  g.fillText('EAT', eb.x, eb.y + eb.r + 14);
  g.restore();
}

function pickKey(game) {
  const list = game.inventory.entries();
  for (const [key, n] of list) {
    if (n > 0 && ITEMS[key] && ITEMS[key].tool === 'pick') return key;
  }
  return 'wood_pick';
}

function buttonCircle(g, c, fill, stroke, solid) {
  g.beginPath();
  g.arc(c.x, c.y, c.r, 0, Math.PI * 2);
  g.fillStyle = solid ? fill : fill;
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = stroke;
  g.stroke();
}

function hud(g, game, options) {
  const hp = Math.ceil(game.player.health / 10);
  const hunger = Math.ceil(game.player.hunger / 10);
  // Health and hunger plate.
  g.fillStyle = 'rgba(8,11,20,0.55)';
  rr(g, 16, 16, 330, 84, 16);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.08)';
  g.lineWidth = 1;
  g.stroke();
  for (let i = 0; i < 10; i += 1) heart(g, 78 + i * 26, 40, 10, i < hp, false);
  for (let i = 0; i < 10; i += 1) drumstick(g, 78 + i * 26, 70, 9, i < hunger);
  g.textAlign = 'left';
  g.font = `700 9px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillText('HEALTH', 20, 44);
  g.fillText('HUNGER', 20, 74);

  clockFace(g, game);
  const surface = game.world.surfaceAt(game.player.x);
  const depth = Math.max(0, Math.floor(game.player.y - surface));
  chip(g, VIEW.width / 2 - 62, 82, 124, 24, depth > 0 ? `${depth} m deep` : 'On the surface', depth > 0 ? '#bfe3ff' : 'rgba(255,255,255,0.7)');

  // Quick buttons.
  const b = hudButtons();
  for (const [key, c] of Object.entries(b)) {
    if (key === 'eat' || key === 'build') continue;
    buttonCircle(g, c, 'rgba(8,11,20,0.55)', 'rgba(255,255,255,0.22)', true);
    glyph(g, key, c.x, c.y, 28, '#e9e2d2');
  }

  // Equipped gear.
  const pick = game.pick();
  const sword = game.sword();
  const armor = game.armor();
  const y = 112;
  g.textAlign = 'left';
  g.font = `600 12px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.45)';
  g.fillText('GEAR', 20, y);
  const gear = [
    pick ? `Pick ${pick.tier}` : 'Bare hands',
    sword ? sword.name : 'No blade',
    armor ? armor.name : 'No armor',
  ];
  gear.forEach((text, i) => {
    g.fillStyle = i === 0 ? 'rgba(180,220,255,0.8)' : i === 1 ? 'rgba(255,210,170,0.8)' : 'rgba(200,255,210,0.75)';
    g.font = `600 12px ${FONT}`;
    g.fillText(text, 20, y + 20 + i * 17);
  });

  hotbar(g, game);
  touchControls(g, game, options);

  // Notes, rising from the player's head.
  g.textAlign = 'center';
  const notes = game.notes.slice(-3);
  notes.forEach((note, i) => {
    const alpha = Math.min(1, note.life / 0.7);
    g.globalAlpha = alpha;
    const w = g.measureText(note.text).width + 40;
    g.fillStyle = 'rgba(8,11,20,0.72)';
    rr(g, VIEW.width / 2 - w / 2, 146 + i * 34, w, 28, 10);
    g.fill();
    g.fillStyle = INK;
    g.font = `600 14px ${FONT}`;
    g.fillText(note.text, VIEW.width / 2, 165 + i * 34);
  });
  g.globalAlpha = 1;

  // Build mode banner.
  if (game.buildMode) {
    g.textAlign = 'center';
    g.font = `700 14px ${FONT}`;
    g.fillStyle = GOLD;
    g.fillText(`BUILD MODE — ${game.selected() ? game.itemName(game.selected()) : 'nothing selected'}`, VIEW.width / 2, TOUCH.hotbar.y - 26);
  }
}

// ---------------------------------------------------------------- panels

function titleScreen(g, game) {
  g.save();
  const grad = g.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, 'rgba(6,9,18,0.66)');
  grad.addColorStop(0.42, 'rgba(6,9,18,0.28)');
  grad.addColorStop(0.75, 'rgba(6,9,18,0.48)');
  grad.addColorStop(1, 'rgba(6,9,18,0.82)');
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW.width, VIEW.height);

  // Floating blocks around the logo.
  const t = performance.now() / 1000;
  const floaters = [
    ['grass', 180, 220, 62, 0], ['stone', 1080, 190, 50, 1.2], ['diamond', 990, 380, 44, 2.4],
    ['wood', 250, 400, 48, 3.1], ['sand', 1140, 470, 40, 1.8], ['torch', 900, 130, 40, 2.7],
    ['plank', 330, 150, 44, 0.9], ['gold', 210, 500, 38, 2.1],
  ];
  for (const [key, x, y, size, phase] of floaters) {
    const bob = Math.sin(t * 1.1 + phase) * 12;
    g.globalAlpha = 0.55;
    g.save();
    g.translate(x, y + bob);
    g.rotate(Math.sin(t * 0.5 + phase) * 0.08);
    if (key === 'diamond' || key === 'gold') drawItemIcon(g, key, -size / 2, -size / 2, size);
    else drawBlockIcon(g, key, -size / 2, -size / 2, size);
    g.restore();
    g.globalAlpha = 1;
  }

  g.textAlign = 'center';
  g.font = `800 96px ${FONT}`;
  g.fillStyle = 'rgba(0,0,0,0.42)';
  g.fillText('BLOCKBOUND', VIEW.width / 2 + 7, 305);
  g.fillStyle = '#f5ecd6';
  g.fillText('BLOCKBOUND', VIEW.width / 2, 298);
  g.font = `800 30px ${FONT}`;
  g.fillStyle = 'rgba(255,211,110,0.92)';
  g.fillText('BUILD ANYTHING. EXPLORE EVERYTHING. SURVIVE TOGETHER.', VIEW.width / 2, 348);

  g.font = `500 17px ${FONT}`;
  g.fillStyle = 'rgba(244,239,226,0.82)';
  g.fillText('A side-on sandbox of blocks, caves, crops and long nights.', VIEW.width / 2, 396);
  g.fillStyle = 'rgba(244,239,226,0.62)';
  g.font = `500 14px ${FONT}`;
  g.fillText('Mine the land. Smelt a pick. Build a home before dark. Whatever you do next is yours.', VIEW.width / 2, 422);

  const hasSave = game.hasSave ? game.hasSave() : false;
  const newBtn = hasSave ? { x: 366, y: 486, w: 250, h: 62 } : { x: 515, y: 486, w: 250, h: 62 };
  const contBtn = { x: 664, y: 486, w: 250, h: 62 };
  button(g, newBtn, hasSave ? 'NEW WORLD' : 'PLAY', GOLD, false);
  if (hasSave) button(g, contBtn, 'CONTINUE', '#8fe3a4', true);
  g.textAlign = 'center';
  g.font = `500 13px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.46)';
  g.fillText('TOUCH  ·  stick to walk, JUMP, hold MINE, BUILD to place, tap the bag to craft', VIEW.width / 2, 580);
  g.fillText('KEYBOARD  ·  WASD move, Space jump, hold click mine, right click place, E bag, C craft, 1-9 hotbar', VIEW.width / 2, 604);
  g.fillStyle = 'rgba(255,211,110,0.55)';
  g.font = `600 13px ${FONT}`;
  g.fillText(`Seed ${game.seed}${game.best ? `  ·  best run: day ${game.best}` : ''}`, VIEW.width / 2, 646);
  g.font = `500 11px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.28)';
  g.fillText('Every block is yours to break and rebuild. No story but the one you make.', VIEW.width / 2, 680);
  g.restore();
}

function button(g, r, label, color, ghost = false) {
  g.save();
  g.fillStyle = ghost ? 'rgba(8,11,20,0.55)' : 'rgba(255,211,110,0.16)';
  rr(g, r.x, r.y, r.w, r.h, 14);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.stroke();
  g.textAlign = 'center';
  g.font = `700 19px ${FONT}`;
  g.fillStyle = color;
  g.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 7);
  g.restore();
}

function closeButton(g, r) {
  g.fillStyle = 'rgba(255,255,255,0.08)';
  rr(g, r.x, r.y, r.w, r.h, 10);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.3)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(r.x + 12, r.y + 12);
  g.lineTo(r.x + r.w - 12, r.y + r.h - 12);
  g.moveTo(r.x + r.w - 12, r.y + 12);
  g.lineTo(r.x + 12, r.y + r.h - 12);
  g.stroke();
}

function costText(game, recipe) {
  return Object.entries(recipe.needs).map(([key, n]) => `${game.itemName(key)} ${game.inventory.count(key)}/${n}`).join('  ');
}

function craftingPanel(g, game) {
  panelBox(g, CRAFT_RECT);
  const page = game.uiPage ?? 0;
  const pages = Math.max(1, Math.ceil(RECIPES.length / CRAFT_PAGE));
  closeButton(g, craftClose());
  g.textAlign = 'left';
  g.font = `700 13px ${FONT}`;
  g.fillStyle = 'rgba(143,227,164,0.9)';
  g.fillText('THE WORKBENCH', CRAFT_RECT.x + 28, CRAFT_RECT.y + 34);
  g.font = `800 32px ${FONT}`;
  g.fillStyle = INK;
  g.fillText('Craft', CRAFT_RECT.x + 28, CRAFT_RECT.y + 72);
  const table = game.stationNear('table');
  const furnace = game.stationNear('furnace');
  g.textAlign = 'right';
  g.font = `600 13px ${FONT}`;
  g.fillStyle = table ? GREEN : 'rgba(255,255,255,0.42)';
  g.fillText(table ? 'Crafting table nearby' : 'No crafting table nearby', CRAFT_RECT.x + CRAFT_RECT.w - 80, CRAFT_RECT.y + 36);
  g.fillStyle = furnace ? '#ffb877' : 'rgba(255,255,255,0.42)';
  g.fillText(furnace ? 'Furnace nearby' : 'No furnace nearby', CRAFT_RECT.x + CRAFT_RECT.w - 80, CRAFT_RECT.y + 58);

  const rows = craftRows();
  rows.forEach((r, i) => {
    const index = page * CRAFT_PAGE + i;
    const recipe = RECIPES[index];
    if (!recipe) return;
    const state = recipeState(game, recipe);
    const can = state.available;
    g.fillStyle = can ? 'rgba(143,227,164,0.11)' : 'rgba(255,255,255,0.035)';
    rr(g, r.x, r.y, r.w, r.h, 12);
    g.fill();
    g.strokeStyle = can ? 'rgba(143,227,164,0.42)' : 'rgba(255,255,255,0.08)';
    g.lineWidth = 1.4;
    g.stroke();
    const outKey = Object.keys(recipe.out)[0];
    itemGridIcon(g, outKey, r.x + 12, r.y + 14, 46);
    g.textAlign = 'left';
    g.font = `700 16px ${FONT}`;
    g.fillStyle = can ? INK : 'rgba(255,255,255,0.6)';
    g.fillText(recipe.name, r.x + 68, r.y + 28);
    g.font = `500 11px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.44)';
    g.fillText(recipe.note, r.x + 68, r.y + 46);
    g.font = `600 12px ${FONT}`;
    const cost = costText(game, recipe);
    g.fillStyle = state.missing.length ? '#e8a0a0' : 'rgba(200,240,205,0.85)';
    g.fillText(cost, r.x + 68, r.y + 66);
    if (recipe.station) {
      const label = recipe.station === 'table' ? 'TABLE' : 'FURNACE';
      g.font = `700 10px ${FONT}`;
      const w = label.length * 7 + 14;
      g.fillStyle = state.station ? 'rgba(143,227,164,0.16)' : 'rgba(232,160,160,0.12)';
      rr(g, r.x + r.w - w - 12, r.y + 12, w, 20, 6);
      g.fill();
      g.fillStyle = state.station ? GREEN : '#e8a0a0';
      g.textAlign = 'center';
      g.fillText(label, r.x + r.w - 12 - w / 2, r.y + 26);
    }
    g.textAlign = 'right';
    g.font = `600 11px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.4)';
    g.fillText(`${Object.values(recipe.out)[0]}x`, r.x + r.w - 14, r.y + 60);
  });

  // Pager.
  g.textAlign = 'center';
  g.font = `600 13px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.5)';
  const py = CRAFT_RECT.y + CRAFT_RECT.h - 42;
  g.fillText('◀', CRAFT_RECT.x + 70, py + 12);
  g.fillText('▶', CRAFT_RECT.x + 166, py + 12);
  g.fillStyle = 'rgba(255,255,255,0.4)';
  g.fillText(`${page + 1} / ${pages}`, CRAFT_RECT.x + 290, py + 8);
  g.textAlign = 'left';
  g.font = `500 12px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.36)';
  g.fillText('Tap a recipe to craft it. Tools and armor need a crafting table; cooking needs a furnace.', CRAFT_RECT.x + 28, py + 8);
}

function bagPanel(g, game) {
  panelBox(g, BAG_RECT);
  closeButton(g, { x: BAG_RECT.x + BAG_RECT.w - 62, y: BAG_RECT.y + 14, w: 44, h: 44 });
  g.textAlign = 'left';
  g.font = `700 13px ${FONT}`;
  g.fillStyle = 'rgba(180,220,255,0.9)';
  g.fillText('THE PACK', BAG_RECT.x + 28, BAG_RECT.y + 36);
  g.font = `800 32px ${FONT}`;
  g.fillStyle = INK;
  g.fillText('Inventory', BAG_RECT.x + 28, BAG_RECT.y + 74);
  const pick = game.pick();
  const sword = game.sword();
  const armor = game.armor();
  g.textAlign = 'right';
  g.font = `600 13px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillText(`Pick: ${pick ? pick.name : 'bare hands'}   ·   Blade: ${sword ? sword.name : 'none'}   ·   Armor: ${armor ? armor.name : 'none'}`, BAG_RECT.x + BAG_RECT.w - 28, BAG_RECT.y + 44);
  g.fillStyle = 'rgba(255,255,255,0.38)';
  g.font = `500 12px ${FONT}`;
  g.fillText('Everything stacks. Place blocks from the hotbar; tools are used automatically.', BAG_RECT.x + BAG_RECT.w - 28, BAG_RECT.y + 66);

  const slots = bagSlots();
  const entries = game.inventory.entries().filter(([, n]) => n > 0);
  slots.forEach((slot, i) => {
    const entry = entries[i];
    g.fillStyle = entry ? 'rgba(255,255,255,0.055)' : 'rgba(255,255,255,0.018)';
    rr(g, slot.x, slot.y, slot.w, slot.h, 10);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.07)';
    g.lineWidth = 1;
    g.stroke();
    if (!entry) return;
    const [key, n] = entry;
    itemGridIcon(g, key, slot.x + 8, slot.y + 7, 38);
    g.textAlign = 'right';
    g.font = `700 13px ${FONT}`;
    g.fillStyle = GOLD;
    g.fillText(String(n), slot.x + slot.w - 8, slot.y + 22);
    g.textAlign = 'left';
    g.font = `600 11px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.7)';
    const name = game.itemName(key);
    g.fillText(name.length > 15 ? `${name.slice(0, 14)}…` : name, slot.x + 8, slot.y + slot.h - 10);
  });

  // Eat button and hotbar reminder.
  g.fillStyle = 'rgba(255,211,110,0.12)';
  rr(g, BAG_RECT.x + 26, BAG_RECT.y + BAG_RECT.h - 56, 190, 38, 10);
  g.fill();
  g.strokeStyle = 'rgba(255,211,110,0.4)';
  g.stroke();
  g.textAlign = 'center';
  g.font = `600 14px ${FONT}`;
  g.fillStyle = GOLD;
  g.fillText('EAT BEST FOOD', BAG_RECT.x + 121, BAG_RECT.y + BAG_RECT.h - 31);
  g.textAlign = 'left';
  g.font = `500 12px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.36)';
  g.fillText('Close: tap outside, the X, or press E.', BAG_RECT.x + 240, BAG_RECT.y + BAG_RECT.h - 32);
}

function pauseScreen(g, game) {
  const r = PAUSE_RECT;
  panelBox(g, r);
  g.textAlign = 'center';
  g.font = `800 40px ${FONT}`;
  g.fillStyle = INK;
  g.fillText('Paused', r.x + r.w / 2, r.y + 74);
  g.font = `500 13px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillText(`Day ${game.day} · ${game.clockText()} · ${game.world.biomeAt(game.player.x)}`, r.x + r.w / 2, r.y + 96);
  button(g, { x: r.x + 60, y: r.y + 120, w: r.w - 120, h: 54 }, 'RESUME', GOLD);
  button(g, { x: r.x + 60, y: r.y + 188, w: r.w - 120, h: 54 }, 'SAVE NOW', GREEN, true);
  button(g, { x: r.x + 60, y: r.y + 256, w: r.w - 120, h: 54 }, 'SAVE & TITLE', '#c9d6ea', true);
  g.font = `500 11px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.36)';
  g.fillText('THE WORLD SAVES BY ITSELF EVERY FEW SECONDS', r.x + r.w / 2, r.y + 340);
}

function deathScreen(g, game) {
  g.fillStyle = 'rgba(8,6,12,0.72)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.textAlign = 'center';
  g.fillStyle = '#e07571';
  g.font = `800 62px ${FONT}`;
  g.fillText('NIGHT TOOK YOU', VIEW.width / 2, 280);
  g.fillStyle = INK;
  g.font = `600 18px ${FONT}`;
  g.fillText('Everything you built is still standing.', VIEW.width / 2, 322);
  g.font = `500 15px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.fillText(`${game.stats.mined} blocks mined · ${game.stats.placed} placed · ${game.stats.kills} creatures met · day ${game.day}`, VIEW.width / 2, 372);
  g.fillStyle = 'rgba(255,255,255,0.45)';
  g.fillText(`Seed ${game.seed}`, VIEW.width / 2, 398);
  button(g, { x: 540, y: 480, w: 200, h: 58 }, 'RESPAWN', GOLD);
  g.font = `500 12px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillText('Respawn at the trailhead. Your bag comes with you.', VIEW.width / 2, 570);
}

function orientationHint(g) {
  // A gentle nudge on portrait phones; the game still runs and touches.
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw / vh > 0.95) return;
  g.save();
  g.fillStyle = 'rgba(6,9,18,0.92)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.textAlign = 'center';
  g.fillStyle = GOLD;
  g.font = `800 40px ${FONT}`;
  g.fillText('BLOCKBOUND', VIEW.width / 2, 300);
  g.fillStyle = INK;
  g.font = `600 22px ${FONT}`;
  g.fillText('Turn your phone sideways to play.', VIEW.width / 2, 350);
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.font = `500 15px ${FONT}`;
  g.fillText('Touch controls are on screen: stick to walk, JUMP, hold MINE, BUILD to place.', VIEW.width / 2, 390);
  g.fillText('Tap the bag and workbench buttons at the top right to craft.', VIEW.width / 2, 416);
  const p = (performance.now() / 900) % 1;
  g.save();
  g.translate(VIEW.width / 2, 470);
  g.rotate(Math.sin(p * Math.PI * 2) * 0.5);
  g.strokeStyle = 'rgba(255,211,110,0.7)';
  g.lineWidth = 4;
  rr(g, -34, -52, 68, 104, 10);
  g.stroke();
  g.restore();
  g.restore();
}

export function drawUI(g, game, options = {}) {
  orientationHint(g);
  if (game.mode === 'title') {
    titleScreen(g, game);
    return;
  }
  if (game.mode !== 'dead') hud(g, game, options);
  if (game.panel === 'bag') bagPanel(g, game);
  if (game.panel === 'craft') craftingPanel(g, game);
  if (game.mode === 'paused') pauseScreen(g, game);
  if (game.mode === 'dead') deathScreen(g, game);
}

export function itemNameGeneric(key) {
  if (BLOCKS[BLOCK_BY_KEY[key]]) return BLOCKS[BLOCK_BY_KEY[key]].name;
  return ITEMS[key] ? ITEMS[key].name : key;
}
