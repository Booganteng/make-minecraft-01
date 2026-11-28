// The bag: item key -> count. Everything stacks, so the inventory is one plain object; the
// hotbar is the first nine placeable things in PLACE_ORDER that the bag holds.
import { HOTBAR_SLOTS, PLACE_ORDER } from './config.js';

export function createInventory(initial = {}) {
  const items = {};
  for (const [key, n] of Object.entries(initial)) if (n > 0) items[key] = n;
  return {
    items,
    count: (key) => items[key] ?? 0,
    has: (key, n = 1) => (items[key] ?? 0) >= n,
    add(key, n = 1) {
      if (!key || n <= 0) return 0;
      items[key] = (items[key] ?? 0) + n;
      return items[key];
    },
    take(key, n = 1) {
      const have = items[key] ?? 0;
      if (have < n) return false;
      if (have === n) delete items[key];
      else items[key] = have - n;
      return true;
    },
    entries: () => Object.entries(items).filter(([, n]) => n > 0),
  };
}

export function hotbarItems(inventory) {
  const slots = [];
  for (const key of PLACE_ORDER) {
    if (inventory.count(key) > 0) slots.push(key);
    if (slots.length === HOTBAR_SLOTS) break;
  }
  while (slots.length < HOTBAR_SLOTS) slots.push(null);
  return slots;
}

export function totalItems(inventory) {
  return inventory.entries().reduce((n, [, c]) => n + c, 0);
}
