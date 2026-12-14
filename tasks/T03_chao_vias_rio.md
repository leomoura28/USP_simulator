# T03 — Chão Procedural, Rio Pinheiros / Raia Olímpica e Vias do Campus

## 🎯 Objetivo
Criar o solo gramado com textura procedural pintada em canvas (sem repetição artificial), a faixa de água do Rio Pinheiros + Raia Olímpica ao norte/leste, e todas as **1.043 vias** de `data/clean/usp_west_bank_clean.geojson` agrupadas em pouquíssimas draw calls.

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ART_DIRECTION.md`, `src/world/coords.js`, `src/render/theme.js`, `src/main.js`
- **Criar:**
  - `src/world/ground.js`
  - `src/world/roads.js`
- **Editar:** `src/main.js` (remover o plano provisório da `T01`, carregar `usp_west_bank_clean.geojson` e montar chão + vias)
- **Não tocar:** `data/`, `src/render/`

---

## 🔧 Especificação Obrigatória

### 1. `src/world/ground.js`
Exportar `createGround(scene)`, `isInWaterOrEastBank(x, z)` e `WATER_FEATURES`:
- Gerar uma `CanvasTexture` procedural `512x512` em memória usando `THEME.LAWN` (`#6F8F4A`) como base com variação suave de manchas orgânicas (±6% de luminosidade) — nada de padrão xadrez ou foto externa!
- Configurar `wrapS = wrapT = THREE.RepeatWrapping`, `repeat.set(80, 80)`, `colorSpace = THREE.SRGBColorSpace`.
- Criar `PlaneGeometry(6000, 6000)` em `y = 0`, `receiveShadow = true`, `MeshLambertMaterial({ map, color: 0xffffff })`.
- Criar uma faixa de água (`PlaneGeometry` ou fita geométrica em `y = 0.01`) representando o **Rio Pinheiros** seguindo a diagonal noroeste→sudeste na borda leste do campus:
  - Pontos da calha do rio: `(-46.7342, -23.5460)` até `(-46.7057, -23.5618)` com largura `90 m`, material `MeshStandardMaterial({ color: THEME.WATER, roughness: 0.25, metalness: 0.1 })`.
- Criar o canal retangular da **Raia Olímpica** paralelo ao rio do lado USP (`(-46.7285, -23.5512)` até `(-46.7160, -23.5580)`, largura `95 m`, `y = 0.015`, mesma cor `THEME.WATER`) com borda clara `THEME.PAVING` (`largura 103 m`, `y = 0.012`). *(Essas coordenadas já foram validadas para não cobrir nenhum prédio da USP.)*
- Exportar `WATER_FEATURES` (com os endpoints convertidos em `{ x1, z1, x2, z2, halfWidth }` do Rio e da Raia) e `isInWaterOrEastBank(x, z)` (retorna `true` se `(x, z)` estiver dentro da Raia, dentro do Rio ou a leste da reta do Rio — será usado na `T05` para árvores e na `T11` para o minimapa).

### 2. `src/world/roads.js`
Exportar `createRoads(scene, geojson)` retornando `{ roadMesh, pathMesh, roadSegments }`:
- Filtrar features com `properties.highway` presentes em `usp_west_bank_clean.geojson`.
- **Atenção aos tipos de geometria do GeoJSON:** existem `1.040 LineString` e **`3 Polygon`** (`pedestrian` / `footway`).
  - Se `geometry.type === 'LineString'`, construir uma fita 2D (*ribbon*) em `y = 0.03` (asfalto) ou `y = 0.035` (calçada/pedestre). Ignorar segmentos consecutivos de comprimento `< 0.05 m` para evitar divisão por zero / `NaN`.
  - Se `geometry.type === 'Polygon'`, preencher com `THREE.ShapeGeometry` rotacionada para o plano XZ em `y = 0.035` no grupo de calçadas (`toNonIndexed()` antes de mesclar!).
- Definir largura e grupo por tipo de `highway`:
  - **Grupo Asfalto (`y = 0.03`, `THEME.ASPHALT`):**
    - `motorway` / `trunk`: `14 m`
    - `primary` / `secondary` / `secondary_link`: `11 m`
    - `tertiary` / `tertiary_link` / `unclassified` / `residential`: `8.5 m`
    - `service` / `living_street`: `5.5 m`
  - **Grupo Calçada/Pedestre (`y = 0.035`, `THEME.PAVING`):**
    - `footway` / `pedestrian` / `path` / `cycleway` / `steps` / `corridor` (e qualquer fallback desconhecido): `3.0 m`
- Garantir que todas as geometrias de cada grupo sejam não-indexadas (`geom.toNonIndexed()`) e tenham os mesmos atributos (`position`, `normal`, `uv`) antes de chamar `mergeGeometries` de `three/addons/utils/BufferGeometryUtils.js` (e checar `geoms.length > 0`).
- **Mesclar** as geometrias de asfalto em **1 único `Mesh`** (`roadMesh`, `MeshLambertMaterial({ color: THEME.ASPHALT })`, `receiveShadow = true`) e as de calçada em **1 único `Mesh`** (`pathMesh`, `MeshLambertMaterial({ color: THEME.PAVING })`, `receiveShadow = true`).
- Preencher `roadSegments` com `{ x1, z1, x2, z2, halfWidth, isAsphalt }` para cada segmento de `LineString` (será usado na `T05` e `T08`).

---

## 🚫 Não Faça Isso
- Não criar `1.043` objetos `THREE.Mesh` separados (derruba FPS). Tem que usar `mergeGeometries` (máximo 2–3 meshes no total!).
- Não colocar asfalto e chão na mesma altura `y = 0` (vai piscar/z-fighting).
- Não usar `fetch` no `export.geojson` bruto — usar `data/clean/usp_west_bank_clean.geojson`.

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Recarregue `http://localhost:8000`.
2. [ ] O chão inteiro tem verde natural variado (sem aspecto de plástico liso).
3. [ ] Você vê claramente a malha inteira de ruas da Cidade Universitária (Av. Prof. Luciano Gualberto, rotatória da Praça do Relógio, ruas do Butantan) desenhada no chão sem falhas piscando.
4. [ ] Ao olhar para o nordeste do campus, você vê a faixa azul da **Raia Olímpica** e o **Rio Pinheiros**, e **não há nenhuma rua do lado de Alto de Pinheiros**.
5. [ ] No painel `F3`, `Draw calls` continua baixo (abaixo de `15`).
6. [ ] Console `F12`: **0 erros**.
