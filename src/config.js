// ---------------------------------------------------------------------------
// Configuracao central do gemeo digital da Piscina Olimpica do Pacaembu.
// Toda geometria, camera e exportacao YOLO deve ler daqui - nunca hardcodar.
// Sistema de coordenadas: metros, Y para cima.
//   X = largura da piscina (25 m) e eixo longitudinal das raias
//   Z = comprimento da piscina (50 m); as raias ocupam Z [-25, 0]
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

export const BUILDING = {
  serviceWallZ: -37,
  serviceWallWidth: 48,
  serviceWallHeight: 4.6,
  serviceWallDepth: 1.2,
  facadeCurveControlY: 13.4,
  scoreboardX: 0,
  scoreboardY: 7.0,
  scoreboardWidth: 4.1,
  scoreboardHeight: 2.3,
  scoreboardScreenOffset: 0.9,
  scoreboardFrameOffset: 0.76,
  scoreboardFrameDepth: 0.28
};

export const LANDMARKS = {
  heroLightPole: {
    x: 22,
    z: 9,
    height: 15
  }
};

// 10 raias de 25 m no sentido da largura (X), posicionadas na metade norte
// do tanque e distribuidas ao longo de Z em faixas de 2,5 m.
export const LANES = {
  count: 10,
  width: 2.5,          // 10 x 2.5 = 25 m, distribuidos ao longo de Z
  length: 25,          // cada raia ocupa a largura da piscina (eixo X)
  regionStartZ: -25    // metade norte da piscina: Z [-25, 0]
};

// Blocos de partida reais: fileira na cabeceira norte, virada para o eixo
// longitudinal (50 m) e apoiada num plinto de concreto de 30 cm, como nas fotos.
export const START_BLOCKS = {
  endZ: -POOL.length / 2, // cabeceira norte, junto ao predio
  plinthHeight: 0.3,
  plinthDepth: 1.1,
  plinthWidth: POOL.width + 2 * (POOL.wallThickness + POOL.coping),
  bodyWidth: 0.6,
  bodyHeight: 0.5,
  bodyDepth: 0.72
};

export const DECK = {
  margin: 11, // deck se estende 11 m alem do tanque em cada lado
  // Bancos simples onde os decoys aparecem sentados/descansando.
  benches: [
    { x: -15.2, z: 10.5, rot: Math.PI / 2 },
    { x: -15.2, z: 15.0, rot: Math.PI / 2 },
    { x: -15.2, z: 19.5, rot: Math.PI / 2 },
    { x: -7.0, z: 29.0, rot: Math.PI },
    { x: -1.5, z: 29.0, rot: Math.PI },
    { x: 4.0, z: 29.0, rot: Math.PI },
    { x: 14.8, z: 7.0, rot: -Math.PI / 2 },
    { x: 14.8, z: 11.5, rot: -Math.PI / 2 }
  ],
  umbrellas: [
    { x: -17.4, z: -7, radius: 1.35 },
    { x: -17.4, z: 9, radius: 1.35 },
    { x: -11, z: 29, radius: 1.35 },
    { x: -1, z: 29, radius: 1.35 },
    { x: 9, z: 29, radius: 1.35 },
    { x: -16, z: 31, radius: 1.35 }
  ]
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
    fov: 45,                        // grande angular, mas menos distorcida
    position: [-24.0, 12.6, -3.2],    // mais perto e ligeiramente elevada, como a foto real
    target: [-1.5, -1.8, -10.5],     // enquadra o tanque e aproxima a borda inferior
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

// Pixelacao do display (nao altera a exportacao do dataset). Cada unidade
// multiplica o tamanho aparente do pixel renderizado; 1 = resolucao nativa.
export const PIXELATION = {
  default: 2,
  min: 1,
  max: 12
};

// Efeitos de camera do display (nao alteram a exportacao do dataset).
// O desfoque e aplicado via CSS sobre o canvas final, preservando o pipeline
// de cor/tone mapping do render direto. Granulacao, vinheta e leve perda de
// saturacao/contraste completam o aspecto de camera barata vista de longe.
export const CAMERA_EFFECTS = {
  blur: {
    default: 1.8, // px
    min: 0,
    max: 10,
    step: 0.1
  },
  grain: 0.06,        // opacidade da granulacao do sensor
  vignette: 0.26,     // escurecimento progressivo nos cantos
  saturation: 0.94,   // leve dessaturacao atmosferica
  contrast: 0.97      // leve perda de contraste a distancia
};

export const AGENTS = {
  swimmerCount: 10,        // um nadador em cada raia de 25 m
  swimmerEndClearance: 1.5, // margem segura dos nadadores em relacao as cabeceiras
  decoyCount: 88,           // pessoas detalhadas na borda/deck, sem label
  crowdMezzanine: 120,     // publico no mezanino
  crowdStands: 900,        // publico na arquibancada (em pe e sentado)
  crowdDeck: 200,          // publico em pe no deck
  // Escala global dos humanos: deixa as pessoas um pouco menores em relacao
  // a piscina, como nas fotos reais. Nadadores recebem um reforco para a
  // silhueta ficar legivel a distancia.
  humanScale: 0.9,
  swimmerScale: 0.8
};
