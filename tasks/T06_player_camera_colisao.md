# T06 — Player em 3ª Pessoa, Câmera Suave e Colisão nos Prédios

## 🎯 Objetivo
Substituir a câmera orbital de debug pelo jogador em 3ª pessoa (avatar estilizado *capsule/pill* com mochila, movimento `WASD` + `Shift` + `Espaço`), câmera *over-the-shoulder* suave que não atravessa prédios, e colisão sólida contra os 324 prédios.

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ART_DIRECTION.md`, `src/world/coords.js`, `src/world/buildings.js`, `src/main.js`
- **Criar:**
  - `src/player/collision.js`
  - `src/player/player.js`
  - `src/player/camera.js`
- **Editar:** `src/main.js` (trocar `OrbitControls` pelo loop do player/câmera; manter tecla `F4` para alternar temporariamente câmera livre de debug se precisar inspecionar)
- **Não tocar:** `data/`, `src/render/`, `src/world/`

---

## 🔧 Especificação Obrigatória

### 1. `src/player/collision.js`
Exportar `resolvePlayerCollision(x, z, radius, colliders)` retornando `{ x, z }`:
- Fazer *broadphase* por AABB (`minX - radius .. maxX + radius`, `minZ - radius .. maxZ + radius`).
- Para candidatos próximos, checar ponto-no-polígono (`polygonXZ`) e distância mínima às arestas do polígono, empurrando o círculo `(x, z, radius)` para fora da parede (permitindo deslizar suavemente ao longo da parede sem travar!).

### 2. `src/player/player.js`
Exportar `createPlayer(scene, startPos)`:
- **Spawn padrão:** próximo ao **Portão 1 (P1)** em `latLonToXZ(-46.71745, -23.56165)` *(na via de entrada livre, a ~22 m da Portaria 1 — não use `-46.7176, -23.5613` pois encosta em Vestiários!)*, olhando para oeste-noroeste (em direção ao campus).
- **Visual do Avatar (estilo Stanford/Cozy):**
  - Corpo `CapsuleGeometry(0.28, 0.75, 4, 10)` com camiseta azul USP (`THEME.USP_BLUE`), cabeça esférica clara, **mochilinha quadrada** nas costas (`BoxGeometry(0.38, 0.45, 0.18)`), e sombra projetada (`castShadow = true`).
  - Ajustar offsets internos em `+Y` para os pés tocarem exatamente `y = 0` quando `player.group.position.y === 0` (altura total `~1.75 m`).
- **Controles e Física:**
  - `W/A/S/D` ou setas: mover **em relação ao `yaw` da câmera** (`5.5 m/s`), `Shift`: correr (`10.5 m/s`), `Espaço`: pular (`vy = 6.2 m/s`, gravidade `-18 m/s²`, chão `y = 0`).
  - Passar o novo `(nx, nz)` por `resolvePlayerCollision(nx, nz, 0.38, colliders)`.
  - Rotacionar o boneco suavemente na direção do movimento e aplicar leve balanço de passo baseado na distância percorrida (não no tempo parado).
  - Suportar `player.setVisible(bool)`, `player.setPosition(x, y, z)` e `player.position` (usados quando o player entrar no ônibus/carro e pelo `lighting.update(player.position)`).

### 3. `src/player/camera.js`
Exportar `createThirdPersonCamera(camera, domElement, colliders)`:
- Clique/arraste do mouse (ou PointerLock opcional ao clicar no canvas) gira o `yaw` e `pitch` (`-0.25` a `+0.85 rad`) suavemente ao redor do jogador.
- Scroll do mouse ajusta zoom entre `3.5 m` e `12 m` (padrão `~5.0 m`).
- Deslocamento *over-the-shoulder* suave com `lerp` exponencial, e leve aumento de FOV (`55° → 60°`) ao correr com `Shift`.
- Suportar `setEnabled(bool)` (para pausar captura de mouse/teclado quando em `FREE_CAM`, `TITLE` ou modal `Sobre`).
- Anti-clipping simples: ao calcular a posição desejada da câmera, testar raios/passos da cabeça do jogador até a câmera contra `colliders`; se cair dentro de algum `buildingCollider`, puxar a distância para a frente até não ficar dentro da parede.
- Retornar `{ update(dt, targetPos, isRunning), getYaw(), setEnabled(bool) }`.

---

## 🚫 Não Faça Isso
- Não travar o personagem na quina do prédio (precisa deslizar na parede ao andar na diagonal).
- Não deixar o mouse inutilizável sem aviso — se usar PointerLock, mostrar uma dica discreta ou suportar arrastar com botão esquerdo sem precisar de PointerLock obrigatório.
- Não apagar a câmera livre de vez: deixe a tecla `F4` alternando entre `Player` e `Câmera Livre` para facilitar testar as próximas tarefas!

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Recarregue `http://localhost:8000`.
2. [ ] Você nasce perto do **Portão 1** com um bonequinho estiloso de mochila olhando para dentro da USP.
3. [ ] `WASD` anda, `Shift` corre (dando sensação de escala 1:1 realista), `Espaço` pula e o mouse gira a câmera ao redor do boneco.
4. [ ] Ao caminhar em direção a um prédio e encostar na parede, o boneco **não atravessa** e desliza suavemente pela lateral.
5. [ ] Você consegue caminhar a pé do Portão 1 pela Av. Prof. Luciano Gualberto até a Praça do Relógio e a Poli a **~60 fps**.
6. [ ] Tecla `F4` ainda permite voar livremente caso queira inspecionar algo de cima.
7. [ ] Console `F12`: **0 erros**.
