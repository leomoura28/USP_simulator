import * as THREE from 'three';
import { BUILDING } from '../config.js';
import { THEME } from '../render/theme.js';
import { addBox, mat, makeScoreboardTexture } from './util.js';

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
  const wallZ = BUILDING.serviceWallZ;
  const wallWidth = BUILDING.serviceWallWidth;
  const wallHeight = BUILDING.serviceWallHeight;
  const wallDepth = BUILDING.serviceWallDepth;
  addBox(group, [wallWidth, wallHeight, wallDepth], [0, wallHeight / 2, wallZ], white);

  // Frontao com coroamento curvo, visivel acima da cobertura do predio.
  const curvedProfile = new THREE.Shape();
  curvedProfile.moveTo(-wallWidth / 2, wallHeight);
  curvedProfile.lineTo(wallWidth / 2, wallHeight);
  curvedProfile.quadraticCurveTo(0, BUILDING.facadeCurveControlY, -wallWidth / 2, wallHeight);
  const curvedFacade = new THREE.Mesh(
    new THREE.ExtrudeGeometry(curvedProfile, { depth: 0.18, bevelEnabled: false }),
    white
  );
  curvedFacade.position.z = wallZ + wallDepth / 2 - 0.09;
  curvedFacade.castShadow = true;
  curvedFacade.receiveShadow = true;
  group.add(curvedFacade);

  // Faixa azul decorativa
  addBox(group, [wallWidth + 0.2, 0.5, 0.06], [0, 3.4, wallZ + wallDepth / 2 + 0.02], mat(0x2b6fa6));

  // Portas
  for (let x = -wallWidth / 2 + 6; x <= wallWidth / 2 - 6; x += 6) {
    addBox(group, [2.2, 3.0, 0.08], [x, 1.5, wallZ + wallDepth / 2 + 0.02], mat(0x9aa6ad, { roughness: 0.7 }));
  }

  // Telao compacto, montado na parte curva do frontao.
  const scoreTex = makeScoreboardTexture();
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(BUILDING.scoreboardWidth, BUILDING.scoreboardHeight),
    new THREE.MeshBasicMaterial({ map: scoreTex })
  );
  screen.position.set(
    BUILDING.scoreboardX,
    BUILDING.scoreboardY,
    wallZ + BUILDING.scoreboardScreenOffset
  );
  group.add(screen);
  addBox(
    group,
    [BUILDING.scoreboardWidth + 0.35, BUILDING.scoreboardHeight + 0.25, BUILDING.scoreboardFrameDepth],
    [BUILDING.scoreboardX, BUILDING.scoreboardY, wallZ + BUILDING.scoreboardFrameOffset],
    dark
  );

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
