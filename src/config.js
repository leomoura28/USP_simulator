// ---------------------------------------------------------------------------
// Configuracao central do gemeo digital da Piscina Olimpica do Pacaembu.
// Toda geometria, camera e exportacao YOLO deve ler daqui - nunca hardcodar.
// Sistema de coordenadas: metros, Y para cima.
//   X = largura da piscina (25 m)  -> direcao das raias de 25 m
//   Z = comprimento da piscina (50 m)
//   Origem = centroide do poligono real em ref/pacaembu_piscina.geojson
// ---------------------------------------------------------------------------

export const ORIGIN = {
  lon: -46.6652008,
  lat: -23.5507671,
  note: 'Centroide da Piscina Olimpica Mercado Livre (way/165472951)'
};

export const METERS_PER_DEG_LAT = 110750;
export const METERS_PER_DEG_LON_EQ = 111320;

export const POOL = {
  length: 50,      // eixo Z
  width: 25,       // eixo X
  depth: 2.0,      // GeoJSON: depth=2
  wallThickness: 0.45,
  coping: 0.35,
  waterLevel: -0.22
};

// 10 raias de 25 m no sentido da LARGURA (X), empacotadas na metade NORTE
// do comprimento (Z em [-25, 0]). A metade sul fica como agua livre.
export const LANES = {
  count: 10,
  width: 2.5,          // 10 x 2.5 = 25 m -> metade do comprimento
  length: 25,          // comprimento da raia = largura da piscina (X)
  regionStartZ: -25,   // inicio (borda norte) da area com raias
  blockEndSign: +1     // blocos no lado +X (leste)
};

export const DECK = {
  margin: 11 // deck se estende 11 m alem do tanque em cada lado
};

// Mezanino do Pacaembu: plataforma elevada sobre o predio norte, de frente
// para a piscina, com guarda-corpo de metal e escada lateral.
export const MEZZANINE = {
  width: 48,
  depth: 5.0,
  height: 4.6,       // cota do piso
  frontZ: -31.8,     // borda voltada para a piscina
  backZ: -36.8,      // encosta no predio
  railHeight: 1.05
};

export const CAMERAS = {
  guarita: {
    name: 'Vista da guarita',
    fov: 62,                       // ultra-wide (~0,5x de celular; ~120 deg diagonal)
    position: [-31.5, 14.0, 0.0],  // em cima da arquibancada oeste, recuada ~1.5 m
    target: [-4.0, 0.0, -9.0],     // mira a area das raias (metade norte)
    jitterPanDeg: 2.0,
    jitterTiltDeg: 2.0
  },
  overview: {
    name: 'Vista panoramica',
    fov: 45,
    position: [-78, 72, 96],
    target: [0, 0, -4]
  },
  closeup: {
    name: 'Close nos humanos',
    fov: 42,
    position: [-13.8, 1.8, -4.0],
    target: [2.0, 0.05, -16.0],
    jitterPanDeg: 0,
    jitterTiltDeg: 0
  }
};

export const DATASET = {
  classNames: { 0: 'swimmer' },
  imageWidth: 1280,
  imageHeight: 720,
  batchSize: 1000,
  trainSplit: 0.8,
  valSplit: 0.1
};

export const AGENTS = {
  swimmerCount: 10,
  decoyCount: 26,          // pessoas detalhadas na borda/deck
  crowdMezzanine: 80,      // publico no mezanino
  crowdStands: 260,        // publico na arquibancada
  crowdDeck: 40,           // publico em pe no deck
  // Escala global dos humanos: deixa as pessoas um pouco menores em relacao
  // a piscina, como nas fotos reais (de ~1,75 m para ~1,5 m aparentes).
  humanScale: 0.86
};
