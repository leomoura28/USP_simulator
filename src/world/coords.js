// Conversao deterministica WGS84 (lon, lat) <-> plano local em metros.
// A origem fixa esta documentada em src/config.js (ORIGIN).
import { ORIGIN, METERS_PER_DEG_LAT, METERS_PER_DEG_LON_EQ } from '../config.js';

const COS_LAT = Math.cos((ORIGIN.lat * Math.PI) / 180);

/**
 * Converte lon/lat para metros locais.
 * X cresce para leste, Z cresce para sul (convencao do Three.js com Y para cima).
 * @returns {{x:number, y:number, z:number}}
 */
export function latLonToLocal(lon, lat) {
  return {
    x: (lon - ORIGIN.lon) * METERS_PER_DEG_LON_EQ * COS_LAT,
    y: 0,
    z: -(lat - ORIGIN.lat) * METERS_PER_DEG_LAT
  };
}

/** Inverso de latLonToLocal. */
export function localToLatLon(x, z) {
  return {
    lon: ORIGIN.lon + x / (METERS_PER_DEG_LON_EQ * COS_LAT),
    lat: ORIGIN.lat - z / METERS_PER_DEG_LAT
  };
}

// Compatibilidade com o prototipo antigo.
export const latLonToXZ = latLonToLocal;

export { ORIGIN };
