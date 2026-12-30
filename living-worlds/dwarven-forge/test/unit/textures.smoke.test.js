import test from 'node:test';
import assert from 'node:assert';
import * as textures from '../../src/textures.js';

test('textures module imports safely without a DOM', () => {
  // Module top-level must not touch document; canvases are created lazily
  // inside makeTextureSet so importing under plain Node cannot throw.
  assert.strictEqual(typeof textures.makeTextureSet, 'function');
});