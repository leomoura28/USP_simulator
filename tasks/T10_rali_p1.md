# T10 — Modo Rali da Poli (Carro Cozy Boxy, Lombadas, Dano e Cronômetro)

## 🎯 Objetivo
Implementar a mecânica assinatura do MVP (**Rali da Poli**): um carro popular estilo *Cozy Boxy* (inspirado no Uno Mille com escadinha no teto!) estacionado na **Av. Prof. Luciano Gualberto junto à Reitoria / FEA**, **6 lombadas físicas** ao longo do eixo **Luciano Gualberto → Praça Ramos de Azevedo → Av. Prof. Almeida Prado**, física de pulo + *squash & stretch* + faíscas + dano na suspensão acima de `30 km/h`, e cronômetro até a chegada em frente à **Metalúrgica / Terminal**.

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ART_DIRECTION.md`, `docs/MVP_FEATURES.md`, `src/world/coords.js`, `src/player/collision.js`, `src/main.js`
- **Criar:**
  - `src/world/speedbumps.js`
  - `src/vehicles/rally_car.js`
- **Editar:** `src/main.js` (integrar modo `Rali da Poli` com tecla `E` ao lado do carro, tecla `R` para reiniciar na Reitoria/Luciano Gualberto e manter `F3/F4/F5` funcionando)
- **Não tocar:** `data/`, `src/render/`, `src/world/buildings.js`

---

## 🔧 Especificação Obrigatória

### 1. `src/world/speedbumps.js`
Exportar `createSpeedBumps(scene)` retornando `{ bumps }`:
- Colocar **6 lombadas** exatamente sobre o percurso **Av. Prof. Luciano Gualberto → Praça Ramos de Azevedo → Av. Prof. Almeida Prado** (orientadas perpendicularmente ao vetor direção `(dirX, dirZ)` de cada ponto):
  1. `[-46.729450, -23.559210]`, dir `(-0.887, -0.462)` *(Luciano Gualberto / FEA)*
  2. `[-46.731044, -23.558480]`, dir `(-0.897, -0.442)` *(Luciano Gualberto / Elétrica)*
  3. `[-46.732619, -23.557712]`, dir `(-0.863, -0.506)` *(Luciano Gualberto / Biênio)*
  4. `[-46.734093, -23.557181]`, dir `(0.787, -0.617)` *(anel asfaltado da Praça Ramos de Azevedo; o ponto anterior ficava no gramado, longe da via)*
  5. `[-46.733898, -23.556276]`, dir `(0.468, -0.884)` *(Almeida Prado / IPT-Civil)*
  6. `[-46.733024, -23.554756]`, dir `(0.468, -0.884)` *(Almeida Prado / Civil)*
- Cada lombada é uma barra transversal baixa (`largura 8.5 m`, `comprimento 1.8 m`, `altura 0.18 m`) em `y = 0.04`, rotacionada em Y por `Math.atan2(dirX, dirZ)`, pintada com listras diagonais `THEME.USP_YELLOW` (`#F2C94C`) e `THEME.ASPHALT` via `CanvasTexture` (`SRGBColorSpace`).
- Retornar array `bumps` com `{ x, z, radius: 4.5, dirX, dirZ }` para checagem rápida de passagem do carro.

### 2. `src/vehicles/rally_car.js`
Exportar `createRallyCar(scene, buildingColliders, speedBumps)` retornando `{ mesh, state, enter(player), exit(player), reset(), update(dt, keys, camera) }`:
- **Local inicial (Reitoria / FEA):** `latLonToXZ(-46.72787, -23.55997)` *(sobre a pista da Av. Prof. Luciano Gualberto)*, apontado para oeste-noroeste em direção à Poli (`latLonToXZ(-46.72971, -23.55909)`).
- **Meta de chegada (Metalúrgica / Terminal):** área de chegada em `latLonToXZ(-46.73213, -23.55325)` *(diretamente sobre a pista da Av. Prof. Almeida Prado)*, marcada por um arco/bandeirola quadriculada discreta sobre a rua (`y = 0.05`).
- **Visual “Cozy Boxy”:**
  - Carroceria compacta (`~3.6 m x 1.55 m x 1.45 m`) em tom claro/bege ou prata suave (`#E6E1D6`) com cantos chanfrados, para-brisa `#8ECAE6`, 2 faróis redondos na frente, 4 rodas pretas gordinhas que esterçam na frente e giram com a velocidade, e **uma escadinha minimalista no teto**!
- **Direção, Câmera e Dano:**
  - `W/S`: acelerar/frear/ré (velocidade máxima `~85 km/h`); `A/D`: virar; `Espaço`: freio de mão.
  - Em `mode === 'CAR'`, a câmera segue atrás do carro suavemente (`lookAt` à frente do capô).
  - Exibir num mini-overlay temporário em HTML (que a `T11` integrará no `hud.js`) a velocidade (`km/h`), integridade (`100%`) e cronômetro (`00:00.0`), além de prompt `[E] Entrar no carro do Rali` quando em `FOOT` a `< 5 m` do carro.
  - **Regra das lombadas:** ao cruzar qualquer lombada (`dist < 4.5 m`) com `speedKmh > 30`:
    - Pulo vertical (`vy = min(6.5, speedKmh * 0.09)`), efeito *squash & stretch* na carroceria (`scale.y` achata/estica brevemente e volta com mola), **partículas de faíscas amarelas** (`Points` ou pequenos cubos caindo com gravidade) e dano de `15%` a `30%` na integridade (com cooldown de `0.8 s` por lombada).
  - Se `integrity <= 0`: carro quebra (fumaça cinza simples saindo do capô), para, mostra banner `"Suspensão destruída! Aperte [R] para tentar de novo ou [E] para sair"`, e permite sair a pé (`resolvePlayerCollision` ao lado do carro) ou reiniciar na largada (`R`).
  - Se cruzar a chegada na Metalúrgica (`dist < 10 m`) com `integrity > 0`: trava o tempo final e mostra banner `"Chegou à Metalúrgica em XX.Xs! (Integridade: YY%)"`.
  - Colisão com `buildingColliders` (`resolvePlayerCollision` com raio `~1.6 m`) faz o carro bater/reduzir velocidade sem atravessar prédios.

---

## 🚫 Não Faça Isso
- Não fazer o carro voar para fora do mapa ou atravessar prédios.
- Não esquecer o *cooldown* na lombada (senão 1 lombada tira 100% de dano em 4 frames!).
- Não deixar o carro impossível de controlar — use direção arcade responsiva e estável.

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Recarregue `http://localhost:8000`.
2. [ ] Na Av. Prof. Luciano Gualberto junto à Reitoria/FEA (ou apertando `R` após testar), há um **carro quadradinho fofo com escadinha no teto**, e ao longo do trajeto até a Metalúrgica há **6 lombadas amarelas**.
3. [ ] Ao chegar perto e apertar `E`, você entra no carro e dirige suavemente pela avenida (`WASD`).
4. [ ] Passar numa lombada **devagar (`<= 30 km/h`)** não tira vida do carro.
5. [ ] Passar numa lombada **rápido (`> 30 km/h`)** faz o carro **quicar, achatar levemente, soltar faíscas amarelas** e perder integridade.
6. [ ] Ao cruzar a chegada na Metalúrgica/Terminal, o cronômetro para e mostra seu tempo final. Apertar `R` reinicia na largada.
7. [ ] Console `F12`: **0 erros**.
