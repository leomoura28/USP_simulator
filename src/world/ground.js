import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEME } from '../render/theme.js';
import { latLonToXZ, ringToPoints } from './coords.js';
import { POLI_BLOCK_BOUNDS, RAIA_ID } from './scope.js';

const LAWN_BASE = { r: 0x6f, g: 0x8f, b: 0x4a };
const TEXTURE_SIZE = 512;
const RIO_ID = 'way/228275321';
const LOCAL_WATER_BOUNDS = { minX: -950, maxX: 950, minZ: -900, maxZ: 900 };
const RAIA_BORDER_WIDTH = 3;

export let WATER_FEATURES = [];
export let WATER_POLYGONS_XZ = [];

let riverSegments = [];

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

function createLawnTexture(repeatX, repeatY) {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext('2d');
  const random = mulberry32(0x5EED1234);

  ctx.fillStyle = `rgb(${LAWN_BASE.r}, ${LAWN_BASE.g}, ${LAWN_BASE.b})`;
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);

  for (let i = 0; i < 110; i += 1) {
    const x = random() * TEXTURE_SIZE;
    const y = random() * TEXTURE_SIZE;
    const radius = 18 + random() * 88;
    const factor = 0.8 + random() * 0.4;
    const alpha = 0.18 + random() * 0.32;
    drawWrappedBlob(ctx, x, y, radius, factor, alpha, TEXTURE_SIZE);
  }

  for (let i = 0; i < 240; i += 1) {
    const x = random() * TEXTURE_SIZE;
    const y = random() * TEXTURE_SIZE;
    const radius = 4 + random() * 18;
    const factor = 0.72 + random() * 0.56;
    const alpha = 0.16 + random() * 0.34;
    drawWrappedBlob(ctx, x, y, radius, factor, alpha, TEXTURE_SIZE);
  }

  for (let i = 0; i < 18000; i += 1) {
    const x = Math.floor(random() * TEXTURE_SIZE);
    const y = Math.floor(random() * TEXTURE_SIZE);
    const factor = 0.74 + random() * 0.52;
    const color = shadeColor(factor);
    const alpha = 0.12 + random() * 0.26;
    ctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha})`;
    const width = random() < 0.78 ? 1 : 2;
    ctx.fillRect(x, y, width, 1 + Math.floor(random() * 3));
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function ribbonCorners(feature) {
  const dx = feature.x2 - feature.x1;
  const dz = feature.z2 - feature.z1;
  const length = Math.hypot(dx, dz);
  if (length < 1e-5) return [];
  const offsetX = (-dz / length) * feature.halfWidth;
  const offsetZ = (dx / length) * feature.halfWidth;

  return [
    { x: feature.x1 + offsetX, z: feature.z1 + offsetZ },
    { x: feature.x2 + offsetX, z: feature.z2 + offsetZ },
    { x: feature.x2 - offsetX, z: feature.z2 - offsetZ },
    { x: feature.x1 - offsetX, z: feature.z1 - offsetZ }
  ];
}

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

function pointInPolygon(x, z, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    if (
      (a.z > z) !== (b.z > z) &&
      x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

function findFeature(geojson, id) {
  const feature = geojson.features.find(
    (item) => item && item.properties && item.properties['@id'] === id
  );
  if (!feature || !feature.geometry) {
    throw new Error(`Missing required water feature ${id} in world GeoJSON`);
  }
  return feature;
}

function findNamedWaterway(geojson, name) {
  const feature = geojson.features.find(
    (item) =>
      item &&
      item.properties &&
      item.properties.name === name &&
      item.properties.waterway &&
      item.geometry
  );
  if (!feature) {
    throw new Error(`Missing required waterway "${name}" in world GeoJSON`);
  }
  return feature;
}

function ensureWinding(points, counterClockwise) {
  let area = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    area += a.x * b.y - b.x * a.y;
  }
  if ((area > 0) !== counterClockwise) points.reverse();
  return points;
}

function createShape(rings) {
  if (!Array.isArray(rings) || rings.length === 0) return null;
  const outerPoints = ringToPoints(rings[0]);
  if (outerPoints.length < 3) return null;
  const outer = ensureWinding(
    outerPoints.map((point) => new THREE.Vector2(point.x, -point.z)),
    true
  );
  const shape = new THREE.Shape(outer);

  for (let i = 1; i < rings.length; i += 1) {
    const holePoints = ringToPoints(rings[i]);
    if (holePoints.length < 3) continue;
    const hole = ensureWinding(
      holePoints.map((point) => new THREE.Vector2(point.x, -point.z)),
      false
    );
    shape.holes.push(new THREE.Path(hole));
  }

  return { shape, outerPoints };
}

function createPolygonGeometry(rings, y) {
  const shapeData = createShape(rings);
  if (!shapeData) return null;
  const geometry = new THREE.ShapeGeometry(shapeData.shape);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, y, 0);
  return geometry.toNonIndexed();
}

function createRibbonGeometry(feature, y) {
  const corners = ribbonCorners(feature);
  if (corners.length !== 4) return null;
  const [a, b, c, d] = corners;
  const positions = new Float32Array([
    a.x, y, a.z, b.x, y, b.z, c.x, y, c.z,
    a.x, y, a.z, c.x, y, c.z, d.x, y, d.z
  ]);
  const normalY =
    (b.z - a.z) * (c.x - a.x) -
    (b.x - a.x) * (c.z - a.z);
  if (normalY < 0) {
    positions.set([
      a.x, y, a.z, c.x, y, c.z, b.x, y, b.z,
      a.x, y, a.z, d.x, y, d.z, c.x, y, c.z
    ]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function segmentIntersectsLocalBounds(segment) {
  return (
    Math.max(segment.x1, segment.x2) >= LOCAL_WATER_BOUNDS.minX &&
    Math.min(segment.x1, segment.x2) <= LOCAL_WATER_BOUNDS.maxX &&
    Math.max(segment.z1, segment.z2) >= LOCAL_WATER_BOUNDS.minZ &&
    Math.min(segment.z1, segment.z2) <= LOCAL_WATER_BOUNDS.maxZ
  );
}

function lineCoordinates(feature) {
  const geometry = feature.geometry;
  if (geometry.type === 'LineString') return [geometry.coordinates];
  if (geometry.type === 'MultiLineString') return geometry.coordinates;
  throw new Error(`Expected a line geometry for water feature ${feature.properties['@id']}`);
}

function createLineFeatures(feature, defaultWidth) {
  const props = feature.properties || {};
  const rawWidth = Number.parseFloat(String(props.width || '').replace(',', '.'));
  const width = Number.isFinite(rawWidth) && rawWidth > 0 ? rawWidth : defaultWidth;
  const halfWidth = width / 2;
  const segments = [];
  const geometries = [];
  const polygons = [];

  for (const sourceLine of lineCoordinates(feature)) {
    const line =
      props['@id'] === RIO_ID &&
      sourceLine.length > 1 &&
      sourceLine[0][1] < sourceLine[sourceLine.length - 1][1]
        ? sourceLine.slice().reverse()
        : sourceLine;
    const points = line.map(([lon, lat]) => latLonToXZ(lon, lat));
    for (let i = 0; i < points.length - 1; i += 1) {
      const start = points[i];
      const end = points[i + 1];
      const segment = {
        id: props['@id'],
        name: props.name || '',
        x1: start.x,
        z1: start.z,
        x2: end.x,
        z2: end.z,
        halfWidth
      };
      segments.push(segment);
      if (!segmentIntersectsLocalBounds(segment)) continue;
      const corners = ribbonCorners(segment);
      if (corners.length === 4) polygons.push(corners);
      const geometry = createRibbonGeometry(segment, 0.014);
      if (geometry) geometries.push(geometry);
    }
  }

  return { segments, geometries, polygons };
}

function addMergedMesh(scene, geometries, material, name) {
  if (geometries.length === 0) return null;
  const merged = mergeGeometries(geometries, false);
  for (const geometry of geometries) geometry.dispose();
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = name;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function buildWaterData(geojson) {
  if (!geojson || !Array.isArray(geojson.features)) {
    throw new TypeError('createGround requires a GeoJSON FeatureCollection');
  }
  const raia = findFeature(geojson, RAIA_ID);
  if (raia.geometry.type !== 'Polygon') {
    throw new Error(`Expected ${RAIA_ID} to be a Polygon`);
  }
  const rio = findFeature(geojson, RIO_ID);
  const ribeirao = findNamedWaterway(geojson, 'Ribeirão Jaguaré');
  const canal = findNamedWaterway(geojson, 'Canal Tejo');

  const raiaShape = createShape(raia.geometry.coordinates);
  if (!raiaShape) throw new Error(`Invalid polygon geometry for ${RAIA_ID}`);
  const raiaFeature = {
    id: RAIA_ID,
    name: raia.properties.name || 'Raia Olímpica',
    type: 'polygon',
    polygonXZ: raiaShape.outerPoints
  };
  const lineFeatures = [
    createLineFeatures(rio, 90),
    createLineFeatures(ribeirao, 8),
    createLineFeatures(canal, 4)
  ];
  const allSegments = lineFeatures.flatMap((item) => item.segments);
  const river = allSegments.filter((item) => item.id === RIO_ID);

  return {
    raia,
    raiaFeature,
    lineFeatures,
    river
  };
}

export function isInWaterOrEastBank(x, z) {
  for (const polygon of WATER_POLYGONS_XZ) {
    if (pointInPolygon(x, z, polygon)) return true;
  }

  for (const feature of WATER_FEATURES) {
    if (distanceToSegmentSquared(x, z, feature) <= feature.halfWidth ** 2) {
      return true;
    }
  }

  let nearestRiver = null;
  let nearestDistanceSq = Infinity;
  for (const segment of riverSegments) {
    const distanceSq = distanceToSegmentSquared(x, z, segment);
    if (distanceSq < nearestDistanceSq) {
      nearestDistanceSq = distanceSq;
      nearestRiver = segment;
    }
  }
  if (!nearestRiver) return false;

  const dx = nearestRiver.x2 - nearestRiver.x1;
  const dz = nearestRiver.z2 - nearestRiver.z1;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq === 0
    ? 0
    : Math.max(
        0,
        Math.min(
          1,
          ((x - nearestRiver.x1) * dx + (z - nearestRiver.z1) * dz) / lengthSq
        )
      );
  const closestX = nearestRiver.x1 + t * dx;
  const closestZ = nearestRiver.z1 + t * dz;
  const cross = dx * (z - closestZ) - dz * (x - closestX);

  // The river centerline is oriented north-to-south; its right-hand side is
  // the east bank, which is outside the playable USP area.
  return cross <= 0;
}

export function createGround(
  scene,
  worldGeojson,
  { bounds = POLI_BLOCK_BOUNDS, includeOtherWaterways = true } = {}
) {
  const waterData = buildWaterData(worldGeojson);
  const waterLineGeometries = [];
  const pavingGeometries = [];
  const waterPolygons = [waterData.raiaFeature.polygonXZ];

  for (let i = 0; i < waterData.raia.geometry.coordinates.length; i += 1) {
    const ring = ringToPoints(waterData.raia.geometry.coordinates[i]);
    for (let j = 0; j < ring.length; j += 1) {
      const segment = {
        x1: ring[j].x,
        z1: ring[j].z,
        x2: ring[(j + 1) % ring.length].x,
        z2: ring[(j + 1) % ring.length].z,
        halfWidth: RAIA_BORDER_WIDTH / 2
      };
      const border = createRibbonGeometry(segment, 0.012);
      if (border) pavingGeometries.push(border);
    }
  }

  for (const feature of waterData.lineFeatures) {
    if (includeOtherWaterways) {
      waterLineGeometries.push(...feature.geometries);
    } else {
      for (const geometry of feature.geometries) geometry.dispose();
    }
    waterPolygons.push(...feature.polygons);
  }

  WATER_FEATURES = waterData.lineFeatures.flatMap((feature) => feature.segments);
  WATER_POLYGONS_XZ = waterPolygons;
  riverSegments = waterData.river;

  const width = bounds.maxX - bounds.minX;
  const depth = bounds.maxZ - bounds.minZ;
  const texture = createLawnTexture(width / 37.5, depth / 37.5);
  const groundMaterial = new THREE.MeshLambertMaterial({
    map: texture,
    color: 0xffffff,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 4
  });

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    groundMaterial
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(
    (bounds.minX + bounds.maxX) / 2,
    0,
    (bounds.minZ + bounds.maxZ) / 2
  );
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
  const raiaGeometry = createPolygonGeometry(waterData.raia.geometry.coordinates, 0.015);
  if (!raiaGeometry) throw new Error(`Failed to render water polygon ${RAIA_ID}`);
  const raiaMesh = new THREE.Mesh(raiaGeometry, waterMaterial);
  raiaMesh.name = 'raia-olimpica-water';
  raiaMesh.receiveShadow = true;
  scene.add(raiaMesh);
  addMergedMesh(scene, pavingGeometries, pavingMaterial, 'raia-olimpica-border');
  addMergedMesh(scene, waterLineGeometries, waterMaterial, 'osm-waterways');

  return ground;
}
