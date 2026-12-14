import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { THEME } from './render/theme.js';
import { createSky } from './render/sky.js';
import { createLighting } from './render/lighting.js';
import { createGround } from './world/ground.js';
import { createRoads } from './world/roads.js';
import { createParking } from './world/parking.js';
import { createBuildings } from './world/buildings.js';
import { createTrees } from './world/trees.js';
import { createGreveLayer } from './world/greve.js';
import { createLandmarks, LANDMARK_EXCLUDED_IDS } from './landmarks/index.js';
import { createPlayer } from './player/player.js';
import { createThirdPersonCamera } from './player/camera.js';
import { createSpectatorCamera } from './player/spectator.js';
import { createRallyCar } from './vehicles/rally_car.js';
import { POLI_BLOCK_BOUNDS, RAIA_PATH_ID } from './world/scope.js';

const canvas = document.getElementById('app-canvas');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(THEME.HORIZON);

const camera = new THREE.PerspectiveCamera(
  55,
  window.innerWidth / window.innerHeight,
  0.5,
  4500
);
camera.position.set(0, 60, 120);
camera.lookAt(0, 0, 0);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.update();

// Céu Golden Hour + iluminação principal e fog.
const sky = createSky(scene);
const lighting = createLighting(scene, sky.sunDirection);
lighting.update(controls.target);

const [worldResponse, buildingsResponse] = await Promise.all([
  fetch('./data/clean/usp_west_bank_clean.geojson'),
  fetch('./data/clean/usp_buildings_clean.geojson')
]);
const worldGeojson = await worldResponse.json();
const buildingsGeojson = await buildingsResponse.json();

// Mantém o quarteirão da Poli e preserva separadamente a Raia e sua pista.
createGround(scene, worldGeojson, {
  bounds: POLI_BLOCK_BOUNDS,
  includeOtherWaterways: false
});
const roads = createRoads(scene, worldGeojson, {
  bounds: POLI_BLOCK_BOUNDS,
  keepFeatureIds: [RAIA_PATH_ID]
});
const parking = createParking(scene, worldGeojson, POLI_BLOCK_BOUNDS);

// Marcos arquitetônicos detalhados da Poli dentro do quarteirão mantido.
// substituem as caixas genéricas dos @ids listados em LANDMARK_EXCLUDED_IDS.
const landmarks = createLandmarks(scene, buildingsGeojson, POLI_BLOCK_BOUNDS);

// Prédios identificados como Poli extrudados em chunks espaciais.
const buildings = createBuildings(
  scene,
  buildingsGeojson,
  lighting.sunDirection,
  LANDMARK_EXCLUDED_IDS,
  POLI_BLOCK_BOUNDS
);

// Lista única de colliders para árvores, câmera e jogador.
const allColliders = [...buildings.colliders, ...landmarks.extraColliders];

// Árvores tropicais multi-copa via InstancedMesh (2 draw calls).
const trees = createTrees(scene, allColliders, roads.roadSegments, worldGeojson);

// Camada "Campus em Greve": faixas, piquetes de cadeiras e fita zebrada.
const campusRoadSegments = roads.roadSegments.filter(
  (segment) => segment.id !== RAIA_PATH_ID
);
const greve = createGreveLayer(scene, allColliders, campusRoadSegments);

// Primeiro carro do Rali, estacionado na via de serviço ao lado do spawn do Biênio.
const rallyCar = createRallyCar(scene);

// Jogador em 3ª pessoa + câmera suave com anti-clipping.
const player = createPlayer(scene);
const initialYaw = Math.atan2(player.position.x, player.position.z);
const thirdPersonCamera = createThirdPersonCamera(
  camera,
  renderer.domElement,
  allColliders,
  initialYaw
);
thirdPersonCamera.update(0.016, player.position, false);

// Modo espectador: câmera livre para voar e inspecionar o campus (F5 / V).
const spectatorCamera = createSpectatorCamera(camera, renderer.domElement);

const pressedKeys = new Set();
const appState = { mode: 'FOOT' };
controls.enabled = false;

const spectatorHint = document.createElement('div');
spectatorHint.id = 'spectator-hint';
spectatorHint.hidden = true;
spectatorHint.textContent =
  'Modo Espectador · WASD voar · arraste para olhar · Espaço subir · Shift descer · B turbo · roda ajusta velocidade · [F5/V] sair';
Object.assign(spectatorHint.style, {
  position: 'fixed',
  left: '50%',
  bottom: '22px',
  transform: 'translateX(-50%)',
  padding: '8px 14px',
  borderRadius: '8px',
  border: '1px solid rgba(246, 241, 231, 0.22)',
  background: 'rgba(14, 18, 24, 0.58)',
  color: '#F6F1E7',
  fontFamily: "'Archivo', sans-serif",
  fontSize: '12px',
  letterSpacing: '0.01em',
  pointerEvents: 'none',
  userSelect: 'none',
  zIndex: '10',
  maxWidth: '92vw',
  textAlign: 'center',
  lineHeight: '1.5',
  whiteSpace: 'normal',
  backdropFilter: 'blur(6px)',
  webkitBackdropFilter: 'blur(6px)'
});
document.body.appendChild(spectatorHint);

function setMode(mode) {
  if (appState.mode === mode) return;
  appState.mode = mode;

  thirdPersonCamera.setEnabled(mode === 'FOOT');
  controls.enabled = mode === 'FREE_CAM';
  spectatorCamera.setEnabled(mode === 'SPECTATOR');

  if (mode === 'FREE_CAM') {
    controls.target.copy(player.position);
    controls.update();
  }

  spectatorHint.hidden = mode !== 'SPECTATOR';
}

// Overlay de debug (F3 alterna; ligado por padrão).
const debugPanel = document.getElementById('debug-panel');
const fpsEl = document.getElementById('debug-fps');
const drawCallsEl = document.getElementById('debug-draw-calls');
const trianglesEl = document.getElementById('debug-triangles');
const cameraXyzEl = document.getElementById('debug-camera-xyz');

window.addEventListener('keydown', (event) => {
  if (event.key === 'F3' || event.code === 'F3') {
    event.preventDefault();
    debugPanel.hidden = !debugPanel.hidden;
    return;
  }

  if (event.key === 'F4' || event.code === 'F4') {
    event.preventDefault();
    setMode(appState.mode === 'FOOT' ? 'FREE_CAM' : 'FOOT');
    return;
  }

  if (event.code === 'F5' || event.code === 'KeyV') {
    event.preventDefault();
    setMode(appState.mode === 'SPECTATOR' ? 'FOOT' : 'SPECTATOR');
    return;
  }

  pressedKeys.add(event.code);
  if (event.code === 'Space') event.preventDefault();
});

window.addEventListener('keyup', (event) => {
  pressedKeys.delete(event.code);
});

window.addEventListener('blur', () => {
  pressedKeys.clear();
});

window.addEventListener('resize', () => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
});

window.__SIM__ = {
  scene,
  camera,
  renderer,
  controls,
  buildings,
  landmarks,
  trees,
  greve,
  parking,
  rallyCar,
  player,
  thirdPersonCamera,
  spectatorCamera,
  appState,
  keys: pressedKeys,
  colliders: allColliders
};

const clock = new THREE.Clock();
let frames = 0;
let lastFpsSample = performance.now();
let fps = 0;

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);

  if (appState.mode === 'FOOT') {
    player.update(dt, pressedKeys, thirdPersonCamera.getYaw(), allColliders);
    thirdPersonCamera.update(dt, player.position, player.isRunning);
    lighting.update(player.position);
  } else if (appState.mode === 'SPECTATOR') {
    spectatorCamera.update(dt, pressedKeys);
    lighting.update(camera.position);
  } else {
    controls.update();
    lighting.update(controls.target);
  }

  sky.update(camera);
  renderer.render(scene, camera);

  frames += 1;
  const now = performance.now();
  const elapsed = now - lastFpsSample;
  if (elapsed >= 500) {
    fps = Math.round((frames * 1000) / elapsed);
    frames = 0;
    lastFpsSample = now;
    fpsEl.textContent = String(fps);
  }

  drawCallsEl.textContent = String(renderer.info.render.calls);
  trianglesEl.textContent = String(renderer.info.render.triangles);
  cameraXyzEl.textContent =
    `${camera.position.x.toFixed(1)}, ${camera.position.y.toFixed(1)}, ${camera.position.z.toFixed(1)}`;
}

animate();
