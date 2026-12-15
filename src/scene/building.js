import * as THREE from 'three';
import { THEME } from '../render/theme.js';
import { addBox, mat, makeTextTexture } from './util.js';

/**
 * Fundo norte: predio baixo de servico com telao + ginasio de telhado em
 * abobada (barrel vault), como nas fotos aereas de ref/.
 */
export function createBuilding(scene) {
  const group = new THREE.Group();

  const white = mat(THEME.BUILDING, { roughness: 0.85 });
  const roof = mat(THEME.ROOF, { roughness: 0.8 });
  const dark = mat(0x1c2228, { roughness: 0.6 });

  // Predio baixo de servico (borda norte do deck)
  const wallZ = -37;
  addBox(group, [48, 4.6, 1.2], [0, 2.3, wallZ], white);

  // Faixa azul decorativa
  addBox(group, [48.2, 0.5, 0.06], [0, 3.4, wallZ + 0.62], mat(0x2b6fa6));

  // Portas
  for (let x = -18; x <= 18; x += 6) {
    addBox(group, [2.2, 3.0, 0.08], [x, 1.5, wallZ + 0.62], mat(0x9aa6ad, { roughness: 0.7 }));
  }

  // Telao / placar
  const scoreTex = makeTextTexture('PACAEMBU', {
    font: 'bold 96px system-ui, sans-serif',
    color: '#e8f6ff',
    bg: '#05080c'
  });
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 6.2),
    new THREE.MeshBasicMaterial({ map: scoreTex })
  );
  screen.position.set(-13, 9.4, wallZ + 0.7);
  group.add(screen);
  addBox(group, [11.6, 6.8, 0.3], [-13, 9.4, wallZ + 0.55], dark);

  // Ginasio com telhado em abobada
  const hallZ = -52;
  const hallW = 58;
  const hallD = 18;
  const wallH = 7;
  addBox(group, [hallW, wallH, hallD], [0, wallH / 2, hallZ], white);

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.2, hallW - 1, 28, 1, false),
    roof
  );
  barrel.rotation.z = Math.PI / 2; // eixo ao longo de X
  barrel.position.set(0, wallH, hallZ);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  group.add(barrel);

  // Empenas (fechamentos) do ginasio
  addBox(group, [0.6, 7.2, hallD], [-hallW / 2, wallH + 3.0, hallZ], white);
  addBox(group, [0.6, 7.2, hallD], [hallW / 2, wallH + 3.0, hallZ], white);

  scene.add(group);
  return { group };
}
