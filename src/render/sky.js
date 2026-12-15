import * as THREE from 'three';
import { THEME } from './theme.js';

/**
 * Ceu procedural com aparencia de dia nublado: gradiente leitoso, nuvens
 * amplas e halo de sol bastante difuso.
 */
export function createSky(scene) {
  const sunDirection = new THREE.Vector3(-0.65, 0.55, 0.52).normalize();
  const geometry = new THREE.SphereGeometry(3200, 40, 24);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(THEME.SKY_ZENITH) },
      uMid: { value: new THREE.Color(THEME.SKY_MID) },
      uHorizon: { value: new THREE.Color(THEME.HORIZON) },
      uSunDir: { value: sunDirection.clone() },
      uTime: { value: 0 }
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
      uniform float uTime;
      varying vec3 vWorldPosition;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.55;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.03 + vec2(11.7, 5.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldPosition);
        vec3 color = mix(uHorizon, uMid, smoothstep(-0.02, 0.32, dir.y));
        color = mix(color, uTop, smoothstep(0.28, 0.92, dir.y));

        // Nuvens largas e de baixo contraste (nublado).
        vec2 uv = dir.xz / max(dir.y + 0.18, 0.08);
        float clouds = fbm(uv * 1.35 + vec2(uTime * 0.003, uTime * 0.0015));
        clouds = smoothstep(0.42, 0.78, clouds);
        float cloudMask = clouds * smoothstep(0.02, 0.25, dir.y);
        vec3 cloudColor = mix(vec3(0.86, 0.89, 0.91), vec3(0.97, 0.98, 0.99), clouds);
        color = mix(color, cloudColor, cloudMask * 0.72);

        // Halo de sol difuso, sem disco duro.
        float halo = pow(max(dot(dir, uSunDir), 0.0), 8.0);
        color += vec3(0.10, 0.085, 0.06) * halo * 0.5;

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
    update(camera, t = 0) {
      mesh.position.copy(camera.position);
      material.uniforms.uTime.value = t;
    }
  };
}
