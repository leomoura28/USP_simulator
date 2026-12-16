import * as THREE from 'three';
import { POOL, LANES, START_BLOCKS } from '../config.js';
import { addBox, addFacingLabel, mat } from './util.js';

const hw = POOL.width / 2;
const hl = POOL.length / 2;
const lanePalette = [0x2c74a5, 0x438760, 0xdec44b];

// Borda externa do coping na cabeceira norte (fim do deck do tanque).
const deckEdgeZ = -(hl + POOL.wallThickness + POOL.coping);
const plinthZ = deckEdgeZ - START_BLOCKS.plinthDepth / 2;
const blockZ = deckEdgeZ - START_BLOCKS.bodyDepth / 2 + 0.01;

/** Corda de raia com 25 m no eixo X e flutuadores coloridos. */
function createRope(z, ropeIndex) {
  const group = new THREE.Group();

  // Corda central
  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, LANES.length, 6),
    new THREE.MeshStandardMaterial({ color: 0x0d2f52, roughness: 0.6 })
  );
  rope.rotation.z = Math.PI / 2;
  rope.position.set(0, POOL.waterLevel + 0.06, z);
  group.add(rope);

  // Flutuadores coloridos (InstancedMesh)
  const spacing = 0.42;
  const n = Math.floor(LANES.length / spacing);
  const geo = new THREE.CylinderGeometry(0.055, 0.055, 0.16, 8);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
  const inst = new THREE.InstancedMesh(geo, material, n);
  inst.castShadow = false;
  inst.receiveShadow = false;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let k = 0; k < n; k++) {
    const x = -LANES.length / 2 + spacing * (k + 0.5);
    dummy.position.set(x, POOL.waterLevel + 0.06, z);
    dummy.rotation.set(0, 0, Math.PI / 2);
    dummy.updateMatrix();
    inst.setMatrixAt(k, dummy.matrix);

    const edge = Math.min(x + LANES.length / 2, LANES.length / 2 - x) < 3.2;
    if (edge) color.setHex(k % 2 === 0 ? 0xd94b3f : 0xf3f1e8);
    else color.setHex(k % 2 === 0 ? lanePalette[ropeIndex % lanePalette.length] : 0xf3f1e8);
    inst.setColorAt(k, color);
  }
  inst.instanceColor.needsUpdate = true;
  group.add(inst);

  return group;
}

/** Bloco de partida na cabeceira norte, virado para o eixo dos 50 m. */
function createBlock(i, x) {
  const group = new THREE.Group();
  const baseY = START_BLOCKS.plinthHeight;
  const body = mat(0x2b4a63, { roughness: 0.55 });
  const top = mat(0xf0f0ea, { roughness: 0.5 });

  addBox(
    group,
    [START_BLOCKS.bodyWidth, START_BLOCKS.bodyHeight, START_BLOCKS.bodyDepth],
    [x, baseY + START_BLOCKS.bodyHeight / 2, blockZ],
    body
  );
  // Topo inclinado (bloco de partida), caindo para o lado do tanque (+Z).
  const wedge = addBox(
    group,
    [START_BLOCKS.bodyWidth, 0.12, START_BLOCKS.bodyDepth],
    [x, baseY + START_BLOCKS.bodyHeight + 0.06, blockZ],
    top
  );
  wedge.rotation.x = -0.18;

  // Numero voltado para o tanque, no lado de dentro do bloco.
  addFacingLabel(
    group,
    String(i + 1),
    [x, baseY + 0.3, blockZ + START_BLOCKS.bodyDepth / 2 + 0.005],
    [0.42, 0.3],
    0
  );
  return group;
}

/** Bandeiras de costas: cabos a 5 m de cada cabeceira das raias. */
function createBackstrokeFlags() {
  const group = new THREE.Group();
  const flagGeo = new THREE.PlaneGeometry(0.28, 0.22);
  const red = new THREE.MeshBasicMaterial({ color: 0xd6412f, side: THREE.DoubleSide });
  const white = new THREE.MeshBasicMaterial({ color: 0xf4f4ee, side: THREE.DoubleSide });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
  const zStart = LANES.regionStartZ + 0.1;
  const zEnd = LANES.regionStartZ + LANES.width * LANES.count - 0.1;

  for (const x of [-(LANES.length / 2 - 5), LANES.length / 2 - 5]) {
    const cable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, zEnd - zStart, 4),
      cableMat
    );
    cable.rotation.x = Math.PI / 2;
    cable.position.set(x, 1.85, (zStart + zEnd) / 2);
    group.add(cable);

    let k = 0;
    for (let z = zStart; z <= zEnd; z += 1.6) {
      const flag = new THREE.Mesh(flagGeo, k % 2 === 0 ? red : white);
      flag.position.set(x, 1.72, z);
      flag.rotation.y = Math.PI / 2;
      group.add(flag);
      k++;
    }
  }
  return group;
}

/** 10 raias de 25 m na metade norte + cordas, blocos e bandeiras. */
export function createLanes(scene) {
  const group = new THREE.Group();

  // Cordas nos limites das raias (11 cordas para 10 raias)
  for (let j = 0; j <= LANES.count; j++) {
    const z = LANES.regionStartZ + LANES.width * j;
    group.add(createRope(z, j));
  }

  // Plinto de concreto de 30 cm na cabeceira norte, como nas fotos reais.
  addBox(
    group,
    [START_BLOCKS.plinthWidth, START_BLOCKS.plinthHeight, START_BLOCKS.plinthDepth],
    [0, START_BLOCKS.plinthHeight / 2, plinthZ],
    mat(0xd9d3c5, { roughness: 0.92 })
  );

  // Fileira de blocos virada para o eixo dos 50 m, um por raia.
  for (let i = 0; i < LANES.count; i++) {
    const x = -hw + LANES.width * (i + 0.5);
    group.add(createBlock(i, x));
  }

  group.add(createBackstrokeFlags());

  scene.add(group);
  return { group };
}
