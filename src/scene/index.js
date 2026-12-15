import { createEnvironment } from './environment.js';
import { createBuilding } from './building.js';
import { createGrandstand } from './grandstand.js';
import { createMezzanine } from './mezzanine.js';
import { createPool } from './pool.js';
import { createLanes } from './lanes.js';
import { createTower } from './tower.js';
import { createAgents } from '../agents/swimmers.js';

/**
 * Monta a cena completa na ordem correta e devolve as referencias.
 */
export function buildScene(scene) {
  const environment = createEnvironment(scene);
  const building = createBuilding(scene);
  const grandstand = createGrandstand(scene);
  const mezzanine = createMezzanine(scene);
  const pool = createPool(scene);
  const lanes = createLanes(scene);
  const tower = createTower(scene);
  const agents = createAgents(scene);

  return { environment, building, grandstand, mezzanine, pool, lanes, tower, agents };
}
