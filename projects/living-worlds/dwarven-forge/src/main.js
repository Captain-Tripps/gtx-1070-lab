import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Terrain } from './terrain.js';
import { Structures } from './structures.js';
import { Machinery } from './machinery.js';
import { Characters } from './characters.js';
import { Effects } from './effects.js';
import { makeEnvironmentTexture } from './textures.js';

// ============================================================
// THE EMBERDEEP FORGE - Main Application
// ============================================================

let scene, camera, renderer, controls;
let clock = new THREE.Clock();
let simulationTime = 0;
let isPaused = false;
let simulationSpeed = 1.0;

// World modules
let terrain, structures, machinery, characters, effects;

// Camera positions for cinematic views
const cameraPositions = {
  default: { position: [80, 60, 80], target: [0, 15, 0] },
  furnaceClose: { position: [25, 30, 25], target: [0, 20, 0] },
  overhead: { position: [0, 100, 0.1], target: [0, 0, 0] },
  workerLevel: { position: [40, 8, 40], target: [0, 5, 0] }
};

init();
animate();

// Expose for screenshot capture
window.__threeApp = { camera, controls, renderer, scene, freezeWorld };

function init() {
  // Scene setup
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0a0f);
  scene.fog = new THREE.FogExp2(0x1a0f0a, 0.008); // Exponential fog for atmospheric depth

  // Orthographic camera for isometric view
  const aspect = window.innerWidth / window.innerHeight;
  const frustumSize = 100;
  camera = new THREE.OrthographicCamera(
    frustumSize * aspect / -2,
    frustumSize * aspect / 2,
    frustumSize / 2,
    frustumSize / -2,
    0.1,
    1000
  );
  camera.position.set(80, 60, 80);
  camera.lookAt(0, 15, 0);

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
  renderer.toneMappingExposure = 1.2;
  document.getElementById('canvas-container').appendChild(renderer.domElement);

  // Environment reflections so metals read as metal (detail pass).
  // One-time PMREM bake of the cave-glow equirect; cheap at runtime.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(makeEnvironmentTexture()).texture;
  pmrem.dispose();

  // Controls
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.target.set(0, 15, 0);
  controls.minDistance = 20;
  controls.maxDistance = 200;
  controls.maxPolarAngle = Math.PI * 0.48;

  // Lighting
  setupLighting();

  // Build world modules
  buildWorld();

  // Event listeners
  window.addEventListener('resize', onWindowResize);
  setupUI();
}

function setupLighting() {
  // Ambient light - cool blue underground atmosphere (much brighter for visibility)
  const ambient = new THREE.AmbientLight(0x3e2a57, 0.8);
  scene.add(ambient);

  // Hemisphere light for natural fill
  const hemiLight = new THREE.HemisphereLight(0x4a9eff, 0x2e1a47, 0.6);
  scene.add(hemiLight);

  // Main furnace glow - warm orange from center (very strong focal point)
  const furnaceLight = new THREE.PointLight(0xff6b35, 6, 120);
  furnaceLight.position.set(0, 25, 0);
  furnaceLight.castShadow = true;
  furnaceLight.shadow.mapSize.width = 2048;
  furnaceLight.shadow.mapSize.height = 2048;
  scene.add(furnaceLight);

  // Secondary molten metal glow (brighter, wider reach)
  const moltenLight1 = new THREE.PointLight(0xffa500, 3.5, 60);
  moltenLight1.position.set(-30, 5, -20);
  scene.add(moltenLight1);

  const moltenLight2 = new THREE.PointLight(0xffa500, 3.5, 60);
  moltenLight2.position.set(30, 5, 20);
  scene.add(moltenLight2);

  // Crystal accent lights - cool blue (enhanced for contrast)
  const crystalPositions = [
    [-40, 15, 30], [40, 15, -30], [-60, 20, -40], [60, 20, 40]
  ];

  crystalPositions.forEach(pos => {
    const crystalLight = new THREE.PointLight(0x4a9eff, 2.0, 50);
    crystalLight.position.set(...pos);
    scene.add(crystalLight);
  });

  // Directional light for shadows (stronger, better defined)
  const dirLight = new THREE.DirectionalLight(0xffa500, 1.2);
  dirLight.position.set(20, 40, 20);
  dirLight.castShadow = true;
  dirLight.shadow.camera.left = -70;
  dirLight.shadow.camera.right = 70;
  dirLight.shadow.camera.top = 70;
  dirLight.shadow.camera.bottom = -70;
  dirLight.shadow.mapSize.width = 4096;
  dirLight.shadow.mapSize.height = 4096;
  scene.add(dirLight);

  // Rim light for depth and separation
  const rimLight = new THREE.DirectionalLight(0x4a9eff, 0.5);
  rimLight.position.set(-30, 20, -30);
  scene.add(rimLight);

  // Additional fill light from below to reduce harsh shadows
  const fillLight = new THREE.DirectionalLight(0xff8c5a, 0.4);
  fillLight.position.set(0, -10, 0);
  scene.add(fillLight);
}

function buildWorld() {
  // Build all world modules
  terrain = new Terrain(scene);
  structures = new Structures(scene);
  machinery = new Machinery(scene);
  characters = new Characters(scene);
  effects = new Effects(scene);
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
  const frustumSize = 100;
  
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
    
    // Update all world modules
    if (terrain) terrain.update(simulationTime);
    if (structures) structures.update(simulationTime);
    if (machinery) machinery.update(simulationTime, delta * simulationSpeed);
    if (characters) characters.update(simulationTime);
    if (effects) effects.update(simulationTime, delta * simulationSpeed);
  }

  controls.update();
  renderer.render(scene, camera);
}

// Deterministic pose for before/after screenshot pairs: pin simulation time,
// apply one zero-delta update per module, then pause the loop.
function freezeWorld(t) {
  simulationTime = t;
  if (terrain) terrain.update(t);
  if (structures) structures.update(t);
  if (machinery) machinery.update(t, 0);
  if (characters) characters.update(t);
  if (effects) effects.update(t, 0);
  isPaused = true;
  const btn = document.getElementById('btn-pause');
  if (btn) {
    btn.textContent = 'Resume';
    btn.classList.add('active');
  }
}
