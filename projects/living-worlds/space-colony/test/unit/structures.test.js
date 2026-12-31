import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { Structures } from '../../src/structures.js';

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

function build() {
  const scene = new THREE.Scene();
  const s = new Structures(scene);
  return s;
}

function groupsNamed(root, prefix) {
  const out = [];
  root.traverse((o) => { if (o.name && o.name.startsWith(prefix)) out.push(o); });
  return out;
}

function meshCount(group) {
  let n = 0;
  group.traverse((o) => { if (o.isMesh) n++; });
  return n;
}

function snapshot(root) {
  const out = [];
  root.traverse((o) => out.push([o.name || '', o.type]));
  return out;
}

test('six habitat modules exist, each with >= 8 meshes', () => {
  const s = build();
  const habitats = groupsNamed(s.group, 'habitat-module');
  assert.strictEqual(habitats.length, 6, `found ${habitats.length}`);
  for (const h of habitats) {
    assert.ok(meshCount(h) >= 8, `${h.name} has only ${meshCount(h)} meshes`);
  }
});

test('habitat ribs and airlock detail present', () => {
  const s = build();
  const [habitat] = groupsNamed(s.group, 'habitat-module');
  const ribs = [];
  const airlock = [];
  habitat.traverse((o) => {
    if (o.isMesh && o.name.startsWith('habitat-rib')) ribs.push(o);
    if (o.isMesh && o.name.startsWith('habitat-airlock')) airlock.push(o);
  });
  assert.ok(ribs.length >= 3, `only ${ribs.length} ribs`);
  assert.ok(airlock.length >= 2, `only ${airlock.length} airlock parts`);
});

test('two cargo container stacks, each container with >= 4 meshes', () => {
  const s = build();
  const containers = groupsNamed(s.group, 'cargo-container');
  assert.strictEqual(containers.length, 6, `found ${containers.length} containers`);
  for (const c of containers) {
    assert.ok(meshCount(c) >= 4, `${c.name} has only ${meshCount(c)} meshes`);
  }
});

test('container castings and door bars present', () => {
  const s = build();
  const [container] = groupsNamed(s.group, 'cargo-container');
  let castings = 0, bars = 0;
  container.traverse((o) => {
    if (o.isMesh && o.name.includes('casting')) castings++;
    if (o.isMesh && o.name.includes('door-bar')) bars++;
  });
  assert.ok(castings >= 2, `only ${castings} castings`);
  assert.ok(bars >= 2, `only ${bars} door bars`);
});

test('deterministic structure across two instantiations', () => {
  assert.deepStrictEqual(snapshot(build().group), snapshot(build().group));
});

test('biodome groups named, >= 4 children, frame + base textured', () => {
  const s = build();
  const domes = groupsNamed(s.group, 'biodome');
  assert.strictEqual(domes.length, 2, `found ${domes.length}`);
  for (const d of domes) {
    let children = 0, textured = 0, wireframeTextured = 0;
    d.traverse((o) => {
      if (o === d) return;
      if (o.isMesh) {
        children++;
        if (o.material.map) textured++;
        if (o.material.map && o.material.wireframe) wireframeTextured++;
      }
    });
    assert.ok(children >= 4, `${d.name} has only ${children} meshes`);
    assert.ok(textured >= 2, `${d.name} has only ${textured} textured meshes`);
    assert.strictEqual(wireframeTextured, 1, `${d.name} wireframe frame not textured`);
  }
});

test('every solar-tinted box (farm + rover panels) carries a map', () => {
  const s = build();
  const panels = [];
  s.group.traverse((o) => {
    if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' &&
        o.material.color.getHex() === 0x1a1a3a) panels.push(o);
  });
  assert.ok(panels.length >= 6, `found ${panels.length} solar panels`);
  for (const p of panels) {
    assert.ok(p.material.map, `solar panel at ${p.position.toArray()} has no map`);
  }
});

test('update() targets (solar panels, mining lights) are cached at build time', () => {
  const s = build();
  // The cache must equal a fresh traverse with the same criteria.
  const freshSolar = [];
  const freshLights = [];
  s.group.traverse((o) => {
    if (o.geometry && o.geometry.type === 'BoxGeometry' &&
        o.material && o.material.color.getHex() === 0x1a1a3a) freshSolar.push(o);
    if (o.material && o.material.emissive &&
        o.material.color.getHex() === 0xff6b35) freshLights.push(o);
  });
  assert.ok(Array.isArray(s.solarPanels), 'no solarPanels cache');
  assert.ok(Array.isArray(s.miningLights), 'no miningLights cache');
  assert.deepStrictEqual(s.solarPanels, freshSolar);
  assert.deepStrictEqual(s.miningLights, freshLights);
  assert.ok(s.solarPanels.length >= 6, `only ${s.solarPanels.length} solar panels cached`);
});

test('update() drives the cached solar panels and mining lights', () => {
  const s = build();
  assert.ok(s.solarPanels.length >= 1 && s.miningLights.length >= 1, 'cache empty');
  const panel = s.solarPanels[0];
  const light = s.miningLights[0];
  const panelBefore = panel.rotation.x;
  s.update(1.0);
  // Solar tracking at t=1.0, index 0: PI/6 + sin(0.2) * 0.1.
  assert.notStrictEqual(panel.rotation.x, panelBefore, 'panel did not track');
  assert.ok(Math.abs(panel.rotation.x - (Math.PI / 6 + Math.sin(0.2) * 0.1)) < 1e-9,
    `panel tilt ${panel.rotation.x} != expected formula`);
  // Mining blink at t=1.0: sin(4) < 0 -> 0.5.
  assert.strictEqual(light.material.emissiveIntensity, 0.5, 'mining light did not blink');
});