import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEME } from '../render/theme.js';

// Camada "Campus em Greve": faixas pintadas à mão, piquetes de cadeiras
// empilhadas e fita zebrada. Tudo compartilha poucas texturas e um único
// InstancedMesh para manter o orçamento de draw calls baixo.

const GREVE_RED = `#${THEME.GREVE_RED.toString(16).padStart(6, '0').toUpperCase()}`;
const CLOTH_COLOR = '#F6F1E7';

const BANNER_OFFSET = 2.2;
const PICKET_OFFSET = 2.9;
const ASPHALT_CLEARANCE = 1.5;
const TARGET_PICKET_SITES = 20;
const BANNER_WIDTH_MAX = 6.6;
const BANNER_WIDTH_MIN = 2.4;
const BANNER_ASPECT = 512 / 160;

const BANNER_TARGETS = [
  { id: 'way/152638233', name: 'Reitoria' },
  { id: 'way/147219057', name: 'Biênio' },
  { id: 'relation/2062858', name: 'Administração - Escola Politécnica' },
  { id: 'way/158960183', name: 'Engenharia Civil e Ambiental' },
  { id: 'way/158960184', name: 'Engenharia Elétrica' },
  { id: 'way/158960185', name: 'Engenharia Metalúrgica e de Materiais' },
  { id: 'relation/2062864', name: 'Engenharia Mecânica, Mecatrônica e Naval' },
  { id: 'relation/2062859', name: 'Engenharia de Minas e Petróleo' },
  { id: 'way/147219058', name: 'Engenharia de Produção' },
  { id: 'relation/6289079', name: 'FEA 1' },
  { id: 'way/153921990', name: 'FEA 5' },
  { id: 'way/153921470', name: 'Restaurante da ECA' },
  { id: 'way/424771598', name: 'Sindicato dos Trabalhadores da USP' },
  { id: 'way/401810798', name: 'Portaria IPT' }
];

const BANNER_LINES = [
  ['GREVE ESTUDANTIL', 'PARALISAÇÃO'],
  ['SEM BANDEX,', 'SEM AULA'],
  ['POLI PARADA —', 'GREVE GERAL']
];

const ACADEMIC_PATTERN =
  /(escola|faculdade|instituto|engenharia|biblioteca|centro did|departamento|pr[eé]dio|qu[ií]mica|f[ií]sica|matem|biolog|medicina|arquitetura|comunica|artes|economia|administra|educa|filosofia|letras|hist[oó]ria|geografia|poli)/i;

const CHAIR_COLORS = [
  new THREE.Color(0x2f4b6e),
  new THREE.Color(0x9e3b32),
  new THREE.Color(0xb9b4a8),
  new THREE.Color(0x5c6b4a)
];

function mulberry32(seed) {
  let value = seed >>> 0;
  return function random() {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value) {
  let hash = 2166136261;
  const text = String(value || '');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function distanceSqToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  if (lengthSq === 0) {
    return (px - ax) ** 2 + (pz - az) ** 2;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lengthSq));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return (px - cx) ** 2 + (pz - cz) ** 2;
}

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

function makeEdgeCandidates(collider) {
  const polygon = collider && collider.polygonXZ;
  if (!Array.isArray(polygon) || polygon.length < 3) return [];

  let centerX = 0;
  let centerZ = 0;
  for (const point of polygon) {
    centerX += point.x;
    centerZ += point.z;
  }
  centerX /= polygon.length;
  centerZ /= polygon.length;

  const edges = [];
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    if (length < 2.0) continue;

    const tx = dx / length;
    const tz = dz / length;
    let nx = -tz;
    let nz = tx;
    const mx = (a.x + b.x) / 2;
    const mz = (a.z + b.z) / 2;

    // Normal aponta para fora do footprint (para longe do centróide).
    if (nx * (mx - centerX) + nz * (mz - centerZ) < 0) {
      nx = -nx;
      nz = -nz;
    }

    edges.push({ length, tx, tz, nx, nz, mx, mz });
  }

  edges.sort((a, b) => b.length - a.length);
  return edges;
}

function isClearOfAsphalt(x, z, roadSegments) {
  for (const segment of roadSegments) {
    if (!segment.isAsphalt) continue;
    const clearance = segment.halfWidth + ASPHALT_CLEARANCE;
    if (
      distanceSqToSegment(
        x,
        z,
        segment.x1,
        segment.z1,
        segment.x2,
        segment.z2
      ) <
      clearance ** 2
    ) {
      return false;
    }
  }
  return true;
}

function isInsideOtherBuilding(x, z, ignoreId, colliders) {
  for (const collider of colliders) {
    if (collider.id === ignoreId) continue;
    if (
      x < collider.minX ||
      x > collider.maxX ||
      z < collider.minZ ||
      z > collider.maxZ
    ) {
      continue;
    }
    if (pointInPolygon(x, z, collider.polygonXZ)) {
      return true;
    }
  }
  return false;
}

function isSpotClear(x, z, ignoreId, roadSegments, colliders) {
  if (!isClearOfAsphalt(x, z, roadSegments)) return false;
  return !isInsideOtherBuilding(x, z, ignoreId, colliders);
}

function isSpanClear(a, b, ignoreId, roadSegments, colliders) {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(1, Math.ceil(length / 1.0));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    if (!isSpotClear(x, z, ignoreId, roadSegments, colliders)) {
      return false;
    }
  }
  return true;
}

function findBannerPlacement(collider, roadSegments, colliders) {
  const edges = makeEdgeCandidates(collider);

  for (const edge of edges) {
    const widths = [
      Math.min(edge.length * 0.82, BANNER_WIDTH_MAX),
      Math.min(edge.length * 0.62, 5.2),
      Math.min(edge.length * 0.45, 3.8)
    ];

    for (const width of widths) {
      if (width < BANNER_WIDTH_MIN) continue;

      const half = width / 2;
      const center = {
        x: edge.mx + edge.nx * BANNER_OFFSET,
        z: edge.mz + edge.nz * BANNER_OFFSET
      };
      const a = {
        x: center.x - edge.tx * half,
        z: center.z - edge.tz * half
      };
      const b = {
        x: center.x + edge.tx * half,
        z: center.z + edge.tz * half
      };

      if (!isSpanClear(a, b, collider.id, roadSegments, colliders)) continue;

      return {
        center,
        tangent: { x: edge.tx, z: edge.tz },
        normal: { x: edge.nx, z: edge.nz },
        width
      };
    }
  }

  return null;
}

function findPicketPlacement(
  collider,
  roadSegments,
  colliders,
  preferredNormal = null
) {
  let edges = makeEdgeCandidates(collider);
  if (edges.length === 0) return null;

  if (preferredNormal) {
    const preferred = edges.filter(
      (edge) =>
        edge.nx * preferredNormal.x + edge.nz * preferredNormal.z > 0.6
    );
    if (preferred.length > 0) edges = preferred;
  }

  const offsets = [PICKET_OFFSET, PICKET_OFFSET + 0.7, 2.4];
  const tapeLengths = [3.4, 2.8, 2.2];

  for (const edge of edges) {
    for (const offset of offsets) {
      for (const tapeLength of tapeLengths) {
        if (tapeLength > edge.length * 0.9) continue;

        const shifts = [0, -tapeLength * 0.7, tapeLength * 0.7];
        for (const shift of shifts) {
          const center = {
            x: edge.mx + edge.nx * offset + edge.tx * shift,
            z: edge.mz + edge.nz * offset + edge.tz * shift
          };
          const half = tapeLength / 2;
          const a = {
            x: center.x - edge.tx * half,
            z: center.z - edge.tz * half
          };
          const b = {
            x: center.x + edge.tx * half,
            z: center.z + edge.tz * half
          };

          if (!isSpanClear(a, b, collider.id, roadSegments, colliders)) {
            continue;
          }

          return {
            center,
            tangent: { x: edge.tx, z: edge.tz },
            normal: { x: edge.nx, z: edge.nz },
            tapeLength
          };
        }
      }
    }
  }

  return null;
}

function fitFont(ctx, text, maxWidth, maxSize, minSize) {
  let size = maxSize;
  do {
    ctx.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  } while (size > minSize);
  return size;
}

function drawBrushLine(ctx, text, centerY, fontSize, random) {
  const chars = Array.from(text);
  ctx.font = `900 ${fontSize}px "Arial Black", Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let totalWidth = 0;
  const widths = chars.map((char) => {
    const width = ctx.measureText(char).width;
    totalWidth += width;
    return width;
  });

  let cursor = 256 - totalWidth / 2;
  for (let i = 0; i < chars.length; i += 1) {
    const char = chars[i];
    const width = widths[i];
    const jitterY = (random() - 0.5) * 4.0;
    const jitterRotation = (random() - 0.5) * 0.09;

    ctx.save();
    ctx.translate(cursor + width / 2, centerY + jitterY);
    ctx.rotate(jitterRotation);
    ctx.globalAlpha = 0.92;
    ctx.fillText(char, 0, 0);
    // Segunda passada deslocada dá a sensação de pincel atômico.
    ctx.globalAlpha = 0.32;
    ctx.fillText(char, 1.6, 1.3);
    ctx.restore();

    cursor += width;
  }
}

function makeBannerTexture(lines, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const random = mulberry32(seed);

  ctx.fillStyle = CLOTH_COLOR;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Trama sutil do tecido.
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#8C8274';
  for (let y = 4; y < canvas.height; y += 7) {
    ctx.fillRect(0, y, canvas.width, 1);
  }
  ctx.globalAlpha = 1;

  // Borda pintada à mão.
  ctx.strokeStyle = GREVE_RED;
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

  // Ilhotas / respingos de tinta vermelha nas bordas.
  ctx.fillStyle = GREVE_RED;
  for (let i = 0; i < 14; i += 1) {
    ctx.globalAlpha = 0.10 + random() * 0.22;
    const x = random() < 0.5 ? random() * 70 : canvas.width - random() * 70;
    const y = random() * canvas.height;
    ctx.beginPath();
    ctx.ellipse(x, y, 2 + random() * 8, 1 + random() * 4, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Texto em duas linhas com tipografia pesada e irregular.
  const lineY = lines.length > 1 ? [57, 113] : [80];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const size = fitFont(ctx, line, 452, 58, 30);
    ctx.fillStyle = GREVE_RED;
    drawBrushLine(ctx, line, lineY[i] ?? 80, size, random);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.name = `greve-banner-${seed}`;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function makeTapeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#F6F1E7';
  ctx.fillRect(0, 0, 64, 64);

  // Listras diagonais vermelhas/brancas.
  ctx.strokeStyle = GREVE_RED;
  ctx.lineWidth = 16;
  for (let offset = -64; offset <= 128; offset += 32) {
    ctx.beginPath();
    ctx.moveTo(offset, 64);
    ctx.lineTo(offset + 64, 0);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.name = 'greve-hazard-tape';
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function createChairGeometry() {
  const parts = [];

  function addBox(width, height, depth, x, y, z) {
    let geometry = new THREE.BoxGeometry(width, height, depth);
    if (geometry.index) {
      const nonIndexed = geometry.toNonIndexed();
      geometry.dispose();
      geometry = nonIndexed;
    }
    geometry.translate(x, y, z);
    parts.push(geometry);
  }

  // Assento (12 tris) + encosto (12 tris) + 4 pernas finas (48 tris) = 72.
  addBox(0.48, 0.05, 0.46, 0, 0.46, 0);
  addBox(0.48, 0.42, 0.05, 0, 0.68, -0.205);

  for (const sideX of [-1, 1]) {
    for (const sideZ of [-1, 1]) {
      addBox(0.035, 0.44, 0.035, sideX * 0.205, 0.22, sideZ * 0.195);
    }
  }

  const merged = mergeGeometries(parts, false);
  for (const geometry of parts) geometry.dispose();
  if (!merged) return null;

  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

function matrixForPlane(position, normal, width, height, uvRepeatX = 1) {
  const geometry = new THREE.PlaneGeometry(1, 1);

  if (uvRepeatX !== 1) {
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i += 1) {
      uv.setX(i, uv.getX(i) * uvRepeatX);
    }
    uv.needsUpdate = true;
  }

  const dummy = new THREE.Object3D();
  dummy.position.set(position.x, position.y, position.z);
  dummy.rotation.set(0, Math.atan2(normal.x, normal.z), 0);
  dummy.scale.set(width, height, 1);
  dummy.updateMatrix();
  geometry.applyMatrix4(dummy.matrix);
  return geometry;
}

function matrixForPost(x, z, height, rotationY) {
  const geometry = new THREE.CylinderGeometry(0.055, 0.075, 1, 6, 1);
  geometry.translate(0, 0.5, 0);

  const dummy = new THREE.Object3D();
  dummy.position.set(x, 0, z);
  dummy.rotation.set(0, rotationY, 0);
  dummy.scale.set(1, height, 1);
  dummy.updateMatrix();
  geometry.applyMatrix4(dummy.matrix);
  return geometry;
}

function mergeAndDispose(geometries) {
  if (geometries.length === 0) return null;
  const merged = mergeGeometries(geometries, false);
  for (const geometry of geometries) geometry.dispose();
  return merged;
}

export function createGreveLayer(scene, buildingColliders, roadSegments = []) {
  const colliders = Array.isArray(buildingColliders) ? buildingColliders : [];
  const segments = Array.isArray(roadSegments) ? roadSegments : [];
  const random = mulberry32(808);

  const bannerTextures = BANNER_LINES.map((lines, index) =>
    makeBannerTexture(lines, 300 + index)
  );
  const tapeTexture = makeTapeTexture();

  const bannerGeometries = [[], [], []];
  const postGeometries = [];
  const tapeGeometries = [];
  const sites = [];
  const usedIds = new Set();
  let bannerCount = 0;

  // 1) Faixas + piquete nos prédios-alvo reais do GeoJSON.
  for (const target of BANNER_TARGETS) {
    const collider = colliders.find((item) => item.id === target.id);
    if (!collider) continue;

    const banner = findBannerPlacement(collider, segments, colliders);
    let bannerVariant = -1;

    if (banner) {
      bannerVariant = bannerCount % BANNER_LINES.length;
      const height = banner.width / BANNER_ASPECT;
      const centerY = 1.2 + height / 2;
      const half = banner.width / 2;

      bannerGeometries[bannerVariant].push(
        matrixForPlane(
          { x: banner.center.x, y: centerY, z: banner.center.z },
          banner.normal,
          banner.width,
          height
        )
      );

      const postA = {
        x: banner.center.x - banner.tangent.x * half,
        z: banner.center.z - banner.tangent.z * half
      };
      const postB = {
        x: banner.center.x + banner.tangent.x * half,
        z: banner.center.z + banner.tangent.z * half
      };
      postGeometries.push(
        matrixForPost(postA.x, postA.z, 3.5, random() * Math.PI),
        matrixForPost(postB.x, postB.z, 3.5, random() * Math.PI)
      );

      bannerCount += 1;
    }

    const picket = findPicketPlacement(
      collider,
      segments,
      colliders,
      banner ? banner.normal : null
    );

    if (picket) {
      usedIds.add(target.id);
      sites.push({
        collider,
        picket,
        bannerVariant,
        target: true
      });
    } else if (banner) {
      // Sem piquete viável, a faixa ainda permanece (caso raro).
      usedIds.add(target.id);
    }
  }

  // 2) Piquetes extras em outros prédios acadêmicos até ~20 entradas.
  const academic = colliders
    .filter(
      (collider) =>
        collider &&
        collider.polygonXZ &&
        collider.polygonXZ.length >= 3 &&
        !usedIds.has(collider.id) &&
        ACADEMIC_PATTERN.test(collider.name || '') &&
        collider.maxX - collider.minX > 5 &&
        collider.maxZ - collider.minZ > 5
    )
    .sort((a, b) => hashString(a.id) - hashString(b.id));

  for (const collider of academic) {
    if (sites.length >= TARGET_PICKET_SITES) break;
    if (usedIds.has(collider.id)) continue;

    const picket = findPicketPlacement(collider, segments, colliders);
    if (!picket) continue;

    usedIds.add(collider.id);
    sites.push({ collider, picket, bannerVariant: -1, target: false });
  }

  // 3) Fita zebrada entre os postes de cada piquete (y = 0.95 m).
  for (const site of sites) {
    const { center, tangent, normal, tapeLength } = site.picket;
    const half = tapeLength / 2;

    const postA = {
      x: center.x - tangent.x * half,
      z: center.z - tangent.z * half
    };
    const postB = {
      x: center.x + tangent.x * half,
      z: center.z + tangent.z * half
    };
    postGeometries.push(
      matrixForPost(postA.x, postA.z, 1.45, random() * Math.PI),
      matrixForPost(postB.x, postB.z, 1.45, random() * Math.PI)
    );

    const repeat = Math.max(2, Math.round(tapeLength / 0.45));
    tapeGeometries.push(
      matrixForPlane(
        { x: center.x, y: 0.95, z: center.z },
        normal,
        tapeLength,
        0.08,
        repeat
      )
    );
  }

  // 4) Cadeiras universitárias empilhadas em ângulos tortos.
  const chairGeometry = createChairGeometry();
  const chairMaterial = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    flatShading: true
  });
  const chairCapacity = Math.max(1, sites.length * 8);
  const chairMesh = new THREE.InstancedMesh(
    chairGeometry,
    chairMaterial,
    chairCapacity
  );
  chairMesh.name = 'greve-chairs';
  chairMesh.castShadow = true;
  chairMesh.receiveShadow = true;
  chairMesh.count = 0;
  chairMesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  let chairIndex = 0;

  for (const site of sites) {
    const { center, tangent, normal, tapeLength } = site.picket;
    const side = random() < 0.5 ? -1 : 1;
    const candidates = [
      {
        x: center.x + tangent.x * side * (tapeLength / 2 + 0.9) - normal.x * 0.2,
        z: center.z + tangent.z * side * (tapeLength / 2 + 0.9) - normal.z * 0.2
      },
      {
        x: center.x - tangent.x * side * (tapeLength / 2 + 0.9) - normal.x * 0.2,
        z: center.z - tangent.z * side * (tapeLength / 2 + 0.9) - normal.z * 0.2
      },
      { x: center.x - normal.x * 0.4, z: center.z - normal.z * 0.4 }
    ];

    const stackPosition = candidates.find((candidate) =>
      isSpotClear(
        candidate.x,
        candidate.z,
        site.collider.id,
        segments,
        colliders
      )
    );
    if (!stackPosition) continue;

    const chairCount = 4 + Math.floor(random() * 5); // 4..8
    for (let i = 0; i < chairCount && chairIndex < chairCapacity; i += 1) {
      dummy.position.set(
        stackPosition.x + (random() - 0.5) * 0.55,
        i * 0.14 + random() * 0.03,
        stackPosition.z + (random() - 0.5) * 0.55
      );
      dummy.rotation.set(
        (random() - 0.5) * 0.26,
        random() * Math.PI * 2,
        (random() - 0.5) * 0.3
      );
      dummy.scale.setScalar(0.94 + random() * 0.12);
      dummy.updateMatrix();

      chairMesh.setMatrixAt(chairIndex, dummy.matrix);
      chairMesh.setColorAt(
        chairIndex,
        CHAIR_COLORS[Math.floor(random() * CHAIR_COLORS.length)]
      );
      chairIndex += 1;
    }
  }

  chairMesh.count = chairIndex;
  chairMesh.instanceMatrix.needsUpdate = true;
  if (chairMesh.instanceColor) chairMesh.instanceColor.needsUpdate = true;
  chairMesh.computeBoundingSphere();

  const group = new THREE.Group();
  group.name = 'greve';

  const bannerMeshes = [];
  for (let variant = 0; variant < bannerGeometries.length; variant += 1) {
    const merged = mergeAndDispose(bannerGeometries[variant]);
    if (!merged) continue;

    const material = new THREE.MeshLambertMaterial({
      map: bannerTextures[variant],
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = `greve-banner-${variant + 1}`;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    bannerMeshes.push(mesh);
  }

  const mergedPosts = mergeAndDispose(postGeometries);
  if (mergedPosts) {
    const postMaterial = new THREE.MeshLambertMaterial({ color: 0x3f3a34 });
    const postMesh = new THREE.Mesh(mergedPosts, postMaterial);
    postMesh.name = 'greve-posts';
    postMesh.castShadow = true;
    postMesh.receiveShadow = true;
    group.add(postMesh);
  }

  const mergedTape = mergeAndDispose(tapeGeometries);
  if (mergedTape) {
    const tapeMaterial = new THREE.MeshLambertMaterial({
      map: tapeTexture,
      side: THREE.DoubleSide
    });
    const tapeMesh = new THREE.Mesh(mergedTape, tapeMaterial);
    tapeMesh.name = 'greve-hazard-tape';
    tapeMesh.castShadow = false;
    tapeMesh.receiveShadow = true;
    group.add(tapeMesh);
  }

  if (chairIndex > 0) {
    group.add(chairMesh);
  } else {
    chairMesh.dispose();
  }

  scene.add(group);

  return {
    group,
    bannerMeshes,
    chairMesh,
    sites,
    bannerCount,
    picketCount: sites.length,
    chairCount: chairIndex
  };
}
