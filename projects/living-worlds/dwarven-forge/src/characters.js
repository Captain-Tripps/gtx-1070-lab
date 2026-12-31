import * as THREE from 'three';

// ============================================================
// CHARACTERS MODULE - Dwarven workers at various stations
// ============================================================

export class Characters {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'characters';
    scene.add(this.group);
    
    this.workers = [];
    
    this.buildWorkers();
  }

  buildWorkers() {
    // Dwarven workers - simplified but recognizable figures
    const workerPositions = [
      { pos: [-38, 0, -23], action: 'smithing' },
      { pos: [42, 0, -23], action: 'smithing' },
      { pos: [-38, 0, 27], action: 'smithing' },
      { pos: [-53, 0, -33], action: 'hauling' },
      { pos: [57, 0, 37], action: 'hauling' }
    ];

    workerPositions.forEach((config, index) => {
      const worker = this.createDwarf(config.action);
      worker.position.set(config.pos[0], config.pos[1], config.pos[2]);
      worker.rotation.y = Math.atan2(-config.pos[0], -config.pos[2]) + Math.PI;
      
      this.group.add(worker);
      
      this.workers.push({
        mesh: worker,
        action: config.action,
        phase: index * 1.3,
        speed: 1.5 + Math.random() * 0.5
      });
    });
  }

  createDwarf(action) {
    const dwarfGroup = new THREE.Group();
    
    // Body - compact and sturdy
    const bodyGeometry = new THREE.CylinderGeometry(0.8, 1, 2, 8);
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: 0x6b4423,
      roughness: 0.85,
      metalness: 0.1
    });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.position.y = 1;
    body.castShadow = true;
    dwarfGroup.add(body);

    // Head
    const headGeometry = new THREE.SphereGeometry(0.6, 12, 12);
    const skinMaterial = new THREE.MeshStandardMaterial({
      color: 0xd4a574,
      roughness: 0.8,
      metalness: 0.05
    });
    const head = new THREE.Mesh(headGeometry, skinMaterial);
    head.position.y = 2.5;
    head.castShadow = true;
    dwarfGroup.add(head);

    // Beard - characteristic dwarven feature
    const beardGeometry = new THREE.ConeGeometry(0.7, 1.2, 8);
    const beardMaterial = new THREE.MeshStandardMaterial({
      color: 0x8b6f47,
      roughness: 0.9,
      metalness: 0.05
    });
    const beard = new THREE.Mesh(beardGeometry, beardMaterial);
    beard.position.set(0, 2, 0.3);
    beard.rotation.x = -Math.PI / 6;
    beard.castShadow = true;
    dwarfGroup.add(beard);

    // Helmet
    const helmetGeometry = new THREE.SphereGeometry(0.65, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const helmetMaterial = new THREE.MeshStandardMaterial({
      color: 0x4a4a4a,
      roughness: 0.6,
      metalness: 0.8
    });
    const helmet = new THREE.Mesh(helmetGeometry, helmetMaterial);
    helmet.position.y = 2.7;
    helmet.castShadow = true;
    dwarfGroup.add(helmet);

    // Arms
    const armGeometry = new THREE.CylinderGeometry(0.25, 0.25, 1.5, 8);
    const armMaterial = bodyMaterial;
    
    for (let side of [-1, 1]) {
      const arm = new THREE.Mesh(armGeometry, armMaterial);
      arm.position.set(side * 1, 1.5, 0);
      arm.castShadow = true;
      dwarfGroup.add(arm);
    }

    // Legs (short and sturdy)
    const legGeometry = new THREE.CylinderGeometry(0.3, 0.35, 1, 8);
    const legMaterial = new THREE.MeshStandardMaterial({
      color: 0x3a2f1a,
      roughness: 0.9,
      metalness: 0.1
    });
    
    for (let side of [-1, 1]) {
      const leg = new THREE.Mesh(legGeometry, legMaterial);
      leg.position.set(side * 0.4, 0.5, 0);
      leg.castShadow = true;
      dwarfGroup.add(leg);
    }

    // Tool based on action
    if (action === 'smithing') {
      const hammerGeometry = new THREE.BoxGeometry(0.4, 0.8, 0.3);
      const toolMaterial = new THREE.MeshStandardMaterial({
        color: 0x2a2a2a,
        roughness: 0.7,
        metalness: 0.8
      });
      const hammer = new THREE.Mesh(hammerGeometry, toolMaterial);
      hammer.position.set(1.2, 2, 0.5);
      hammer.castShadow = true;
      dwarfGroup.add(hammer);
    }

    return dwarfGroup;
  }

  update(time) {
    this.workers.forEach(worker => {
      const cycle = (time * worker.speed + worker.phase) % (Math.PI * 2);
      
      if (worker.action === 'smithing') {
        // Smithing animation - arms moving up and down
        const armSwing = Math.sin(cycle * 3) * 0.3;
        worker.mesh.children.forEach((child, index) => {
          if (index === 4 || index === 5) { // Arms
            child.rotation.x = armSwing;
          }
        });
        
        // Slight body movement
        worker.mesh.position.y = Math.abs(Math.sin(cycle * 3)) * 0.1;
      } else if (worker.action === 'hauling') {
        // Hauling animation - walking motion
        const walkCycle = Math.sin(cycle * 2);
        
        // Leg movement
        worker.mesh.children.forEach((child, index) => {
          if (index === 6 || index === 7) { // Legs
            child.rotation.x = walkCycle * 0.4;
          }
        });
        
        // Body bob
        worker.mesh.position.y = Math.abs(Math.sin(cycle * 2)) * 0.15;
      }
    });
  }
}
