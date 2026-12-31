import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { Spacecraft } from '../../src/spacecraft.js';

// Minimal canvas stub so makeTextureSet works under plain Node.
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
globalThis.document = { createElement: () => stubCanvas(256) };

function collect(ship) {
  const out = { meshes: 0, names: new Set() };
  ship.ship.traverse((o) => {
    if (o.isMesh) {
      out.meshes++;
      if (o.name) out.names.add(o.name);
    }
  });
  return out;
}

function snapshot(ship) {
  const out = [];
  ship.ship.traverse((o) => out.push([o.name || '', o.type]));
  return out;
}

test('Spacecraft builds a compound ship with >= 10 meshes and named parts', () => {
  const ship = new Spacecraft(new THREE.Scene());
  const { meshes, names } = collect(ship);
  assert.ok(meshes >= 10, `only ${meshes} meshes`);
  for (const required of ['ship-hull', 'ship-nose', 'ship-engine-bell-0', 'ship-engine-bell-1',
    'ship-engine-glow-0', 'ship-engine-glow-1', 'ship-cockpit-canopy', 'ship-cockpit-frame']) {
    assert.ok(names.has(required), `missing ${required}`);
  }
});

test('hull material carries a texture map (env/texture wiring)', () => {
  const ship = new Spacecraft(new THREE.Scene());
  let hull = null;
  ship.ship.traverse((o) => { if (o.name === 'ship-hull') hull = o; });
  assert.ok(hull, 'no ship-hull');
  assert.ok(hull.material.map, 'hull has no map');
});

test('landing legs stay direct animated children (update() contract)', () => {
  const ship = new Spacecraft(new THREE.Scene());
  const legs = ship.ship.children.filter((c) =>
    c.geometry && c.geometry.type === 'CylinderGeometry' &&
    c.material && c.material.color.getHex() === 0x5a5a6a);
  assert.strictEqual(legs.length, 4, `found ${legs.length} legs`);
});

test('engine glow discs stay direct animated children (update() contract)', () => {
  const ship = new Spacecraft(new THREE.Scene());
  const glows = ship.ship.children.filter((c) =>
    c.material && c.material.emissive && c.material.color.getHex() === 0x4a9eff);
  assert.strictEqual(glows.length, 2, `found ${glows.length} glow discs`);
});

test('deterministic child structure across two instantiations', () => {
  assert.deepStrictEqual(snapshot(new Spacecraft(new THREE.Scene())),
    snapshot(new Spacecraft(new THREE.Scene())));
});
