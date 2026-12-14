# T08B — Migração da Base Atual (`src/`) para o Novo Recorte Poli v2

## 🎯 Objetivo
Adaptar os módulos já implementados (`T01`–`T08`) para o novo dataset de alta qualidade em `data/clean/` (**135 prédios**, **954 features** no recorte **Poli / FEA / ECA / Reitoria / Raia Olímpica**), centralizando o mundo na Poli e usando os dados reais do OSM (`Raia Olímpica`, `natural=tree`, `tree_row`, `Portaria 2`, `Biênio`, `Administração Poli`).

---

## 📂 Escopo de Arquivos
- **Ler antes:** `docs/ARCHITECTURE_PLAN.md`, `data/clean/usp_west_bank_clean.geojson`, `src/main.js`, `src/world/coords.js`, `src/world/ground.js`, `src/world/roads.js`, `src/world/buildings.js`, `src/world/trees.js`, `src/world/greve.js`, `src/landmarks/*`, `src/player/player.js`
- **Criar:** `src/landmarks/portaria2.js` *(substituindo `portao1.js`, que ficava fora do novo mapa)*
- **Editar:**
  - `src/world/coords.js`
  - `src/world/ground.js`
  - `src/world/roads.js`
  - `src/world/buildings.js`
  - `src/world/trees.js`
  - `src/landmarks/index.js`, `src/landmarks/reitoria_praca.js`, `src/landmarks/poli_complex.js`
  - `src/world/greve.js`
  - `src/player/player.js`
  - `src/main.js`
- **Não tocar:** `data/`, `tools/`, `src/render/sky.js`, `src/render/lighting.js`, `src/player/collision.js`, `src/player/camera.js`, `src/player/spectator.js`

---

## 🔧 Especificação Obrigatória

### 1. Origem e Mundo (`coords.js`, `ground.js`, `roads.js`, `buildings.js`)
- **`coords.js`:** atualizar `ORIGIN = { lon: -46.7300, lat: -23.5554 }` (centro do Complexo da Poli).
- **`ground.js`:** atualizar `createGround(scene, worldGeojson)` para ler o polígono real da **Raia Olímpica** (`properties['@id'] === 'way/159420790'`) de `worldGeojson` via `ShapeGeometry` (`y = 0.015`, `THEME.WATER`) com borda `THEME.PAVING` (`y = 0.012`), além da faixa do **Rio Pinheiros** (`way/228275321`) e córregos (`Ribeirão Jaguaré`, `Canal Tejo`). Atualizar `isInWaterOrEastBank(x, z)` e `WATER_FEATURES` para esse novo polígono/canal.
- **`roads.js`:** filtrar apenas features com `properties.highway` e `geometry.type === 'LineString'` (ou `'Polygon'`), ignorando os `83 Point` (`crossing`, `bus_stop`, `street_lamp` — serão usados na `T08C`). Diferenciar `surface` quando presente (`paving_stones` / `concrete` / `sett` -> `THEME.PAVING` em `y = 0.034`, `asphalt` -> `THEME.ASPHALT` em `y = 0.03`). Incluir `busway` (`8.5 m`) e `trunk_link` (`11 m`). Cada `roadSegment` deve preservar `highway` e incluir `isDrivable`, calculado pelo tipo de via e **independente de `surface`**: incluir vias motorizadas como `primary`, `secondary`, `tertiary`, `residential`, `service`, `busway` e seus links; excluir `footway`, `path`, `pedestrian`, `steps` e `cycleway`.
- **`buildings.js`:** expandir `POLI_PATTERN` para incluir `administra|mec[aâ]nica|minas|produ[çc][aã]o|bi[eê]nio|hidr[aá]ulica|marchini|alta tens[aã]o|poli|\bcee\b`. Manter `mergeGeometries` em chunks (`< 20` draw calls).

### 2. Árvores Reais do OSM (`trees.js`)
- Atualizar `createTrees(scene, buildingColliders, roadSegments, worldGeojson)`:
  1. **Prioridade 1 (OSM exato):** posicionar árvores em todos os pontos `natural === 'tree'` (**58** árvores) e distribuir a cada `~9 m` ao longo das linhas `natural === 'tree_row'` (**26** fileiras), respeitando `buildingColliders` e `isInWaterOrEastBank`.
  2. **Prioridade 2 (preenchimento):** completar até `~700` árvores nas calçadas e bordas de áreas verdes dentro da área jogável (`x ∈ [-580, 560], z ∈ [-520, 500]`), sempre checando `trunkMesh.count = placed; canopyMesh.count = placed;`.

### 3. Marcos Atualizados (`landmarks/`)
- **`landmarks/index.js`:** remover `way/422952668` (`Portaria 1`, fora do mapa) e incluir `LANDMARK_EXCLUDED_IDS = new Set(['way/152638233', 'way/416549753', 'way/158960183', 'way/158960184', 'way/158960185', 'way/147219057'])`. O prédio `relation/2062858` (Administração, `8.5 m`, aproximadamente `(+28 m, -18 m)`) permanece na extrusão OSM genérica; não o adicione às exclusões nesta fase.
- **`reitoria_praca.js`:** remover a Torre do Relógio e **toda geometria da Praça do Relógio e do espelho d'água que ficaria em `(0, 0)` no meio da Poli**. Modelar apenas a **Reitoria** (`way/152638233`, `~(+430 m, +372 m)`) com pilotis, brises e calçamento local. Excluir `way/416549753` da extrusão genérica e representar seu volume técnico conforme OSM: começa em `min_height = 38.25 m` e termina em `height = 42.25 m` (não tratar `38.25 m` como altura total).
- **`portaria2.js`:** criar pórtico/cobertura da **Portaria 2 / Terminal** na borda norte da Poli (`latLonToXZ(-46.72995, -23.55190)` ou junto à entrada norte na Av. Prof. Melo Moraes) com placa `"PORTARIA 2 / POLI"`, sem bloquear a pista.
- **`poli_complex.js`:** manter Civil, Elétrica e Metalúrgica; adicionar **Biênio** (`way/147219057`, `h = 11.83 m`, `(-46.73259, -23.55659)`) com seus pilotis/escadaria e fachada em tijolinho + concreto. Nesta fase, a Administração permanece como extrusão genérica da geometria OSM e não deve ganhar um collider duplicado. Preservar `extraColliders` no formato padrão `{ id, name, minX, maxX, minZ, maxZ, polygonXZ, height }`.

### 4. Greve, Spawn e `main.js`
- **`greve.js`:** atualizar `BANNER_TARGETS` para prédios dentro do novo mapa: `way/152638233` (`Reitoria`), `way/147219057` (`Biênio`), `relation/2062858` (`Administração - Escola Poitécnica`), `way/158960184` (`Engenharia Elétrica`), `way/158960183` (`Engenharia Civil e Ambiental`), `way/158960185` (`Engenharia Metalúrgica e de Materiais`), `relation/2062864` (`Engenharia Mecânica, Mecatrônica e Naval`), `relation/2062859` (`Engenharia de Minas e Petróleo`), `way/147219058` (`Engenharia de Produção`), `relation/6289079` (`FEA 1`), `way/153921990` (`FEA 5`), `way/153921470` (`Restaurante da ECA`), `way/424771598` (`Sindicato dos Trabalhadores da USP`), `way/401810798` (`Portaria IPT`).
- **`player.js`:** mover spawn padrão para a calçada adjacente à Av. Prof. Luciano Gualberto em frente ao Biênio (`latLonToXZ(-46.7317738, -23.5581030)`, alguns metros fora do eixo asfaltado), olhando para a Poli/Elétrica.
- **`main.js`:** passar `worldGeojson` para `createGround(scene, worldGeojson)` e `createTrees(..., worldGeojson)`. Manter `F3`, `F4`, `F5/V` (`Spectator`) funcionando.

---

## ✅ Checklist de Verificação Visual (Para o Usuário Testar)
1. Recarregue `http://localhost:8000`.
2. [ ] Você nasce em frente ao **Biênio / Luciano Gualberto** dentro do novo recorte compacto da Poli/FEA/ECA/Reitoria (`~1 km × 1 km`).
3. [ ] A **Raia Olímpica** aparece com seu contorno real do OpenStreetMap ao nordeste; não há Torre do Relógio, praça ou espelho d'água no meio do pátio da Poli.
4. [ ] As árvores seguem as fileiras e pontos reais das calçadas da Poli, e os banners de greve aparecem no Biênio, Elétrica, Civil, Metalúrgica, Mecânica, FEA, ECA, Sintusp e Reitoria.
5. [ ] `F3`: draw calls `< 70`, FPS fluido, **0 erros** no Console `F12`.
