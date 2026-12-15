import * as THREE from 'three';
import { POOL, LANES } from '../config.js';
import { THEME } from '../render/theme.js';
import { addBox, mat } from './util.js';

/**
 * Constroi o tanque (piso + paredes + borda) e a superficie d'agua.
 * Retorna { group, water, update(t) }.
 */
export function createPool(scene) {
  const group = new THREE.Group();
  const hw = POOL.width / 2;
  const hl = POOL.length / 2;
  const d = POOL.depth;
  const t = POOL.wallThickness;

  const tileMat = mat(THEME.TILE, { roughness: 0.55 });
  const deepTileMat = mat(THEME.TILE_DARK, { roughness: 0.7 });
  const copingMat = mat(THEME.COPING, { roughness: 0.9 });
  const lineMat = new THREE.MeshBasicMaterial({ color: THEME.LANE_LINE });

  // Piso
  addBox(group, [POOL.width + t * 2, 0.25, POOL.length + t * 2], [0, -d - 0.125, 0], deepTileMat);

  // Paredes internas
  addBox(group, [t, d, POOL.length + t * 2], [-(hw + t / 2), -d / 2, 0], tileMat);
  addBox(group, [t, d, POOL.length + t * 2], [hw + t / 2, -d / 2, 0], tileMat);
  addBox(group, [POOL.width, d, t], [0, -d / 2, -(hl + t / 2)], tileMat);
  addBox(group, [POOL.width, d, t], [0, -d / 2, hl + t / 2], tileMat);

  // Borda / coping
  const cw = POOL.coping;
  addBox(group, [cw, 0.1, POOL.length + t * 2 + cw * 2], [-(hw + t + cw / 2), 0.02, 0], copingMat);
  addBox(group, [cw, 0.1, POOL.length + t * 2 + cw * 2], [hw + t + cw / 2, 0.02, 0], copingMat);
  addBox(group, [POOL.width + t * 2, 0.1, cw], [0, 0.02, -(hl + t + cw / 2)], copingMat);
  addBox(group, [POOL.width + t * 2, 0.1, cw], [0, 0.02, hl + t + cw / 2], copingMat);

  // Guias de raia no piso (apenas na metade com raias)
  for (let j = 0; j <= LANES.count; j++) {
    const z = LANES.regionStartZ + LANES.width * j;
    addBox(group, [POOL.width - 0.2, 0.02, 0.08], [0, -d + 0.03, z], lineMat);
  }
  // Marcas transversais (T) no piso de cada raia
  for (let j = 0; j < LANES.count; j++) {
    const z = LANES.regionStartZ + LANES.width * (j + 0.5);
    addBox(group, [1.2, 0.02, 0.08], [0, -d + 0.03, z], lineMat);
  }

  scene.add(group);

  // Superficie d'agua (shader leve, sem dependencia de envMap)
  const waterUniforms = {
    uTime: { value: 0 },
    uShallow: { value: new THREE.Color(THEME.WATER_SHALLOW) },
    uDeep: { value: new THREE.Color(THEME.WATER_DEEP) },
    uSunDir: { value: new THREE.Vector3(-0.65, 0.55, 0.52).normalize() },
    uCamPos: { value: new THREE.Vector3() }
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uSunDir;
      uniform vec3 uCamPos;
      varying vec3 vWorldPos;
      void main() {
        vec3 V = normalize(uCamPos - vWorldPos);
        float r1 = sin(vWorldPos.x * 1.5 + uTime * 1.3) * 0.5 + 0.5;
        float r2 = sin(vWorldPos.z * 1.9 - uTime * 1.0 + vWorldPos.x * 0.4) * 0.5 + 0.5;
        float ripple = r1 * 0.5 + r2 * 0.5;
        vec3 col = mix(uDeep, uShallow, 0.42 + ripple * 0.34);
        float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
        col = mix(col, vec3(0.72, 0.92, 0.96), fres * 0.5);
        vec3 N = normalize(vec3(0.18 * sin(vWorldPos.x * 2.2 + uTime), 1.0,
                                0.18 * cos(vWorldPos.z * 2.0 + uTime)));
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 90.0);
        col += vec3(1.0, 0.96, 0.82) * spec * 0.9;
        gl_FragColor = vec4(col, 0.97);
      }
    `
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(POOL.width, POOL.length), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, POOL.waterLevel, 0);
  scene.add(water);

  return {
    group,
    water,
    uniforms: waterUniforms,
    update(t, camera) {
      waterUniforms.uTime.value = t;
      if (camera) waterUniforms.uCamPos.value.copy(camera.position);
    }
  };
}
