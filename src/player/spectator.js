import * as THREE from 'three';

// Modo espectador: câmera livre em primeira pessoa para sobrevoar o campus.
// Ignora colisões (é uma câmera de inspeção) e não interfere nos controles
// de terceira pessoa ou no OrbitControls (cada um checa seu próprio enabled).

const DEFAULT_SPEED = 18;
const MIN_SPEED = 3;
const MAX_SPEED = 120;
const BOOST_MULTIPLIER = 3;
const MAX_DELTA = 0.05;
const MIN_HEIGHT = 0.6;

const YAW_SENSITIVITY = 0.0032;
const PITCH_SENSITIVITY = 0.0028;
const MAX_PITCH = Math.PI / 2 - 0.02;

const WHEEL_SPEED_SENSITIVITY = 0.0015;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function isDown(keys, code) {
  if (!keys) return false;
  if (typeof keys.has === 'function') return keys.has(code);
  return Boolean(keys[code]);
}

export function createSpectatorCamera(camera, domElement) {
  let enabled = false;
  let dragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  let yaw = 0;
  let pitch = 0;
  let speed = DEFAULT_SPEED;

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const movement = new THREE.Vector3();
  const lookDirection = new THREE.Vector3();

  camera.rotation.order = 'YXZ';

  function applyRotation() {
    camera.rotation.set(pitch, yaw, 0);
  }

  function syncFromCamera() {
    camera.getWorldDirection(lookDirection);
    yaw = Math.atan2(-lookDirection.x, -lookDirection.z);
    pitch = Math.asin(clamp(lookDirection.y, -1, 1));
    applyRotation();
  }

  function onPointerDown(event) {
    if (!enabled || event.button !== 0) return;
    dragging = true;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
  }

  function onPointerMove(event) {
    if (!enabled || !dragging) return;

    if (typeof event.buttons === 'number' && (event.buttons & 1) === 0) {
      dragging = false;
      return;
    }

    const dx = event.clientX - lastPointerX;
    const dy = event.clientY - lastPointerY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;

    yaw -= dx * YAW_SENSITIVITY;
    pitch = clamp(pitch - dy * PITCH_SENSITIVITY, -MAX_PITCH, MAX_PITCH);
    applyRotation();
  }

  function onPointerUp() {
    dragging = false;
  }

  function onWheel(event) {
    if (!enabled) return;
    event.preventDefault();
    speed = clamp(
      speed * Math.exp(-event.deltaY * WHEEL_SPEED_SENSITIVITY),
      MIN_SPEED,
      MAX_SPEED
    );
  }

  if (domElement && typeof domElement.addEventListener === 'function') {
    domElement.addEventListener('pointerdown', onPointerDown);
    domElement.addEventListener('wheel', onWheel, { passive: false });
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  }

  function update(dt, keys) {
    const stepDt = Math.min(Math.max(dt, 0), MAX_DELTA);
    if (stepDt <= 0) return;

    const cosPitch = Math.cos(pitch);
    forward.set(
      -Math.sin(yaw) * cosPitch,
      Math.sin(pitch),
      -Math.cos(yaw) * cosPitch
    );
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));

    movement.set(0, 0, 0);

    const forwardAmount =
      (isDown(keys, 'KeyW') || isDown(keys, 'ArrowUp') ? 1 : 0) -
      (isDown(keys, 'KeyS') || isDown(keys, 'ArrowDown') ? 1 : 0);
    const rightAmount =
      (isDown(keys, 'KeyD') || isDown(keys, 'ArrowRight') ? 1 : 0) -
      (isDown(keys, 'KeyA') || isDown(keys, 'ArrowLeft') ? 1 : 0);
    const upAmount = isDown(keys, 'Space') ? 1 : 0;
    const downAmount =
      isDown(keys, 'ShiftLeft') || isDown(keys, 'ShiftRight') ? 1 : 0;

    movement.addScaledVector(forward, forwardAmount);
    movement.addScaledVector(right, rightAmount);
    movement.y += upAmount - downAmount;

    if (movement.lengthSq() > 1e-8) {
      movement.normalize();
      // B = turbo. Evitamos Ctrl porque Ctrl+W fecha a aba do navegador.
      const boosting = isDown(keys, 'KeyB');
      const stepSpeed = speed * (boosting ? BOOST_MULTIPLIER : 1);

      camera.position.addScaledVector(movement, stepSpeed * stepDt);
    }

    camera.position.y = Math.max(MIN_HEIGHT, camera.position.y);
    applyRotation();
  }

  function setEnabled(value) {
    const next = Boolean(value);
    if (next && !enabled) {
      dragging = false;
      syncFromCamera();
    }
    enabled = next;
    if (!enabled) dragging = false;
  }

  function getSpeed() {
    return speed;
  }

  return { update, setEnabled, syncFromCamera, getSpeed };
}
