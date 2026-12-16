import * as THREE from 'three';
import { POOL, LANES } from '../config.js';
import { THEME } from '../render/theme.js';
import { addBox, mat, makeTileTexture, makeLaneNumberTexture } from './util.js';

const hl = POOL.length / 2;
const hw = POOL.width / 2;

/**
 * Constroi o tanque (piso + paredes + borda) e a superficie d'agua.
 * Retorna { group, water, update(t) }.
 */
export function createPool(scene) {
  const group = new THREE.Group();
  const d = POOL.depth;
  const t = POOL.wallThickness;

  const tileMap = makeTileTexture({ base: '#d8ecec', grout: '#b6ced1', repeat: [5, 10] });
  const deepMap = makeTileTexture({ base: '#5ac9d3', grout: '#44a9b4', repeat: [6, 12], seed: 9 });
  const tileMat = mat(THEME.TILE, { roughness: 0.5, map: tileMap, bumpMap: tileMap, bumpScale: 0.01 });
  const deepTileMat = mat(0xffffff, { roughness: 0.6, map: deepMap, bumpMap: deepMap, bumpScale: 0.012 });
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

  // Pinturas do piso como na piscina real de 50 m: linhas solidas no eixo
  // longitudinal (Z) e guias tracejadas no eixo transversal (X), onde o
  // projeto mantem as raias de 25 m.
  const laneLineW = 0.25;
  const lineInset = 2; // distancia da cabeceira ate a marca em T
  const lineHalf = hl - lineInset;
  const laneX = (lane) => -hw + LANES.width * (lane + 0.5);
  const laneZ = (lane) => LANES.regionStartZ + LANES.width * (lane + 0.5);

  for (let i = 0; i < LANES.count; i++) {
    const x = laneX(i);
    addBox(group, [laneLineW, 0.02, lineHalf * 2], [x, -d + 0.03, 0], lineMat);

    // Marcas em T a 2 m de cada cabeceira.
    for (const z of [-lineHalf, lineHalf]) {
      addBox(group, [0.7, 0.02, laneLineW], [x, -d + 0.03, z], lineMat);
    }

    // Numeros de raia pintados no fundo junto as cabeceiras dos 50 m.
    const numMat = new THREE.MeshBasicMaterial({
      map: makeLaneNumberTexture(String(i + 1)),
      transparent: true,
      depthWrite: false
    });
    for (const [z, rotZ] of [
      [-(lineHalf + 0.9), 0],
      [lineHalf + 0.9, Math.PI]
    ]) {
      const num = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), numMat);
      num.rotation.x = -Math.PI / 2;
      num.rotation.z = rotZ;
      num.position.set(x, -d + 0.035, z);
      group.add(num);
    }
  }

  // Guias tracejadas no eixo X, nas posicoes das raias de 25 m do projeto.
  const dashLen = 1.5;
  const dashGap = 1.0;
  const dashCount = Math.floor((POOL.width - 1) / (dashLen + dashGap)); // 9
  const dashSpan = dashCount * dashLen + (dashCount - 1) * dashGap;
  for (let i = 0; i < LANES.count; i++) {
    const z = laneZ(i);
    for (let k = 0; k < dashCount; k++) {
      const x = -dashSpan / 2 + dashLen / 2 + k * (dashLen + dashGap);
      addBox(group, [dashLen, 0.02, laneLineW], [x, -d + 0.03, z], lineMat);
    }
  }

  // Marcas nas paredes: as linhas de raia sobem pelas cabeceiras ate a linha
  // d'agua. Ficam 1,5 cm para dentro do tanque para nao brigarem com o azulejo.
  const wallMarkH = d - 0.28;
  for (let i = 0; i < LANES.count; i++) {
    const x = laneX(i);
    for (const sz of [-1, 1]) {
      addBox(
        group,
        [laneLineW, wallMarkH, 0.03],
        [x, -d + wallMarkH / 2, sz * (hl - 0.015)],
        lineMat
      );
    }
  }

  scene.add(group);

  // Superficie d'agua: ondas com variacao e espuma sutil de crista.
  const waterUniforms = {
    uTime: { value: 0 },
    uShallow: { value: new THREE.Color(THEME.WATER_SHALLOW) },
    uDeep: { value: new THREE.Color(THEME.WATER_DEEP) },
    uSunDir: { value: new THREE.Vector3(-0.65, 0.55, 0.52).normalize() },
    uCamPos: { value: new THREE.Vector3() },
    uWaterBlur: { value: 0 }
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;

      float wave(vec2 p, float t) {
        return sin(p.x * 1.7 + t * 1.05 + sin(p.y * 0.35)) * 0.020
             + sin(p.y * 2.25 - t * 1.35 + cos(p.x * 0.55)) * 0.014
             + sin((p.x + p.y) * 3.65 + t * 1.8) * 0.007;
      }

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += wave(wp.xz, uTime);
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
      uniform float uWaterBlur;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float wave(vec2 p, float t) {
        return sin(p.x * 1.7 + t * 1.05 + sin(p.y * 0.35)) * 0.020
             + sin(p.y * 2.25 - t * 1.35 + cos(p.x * 0.55)) * 0.014
             + sin((p.x + p.y) * 3.65 + t * 1.8) * 0.007;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        vec3 V = normalize(uCamPos - vWorldPos);
        // 0 = agua nítida, 1 = agua bastante suavizada (aprox. blur de câmera).
        float blur = clamp(uWaterBlur / 10.0, 0.0, 1.0);
        // Atenua as frequências altas das ondas para simular desfoque real.
        float detail = 1.0 - blur * 0.85;

        float r1 = sin(p.x * 1.9 + uTime * 1.25 + sin(p.y * 0.6)) * 0.5 + 0.5;
        float r2 = sin(p.y * 2.4 - uTime * 1.05 + p.x * 0.42) * 0.5 + 0.5;
        float r3 = sin((p.x + p.y) * 4.2 + uTime * 1.9) * 0.5 + 0.5;
        float sharpRipple = r1 * 0.42 + r2 * 0.38 + r3 * 0.20;
        float ripple = mix(sharpRipple, 0.5, blur * 0.7);
        vec3 col = mix(uDeep, uShallow, 0.64 + ripple * 0.16 * detail);

        // Reflexo do ceu nublado + fresnel.
        float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
        col = mix(col, vec3(0.72, 0.92, 0.93), fres * 0.30);

        // Normal analitica (ondas + ripples finos), com detalhe reduzido pelo blur.
        float e = 0.08;
        float h0 = wave(p, uTime);
        float hx = wave(p + vec2(e, 0.0), uTime);
        float hz = wave(p + vec2(0.0, e), uTime);
        vec3 N = normalize(vec3((h0 - hx) / e, 1.0, (h0 - hz) / e));
        N.x += sin(p.x * 6.1 + p.y * 2.3 + uTime * 2.4) * 0.08 * detail;
        N.z += cos(p.y * 5.7 - p.x * 1.6 - uTime * 2.0) * 0.08 * detail;
        N = normalize(mix(N, vec3(0.0, 1.0, 0.0), blur * 0.75));

        // Com blur, o brilho especular fica mais largo e fraco (menos "sharp").
        vec3 H = normalize(uSunDir + V);
        float shininess = mix(42.0, 5.0, blur);
        float spec = pow(max(dot(N, H), 0.0), shininess);
        col += vec3(1.0, 0.98, 0.92) * spec * mix(0.55, 0.18, blur);

        // Espuma sutil nas cristas, com variacao de ruido.
        float foamNoise = noise(p * 2.7 + uTime * 0.12) * 0.6
                        + noise(p * 5.9 - uTime * 0.09) * 0.4;
        float foam = smoothstep(0.74, 0.96, ripple * 0.55 + foamNoise * 0.45 * detail);
        foam *= smoothstep(0.0, 0.5, fres + 0.25);
        col = mix(col, vec3(0.93, 0.98, 0.98), foam * mix(0.22, 0.08, blur));

        // Suavizacao final: aproxima a cor de uma media de agua/ceu, apagando
        // micro-contraste de ondas quando o desfoque da agua esta alto.
        vec3 softCol = mix(uDeep, uShallow, 0.68);
        softCol = mix(softCol, vec3(0.72, 0.92, 0.93), 0.18);
        col = mix(col, softCol, blur * 0.45);

        // Agua translucida: o fundo e as marcas do tanque aparecem com
        // clareza quando vistos de cima, e o reflexo do ceu assume a
        // distancia (fresnel).
        float alpha = mix(0.52, 0.70, fres);
        alpha = mix(alpha, 0.72, blur * 0.35);
        alpha = mix(alpha, 0.90, foam * 0.7);

        gl_FragColor = vec4(col, alpha);
      }
    `
  });
  const waterGeo = new THREE.PlaneGeometry(POOL.width, POOL.length, 120, 240);
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, POOL.waterLevel, 0);
  water.renderOrder = 1;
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
