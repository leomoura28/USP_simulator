import { DATASET } from '../config.js';

/**
 * Domain randomization (esqueleto). Na Fase 03 isto passa a sortear:
 *  - angulo/elevacao do sol e horario
 *  - turbidez e amplitude das ondas
 *  - atribuicao de raias, posicao e fase de braco
 *  - pan/tilt da camera
 */
export function createRandomizer({ agents, lighting, sun }) {
  const state = {
    timeOfDay: 12,
    turbidity: 0.2,
    wind: 0
  };

  function randomize() {
    state.timeOfDay = 7 + Math.random() * 11;          // 07h..18h
    state.turbidity = Math.random();                    // 0..1
    state.wind = (Math.random() * 2 - 1) * Math.PI;     // direcao

    // Reposiciona nadadores
    agents?.randomize?.();

    // Ajusta a direcao do sol de forma simples (Fase 03 refina)
    if (sun) {
      const azim = (state.timeOfDay / 24) * Math.PI * 2;
      sun.position.set(Math.cos(azim) * 200, 120 + Math.random() * 60, Math.sin(azim) * 200);
    }
    return { ...state };
  }

  return { randomize, state, DATASET };
}
