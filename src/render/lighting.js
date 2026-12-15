import * as THREE from 'three';
import { THEME } from './theme.js';

export function createLighting(scene, sunDirection) {
  scene.add(new THREE.HemisphereLight(0xdcf0ff, 0x8a8370, 1.7));

  const sun = new THREE.DirectionalLight(THEME.SUN_LIGHT, 2.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -90;
  sun.shadow.camera.right = 90;
  sun.shadow.camera.top = 90;
  sun.shadow.camera.bottom = -90;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 500;
  sun.shadow.bias = -0.0003;
  scene.add(sun);
  scene.add(sun.target);

  function update(focus) {
    sun.position.set(
      focus.x + sunDirection.x * 220,
      sunDirection.y * 220,
      focus.z + sunDirection.z * 220
    );
    sun.target.position.copy(focus);
  }

  return { update, sun };
}
