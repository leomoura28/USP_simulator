import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { latLonToXZ } from '../world/coords.js';

const BODY_COLOR = 0xE6E1D6;
const GLASS_COLOR = 0x8ECAE6;
const RUBBER_COLOR = 0x292B2D;
const RIM_COLOR = 0xC6BFB0;

function createMaterial(color, options = {}) {
  return new THREE.MeshLambertMaterial({ color, ...options });
}

function addRoundedBox(parent, size, radius, material, position) {
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(size.x, size.y, size.z, 3, radius),
    material
  );
  mesh.position.copy(position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addBox(parent, size, material, position) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(size.x, size.y, size.z),
    material
  );
  mesh.position.copy(position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addWheel(parent, x, z, tireMaterial, rimMaterial) {
  const wheel = new THREE.Group();
  wheel.position.set(x, 0.4, z);
  parent.add(wheel);

  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, 0.24, 12),
    tireMaterial
  );
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  const hubcap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.025, 12),
    rimMaterial
  );
  hubcap.rotation.z = Math.PI / 2;
  hubcap.position.x = x < 0 ? -0.13 : 0.13;
  hubcap.castShadow = true;
  wheel.add(hubcap);

  return wheel;
}

function addHeadlight(parent, x, material) {
  const headlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 12, 8),
    material
  );
  headlight.position.set(x, 0.86, -1.81);
  headlight.scale.z = 0.45;
  headlight.castShadow = true;
  parent.add(headlight);
}

function addRoofLadder(parent, material) {
  const railMaterial = material;
  const railGeometry = new THREE.CylinderGeometry(0.025, 0.025, 1.55, 6);
  const rungGeometry = new THREE.CylinderGeometry(0.022, 0.022, 0.48, 6);

  for (const x of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(railGeometry, railMaterial);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(x, 2.0, 0.1);
    rail.castShadow = true;
    parent.add(rail);
  }

  for (const z of [-0.52, -0.15, 0.22, 0.59]) {
    const rung = new THREE.Mesh(rungGeometry, railMaterial);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, 2.0, z);
    rung.castShadow = true;
    parent.add(rung);
  }
}

export function createRallyCar(scene) {
  const car = new THREE.Group();
  car.name = 'rally-car';

  const bodyMaterial = createMaterial(BODY_COLOR);
  const glassMaterial = createMaterial(GLASS_COLOR);
  const tireMaterial = createMaterial(RUBBER_COLOR);
  const rimMaterial = createMaterial(RIM_COLOR);
  const blueMaterial = createMaterial(0x1B4D89);
  const yellowMaterial = createMaterial(0xF2C94C);
  const bumperMaterial = createMaterial(0x555A5E);
  const headlightMaterial = createMaterial(0xFFE3BD, { emissive: 0x33200A });
  const taillightMaterial = createMaterial(0xC23B2A);

  addRoundedBox(
    car,
    new THREE.Vector3(1.72, 0.76, 3.55),
    0.12,
    bodyMaterial,
    new THREE.Vector3(0, 0.84, 0)
  );
  addRoundedBox(
    car,
    new THREE.Vector3(1.32, 0.82, 2.15),
    0.1,
    bodyMaterial,
    new THREE.Vector3(0, 1.57, 0.08)
  );
  addRoundedBox(
    car,
    new THREE.Vector3(1.52, 0.24, 3.27),
    0.07,
    bumperMaterial,
    new THREE.Vector3(0, 0.39, 0)
  );

  for (const side of [-1, 1]) {
    addBox(
      car,
      new THREE.Vector3(0.035, 0.12, 2.35),
      blueMaterial,
      new THREE.Vector3(side * 0.865, 0.83, 0.04)
    );
    addBox(
      car,
      new THREE.Vector3(0.04, 0.055, 2.25),
      yellowMaterial,
      new THREE.Vector3(side * 0.87, 0.7, 0.04)
    );

    for (const z of [-0.48, 0.46]) {
      addRoundedBox(
        car,
        new THREE.Vector3(0.035, 0.4, 0.74),
        0.035,
        glassMaterial,
        new THREE.Vector3(side * 0.665, 1.57, z)
      );
    }

    const mirror = addRoundedBox(
      car,
      new THREE.Vector3(0.16, 0.12, 0.2),
      0.04,
      blueMaterial,
      new THREE.Vector3(side * 0.82, 1.34, -0.72)
    );
    mirror.castShadow = true;
  }

  const windshield = addRoundedBox(
    car,
    new THREE.Vector3(1.02, 0.48, 0.035),
    0.035,
    glassMaterial,
    new THREE.Vector3(0, 1.58, -0.99)
  );
  windshield.rotation.x = 0.22;

  const rearWindow = addRoundedBox(
    car,
    new THREE.Vector3(0.96, 0.42, 0.035),
    0.035,
    glassMaterial,
    new THREE.Vector3(0, 1.58, 1.15)
  );
  rearWindow.rotation.x = -0.22;

  addRoundedBox(
    car,
    new THREE.Vector3(0.64, 0.16, 0.035),
    0.035,
    bumperMaterial,
    new THREE.Vector3(0, 0.81, -1.81)
  );
  addRoundedBox(
    car,
    new THREE.Vector3(0.46, 0.12, 0.035),
    0.025,
    bumperMaterial,
    new THREE.Vector3(0, 0.83, 1.81)
  );

  addHeadlight(car, -0.5, headlightMaterial);
  addHeadlight(car, 0.5, headlightMaterial);

  for (const x of [-0.56, 0.56]) {
    const taillight = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.24, 0.06),
      taillightMaterial
    );
    taillight.position.set(x, 0.91, 1.79);
    taillight.castShadow = true;
    car.add(taillight);
  }

  for (const x of [-0.78, 0.78]) {
    for (const z of [-1.08, 1.08]) {
      addWheel(car, x, z, tireMaterial, rimMaterial);
    }
  }

  addRoofLadder(car, bumperMaterial);

  const start = latLonToXZ(-46.7316991, -23.5579707);
  const next = latLonToXZ(-46.7313516, -23.5573598);
  car.position.set(start.x, 0, start.z);
  car.rotation.y = Math.atan2(-(next.x - start.x), -(next.z - start.z));
  car.userData.vehicleType = 'rally-car';
  scene.add(car);

  return car;
}
