import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Terrain } from './terrain.js';
import { Structures } from './structures.js';
import { Spacecraft } from './spacecraft.js';
import { Characters } from './characters.js';
import { Effects } from './effects.js';
import { makeEnvironmentTexture } from './textures.js';

// ============================================================
// ARES STATION - Frontier Space Colony
// ============================================================

let scene, camera, renderer, controls;
let clock = new THREE.Clock();
let simulationTime = 0;
let isPaused = false;
let simulationSpeed = 1.0;

// World modules
let terrain, structures, spacecraft, characters, effects;

// Camera positions for cinematic views
const cameraPositions = {
  default: { position: [70, 50, 70], target: [0, 10, 0] },
  landingClose: { position: [20, 15, 20], target: [0, 8, 0] },
  overhead: { position: [0, 90, 0.1], target: [0, 0, 0] },
  habitatLevel: { position: [35, 6, 35], target: [-20, 4, -20] }
};

init();
animate();

// Expose for screenshot capture
window.__threeApp = { camera, controls, renderer, scene, spacecraft };

function init() {
  // Scene setup
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a0f1f);
  scene.fog = new THREE.FogExp2(0x2a1f2f, 0.006);

  // Orthographic camera for isometric view
  const aspect = window.innerWidth / window.innerHeight;
  const frustumSize = 90;
  camera = new THREE.OrthographicCamera(
    frustumSize * aspect / -2,
    frustumSize * aspect / 2,
    frustumSize / 2,
    frustumSize / -2,
    0.1,
    1000
  );
  camera.position.set(70, 50, 70);
  camera.lookAt(0, 10, 0);

  // Renderer
  renderer = new THREE.WebGLRenderer({ 
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  document.getElementById('canvas-container').appendChild(renderer.domElement);

  // Environment reflections so colony metals read as metal (detail pass B1).
  // One-time PMREM bake of the space-gradient equirect; cheap at runtime.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(makeEnvironmentTexture()).texture;
  pmrem.dispose();

  // Controls
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.target.set(0, 10, 0);
  controls.minDistance = 20;
  controls.maxDistance = 180;
  controls.maxPolarAngle = Math.PI * 0.48;

  // Lighting
  setupLighting();

  // Build world modules
  terrain = new Terrain(scene);
  structures = new Structures(scene);
  spacecraft = new Spacecraft(scene);
  characters = new Characters(scene);
  effects = new Effects(scene);

  // Event listeners
  window.addEventListener('resize', onWindowResize);
  setupUI();
}

function setupLighting() {
  // Ambient light - alien atmosphere (brighter for visibility)
  const ambient = new THREE.AmbientLight(0x8b6e9d, 0.8);
  scene.add(ambient);

  // Hemisphere light for natural fill (stronger)
  const hemiLight = new THREE.HemisphereLight(0xffa500, 0x4a3f5f, 0.7);
  scene.add(hemiLight);

  // Sun - warm orange from distance (enhanced)
  const sunLight = new THREE.DirectionalLight(0xffa500, 2.0);
  sunLight.position.set(50, 60, 30);
  sunLight.castShadow = true;
  sunLight.shadow.camera.left = -80;
  sunLight.shadow.camera.right = 80;
  sunLight.shadow.camera.top = 80;
  sunLight.shadow.camera.bottom = -80;
  sunLight.shadow.mapSize.width = 4096;
  sunLight.shadow.mapSize.height = 4096;
  scene.add(sunLight);

  // Landing pad lights - cool white (brighter, wider reach)
  const landingLight1 = new THREE.PointLight(0xe8e8e8, 3, 50);
  landingLight1.position.set(-15, 8, -15);
  scene.add(landingLight1);

  const landingLight2 = new THREE.PointLight(0xe8e8e8, 3, 50);
  landingLight2.position.set(15, 8, 15);
  scene.add(landingLight2);

  // Bioluminescent accent lights - teal (enhanced)
  const bioLight1 = new THREE.PointLight(0x00ced1, 2.5, 45);
  bioLight1.position.set(-40, 5, 20);
  scene.add(bioLight1);

  const bioLight2 = new THREE.PointLight(0x00ced1, 2.5, 45);
  bioLight2.position.set(40, 5, -20);
  scene.add(bioLight2);

  // Additional bio lights for more coverage
  const bioLight3 = new THREE.PointLight(0x00ced1, 2.0, 40);
  bioLight3.position.set(-55, 5, -35);
  scene.add(bioLight3);

  const bioLight4 = new THREE.PointLight(0x00ced1, 2.0, 40);
  bioLight4.position.set(58, 5, 38);
  scene.add(bioLight4);

  // Rim light for depth (stronger)
  const rimLight = new THREE.DirectionalLight(0x6b4e7d, 0.6);
  rimLight.position.set(-30, 20, -30);
  scene.add(rimLight);

  // Fill light from below to reduce harsh shadows
  const fillLight = new THREE.DirectionalLight(0xff8c5a, 0.5);
  fillLight.position.set(0, -10, 0);
  scene.add(fillLight);
}

function setupUI() {
  // Pause button
  document.getElementById('btn-pause').addEventListener('click', () => {
    isPaused = !isPaused;
    const btn = document.getElementById('btn-pause');
    btn.textContent = isPaused ? 'Resume' : 'Pause';
    btn.classList.toggle('active', isPaused);
  });

  // Speed slider
  document.getElementById('slider-speed').addEventListener('input', (e) => {
    simulationSpeed = parseFloat(e.target.value);
  });

  // Reset camera
  document.getElementById('btn-camera-reset').addEventListener('click', () => {
    const target = cameraPositions.default;
    animateCameraTo(target.position, target.target);
  });

  // Hide UI
  document.getElementById('btn-hide-ui').addEventListener('click', () => {
    const overlay = document.getElementById('ui-overlay');
    overlay.classList.toggle('hidden');
  });
}

function animateCameraTo(position, target) {
  const startPos = camera.position.clone();
  const startTarget = controls.target.clone();
  const endPos = new THREE.Vector3(...position);
  const endTarget = new THREE.Vector3(...target);
  
  const duration = 1500;
  const startTime = Date.now();

  function updateCamera() {
    const elapsed = Date.now() - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = easeInOutCubic(progress);

    camera.position.lerpVectors(startPos, endPos, eased);
    controls.target.lerpVectors(startTarget, endTarget, eased);
    controls.update();

    if (progress < 1) {
      requestAnimationFrame(updateCamera);
    }
  }

  updateCamera();
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function onWindowResize() {
  const aspect = window.innerWidth / window.innerHeight;
  const frustumSize = 90;
  
  camera.left = frustumSize * aspect / -2;
  camera.right = frustumSize * aspect / 2;
  camera.top = frustumSize / 2;
  camera.bottom = frustumSize / -2;
  camera.updateProjectionMatrix();
  
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();
  
  if (!isPaused) {
    simulationTime += delta * simulationSpeed;
    
    // Update world modules
    if (terrain) terrain.update(simulationTime);
    if (structures) structures.update(simulationTime);
    if (spacecraft) spacecraft.update(simulationTime, delta * simulationSpeed);
    if (characters) characters.update(simulationTime);
    if (effects) effects.update(simulationTime, delta * simulationSpeed);
  }

  controls.update();
  renderer.render(scene, camera);
}
