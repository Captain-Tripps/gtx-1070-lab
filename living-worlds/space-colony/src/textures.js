import * as THREE from 'three';
import { seededRandom } from './detail.js';

// ============================================================
// TEXTURES MODULE - seeded procedural canvas maps for the detail pass
// Everything is generated at runtime; no image files.
// ============================================================

const SIZE = 256;

function makeCanvas(size = SIZE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas;
}

function toTexture(canvas, srgb) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Per-pixel grain so no surface reads as flat plastic.
function grain(ctx, rand, size, amplitude) {
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 2 * amplitude;
    d[i] = Math.min(255, Math.max(0, d[i] + n));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n * 0.9));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n * 0.8));
  }
  ctx.putImageData(img, 0, 0);
}

function fill(ctx, size, rgb) {
  ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  ctx.fillRect(0, 0, size, size);
}

function weatheredMetal(ctx, rand, size) {
  fill(ctx, size, [158, 154, 148]);
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const w = 1 + rand() * 3;
    const g = ctx.createLinearGradient(0, 0, 0, size);
    const dark = rand() > 0.5;
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, dark ? 'rgba(90,82,74,0.5)' : 'rgba(210,190,164,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, size);
  }
  for (let i = 0; i < 900; i++) {
    const v = 120 + rand() * 70;
    ctx.fillStyle = `rgba(${v + 20},${v + 10},${v},0.5)`;
    ctx.fillRect(rand() * size, rand() * size, 1 + rand() * 2, 1 + rand() * 2);
  }
  grain(ctx, rand, size, 18);
}

function panel(ctx, rand, size) {
  fill(ctx, size, [178, 178, 184]);
  const step = 64;
  for (let p = 0; p <= size; p += step) {
    ctx.fillStyle = 'rgba(96,96,102,0.9)';
    ctx.fillRect(p - 1, 0, 2, size);
    ctx.fillRect(0, p - 1, size, 2);
    ctx.fillStyle = 'rgba(224,224,230,0.5)';
    ctx.fillRect(p + 1, 0, 1, size);
    ctx.fillRect(0, p + 1, size, 1);
  }
  for (let x = 0; x <= size; x += step) {
    for (let y = 0; y <= size; y += step) {
      ctx.fillStyle = 'rgba(228,228,234,0.9)';
      ctx.beginPath();
      ctx.arc(x + 8, y + 8, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(88,88,94,0.8)';
      ctx.beginPath();
      ctx.arc(x + 9, y + 9, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  grain(ctx, rand, size, 16);
}

function rivetBand(ctx, rand, size) {
  fill(ctx, size, [176, 132, 64]);
  for (let row = 0; row < 4; row++) {
    const y = 32 + row * 64;
    for (let x = 16; x < size; x += 32) {
      const g = ctx.createRadialGradient(x - 1, y - 1, 1, x, y, 5);
      g.addColorStop(0, 'rgba(232,196,120,0.95)');
      g.addColorStop(0.7, 'rgba(160,116,52,0.9)');
      g.addColorStop(1, 'rgba(96,70,30,0.9)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(110,80,36,0.55)';
    ctx.fillRect(0, y + 10, size, 2);
  }
  grain(ctx, rand, size, 16);
}

function heatStain(ctx, rand, size) {
  fill(ctx, size, [52, 46, 42]);
  for (let i = 0; i < 14; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 12 + rand() * 40;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const warm = rand() > 0.45;
    g.addColorStop(0, warm ? 'rgba(214,96,28,0.55)' : 'rgba(16,12,10,0.6)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  grain(ctx, rand, size, 18);
}

function wood(ctx, rand, size) {
  fill(ctx, size, [92, 64, 40]);
  for (let i = 0; i < 60; i++) {
    const y = rand() * size;
    const dark = rand() > 0.5;
    ctx.strokeStyle = dark ? 'rgba(52,34,20,0.5)' : 'rgba(140,104,66,0.4)';
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 16) {
      ctx.lineTo(x, y + Math.sin(x * 0.05 + i) * 3);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const x = rand() * size;
    const y = rand() * size;
    for (let r = 10; r > 2; r -= 3) {
      ctx.strokeStyle = 'rgba(46,30,18,0.6)';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.6, 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  grain(ctx, rand, size, 16);
}

// Masonry: staggered stone blocks with mortar shadow lines and chipped edges.
function stone(ctx, rand, size) {
  fill(ctx, size, [58, 54, 48]); // mortar
  const rows = 8;
  const cols = 4;
  const bh = size / rows;
  const bw = size / cols;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw / 2;
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + offset;
      const y = r * bh;
      const shade = 88 + Math.floor(rand() * 26);
      ctx.fillStyle = `rgb(${shade},${shade - 3},${shade - 8})`;
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      // Chips and pocks on each block.
      ctx.fillStyle = 'rgba(38,34,30,0.55)';
      for (let k = 0; k < 4; k++) {
        ctx.fillRect(x + 3 + rand() * (bw - 8), y + 3 + rand() * (bh - 8), 2 + rand() * 5, 2 + rand() * 3);
      }
      ctx.fillStyle = 'rgba(150,142,130,0.25)';
      for (let k = 0; k < 3; k++) {
        ctx.fillRect(x + 3 + rand() * (bw - 8), y + 3 + rand() * (bh - 8), 1 + rand() * 3, 1 + rand() * 2);
      }
    }
    ctx.fillStyle = 'rgba(28,25,22,0.7)';
    ctx.fillRect(0, r * bh, size, 2);
  }
  grain(ctx, rand, size, 14);
}

// Solar cells: dark navy base (bright enough that map*tint keeps the colony's
// 0x1a1a3a panels readable), per-cell value jitter, lighter busbar lines.
function solar(ctx, rand, size) {
  fill(ctx, size, [150, 158, 222]);
  const cell = 32;
  for (let x = 0; x < size; x += cell) {
    for (let y = 0; y < size; y += cell) {
      const v = 0.82 + rand() * 0.36;
      const r = Math.round(138 * v);
      const g = Math.round(146 * v);
      const b = Math.round(212 * v);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      ctx.fillStyle = 'rgba(20,22,40,0.9)';
      ctx.fillRect(x, y, cell, 2);
      ctx.fillRect(x, y, 2, cell);
    }
  }
  // Busbar lines across each cell row.
  for (let y = cell / 2; y < size; y += cell) {
    ctx.fillStyle = 'rgba(214,220,250,0.55)';
    ctx.fillRect(0, y - 1, size, 2);
  }
  grain(ctx, rand, size, 10);
}

function roughnessCanvas(seed, base, spread) {
  const canvas = makeCanvas();
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(seed);
  fill(ctx, SIZE, [base, base, base]);
  for (let i = 0; i < 500; i++) {
    const v = base + (rand() - 0.5) * spread;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * SIZE, rand() * SIZE, 2 + rand() * 6, 2 + rand() * 6);
  }
  grain(ctx, rand, SIZE, spread / 2);
  return canvas;
}

const cache = new Map();

// Returns { weatheredMetal, panel, rivetBand, heatStain, wood, stone }, each
// { map: CanvasTexture (sRGB), roughnessMap: CanvasTexture (linear) }.
export function makeTextureSet(seed = 4242) {
  if (cache.has(seed)) return cache.get(seed);
  const draw = (fn, extra) => {
    const color = makeCanvas();
    fn(color.getContext('2d'), seededRandom(seed * 13 + extra), SIZE);
    const rough = roughnessCanvas(seed * 31 + extra, 170, 90);
    return { map: toTexture(color, true), roughnessMap: toTexture(rough, false) };
  };
  const set = {
    weatheredMetal: draw(weatheredMetal, 1),
    panel: draw(panel, 2),
    rivetBand: draw(rivetBand, 3),
    heatStain: draw(heatStain, 4),
    wood: draw(wood, 5),
    stone: draw(stone, 6),
    solar: draw(solar, 7)
  };
  cache.set(seed, set);
  return set;
}

// Equirectangular environment (dark violet space above, orange sun band low,
// teal bio glow near the horizon) so colony metals have something to reflect.
// Applied via PMREMGenerator in main.js.
export function makeEnvironmentTexture(seed = 4242) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#0d0820');
  g.addColorStop(0.6, '#241436');
  g.addColorStop(0.82, '#ff8c2e');
  g.addColorStop(1, '#1a0f1f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  const rand = seededRandom(seed);
  for (let i = 0; i < 10; i++) {
    const x = rand() * 512;
    const y = 150 + rand() * 90;
    const r = 10 + rand() * 30;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, r);
    glow.addColorStop(0, 'rgba(0,206,209,0.7)');
    glow.addColorStop(1, 'rgba(0,150,160,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}