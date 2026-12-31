import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { Characters } from '../../src/characters.js';

function build() {
  return new Characters(new THREE.Scene());
}

// Pin speed/phase so the animation value at a chosen time is exact.
function pin(worker, speed, phase) {
  worker.speed = speed;
  worker.phase = phase;
}

test('dwarf child order is body, head, beard, helmet, arms, legs, tool', () => {
  const c = build();
  const smith = c.workers.find((w) => w.action === 'smithing');
  const types = smith.mesh.children.map((ch) => ch.geometry.type);
  assert.deepStrictEqual(types, [
    'CylinderGeometry', // body
    'SphereGeometry',   // head
    'ConeGeometry',     // beard
    'SphereGeometry',   // helmet
    'CylinderGeometry', // left arm
    'CylinderGeometry', // right arm
    'CylinderGeometry', // left leg
    'CylinderGeometry', // right leg
    'BoxGeometry'       // hammer
  ]);
});

test('smithing dwarves swing arms (children 4-5), legs stay still', () => {
  const c = build();
  const smith = c.workers.find((w) => w.action === 'smithing');
  pin(smith, 1, Math.PI / 6); // cycle = pi/6 -> armSwing = sin(pi/2) * 0.3 = 0.3
  c.update(0);
  const m = smith.mesh;
  assert.ok(Math.abs(m.children[4].rotation.x - 0.3) < 1e-9, 'left arm not swinging');
  assert.ok(Math.abs(m.children[5].rotation.x - 0.3) < 1e-9, 'right arm not swinging');
  assert.strictEqual(m.children[6].rotation.x, 0, 'left leg swinging during smithing');
  assert.strictEqual(m.children[7].rotation.x, 0, 'right leg swinging during smithing');
});

test('hauling dwarves swing legs (children 6-7), arms stay still', () => {
  const c = build();
  const hauler = c.workers.find((w) => w.action === 'hauling');
  pin(hauler, 1, Math.PI / 4); // cycle = pi/4 -> walkCycle = sin(pi/2) = 1 -> legs 0.4
  c.update(0);
  const m = hauler.mesh;
  assert.ok(Math.abs(m.children[6].rotation.x - 0.4) < 1e-9, 'left leg not swinging');
  assert.ok(Math.abs(m.children[7].rotation.x - 0.4) < 1e-9, 'right leg not swinging');
  assert.strictEqual(m.children[4].rotation.x, 0, 'arm swinging during hauling');
  assert.strictEqual(m.children[5].rotation.x, 0, 'arm swinging during hauling');
});
