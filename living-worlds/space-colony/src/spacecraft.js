import * as THREE from 'three';

// ============================================================
// SPACECRAFT - Landing and departure animation cycle
// ============================================================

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
    // Main spacecraft body - more detailed cargo vessel
    const shipGroup = new THREE.Group();
    shipGroup.name = 'ship';

    // Main fuselage (elongated capsule) - brighter, more reflective
    const fuselageGeometry = new THREE.CylinderGeometry(3, 3, 12, 16);
    const fuselageMaterial = new THREE.MeshStandardMaterial({
      color: 0xf5f5f5, // Brighter white
      roughness: 0.3,   // Smoother for more reflectivity
      metalness: 0.8
    });
    
    const fuselage = new THREE.Mesh(fuselageGeometry, fuselageMaterial);
    fuselage.rotation.z = Math.PI / 2;
    fuselage.position.y = 6;
    fuselage.castShadow = true;
    shipGroup.add(fuselage);

    // Nose cone
    const noseGeometry = new THREE.ConeGeometry(3, 5, 16);
    const noseMaterial = new THREE.MeshStandardMaterial({
      color: 0xc0c0c0,
      roughness: 0.3,
      metalness: 0.8
    });
    
    const nose = new THREE.Mesh(noseGeometry, noseMaterial);
    nose.rotation.z = -Math.PI / 2;
    nose.position.set(8.5, 6, 0);
    nose.castShadow = true;
    shipGroup.add(nose);

    // Cargo bay (underside)
    const cargoGeometry = new THREE.BoxGeometry(8, 2, 4);
    const cargoMaterial = new THREE.MeshStandardMaterial({
      color: 0x6a6a7a,
      roughness: 0.6,
      metalness: 0.6
    });
    
    const cargoBay = new THREE.Mesh(cargoGeometry, cargoMaterial);
    cargoBay.position.set(-2, 4, 0);
    cargoBay.castShadow = true;
    shipGroup.add(cargoBay);

    // Engine pods (rear)
    for (let i = 0; i < 2; i++) {
      const engineGeometry = new THREE.CylinderGeometry(1.5, 2, 4, 12);
      const engineMaterial = new THREE.MeshStandardMaterial({
        color: 0x4a4a5a,
        roughness: 0.5,
        metalness: 0.8
      });
      
      const engine = new THREE.Mesh(engineGeometry, engineMaterial);
      engine.rotation.z = Math.PI / 2;
      engine.position.set(-8, 6, (i - 0.5) * 3);
      engine.castShadow = true;
      shipGroup.add(engine);

      // Engine glow
      const glowGeometry = new THREE.CircleGeometry(1.5, 16);
      const glowMaterial = new THREE.MeshStandardMaterial({
        color: 0x4a9eff,
        emissive: 0x4a9eff,
        emissiveIntensity: 2,
        roughness: 0.2
      });
      
      const glow = new THREE.Mesh(glowGeometry, glowMaterial);
      glow.position.set(-10, 6, (i - 0.5) * 3);
      glow.rotation.y = Math.PI / 2;
      shipGroup.add(glow);
    }

    // Landing legs (retractable)
    for (let i = 0; i < 4; i++) {
      const legGeometry = new THREE.CylinderGeometry(0.3, 0.5, 6, 8);
      const legMaterial = new THREE.MeshStandardMaterial({
        color: 0x5a5a6a,
        roughness: 0.6,
        metalness: 0.8
      });
      
      const leg = new THREE.Mesh(legGeometry, legMaterial);
      
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      leg.position.x = Math.cos(angle) * 3;
      leg.position.z = Math.sin(angle) * 3;
      leg.position.y = 3;
      leg.rotation.z = Math.cos(angle) * 0.3;
      leg.rotation.x = Math.sin(angle) * 0.3;
      leg.castShadow = true;
      
      shipGroup.add(leg);
    }

    // Cockpit windows
    const cockpitGeometry = new THREE.SphereGeometry(1.5, 16, 16, 0, Math.PI, 0, Math.PI / 2);
    const cockpitMaterial = new THREE.MeshStandardMaterial({
      color: 0x88ccff,
      emissive: 0x4a9eff,
      emissiveIntensity: 1,
      roughness: 0.1,
      metalness: 0.5,
      transparent: true,
      opacity: 0.7
    });
    
    const cockpit = new THREE.Mesh(cockpitGeometry, cockpitMaterial);
    cockpit.position.set(6, 7, 0);
    cockpit.rotation.z = -Math.PI / 2;
    shipGroup.add(cockpit);

    // Navigation lights
    const navLightPositions = [
      [8.5, 9, 0],   // Top
      [-10, 6, 3],   // Left engine
      [-10, 6, -3]   // Right engine
    ];

    navLightPositions.forEach((pos, index) => {
      const lightGeometry = new THREE.SphereGeometry(0.2, 8, 8);
      const lightMaterial = new THREE.MeshStandardMaterial({
        color: index === 0 ? 0xff6b35 : 0x00ced1,
        emissive: index === 0 ? 0xff6b35 : 0x00ced1,
        emissiveIntensity: 2,
        roughness: 0.3
      });
      
      const light = new THREE.Mesh(lightGeometry, lightMaterial);
      light.position.set(...pos);
      shipGroup.add(light);
    });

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