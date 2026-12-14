import * as THREE from 'three';
import { THEME } from './theme.js';

export function createLighting(scene, sunDirection) {
  const fog = new THREE.FogExp2(THEME.HORIZON, 0.00055);
  scene.fog = fog;

  const hemiLight = new THREE.HemisphereLight(0x8FAFD9, 0x6F6255, 0.65);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(THEME.SUN_LIGHT, 2.2);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);

  const shadowCamera = sunLight.shadow.camera;
  shadowCamera.left = -160;
  shadowCamera.right = 160;
  shadowCamera.top = 160;
  shadowCamera.bottom = -160;
  shadowCamera.near = 10;
  shadowCamera.far = 900;
  shadowCamera.updateProjectionMatrix();

  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.03;

  scene.add(sunLight);
  scene.add(sunLight.target);

  const texel = 320 / 2048;

  function update(focusPos) {
    const fx = Math.round(focusPos.x / texel) * texel;
    const fz = Math.round(focusPos.z / texel) * texel;
    sunLight.target.position.set(fx, 0, fz);
    sunLight.position.set(
      fx + sunDirection.x * 350,
      sunDirection.y * 350,
      fz + sunDirection.z * 350
    );
    sunLight.target.updateMatrixWorld();
  }

  update(new THREE.Vector3(0, 0, 0));

  return { sunLight, hemiLight, fog, update };
}
