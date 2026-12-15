import * as THREE from 'three';
import { CAMERAS } from '../config.js';
import { THEME } from '../render/theme.js';
import { addBox, mat } from './util.js';

/**
 * Guarita de observacao elevada, aberta (sem vidro), no lado oeste.
 * A camera "1" fica dentro dela (ver src/config.js -> CAMERAS.guarita).
 */
export function createTower(scene) {
  const group = new THREE.Group();
  const [cx, camY, cz] = CAMERAS.guarita.position;
  // A camera fica na borda frontal (+X) da plataforma, olhando a piscina,
  // para o guarda-corpo/cobertura nao bloquearem a vista.
  group.position.set(cx - 2.1, 0, cz);

  const concrete = mat(THEME.CONCRETE, { roughness: 0.9 });
  const metal = mat(0x8d949a, { roughness: 0.5, metalness: 0.5 });
  const roofMat = mat(THEME.ROOF, { roughness: 0.7 });

  const platformY = camY - 1.5; // camera ~1.5 m acima do piso da plataforma
  const railH = 1.1;
  // A torre se apoia em cima da arquibancada (nao no chao do deck).
  const baseY = 2.3;
  const colH = platformY - baseY;

  // Colunas principais (do degrau da arquibancada ate a plataforma)
  for (const sx of [-1.6, 1.6]) {
    for (const sz of [-1.6, 1.6]) {
      addBox(group, [0.3, colH, 0.3], [sx, baseY + colH / 2, sz], concrete);
    }
  }

  // Contraventamento (X) entre colunas
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 4.6), metal);
  brace.position.set(-1.6, baseY + colH * 0.45, 0);
  brace.rotation.x = 0.55;
  group.add(brace);
  const brace2 = brace.clone();
  brace2.position.x = 1.6;
  brace2.rotation.x = -0.55;
  group.add(brace2);

  // Plataforma
  addBox(group, [4.4, 0.28, 4.4], [0, platformY, 0], concrete);

  // Guarda-corpo aberto (postes + travessas)
  const half = 2.05;
  for (const s of [-half, half]) {
    for (let p = -half; p <= half + 0.01; p += 0.82) {
      addBox(group, [0.06, railH, 0.06], [p, platformY + railH / 2, s], metal);
      addBox(group, [0.06, railH, 0.06], [s, platformY + railH / 2, p], metal);
    }
    // travessas superior e intermediaria
    addBox(group, [half * 2 + 0.1, 0.06, 0.06], [0, platformY + railH, s], metal);
    addBox(group, [0.06, 0.06, half * 2 + 0.1], [s, platformY + railH, 0], metal);
    addBox(group, [half * 2 + 0.1, 0.05, 0.05], [0, platformY + railH * 0.55, s], metal);
    addBox(group, [0.05, 0.05, half * 2 + 0.1], [s, platformY + railH * 0.55, 0], metal);
  }

  // Cobertura sustentada por 4 postes
  const roofY = camY + 0.9;
  for (const sx of [-1.7, 1.7]) {
    for (const sz of [-1.7, 1.7]) {
      addBox(group, [0.1, roofY - platformY, 0.1], [sx, (roofY + platformY) / 2, sz], metal);
    }
  }
  addBox(group, [4.8, 0.16, 4.8], [0, roofY, 0], roofMat);
  addBox(group, [2.2, 0.12, 0.12], [0, roofY + 0.2, 2.2], metal);

  // Escada de acesso (a partir do degrau da arquibancada)
  const stairH = platformY - baseY;
  const steps = Math.max(4, Math.round(stairH / 0.45));
  for (let i = 0; i < steps; i++) {
    const y = baseY + (i + 1) * (stairH / steps);
    const z = 2.5 + (steps - i) * 0.34;
    addBox(group, [1.2, 0.07, 0.28], [2.7, y, z], concrete);
  }

  scene.add(group);
  return { group };
}
