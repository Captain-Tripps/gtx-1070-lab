import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { Characters } from '../../src/characters.js';

function build() {
  return new Characters(new THREE.Scene());
}

test('walking astronauts and patrol robots carry their config path', () => {
  const c = build();
  const walkers = c.astronauts.filter((a) => a.userData.task === 'walking');
  assert.strictEqual(walkers.length, 2);
  for (const a of walkers) {
    assert.ok(Array.isArray(a.userData.path) && a.userData.path.length >= 2,
      'walker has no path');
  }
  const patrols = c.robots.filter((r) => r.userData.task === 'patrol');
  assert.strictEqual(patrols.length, 2);
  for (const r of patrols) {
    assert.ok(Array.isArray(r.userData.path), 'patrol robot has no path');
  }
});

test('walkers and patrollers move along their paths; static tasks stay put', () => {
  const c = build();
  const walker = c.astronauts.find((a) => a.userData.task === 'walking');
  const patrol = c.robots.find((r) => r.userData.task === 'patrol');
  const maintainer = c.astronauts.find((a) => a.userData.task === 'maintenance');

  // Pin path so the t=0.5 positions are deterministic (waypoints are [x, z]).
  walker.userData.path = [[0, 0], [10, 0]];
  patrol.userData.path = [[-30, 30], [30, 30]];

  const start = {
    walker: walker.position.clone(),
    patrol: patrol.position.clone(),
    maintainer: maintainer.position.clone()
  };

  c.update(0.5);

  // Walker: speed in [1.5,2), so at t=0.5 progress in (0,0.2) -> x in (0,2).
  assert.ok(walker.position.x > start.walker.x && walker.position.x < 10,
    `walker did not advance along path (x=${walker.position.x})`);
  assert.strictEqual(walker.position.z, 0);

  // Patrol: speed in [0.8,1.4) -> x advanced past start, still on the segment.
  assert.ok(patrol.position.x > start.patrol.x && patrol.position.x <= 30,
    `patrol robot did not advance (x=${patrol.position.x})`);

  // Static task: untouched.
  assert.strictEqual(maintainer.position.x, start.maintainer.x);
  assert.strictEqual(maintainer.position.z, start.maintainer.z);
});
