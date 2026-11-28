// Crafting checks and payouts. A recipe is available when the bag holds its cost and the
// player stands near the station it needs (a crafting table or a furnace). The same list drives
// the crafting panel, so every row is either craftable or tells you exactly what is missing.
import { RECIPES } from './config.js';

export function stationNear(game, station) {
  const px = game.player.x + game.player.w / 2;
  const py = game.player.y + game.player.h / 2;
  const cx = Math.floor(px);
  const cy = Math.floor(py);
  for (let x = cx - 4; x <= cx + 4; x += 1) {
    for (let y = cy - 3; y <= cy + 3; y += 1) {
      const key = game.world.get(x, y);
      const name = game.blockName(key);
      if (station === 'table' && name === 'Crafting Table') return true;
      if (station === 'furnace' && name === 'Furnace') return true;
    }
  }
  return false;
}

export function missingFor(game, recipe) {
  const missing = [];
  for (const [key, n] of Object.entries(recipe.needs)) {
    const have = game.inventory.count(key);
    if (have < n) missing.push({ key, need: n, have });
  }
  return missing;
}

export function recipeState(game, recipe) {
  const missing = missingFor(game, recipe);
  const station = recipe.station ? stationNear(game, recipe.station) : true;
  return { missing, station, available: missing.length === 0 && station };
}

export function craft(game, recipe) {
  const state = recipeState(game, recipe);
  if (!state.available) {
    if (!state.station) game.note(`Needs a ${recipe.station === 'furnace' ? 'furnace' : 'crafting table'} nearby.`);
    else {
      const m = state.missing[0];
      game.note(`Need ${m.need - m.have} more ${game.itemName(m.key)}.`);
    }
    game.sound('deny');
    return false;
  }
  for (const [key, n] of Object.entries(recipe.needs)) game.inventory.take(key, n);
  for (const [key, n] of Object.entries(recipe.out)) game.inventory.add(key, n);
  game.sound('craft');
  game.note(`Crafted ${Object.entries(recipe.out).map(([k, n]) => `${game.itemName(k)}${n > 1 ? ` x${n}` : ''}`).join(', ')}.`);
  return true;
}

export function recipesForPanel() {
  return RECIPES;
}
