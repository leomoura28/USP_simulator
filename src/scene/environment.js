import * as THREE from 'three';
import { POOL, DECK, LANDMARKS } from '../config.js';
import { THEME } from '../render/theme.js';
import { addBox, mat, makeConcreteTexture } from './util.js';

function createGround(group) {
  // Chao com vazio no tanque: sem o furo, o plano de terreno (y = -0.32)
  // encobre o fundo e as marcas da piscina vistos atraves da agua.
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 320, 0, Math.PI * 2, false);

  const holeX = POOL.width / 2 + POOL.wallThickness - 0.05;
  const holeZ = POOL.length / 2 + POOL.wallThickness - 0.05;
  const hole = new THREE.Path();
  hole.moveTo(-holeX, -holeZ);
  hole.lineTo(holeX, -holeZ);
  hole.lineTo(holeX, holeZ);
  hole.lineTo(-holeX, holeZ);
  hole.closePath();
  shape.holes.push(hole);

  const groundGeo = new THREE.ShapeGeometry(shape, 64);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, mat(0x838b6b, { roughness: 1.0 }));
  ground.position.y = -0.32;
  ground.receiveShadow = true;
  group.add(ground);

  // Deck em moldura ao redor do tanque, com concreto texturizado.
  const deckTex = makeConcreteTexture({
    base: '#ccc7ba',
    dark: '#aaa496',
    light: '#ded9cc',
    joints: 256,
    seed: 21,
    repeat: [4, 7]
  });
  const deckMat = mat(THEME.DECK, {
    roughness: 0.96,
    map: deckTex,
    bumpMap: deckTex,
    bumpScale: 0.022
  });
  const hw = POOL.width / 2 + POOL.wallThickness + POOL.coping;
  const hl = POOL.length / 2 + POOL.wallThickness + POOL.coping;
  const dx = POOL.width / 2 + DECK.margin;
  const dz = POOL.length / 2 + DECK.margin;

  addBox(group, [dx - hw, 0.3, dz * 2], [-(hw + dx) / 2, -0.15, 0], deckMat);
  addBox(group, [dx - hw, 0.3, dz * 2], [(hw + dx) / 2, -0.15, 0], deckMat);
  addBox(group, [hw * 2, 0.3, dz - hl], [0, -0.15, -(hl + dz) / 2], deckMat);
  addBox(group, [hw * 2, 0.3, dz - hl], [0, -0.15, (hl + dz) / 2], deckMat);

  // Canaleta de drenagem perimetral escura, logo apos o coping.
  const drainMat = mat(0x666862, { roughness: 0.85, metalness: 0.15 });
  const drainInset = POOL.coping + 0.16;
  addBox(group, [0.18, 0.04, POOL.length + 2 * (POOL.wallThickness + drainInset)],
    [-(POOL.width / 2 + POOL.wallThickness + drainInset), 0.005, 0], drainMat);
  addBox(group, [0.18, 0.04, POOL.length + 2 * (POOL.wallThickness + drainInset)],
    [POOL.width / 2 + POOL.wallThickness + drainInset, 0.005, 0], drainMat);
  addBox(group, [POOL.width + 2 * (POOL.wallThickness + drainInset), 0.04, 0.18],
    [0, 0.005, -(POOL.length / 2 + POOL.wallThickness + drainInset)], drainMat);
  addBox(group, [POOL.width + 2 * (POOL.wallThickness + drainInset), 0.04, 0.18],
    [0, 0.005, POOL.length / 2 + POOL.wallThickness + drainInset], drainMat);
}

function createTrees(group) {
  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 3.5, 6);
  const trunkMat = mat(0x5a4630, { roughness: 1 });
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  const crownMat = mat(THEME.FOLIAGE, { roughness: 1 });
  const crownMat2 = mat(THEME.FOLIAGE_DARK, { roughness: 1 });

  const COUNT = 150;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, COUNT);
  const crownsA = new THREE.InstancedMesh(crownGeo, crownMat, COUNT);
  const crownsB = new THREE.InstancedMesh(crownGeo, crownMat2, COUNT);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < COUNT; i++) {
    const angle = (i / COUNT) * Math.PI * 2 + Math.random() * 0.2;
    const radius = 62 + Math.random() * 40;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    // Arvores ao norte ficam mais longe para revelar o ginasio.
    const isNorth = z < -40;
    const sx = x * (isNorth ? 1.25 : 1);
    const sz = z * (isNorth ? 1.35 : 1);

    const scale = 1.4 + Math.random() * 1.6;
    dummy.position.set(sx, 1.6 * scale, sz);
    dummy.scale.set(1, scale, 1);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sx, 3.4 * scale, sz);
    dummy.scale.set(scale * 1.6, scale * 1.5, scale * 1.6);
    dummy.updateMatrix();
    crownsA.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sx + 0.8 * scale, 2.6 * scale, sz - 0.5 * scale);
    dummy.scale.set(scale * 1.1, scale * 1.0, scale * 1.1);
    dummy.updateMatrix();
    crownsB.setMatrixAt(i, dummy.matrix);
  }
  trunks.castShadow = false;
  group.add(trunks, crownsA, crownsB);
}

function createUmbrellas(group) {
  const poleMat = mat(0x8b8b84, { roughness: 0.7 });
  const green = [0x2f6b46, 0x3a7a52, 0x275a3a, 0x33684a];

  // Guarda-sois em pequenos grupos no deck proximo, como na referencia.
  const all = DECK.umbrellas.map(({ x, z, radius }, i) => ({
    x,
    z,
    color: green[i % green.length],
    r: radius
  }));

  for (const { x, z, color, r } of all) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), poleMat);
    pole.position.set(x, 1.2, z);
    group.add(pole);

    const canopyMat = mat(color, { roughness: 0.9, side: THREE.DoubleSide });
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(r, 0.62, 14, 1, true), canopyMat);
    canopy.position.set(x, 2.5, z);
    canopy.castShadow = true;
    group.add(canopy);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 8), poleMat);
    tip.position.set(x, 2.88, z);
    group.add(tip);
  }
}

function createLightPoles(group) {
  const poleMat = mat(0x9a9c98, { roughness: 0.6, metalness: 0.4 });
  const lampMat = mat(0x2a2d30, { roughness: 0.5 });
  // Postes nao bloqueiam a linha de visao da guarita.
  const positions = [
    [-24, -30], [24, -30], [-24, 30], [24, 30], [-24, 14]
  ];
  for (const [x, z] of positions) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 13, 8), poleMat);
    pole.position.set(x, 6.5, z);
    pole.castShadow = true;
    group.add(pole);
    addBox(group, [1.6, 0.5, 0.5], [x, 13.2, z], lampMat);
  }

  // Poste alto no canto direito do enquadramento, como na foto real.
  const { x: heroX, z: heroZ, height: heroH } = LANDMARKS.heroLightPole;
  const hero = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, heroH, 10), poleMat);
  hero.position.set(heroX, heroH / 2, heroZ);
  hero.castShadow = true;
  group.add(hero);
  // Travessa e refletores no topo
  addBox(group, [2.6, 0.18, 0.2], [heroX, heroH - 0.5, heroZ], poleMat);
  for (const dx of [-0.9, 0, 0.9]) {
    addBox(group, [0.55, 0.34, 0.28], [heroX + dx, heroH - 0.2, heroZ], lampMat);
  }
}

function createBench(group, bench) {
  const wood = mat(0x6e6a5c, { roughness: 0.9 });
  const frame = mat(0x4a4d4f, { roughness: 0.6, metalness: 0.35 });
  const seat = new THREE.Group();
  seat.position.set(bench.x, 0, bench.z);
  seat.rotation.y = bench.rot;
  group.add(seat);

  addBox(seat, [2.0, 0.08, 0.48], [0, 0.46, 0], wood);
  addBox(seat, [2.0, 0.5, 0.06], [0, 0.72, -0.22], wood);
  for (const dx of [-0.78, 0.78]) {
    addBox(seat, [0.07, 0.45, 0.42], [dx, 0.225, 0], frame);
  }
}

function createBenches(group) {
  for (const bench of DECK.benches) createBench(group, bench);
}

function createFence(group) {
  const postMat = mat(0x7b8086, { roughness: 0.6, metalness: 0.3 });
  const dx = POOL.width / 2 + DECK.margin;
  const dz = POOL.length / 2 + DECK.margin;
  const step = 4;

  for (let x = -dx; x <= dx; x += step) {
    for (const z of [-dz, dz]) {
      addBox(group, [0.08, 1.4, 0.08], [x, 0.7, z], postMat);
    }
  }
  for (let z = -dz; z <= dz; z += step) {
    for (const x of [-dx, dx]) {
      addBox(group, [0.08, 1.4, 0.08], [x, 0.7, z], postMat);
    }
  }
}

export function createEnvironment(scene) {
  const group = new THREE.Group();
  createGround(group);
  createTrees(group);
  createUmbrellas(group);
  createLightPoles(group);
  createBenches(group);
  createFence(group);
  scene.add(group);
  return { group };
}
