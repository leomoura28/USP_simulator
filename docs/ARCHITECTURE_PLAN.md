# Plano de Arquitetura e Implementação — Poli Simulator

Este plano une o **nível visual 3D impecável** (*Concrete at Golden Hour*, iluminação coerente, shaders procedurais, batching e instancing) com uma **arquitetura pragmática e enxuta** (Vanilla ES Modules + Three.js sem build step, usando direto os GeoJSONs já limpos em `data/clean/`).

---

## 1. Sistema de Coordenadas Canônico (Imutável)

Todas as tarefas e módulos **devem** usar exatamente a mesma projeção e origem para que prédios, vias, player, ônibus e marcos se encaixem sem desvios.

- **Origem `(0, 0, 0)`:** eixo da **Praça do Relógio / Reitoria**
  - `ORIGIN_LON = -46.7235`
  - `ORIGIN_LAT = -23.5597`
- **Eixos Three.js:**
  - `+X` = Leste (`(lon - ORIGIN_LON) * 111320 * cos(ORIGIN_LAT * pi / 180)`)
  - `+Z` = Sul (`-(lat - ORIGIN_LAT) * 110750`) *(porque latitude sul aumenta para o norte, e no Three.js `-Z` é norte)*
  - `+Y` = Para cima (metros)
- **Pontos de referência esperados em metros locais** *(para conferência rápida)*:
  - **Reitoria** (`way/152638233`): `~(-235 m, -106 m)`, altura `38.25 m`
  - **Portaria 1 / P1** (`way/422952668`): `~(+625 m, +191 m)`, altura `3.14 m`
  - **Poli - Eng. Elétrica** (`way/158960184`): `~(-670 m, -272 m)`, altura `12.0 m`
  - **Poli - Eng. Civil** (`way/158960183`): `~(-829 m, -586 m)`, altura `8.5 m`

---

## 2. Arquitetura de Pastas (`src/`)

```text
index.html                   # Canvas fullscreen + importmap Three.js 0.170.0 + fontes
src/
  main.js                    # Loop principal, clock, resize, troca de modo (Title/Foot/Car/Bus), debug F3
  render/
    theme.js                 # Paleta de cores oficial e constantes visuais
    sky.js                   # Sky dome shader (gradiente zênite -> horizonte + disco/halo solar)
    lighting.js              # Sun DirectionalLight (shadow 2048 seguindo câmera) + HemisphereLight + FogExp2
    weather.js               # Chuva leve ocasional + escurecimento sutil do asfalto/fog
  world/
    coords.js                # Conversor oficial lat/lon -> (x, z) em metros
    ground.js                # Plano de gramado procedural + faixa de água Rio Pinheiros & Raia Olímpica
    roads.js                 # Malha mesclada de ruas/calçadas a partir de usp_west_bank_clean.geojson
    buildings.js             # Extrusão em chunks espaciais + shader único de fachada + registro de colliders
    trees.js                 # Árvores tropicais multi-copa via InstancedMesh (sem sobrepor ruas/prédios)
    greve.js                 # Piquetes (cadeiras instanciadas, fita zebrada, faixas CanvasTexture)
    speedbumps.js            # Lombadas físicas na Av. Prof. Luciano Gualberto
  landmarks/
    index.js                 # Lista de @ids substituídos + loader dos marcos
    portao1.js               # Pórtico do Portão 1 (way/422952668)
    reitoria_praca.js        # Reitoria em pilotis (way/152638233) + Torre do Relógio + espelho d'água
    poli_complex.js          # Civil, Elétrica, Metalurgia com tijolinho e beirais
  player/
    player.js                # Avatar pill/capsule com mochila + física simples (WASD/Shift/Espaço)
    camera.js                # Câmera 3ª pessoa suave com recuo anti-parede
    collision.js             # Colisão 2D contra polígonos/AABBs dos prédios
  vehicles/
    circular.js              # Ônibus Circular 8012/8022 em rota fechada com embarque (E)
    rally_car.js             # Carro Cozy Boxy no P1 com dano nas lombadas (>30 km/h) e cronômetro
  ui/
    title.js                 # Tela inicial com flyover vivo + título editorial inferior esquerdo
    hud.js                   # Modo atual, integridade, cronômetro, banner de local, modal Sobre
    minimap.js               # Minimapa 2D pintado uma vez em offscreen canvas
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
  Array<{ x1, z1, x2, z2, halfWidth, isAsphalt }>
  ```
- **Água / Margem Oeste (`ground.js` `T03`, usado em `T05` e `T11`):**
  - `ground.js` exporta `isInWaterOrEastBank(x, z)` e `WATER_POLYGONS_XZ` para que árvores não nasçam no rio/Raia/Alto de Pinheiros e o minimapa desenhe a água na mesma posição do 3D.
- **Ordem de inicialização e lista única de colliders em `main.js`:**
  1. Carregar `usp_west_bank_clean.geojson` (contém os **324 prédios** + **1.043 vias** — evita 2 `fetch` redundantes se preferir, ou usar `usp_buildings_clean.geojson` separado).
  2. `createGround(scene)` e `createRoads(scene, worldGeojson)`.
  3. A partir da `T07`: `createLandmarks(scene)` e `createBuildings(scene, buildingsData, lighting.sunDirection, LANDMARK_EXCLUDED_IDS)`.
  4. Unificar: `const allColliders = [...buildings.colliders, ...landmarks.extraColliders]`.
  5. Passar `allColliders` para `createTrees`, `createThirdPersonCamera`, `resolvePlayerCollision`, `createGreveLayer`, `createRallyCar` e `hud` / `minimap`.
- **Máquina de estados única em `main.js` (`appState.mode`):**
  - Valores: `'TITLE' | 'FOOT' | 'CAR' | 'BUS' | 'FREE_CAM'`
  - Somente um modo recebe input de movimento por vez; `[E]` alterna `FOOT ↔ CAR` ou `FOOT ↔ BUS` (nunca entra direto de `CAR` para `BUS`); `[F3]` alterna painel de debug; `[F4]` alterna `FOOT ↔ FREE_CAM`; `[ESC]` (a partir da `T11`) sai de PointerLock e volta ao menu título.

---

## 4. Orçamento de Performance e Qualidade

- **Prédios comuns:** agrupados em chunks (~250 m) via `mergeGeometries` usando **um único `MeshLambertMaterial` + `onBeforeCompile`**. Meta: **< 25 draw calls** para todos os 324 prédios.
- **Vias:** agrupadas por hierarquia (`asfalto` vs `calçada/pedestre`) em no máximo **2–4 draw calls**.
- **Árvores e props de greve:** `InstancedMesh` (1–3 draw calls no total).
- **Meta global na vista do P1 / Praça do Relógio:** `≤ 120 draw calls`, `60 fps` estáveis, `0` erros no console WebGL.

---

## 5. Fluxo de Execução das Tarefas (`tasks/`)

As tarefas em [`tasks/`](../tasks/README.md) foram ordenadas em dependências estritas (`T01` → `T11`). **Cada tarefa entrega algo visível e testável imediatamente no navegador.**
