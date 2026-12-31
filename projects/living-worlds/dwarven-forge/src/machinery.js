import * as THREE from 'three';
import { makeTextureSet } from './textures.js';

// ============================================================
// MACHINERY MODULE - Gears, hammers, minecarts, water wheel
// ============================================================

export class Machinery {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'machinery';
    scene.add(this.group);
    
    this.gears = [];
    this.hammers = [];
    this.minecarts = [];
    
    this.buildGears();
    this.buildForgingHammers();
    this.buildMinecartSystem();
    this.buildWaterWheel();
    this.applyWeatheredTexture();
  }

  // Texture pass (rollout A4): give every bare material one shared
  // weathered-metal map + roughness so machinery stops reading as flat
  // plastic. Materials are shared within each builder, so a seen-set
  // keeps this O(materials), not O(meshes).
  applyWeatheredTexture() {
    const tex = makeTextureSet();
    const seen = new Set();
    this.group.traverse((obj) => {
      if (!obj.isMesh || !obj.material || seen.has(obj.material)) return;
      seen.add(obj.material);
      const map = tex.weatheredMetal.map.clone();
      map.repeat.set(1, 1);
      obj.material.map = map;
      if (tex.weatheredMetal.roughnessMap) {
        const rough = tex.weatheredMetal.roughnessMap.clone();
        obj.material.roughnessMap = rough;
      }
      obj.material.needsUpdate = true;
    });
  }

  buildGears() {
    // Interconnected gear systems near the furnace
    const gearConfigs = [
      { pos: [-20, 15, -10], radius: 5, teeth: 16, speed: 0.5 },
      { pos: [-15, 15, -10], radius: 3, teeth: 10, speed: -0.83 },
      { pos: [20, 15, 10], radius: 4, teeth: 12, speed: 0.6 },
      { pos: [25, 15, 10], radius: 2.5, teeth: 8, speed: -0.96 }
    ];

    gearConfigs.forEach(config => {
      const gearGroup = new THREE.Group();
      
      // Gear body
      const gearGeometry = new THREE.CylinderGeometry(
        config.radius, 
        config.radius, 
        1.5, 
        config.teeth * 2
      );
      
      const gearMaterial = new THREE.MeshStandardMaterial({
        color: 0x4a4a4a,
        roughness: 0.6,
        metalness: 0.8
      });
      
      const gear = new THREE.Mesh(gearGeometry, gearMaterial);
      gear.rotation.x = Math.PI / 2;
      gear.castShadow = true;
      gearGroup.add(gear);

      // Gear teeth (simplified as boxes around the perimeter)
      for (let i = 0; i < config.teeth; i++) {
        const angle = (i / config.teeth) * Math.PI * 2;
        const toothGeometry = new THREE.BoxGeometry(1, 1.5, 0.8);
        const tooth = new THREE.Mesh(toothGeometry, gearMaterial);
        
        tooth.position.x = Math.cos(angle) * (config.radius + 0.4);
        tooth.position.z = Math.sin(angle) * (config.radius + 0.4);
        tooth.rotation.y = -angle;
        tooth.castShadow = true;
        
        gearGroup.add(tooth);
      }

      // Center hub
      const hubGeometry = new THREE.CylinderGeometry(1, 1, 2, 16);
      const hubMaterial = new THREE.MeshStandardMaterial({
        color: 0xb5a642,
        roughness: 0.5,
        metalness: 0.7
      });
      const hub = new THREE.Mesh(hubGeometry, hubMaterial);
      hub.rotation.x = Math.PI / 2;
      gearGroup.add(hub);

      gearGroup.position.set(config.pos[0], config.pos[1], config.pos[2]);
      
      this.group.add(gearGroup);
      this.gears.push({ group: gearGroup, speed: config.speed });
    });
  }

  buildForgingHammers() {
    // Mechanical forging hammers at workstations
    const hammerPositions = [
      [-40, 0, -25], [40, 0, -25], [-40, 0, 25]
    ];

    hammerPositions.forEach((pos, index) => {
      const hammerGroup = new THREE.Group();
      
      // Support frame
      const frameMaterial = new THREE.MeshStandardMaterial({
        color: 0x36454f,
        roughness: 0.7,
        metalness: 0.7
      });
      
      // Vertical posts
      for (let x of [-2, 2]) {
        const postGeometry = new THREE.BoxGeometry(0.8, 12, 0.8);
        const post = new THREE.Mesh(postGeometry, frameMaterial);
        post.position.set(x, 6, 0);
        post.castShadow = true;
        hammerGroup.add(post);
      }
      
      // Top beam
      const beamGeometry = new THREE.BoxGeometry(5, 0.8, 1.5);
      const beam = new THREE.Mesh(beamGeometry, frameMaterial);
      beam.position.y = 12;
      beam.castShadow = true;
      hammerGroup.add(beam);

      // Hammer head
      const hammerHeadGeometry = new THREE.BoxGeometry(3, 2, 2);
      const hammerHeadMaterial = new THREE.MeshStandardMaterial({
        color: 0x2a2a2a,
        roughness: 0.75,
        metalness: 0.8
      });
      const hammerHead = new THREE.Mesh(hammerHeadGeometry, hammerHeadMaterial);
      hammerHead.position.y = 10;
      hammerHead.castShadow = true;
      hammerGroup.add(hammerHead);

      // Hammer shaft
      const shaftGeometry = new THREE.CylinderGeometry(0.3, 0.3, 8, 8);
      const shaftMaterial = new THREE.MeshStandardMaterial({
        color: 0x5a4030,
        roughness: 0.8,
        metalness: 0.2
      });
      const shaft = new THREE.Mesh(shaftGeometry, shaftMaterial);
      shaft.position.y = 6;
      shaft.castShadow = true;
      hammerGroup.add(shaft);

      hammerGroup.position.set(pos[0], pos[1], pos[2]);
      hammerGroup.rotation.y = Math.atan2(-pos[0], -pos[2]);
      
      this.group.add(hammerGroup);
      
      this.hammers.push({
        group: hammerGroup,
        head: hammerHead,
        phase: index * (Math.PI * 2 / 3), // Offset each hammer
        speed: 2.5
      });
    });
  }

  buildMinecartSystem() {
    // Elevated minecart track system
    const trackPoints = [
      new THREE.Vector3(-60, 8, -40),
      new THREE.Vector3(-30, 8, -20),
      new THREE.Vector3(0, 8, 0),
      new THREE.Vector3(30, 8, 20),
      new THREE.Vector3(60, 8, 40)
    ];

    // Create track using a curve
    const curve = new THREE.CatmullRomCurve3(trackPoints);
    const tubeGeometry = new THREE.TubeGeometry(curve, 100, 0.3, 8, false);
    const trackMaterial = new THREE.MeshStandardMaterial({
      color: 0x4a4a4a,
      roughness: 0.6,
      metalness: 0.8
    });
    const track = new THREE.Mesh(tubeGeometry, trackMaterial);
    track.castShadow = true;
    this.group.add(track);

    // Support pillars for the track
    for (let t = 0; t <= 1; t += 0.1) {
      const point = curve.getPoint(t);
      const pillarGeometry = new THREE.CylinderGeometry(0.5, 0.7, point.y, 8);
      const pillarMaterial = new THREE.MeshStandardMaterial({
        color: 0x5a4a3a,
        roughness: 0.85,
        metalness: 0.15
      });
      const pillar = new THREE.Mesh(pillarGeometry, pillarMaterial);
      pillar.position.set(point.x, point.y / 2, point.z);
      pillar.castShadow = true;
      this.group.add(pillar);
    }

    // Minecart
    const cartGroup = new THREE.Group();
    
    // Cart body
    const cartGeometry = new THREE.BoxGeometry(4, 2, 3);
    const cartMaterial = new THREE.MeshStandardMaterial({
      color: 0x6b4423,
      roughness: 0.8,
      metalness: 0.3
    });
    const cart = new THREE.Mesh(cartGeometry, cartMaterial);
    cart.position.y = 1;
    cart.castShadow = true;
    cartGroup.add(cart);

    // Wheels
    for (let x of [-1.5, 1.5]) {
      for (let z of [-1, 1]) {
        const wheelGeometry = new THREE.CylinderGeometry(0.6, 0.6, 0.3, 16);
        const wheelMaterial = new THREE.MeshStandardMaterial({
          color: 0x2a2a2a,
          roughness: 0.7,
          metalness: 0.8
        });
        const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
        wheel.position.set(x, 0, z);
        wheel.rotation.z = Math.PI / 2;
        wheel.castShadow = true;
        cartGroup.add(wheel);
      }
    }

    // Ore load (visible)
    const oreGeometry = new THREE.DodecahedronGeometry(1.2, 0);
    const oreMaterial = new THREE.MeshStandardMaterial({
      color: 0x4a3f2f,
      roughness: 0.95,
      metalness: 0.3
    });
    const ore = new THREE.Mesh(oreGeometry, oreMaterial);
    ore.position.y = 2.5;
    ore.castShadow = true;
    cartGroup.add(ore);

    this.group.add(cartGroup);
    
    this.minecarts.push({
      group: cartGroup,
      curve: curve,
      progress: 0,
      speed: 0.03
    });
  }

  buildWaterWheel() {
    // Water wheel powering machinery
    const wheelGroup = new THREE.Group();
    
    // Main wheel
    const wheelGeometry = new THREE.TorusGeometry(8, 1, 8, 24);
    const wheelMaterial = new THREE.MeshStandardMaterial({
      color: 0x5a4030,
      roughness: 0.8,
      metalness: 0.2
    });
    const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
    wheel.rotation.y = Math.PI / 2;
    wheel.castShadow = true;
    wheelGroup.add(wheel);

    // Spokes
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const spokeGeometry = new THREE.CylinderGeometry(0.3, 0.3, 16, 8);
      const spoke = new THREE.Mesh(spokeGeometry, wheelMaterial);
      spoke.position.x = Math.cos(angle) * 4;
      spoke.position.z = Math.sin(angle) * 4;
      spoke.rotation.z = angle;
      spoke.castShadow = true;
      wheelGroup.add(spoke);
    }

    // Paddles
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const paddleGeometry = new THREE.BoxGeometry(2, 3, 0.3);
      const paddle = new THREE.Mesh(paddleGeometry, wheelMaterial);
      paddle.position.x = Math.cos(angle) * 7;
      paddle.position.z = Math.sin(angle) * 7;
      paddle.rotation.y = -angle;
      paddle.castShadow = true;
      wheelGroup.add(paddle);
    }

    // Center hub
    const hubGeometry = new THREE.CylinderGeometry(1.5, 1.5, 3, 16);
    const hubMaterial = new THREE.MeshStandardMaterial({
      color: 0xb5a642,
      roughness: 0.5,
      metalness: 0.7
    });
    const hub = new THREE.Mesh(hubGeometry, hubMaterial);
    hub.rotation.z = Math.PI / 2;
    wheelGroup.add(hub);

    wheelGroup.position.set(-60, 10, -50);
    
    this.group.add(wheelGroup);
    this.waterWheel = wheelGroup;
  }

  update(time, deltaTime) {
    // Rotate gears
    this.gears.forEach(gear => {
      gear.group.rotation.z += gear.speed * deltaTime;
    });

    // Animate forging hammers
    this.hammers.forEach(hammer => {
      const cycle = (time * hammer.speed + hammer.phase) % (Math.PI * 2);
      const liftHeight = Math.max(0, Math.sin(cycle)) * 4;
      hammer.head.position.y = 10 + liftHeight;
    });

    // Move minecart along track
    this.minecarts.forEach(cart => {
      cart.progress += cart.speed * deltaTime;
      if (cart.progress > 1) cart.progress -= 1;
      
      const point = cart.curve.getPoint(cart.progress);
      const tangent = cart.curve.getTangent(cart.progress);
      
      cart.group.position.copy(point);
      cart.group.lookAt(point.clone().add(tangent));
    });

    // Rotate water wheel
    if (this.waterWheel) {
      this.waterWheel.rotation.x += 0.5 * deltaTime;
    }
  }
}
