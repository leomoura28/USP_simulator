import * as THREE from 'three';
import { DATASET } from '../config.js';

/**
 * Projecao mundo -> tela em pixels.
 * Retorna { x, y, z } em NDC convertido para pixels; z em NDC.
 */
export function projectToScreen(point, camera, width, height) {
  const v = point.clone().project(camera);
  return {
    x: (v.x * 0.5 + 0.5) * width,
    y: (-v.y * 0.5 + 0.5) * height,
    z: v.z
  };
}

function isInFront(point, camera) {
  const view = point.clone().applyMatrix4(camera.matrixWorldInverse);
  return view.z < -camera.near && view.z > -camera.far;
}

/**
 * Calcula a bounding box YOLO normalizada de um agente.
 * Usa a AABB de mundo (posicao +/- raio, altura) e projeta os 8 cantos.
 * Retorna null se o agente estiver atras da camera ou totalmente fora do quadro.
 */
export function agentToYolo(agent, camera, width, height) {
  const p = agent.object.position;
  const r = agent.radius ?? 0.5;
  const he = agent.halfExtents ?? { x: r, y: 0.3, z: r };
  const cy = p.y + (agent.centerY ?? 0);
  const rot = agent.object.rotation.y;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let any = false;

  for (const dx of [-he.x, he.x]) {
    for (const dz of [-he.z, he.z]) {
      for (const dy of [-he.y, he.y]) {
        // aplica a rotacao em Y do agente ao offset no plano XZ
        const wx = p.x + dx * cos + dz * sin;
        const wz = p.z - dx * sin + dz * cos;
        const world = new THREE.Vector3(wx, cy + dy, wz);
        if (!isInFront(world, camera)) continue;
        const s = projectToScreen(world, camera, width, height);
        minX = Math.min(minX, s.x);
        maxX = Math.max(maxX, s.x);
        minY = Math.min(minY, s.y);
        maxY = Math.max(maxY, s.y);
        any = true;
      }
    }
  }

  if (!any) return null;

  // Fora do quadro por completo?
  if (maxX < 0 || minX > width || maxY < 0 || minY > height) return null;

  // Clipping nas bordas
  minX = Math.max(0, Math.min(width, minX));
  maxX = Math.max(0, Math.min(width, maxX));
  minY = Math.max(0, Math.min(height, minY));
  maxY = Math.max(0, Math.min(height, maxY));

  const bw = maxX - minX;
  const bh = maxY - minY;
  if (bw <= 1 || bh <= 1) return null;

  return {
    classId: agent.classId ?? 0,
    xc: (minX + maxX) / 2 / width,
    yc: (minY + maxY) / 2 / height,
    w: bw / width,
    h: bh / height,
    pixel: { minX, minY, maxX, maxY }
  };
}

/** Anotacoes apenas dos nadadores visiveis (decoys nao entram). */
export function buildAnnotations(agents, camera, width, height) {
  const result = [];
  for (const swimmer of agents.swimmers) {
    const box = agentToYolo(swimmer, camera, width, height);
    if (box) result.push({ id: swimmer.id, ...box });
  }
  return result;
}

/** Linha YOLO: <class_id> <x_center> <y_center> <width> <height> */
export function annotationsToTxt(annotations) {
  return annotations
    .map((a) => `${a.classId} ${a.xc.toFixed(6)} ${a.yc.toFixed(6)} ${a.w.toFixed(6)} ${a.h.toFixed(6)}`)
    .join('\n');
}

export function buildDataYaml() {
  const names = Object.entries(DATASET.classNames)
    .map(([id, name]) => `  ${id}: ${name}`)
    .join('\n');
  return `train: images/train\nval: images/val\nnames:\n${names}\n`;
}
