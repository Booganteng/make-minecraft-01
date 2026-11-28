// The painter: sky and stars, the far ridges, the visible blocks and their patterns, the keeper, the
// hollows, particles, the aimed cell, then night's darkness with lantern-light carved out of it. It
// reads the game every frame and keeps no rules of its own.
import {
  AIR, BLOCKS, CANOPY, CRYSTAL, EMBER, LANTERN, LOAM, PLANK, PLAYER, TILE, VIEW,
} from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { drawCraftPanel, drawEndScreen, drawHud, drawPaused, drawTitle } from './ui.js';

const STARS = (() => {
  const out = [];
  let seed = 20261127;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 130; i += 1) out.push({ x: next() * VIEW.width, y: next() * VIEW.height * 0.62, r: 0.5 + next() * 1.5, p: next() * 6.28 });
  return out;
})();

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function parseColor(color) {
  if (color[0] === '#') return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return color.slice(4, -1).split(',').map(Number);
}

/** Blend two colours, each either `#rrggbb` or the `rgb(r,g,b)` this returns. */
function mixHex(a, b, t) {
  const pa = parseColor(a);
  const pb = parseColor(b);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');
  const darkness = document.createElement('canvas');
  darkness.width = VIEW.width;
  darkness.height = VIEW.height;
  const dg = darkness.getContext('2d');
  const glowTiles = [];

  function drawSky(info) {
    const dark = info.darkness;
    const top = mixHex(mixHex('#7cc4e8', '#4a4a7e', clamp(dark * 1.6, 0, 1)), '#080c20', clamp((dark - 0.4) * 1.7, 0, 1));
    const bottom = mixHex(mixHex('#dbeef6', '#efa06b', clamp(dark * 1.7, 0, 1)), '#171d3d', clamp((dark - 0.35) * 1.7, 0, 1));
    const grad = g.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, top);
    grad.addColorStop(1, bottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    if (dark > 0.25) {
      for (const star of STARS) {
        const a = (dark - 0.25) * 0.9 * (0.45 + 0.55 * Math.sin(performance.now() / 700 + star.p));
        g.fillStyle = `rgba(235,240,255,${Math.max(0, a)})`;
        g.beginPath();
        g.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  function drawCelestial(info) {
    const dark = info.darkness;
    const body = info.isNight ? info.moon : info.sun;
    const y = body.y;
    if (y > VIEW.height * 0.72) return;
    g.save();
    const radius = info.isNight ? 26 : 34;
    const halo = g.createRadialGradient(body.x, y, radius * 0.3, body.x, y, radius * 5);
    if (info.isNight) {
      halo.addColorStop(0, 'rgba(200,215,255,0.28)');
      halo.addColorStop(1, 'rgba(200,215,255,0)');
    } else {
      halo.addColorStop(0, `rgba(255,226,150,${0.5 * (1 - dark)})`);
      halo.addColorStop(1, 'rgba(255,226,150,0)');
    }
    g.fillStyle = halo;
    g.fillRect(body.x - radius * 5, y - radius * 5, radius * 10, radius * 10);
    g.fillStyle = info.isNight ? '#dfe6ff' : '#ffe9a8';
    g.beginPath();
    g.arc(body.x, y, radius, 0, Math.PI * 2);
    g.fill();
    if (info.isNight) {
      g.fillStyle = 'rgba(150,165,210,0.5)';
      [[-8, -6, 6], [7, 5, 4], [2, -11, 3]].forEach(([dx, dy, r]) => {
        g.beginPath();
        g.arc(body.x + dx, y + dy, r, 0, Math.PI * 2);
        g.fill();
      });
    }
    g.restore();
  }

  function ridge(color, factor, amp, base, step) {
    const offset = -(cam.x * factor) % (VIEW.width + 200);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(-200, VIEW.height);
    for (let x = -200; x <= VIEW.width + 200; x += step) {
      const world = x - offset;
      const y = base + Math.sin(world * 0.006) * amp + Math.sin(world * 0.013 + 1.7) * amp * 0.45;
      g.lineTo(x, y);
    }
    g.lineTo(VIEW.width + 200, VIEW.height);
    g.closePath();
    g.fill();
  }

  let cam = { x: 0, y: 0 };

  function drawParallax(info) {
    const n = info.darkness;
    g.save();
    ridge(mixHex('#5f7fa6', '#101830', n), 0.12, 46, VIEW.height * 0.56, 14);
    ridge(mixHex('#4a6787', '#0c1226', n), 0.22, 62, VIEW.height * 0.66, 11);
    ridge(mixHex('#38506b', '#080d1c', n), 0.36, 78, VIEW.height * 0.78, 9);
    g.restore();
  }

  function drawPattern(id, sx, sy, x, y, t, exposedTop) {
    const block = BLOCKS[id];
    g.fillStyle = block.color;
    g.fillRect(sx, sy, TILE, TILE);
    const h1 = hash(x, y);
    const h2 = hash(y * 3 + 1, x * 7 + 2);
    switch (block.kind) {
      case 'loam': {
        if (exposedTop) {
          g.fillStyle = block.top;
          g.fillRect(sx, sy, TILE, 8);
          g.fillStyle = block.accent;
          for (let i = 0; i < 3; i += 1) {
            const bx = sx + 4 + hash(x, y + i) * (TILE - 8);
            g.fillRect(bx, sy - 2, 2, 4);
          }
        }
        g.fillStyle = 'rgba(0,0,0,0.16)';
        for (let i = 0; i < 4; i += 1) {
          const px = sx + hash(x + i, y) * TILE;
          const py = sy + 10 + hash(x, y + i * 5) * (TILE - 14);
          g.fillRect(px, py, 3, 2);
        }
        g.fillStyle = 'rgba(255,255,255,0.07)';
        g.fillRect(sx, sy, TILE, 2);
        break;
      }
      case 'shale': {
        g.fillStyle = block.accent;
        for (let i = 0; i < 3; i += 1) {
          const by = sy + 5 + Math.floor(hash(x, y + i) * 22);
          g.fillRect(sx + (i % 2 ? 0 : 4), by, TILE - 6, 2);
        }
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(sx, sy, TILE, 2);
        break;
      }
      case 'sand': {
        g.fillStyle = block.accent;
        for (let i = 0; i < 8; i += 1) {
          g.fillRect(sx + hash(x + i, y) * TILE, sy + hash(x, y + i) * TILE, 2, 2);
        }
        break;
      }
      case 'timber': {
        g.strokeStyle = block.accent;
        g.lineWidth = 2;
        for (let i = 0; i < 3; i += 1) {
          const lx = sx + 5 + i * 9;
          g.beginPath();
          g.moveTo(lx, sy + 1);
          g.lineTo(lx + (h1 > 0.5 ? 1 : -1), sy + TILE - 1);
          g.stroke();
        }
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.beginPath();
        g.arc(sx + 10 + h2 * 12, sy + 12 + h1 * 8, 3.2, 0, Math.PI * 2);
        g.fill();
        break;
      }
      case 'canopy': {
        g.fillStyle = block.accent;
        for (let i = 0; i < 3; i += 1) {
          g.beginPath();
          g.arc(sx + 8 + hash(x + i, y) * 16, sy + 8 + hash(x, y + i) * 16, 6 + hash(x + i * 2, y) * 3, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = 'rgba(255,255,255,0.10)';
        g.beginPath();
        g.arc(sx + 10, sy + 8, 5, 0, Math.PI * 2);
        g.fill();
        break;
      }
      case 'ember': {
        g.strokeStyle = block.accent;
        g.lineWidth = 2;
        g.shadowColor = '#ff8a3c';
        g.shadowBlur = 6;
        g.beginPath();
        g.moveTo(sx + 4, sy + 20 - h1 * 8);
        g.lineTo(sx + 13, sy + 12);
        g.lineTo(sx + 20, sy + 18);
        g.lineTo(sx + 28, sy + 9 + h2 * 5);
        g.stroke();
        g.shadowBlur = 0;
        g.fillStyle = 'rgba(255,138,60,0.75)';
        g.fillRect(sx + 12, sy + 11, 3, 3);
        break;
      }
      case 'crystal': {
        g.save();
        g.shadowColor = '#9fe4ff';
        g.shadowBlur = 10;
        g.fillStyle = block.accent;
        g.beginPath();
        g.moveTo(sx + 16, sy + 3);
        g.lineTo(sx + 27, sy + 16);
        g.lineTo(sx + 16, sy + 29);
        g.lineTo(sx + 5, sy + 16);
        g.closePath();
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.55)';
        g.beginPath();
        g.moveTo(sx + 16, sy + 6);
        g.lineTo(sx + 22, sy + 16);
        g.lineTo(sx + 16, sy + 16);
        g.closePath();
        g.fill();
        g.restore();
        break;
      }
      case 'bedrock': {
        g.fillStyle = block.accent;
        g.fillRect(sx + 3, sy + 6, 9, 4);
        g.fillRect(sx + 18, sy + 18, 10, 4);
        g.fillRect(sx + 8, sy + 25, 12, 3);
        break;
      }
      case 'plank': {
        g.fillStyle = block.accent;
        g.fillRect(sx, sy + 7, TILE, 2);
        g.fillRect(sx, sy + 16, TILE, 2);
        g.fillRect(sx, sy + 25, TILE, 2);
        g.fillRect(sx + 9, sy, 2, 7);
        g.fillRect(sx + 22, sy + 9, 2, 7);
        g.fillRect(sx + 12, sy + 18, 2, 7);
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(sx, sy, TILE, 2);
        break;
      }
      case 'brick': {
        g.strokeStyle = 'rgba(40,28,20,0.5)';
        g.lineWidth = 2;
        g.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
        g.beginPath();
        g.moveTo(sx, sy + 16);
        g.lineTo(sx + TILE, sy + 16);
        g.moveTo(sx + 16, sy);
        g.lineTo(sx + 16, sy + 16);
        g.moveTo(sx + 8, sy + 16);
        g.lineTo(sx + 8, sy + TILE);
        g.moveTo(sx + 24, sy + 16);
        g.lineTo(sx + 24, sy + TILE);
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(sx, sy, TILE, 2);
        break;
      }
      case 'lantern': {
        g.fillStyle = '#22180f';
        g.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
        g.fillStyle = '#5b4530';
        g.fillRect(sx + 4, sy + 4, TILE - 8, 5);
        g.fillRect(sx + 4, sy + TILE - 9, TILE - 8, 5);
        const flick = 0.86 + Math.sin(t * 7 + x) * 0.08;
        g.fillStyle = `rgba(255,214,128,${flick})`;
        g.fillRect(sx + 8, sy + 10, TILE - 16, TILE - 20);
        g.fillStyle = '#fff3c8';
        g.fillRect(sx + 13, sy + 14, TILE - 26, TILE - 28);
        break;
      }
      case 'forge': {
        g.fillStyle = block.color;
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = block.accent;
        g.fillRect(sx + 5, sy + 16, TILE - 10, 12);
        g.fillStyle = '#2b1608';
        g.fillRect(sx + 5, sy + 11, TILE - 10, 8);
        g.fillStyle = '#ffd9a0';
        g.fillRect(sx + 12, sy + 24, TILE - 24, 3);
        g.strokeStyle = 'rgba(0,0,0,0.4)';
        g.lineWidth = 2;
        g.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
        break;
      }
      case 'air':
      default:
        break;
    }
    g.strokeStyle = 'rgba(0,0,0,0.14)';
    g.lineWidth = 1;
    g.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
  }

  function drawTiles(game, t) {
    glowTiles.length = 0;
    const x0 = Math.floor(cam.x / TILE) - 1;
    const y0 = Math.floor(cam.y / TILE) - 1;
    const x1 = x0 + Math.ceil(VIEW.width / TILE) + 2;
    const y1 = y0 + Math.ceil(VIEW.height / TILE) + 2;
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = game.world.get(x, y);
        if (id === AIR) continue;
        const sx = Math.round(x * TILE - cam.x);
        const sy = Math.round(y * TILE - cam.y);
        drawPattern(id, sx, sy, x, y, t, game.world.get(x, y - 1) === AIR);
        if (id === CRYSTAL) glowTiles.push({ x: sx + TILE / 2, y: sy + TILE / 2, color: '159,228,255', r: 2.4 });
        else if (id === EMBER) glowTiles.push({ x: sx + TILE / 2, y: sy + TILE / 2, color: '255,138,60', r: 1.0 });
      }
    }
    // The crack in the block being mined.
    const aim = game.run.aim;
    if (aim.progress > 0 && aim.x >= 0) {
      const sx = aim.x * TILE - cam.x;
      const sy = aim.y * TILE - cam.y;
      if (sx > -TILE && sx < VIEW.width && sy > -TILE && sy < VIEW.height) {
        g.save();
        g.strokeStyle = `rgba(10,8,6,${0.3 + aim.progress * 0.55})`;
        g.lineWidth = 1.6;
        const steps = 1 + Math.floor(aim.progress * 5);
        for (let i = 0; i < steps; i += 1) {
          const a = hash(aim.x * 5 + i, aim.y * 3);
          g.beginPath();
          g.moveTo(sx + a * TILE, sy + TILE * 0.3 + hash(i, aim.y) * TILE * 0.4);
          g.lineTo(sx + a * TILE + (hash(i, aim.x) - 0.5) * 12, sy + TILE - 3);
          g.stroke();
        }
        g.restore();
      }
    }
  }

  function drawPlayer(game) {
    const b = game.player.body;
    const px = b.x * TILE - cam.x;
    const py = b.y * TILE - cam.y;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    const moving = Math.abs(b.vx) > 0.1 && b.onGround;
    const bob = moving ? Math.sin(b.x * 9) * 1.2 : 0;
    g.save();
    // Ground shadow.
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.beginPath();
    g.ellipse(px + w / 2, py + h + 1, w * 0.55, 3.5, 0, 0, Math.PI * 2);
    g.fill();

    g.translate(px + w / 2, py + bob);
    if (b.facing < 0) g.scale(-1, 1);

    // Legs.
    g.fillStyle = '#1d2a33';
    const swing = moving ? Math.sin(b.x * 9) * 3 : 0;
    g.fillRect(-7, h - 13, 6, 13);
    g.fillRect(1 + swing * 0.2, h - 13, 6, 13);

    // Cloak.
    g.fillStyle = '#2c6672';
    g.beginPath();
    g.moveTo(-9, h - 10);
    g.quadraticCurveTo(-14, h * 0.45, -7, 12);
    g.quadraticCurveTo(0, 7, 7, 12);
    g.quadraticCurveTo(14, h * 0.45, 9, h - 10);
    g.quadraticCurveTo(0, h - 4, -9, h - 10);
    g.closePath();
    g.fill();
    // Trim.
    g.strokeStyle = '#e8c477';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(-8, h - 14);
    g.quadraticCurveTo(0, h - 8, 8, h - 14);
    g.stroke();
    // Hood and face.
    g.fillStyle = '#24525c';
    g.beginPath();
    g.arc(0, 12, 9.4, Math.PI, 0);
    g.lineTo(8, 20);
    g.lineTo(-8, 20);
    g.closePath();
    g.fill();
    g.fillStyle = '#121a22';
    g.beginPath();
    g.ellipse(2, 17, 6.2, 5.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffe9b8';
    g.fillRect(1.2, 16, 2.2, 2.2);
    g.fillRect(5.4, 16, 2.2, 2.2);

    // The hand lantern.
    const flick = 0.85 + Math.sin(game.run.clock * 8) * 0.12;
    g.save();
    g.shadowColor = '#ffcf73';
    g.shadowBlur = 14;
    g.fillStyle = `rgba(255,210,120,${flick})`;
    g.fillRect(7, h * 0.52, 7, 9);
    g.restore();
    g.strokeStyle = '#3a2a1c';
    g.lineWidth = 1.4;
    g.strokeRect(7, h * 0.52, 7, 9);

    if (game.run.hurt > 0) {
      g.fillStyle = `rgba(255,80,70,${game.run.hurt * 0.55})`;
      g.beginPath();
      g.ellipse(0, h * 0.45, 14, h * 0.5, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  function drawHollows(game, t) {
    for (const h of game.hollows.list) {
      const x = h.x * TILE - cam.x;
      const y = h.y * TILE - cam.y;
      const w = 0.8 * TILE;
      const hh = 1.45 * TILE;
      if (x < -80 || x > VIEW.width + 80 || y < -120 || y > VIEW.height + 60) continue;
      const sway = Math.sin(t * 3 + h.wobble) * 2;
      g.save();
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath();
      g.ellipse(x + w / 2, y + hh + 2, w * 0.6, 3, 0, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = h.hurt > 0 ? '#c9b8ff' : '#0b0e18';
      g.beginPath();
      g.moveTo(x + 3, y + hh);
      g.quadraticCurveTo(x - 4 + sway, y + hh * 0.45, x + 5, y + 6);
      g.quadraticCurveTo(x + w / 2, y - 3 + sway, x + w - 5, y + 6);
      g.quadraticCurveTo(x + w + 4 + sway, y + hh * 0.45, x + w - 3, y + hh);
      g.quadraticCurveTo(x + w / 2, y + hh + 5, x + 3, y + hh);
      g.closePath();
      g.fill();
      // Wispy hem.
      g.strokeStyle = 'rgba(11,14,24,0.65)';
      g.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const wx = x + 5 + i * 7 + Math.sin(t * 4 + i + h.wobble) * 2;
        g.beginPath();
        g.moveTo(wx, y + hh - 2);
        g.lineTo(wx + 1, y + hh + 7);
        g.stroke();
      }
      // Eyes.
      const glow = 0.72 + Math.sin(t * 5 + h.wobble) * 0.2;
      g.fillStyle = `rgba(200,225,255,${glow})`;
      g.shadowColor = '#9fc4ff';
      g.shadowBlur = 8;
      g.beginPath();
      g.ellipse(x + w * 0.36, y + 13, 2.6, 3.4, 0, 0, Math.PI * 2);
      g.ellipse(x + w * 0.66, y + 13, 2.6, 3.4, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }

  function drawParticles(game) {
    for (const p of game.run.particles) {
      const x = Math.round(p.x * TILE - cam.x);
      const y = Math.round(p.y * TILE - cam.y);
      if (x < -16 || x > VIEW.width + 16 || y < -16 || y > VIEW.height + 16) continue;
      g.globalAlpha = Math.max(0, p.life / p.max);
      g.fillStyle = p.color;
      g.fillRect(x, y, p.size, p.size);
    }
    g.globalAlpha = 1;
  }

  function drawAim(game, mouse) {
    const cell = game.cellAt(mouse.x, mouse.y);
    if (!game.player.reaches(cell.x, cell.y)) return;
    const sx = cell.x * TILE - cam.x;
    const sy = cell.y * TILE - cam.y;
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 2;
    g.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.strokeRect(sx - 1, sy - 1, TILE + 2, TILE + 2);
    // A ring fills as the block breaks, so a slow seam visibly makes progress.
    const aim = game.run.aim;
    if (aim.progress > 0.02 && aim.x === cell.x && aim.y === cell.y) {
      g.strokeStyle = 'rgba(255,211,110,0.95)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(sx + TILE / 2, sy + TILE / 2, TILE * 0.64, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, aim.progress));
      g.stroke();
    }
  }

  function punch(x, y, r, strength) {
    const grad = dg.createRadialGradient(x, y, r * 0.12, x, y, r);
    grad.addColorStop(0, `rgba(0,0,0,${strength})`);
    grad.addColorStop(0.62, `rgba(0,0,0,${strength * 0.62})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    dg.fillStyle = grad;
    dg.beginPath();
    dg.arc(x, y, r, 0, Math.PI * 2);
    dg.fill();
  }

  function drawDarkness(game, info) {
    const b = game.player.body;
    const surface = game.world.state.surface[Math.floor(b.x + PLAYER.width / 2)] ?? 0;
    const depth = (b.y + PLAYER.height / 2) - surface;
    const cave = clamp((depth - 4) / 26, 0, 1);
    const amount = Math.min(0.9, info.darkness * 0.88 + cave * 0.62);
    if (amount < 0.05) return;

    dg.clearRect(0, 0, VIEW.width, VIEW.height);
    dg.fillStyle = `rgba(5,7,15,${amount})`;
    dg.fillRect(0, 0, VIEW.width, VIEW.height);
    dg.globalCompositeOperation = 'destination-out';

    const px = (b.x + PLAYER.width / 2) * TILE - cam.x;
    const py = (b.y + PLAYER.height / 2) * TILE - cam.y;
    punch(px, py, 3.9 * TILE, 0.55);
    for (const lamp of game.lanterns) {
      const sx = (lamp.x + 0.5) * TILE - cam.x;
      const sy = (lamp.y + 0.5) * TILE - cam.y;
      if (sx < -200 || sx > VIEW.width + 200) continue;
      punch(sx, sy, lamp.r * TILE * 1.25, 0.98);
    }
    dg.globalCompositeOperation = 'source-over';
    g.drawImage(darkness, 0, 0);
  }

  function drawGlow(game, info) {
    const night = info.darkness;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const tile of glowTiles) {
      const rad = tile.r * TILE * 0.7;
      const grad = g.createRadialGradient(tile.x, tile.y, 0, tile.x, tile.y, rad);
      grad.addColorStop(0, `rgba(${tile.color},0.30)`);
      grad.addColorStop(1, `rgba(${tile.color},0)`);
      g.fillStyle = grad;
      g.fillRect(tile.x - rad, tile.y - rad, rad * 2, rad * 2);
    }
    for (const lamp of game.lanterns) {
      const x = (lamp.x + 0.5) * TILE - cam.x;
      const y = (lamp.y + 0.5) * TILE - cam.y;
      if (x < -160 || x > VIEW.width + 160) continue;
      const radius = lamp.r * TILE * 0.85;
      const flick = 0.16 + Math.sin(game.run.clock * 6 + lamp.x) * 0.03 + night * 0.16;
      const grad = g.createRadialGradient(x, y, 0, x, y, radius);
      grad.addColorStop(0, `rgba(255,196,110,${flick})`);
      grad.addColorStop(0.45, `rgba(255,168,80,${flick * 0.45})`);
      grad.addColorStop(1, 'rgba(255,150,60,0)');
      g.fillStyle = grad;
      g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      // The flame itself.
      if (lamp.kind === 'forge' || lamp.kind === 'lantern') {
        const sway = Math.sin(game.run.clock * 9 + lamp.y * 2) * 1.5;
        g.fillStyle = 'rgba(255,220,140,0.9)';
        g.beginPath();
        g.moveTo(x + sway, y - 10);
        g.quadraticCurveTo(x + 8, y - 2, x, y + 8);
        g.quadraticCurveTo(x - 8, y - 2, x + sway, y - 10);
        g.fill();
      }
    }
    // The keeper's own little light.
    const b = game.player.body;
    const px = (b.x + PLAYER.width / 2) * TILE - cam.x;
    const py = (b.y + PLAYER.height * 0.6) * TILE - cam.y;
    const grad = g.createRadialGradient(px, py, 0, px, py, 2.2 * TILE);
    grad.addColorStop(0, `rgba(255,190,110,${0.10 + night * 0.16})`);
    grad.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = grad;
    g.fillRect(px - 2.2 * TILE, py - 2.2 * TILE, 4.4 * TILE, 4.4 * TILE);
    g.restore();
  }

  function drawVignette(info) {
    const grad = g.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${0.34 + info.darkness * 0.2})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  /** Paint the whole frame for `game` at its mode. */
  function draw(game, mouse, best) {
    cam = { x: Math.round(game.camera.x), y: Math.round(game.camera.y) };
    const info = game.info();
    drawSky(info);
    drawCelestial(info);
    drawParallax(info);
    drawTiles(game, game.run.clock);
    drawHollows(game, game.run.clock);
    drawPlayer(game);
    drawParticles(game);
    const { run } = game;
    if (run.mode === MODE_PLAY && !run.crafting) drawAim(game, mouse);
    drawDarkness(game, info);
    drawGlow(game, info);
    drawVignette(info);

    if (run.mode === MODE_PLAY || run.mode === MODE_PAUSED) {
      drawHud(g, game);
      if (run.crafting) drawCraftPanel(g, game);
    }
    if (run.mode === MODE_TITLE) drawTitle(g, best);
    else if (run.mode === MODE_PAUSED && !run.crafting) drawPaused(g, game);
    else if (run.mode === MODE_WON || run.mode === MODE_LOST) drawEndScreen(g, game, run.mode, best);
  }

  return { draw };
}
