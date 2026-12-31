import * as THREE from 'three';

// ============================================================
// EFFECTS - Atmospheric dust, particle systems, environmental effects
// ============================================================

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'effects';
    
    this.buildDustParticles();
    this.buildAtmosphericGlow();
    
    scene.add(this.group);
  }

  buildDustParticles() {
    // Wind-blown dust particles across the landscape
    const particleCount = 500;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);
    
    for (let i = 0; i < particleCount; i++) {
      // Distribute particles across the scene
      positions[i * 3] = (Math.random() - 0.5) * 160;     // x
      positions[i * 3 + 1] = Math.random() * 20;          // y
      positions[i * 3 + 2] = (Math.random() - 0.5) * 160; // z
      
      // Wind velocity (primarily horizontal with some turbulence)
      velocities[i * 3] = 0.5 + Math.random() * 0.5;     // x wind
      velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.2; // y turbulence
      velocities[i * 3 + 2] = 0.3 + Math.random() * 0.4;   // z wind
    }
    
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
    
    const material = new THREE.PointsMaterial({
      color: 0xd4a574, // Dusty tan color
      size: 0.3,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    
    const particles = new THREE.Points(geometry, material);
    this.group.add(particles);
    this.dustParticles = particles;
  }

  buildAtmosphericGlow() {
    // Subtle atmospheric glow around the colony (light pollution)
    const glowGeometry = new THREE.SphereGeometry(60, 32, 32);
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0xffa500,
      transparent: true,
      opacity: 0.05,
      side: THREE.BackSide
    });
    
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    glow.position.y = 10;
    this.group.add(glow);
    this.atmosphericGlow = glow;

    // Ground-level haze
    const hazeGeometry = new THREE.PlaneGeometry(200, 200);
    const hazeMaterial = new THREE.MeshBasicMaterial({
      color: 0x6b4e7d,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide
    });
    
    const haze = new THREE.Mesh(hazeGeometry, hazeMaterial);
    haze.rotation.x = -Math.PI / 2;
    haze.position.y = 2;
    this.group.add(haze);
    this.groundHaze = haze;
  }

  update(time, delta) {
    // Animate dust particles
    if (this.dustParticles) {
      const positions = this.dustParticles.geometry.attributes.position;
      const velocities = this.dustParticles.geometry.attributes.velocity;
      
      for (let i = 0; i < positions.count; i++) {
        let x = positions.getX(i);
        let y = positions.getY(i);
        let z = positions.getZ(i);
        
        const vx = velocities.getX(i);
        const vy = velocities.getY(i);
        const vz = velocities.getZ(i);
        
        // Update position with velocity
        x += vx * delta;
        y += vy * delta + Math.sin(time * 2 + i) * 0.01; // Turbulence
        z += vz * delta;
        
        // Wrap around when particles leave the scene
        if (x > 80) x = -80;
        if (z > 80) z = -80;
        if (y > 20) y = 0;
        if (y < 0) y = 20;
        
        positions.setXYZ(i, x, y, z);
      }
      
      positions.needsUpdate = true;
    }

    // Animate atmospheric glow (subtle pulsing)
    if (this.atmosphericGlow) {
      const pulse = Math.sin(time * 0.5) * 0.02 + 0.05;
      this.atmosphericGlow.material.opacity = pulse;
    }

    // Animate ground haze (drifting motion)
    if (this.groundHaze) {
      this.groundHaze.position.x = Math.sin(time * 0.3) * 2;
      this.groundHaze.position.z = Math.cos(time * 0.4) * 2;
      
      const hazeOpacity = Math.sin(time * 0.7) * 0.05 + 0.15;
      this.groundHaze.material.opacity = hazeOpacity;
    }
  }
}