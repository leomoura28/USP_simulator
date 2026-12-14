# T10 — Modo Rali do P1 (Carro Cozy Boxy, Lombadas, Dano e Cronômetro)

## 🎯 Objetivo
Implementar a mecânica assinatura do MVP (**Rali do P1**): um carro popular estilo *Cozy Boxy* (inspirado no Uno Mille com escadinha no teto!) estacionado próximo ao Portão 1, lombadas físicas ao longo da Av. Prof. Luciano Gualberto, física de pulo + *squash & stretch* + faíscas + dano na suspensão acima de `30 km/h`, e cronômetro até a chegada no Biênio/Poli.

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ART_DIRECTION.md`, `docs/MVP_FEATURES.md`, `src/world/coords.js`, `src/player/collision.js`, `src/main.js`
- **Criar:**
  - `src/world/speedbumps.js`
  - `src/vehicles/rally_car.js`
- **Editar:** `src/main.js` (integrar modo `Rali do P1` com tecla `E` ao lado do carro, tecla `R` para reiniciar no P1 e passar estado `speedKmh`, `integrity`, `rallyTime` para o console/debug)
- **Não tocar:** `data/`, `src/render/`, `src/world/buildings.js`

---

## 🔧 Especificação Obrigatória

### 1. `src/world/speedbumps.js`
Exportar `createSpeedBumps(scene)` retornando `{ bumps }`:
- Colocar **6 lombadas** exatamente sobre o eixo real da **Av. Prof. Luciano Gualberto** (orientadas perpendicularmente ao vetor direção `(dirX, dirZ)` de cada ponto):
  1. `[-46.722922, -23.562689]`, dir `(-0.885, -0.465)`
  2. `[-46.724354, -23.561999]`, dir `(-0.885, -0.466)`
  3. `[-46.725779, -23.561295]`, dir `(-0.901, -0.434)`
  4. `[-46.727212, -23.560608]`, dir `(-0.871, -0.491)`
  5. `[-46.728638, -23.559904]`, dir `(-0.884, -0.467)`
  6. `[-46.730064, -23.559202]`, dir `(-0.882, -0.470)`
- Cada lombada é uma barra transversal baixa (`largura 9 m`, `comprimento 1.8 m`, `altura 0.18 m`) em `y = 0.04`, rotacionada em Y por `Math.atan2(dirX, dirZ)`, pintada com listras diagonais `THEME.USP_YELLOW` (`#F2C94C`) e `THEME.ASPHALT` via `CanvasTexture` (`SRGBColorSpace`).
- Retornar array `bumps` com `{ x, z, radius: 4.5, dirX, dirZ }` para checagem rápida de passagem do carro.

### 2. `src/vehicles/rally_car.js`
Exportar `createRallyCar(scene, buildingColliders, speedBumps)` retornando `{ mesh, state, enter(player), exit(player), reset(), update(dt, keys, camera) }`:
- **Local inicial (P1):** `latLonToXZ(-46.71832, -23.56217)` *(na Praça Prof. Rubião Meira, entrada principal do P1 já conectada à pista até a Luciano Gualberto)*, apontado para oeste/sudoeste rumo à Praça Jorge Americano (`latLonToXZ(-46.72088, -23.56313)`).
- **Meta de chegada (Biênio / Poli):** área de chegada em `latLonToXZ(-46.73064, -23.55892)` *(diretamente sobre a pista da Av. Prof. Luciano Gualberto em frente à Poli/Elétrica)*, marcada por um arco/bandeirola quadriculada discreta sobre a rua (`y = 0.05`).
- **Visual “Cozy Boxy”:**
  - Carroceria compacta (`~3.6 m x 1.55 m x 1.45 m`) em tom claro/bege ou prata suave (`#E6E1D6`) com cantos chanfrados, para-brisa `#8ECAE6`, 2 faróis redondos na frente, 4 rodas pretas gordinhas que esterçam na frente e giram com a velocidade, e **uma escadinha minimalista no teto**!
- **Direção, Câmera e Dano:**
  - `W/S`: acelerar/frear/ré (velocidade máxima `~85 km/h`); `A/D`: virar; `Espaço`: freio de mão.
  - Em `mode === 'CAR'`, a câmera segue atrás do carro suavemente (`lookAt` à frente do capô).
  - Exibir num mini-overlay temporário em HTML (que a `T11` integrará no `hud.js`) a velocidade (`km/h`), integridade (`100%`) e cronômetro (`00:00.0`), além de prompt `[E] Entrar no carro do Rali` quando em `FOOT` a `< 5 m` do carro.
  - **Regra das lombadas:** ao cruzar qualquer lombada (`dist < 4.5 m`) com `speedKmh > 30`:
    - Pulo vertical (`vy = min(6.5, speedKmh * 0.09)`), efeito *squash & stretch* na carroceria (`scale.y` achata/estica brevemente e volta com mola), **partículas de faíscas amarelas** (`Points` ou pequenos cubos caindo com gravidade) e dano de `15%` a `30%` na integridade (com cooldown de `0.8 s` por lombada).
  - Se `integrity <= 0`: carro quebra (fumaça cinza simples saindo do capô), para, mostra banner `"Suspensão destruída! Aperte [R] para tentar de novo ou [E] para sair"`, e permite sair a pé (`resolvePlayerCollision` ao lado do carro) ou reiniciar no P1 (`R`).
  - Se cruzar a chegada na Poli (`dist < 10 m`) com `integrity > 0`: trava o tempo final e mostra banner `"Chegou à Poli em XX.Xs! (Integridade: YY%)"`.
  - Colisão com `buildingColliders` (`resolvePlayerCollision` com raio `~1.6 m`) faz o carro bater/reduzir velocidade sem atravessar prédios.

---

## 🚫 Não Faça Isso
- Não fazer o carro voar para fora do mapa ou atravessar prédios.
- Não esquecer o *cooldown* na lombada (senão 1 lombada tira 100% de dano em 4 frames!).
- Não deixar o carro impossível de controlar — use direção arcade responsiva e estável.

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Recarregue `http://localhost:8000`.
2. [ ] Perto do Portão 1, há um **carro quadradinho fofo com escadinha no teto**, e ao longo da Luciano Gualberto há **6 lombadas amarelas**.
3. [ ] Ao chegar perto e apertar `E`, você entra no carro e dirige suavemente pela avenida (`WASD`).
4. [ ] Passar numa lombada **devagar (`<= 30 km/h`)** não tira vida do carro.
5. [ ] Passar numa lombada **rápido (`> 30 km/h`)** faz o carro **quicar, achatar levemente, soltar faíscas amarelas** e perder integridade.
6. [ ] Ao chegar ao Biênio/Poli, o cronômetro para e mostra seu tempo final. Apertar `R` reinicia no P1.
7. [ ] Console `F12`: **0 erros**.
