import * as THREE from 'three';
import { THEME } from '../render/theme.js';
import { latLonToXZ } from '../world/coords.js';
import { resolvePlayerCollision } from './collision.js';

const WALK_SPEED = 5.5;
const RUN_SPEED = 10.5;
const JUMP_VELOCITY = 6.2;
const GRAVITY = -18;
const PLAYER_RADIUS = 0.38;
const MAX_DELTA = 0.05;

const BODY_RADIUS = 0.28;
const BODY_LENGTH = 0.75;
const BODY_CENTER_Y = BODY_RADIUS + BODY_LENGTH / 2;
const HEAD_RADIUS = 0.24;
const HEAD_CENTER_Y = 1.49;

// Deslocado do eixo asfaltado da Av. Luciano Gualberto para a calçada adjacente.
const DEFAULT_SPAWN_LON = -46.7317738;
const DEFAULT_SPAWN_LAT = -23.5581030;

function isDown(keys, code) {
  if (!keys) return false;
  if (typeof keys.has === 'function') return keys.has(code);
  return Boolean(keys[code]);
}

function createAvatarMaterials() {
  return {
    shirt: new THREE.MeshLambertMaterial({ color: THEME.USP_BLUE }),
    skin: new THREE.MeshLambertMaterial({ color: 0xF0C9A4 }),
    backpack: new THREE.MeshLambertMaterial({ color: THEME.USP_YELLOW }),
    eyes: new THREE.MeshLambertMaterial({ color: 0x2B2522 })
  };
}

function createAvatarMeshes(materials) {
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(BODY_RADIUS, BODY_LENGTH, 4, 10),
    materials.shirt
  );
  body.position.y = BODY_CENTER_Y;
  body.castShadow = true;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(HEAD_RADIUS, 16, 12),
    materials.skin
  );
  head.position.y = HEAD_CENTER_Y;
  head.castShadow = true;

  // O avatar olha para -Z local; por isso a mochila fica no lado +Z.
  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.45, 0.18),
    materials.backpack
  );
  backpack.position.set(0, 0.9, 0.34);
  backpack.castShadow = true;

  const eyeGeometry = new THREE.SphereGeometry(0.026, 8, 6);
  const leftEye = new THREE.Mesh(eyeGeometry, materials.eyes);
  leftEye.position.set(-0.075, HEAD_CENTER_Y + 0.03, -0.218);

  const rightEye = new THREE.Mesh(eyeGeometry, materials.eyes);
  rightEye.position.set(0.075, HEAD_CENTER_Y + 0.03, -0.218);

  return [body, head, backpack, leftEye, rightEye];
}

export function createPlayer(scene, startPos) {
  const spawn = startPos || latLonToXZ(DEFAULT_SPAWN_LON, DEFAULT_SPAWN_LAT);
  const spawnX = Number.isFinite(spawn.x) ? spawn.x : 0;
  const spawnY = Number.isFinite(spawn.y) ? spawn.y : 0;
  const spawnZ = Number.isFinite(spawn.z) ? spawn.z : 0;

  const group = new THREE.Group();
  group.name = 'player';

  const visual = new THREE.Group();
  visual.name = 'player-visual';
  group.add(visual);

  const materials = createAvatarMaterials();
  const meshes = createAvatarMeshes(materials);
  for (const mesh of meshes) {
    visual.add(mesh);
  }

  // Nasce olhando para o centro do campus a partir do Biênio.
  let facingYaw = Math.atan2(spawnX, spawnZ);
  group.rotation.y = facingYaw;
  group.position.set(spawnX, spawnY, spawnZ);
  scene.add(group);

  let velocityY = 0;
  let grounded = spawnY <= 1e-5;
  let wasJumpDown = false;
  let stepPhase = 0;
  let bobStrength = 0;

  const player = {
    group,
    visual,
    position: group.position,
    isRunning: false,
    isGrounded: grounded,

    setVisible(visible) {
      group.visible = Boolean(visible);
    },

    setPosition(x, y, z) {
      group.position.set(x, y, z);
      velocityY = 0;
      grounded = y <= 1e-5;
      player.isGrounded = grounded;
    },

    getYaw() {
      return facingYaw;
    },

    update(dt, keys, cameraYaw, colliders) {
      const stepDt = Math.min(Math.max(dt, 0), MAX_DELTA);
      if (stepDt <= 0) return;

      const forwardAmount =
        (isDown(keys, 'KeyW') || isDown(keys, 'ArrowUp') ? 1 : 0) -
        (isDown(keys, 'KeyS') || isDown(keys, 'ArrowDown') ? 1 : 0);
      const rightAmount =
        (isDown(keys, 'KeyD') || isDown(keys, 'ArrowRight') ? 1 : 0) -
        (isDown(keys, 'KeyA') || isDown(keys, 'ArrowLeft') ? 1 : 0);

      const yaw = Number.isFinite(cameraYaw) ? cameraYaw : facingYaw;
      const forwardX = -Math.sin(yaw);
      const forwardZ = -Math.cos(yaw);
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);

      let moveX = forwardX * forwardAmount + rightX * rightAmount;
      let moveZ = forwardZ * forwardAmount + rightZ * rightAmount;
      const moveLength = Math.hypot(moveX, moveZ);
      const moving = moveLength > 1e-5;
      if (moving) {
        moveX /= moveLength;
        moveZ /= moveLength;
      }

      const running =
        moving &&
        (isDown(keys, 'ShiftLeft') || isDown(keys, 'ShiftRight'));
      const speed = running ? RUN_SPEED : WALK_SPEED;

      const oldX = group.position.x;
      const oldZ = group.position.z;
      const candidateX = oldX + moveX * speed * stepDt;
      const candidateZ = oldZ + moveZ * speed * stepDt;
      const resolved = resolvePlayerCollision(
        candidateX,
        candidateZ,
        PLAYER_RADIUS,
        colliders
      );
      group.position.x = resolved.x;
      group.position.z = resolved.z;

      const jumpDown = isDown(keys, 'Space');
      if (jumpDown && !wasJumpDown && grounded) {
        velocityY = JUMP_VELOCITY;
        grounded = false;
      }
      wasJumpDown = jumpDown;

      if (!grounded) {
        velocityY += GRAVITY * stepDt;
        group.position.y += velocityY * stepDt;
        if (group.position.y <= 0) {
          group.position.y = 0;
          velocityY = 0;
          grounded = true;
        }
      } else {
        group.position.y = 0;
      }

      const movedX = group.position.x - oldX;
      const movedZ = group.position.z - oldZ;
      const distanceMoved = Math.hypot(movedX, movedZ);

      if (moving) {
        const targetYaw = Math.atan2(-moveX, -moveZ);
        const deltaYaw = Math.atan2(
          Math.sin(targetYaw - facingYaw),
          Math.cos(targetYaw - facingYaw)
        );
        facingYaw += deltaYaw * (1 - Math.exp(-12 * stepDt));
        group.rotation.y = facingYaw;
      }

      if (distanceMoved > 1e-5 && grounded) {
        stepPhase += distanceMoved * (running ? 2.0 : 2.6);
        bobStrength = Math.min(1, bobStrength + stepDt * 10);
      } else {
        bobStrength = Math.max(0, bobStrength - stepDt * 8);
      }

      visual.position.y = Math.sin(stepPhase * 2) * 0.045 * bobStrength;
      visual.rotation.z = Math.sin(stepPhase) * 0.04 * bobStrength;

      player.isRunning = running;
      player.isGrounded = grounded;
    }
  };

  return player;
}
