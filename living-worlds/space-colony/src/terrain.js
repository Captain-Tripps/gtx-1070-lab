import * as THREE from 'three';

// ============================================================
// ALIEN TERRAIN - Rocky outcrops, craters, and unusual vegetation
// ============================================================

export class Terrain {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'terrain';
    
    this.buildGround();
    this.buildRockFormations();
    this.buildCraters();
    this.buildAlienVegetation();
    
    scene.add(this.group);
  }

  buildGround() {
    // Alien terrain - rust red soil with rocky variation
    const groundGeometry = new THREE.CircleGeometry(80, 64);
    const positions = groundGeometry.attributes.position;
    
    // Add rocky terrain variation with multiple noise layers
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      
      // Multiple octaves of noise for realistic terrain
      let noise = 0;
      noise += Math.sin(x * 0.12) * Math.cos(y * 0.12) * 3;
      noise += Math.sin(x * 0.25 + y * 0.25) * 1.5;
      noise += Math.sin(x * 0.5 - y * 0.3) * 0.8;
      
      positions.setZ(i, noise);
    }
    
    groundGeometry.computeVertexNormals();
    
    const groundMaterial = new THREE.MeshStandardMaterial({
      color: 0xb7410e, // Rust red alien soil
      roughness: 0.95,
      metalness: 0.05
    });
    
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);
  }

  buildRockFormations() {
    // Unusual alien rock formations scattered around the landscape
    const rockPositions = [
      [-60, 0, -40], [55, 0, -45], [-50, 0, 50], [60, 0, 40],
      [-70, 0, 10], [65, 0, -10], [-30, 0, -65], [40, 0, 60]
    ];

    rockPositions.forEach(pos => {
      // Main rock formation - irregular shapes
      const rockGroup = new THREE.Group();
      
      const numSegments = 3 + Math.floor(Math.random() * 4);
      
      for (let i = 0; i < numSegments; i++) {
        const height = 8 + Math.random() * 15;
        const radius = 3 + Math.random() * 5;
        
        // Use dodecahedron for irregular rocky shapes
        const rockGeometry = new THREE.DodecahedronGeometry(radius, 1);
        const rockPositions = rockGeometry.attributes.position;
        
        // Distort vertices for more organic look
        for (let j = 0; j < rockPositions.count; j++) {
          const x = rockPositions.getX(j);
          const y = rockPositions.getY(j);
          const z = rockPositions.getZ(j);
          
          const distortion = Math.sin(x * 2) * Math.cos(z * 2) * 0.5 +
                           Math.sin(y * 3) * 0.3;
          
          rockPositions.setX(j, x + distortion);
          rockPositions.setZ(j, z + distortion);
        }
        
        rockGeometry.computeVertexNormals();
        
        const rockMaterial = new THREE.MeshStandardMaterial({
          color: 0x6b4e7d, // Dusty purple rock
          roughness: 0.9,
          metalness: 0.1
        });
        
        const rock = new THREE.Mesh(rockGeometry, rockMaterial);
        rock.position.y = height / 2 + i * 2;
        rock.rotation.set(
          Math.random() * Math.PI,
          Math.random() * Math.PI,
          Math.random() * Math.PI
        );
        rock.castShadow = true;
        rock.receiveShadow = true;
        
        rockGroup.add(rock);
      }
      
      rockGroup.position.set(pos[0], pos[1], pos[2]);
      this.group.add(rockGroup);
    });
  }

  buildCraters() {
    // Small impact craters in the terrain
    const craterPositions = [
      [-45, 0, -30], [50, 0, 25], [-25, 0, 55]
    ];

    craterPositions.forEach(pos => {
      const craterRadius = 8 + Math.random() * 5;
      
      // Create crater rim (raised ring)
      const rimGeometry = new THREE.TorusGeometry(craterRadius, 1.5, 8, 32);
      const rimMaterial = new THREE.MeshStandardMaterial({
        color: 0x8b4513,
        roughness: 0.95,
        metalness: 0.05
      });
      
      const rim = new THREE.Mesh(rimGeometry, rimMaterial);
      rim.position.set(pos[0], pos[1] + 0.5, pos[2]);
      rim.rotation.x = Math.PI / 2;
      rim.castShadow = true;
      rim.receiveShadow = true;
      
      this.group.add(rim);
      
      // Crater floor (slightly depressed)
      const floorGeometry = new THREE.CircleGeometry(craterRadius - 1, 32);
      const floorMaterial = new THREE.MeshStandardMaterial({
        color: 0x5a3a2a,
        roughness: 0.98,
        metalness: 0.02
      });
      
      const floor = new THREE.Mesh(floorGeometry, floorMaterial);
      floor.position.set(pos[0], pos[1] - 0.5, pos[2]);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      
      this.group.add(floor);
    });
  }

  buildAlienVegetation() {
    // Bioluminescent alien plants and unusual vegetation
    const vegetationPositions = [
      [-55, 0, -35], [48, 0, 38], [-62, 0, 20], [58, 0, -25],
      [-40, 0, -55], [45, 0, 50], [-70, 0, -10], [68, 0, 15]
    ];

    vegetationPositions.forEach(pos => {
      const plantGroup = new THREE.Group();
      
      // Bioluminescent stalks
      const numStalks = 3 + Math.floor(Math.random() * 4);
      
      for (let i = 0; i < numStalks; i++) {
        const height = 4 + Math.random() * 6;
        const stalkGeometry = new THREE.CylinderGeometry(0.2, 0.3, height, 8);
        const stalkMaterial = new THREE.MeshStandardMaterial({
          color: 0x2a4a3a,
          roughness: 0.8,
          metalness: 0.1
        });
        
        const stalk = new THREE.Mesh(stalkGeometry, stalkMaterial);
        
        const offsetX = (Math.random() - 0.5) * 3;
        const offsetZ = (Math.random() - 0.5) * 3;
        
        stalk.position.set(offsetX, height / 2, offsetZ);
        stalk.rotation.x = (Math.random() - 0.5) * 0.2;
        stalk.rotation.z = (Math.random() - 0.5) * 0.2;
        stalk.castShadow = true;
        
        plantGroup.add(stalk);
        
        // Bioluminescent bulb at top
        const bulbGeometry = new THREE.SphereGeometry(0.6, 16, 16);
        const bulbMaterial = new THREE.MeshStandardMaterial({
          color: 0x00ced1, // Teal bioluminescence
          emissive: 0x00ced1,
          emissiveIntensity: 2,
          roughness: 0.3,
          transparent: true,
          opacity: 0.9
        });
        
        const bulb = new THREE.Mesh(bulbGeometry, bulbMaterial);
        bulb.position.set(offsetX, height, offsetZ);
        
        plantGroup.add(bulb);
      }
      
      plantGroup.position.set(pos[0], pos[1], pos[2]);
      this.group.add(plantGroup);
    });
  }

  update(time) {
    // Animate bioluminescent plants with pulsing glow
    this.group.traverse(child => {
      if (child.material && child.material.emissiveIntensity !== undefined) {
        const pulse = Math.sin(time * 2 + child.position.x * 0.5) * 0.3 + 1.7;
        child.material.emissiveIntensity = pulse;
      }
    });
  }
}