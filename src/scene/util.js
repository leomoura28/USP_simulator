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
export function addFacingLabel(parent, text, position, size = [0.5, 0.32], rotationY = -Math.PI / 2) {
  const tex = makeTextTexture(text);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size[0], size[1]),
    new THREE.MeshBasicMaterial({ map: tex, transparent: false })
  );
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.y = rotationY; // normal para -X por padrao
  parent.add(mesh);
  return mesh;
}

/** PRNG simples e deterministico para texturas procedurais. */
function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Textura procedural de concreto: manchas, agregado fino, juntas de dilatacao
 * e microfissuras. Serve para deck, arquibancada e paredes.
 */
export function makeConcreteTexture({
  base = '#d3cec0',
  dark = '#b6b0a2',
  light = '#e5e0d3',
  joints = 128,
  seed = 1337,
  repeat = [6, 6]
} = {}) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = makeRng(seed);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Manchas amplas de umidade/desgaste
  for (let i = 0; i < 26; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 18 + rng() * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const alpha = 0.035 + rng() * 0.06;
    const tone = rng() < 0.5 ? dark : light;
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Agregado / granulacao fina
  for (let i = 0; i < 9000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 0.3 + rng() * 1.4;
    ctx.fillStyle = rng() < 0.55 ? dark : light;
    ctx.globalAlpha = 0.06 + rng() * 0.14;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Juntas de dilatacao em grade
  if (joints > 0) {
    ctx.strokeStyle = 'rgba(70, 66, 58, 0.22)';
    ctx.lineWidth = 1.6;
    for (let p = 0; p <= size; p += joints) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    // brilho logo ao lado da junta
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    for (let p = 2; p <= size; p += joints) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  }

  // Microfissuras discretas
  ctx.strokeStyle = 'rgba(75, 70, 62, 0.18)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 14; i++) {
    let x = rng() * size;
    let y = rng() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (rng() - 0.5) * 34;
      y += (rng() - 0.5) * 34;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Textura de azulejo pequeno para o fundo/paredes da piscina. */
export function makeTileTexture({
  base = '#d8ecec',
  grout = '#b8cfd2',
  repeat = [8, 16],
  seed = 42
} = {}) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = makeRng(seed);
  const tiles = 8;
  const step = size / tiles;

  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const v = 0.94 + rng() * 0.1;
      const c = new THREE.Color(base).multiplyScalar(v);
      ctx.fillStyle = `#${c.getHexString()}`;
      ctx.fillRect(x * step + 1, y * step + 1, step - 2, step - 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Numero de raia pintado no fundo do tanque: digitos escuros sobre fundo
 * transparente, para sobrepor ao piso sem caixa visivel.
 */
export function makeLaneNumberTexture(text, { color = '#07424e' } = {}) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.font = 'bold 196px system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(text), size / 2, size / 2 + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Telao/placar discreto, sem texto gigante cortado. */
export function makeScoreboardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  bg.addColorStop(0, '#111416');
  bg.addColorStop(0.55, '#080a0b');
  bg.addColorStop(1, '#030405');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const reflection = ctx.createLinearGradient(0, 0, canvas.width * 0.65, canvas.height);
  reflection.addColorStop(0, 'rgba(255,255,255,0.07)');
  reflection.addColorStop(0.45, 'rgba(255,255,255,0.015)');
  reflection.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = reflection;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Rastro de espuma/esteira atras do nadador. */
export function makeWakeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const rng = makeRng(7);

  // Faixa central luminosa, esmaecendo para as bordas e para tras.
  const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.22)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0.42)');
  grad.addColorStop(1, 'rgba(255,255,255,0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Estrias e respingos alongados.
  for (let i = 0; i < 90; i++) {
    const x = rng() * canvas.width;
    const y = canvas.height * 0.5 + (rng() - 0.5) * canvas.height * (0.25 + rng() * 0.7);
    const w = 6 + rng() * 54;
    const h = 1 + rng() * 4;
    ctx.fillStyle = `rgba(255,255,255,${0.12 + rng() * 0.42})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bordas laterais dissolvidas
  const edge = ctx.createLinearGradient(0, 0, 0, canvas.height);
  edge.addColorStop(0, 'rgba(0,0,0,1)');
  edge.addColorStop(0.24, 'rgba(0,0,0,0)');
  edge.addColorStop(0.76, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Halo irregular de espuma ao redor do nadador (textura horizontal). */
export function makeFoamTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const rng = makeRng(91);
  const cx = canvas.width * 0.5;
  const cy = canvas.height * 0.5;
  const rx = canvas.width * 0.39;
  const ry = canvas.height * 0.34;

  // Anel irregular de espuma, mais denso perto do corpo.
  for (let i = 0; i < 220; i++) {
    const theta = rng() * Math.PI * 2;
    const radial = 0.72 + rng() * 0.45;
    const x = cx + Math.cos(theta) * rx * radial;
    const y = cy + Math.sin(theta) * ry * radial;
    const w = 5 + rng() * 26;
    const h = 2 + rng() * 9;
    ctx.fillStyle = `rgba(255,255,255,${0.12 + rng() * 0.42})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, theta + (rng() - 0.5) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Respingo branco na frente/cabeca (lado +X da textura).
  for (let i = 0; i < 55; i++) {
    const x = cx + rx * (0.35 + rng() * 0.5);
    const y = cy + (rng() - 0.5) * ry * 0.9;
    const w = 3 + rng() * 16;
    const h = 1 + rng() * 5;
    ctx.fillStyle = `rgba(255,255,255,${0.14 + rng() * 0.5})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, (rng() - 0.5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
