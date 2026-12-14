import * as THREE from 'three';
import { THEME } from './theme.js';

const vertexShader = /* glsl */ `
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunHalo;
  uniform vec3 uSunDir;

  varying vec3 vLocalPos;

  void main() {
    vec3 dir = normalize(vLocalPos);
    float h = dir.y;

    // Gradiente vertical fixo no espaço local da cúpula.
    vec3 color = uHorizon;
    float midMix = smoothstep(0.0, 0.18, h);
    color = mix(color, uMid, midMix);
    float zenithMix = smoothstep(0.18, 0.6, h);
    color = mix(color, uZenith, zenithMix);

    // Halo quente ao redor do sol e disco solar nítido.
    float sunDot = dot(dir, uSunDir);
    float halo = pow(max(sunDot, 0.0), 12.0);
    color += uSunHalo * halo * 0.55;

    float disk = smoothstep(0.9991, 0.9996, sunDot);
    color = mix(color, uSunHalo * 1.5, disk);

    gl_FragColor = vec4(color, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSky(scene) {
  const sunDirection = new THREE.Vector3(-0.72, 0.28, -0.63).normalize();

  const geometry = new THREE.SphereGeometry(3200, 32, 20);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color(THEME.SKY_ZENITH) },
      uMid: { value: new THREE.Color(THEME.SKY_MID) },
      uHorizon: { value: new THREE.Color(THEME.HORIZON) },
      uSunHalo: { value: new THREE.Color(THEME.SUN_HALO) },
      uSunDir: { value: sunDirection.clone() }
    },
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  scene.add(mesh);

  function update(camera) {
    mesh.position.copy(camera.position);
  }

  return { mesh, sunDirection, update };
}
