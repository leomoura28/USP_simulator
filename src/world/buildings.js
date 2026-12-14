import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEME } from '../render/theme.js';
import { ringToPoints } from './coords.js';
import { isWithinBounds, POLI_BLOCK_BOUNDS } from './scope.js';

const CHUNK_SIZE = 250;
const MAX_CHUNK_MESHES = 19;
const FLOOR_SPACING = 3.4;
const WINDOW_SPACING = 2.6;

const POLI_PATTERN =
  /(administra|civil|el[eé]trica|metal[uú]rgica|mec[aâ]nica|minas|produ[çc][aã]o|bi[eê]nio|hidr[aá]ulica|marchini|alta tens[aã]o|poli|\bcee\b)/i;
const POLI_EXTRA_PATTERN = /(cirquinho|tanque\s+de\s+provas)/i;
const BUTANTAN_PATTERN = /(butantan|vital\s+brazil|hospital)/i;

const CONCRETE_BASE = new THREE.Color(THEME.CONCRETE_BASE);
const CONCRETE_TOP = new THREE.Color(THEME.CONCRETE_TOP);
const BRICK = new THREE.Color(THEME.BRICK);
const TERRACOTTA = new THREE.Color(THEME.TERRACOTTA);
const GLASS = new THREE.Color(THEME.GLASS);

function hashString(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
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

function createShape(rings) {
  const outerXZ = ringToPoints(rings[0]);
  if (outerXZ.length < 3) return null;

  const outer = ensureWinding(
    outerXZ.map((p) => new THREE.Vector2(p.x, -p.z)),
    true
  );
  const shape = new THREE.Shape(outer);

  for (let i = 1; i < rings.length; i += 1) {
    const holeXZ = ringToPoints(rings[i]);
    if (holeXZ.length < 3) continue;
    const hole = ensureWinding(
      holeXZ.map((p) => new THREE.Vector2(p.x, -p.z)),
      false
    );
    shape.holes.push(new THREE.Path(hole));
  }

  return { shape, outerXZ };
}

function chunkKeyFor(x, z, size) {
  return `${Math.floor(x / size)},${Math.floor(z / size)}`;
}

function chooseChunkSize(entries) {
  // Increase the chunk size until the map fits the draw-call budget.
  let size = CHUNK_SIZE;
  while (size < 1000) {
    const keys = new Set(
      entries.map((entry) => chunkKeyFor(entry.centerX, entry.centerZ, size))
    );
    if (keys.size <= MAX_CHUNK_MESHES) return size;
    size += 50;
  }
  return size;
}

function buildingText(props) {
  return [
    props.name,
    props.official_name,
    props.short_name,
    props.alt_name,
    props.operator,
    props.brand,
    props.description,
    props.building
  ]
    .filter(Boolean)
    .join(' ');
}

function isPoliBuilding(props) {
  const text = buildingText(props);
  return POLI_PATTERN.test(text) || POLI_EXTRA_PATTERN.test(text);
}

function pickPalette(props) {
  const id = String(props['@id'] || '');
  const text = buildingText(props);
  const isRetail = props.building === 'retail';
  const isPoli = isPoliBuilding(props);
  const isButantan = BUTANTAN_PATTERN.test(text);

  // A Poli ganha tijolinho em ~40% dos volumes; o restante fica em concreto.
  const useBrick = isRetail || (isPoli && hashString(id) % 5 < 2);

  return { useBrick, isButantan };
}

function writeVertexAttributes(geometry, height, palette) {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const count = position.count;
  const colors = new Float32Array(count * 3);
  const heights = new Float32Array(count);
  const color = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const y = position.getY(i);
    const normalY = normal ? normal.getY(i) : 0;
    const t = Math.max(0, Math.min(1, y / Math.max(height, 1)));

    if (palette.isButantan && normalY > 0.7) {
      color.copy(TERRACOTTA);
    } else if (palette.useBrick) {
      if (normalY > 0.7) {
        color.copy(CONCRETE_TOP);
      } else {
        color.copy(BRICK).multiplyScalar(0.88 + 0.18 * t);
      }
    } else {
      color.copy(CONCRETE_BASE).lerp(CONCRETE_TOP, t);
    }

    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
    heights[i] = height;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute(
    'aBuildingHeight',
    new THREE.BufferAttribute(heights, 1)
  );
}

function createFacadeMaterial() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlassColor = { value: GLASS.clone() };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aBuildingHeight;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vHeightNorm;
varying float vBuildingHeight;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vBuildingHeight = aBuildingHeight;
vHeightNorm = clamp(position.y / max(aBuildingHeight, 1.0), 0.0, 1.0);
vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
vWorldNormal = normalize(mat3(modelMatrix) * normal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uGlassColor;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vHeightNorm;
varying float vBuildingHeight;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
diffuseColor.rgb *= mix(0.86, 1.04, vHeightNorm);

if (abs(vWorldNormal.y) < 0.5 && vBuildingHeight >= 5.0) {
  // Coordenada ao longo da tangente da parede: janelas não esticam em
  // fachadas diagonais (os prédios da USP não ficam alinhados aos eixos).
  float wallU = vWorldPos.x * vWorldNormal.z - vWorldPos.z * vWorldNormal.x;
  float floorPhase = fract((vWorldPos.y - 1.0) / ${FLOOR_SPACING.toFixed(1)});
  float columnPhase = fract(wallU / ${WINDOW_SPACING.toFixed(1)});
  float floorBand = step(0.55, floorPhase) * (1.0 - step(0.88, floorPhase));
  float columnBand = step(0.35, columnPhase) * (1.0 - step(0.80, columnPhase));
  float windowMask = floorBand * columnBand;
  diffuseColor.rgb = mix(diffuseColor.rgb, uGlassColor, 0.7 * windowMask);
}

if (vWorldNormal.y > 0.7) {
  diffuseColor.rgb *= 1.03;
}`
      );
  };

  material.customProgramCacheKey = () => 'usp-building-facade-v1';
  material.name = 'usp-building-facade';

  return material;
}

export function createBuildings(
  scene,
  geojson,
  sunDirection,
  excludedIds = new Set(),
  bounds = POLI_BLOCK_BOUNDS
) {
  // sunDirection fica reservado para o contrato da T04/T07 (iluminação já
  // vem do DirectionalLight compartilhado; o shader herda sombra e fog).
  void sunDirection;

  const group = new THREE.Group();
  group.name = 'buildings';

  const material = createFacadeMaterial();
  const entries = [];
  const colliders = [];

  const features = geojson && Array.isArray(geojson.features) ? geojson.features : [];

  for (const feature of features) {
    const props = feature && feature.properties;
    const geometryData = feature && feature.geometry;
    if (!props || !geometryData) continue;
    if (props.building === undefined && props.highway) continue;
    if (!isPoliBuilding(props)) continue;

    const id = props['@id'];
    if (excludedIds.has(id)) continue;

    const height = Number(props.estimated_height_m);
    if (!Number.isFinite(height) || height <= 0) continue;

    const coordinates = geometryData.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length === 0) continue;

    const shapeData = createShape(coordinates);
    if (!shapeData) continue;

    const { shape, outerXZ } = shapeData;
    let sumX = 0;
    let sumZ = 0;
    for (const point of outerXZ) {
      sumX += point.x;
      sumZ += point.z;
    }
    const centerX = sumX / outerXZ.length;
    const centerZ = sumZ / outerXZ.length;
    if (!isWithinBounds(centerX, centerZ, bounds)) continue;

    let geometry = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: false,
      steps: 1
    });
    geometry.rotateX(-Math.PI / 2);

    if (geometry.index) {
      const nonIndexed = geometry.toNonIndexed();
      geometry.dispose();
      geometry = nonIndexed;
    }
    if (!geometry.getAttribute('normal')) {
      geometry.computeVertexNormals();
    }

    const palette = pickPalette(props);
    writeVertexAttributes(geometry, height, palette);

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const polygonXZ = outerXZ.map(({ x, z }) => {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
      return { x, z };
    });

    entries.push({ geometry, centerX, centerZ });

    colliders.push({
      id,
      name: props.name || null,
      minX,
      maxX,
      minZ,
      maxZ,
      polygonXZ,
      height
    });
  }

  const chunkSize = chooseChunkSize(entries);
  const chunkGeometries = new Map();
  for (const entry of entries) {
    const chunkKey = chunkKeyFor(entry.centerX, entry.centerZ, chunkSize);
    if (!chunkGeometries.has(chunkKey)) {
      chunkGeometries.set(chunkKey, []);
    }
    chunkGeometries.get(chunkKey).push(entry.geometry);
  }

  for (const geometries of chunkGeometries.values()) {
    if (geometries.length === 0) continue;

    const merged = mergeGeometries(geometries, false);
    for (const geometry of geometries) {
      geometry.dispose();
    }
    if (!merged) continue;

    const mesh = new THREE.Mesh(merged, material);
    mesh.name = 'buildings-chunk';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  scene.add(group);

  return { group, colliders };
}
