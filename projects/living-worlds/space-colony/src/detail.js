import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// ============================================================
// DETAIL MODULE - compound-geometry helpers for the detail pass
// All helpers are deterministic and side-effect free.
// ============================================================

// Deterministic PRNG (mulberry32). Returns a function yielding [0,1).
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Chamfered box: RoundedBoxGeometry with sensible default bevel.
export function roundedBox(w, h, d, radius = 0.08, smoothness = 2) {
  return new RoundedBoxGeometry(w, h, d, smoothness, radius);
}

// Surface of revolution. profile entries are [radius, y] pairs.
export function lathe(profile, segments = 24) {
  const points = profile.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(points, segments);
}

// Extrude a 2D polygon (points are [x, y]) to a given depth, centered on the
// origin in Z, with a small bevel so edges catch light.
export function extrudeProfile(points, depth, bevel = 0.04) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

// Spur-gear blank: trapezoid teeth around `radius`, extruded to `thickness`,
// centered on the origin in Z.
export function gearGeometry(teeth, radius, toothDepth, thickness) {
  const shape = new THREE.Shape();
  const rRoot = radius;
  const rTip = radius + toothDepth;
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.3) / teeth) * Math.PI * 2;
    const a2 = ((i + 0.55) / teeth) * Math.PI * 2;
    const a3 = ((i + 0.85) / teeth) * Math.PI * 2;
    const ring = [
      [Math.cos(a0) * rRoot, Math.sin(a0) * rRoot],
      [Math.cos(a1) * rTip, Math.sin(a1) * rTip],
      [Math.cos(a2) * rTip, Math.sin(a2) * rTip],
      [Math.cos(a3) * rRoot, Math.sin(a3) * rRoot]
    ];
    ring.forEach(([x, y], k) => {
      if (i === 0 && k === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1
  });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

// Deterministic scatter of small detail props inside an axis-aligned box.
// bounds: { x: [min, max], y: [min, max], z: [min, max] }
export function scatterGreebles(count, bounds, seed) {
  const rand = seededRandom(seed);
  const items = [];
  for (let i = 0; i < count; i++) {
    items.push({
      position: [
        bounds.x[0] + rand() * (bounds.x[1] - bounds.x[0]),
        bounds.y[0] + rand() * (bounds.y[1] - bounds.y[0]),
        bounds.z[0] + rand() * (bounds.z[1] - bounds.z[0])
      ],
      rotation: [rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2],
      scale: 0.5 + rand()
    });
  }
  return items;
}