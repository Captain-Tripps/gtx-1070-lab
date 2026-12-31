import * as THREE from 'three';
import { createAnvil } from './anvil.js';
import { makeTextureSet } from './textures.js';
import { lathe, roundedBox, seededRandom } from './detail.js';

// Apply a procedural texture pair to a material with a custom tile repeat.
// Clones so each material instance keeps its own repeat setting.
function applyDetailTexture(material, pair, repeatX, repeatY) {
  if (!pair || !pair.map) return material;
  const map = pair.map.clone();
  map.repeat.set(repeatX, repeatY);
  const rough = pair.roughnessMap ? pair.roughnessMap.clone() : null;
  if (rough) rough.repeat.set(repeatX, repeatY);
  material.map = map;
  material.roughnessMap = rough;
  return material;
}

// ============================================================
// STRUCTURES MODULE - Furnace, workstations, bridges, storage
// ============================================================

export class Structures {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'structures';
    scene.add(this.group);

    // Procedural texture set for the detail pass (shared by detail-built items)
    this.textures = makeTextureSet();

    this.buildGreatFurnace();
    this.buildWorkstations();
    this.buildBridges();
    this.buildStorage();
  }

  buildGreatFurnace() {
    // The colossal central furnace - focal point of the forge
    const furnaceGroup = new THREE.Group();
    furnaceGroup.name = 'great-furnace';
    
    // Main furnace body - octagonal structure (larger, more detailed)
    const bodyGeometry = new THREE.CylinderGeometry(14, 18, 40, 8);
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: 0x36454f,
      roughness: 0.75,
      metalness: 0.65
    });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.position.y = 20;
    body.castShadow = true;
    body.receiveShadow = true;
    furnaceGroup.add(body);

    // Detail pass: weathered-iron skin on the whole body.
    applyDetailTexture(bodyMaterial, this.textures.weatheredMetal, 4, 2);

    // Heat-stained lower shell (y 5..22) - second material instance,
    // slightly proud of the body so the stain reads as scorching.
    const lowerShellGeometry = new THREE.CylinderGeometry(16.1, 17.7, 17, 8, 1, true);
    const lowerShellMaterial = new THREE.MeshStandardMaterial({
      color: 0x6e5a44,
      roughness: 0.9,
      metalness: 0.4,
      side: THREE.DoubleSide
    });
    applyDetailTexture(lowerShellMaterial, this.textures.heatStain, 2, 1);
    const lowerShell = new THREE.Mesh(lowerShellGeometry, lowerShellMaterial);
    lowerShell.name = 'furnace-lower-shell';
    lowerShell.position.y = 13.5;
    lowerShell.castShadow = true;
    furnaceGroup.add(lowerShell);

    // Furnace top - tapered cap (taller)
    const topGeometry = new THREE.CylinderGeometry(10, 14, 10, 8);
    const top = new THREE.Mesh(topGeometry, bodyMaterial);
    top.position.y = 45;
    top.castShadow = true;
    furnaceGroup.add(top);

    // Chimney (taller, more prominent)
    const chimneyGeometry = new THREE.CylinderGeometry(5, 6, 20, 8);
    const chimney = new THREE.Mesh(chimneyGeometry, bodyMaterial);
    chimney.position.y = 60;
    chimney.castShadow = true;
    furnaceGroup.add(chimney);

    // Detail pass: angled buttresses bracing the lower body.
    const rand = seededRandom(1207);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tilt = 0.26 + (rand() - 0.5) * 0.04;
      const radius = 18 + (rand() - 0.5) * 0.6;
      const buttress = new THREE.Mesh(roundedBox(2.4, 16, 2.4), bodyMaterial);
      buttress.name = 'buttress';
      buttress.rotation.order = 'YXZ';
      buttress.rotation.y = Math.PI / 2 - a;   // local +Z points radially outward
      buttress.rotation.x = -tilt;            // top leans inward against the body
      buttress.position.set(Math.cos(a) * radius, 7.5, Math.sin(a) * radius);
      buttress.castShadow = true;
      furnaceGroup.add(buttress);
    }

    // Detail pass: flue cowl - lathe flare plus cap ring at the chimney top.
    const cowl = new THREE.Group();
    cowl.name = 'flue-cowl';
    const cowlFlare = new THREE.Mesh(
      lathe([[3.5, 0], [5.5, 1.2], [6.2, 2.6], [4.6, 3.6]], 16),
      bodyMaterial
    );
    cowlFlare.castShadow = true;
    cowl.add(cowlFlare);
    const capRing = new THREE.Mesh(new THREE.TorusGeometry(5.0, 0.7, 8, 16), bodyMaterial);
    capRing.rotation.x = Math.PI / 2;
    capRing.position.y = 3.4;
    capRing.castShadow = true;
    cowl.add(capRing);
    cowl.position.y = 69;
    furnaceGroup.add(cowl);

    // Glowing core - visible through openings (larger, brighter)
    const coreGeometry = new THREE.SphereGeometry(8, 16, 16);
    const coreMaterial = new THREE.MeshStandardMaterial({
      color: 0xff6b35,
      emissive: 0xff6b35,
      emissiveIntensity: 4,
      roughness: 0.3
    });
    const core = new THREE.Mesh(coreGeometry, coreMaterial);
    core.position.y = 22;
    furnaceGroup.add(core);
    this.furnaceCore = core;

    // Metal bands around furnace (more numerous)
    for (let y = 5; y < 40; y += 6) {
      const bandGeometry = new THREE.TorusGeometry(16, 0.6, 8, 16);
      const bandMaterial = new THREE.MeshStandardMaterial({
        color: 0xb5a642,
        roughness: 0.5,
        metalness: 0.8
      });
      applyDetailTexture(bandMaterial, this.textures.rivetBand, 1, 1);
      const band = new THREE.Mesh(bandGeometry, bandMaterial);
      band.position.y = y;
      band.rotation.x = Math.PI / 2;
      band.castShadow = true;
      furnaceGroup.add(band);
    }

    // Furnace openings - glowing rectangles (larger, more visible)
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const openingGeometry = new THREE.PlaneGeometry(8, 10);
      const openingMaterial = new THREE.MeshStandardMaterial({
        color: 0xffa500,
        emissive: 0xffa500,
        emissiveIntensity: 3.5,
        side: THREE.DoubleSide
      });
      const opening = new THREE.Mesh(openingGeometry, openingMaterial);
      
      opening.position.x = Math.cos(angle) * 17;
      opening.position.z = Math.sin(angle) * 17;
      opening.position.y = 22;
      opening.rotation.y = -angle + Math.PI / 2;
      
      furnaceGroup.add(opening);
    }

    // Add decorative rivets around openings
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      for (let r = 0; r < 4; r++) {
        const rivetGeometry = new THREE.SphereGeometry(0.3, 8, 8);
        const rivetMaterial = new THREE.MeshStandardMaterial({
          color: 0xb5a642,
          roughness: 0.4,
          metalness: 0.9
        });
        const rivet = new THREE.Mesh(rivetGeometry, rivetMaterial);
        
        const offsetAngle = angle + (r - 1.5) * 0.15;
        rivet.position.x = Math.cos(offsetAngle) * 17.5;
        rivet.position.z = Math.sin(offsetAngle) * 17.5;
        rivet.position.y = 22 + (r % 2) * 3 - 1.5;
        
        furnaceGroup.add(rivet);
      }
    }

    this.group.add(furnaceGroup);
    this.furnace = furnaceGroup;
  }

  buildWorkstations() {
    // Smithing stations around the perimeter
    const stationPositions = [
      [-40, 0, -25], [40, 0, -25], [-40, 0, 25], [40, 0, 25]
    ];

    stationPositions.forEach((pos, index) => {
      const stationGroup = new THREE.Group();
      
      // Anvil (compound build - detail pass pilot item 1)
      const anvil = createAnvil(this.textures);
      stationGroup.add(anvil);

      // Workbench
      const benchGeometry = new THREE.BoxGeometry(8, 1, 4);
      const woodMaterial = new THREE.MeshStandardMaterial({
        color: 0x5a4030,
        roughness: 0.9,
        metalness: 0.1
      });
      const bench = new THREE.Mesh(benchGeometry, woodMaterial);
      bench.position.set(0, 0.5, -4);
      bench.castShadow = true;
      bench.receiveShadow = true;
      stationGroup.add(bench);

      // Tools on bench
      for (let i = 0; i < 3; i++) {
        const toolGeometry = new THREE.CylinderGeometry(0.1, 0.1, 2, 8);
        const toolMaterial = new THREE.MeshStandardMaterial({
          color: 0x4a4a4a,
          roughness: 0.6,
          metalness: 0.8
        });
        const tool = new THREE.Mesh(toolGeometry, toolMaterial);
        tool.position.set(-2 + i * 2, 1.5, -4);
        tool.rotation.z = Math.PI / 6;
        stationGroup.add(tool);
      }

      stationGroup.position.set(pos[0], pos[1], pos[2]);
      stationGroup.rotation.y = Math.atan2(-pos[0], -pos[2]);
      
      this.group.add(stationGroup);
    });
  }

  buildBridges() {
    // Stone bridges crossing molten channels
    const bridgePositions = [
      { pos: [-25, 3, -15], rot: Math.PI / 4 },
      { pos: [25, 3, 15], rot: -Math.PI / 4 }
    ];

    bridgePositions.forEach(config => {
      const bridgeGroup = new THREE.Group();
      
      // Bridge deck
      const deckGeometry = new THREE.BoxGeometry(15, 0.8, 5);
      const stoneMaterial = new THREE.MeshStandardMaterial({
        color: 0x6b5d4f,
        roughness: 0.9,
        metalness: 0.1
      });
      const deck = new THREE.Mesh(deckGeometry, stoneMaterial);
      deck.castShadow = true;
      deck.receiveShadow = true;
      bridgeGroup.add(deck);

      // Railings
      for (let side of [-1, 1]) {
        const railGeometry = new THREE.BoxGeometry(15, 2, 0.3);
        const rail = new THREE.Mesh(railGeometry, stoneMaterial);
        rail.position.set(0, 1.4, side * 2.3);
        rail.castShadow = true;
        bridgeGroup.add(rail);

        // Railing posts
        for (let i = -6; i <= 6; i += 3) {
          const postGeometry = new THREE.CylinderGeometry(0.2, 0.2, 2, 8);
          const post = new THREE.Mesh(postGeometry, stoneMaterial);
          post.position.set(i, 1, side * 2.3);
          post.castShadow = true;
          bridgeGroup.add(post);
        }
      }

      // Support pillars
      for (let x of [-5, 5]) {
        const pillarGeometry = new THREE.CylinderGeometry(1, 1.2, 6, 8);
        const pillar = new THREE.Mesh(pillarGeometry, stoneMaterial);
        pillar.position.set(x, -3, 0);
        pillar.castShadow = true;
        bridgeGroup.add(pillar);
      }

      bridgeGroup.position.set(config.pos[0], config.pos[1], config.pos[2]);
      bridgeGroup.rotation.y = config.rot;
      
      this.group.add(bridgeGroup);
    });
  }

  buildStorage() {
    // Barrels and ore storage (more detailed)
    const storagePositions = [
      [-55, 0, -35], [55, 0, 35], [-55, 0, 35]
    ];

    storagePositions.forEach(pos => {
      // Barrels with more detail
      for (let i = 0; i < 5; i++) {
        const barrelGeometry = new THREE.CylinderGeometry(1.2, 1.2, 2.5, 12);
        const barrelMaterial = new THREE.MeshStandardMaterial({
          color: 0x6b4423,
          roughness: 0.85,
          metalness: 0.1
        });
        const barrel = new THREE.Mesh(barrelGeometry, barrelMaterial);
        
        barrel.position.set(
          pos[0] + (i % 3) * 3 - 3,
          1.25,
          pos[2] + Math.floor(i / 3) * 3 - 1.5
        );
        barrel.castShadow = true;
        barrel.receiveShadow = true;
        
        this.group.add(barrel);

        // Metal bands on barrels (more bands)
        for (let y of [-0.9, -0.3, 0.3, 0.9]) {
          const bandGeometry = new THREE.TorusGeometry(1.25, 0.08, 8, 16);
          const bandMaterial = new THREE.MeshStandardMaterial({
            color: 0x4a4a4a,
            roughness: 0.6,
            metalness: 0.8
          });
          const band = new THREE.Mesh(bandGeometry, bandMaterial);
          band.position.copy(barrel.position);
          band.position.y += y;
          band.rotation.x = Math.PI / 2;
          this.group.add(band);
        }

        // Barrel top detail
        const topGeometry = new THREE.CircleGeometry(1.2, 12);
        const topMaterial = new THREE.MeshStandardMaterial({
          color: 0x5a3413,
          roughness: 0.9,
          metalness: 0.05
        });
        const top = new THREE.Mesh(topGeometry, topMaterial);
        top.rotation.x = -Math.PI / 2;
        top.position.copy(barrel.position);
        top.position.y += 1.25;
        this.group.add(top);
      }

      // Ore pile (larger, more detailed)
      const oreGeometry = new THREE.DodecahedronGeometry(4, 2);
      const positions = oreGeometry.attributes.position;
      
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i);
        const y = positions.getY(i);
        const z = positions.getZ(i);
        
        const noise = Math.sin(x * 2) * Math.cos(z * 2) * 0.4 +
                      Math.sin(y * 3) * 0.2;
        positions.setX(i, x + noise);
        positions.setZ(i, z + noise);
      }
      
      oreGeometry.computeVertexNormals();
      
      const oreMaterial = new THREE.MeshStandardMaterial({
        color: 0x4a3f2f,
        roughness: 0.95,
        metalness: 0.3
      });
      
      const orePile = new THREE.Mesh(oreGeometry, oreMaterial);
      orePile.position.set(pos[0] + 10, 2, pos[2]);
      orePile.castShadow = true;
      orePile.receiveShadow = true;
      
      this.group.add(orePile);

      // Add some glowing ore veins in the pile
      for (let i = 0; i < 8; i++) {
        const veinGeometry = new THREE.SphereGeometry(0.3, 8, 8);
        const veinMaterial = new THREE.MeshStandardMaterial({
          color: 0xffa500,
          emissive: 0xff6b35,
          emissiveIntensity: 1.5,
          roughness: 0.4
        });
        const vein = new THREE.Mesh(veinGeometry, veinMaterial);
        
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.random() * 3;
        
        vein.position.set(
          pos[0] + 10 + Math.cos(angle) * radius,
          2 + Math.random() * 2,
          pos[2] + Math.sin(angle) * radius
        );
        
        this.group.add(vein);
      }
    });

    // Add scattered tools and equipment around the forge
    const toolPositions = [
      [-45, 0.5, -15], [45, 0.5, 15], [-20, 0.5, 30], [20, 0.5, -30]
    ];

    toolPositions.forEach(pos => {
      // Tongs
      const tongGeometry = new THREE.CylinderGeometry(0.1, 0.05, 3, 6);
      const toolMaterial = new THREE.MeshStandardMaterial({
        color: 0x3a3a3a,
        roughness: 0.7,
        metalness: 0.8
      });
      
      for (let i = 0; i < 2; i++) {
        const tong = new THREE.Mesh(tongGeometry, toolMaterial);
        tong.position.set(
          pos[0] + i * 0.3,
          pos[1],
          pos[2]
        );
        tong.rotation.z = Math.PI / 4 + i * 0.1;
        tong.castShadow = true;
        this.group.add(tong);
      }

      // Metal scrap pieces
      for (let i = 0; i < 3; i++) {
        const scrapGeometry = new THREE.BoxGeometry(
          0.5 + Math.random() * 0.5,
          0.1,
          0.3 + Math.random() * 0.3
        );
        const scrapMaterial = new THREE.MeshStandardMaterial({
          color: 0x5a5a5a,
          roughness: 0.8,
          metalness: 0.7
        });
        const scrap = new THREE.Mesh(scrapGeometry, scrapMaterial);
        
        scrap.position.set(
          pos[0] + (Math.random() - 0.5) * 3,
          0.1,
          pos[2] + (Math.random() - 0.5) * 3
        );
        scrap.rotation.y = Math.random() * Math.PI;
        scrap.castShadow = true;
        
        this.group.add(scrap);
      }
    });

    // Add weapon racks near workstations
    const rackPositions = [[-42, 0, -20], [42, 0, 20]];
    
    rackPositions.forEach(pos => {
      const rackGeometry = new THREE.BoxGeometry(0.3, 6, 3);
      const rackMaterial = new THREE.MeshStandardMaterial({
        color: 0x5a4030,
        roughness: 0.85,
        metalness: 0.15
      });
      const rack = new THREE.Mesh(rackGeometry, rackMaterial);
      rack.position.set(pos[0], 3, pos[2]);
      rack.castShadow = true;
      this.group.add(rack);

      // Weapons on rack (simplified swords and axes)
      for (let i = 0; i < 3; i++) {
        const weaponGeometry = new THREE.BoxGeometry(0.15, 4, 0.15);
        const weaponMaterial = new THREE.MeshStandardMaterial({
          color: 0x6a6a6a,
          roughness: 0.6,
          metalness: 0.8
        });
        const weapon = new THREE.Mesh(weaponGeometry, weaponMaterial);
        
        weapon.position.set(
          pos[0],
          3 + i * 1.2 - 1.2,
          pos[2] + (i - 1) * 0.8
        );
        weapon.rotation.z = Math.PI / 12 * (i - 1);
        weapon.castShadow = true;
        
        this.group.add(weapon);

        // Weapon handle
        const handleGeometry = new THREE.CylinderGeometry(0.08, 0.08, 1, 6);
        const handleMaterial = new THREE.MeshStandardMaterial({
          color: 0x4a3020,
          roughness: 0.9,
          metalness: 0.1
        });
        const handle = new THREE.Mesh(handleGeometry, handleMaterial);
        handle.position.copy(weapon.position);
        handle.position.y -= 2;
        handle.castShadow = true;
        this.group.add(handle);
      }
    });
  }

  update(time) {
    // Furnace core pulsing
    if (this.furnaceCore) {
      const pulse = Math.sin(time * 3) * 0.5 + 2.5;
      this.furnaceCore.material.emissiveIntensity = pulse;
    }
  }
}
