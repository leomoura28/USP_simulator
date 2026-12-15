import * as THREE from 'three';
import { POOL, LANES, AGENTS } from '../config.js';
import { Human } from './Human.js';
import { createCrowd } from './crowd.js';

const wl = POOL.waterLevel;

// ---------------------------------------------------------------------------
// Espuma procedural: aneis na superficie + bolhas subindo (animado no update).
// ---------------------------------------------------------------------------
function createFoam(group) {
  const foam = new THREE.Group();
  group.add(foam);

  const rings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42 + i * 0.13, 0.026, 6, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = i * 0.004;
    ring.scale.set(1.65, 1, 1);
    foam.add(ring);
    rings.push(ring);
  }

  const bubbles = [];
  const bubbleGeo = new THREE.SphereGeometry(0.03, 6, 5);
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(
      bubbleGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false })
    );
    b.position.set(-0.15 - Math.random() * 0.85, 0.02, (Math.random() - 0.5) * 0.7);
    b.userData.baseX = b.position.x;
    b.userData.baseZ = b.position.z;
    b.userData.phase = Math.random();
    b.userData.speed = 0.35 + Math.random() * 0.55;
    foam.add(b);
    bubbles.push(b);
  }

  group.userData.foam = { group: foam, rings, bubbles };
  const s = group.scale.x || 1;
  foam.position.y = 0.015 / s; // superficie da agua (grupo em y = waterLevel)
  return foam;
}

function animateFoam(foam, t) {
  for (let i = 0; i < foam.rings.length; i++) {
    const ring = foam.rings[i];
    const pulse = 1 + 0.09 * Math.sin(t * 2.1 + i * 1.6);
    ring.scale.set(1.65 * pulse, pulse, pulse);
    ring.material.opacity = 0.16 + 0.16 * (0.5 + 0.5 * Math.sin(t * 2.5 + i));
  }

  for (const b of foam.bubbles) {
    const p = (t * b.userData.speed + b.userData.phase) % 1;
    b.position.y = 0.015 + p * 0.34;
    b.position.x = b.userData.baseX + Math.sin(t * 3 + b.userData.phase * 6) * 0.025;
    b.position.z = b.userData.baseZ + Math.cos(t * 2.5 + b.userData.phase * 5) * 0.025;
    b.material.opacity = 0.55 * (1 - p);
  }
}

// ---------------------------------------------------------------------------
/** Nadador detalhado (classe 0). */
function makeSwimmer() {
  const human = new Human({
    gender: Math.random() < 0.5 ? 'male' : 'female',
    outfit: Math.random() < 0.55 ? 'jammer' : 'onepiece',
    cap: true,
    goggles: true,
    scale: AGENTS.humanScale
  });
  human.poseSwimming();
  createFoam(human.group);
  return human;
}

/** Pessoa em pe na borda/deck (decoy, sem rotulo YOLO). */
function makeDecoy() {
  const human = new Human({
    gender: Math.random() < 0.5 ? 'male' : 'female',
    outfit: 'shirt',
    cap: Math.random() < 0.18,
    goggles: false,
    scale: AGENTS.humanScale
  });
  human.poseStanding();
  return human;
}

/**
 * Agentes sinteticos: nadadores (classe 0) e decoys sem rotulo.
 */
export function createAgents(scene) {
  const group = new THREE.Group();
  const swimmers = [];
  const decoys = [];

  const laneZ = (lane) => LANES.regionStartZ + LANES.width * (lane + 0.5);

  // Exatamente um atleta por raia, cobrindo todas as raias.
  const totalSwimmers = Math.min(AGENTS.swimmerCount, LANES.count);
  for (let i = 0; i < totalSwimmers; i++) {
    const lane = i % LANES.count;
    const x = (Math.random() - 0.5) * (POOL.width - 3);
    const human = makeSwimmer();
    human.group.position.set(x, wl, laneZ(lane));
    // Nadadores de raia apontam apenas no sentido da raia (+X ou -X).
    human.group.rotation.y = Math.random() < 0.5 ? 0 : Math.PI;
    group.add(human.group);

    swimmers.push({
      id: `swimmer-${i + 1}`,
      classId: 0,
      object: human.group,
      human,
      lane,
      radius: 0.9,
      height: 0.5,
      halfExtents: human.halfExtents,
      centerY: human.centerY,
      baseX: x,
      phase: Math.random() * Math.PI * 2
    });
  }

  // Decoys na borda / deck (nao recebem label YOLO)
  const decoySpots = [
    // oeste (perto da camera)
    [-15.5, -21], [-16.5, -15], [-15, -9], [-16.5, -3], [-15, 3],
    [-16.5, 9], [-15, 15], [-16.5, 20], [-15, 25],
    // sul (somente no deck, fora da agua: z > 26)
    [-10, 27.5], [-5, 29], [0, 27.5], [5, 29], [10, 27.5],
    [14, 28], [-13, 30],
    // leste
    [15, -17], [16.5, -11], [15, -5], [16.5, 1], [15, 7], [16.5, 13],
    // norte
    [-8, -29], [-2, -28], [5, -29], [11, -28], [17, -27]
  ];
  for (let i = 0; i < Math.min(AGENTS.decoyCount, decoySpots.length); i++) {
    const [x, z] = decoySpots[i];
    const human = makeDecoy();
    human.group.position.set(x, 0, z);
    human.group.rotation.y = Math.random() * Math.PI * 2;
    group.add(human.group);
    decoys.push({ id: `decoy-${i + 1}`, classId: null, object: human.group, human });
  }

  scene.add(group);

  // Multidao instanciada no mezanino, arquibancada e deck.
  const crowd = createCrowd(scene);

  return {
    group,
    swimmers,
    decoys,
    crowd,
    /** Anima apenas a espuma/bolhas (corpos permanecem estaticos). */
    update(t) {
      for (const s of swimmers) {
        const foam = s.object.userData.foam;
        if (foam) animateFoam(foam, t + s.phase);
      }
    },
    /** Reposiciona nadadores aleatoriamente (usado pelo randomizer). */
    randomize() {
      // Mantem um atleta por raia: cada indice recebe uma raia distinta.
      swimmers.forEach((s, i) => {
        const lane = i % LANES.count;
        s.lane = lane;
        s.baseX = (Math.random() - 0.5) * (POOL.width - 3);
        s.object.position.x = s.baseX;
        s.object.position.z = laneZ(lane);
        s.object.rotation.y = Math.random() < 0.5 ? 0 : Math.PI;
      });
    }
  };
}
