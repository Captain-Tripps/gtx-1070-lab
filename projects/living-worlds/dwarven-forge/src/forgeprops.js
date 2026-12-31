import * as THREE from 'three';
import { roundedBox, extrudeProfile, lathe, seededRandom } from './detail.js';

// ============================================================
// FORGE PROPS MODULE - compound builds for the rollout detail pass
// Local origin = station origin; the bench occupies the same
// footprint the old box bench had: 8 x ~1 x 4 centered at (0, ~0.5, -4).
// Every constructor takes an optional texture set and falls back to the
// pre-detail-pass palette when maps are absent (anvil.js pattern).
// ============================================================

function woodMaterial(textures, tint = 0x5a4030) {
  const tw = textures && textures.wood;
  if (tw && tw.map) {
    return new THREE.MeshStandardMaterial({
      map: tw.map,
      roughnessMap: tw.roughnessMap ?? null,
      color: tint,
      roughness: 0.9,
      metalness: 0.1
    });
  }
  return new THREE.MeshStandardMaterial({ color: tint, roughness: 0.9, metalness: 0.1 });
}

function steelMaterial(textures) {
  const tw = textures && textures.weatheredMetal;
  if (tw && tw.map) {
    return new THREE.MeshStandardMaterial({
      map: tw.map,
      roughnessMap: tw.roughnessMap ?? null,
      color: 0x4a4a4a,
      roughness: 0.6,
      metalness: 0.7
    });
  }
  return new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.6, metalness: 0.8 });
}

function mesh(geo, mat, name) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.castShadow = true;
  return m;
}

// Slim tapered tool arm (tongs), extruded in the XY plane, base at y=0.
const TONG_ARM_PROFILE = [
  [-0.05, 0.0],
  [0.05, 0.0],
  [0.035, 1.15],
  [-0.035, 1.15]
];

// Chisel: wide at the socket, tapering to a narrow blade tip.
const CHISEL_PROFILE = [
  [-0.09, 0.0],
  [0.09, 0.0],
  [0.05, 0.9],
  [0.02, 1.05],
  [-0.02, 1.05],
  [-0.05, 0.9]
];

// Sword blade: narrow parallelogram tapering to a point at the top.
const SWORD_BLADE_PROFILE = [
  [-0.11, 0.0],
  [0.11, 0.0],
  [0.08, 2.1],
  [0.0, 2.5]
];

// Axe head: crescent with a bearded notch, mounted at the haft top.
const AXE_HEAD_PROFILE = [
  [0.0, 0.0],
  [0.42, 0.1],
  [0.58, 0.45],
  [0.42, 0.8],
  [0.0, 0.68],
  [0.16, 0.34]
];

export function createWorkstation(textures = {}) {
  const group = new THREE.Group();
  group.name = 'workstation';

  const wood = woodMaterial(textures);
  const steel = steelMaterial(textures);
  const handleWood = woodMaterial(textures, 0x4a3020);

  // Bench top: chamfered slab, surface at y=1.0 (matches the old bench).
  const top = mesh(roundedBox(8, 0.3, 4, 0.06), wood, 'workstation-top');
  top.position.set(0, 0.85, -4);
  top.receiveShadow = true;
  group.add(top);

  // Four chamfered legs.
  const legPositions = [
    [-3.5, -5.5], [3.5, -5.5], [-3.5, -2.5], [3.5, -2.5]
  ];
  legPositions.forEach(([x, z], i) => {
    const leg = mesh(roundedBox(0.45, 0.7, 0.45), wood, `workstation-leg-${i}`);
    leg.position.set(x, 0.35, z);
    group.add(leg);
  });

  // Cross brace between the legs.
  const brace = mesh(roundedBox(6.6, 0.25, 0.25), wood, 'workstation-brace');
  brace.position.set(0, 0.3, -4);
  group.add(brace);

  // Small tool rack along the back edge of the bench top.
  const rack = mesh(roundedBox(3.2, 0.18, 0.5), wood, 'workstation-rack');
  rack.position.set(0, 1.09, -5.3);
  group.add(rack);

  // Tongs resting against the rack: pivot rivet + two splayed arms.
  const pivot = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8), steel, 'workstation-tongs-pivot');
  pivot.position.set(-1, 1.3, -5.3);
  pivot.rotation.x = Math.PI / 2;
  group.add(pivot);
  const armGeo = extrudeProfile(TONG_ARM_PROFILE, 0.07, 0.02);
  [-1, 1].forEach((side, i) => {
    const arm = mesh(armGeo, steel, `workstation-tongs-arm-${i}`);
    arm.position.set(-1 + side * 0.06, 1.3, -5.3);
    arm.rotation.z = -side * 0.1;
    group.add(arm);
  });

  // Hammer leaning on the rack: tilted handle + chamfered head at its top.
  const handle = mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.6, 8), handleWood, 'workstation-hammer-handle');
  handle.position.set(0.2, 1.6, -5.25);
  handle.rotation.z = 0.45;
  group.add(handle);
  const head = mesh(roundedBox(0.55, 0.35, 0.35, 0.05), steel, 'workstation-hammer-head');
  head.position.set(0.55, 2.32, -5.25);
  head.rotation.z = 0.45;
  group.add(head);

  // Chisel leaning beside the hammer.
  const chisel = mesh(extrudeProfile(CHISEL_PROFILE, 0.1, 0.02), steel, 'workstation-chisel');
  chisel.position.set(1.0, 1.0, -5.25);
  chisel.rotation.z = -0.2;
  group.add(chisel);

  return group;
}

// Weapon rack: two posts + two crossbars with a sword, axe and mallet hung
// between them. Local origin = rack center at post mid-height; caller places
// the group at the old rack position (world y=3), so posts span local
// y -3..+3 exactly like the old 6-tall post.
export function createWeaponRack(textures = {}) {
  const group = new THREE.Group();
  group.name = 'weapon-rack';

  const steel = steelMaterial(textures);
  const gripWood = woodMaterial(textures, 0x4a3020);
  const rand = seededRandom(11);

  // Posts and crossbars.
  [-1.2, 1.2].forEach((z, i) => {
    const post = mesh(roundedBox(0.3, 6, 0.3), steel, `weapon-rack-post-${i}`);
    post.position.set(0, 0, z);
    group.add(post);
  });
  [1.2, -2.2].forEach((y, i) => {
    const bar = mesh(roundedBox(0.25, 0.25, 2.6), steel, `weapon-rack-crossbar-${i}`);
    bar.position.set(0, y, 0);
    group.add(bar);
  });

  // Bounded seeded tilt so hung weapons read as lived-in, never chaotic.
  const tilt = () => (rand() - 0.5) * 0.16;

  // Sword hanging from the top crossbar: grip, crossguard, tapered blade.
  const sword = new THREE.Group();
  sword.name = 'weapon-rack-sword';
  const grip = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 8), gripWood, 'weapon-rack-sword-grip');
  grip.position.y = 1.5;
  sword.add(grip);
  const guard = mesh(roundedBox(0.5, 0.12, 0.12, 0.04), steel, 'weapon-rack-sword-guard');
  guard.position.y = 1.16;
  sword.add(guard);
  const blade = mesh(extrudeProfile(SWORD_BLADE_PROFILE, 0.06, 0.02), steel, 'weapon-rack-sword-blade');
  blade.position.y = 1.2;
  blade.rotation.z = Math.PI; // tip down
  sword.add(blade);
  sword.position.z = -0.8;
  sword.rotation.z = tilt();
  group.add(sword);

  // Axe: vertical haft with a crescent head at the top.
  const axe = new THREE.Group();
  axe.name = 'weapon-rack-axe';
  const haft = mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.8, 8), gripWood, 'weapon-rack-axe-haft');
  axe.add(haft);
  const axeHead = mesh(extrudeProfile(AXE_HEAD_PROFILE, 0.08, 0.02), steel, 'weapon-rack-axe-head');
  axeHead.position.set(0.07, 0.7, 0);
  axe.add(axeHead);
  axe.position.z = 0;
  axe.rotation.z = tilt();
  group.add(axe);

  // Mallet: haft with a chamfered head at the top.
  const mallet = new THREE.Group();
  mallet.name = 'weapon-rack-mallet';
  const malletHaft = mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8), gripWood, 'weapon-rack-mallet-haft');
  mallet.add(malletHaft);
  const malletHead = mesh(roundedBox(0.55, 0.5, 0.5, 0.06), steel, 'weapon-rack-mallet-head');
  malletHead.position.y = 1.05;
  mallet.add(malletHead);
  mallet.position.z = 0.8;
  mallet.rotation.z = tilt();
  group.add(mallet);

  return group;
}

// Bulged stave profile for barrels: [radius, y] pairs, chimes at +/-1.25.
const BARREL_STAVE_PROFILE = [
  [1.1, -1.25],
  [1.28, -0.7],
  [1.32, 0.0],
  [1.28, 0.7],
  [1.1, 1.25]
];

export function createBarrel(textures = {}) {
  const group = new THREE.Group();
  group.name = 'barrel';

  const wood = woodMaterial(textures, 0x6b4423);
  const topWood = woodMaterial(textures, 0x5a3413);
  const steel = steelMaterial(textures);

  // Staved body: bulged surface of revolution, chimes at +/-1.25.
  const staves = mesh(lathe(BARREL_STAVE_PROFILE, 16), wood, 'barrel-staves');
  group.add(staves);

  // Iron bands hugging the bulge at the old y offsets.
  [-0.9, -0.3, 0.3, 0.9].forEach((y, i) => {
    const band = mesh(new THREE.TorusGeometry(1.28, 0.08, 8, 16), steel, `barrel-band-${i}`);
    band.position.y = y;
    band.rotation.x = Math.PI / 2;
    group.add(band);
  });

  // Lid and chime plates close the body.
  const top = mesh(new THREE.CircleGeometry(1.1, 16), topWood, 'barrel-top');
  top.rotation.x = -Math.PI / 2;
  top.position.y = 1.25;
  top.receiveShadow = true;
  group.add(top);
  const bottom = mesh(new THREE.CircleGeometry(1.1, 16), topWood, 'barrel-bottom');
  bottom.rotation.x = Math.PI / 2;
  bottom.position.y = -1.25;
  group.add(bottom);

  return group;
}
