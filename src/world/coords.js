export const ORIGIN = { lon: -46.7235, lat: -23.5597 };

export function latLonToXZ(lon, lat) {
  const x = (lon - ORIGIN.lon) * 111320 * Math.cos(ORIGIN.lat * Math.PI / 180);
  const z = -(lat - ORIGIN.lat) * 110750;
  return { x, z };
}

export function ringToPoints(ring) {
  if (!Array.isArray(ring) || ring.length === 0) return [];

  const points = ring.map(([lon, lat]) => latLonToXZ(lon, lat));

  if (points.length > 1) {
    const first = points[0];
    const last = points[points.length - 1];
    if (Math.hypot(last.x - first.x, last.z - first.z) < 1e-7) {
      points.pop();
    }
  }

  return points;
}
