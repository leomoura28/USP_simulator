import {
  buildAnnotations,
  annotationsToTxt,
  buildDataYaml
} from './yoloExporter.js';
import { DATASET } from '../config.js';

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadText(text, filename) {
  downloadBlob(new Blob([text], { type: 'text/plain' }), filename);
}

/**
 * Exporta o frame atual: PNG + .txt YOLO + data.yaml.
 * Requer renderer com preserveDrawingBuffer: true.
 */
export function exportCurrentFrame({ renderer, scene, camera, agents, prefix = 'frame', render }) {
  if (render) {
    render();
  } else {
    renderer.render(scene, camera);
  }

  const width = DATASET.imageWidth;
  const height = DATASET.imageHeight;
  const annotations = buildAnnotations(agents, camera, width, height);

  renderer.domElement.toBlob((blob) => {
    if (blob) downloadBlob(blob, `${prefix}.png`);
  }, 'image/png');

  downloadText(annotationsToTxt(annotations), `${prefix}.txt`);
  downloadText(buildDataYaml(), 'data.yaml');

  return annotations;
}

/**
 * Runner de lote (esqueleto da Fase 03).
 * A captura real de milhares de frames deve rodar num navegador headless
 * (Puppeteer/Playwright) acionando este mesmo caminho de codigo.
 */
export async function runBatch({ count = 10, onFrame, randomize }) {
  const produced = [];
  for (let i = 0; i < count; i++) {
    randomize?.();
    // aguarda 2 frames para o render estabilizar
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    produced.push(onFrame?.(i));
  }
  return produced;
}
