import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEME } from '../render/theme.js';
import { latLonToXZ } from '../world/coords.js';

const REITORIA_ID = 'way/152638233';
const REITORIA_NAME = 'Reitoria';
const REITORIA_HEIGHT = 38.25;

// Footprint original do OSM (way/152638233).
const REITORIA_RING = [
  [-46.725762, -23.5585963],
  [-46.7258503, -23.5587495],
  [-46.7258664, -23.5587776],
  [-46.7259099, -23.5588528],
  [-46.725929, -23.5588858],
  [-46.7259797, -23.5589735],
  [-46.7259763, -23.5589752],
  [-46.7258726, -23.559026],
  [-46.7258704, -23.5590271],
  [-46.7257307, -23.558784],
  [-46.7255908, -23.5585405],
  [-46.7255923, -23.5585398],
  [-46.725697, -23.5584887],
  [-46.7256994, -23.5584875],
  [-46.7257329, -23.5585457]
];

// Volume técnico do topo da Reitoria (way/416549753, min_height 38.25 m).
// Ele é envolvido pelo marco para que a caixa genérica da T04 não fique
// aparecendo acima da cobertura modelada.
const REITORIA_ROOF_RING = [
  [-46.7259364, -23.5589413],
  [-46.7258621, -23.5589759],
  [-46.7257856, -23.558838],
  [-46.7258146, -23.5588244],
  [-46.7257081, -23.5586326],
  [-46.725666, -23.5586522],
  [-46.725617, -23.558564],
  [-46.7257043, -23.5585233]
];

const TOWER_ID = 'landmark/torre-relogio';
const TOWER_NAME = 'Torre do Relógio';
const TOWER_HEIGHT = 46;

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

function signedArea(points) {
  let area = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area * 0.5;
}

function ensureWinding(points, counterClockwise) {
  const isCCW = signedArea(points) > 0;
  if (isCCW !== counterClockwise) {
    points.reverse();
  }
  return points;
}

function paintGeometry(geometry, { color, topColor, bottomColor, gradientHeight = 0 }) {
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
  const normal = g.getAttribute('normal');
  const count = position.count;
  const colors = new Float32Array(count * 3);
  const wall = new THREE.Color(color);
  const top = new THREE.Color(topColor || color);
  const bottom = new THREE.Color(bottomColor || color);
  const out = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const normalY = normal ? normal.getY(i) : 0;

    if (normalY > 0.7) {
      out.copy(top);
    } else if (normalY < -0.7) {
      out.copy(bottom);
    } else {
      out.copy(wall);
      if (gradientHeight > 0) {
        const t = Math.max(0, Math.min(1, position.getY(i) / gradientHeight));
        out.multiplyScalar(0.9 + 0.2 * t);
      }
    }

    colors[i * 3] = out.r;
    colors[i * 3 + 1] = out.g;
    colors[i * 3 + 2] = out.b;
  }

  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function makeBox(width, height, depth, x, y, z, color, rotY = 0, gradientHeight = 0) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  if (rotY) geometry.rotateY(rotY);
  geometry.translate(x, y, z);
  return paintGeometry(geometry, { color, gradientHeight });
}

function extrudeFootprint(points, depth, y, options = {}) {
  const {
    scale = 1,
    color,
    topColor = null,
    bottomColor = null,
    gradientHeight = 0
  } = options;

  const outer = ensureWinding(
    points.map((point) => new THREE.Vector2(point.x, -point.z)),
    true
  );
  const shape = new THREE.Shape(outer);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    steps: 1
  });
  geometry.rotateX(-Math.PI / 2);

  if (scale !== 1) {
    let cx = 0;
    let cz = 0;
    for (const point of points) {
      cx += point.x;
      cz += point.z;
    }
    cx /= points.length;
    cz /= points.length;

    geometry.translate(-cx, 0, -cz);
    geometry.scale(scale, 1, scale);
    geometry.translate(cx, 0, cz);
  }

  geometry.translate(0, y, 0);
  return paintGeometry(geometry, { color, topColor, bottomColor, gradientHeight });
}

function perimeterSamples(points, spacing) {
  const samples = [];

  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.5) continue;

    const count = Math.max(1, Math.round(length / spacing));
    for (let j = 0; j < count; j += 1) {
      const t = (j + 0.5) / count;
      samples.push({ x: a.x + dx * t, z: a.z + dz * t });
    }
  }

  return samples;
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

function createClockTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#E8E3D7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#3E555C';
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F6F1E7';
  ctx.beginPath();
  ctx.arc(128, 128, 98, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1B4D89';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.translate(128, 128);
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const inner = i % 3 === 0 ? 74 : 84;
    ctx.strokeStyle = '#3E555C';
    ctx.lineWidth = i % 3 === 0 ? 6 : 3;
    ctx.beginPath();
    ctx.moveTo(Math.sin(angle) * inner, -Math.cos(angle) * inner);
    ctx.lineTo(Math.sin(angle) * 94, -Math.cos(angle) * 94);
    ctx.stroke();
  }

  // Ponteiros fixos em 10:10, como nos relógios de campanário.
  ctx.strokeStyle = '#1B4D89';
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(-34, -28);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(42, -22);
  ctx.stroke();
  ctx.fillStyle = '#1B4D89';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function createReitoriaPraca(scene) {
  const reitoriaPoints = ringToXZ(REITORIA_RING);
  const roofPoints = ringToXZ(REITORIA_ROOF_RING);

  const group = new THREE.Group();
  group.name = 'landmark-reitoria-praca';

  const geometries = [];
  const pilotisH = 4.6;
  const towerTop = REITORIA_HEIGHT - 1.4;
  const towerH = towerTop - pilotisH;
  const floors = 10;
  const floorH = towerH / floors;

  // Laje térrea e núcleo recuado de vidro, deixando a torre sobre pilotis.
  geometries.push(
    extrudeFootprint(reitoriaPoints, 0.35, 0, {
      scale: 0.99,
      color: THEME.CONCRETE_BASE,
      topColor: THEME.CONCRETE_TOP,
      bottomColor: THEME.CONCRETE_BASE
    })
  );
  geometries.push(
    extrudeFootprint(reitoriaPoints, pilotisH, 0, {
      scale: 0.9,
      color: THEME.GLASS,
      topColor: THEME.GLASS,
      bottomColor: THEME.CONCRETE_BASE
    })
  );

  // Volume principal esbelto, com gradiente de concreto e faixas de vidro.
  geometries.push(
    extrudeFootprint(reitoriaPoints, towerH, pilotisH, {
      color: THEME.CONCRETE_BASE,
      topColor: THEME.CONCRETE_TOP,
      bottomColor: THEME.CONCRETE_BASE,
      gradientHeight: towerTop
    })
  );

  for (let i = 0; i < floors; i += 1) {
    const bandY = pilotisH + i * floorH + floorH * 0.25;
    geometries.push(
      extrudeFootprint(reitoriaPoints, floorH * 0.5, bandY, {
        scale: 1.004,
        color: THEME.GLASS,
        topColor: THEME.GLASS,
        bottomColor: THEME.GLASS
      })
    );
  }

  // Laje de cobertura saliente + volume técnico que envolve o topo do OSM.
  geometries.push(
    extrudeFootprint(reitoriaPoints, 1.4, towerTop, {
      scale: 1.04,
      color: THEME.CONCRETE_TOP,
      topColor: THEME.CONCRETE_TOP,
      bottomColor: THEME.CONCRETE_BASE
    })
  );
  geometries.push(
    extrudeFootprint(roofPoints, 4.2, REITORIA_HEIGHT, {
      scale: 1.03,
      color: THEME.CONCRETE_TOP,
      topColor: THEME.CONCRETE_TOP,
      bottomColor: THEME.CONCRETE_BASE
    })
  );

  // Pilotis perimetrais + brise-soleil vertical contínuo na fachada.
  for (const column of perimeterSamples(reitoriaPoints, 6.5)) {
    geometries.push(
      makeBox(0.55, pilotisH, 0.55, column.x, pilotisH / 2, column.z, THEME.CONCRETE_TOP)
    );
  }

  for (const fin of perimeterSamples(reitoriaPoints, 7.5)) {
    geometries.push(
      makeBox(
        0.42,
        towerH,
        0.42,
        fin.x,
        pilotisH + towerH / 2,
        fin.z,
        THEME.CONCRETE_TOP
      )
    );
  }

  // Espelho d'água raso à frente da torre, com borda de concreto.
  const poolZ = 19;
  const poolW = 20;
  const poolD = 9;
  geometries.push(
    makeBox(poolW + 0.8, 0.3, 0.5, 0, 0.15, poolZ - poolD / 2 - 0.15, THEME.CONCRETE_TOP)
  );
  geometries.push(
    makeBox(poolW + 0.8, 0.3, 0.5, 0, 0.15, poolZ + poolD / 2 + 0.15, THEME.CONCRETE_TOP)
  );
  geometries.push(
    makeBox(0.5, 0.3, poolD, -poolW / 2 - 0.15, 0.15, poolZ, THEME.CONCRETE_TOP)
  );
  geometries.push(
    makeBox(0.5, 0.3, poolD, poolW / 2 + 0.15, 0.15, poolZ, THEME.CONCRETE_TOP)
  );

  // Torre do Relógio: pilar monumental em V + lâmina de concreto.
  const baseY = 0.8;
  const legTopY = 18.0;
  const legHeight = legTopY - baseY;
  const legTilt = 0.16;

  geometries.push(makeBox(9, 0.8, 9, 0, 0.4, 0, THEME.CONCRETE_BASE));

  for (const side of [-1, 1]) {
    const leg = new THREE.BoxGeometry(1.8, legHeight, 2.6);
    leg.rotateZ(side * legTilt);
    leg.translate(side * 2.0, baseY + legHeight / 2, 0);
    geometries.push(paintGeometry(leg, { color: THEME.CONCRETE_BASE }));
  }

  geometries.push(makeBox(5.6, 1.0, 3.0, 0, legTopY + 0.2, 0, THEME.CONCRETE_TOP));
  geometries.push(makeBox(3.4, 22.3, 3.4, 0, 29.85, 0, THEME.CONCRETE_BASE));
  geometries.push(makeBox(4.6, 4.4, 4.6, 0, 43.2, 0, THEME.CONCRETE_TOP));
  geometries.push(makeBox(5.2, 0.8, 5.2, 0, 45.8, 0, THEME.CONCRETE_TOP));
  geometries.push(makeBox(0.8, 20.5, 0.08, 0, 29.8, 1.72, THEME.GLASS));
  geometries.push(makeBox(0.8, 20.5, 0.08, 0, 29.8, -1.72, THEME.GLASS));

  const opaqueMerged = mergeGeometries(geometries, false);
  for (const geometry of geometries) {
    geometry.dispose();
  }

  if (opaqueMerged) {
    opaqueMerged.computeBoundingSphere();
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(opaqueMerged, material);
    mesh.name = 'reitoria-praca-structure';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Praça do Relógio: calçamento claro circular em torno da torre.
  // Fica em mesh próprio (sem castShadow) para não gerar sombra de plano raso.
  const plazaGeometry = new THREE.CircleGeometry(34, 64);
  plazaGeometry.rotateX(-Math.PI / 2);
  plazaGeometry.translate(0, 0.02, 0);
  const plazaMaterial = new THREE.MeshLambertMaterial({
    color: THEME.PAVING,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2
  });
  const plazaMesh = new THREE.Mesh(plazaGeometry, plazaMaterial);
  plazaMesh.name = 'praca-relogio-paving';
  plazaMesh.castShadow = false;
  plazaMesh.receiveShadow = true;
  group.add(plazaMesh);

  // Água separada para manter o aspecto levemente reflexivo do restante do mapa.
  const waterGeometry = new THREE.PlaneGeometry(poolW, poolD);
  waterGeometry.rotateX(-Math.PI / 2);
  waterGeometry.translate(0, 0.08, poolZ);
  const waterMaterial = new THREE.MeshStandardMaterial({
    color: THEME.WATER,
    roughness: 0.25,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2
  });
  const waterMesh = new THREE.Mesh(waterGeometry, waterMaterial);
  waterMesh.name = 'praca-relogio-pool';
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Dois mostradores de relógio via CanvasTexture, um em cada face da torre.
  const clockTexture = createClockTexture();
  const clockMaterial = new THREE.MeshLambertMaterial({
    map: clockTexture,
    toneMapped: false
  });
  const clockGeometries = [];

  const frontClock = new THREE.PlaneGeometry(3.4, 3.4);
  frontClock.translate(0, 43.2, 2.31);
  clockGeometries.push(frontClock);

  const backClock = new THREE.PlaneGeometry(3.4, 3.4);
  backClock.rotateY(Math.PI);
  backClock.translate(0, 43.2, -2.31);
  clockGeometries.push(backClock);

  const clockMerged = mergeGeometries(clockGeometries, false);
  for (const geometry of clockGeometries) {
    geometry.dispose();
  }

  if (clockMerged) {
    clockMerged.computeBoundingSphere();
    const clockMesh = new THREE.Mesh(clockMerged, clockMaterial);
    clockMesh.name = 'torre-relogio-faces';
    clockMesh.castShadow = false;
    clockMesh.receiveShadow = false;
    group.add(clockMesh);
  }

  scene.add(group);

  const reitoriaCollider = makeCollider(
    REITORIA_ID,
    REITORIA_NAME,
    reitoriaPoints,
    REITORIA_HEIGHT
  );

  const towerCollider = makeCollider(
    TOWER_ID,
    TOWER_NAME,
    [
      { x: -4.5, z: -4.5 },
      { x: 4.5, z: -4.5 },
      { x: 4.5, z: 4.5 },
      { x: -4.5, z: 4.5 }
    ],
    TOWER_HEIGHT
  );

  return { group, extraColliders: [reitoriaCollider, towerCollider] };
}
