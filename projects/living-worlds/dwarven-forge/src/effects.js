import * as THREE from 'three';

// ============================================================
// EFFECTS MODULE - Sparks, embers, steam, molten metal flow
// ============================================================

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'effects';
    scene.add(this.group);
    
    this.sparks = [];
    this.embers = [];
    this.steam = [];
    
    this.buildSparks();
    this.buildEmbers();
    this.buildSteam();
    this.buildMoltenMetal();
  }

  buildSparks() {
    // Spark particles from forging hammers
    const sparkGeometry = new THREE.BufferGeometry();
    const sparkCount = 200;
    const positions = new Float32Array(sparkCount * 3);
    const velocities = new Float32Array(sparkCount * 3);
    const lifetimes = new Float32Array(sparkCount);

    for (let i = 0; i < sparkCount; i++) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;
      
      velocities[i * 3] = (Math.random() - 0.5) * 2;
      velocities[i * 3 + 1] = Math.random() * 3;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 2;
      
      lifetimes[i] = Math.random();
    }

    sparkGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    sparkGeometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
    sparkGeometry.setAttribute('lifetime', new THREE.BufferAttribute(lifetimes, 1));

    const sparkMaterial = new THREE.PointsMaterial({
      color: 0xffa500,
      size: 0.3,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending
    });

    const sparks = new THREE.Points(sparkGeometry, sparkMaterial);
    this.group.add(sparks);
    
    this.sparks.push({
      mesh: sparks,
      positions: positions,
      velocities: velocities,
      lifetimes: lifetimes,
      count: sparkCount
    });
  }

  buildEmbers() {
    // Floating embers from the furnace
    const emberGeometry = new THREE.BufferGeometry();
    const emberCount = 150;
    const positions = new Float32Array(emberCount * 3);
    const velocities = new Float32Array(emberCount * 3);

    for (let i = 0; i < emberCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 15;
      
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 20 + Math.random() * 30;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
      
      velocities[i * 3] = (Math.random() - 0.5) * 0.5;
      velocities[i * 3 + 1] = 0.5 + Math.random() * 1;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
    }

    emberGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    emberGeometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));

    const emberMaterial = new THREE.PointsMaterial({
      color: 0xff6b35,
      size: 0.4,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending
    });

    const embers = new THREE.Points(emberGeometry, emberMaterial);
    this.group.add(embers);
    
    this.embers.push({
      mesh: embers,
      positions: positions,
      velocities: velocities,
      count: emberCount
    });
  }

  buildSteam() {
    // Steam rising from molten metal and water wheel
    const steamGeometry = new THREE.BufferGeometry();
    const steamCount = 100;
    const positions = new Float32Array(steamCount * 3);
    const velocities = new Float32Array(steamCount * 3);

    for (let i = 0; i < steamCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 40;
      positions[i * 3 + 1] = Math.random() * 20;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 40;
      
      velocities[i * 3] = (Math.random() - 0.5) * 0.3;
      velocities[i * 3 + 1] = 0.8 + Math.random() * 0.5;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
    }

    steamGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    steamGeometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));

    const steamMaterial = new THREE.PointsMaterial({
      color: 0xcccccc,
      size: 1.5,
      transparent: true,
      opacity: 0.3,
      blending: THREE.NormalBlending
    });

    const steam = new THREE.Points(steamGeometry, steamMaterial);
    this.group.add(steam);
    
    this.steam.push({
      mesh: steam,
      positions: positions,
      velocities: velocities,
      count: steamCount
    });
  }

  buildMoltenMetal() {
    // Animated molten metal channels with enhanced flow effect
    const channelPositions = [
      { start: [-30, 2, -20], end: [30, 2, 20] },
      { start: [30, 2, -20], end: [-30, 2, 20] }
    ];

    channelPositions.forEach(config => {
      const curve = new THREE.LineCurve3(
        new THREE.Vector3(...config.start),
        new THREE.Vector3(...config.end)
      );
      
      const tubeGeometry = new THREE.TubeGeometry(curve, 80, 2, 12, false);
      const moltenMaterial = new THREE.ShaderMaterial({
        uniforms: {
          time: { value: 0 },
          color1: { value: new THREE.Color(0xff4500) }, // Deeper orange-red
          color2: { value: new THREE.Color(0xffa500) }, // Bright gold
          color3: { value: new THREE.Color(0xffff00) }  // Hot yellow-white
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormal;
          void main() {
            vUv = uv;
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float time;
          uniform vec3 color1;
          uniform vec3 color2;
          uniform vec3 color3;
          varying vec2 vUv;
          varying vec3 vNormal;
          
          // Simplex noise function for organic flow
          float noise(vec2 p) {
            return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
          }
          
          void main() {
            // Multiple flow layers for complexity
            float flow1 = fract(vUv.x * 2.0 - time * 0.3);
            float flow2 = fract(vUv.x * 4.0 - time * 0.5 + noise(vUv * 10.0) * 0.5);
            
            // Bright spots that move along the channel
            float brightSpots = smoothstep(0.3, 0.5, flow1) * (1.0 - smoothstep(0.5, 0.7, flow1));
            float turbulence = noise(vUv * 20.0 + time * 0.2);
            
            // Mix colors based on flow and turbulence
            vec3 color = mix(color1, color2, flow2);
            color = mix(color, color3, brightSpots * 0.7);
            
            // Add edge glow
            float edgeGlow = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.0);
            color += color3 * edgeGlow * 0.3;
            
            // Pulsing intensity
            float pulse = sin(time * 2.0 + vUv.x * 5.0) * 0.15 + 0.85;
            color *= pulse;
            
            gl_FragColor = vec4(color, 1.0);
          }
        `
      });
      
      const channel = new THREE.Mesh(tubeGeometry, moltenMaterial);
      this.group.add(channel);
    });

    // Add molten metal pools at junctions
    const poolPositions = [
      [0, 2, 0],    // Center under furnace
      [-30, 2, -20], // Channel starts
      [30, 2, 20]    // Channel ends
    ];

    poolPositions.forEach(pos => {
      const poolGeometry = new THREE.CircleGeometry(4, 32);
      const poolMaterial = new THREE.ShaderMaterial({
        uniforms: {
          time: { value: 0 },
          color1: { value: new THREE.Color(0xff6b35) },
          color2: { value: new THREE.Color(0xffff00) }
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float time;
          uniform vec3 color1;
          uniform vec3 color2;
          varying vec2 vUv;
          
          void main() {
            vec2 center = vUv - 0.5;
            float dist = length(center);
            
            // Ripples emanating from center
            float ripple = sin(dist * 20.0 - time * 3.0) * 0.5 + 0.5;
            ripple *= smoothstep(0.5, 0.0, dist);
            
            vec3 color = mix(color1, color2, ripple);
            
            // Bright center
            float centerGlow = smoothstep(0.3, 0.0, dist);
            color += color2 * centerGlow * 0.5;
            
            gl_FragColor = vec4(color, 1.0);
          }
        `
      });
      
      const pool = new THREE.Mesh(poolGeometry, poolMaterial);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(pos[0], pos[1], pos[2]);
      this.group.add(pool);
    });
  }

  update(time, deltaTime) {
    // Update sparks
    this.sparks.forEach(sparkSystem => {
      const positions = sparkSystem.positions;
      const velocities = sparkSystem.velocities;
      const lifetimes = sparkSystem.lifetimes;
      
      for (let i = 0; i < sparkSystem.count; i++) {
        lifetimes[i] -= deltaTime * 2;
        
        if (lifetimes[i] <= 0) {
          // Reset spark
          positions[i * 3] = (Math.random() - 0.5) * 80;
          positions[i * 3 + 1] = 2;
          positions[i * 3 + 2] = (Math.random() - 0.5) * 80;
          
          velocities[i * 3] = (Math.random() - 0.5) * 2;
          velocities[i * 3 + 1] = Math.random() * 3;
          velocities[i * 3 + 2] = (Math.random() - 0.5) * 2;
          
          lifetimes[i] = 1;
        } else {
          // Update position
          positions[i * 3] += velocities[i * 3] * deltaTime;
          positions[i * 3 + 1] += velocities[i * 3 + 1] * deltaTime;
          positions[i * 3 + 2] += velocities[i * 3 + 2] * deltaTime;
          
          // Gravity
          velocities[i * 3 + 1] -= 9.8 * deltaTime;
        }
      }
      
      sparkSystem.mesh.geometry.attributes.position.needsUpdate = true;
    });

    // Update embers
    this.embers.forEach(emberSystem => {
      const positions = emberSystem.positions;
      const velocities = emberSystem.velocities;
      
      for (let i = 0; i < emberSystem.count; i++) {
        positions[i * 3] += velocities[i * 3] * deltaTime;
        positions[i * 3 + 1] += velocities[i * 3 + 1] * deltaTime;
        positions[i * 3 + 2] += velocities[i * 3 + 2] * deltaTime;
        
        // Reset if too high
        if (positions[i * 3 + 1] > 60) {
          const angle = Math.random() * Math.PI * 2;
          const radius = Math.random() * 15;
          
          positions[i * 3] = Math.cos(angle) * radius;
          positions[i * 3 + 1] = 20;
          positions[i * 3 + 2] = Math.sin(angle) * radius;
        }
      }
      
      emberSystem.mesh.geometry.attributes.position.needsUpdate = true;
    });

    // Update steam
    this.steam.forEach(steamSystem => {
      const positions = steamSystem.positions;
      const velocities = steamSystem.velocities;
      
      for (let i = 0; i < steamSystem.count; i++) {
        positions[i * 3] += velocities[i * 3] * deltaTime;
        positions[i * 3 + 1] += velocities[i * 3 + 1] * deltaTime;
        positions[i * 3 + 2] += velocities[i * 3 + 2] * deltaTime;
        
        // Reset if too high
        if (positions[i * 3 + 1] > 30) {
          positions[i * 3] = (Math.random() - 0.5) * 40;
          positions[i * 3 + 1] = 0;
          positions[i * 3 + 2] = (Math.random() - 0.5) * 40;
        }
      }
      
      steamSystem.mesh.geometry.attributes.position.needsUpdate = true;
    });

    // Update molten metal shader
    this.group.traverse(child => {
      if (child.material && child.material.uniforms && child.material.uniforms.time) {
        child.material.uniforms.time.value = time;
      }
    });
  }
}
