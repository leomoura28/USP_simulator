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

### 2. Rota Fechada Real (`CatmullRomCurve3` no anel da Poli/FEA/ECA)
- **Usar exatamente estes 21 pontos em `[lon, lat]`** (convertidos com `latLonToXZ` usando a nova origem `(-46.7300, -23.5554)`, validados no GeoJSON com **0 interseções** em todos os 135 prédios, inclusive após suavização `CatmullRomCurve3(..., true, 'centripetal')`):
  ```js
  const CIRCULAR_WAYPOINTS_LL = [
    [-46.727870, -23.559968], // Av. Prof. Luciano Gualberto / Lúcio Martins (Reitoria/FEA)
    [-46.729708, -23.559086], // Av. Prof. Luciano Gualberto (FEA 1/5)
    [-46.730280, -23.558850], // Av. Prof. Luciano Gualberto (Elétrica)
    [-46.732002, -23.558045], // Av. Prof. Luciano Gualberto (Parada Poli/Biênio)
    [-46.733495, -23.557311], // Av. Prof. Luciano Gualberto (Alta Tensão / Produção)
    [-46.733902, -23.557019], // Entrada Praça Ramos de Azevedo
    [-46.734727, -23.557147], // Praça Ramos de Azevedo oeste
    [-46.734288, -23.556776], // Saída Praça -> Av. Prof. Almeida Prado
    [-46.734034, -23.556513], // Av. Prof. Almeida Prado (IPT)
    [-46.733573, -23.555710], // Av. Prof. Almeida Prado (Parada Poli-Civil)
    [-46.732778, -23.554327], // Av. Prof. Almeida Prado (Civil)
    [-46.732127, -23.553250], // Av. Prof. Almeida Prado (Metalurgia / Terminal)
    [-46.731630, -23.552308], // Av. Prof. Almeida Prado (acesso norte)
    [-46.731387, -23.551881], // Curva Portaria 2
    [-46.730986, -23.551704], // Av. Prof. Melo Moraes (Metalurgia norte)
    [-46.728815, -23.552746], // Av. Prof. Melo Moraes (Parada Poli-Mecânica)
    [-46.725538, -23.554375], // Esquina Melo Moraes / Lúcio Martins (Raia Olímpica)
    [-46.725445, -23.554639], // Início Av. Prof. Lúcio Martins Rodrigues
    [-46.726229, -23.556108], // Av. Prof. Lúcio Martins (Parada Poli-Hidráulica)
    [-46.727299, -23.557973], // Av. Prof. Lúcio Martins (Parada ECA / CDI)
    [-46.727766, -23.558770], // Av. Prof. Lúcio Martins (Reitoria)
  ];
  ```
- Fazer cada ônibus seguir a tangente da curva (`lookAt`) a `~10 m/s` (`~36 km/h`), fazendo pausa breve de `2.2 s` nos pontos correspondentes à **Parada Poli/Biênio**, **Parada Poli-Civil**, **Portaria 2 / Mecânica** e **ECA / Hidráulica**.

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
