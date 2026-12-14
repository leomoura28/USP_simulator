import * as THREE from 'three';
import { THEME } from '../render/theme.js';
import { latLonToXZ } from './coords.js';

const LAWN_BASE = { r: 0x6f, g: 0x8f, b: 0x4a };
const TEXTURE_SIZE = 512;

function mulberry32(seed) {
  let value = seed >>> 0;
  return function random() {
    value = (value + 0x6D2B79F5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shadeColor(factor) {
  return {
    r: Math.max(0, Math.min(255, Math.round(LAWN_BASE.r * factor))),
    g: Math.max(0, Math.min(255, Math.round(LAWN_BASE.g * factor))),
    b: Math.max(0, Math.min(255, Math.round(LAWN_BASE.b * factor)))
  };
}

function drawWrappedBlob(ctx, x, y, radius, factor, alpha, size) {
  const color = shadeColor(factor);
  for (let offsetY = -size; offsetY <= size; offsetY += size) {
    for (let offsetX = -size; offsetX <= size; offsetX += size) {
      const cx = x + offsetX;
      const cy = y + offsetY;
      if (cx + radius < 0 || cx - radius > size || cy + radius < 0 || cy - radius > size) {
        continue;
      }
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      gradient.addColorStop(0, `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha})`);
      gradient.addColorStop(0.65, `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.45})`);
      gradient.addColorStop(1, `rgba(${color.r}, ${color.g}, ${color.b}, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function createLawnTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext('2d');
  const random = mulberry32(0x5EED1234);

  ctx.fillStyle = `rgb(${LAWN_BASE.r}, ${LAWN_BASE.g}, ${LAWN_BASE.b})`;
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);

  // Manchas orgânicas grandes, repetidas nas bordas para não criar emendas visíveis.
  for (let i = 0; i < 90; i += 1) {
    const x = random() * TEXTURE_SIZE;
    const y = random() * TEXTURE_SIZE;
    const radius = 22 + random() * 105;
    const factor = 0.94 + random() * 0.12;
    const alpha = 0.2 + random() * 0.32;
    drawWrappedBlob(ctx, x, y, radius, factor, alpha, TEXTURE_SIZE);
  }

  // Variação fina para o gramado não parecer plástico liso.
  for (let i = 0; i < 7000; i += 1) {
    const x = Math.floor(random() * TEXTURE_SIZE);
    const y = Math.floor(random() * TEXTURE_SIZE);
    const factor = 0.94 + random() * 0.12;
    const color = shadeColor(factor);
    const alpha = 0.08 + random() * 0.16;
    ctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha})`;
    const speckle = random() < 0.82 ? 1 : 2;
    ctx.fillRect(x, y, speckle, speckle);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(80, 80);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function makeWaterFeature(lon1, lat1, lon2, lat2, width) {
  const start = latLonToXZ(lon1, lat1);
  const end = latLonToXZ(lon2, lat2);
  return {
    x1: start.x,
    z1: start.z,
    x2: end.x,
    z2: end.z,
    halfWidth: width / 2
  };
}

export const WATER_FEATURES = [
  // Rio Pinheiros: noroeste -> sudeste, na borda leste do campus.
  makeWaterFeature(-46.7342, -23.5460, -46.7057, -23.5618, 90),
  // Raia Olímpica: canal retangular no lado USP.
  makeWaterFeature(-46.7285, -23.5512, -46.7160, -23.5580, 95)
];

function ribbonCorners(feature) {
  const dx = feature.x2 - feature.x1;
  const dz = feature.z2 - feature.z1;
  const length = Math.hypot(dx, dz);
  const offsetX = (-dz / length) * feature.halfWidth;
  const offsetZ = (dx / length) * feature.halfWidth;

  return [
    { x: feature.x1 + offsetX, z: feature.z1 + offsetZ },
    { x: feature.x2 + offsetX, z: feature.z2 + offsetZ },
    { x: feature.x2 - offsetX, z: feature.z2 - offsetZ },
    { x: feature.x1 - offsetX, z: feature.z1 - offsetZ }
  ];
}

export const WATER_POLYGONS_XZ = WATER_FEATURES.map(ribbonCorners);

function distanceToSegmentSquared(x, z, feature) {
  const dx = feature.x2 - feature.x1;
  const dz = feature.z2 - feature.z1;
  const lengthSquared = dx * dx + dz * dz;
  if (lengthSquared === 0) {
    return (x - feature.x1) ** 2 + (z - feature.z1) ** 2;
  }
  const t = Math.max(
    0,
    Math.min(1, ((x - feature.x1) * dx + (z - feature.z1) * dz) / lengthSquared)
  );
  const closestX = feature.x1 + t * dx;
  const closestZ = feature.z1 + t * dz;
  return (x - closestX) ** 2 + (z - closestZ) ** 2;
}

export function isInWaterOrEastBank(x, z) {
  for (const feature of WATER_FEATURES) {
    if (distanceToSegmentSquared(x, z, feature) <= feature.halfWidth ** 2) {
      return true;
    }
  }

  // O campus fica a oeste do Rio Pinheiros; o lado leste é a margem de
  // Alto de Pinheiros e não deve receber árvores/props do campus.
  const river = WATER_FEATURES[0];
  const cross =
    (river.x2 - river.x1) * (z - river.z1) -
    (river.z2 - river.z1) * (x - river.x1);

  return cross <= 0;
}

function createWaterRibbon(feature, width, y, material) {
  const dx = feature.x2 - feature.x1;
  const dz = feature.z2 - feature.z1;
  const length = Math.hypot(dx, dz);

  const geometry = new THREE.PlaneGeometry(length, width);
  geometry.rotateX(-Math.PI / 2);
  geometry.rotateY(-Math.atan2(dz, dx));

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(
    (feature.x1 + feature.x2) / 2,
    y,
    (feature.z1 + feature.z2) / 2
  );
  mesh.receiveShadow = true;
  return mesh;
}

export function createGround(scene) {
  const texture = createLawnTexture();
  const groundMaterial = new THREE.MeshLambertMaterial({
    map: texture,
    color: 0xffffff,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 4
  });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  scene.add(ground);

  const waterMaterial = new THREE.MeshStandardMaterial({
    color: THEME.WATER,
    roughness: 0.25,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4
  });

  const pavingMaterial = new THREE.MeshLambertMaterial({ color: THEME.PAVING });

  // Borda clara da Raia Olímpica, ligeiramente abaixo da água.
  scene.add(createWaterRibbon(WATER_FEATURES[1], 103, 0.012, pavingMaterial));

  // Rio Pinheiros e lâmina d'água da Raia Olímpica.
  scene.add(createWaterRibbon(WATER_FEATURES[0], 90, 0.01, waterMaterial));
  scene.add(createWaterRibbon(WATER_FEATURES[1], 95, 0.015, waterMaterial));

  return ground;
}
