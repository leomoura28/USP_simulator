import * as THREE from 'three';
import { AGENTS, MEZZANINE, POOL } from '../config.js';

/**
 * Multidao instanciada (barata) para encher mezanino, arquibancada e deck.
 * Cada pessoa e composta por 5 InstancedMesh (pernas, tronco, bracos, cabeca,
 * cabelo/bone), com cor por instancia. Nao entra nas anotacoes YOLO.
 */

const SHIRTS = [0xd94b3f, 0x1f5fa8, 0xf2c744, 0x2f8f5b, 0x8a3fb0, 0xe4e4e4,
  0x353535, 0xefefef, 0x1188aa, 0xe07a2f, 0x6d8f3a];
const PANTS = [0x1b2a3a, 0x24303c, 0x3a3a3a, 0x2d2d2d, 0x5a5347, 0x1f3a5f, 0x88827a];
const SKINS = [0xf3cfae, 0xe6b98f, 0xd29a6d, 0xb37a4f, 0x8a5636, 0x5f3a22];
const HAIRS = [0x14100c, 0x2a1d13, 0x402a18, 0x5c3f26, 0x7d5b34];
const CAPS = [0xd94b3f, 0x1f5fa8, 0xf2c744, 0x2e2e2e, 0xe8e8e8, 0x2f8f5b];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (a, b) => a + Math.random() * (b - a);

export function createCrowd(scene) {
  const group = new THREE.Group();
  const spots = [];

  // --- Mezanino: fila de publico de frente para a piscina ---
  const mz = MEZZANINE;
  const rows = 3;
  for (let i = 0; i < AGENTS.crowdMezzanine; i++) {
    const x = rand(-mz.width / 2 + 1.2, mz.width / 2 - 1.2);
    const row = i % rows;
    const z = mz.backZ + 0.8 + row * ((mz.depth - 1.6) / (rows - 1)) + rand(-0.35, 0.35);
    spots.push({ x, y: mz.height, z, rot: rand(-0.35, 0.35), kind: 'mezz' });
  }

  // --- Arquibancada (ferradura sul + laterais) ---
  const A = 25.5, B = 38.5, ROWSY = 13, RISE = 0.38, RUN = 1.15;
  for (let i = 0; i < AGENTS.crowdStands; i++) {
    const r = Math.floor(Math.random() * ROWSY);
    // concentra no lado sul (theta perto de 90), evita a linha da camera
    const theta = (10 + Math.random() * 160) * Math.PI / 180;
    const a = A + r * RUN + 0.25;
    const b = B + r * RUN + 0.25;
    const x = a * Math.cos(theta) + rand(-0.3, 0.3);
    const z = b * Math.sin(theta) + rand(-0.3, 0.3);
    const y = 0.25 + r * RISE + RISE / 2;
    spots.push({ x, y, z, rot: Math.atan2(-x, -z), kind: 'stand' });
  }

  // --- Deck: publico em pe ao redor da piscina ---
  const deckSpots = [];
  for (let i = 0; i < AGENTS.crowdDeck; i++) {
    const side = i % 4;
    if (side === 0) {
      // oeste (perto da camera)
      deckSpots.push({ x: rand(-18, -14), z: rand(-26, 25), rot: Math.PI / 2 });
    } else if (side === 1) {
      // leste
      deckSpots.push({ x: rand(14, 18), z: rand(-26, 25), rot: -Math.PI / 2 });
    } else if (side === 2) {
      // sul (deck, fora da agua: z > 26)
      deckSpots.push({ x: rand(-11, 11), z: rand(27, 31), rot: Math.PI });
    } else {
      // norte (entre piscina e mezanino, fora da agua)
      deckSpots.push({ x: rand(-18, 18), z: rand(-30, -27), rot: 0 });
    }
  }
  for (const d of deckSpots) spots.push({ ...d, y: 0, kind: 'deck' });

  // --- Construcao das instancias ---
  const count = spots.length;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const skinMat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  const shirtMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const pantsMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });

  const legsGeo = new THREE.CapsuleGeometry(0.11, 0.5, 3, 8);
  const torsoGeo = new THREE.CapsuleGeometry(0.17, 0.36, 4, 10);
  const armGeo = new THREE.CapsuleGeometry(0.045, 0.34, 3, 8);
  const headGeo = new THREE.SphereGeometry(0.12, 10, 8);
  const hairGeo = new THREE.SphereGeometry(0.123, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);

  const legs = new THREE.InstancedMesh(legsGeo, pantsMat, count);
  const torso = new THREE.InstancedMesh(torsoGeo, shirtMat, count);
  const arms = new THREE.InstancedMesh(armGeo, skinMat, count * 2);
  const head = new THREE.InstancedMesh(headGeo, skinMat, count);
  const hair = new THREE.InstancedMesh(hairGeo, hairMat, count);

  for (const m of [legs, torso, arms, head, hair]) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    group.add(m);
  }

  spots.forEach((p, i) => {
    const s = AGENTS.humanScale * rand(0.93, 1.08);
    // Pessoas na agua ficam bem afundadas: so o topo da cabeca aparece,
    // virando uma "mancha" na superficie.
    const baseY = p.kind === 'water' ? POOL.waterLevel - 1.45 * s : p.y;
    const skin = pick(SKINS);
    const shirt = Math.random() < 0.22 ? skin : pick(SHIRTS);
    const pants = pick(PANTS);
    const headCover = Math.random() < 0.35 ? pick(CAPS) : null;
    const hairColor = headCover ?? pick(HAIRS);

    dummy.position.set(p.x, baseY + 0.42 * s, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    legs.setMatrixAt(i, dummy.matrix);
    legs.setColorAt(i, color.setHex(pants));

    dummy.position.set(p.x, baseY + 1.04 * s, p.z);
    dummy.updateMatrix();
    torso.setMatrixAt(i, dummy.matrix);
    torso.setColorAt(i, color.setHex(shirt));

    dummy.position.set(p.x, baseY + 1.53 * s, p.z);
    dummy.updateMatrix();
    head.setMatrixAt(i, dummy.matrix);
    head.setColorAt(i, color.setHex(skin));

    dummy.position.set(p.x, baseY + 1.55 * s, p.z);
    dummy.updateMatrix();
    hair.setMatrixAt(i, dummy.matrix);
    hair.setColorAt(i, color.setHex(hairColor));

    // bracos (um par por pessoa)
    for (const side of [-1, 1]) {
      const ox = Math.cos(p.rot) * 0.2 * s * side;
      const oz = -Math.sin(p.rot) * 0.2 * s * side;
      dummy.position.set(p.x + ox, baseY + 1.02 * s, p.z + oz);
      dummy.rotation.set(0, p.rot, side * 0.12);
      dummy.updateMatrix();
      arms.setMatrixAt(i * 2 + (side > 0 ? 0 : 1), dummy.matrix);
      arms.setColorAt(i * 2 + (side > 0 ? 0 : 1), color.setHex(skin));
    }
  });

  for (const m of [legs, torso, arms, head, hair]) {
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.instanceMatrix.needsUpdate = true;
  }

  scene.add(group);
  return { group, count };
}
