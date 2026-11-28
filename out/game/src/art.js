// Original pixel art, drawn in code. Every block gets three 32px texture variants baked once into
// small canvases; the renderer blits those instead of redrawing detail per tile. Item icons reuse
// the same textures, and tools, food and bars are drawn as tiny pixel pieces.
import { BLOCKS, BLOCK_BY_KEY, ITEMS } from './config.js';
import { hash2 } from './random.js';

const TS = 32;
const variants = new Map();
let ready = false;

function canvas(size = TS) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function line(g, x0, y0, x1, y1, color, width = 1) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x0 + 0.5, y0 + 0.5);
  g.lineTo(x1 + 0.5, y1 + 0.5);
  g.stroke();
}

function speckles(g, color, n, salt, size = 3) {
  g.fillStyle = color;
  for (let i = 0; i < n; i += 1) {
    const x = Math.floor(hash2(i, salt, 11) * TS);
    const y = Math.floor(hash2(i, salt, 29) * TS);
    const w = 1 + Math.floor(hash2(i, salt, 43) * size);
    const h = 1 + Math.floor(hash2(i, salt, 57) * size);
    g.fillRect(x, y, w, h);
  }
}

function shade(color, amount) {
  const h = color.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const rgb = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return `rgb(${rgb.map((c) => Math.max(0, Math.min(255, c + amount))).join(',')})`;
}

function rock(g, def, salt) {
  g.fillStyle = def.body;
  g.fillRect(0, 0, TS, TS);
  speckles(g, shade(def.body, -12), 18, salt, 4);
  speckles(g, def.accent, 10, salt + 7, 2);
  g.fillStyle = 'rgba(0,0,0,0.10)';
  g.fillRect(0, 0, TS, 2);
  g.fillRect(0, 0, 2, TS);
  g.fillStyle = 'rgba(255,255,255,0.06)';
  g.fillRect(0, TS - 2, TS, 2);
}

function drawTile(g, id, variant) {
  const def = BLOCKS[id];
  const salt = variant * 97 + id * 13;
  switch (def.kind) {
    case 'grass':
    case 'snowgrass': {
      g.fillStyle = def.body;
      g.fillRect(0, 0, TS, TS);
      speckles(g, '#5a3b24', 12, salt, 3);
      const top = def.kind === 'snowgrass' ? '#dfeef7' : def.top;
      g.fillStyle = top;
      g.fillRect(0, 0, TS, 7);
      g.fillStyle = def.accent;
      for (let x = 0; x < TS; x += 1) {
        const h = 3 + Math.floor(hash2(x, variant, 71) * 4);
        g.fillRect(x, 7, 1, h);
      }
      g.fillStyle = 'rgba(255,255,255,0.13)';
      g.fillRect(0, 0, TS, 2);
      break;
    }
    case 'dirt':
    case 'sand':
    case 'gravel': {
      g.fillStyle = def.body;
      g.fillRect(0, 0, TS, TS);
      speckles(g, def.accent, def.kind === 'gravel' ? 22 : 14, salt, def.kind === 'gravel' ? 4 : 2);
      speckles(g, shade(def.body, -18), 10, salt + 3, 3);
      if (def.kind === 'sand') {
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(0, 0, TS, 2);
      }
      break;
    }
    case 'stone':
      rock(g, def, salt);
      // A few short fractures, never the same twice, so a stone wall does not tile into a face.
      g.strokeStyle = 'rgba(42,46,54,0.32)';
      g.lineWidth = 1;
      for (let i = 0; i < 3; i += 1) {
        const x = 3 + Math.floor(hash2(i, salt, 33) * 22);
        const y = 3 + Math.floor(hash2(i, salt, 37) * 22);
        const dx = 3 + Math.floor(hash2(i, salt, 41) * 6);
        const dy = 2 + Math.floor(hash2(i, salt, 47) * 5);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + dx, y + dy);
        g.lineTo(x + dx + (i % 2 ? 3 : -2), y + dy + 3);
        g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(2, 29, 28, 2);
      break;
    case 'wood': {
      g.fillStyle = def.body;
      g.fillRect(0, 0, TS, TS);
      for (let x = 3; x < TS; x += 6) {
        g.fillStyle = shade(def.body, x % 12 === 3 ? -14 : 10);
        g.fillRect(x, 0, 2 + (variant % 2), TS);
      }
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.fillRect(0, 0, 2, TS);
      g.fillRect(TS - 2, 0, 2, TS);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(0, 2, TS, 1);
      break;
    }
    case 'leaves': {
      g.fillStyle = 'rgba(0,0,0,0)';
      g.clearRect(0, 0, TS, TS);
      for (let i = 0; i < 26; i += 1) {
        const x = Math.floor(hash2(i, salt, 3) * (TS - 8));
        const y = Math.floor(hash2(i, salt, 5) * (TS - 8));
        g.fillStyle = i % 3 === 0 ? def.accent : i % 3 === 1 ? def.body : shade(def.body, -14);
        g.fillRect(x, y, 7, 6);
      }
      g.fillStyle = 'rgba(8,24,10,0.18)';
      g.fillRect(0, TS - 3, TS, 3);
      break;
    }
    case 'ore': {
      rock(g, def, salt);
      for (let i = 0; i < 6; i += 1) {
        const x = 4 + Math.floor(hash2(i, salt, 9) * 22);
        const y = 4 + Math.floor(hash2(i, salt, 15) * 22);
        g.fillStyle = def.accent;
        g.fillRect(x, y, 4, 4);
        g.fillRect(x + 2, y - 1, 2, 6);
        g.fillStyle = 'rgba(255,255,255,0.5)';
        g.fillRect(x, y, 2, 1);
      }
      break;
    }
    case 'water': {
      g.fillStyle = 'rgba(38,102,158,0.86)';
      g.fillRect(0, 0, TS, TS);
      g.fillStyle = 'rgba(110,196,230,0.22)';
      g.fillRect(0, 6 + variant * 3, TS, 3);
      g.fillRect(0, 18 - variant * 2, TS, 2);
      g.fillStyle = 'rgba(220,250,255,0.16)';
      g.fillRect(4, 12, 12, 1);
      break;
    }
    case 'lava': {
      g.fillStyle = '#922f12';
      g.fillRect(0, 0, TS, TS);
      for (let i = 0; i < 14; i += 1) {
        g.fillStyle = i % 2 ? '#e2601f' : '#ffa53c';
        const x = Math.floor(hash2(i, salt, 21) * (TS - 6));
        const y = Math.floor(hash2(i, salt, 27) * (TS - 4));
        g.fillRect(x, y, 4 + (i % 3) * 2, 2 + (i % 2) * 2);
      }
      break;
    }
    case 'ice': {
      g.fillStyle = 'rgba(150,214,235,0.92)';
      g.fillRect(0, 0, TS, TS);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.fillRect(4, 5, 10, 2);
      g.fillRect(18, 20, 8, 2);
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.fillRect(0, 0, TS, 3);
      break;
    }
    case 'snow': {
      g.fillStyle = def.body;
      g.fillRect(0, 0, TS, TS);
      speckles(g, '#c9dce8', 8, salt, 3);
      g.fillStyle = '#ffffff';
      g.fillRect(2, 4, 6, 3);
      g.fillRect(20, 16, 8, 2);
      break;
    }
    case 'plank': {
      g.fillStyle = def.body;
      g.fillRect(0, 0, TS, TS);
      for (let y = 0; y < TS; y += 8) {
        g.fillStyle = shade(def.body, (y / 8) % 2 ? 8 : -10);
        g.fillRect(0, y, TS, 7);
        g.fillStyle = 'rgba(60,34,14,0.5)';
        g.fillRect(0, y + 7, TS, 1);
      }
      g.fillStyle = 'rgba(60,34,14,0.35)';
      g.fillRect(15, 0, 1, TS);
      g.fillStyle = '#6e4a24';
      g.fillRect(3, 3, 2, 2);
      g.fillRect(25, 12, 2, 2);
      break;
    }
    case 'brick': {
      g.fillStyle = def.body;
      g.fillRect(0, 0, TS, TS);
      speckles(g, def.accent, 10, salt, 2);
      g.strokeStyle = 'rgba(48,48,46,0.55)';
      g.lineWidth = 2;
      for (let y = 0; y < TS; y += 11) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(TS, y);
        g.stroke();
        const off = (y / 11) % 2 ? 0 : 14;
        g.beginPath();
        g.moveTo(off, y);
        g.lineTo(off, y + 11);
        g.stroke();
        g.beginPath();
        g.moveTo(off + 16, y);
        g.lineTo(off + 16, y + 11);
        g.stroke();
      }
      break;
    }
    case 'glass': {
      g.fillStyle = 'rgba(186,232,244,0.42)';
      g.fillRect(0, 0, TS, TS);
      g.strokeStyle = 'rgba(224,252,255,0.85)';
      g.lineWidth = 2;
      g.strokeRect(1, 1, TS - 2, TS - 2);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(4, 5, 8, 12);
      g.fillRect(7, 3, 3, 16);
      break;
    }
    case 'torch': {
      g.clearRect(0, 0, TS, TS);
      g.fillStyle = '#5b3a1d';
      g.fillRect(14, 12, 4, 18);
      g.fillStyle = '#8a5a2c';
      g.fillRect(15, 14, 2, 14);
      g.fillStyle = '#ffcf5e';
      g.fillRect(11, 5, 10, 8);
      g.fillStyle = '#ff8a2c';
      g.fillRect(13, 7, 6, 6);
      g.fillStyle = '#fff2b0';
      g.fillRect(14, 8, 3, 3);
      break;
    }
    case 'chest': {
      g.fillStyle = def.body;
      g.fillRect(3, 10, 26, 18);
      g.fillStyle = shade(def.body, -18);
      g.fillRect(3, 18, 26, 2);
      g.fillStyle = '#a1713c';
      g.fillRect(3, 8, 26, 6);
      g.fillStyle = '#5f3c1c';
      g.fillRect(3, 8, 26, 2);
      g.fillRect(15, 12, 2, 16);
      g.fillStyle = def.accent;
      g.fillRect(13, 15, 6, 6);
      g.fillStyle = '#4b3014';
      g.fillRect(15, 17, 2, 3);
      break;
    }
    case 'table': {
      g.fillStyle = '#6f4a26';
      g.fillRect(0, 0, TS, TS);
      g.fillStyle = '#b78547';
      g.fillRect(2, 2, 28, 20);
      g.fillStyle = '#8a5f2e';
      g.fillRect(2, 22, 28, 8);
      g.fillStyle = 'rgba(70,44,18,0.65)';
      g.fillRect(2, 13, 28, 1);
      g.fillRect(14, 2, 1, 20);
      g.fillStyle = '#c9a066';
      g.fillRect(5, 5, 5, 3);
      g.fillRect(20, 5, 5, 3);
      break;
    }
    case 'furnace': {
      g.fillStyle = def.body;
      g.fillRect(0, 0, TS, TS);
      speckles(g, '#8b877f', 12, salt, 3);
      g.fillStyle = '#4b4844';
      g.fillRect(6, 9, 20, 18);
      g.fillStyle = '#1d1b19';
      g.fillRect(8, 11, 16, 14);
      g.fillStyle = '#ff9a3c';
      g.fillRect(10, 20, 12, 4);
      g.fillStyle = '#ffd36e';
      g.fillRect(12, 21, 8, 2);
      g.fillStyle = '#3d3a36';
      g.fillRect(10, 3, 12, 5);
      break;
    }
    case 'wheat': {
      g.clearRect(0, 0, TS, TS);
      const stage = def.stage ?? 0;
      const height = 7 + stage * 6;
      for (let i = 0; i < 3; i += 1) {
        const x = 8 + i * 8;
        g.fillStyle = stage >= 2 ? '#cbb05c' : '#6ba24a';
        g.fillRect(x, TS - height, 2, height);
        g.fillStyle = stage >= 3 ? '#f2d27a' : '#8fc45c';
        for (let k = 0; k < 2 + stage; k += 1) {
          g.fillRect(x - 2, TS - height + k * 4, 6, 2);
        }
      }
      if (stage >= 3) {
        g.fillStyle = '#fff0b0';
        g.fillRect(10, TS - height - 3, 2, 3);
        g.fillRect(20, TS - height - 2, 2, 3);
      }
      break;
    }
    case 'cactus': {
      g.fillStyle = def.body;
      g.fillRect(7, 0, 18, TS);
      g.fillStyle = def.accent;
      g.fillRect(9, 2, 3, TS - 4);
      g.fillStyle = '#2f6b39';
      g.fillRect(7, 0, 3, TS);
      g.fillRect(22, 0, 3, TS);
      g.fillStyle = '#e7efc8';
      for (let y = 4; y < TS; y += 6) {
        g.fillRect(12, y, 1, 2);
        g.fillRect(19, y + 3, 1, 2);
      }
      break;
    }
    case 'bedrock': {
      g.fillStyle = def.body;
      g.fillRect(0, 0, TS, TS);
      speckles(g, def.accent, 16, salt, 5);
      speckles(g, '#17191d', 12, salt + 1, 4);
      break;
    }
    case 'flower': {
      g.clearRect(0, 0, TS, TS);
      g.fillStyle = '#4d8c3c';
      g.fillRect(15, 16, 2, 13);
      g.fillRect(10, 22, 5, 2);
      g.fillStyle = '#e8d275';
      g.fillRect(12, 8, 8, 6);
      g.fillStyle = '#f09a5a';
      g.fillRect(9, 10, 4, 4);
      g.fillRect(19, 10, 4, 4);
      g.fillRect(13, 5, 6, 4);
      g.fillStyle = '#fff3bb';
      g.fillRect(14, 9, 4, 3);
      break;
    }
    case 'tallgrass': {
      g.clearRect(0, 0, TS, TS);
      g.strokeStyle = '#5a9a48';
      g.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        g.beginPath();
        g.moveTo(8 + i * 4, TS - 1);
        g.quadraticCurveTo(6 + i * 5, 20, 10 + i * 4 + (i % 2 ? 4 : -4), 10 + (i % 3) * 3);
        g.stroke();
      }
      break;
    }
    case 'mushroom': {
      g.clearRect(0, 0, TS, TS);
      g.fillStyle = '#e7dcc4';
      g.fillRect(14, 18, 4, 9);
      g.fillStyle = '#c8503c';
      g.fillRect(8, 12, 16, 6);
      g.fillRect(11, 9, 10, 4);
      g.fillStyle = '#f6e5d0';
      g.fillRect(11, 12, 3, 2);
      g.fillRect(19, 13, 2, 2);
      break;
    }
    case 'lantern': {
      g.clearRect(0, 0, TS, TS);
      g.fillStyle = '#48423a';
      g.fillRect(11, 5, 10, 3);
      g.fillStyle = '#6e6452';
      g.fillRect(10, 8, 12, 18);
      g.fillStyle = 'rgba(255,211,110,0.95)';
      g.fillRect(12, 10, 8, 14);
      g.fillStyle = '#fff4c8';
      g.fillRect(14, 12, 4, 9);
      g.fillStyle = '#48423a';
      g.fillRect(9, 25, 14, 3);
      g.fillRect(9, 8, 2, 17);
      g.fillRect(21, 8, 2, 17);
      break;
    }
    default:
      g.fillStyle = def.body || '#888';
      g.fillRect(0, 0, TS, TS);
  }
}

export function initArt() {
  if (ready) return;
  BLOCKS.forEach((def, id) => {
    if (id === 0) return;
    const list = [];
    for (let v = 0; v < 3; v += 1) {
      const c = canvas();
      const g = c.getContext('2d');
      drawTile(g, id, v);
      list.push(c);
    }
    variants.set(id, list);
  });
  ready = true;
}

export function tileTexture(id, vx, vy) {
  const list = variants.get(id);
  if (!list) return null;
  const v = Math.abs((vx * 73856093) ^ (vy * 19349663)) % 3;
  return list[v];
}

export function drawBlockIcon(g, key, x, y, size) {
  const id = BLOCK_BY_KEY[key];
  if (id === undefined || !variants.has(id)) return;
  g.imageSmoothingEnabled = false;
  g.drawImage(variants.get(id)[0], x, y, size, size);
}

function tool(g, x, y, size, kind, tint) {
  g.lineCap = 'square';
  g.strokeStyle = '#7a542c';
  g.lineWidth = Math.max(2, size * 0.14);
  g.beginPath();
  g.moveTo(x + size * 0.26, y + size * 0.86);
  g.lineTo(x + size * 0.66, y + size * 0.3);
  g.stroke();
  g.strokeStyle = tint;
  if (kind === 'pick') {
    g.lineWidth = Math.max(2, size * 0.14);
    g.beginPath();
    g.arc(x + size * 0.55, y + size * 0.36, size * 0.3, Math.PI * 1.02, Math.PI * 1.98);
    g.stroke();
  } else if (kind === 'axe') {
    g.fillStyle = tint;
    g.beginPath();
    g.moveTo(x + size * 0.62, y + size * 0.16);
    g.lineTo(x + size * 0.9, y + size * 0.28);
    g.lineTo(x + size * 0.66, y + size * 0.52);
    g.closePath();
    g.fill();
  } else if (kind === 'sword') {
    g.fillStyle = tint;
    g.beginPath();
    g.moveTo(x + size * 0.7, y + size * 0.08);
    g.lineTo(x + size * 0.86, y + size * 0.2);
    g.lineTo(x + size * 0.36, y + size * 0.7);
    g.lineTo(x + size * 0.22, y + size * 0.56);
    g.closePath();
    g.fill();
    g.strokeStyle = '#c9b06a';
    g.lineWidth = Math.max(2, size * 0.1);
    g.beginPath();
    g.moveTo(x + size * 0.18, y + size * 0.8);
    g.lineTo(x + size * 0.44, y + size * 0.54);
    g.stroke();
  }
}

const TIER_TINT = {
  pick: '#a58a5c', pick_stone: '#9aa2ae', pick_copper: '#d3824d',
  pick_iron: '#dfd6c6', pick_gold: '#f3c64f', pick_diamond: '#7de5ea',
  axe: '#a58a5c', axe_stone: '#9aa2ae', axe_iron: '#dfd6c6',
  sword: '#b08a52', sword_stone: '#9aa2ae', sword_iron: '#dfd6c6',
  sword_gold: '#f3c64f', sword_diamond: '#7de5ea',
};

export function drawItemIcon(g, key, x, y, size) {
  if (!key) return;
  if (BLOCK_BY_KEY[key] !== undefined) {
    drawBlockIcon(g, key, x, y, size);
    return;
  }
  const item = ITEMS[key];
  if (!item) {
    g.fillStyle = '#9aa';
    g.fillRect(x + 4, y + 4, size - 8, size - 8);
    return;
  }
  const icon = item.icon;
  g.save();
  if (icon.startsWith('pick') || icon.startsWith('axe')) {
    tool(g, x, y, size, icon.split('_')[0], TIER_TINT[icon] ?? '#aaa');
  } else if (icon.startsWith('sword')) {
    tool(g, x, y, size, 'sword', TIER_TINT[icon] ?? '#ccc');
  } else if (icon === 'stick') {
    g.strokeStyle = '#a9763f';
    g.lineWidth = Math.max(2, size * 0.15);
    g.beginPath();
    g.moveTo(x + size * 0.25, y + size * 0.82);
    g.lineTo(x + size * 0.74, y + size * 0.2);
    g.stroke();
  } else if (icon === 'seeds') {
    g.fillStyle = '#d9c078';
    for (let i = 0; i < 5; i += 1) {
      g.fillRect(x + size * (0.2 + (i % 3) * 0.24), y + size * (0.25 + Math.floor(i / 3) * 0.3), size * 0.14, size * 0.2);
    }
  } else if (icon === 'wheat') {
    g.strokeStyle = '#d9b65a';
    g.lineWidth = Math.max(2, size * 0.1);
    g.beginPath();
    g.moveTo(x + size * 0.5, y + size * 0.9);
    g.lineTo(x + size * 0.5, y + size * 0.2);
    g.stroke();
    g.fillStyle = '#f0d27c';
    for (let i = 0; i < 4; i += 1) {
      g.fillRect(x + size * 0.28, y + size * (0.2 + i * 0.14), size * 0.2, size * 0.09);
      g.fillRect(x + size * 0.54, y + size * (0.24 + i * 0.14), size * 0.2, size * 0.09);
    }
  } else if (icon === 'coal') {
    g.fillStyle = '#2b2d33';
    g.fillRect(x + size * 0.2, y + size * 0.28, size * 0.6, size * 0.5);
    g.fillStyle = '#454852';
    g.fillRect(x + size * 0.3, y + size * 0.34, size * 0.18, size * 0.14);
  } else if (icon === 'copper' || icon === 'iron' || icon === 'gold') {
    g.fillStyle = icon === 'copper' ? '#d3824d' : icon === 'iron' ? '#d8d0c3' : '#f3c64f';
    g.beginPath();
    g.moveTo(x + size * 0.18, y + size * 0.68);
    g.lineTo(x + size * 0.3, y + size * 0.34);
    g.lineTo(x + size * 0.72, y + size * 0.34);
    g.lineTo(x + size * 0.84, y + size * 0.68);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.fillRect(x + size * 0.33, y + size * 0.4, size * 0.3, size * 0.06);
  } else if (icon === 'diamond') {
    g.fillStyle = '#72e0e6';
    g.beginPath();
    g.moveTo(x + size * 0.5, y + size * 0.14);
    g.lineTo(x + size * 0.86, y + size * 0.5);
    g.lineTo(x + size * 0.5, y + size * 0.86);
    g.lineTo(x + size * 0.14, y + size * 0.5);
    g.closePath();
    g.fill();
    g.fillStyle = '#d8fcff';
    g.beginPath();
    g.moveTo(x + size * 0.5, y + size * 0.2);
    g.lineTo(x + size * 0.68, y + size * 0.48);
    g.lineTo(x + size * 0.5, y + size * 0.45);
    g.closePath();
    g.fill();
  } else if (icon === 'meat' || icon === 'cooked_meat') {
    const c = icon === 'meat' ? '#d9756e' : '#b06a3a';
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x + size * 0.5, y + size * 0.54, size * 0.32, size * 0.24, -0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e8d7b8';
    g.fillRect(x + size * 0.68, y + size * 0.62, size * 0.18, size * 0.1);
  } else if (icon === 'bread') {
    g.fillStyle = '#c98a44';
    g.beginPath();
    g.ellipse(x + size * 0.5, y + size * 0.56, size * 0.34, size * 0.22, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#eec27a';
    g.fillRect(x + size * 0.3, y + size * 0.42, size * 0.4, size * 0.08);
    g.fillStyle = '#9a5f2c';
    g.fillRect(x + size * 0.42, y + size * 0.5, size * 0.05, size * 0.1);
  } else if (icon === 'apple') {
    g.fillStyle = '#cf4b45';
    g.beginPath();
    g.arc(x + size * 0.48, y + size * 0.58, size * 0.26, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#6f9c45';
    g.fillRect(x + size * 0.56, y + size * 0.24, size * 0.16, size * 0.08);
    g.fillStyle = '#5b3a1d';
    g.fillRect(x + size * 0.48, y + size * 0.24, size * 0.05, size * 0.1);
  } else if (icon === 'mushroom') {
    g.fillStyle = '#e7dcc4';
    g.fillRect(x + size * 0.44, y + size * 0.56, size * 0.12, size * 0.28);
    g.fillStyle = '#c8503c';
    g.beginPath();
    g.arc(x + size * 0.5, y + size * 0.48, size * 0.3, Math.PI, 0);
    g.fill();
    g.fillStyle = '#f6e5d0';
    g.fillRect(x + size * 0.34, y + size * 0.36, size * 0.08, size * 0.06);
  } else if (icon === 'armor_iron' || icon === 'armor_diamond') {
    const tint = icon === 'armor_iron' ? '#d8d0c3' : '#7de5ea';
    g.fillStyle = tint;
    g.beginPath();
    g.moveTo(x + size * 0.3, y + size * 0.2);
    g.lineTo(x + size * 0.7, y + size * 0.2);
    g.lineTo(x + size * 0.76, y + size * 0.62);
    g.lineTo(x + size * 0.5, y + size * 0.84);
    g.lineTo(x + size * 0.24, y + size * 0.62);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(x + size * 0.46, y + size * 0.24, size * 0.08, size * 0.42);
  } else {
    g.fillStyle = '#9aa';
    g.fillRect(x + size * 0.2, y + size * 0.2, size * 0.6, size * 0.6);
  }
  g.restore();
}

/** A tiny colored square for particles was not needed; kept here for future palettes. */
export function shadeHex(color, amount) {
  return shade(color, amount);
}
