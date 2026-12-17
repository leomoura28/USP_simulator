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
import { DATASET, PIXELATION, CAMERA_EFFECTS } from './config.js';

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
const basePixelRatio = Math.min(window.devicePixelRatio, 2);
let pixelFactor = 1;
renderer.setPixelRatio(basePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);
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
// Regulador de pixelacao do display: reduz a resolucao interna do renderer
// e o CSS amplia com image-rendering: pixelated (aspecto de baixa resolucao).
// ---------------------------------------------------------------------------
const pixelInput = document.getElementById('pixel-size');
const pixelValue = document.getElementById('pixel-value');

pixelInput.min = String(PIXELATION.min);
pixelInput.max = String(PIXELATION.max);
pixelInput.value = String(PIXELATION.default);

function applyPixelation(factor) {
  const value = Math.min(PIXELATION.max, Math.max(PIXELATION.min, Math.round(factor)));
  pixelFactor = value;
  renderer.setPixelRatio(basePixelRatio / value);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  pixelValue.textContent = `${value}×`;
}

pixelInput.addEventListener('input', () => {
  applyPixelation(parseInt(pixelInput.value, 10));
});

applyPixelation(PIXELATION.default);

// ---------------------------------------------------------------------------
// Efeitos de camera do display: desfoque de lente + granulacao/vinheta sutis.
// Tudo e aplicado em CSS sobre o canvas final; o render WebGL continua direto,
// preservando ACES/sRGB e sem risco de tela preta.
// ---------------------------------------------------------------------------
const rootStyle = document.documentElement.style;
const blurInput = document.getElementById('blur-size');
const blurValue = document.getElementById('blur-value');

rootStyle.setProperty('--camera-saturation', String(CAMERA_EFFECTS.saturation));
rootStyle.setProperty('--camera-contrast', String(CAMERA_EFFECTS.contrast));
rootStyle.setProperty('--camera-grain-opacity', String(CAMERA_EFFECTS.grain));
rootStyle.setProperty('--camera-vignette', String(CAMERA_EFFECTS.vignette));

blurInput.min = String(CAMERA_EFFECTS.blur.min);
blurInput.max = String(CAMERA_EFFECTS.blur.max);
blurInput.step = String(CAMERA_EFFECTS.blur.step);
blurInput.value = String(CAMERA_EFFECTS.blur.default);

let currentBlur = CAMERA_EFFECTS.blur.default;

function applyCameraBlur(amount) {
  const { min, max } = CAMERA_EFFECTS.blur;
  const value = Math.min(max, Math.max(min, Number(amount) || 0));
  currentBlur = value;
  // Escala minima para esconder a borda transparente que o blur cria.
  const minDim = Math.max(1, Math.min(window.innerWidth, window.innerHeight));
  const scale = 1 + (value * 2.5) / minDim;
  rootStyle.setProperty('--camera-blur', `${value}px`);
  rootStyle.setProperty('--camera-scale', String(scale));
  blurValue.textContent = `${value.toFixed(1)} px`;
}

blurInput.addEventListener('input', () => {
  applyCameraBlur(parseFloat(blurInput.value));
});

applyCameraBlur(CAMERA_EFFECTS.blur.default);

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
  renderer.setPixelRatio(basePixelRatio / pixelFactor);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  applyCameraBlur(currentBlur);
  overlay.resize();
});

// Exposto para inspecao/automacao de testes no console.
window.__usp = {
  scene, camera, renderer, world, cameraController, randomizer, overlay,
  setPixelation: applyPixelation,
  setCameraBlur: applyCameraBlur,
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
