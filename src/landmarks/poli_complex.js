import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEME } from '../render/theme.js';
import { latLonToXZ } from '../world/coords.js';
import { isWithinBounds, POLI_BLOCK_BOUNDS } from '../world/scope.js';

const PILOTIS_HEIGHT = 3.2;

const POLI_BUILDINGS = [
  {
    id: 'way/158960183',
    name: 'Engenharia Civil e Ambiental',
    height: 8.5,
    ring: [
      [-46.7312267, -23.554317],
      [-46.7310903, -23.5540832],
      [-46.7312582, -23.5540008],
      [-46.7317685, -23.5537504],
      [-46.731885, -23.5539499],
      [-46.7319798, -23.5541122],
      [-46.7317119, -23.5542436],
      [-46.7317514, -23.5543111],
      [-46.7317616, -23.5543286],
      [-46.7320133, -23.554205],
      [-46.7326082, -23.5552231],
      [-46.7319313, -23.5555555],
      [-46.7317099, -23.5551765],
      [-46.731365, -23.5545863],
      [-46.7313415, -23.554546],
      [-46.7316268, -23.5544059],
      [-46.7315677, -23.5543047],
      [-46.7312971, -23.5544375],
      [-46.7312426, -23.554344],
      [-46.7312267, -23.554317]
    ]
  },
  {
    id: 'way/158960184',
    name: 'Engenharia Elétrica',
    height: 12.0,
    ring: [
      [-46.7296516, -23.557724],
      [-46.7300682, -23.557521],
      [-46.7298129, -23.5570795],
      [-46.7297998, -23.5570569],
      [-46.7297885, -23.5570375],
      [-46.7296831, -23.5570888],
      [-46.7295819, -23.5571381],
      [-46.7295752, -23.5571265],
      [-46.7294601, -23.5569254],
      [-46.7294426, -23.5568971],
      [-46.7295286, -23.556854],
      [-46.7295377, -23.5568684],
      [-46.7295932, -23.5568414],
      [-46.7296022, -23.5568562],
      [-46.7304346, -23.5564509],
      [-46.7305564, -23.5566635],
      [-46.7299322, -23.5569675],
      [-46.7299333, -23.5569702],
      [-46.7302079, -23.5568361],
      [-46.7302186, -23.5568549],
      [-46.7304278, -23.5567529],
      [-46.730585, -23.5570274],
      [-46.7306812, -23.5571947],
      [-46.7304753, -23.5572995],
      [-46.730484, -23.5573112],
      [-46.7303467, -23.5573735],
      [-46.7302061, -23.5574454],
      [-46.7302108, -23.5574515],
      [-46.7309018, -23.5571147],
      [-46.7310235, -23.5573268],
      [-46.7309792, -23.5573484],
      [-46.7305769, -23.5575445],
      [-46.7305375, -23.5575637],
      [-46.7301253, -23.5577646],
      [-46.7300786, -23.5577874],
      [-46.729976, -23.5578373],
      [-46.7297733, -23.5579361],
      [-46.7297199, -23.5578429],
      [-46.7296945, -23.5577986],
      [-46.7296571, -23.5577334],
      [-46.7296516, -23.557724]
    ]
  },
  {
    id: 'way/158960185',
    name: 'Engenharia Metalúrgica e de Materiais',
    height: 8.98,
    ring: [
      [-46.7310801, -23.5519513],
      [-46.7315404, -23.5527486],
      [-46.7311803, -23.5529252],
      [-46.7310304, -23.5526655],
      [-46.7307201, -23.5521279]
    ]
  }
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

function footprintFrame(points) {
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

  return { cx, cz, alpha, length: maxU - minU, depth: maxV - minV };
}

function localToWorld(cx, cz, rotY, lx, lz) {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return {
    x: cx + lx * cos + lz * sin,
    z: cz - lx * sin + lz * cos
  };
}

function getBienioBuilding(geojson) {
  const feature = geojson?.features?.find(
    (item) => item?.properties?.['@id'] === 'way/147219057'
  );
  const geometry = feature?.geometry;
  if (!geometry || geometry.type !== 'Polygon' || !geometry.coordinates?.[0]) {
    throw new Error('Missing Polygon geometry for Biênio (way/147219057)');
  }
  const height = Number(feature.properties.estimated_height_m);
  if (!Number.isFinite(height) || height <= 0) {
    throw new Error('Invalid height for Biênio (way/147219057)');
  }

  return {
    id: 'way/147219057',
    name: feature.properties.name || 'Biênio',
    height,
    ring: geometry.coordinates[0],
    staircase: true
  };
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

function buildPoliBuilding(building, geometries) {
  const points = ringToXZ(building.ring);
  const frame = footprintFrame(points);
  const rotY = -frame.alpha;
  const height = building.height;
  const mainH = height - PILOTIS_HEIGHT;
  const floors = Math.max(1, Math.round(mainH / 3.2));
  const floorH = mainH / floors;

  // Volume principal em tijolinho, com platibanda e topo em concreto claro.
  geometries.push(
    extrudeFootprint(points, mainH, PILOTIS_HEIGHT, {
      color: THEME.BRICK,
      topColor: THEME.CONCRETE_TOP,
      bottomColor: THEME.CONCRETE_BASE,
      gradientHeight: height
    })
  );

  // Térreo recuado de vidro, criando a leitura de pilotis sob o bloco.
  geometries.push(
    extrudeFootprint(points, PILOTIS_HEIGHT, 0, {
      scale: 0.955,
      color: THEME.GLASS,
      topColor: THEME.GLASS,
      bottomColor: THEME.CONCRETE_BASE
    })
  );

  // Pilares de concreto no perímetro.
  for (const column of perimeterSamples(points, 11)) {
    geometries.push(
      makeBox(
        0.62,
        PILOTIS_HEIGHT,
        0.62,
        column.x,
        PILOTIS_HEIGHT / 2,
        column.z,
        THEME.CONCRETE_TOP
      )
    );
  }

  // Faixas horizontais de concreto entre os pavimentos.
  for (let i = 1; i < floors; i += 1) {
    const bandY = PILOTIS_HEIGHT + i * floorH;
    geometries.push(
      extrudeFootprint(points, 0.22, bandY, {
        scale: 1.008,
        color: THEME.CONCRETE_TOP,
        topColor: THEME.CONCRETE_TOP,
        bottomColor: THEME.CONCRETE_TOP
      })
    );
  }

  // Beiral saliente de cobertura.
  geometries.push(
    extrudeFootprint(points, 0.7, height - 0.3, {
      scale: 1.025,
      color: THEME.CONCRETE_TOP,
      topColor: THEME.CONCRETE_TOP,
      bottomColor: THEME.CONCRETE_BASE
    })
  );

  // Costelas verticais de concreto que quebram a fachada de tijolinho.
  for (const fin of perimeterSamples(points, 14)) {
    geometries.push(
      makeBox(
        0.4,
        mainH,
        0.4,
        fin.x,
        PILOTIS_HEIGHT + mainH / 2,
        fin.z,
        THEME.CONCRETE_TOP
      )
    );
  }

  // Volume técnico discreto no topo, alinhado ao eixo do bloco.
  geometries.push(
    makeBox(
      12,
      1.6,
      7,
      frame.cx,
      height + 0.8,
      frame.cz,
      THEME.CONCRETE_TOP,
      rotY
    )
  );

  if (building.staircase) {
    const stairCount = 8;
    const stepRun = 0.8;
    const stepRise = PILOTIS_HEIGHT / stairCount;
    const stairWidth = Math.min(12, frame.length * 0.55);

    for (let i = 0; i < stairCount; i += 1) {
      const localZ = frame.depth / 2 + (stairCount - i - 0.5) * stepRun;
      const position = localToWorld(frame.cx, frame.cz, rotY, 0, localZ);
      geometries.push(
        makeBox(
          stairWidth,
          stepRise * (i + 1),
          stepRun,
          position.x,
          (stepRise * (i + 1)) / 2,
          position.z,
          THEME.CONCRETE_TOP,
          rotY
        )
      );
    }
  }
}

export function createPoliComplex(
  scene,
  buildingsGeojson,
  bounds = POLI_BLOCK_BOUNDS
) {
  if (!buildingsGeojson || !Array.isArray(buildingsGeojson.features)) {
    throw new TypeError('createPoliComplex requires the buildings GeoJSON');
  }

  const geometries = [];
  const extraColliders = [];

  for (const building of [...POLI_BUILDINGS, getBienioBuilding(buildingsGeojson)]) {
    const points = ringToXZ(building.ring);
    const center = points.reduce(
      (sum, point) => ({ x: sum.x + point.x, z: sum.z + point.z }),
      { x: 0, z: 0 }
    );
    center.x /= points.length;
    center.z /= points.length;
    if (!isWithinBounds(center.x, center.z, bounds)) continue;

    buildPoliBuilding(building, geometries);
    extraColliders.push(
      makeCollider(building.id, building.name, points, building.height)
    );
  }

  const merged = geometries.length
    ? mergeGeometries(geometries, false)
    : null;
  for (const geometry of geometries) {
    geometry.dispose();
  }

  const group = new THREE.Group();
  group.name = 'landmark-poli';

  if (merged) {
    merged.computeBoundingSphere();
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = 'poli-complex-structure';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  scene.add(group);

  return { group, extraColliders };
}
