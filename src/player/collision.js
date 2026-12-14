const RESOLVE_EPSILON = 1e-4;
const MAX_RESOLVE_PASSES = 3;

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

function closestPointOnPolygon(px, pz, polygon) {
  let best = null;

  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lengthSq = dx * dx + dz * dz;
    let t = 0;
    if (lengthSq > 1e-12) {
      t = ((px - a.x) * dx + (pz - a.z) * dz) / lengthSq;
      t = Math.max(0, Math.min(1, t));
    }
    const x = a.x + t * dx;
    const z = a.z + t * dz;
    const distSq = (px - x) ** 2 + (pz - z) ** 2;

    if (!best || distSq < best.distSq) {
      best = { x, z, distSq, edgeIndex: i, lengthSq };
    }
  }

  return best;
}

function distanceSqToPolygon(px, pz, polygon) {
  let minDistanceSq = Infinity;
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lengthSq = dx * dx + dz * dz;
    let t = 0;
    if (lengthSq > 1e-12) {
      t = ((px - a.x) * dx + (pz - a.z) * dz) / lengthSq;
      t = Math.max(0, Math.min(1, t));
    }
    const x = a.x + t * dx;
    const z = a.z + t * dz;
    const distSq = (px - x) ** 2 + (pz - z) ** 2;
    if (distSq < minDistanceSq) minDistanceSq = distSq;
  }
  return minDistanceSq;
}

function outwardEdgeNormal(polygon, edgeIndex, px, pz) {
  const a = polygon[edgeIndex];
  const b = polygon[(edgeIndex + 1) % polygon.length];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-9) return { x: 0, z: 0 };

  let nx = dz / length;
  let nz = -dx / length;
  const probe = 1e-3;
  if (pointInPolygon(px + nx * probe, pz + nz * probe, polygon)) {
    nx = -nx;
    nz = -nz;
  }
  return { x: nx, z: nz };
}

function pushOutOfPolygon(px, pz, radius, polygon) {
  const inside = pointInPolygon(px, pz, polygon);
  const closest = closestPointOnPolygon(px, pz, polygon);
  if (!closest) return null;

  const radiusSq = radius * radius;
  if (!inside && closest.distSq >= radiusSq) return null;

  let dirX;
  let dirZ;
  if (inside) {
    dirX = closest.x - px;
    dirZ = closest.z - pz;
  } else {
    dirX = px - closest.x;
    dirZ = pz - closest.z;
  }

  let dirLength = Math.hypot(dirX, dirZ);
  if (dirLength < 1e-6) {
    const normal = outwardEdgeNormal(polygon, closest.edgeIndex, px, pz);
    dirX = normal.x;
    dirZ = normal.z;
    dirLength = Math.hypot(dirX, dirZ);
    if (dirLength < 1e-6) return null;
  }

  const targetDistance = radius + RESOLVE_EPSILON;
  return {
    x: closest.x + (dirX / dirLength) * targetDistance,
    z: closest.z + (dirZ / dirLength) * targetDistance
  };
}

export function resolvePlayerCollision(x, z, radius, colliders) {
  if (!Array.isArray(colliders) || colliders.length === 0) {
    return { x, z };
  }

  let px = x;
  let pz = z;

  for (let pass = 0; pass < MAX_RESOLVE_PASSES; pass += 1) {
    let moved = false;

    for (const collider of colliders) {
      if (!collider || !Array.isArray(collider.polygonXZ)) continue;
      if (collider.polygonXZ.length < 3) continue;

      const minX = collider.minX - radius;
      const maxX = collider.maxX + radius;
      const minZ = collider.minZ - radius;
      const maxZ = collider.maxZ + radius;
      if (px < minX || px > maxX || pz < minZ || pz > maxZ) continue;

      const resolved = pushOutOfPolygon(px, pz, radius, collider.polygonXZ);
      if (!resolved) continue;

      px = resolved.x;
      pz = resolved.z;
      moved = true;
    }

    if (!moved) break;
  }

  return { x: px, z: pz };
}

export function isPointBlocked(x, y, z, radius, colliders) {
  if (!Array.isArray(colliders) || colliders.length === 0) return false;

  for (const collider of colliders) {
    if (!collider || !Array.isArray(collider.polygonXZ)) continue;
    if (collider.polygonXZ.length < 3) continue;

    const height = Number.isFinite(collider.height)
      ? collider.height
      : Infinity;
    if (y > height + 0.15) continue;

    const minX = collider.minX - radius;
    const maxX = collider.maxX + radius;
    const minZ = collider.minZ - radius;
    const maxZ = collider.maxZ + radius;
    if (x < minX || x > maxX || z < minZ || z > maxZ) continue;

    if (pointInPolygon(x, z, collider.polygonXZ)) return true;
    if (distanceSqToPolygon(x, z, collider.polygonXZ) < radius * radius) {
      return true;
    }
  }

  return false;
}
