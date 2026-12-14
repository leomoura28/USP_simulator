import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEME } from '../render/theme.js';
import { latLonToXZ, ringToPoints } from './coords.js';
import {
  clipPolygonRingsToBounds,
  clipSegmentToBounds,
  RAIA_PATH_ID
} from './scope.js';

const ASPHALT_WIDTHS = {
  motorway: 14,
  motorway_link: 11,
  trunk: 14,
  trunk_link: 11,
  primary: 11,
  primary_link: 11,
  secondary: 11,
  secondary_link: 11,
  tertiary: 8.5,
  tertiary_link: 8.5,
  unclassified: 8.5,
  residential: 8.5,
  busway: 8.5,
  service: 5.5,
  living_street: 5.5
};

const PAVED_SURFACES = new Set(['paving_stones', 'concrete', 'sett']);
const DRIVABLE_HIGHWAYS = new Set([
  'motorway',
  'motorway_link',
  'trunk',
  'trunk_link',
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'unclassified',
  'residential',
  'living_street',
  'service',
  'busway',
  'road'
]);

const PATH_WIDTH = 3.0;
const MIN_SEGMENT_LENGTH = 0.05;

export function isDrivableHighway(highway) {
  return DRIVABLE_HIGHWAYS.has(highway);
}

function getRoadStyle(highway, surface) {
  const isPavingSurface =
    PAVED_SURFACES.has(surface) || surface?.startsWith('concrete:');
  const isAsphalt = isPavingSurface
    ? false
    : surface === 'asphalt' || Object.prototype.hasOwnProperty.call(ASPHALT_WIDTHS, highway);
  const isDrivable = isDrivableHighway(highway);

  return {
    width: ASPHALT_WIDTHS[highway] || PATH_WIDTH,
    isAsphalt,
    isDrivable,
    y: isAsphalt ? 0.03 : 0.034
  };
}

function createSegmentGeometry(p1, p2, halfWidth, y) {
  const dx = p2.x - p1.x;
  const dz = p2.z - p1.z;
  const length = Math.hypot(dx, dz);
  if (length < MIN_SEGMENT_LENGTH) return null;

  const offsetX = (-dz / length) * halfWidth;
  const offsetZ = (dx / length) * halfWidth;

  // a, b = bordas em p1; c, d = bordas em p2.
  const positions = new Float32Array([
    p1.x + offsetX, y, p1.z + offsetZ,
    p1.x - offsetX, y, p1.z - offsetZ,
    p2.x + offsetX, y, p2.z + offsetZ,
    p2.x - offsetX, y, p2.z - offsetZ
  ]);

  const normals = new Float32Array([
    0, 1, 0,
    0, 1, 0,
    0, 1, 0,
    0, 1, 0
  ]);

  const uvs = new Float32Array([
    0, 0,
    1, 0,
    0, 1,
    1, 1
  ]);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex([0, 2, 1, 1, 2, 3]);

  return geometry.toNonIndexed();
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

function createPolygonGeometry(rings, y, bounds = null) {
  if (!Array.isArray(rings) || rings.length === 0) return null;

  const worldRings = rings.map((ring) => ringToPoints(ring));
  const clippedRings = bounds
    ? clipPolygonRingsToBounds(worldRings, bounds)
    : worldRings;
  if (clippedRings.length === 0) return null;

  const outerXZ = clippedRings[0];
  if (outerXZ.length < 3) return null;

  const outer = ensureWinding(
    outerXZ.map((p) => new THREE.Vector2(p.x, -p.z)),
    true
  );
  const shape = new THREE.Shape(outer);

  for (let i = 1; i < clippedRings.length; i += 1) {
    const holeXZ = clippedRings[i];
    if (holeXZ.length < 3) continue;
    const hole = ensureWinding(
      holeXZ.map((p) => new THREE.Vector2(p.x, -p.z)),
      false
    );
    shape.holes.push(new THREE.Path(hole));
  }

  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, y, 0);

  return geometry.toNonIndexed();
}

function buildRoadMesh(scene, geometries, color) {
  if (geometries.length === 0) return null;

  const merged = mergeGeometries(geometries, false);
  for (const geometry of geometries) {
    geometry.dispose();
  }
  if (!merged) return null;

  const isPath = color === THEME.PAVING;
  const material = new THREE.MeshLambertMaterial({
    color,
    polygonOffset: true,
    polygonOffsetFactor: isPath ? -1 : 0,
    polygonOffsetUnits: isPath ? -2 : 0
  });
  const mesh = new THREE.Mesh(merged, material);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

export function createRoads(
  scene,
  geojson,
  { bounds = null, keepFeatureIds = [RAIA_PATH_ID] } = {}
) {
  const asphaltGeometries = [];
  const pathGeometries = [];
  const roadSegments = [];
  const preservedIds = new Set(keepFeatureIds);

  const features = geojson && Array.isArray(geojson.features) ? geojson.features : [];

  for (const feature of features) {
    const props = feature && feature.properties;
    const highway = props && props.highway;
    if (!highway || !feature.geometry) continue;

    const style = getRoadStyle(highway, props.surface);
    const halfWidth = style.width / 2;
    const geometryType = feature.geometry.type;
    const featureId = props['@id'];
    const preserveFeature = preservedIds.has(featureId);

    if (geometryType === 'LineString' || geometryType === 'MultiLineString') {
      const lines = geometryType === 'LineString'
        ? [feature.geometry.coordinates || []]
        : feature.geometry.coordinates || [];
      const targetGeometries = style.isAsphalt ? asphaltGeometries : pathGeometries;

      for (const coordinates of lines) {
        for (let i = 0; i < coordinates.length - 1; i += 1) {
          let p1 = latLonToXZ(coordinates[i][0], coordinates[i][1]);
          let p2 = latLonToXZ(coordinates[i + 1][0], coordinates[i + 1][1]);
          if (bounds && !preserveFeature) {
            const clipped = clipSegmentToBounds(p1, p2, bounds);
            if (!clipped) continue;
            p1 = clipped.start;
            p2 = clipped.end;
          }

          const length = Math.hypot(p2.x - p1.x, p2.z - p1.z);
          if (length < MIN_SEGMENT_LENGTH) continue;

          const segmentGeometry = createSegmentGeometry(p1, p2, halfWidth, style.y);
          if (!segmentGeometry) continue;

          targetGeometries.push(segmentGeometry);
          roadSegments.push({
            id: featureId,
            x1: p1.x,
            z1: p1.z,
            x2: p2.x,
            z2: p2.z,
            halfWidth,
            isAsphalt: style.isAsphalt,
            isDrivable: style.isDrivable,
            highway
          });
        }
      }
    } else if (geometryType === 'Polygon') {
      const polygonGeometry = createPolygonGeometry(
        feature.geometry.coordinates,
        style.y,
        bounds && !preserveFeature ? bounds : null
      );
      if (polygonGeometry) {
        (style.isAsphalt ? asphaltGeometries : pathGeometries).push(polygonGeometry);
      }
    }
  }

  const roadMesh = buildRoadMesh(scene, asphaltGeometries, THEME.ASPHALT);
  const pathMesh = buildRoadMesh(scene, pathGeometries, THEME.PAVING);

  return { roadMesh, pathMesh, roadSegments };
}
