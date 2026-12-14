import { createPoliComplex } from './poli_complex.js';

// Estes @ids deixam de ser extrudados como caixas genéricas pela T04 para
// receberem a modelagem detalhada dos marcos (evita sobreposição/z-fighting).
export const LANDMARK_EXCLUDED_IDS = new Set([
  'way/158960183',
  'way/158960184',
  'way/158960185',
  'way/147219057'
]);

export function createLandmarks(scene, buildingsGeojson, bounds) {
  const poliComplex = createPoliComplex(scene, buildingsGeojson, bounds);
  return { extraColliders: poliComplex.extraColliders };
}
