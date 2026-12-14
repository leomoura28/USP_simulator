import * as THREE from 'three';
import { isPointBlocked } from './collision.js';

const MIN_PITCH = -0.25;
const MAX_PITCH = 0.85;
const MIN_DISTANCE = 3.5;
const MAX_DISTANCE = 12;
const DEFAULT_DISTANCE = 5;
const BASE_FOV = 55;
const RUN_FOV = 60;
const FOCUS_HEIGHT = 1.45;
const SHOULDER_OFFSET = 0.55;
const CAMERA_RADIUS = 0.32;
const MAX_DELTA = 0.05;
const CAMERA_STEPS = 28;

const YAW_SENSITIVITY = 0.0032;
const PITCH_SENSITIVITY = 0.0028;
const ZOOM_SENSITIVITY = 0.0048;

const FOLLOW_LERP = 16;
const ROTATION_LERP = 16;
const ZOOM_LERP = 11;
const FOV_LERP = 8;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createThirdPersonCamera(
  camera,
  domElement,
  colliders,
  initialYaw = 1.27
) {
  const colliderList = Array.isArray(colliders) ? colliders : [];

  let enabled = true;
  let dragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  let yaw = Number.isFinite(initialYaw) ? initialYaw : 1.27;
  let targetYaw = yaw;
  let pitch = 0.3;
  let targetPitch = 0.3;
  let distance = DEFAULT_DISTANCE;
  let targetDistance = DEFAULT_DISTANCE;
  let fov = Number.isFinite(camera.fov) ? camera.fov : BASE_FOV;
  let initialized = false;

  const focus = new THREE.Vector3();
  const focusTarget = new THREE.Vector3();
  const desiredPosition = new THREE.Vector3();
  const safePosition = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const cameraDelta = new THREE.Vector3();

  function updateCursor() {
    if (!domElement || !domElement.style) return;
    domElement.style.cursor = enabled ? (dragging ? 'grabbing' : 'grab') : '';
  }

  function onPointerDown(event) {
    if (!enabled || event.button !== 0) return;
    dragging = true;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    updateCursor();
  }

  function onPointerMove(event) {
    if (!enabled || !dragging) return;
    if (typeof event.buttons === 'number' && (event.buttons & 1) === 0) {
      dragging = false;
      updateCursor();
      return;
    }

    const dx = event.clientX - lastPointerX;
    const dy = event.clientY - lastPointerY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;

    targetYaw -= dx * YAW_SENSITIVITY;
    targetPitch = clamp(
      targetPitch + dy * PITCH_SENSITIVITY,
      MIN_PITCH,
      MAX_PITCH
    );
  }

  function onPointerUp() {
    if (!dragging) return;
    dragging = false;
    updateCursor();
  }

  function onWheel(event) {
    if (!enabled) return;
    event.preventDefault();
    targetDistance = clamp(
      targetDistance + event.deltaY * ZOOM_SENSITIVITY,
      MIN_DISTANCE,
      MAX_DISTANCE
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
  updateCursor();

  function resolveCameraCollision(origin, desired, out) {
    const dx = desired.x - origin.x;
    const dy = desired.y - origin.y;
    const dz = desired.z - origin.z;
    let safeT = 1;

    for (let i = 1; i <= CAMERA_STEPS; i += 1) {
      const t = i / CAMERA_STEPS;
      const x = origin.x + dx * t;
      const y = origin.y + dy * t;
      const z = origin.z + dz * t;

      if (isPointBlocked(x, y, z, CAMERA_RADIUS, colliderList)) {
        safeT = Math.max(0.04, (i - 1) / CAMERA_STEPS);
        break;
      }
    }

    cameraDelta.subVectors(desired, origin);
    return out.copy(origin).addScaledVector(cameraDelta, safeT);
  }

  function update(dt, targetPos, isRunning) {
    const stepDt = Math.min(Math.max(dt, 0), MAX_DELTA);
    if (stepDt <= 0) return;

    focusTarget.set(
      targetPos.x,
      targetPos.y + FOCUS_HEIGHT,
      targetPos.z
    );

    if (!initialized) {
      focus.copy(focusTarget);
      yaw = targetYaw;
      pitch = targetPitch;
      distance = targetDistance;
      initialized = true;
    } else {
      focus.lerp(focusTarget, 1 - Math.exp(-FOLLOW_LERP * stepDt));

      const rotationBlend = 1 - Math.exp(-ROTATION_LERP * stepDt);
      yaw += (targetYaw - yaw) * rotationBlend;
      pitch += (targetPitch - pitch) * rotationBlend;
      distance += (targetDistance - distance) * (1 - Math.exp(-ZOOM_LERP * stepDt));
    }

    const desiredFov = isRunning ? RUN_FOV : BASE_FOV;
    fov += (desiredFov - fov) * (1 - Math.exp(-FOV_LERP * stepDt));
    if (Math.abs(camera.fov - fov) > 0.001) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    const sinYaw = Math.sin(yaw);
    const cosYaw = Math.cos(yaw);
    const rightX = cosYaw;
    const rightZ = -sinYaw;
    const horizontal = Math.cos(pitch) * distance;
    const vertical = Math.sin(pitch) * distance;

    desiredPosition.set(
      focus.x + sinYaw * horizontal + rightX * SHOULDER_OFFSET,
      Math.max(0.55, focus.y + vertical),
      focus.z + cosYaw * horizontal + rightZ * SHOULDER_OFFSET
    );

    resolveCameraCollision(focus, desiredPosition, safePosition);
    camera.position.copy(safePosition);

    lookTarget.set(
      focus.x + rightX * 0.35,
      focus.y + 0.03,
      focus.z + rightZ * 0.35
    );
    camera.lookAt(lookTarget);
  }

  function getYaw() {
    return yaw;
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    if (!enabled) dragging = false;
    updateCursor();
  }

  return { update, getYaw, setEnabled };
}
