import * as THREE from 'three';
import { CAMERAS } from '../config.js';

const DEG = Math.PI / 180;

/**
 * Controlador de cameras. Modo 0 = guarita (dataset), modo 1 = panoramica.
 * Aplica micro-jitter configuravel de pan/tilt para domain randomization.
 */
export function createCameraController(camera, onChange) {
  const modes = [CAMERAS.guarita, CAMERAS.overview, CAMERAS.closeup];
  const target = new THREE.Vector3();
  let index = 0;

  function apply(i, { jitter = false } = {}) {
    index = ((i % modes.length) + modes.length) % modes.length;
    const mode = modes[index];

    camera.fov = mode.fov;
    camera.updateProjectionMatrix();
    camera.position.set(mode.position[0], mode.position[1], mode.position[2]);
    target.set(mode.target[0], mode.target[1], mode.target[2]);

    if (jitter && mode.jitterPanDeg) {
      // deslocamento angular pequeno no alvo (pan) e na altura (tilt)
      const dir = target.clone().sub(camera.position);
      const dist = dir.length();
      const yaw = (Math.random() * 2 - 1) * mode.jitterPanDeg * DEG;
      const pitch = (Math.random() * 2 - 1) * mode.jitterTiltDeg * DEG;

      // rotaciona o deslocamento em torno de Y (pan) e ajusta altura (tilt)
      const dirXZ = new THREE.Vector3(dir.x, 0, dir.z);
      dirXZ.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      dir.x = dirXZ.x;
      dir.z = dirXZ.z;
      target.copy(camera.position).add(dir);
      target.y += Math.tan(pitch) * dist;
    }

    camera.lookAt(target);
    onChange?.(mode.name, index, mode);
  }

  apply(0);
  return {
    apply,
    next() { apply(index + 1); },
    modes,
    get index() { return index; }
  };
}
