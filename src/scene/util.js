import * as THREE from 'three';

/** Cria uma caixa, posiciona e adiciona ao pai. Retorna o mesh. */
export function addBox(parent, size, position, material, rotationY = 0) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(size[0], size[1], size[2]),
    material
  );
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.y = rotationY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Material padrao opaco. */
export function mat(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.85,
    metalness: 0.0,
    ...options
  });
}

/** Textura de texto para placas / numeros. */
export function makeTextTexture(text, opts = {}) {
  const {
    font = 'bold 64px system-ui, sans-serif',
    color = '#ffffff',
    bg = '#0b1a2a',
    padding = 20
  } = opts;
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = font;
  const textWidth = measure.measureText(text).width;

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(textWidth + padding * 2);
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Placa com texto virada para -X (lado da camera da guarita). */
export function addFacingLabel(parent, text, position, size = [0.5, 0.32]) {
  const tex = makeTextTexture(text);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size[0], size[1]),
    new THREE.MeshBasicMaterial({ map: tex, transparent: false })
  );
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.y = -Math.PI / 2; // normal para -X
  parent.add(mesh);
  return mesh;
}
