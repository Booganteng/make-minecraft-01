// Everything laid over the world: the HUD (hearts, sunstones, clock, hotbar, tools), the workbench
// panel, and the title, pause, victory and defeat screens. It only reads the game and paints; the
// layout it defines for the recipe rows is also what the loop hit-tests.
import {
  BLOCKS, HOTBAR, ITEM_COLORS, PLAYER, RECIPES, SUNSTONES, VIEW,
} from './config.js';
import { BLOCK_BY_KEY, countOf, itemName } from './crafting.js';
import { formatPhase } from './daynight.js';
import { MODE_WON } from './game.js';

export const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif';
export const SERIF = 'Georgia, "Palatino Linotype", "Book Antiqua", serif';
export const INK = '#f3ecdc';
export const GOLD = '#ffd36e';
export const TEAL = '#7fe3d4';
export const PANEL = 'rgba(10,13,24,0.84)';

/** The workbench panel's geometry, shared by the painter and the click hit-test. */
export const CRAFT = { x: 250, y: 78, w: 780, h: 574, rowTop: 190, rowH: 70, rowGap: 6 };

export function recipeRect(index) {
  return { x: CRAFT.x + 26, y: CRAFT.rowTop + index * (CRAFT.rowH + CRAFT.rowGap), w: CRAFT.w - 52, h: CRAFT.rowH };
}

/** Which recipe row a screen point falls on, or -1. */
export function recipeAt(mx, my) {
  if (mx < CRAFT.x || mx > CRAFT.x + CRAFT.w || my < CRAFT.rowTop || my > CRAFT.y + CRAFT.h) return -1;
  for (let i = 0; i < RECIPES.length; i += 1) {
    const r = recipeRect(i);
    if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) return i;
  }
  return -1;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function heart(g, cx, cy, size, filled) {
  g.beginPath();
  g.moveTo(cx, cy + size * 0.32);
  g.bezierCurveTo(cx - size, cy - size * 0.28, cx - size * 0.52, cy - size * 0.86, cx, cy - size * 0.28);
  g.bezierCurveTo(cx + size * 0.52, cy - size * 0.86, cx + size, cy - size * 0.28, cx, cy + size * 0.32);
  g.closePath();
  g.fillStyle = filled ? '#e4574f' : 'rgba(255,255,255,0.14)';
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = filled ? '#ffb2a6' : 'rgba(255,255,255,0.22)';
  g.stroke();
}

function diamond(g, cx, cy, r, fill, stroke) {
  g.beginPath();
  g.moveTo(cx, cy - r);
  g.lineTo(cx + r * 0.78, cy);
  g.lineTo(cx, cy + r);
  g.lineTo(cx - r * 0.78, cy);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.lineWidth = 2;
    g.strokeStyle = stroke;
    g.stroke();
  }
}

/** A small picture of an item or block for the hotbar, recipe rows and counters. */
export function drawIcon(g, key, x, y, size) {
  if (key === 'pick') {
    g.strokeStyle = ITEM_COLORS.pick;
    g.lineWidth = Math.max(2, size * 0.12);
    g.beginPath();
    g.moveTo(x + size * 0.24, y + size * 0.82);
    g.lineTo(x + size * 0.66, y + size * 0.3);
    g.stroke();
    g.strokeStyle = '#c7d2e2';
    g.beginPath();
    g.arc(x + size * 0.58, y + size * 0.4, size * 0.3, Math.PI * 1.05, Math.PI * 1.95);
    g.stroke();
    return;
  }
  if (key === 'blade') {
    g.fillStyle = ITEM_COLORS.blade;
    g.beginPath();
    g.moveTo(x + size * 0.7, y + size * 0.12);
    g.lineTo(x + size * 0.84, y + size * 0.2);
    g.lineTo(x + size * 0.36, y + size * 0.78);
    g.lineTo(x + size * 0.22, y + size * 0.68);
    g.closePath();
    g.fill();
    g.strokeStyle = '#6b4a2a';
    g.lineWidth = size * 0.12;
    g.beginPath();
    g.moveTo(x + size * 0.24, y + size * 0.8);
    g.lineTo(x + size * 0.4, y + size * 0.94);
    g.stroke();
    return;
  }
  if (key === 'stick') {
    g.strokeStyle = ITEM_COLORS.stick;
    g.lineWidth = Math.max(2, size * 0.14);
    g.beginPath();
    g.moveTo(x + size * 0.26, y + size * 0.84);
    g.lineTo(x + size * 0.74, y + size * 0.18);
    g.stroke();
    return;
  }
  if (key === 'sunstone') {
    g.save();
    g.shadowColor = '#ffd36e';
    g.shadowBlur = size * 0.5;
    diamond(g, x + size / 2, y + size / 2, size * 0.34, '#ffdf8f', '#fff4cf');
    g.restore();
    return;
  }
  const id = BLOCK_BY_KEY[key];
  if (id === undefined) return;
  const block = BLOCKS[id];
  g.fillStyle = block.color;
  roundRect(g, x, y, size, size, Math.max(2, size * 0.12));
  g.fill();
  if (block.kind === 'lantern') {
    g.fillStyle = '#ffe2a0';
    roundRect(g, x + size * 0.28, y + size * 0.26, size * 0.44, size * 0.48, size * 0.1);
    g.fill();
    g.strokeStyle = block.color;
    g.lineWidth = size * 0.08;
    g.strokeRect(x + size * 0.18, y + size * 0.16, size * 0.64, size * 0.68);
    return;
  }
  if (block.kind === 'crystal') {
    diamond(g, x + size / 2, y + size / 2, size * 0.3, '#9fe4ff', '#e3f8ff');
    return;
  }
  g.fillStyle = block.top ?? block.color;
  g.fillRect(x + size * 0.12, y + size * 0.12, size * 0.76, size * 0.22);
}

function clockFace(g, info, cx, cy, r) {
  g.save();
  g.fillStyle = 'rgba(8,11,20,0.55)';
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = info.isNight ? 'rgba(150,170,255,0.45)' : 'rgba(255,212,122,0.5)';
  g.lineWidth = 2;
  g.stroke();
  const frac = Math.max(0, Math.min(1, info.phaseProgress));
  const angle = -Math.PI / 2 + Math.PI * 2 * frac;
  g.beginPath();
  g.arc(cx, cy, r - 5, -Math.PI / 2, angle);
  g.strokeStyle = info.isNight ? '#9fb4ff' : GOLD;
  g.lineWidth = 4;
  g.stroke();
  const mx = cx + Math.cos(angle) * (r - 5);
  const my = cy + Math.sin(angle) * (r - 5);
  g.fillStyle = info.isNight ? '#cdd8ff' : '#ffe6a3';
  g.beginPath();
  g.arc(mx, my, 4.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.font = `600 12px ${FONT}`;
  g.fillText(formatPhase(info), cx, cy + r + 16);
  g.restore();
}

export function drawHud(g, game) {
  const { run, player, world } = game;
  const info = game.info();
  // Hearts and sunstones, top left.
  g.save();
  g.fillStyle = 'rgba(8,11,20,0.5)';
  roundRect(g, 18, 16, 352, 84, 14);
  g.fill();
  const full = Math.ceil(run.hp / 20);
  for (let i = 0; i < 5; i += 1) heart(g, 46 + i * 34, 44, 13, i < full);
  g.textAlign = 'left';
  g.font = `600 15px ${FONT}`;
  g.fillStyle = info.isNight ? '#b9c6ff' : INK;
  g.fillText(info.label, 30, 76);
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.font = `13px ${FONT}`;
  g.fillText(`${run.nights} night${run.nights === 1 ? '' : 's'} out`, 108, 76);
  // Sunstones.
  const carried = countOf(run.inventory, 'sunstone');
  for (let i = 0; i < SUNSTONES; i += 1) {
    diamond(g, 214 + i * 28, 40, 10, i < run.delivered ? '#ffd36e' : 'rgba(255,255,255,0.07)', i < run.delivered ? '#fff0bf' : 'rgba(255,255,255,0.24)');
  }
  g.fillStyle = INK;
  g.font = `600 13px ${FONT}`;
  g.fillText('Sunforge', 190, 76);
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.font = `600 12px ${FONT}`;
  g.fillText(`${run.delivered}/${SUNSTONES} · carrying ${carried}`, 264, 76);
  // Depth and clock.
  clockFace(g, info, VIEW.width - 54, 54, 28);
  const surface = world.state.surface[Math.floor(player.centerX())] ?? 0;
  const depth = Math.max(0, Math.floor(player.centerY() - surface));
  g.textAlign = 'right';
  g.font = `600 14px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.fillText(`${depth} m deep`, VIEW.width - 110, 62);
  g.fillStyle = 'rgba(255,255,255,0.45)';
  g.font = `12px ${FONT}`;
  g.fillText(run.hp > 0 ? `${run.hp} / ${PLAYER.maxHp}` : '', VIEW.width - 110, 82);
  g.restore();

  // Hotbar.
  const slotW = 58;
  const gap = 7;
  const total = HOTBAR.length * slotW + (HOTBAR.length - 1) * gap;
  const hx = (VIEW.width - total) / 2;
  const hy = VIEW.height - 78;
  g.save();
  g.fillStyle = 'rgba(8,11,20,0.62)';
  roundRect(g, hx - 10, hy - 10, total + 20, 78, 12);
  g.fill();
  HOTBAR.forEach((key, i) => {
    const x = hx + i * (slotW + gap);
    const selected = i === run.slot;
    g.fillStyle = selected ? 'rgba(255,211,110,0.18)' : 'rgba(255,255,255,0.06)';
    roundRect(g, x, hy, slotW, slotW, 8);
    g.fill();
    g.strokeStyle = selected ? GOLD : 'rgba(255,255,255,0.16)';
    g.lineWidth = selected ? 2.5 : 1;
    g.stroke();
    drawIcon(g, key, x + 11, hy + 10, 36);
    const n = countOf(run.inventory, key);
    g.textAlign = 'right';
    g.font = `600 13px ${FONT}`;
    g.fillStyle = n > 0 ? INK : 'rgba(255,255,255,0.3)';
    g.fillText(String(n), x + slotW - 6, hy + slotW - 5);
    g.textAlign = 'left';
    g.font = `10px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.4)';
    g.fillText(String(i + 1), x + 6, hy + 13);
  });

  // Tools carried, bottom left.
  const tools = ['pick', 'blade'].filter((t) => countOf(run.inventory, t) > 0);
  if (tools.length) {
    tools.forEach((t, i) => {
      g.fillStyle = 'rgba(8,11,20,0.55)';
      roundRect(g, 18 + i * 54, VIEW.height - 66, 46, 46, 8);
      g.fill();
      drawIcon(g, t, 23 + i * 54, VIEW.height - 61, 36);
    });
  }
  g.textAlign = 'right';
  g.font = `13px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillText('A/D move · Space jump · hold LMB mine · RMB build · E craft · F forge · P pause', VIEW.width - 20, VIEW.height - 20);
  g.restore();

  // The message line (the workbench panel covers it while open).
  if (run.message && run.messageTime > 0 && !run.crafting) {
    const alpha = Math.min(1, run.messageTime / 0.6);
    g.save();
    g.globalAlpha = alpha;
    g.textAlign = 'center';
    g.font = `600 18px ${FONT}`;
    const w = g.measureText(run.message).width + 40;
    g.fillStyle = 'rgba(8,11,20,0.78)';
    roundRect(g, VIEW.width / 2 - w / 2, 112, w, 38, 10);
    g.fill();
    g.fillStyle = INK;
    g.fillText(run.message, VIEW.width / 2, 138);
    g.restore();
  }

  if (game.nearForge() && run.delivered < SUNSTONES) {
    g.save();
    g.textAlign = 'center';
    g.font = `600 15px ${FONT}`;
    g.fillStyle = GOLD;
    const text = countOf(run.inventory, 'sunstone') > 0 ? 'Press F to set sunstone in the Sunforge' : 'The Sunforge is cold — bring sunstone from the deep';
    g.fillText(text, VIEW.width / 2, VIEW.height - 104);
    g.restore();
  }
}

export function drawCraftPanel(g, game) {
  const { run } = game;
  g.save();
  g.fillStyle = 'rgba(4,6,12,0.55)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.fillStyle = PANEL;
  roundRect(g, CRAFT.x, CRAFT.y, CRAFT.w, CRAFT.h, 18);
  g.fill();
  g.strokeStyle = 'rgba(255,211,110,0.35)';
  g.lineWidth = 2;
  g.stroke();

  g.textAlign = 'left';
  g.font = `600 13px ${FONT}`;
  g.fillStyle = 'rgba(127,227,212,0.9)';
  g.fillText('THE WORKBENCH', CRAFT.x + 28, CRAFT.y + 40);
  g.font = `700 30px ${SERIF}`;
  g.fillStyle = INK;
  g.fillText('Craft', CRAFT.x + 28, CRAFT.y + 76);
  g.textAlign = 'right';
  g.font = `13px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillText('click a recipe · E to close', CRAFT.x + CRAFT.w - 28, CRAFT.y + 46);

  RECIPES.forEach((recipe, i) => {
    const r = recipeRect(i);
    const affordable = Object.entries(recipe.needs).every(([key, n]) => countOf(run.inventory, key) >= n);
    g.fillStyle = affordable ? 'rgba(127,227,212,0.12)' : 'rgba(255,255,255,0.04)';
    roundRect(g, r.x, r.y, r.w, r.h, 10);
    g.fill();
    g.strokeStyle = affordable ? 'rgba(127,227,212,0.4)' : 'rgba(255,255,255,0.08)';
    g.lineWidth = 1;
    g.stroke();

    const outKey = Object.keys(recipe.out)[0];
    drawIcon(g, outKey, r.x + 14, r.y + 14, 42);
    g.textAlign = 'left';
    g.font = `600 17px ${FONT}`;
    g.fillStyle = affordable ? INK : 'rgba(255,255,255,0.62)';
    g.fillText(recipe.name, r.x + 72, r.y + 30);
    g.font = `12px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.46)';
    g.fillText(recipe.note, r.x + 72, r.y + 50);

    // Cost, right side, laid out left to right in the recipe's own order.
    g.font = `600 14px ${FONT}`;
    g.textAlign = 'left';
    const costs = Object.entries(recipe.needs).map(([key, n]) => {
      const have = countOf(run.inventory, key);
      return { text: `${itemName(key)} ${have}/${n}`, ok: have >= n };
    });
    const costGap = 18;
    const costWidth = costs.reduce((sum, c) => sum + g.measureText(c.text).width, 0) + Math.max(0, costs.length - 1) * costGap;
    let cx = r.x + r.w - 14 - costWidth;
    for (const cost of costs) {
      g.fillStyle = cost.ok ? '#bfe8c8' : '#e7a0a0';
      g.fillText(cost.text, cx, r.y + 30);
      cx += g.measureText(cost.text).width + costGap;
    }
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.font = `12px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(`makes ${itemName(outKey)} ×${recipe.out[outKey]}`, r.x + r.w - 14, r.y + 52);
  });
  g.restore();
}

export function drawTitle(g, best) {
  g.save();
  const grad = g.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, 'rgba(8,10,20,0.72)');
  grad.addColorStop(0.55, 'rgba(8,10,20,0.34)');
  grad.addColorStop(1, 'rgba(8,10,20,0.82)');
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW.width, VIEW.height);

  g.textAlign = 'center';
  g.fillStyle = 'rgba(127,227,212,0.92)';
  g.font = `600 14px ${FONT}`;
  g.fillText('A VOXEL WORLD, CUT OPEN ACROSS', VIEW.width / 2, 176);
  g.fillStyle = INK;
  g.font = `700 104px ${SERIF}`;
  g.fillText('Duskhollow', VIEW.width / 2, 280);
  g.fillStyle = 'rgba(255,211,110,0.9)';
  g.font = `600 22px ${FONT}`;
  g.fillText('Mine sideways and down. Build up. Hold the light until dawn.', VIEW.width / 2, 330);

  g.fillStyle = 'rgba(255,255,255,0.76)';
  g.font = `16px ${FONT}`;
  const lines = [
    'This valley is a slice, seen from the side — a whole voxel world one block deep.',
    'Break blocks left, right and down. Raise towers and walls. Craft a pick and a blade.',
    'Night brings the hollows. Lanterns burn them back. Fill the Sunforge with three sunstones.',
  ];
  lines.forEach((line, i) => g.fillText(line, VIEW.width / 2, 388 + i * 27));

  const pulse = 0.65 + Math.sin(performance.now() / 380) * 0.3;
  g.globalAlpha = pulse;
  g.fillStyle = GOLD;
  g.font = `600 24px ${FONT}`;
  g.fillText('Click or press Space to begin', VIEW.width / 2, 512);
  g.globalAlpha = 1;

  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.font = `14px ${FONT}`;
  g.fillText('A/D or arrows walk · Space jump · hold left click to mine · right click to build · 1-7 blocks', VIEW.width / 2, 566);
  g.fillText('E workbench · F Sunforge · P pause · M mute', VIEW.width / 2, 590);
  if (best > 0) {
    g.fillStyle = GOLD;
    g.font = `600 15px ${FONT}`;
    g.fillText(`Best escape ${formatTime(best)}`, VIEW.width / 2, 630);
  }
  g.restore();
}

function statLine(g, text, y, color = 'rgba(255,255,255,0.72)') {
  g.fillStyle = color;
  g.font = `16px ${FONT}`;
  g.fillText(text, VIEW.width / 2, y);
}

export function drawEndScreen(g, game, mode, best) {
  const { run } = game;
  g.save();
  g.fillStyle = 'rgba(6,8,16,0.74)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.textAlign = 'center';
  const won = mode === MODE_WON;
  g.fillStyle = won ? GOLD : '#e07575';
  g.font = `700 66px ${SERIF}`;
  g.fillText(won ? 'The Sunforge burns' : 'The dark takes you', VIEW.width / 2, 250);
  g.fillStyle = INK;
  g.font = `600 20px ${FONT}`;
  g.fillText(won ? 'Dawn breaks over a valley that will hold another night.' : 'Your lantern gutters out in the deep.', VIEW.width / 2, 300);
  statLine(g, `Time ${formatTime(run.clock)}`, 366);
  statLine(g, `${run.nights} night${run.nights === 1 ? '' : 's'} survived · ${run.mined} blocks mined · ${run.placed} placed · ${run.kills} hollows scattered`, 398);
  statLine(g, `Sunstone set: ${run.delivered} of ${SUNSTONES}`, 430, won ? GOLD : 'rgba(255,255,255,0.6)');
  if (best > 0) statLine(g, `Best escape ${formatTime(best)}`, 462, 'rgba(255,211,110,0.75)');
  g.fillStyle = GOLD;
  g.font = `600 22px ${FONT}`;
  g.fillText('Click or press Space to start again', VIEW.width / 2, 540);
  g.restore();
}

export function drawPaused(g, game) {
  void game;
  g.save();
  g.fillStyle = 'rgba(6,8,16,0.6)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.textAlign = 'center';
  g.fillStyle = INK;
  g.font = `700 56px ${SERIF}`;
  g.fillText('Paused', VIEW.width / 2, 330);
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.font = `18px ${FONT}`;
  g.fillText('Press P or Space to keep going', VIEW.width / 2, 380);
  g.restore();
}
