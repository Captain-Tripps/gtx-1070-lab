import * as THREE from 'three';
import { roundedBox, seededRandom } from './detail.js';
import { makeTextureSet } from './textures.js';

// ============================================================
// COLONY STRUCTURES - Habitats, biodomes, solar farms, landing facility
// ============================================================

export class Structures {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'structures';
    this.textures = makeTextureSet();
    
    this.buildLandingFacility();
    this.buildHabitatModules();
    this.buildBiodomes();
    this.buildSolarFarm();
    this.buildMiningOperations();
    this.buildCommunicationArray();
    this.buildCargoContainers();
    this.buildRovers();

    // Cache the update() targets once instead of traversing every frame.
    // The match conditions are exactly the ones update() below uses.
    this.solarPanels = [];
    this.miningLights = [];
    this.group.traverse((child) => {
      if (child.geometry && child.geometry.type === 'BoxGeometry' &&
          child.material && child.material.color.getHex() === 0x1a1a3a) {
        this.solarPanels.push(child);
      }
      if (child.material && child.material.emissive &&
          child.material.color.getHex() === 0xff6b35) {
        this.miningLights.push(child);
      }
    });

    scene.add(this.group);
  }

  // Clone a texture pair onto a material so each item keeps its own repeat.
  textured(material, pair, rx, ry) {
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
  }

  buildLandingFacility() {
    // Central landing pad with markings and equipment
    const padGeometry = new THREE.CylinderGeometry(12, 12, 0.5, 32);
    const padMaterial = this.textured(new THREE.MeshStandardMaterial({
      color: 0x4a4a5a,
      roughness: 0.7,
      metalness: 0.6
    }), this.textures.panel, 6, 6);
    
    const pad = new THREE.Mesh(padGeometry, padMaterial);
    pad.position.y = 0.25;
    pad.receiveShadow = true;
    this.group.add(pad);

    // Landing pad markings - concentric circles
    for (let i = 1; i <= 3; i++) {
      const ringGeometry = new THREE.TorusGeometry(i * 3, 0.15, 8, 64);
      const ringMaterial = new THREE.MeshStandardMaterial({
        color: 0xffa500,
        emissive: 0xffa500,
        emissiveIntensity: 1.5,
        roughness: 0.4
      });
      
      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.position.y = 0.5;
      ring.rotation.x = Math.PI / 2;
      this.group.add(ring);
    }

    // Landing lights around perimeter
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const lightGeometry = new THREE.CylinderGeometry(0.3, 0.3, 2, 8);
      const lightMaterial = new THREE.MeshStandardMaterial({
        color: 0xe8e8e8,
        emissive: 0xe8e8e8,
        emissiveIntensity: 2,
        roughness: 0.3
      });
      
      const light = new THREE.Mesh(lightGeometry, lightMaterial);
      light.position.x = Math.cos(angle) * 14;
      light.position.z = Math.sin(angle) * 14;
      light.position.y = 1;
      this.group.add(light);
    }

    // Cargo handling equipment
    const craneGeometry = new THREE.BoxGeometry(2, 8, 2);
    const craneMaterial = this.textured(new THREE.MeshStandardMaterial({
      color: 0xff6b35,
      roughness: 0.6,
      metalness: 0.7
    }), this.textures.weatheredMetal, 2, 4);
    
    const crane = new THREE.Mesh(craneGeometry, craneMaterial);
    crane.position.set(18, 4, 0);
    crane.castShadow = true;
    this.group.add(crane);

    // Crane arm
    const armGeometry = new THREE.BoxGeometry(12, 1, 1);
    const arm = new THREE.Mesh(armGeometry, this.textured(new THREE.MeshStandardMaterial({
      color: 0xff6b35,
      roughness: 0.6,
      metalness: 0.7
    }), this.textures.weatheredMetal, 6, 1));
    arm.position.set(18, 7.5, 0);
    arm.castShadow = true;
    this.group.add(arm);
  }

  buildHabitatModules() {
    // Pressurized cylindrical habitats in semi-circle around landing pad
    const habitatPositions = [
      [-35, 0, -25], [-25, 0, -35], [-10, 0, -40],
      [10, 0, -40], [25, 0, -35], [35, 0, -25]
    ];

    habitatPositions.forEach((pos, index) => {
      const habitatGroup = new THREE.Group();
      habitatGroup.name = `habitat-module-${index}`;
      
      // Main habitat cylinder (horizontal) - brighter
      const bodyGeometry = new THREE.CylinderGeometry(4, 4, 15, 16);
      const bodyMaterial = new THREE.MeshStandardMaterial({
        color: 0xf8f8f8, // Brighter white
        roughness: 0.4,
        metalness: 0.7
      });
      
      const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
      body.rotation.z = Math.PI / 2;
      body.position.y = 4;
      body.castShadow = true;
      body.receiveShadow = true;
      habitatGroup.add(body);

      // End caps (hemispheres)
      const capGeometry = new THREE.SphereGeometry(4, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2);
      const capMaterial = new THREE.MeshStandardMaterial({
        color: 0xc0c0c0,
        roughness: 0.4,
        metalness: 0.7
      });
      
      const cap1 = new THREE.Mesh(capGeometry, capMaterial);
      cap1.rotation.z = -Math.PI / 2;
      cap1.position.set(-7.5, 4, 0);
      cap1.castShadow = true;
      habitatGroup.add(cap1);

      const cap2 = new THREE.Mesh(capGeometry, capMaterial);
      cap2.rotation.z = Math.PI / 2;
      cap2.position.set(7.5, 4, 0);
      cap2.castShadow = true;
      habitatGroup.add(cap2);

      // Rib rings along the hull (panel plating, hull tint family unchanged).
      for (let r = 0; r < 3; r++) {
        const ribMaterial = this.textured(new THREE.MeshStandardMaterial({
          color: 0xe4e4e8,
          roughness: 0.45,
          metalness: 0.7
        }), this.textures.panel, 8, 1);
        const rib = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.14, 8, 32), ribMaterial);
        rib.name = `habitat-rib-${r}`;
        rib.rotation.y = Math.PI / 2;
        rib.position.set((r - 1) * 4.5, 4, 0);
        rib.castShadow = true;
        habitatGroup.add(rib);
      }

      // Airlock door + frame closing the rear cap end.
      const doorMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0xb8b8bc,
        roughness: 0.5,
        metalness: 0.6
      }), this.textures.panel, 1, 1);
      const door = new THREE.Mesh(roundedBox(0.35, 2.2, 1.6, 0.08), doorMaterial);
      door.name = 'habitat-airlock-door';
      door.position.set(-7.7, 3.6, 0);
      door.castShadow = true;
      habitatGroup.add(door);

      const frameMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0x9a9aa2,
        roughness: 0.4,
        metalness: 0.8
      }), this.textures.rivetBand, 3, 1);
      const doorFrame = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.12, 8, 20), frameMaterial);
      doorFrame.name = 'habitat-airlock-frame';
      doorFrame.rotation.y = Math.PI / 2;
      doorFrame.position.set(-7.7, 3.6, 0);
      habitatGroup.add(doorFrame);

      // Windows (glowing rectangles)
      for (let i = 0; i < 6; i++) {
        const windowGeometry = new THREE.PlaneGeometry(1.5, 1);
        const windowMaterial = new THREE.MeshStandardMaterial({
          color: 0xffffcc,
          emissive: 0xffffcc,
          emissiveIntensity: 1.5,
          side: THREE.DoubleSide
        });
        
        const window = new THREE.Mesh(windowGeometry, windowMaterial);
        const offset = (i - 2.5) * 2;
        window.position.set(offset, 4, 4.01);
        habitatGroup.add(window);

        // Rim plate behind each window (rivet-band tint).
        const rimMaterial = this.textured(new THREE.MeshStandardMaterial({
          color: 0xc8c8cc,
          roughness: 0.5,
          metalness: 0.6
        }), this.textures.rivetBand, 2, 1);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.2, 0.1), rimMaterial);
        rim.name = `habitat-window-rim-${i}`;
        rim.position.set(offset, 4, 3.95);
        habitatGroup.add(rim);
      }

      // Support legs
      for (let i = 0; i < 4; i++) {
        const legGeometry = new THREE.CylinderGeometry(0.3, 0.3, 4, 8);
        const legMaterial = new THREE.MeshStandardMaterial({
          color: 0x6a6a6a,
          roughness: 0.7,
          metalness: 0.8
        });
        
        const leg = new THREE.Mesh(legGeometry, legMaterial);
        const angle = (i / 4) * Math.PI * 2;
        leg.position.x = Math.cos(angle) * 3;
        leg.position.z = Math.sin(angle) * 3;
        leg.position.y = 2;
        leg.castShadow = true;
        habitatGroup.add(leg);
      }

      // Airlock connection tube
      const tubeGeometry = new THREE.CylinderGeometry(1.5, 1.5, 6, 12);
      const tubeMaterial = new THREE.MeshStandardMaterial({
        color: 0xa0a0a0,
        roughness: 0.6,
        metalness: 0.7
      });
      
      const tube = new THREE.Mesh(tubeGeometry, tubeMaterial);
      tube.position.set(0, 4, -5);
      tube.castShadow = true;
      habitatGroup.add(tube);

      // Rotate to face center
      habitatGroup.rotation.y = Math.atan2(-pos[2], -pos[0]) + Math.PI / 2;
      habitatGroup.position.set(pos[0], pos[1], pos[2]);
      
      this.group.add(habitatGroup);
    });
  }

  buildBiodomes() {
    // Transparent geodesic domes for agriculture
    const domePositions = [
      [-45, 0, 15], [45, 0, -15]
    ];

    domePositions.forEach((pos, pi) => {
      const domeGroup = new THREE.Group();
      domeGroup.name = `biodome-${pi}`;
      
      // Main dome structure (icosahedron for geodesic look)
      const domeGeometry = new THREE.IcosahedronGeometry(10, 2);
      const domeMaterial = new THREE.MeshStandardMaterial({
        color: 0x88ccff,
        roughness: 0.1,
        metalness: 0.3,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide
      });
      
      const dome = new THREE.Mesh(domeGeometry, domeMaterial);
      dome.position.y = 5;
      dome.castShadow = true;
      domeGroup.add(dome);

      // Dome frame (wireframe overlay)
      const frameGeometry = new THREE.IcosahedronGeometry(10.1, 2);
      const frameMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0xc0c0c0,
        roughness: 0.5,
        metalness: 0.8,
        wireframe: true
      }), this.textures.weatheredMetal, 6, 3);
      
      const frame = new THREE.Mesh(frameGeometry, frameMaterial);
      frame.position.y = 5;
      domeGroup.add(frame);

      // Interior plants (simplified green shapes) - seeded scatter.
      const plantRand = seededRandom(9100 + pi * 97);
      for (let i = 0; i < 12; i++) {
        const plantGeometry = new THREE.ConeGeometry(0.8, 3, 6);
        const plantMaterial = new THREE.MeshStandardMaterial({
          color: 0x228b22,
          roughness: 0.8,
          metalness: 0.1
        });
        
        const plant = new THREE.Mesh(plantGeometry, plantMaterial);
        
        const angle = plantRand() * Math.PI * 2;
        const radius = plantRand() * 6;
        
        plant.position.x = Math.cos(angle) * radius;
        plant.position.z = Math.sin(angle) * radius;
        plant.position.y = 1.5;
        
        domeGroup.add(plant);
      }

      // Base ring
      const baseGeometry = new THREE.TorusGeometry(10, 0.5, 8, 32);
      const baseMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0x6a6a6a,
        roughness: 0.7,
        metalness: 0.8
      }), this.textures.panel, 10, 1);
      
      const base = new THREE.Mesh(baseGeometry, baseMaterial);
      base.position.y = 0.5;
      base.rotation.x = Math.PI / 2;
      base.castShadow = true;
      domeGroup.add(base);

      domeGroup.position.set(pos[0], pos[1], pos[2]);
      this.group.add(domeGroup);
    });
  }

  buildSolarFarm() {
    // Solar panel arrays with tracking capability
    const solarPositions = [
      [-60, 0, -50], [-45, 0, -55], [-30, 0, -58],
      [30, 0, -58], [45, 0, -55], [60, 0, -50]
    ];

    solarPositions.forEach(pos => {
      const panelGroup = new THREE.Group();
      
      // Support pole
      const poleGeometry = new THREE.CylinderGeometry(0.3, 0.3, 4, 8);
      const poleMaterial = new THREE.MeshStandardMaterial({
        color: 0x4a4a4a,
        roughness: 0.7,
        metalness: 0.8
      });
      
      const pole = new THREE.Mesh(poleGeometry, poleMaterial);
      pole.position.y = 2;
      pole.castShadow = true;
      panelGroup.add(pole);

      // Solar panel (tilted) - color/geometry kept for the update() tracking contract.
      const panelGeometry = new THREE.BoxGeometry(6, 0.2, 4);
      const panelMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0x1a1a3a,
        emissive: 0x1a1a3a,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.9
      }), this.textures.solar, 3, 2);
      
      const panel = new THREE.Mesh(panelGeometry, panelMaterial);
      panel.position.y = 4;
      panel.rotation.x = Math.PI / 6; // Tilted toward sun
      panel.castShadow = true;
      panel.receiveShadow = true;
      panelGroup.add(panel);

      // Panel grid lines
      for (let i = 0; i < 3; i++) {
        const lineGeometry = new THREE.BoxGeometry(6, 0.25, 0.1);
        const lineMaterial = new THREE.MeshStandardMaterial({
          color: 0x3a3a5a,
          roughness: 0.4,
          metalness: 0.8
        });
        
        const line = new THREE.Mesh(lineGeometry, lineMaterial);
        line.position.set(0, 4.1, (i - 1) * 1.3);
        line.rotation.x = Math.PI / 6;
        panelGroup.add(line);
      }

      panelGroup.position.set(pos[0], pos[1], pos[2]);
      this.group.add(panelGroup);
    });
  }

  buildMiningOperations() {
    // Resource processing equipment at the edge
    const miningPositions = [
      [-65, 0, 40], [65, 0, -40]
    ];

    miningPositions.forEach(pos => {
      const miningGroup = new THREE.Group();
      
      // Processing tower
      const towerGeometry = new THREE.CylinderGeometry(2, 3, 12, 8);
      const towerMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0x6a5a4a,
        roughness: 0.8,
        metalness: 0.4
      }), this.textures.weatheredMetal, 2, 3);
      
      const tower = new THREE.Mesh(towerGeometry, towerMaterial);
      tower.position.y = 6;
      tower.castShadow = true;
      miningGroup.add(tower);

      // Conveyor belt (simplified)
      const conveyorGeometry = new THREE.BoxGeometry(15, 0.5, 2);
      const conveyorMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0x3a3a3a,
        roughness: 0.9,
        metalness: 0.6
      }), this.textures.weatheredMetal, 6, 1);
      
      const conveyor = new THREE.Mesh(conveyorGeometry, conveyorMaterial);
      conveyor.position.set(8, 2, 0);
      conveyor.rotation.z = Math.PI / 12; // Slight incline
      conveyor.castShadow = true;
      miningGroup.add(conveyor);

      // Ore pile
      const oreGeometry = new THREE.DodecahedronGeometry(4, 1);
      const oreMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0x5a4a3a,
        roughness: 0.95,
        metalness: 0.3
      }), this.textures.stone, 2, 2);
      
      const orePile = new THREE.Mesh(oreGeometry, oreMaterial);
      orePile.position.set(-8, 2, 0);
      orePile.castShadow = true;
      miningGroup.add(orePile);

      // Warning lights
      for (let i = 0; i < 3; i++) {
        const lightGeometry = new THREE.SphereGeometry(0.4, 8, 8);
        const lightMaterial = new THREE.MeshStandardMaterial({
          color: 0xff6b35,
          emissive: 0xff6b35,
          emissiveIntensity: 2,
          roughness: 0.3
        });
        
        const light = new THREE.Mesh(lightGeometry, lightMaterial);
        light.position.set(
          (i - 1) * 3,
          12.5,
          0
        );
        miningGroup.add(light);
      }

      miningGroup.position.set(pos[0], pos[1], pos[2]);
      this.group.add(miningGroup);
    });
  }

  buildCommunicationArray() {
    // Large communication dish for colony communications
    const commPositions = [
      [-50, 0, -45], [50, 0, 45]
    ];

    commPositions.forEach(pos => {
      const commGroup = new THREE.Group();
      
      // Support tower
      const towerGeometry = new THREE.CylinderGeometry(1, 1.5, 8, 8);
      const towerMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0x7a7a8a,
        roughness: 0.6,
        metalness: 0.7
      }), this.textures.weatheredMetal, 2, 2);
      
      const tower = new THREE.Mesh(towerGeometry, towerMaterial);
      tower.position.y = 4;
      tower.castShadow = true;
      commGroup.add(tower);

      // Dish (parabolic shape approximated with cone)
      const dishGeometry = new THREE.ConeGeometry(5, 2, 32, 1, true);
      const dishMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0xc0c0d0,
        roughness: 0.4,
        metalness: 0.8,
        side: THREE.DoubleSide
      }), this.textures.panel, 4, 2);
      
      const dish = new THREE.Mesh(dishGeometry, dishMaterial);
      dish.position.y = 9;
      dish.rotation.x = Math.PI / 6; // Tilted toward sky
      dish.castShadow = true;
      commGroup.add(dish);

      // Dish feed horn
      const feedGeometry = new THREE.CylinderGeometry(0.3, 0.5, 2, 8);
      const feedMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0x5a5a6a,
        roughness: 0.5,
        metalness: 0.8
      }), this.textures.weatheredMetal, 1, 1);
      
      const feed = new THREE.Mesh(feedGeometry, feedMaterial);
      feed.position.y = 10;
      feed.rotation.x = Math.PI / 6;
      commGroup.add(feed);

      // Support struts
      for (let i = 0; i < 3; i++) {
        const strutGeometry = new THREE.CylinderGeometry(0.1, 0.1, 4, 6);
        const strutMaterial = this.textured(new THREE.MeshStandardMaterial({
          color: 0x6a6a7a,
          roughness: 0.6,
          metalness: 0.8
        }), this.textures.weatheredMetal, 1, 1);
        
        const strut = new THREE.Mesh(strutGeometry, strutMaterial);
        const angle = (i / 3) * Math.PI * 2;
        strut.position.x = Math.cos(angle) * 2;
        strut.position.z = Math.sin(angle) * 2;
        strut.position.y = 7;
        strut.rotation.z = Math.cos(angle) * 0.3;
        strut.rotation.x = Math.sin(angle) * 0.3;
        commGroup.add(strut);
      }

      commGroup.position.set(pos[0], pos[1], pos[2]);
      this.group.add(commGroup);
    });
  }

  buildCargoContainers() {
    // Stacked cargo containers near landing pad
    const containerPositions = [
      [-20, 0, 15], [20, 0, -15]
    ];

    containerPositions.forEach((pos, pi) => {
      for (let i = 0; i < 3; i++) {
        const containerGroup = new THREE.Group();
        containerGroup.name = `cargo-container-${pi}-${i}`;
        containerGroup.position.set(
          pos[0] + (i % 2) * 4.5,
          1.25 + Math.floor(i / 2) * 2.5,
          pos[2]
        );

        const containerMaterial = this.textured(new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0xff6b35 : 0x4a9eff,
          roughness: 0.7,
          metalness: 0.5
        }), this.textures.panel, 2, 1);
        // Rust streaks ride the roughness channel so the tint family holds.
        const rust = this.textures.heatStain.roughnessMap.clone();
        rust.repeat.set(2, 1);
        containerMaterial.roughnessMap = rust;

        const container = new THREE.Mesh(roundedBox(4, 2.5, 2.5, 0.08), containerMaterial);
        container.name = `cargo-body-${pi}-${i}`;
        container.castShadow = true;
        container.receiveShadow = true;
        containerGroup.add(container);

        // Corner castings on the visible face.
        const castingMaterial = this.textured(new THREE.MeshStandardMaterial({
          color: 0x8a8a94,
          roughness: 0.5,
          metalness: 0.8
        }), this.textures.weatheredMetal, 1, 1);
        const castingGeo = roundedBox(0.5, 0.5, 0.5, 0.06);
        for (let c = 0; c < 4; c++) {
          const casting = new THREE.Mesh(castingGeo, castingMaterial);
          casting.name = `cargo-casting-${c}`;
          casting.position.set((c % 2 === 0 ? -1 : 1) * 1.9, (c < 2 ? -1 : 1) * 1.15, 1.25);
          casting.castShadow = true;
          containerGroup.add(casting);
        }

        // Door bars across the front face.
        const barMaterial = this.textured(new THREE.MeshStandardMaterial({
          color: 0xd0d0d4,
          roughness: 0.4,
          metalness: 0.8
        }), this.textures.weatheredMetal, 2, 1);
        for (let b = 0; b < 2; b++) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.2, 8), barMaterial);
          bar.name = `cargo-door-bar-${b}`;
          bar.rotation.z = Math.PI / 2;
          bar.position.set(0, (b - 0.5) * 1.2, 1.32);
          containerGroup.add(bar);
        }

        // Container markings (stripes)
        const stripeMaterial = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.5
        });

        for (let j = 0; j < 2; j++) {
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.3, 0.1), stripeMaterial);
          stripe.name = `cargo-stripe-${j}`;
          stripe.position.set(0, (j - 0.5) * 1, 1.3);
          containerGroup.add(stripe);
        }

        this.group.add(containerGroup);
      }
    });
  }

  buildRovers() {
    // Autonomous rovers for surface transport
    const roverPositions = [
      [-30, 0, 30], [25, 0, -30]
    ];

    roverPositions.forEach(pos => {
      const roverGroup = new THREE.Group();
      
      // Rover body (boxy)
      const bodyGeometry = new THREE.BoxGeometry(3, 1.5, 2);
      const bodyMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0xffa500,
        roughness: 0.6,
        metalness: 0.6
      }), this.textures.panel, 2, 1);
      
      const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
      body.position.y = 1.5;
      body.castShadow = true;
      roverGroup.add(body);

      // Wheels (6 wheels)
      for (let i = 0; i < 3; i++) {
        for (let side = 0; side < 2; side++) {
          const wheelGeometry = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12);
          const wheelMaterial = this.textured(new THREE.MeshStandardMaterial({
            color: 0x2a2a2a,
            roughness: 0.9,
            metalness: 0.5
          }), this.textures.weatheredMetal, 2, 1);
          
          const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(
            (i - 1) * 1.2,
            0.5,
            (side - 0.5) * 2.3
          );
          wheel.castShadow = true;
          
          roverGroup.add(wheel);
        }
      }

      // Solar panel on top - color/geometry kept for the update() tracking contract.
      const panelGeometry = new THREE.BoxGeometry(2.5, 0.1, 1.8);
      const panelMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0x1a1a3a,
        emissive: 0x1a1a3a,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.9
      }), this.textures.solar, 2, 1);
      
      const panel = new THREE.Mesh(panelGeometry, panelMaterial);
      panel.position.y = 2.3;
      roverGroup.add(panel);

      // Antenna
      const antennaGeometry = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6);
      const antennaMaterial = this.textured(new THREE.MeshStandardMaterial({
        color: 0x5a5a6a,
        roughness: 0.5,
        metalness: 0.8
      }), this.textures.weatheredMetal, 1, 1);
      
      const antenna = new THREE.Mesh(antennaGeometry, antennaMaterial);
      antenna.position.set(1, 2.5, 0);
      roverGroup.add(antenna);

      // Headlights
      for (let side = 0; side < 2; side++) {
        const lightGeometry = new THREE.SphereGeometry(0.2, 8, 8);
        const lightMaterial = new THREE.MeshStandardMaterial({
          color: 0xffffcc,
          emissive: 0xffffcc,
          emissiveIntensity: 1.5,
          roughness: 0.3
        });
        
        const light = new THREE.Mesh(lightGeometry, lightMaterial);
        light.position.set(1.6, 1.5, (side - 0.5) * 1.5);
        roverGroup.add(light);
      }

      roverGroup.position.set(pos[0], pos[1], pos[2]);
      this.group.add(roverGroup);
    });
  }

  update(time) {
    // Animate solar panel tracking (subtle rotation toward sun).
    // Targets cached at build time (see constructor).
    this.solarPanels.forEach((panel, index) => {
      // Slow tracking motion
      const trackAngle = Math.sin(time * 0.2 + index * 0.5) * 0.1;
      panel.rotation.x = Math.PI / 6 + trackAngle;
    });

    // Animate mining warning lights (blinking)
    const blink = Math.sin(time * 4) > 0 ? 2 : 0.5;
    this.miningLights.forEach((child) => {
      child.material.emissiveIntensity = blink;
    });
  }
}