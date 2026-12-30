import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { createAnvil } from '../../src/anvil.js';

const REQUIRED_PARTS = [
  'anvil-stand-base',
  'anvil-stand-step',
  'anvil-waist',
  'anvil-head',
  'anvil-hardy-hole',
  'anvil-heel-step'
];

test('createAnvil() builds a named group with all parts', () => {
  const group = createAnvil();
  assert.ok(group.isGroup);
  assert.strictEqual(group.name, 'anvil');
  assert.ok(group.children.length >= 6, `children ${group.children.length}`);
  const names = new Set(group.children.map((c) => c.name));
  for (const part of REQUIRED_PARTS) {
    assert.ok(names.has(part), `missing part ${part}`);
  }
});

test('createAnvil() fits the height and footprint budget', () => {
  const group = createAnvil();
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const height = box.max.y - box.min.y;
  const width = box.max.x - box.min.x;
  const depth = box.max.z - box.min.z;
  assert.ok(Math.abs(box.min.y) <= 0.05, `base at y ${box.min.y}`);
  assert.ok(height <= 3.2 + 1e-6, `height ${height}`);
  assert.ok(width <= 4.5 + 1e-6, `width ${width}`);
  assert.ok(depth <= 3.0 + 1e-6, `depth ${depth}`);
});

test('createAnvil(stub textures) does not throw', () => {
  const stub = {
    weatheredMetal: { map: null, roughnessMap: null }
  };
  const group = createAnvil(stub);
  assert.strictEqual(group.name, 'anvil');

  // A stub carrying real THREE.Texture objects exercises the map-assignment
  // path without needing a DOM.
  const textured = createAnvil({
    weatheredMetal: { map: new THREE.Texture(), roughnessMap: new THREE.Texture() }
  });
  assert.strictEqual(textured.name, 'anvil');
});

test('every anvil mesh casts shadow', () => {
  const group = createAnvil();
  let meshes = 0;
  group.traverse((obj) => {
    if (obj.isMesh) {
      meshes++;
      assert.strictEqual(obj.castShadow, true, `mesh ${obj.name} castShadow false`);
    }
  });
  assert.ok(meshes >= 6, `only ${meshes} meshes`);
});
