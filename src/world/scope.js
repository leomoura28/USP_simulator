export const POLI_BLOCK_BOUNDS = Object.freeze({
  minX: -390,
  maxX: 130,
  minZ: 40,
  maxZ: 360
});

export const RAIA_ID = 'way/159420790';
export const RAIA_PATH_ID = 'way/461556241';

export function isWithinBounds(x, z, bounds = POLI_BLOCK_BOUNDS) {
  return (
    x >= bounds.minX &&
    x <= bounds.maxX &&
    z >= bounds.minZ &&
    z <= bounds.maxZ
  );
}

export function clipSegmentToBounds(start, end, bounds = POLI_BLOCK_BOUNDS) {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  let tMin = 0;
  let tMax = 1;

  for (const [origin, delta, min, max] of [
    [start.x, dx, bounds.minX, bounds.maxX],
    [start.z, dz, bounds.minZ, bounds.maxZ]
  ]) {
    if (Math.abs(delta) < 1e-8) {
      if (origin < min || origin > max) return null;
      continue;
    }

    const t1 = (min - origin) / delta;
    const t2 = (max - origin) / delta;
    tMin = Math.max(tMin, Math.min(t1, t2));
    tMax = Math.min(tMax, Math.max(t1, t2));
    if (tMin > tMax) return null;
  }

  return {
    start: { x: start.x + dx * tMin, z: start.z + dz * tMin },
    end: { x: start.x + dx * tMax, z: start.z + dz * tMax }
  };
}

function clipRingAgainst(points, isInside, intersect) {
  if (points.length === 0) return [];

  const clipped = [];
  let previous = points[points.length - 1];
  let previousInside = isInside(previous);

  for (const current of points) {
    const currentInside = isInside(current);
    if (currentInside) {
      if (!previousInside) clipped.push(intersect(previous, current));
      clipped.push(current);
    } else if (previousInside) {
      clipped.push(intersect(previous, current));
    }
    previous = current;
    previousInside = currentInside;
  }

  return clipped;
}

export function clipRingToBounds(points, bounds = POLI_BLOCK_BOUNDS) {
  let clipped = points;
  const vertical = (x) => (start, end) => {
    const t = (x - start.x) / (end.x - start.x);
    return { x, z: start.z + (end.z - start.z) * t };
  };
  const horizontal = (z) => (start, end) => {
    const t = (z - start.z) / (end.z - start.z);
    return { x: start.x + (end.x - start.x) * t, z };
  };

  clipped = clipRingAgainst(
    clipped,
    (point) => point.x >= bounds.minX,
    vertical(bounds.minX)
  );
  clipped = clipRingAgainst(
    clipped,
    (point) => point.x <= bounds.maxX,
    vertical(bounds.maxX)
  );
  clipped = clipRingAgainst(
    clipped,
    (point) => point.z >= bounds.minZ,
    horizontal(bounds.minZ)
  );
  return clipRingAgainst(
    clipped,
    (point) => point.z <= bounds.maxZ,
    horizontal(bounds.maxZ)
  );
}

export function clipPolygonRingsToBounds(rings, bounds = POLI_BLOCK_BOUNDS) {
  const clipped = rings.map((ring) => clipRingToBounds(ring, bounds));
  if (clipped[0]?.length < 3) return [];
  return clipped.filter((ring) => ring.length >= 3);
}
