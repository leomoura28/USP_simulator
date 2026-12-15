import * as THREE from 'three';
import { THEME } from './theme.js';

/**
 * Iluminacao de dia nublado: ceu difuso forte + sol fraco e sombras suaves.
 * A referencia real nao tem sol duro; por isso o direcional perde intensidade
 * e a hemisferica assume a maior parte da luz.
 */
export function createLighting(scene, sunDirection) {
  const hemi = new THREE.HemisphereLight(0xe8f1f6, 0x928c7e, 2.2);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(THEME.SUN_LIGHT, 0.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -95;
  sun.shadow.camera.right = 95;
  sun.shadow.camera.top = 95;
  sun.shadow.camera.bottom = -95;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 520;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 6;
  scene.add(sun);
  scene.add(sun.target);

  // Preenchimento suave vindo do lado oposto, como a luz de um ceu amplo.
  const fill = new THREE.DirectionalLight(0xdfeaf0, 0.5);
  fill.position.set(60, 90, -80);
  scene.add(fill);

  function update(focus) {
    sun.position.set(
      focus.x + sunDirection.x * 220,
      sunDirection.y * 220,
      focus.z + sunDirection.z * 220
    );
    sun.target.position.copy(focus);
  }

  return { update, sun, hemi, fill };
}
