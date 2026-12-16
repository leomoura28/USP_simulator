import * as THREE from 'three';
import { THEME } from './render/theme.js';
import { createSky } from './render/sky.js';
import { createLighting } from './render/lighting.js';
import { buildScene } from './scene/index.js';
import { createCameraController } from './scene/cameras.js';
import { createBBoxOverlay } from './debug/bboxOverlay.js';
import { buildAnnotations } from './dataset/yoloExporter.js';
import { exportCurrentFrame } from './dataset/batchRunner.js';
import { createRandomizer } from './dataset/randomizer.js';
import { DATASET, CAMERA_QUALITY } from './config.js';

const canvas = document.getElementById('app-canvas');
const label = document.getElementById('camera-label');

// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true, // necessario para exportar PNG
  powerPreference: 'high-performance'
});
const basePixelRatio = Math.min(window.devicePixelRatio, 2);
renderer.setPixelRatio(basePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// ---------------------------------------------------------------------------
// Cena
// ---------------------------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color(THEME.HORIZON);
scene.fog = new THREE.Fog(THEME.HORIZON, 140, 340);

const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 4000);

const sky = createSky(scene);
const lighting = createLighting(scene, sky.sunDirection);
const world = buildScene(scene);

const lightingFocus = new THREE.Vector3(0, 0, -8);
lighting.update(lightingFocus);

// ---------------------------------------------------------------------------
// Cameras + overlay + randomizer
// ---------------------------------------------------------------------------
const overlay = createBBoxOverlay();

const cameraController = createCameraController(camera, (name, index) => {
  label.textContent = `${name}  ·  [1] guarita  [2] panoramica  [3] close  [B] boxes  [R] randomizar  [P] exportar`;
});

// ---------------------------------------------------------------------------
// Simulacao de camera de baixa qualidade (pos-processamento):
// baixa resolucao interna com upscale suave, ruido de sensor, compressao em
// blocos, aberracao cromatica, leve perda de foco e vinheta.
// ---------------------------------------------------------------------------
// Renderiza a cena num render target de baixa resolucao (em espaco linear)
// e depois um quad fullscreen aplica a degradacao + ACES + sRGB, reproduzindo
// exatamente o pipeline de cor do render direto original.
const lowResTarget = new THREE.WebGLRenderTarget(1, 1, {
  type: THREE.HalfFloatType,
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter
});

const postUniforms = {
  tDiffuse: { value: lowResTarget.texture },
  toneMappingExposure: { value: renderer.toneMappingExposure },
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uNoise: { value: 0 },
  uBlock: { value: 1 },
  uBlockMix: { value: 0 },
  uLevels: { value: 64 },
  uAberration: { value: 0 },
  uVignette: { value: 0 },
  uSoftness: { value: 0 }
};

const postMaterial = new THREE.ShaderMaterial({
  uniforms: postUniforms,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    #include <tonemapping_pars_fragment>
    #include <colorspace_pars_fragment>

    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uNoise;
    uniform float uBlock;
    uniform float uBlockMix;
    uniform float uLevels;
    uniform float uAberration;
    uniform float uVignette;
    uniform float uSoftness;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      vec2 centered = uv - 0.5;
      float r2 = dot(centered, centered);

      // Aberracao cromatica radial: canais R e B deslocados para fora.
      vec2 ca = centered * uAberration * (0.4 + r2 * 2.5);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + ca).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - ca).b;

      // Perda de foco da lente: mistura leve com 4 vizinhos diagonais.
      if (uSoftness > 0.001) {
        vec2 px = (uSoftness / uResolution) * 2.0;
        vec3 blur = texture2D(tDiffuse, uv + vec2(px.x, px.y)).rgb
                  + texture2D(tDiffuse, uv + vec2(-px.x, px.y)).rgb
                  + texture2D(tDiffuse, uv + vec2(px.x, -px.y)).rgb
                  + texture2D(tDiffuse, uv + vec2(-px.x, -px.y)).rgb;
        col = mix(col, blur * 0.25, 0.55);
      }

      // Compressao com blocos: aproxima a cor da celula pela media do bloco.
      if (uBlockMix > 0.001) {
        vec2 blockPx = floor(gl_FragCoord.xy / uBlock) * uBlock;
        vec3 blockCol = (
          texture2D(tDiffuse, (blockPx + vec2(0.25) * uBlock) / uResolution).rgb +
          texture2D(tDiffuse, (blockPx + vec2(0.75, 0.25) * uBlock) / uResolution).rgb +
          texture2D(tDiffuse, (blockPx + vec2(0.25, 0.75) * uBlock) / uResolution).rgb +
          texture2D(tDiffuse, (blockPx + vec2(0.75) * uBlock) / uResolution).rgb
        ) * 0.25;
        float inside = 0.5 - abs(fract(gl_FragCoord.xy / uBlock) - 0.5);
        float edge = 1.0 - smoothstep(0.0, 0.18, min(inside.x, inside.y) / max(uBlock, 1.0));
        col = mix(col, blockCol, uBlockMix * (0.35 + 0.65 * edge));
      }

      // Tone mapping + conversao para sRGB iguais ao render direto do three.
      col = ACESFilmicToneMapping(col);
      col = sRGBTransferOETF(vec4(col, 1.0)).rgb;

      // Quantizacao de cor em sRGB (baixo bitrate / poucos niveis).
      col = floor(col * uLevels + 0.5) / uLevels;

      // Ruido de sensor temporal (grao + um pouco de ruido cromatico).
      if (uNoise > 0.001) {
        vec2 px = floor(gl_FragCoord.xy);
        float g1 = hash(px + vec2(uTime * 37.0, uTime * 17.0)) - 0.5;
        float g2 = hash(px.yx + vec2(uTime * 11.3, uTime * 23.7)) - 0.5;
        col += vec3(g1, mix(g1, g2, 0.4), g2) * uNoise;
      }

      // Vinheta de lente barata.
      col *= 1.0 - uVignette * smoothstep(0.12, 0.85, r2 * 1.6);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `
});

const postScene = new THREE.Scene();
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial));

const qualityInput = document.getElementById('camera-quality');
const qualityValue = document.getElementById('quality-value');

function applyCameraQuality(quality) {
  const q = Math.min(
    CAMERA_QUALITY.max,
    Math.max(CAMERA_QUALITY.min, Math.round(quality))
  );
  const t = (q - CAMERA_QUALITY.min) / (CAMERA_QUALITY.max - CAMERA_QUALITY.min);
  const d = 1 - t;

  // Resolucao interna: 25% da tela na pior qualidade, 100% na melhor.
  const resFactor = 0.25 + 0.75 * t;
  const pixelRatio = basePixelRatio * resFactor;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const bufferW = Math.max(1, Math.floor(window.innerWidth * pixelRatio));
  const bufferH = Math.max(1, Math.floor(window.innerHeight * pixelRatio));
  lowResTarget.setSize(bufferW, bufferH);

  const u = postUniforms;
  u.uResolution.value.set(bufferW, bufferH);
  u.uNoise.value = d * 0.16;
  u.uBlock.value = Math.max(1, Math.round(1 + d * 5));
  u.uBlockMix.value = d * 0.65;
  u.uLevels.value = 14 + t * 50;
  u.uAberration.value = d * 0.018;
  u.uVignette.value = 0.06 + d * 0.42;
  u.uSoftness.value = 0.15 + d * 1.6;

  qualityValue.textContent = `${q}/${CAMERA_QUALITY.max}`;
}

function renderWithQuality(time = 0) {
  renderer.setRenderTarget(lowResTarget);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  postUniforms.uTime.value = time;
  renderer.render(postScene, postCamera);
}

qualityInput.min = String(CAMERA_QUALITY.min);
qualityInput.max = String(CAMERA_QUALITY.max);
qualityInput.value = String(CAMERA_QUALITY.default);
qualityInput.addEventListener('input', () => {
  applyCameraQuality(parseInt(qualityInput.value, 10));
});

applyCameraQuality(CAMERA_QUALITY.default);

const randomizer = createRandomizer({
  agents: world.agents,
  lighting,
  sun: lighting.sun
});

// ---------------------------------------------------------------------------
// Entrada
// ---------------------------------------------------------------------------
window.addEventListener('keydown', (event) => {
  switch (event.key) {
    case '1':
      cameraController.apply(0);
      break;
    case '2':
      cameraController.apply(1);
      break;
    case '3':
      cameraController.apply(2);
      break;
    case 'b':
    case 'B':
      overlay.toggle();
      break;
    case 'r':
    case 'R':
      randomizer.randomize();
      cameraController.apply(cameraController.index, { jitter: true });
      break;
    case 'p':
    case 'P':
      exportCurrentFrame({
        renderer,
        scene,
        camera,
        agents: world.agents,
        prefix: `frame-${Date.now()}`,
        render: () => renderWithQuality(clock.getElapsedTime())
      });
      break;
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  applyCameraQuality(parseInt(qualityInput.value, 10));
  overlay.resize();
});

// Exposto para inspecao/automacao de testes no console.
window.__usp = {
  scene, camera, renderer, world, cameraController, randomizer, overlay,
  setCameraQuality: applyCameraQuality,
  buildAnnotations: () => buildAnnotations(world.agents, camera, DATASET.imageWidth, DATASET.imageHeight)
};

// ---------------------------------------------------------------------------
// Loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
const loader = document.getElementById('loader');
let firstFrame = true;

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  sky.update(camera, t);
  world.pool.update(t, camera);
  world.agents.update(t);

  renderWithQuality(t);

  if (firstFrame) {
    firstFrame = false;
    if (loader) {
      loader.classList.add('hidden');
      setTimeout(() => loader.remove(), 700);
    }
  }

  if (overlay.visible) {
    const annotations = buildAnnotations(
      world.agents,
      camera,
      window.innerWidth,
      window.innerHeight
    );
    overlay.draw(annotations, window.innerWidth, window.innerHeight);
  }
}

animate();
