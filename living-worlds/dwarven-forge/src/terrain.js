import * as THREE from 'three';

// ============================================================
// TERRAIN MODULE - Cavern floor, walls, pillars, crystals
// ============================================================

export class Terrain {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'terrain';
    scene.add(this.group);
    
    this.buildCavern();
    this.buildFloor();
    this.buildPillars();
    this.buildCrystals();
  }

  buildCavern() {
    // Cavern walls - irregular cylinder with displacement
    const wallGeometry = new THREE.CylinderGeometry(100, 100, 80, 32, 20, true);
    const positions = wallGeometry.attributes.position;
    
    // Add irregularity to the walls
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const z = positions.getZ(i);
      
      const noise = Math.sin(x * 0.1) * Math.cos(z * 0.1) * 5 +
                    Math.sin(y * 0.2) * 3;
      
      const radius = Math.sqrt(x * x + z * z);
      if (radius > 0) {
        const scale = (radius + noise) / radius;
        positions.setX(i, x * scale);
        positions.setZ(i, z * scale);
      }
    }
    
    wallGeometry.computeVertexNormals();
    
    const wallMaterial = new THREE.MeshStandardMaterial({
      color: 0x2a1f1a,
      roughness: 0.95,
      metalness: 0.05,
      side: THREE.BackSide
    });
    
    const walls = new THREE.Mesh(wallGeometry, wallMaterial);
    walls.position.y = 40;
    walls.receiveShadow = true;
    this.group.add(walls);
  }

  buildFloor() {
    // Main cavern floor with rocky texture
    const floorGeometry = new THREE.CircleGeometry(95, 64);
    const positions = floorGeometry.attributes.position;
    
    // Add elevation variation
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      
      const noise = Math.sin(x * 0.15) * Math.cos(y * 0.15) * 2 +
                    Math.sin(x * 0.3 + y * 0.3) * 1;
      
      positions.setZ(i, noise);
    }
    
    floorGeometry.computeVertexNormals();
    
    const floorMaterial = new THREE.MeshStandardMaterial({
      color: 0x8b7d6b,
      roughness: 0.92,
      metalness: 0.08
    });
    
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // Add rock debris scattered around
    const debrisGeometry = new THREE.DodecahedronGeometry(1.5, 0);
    const debrisMaterial = new THREE.MeshStandardMaterial({
      color: 0x6b5d4f,
      roughness: 0.95,
      metalness: 0.05
    });
    
    for (let i = 0; i < 30; i++) {
      const debris = new THREE.Mesh(debrisGeometry, debrisMaterial);
      const angle = Math.random() * Math.PI * 2;
      const radius = 30 + Math.random() * 50;
      
      debris.position.x = Math.cos(angle) * radius;
      debris.position.z = Math.sin(angle) * radius;
      debris.position.y = Math.random() * 0.5;
      debris.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );
      debris.scale.setScalar(0.5 + Math.random() * 1);
      debris.castShadow = true;
      debris.receiveShadow = true;
      
      this.group.add(debris);
    }
  }

  buildPillars() {
    // Carved stone pillars supporting the cavern (varied heights and styles)
    const pillarConfigs = [
      { pos: [-50, 0, -50], height: 65, radius: 5, style: 'thick' },
      { pos: [50, 0, -50], height: 58, radius: 4.5, style: 'standard' },
      { pos: [-50, 0, 50], height: 62, radius: 4.8, style: 'thick' },
      { pos: [50, 0, 50], height: 55, radius: 4.2, style: 'standard' },
      { pos: [-35, 0, 0], height: 68, radius: 5.2, style: 'ornate' },
      { pos: [35, 0, 0], height: 60, radius: 4.5, style: 'standard' },
      { pos: [0, 0, -35], height: 64, radius: 4.9, style: 'ornate' },
      { pos: [0, 0, 35], height: 57, radius: 4.3, style: 'standard' }
    ];

    pillarConfigs.forEach((config, index) => {
      const { pos, height, radius, style } = config;
      
      // Main pillar shaft with taper variation
      const topRadius = style === 'thick' ? radius * 0.85 : radius * 0.75;
      const pillarGeometry = new THREE.CylinderGeometry(
        topRadius, 
        radius, 
        height, 
        8
      );
      
      const pillarMaterial = new THREE.MeshStandardMaterial({
        color: style === 'ornate' ? 0x6a5a4a : 0x5a4a3a,
        roughness: 0.85,
        metalness: 0.15
      });
      
      const pillar = new THREE.Mesh(pillarGeometry, pillarMaterial);
      pillar.position.set(pos[0], height / 2, pos[2]);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      this.group.add(pillar);

      // Add geometric dwarven carvings - varied spacing and patterns
      const ringSpacing = style === 'ornate' ? 10 : 15;
      const ringCount = Math.floor((height - 20) / ringSpacing);
      
      for (let i = 0; i < ringCount; i++) {
        const y = 10 + i * ringSpacing;
        const ringRadius = radius * (1.1 + (i % 2) * 0.15); // Alternating sizes
        
        const ringGeometry = new THREE.TorusGeometry(ringRadius, 0.35, 8, 16);
        const ringMaterial = new THREE.MeshStandardMaterial({
          color: style === 'ornate' ? 0xd4a642 : 0xb5a642,
          roughness: 0.6,
          metalness: 0.7,
          emissive: 0x3a2f1a,
          emissiveIntensity: style === 'ornate' ? 0.4 : 0.2
        });
        
        const ring = new THREE.Mesh(ringGeometry, ringMaterial);
        ring.position.set(pos[0], y, pos[2]);
        ring.rotation.x = Math.PI / 2;
        ring.castShadow = true;
        this.group.add(ring);

        // Add decorative elements to ornate pillars
        if (style === 'ornate' && i % 2 === 0) {
          for (let j = 0; j < 4; j++) {
            const angle = (j / 4) * Math.PI * 2 + index;
            const studGeometry = new THREE.SphereGeometry(0.4, 8, 8);
            const studMaterial = new THREE.MeshStandardMaterial({
              color: 0xd4a642,
              roughness: 0.5,
              metalness: 0.8,
              emissive: 0x4a3f2a,
              emissiveIntensity: 0.3
            });
            const stud = new THREE.Mesh(studGeometry, studMaterial);
            
            stud.position.x = pos[0] + Math.cos(angle) * (ringRadius + 0.5);
            stud.position.z = pos[2] + Math.sin(angle) * (ringRadius + 0.5);
            stud.position.y = y;
            stud.castShadow = true;
            
            this.group.add(stud);
          }
        }
      }

      // Pillar base (varied styles)
      const baseGeometry = new THREE.CylinderGeometry(
        radius * 1.5, 
        radius * 1.8, 
        style === 'thick' ? 4 : 3, 
        8
      );
      const base = new THREE.Mesh(baseGeometry, pillarMaterial);
      base.position.set(pos[0], style === 'thick' ? 2 : 1.5, pos[2]);
      base.castShadow = true;
      base.receiveShadow = true;
      this.group.add(base);

      // Add capital to ornate pillars
      if (style === 'ornate') {
        const capitalGeometry = new THREE.CylinderGeometry(
          radius * 1.3, 
          topRadius * 1.2, 
          3, 
          8
        );
        const capitalMaterial = new THREE.MeshStandardMaterial({
          color: 0x7a6a5a,
          roughness: 0.8,
          metalness: 0.2
        });
        const capital = new THREE.Mesh(capitalGeometry, capitalMaterial);
        capital.position.set(pos[0], height - 1.5, pos[2]);
        capital.castShadow = true;
        this.group.add(capital);
      }
    });
  }

  buildCrystals() {
    // Glowing crystals embedded in cavern walls (larger, more dramatic)
    const crystalPositions = [
      [-70, 25, -40], [70, 30, 40], [-60, 20, 50], 
      [60, 35, -50], [-75, 15, 0], [75, 28, 0],
      [-50, 30, -60], [50, 30, 60]
    ];

    crystalPositions.forEach(pos => {
      const clusterSize = 4 + Math.floor(Math.random() * 5); // Larger clusters
      
      for (let i = 0; i < clusterSize; i++) {
        const height = 5 + Math.random() * 8; // Taller crystals
        const radius = 0.8 + Math.random() * 1.5; // Thicker crystals
        
        const crystalGeometry = new THREE.ConeGeometry(radius, height, 6);
        const crystalMaterial = new THREE.MeshStandardMaterial({
          color: 0x4a9eff,
          emissive: 0x4a9eff,
          emissiveIntensity: 2.5, // Brighter glow
          roughness: 0.2,
          metalness: 0.3,
          transparent: true,
          opacity: 0.85
        });
        
        const crystal = new THREE.Mesh(crystalGeometry, crystalMaterial);
        
        const offsetX = (Math.random() - 0.5) * 6;
        const offsetZ = (Math.random() - 0.5) * 6;
        
        crystal.position.set(
          pos[0] + offsetX,
          pos[1] + height / 2,
          pos[2] + offsetZ
        );
        
        // Point crystals outward from wall with more variation
        crystal.rotation.x = (Math.random() - 0.5) * 0.4;
        crystal.rotation.z = (Math.random() - 0.5) * 0.4;
        
        this.group.add(crystal);
      }
    });
  }

  update(time) {
    // Crystal pulsing effect
    this.group.traverse(child => {
      if (child.material && child.material.emissiveIntensity > 1) {
        const pulse = Math.sin(time * 2 + child.position.x) * 0.3 + 1.5;
        child.material.emissiveIntensity = pulse;
      }
    });
  }
}
