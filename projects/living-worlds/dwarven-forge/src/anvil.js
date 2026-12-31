import * as THREE from 'three';
import { roundedBox, extrudeProfile, lathe } from './detail.js';

// ============================================================
// ANVIL MODULE - compound anvil for the detail pass (pilot item 1)
// Local origin: base sits at y=0. Height <= 3.2, footprint <= 4.5 x 3.0.
// ============================================================

// Anvil side silhouette (x = length along the anvil, horn toward +x).
// Traced clockwise: heel underside, heel step, waist rise, flat face,
// horn curve to a point, horn underside back to the waist, heel overhang.
const HEAD_PROFILE = [
  [-2.0, 0.2],   // heel underside, back
  [-2.0, 0.6],   // heel top, back
  [-1.3, 0.6],   // heel step front edge
  [-1.15, 0.95], // step up to the face
  [0.55, 0.95],  // face, front end
  [1.4, 0.78],   // horn curve (slight downward taper)
  [2.2, 0.5],    // horn tip
  [1.0, 0.18],   // horn underside
  [0.65, 0.0],   // waist, front
  [-0.65, 0.0],  // waist, back
  [-1.6, 0.2]    // heel underside overhang
];

// Tapered waist column (surface of revolution): narrow mid, flared top.
const WAIST_PROFILE = [
  [0.85, 0.0],
  [0.62, 0.35],
  [0.55, 0.75],
  [0.8, 1.05]
];

function ironMaterial(textures) {
  const tw = textures && textures.weatheredMetal;
  if (tw && tw.map) {
    return new THREE.MeshStandardMaterial({
      map: tw.map,
      roughnessMap: tw.roughnessMap ?? null,
      // Mid-gray base so the warm forge light shows the form; the map
      // supplies the dark weathered-iron palette. Metalness kept low
      // enough that diffuse light reads in the dim cave.
      color: 0x9a948a,
      roughness: 0.72,
      metalness: 0.55
    });
  }
  // Fallback matches the pre-detail-pass anvil palette.
  return new THREE.MeshStandardMaterial({
    color: 0x2a2a2a,
    roughness: 0.8,
    metalness: 0.7
  });
}

function darkInsetMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0x0d0d0d,
    roughness: 0.95,
    metalness: 0.3
  });
}

function mesh(geo, mat, name) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.castShadow = true;
  return m;
}

export function createAnvil(textures = {}) {
  const group = new THREE.Group();
  group.name = 'anvil';

  const iron = ironMaterial(textures);
  const dark = darkInsetMaterial();

  // Stand: two stacked chamfered slabs.
  const base = mesh(roundedBox(3.2, 0.45, 2.3), iron, 'anvil-stand-base');
  base.position.y = 0.225;
  group.add(base);

  const step = mesh(roundedBox(2.4, 0.45, 1.7), iron, 'anvil-stand-step');
  step.position.y = 0.675;
  group.add(step);

  // Waist: tapered column from the stand to the head.
  const waist = mesh(lathe(WAIST_PROFILE, 20), iron, 'anvil-waist');
  waist.position.y = 0.9;
  group.add(waist);

  // Head: extruded silhouette with heel step, flat face and horn.
  // DoubleSide so the extrusion reads correctly regardless of winding.
  const headMat = iron.clone();
  headMat.side = THREE.DoubleSide;
  const head = mesh(extrudeProfile(HEAD_PROFILE, 1.6, 0.04), headMat, 'anvil-head');
  head.position.y = 1.95;
  group.add(head);

  // Hardy hole: dark square inset in the face, just forward of the heel step.
  const hardy = mesh(new THREE.BoxGeometry(0.5, 0.12, 0.5), dark, 'anvil-hardy-hole');
  hardy.position.set(-0.55, 2.835, 0);
  group.add(hardy);

  // Heel step pad: small block resting on the heel.
  const heelPad = mesh(roundedBox(0.5, 0.22, 0.9), iron, 'anvil-heel-step');
  heelPad.position.set(-1.65, 2.66, 0);
  group.add(heelPad);

  return group;
}
