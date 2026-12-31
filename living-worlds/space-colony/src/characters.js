import * as THREE from 'three';

// ============================================================
// CHARACTERS - Astronauts and maintenance robots
// ============================================================

export class Characters {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'characters';
    
    this.astronauts = [];
    this.robots = [];
    
    this.buildAstronauts();
    this.buildRobots();
    
    scene.add(this.group);
  }

  buildAstronauts() {
    // Astronaut figures performing various tasks
    const astronautConfigs = [
      { pos: [-20, 0, -30], task: 'walking', path: [[-20, -30], [-15, -35], [-10, -30]] },
      { pos: [15, 0, -35], task: 'maintenance', target: [18, 4, -35] },
      { pos: [-40, 0, 20], task: 'inspecting', target: [-45, 5, 15] },
      { pos: [30, 0, -10], task: 'walking', path: [[30, -10], [35, -15], [40, -10]] }
    ];

    astronautConfigs.forEach((config, index) => {
      const astronaut = this.createAstronaut(config);
      astronaut.userData.index = index;
      astronaut.userData.task = config.task;
      astronaut.userData.path = config.path;
      astronaut.userData.pathIndex = 0;
      
      this.astronauts.push(astronaut);
      this.group.add(astronaut);
    });
  }

  createAstronaut(config) {
    const astronautGroup = new THREE.Group();
    
    // Body (spacesuit torso)
    const bodyGeometry = new THREE.CylinderGeometry(0.6, 0.7, 1.2, 8);
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: 0xe8e8e8,
      roughness: 0.6,
      metalness: 0.3
    });
    
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.position.y = 1.2;
    body.castShadow = true;
    astronautGroup.add(body);

    // Helmet (sphere with visor)
    const helmetGeometry = new THREE.SphereGeometry(0.5, 16, 16);
    const helmetMaterial = new THREE.MeshStandardMaterial({
      color: 0xf0f0f0,
      roughness: 0.3,
      metalness: 0.5
    });
    
    const helmet = new THREE.Mesh(helmetGeometry, helmetMaterial);
    helmet.position.y = 2;
    helmet.castShadow = true;
    astronautGroup.add(helmet);

    // Visor (gold-tinted)
    const visorGeometry = new THREE.SphereGeometry(0.51, 16, 16, 0, Math.PI, 0, Math.PI / 2);
    const visorMaterial = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      roughness: 0.1,
      metalness: 0.8,
      transparent: true,
      opacity: 0.6
    });
    
    const visor = new THREE.Mesh(visorGeometry, visorMaterial);
    visor.position.y = 2;
    visor.rotation.x = Math.PI / 4;
    astronautGroup.add(visor);

    // Arms (simplified)
    for (let i = 0; i < 2; i++) {
      const armGeometry = new THREE.CylinderGeometry(0.15, 0.15, 0.8, 6);
      const armMaterial = new THREE.MeshStandardMaterial({
        color: 0xe8e8e8,
        roughness: 0.6,
        metalness: 0.3
      });
      
      const arm = new THREE.Mesh(armGeometry, armMaterial);
      arm.position.set((i - 0.5) * 0.8, 1.2, 0);
      arm.rotation.z = (i - 0.5) * 0.3;
      arm.castShadow = true;
      
      astronautGroup.add(arm);
    }

    // Legs
    for (let i = 0; i < 2; i++) {
      const legGeometry = new THREE.CylinderGeometry(0.18, 0.18, 1, 6);
      const legMaterial = new THREE.MeshStandardMaterial({
        color: 0xe8e8e8,
        roughness: 0.6,
        metalness: 0.3
      });
      
      const leg = new THREE.Mesh(legGeometry, legMaterial);
      leg.position.set((i - 0.5) * 0.4, 0.5, 0);
      leg.castShadow = true;
      
      astronautGroup.add(leg);
    }

    // Backpack (life support)
    const backpackGeometry = new THREE.BoxGeometry(0.8, 1, 0.4);
    const backpackMaterial = new THREE.MeshStandardMaterial({
      color: 0x6a6a7a,
      roughness: 0.7,
      metalness: 0.5
    });
    
    const backpack = new THREE.Mesh(backpackGeometry, backpackMaterial);
    backpack.position.set(0, 1.2, -0.5);
    backpack.castShadow = true;
    astronautGroup.add(backpack);

    astronautGroup.position.set(config.pos[0], config.pos[1], config.pos[2]);
    
    return astronautGroup;
  }

  buildRobots() {
    // Autonomous maintenance robots
    const robotConfigs = [
      { pos: [-35, 0, -25], task: 'patrol', path: [[-35, -25], [-30, -20], [-25, -25]] },
      { pos: [25, 0, 20], task: 'cleaning', target: [30, 0, 25] },
      { pos: [45, 0, -15], task: 'patrol', path: [[45, -15], [50, -20], [55, -15]] }
    ];

    robotConfigs.forEach((config, index) => {
      const robot = this.createRobot(config);
      robot.userData.index = index;
      robot.userData.task = config.task;
      robot.userData.path = config.path;
      robot.userData.pathIndex = 0;
      
      this.robots.push(robot);
      this.group.add(robot);
    });
  }

  createRobot(config) {
    const robotGroup = new THREE.Group();
    
    // Main body (boxy industrial design)
    const bodyGeometry = new THREE.BoxGeometry(1, 0.8, 1.2);
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: 0xff6b35,
      roughness: 0.5,
      metalness: 0.7
    });
    
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.position.y = 0.8;
    body.castShadow = true;
    robotGroup.add(body);

    // Sensor array (top)
    const sensorGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.4, 8);
    const sensorMaterial = new THREE.MeshStandardMaterial({
      color: 0x4a4a5a,
      roughness: 0.4,
      metalness: 0.8
    });
    
    const sensor = new THREE.Mesh(sensorGeometry, sensorMaterial);
    sensor.position.y = 1.4;
    robotGroup.add(sensor);

    // Sensor light (blinking)
    const lightGeometry = new THREE.SphereGeometry(0.15, 8, 8);
    const lightMaterial = new THREE.MeshStandardMaterial({
      color: 0x00ced1,
      emissive: 0x00ced1,
      emissiveIntensity: 2,
      roughness: 0.3
    });
    
    const light = new THREE.Mesh(lightGeometry, lightMaterial);
    light.position.y = 1.6;
    robotGroup.add(light);

    // Wheels/tracks
    for (let i = 0; i < 2; i++) {
      const wheelGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12);
      const wheelMaterial = new THREE.MeshStandardMaterial({
        color: 0x2a2a2a,
        roughness: 0.9,
        metalness: 0.5
      });
      
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set((i - 0.5) * 0.8, 0.3, 0);
      wheel.castShadow = true;
      
      robotGroup.add(wheel);
    }

    // Manipulator arm
    const armGeometry = new THREE.CylinderGeometry(0.1, 0.1, 1, 6);
    const armMaterial = new THREE.MeshStandardMaterial({
      color: 0x5a5a6a,
      roughness: 0.6,
      metalness: 0.8
    });
    
    const arm = new THREE.Mesh(armGeometry, armMaterial);
    arm.position.set(0.6, 0.8, 0);
    arm.rotation.z = -Math.PI / 4;
    arm.castShadow = true;
    
    robotGroup.add(arm);

    // Gripper
    const gripperGeometry = new THREE.BoxGeometry(0.3, 0.2, 0.3);
    const gripperMaterial = new THREE.MeshStandardMaterial({
      color: 0x3a3a4a,
      roughness: 0.7,
      metalness: 0.7
    });
    
    const gripper = new THREE.Mesh(gripperGeometry, gripperMaterial);
    gripper.position.set(0.9, 0.5, 0);
    robotGroup.add(gripper);

    robotGroup.position.set(config.pos[0], config.pos[1], config.pos[2]);
    
    return robotGroup;
  }

  update(time) {
    // Animate astronauts
    this.astronauts.forEach((astronaut, index) => {
      const task = astronaut.userData.task;
      
      if (task === 'walking' && astronaut.userData.path) {
        // Walking animation - move along path
        const pathLength = astronaut.userData.path.length;
        const pathIndex = astronaut.userData.pathIndex;
        const nextPathIndex = (pathIndex + 1) % pathLength;
        
        const current = astronaut.userData.path[pathIndex];
        const next = astronaut.userData.path[nextPathIndex];
        
        const progress = (time * 0.3 + index * 0.5) % 1;
        
        astronaut.position.x = current[0] + (next[0] - current[0]) * progress;
        astronaut.position.z = current[1] + (next[1] - current[1]) * progress;
        
        // Face direction of movement
        const angle = Math.atan2(next[1] - current[1], next[0] - current[0]);
        astronaut.rotation.y = angle;
        
        // Bobbing motion while walking
        astronaut.position.y = Math.sin(time * 8 + index) * 0.05;
        
        if (progress > 0.95) {
          astronaut.userData.pathIndex = nextPathIndex;
        }
      } else if (task === 'maintenance' || task === 'inspecting') {
        // Working animation - subtle arm movements
        astronaut.children.forEach(child => {
          if (child.geometry && child.geometry.type === 'CylinderGeometry' && 
              child.material.color.getHex() === 0xe8e8e8) {
            // This is an arm
            const swing = Math.sin(time * 3 + index) * 0.2;
            child.rotation.x = swing;
          }
        });
      }
    });

    // Animate robots
    this.robots.forEach((robot, index) => {
      const task = robot.userData.task;
      
      if (task === 'patrol' && robot.userData.path) {
        // Patrol animation - move along path
        const pathLength = robot.userData.path.length;
        const pathIndex = robot.userData.pathIndex;
        const nextPathIndex = (pathIndex + 1) % pathLength;
        
        const current = robot.userData.path[pathIndex];
        const next = robot.userData.path[nextPathIndex];
        
        const progress = (time * 0.25 + index * 0.7) % 1;
        
        robot.position.x = current[0] + (next[0] - current[0]) * progress;
        robot.position.z = current[1] + (next[1] - current[1]) * progress;
        
        // Face direction of movement
        const angle = Math.atan2(next[1] - current[1], next[0] - current[0]);
        robot.rotation.y = angle;
        
        if (progress > 0.95) {
          robot.userData.pathIndex = nextPathIndex;
        }
      } else if (task === 'cleaning') {
        // Cleaning animation - rotating in place with arm movements
        robot.rotation.y = time * 0.5 + index;
        
        robot.children.forEach(child => {
          if (child.geometry && child.geometry.type === 'CylinderGeometry' && 
              child.material.color.getHex() === 0x5a5a6a) {
            // This is the manipulator arm
            const swing = Math.sin(time * 4 + index) * 0.3;
            child.rotation.x = swing;
          }
        });
      }

      // Blink sensor lights
      robot.children.forEach(child => {
        if (child.material && child.material.emissive && 
            child.material.color.getHex() === 0x00ced1) {
          const blink = Math.sin(time * 6 + index) > 0 ? 2 : 0.5;
          child.material.emissiveIntensity = blink;
        }
      });
    });
  }
}