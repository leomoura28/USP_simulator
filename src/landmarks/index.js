import { createPortao1 } from './portao1.js';
import { createReitoriaPraca } from './reitoria_praca.js';
import { createPoliComplex } from './poli_complex.js';

// Estes @ids deixam de ser extrudados como caixas genéricas pela T04 para
// receberem a modelagem detalhada dos marcos (evita sobreposição/z-fighting).
export const LANDMARK_EXCLUDED_IDS = new Set([
  'way/422952668',
  'way/152638233',
  'way/158960183',
  'way/158960184',
  'way/158960185'
]);

export function createLandmarks(scene) {
  const portao1 = createPortao1(scene);
  const reitoriaPraca = createReitoriaPraca(scene);
  const poliComplex = createPoliComplex(scene);

  const extraColliders = [
    ...portao1.extraColliders,
    ...reitoriaPraca.extraColliders,
    ...poliComplex.extraColliders
  ];

  return { extraColliders };
}
