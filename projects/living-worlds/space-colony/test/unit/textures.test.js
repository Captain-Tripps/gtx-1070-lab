import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import * as textures from '../../src/textures.js';

test('textures module imports safely without a DOM', () => {
  assert.strictEqual(typeof textures.makeTextureSet, 'function');
  assert.strictEqual(typeof textures.makeEnvironmentTexture, 'function');
});

// Minimal canvas stub: the 2D context needs the methods makeTextureSet calls.
function stubCanvas(size) {
  const ctx = {
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    fillRect: () => {},
    fillStyle: '#000',
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => {},
    closePath: () => {},
    fill: () => {},
    arc: () => {},
    ellipse: () => {},
    strokeStyle: '',
    lineWidth: 1,
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    putImageData: () => {},
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {}
  };
  return { width: size, height: size, getContext: () => ctx };
}

const KEYS = ['weatheredMetal', 'panel', 'rivetBand', 'heatStain', 'wood', 'stone', 'solar'];

test('makeTextureSet(4242) has all seven texture keys', () => {
  globalThis.document = { createElement: () => stubCanvas(256) };
  try {
    const set = textures.makeTextureSet(4242);
    for (const key of KEYS) {
      assert.ok(set[key], `${key} missing`);
      assert.ok(set[key].map instanceof THREE.Texture, `${key} map missing`);
      assert.ok(set[key].roughnessMap instanceof THREE.Texture, `${key} roughnessMap missing`);
    }
  } finally {
    delete globalThis.document;
  }
});

test('makeTextureSet caches texture sets per seed (solar identity holds)', () => {
  globalThis.document = { createElement: () => stubCanvas(256) };
  try {
    const a = textures.makeTextureSet(4242);
    const b = textures.makeTextureSet(4242);
    assert.strictEqual(a, b, 'same seed returned different sets');
    assert.strictEqual(a.solar, b.solar, 'solar not cached');
  } finally {
    delete globalThis.document;
  }
});
