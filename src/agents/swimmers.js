import * as THREE from 'three';
import { POOL, LANES, AGENTS, DECK } from '../config.js';
import { Human } from './Human.js';
import { createCrowd } from './crowd.js';
import { makeWakeTexture, makeFoamTexture } from '../scene/util.js';

const wl = POOL.waterLevel;
const laneCenterZ = (lane) => LANES.regionStartZ + LANES.width * (lane + 0.5);
const rand = (a, b) => a + Math.random() * (b - a);

function getWallApproach(swimmer) {
  const headX = swimmer.heading * swimmer.baseX + 0.6;
  const distanceToWall = LANES.length / 2 - headX;
  const t = THREE.MathUtils.clamp((3.2 - distanceToWall) / 2.8, 0, 1);
  return t * t * (3 - 2 * t);
}

function sampleLaneLength(count) {
  const usableLength = LANES.length - AGENTS.swimmerEndClearance * 2;
  const segmentLength = usableLength / count;
  const positions = Array.from({ length: count }, (_, i) => (
    -LANES.length / 2 + AGENTS.swimmerEndClearance
      + (i + 0.5 + rand(-0.2, 0.2)) * segmentLength
  ));

  for (let i = positions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }
  return positions;
}

let wakeTexture = null;
let foamTexture = null;
function getWakeTexture() {
  if (!wakeTexture) wakeTexture = makeWakeTexture();
  return wakeTexture;
}
function getFoamTexture() {
  if (!foamTexture) foamTexture = makeFoamTexture();
  return foamTexture;
}

// ---------------------------------------------------------------------------
// Espuma procedural: aneis, esteira/rastro branco na agua, manchas e bolhas.
// No update, o corpo mergulha perto da cabeceira enquanto a espuma fica na superficie.
// ---------------------------------------------------------------------------
function createFoam(group) {
  const foam = new THREE.Group();
  foam.renderOrder = 3;
  group.add(foam);

  // Halo irregular de espuma em volta do corpo (substitui aneis perfeitos).
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(2.75, 1.32),
    new THREE.MeshBasicMaterial({
      map: getFoamTexture(),
      color: 0xffffff,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.set(-0.06, 0.003, 0);
  halo.renderOrder = 3;
  foam.add(halo);

  // Rastro branco alongado atras do nadador (cabeca aponta +X local).
  const wake = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 1.05),
    new THREE.MeshBasicMaterial({
      map: getWakeTexture(),
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(-1.2, 0.002, 0);
  wake.renderOrder = 2;
  foam.add(wake);

  // Manchas de espuma em volta do tronco/bracos.
  const patches = [];
  const patchGeo = new THREE.SphereGeometry(1, 8, 6);
  for (let i = 0; i < 9; i++) {
    const patch = new THREE.Mesh(
      patchGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      })
    );
    const side = i % 2 === 0 ? 1 : -1;
    patch.position.set(
      rand(-0.9, 0.75),
      0.004,
      side * rand(0.12, 0.42)
    );
    patch.scale.set(rand(0.07, 0.19), 0.018, rand(0.035, 0.085));
    patch.userData.baseX = patch.position.x;
    patch.userData.baseZ = patch.position.z;
    patch.userData.phase = Math.random() * Math.PI * 2;
    patch.renderOrder = 3;
    foam.add(patch);
    patches.push(patch);
  }

  // Gotas/bolhas que sobem e somem.
  const bubbles = [];
  const bubbleGeo = new THREE.SphereGeometry(0.03, 6, 5);
  for (let i = 0; i < 14; i++) {
    const b = new THREE.Mesh(
      bubbleGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false })
    );
    b.position.set(rand(-1.0, 0.8), 0.02, rand(-0.45, 0.45));
    b.userData.baseX = b.position.x;
    b.userData.baseZ = b.position.z;
    b.userData.phase = Math.random();
    b.userData.speed = 0.35 + Math.random() * 0.65;
    b.userData.size = 0.6 + Math.random() * 0.9;
    b.renderOrder = 4;
    foam.add(b);
    bubbles.push(b);
  }

  group.userData.foam = { group: foam, halo, wake, patches, bubbles };
  const s = group.scale.x || 1;
  foam.position.y = 0.02 / s; // superficie da agua (grupo em y = waterLevel)
  return foam;
}

function animateFoam(foam, t, edgeIntensity) {
  foam.group.scale.set(
    1 + edgeIntensity * 0.2,
    1,
    1 + edgeIntensity * 0.45
  );

  if (foam.halo) {
    const pulse = 1 + 0.035 * Math.sin(t * 2.1);
    foam.halo.scale.set(pulse, 1 + 0.05 * Math.sin(t * 2.6), pulse);
    foam.halo.material.opacity = Math.min(
      0.92,
      (0.52 + 0.1 * Math.sin(t * 2.3)) * (1 + edgeIntensity * 0.65)
    );
    foam.halo.position.z = Math.sin(t * 1.2) * 0.025;
  }

  if (foam.wake) {
    foam.wake.material.opacity = Math.min(
      0.94,
      (0.58 + 0.12 * Math.sin(t * 2.0)) * (1 + edgeIntensity * 0.6)
    );
    foam.wake.scale.x = 1 + 0.025 * Math.sin(t * 1.7);
  }

  for (const p of foam.patches) {
    const pulse = 0.85 + 0.25 * Math.sin(t * 2.7 + p.userData.phase);
    p.position.y = 0.004 + 0.004 * Math.sin(t * 2 + p.userData.phase);
    p.position.x = p.userData.baseX + Math.sin(t * 1.4 + p.userData.phase) * 0.05;
    p.position.z = p.userData.baseZ + Math.cos(t * 1.1 + p.userData.phase) * 0.035;
    p.material.opacity = Math.min(
      0.82,
      (0.24 + 0.16 * pulse) * (1 + edgeIntensity * 0.75)
    );
  }

  for (const b of foam.bubbles) {
    const p = (t * b.userData.speed + b.userData.phase) % 1;
    b.position.y = 0.02 + p * 0.38;
    b.position.x = b.userData.baseX + Math.sin(t * 3 + b.userData.phase * 6) * 0.035;
    b.position.z = b.userData.baseZ + Math.cos(t * 2.5 + b.userData.phase * 5) * 0.035;
    b.material.opacity = Math.min(0.92, 0.62 * (1 - p) * (1 + edgeIntensity * 0.65));
    b.scale.setScalar(b.userData.size * (0.7 + p * 0.8) * (1 + edgeIntensity * 0.25));
  }
}

// ---------------------------------------------------------------------------
/** Nadador detalhado (classe 0). */
function makeSwimmer() {
  const suits = [0x182b3a, 0x263e78, 0x9d3837, 0xe7e4d8];
  const caps = [0xf1d34b, 0xe8ece8, 0xd94b3f, 0x2586ac];
  const human = new Human({
    gender: Math.random() < 0.5 ? 'male' : 'female',
    outfit: Math.random() < 0.55 ? 'jammer' : 'onepiece',
    cap: true,
    goggles: true,
    suit: suits[Math.floor(Math.random() * suits.length)],
    capColor: caps[Math.floor(Math.random() * caps.length)],
    scale: AGENTS.humanScale * AGENTS.swimmerScale
  });
  human.poseSwimming();
  createFoam(human.group);
  return human;
}

/** Pessoa em pe na borda/deck (decoy, sem rotulo YOLO). */
function makeDecoy(sitting = false) {
  const human = new Human({
    gender: Math.random() < 0.5 ? 'male' : 'female',
    outfit: Math.random() < 0.62 ? 'shirt' : 'jammer',
    cap: Math.random() < 0.22,
    goggles: false,
    scale: AGENTS.humanScale * rand(0.95, 1.08)
  });
  if (sitting) human.poseSitting();
  else human.poseStanding();
  return human;
}

/**
 * Agentes sinteticos: nadadores (classe 0) e decoys sem rotulo.
 */
export function createAgents(scene) {
  const group = new THREE.Group();
  const swimmers = [];
  const decoys = [];

  // Distribui os nadadores ao longo dos 25 m de cada raia.
  const totalSwimmers = AGENTS.swimmerCount;
  const lanePositions = sampleLaneLength(totalSwimmers);

  for (let i = 0; i < totalSwimmers; i++) {
    const lane = i % LANES.count;
    const x = lanePositions[i];
    const z = laneCenterZ(lane);

    const human = makeSwimmer();
    human.group.position.set(x, wl, z);
    // Corpo ao longo de X; cabeca aponta para uma das duas cabeceiras.
    const heading = Math.random() < 0.5 ? 1 : -1;
    human.group.rotation.y = heading > 0 ? 0 : Math.PI;
    group.add(human.group);

    swimmers.push({
      id: `swimmer-${i + 1}`,
      classId: 0,
      object: human.group,
      human,
      lane,
      heading,
      radius: 0.9,
      height: 0.5,
      halfExtents: human.halfExtents,
      centerY: human.centerY,
      baseX: x,
      baseZ: z,
      phase: Math.random() * Math.PI * 2
    });
  }

  // ---------------------------------------------------------------
  // Decoys detalhados: em pe na borda e sentados nos bancos.
  // ---------------------------------------------------------------
  const seatedCount = Math.min(AGENTS.decoyCount, DECK.benches.length * 2);
  const standingCount = AGENTS.decoyCount - seatedCount;
  const westStanding = Math.round(standingCount * 0.42);
  const southStanding = Math.round(standingCount * 0.28);
  const eastStanding = Math.round(standingCount * 0.18);
  const northStanding = standingCount - westStanding - southStanding - eastStanding;
  const standingSpots = [];

  for (let i = 0; i < westStanding; i++) {
    standingSpots.push({ x: rand(-19, -13.8), z: rand(-25, 27), rot: Math.PI / 2 });
  }
  for (let i = 0; i < southStanding; i++) {
    standingSpots.push({ x: rand(-16, 16), z: rand(27.5, 32), rot: Math.PI });
  }
  for (let i = 0; i < eastStanding; i++) {
    standingSpots.push({ x: rand(13.8, 19), z: rand(-22, 24), rot: -Math.PI / 2 });
  }
  for (let i = 0; i < northStanding; i++) {
    standingSpots.push({ x: rand(-16, 16), z: rand(-30.2, -27.2), rot: 0 });
  }

  for (const spot of standingSpots) {
    const human = makeDecoy(false);
    human.group.position.set(spot.x, 0, spot.z);
    human.group.rotation.y = spot.rot + rand(-0.6, 0.6);
    group.add(human.group);
    decoys.push({ id: `decoy-${decoys.length + 1}`, classId: null, object: human.group, human });
  }

  // Distribui os decoys sentados pelos bancos, sem ultrapassar o total configurado.
  let seated = 0;
  for (const bench of DECK.benches) {
    const tx = Math.cos(bench.rot);
    const tz = -Math.sin(bench.rot);
    for (const off of [-0.5, 0.5]) {
      if (seated >= seatedCount) break;
      const human = makeDecoy(true);
      human.group.position.set(
        bench.x + tx * off,
        0.06,
        bench.z + tz * off
      );
      human.group.rotation.y = bench.rot;
      group.add(human.group);
      decoys.push({ id: `decoy-${decoys.length + 1}`, classId: null, object: human.group, human });
      seated++;
    }
    if (seated >= seatedCount) break;
  }

  scene.add(group);

  // Multidao instanciada no mezanino, arquibancada e deck.
  const crowd = createCrowd(scene);

  return {
    group,
    swimmers,
    decoys,
    crowd,
    /** Anima espuma/bolhas e uma leve flutuacao dos corpos. */
    update(t) {
      for (const s of swimmers) {
        const foam = s.object.userData.foam;
        const edgeIntensity = getWallApproach(s);
        if (foam) animateFoam(foam, t + s.phase, edgeIntensity);
        // Ao chegar na cabeceira, o corpo mergulha enquanto a espuma fica na superficie.
        if (s.human?.rig) {
          const bob = Math.sin(t * 2.2 + s.phase) * 0.018;
          s.human.rig.position.y = 0.11 - edgeIntensity * 0.58 + bob * (1 - edgeIntensity);
        }
      }
    },
    /** Reposiciona nadadores aleatoriamente (usado pelo randomizer). */
    randomize() {
      const positions = sampleLaneLength(swimmers.length);
      swimmers.forEach((s, index) => {
        s.baseX = positions[index];
        s.baseZ = laneCenterZ(s.lane);
        s.object.position.x = s.baseX;
        s.object.position.z = s.baseZ;
        s.heading = Math.random() < 0.5 ? 1 : -1;
        s.object.rotation.y = s.heading > 0 ? 0 : Math.PI;
      });
    }
  };
}
