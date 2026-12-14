# T09 — Ônibus Circular (8012 / 8022) com Embarque

## 🎯 Objetivo
Construir o ônibus **Circular (8012 / 8022)** na estética **Cozy Boxy** (branco com faixas azul USP `#1B4D89` e amarelo/laranja `#F2C94C`) circulando continuamente em rota fechada pelas avenidas reais da Cidade Universitária, permitindo que o jogador embarque (`E`) para dar uma volta pelo campus.

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ART_DIRECTION.md`, `src/world/coords.js`, `src/render/theme.js`, `src/player/player.js`, `src/main.js`
- **Criar:** `src/vehicles/circular.js`
- **Editar:** `src/main.js` (atualizar `circular.update(dt)`, detectar tecla `E` para embarcar/desembarcar e alternar câmera para o ônibus)
- **Não tocar:** `data/`, `src/world/`, `src/landmarks/`

---

## 🔧 Especificação Obrigatória

### 1. Modelo 3D “Cozy Boxy” (`src/vehicles/circular.js`)
Exportar `createCircularSystem(scene, colliders)` retornando `{ buses, isBoarded(), getActiveBus(), getNearbyBus(playerPos), tryToggleBoard(player), update(dt, camera) }`:
- Criar **2 ônibus** (`8012` e `8022`) defasados em `50%` do trajeto:
  - Carroceria branca (`#F4F2ED`, ~`9.5 m x 2.6 m x 3.1 m`) com cantos levemente chanfrados/suavizados.
  - Faixa horizontal dupla ao redor da carroceria em `THEME.USP_BLUE` (`#1B4D89`) e `THEME.USP_YELLOW` (`#F2C94C`).
  - Para-brisa e janelas laterais em azul-vidro (`#8ECAE6` / `THEME.GLASS`), faróis redondos na frente, **4 rodas pretas** gordinhas com calotas claras que giram proporcionalmente à velocidade.
  - Letreiro luminoso frontal com `CanvasTexture` (`SRGBColorSpace`) dizendo `"8012 CIRCULAR"` / `"8022 CIRCULAR"`.

### 2. Rota Fechada Real (`CatmullRomCurve3` validada sem colisão)
- **Usar exatamente estes 20 pontos em `[lon, lat]`** (convertidos com `latLonToXZ`, validados no GeoJSON com **0 interseções** em todos os 324 prédios, mesmo após suavização `CatmullRomCurve3(..., true, 'centripetal')`):
  ```js
  const CIRCULAR_WAYPOINTS_LL = [
    [-46.718560, -23.562520], // Praça Prof. Rubião Meira (P1)
    [-46.719188, -23.562230], // Saída Rubião Meira -> Lineu Prestes
    [-46.720879, -23.563130], // Praça Prof. Jorge Americano (norte)
    [-46.721534, -23.563450], // Início Av. Prof. Luciano Gualberto
    [-46.724619, -23.561633], // Av. Prof. Luciano Gualberto (Praça do Relógio)
    [-46.727871, -23.559968], // Av. Prof. Luciano Gualberto (FEA)
    [-46.730637, -23.558915], // Av. Prof. Luciano Gualberto (Poli / Elétrica)
    [-46.731089, -23.560327], // Ligação Praça do Oceanográfico
    [-46.731366, -23.560454], // Rua do Matão (norte)
    [-46.729272, -23.562310], // Rua do Matão (meio)
    [-46.728843, -23.564345], // Rua do Matão (Física / FFLCH)
    [-46.730117, -23.565724], // Rua do Matão (sul)
    [-46.730218, -23.566126], // Curva Rua do Matão (Ed. André Dreyfus)
    [-46.730405, -23.567040], // Esquina Rua do Matão / Lineu Prestes
    [-46.728603, -23.567387], // Av. Prof. Lineu Prestes (oeste)
    [-46.725501, -23.565928], // Av. Prof. Lineu Prestes (Químicas)
    [-46.722735, -23.564435], // Av. Prof. Lineu Prestes (Biblioteca/HU)
    [-46.721806, -23.563919], // Av. Prof. Lineu Prestes / Jorge Americano
    [-46.721262, -23.563826], // Praça Prof. Jorge Americano (sul)
    [-46.718942, -23.562524], // Praça Prof. Rubião Meira (sul)
  ];
  ```
- Fazer cada ônibus seguir a tangente da curva (`lookAt`) a `~11 m/s` (`~40 km/h`), desacelerando brevemente (pausa de `2.5 s`) nos trechos equivalentes à Praça do Relógio e Poli/Elétrica como parada simbólica.

### 3. Embarque e Desembarque (`E`)
- Respeitar `appState.mode` em `src/main.js` (`'FOOT' ↔ 'BUS'`):
  - Se `mode === 'FOOT'` e houver um ônibus a `< 8 m` ao apertar `E`: muda para `mode = 'BUS'`, esconde o boneco (`player.setVisible(false)`) e a câmera segue em vista panorâmica acima/atrás do ônibus.
  - Se `mode === 'BUS'` ao apertar `E`: calcula posição `3.5 m` à direita do ônibus, passa por `resolvePlayerCollision(dx, dz, 0.38, colliders)` (para não desembarcar dentro de prédio!), reposiciona `player.setPosition(x, 0, z)` + `player.setVisible(true)` e volta para `mode = 'FOOT'`.
- Mostrar um prompt HTML simples no centro inferior: `Pressione [E] para embarcar no Circular` quando perto em `FOOT` (ou `[E] para desembarcar` em `BUS`).

---

## 🚫 Não Faça Isso
- Não fazer o ônibus atravessar prédios: valide cada ponto da curva para passar pelo leito das avenidas.
- Não usar `position.y` errado — as rodas devem tocar `y = 0.03` (nível do asfalto).

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Recarregue `http://localhost:8000`.
2. [ ] Você vê o ônibus branco com faixas azul e amarela (letreiro `8012` / `8022`) circulando suavemente pela avenida, com rodas girando e sombra no asfalto.
3. [ ] Ao se aproximar de um ônibus, aparece a dica `Pressione [E] para embarcar no Circular`.
4. [ ] Ao apertar `E`, você embarca e a câmera acompanha o passeio pelo campus; ao apertar `E` novamente, você volta a caminhar a pé ao lado do ônibus.
5. [ ] Console `F12`: **0 erros**.
