import * as THREE from 'three';
import { THEME } from '../render/theme.js';
import { latLonToXZ } from '../world/coords.js';
import { isDrivableHighway } from '../world/roads.js';

const PORTARIA_POSITION = latLonToXZ(-46.72995, -23.55190);

function findRoadRotation(geojson) {
  let nearestDistanceSq = Infinity;
  let nearestDirection = null;
  let nearestPoint = null;

  for (const feature of geojson.features) {
    const properties = feature && feature.properties;
    const geometry = feature && feature.geometry;
    if (!properties || !geometry || !isDrivableHighway(properties.highway)) continue;
    if (geometry.type !== 'LineString') continue;

    const coordinates = geometry.coordinates || [];
    for (let i = 0; i < coordinates.length - 1; i += 1) {
      const start = latLonToXZ(coordinates[i][0], coordinates[i][1]);
      const end = latLonToXZ(coordinates[i + 1][0], coordinates[i + 1][1]);
      const dx = end.x - start.x;
      const dz = end.z - start.z;
      const lengthSq = dx * dx + dz * dz;
      if (lengthSq === 0) continue;

      const t = Math.max(
        0,
        Math.min(
          1,
          ((PORTARIA_POSITION.x - start.x) * dx +
            (PORTARIA_POSITION.z - start.z) * dz) /
            lengthSq
        )
      );
      const distanceSq =
        (PORTARIA_POSITION.x - (start.x + t * dx)) ** 2 +
        (PORTARIA_POSITION.z - (start.z + t * dz)) ** 2;
      if (distanceSq < nearestDistanceSq) {
        nearestDistanceSq = distanceSq;
        nearestDirection = { dx, dz };
        nearestPoint = {
          x: start.x + t * dx,
          z: start.z + t * dz
        };
      }
    }
  }

  if (!nearestDirection) {
    throw new Error('Could not find a drivable road near Portaria 2');
  }

  return {
    rotation: Math.atan2(-nearestDirection.dx, -nearestDirection.dz),
    position: nearestPoint
  };
}

function createSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 144;
  const context = canvas.getContext('2d');
  const blue = `#${THEME.USP_BLUE.toString(16).padStart(6, '0')}`;

  context.fillStyle = '#F6F1E7';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = blue;
  context.lineWidth = 12;
  context.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
  context.fillStyle = blue;
  context.font = 'bold 68px "Archivo", "Sora", Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('PORTARIA 2 / POLI', canvas.width / 2, canvas.height / 2 + 3);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createPortaria2(scene, worldGeojson) {
  if (!worldGeojson || !Array.isArray(worldGeojson.features)) {
    throw new TypeError('createPortaria2 requires a GeoJSON FeatureCollection');
  }

  const group = new THREE.Group();
  group.name = 'landmark-portaria-2';
  const roadAlignment = findRoadRotation(worldGeojson);
  group.position.set(roadAlignment.position.x, 0, roadAlignment.position.z);
  group.rotation.y = roadAlignment.rotation;

  const concrete = new THREE.MeshLambertMaterial({ color: THEME.CONCRETE_TOP });
  const darkConcrete = new THREE.MeshLambertMaterial({ color: THEME.CONCRETE_BASE });
  const signMaterial = new THREE.MeshLambertMaterial({
    map: createSignTexture(),
    toneMapped: false
  });

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(24, 0.75, 4), concrete);
  canopy.position.set(0, 5.8, 0);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  group.add(canopy);

  for (const x of [-10.5, 10.5]) {
    const column = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.4, 0.65), darkConcrete);
    column.position.set(x, 2.7, 0);
    column.castShadow = true;
    column.receiveShadow = true;
    group.add(column);
  }

  const sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.9), signMaterial);
  sign.position.set(0, 7.25, 2.06);
  group.add(sign);

  scene.add(group);
  return { group, extraColliders: [] };
}
