# Plano de Arquitetura e Implementação — Poli Simulator

Este plano une o **nível visual 3D impecável** (*Concrete at Golden Hour*, iluminação coerente, shaders procedurais, batching e instancing) com uma **arquitetura pragmática e enxuta** (Vanilla ES Modules + Three.js sem build step, usando direto os GeoJSONs já limpos em `data/clean/`).

---

## 1. Sistema de Coordenadas Canônico (Imutável — Recorte Poli v2)

*(Nota: a versão v1 cobrindo toda a Cidade Universitária foi preservada no histórico Git na tag `v1-full-campus`.)*

Todas as tarefas e módulos **devem** usar exatamente a mesma projeção e origem para que prédios, vias, mobiliário, player, ônibus e marcos se encaixem sem desvios.

- **Origem `(0, 0, 0)`:** eixo central do **Complexo da Poli (Administração / Elétrica / Hidráulica)**
  - `ORIGIN_LON = -46.7300`
  - `ORIGIN_LAT = -23.5554`
- **Eixos Three.js:**
  - `+X` = Leste (`(lon - ORIGIN_LON) * 111320 * cos(ORIGIN_LAT * pi / 180)`)
  - `+Z` = Sul (`-(lat - ORIGIN_LAT) * 110750`) *(porque latitude sul aumenta para o norte, e no Three.js `-Z` é norte)*
  - `+Y` = Para cima (metros)
- **Pontos de referência esperados em metros locais** *(para conferência rápida)*:
  - **Administração - Escola Politécnica** (`relation/2062858`): `~(+28 m, -18 m)`, altura `8.5 m`
  - **Poli - Eng. Elétrica** (`way/158960184`): `~(-21 m, +197 m)`, altura `12.0 m`
  - **Poli - Eng. Civil e Ambiental** (`way/158960183`): `~(-190 m, -81 m)`, altura `8.5 m`
  - **Poli - Eng. Metalúrgica** (`way/158960185`): `~(-115 m, -328 m)`, altura `8.98 m`
  - **Poli - Biênio** (`way/147219057`): `~(-265 m, +132 m)`, altura `11.83 m`
  - **Reitoria** (`way/152638233`): `~(+430 m, +372 m)`, altura `38.25 m`
  - **Portaria 2 / Terminal de Ônibus** (`bus_stop`): `~(-189 m, -412 m)` / `(+5 m, -388 m)`

---

## 2. Arquitetura de Pastas (`src/`)

```text
index.html                   # Canvas fullscreen + importmap Three.js 0.170.0 + fontes
src/
  main.js                    # Loop principal, clock, resize, troca de modo (Title/Foot/Car/Bus/Free), F3/F4/F5
  render/
    theme.js                 # Paleta de cores oficial e constantes visuais
    sky.js                   # Sky dome shader (gradiente zênite -> horizonte + disco/halo solar)
    lighting.js              # Sun DirectionalLight (shadow 2048 seguindo câmera) + HemisphereLight + FogExp2
    weather.js               # Chuva leve ocasional + escurecimento sutil do asfalto/fog
  world/
    coords.js                # Conversor oficial lat/lon -> (x, z) em metros
    ground.js                # Gramado procedural + polígono real Raia Olímpica + Rio Pinheiros + jardins/gramados OSM
    roads.js                 # Malha mesclada de ruas/calçadas (surface) + até 26 faixas marcadas OSM
    buildings.js             # Extrusão em chunks espaciais (com pátios/holes) + shader único de fachada + colliders
    trees.js                 # Árvores reais do OSM (58 pontos + 26 tree_rows) + preenchimento verde via InstancedMesh
    osm_props.js             # Mobiliário real do OSM: 43 bancos, 18 postes, 20 paraciclos, 13 pontos de ônibus, cercas/muros
    greve.js                 # Piquetes (cadeiras instanciadas, fita zebrada, faixas CanvasTexture)
    speedbumps.js            # 6 lombadas físicas na Av. Prof. Luciano Gualberto + Av. Prof. Almeida Prado
  landmarks/
    index.js                 # Lista de @ids substituídos + loader dos marcos
    portaria2.js             # Pórtico/Terminal da Portaria 2 (anel norte da Poli)
    reitoria_praca.js        # Reitoria em pilotis (way/152638233); sem Praça do Relógio/espelho d'água em (0,0)
    poli_complex.js          # Biênio, Civil, Elétrica e Metalúrgica com tijolinho e beirais; Administração é extrusão OSM genérica
  player/
    player.js                # Avatar pill/capsule com mochila + física simples (WASD/Shift/Espaço)
    camera.js                # Câmera 3ª pessoa suave com recuo anti-parede
    collision.js             # Colisão 2D contra polígonos/AABBs dos prédios
    spectator.js             # Câmera espectador livre (F5 / V)
  vehicles/
    circular.js              # Ônibus Circular 8012/8022 no anel fechado da Poli/FEA/ECA com embarque (E)
    rally_car.js             # Carro Cozy Boxy (Rali da Poli) com dano nas lombadas (>30 km/h) e cronômetro
  ui/
    title.js                 # Tela inicial com flyover vivo + título editorial inferior esquerdo
    hud.js                   # Modo atual, integridade, cronômetro, banner de local, modal Sobre
    minimap.js               # Minimapa 2D pintado uma vez em offscreen canvas (bounds do recorte Poli v2)
```

---

## 3. Contratos Compartilhados Entre Módulos (Imutáveis)

Para evitar que uma tarefa quebre a outra, todas devem respeitar exatamente estas assinaturas e formatos:

- **Objeto `Collider` (usado por `T04`, `T05`, `T06`, `T07`, `T08`, `T10`, `T11`):**
  ```js
  { id, name, minX, maxX, minZ, maxZ, polygonXZ, height }
  // polygonXZ: Array<{ x, z }> (sem ponto final duplicado)
  ```
- **Segmentos de via (`roadSegments` retornado por `T03` e usado em `T05`, `T08`):**
  ```js
  Array<{ x1, z1, x2, z2, halfWidth, isAsphalt, highway, isDrivable }>
  ```
- **Água / Margem Oeste (`ground.js` `T03`, usado em `T05` e `T11`):**
  - `ground.js` exporta `isInWaterOrEastBank(x, z)` e `WATER_POLYGONS_XZ` para que árvores não nasçam no rio/Raia/Alto de Pinheiros e o minimapa desenhe a água na mesma posição do 3D.
- **Ordem de inicialização e lista única de colliders em `main.js`:**
  1. Carregar `usp_west_bank_clean.geojson` (954 features no recorte atual; contém 135 prédios e elementos OSM de vias, água, vegetação e mobiliário) e `usp_buildings_clean.geojson` (os mesmos 135 prédios com alturas resolvidas), seguindo as fontes usadas pelo `main.js`.
  2. `createGround(scene, worldGeojson)` e `createRoads(scene, worldGeojson)`.
  3. A partir da `T07`: `createLandmarks(scene)` e `createBuildings(scene, buildingsData, lighting.sunDirection, LANDMARK_EXCLUDED_IDS)`.
  4. Unificar: `const allColliders = [...buildings.colliders, ...landmarks.extraColliders]`.
  5. Passar `allColliders` para `createTrees`, `createThirdPersonCamera`, `resolvePlayerCollision`, `createGreveLayer`, `createRallyCar` e `hud` / `minimap`; passar também `worldGeojson` a `createTrees(scene, allColliders, roads.roadSegments, worldGeojson)`.
- **Máquina de estados única em `main.js` (`appState.mode`):**
  - Valores: `'TITLE' | 'FOOT' | 'CAR' | 'BUS' | 'FREE_CAM'`
  - Somente um modo recebe input de movimento por vez; `[E]` alterna `FOOT ↔ CAR` ou `FOOT ↔ BUS` (nunca entra direto de `CAR` para `BUS`); `[F3]` alterna painel de debug; `[F4]` alterna `FOOT ↔ FREE_CAM`; `[ESC]` (a partir da `T11`) sai de PointerLock e volta ao menu título.

---

## 4. Orçamento de Performance e Qualidade

- **Prédios comuns:** agrupados em chunks (~250 m) via `mergeGeometries` usando **um único `MeshLambertMaterial` + `onBeforeCompile`**. Meta: **< 20 draw calls** para todos os 135 prédios.
- **Vias e faixas:** agrupadas por hierarquia (`asfalto` vs `calçada/pedestre` vs `faixas de pedestre`) em no máximo **3–5 draw calls**. `isDrivable` indica classe de via motorizada e não depende da tag `surface`.
- **Árvores, mobiliário OSM e props de greve:** `InstancedMesh` / malhas mescladas (~8–14 draw calls no total).
- **Meta global na vista da Poli / Reitoria:** `≤ 100 draw calls`, `60 fps` estáveis, `0` erros no console WebGL.

---

## 5. Fluxo de Execução das Tarefas (`tasks/`)

As tarefas concluídas do baseline `T01`–`T08` estão arquivadas em [`tasks/done/`](../tasks/done/). A migração Poli v2 (`T08B`) é pré-requisito; `T09`–`T11` formam o primeiro loop jogável. O detalhe OSM (`T08C`) é refinamento visual independente após a migração. Consulte [`tasks/README.md`](../tasks/README.md) para a ordem recomendada e os checklists.
