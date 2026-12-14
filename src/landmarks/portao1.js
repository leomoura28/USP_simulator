import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEME } from '../render/theme.js';
import { latLonToXZ } from '../world/coords.js';

const PORTARIA_1_ID = 'way/422952668';
const PORTARIA_1_NAME = 'Portaria 1';

// Footprint original do OSM (way/422952668) para manter o pórtico alinhado
// com a via e com os colliders esperados pelas tarefas T08/T11.
const PORTARIA_RING = [
  [-46.717566, -23.5613583],
  [-46.7175792, -23.5614226],
  [-46.7173809, -23.5614563],
  [-46.7172452, -23.5614793],
  [-46.7172361, -23.5614683],
  [-46.7172317, -23.5614439],
  [-46.7172266, -23.5614158],
  [-46.7173442, -23.5613959]
];

function ringToXZ(ring) {
  const points = ring.map(([lon, lat]) => latLonToXZ(lon, lat));
  if (points.length > 1) {
    const first = points[0];
    const last = points[points.length - 1];
    if (Math.hypot(last.x - first.x, last.z - first.z) < 1e-7) {
      points.pop();
    }
  }
  return points;
}

function footprintBox(points) {
  let cx = 0;
  let cz = 0;
  for (const point of points) {
    cx += point.x;
    cz += point.z;
  }
  cx /= points.length;
  cz /= points.length;

  let sxx = 0;
  let szz = 0;
  let sxz = 0;
  for (const point of points) {
    const dx = point.x - cx;
    const dz = point.z - cz;
    sxx += dx * dx;
    szz += dz * dz;
    sxz += dx * dz;
  }

  const alpha = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  const cos = Math.cos(alpha);
  const sin = Math.sin(alpha);

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const point of points) {
    const dx = point.x - cx;
    const dz = point.z - cz;
    const u = dx * cos + dz * sin;
    const v = -dx * sin + dz * cos;
    minU = Math.min(minU, u);
    maxU = Math.max(maxU, u);
    minV = Math.min(minV, v);
    maxV = Math.max(maxV, v);
  }

  const uMid = (minU + maxU) / 2;
  const vMid = (minV + maxV) / 2;
  const rotY = -alpha;

  return {
    cx: cx + uMid * cos - vMid * sin,
    cz: cz + uMid * sin + vMid * cos,
    rotY,
    length: maxU - minU,
    depth: maxV - minV
  };
}

function localToWorld(cx, cz, rotY, lx, lz) {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return {
    x: cx + lx * cos + lz * sin,
    z: cz - lx * sin + lz * cos
  };
}

function paintGeometry(geometry, color, gradientHeight = 0) {
  let g = geometry;
  if (g.index) {
    g = g.toNonIndexed();
    geometry.dispose();
  }

  g.deleteAttribute('uv');
  g.deleteAttribute('uv1');
  g.deleteAttribute('uv2');
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }

  const position = g.getAttribute('position');
  const count = position.count;
  const colors = new Float32Array(count * 3);
  const base = new THREE.Color(color);

  for (let i = 0; i < count; i += 1) {
    let factor = 1;
    if (gradientHeight > 0) {
      const t = Math.max(0, Math.min(1, position.getY(i) / gradientHeight));
      factor = 0.9 + 0.2 * t;
    }
    colors[i * 3] = base.r * factor;
    colors[i * 3 + 1] = base.g * factor;
    colors[i * 3 + 2] = base.b * factor;
  }

  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function makeBox(width, height, depth, x, y, z, color, rotY = 0, gradientHeight = 0) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  if (rotY) geometry.rotateY(rotY);
  geometry.translate(x, y, z);
  return paintGeometry(geometry, color, gradientHeight);
}

function makeCollider(id, name, points, height) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  const polygonXZ = points.map(({ x, z }) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
    return { x, z };
  });

  return { id, name, minX, maxX, minZ, maxZ, polygonXZ, height };
}

function rectPolygon(cx, cz, width, depth, rotY) {
  const halfW = width / 2;
  const halfD = depth / 2;
  return [
    localToWorld(cx, cz, rotY, -halfW, -halfD),
    localToWorld(cx, cz, rotY, halfW, -halfD),
    localToWorld(cx, cz, rotY, halfW, halfD),
    localToWorld(cx, cz, rotY, -halfW, halfD)
  ];
}

function createSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#F6F1E7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = `#${THEME.USP_BLUE.toString(16).padStart(6, '0')}`;
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

  ctx.fillStyle = `#${THEME.USP_BLUE.toString(16).padStart(6, '0')}`;
  ctx.font = 'bold 66px "Archivo", "Sora", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PORTARIA 1', canvas.width / 2, canvas.height / 2 + 4);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function createPortao1(scene) {
  const points = ringToXZ(PORTARIA_RING);
  const { cx, cz, rotY, length, depth } = footprintBox(points);

  const group = new THREE.Group();
  group.name = 'landmark-portaria-1';

  const geometries = [];
  const canopyY = 5.15;
  const canopyLength = length;
  const canopyDepth = depth;

  // Cobertura horizontal de concreto claro com beiral fino e viga inferior.
  geometries.push(
    makeBox(
      canopyLength,
      0.55,
      canopyDepth,
      cx,
      canopyY,
      cz,
      THEME.CONCRETE_TOP,
      rotY
    )
  );
  geometries.push(
    makeBox(
      canopyLength * 0.985,
      0.22,
      canopyDepth * 0.985,
      cx,
      canopyY - 0.38,
      cz,
      THEME.CONCRETE_BASE,
      rotY
    )
  );

  // Pilares esbeltos nas extremidades, deixando o vão central da avenida livre.
  const columnHeight = canopyY - 0.55;
  for (const lx of [-15.5, -9.5, 9.5, 15.5]) {
    for (const lz of [-2.9, 2.9]) {
      const column = localToWorld(cx, cz, rotY, lx, lz);
      geometries.push(
        makeBox(
          0.42,
          columnHeight,
          0.42,
          column.x,
          columnHeight / 2,
          column.z,
          THEME.CONCRETE_TOP,
          rotY
        )
      );
    }
  }

  // Guarita em concreto sobre a lateral oeste do pórtico.
  const boothW = 3.4;
  const boothD = 3.0;
  const boothH = 3.15;
  const boothLocalX = -14.2;
  const boothLocalZ = 1.1;
  const booth = localToWorld(cx, cz, rotY, boothLocalX, boothLocalZ);

  geometries.push(
    makeBox(
      boothW + 0.4,
      0.2,
      boothD + 0.4,
      booth.x,
      0.1,
      booth.z,
      THEME.CONCRETE_BASE,
      rotY
    )
  );
  geometries.push(
    makeBox(boothW, boothH, boothD, booth.x, boothH / 2, booth.z, THEME.CONCRETE_TOP, rotY)
  );

  // Faixa sutil em azul USP.
  geometries.push(
    makeBox(
      boothW + 0.08,
      0.42,
      boothD + 0.08,
      booth.x,
      2.35,
      booth.z,
      THEME.USP_BLUE,
      rotY
    )
  );

  // Janelas de vidro escuro levemente salientes.
  const glassY = 1.55;
  const frontWindow = localToWorld(
    cx,
    cz,
    rotY,
    boothLocalX,
    boothLocalZ + boothD / 2 + 0.03
  );
  geometries.push(
    makeBox(
      boothW * 0.68,
      1.15,
      0.08,
      frontWindow.x,
      glassY,
      frontWindow.z,
      THEME.GLASS,
      rotY
    )
  );

  const sideWindow = localToWorld(
    cx,
    cz,
    rotY,
    boothLocalX + boothW / 2 + 0.03,
    boothLocalZ
  );
  geometries.push(
    makeBox(
      0.08,
      1.15,
      boothD * 0.6,
      sideWindow.x,
      glassY,
      sideWindow.z,
      THEME.GLASS,
      rotY
    )
  );

  // Postes finos que seguram a placa pendurada sob a cobertura.
  const hangerLocalZ = canopyDepth / 2 - 0.25;
  for (const lx of [-2.4, 2.4]) {
    const hanger = localToWorld(cx, cz, rotY, lx, hangerLocalZ);
    geometries.push(
      makeBox(
        0.06,
        0.55,
        0.06,
        hanger.x,
        canopyY - 0.55,
        hanger.z,
        THEME.CONCRETE_BASE,
        rotY
      )
    );
  }

  const merged = mergeGeometries(geometries, false);
  for (const geometry of geometries) {
    geometry.dispose();
  }

  if (merged) {
    merged.computeBoundingSphere();
    const structureMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
    const structureMesh = new THREE.Mesh(merged, structureMaterial);
    structureMesh.name = 'portaria-1-structure';
    structureMesh.castShadow = true;
    structureMesh.receiveShadow = true;
    group.add(structureMesh);
  }

  // Placa "PORTARIA 1" via CanvasTexture, voltada para quem chega do P1.
  const signTexture = createSignTexture();
  const signMaterial = new THREE.MeshBasicMaterial({
    map: signTexture,
    transparent: true,
    side: THREE.DoubleSide,
    toneMapped: false
  });
  const signGeometry = new THREE.PlaneGeometry(6.4, 1.25);
  signGeometry.rotateY(rotY);
  const signPosition = localToWorld(cx, cz, rotY, 0, hangerLocalZ);
  signGeometry.translate(signPosition.x, canopyY - 1.15, signPosition.z);

  const signMesh = new THREE.Mesh(signGeometry, signMaterial);
  signMesh.name = 'portaria-1-sign';
  signMesh.castShadow = false;
  signMesh.receiveShadow = false;
  group.add(signMesh);

  scene.add(group);

  // Collider apenas da guarita: a pista central passa totalmente livre sob o pórtico.
  const colliderPolygon = rectPolygon(
    booth.x,
    booth.z,
    boothW + 0.5,
    boothD + 0.5,
    rotY
  );
  const extraColliders = [
    makeCollider(PORTARIA_1_ID, PORTARIA_1_NAME, colliderPolygon, boothH)
  ];

  return { group, extraColliders };
}
