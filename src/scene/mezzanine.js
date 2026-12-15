import * as THREE from 'three';
import { MEZZANINE } from '../config.js';
import { THEME } from '../render/theme.js';
import { addBox, mat } from './util.js';

/**
 * Mezanino do Pacaembu: laje elevada sobre o predio norte, aberta para a
 * piscina, com guarda-corpo metalico, pilares e escada lateral.
 * Retorna { group, crowdRows } — crowdRows sao as faixas onde o publico
 * pode ficar em pe.
 */
export function createMezzanine(scene) {
  const group = new THREE.Group();
  const { width, depth, height, frontZ, backZ, railHeight } = MEZZANINE;

  const concrete = mat(THEME.CONCRETE, { roughness: 0.92 });
  const concreteDark = mat(THEME.CONCRETE_DARK, { roughness: 0.95 });
  const metal = mat(0x3a3f44, { roughness: 0.45, metalness: 0.55 });
  const banner = mat(0x2b6fa6, { roughness: 0.7 });

  const centerZ = (frontZ + backZ) / 2;

  // Laje
  addBox(group, [width, 0.38, depth], [0, height - 0.19, centerZ], concrete);

  // Faixa / viga frontal e mureta de base
  addBox(group, [width, 0.85, 0.3], [0, height - 0.55, frontZ - 0.15], concreteDark);
  addBox(group, [width, 0.9, 0.05], [0, height - 0.9, frontZ - 0.31], banner);

  // Pisos das laterais levemente elevados (borda)
  addBox(group, [width, 0.12, 0.35], [0, height + 0.06, frontZ + 0.15], concreteDark);

  // Pilares de sustentacao ate o deck/ground
  for (let x = -width / 2 + 2; x <= width / 2 - 2; x += 5.5) {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, height, 10),
      concreteDark
    );
    col.position.set(x, height / 2, frontZ + 0.5);
    col.castShadow = true;
    col.receiveShadow = true;
    group.add(col);
  }

  // Guarda-corpo frontal
  const railTop = height + railHeight;
  addBox(group, [width, 0.07, 0.07], [0, railTop, frontZ], metal);
  addBox(group, [width, 0.05, 0.05], [0, height + 0.55, frontZ], metal);
  for (let x = -width / 2; x <= width / 2; x += 1.7) {
    addBox(group, [0.055, railHeight, 0.055], [x, height + railHeight / 2, frontZ], metal);
    // painel de vidro/metal vazado (deixa ver o publico)
    addBox(group, [0.03, railHeight - 0.18, 0.03], [x + 0.85, height + railHeight / 2, frontZ], metal);
  }

  // Guarda-corpo lateral (fecha as pontas)
  for (const side of [-1, 1]) {
    addBox(group, [0.07, 0.07, depth], [side * width / 2, railTop, centerZ], metal);
    addBox(group, [0.05, 0.05, depth], [side * width / 2, height + 0.55, centerZ], metal);
    for (let z = backZ; z <= frontZ; z += 1.6) {
      addBox(group, [0.055, railHeight, 0.055], [side * width / 2, height + railHeight / 2, z], metal);
    }
  }

  // Escada lateral (leste) do deck ate o mezanino
  const stairX = width / 2 + 1.2;
  const steps = 12;
  const rise = height / steps;
  const run = 0.42;
  for (let i = 0; i < steps; i++) {
    const y = rise * (i + 1);
    const z = frontZ + 0.6 + (steps - i) * run;
    addBox(group, [1.4, 0.1, run], [stairX, y - 0.05, z], concreteDark);
    // espelho
    addBox(group, [1.4, rise, 0.06], [stairX, y - rise / 2, z - run / 2], concreteDark);
  }
  // Corrimaos da escada
  for (const dx of [-0.65, 0.65]) {
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, Math.hypot(height, steps * run), 8),
      metal
    );
    rail.position.set(stairX + dx, height / 2 + railHeight / 2, centerZ + 1.1);
    rail.rotation.x = Math.atan2(height, steps * run);
    group.add(rail);
  }

  // Bandeira / placas no mezanino
  const signTex = new THREE.MeshBasicMaterial({ color: 0xd94b3f });
  for (let x = -18; x <= 18; x += 9) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.7), signTex);
    sign.position.set(x, height + 0.35, frontZ - 0.33);
    group.add(sign);
  }

  scene.add(group);
  return { group, height, frontZ, backZ };
}
