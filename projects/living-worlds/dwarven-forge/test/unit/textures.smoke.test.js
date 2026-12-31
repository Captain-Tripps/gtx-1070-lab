import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import * as textures from '../../src/textures.js';

test('textures module imports safely without a DOM', () => {
  // Module top-level must not touch document; canvases are created lazily
  // inside makeTextureSet so importing under plain Node cannot throw.
  assert.strictEqual(typeof textures.makeTextureSet, 'function');
});

// Minimal canvas stub: the 2D context needs the methods makeTextureSet calls.
function stubCanvas(size) {
  const calls = [];
  const ctx = {
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    fillRect: (...a) => calls.push(['fillRect', ...a]),
    fillStyle: '#000',
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => calls.push(['stroke']),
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
  return {
    width: size,
    height: size,
    getContext: () => ctx,
    calls
  };
}

test('makeTextureSet includes a stone texture with map + roughnessMap', () => {
  globalThis.document = { createElement: (tag) => stubCanvas(256) };
  try {
    const set = textures.makeTextureSet();
    assert.ok(set.stone, 'stone key missing');
    assert.ok(set.stone.map instanceof THREE.Texture, 'stone map missing');
    assert.ok(set.stone.roughnessMap instanceof THREE.Texture, 'stone roughnessMap missing');
  } finally {
    delete globalThis.document;
  }
});
