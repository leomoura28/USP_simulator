import * as THREE from 'three';
import { THEME } from './theme.js';

export function createSky(scene) {
  const sunDirection = new THREE.Vector3(-0.65, 0.55, 0.52).normalize();
  const geometry = new THREE.SphereGeometry(3200, 32, 20);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(THEME.SKY_ZENITH) },
      uMid: { value: new THREE.Color(THEME.SKY_MID) },
      uHorizon: { value: new THREE.Color(THEME.HORIZON) },
      uSunDir: { value: sunDirection.clone() }
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vWorldPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      varying vec3 vWorldPosition;
      void main() {
        vec3 dir = normalize(vWorldPosition);
        float h = smoothstep(-0.08, 0.5, dir.y);
        vec3 color = mix(uHorizon, uMid, smoothstep(0.0, 0.35, dir.y));
        color = mix(color, uTop, smoothstep(0.25, 0.9, dir.y));
        float halo = pow(max(dot(dir, uSunDir), 0.0), 24.0);
        color += vec3(1.0, 0.85, 0.6) * halo * 0.7;
        gl_FragColor = vec4(color, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);

  return {
    sunDirection,
    update(camera) {
      mesh.position.copy(camera.position);
    }
  };
}
