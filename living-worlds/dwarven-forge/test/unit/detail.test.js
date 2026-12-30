import test from 'node:test';
import assert from 'node:assert';
import {
  seededRandom,
  roundedBox,
  lathe,
  extrudeProfile,
  gearGeometry,
  scatterGreebles
} from '../../src/detail.js';

test('seededRandom is deterministic for a given seed', () => {
  const a = seededRandom(42);
  const b = seededRandom(42);
  const seqA = Array.from({ length: 5 }, () => a());
  const seqB = Array.from({ length: 5 }, () => b());
  assert.deepStrictEqual(seqA, seqB);
  for (const v of seqA) assert.ok(v >= 0 && v < 1);
});

test('roundedBox keeps the requested dimensions', () => {
  const geo = roundedBox(2, 1, 1);
  assert.ok(geo.getAttribute('position'));
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const size = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z];
  assert.ok(Math.abs(size[0] - 2) <= 0.2, `x size ${size[0]}`);
  assert.ok(Math.abs(size[1] - 1) <= 0.2, `y size ${size[1]}`);
  assert.ok(Math.abs(size[2] - 1) <= 0.2, `z size ${size[2]}`);
});

test('lathe builds a surface of revolution within the profile bounds', () => {
  const geo = lathe([[1, 0], [1.2, 0.5], [0.8, 1], [0, 1.2]]);
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  assert.ok(bb.max.x <= 1.2 + 1e-6 && bb.min.x >= -1.2 - 1e-6);
  assert.ok(bb.max.z <= 1.2 + 1e-6 && bb.min.z >= -1.2 - 1e-6);
  assert.ok(Math.abs(bb.min.y) <= 1e-6 && Math.abs(bb.max.y - 1.2) <= 1e-6);
});

test('extrudeProfile centers the extrusion on the origin', () => {
  const geo = extrudeProfile([[-1, -1], [1, -1], [1, 1], [-1, 1]], 2, 0.1);
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const tol = 0.1 + 1e-6;
  assert.ok(Math.abs(bb.min.z + 1) <= tol, `min z ${bb.min.z}`);
  assert.ok(Math.abs(bb.max.z - 1) <= tol, `max z ${bb.max.z}`);
});

test('gearGeometry has teeth (vertex count and tip radius)', () => {
  const geo = gearGeometry(12, 5, 1, 1);
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const slack = 0.2;
  assert.ok(bb.max.x <= 5 + 1 + slack && bb.min.x >= -(5 + 1 + slack));
  assert.ok(bb.max.y <= 5 + 1 + slack && bb.min.y >= -(5 + 1 + slack));
  assert.ok(geo.getAttribute('position').count > 200, `verts ${geo.getAttribute('position').count}`);
});

test('scatterGreebles is deterministic and stays in bounds', () => {
  const bounds = { x: [-1, 1], y: [0, 1], z: [-1, 1] };
  const a = scatterGreebles(10, bounds, 7);
  const b = scatterGreebles(10, bounds, 7);
  assert.strictEqual(a.length, 10);
  assert.deepStrictEqual(a, b);
  for (const g of a) {
    assert.ok(g.position[0] >= -1 && g.position[0] <= 1);
    assert.ok(g.position[1] >= 0 && g.position[1] <= 1);
    assert.ok(g.position[2] >= -1 && g.position[2] <= 1);
    assert.strictEqual(g.position.length, 3);
    assert.strictEqual(g.rotation.length, 3);
    assert.ok(typeof g.scale === 'number' && g.scale > 0);
  }
});