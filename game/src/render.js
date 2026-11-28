// The renderer: a parallax sky and hills, chunk-cached tiles (only visible chunks are drawn),
// animated water, the builder and creatures, particles, dynamic torch/cave lighting, weather,
// and finally the HUD. Everything is original pixel art generated in art.js.
import {
  AIR, BLOCKS, CHUNK, LAVA, TILE, TORCH, VIEW, WATER, WORLD,
} from './config.js';
import { hash2 } from './random.js';
import {
  drawBlockIcon, drawItemIcon, initArt, tileTexture,
} from './art.js';
import { drawUI } from './ui.js';

const CHUNK_PX = CHUNK * TILE;
const HALF_W = VIEW.width / 2;
const HALF_H = VIEW.height / 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  initArt();

  const chunks = new Map();
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW.width / 2;
  lightCanvas.height = VIEW.height / 2;
  const lightCtx = lightCanvas.getContext('2d');

  function getChunk(world, cx, cy) {
    const key = `${cx},${cy}`;
    const version = world.chunkVersion[cy * world.chunkCols + cx];
    let entry = chunks.get(key);
    if (entry && entry.version === version) return entry.canvas;
    if (!entry) {
      const c = document.createElement('canvas');
      c.width = CHUNK_PX;
      c.height = CHUNK_PX;
      entry = { canvas: c, version: -1 };
      chunks.set(key, entry);
    }
    const g = entry.canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, CHUNK_PX, CHUNK_PX);
    const x0 = cx * CHUNK;
    const y0 = cy * CHUNK;
    for (let ty = 0; ty < CHUNK; ty += 1) {
      for (let tx = 0; tx < CHUNK; tx += 1) {
        const wx = x0 + tx;
        const wy = y0 + ty;
        if (wx >= world.width || wy >= world.height) continue;
        const id = world.get(wx, wy);
        if (id === AIR) continue;
        const tex = tileTexture(id, wx, wy);
        if (!tex) continue;
        g.drawImage(tex, tx * TILE, ty * TILE);
      }
    }
    entry.version = version;
    return entry.canvas;
  }

  function pruneChunks(cam) {
    if (chunks.size < 90) return;
    for (const [key, entry] of chunks) {
      const [cx, cy] = key.split(',').map(Number);
      if (Math.abs(cx * CHUNK + 8 - cam.x) > 80 || Math.abs(cy * CHUNK + 8 - cam.y) > 50) chunks.delete(key);
    }
  }

  function drawSky(game) {
    const cam = game.camera;
    const colors = game.sky();
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, colors.top);
    grad.addColorStop(1, colors.bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    const p = game.phase();
    const isNight = p > game.phase ? false : p > 165;
    // Stars.
    if (isNight) {
      const fade = Math.min(1, (p - 165) / 30);
      ctx.fillStyle = `rgba(230,240,255,${0.75 * fade})`;
      for (let i = 0; i < 90; i += 1) {
        const sx = hash2(i, 1, 3) * VIEW.width;
        const sy = hash2(i, 1, 7) * VIEW.height * 0.55;
        const tw = 0.6 + Math.sin(game.time * 2 + i) * 0.4;
        ctx.fillRect(sx, sy, tw > 0.8 ? 2 : 1, tw > 0.8 ? 2 : 1);
      }
    }
    // Sun by day, moon by night.
    if (p < 165) {
      const t = Math.max(0, Math.min(1, p / 165));
      const x = -80 + t * (VIEW.width + 160);
      const y = VIEW.height * 0.72 - Math.sin(t * Math.PI) * VIEW.height * 0.56;
      const glow = ctx.createRadialGradient(x, y, 8, x, y, 120);
      glow.addColorStop(0, 'rgba(255,236,160,0.75)');
      glow.addColorStop(1, 'rgba(255,220,130,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 120, y - 120, 240, 240);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillRect(x - 22, y - 22, 44, 44);
      ctx.fillStyle = '#fff8d8';
      ctx.fillRect(x - 16, y - 16, 32, 32);
    } else {
      const t = (p - 165) / 95;
      const x = -80 + t * (VIEW.width + 160);
      const y = VIEW.height * 0.7 - Math.sin(t * Math.PI) * VIEW.height * 0.5;
      const glow = ctx.createRadialGradient(x, y, 6, x, y, 90);
      glow.addColorStop(0, 'rgba(200,220,255,0.35)');
      glow.addColorStop(1, 'rgba(180,200,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 90, y - 90, 180, 180);
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(x - 17, y - 20, 34, 38);
      ctx.fillStyle = '#b9c8ee';
      ctx.fillRect(x - 6, y - 12, 12, 12);
      ctx.fillRect(x + 5, y + 4, 7, 9);
    }
    // Clouds drift slowly, parallaxed with the camera.
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    for (let i = 0; i < 7; i += 1) {
      const drift = (game.time * 3 + i * 251) % (VIEW.width + 400) - 200;
      const cx = ((drift - cam.x * 4) % 1600 + 1600) % 1600 - 160;
      const cy = 50 + hash2(i, 4, 2) * 150 + (cam.y - 40) * -1.2;
      const w = 90 + hash2(i, 4, 5) * 90;
      ctx.fillRect(cx, cy, w, 12);
      ctx.fillRect(cx + 16, cy - 10, w * 0.6, 12);
      ctx.fillRect(cx + 32, cy + 12, w * 0.5, 10);
    }
    // Rolling hills in three parallax layers.
    const surface = game.world.surfaceAt(cam.x);
    const horizon = HALF_H + (surface - cam.y) * TILE;
    const depth = Math.max(0, (cam.y - surface) / 8);
    if (depth < 3) {
      const alpha = Math.max(0, 1 - depth / 3);
      const layers = [
        { off: 0.22, amp: 0.9, color: '#729a86', base: 0 },
        { off: 0.45, amp: 0.6, color: '#4f7f6b', base: 26 },
        { off: 0.7, amp: 0.4, color: '#376452', base: 54 },
      ];
      for (const layer of layers) {
        const shift = -cam.x * TILE * layer.off;
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = layer.color;
        ctx.beginPath();
        ctx.moveTo(0, VIEW.height);
        for (let sx = 0; sx <= VIEW.width + 40; sx += 40) {
          const wx = (sx + shift) * 0.0022 * (1 + layer.amp);
          const y = horizon + layer.base - 40 - Math.sin(wx) * 42 - Math.sin(wx * 2.7 + layer.base) * 18;
          ctx.lineTo(sx, y);
        }
        ctx.lineTo(VIEW.width, VIEW.height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // Underground: a dark cave backdrop instead of the distant view.
    if (depth > 0.3) {
      const a = Math.min(0.97, depth / 2.4);
      const cave = ctx.createLinearGradient(0, 0, 0, VIEW.height);
      cave.addColorStop(0, '#0d0a10');
      cave.addColorStop(0.6, '#171018');
      cave.addColorStop(1, '#201620');
      ctx.globalAlpha = a;
      ctx.fillStyle = cave;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.globalAlpha = 1;
    }
  }

  function drawWorld(game) {
    const { world, camera } = game;
    const originX = HALF_W - camera.x * TILE;
    const originY = HALF_H - camera.y * TILE;
    const cx0 = Math.max(0, Math.floor((camera.x - HALF_W / TILE - 1) / CHUNK));
    const cx1 = Math.min(world.chunkCols - 1, Math.floor((camera.x + HALF_W / TILE + 1) / CHUNK));
    const cy0 = Math.max(0, Math.floor((camera.y - HALF_H / TILE - 1) / CHUNK));
    const cy1 = Math.min(world.chunkRows - 1, Math.floor((camera.y + HALF_H / TILE + 1) / CHUNK));
    for (let cy = cy0; cy <= cy1; cy += 1) {
      for (let cx = cx0; cx <= cx1; cx += 1) {
        const chunk = getChunk(world, cx, cy);
        ctx.drawImage(chunk, Math.round(originX + cx * CHUNK_PX), Math.round(originY + cy * CHUNK_PX));
      }
    }

    // Animated water surface and flickering torch flames.
    const tx0 = Math.max(0, Math.floor(camera.x - HALF_W / TILE) - 1);
    const tx1 = Math.min(world.width - 1, Math.floor(camera.x + HALF_W / TILE) + 1);
    const ty0 = Math.max(0, Math.floor(camera.y - HALF_H / TILE) - 1);
    const ty1 = Math.min(world.height - 1, Math.floor(camera.y + HALF_H / TILE) + 1);
    ctx.save();
    for (let ty = ty0; ty <= ty1; ty += 1) {
      for (let tx = tx0; tx <= tx1; tx += 1) {
        const id = world.get(tx, ty);
        if (id === WATER && world.get(tx, ty - 1) !== WATER) {
          const sx = originX + tx * TILE;
          const sy = originY + ty * TILE;
          const wobble = Math.sin(game.time * 2.2 + tx * 0.7) * 2;
          ctx.fillStyle = 'rgba(196,240,255,0.5)';
          ctx.fillRect(sx, sy + 2 + wobble, TILE, 2);
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(sx + 6, sy + 8 - wobble, 10, 1);
        } else if (id === TORCH) {
          const sx = originX + tx * TILE + 16;
          const sy = originY + ty * TILE + 8;
          const f = Math.sin(game.time * 11 + tx * 3) * 1.6;
          ctx.fillStyle = 'rgba(255,190,80,0.75)';
          ctx.fillRect(sx - 2, sy - 2 + f * 0.3, 5, 6);
          ctx.fillStyle = 'rgba(255,246,200,0.9)';
          ctx.fillRect(sx - 1, sy + f * 0.3, 2, 3);
        }
      }
    }
    ctx.restore();
  }

  function drawTarget(game) {
    const target = game.target();
    const cam = game.camera;
    const sx = Math.round(HALF_W + (target.x - cam.x) * TILE);
    const sy = Math.round(HALF_H + (target.y - cam.y) * TILE);
    const id = game.world.get(target.x, target.y);
    const def = BLOCKS[id];
    const buildKey = game.buildMode ? game.selected() : null;
    const reachable = Math.hypot(target.x + 0.5 - (game.player.x + game.player.w / 2), target.y + 0.5 - (game.player.y + game.player.h / 2)) <= 6.2;
    if (!reachable) return;
    ctx.save();
    if (game.buildMode) {
      if (buildKey) {
        ctx.globalAlpha = 0.55;
        drawBlockIcon(ctx, buildKey, sx + 2, sy + 2, TILE - 4);
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = id === AIR ? 'rgba(140,235,190,0.85)' : 'rgba(240,120,120,0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
    } else if (def && id !== AIR) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
      const mine = game.player.mine;
      if (mine && mine.x === target.x && mine.y === target.y && mine.progress > 0.02) {
        const p = Math.min(1, mine.progress);
        ctx.strokeStyle = `rgba(20,16,20,${0.35 + p * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx + TILE * 0.3, sy + 4);
        ctx.lineTo(sx + TILE * 0.5, sy + TILE * 0.4);
        ctx.lineTo(sx + TILE * 0.32, sy + TILE * 0.62);
        ctx.lineTo(sx + TILE * 0.5, sy + TILE - 4);
        ctx.stroke();
        if (p > 0.4) {
          ctx.beginPath();
          ctx.moveTo(sx + TILE - 5, sy + TILE * 0.3);
          ctx.lineTo(sx + TILE * 0.62, sy + TILE * 0.5);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(10,10,14,0.5)';
        ctx.fillRect(sx + 3, sy + TILE - 6, (TILE - 6) * p, 3);
      }
    }
    // A small crosshair for pointer aiming.
    if (game.aim && game.aimActive) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1;
      const cx = HALF_W + (game.aim.x - cam.x) * TILE;
      const cy = HALF_H + (game.aim.y - cam.y) * TILE;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy);
      ctx.lineTo(cx + 6, cy);
      ctx.moveTo(cx, cy - 6);
      ctx.lineTo(cx, cy + 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlayer(game, originX, originY) {
    const p = game.player;
    const w = p.w * TILE;
    const h = p.h * TILE;
    const sx = originX + (p.x + p.w / 2) * TILE;
    const sy = originY + (p.y + p.h) * TILE;
    const swing = Math.sin(p.walkTime * 9) * (Math.abs(p.vx) > 0.8 ? 1 : 0);
    const bob = Math.abs(Math.sin(p.walkTime * 9)) * 1.5 * Math.min(1, Math.abs(p.vx));
    ctx.save();
    ctx.translate(sx, sy - bob);
    ctx.scale(p.facing, 1);
    if (p.hurtTimer > 0 && Math.floor(game.time * 30) % 2 === 0) ctx.globalAlpha = 0.6;
    const bw = w;
    // Legs.
    ctx.fillStyle = '#3c5a86';
    ctx.fillRect(-bw * 0.42, -h * 0.42, bw * 0.34, h * 0.3 + swing * 3);
    ctx.fillRect(bw * 0.08, -h * 0.42, bw * 0.34, h * 0.3 - swing * 3);
    ctx.fillStyle = '#5b3a24';
    ctx.fillRect(-bw * 0.46, -h * 0.14 + swing * 3, bw * 0.42, h * 0.14);
    ctx.fillRect(bw * 0.04, -h * 0.14 - swing * 3, bw * 0.42, h * 0.14);
    // Backpack behind.
    ctx.fillStyle = '#7a4d2b';
    ctx.fillRect(-bw * 0.66, -h * 0.76, bw * 0.32, h * 0.32);
    // Torso: cream shirt and blue overalls.
    ctx.fillStyle = '#e7dcc4';
    ctx.fillRect(-bw * 0.42, -h * 0.76, bw * 0.84, h * 0.34);
    ctx.fillStyle = '#4f7fa8';
    ctx.fillRect(-bw * 0.4, -h * 0.52, bw * 0.8, h * 0.2);
    ctx.fillRect(-bw * 0.18, -h * 0.74, bw * 0.36, h * 0.24);
    // Scarf.
    ctx.fillStyle = '#d9763f';
    ctx.fillRect(-bw * 0.46, -h * 0.82, bw * 0.92, h * 0.09);
    ctx.fillRect(bw * 0.24, -h * 0.79, bw * 0.24, h * 0.16);
    // Head.
    ctx.fillStyle = '#e5b48c';
    ctx.fillRect(-bw * 0.34, -h * 0.99, bw * 0.68, h * 0.21);
    ctx.fillStyle = '#4a3226';
    ctx.fillRect(-bw * 0.36, -h * 1.02, bw * 0.72, h * 0.09);
    ctx.fillRect(-bw * 0.36, -h * 0.98, bw * 0.14, h * 0.12);
    // Eye and smile.
    ctx.fillStyle = '#25201c';
    ctx.fillRect(bw * 0.12, -h * 0.93, 2, 3);
    // Arm with the tool.
    const armSwing = game.player.swing > 0 ? -0.9 + (1 - game.player.swing / 0.25) * 1.1 : 0.2;
    ctx.save();
    ctx.translate(bw * 0.25, -h * 0.72);
    ctx.rotate(armSwing);
    ctx.fillStyle = '#e5b48c';
    ctx.fillRect(0, 0, bw * 0.24, h * 0.2);
    ctx.restore();
    ctx.restore();

    // Equipped tool, drawn in the hand at the facing side.
    const pick = game.pick();
    const sword = game.sword();
    const toolKey = sword ? Object.keys(sword ? {} : {}) : null;
    let iconKey = null;
    if (game.player.swing > 0 && sword && game.entities.some((e) => e.def.hostile && Math.hypot(e.x - p.x, e.y - p.y) < 3)) iconKey = null;
    if (iconKey) drawItemIcon(ctx, iconKey, sx + p.facing * 12, sy - 40, 18);
    void pick;
    void toolKey;
  }

  function drawCreature(g, e, ox, oy) {
    const w = e.w * TILE;
    const h = e.h * TILE;
    const sx = ox + (e.x + e.w / 2) * TILE;
    const sy = oy + (e.y + e.h) * TILE;
    const walk = Math.sin(e.anim * 10) * (Math.abs(e.vx) > 0.6 ? 1 : 0);
    const squash = e.type === 'slime' ? 1 + Math.sin(e.anim * 8) * 0.08 + (e.onGround ? 0 : -0.15) : 1;
    g.save();
    g.translate(sx, sy);
    g.scale(e.facing, 1);
    if (e.hurt > 0) g.globalAlpha = 0.7;
    const type = e.type;
    if (type === 'cow' || type === 'pig' || type === 'sheep') {
      const body = type === 'cow' ? '#efe8da' : type === 'pig' ? '#e39a98' : '#efe8d6';
      const dark = type === 'cow' ? '#3a3434' : type === 'pig' ? '#c97b79' : '#cfc3a8';
      g.fillStyle = dark;
      g.fillRect(-w * 0.34, -h * 0.42 + walk, w * 0.2, h * 0.42 + (walk > 0 ? 2 : 0));
      g.fillRect(w * 0.14, -h * 0.42 - walk, w * 0.2, h * 0.42 - (walk > 0 ? 2 : 0));
      g.fillStyle = body;
      g.fillRect(-w * 0.44, -h * 0.86, w * 0.8, h * 0.5);
      if (type === 'cow') {
        g.fillStyle = '#3a3434';
        g.fillRect(-w * 0.34, -h * 0.8, w * 0.22, h * 0.2);
        g.fillRect(w * 0.05, -h * 0.66, w * 0.16, h * 0.22);
        g.fillStyle = '#d8c8b0';
        g.fillRect(w * 0.16, -h * 0.94, w * 0.2, h * 0.22);
      }
      if (type === 'sheep') {
        g.fillStyle = '#f6f1e2';
        for (let i = 0; i < 4; i += 1) g.fillRect(-w * 0.4 + i * w * 0.2, -h * 0.94, w * 0.18, h * 0.14);
      }
      if (type === 'pig') {
        g.fillStyle = '#f0b0ad';
        g.fillRect(w * 0.22, -h * 0.7, w * 0.16, h * 0.12);
      }
      // Head and ears.
      g.fillStyle = body;
      g.fillRect(w * 0.28, -h * 0.98, w * 0.26, h * 0.3);
      g.fillStyle = dark;
      g.fillRect(w * 0.34, -h * 0.86, w * 0.16, h * 0.1);
      g.fillStyle = '#2b2522';
      g.fillRect(w * 0.44, -h * 0.92, 3, 3);
      if (type === 'cow') {
        g.fillStyle = '#e9dcc0';
        g.fillRect(w * 0.3, -h * 1.02, w * 0.06, h * 0.1);
        g.fillRect(w * 0.46, -h * 1.02, w * 0.06, h * 0.1);
      }
    } else if (type === 'chicken') {
      g.fillStyle = '#e8b84a';
      g.fillRect(-w * 0.1, -h * 0.32 + walk, w * 0.1, h * 0.32);
      g.fillRect(w * 0.08, -h * 0.32 - walk, w * 0.1, h * 0.32);
      g.fillStyle = '#f4efe2';
      g.fillRect(-w * 0.36, -h * 0.78, w * 0.66, h * 0.5);
      g.fillStyle = '#e6dfd0';
      g.fillRect(-w * 0.4, -h * 0.62, w * 0.18, h * 0.24);
      g.fillStyle = '#f4efe2';
      g.fillRect(w * 0.2, -h * 0.98, w * 0.24, h * 0.28);
      g.fillStyle = '#d94f3d';
      g.fillRect(w * 0.26, -h * 1.04, w * 0.1, h * 0.08);
      g.fillStyle = '#e8a33c';
      g.fillRect(w * 0.44, -h * 0.9, w * 0.12, h * 0.07);
      g.fillStyle = '#2b2522';
      g.fillRect(w * 0.3, -h * 0.94, 2, 3);
    } else if (type === 'zombie') {
      const sway = Math.sin(e.anim * 6) * 3;
      g.fillStyle = '#3e4a3a';
      g.fillRect(-w * 0.4, -h * 0.38 + walk, w * 0.3, h * 0.38);
      g.fillRect(w * 0.08, -h * 0.38 - walk, w * 0.3, h * 0.38);
      g.fillStyle = '#4d6a58';
      g.fillRect(-w * 0.44, -h * 0.8, w * 0.88, h * 0.44);
      g.fillStyle = '#3e4a3a';
      g.fillRect(-w * 0.46, -h * 0.62, w * 0.9, h * 0.1);
      g.fillStyle = '#6f9a78';
      g.fillRect(-w * 0.32, -h * 1.0, w * 0.64, h * 0.22);
      g.fillStyle = '#2a3a2c';
      g.fillRect(-w * 0.2, -h * 0.92, w * 0.14, 4);
      g.fillRect(w * 0.1, -h * 0.92, w * 0.14, 4);
      g.fillStyle = '#6f9a78';
      g.fillRect(-w * 0.6, -h * 0.72 + sway, w * 0.18, h * 0.34);
      g.fillRect(w * 0.44, -h * 0.72 - sway, w * 0.18, h * 0.34);
    } else if (type === 'skeleton') {
      g.strokeStyle = '#e6e0d2';
      g.fillStyle = '#e6e0d2';
      g.fillRect(-w * 0.36, -h * 0.36 + walk, w * 0.12, h * 0.36);
      g.fillRect(w * 0.16, -h * 0.36 - walk, w * 0.12, h * 0.36);
      g.fillRect(-w * 0.24, -h * 0.78, w * 0.48, h * 0.06);
      g.fillRect(-w * 0.06, -h * 0.78, w * 0.12, h * 0.42);
      for (let i = 0; i < 3; i += 1) g.fillRect(-w * 0.22, -h * 0.72 + i * h * 0.1, w * 0.44, 3);
      g.fillRect(-w * 0.28, -h * 0.98, w * 0.56, h * 0.18);
      g.fillStyle = '#25272c';
      g.fillRect(-w * 0.16, -h * 0.92, w * 0.12, 4);
      g.fillRect(w * 0.04, -h * 0.92, w * 0.12, 4);
      g.fillStyle = '#e6e0d2';
      g.fillRect(-w * 0.5, -h * 0.7, w * 0.14, h * 0.06);
      g.fillRect(-w * 0.5, -h * 0.6, w * 0.14, h * 0.3);
      // Bow in the front hand.
      g.strokeStyle = '#9a6a3a';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(w * 0.42, -h * 0.55, h * 0.22, -Math.PI * 0.6, Math.PI * 0.6);
      g.stroke();
    } else if (type === 'slime') {
      const rw = w * 0.5;
      const rh = h * 0.45 * squash;
      g.fillStyle = 'rgba(96,196,122,0.82)';
      g.beginPath();
      g.ellipse(0, -rh, rw, rh, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(140,230,160,0.55)';
      g.beginPath();
      g.ellipse(-rw * 0.22, -rh * 1.3, rw * 0.3, rh * 0.4, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1e3424';
      g.fillRect(-rw * 0.35, -rh * 1.2, 5, 6);
      g.fillRect(rw * 0.2, -rh * 1.2, 5, 6);
    } else if (type === 'spider') {
      g.strokeStyle = '#2b2529';
      g.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const off = -w * 0.24 + i * w * 0.16;
        const wig = Math.sin(e.anim * 12 + i) * 3;
        g.beginPath();
        g.moveTo(off, -h * 0.5);
        g.lineTo(off - w * 0.14, -h * 0.2 + wig);
        g.lineTo(off - w * 0.22, -2);
        g.stroke();
        g.beginPath();
        g.moveTo(off, -h * 0.5);
        g.lineTo(off + w * 0.14, -h * 0.2 - wig);
        g.lineTo(off + w * 0.22, -2);
        g.stroke();
      }
      g.fillStyle = '#2b2529';
      g.beginPath();
      g.ellipse(0, -h * 0.52, w * 0.32, h * 0.3, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#3b3339';
      g.beginPath();
      g.ellipse(w * 0.18, -h * 0.56, w * 0.16, h * 0.2, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#d94f45';
      g.fillRect(w * 0.22, -h * 0.66, 3, 3);
      g.fillRect(w * 0.3, -h * 0.63, 3, 3);
    }
    g.restore();

    if (e.def.hostile && e.hp < e.maxHp) {
      const bw = Math.max(18, w * 0.8);
      g.fillStyle = 'rgba(10,12,16,0.65)';
      g.fillRect(sx - bw / 2, sy - h - 9, bw, 5);
      g.fillStyle = '#d95757';
      g.fillRect(sx - bw / 2 + 1, sy - h - 8, (bw - 2) * Math.max(0, e.hp / e.maxHp), 3);
    }
  }

  function drawLighting(game) {
    const darkness = game.darkness();
    if (darkness < 0.03) return;
    const cam = game.camera;
    const w = lightCanvas.width;
    const h = lightCanvas.height;
    lightCtx.clearRect(0, 0, w, h);
    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.fillStyle = `rgba(5,7,16,${(0.9 * darkness).toFixed(3)})`;
    lightCtx.fillRect(0, 0, w, h);
    lightCtx.globalCompositeOperation = 'destination-out';
    const ox = HALF_W - cam.x * TILE;
    const oy = HALF_H - cam.y * TILE;
    const lights = [];
    const player = game.player;
    lights.push({ x: player.x + player.w / 2, y: player.y + player.h / 2, r: 2.6, soft: true });
    for (const l of game.world.lights) {
      if (Math.abs(l.x - cam.x) > 34 || Math.abs(l.y - cam.y) > 24) continue;
      lights.push(l);
      if (lights.length > 60) break;
    }
    for (const l of lights) {
      const sx = (ox + (l.x + 0.5) * TILE) / 2;
      const sy = (oy + (l.y + 0.5) * TILE) / 2;
      const r = (l.r ?? 6) * TILE * 0.5 * (0.96 + Math.sin(game.time * 7 + l.x) * 0.04);
      if (sx < -r || sx > w + r || sy < -r || sy > h + r) continue;
      const grad = lightCtx.createRadialGradient(sx, sy, r * 0.1, sx, sy, r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.45, 'rgba(0,0,0,0.72)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = grad;
      lightCtx.beginPath();
      lightCtx.arc(sx, sy, r, 0, Math.PI * 2);
      lightCtx.fill();
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0, VIEW.width, VIEW.height);

    // Warm additive glow around real fires and lamps.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      if (l.soft) continue;
      const sx = ox + (l.x + 0.5) * TILE;
      const sy = oy + (l.y + 0.5) * TILE;
      if (sx < -200 || sx > VIEW.width + 200 || sy < -200 || sy > VIEW.height + 200) continue;
      const r = (l.r ?? 6) * TILE * 0.55;
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      grad.addColorStop(0, `rgba(255,186,86,${0.14 * darkness})`);
      grad.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  function drawWeather(game) {
    const w = game.weather;
    if (!w || w.rain <= 0) return;
    const count = w.kind === 'snow' ? 90 : 130;
    const speed = w.kind === 'snow' ? 36 : 300;
    ctx.save();
    for (let i = 0; i < count; i += 1) {
      const seed = i * 37.37;
      const x = ((seed * 53 + game.time * 40) % (VIEW.width + 120)) - 60;
      const y = ((seed * 97 + game.time * speed) % (VIEW.height + 60)) - 30;
      if (w.kind === 'snow') {
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        const drift = Math.sin(game.time * 1.4 + i) * 18;
        ctx.fillRect(x + drift, y, 3, 3);
      } else {
        ctx.strokeStyle = 'rgba(160,196,235,0.42)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 5, y + 16);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawParticles(game, ox, oy) {
    for (const p of game.particles) {
      const x = ox + p.x * TILE;
      const y = oy + p.y * TILE;
      const a = Math.max(0, Math.min(1, p.life / (p.maxLife || 0.6)));
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      const s = Math.max(2, p.size * TILE);
      ctx.fillRect(x, y, s, s);
    }
    ctx.globalAlpha = 1;
    for (const a of game.arrows) {
      const x = ox + a.x * TILE;
      const y = oy + a.y * TILE;
      const len = Math.hypot(a.vx, a.vy) || 1;
      ctx.strokeStyle = '#e4dcc8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - (a.vx / len) * 12, y - (a.vy / len) * 12);
      ctx.stroke();
      ctx.fillStyle = '#9a8b6a';
      ctx.fillRect(x - 1, y - 1, 3, 3);
    }
  }

  function draw(game, options = {}) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawSky(game);
    drawWorld(game);
    const ox = HALF_W - game.camera.x * TILE;
    const oy = HALF_H - game.camera.y * TILE;

    // Sort creatures behind the player by feet, so overlaps look right.
    const visible = game.entities.filter((e) => {
      const sx = ox + e.x * TILE;
      const sy = oy + e.y * TILE;
      return sx > -80 && sx < VIEW.width + 80 && sy > -120 && sy < VIEW.height + 120;
    });
    for (const e of visible) if (e.y + e.h <= game.player.y + game.player.h * 0.6) drawCreature(ctx, e, ox, oy);
    drawPlayer(game, ox, oy);
    for (const e of visible) if (e.y + e.h > game.player.y + game.player.h * 0.6) drawCreature(ctx, e, ox, oy);
    drawParticles(game, ox, oy);
    drawTarget(game);
    drawLighting(game);
    drawWeather(game);

    // Vignette and hurt flash.
    const vig = ctx.createRadialGradient(HALF_W, HALF_H, VIEW.height * 0.35, HALF_W, HALF_H, VIEW.width * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6,8,14,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    if (game.hurtFlash > 0.01) {
      ctx.fillStyle = `rgba(180,30,30,${Math.min(0.3, game.hurtFlash * 0.28)})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }

    drawUI(ctx, game, {
      best: options.best ?? game.best,
      touch: options.touch ?? false,
      drawItemIcon,
    });
    pruneChunks(game.camera);
  }

  return { draw, ctx };
}

export { WORLD };
