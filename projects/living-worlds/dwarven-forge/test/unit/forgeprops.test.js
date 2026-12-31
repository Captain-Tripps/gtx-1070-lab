import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { createWorkstation, createWeaponRack, createBarrel } from '../../src/forgeprops.js';

// Unit tests run under plain Node (no DOM), so tests pass stub texture sets
// instead of makeTextureSet() - same pattern as anvil.test.js.
function stubTextures() {
  return {
    wood: { map: new THREE.Texture(), roughnessMap: new THREE.Texture() },
    weatheredMetal: { map: new THREE.Texture(), roughnessMap: new THREE.Texture() }
  };
}

function meshSnapshot(group) {
  const rows = [];
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (o.isMesh) {
      rows.push({
        name: o.name,
        position: o.position.toArray(),
        rotation: o.rotation.toArray()
      });
    }
  });
  return rows;
}

test('createWorkstation() builds a named compound bench group', () => {
  const group = createWorkstation(stubTextures());
  assert.ok(group.isGroup);
  assert.strictEqual(group.name, 'workstation');
  let meshes = 0;
  group.traverse((o) => { if (o.isMesh) meshes++; });
  assert.ok(meshes >= 8, `only ${meshes} meshes`);
  const names = new Set(meshSnapshot(group).map((r) => r.name));
  assert.ok(names.has('workstation-top'), 'missing bench top');
  assert.ok(names.has('workstation-brace'), 'missing cross brace');
  // Four legs: leg-0 .. leg-3.
  for (let i = 0; i < 4; i++) {
    assert.ok(names.has(`workstation-leg-${i}`), `missing leg ${i}`);
  }
  // Three shaped tools replacing the old plain cylinders.
  assert.ok(names.has('workstation-hammer-head'), 'missing hammer');
  assert.ok(names.has('workstation-tongs-pivot'), 'missing tongs');
  assert.ok(names.has('workstation-chisel'), 'missing chisel');
});

test('createWorkstation() fits the old bench footprint and height budget', () => {
  const group = createWorkstation(stubTextures());
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const height = box.max.y - box.min.y;
  const width = box.max.x - box.min.x;
  const depth = box.max.z - box.min.z;
  // Old bench: 8 x 1 x 4 at (0, 0.5, -4) plus tool cylinders above it.
  assert.ok(box.min.y >= -0.05, `sinks below floor: ${box.min.y}`);
  assert.ok(height <= 3, `height ${height}`);
  assert.ok(width <= 8.4, `width ${width}`);
  assert.ok(depth <= 4.4, `depth ${depth}`);
  // Bench surface stays at the old y=1.0 so tools and anvil sightlines hold.
  const top = group.children.find((c) => c.name === 'workstation-top');
  assert.ok(top, 'no named top mesh');
  const topBox = new THREE.Box3().setFromObject(top);
  assert.ok(Math.abs(topBox.max.y - 1.0) <= 0.05, `bench surface at ${topBox.max.y}`);
});

test('createWorkstation() is deterministic across calls', () => {
  const a = meshSnapshot(createWorkstation(stubTextures()));
  const b = meshSnapshot(createWorkstation(stubTextures()));
  assert.deepStrictEqual(a, b);
});

test('createWorkstation() without textures falls back to the old palette', () => {
  const group = createWorkstation();
  const top = group.children.find((c) => c.name === 'workstation-top');
  assert.ok(top, 'no named top mesh');
  // Fallback must match the pre-detail-pass bench material.
  assert.strictEqual(top.material.color.getHex(), 0x5a4030);
});

test('createWorkstation() accepts real texture maps', () => {
  const group = createWorkstation(stubTextures());
  const top = group.children.find((c) => c.name === 'workstation-top');
  assert.ok(top.material.map, 'top has no map with textures supplied');
});

test('every workstation mesh casts shadow', () => {
  const group = createWorkstation(stubTextures());
  let meshes = 0;
  group.traverse((obj) => {
    if (obj.isMesh) {
      meshes++;
      assert.strictEqual(obj.castShadow, true, `mesh ${obj.name} castShadow false`);
    }
  });
  assert.ok(meshes >= 8);
});

// ---- Weapon rack (A2) ----

test('createWeaponRack() builds a named compound rack with hung weapons', () => {
  const group = createWeaponRack(stubTextures());
  assert.ok(group.isGroup);
  assert.strictEqual(group.name, 'weapon-rack');
  let meshes = 0;
  group.traverse((o) => { if (o.isMesh) meshes++; });
  assert.ok(meshes >= 6, `only ${meshes} meshes`);
  const names = new Set(meshSnapshot(group).map((r) => r.name));
  assert.ok(names.has('weapon-rack-post-0') && names.has('weapon-rack-post-1'), 'missing posts');
  assert.ok(names.has('weapon-rack-crossbar-0') && names.has('weapon-rack-crossbar-1'), 'missing crossbars');
  assert.ok(names.has('weapon-rack-sword-blade'), 'missing sword');
  assert.ok(names.has('weapon-rack-axe-head'), 'missing axe');
  assert.ok(names.has('weapon-rack-mallet-head'), 'missing mallet');
});

test('createWeaponRack() fits the footprint budget', () => {
  const group = createWeaponRack(stubTextures());
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const width = box.max.x - box.min.x;
  const height = box.max.y - box.min.y;
  const depth = box.max.z - box.min.z;
  assert.ok(width <= 1.5, `width ${width}`);
  assert.ok(height <= 6.2, `height ${height}`);
  assert.ok(depth <= 3.2, `depth ${depth}`);
});

test('createWeaponRack() is deterministic across calls', () => {
  const a = meshSnapshot(createWeaponRack(stubTextures()));
  const b = meshSnapshot(createWeaponRack(stubTextures()));
  assert.deepStrictEqual(a, b);
});

test('every weapon-rack mesh casts shadow', () => {
  const group = createWeaponRack(stubTextures());
  let meshes = 0;
  group.traverse((obj) => {
    if (obj.isMesh) {
      meshes++;
      assert.strictEqual(obj.castShadow, true, `mesh ${obj.name} castShadow false`);
    }
  });
  assert.ok(meshes >= 6);
});

// ---- Barrel (A3) ----

test('createBarrel() builds a staved barrel with bands, top and chime', () => {
  const group = createBarrel(stubTextures());
  assert.ok(group.isGroup);
  assert.strictEqual(group.name, 'barrel');
  let meshes = 0;
  group.traverse((o) => { if (o.isMesh) meshes++; });
  assert.ok(meshes >= 6, `only ${meshes} meshes`);
  const names = new Set(meshSnapshot(group).map((r) => r.name));
  assert.ok(names.has('barrel-staves'), 'missing stave body');
  for (let i = 0; i < 4; i++) {
    assert.ok(names.has(`barrel-band-${i}`), `missing band ${i}`);
  }
  assert.ok(names.has('barrel-top'), 'missing top');
});

test('createBarrel() matches the old cylinder height and bulge budget', () => {
  const group = createBarrel(stubTextures());
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const height = box.max.y - box.min.y;
  const width = box.max.x - box.min.x;
  const depth = box.max.z - box.min.z;
  assert.ok(height >= 2.4 && height <= 2.6, `height ${height}`);
  assert.ok(width <= 2.8, `width ${width}`);
  assert.ok(depth <= 2.8, `depth ${depth}`);
  assert.ok(Math.abs(box.min.y + 1.25) <= 0.05, `base at ${box.min.y}`);
});

test('createBarrel() is deterministic across calls', () => {
  const a = meshSnapshot(createBarrel(stubTextures()));
  const b = meshSnapshot(createBarrel(stubTextures()));
  assert.deepStrictEqual(a, b);
});

test('every barrel mesh casts shadow', () => {
  const group = createBarrel(stubTextures());
  let meshes = 0;
  group.traverse((obj) => {
    if (obj.isMesh) {
      meshes++;
      assert.strictEqual(obj.castShadow, true, `mesh ${obj.name} castShadow false`);
    }
  });
  assert.ok(meshes >= 6);
});
