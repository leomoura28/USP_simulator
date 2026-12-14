import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEME } from '../render/theme.js';
import { latLonToXZ, ringToPoints } from './coords.js';
import { clipPolygonRingsToBounds, POLI_BLOCK_BOUNDS } from './scope.js';

const PARKING_SURFACE_Y = 0.04;
const PARKING_MARKING_Y = 0.06;
const MARKING_WIDTH = 0.075;
const STALL_WIDTH = 2.5;
const STALL_DEPTH = 5;
const AISLE_WIDTH = 5.5;
const EDGE_PADDING = 0.4;

function getPolygons(geometry) {
  if (geometry.type === 'Polygon') return [geometry.coordinates];
  if (geometry.type === 'MultiPolygon') return geometry.coordinates;
  return [];
}

function pointInRing(point, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i];
    const b = ring[j];
    if (
      (a.z > point.z) !== (b.z > point.z) &&
      point.x < ((b.x - a.x) * (point.z - a.z)) / (b.z - a.z) + a.x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

function pointInPolygon(point, rings) {
  return (
    rings.length > 0 &&
    pointInRing(point, rings[0]) &&
    !rings.slice(1).some((ring) => pointInRing(point, ring))
  );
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
  if ((signedArea(points) > 0) !== counterClockwise) points.reverse();
  return points;
}

function createPolygonGeometry(rings, y) {
  if (rings.length === 0 || rings[0].length < 3) return null;

  const outer = ensureWinding(
    rings[0].map(({ x, z }) => new THREE.Vector2(x, -z)),
    true
  );
  const shape = new THREE.Shape(outer);
  for (let i = 1; i < rings.length; i += 1) {
    if (rings[i].length < 3) continue;
    shape.holes.push(
      new THREE.Path(
        ensureWinding(
          rings[i].map(({ x, z }) => new THREE.Vector2(x, -z)),
          false
        )
      )
    );
  }

  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, y, 0);
  return geometry.toNonIndexed();
}

function createStripGeometry(start, end) {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dz);
  if (length < 0.1) return null;

  const offsetX = (-dz / length) * MARKING_WIDTH / 2;
  const offsetZ = (dx / length) * MARKING_WIDTH / 2;
  const positions = new Float32Array([
    start.x + offsetX, PARKING_MARKING_Y, start.z + offsetZ,
    end.x + offsetX, PARKING_MARKING_Y, end.z + offsetZ,
    start.x - offsetX, PARKING_MARKING_Y, start.z - offsetZ,
    end.x - offsetX, PARKING_MARKING_Y, end.z - offsetZ
  ]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

function getFrame(points) {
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

  const angle = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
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

  return { cx, cz, angle, minU, maxU, minV, maxV };
}

function localToWorld(frame, u, v) {
  const cos = Math.cos(frame.angle);
  const sin = Math.sin(frame.angle);
  return {
    x: frame.cx + u * cos - v * sin,
    z: frame.cz + u * sin + v * cos
  };
}

function getFeatureRings(polygonCoordinates) {
  return polygonCoordinates.map((ring) => ringToPoints(ring));
}

function getCenter(points) {
  const center = { x: 0, z: 0 };
  for (const point of points) {
    center.x += point.x / points.length;
    center.z += point.z / points.length;
  }
  return center;
}

function createStallMarkings(rings, spaces, geometries) {
  const outer = rings[0];
  if (outer.length < 4) return 0;

  const frame = getFrame(outer);
  const explicitSpaceCenters = spaces
    .filter((space) => pointInPolygon(space.center, rings))
    .map((space) => space.center);

  let count = 0;
  const minU = frame.minU + EDGE_PADDING;
  const maxU = frame.maxU - EDGE_PADDING;
  const maxV = frame.maxV - EDGE_PADDING;

  for (
    let v = frame.minV + EDGE_PADDING;
    v + STALL_DEPTH <= maxV;
    v += STALL_DEPTH + AISLE_WIDTH
  ) {
    for (let u = minU; u + STALL_WIDTH <= maxU; u += STALL_WIDTH) {
      const corners = [
        localToWorld(frame, u, v),
        localToWorld(frame, u + STALL_WIDTH, v),
        localToWorld(frame, u + STALL_WIDTH, v + STALL_DEPTH),
        localToWorld(frame, u, v + STALL_DEPTH)
      ];
      if (!corners.every((corner) => pointInPolygon(corner, rings))) continue;
      const center = {
        x: corners.reduce((sum, point) => sum + point.x / corners.length, 0),
        z: corners.reduce((sum, point) => sum + point.z / corners.length, 0)
      };
      if (
        explicitSpaceCenters.some(
          (space) => Math.hypot(space.x - center.x, space.z - center.z) < 1.8
        )
      ) {
        continue;
      }

      for (const [start, end] of [
        [corners[0], corners[3]],
        [corners[1], corners[2]],
        [corners[3], corners[2]]
      ]) {
        const geometry = createStripGeometry(start, end);
        if (geometry) geometries.push(geometry);
      }
      count += 1;
    }
  }

  return count;
}

function createParkingSpaceMarkings(spaces, geometries) {
  for (const space of spaces) {
    const rings = space.rings;
    for (let i = 0; i < rings[0].length; i += 1) {
      const geometry = createStripGeometry(
        rings[0][i],
        rings[0][(i + 1) % rings[0].length]
      );
      if (geometry) geometries.push(geometry);
    }
  }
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

export function createParking(scene, geojson, bounds = POLI_BLOCK_BOUNDS) {
  if (!geojson || !Array.isArray(geojson.features)) {
    throw new TypeError('createParking requires a GeoJSON FeatureCollection');
  }

  const parkingAreas = [];
  const parkingSpaces = [];
  for (const feature of geojson.features) {
    const properties = feature?.properties;
    const geometry = feature?.geometry;
    if (!properties || !geometry) continue;

    if (properties.amenity === 'parking_space') {
      for (const coordinates of getPolygons(geometry)) {
        const rings = clipPolygonRingsToBounds(
          getFeatureRings(coordinates),
          bounds
        );
        if (!rings[0] || rings[0].length < 4) continue;
        const center = getCenter(rings[0]);
        parkingSpaces.push({ center, rings });
      }
      continue;
    }

    if (
      properties.amenity !== 'parking' &&
      properties.landuse !== 'parking'
    ) {
      continue;
    }
    if (properties.parking && properties.parking !== 'surface') continue;

    for (const coordinates of getPolygons(geometry)) {
      const rings = clipPolygonRingsToBounds(
        getFeatureRings(coordinates),
        bounds
      );
      if (!rings[0] || rings[0].length < 4) continue;
      parkingAreas.push(rings);
    }
  }

  const surfaceGeometries = [];
  const markingGeometries = [];
  let markedSpaces = 0;
  for (const rings of parkingAreas) {
    const surface = createPolygonGeometry(rings, PARKING_SURFACE_Y);
    if (surface) surfaceGeometries.push(surface);
    markedSpaces += createStallMarkings(rings, parkingSpaces, markingGeometries);
  }
  createParkingSpaceMarkings(parkingSpaces, markingGeometries);
  markedSpaces += parkingSpaces.length;

  const surfaceMesh = addMergedMesh(
    scene,
    surfaceGeometries,
    new THREE.MeshLambertMaterial({ color: THEME.ASPHALT }),
    'parking-surfaces'
  );
  const markingsMesh = addMergedMesh(
    scene,
    markingGeometries,
    new THREE.MeshBasicMaterial({ color: THEME.CONCRETE_TOP }),
    'parking-markings'
  );

  return {
    surfaceMesh,
    markingsMesh,
    lotCount: parkingAreas.length,
    markedSpaces
  };
}
