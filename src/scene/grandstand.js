import * as THREE from 'three';
import { THEME } from '../render/theme.js';
import { mat, makeConcreteTexture } from './util.js';

/**
 * Arquibancada em ferradura (elipse) ao redor do lado sul + laterais,
 * aberta para o norte (onde fica o ginasio). Degraus instanciados.
 */
export function createGrandstand(scene) {
  const group = new THREE.Group();
  const A = 25.5;   // raio interno no eixo X
  const B = 38.5;   // raio interno no eixo Z
  const ROWS = 13;
  const RISE = 0.38;
  const RUN = 1.15;
  const SEGMENTS = 260;
  // Arco quase completo: sul + laterais + retorno no norte, deixando apenas
  // a abertura central onde ficam o predio e o mezanino.
  const T_MIN = -42 * Math.PI / 180;
  const T_MAX = 222 * Math.PI / 180;

  const standTex = makeConcreteTexture({
    base: '#c4bca8', dark: '#a49c88', light: '#d5cdba',
    joints: 0, seed: 33, repeat: [3, 3]
  });
  const materials = [
    mat(THEME.STAND, {
      roughness: 0.96, map: standTex, bumpMap: standTex, bumpScale: 0.02
    }),
    mat(THEME.STAND_ALT, {
      roughness: 0.96, map: standTex, bumpMap: standTex, bumpScale: 0.02
    })
  ];

  const dummy = new THREE.Object3D();

  for (let r = 0; r < ROWS; r++) {
    const a = A + r * RUN;
    const b = B + r * RUN;
    const y = 0.25 + r * RISE;

    const geo = new THREE.BoxGeometry(0.9, RISE, RUN + 0.12);
    const inst = new THREE.InstancedMesh(geo, materials[r % 2], SEGMENTS);
    inst.castShadow = true;
    inst.receiveShadow = true;

    for (let s = 0; s < SEGMENTS; s++) {
      const theta = T_MIN + (T_MAX - T_MIN) * (s / (SEGMENTS - 1));
      const x = a * Math.cos(theta);
      const z = b * Math.sin(theta);
      // tangente da elipse
      const tx = -a * Math.sin(theta);
      const tz = b * Math.cos(theta);
      const rotY = Math.atan2(-tz, tx);

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(s, dummy.matrix);
    }
    group.add(inst);
  }

  // Parede/parapeito de fundo: fecha o contorno externo do estadio
  const wallA = A + ROWS * RUN + 0.4;
  const wallB = B + ROWS * RUN + 0.4;
  const wallY = 0.25 + (ROWS - 1) * RISE + 0.85;
  const wallGeo = new THREE.BoxGeometry(0.95, 1.7, 0.45);
  const wall = new THREE.InstancedMesh(wallGeo, materials[1], SEGMENTS);
  wall.castShadow = true;
  wall.receiveShadow = true;

  for (let s = 0; s < SEGMENTS; s++) {
    const theta = T_MIN + (T_MAX - T_MIN) * (s / (SEGMENTS - 1));
    const x = wallA * Math.cos(theta);
    const z = wallB * Math.sin(theta);
    const tx = -wallA * Math.sin(theta);
    const tz = wallB * Math.cos(theta);
    dummy.position.set(x, wallY, z);
    dummy.rotation.set(0, Math.atan2(-tz, tx), 0);
    dummy.updateMatrix();
    wall.setMatrixAt(s, dummy.matrix);
  }
  group.add(wall);

  scene.add(group);
  return { group };
}
