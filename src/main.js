import * as THREE from 'three';
import { THEME } from './render/theme.js';
import { createSky } from './render/sky.js';
import { createLighting } from './render/lighting.js';
import { buildScene } from './scene/index.js';
import { createCameraController } from './scene/cameras.js';
import { createBBoxOverlay } from './debug/bboxOverlay.js';
import { buildAnnotations } from './dataset/yoloExporter.js';
import { exportCurrentFrame } from './dataset/batchRunner.js';
import { createRandomizer } from './dataset/randomizer.js';
import { DATASET, BLUR } from './config.js';

const canvas = document.getElementById('app-canvas');
const label = document.getElementById('camera-label');

// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true, // necessario para exportar PNG
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// ---------------------------------------------------------------------------
// Cena
// ---------------------------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color(THEME.HORIZON);
scene.fog = new THREE.Fog(THEME.HORIZON, 140, 340);

const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 4000);

const sky = createSky(scene);
const lighting = createLighting(scene, sky.sunDirection);
const world = buildScene(scene);

const lightingFocus = new THREE.Vector3(0, 0, -8);
lighting.update(lightingFocus);

// ---------------------------------------------------------------------------
// Cameras + overlay + randomizer
// ---------------------------------------------------------------------------
const overlay = createBBoxOverlay();

const cameraController = createCameraController(camera, (name, index) => {
  label.textContent = `${name}  ·  [1] guarita  [2] panoramica  [3] close  [B] boxes  [R] randomizar  [P] exportar`;
});

// ---------------------------------------------------------------------------
// Regulador de desfoque do display
// ---------------------------------------------------------------------------
const root = document.documentElement;
const globalBlurInput = document.getElementById('blur-global');
const waterBlurInput = document.getElementById('blur-water');
const globalBlurValue = document.getElementById('blur-global-value');
const waterBlurValue = document.getElementById('blur-water-value');

globalBlurInput.min = '0';
globalBlurInput.max = String(BLUR.globalMax);
globalBlurInput.value = String(BLUR.globalDefault);
waterBlurInput.min = '0';
waterBlurInput.max = String(BLUR.waterMax);
waterBlurInput.value = String(BLUR.waterDefault);

function applyGlobalBlur(px) {
  const value = Math.min(BLUR.globalMax, Math.max(0, px));
  root.style.setProperty('--global-blur', `${value}px`);
  // Escala extra para esconder a borda desbotada do filtro CSS.
  root.style.setProperty('--blur-scale', String(1 + value / 200));
  globalBlurValue.textContent = `${value.toFixed(1)} px`;
}

function applyWaterBlur(amount) {
  const value = Math.min(BLUR.waterMax, Math.max(0, amount));
  world.pool.uniforms.uWaterBlur.value = value;
  waterBlurValue.textContent = value.toFixed(1);
}

globalBlurInput.addEventListener('input', () => {
  applyGlobalBlur(parseFloat(globalBlurInput.value));
});
waterBlurInput.addEventListener('input', () => {
  applyWaterBlur(parseFloat(waterBlurInput.value));
});

applyGlobalBlur(BLUR.globalDefault);
applyWaterBlur(BLUR.waterDefault);

const randomizer = createRandomizer({
  agents: world.agents,
  lighting,
  sun: lighting.sun
});

// ---------------------------------------------------------------------------
// Entrada
// ---------------------------------------------------------------------------
window.addEventListener('keydown', (event) => {
  switch (event.key) {
    case '1':
      cameraController.apply(0);
      break;
    case '2':
      cameraController.apply(1);
      break;
    case '3':
      cameraController.apply(2);
      break;
    case 'b':
    case 'B':
      overlay.toggle();
      break;
    case 'r':
    case 'R':
      randomizer.randomize();
      cameraController.apply(cameraController.index, { jitter: true });
      break;
    case 'p':
    case 'P':
      exportCurrentFrame({
        renderer,
        scene,
        camera,
        agents: world.agents,
        prefix: `frame-${Date.now()}`
      });
      break;
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  overlay.resize();
});

// Exposto para inspecao/automacao de testes no console.
window.__usp = {
  scene, camera, renderer, world, cameraController, randomizer, overlay,
  setGlobalBlur: applyGlobalBlur,
  setWaterBlur: applyWaterBlur,
  buildAnnotations: () => buildAnnotations(world.agents, camera, DATASET.imageWidth, DATASET.imageHeight)
};

// ---------------------------------------------------------------------------
// Loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
const loader = document.getElementById('loader');
let firstFrame = true;

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  sky.update(camera, t);
  world.pool.update(t, camera);
  world.agents.update(t);

  renderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    if (loader) {
      loader.classList.add('hidden');
      setTimeout(() => loader.remove(), 700);
    }
  }

  if (overlay.visible) {
    const annotations = buildAnnotations(
      world.agents,
      camera,
      window.innerWidth,
      window.innerHeight
    );
    overlay.draw(annotations, window.innerWidth, window.innerHeight);
  }
}

animate();
