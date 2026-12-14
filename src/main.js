import * as THREE from 'three';
import { THEME } from './render/theme.js';
import { createSky } from './render/sky.js';
import { createLighting } from './render/lighting.js';
import { createRallyCar } from './vehicles/rally_car.js';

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
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(THEME.HORIZON);

const camera = new THREE.PerspectiveCamera(
  40,
  window.innerWidth / window.innerHeight,
  0.1,
  4500
);

const sky = createSky(scene);
const lighting = createLighting(scene, sky.sunDirection);
const car = createRallyCar(scene);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshLambertMaterial({ color: THEME.LAWN })
);
ground.rotation.x = -Math.PI / 2;
ground.position.set(car.position.x, 0, car.position.z);
ground.receiveShadow = true;
scene.add(ground);

const focus = car.position.clone();
camera.position.set(focus.x + 4, 4.5, focus.z + 7.5);
camera.lookAt(focus.x, 0.8, focus.z);
lighting.update(focus);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  sky.update(camera);
  renderer.render(scene, camera);
}

animate();
