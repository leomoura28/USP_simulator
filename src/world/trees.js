import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEME } from '../render/theme.js';
import { isInWaterOrEastBank, WATER_FEATURES } from './ground.js';

const TREE_CAPACITY = 1200;
const TARGET_TREES = 1100;
const ROADSIDE_SHARE = 0.58;
const MIN_BUILDING_CLEARANCE = 3.0;
const ROAD_CLEARANCE = 1.4;
const MIN_TREE_SPACING = 2.6;

const ROAD_GRID_SIZE = 32;
const TREE_GRID_SIZE = 4;

const FOLIAGE_COLORS = [
  new THREE.Color(THEME.FOLIAGE_DARK),
  new THREE.Color(THEME.FOLIAGE_MID),
  new THREE.Color(THEME.FOLIAGE_LIGHT)
];

const TRUNK_COLOR = 0x6B5344;

const POLI_PATTERN = /(poli|civil|el[eé]trica|metal[uú]rgica|\bcee\b)/i;
const FFLCH_PATTERN = /(fflch|filosofia|letras|hist[oó]ria|geografia)/i;
const BUTANTAN_ID_PATTERN = /^way\/(?:245697|73947597|715582154)/;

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

function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

function distanceSqToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  if (lengthSq === 0) {
    return (px - ax) ** 2 + (pz - az) ** 2;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lengthSq));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return (px - cx) ** 2 + (pz - cz) ** 2;
}

function pointInPolygon(px, pz, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const xi = polygon[i].x;
    const zi = polygon[i].z;
    const xj = polygon[j].x;
    const zj = polygon[j].z;
    const intersects =
      zi > pz !== zj > pz &&
      px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function distanceSqToPolygon(px, pz, polygon) {
  let minDistanceSq = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const distanceSq = distanceSqToSegment(
      px,
      pz,
      polygon[j].x,
      polygon[j].z,
      polygon[i].x,
      polygon[i].z
    );
    if (distanceSq < minDistanceSq) minDistanceSq = distanceSq;
  }
  return minDistanceSq;
}

function isNearBuilding(x, z, colliders) {
  for (const collider of colliders) {
    if (
      x < collider.minX - MIN_BUILDING_CLEARANCE ||
      x > collider.maxX + MIN_BUILDING_CLEARANCE ||
      z < collider.minZ - MIN_BUILDING_CLEARANCE ||
      z > collider.maxZ + MIN_BUILDING_CLEARANCE
    ) {
      continue;
    }

    if (pointInPolygon(x, z, collider.polygonXZ)) {
      return true;
    }

    if (distanceSqToPolygon(x, z, collider.polygonXZ) < MIN_BUILDING_CLEARANCE ** 2) {
      return true;
    }
  }
  return false;
}

function buildRoadGrid(segments) {
  const grid = new Map();

  for (const segment of segments) {
    const margin = segment.halfWidth + ROAD_CLEARANCE;
    const minCellX = Math.floor((Math.min(segment.x1, segment.x2) - margin) / ROAD_GRID_SIZE);
    const maxCellX = Math.floor((Math.max(segment.x1, segment.x2) + margin) / ROAD_GRID_SIZE);
    const minCellZ = Math.floor((Math.min(segment.z1, segment.z2) - margin) / ROAD_GRID_SIZE);
    const maxCellZ = Math.floor((Math.max(segment.z1, segment.z2) + margin) / ROAD_GRID_SIZE);

    for (let cellX = minCellX; cellX <= maxCellX; cellX += 1) {
      for (let cellZ = minCellZ; cellZ <= maxCellZ; cellZ += 1) {
        const key = `${cellX},${cellZ}`;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(segment);
      }
    }
  }

  return grid;
}

function isNearRoad(x, z, roadGrid) {
  const cellX = Math.floor(x / ROAD_GRID_SIZE);
  const cellZ = Math.floor(z / ROAD_GRID_SIZE);
  const segments = roadGrid.get(`${cellX},${cellZ}`);
  if (!segments) return false;

  for (const segment of segments) {
    const clearance = segment.halfWidth + ROAD_CLEARANCE;
    if (
      distanceSqToSegment(
        x,
        z,
        segment.x1,
        segment.z1,
        segment.x2,
        segment.z2
      ) <
      clearance ** 2
    ) {
      return true;
    }
  }
  return false;
}

function treeKey(cellX, cellZ) {
  return `${cellX},${cellZ}`;
}

function isTooCloseToTree(x, z, treeGrid) {
  const cellX = Math.floor(x / TREE_GRID_SIZE);
  const cellZ = Math.floor(z / TREE_GRID_SIZE);
  const minDistanceSq = MIN_TREE_SPACING ** 2;

  for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
    for (let offsetZ = -1; offsetZ <= 1; offsetZ += 1) {
      const trees = treeGrid.get(treeKey(cellX + offsetX, cellZ + offsetZ));
      if (!trees) continue;
      for (const tree of trees) {
        if ((x - tree.x) ** 2 + (z - tree.z) ** 2 < minDistanceSq) {
          return true;
        }
      }
    }
  }

  return false;
}

function addTreeToGrid(x, z, treeGrid) {
  const cellX = Math.floor(x / TREE_GRID_SIZE);
  const cellZ = Math.floor(z / TREE_GRID_SIZE);
  const key = treeKey(cellX, cellZ);
  if (!treeGrid.has(key)) treeGrid.set(key, []);
  treeGrid.get(key).push({ x, z });
}

function makeRoadsideCandidates(roadSegments, random) {
  const candidates = [];

  for (const segment of roadSegments) {
    if (!segment.isAsphalt || segment.halfWidth < 4.0) continue;

    const dx = segment.x2 - segment.x1;
    const dz = segment.z2 - segment.z1;
    const length = Math.hypot(dx, dz);
    if (length < 4.0) continue;

    const normalX = -dz / length;
    const normalZ = dx / length;
    const tangentX = dx / length;
    const tangentZ = dz / length;
    const count = Math.max(1, Math.round(length / 18));

    for (let i = 0; i < count; i += 1) {
      const along = count === 1
        ? 0.2 + random() * 0.6
        : (i + 0.5) / count + (random() - 0.5) * (0.5 / count);
      const side = random() < 0.5 ? -1 : 1;
      const offset = segment.halfWidth + 2.2 + random() * 2.3;
      const jitter = (random() * 2 - 1) * 1.2;

      candidates.push({
        x: segment.x1 + tangentX * length * along + normalX * offset * side + tangentX * jitter,
        z: segment.z1 + tangentZ * length * along + normalZ * offset * side + tangentZ * jitter
      });
    }
  }

  return candidates;
}

function colliderCenter(collider) {
  return {
    x: (collider.minX + collider.maxX) / 2,
    z: (collider.minZ + collider.maxZ) / 2
  };
}

function makeGroveAnchor(colliders, predicate, count, innerRadius = 0) {
  const matched = colliders.filter(predicate);
  if (matched.length === 0) return null;

  let sumX = 0;
  let sumZ = 0;
  for (const collider of matched) {
    const center = colliderCenter(collider);
    sumX += center.x;
    sumZ += center.z;
  }

  const x = sumX / matched.length;
  const z = sumZ / matched.length;
  let radius = 120;

  for (const collider of matched) {
    const center = colliderCenter(collider);
    const distance = Math.hypot(center.x - x, center.z - z);
    const halfSpan = Math.hypot(
      (collider.maxX - collider.minX) / 2,
      (collider.maxZ - collider.minZ) / 2
    );
    radius = Math.max(radius, distance + halfSpan + 35);
  }

  return {
    x,
    z,
    radius: Math.min(340, radius),
    innerRadius,
    count
  };
}

function makeGroveCandidates(colliders, random) {
  const anchors = [
    { x: 0, z: 0, radius: 165, innerRadius: 42, count: 190 }
  ];

  const poli = makeGroveAnchor(
    colliders,
    (collider) => POLI_PATTERN.test(collider.name || ''),
    240
  );
  if (poli) anchors.push(poli);

  const fflch = makeGroveAnchor(
    colliders,
    (collider) => FFLCH_PATTERN.test(collider.name || ''),
    220
  );
  if (fflch) anchors.push(fflch);

  const butantan = makeGroveAnchor(
    colliders,
    (collider) => BUTANTAN_ID_PATTERN.test(collider.id || ''),
    230
  );
  if (butantan) anchors.push(butantan);

  const candidates = [];

  // Bosques em mancha nas áreas verdes em volta dos blocos.
  for (const anchor of anchors) {
    for (let i = 0; i < anchor.count; i += 1) {
      const angle = random() * Math.PI * 2;
      const minRadius = anchor.innerRadius || 0;
      const radius = minRadius + Math.sqrt(random()) * (anchor.radius - minRadius);
      candidates.push({
        x: anchor.x + Math.cos(angle) * radius,
        z: anchor.z + Math.sin(angle) * radius
      });
    }
  }

  // Fileiras irregulares nas duas margens da Raia Olímpica.
  const raia = WATER_FEATURES[1];
  if (raia) {
    const dx = raia.x2 - raia.x1;
    const dz = raia.z2 - raia.z1;
    const length = Math.hypot(dx, dz);
    const normalX = -dz / length;
    const normalZ = dx / length;
    const tangentX = dx / length;
    const tangentZ = dz / length;
    const rows = Math.max(1, Math.round(length / 16));

    for (const side of [-1, 1]) {
      for (let i = 0; i < rows; i += 1) {
        const along = (i + 0.5) / rows + (random() - 0.5) * (0.6 / rows);
        const offset = raia.halfWidth + 7 + random() * 22;
        const jitter = (random() * 2 - 1) * 2.4;
        candidates.push({
          x: raia.x1 + tangentX * length * along + normalX * offset * side + tangentX * jitter,
          z: raia.z1 + tangentZ * length * along + normalZ * offset * side + tangentZ * jitter
        });
      }
    }
  }

  return candidates;
}

function acceptCandidates(candidates, maxCount, colliders, roadGrid, treeGrid) {
  const accepted = [];

  for (const candidate of candidates) {
    if (accepted.length >= maxCount) break;

    const { x, z } = candidate;
    if (isInWaterOrEastBank(x, z)) continue;
    if (isNearBuilding(x, z, colliders)) continue;
    if (isNearRoad(x, z, roadGrid)) continue;
    if (isTooCloseToTree(x, z, treeGrid)) continue;

    accepted.push(candidate);
    addTreeToGrid(x, z, treeGrid);
  }

  return accepted;
}

function createCanopyGeometry() {
  const lobes = [
    { radius: 1.9, scaleY: 0.72, x: 0, y: 3.95, z: 0 },
    { radius: 1.45, scaleY: 0.76, x: 1.05, y: 4.6, z: 0.28 },
    { radius: 1.22, scaleY: 0.82, x: -0.62, y: 5.3, z: -0.4 }
  ];

  const geometries = lobes.map((lobe) => {
    let geometry = new THREE.IcosahedronGeometry(lobe.radius, 1);
    if (geometry.index) {
      const nonIndexed = geometry.toNonIndexed();
      geometry.dispose();
      geometry = nonIndexed;
    }
    geometry.scale(1, lobe.scaleY, 1);
    geometry.translate(lobe.x, lobe.y, lobe.z);
    return geometry;
  });

  const merged = mergeGeometries(geometries, false);
  for (const geometry of geometries) {
    geometry.dispose();
  }

  if (!merged) return null;

  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

function pickCanopyColor(random, target) {
  const t = (random() + random()) * 0.5;
  if (t < 0.5) {
    target.copy(FOLIAGE_COLORS[0]).lerp(FOLIAGE_COLORS[1], t * 2);
  } else {
    target.copy(FOLIAGE_COLORS[1]).lerp(FOLIAGE_COLORS[2], (t - 0.5) * 2);
  }
  return target;
}

export function createTrees(scene, buildingColliders, roadSegments) {
  const random = mulberry32(42);
  const colliders = Array.isArray(buildingColliders) ? buildingColliders : [];
  const segments = Array.isArray(roadSegments) ? roadSegments : [];

  const trunkGeometry = new THREE.CylinderGeometry(0.18, 0.30, 3.2, 6);
  trunkGeometry.translate(0, 1.6, 0);
  const trunkMaterial = new THREE.MeshLambertMaterial({ color: TRUNK_COLOR });
  const trunkMesh = new THREE.InstancedMesh(
    trunkGeometry,
    trunkMaterial,
    TREE_CAPACITY
  );
  trunkMesh.name = 'trees-trunk';
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  trunkMesh.count = 0;
  trunkMesh.frustumCulled = false;

  const canopyGeometry = createCanopyGeometry();
  const canopyMaterial = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    flatShading: true
  });
  const canopyMesh = new THREE.InstancedMesh(
    canopyGeometry,
    canopyMaterial,
    TREE_CAPACITY
  );
  canopyMesh.name = 'trees-canopy';
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = true;
  canopyMesh.count = 0;
  canopyMesh.frustumCulled = false;

  const roadGrid = buildRoadGrid(segments);
  const treeGrid = new Map();

  const roadsideCandidates = shuffle(makeRoadsideCandidates(segments, random), random);
  const groveCandidates = shuffle(makeGroveCandidates(colliders, random), random);

  const roadsideTarget = Math.round(TARGET_TREES * ROADSIDE_SHARE);
  const roadside = acceptCandidates(
    roadsideCandidates,
    roadsideTarget,
    colliders,
    roadGrid,
    treeGrid
  );
  const grove = acceptCandidates(
    groveCandidates,
    TARGET_TREES - roadside.length,
    colliders,
    roadGrid,
    treeGrid
  );

  const trees = roadside.concat(grove).slice(0, TREE_CAPACITY);
  const placed = trees.length;
  const dummy = new THREE.Object3D();
  const canopyColor = new THREE.Color();

  for (let i = 0; i < placed; i += 1) {
    const tree = trees[i];
    const scale = 0.75 + random() * 0.7;

    dummy.position.set(tree.x, 0, tree.z);
    dummy.rotation.set(0, random() * Math.PI * 2, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();

    trunkMesh.setMatrixAt(i, dummy.matrix);
    canopyMesh.setMatrixAt(i, dummy.matrix);
    canopyMesh.setColorAt(i, pickCanopyColor(random, canopyColor));
  }

  trunkMesh.count = placed;
  canopyMesh.count = placed;
  trunkMesh.instanceMatrix.needsUpdate = true;
  canopyMesh.instanceMatrix.needsUpdate = true;
  if (canopyMesh.instanceColor) {
    canopyMesh.instanceColor.needsUpdate = true;
  }
  trunkMesh.computeBoundingSphere();
  canopyMesh.computeBoundingSphere();

  const group = new THREE.Group();
  group.name = 'trees';
  group.add(trunkMesh);
  group.add(canopyMesh);
  scene.add(group);

  return { group, trunkMesh, canopyMesh, placed };
}
