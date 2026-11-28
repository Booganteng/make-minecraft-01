// The bag and the workbench: what the keeper carries, how much of each thing, and which recipes the
// carried goods can pay for. No drawing and no time passes here.
import { BLOCKS, HOTBAR, ITEM_COLORS, ITEM_NAMES, RECIPES } from './config.js';

/** Block id by inventory key, so a placeable key can be written into the grid. */
export const BLOCK_BY_KEY = {};
BLOCKS.forEach((block, id) => {
  if (block.key !== 'air') BLOCK_BY_KEY[block.key] = id;
});

const NAMES = {};
BLOCKS.forEach((block) => {
  if (block.key !== 'air') NAMES[block.key] = block.name;
});
Object.assign(NAMES, ITEM_NAMES);

export function itemName(key) {
  return NAMES[key] ?? key;
}

export function itemColor(key) {
  const id = BLOCK_BY_KEY[key];
  if (id !== undefined) return BLOCKS[id].color;
  return ITEM_COLORS[key] ?? '#ffffff';
}

export function createInventory(initial = {}) {
  const counts = {};
  for (const [key, value] of Object.entries(initial)) if (value > 0) counts[key] = value;
  return counts;
}

export function countOf(inv, key) {
  return inv[key] ?? 0;
}

export function addTo(inv, key, amount = 1) {
  if (!key || amount <= 0) return;
  inv[key] = (inv[key] ?? 0) + amount;
}

export function takeFrom(inv, key, amount = 1) {
  if (amount <= 0) return true;
  if ((inv[key] ?? 0) < amount) return false;
  inv[key] -= amount;
  if (inv[key] <= 0) delete inv[key];
  return true;
}

/** Whether a recipe can be paid for right now. */
export function canCraft(inv, recipe) {
  return Object.entries(recipe.needs).every(([key, amount]) => countOf(inv, key) >= amount);
}

/** Pay a recipe and put its goods in the bag; false when the bag is short. */
export function craft(inv, recipe) {
  if (!canCraft(inv, recipe)) return false;
  for (const [key, amount] of Object.entries(recipe.needs)) takeFrom(inv, key, amount);
  for (const [key, amount] of Object.entries(recipe.out)) addTo(inv, key, amount);
  return true;
}

/** The tool the keeper can act with: the best blade or pick they carry, else nothing. */
export function hasTool(inv, tool) {
  return countOf(inv, tool) > 0 && tool !== '';
}

/** The hotbar key at a slot index, skipping kinds the bag is empty of is left to the HUD. */
export function slotKey(slot) {
  return HOTBAR[slot] ?? HOTBAR[0];
}

export { RECIPES };
