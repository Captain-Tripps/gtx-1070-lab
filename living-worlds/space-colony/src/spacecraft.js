import * as THREE from 'three';
import { lathe, roundedBox, scatterGreebles } from './detail.js';
import { makeTextureSet } from './textures.js';

// ============================================================
// SPACECRAFT - Landing and departure animation cycle
// ============================================================

// Hull: tail plate, flare, straight mid-section, capped at the nose joint.
// [radius, y] pairs; rotated onto the X axis at the old fuselage height.
const HULL_PROFILE = [
  [1.6, -6.5],
  [2.4, -6.0],
  [3.0, -5.2],
  [3.0, 5.8],
  [2.9, 6.0],
  [0.0, 6.0]
];

// Nose: ogive from the hull joint (r=3) to a rounded tip, matching the
// old cone's span (x 6..11).
const NOSE_PROFILE = [
  [3.0, 0.0],
  [2.7, 1.2],
  [2.0, 2.6],
  [1.0, 4.0],
  [0.3, 4.8],
  [0.0, 5.0]
];

// Engine bell: narrow mount flaring to the mouth, spanning x -6..-10
// so the glow disc sits exactly at the bell exit.
const BELL_PROFILE = [
  [1.1, 0.0],
  [1.2, 1.0],
  [1.5, 2.5],
  [1.9, 3.6],
  [2.0, 4.0]
];

export class Spacecraft {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'spacecraft';
    
    this.buildShip();
    this.cycleTime = 0;
    this.cycleDuration = 45; // seconds per complete cycle
    
    scene.add(this.group);
  }

  buildShip() {
    // Main spacecraft body - compound cargo vessel (rollout detail pass B2).
    const shipGroup = new THREE.Group();
    shipGroup.name = 'ship';

    const tex = makeTextureSet();
    const mesh = (geometry, material, name) => {
      const m = new THREE.Mesh(geometry, material);
      m.castShadow = true;
      if (name) m.name = name;
      return m;
    };
    // Clone a texture pair so each material keeps its own repeat.
    const textured = (material, pair, rx, ry) => {
      if (pair && pair.map) {
        const map = pair.map.clone();
        map.repeat.set(rx, ry);
        material.map = map;
        if (pair.roughnessMap) {
          const rough = pair.roughnessMap.clone();
          rough.repeat.set(rx, ry);
          material.roughnessMap = rough;
        }
      }
      return material;
    };

    // Hull: lathe profile with panel plating and rivet-band rows.
    const hullMaterial = textured(new THREE.MeshStandardMaterial({
      color: 0xf5f5f5,
      roughness: 0.3,
      metalness:0.8
    }), tex.panel, 4, 1);
    const hull = mesh(lathe(HULL_PROFILE, 24), hullMaterial, 'ship-hull');
    hull.rotation.z = Math.PI / 2;
    hull.position.y = 6;
    shipGroup.add(hull);

    [-3, 0, 3].forEach((x, i) => {
      const bandMaterial = textured(new THREE.MeshStandardMaterial({
        color: 0xd8d8dc,
        roughness: 0.45,
        metalness: 0.7
      }), tex.rivetBand, 6, 1);
      const band = mesh(new THREE.TorusGeometry(3.06, 0.07, 8, 32), bandMaterial, `ship-hull-band-${i}`);
      band.rotation.y = Math.PI / 2;
      band.position.set(x, 6, 0);
      shipGroup.add(band);
    });

    // Nose: rounded ogive replacing the bare cone.
    const noseMaterial = textured(new THREE.MeshStandardMaterial({
      color: 0xc0c0c0,
      roughness: 0.3,
      metalness: 0.8
    }), tex.weatheredMetal, 2, 1);
    const nose = mesh(lathe(NOSE_PROFILE, 24), noseMaterial, 'ship-nose');
    nose.rotation.z = -Math.PI / 2;
    nose.position.set(6, 6, 0);
    shipGroup.add(nose);

    // Cargo bay (underside): chamfered box with plating.
    const cargoMaterial = textured(new THREE.MeshStandardMaterial({
      color: 0x6a6a7a,
      roughness: 0.6,
      metalness: 0.6
    }), tex.panel, 3, 1);
    const cargoBay = mesh(roundedBox(8, 2, 4, 0.15), cargoMaterial, 'ship-cargo-bay');
    cargoBay.position.set(-2, 4, 0);
    shipGroup.add(cargoBay);

    // Engine bells + glow discs. Glow discs stay direct children with
    // color 0x4a9eff - update() finds them by that hex.
    for (let i = 0; i < 2; i++) {
      const bellMaterial = textured(new THREE.MeshStandardMaterial({
        color: 0x4a4a5a,
        roughness: 0.5,
        metalness: 0.8
      }), tex.weatheredMetal, 2, 1);
      const bell = mesh(lathe(BELL_PROFILE, 20), bellMaterial, `ship-engine-bell-${i}`);
      bell.rotation.z = Math.PI / 2;
      bell.position.set(-6, 6, (i - 0.5) * 3);
      shipGroup.add(bell);

      const glowMaterial = new THREE.MeshStandardMaterial({
        color: 0x4a9eff,
        emissive: 0x4a9eff,
        emissiveIntensity: 2,
        roughness: 0.2
      });
      const glow = new THREE.Mesh(new THREE.CircleGeometry(1.5, 16), glowMaterial);
      glow.name = `ship-engine-glow-${i}`;
      glow.position.set(-10, 6, (i - 0.5) * 3);
      glow.rotation.y = Math.PI / 2;
      shipGroup.add(glow);
    }

    // Landing legs: plain cylinders keep the update() leg contract
    // (CylinderGeometry + 0x5a5a6a direct children), now with weathering.
    for (let i = 0; i < 4; i++) {
      const legMaterial = textured(new THREE.MeshStandardMaterial({
        color: 0x5a5a6a,
        roughness: 0.6,
        metalness: 0.8
      }), tex.weatheredMetal, 1, 2);
      
      const leg = mesh(new THREE.CylinderGeometry(0.3, 0.5, 6, 8), legMaterial, `ship-leg-${i}`);
      
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      leg.position.x = Math.cos(angle) * 3;
      leg.position.z = Math.sin(angle) * 3;
      leg.position.y = 3;
      leg.rotation.z = Math.cos(angle) * 0.3;
      leg.rotation.x = Math.sin(angle) * 0.3;
      
      shipGroup.add(leg);
    }

    // Cockpit: glass-like canopy plus a steel frame ring at its base.
    const cockpitMaterial = new THREE.MeshStandardMaterial({
      color: 0x88ccff,
      emissive: 0x4a9eff,
      emissiveIntensity: 1,
      roughness: 0.1,
      metalness: 0.0,
      transparent: true,
      opacity: 0.7
    });
    const cockpit = mesh(new THREE.SphereGeometry(1.5, 16, 16, 0, Math.PI, 0, Math.PI / 2),
      cockpitMaterial, 'ship-cockpit-canopy');
    cockpit.castShadow = false;
    cockpit.position.set(6, 7, 0);
    cockpit.rotation.z = -Math.PI / 2;
    shipGroup.add(cockpit);

    const frameMaterial = textured(new THREE.MeshStandardMaterial({
      color: 0x9a9aa2,
      roughness: 0.4,
      metalness: 0.8
    }), tex.weatheredMetal, 2, 1);
    const frame = mesh(new THREE.TorusGeometry(1.5, 0.12, 8, 24), frameMaterial, 'ship-cockpit-frame');
    frame.rotation.y = Math.PI / 2;
    frame.position.set(6, 7, 0);
    shipGroup.add(frame);

    // Navigation lights (unchanged positions/colors).
    const navLightPositions = [
      [8.5, 9, 0],   // Top
      [-10, 6, 3],   // Left engine
      [-10, 6, -3]   // Right engine
    ];

    navLightPositions.forEach((pos, index) => {
      const lightMaterial = new THREE.MeshStandardMaterial({
        color: index === 0 ? 0xff6b35 : 0x00ced1,
        emissive: index === 0 ? 0xff6b35 : 0x00ced1,
        emissiveIntensity: 2,
        roughness: 0.3
      });
      
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), lightMaterial);
      light.position.set(...pos);
      shipGroup.add(light);
    });

    // Surface greebles: deterministic scatter hugging the hull crown.
    const greebleGroup = new THREE.Group();
    greebleGroup.name = 'ship-greebles';
    const greebleMaterial = new THREE.MeshStandardMaterial({
      color: 0x8a8a94,
      roughness: 0.55,
      metalness: 0.7
    });
    const greebles = scatterGreebles(6, { x: [-4, 4], y: [8.2, 9.0], z: [-1.2, 1.2] }, 77);
    greebles.forEach((g, i) => {
      const prop = mesh(roundedBox(0.3, 0.2, 0.3, 0.05), greebleMaterial, `ship-greeble-${i}`);
      prop.position.set(...g.position);
      prop.rotation.set(...g.rotation);
      greebleGroup.add(prop);
    });
    shipGroup.add(greebleGroup);

    this.group.add(shipGroup);
    this.ship = shipGroup;
  }

  update(time, delta) {
    this.cycleTime += delta;
    
    // Complete cycle: approach (10s) → land (5s) → stationary (15s) → takeoff (10s) → fly away (5s)
    const cycleProgress = (this.cycleTime % this.cycleDuration) / this.cycleDuration;
    
    let shipY, shipX, shipZ;
    let legExtension = 1; // 0 = retracted, 1 = extended
    
    if (cycleProgress < 0.22) {
      // Approach phase - descending from sky
      const approachProgress = cycleProgress / 0.22;
      shipY = 40 - approachProgress * 30; // Start high, descend to 10
      shipX = 50 - approachProgress * 50; // Move toward landing pad
      shipZ = -30 + approachProgress * 30;
      legExtension = approachProgress; // Extend legs during approach
    } else if (cycleProgress < 0.33) {
      // Landing phase - final descent
      const landProgress = (cycleProgress - 0.22) / 0.11;
      shipY = 10 - landProgress * 4; // Descend to ground level (6)
      shipX = 0;
      shipZ = 0;
      legExtension = 1;
    } else if (cycleProgress < 0.67) {
      // Stationary phase - on ground, cargo operations
      shipY = 6;
      shipX = 0;
      shipZ = 0;
      legExtension = 1;
    } else if (cycleProgress < 0.89) {
      // Takeoff phase - ascending
      const takeoffProgress = (cycleProgress - 0.67) / 0.22;
      shipY = 6 + takeoffProgress * 34; // Ascend to 40
      shipX = takeoffProgress * 50; // Move away from pad
      shipZ = takeoffProgress * 30;
      legExtension = 1 - takeoffProgress; // Retract legs
    } else {
      // Fly away phase - disappearing into distance
      const flyProgress = (cycleProgress - 0.89) / 0.11;
      shipY = 40 + flyProgress * 20;
      shipX = 50 + flyProgress * 30;
      shipZ = 30 + flyProgress * 20;
      legExtension = 0;
    }

    // Apply position and rotation
    this.ship.position.set(shipX, shipY - 6, shipZ);
    
    // Tilt during approach and takeoff
    if (cycleProgress < 0.33 || cycleProgress > 0.67) {
      const tiltPhase = cycleProgress < 0.33 ? cycleProgress / 0.33 : (cycleProgress - 0.67) / 0.33;
      this.ship.rotation.z = Math.sin(tiltPhase * Math.PI) * 0.15;
    } else {
      this.ship.rotation.z = 0;
    }

    // Animate landing legs
    this.ship.children.forEach(child => {
      if (child.geometry && child.geometry.type === 'CylinderGeometry' && 
          child.material && child.material.color.getHex() === 0x5a5a6a) {
        // This is a landing leg
        child.scale.y = legExtension;
        child.position.y = 3 * legExtension + (1 - legExtension) * 6;
      }
    });

    // Engine glow intensity based on phase
    this.ship.children.forEach(child => {
      if (child.material && child.material.emissive && 
          child.material.color.getHex() === 0x4a9eff) {
        let intensity = 1;
        
        if (cycleProgress < 0.33 || cycleProgress > 0.67) {
          // During approach/takeoff - engines at full power
          intensity = 3;
        } else if (cycleProgress >= 0.33 && cycleProgress <= 0.67) {
          // Stationary - engines idle
          intensity = 0.5;
        }
        
        child.material.emissiveIntensity = intensity;
      }
    });
  }
}